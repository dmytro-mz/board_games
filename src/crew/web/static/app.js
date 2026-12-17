import { frameLoop, gameBase, leaveRoom, NAME_KEY, socketUrl, TOKEN_KEY } from "/static/shared/platform.js";
import { copyText, h, morph, openDialog, toast } from "/static/shared/dom.js";
import { COMM_TEXT, buoy, cardUrl, commBadge, helmet, octopus, ring, sonarToken, stopwatch, suitOf, valueOf } from "./art.js";
import { renderLobby } from "./lobby.js";
import { showRules } from "./rules.js";
import { getVolume, isMuted, setMuted, setVolume, sfx, unlockAudio } from "./sound.js";
import { taskCard } from "./task.js";
import { avatar, fmtTime, plural } from "./ui.js";

const BASE = gameBase(import.meta.url); // /g/<key>/: this game's server routes
// How long each step takes in the browser; the server's bots wait for the same total (`event_seconds` in room.py).
const MS = { deal: 1900, take: 600, assign: 350, pass: 400, play: 600, trick: 1250, comm: 800, task: 900, passed: 1100, start: 900, end: 1000 };
const eventMs = (events) => events.reduce((t, e) => t + (MS[e.kind] || 0), 0);
const END_DELAY = 900;

const app = document.getElementById("app");
const overlay = document.getElementById("overlay");
const fx = document.getElementById("fx");
const URL_TOKEN = takeTokenFromUrl();
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const $ = (sel) => document.querySelector(sel);

const S = {
  config: { missions: [], tasks: [], reactions: [], colors: [] },
  tasks: new Map(),
  token: URL_TOKEN || localStorage.getItem(TOKEN_KEY) || newToken(),
  name: localStorage.getItem(NAME_KEY) || "",
  code: null,
  ws: null,
  retry: 0,
  reconnectTimer: null,
  connected: false,
  fatal: null,
  me: null,
  bots: [],
  log: [],
  state: null,
  ui: freshUi(),
  timer: { endAt: 0, total: 0, shown: "" },
  gateEnd: 0,
  layout: "",
  queue: [],
  pumpTimer: 0,
  busyUntil: 0,
  linger: null, // the trick that just ended, kept on the table while its cards are collected
  pending: new Set(), // tasks whose done / lost mark waits for its animation
  anim: 0, // counts applied states: an animation of an older state stops when a newer one is applied
};
localStorage.setItem(TOKEN_KEY, S.token);

const kickTimer = frameLoop(tickTimer, () => S.timer.endAt && S.state?.status === "playing" && S.state?.game?.phase === "play");

function freshUi() {
  return { menu: false, sideOpen: false, unread: 0, mode: null, pick: null, warn: null, giving: null, resultHidden: false, resultAt: 0, histOpen: false, predict: {} };
}

function takeTokenFromUrl() {
  const params = new URLSearchParams(location.search);
  const t = params.get("me");
  if (!t || !/^[0-9a-f]{16,64}$/.test(t)) return null;
  history.replaceState({}, "", location.pathname);
  return t;
}

function newToken() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

const ADJECTIVES = ["Deep", "Quiet", "Brave", "Steady", "Curious", "Salty", "Bold", "Calm", "Swift", "Keen"];
const NOUNS = ["Diver", "Navigator", "Sonar Tech", "Skipper", "Engineer", "Biologist", "Pilot", "Explorer", "Mate", "Scout"];
const pickOne = (xs) => xs[Math.floor(Math.random() * xs.length)];
const suggestName = () => `${pickOne(ADJECTIVES)} ${pickOne(NOUNS)}`;

function saveName(name) {
  name = (name || "").trim().slice(0, 20);
  if (!name) return S.name;
  S.name = name;
  localStorage.setItem(NAME_KEY, name);
  return name;
}

const botInfo = (k) => S.bots.find((b) => b.key === k);
const taskDef = (id) => S.tasks.get(id);
const seatName = (st, seat) => st.seats[seat]?.name || "?";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DIRS = { left: "◀ left", right: "right ▶" };

// ------------------------------------------------------------------ routing + socket
function router() {
  const match = location.pathname.match(/\/r\/([A-Za-z0-9]{4,8})\/?$/);
  overlay.replaceChildren();
  if (match) enterRoom(match[1].toUpperCase());
  else leaveRoom();
}
window.addEventListener("popstate", router);

function brandMark(cls = "") {
  const el = h("span", { class: `brand-mark ${cls}` });
  el.innerHTML = '<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="9" fill="#0b2a4a"/><path d="M6 21q7-9 17-2l8-6v14l-8-6q-10 7-17-2z" fill="#f2b632"/><circle cx="26" cy="20" r="2" fill="#0b2a4a"/><g fill="none" stroke="#9fe0ff" stroke-width="1.6" stroke-linecap="round"><path d="M9 30q5 3 10 0t10 0"/></g></svg>';
  return el;
}

function logo() {
  return h("div", { class: "logo small" }, brandMark("logo-mark"), h("span", { class: "logo-word" }, "The Crew"));
}

async function enterRoom(code) {
  closeSocket();
  Object.assign(S, { code, state: null, log: [], fatal: null, me: null, connected: false, retry: 0, queue: [], busyUntil: 0, layout: "", linger: null });
  S.pending.clear();
  S.ui.resultClose?.();
  S.ui = freshUi();
  document.title = `The Crew · ${code}`;
  if (!S.name && !URL_TOKEN) await askName(`Join table ${code}`);
  buildShell();
  connect();
}

function connect() {
  const ws = new WebSocket(socketUrl(BASE, S.code));
  S.ws = ws;
  ws.onopen = () => ws.send(JSON.stringify({ type: "hello", token: S.token, name: S.name }));
  ws.onmessage = (e) => onMessage(JSON.parse(e.data));
  ws.onclose = () => {
    if (S.ws !== ws) return;
    S.connected = false;
    renderConn();
    if (S.fatal) return;
    const delay = Math.min(8000, 400 * 2 ** S.retry++);
    S.reconnectTimer = setTimeout(connect, delay);
  };
}

function closeSocket() {
  clearTimeout(S.reconnectTimer);
  const ws = S.ws;
  S.ws = null;
  if (ws) ws.close();
}

function send(msg) {
  if (S.ws && S.ws.readyState === WebSocket.OPEN) S.ws.send(JSON.stringify(msg));
  else toast("Not connected. Reconnecting…", true);
}

const act = (action) => send({ type: "action", action });

function onMessage(msg) {
  switch (msg.type) {
    case "welcome":
      S.me = msg.you;
      S.bots = msg.bots;
      S.log = msg.log;
      S.connected = true;
      S.retry = 0;
      renderConn();
      renderFeed();
      break;
    case "state":
      applyState(msg);
      break;
    case "log":
      S.log.push(msg.entry);
      appendFeed(msg.entry);
      if (msg.entry.kind === "chat" && msg.entry.member !== S.me) {
        sfx.chat();
        if (!S.ui.sideOpen) {
          S.ui.unread++;
          renderTop();
        }
      }
      break;
    case "react":
      showReaction(msg);
      break;
    case "error":
      toast(msg.message, true);
      sfx.error();
      break;
    case "fatal":
      S.fatal = msg.message;
      closeSocket();
      app.replaceChildren(h("div", { class: "center-msg" }, h("div", {}, logo(), h("h2", {}, msg.message), h("p", {}, "Tables close a while after everyone has left."), h("button", { class: "btn primary big", onclick: () => leaveRoom() }, "Back to the start"))));
      break;
  }
}

// ------------------------------------------------------------------ states and the animation queue
// A state that arrives while the previous one is still being animated waits for it.
function applyState(next) {
  if (S.state && !document.hidden && performance.now() < S.busyUntil && next.status !== "lobby") {
    S.queue.push(next);
    schedulePump();
    return;
  }
  S.queue.length = 0;
  process(next);
}

function schedulePump() {
  if (S.pumpTimer) return;
  S.pumpTimer = setTimeout(pump, Math.max(0, S.busyUntil - performance.now()) + 25);
}

function pump() {
  S.pumpTimer = 0;
  if (performance.now() < S.busyUntil) return schedulePump();
  const next = S.queue.shift();
  if (!next) return;
  if (S.queue.length > 2) S.queue = [S.queue.pop()]; // far behind: jump to the newest
  process(next, S.queue.length > 0);
  if (S.queue.length) schedulePump();
}

function captureRects() {
  const rects = { card: {}, seat: {}, task: {}, stage: null };
  for (const el of document.querySelectorAll(".hand .card[data-card]")) rects.card[el.dataset.card] = el.getBoundingClientRect();
  for (const el of document.querySelectorAll(".col[data-seat]")) rects.seat[el.dataset.seat] = el.querySelector(".avatar")?.getBoundingClientRect() || el.getBoundingClientRect();
  for (const el of document.querySelectorAll(".pool .task[data-task]")) rects.task[el.dataset.task] = el.getBoundingClientRect();
  rects.stage = document.querySelector("#stage")?.getBoundingClientRect() || null;
  return rects;
}

function process(next, skip = false) {
  const prev = S.state;
  const events = next.event?.events || [];
  const live = !!prev && !skip && !document.hidden && !calm.matches && next.game && events.length > 0 && prev.seq < next.seq;
  const rects = live || events.some((e) => e.kind === "deal") ? captureRects() : null;
  S.state = next;
  S.anim++;
  const g = next.game;
  if (!prev) renderFeed();
  if (g && g.time_left != null) {
    S.timer.endAt = performance.now() + g.time_left * 1000;
    S.timer.total = g.seconds || 0;
  } else S.timer.endAt = 0;
  S.gateEnd = g && g.gate > 0 ? performance.now() + g.gate * 1000 : 0;
  if (S.gateEnd) setTimeout(() => S.state === next && renderAll(), g.gate * 1000 + 40);
  if (next.status !== prev?.status || events.some((e) => e.kind === "deal")) {
    S.ui.resultHidden = false;
    S.ui.resultAt = next.status === "over" && prev?.status === "playing" ? performance.now() + END_DELAY + (live ? eventMs(events) : 0) : 0;
    if (S.ui.resultAt) setTimeout(renderOverlay, S.ui.resultAt - performance.now() + 40);
  }
  if (events.some((e) => e.kind === "deal")) S.ui = { ...freshUi(), sideOpen: S.ui.sideOpen, unread: S.ui.unread, resultClose: S.ui.resultClose };
  syncUi(next);
  S.linger = null;
  S.pending.clear();
  if (live) {
    const tr = events.find((e) => e.kind === "trick");
    if (tr) S.linger = { plays: tr.plays, winner: tr.winner, idx: tr.idx };
    for (const e of events) if (e.kind === "task") S.pending.add(e.task);
  }
  renderAll();
  if (live) {
    S.busyUntil = performance.now() + eventMs(events);
    runEvents(events, rects, next, S.anim);
  } else if (events.some((e) => e.kind === "deal") && rects && !calm.matches && !document.hidden) {
    S.busyUntil = performance.now() + MS.deal;
    runEvents(events, rects, next, S.anim);
  }
  afterApply(prev, next);
}

function syncUi(next) {
  const g = next.game;
  const me = next.you.seat;
  if (!g || me == null) {
    S.ui.mode = null;
    S.ui.pick = null;
    return;
  }
  if (S.ui.mode === "comm" && !(g.comm.options && g.comm.options.length)) {
    S.ui.mode = null;
    if (S.ui.held) send({ type: "comm_release" });
    S.ui.held = false;
  }
  if (g.phase !== "pass") S.ui.pick = null;
  if (S.ui.pick != null && !g.hand.includes(S.ui.pick)) S.ui.pick = null;
  if (g.phase !== "play") S.ui.warn = null;
}

function afterApply(prev, next) {
  const was = prev?.game;
  const now = next.game;
  if (!now || next.you.seat == null) return;
  const me = next.you.seat;
  const mine = now.waiting.includes(me) && now.phase !== "prep" && !(was && was.waiting.includes(me) && was.phase === now.phase && was.current === now.current && was.sel?.turn === now.sel?.turn);
  if (mine && now.phase !== "over") {
    setTimeout(() => sfx.turn(), S.busyUntil > performance.now() ? S.busyUntil - performance.now() + 60 : 120);
    if (document.hidden) document.title = "🔔 Your turn! · The Crew";
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) document.title = S.code ? `The Crew · ${S.code}` : "The Crew";
  if (!document.hidden && S.queue.length) {
    S.busyUntil = 0;
    pump();
  }
});

// ------------------------------------------------------------------ shell
function buildShell() {
  const input = h("input", { class: "text", placeholder: "Say something…", maxlength: 240, enterkeyhint: "send" });
  const form = h(
    "form",
    {
      class: "chat-form",
      onsubmit: (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        send({ type: "chat", text });
        input.value = "";
      },
    },
    input,
    h("button", { class: "btn small" }, "Send"),
  );
  app.replaceChildren(
    h(
      "div",
      { class: "shell" },
      h("header", { class: "topbar", id: "topbar" }),
      h("main", { class: "main", id: "main" }, h("div", { class: "center-msg" }, h("p", {}, "Diving…"))),
      h(
        "aside",
        { class: "side", id: "side" },
        h("div", { class: "side-head" }, "Chat & log", h("button", { class: "icon-btn", onclick: toggleSide, title: "Close" }, "✕")),
        h("div", { class: "feed", id: "feed" }),
        h("div", { class: "reactions" }, (S.config.reactions || []).map((emoji) => h("button", { title: "React", onclick: () => send({ type: "react", emoji }) }, emoji))),
        form,
      ),
    ),
    h("div", { id: "conn", class: "conn-banner hidden" }, "Reconnecting…"),
  );
  renderTop();
}

function renderConn() {
  $("#conn")?.classList.toggle("hidden", S.connected || !!S.fatal || !S.code);
}

function toggleSide() {
  S.ui.sideOpen = !S.ui.sideOpen;
  if (S.ui.sideOpen) S.ui.unread = 0;
  $("#side")?.classList.toggle("open", S.ui.sideOpen);
  document.querySelector(".shell")?.classList.toggle("chat-open", S.ui.sideOpen);
  renderTop();
}

function feedEntry(entry) {
  const time = new Date(entry.ts * 1000).toLocaleTimeString();
  if (entry.kind === "chat") return h("div", { class: "entry chat", title: time }, h("b", {}, entry.name), ": ", entry.text);
  const st = S.state;
  const color = entry.seat != null && st?.seats[entry.seat] ? st.seats[entry.seat].color : null;
  return h("div", { class: "entry log", title: time }, color ? h("span", { class: `who c-${color}` }) : null, entry.text);
}

function renderFeed() {
  const feed = $("#feed");
  if (!feed) return;
  feed.replaceChildren(...S.log.map(feedEntry));
  feed.scrollTop = feed.scrollHeight;
}

function appendFeed(entry) {
  const feed = $("#feed");
  if (!feed) return;
  const atBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 60;
  feed.append(feedEntry(entry));
  while (feed.children.length > 400) feed.firstChild.remove();
  if (atBottom || entry.member === S.me) feed.scrollTop = feed.scrollHeight;
}

function iconBtn(glyph, title, onclick, cls = "", badge = 0) {
  return h("button", { class: `icon-btn ${cls}`, title, "aria-label": title, onclick }, glyph, badge ? h("span", { class: "badge-dot" }, badge) : null);
}

const volumeControl = (() => {
  const btn = h("button", { class: "icon-btn" });
  const range = h("input", { type: "range", min: 0, max: 100, step: 1, class: "vol-range", "aria-label": "Volume" });
  const label = h("span", { class: "vol-pct" });
  const sync = () => {
    const vol = getVolume();
    const off = isMuted() || vol === 0;
    btn.textContent = off ? "🔇" : vol < 0.4 ? "🔉" : "🔊";
    btn.title = off ? "Sound off. Click to turn on" : "Click to mute";
    range.value = String(Math.round(vol * 100));
    label.textContent = off ? "off" : `${Math.round(vol * 100)}%`;
  };
  btn.addEventListener("click", () => {
    unlockAudio();
    if (isMuted() || getVolume() === 0) {
      setMuted(false);
      if (getVolume() === 0) setVolume(0.8);
      sync();
      sfx.select();
    } else {
      setMuted(true);
      sync();
    }
  });
  range.addEventListener("input", () => {
    setVolume(Number(range.value) / 100);
    if (isMuted()) setMuted(false);
    sync();
  });
  range.addEventListener("change", () => sfx.select());
  sync();
  const place = () => {
    const r = btn.getBoundingClientRect();
    wrap.style.setProperty("--vol-top", `${r.bottom + 4}px`);
    wrap.style.setProperty("--vol-right", `${Math.max(8, window.innerWidth - r.right - 60)}px`);
  };
  const wrap = h("div", { class: "vol", onpointerenter: place, onfocusin: place }, btn, h("div", { class: "vol-pop" }, h("span", {}, "🔈"), range, label));
  return wrap;
})();

function inviteUrl() {
  return `${location.origin}/r/${S.code}`;
}

async function copyCode() {
  const ok = await copyText(S.code);
  toast(ok ? "Table code copied" : S.code, !ok);
}

async function copyInvite() {
  const ok = await copyText(inviteUrl());
  toast(ok ? "Invite link copied. Send it to your crew" : inviteUrl(), !ok);
}

function infoText(st) {
  const g = st?.game;
  if (!g || st.status === "lobby") return "Mission lobby";
  const m = g.mission_info;
  return `Mission ${m.number}${m.count_attempts ? ` · attempt ${g.attempt_no || g.tries + 1}` : ""}`;
}

function renderTop() {
  const top = $("#topbar");
  if (!top) return;
  const st = S.state;
  const inGame = st && st.status !== "lobby" && st.game;
  const before = [
    h("span", { class: "brand" }, brandMark("brand-mark-top"), h("span", { class: "brand-word" }, "The Crew")),
    h("span", { class: "chip code", title: "Copy table code", onclick: copyCode }, "📋 ", S.code),
    h("button", { class: "btn primary small invite-btn", title: `Copy the invite link (${inviteUrl()})`, onclick: copyInvite }, "🔗 ", h("span", { class: "invite-label" }, "Copy invite link")),
    h("span", { class: "round-info" }, infoText(st)),
    h("span", { class: "spacer" }),
    iconBtn("📖", "Rule book", () => showRules()),
  ];
  const after = [inGame ? iconBtn("🂠", "All tricks so far", showHistory, "hist-btn") : null, iconBtn("💬", "Chat & log (hidden until you open it)", toggleSide, "", S.ui.unread), iconBtn("⋯", "Menu", toggleMenu)];
  if (volumeControl.parentNode !== top) top.replaceChildren(h("span", { class: "top-l" }), volumeControl, h("span", { class: "top-r" }));
  morph(top.firstChild, before);
  morph(top.lastChild, after);
  const menu = document.getElementById("menu");
  if (!S.ui.menu) menu?.remove();
  else if (menu) morph(menu, [...renderMenu().childNodes]);
  else document.body.append(renderMenu());
}

function toggleMenu() {
  S.ui.menu = !S.ui.menu;
  renderTop();
}

function renderMenu() {
  const st = S.state;
  const isHost = st?.host === S.me;
  const item = (label, fn) =>
    h(
      "button",
      {
        onclick: () => {
          S.ui.menu = false;
          renderTop();
          fn();
        },
      },
      label,
    );
  return h(
    "div",
    { class: "menu", id: "menu" },
    item("📖 Rule book", () => showRules()),
    item("📱 Continue on another device", async () => {
      const url = `${inviteUrl()}?me=${S.token}`;
      const ok = await copyText(url);
      toast(ok ? "Personal link copied. Open it on your other device (don't share it!)" : url, !ok);
    }),
    item("✏️ Change my name", async () => {
      const name = await askName("Change your name", true);
      if (name) send({ type: "rename", name });
    }),
    isHost && st?.status !== "lobby"
      ? item("⏹ End mission, back to lobby", () => {
          if (confirm("End the current mission for everyone?")) send({ type: "to_lobby" });
        })
      : null,
    item("🚪 Leave table", leaveTable),
  );
}

document.addEventListener("click", (e) => {
  if (S.ui.menu && !e.target.closest(".menu") && !e.target.closest('[title="Menu"]')) {
    S.ui.menu = false;
    renderTop();
  }
});

function leaveTable() {
  S.ui.menu = false;
  document.getElementById("menu")?.remove();
  closeSocket();
  leaveRoom();
}

function askName(title, dismissable = false) {
  return new Promise((resolve) => {
    const input = h("input", { class: "text", value: S.name || suggestName(), maxlength: 20 });
    let close = () => {};
    const done = (value) => {
      close();
      resolve(value);
    };
    const form = h(
      "form",
      {
        class: "modal ask",
        onsubmit: (e) => {
          e.preventDefault();
          done(saveName(input.value));
        },
      },
      h("h2", {}, title),
      h("p", {}, "What should the crew call you?"),
      input,
      h("div", { class: "actions" }, dismissable ? h("button", { type: "button", class: "btn ghost", onclick: () => done(null) }, "Cancel") : null, h("button", { class: "btn primary" }, "Continue")),
    );
    close = openDialog(form, { dismissable, onClose: () => resolve(null) });
    input.select();
  });
}

// ------------------------------------------------------------------ render
function renderAll() {
  renderTop();
  render();
  renderOverlay();
  kickTimer();
}

function render() {
  const main = $("#main");
  const st = S.state;
  if (!main || !st) return;
  if (st.status === "lobby" || !st.game) {
    S.layout = "lobby";
    renderLobby(S, st, main, { send, showRules });
    return;
  }
  if (S.layout !== "table") {
    S.layout = "table";
    main.replaceChildren(
      h("div", { class: "table", id: "table" }, h("div", { class: "mstrip", id: "mstrip" }), h("div", { class: "crew", id: "crew" }), h("div", { class: "stage", id: "stage" }), h("div", { class: "dock", id: "dock" })),
    );
  }
  renderStrip(st);
  renderCrew(st);
  renderStage(st);
  renderDock(st);
}

// ---- helpers about who is who
const order = (st) => {
  const g = st.game;
  const me = st.you.seat ?? 0;
  return Array.from({ length: g.n }, (_, i) => (me + i) % g.n);
};
const tasksOf = (g, seat) => g.tasks.filter((t) => t.owner === seat);
const isMyTurnToAct = (st) => st.you.seat != null && st.game.waiting.includes(st.you.seat);
const myTurnPlay = (st) => st.game.phase === "play" && st.game.current === st.you.seat;
const nextSeatFrom = (st, seat, dir) => (seat + (dir === "left" ? 1 : -1) + st.game.n) % st.game.n;

// ---- the strip under the top bar: what this mission is
function renderStrip(st) {
  const g = st.game;
  const m = g.mission_info;
  const chips = [];
  chips.push(h("span", { class: "mstrip-num", "data-key": "n" }, h("b", {}, m.number)));
  if (g.difficulty != null) chips.push(h("span", { class: "schip", "data-key": "diff", title: `Task difficulty ${g.difficulty}` }, ring(g.difficulty, 26)));
  if (m.select !== "round" && !m.fixed.length) chips.push(h("span", { class: "schip", "data-key": "sel", title: m.text }, m.select === "free" ? octopus(22) : m.select === "volunteers" ? "🙋" : helmet(22)));
  const mode = g.comm.mode;
  const terrain = g.comm.terrain;
  chips.push(h("span", { class: "schip comm", "data-key": "comm", title: COMM_TEXT[mode] }, commBadge(mode, 24), terrain ? h("span", { class: "terrain", title: "The colour card drawn for unfamiliar terrain" }, `drew ${terrain}`) : null, g.comm.pool || mode === "rapture" ? h("span", { class: "pool-tok" }, Array.from({ length: g.comm.pool }, () => sonarToken({ size: 16 })), g.comm.pool === 0 ? h("small", {}, "no tokens left") : null) : null));
  if (g.timed) chips.push(h("span", { class: "schip clock", "data-key": "clock", title: "Real-time mission" }, stopwatch(20), h("b", { id: "clock" }, fmtTime(g.time_left ?? g.seconds)), h("span", { class: "clockbar" }, h("i", { id: "clockbar" }))));
  const ruleText = m.rule ? m.text.split(". ")[0] : "";
  if (m.rule) chips.push(h("span", { class: "schip rule", "data-key": "rule", title: m.text, onclick: () => toast(m.text) }, "❗", h("span", { class: "clip" }, ruleText)));
  else if (m.select !== "round" && m.text) chips.push(h("span", { class: "schip text", "data-key": "text", title: m.text, onclick: () => toast(m.text) }, h("span", { class: "clip" }, m.text)));
  const distress = h("span", { class: `schip distress${g.distress_used ? " on" : ""}`, "data-key": "dist", title: g.distress_used ? "The distress signal is active for this mission" : "No distress signal sent" }, buoy(16, g.distress_used), h("span", {}, g.distress_used ? "signal active" : "no signal"));
  morph($("#mstrip"), [h("div", { class: "mstrip-in", "data-key": "in" }, chips, h("span", { class: "spacer" }), distress)]);
}

// ---- the crew: one column per seat
function renderCrew(st) {
  const g = st.game;
  const cols = order(st).map((seat) => crewColumn(st, seat));
  const crew = $("#crew");
  crew.style.setProperty("--n", String(g.n));
  morph(crew, cols);
}

function crewColumn(st, seat) {
  const g = st.game;
  const s = st.seats[seat];
  const me = st.you.seat === seat;
  const waiting = g.waiting.includes(seat) && g.phase !== "over";
  const won = g.won[seat] - (S.linger && S.linger.winner === seat ? 1 : 0);
  const cap = g.captain === seat;
  const tasks = tasksOf(g, seat);
  const comms = g.comms.filter((c) => c.seat === seat);
  const used = g.comm.mode === "rapture" ? false : !g.comm.left[seat];
  const free = g.phase === "assign" && g.sel.mode === "free" && g.sel.allowed.includes(seat);
  const voted = voteMarks(st, seat);
  return h(
    "div",
    { class: `col c-${s.color}${me ? " me" : ""}${waiting ? " active" : ""}${cap ? " captain" : ""}${free ? " droppable" : ""}`, "data-key": `col${seat}`, "data-seat": seat },
    h(
      "div",
      { class: "col-head" },
      h("span", { class: "av-wrap" }, avatar(s, s.connected, !!s.bot), cap ? h("span", { class: "cap-badge", title: "Captain: holds the submarine 4" }, helmet(18)) : null),
      h("div", { class: "who" }, h("span", { class: "name" }, s.name), h("small", {}, me ? "you" : s.bot ? botInfo(s.bot)?.label || "bot" : s.connected ? (s.autoplay ? "autopilot" : "online") : "offline")),
      voted,
    ),
    h(
      "div",
      { class: "stats" },
      h("span", { class: "stat", title: "Cards in hand" }, h("i", { class: "backicon" }), h("b", {}, g.sizes[seat])),
      h("span", { class: "stat", title: "Tricks won" }, "🏆", h("b", { "data-key": `won${seat}` }, won)),
      g.phase === "prep" || g.phase === "play" || g.phase === "over" ? h("span", { class: `stat ready${g.ready.includes(seat) || g.phase !== "prep" ? " yes" : ""}`, title: "Ready for the first trick" }, g.phase === "prep" ? (g.ready.includes(seat) ? "✓ ready" : "…") : null) : null,
    ),
    h("div", { class: "sonar" }, sonarSlot(g, seat, comms, used, me)),
    h("div", { class: "tasks" }, tasks.map((t) => taskCard(taskDef(t.id), { n: g.n, status: S.pending.has(t.id) ? 0 : t.status, key: `tk${t.id}`, cls: free ? "release" : "" }), tasks.length ? null : g.phase === "assign" ? h("span", { class: "no-tasks" }, "no tasks yet") : h("span", { class: "no-tasks" }, g.tasks.length ? "no tasks" : "")), predictionNotes(g, tasks, me)),
  );
}

function predictionNotes(g, tasks, me) {
  const rows = tasks.filter((t) => t.x !== undefined);
  if (!rows.length) return null;
  return h(
    "div",
    { class: "preds" },
    rows.map((t) => h("span", { class: "pred", title: "Predicted number of tricks" }, t.x === "set" ? "🔒 number kept secret" : `📝 says ${t.x} trick${t.x === 1 ? "" : "s"}`)),
  );
}

function sonarSlot(g, seat, comms, used, me) {
  if (g.comm.mode === "none") return h("span", { class: "no-sonar" }, "no sonar");
  const nodes = [];
  if (g.comm.mode !== "rapture") nodes.push(h("span", { class: "tok-slot", "data-key": `tok${seat}`, title: used ? "Sonar used" : "Sonar token ready" }, sonarToken({ used, size: 22 })));
  for (const c of comms) {
    const key = `cm${c.card}`;
    nodes.push(
      h(
        "span",
        { class: `comm-card${c.played ? " played" : ""}`, "data-key": key },
        h("span", { class: `card sm`, style: { backgroundImage: cardUrl(c.card) } }),
        c.pos ? h("span", { class: `pos ${c.pos}`, title: { high: "highest of its colour", only: "only card of its colour", low: "lowest of its colour" }[c.pos] }, sonarToken({ size: 20 })) : h("span", { class: "pos unknown", title: "The currents garble the position" }, sonarToken({ size: 20, used: true }), h("b", {}, "?")),
        c.played ? h("span", { class: "played-tag" }, "played") : null,
      ),
    );
  }
  return nodes;
}

function voteMarks(st, seat) {
  const g = st.game;
  const marks = [];
  if (g.phase === "distress") {
    const v = g.distress.votes[String(seat)];
    if (v) marks.push(h("span", { class: "vote" }, { none: "no pass", left: "◀ left", right: "right ▶" }[v]));
  } else if (g.phase === "assign" && g.sel.mode === "all_one") {
    const v = g.sel.votes[String(seat)];
    if (v != null) marks.push(h("span", { class: "vote" }, `→ ${seatName(st, v)}`));
  } else if (g.phase === "assign" && g.sel.mode === "free" && g.sel.confirmed.includes(seat)) marks.push(h("span", { class: "vote ok" }, "✓ agrees"));
  else if (g.phase === "pass" && g.distress.passed.includes(seat)) marks.push(h("span", { class: "vote ok" }, "✓ chose"));
  return marks;
}

// ---- the stage: tasks to divide, the distress signal, the trick
function renderStage(st) {
  const g = st.game;
  let content;
  switch (g.phase) {
    case "assign":
      content = stageAssign(st);
      break;
    case "distress":
      content = stageDistress(st);
      break;
    case "pass":
      content = stagePass(st);
      break;
    case "prep":
      content = stagePrep(st);
      break;
    default:
      content = stageTrick(st);
  }
  $("#stage").className = `stage ph-${g.phase}`;
  morph($("#stage"), content);
}

const says = (children, cls = "") => h("div", { class: `says ${cls}`, "data-key": "says" }, children);

function stageAssign(st) {
  const g = st.game;
  const sel = g.sel;
  const me = st.you.seat;
  const pool = g.tasks.filter((t) => t.owner === null);
  const nodes = [];
  const takeable = new Set(sel.takeable || []);
  const mineTurn = sel.mode === "round" && sel.turn === me;
  let msg = "";
  const controls = [];
  if (sel.mode === "round") {
    msg = mineTurn ? (sel.hardest ? "Your turn, captain: take the task with the highest difficulty." : `Your turn: choose a task${sel.can_pass ? " or pass" : ""}.`) : `${seatName(st, sel.turn)} is choosing a task…`;
    if (mineTurn && sel.can_pass) controls.push(h("button", { class: "btn", onclick: () => act({ type: "pass" }) }, "Pass"));
  } else if (sel.mode === "free") {
    const pair = sel.pair;
    msg = pair ? "The two volunteers divide the tasks. Each takes at least one. Don't talk about your cards." : "Free selection: talk it over and share the tasks. Don't talk about your cards.";
    const canEdit = me != null && sel.allowed.includes(me);
    if (canEdit) {
      const confirmed = sel.confirmed.includes(me);
      controls.push(
        h("button", { class: `btn ${confirmed ? "" : "primary"}`, disabled: pool.length > 0 || (pair && sel.allowed.some((a) => !tasksOf(g, a).length)), onclick: () => act({ type: confirmed ? "unconfirm" : "confirm" }) }, confirmed ? "Not yet" : "✓ We agree on this division"),
      );
    }
  } else if (sel.mode === "all_one") {
    msg = "Decide together who takes all the tasks. Everyone points at the same crew member.";
    if (me != null)
      for (let i = 0; i < g.n; i++) {
        const votes = Object.entries(sel.votes).filter(([, v]) => v === i).length;
        controls.push(h("button", { class: `btn pick${sel.votes[String(me)] === i ? " on" : ""}`, onclick: () => act({ type: "propose", seat: i }) }, `${seatName(st, i)}${votes ? ` · ${votes}` : ""}`));
      }
  } else if (sel.mode === "captain_all") {
    if (sel.offer != null) {
      msg = sel.offer === me ? `${seatName(st, g.captain)} offers you all the tasks. If you take them, all sonar messages must be sent before the first trick.` : `${seatName(st, g.captain)} offered all tasks to ${seatName(st, sel.offer)}…`;
      if (sel.offer === me) controls.push(h("button", { class: "btn primary", onclick: () => act({ type: "accept", yes: true }) }, "I'll take them"), h("button", { class: "btn", onclick: () => act({ type: "accept", yes: false }) }, "No"));
    } else {
      msg = me === g.captain ? "Captain: take all the tasks yourself, or hand them to a willing crew member." : `${seatName(st, g.captain)} decides who takes all the tasks…`;
      if (me === g.captain) {
        controls.push(h("button", { class: "btn primary", onclick: () => act({ type: "keep" }) }, "I take all tasks"));
        for (let i = 0; i < g.n; i++) if (i !== me) controls.push(h("button", { class: "btn", onclick: () => act({ type: "hand_over", seat: i }) }, `Hand to ${seatName(st, i)}`));
      }
    }
  } else if (sel.mode === "volunteers") {
    const asked = sel.asked[sel.ask_i];
    const who = sel.need === 1 ? "one volunteer" : "two volunteers";
    msg = asked === me ? `The captain asks you: will you take all the tasks${sel.need === 2 ? " together with another volunteer" : ""}?` : `${seatName(st, g.captain)} is looking for ${who}: asking ${seatName(st, asked)}…`;
    if (asked === me) controls.push(h("button", { class: "btn primary", onclick: () => act({ type: "answer", yes: true }) }, "Yes, I volunteer"), h("button", { class: "btn", onclick: () => act({ type: "answer", yes: false }) }, "No"));
    const done = sel.asked.slice(0, sel.ask_i).map((s) => h("span", { class: `vote ${sel.yes.includes(s) ? "ok" : ""}` }, `${seatName(st, s)}: ${sel.yes.includes(s) ? "Yes" : "No"}`));
    if (done.length) controls.push(h("div", { class: "answers" }, done));
  }
  nodes.push(says([h("span", {}, msg)], mineTurn || (sel.mode !== "round" && isMyTurnToAct(st)) ? "mine" : ""));
  if (pool.length) {
    nodes.push(
      h(
        "div",
        { class: "pool", "data-key": "pool" },
        pool.map((t) => {
          const def = taskDef(t.id);
          const clickable = mineTurn && takeable.has(t.id);
          const el = taskCard(def, { n: g.n, diff: true, key: `tk${t.id}`, cls: `${clickable ? "pick" : ""}${mineTurn && !clickable ? " nope" : ""}`.trim(), onclick: clickable ? () => act({ type: "take", task: t.id }) : null });
          if (sel.mode === "free" && me != null && sel.allowed.includes(me)) {
            return h("div", { class: "pool-item", "data-key": `pi${t.id}` }, el, h("div", { class: "give" }, sel.allowed.filter((s) => !(def.no_captain && s === g.captain)).map((s) => h("button", { class: `give-btn c-${st.seats[s].color}`, title: `Give to ${seatName(st, s)}`, onclick: () => act({ type: "assign", task: t.id, seat: s }) }, avatar(st.seats[s], true, !!st.seats[s].bot)))));
          }
          return h("div", { class: "pool-item", "data-key": `pi${t.id}` }, el);
        }),
      ),
    );
  } else if (sel.mode === "free") nodes.push(h("p", { class: "hint center", "data-key": "alldone" }, "Every task has a holder. Change your mind with the ↩ on a task, or agree."));
  if (controls.length) nodes.push(h("div", { class: "controls", "data-key": "controls" }, controls));
  if (sel.mode === "free") {
    const releasing = me != null && sel.allowed.includes(me) ? g.tasks.filter((t) => t.owner !== null) : [];
    if (releasing.length) nodes.push(h("div", { class: "releases", "data-key": "rel" }, releasing.map((t) => h("button", { class: "mini-btn", title: `Put “${taskDef(t.id).text}” back`, onclick: () => act({ type: "assign", task: t.id, seat: null }) }, `↩ ${seatName(st, t.owner)}: ${taskDef(t.id).text.replace(/^Win /, "").slice(0, 28)}`))));
  }
  return nodes;
}

function stageDistress(st) {
  const g = st.game;
  const me = st.you.seat;
  const d = g.distress;
  const myVote = me != null ? d.votes[String(me)] : null;
  const opt = (v, label, sub) => h("button", { class: `btn dopt${myVote === v ? " on" : ""}`, disabled: me == null || g.auto.includes(me), onclick: () => act({ type: "vote_distress", choice: v }) }, h("b", {}, label), h("small", {}, sub));
  const left = nextSeatFrom(st, me ?? 0, "left");
  const right = nextSeatFrom(st, me ?? 0, "right");
  return [
    says([h("span", {}, d.active ? "The distress signal is active. Pass a card again this attempt?" : "Send a distress signal? Everybody passes one card, not a submarine, to a neighbour.")]),
    h("div", { class: "distress", "data-key": "distress" }, buoy(54, d.active), h("div", { class: "dopts" }, opt("none", "No passing", d.active ? "keep the cards you have" : "no signal"), opt("left", "Pass left ◀", me != null ? `to ${seatName(st, left)}` : ""), opt("right", "Pass right ▶", me != null ? `to ${seatName(st, right)}` : ""))),
    h("p", { class: "hint center", "data-key": "dh" }, "All crew members must agree on the same choice. Sending the signal adds one attempt in the logbook for this mission."),
  ];
}

function stagePass(st) {
  const g = st.game;
  const me = st.you.seat;
  const d = g.distress;
  const to = me != null ? nextSeatFrom(st, me, d.direction) : null;
  const chosen = me != null && d.passed.includes(me);
  return [
    says([h("span", {}, me == null ? "The crew is choosing the cards to pass…" : chosen ? "Card chosen. Waiting for the others…" : `Choose a card to pass ${DIRS[d.direction]} to ${seatName(st, to)}: not a submarine.`)], !chosen && me != null ? "mine" : ""),
    h("div", { class: "distress small", "data-key": "ds" }, buoy(40, true), h("div", { class: "arrows" }, d.direction === "left" ? "◀ ◀ ◀" : "▶ ▶ ▶")),
  ];
}

function stagePrep(st) {
  const g = st.game;
  const me = st.you.seat;
  const m = g.mission_info;
  const nodes = [];
  const notes = [];
  if (g.comm.terrain) notes.push(`Unfamiliar terrain: the colour card drawn is a ${g.comm.terrain}. ${{ normal: "Normal sonar", currents: "Currents", rapture: "Rapture of the deep" }[g.comm.mode]} applies to this attempt.`);
  if (m.rule) notes.push(m.text);
  if (!g.comm.open && g.comm.mode !== "none") notes.push(g.comm.from_trick > 0 ? "No sonar until just before the second trick." : "No sonar messages in this mission now.");
  if (g.comm.prep_only) notes.push("All sonar messages must be sent now, before the first trick.");
  const mineReady = me != null && g.ready.includes(me);
  nodes.push(says([h("span", {}, g.timed ? "Last look at your hand. The clock starts with the first trick." : "Before the first trick: send your sonar message, then get ready.")], me != null && !mineReady ? "mine" : ""));
  if (notes.length) nodes.push(h("ul", { class: "notes", "data-key": "notes" }, notes.map((t) => h("li", {}, t))));
  const preds = me != null ? g.tasks.filter((t) => t.owner === me && taskDef(t.id).prediction) : [];
  if (preds.length) {
    nodes.push(
      h(
        "div",
        { class: "predict", "data-key": "predict" },
        preds.map((t) => {
          const def = taskDef(t.id);
          const val = t.x ?? S.ui.predict[t.id] ?? null;
          const set = t.x !== undefined;
          return h("div", { class: "pred-row", "data-key": `pr${t.id}` }, h("span", {}, def.prediction === "hidden" ? "Your secret number of tricks:" : "Your number of tricks (everyone sees it):"), h("div", { class: "stepper" }, Array.from({ length: g.T + 1 }, (_, x) => h("button", { class: `n${val === x ? " on" : ""}`, disabled: mineReady, onclick: () => act({ type: "predict", task: t.id, x }) }, x))), set ? h("small", {}, "written down") : h("small", { class: "warn" }, "choose before you are ready"));
        }),
      ),
    );
  }
  const readyRow = h("div", { class: "readyrow", "data-key": "rr" }, g.waiting.length ? h("span", { class: "label" }, "Waiting for: ") : null, g.waiting.map((s) => h("span", { class: "vote" }, seatName(st, s))), !g.waiting.length ? h("span", { class: "vote ok" }, "everybody is ready") : null);
  nodes.push(readyRow);
  return nodes;
}

// The trick on the table: the cards lie in front of the seats they came from.
function stageTrick(st) {
  const g = st.game;
  const plays = S.linger ? S.linger.plays : g.trick.plays;
  const winner = S.linger ? S.linger.winner : null;
  const idx = S.linger ? S.linger.idx : g.trick.idx;
  const seats = order(st);
  const n = g.n;
  const slots = seats.map((seat, k) => {
    const angle = Math.PI / 2 + (k * 2 * Math.PI) / n;
    const x = 50 + Math.cos(angle) * 36;
    const y = 50 + Math.sin(angle) * 28;
    const play = plays.find(([s]) => s === seat);
    const lead = plays.length && plays[0][0] === seat;
    const rot = ((seat * 37 + 11) % 17) - 8;
    return h(
      "div",
      { class: `slot c-${st.seats[seat].color}${play ? " full" : ""}${winner === seat ? " win" : ""}${g.current === seat && g.phase === "play" && !S.linger ? " turn" : ""}`, "data-key": `slot${seat}`, "data-slot": seat, style: { left: `${x}%`, top: `${y}%` } },
      play ? h("span", { class: `card trickcard${lead ? " lead" : ""}`, "data-key": `tc${play[1]}`, "data-card": play[1], style: { backgroundImage: cardUrl(play[1]), "--rot": `${rot}deg` } }) : h("span", { class: "ghost" }),
      h("small", { class: "slot-name" }, seatName(st, seat)),
    );
  });
  const label = g.phase === "over" ? "Mission over" : `Trick ${Math.min(g.T, idx + 1)} of ${g.T}`;
  const hint = g.phase === "play" ? (g.current === st.you.seat ? (g.trick.plays.length ? "Your turn: follow the colour if you can." : "You open this trick.") : `${seatName(st, g.current)} to play`) : "";
  return [h("div", { class: "table-water", "data-key": "water" }, slots, h("div", { class: "centerlabel", "data-key": "cl" }, h("b", {}, label), h("small", {}, hint))), gateNote(st)];
}

function gateNote(st) {
  const g = st.game;
  if (g.phase !== "play" || g.trick.plays.length || !(g.gate > 0 || g.holds.length) || S.linger) return h("div", { "data-key": "gate", class: "gate hidden" });
  const holder = g.holds.length ? seatName(st, g.holds[0]) : null;
  return h("div", { class: "gate", "data-key": "gate" }, h("span", {}, holder ? `${holder} is choosing a sonar message…` : "The crew may still send a sonar message…"), holder ? null : h("i", { class: "gatebar", style: { "--dur": `${g.gate}s` } }));
}

// ---- the dock: my hand and what to do with it
function renderDock(st) {
  const g = st.game;
  const me = st.you.seat;
  const dock = $("#dock");
  if (me == null) {
    morph(dock, [h("div", { class: "watching", "data-key": "w" }, "You are watching this mission.")]);
    return;
  }
  const hand = g.hand;
  const play = myTurnPlay(st);
  const gated = play && !g.trick.plays.length && (g.gate > 0 || g.holds.length) && performance.now() < S.gateEnd + (g.holds.length ? 1e9 : 0);
  const options = new Map((g.comm.options || []).map(([c, p]) => [c, p]));
  const legal = new Set(g.legal);
  const comm = S.ui.mode === "comm";
  const passing = g.phase === "pass" && !g.distress.passed.includes(me);
  const cards = hand.map((c) => {
    let cls = "";
    if (comm) cls = options.has(c) ? "pickable" : "dim";
    else if (passing) cls = c < 36 ? "pickable" : "dim";
    else if (g.phase === "play" && play) cls = legal.has(c) && !gated ? "playable" : "dim";
    if (S.ui.pick === c) cls += " chosen";
    if (S.ui.warn === c) cls += " warn";
    const announced = g.comms.some((m) => m.seat === me && m.card === c && !m.played);
    const mark = comm && options.has(c) ? h("span", { class: `badge pos ${options.get(c)}` }, { high: "▲ highest", only: "● only", low: "▼ lowest" }[options.get(c)]) : announced ? h("span", { class: "badge sent", title: "Announced by sonar" }, sonarToken({ size: 20 })) : null;
    return h("div", { class: `card hc ${cls}`.trim(), "data-key": `hc${c}`, "data-card": c, style: { backgroundImage: cardUrl(c) }, title: `${["Blue", "Green", "Pink", "Yellow", "Submarine"][suitOf(c)]} ${valueOf(c)}`, onclick: () => clickCard(c) }, mark);
  });
  const left = [];
  if (g.comm.mode !== "none") {
    const canSend = g.comm.open && g.comm.options && g.comm.options.length > 0;
    left.push(
      h(
        "div",
        { class: "sonar-ctl", "data-key": "sc" },
        g.comm.mode === "rapture" ? h("span", { class: "tokcount", title: "Sonar tokens left in the middle" }, sonarToken({ size: 22 }), h("b", {}, g.comm.pool)) : sonarToken({ used: !g.comm.left[me], size: 24 }),
        comm
          ? h("button", { class: "btn small", onclick: () => closeComm() }, "Cancel")
          : canSend
            ? h("button", { class: "btn small primary", onclick: () => openComm() }, "📡 Sonar message")
            : h("span", { class: "sonar-note" }, g.comm.open ? (g.comm.left[me] ? "no card can be shown" : g.comm.mode === "rapture" ? "no tokens left" : "sonar used") : g.phase === "play" ? "sonar: between tricks" : "sonar closed"),
        g.phase === "play" && g.comm.open === false ? null : null,
      ),
    );
    if (g.phase === "play" && g.comm.left[me] && !g.comm_done.includes(me) && g.comm.mode !== "rapture" && !comm) left.push(h("button", { class: "mini-btn", title: "Skip the pause between tricks: I will not send a sonar message", "data-key": "nd", onclick: () => send({ type: "comm_done" }) }, "No sonar from me"));
  }
  const right = [];
  if (g.phase === "prep") {
    const mineReady = g.ready.includes(me);
    const due = g.tasks.some((t) => t.owner === me && taskDef(t.id).prediction && t.x === undefined);
    right.push(h("button", { class: `btn big ${mineReady ? "" : "primary"}`, "data-key": "ready", disabled: due && !mineReady, onclick: () => act({ type: mineReady ? "unready" : "ready" }) }, mineReady ? "Not ready" : "Ready ➜"));
  } else if (passing) {
    const to = nextSeatFrom(st, me, g.distress.direction);
    right.push(h("button", { class: "btn big primary", "data-key": "pass", disabled: S.ui.pick == null, onclick: () => act({ type: "pass_card", card: S.ui.pick }) }, S.ui.pick == null ? "Choose a card" : `Pass to ${seatName(st, to)} ➜`));
  }
  const status = play && !gated ? h("div", { class: "turnbar", "data-key": "tb" }, "Your turn") : null;
  morph(dock, [
    h("div", { class: "dock-l", "data-key": "l" }, left),
    h("div", { class: `hand n${hand.length}${comm ? " commmode" : ""}`, "data-key": "hand", style: { "--ov": hand.length > 11 ? 0.52 : hand.length > 8 ? 0.4 : hand.length > 5 ? 0.25 : 0.12 } }, cards, status),
    h("div", { class: "dock-r", "data-key": "r" }, right),
  ]);
}

function clickCard(c) {
  unlockAudio();
  const st = S.state;
  const g = st?.game;
  if (!g) return;
  if (S.ui.mode === "comm") {
    const options = new Map((g.comm.options || []).map(([x, p]) => [x, p]));
    if (!options.has(c)) {
      toast("It must be your highest, lowest or only card of its colour", true);
      return;
    }
    sfx.select();
    S.ui.mode = null;
    S.ui.held = false;
    act({ type: "comm", card: c });
    return;
  }
  if (g.phase === "pass") {
    if (c >= 36) return toast("Submarines cannot be passed", true);
    S.ui.pick = S.ui.pick === c ? null : c;
    sfx.select();
    renderDock(st);
    return;
  }
  if (g.phase === "play" && myTurnPlay(st)) {
    if (performance.now() < S.busyUntil) return;
    if (!g.legal.includes(c)) return toast("You must follow the colour that was led", true);
    if (!g.trick.plays.length && (g.gate > 0 || g.holds.length) && performance.now() < S.gateEnd + (g.holds.length ? 1e9 : 0)) return toast("The crew may still send a sonar message: wait a moment", true);
    const risk = riskOf(st, c);
    if (risk && S.ui.warn !== c) {
      S.ui.warn = c;
      toast(risk, true);
      renderDock(st);
      return;
    }
    S.ui.warn = null;
    sfx.select();
    act({ type: "play", card: c });
  }
}

// A play that would lose the mission on the spot, so the first click only warns.
function riskOf(st, c) {
  const g = st.game;
  const rule = g.mission_info.rule;
  const lead = g.trick.plays.length === 0;
  if (rule === "no_lead" && lead && (suitOf(c) === 2 || suitOf(c) === 4)) return "Opening with a pink card or a submarine loses this mission. Click again to play it anyway.";
  if (rule === "yellow5") {
    const y5 = 31;
    const last = g.tricks.length === g.T - 1 && g.trick.plays.length === g.n - 1;
    if (c === y5 && !last) return "The yellow 5 must be the very last card. Click again to play it anyway.";
    if (c !== y5 && last && g.hand.includes(y5)) return "You must play the yellow 5 as the very last card. Click again to play this anyway.";
  }
  const mine = g.tasks.filter((t) => t.owner === st.you.seat);
  for (const t of mine) {
    const d = taskDef(t.id);
    if (d.lead && lead && d.lead.includes(suitOf(c))) return `That breaks your task “${d.text}”. Click again to play it anyway.`;
  }
  return null;
}

function openComm() {
  unlockAudio();
  S.ui.mode = "comm";
  S.ui.held = true;
  send({ type: "comm_hold" });
  renderDock(S.state);
}

function closeComm() {
  S.ui.mode = null;
  if (S.ui.held) send({ type: "comm_release" });
  S.ui.held = false;
  renderDock(S.state);
}

// ------------------------------------------------------------------ the clock
function tickTimer() {
  const el = document.getElementById("clock");
  if (!el || !S.timer.endAt) return;
  const left = Math.max(0, (S.timer.endAt - performance.now()) / 1000);
  const text = fmtTime(left);
  if (text !== S.timer.shown) {
    S.timer.shown = text;
    el.textContent = text;
    el.parentElement.classList.toggle("low", left <= 20);
    if (left <= 10 && left > 0) sfx.tick();
  }
  const bar = document.getElementById("clockbar");
  if (bar && S.timer.total) bar.style.transform = `scaleX(${Math.min(1, left / S.timer.total)})`;
}

// ------------------------------------------------------------------ history of tricks
function showHistory() {
  const st = S.state;
  const g = st?.game;
  if (!g) return;
  const rows = g.tricks.length
    ? g.tricks.map((tr) =>
        h(
          "div",
          { class: "hist-row" },
          h("span", { class: "hist-n" }, `${tr.idx + 1}`),
          h("div", { class: "hist-cards" }, tr.plays.map(([seat, c]) => h("div", { class: `hist-play${seat === tr.winner ? " win" : ""}` }, h("span", { class: "card sm", style: { backgroundImage: cardUrl(c) } }), h("small", {}, seatName(st, seat))))),
          h("span", { class: "hist-win" }, `🏆 ${seatName(st, tr.winner)}`),
        ),
      )
    : [h("p", { class: "hint center" }, "No trick has been played yet.")];
  let close = () => {};
  const box = h("div", { class: "modal history" }, h("h2", {}, "Tricks so far"), h("div", { class: "pad-scroll" }, rows), h("div", { class: "actions" }, h("button", { class: "btn primary", onclick: () => close() }, "Close")));
  close = openDialog(box);
}

// ------------------------------------------------------------------ the end of an attempt
function renderOverlay() {
  const st = S.state;
  const g = st?.game;
  const res = g?.result;
  const over = st?.status === "over" && res;
  const due = !S.ui.resultAt || performance.now() >= S.ui.resultAt;
  const shown = over && due;
  if (!shown || S.ui.resultHidden) {
    S.ui.resultClose?.(); // the summary is gone, or put aside
    S.ui.resultClose = null;
  }
  if (!shown) {
    overlay.replaceChildren();
    return;
  }
  if (S.ui.resultHidden) {
    // put aside to look at the table: keep a way back to it
    if (!overlay.firstChild) {
      overlay.replaceChildren(
        h("div", { class: `result-bar ${res.won ? "won" : "lost"}` }, h("span", {}, res.won ? "🏅 Mission accomplished" : "💥 Mission failed"), h("button", { class: "btn primary", onclick: () => ((S.ui.resultHidden = false), renderAll()) }, "Show summary")),
      );
    }
    return;
  }
  overlay.replaceChildren();
  if (S.ui.resultClose) return;
  const isHost = st.host === S.me;
  const m = g.mission_info;
  const won = res.won;
  const hostName = st.seats.find((x) => x.member === st.host)?.name || "the host";
  const hide = () => {
    S.ui.resultHidden = true;
    renderAll();
  };
  const failed = res.failed ? taskDef(res.failed.task) : null;
  const buttons = [];
  if (isHost) {
    if (won) buttons.push(h("button", { class: "btn primary big", onclick: () => (hide(), send({ type: "next" })) }, `Next mission ➜ ${m.number + 1}`));
    else {
      const count = h("input", { type: "checkbox", checked: true, id: "countit" });
      buttons.push(
        h("button", { class: "btn primary big", onclick: () => (hide(), send({ type: "retry", tasks: "same", count: count.checked })) }, "↻ Try again, same tasks"),
        m.fixed.length || m.difficulty == null ? null : h("button", { class: "btn", onclick: () => (hide(), send({ type: "retry", tasks: "new", count: count.checked })) }, "↻ Draw new tasks"),
        m.count_attempts ? h("label", { class: "countit", title: "If nobody could have avoided it, don't count the attempt" }, count, " count this attempt") : null,
      );
    }
    buttons.push(h("button", { class: "btn", onclick: () => (hide(), send({ type: "to_lobby" })) }, "Back to the lobby"));
  } else buttons.push(h("span", { class: "waiting" }, `Waiting for ${hostName} to choose what's next…`));
  const box = h(
    "div",
    { class: `modal over-modal ${won ? "won" : "lost"}` },
    h("div", { class: "over-head" }, h("div", { class: "trophy" }, won ? "🏅" : "💥"), h("h2", {}, won ? "Mission accomplished!" : "Mission failed"), h("p", { class: "sub" }, won ? (res.attempts != null ? `Mission ${m.number} took ${plural(res.attempts, "attempt")}${res.distress ? " (the distress signal counts as one)" : ""}.` : `Mission ${m.number} is done.`) : res.reason)),
    !won && failed ? h("div", { class: "over-task" }, taskCard(failed, { n: g.n, status: -1, big: true }), res.failed ? h("small", {}, `${seatName(st, res.failed.seat)}'s task`) : null) : null,
    !won && res.attempts != null ? h("p", { class: "attempts" }, `${plural(res.attempts, "failed attempt")} so far on this mission.`) : null,
    h("div", { class: "actions wrap" }, h("button", { class: "btn ghost", onclick: hide }, "Look at the table"), buttons),
  );
  S.ui.resultClose = openDialog(box, { dismissable: false });
  if (won) {
    sfx.win();
    bubbles(true);
  } else sfx.lose();
}

function bubbles(party) {
  if (calm.matches) return;
  const n = party ? 46 : 18;
  for (let i = 0; i < n; i++) {
    const size = 8 + Math.random() * 26;
    const b = h("i", { class: "bubble", style: { left: `${Math.random() * 100}%`, width: `${size}px`, height: `${size}px` } });
    fx.append(b);
    b.animate([{ transform: "translateY(0) scale(.6)", opacity: 0 }, { opacity: 0.85, offset: 0.15 }, { transform: `translate(${(Math.random() - 0.5) * 120}px, -110vh) scale(1)`, opacity: 0.2 }], { duration: 2800 + Math.random() * 2800, delay: Math.random() * 900, easing: "cubic-bezier(.3,.1,.5,1)" }).finished.then(() => b.remove(), () => b.remove());
  }
}

// ------------------------------------------------------------------ reactions
function showReaction(msg) {
  const el = document.querySelector(`.col[data-seat="${msg.seat}"] .avatar`) || document.querySelector(".brand");
  const r = el ? el.getBoundingClientRect() : { left: window.innerWidth / 2, top: 80, width: 0, height: 0 };
  const bit = h("div", { class: "reaction" }, msg.emoji);
  bit.style.left = `${r.left + r.width / 2}px`;
  bit.style.top = `${r.top}px`;
  fx.append(bit);
  bit.animate([{ transform: "translate(-50%, 0) scale(.6)", opacity: 0 }, { transform: "translate(-50%, -30px) scale(1.2)", opacity: 1, offset: 0.2 }, { transform: "translate(-50%, -90px) scale(1)", opacity: 0 }], { duration: 1800, easing: "ease-out" }).finished.then(() => bit.remove(), () => bit.remove());
}

// ------------------------------------------------------------------ animations
const rectOf = (el) => (el ? el.getBoundingClientRect() : null);
const q1 = (sel) => document.querySelector(sel);

function fly(node, from, to, { dur = 560, delay = 0, rot = 0, ease = "cubic-bezier(.3,.7,.25,1)", fade = false, scaleTo = 1 } = {}) {
  if (!from || !to) return Promise.resolve();
  node.style.cssText += `;position:fixed;left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px;margin:0;pointer-events:none;z-index:60;transform-origin:center`;
  fx.append(node);
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  const k = from.width / to.width;
  const anim = node.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(${-rot}deg)` }, { transform: `translate(0, 0) scale(${scaleTo}) rotate(0deg)`, opacity: fade ? 0 : 1 }], { duration: dur, delay, easing: ease, fill: "both" });
  return anim.finished.then(() => node.remove(), () => node.remove());
}

const faceNode = (c) => h("div", { class: "card flying", style: { backgroundImage: cardUrl(c) } });

async function runEvents(events, rects, st, stamp) {
  const live = () => S.anim === stamp;
  for (const ev of events) {
    if (!live()) return;
    switch (ev.kind) {
      case "deal":
        await animateDeal(rects);
        break;
      case "take": {
        sfx.take();
        const to = rectOf(q1(`.col .task[data-task="${ev.task}"]`));
        const from = rects?.task[ev.task] || rects?.stage;
        if (to && from) {
          const el = q1(`.col .task[data-task="${ev.task}"]`);
          el.style.visibility = "hidden";
          await fly(taskCard(taskDef(ev.task), { n: st.game.n }), from, to, { dur: 520 });
          el.style.visibility = "";
        }
        break;
      }
      case "play": {
        sfx.play();
        const el = q1(`.trickcard[data-card="${ev.card}"]`);
        const to = rectOf(el);
        const from = ev.seat === st.you.seat ? rects?.card[ev.card] : rects?.seat[ev.seat];
        if (el && to && from) {
          el.style.visibility = "hidden";
          await fly(faceNode(ev.card), from, to, { dur: 520, rot: (Math.random() - 0.5) * 30 });
          el.style.visibility = "";
          el.animate([{ transform: "scale(1.08)" }, { transform: "scale(1)" }], { duration: 160 });
        } else await sleep(260);
        break;
      }
      case "trick":
        await animateTrick(ev, st);
        break;
      case "comm": {
        sfx.ping();
        const el = q1(`.comm-card[data-key="cm${ev.card}"]`);
        const slot = q1(`.col[data-seat="${ev.seat}"] .sonar`);
        if (el) {
          el.animate([{ transform: "scale(.3)", opacity: 0 }, { transform: "scale(1.25)", opacity: 1, offset: 0.55 }, { transform: "scale(1)" }], { duration: 650, easing: "ease-out" });
          ping(el);
        } else if (slot) ping(slot);
        await sleep(MS.comm - 100);
        break;
      }
      case "task": {
        S.pending.delete(ev.task);
        const el = q1(`.task[data-task="${ev.task}"]`);
        renderCrew(S.state);
        const fresh = q1(`.col .task[data-task="${ev.task}"]`) || el;
        if (ev.status === "done") {
          sfx.taskDone();
          fresh?.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }], { duration: 520, easing: "ease-out" });
        } else {
          sfx.taskFail();
          fresh?.animate([{ transform: "translateX(0)" }, { transform: "translateX(-7px)" }, { transform: "translateX(7px)" }, { transform: "translateX(-5px)" }, { transform: "translateX(0)" }], { duration: 420 });
        }
        await sleep(MS.task - 200);
        break;
      }
      case "passed": {
        if (ev.card != null) {
          sfx.take();
          const el = q1(`.hand .card[data-card="${ev.card}"]`);
          if (el && st.you.seat === ev.to) el.animate([{ transform: "translateY(-40px) scale(1.3)", boxShadow: "0 0 24px #7fe9ff" }, { transform: "none" }], { duration: 900, easing: "ease-out" });
        }
        break;
      }
      case "start":
        await sleep(300);
        break;
      default:
        break;
    }
  }
}

function ping(el) {
  const r = el.getBoundingClientRect();
  for (let i = 0; i < 3; i++) {
    const ringEl = h("i", { class: "pingring", style: { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px` } });
    fx.append(ringEl);
    ringEl.animate([{ transform: "translate(-50%,-50%) scale(.2)", opacity: 0.9 }, { transform: "translate(-50%,-50%) scale(3.2)", opacity: 0 }], { duration: 1100, delay: i * 220, easing: "ease-out" }).finished.then(() => ringEl.remove(), () => ringEl.remove());
  }
}

async function animateDeal(rects) {
  sfx.deal();
  const stage = rects?.stage || q1("#stage")?.getBoundingClientRect();
  const cards = [...document.querySelectorAll(".hand .card")];
  const cx = stage ? stage.left + stage.width / 2 : window.innerWidth / 2;
  const cy = stage ? stage.top + stage.height / 2 : window.innerHeight / 2;
  cards.forEach((el, i) => {
    const r = el.getBoundingClientRect();
    el.animate([{ transform: `translate(${cx - r.left - r.width / 2}px, ${cy - r.top - r.height / 2}px) scale(.45) rotate(${(i % 2 ? 1 : -1) * 18}deg)`, opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: "none", opacity: 1 }], { duration: 560, delay: 200 + i * 80, easing: "cubic-bezier(.25,.8,.3,1)", fill: "backwards" });
  });
  for (const el of document.querySelectorAll(".col")) el.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: 80 + Number(el.dataset.seat) * 90, easing: "ease-out", fill: "backwards" });
  await sleep(MS.deal);
}

async function animateTrick(ev, st) {
  const winnerCol = q1(`.col[data-seat="${ev.winner}"]`);
  const cards = [...document.querySelectorAll(".trickcard")];
  await sleep(380);
  const winEl = q1(`.trickcard[data-card="${ev.plays.find(([s]) => s === ev.winner)?.[1]}"]`);
  winEl?.animate([{ filter: "brightness(1)" }, { filter: "brightness(1.5)" }, { filter: "brightness(1)" }], { duration: 420 });
  document.querySelector(`.slot[data-slot="${ev.winner}"]`)?.classList.add("win");
  await sleep(430);
  sfx.collect();
  const target = rectOf(winnerCol?.querySelector(".avatar")) || rectOf(winnerCol);
  const flights = cards.map((el, i) => {
    const r = el.getBoundingClientRect();
    const clone = faceNode(Number(el.dataset.card));
    el.style.visibility = "hidden";
    return fly(clone, r, target ? { left: target.left, top: target.top, width: r.width, height: r.height } : r, { dur: 520, delay: i * 40, ease: "cubic-bezier(.5,0,.8,.4)", scaleTo: 0.25, fade: true });
  });
  await Promise.all(flights);
  S.linger = null;
  renderCrew(S.state);
  renderStage(S.state);
  winnerCol?.querySelector('[data-key^="won"]')?.animate([{ transform: "scale(1.9)" }, { transform: "scale(1)" }], { duration: 400 });
}

// ------------------------------------------------------------------ boot
async function boot() {
  try {
    const res = await fetch(`${BASE}api/config`);
    S.config = await res.json();
    S.bots = S.config.bots || [];
    S.tasks = new Map(S.config.tasks.map((t) => [t.id, t]));
  } catch {
    app.replaceChildren(h("div", { class: "center-msg" }, h("p", {}, "Cannot reach the server.")));
    return;
  }
  router();
}

boot();
