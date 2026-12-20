import { frameLoop, gameBase, leaveRoom, NAME_KEY, socketUrl, TOKEN_KEY } from "/static/shared/platform.js";
import { copyText, h, morph, openDialog, toast } from "/static/shared/dom.js";
import { COLOR_NAMES, PAINT_DEFS, RES_NAMES, SCI_NAMES, cardBack, cardFace, cardLines, ic, tokenFace, wonderFace, wonderLines } from "./art.js";
import { buildTrack } from "./board.js";
import { installIcons } from "./icons.js";
import { rulesDialog } from "./rules.js";
import { getVolume, isMuted, setMuted, setVolume, sfx, unlockAudio } from "./sound.js";

// The turn timer only draws frames while a timer is running (`tickTimer`, kicked after every render).
const kickTimer = frameLoop(tickTimer, () => S.timer.endAt && S.state?.status === "playing");

const BASE = gameBase(import.meta.url); // /g/<key>/: this game's server routes
const app = document.getElementById("app");
const overlay = document.getElementById("overlay");
const URL_TOKEN = takeTokenFromUrl();
const ROMAN = ["", "I", "II", "III"];
const CITY_COLORS = ["brown", "grey", "blue", "green", "yellow", "red", "purple"];
const SCI_ORDER = ["globe", "wheel", "sundial", "mortar", "square", "quill", "law"];
const MS = { card: 700, age: 1500, token: 650 };
const SEAT_COLOR = ["#d9a441", "#4aa3b8"];

const S = {
  cfg: null,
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
  timer: { endAt: 0, total: 0 },
  queue: [],
  busyUntil: 0,
  drainTimer: 0,
  timers: new Set(),
  parts: null,
  cw: 90,
};
localStorage.setItem(TOKEN_KEY, S.token);

function freshUi() {
  return { sel: null, menu: false, sideOpen: false, pending: false, promptKey: "", unread: 0, anim: false, discardOpen: false, detail: null, overHidden: false };
}

function takeTokenFromUrl() {
  const t = new URLSearchParams(location.search).get("me");
  if (!t || !/^[0-9a-f]{16,64}$/.test(t)) return null;
  history.replaceState({}, "", location.pathname);
  return t;
}

function newToken() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

const ADJECTIVES = ["Bold", "Wise", "Swift", "Clever", "Golden", "Patient", "Cunning", "Noble", "Stately", "Bright"];
const NOUNS = ["Architect", "Pharaoh", "Strategist", "Builder", "Scribe", "Admiral", "Mason", "Consul", "Sage", "Merchant"];
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const suggestName = () => `${pick(ADJECTIVES)} ${pick(NOUNS)}`;

function saveName(name) {
  name = (name || "").trim().slice(0, 20);
  if (!name) return S.name;
  S.name = name;
  localStorage.setItem(NAME_KEY, name);
  return name;
}

const $ = (sel) => document.querySelector(sel);
const seatName = (st, seat) => st.seats[seat]?.name || "?";
const botInfo = (key) => S.bots.find((b) => b.key === key);
const bottomSeat = (st) => st.you.seat ?? 0; // the seat shown on the left: yours, or the first player for watchers
const card = (id) => S.cfg.cards[id];
const wonder = (id) => S.cfg.wonders[id];
const later = (fn, ms) => {
  const t = setTimeout(() => {
    S.timers.delete(t);
    fn();
  }, ms);
  S.timers.add(t);
};
const clearTimers = () => {
  for (const t of S.timers) clearTimeout(t);
  S.timers.clear();
};
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

// ------------------------------------------------------------------ routing / socket
function router() {
  const match = location.pathname.match(/\/r\/([A-Za-z0-9]{4,8})\/?$/);
  overlay.replaceChildren();
  if (match) enterRoom(match[1].toUpperCase());
  else leaveRoom();
}
window.addEventListener("popstate", router);

async function enterRoom(code) {
  closeSocket();
  clearTimers();
  Object.assign(S, { code, state: null, log: [], fatal: null, me: null, connected: false, retry: 0, queue: [], busyUntil: 0, parts: null });
  S.ui = freshUi();
  document.title = `7 Wonders Duel · ${code}`;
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
    S.reconnectTimer = setTimeout(connect, Math.min(8000, 400 * 2 ** S.retry++));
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

function act(action) {
  S.ui.sel = null;
  S.ui.pending = true;
  hideZoom();
  send({ type: "action", action });
  render();
}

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
      S.queue.push(msg);
      drain();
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
      S.ui.pending = false;
      toast(msg.message, true);
      sfx.error();
      if (S.state) render();
      break;
    case "fatal":
      S.fatal = msg.message;
      closeSocket();
      app.replaceChildren(h("div", { class: "center-msg" }, h("div", {}, h("h2", {}, msg.message), h("p", {}, "Tables close a while after everyone has left."), h("button", { class: "btn primary big", onclick: () => leaveRoom() }, "Start a new table"))));
      break;
  }
}

// ------------------------------------------------------------------ states arrive in order and wait for animations
function drain() {
  clearTimeout(S.drainTimer);
  const wait = S.busyUntil - performance.now();
  if (wait > 8) {
    S.drainTimer = setTimeout(drain, wait);
    return;
  }
  const next = S.queue.shift();
  if (!next) return;
  applyState(next);
  if (S.queue.length) S.drainTimer = setTimeout(drain, Math.max(0, S.busyUntil - performance.now()));
}

function applyState(next) {
  const prev = S.state;
  const events = next.event?.events || [];
  const live = prev?.game && next.game && next.status !== "lobby" && prev.status !== "lobby" && !document.hidden && S.queue.length < 3 && S.parts;
  const ghosts = live ? captureCards(events) : {};
  S.state = next;
  S.ui.pending = false;
  const g = next.game;
  if (g && g.time_left != null) {
    S.timer.endAt = performance.now() + g.time_left * 1000;
    S.timer.total = g.time_total;
  } else S.timer.endAt = 0;
  if (next.event?.kind === "game_start") {
    S.ui = { ...freshUi(), sideOpen: S.ui.sideOpen, unread: S.ui.unread };
    S.parts = null;
    if (!document.hidden) sfx.shuffle();
  }
  if (next.status === "lobby") S.parts = null;
  const plan = live ? timeline(events, prev, next) : { items: [], total: 0 };
  if (calm.matches) plan.total = Math.min(plan.total, 250);
  S.busyUntil = performance.now() + plan.total;
  S.ui.anim = plan.total > 0;
  render();
  if (live) runTimeline(plan, ghosts);
  if (plan.total > 0)
    later(() => {
      S.ui.anim = false;
      render();
    }, plan.total + 30);
  afterApply(prev, next, plan.total);
}

function afterApply(prev, next, delay) {
  if (isMine(next) && !(prev && isMine(prev))) {
    later(() => sfx.turn(), Math.max(0, delay - 100));
    if (document.hidden) document.title = "🔔 Your turn! · 7 Wonders Duel";
  }
  if (next.status === "game_over" && prev?.status === "playing") {
    const g = next.game;
    const won = g.winner != null && g.winner === next.you.seat;
    later(() => {
      renderOverlay();
      if (next.you.seat == null || g.winner == null) sfx.fanfare();
      else if (won) sfx.fanfare();
      else sfx.lose();
    }, delay);
  }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && S.code) document.title = `7 Wonders Duel · ${S.code}`;
});

// ------------------------------------------------------------------ animations: events replayed over the final state
function timeline(events, prev, next) {
  const items = [];
  let t = 0;
  for (const ev of events) {
    switch (ev.kind) {
      case "build":
      case "discard":
      case "wonder":
        items.push({ at: t, ev, dur: MS.card });
        t += MS.card;
        break;
      case "age":
        if (prev.game.age !== 0) {
          items.push({ at: t, ev, dur: MS.age });
          t += MS.age;
        }
        break;
      case "token":
        items.push({ at: t, ev, dur: MS.token });
        t += MS.token;
        break;
      case "coins":
      case "loot":
      case "pawn":
      case "destroy":
      case "revive":
      case "again":
        items.push({ at: Math.max(0, t - 120), ev, dur: 0 });
        break;
    }
  }
  return { items, total: t };
}

function captureCards(events) {
  const out = {};
  for (const ev of events) {
    if (ev.slot == null) continue;
    const el = document.querySelector(`.slot[data-slot="${ev.slot}"] .card`);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    out[ev.slot] = { rect: r, node: el.cloneNode(true) };
  }
  return out;
}

function runTimeline(plan, ghosts) {
  for (const item of plan.items) later(() => playItem(item.ev, ghosts), item.at);
}

function playItem(ev, ghosts) {
  const st = S.state;
  switch (ev.kind) {
    case "build":
    case "discard":
    case "wonder": {
      const g = ghosts[ev.slot];
      const dest = ev.kind === "discard" ? $("#discard-btn") : ev.kind === "wonder" ? document.querySelector(`[data-wonder="${ev.wonder}"]`) : document.querySelector(`.chip[data-card="${ev.card}"]`);
      if (ev.kind === "discard") sfx.discard();
      else sfx[ev.kind === "wonder" ? "wonder" : "card"]();
      if (g && dest) fly(g, dest, MS.card - 60);
      break;
    }
    case "coins": {
      const a = document.querySelector(`.city[data-seat="${ev.seat}"] .coins`);
      if (a) floatText(a, `${ev.n > 0 ? "+" : "−"}${Math.abs(ev.n)}`, ev.n > 0 ? "gain" : "loss");
      (ev.n > 0 ? sfx.coins : sfx.loseCoin)();
      break;
    }
    case "loot": {
      const a = document.querySelector(`.city[data-seat="${ev.victim}"] .coins`);
      if (a && ev.lost) floatText(a, `−${ev.lost}`, "loss");
      sfx.loot();
      break;
    }
    case "pawn":
      sfx.shield();
      break;
    case "age":
      banner(`Age ${ROMAN[ev.age]}`);
      sfx.age();
      break;
    case "token": {
      const el = document.querySelector(`.city[data-seat="${ev.seat}"] [data-token="${ev.token}"]`);
      if (el) pop(el);
      sfx.token();
      break;
    }
    case "again":
      sfx.extra();
      banner(`${seatName(st, ev.seat)} plays again`, 1100);
      break;
    case "destroy":
    case "revive": {
      const el = document.querySelector(`.chip[data-card="${ev.card}"]`);
      if (el) pop(el);
      break;
    }
  }
}

function fly(ghost, dest, dur) {
  const to = dest.getBoundingClientRect();
  const el = ghost.node;
  const r = ghost.rect;
  Object.assign(el.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: "0", zIndex: 90, pointerEvents: "none", transformOrigin: "top left" });
  document.body.append(el);
  const prev = dest.style.visibility;
  dest.style.visibility = "hidden";
  const sx = Math.max(0.15, to.width / r.width);
  const sy = Math.max(0.15, to.height / r.height);
  const anim = el.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${to.left - r.left}px, ${to.top - r.top}px) scale(${sx}, ${sy})`, opacity: 0.9 }], { duration: calm.matches ? 1 : dur, easing: "cubic-bezier(.3,.7,.3,1)", fill: "forwards" });
  const done = () => {
    el.remove();
    dest.style.visibility = prev;
  };
  anim.onfinish = done;
  anim.oncancel = done;
}

function floatText(anchor, text, cls) {
  const r = anchor.getBoundingClientRect();
  const el = h("div", { class: `float ${cls}`, style: { left: `${r.left + r.width / 2}px`, top: `${r.top}px` } }, text);
  document.body.append(el);
  setTimeout(() => el.remove(), 1400);
}

function pop(el) {
  el.classList.remove("popped");
  void el.offsetWidth;
  el.classList.add("popped");
  setTimeout(() => el.classList.remove("popped"), 1000);
}

function banner(text, ms = MS.age) {
  const el = h("div", { class: "age-banner" }, h("span", {}, text));
  document.body.append(el);
  setTimeout(() => el.remove(), ms);
}

// ------------------------------------------------------------------ shell, top bar, menu
function buildShell() {
  app.replaceChildren(
    h(
      "div",
      { class: "shell" },
      h("header", { class: "topbar", id: "topbar" }),
      h("main", { class: "main", id: "main" }, h("div", { class: "center-msg" }, h("p", {}, "Gathering the Wonders…"))),
      // The log, the chat and the emoji live in one drawer that stays closed until somebody opens it with the 💬 button.
      h("aside", { class: "side", id: "side", "aria-label": "Chat and table log" }, h("div", { class: "side-head" }, "Chat & log", h("button", { class: "icon-btn", onclick: toggleSide, title: "Close" }, "✕")), h("div", { class: "feed", id: "feed" }), h("div", { class: "reactions", id: "reactions" }), chatForm()),
    ),
    h("div", { id: "conn", class: "conn-banner hidden" }, "Reconnecting…"),
    h("div", { id: "zoom", class: "zoom hidden" }),
  );
  renderTop();
  renderReactions();
}

function renderConn() {
  $("#conn")?.classList.toggle("hidden", S.connected || !!S.fatal || !S.code);
}

function iconBtn(icon, title, onclick, cls = "", badge = 0) {
  return h("button", { class: `icon-btn ${cls}`, title, "aria-label": title, onclick }, icon, badge ? h("span", { class: "badge-dot" }, badge) : null);
}

const volumeControl = (() => {
  const btn = h("button", { class: "icon-btn" });
  const range = h("input", { type: "range", min: 0, max: 100, step: 1, class: "vol-range", "aria-label": "Volume" });
  const pct = h("span", { class: "vol-pct" });
  const sync = () => {
    const vol = getVolume();
    const off = isMuted() || vol === 0;
    btn.textContent = off ? "🔇" : vol < 0.4 ? "🔉" : "🔊";
    btn.title = off ? "Sound off. Click to turn on" : "Click to mute";
    range.value = String(Math.round(vol * 100));
    pct.textContent = off ? "off" : `${Math.round(vol * 100)}%`;
  };
  btn.addEventListener("click", () => {
    unlockAudio();
    if (isMuted() || getVolume() === 0) {
      setMuted(false);
      if (getVolume() === 0) setVolume(0.8);
      sync();
      sfx.coin();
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
  return h("div", { class: "vol" }, btn, h("div", { class: "vol-pop" }, h("span", {}, "🔈"), range, pct));
})();

function renderTop() {
  const top = $("#topbar");
  if (!top) return;
  const st = S.state;
  const g = st?.game;
  let info = "";
  if (st?.status === "lobby") info = "Lobby";
  else if (g?.phase === "draft") info = "Choosing Wonders";
  else if (g) info = `Age ${ROMAN[g.age]}`;
  const before = [h("span", { class: "brand" }, "7 Wonders Duel"), h("span", { class: "chip code", title: "Copy table code", onclick: copyCode }, "📋 ", S.code), h("span", { class: "round-info" }, info), h("span", { class: "spacer" }), st?.status === "lobby" ? h("button", { class: "btn primary small invite-btn", title: `Copy the invite link (${inviteUrl()})`, onclick: copyInvite }, "🔗 ", h("span", { class: "invite-label" }, "Copy invite link")) : null, iconBtn("❓", "How to play", () => rulesDialog(S.cfg))].filter(Boolean);
  const after = [iconBtn("💬", "Chat, reactions and the table log (hidden until you open it)", toggleSide, "chat-btn", S.ui.sideOpen ? 0 : S.ui.unread), iconBtn("⋯", "Menu", toggleMenu)];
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
    h("button", { onclick: () => {
      S.ui.menu = false;
      renderTop();
      fn();
    } }, label);
  return h(
    "div",
    { class: "menu", id: "menu" },
    item("🔗 Copy invite link", copyInvite),
    item("📱 Continue on another device", async () => {
      const ok = await copyText(`${inviteUrl()}?me=${S.token}`);
      toast(ok ? "Personal link copied. Open it on your other device (don't share it!)" : "Could not copy", !ok);
    }),
    item("✏️ Change my name", async () => {
      const name = await askName("Change your name", true);
      if (name) send({ type: "rename", name });
    }),
    isHost && st?.status !== "lobby"
      ? item("⏹ End game, back to lobby", () => {
          if (confirm("End the current game for everyone?")) send({ type: "to_lobby" });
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

function inviteUrl() {
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const base = S.cfg.public_url || (local && S.cfg.lan_url) || location.origin;
  return `${base.replace(/\/$/, "")}/r/${S.code}`;
}

async function copyCode() {
  const ok = await copyText(S.code);
  toast(ok ? `Table code ${S.code} copied` : `Table code: ${S.code}`, !ok);
}

async function copyInvite() {
  const ok = await copyText(inviteUrl());
  toast(ok ? "Invite link copied. Send it to your opponent!" : inviteUrl(), !ok);
}

function askName(title, dismissable = false) {
  return new Promise((resolve) => {
    const suggestion = S.name || suggestName();
    const input = h("input", { class: "text", value: S.name, placeholder: suggestion, maxlength: 20, style: { width: "100%" } });
    let close = null;
    const done = (e) => {
      e?.preventDefault();
      const name = saveName(input.value || suggestion);
      close();
      resolve(name);
    };
    close = openDialog(h("div", { class: "modal" }, h("h2", {}, title), h("p", { class: "sub" }, "Pick a name your opponent will see."), h("form", { onsubmit: done }, input, h("div", { class: "actions" }, h("button", { class: "btn primary", type: "submit" }, "Join the table")))), { dismissable, onClose: () => resolve(null) });
    input.focus();
  });
}

// ------------------------------------------------------------------ log, chat (hidden until asked for), reactions
function richText(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(/\[\[(card|wonder|token):([^\]]+)\]\]/g)) {
    out.push(text.slice(last, m.index));
    const [, kind, id] = m;
    if (kind === "card" && card(id)) out.push(h("span", { class: `chip-ref c-${card(id).color}`, "data-card": id }, card(id).name));
    else if (kind === "wonder" && wonder(id)) out.push(h("span", { class: "chip-ref chip-wonder", "data-wonder": id }, wonder(id).name));
    else if (kind === "token" && S.cfg.tokens[id]) out.push(h("span", { class: "chip-ref chip-token", "data-token": id }, S.cfg.tokens[id].name));
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return out;
}

function feedEntry(entry) {
  if (entry.kind === "chat") return h("div", { class: "entry chat" }, h("b", {}, entry.name), ": ", entry.text);
  const dot = entry.seat != null && S.state?.seats[entry.seat] ? h("span", { class: "who", style: { background: SEAT_COLOR[entry.seat] } }) : null;
  return h("div", { class: "entry log" }, dot, richText(entry.text));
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
  while (feed.children.length > 300) feed.firstChild.remove();
  if (atBottom || entry.member === S.me) feed.scrollTop = feed.scrollHeight;
}

function chatForm() {
  const input = h("input", { class: "text", placeholder: "Say something…", maxlength: 240, enterkeyhint: "send" });
  return h("form", { class: "chat-form", onsubmit: (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    send({ type: "chat", text });
    input.value = "";
  } }, input, h("button", { class: "btn small" }, "Send"));
}

function renderReactions() {
  const box = $("#reactions");
  if (box && !box.firstChild) box.append(...(S.cfg.reactions || []).map((emoji) => h("button", { title: "React", onclick: () => send({ type: "react", emoji }) }, emoji)));
}

function toggleSide() {
  S.ui.sideOpen = !S.ui.sideOpen;
  if (S.ui.sideOpen) S.ui.unread = 0;
  $("#side")?.classList.toggle("open", S.ui.sideOpen);
  renderTop();
  if (S.ui.sideOpen) {
    const feed = $("#feed");
    if (feed) feed.scrollTop = feed.scrollHeight;
    renderReactions();
  }
}

function showReaction(msg) {
  if (msg.member === S.me) {
    const plate = document.querySelector(`.city[data-seat="${msg.seat}"] .pname`);
    const r = (plate || document.body).getBoundingClientRect();
    const el = h("div", { class: "reaction", style: { left: `${r.left + 20}px`, top: `${r.top}px` } }, msg.emoji);
    document.body.append(el);
    setTimeout(() => el.remove(), 2200);
    return;
  }
  const name = (msg.seat != null && S.state?.seats[msg.seat]?.name) || "Someone";
  const box = (document.querySelector(".center") || document.body).getBoundingClientRect();
  const el = h("div", { class: "reaction big", style: { left: `${box.left + box.width / 2}px`, top: `${box.top + box.height / 2}px` } }, h("span", { class: "emo" }, msg.emoji), h("span", { class: "from" }, name));
  document.body.append(el);
  sfx.chat();
  setTimeout(() => el.remove(), 2800);
}

// ------------------------------------------------------------------ render
function render() {
  renderTop();
  const st = S.state;
  const main = $("#main");
  if (!st || !main) return;
  if (st.status === "lobby") renderLobby(st, main);
  else renderTable(st, main);
  renderOverlay();
  kickTimer();
}

function avatar(s, i) {
  const label = s.bot ? "🤖" : (s.name || "?").trim().charAt(0).toUpperCase();
  return h("span", { class: `avatar seat${i} ${s.bot ? "bot" : s.connected ? "online" : "offline"}` }, label);
}

function renderLobby(st, main) {
  S.parts = null;
  const isHost = st.host === S.me;
  const mySeat = st.you.seat;
  const n = st.seats.length;
  const hostName = st.seats.find((s) => s.member === st.host)?.name || st.spectators.find((s) => s.member === st.host)?.name || "the host";
  const random = st.settings.first === "random";
  const seatRows = [];
  st.seats.forEach((s, i) => {
    const bot = s.bot ? botInfo(s.bot) : null;
    const isMe = i === mySeat;
    if (i === 1) seatRows.push(h("div", { class: "versus-line" }, "AGAINST"));
    seatRows.push(
      h("div", { class: `seat-row seat${i}` }, avatar(s, i), h("span", { class: "name" }, s.name), h("span", { class: "tag" }, random ? "first player drawn at the start" : i === 0 ? "first player" : "second player"), s.member === st.host ? h("span", { class: "tag host" }, "Host") : null, isMe ? h("span", { class: "tag you" }, "You") : null, bot ? h("span", { class: "tag stars", title: bot.description }, "★".repeat(bot.stars)) : null, !s.bot && !s.connected ? h("span", { class: "tag" }, "offline") : null, isMe ? h("button", { class: "icon-btn", title: "Leave seat (watch instead)", onclick: () => send({ type: "stand" }) }, "⏏") : null, isHost && !isMe ? h("button", { class: "icon-btn", title: "Remove", onclick: () => send({ type: "remove_seat", seat: i }) }, "✕") : null),
    );
  });
  if (n < 2) seatRows.push(h("div", { class: "seat-empty" }, n === 0 ? "Two empty seats" : "Empty seat: send the link or add a bot"));
  const spectators = st.spectators.filter((s) => s.connected);
  const seatsPanel = h(
    "div",
    { class: "panel" },
    h("h3", {}, "The players", h("small", {}, `${n} / 2`)),
    h("div", { class: "seat-list" }, seatRows),
    spectators.length ? h("p", { class: "waiting" }, "Watching: ", spectators.map((s) => s.name).join(", ")) : null,
    mySeat == null && n < 2 ? h("div", { style: { marginTop: "10px" } }, h("button", { class: "btn primary", onclick: () => send({ type: "sit" }) }, "Take a seat")) : null,
    isHost && n < 2 ? h("div", { class: "seat-tools" }, S.bots.map((b) => h("button", { class: "btn small bot-add", "data-key": `bot-${b.key}`, title: `${b.label}: ${b.description}`, onclick: () => send({ type: "add_bot", bot: b.key }) }, "🤖+ ", b.label, " ", h("span", { class: "stars" }, "★".repeat(b.stars))))) : null,
  );
  const set = st.settings;
  const change = (k, v) => send({ type: "settings", changes: { [k]: v } });
  const select = (k, options) =>
    h("select", { class: "select", disabled: !isHost, onchange: (e) => change(k, isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value)) }, options.map(([value, label]) => {
      const opt = h("option", { value }, label);
      opt.selected = String(set[k]) === String(value);
      return opt;
    }));
  const row = (label, help, control) => h("div", { class: "setting" }, h("span", { class: "label" }, label, h("small", {}, help)), control);
  const settingsPanel = h(
    "div",
    { class: "panel" },
    h("h3", {}, "Table rules", isHost ? null : h("small", {}, "set by the host")),
    h("div", { class: "settings" },
      row("First player", "Chooses the first Wonder and opens Age I", select("first", [["random", "Drawn at random"], ["fixed", "As seated (first seat)"]])),
      row("Turn timer", "The autopilot finishes your turn when time runs out", select("turn_timer", [[0, "Off"], [30, "30 s"], [60, "1 min"], [90, "90 s"], [180, "3 min"], [300, "5 min"]])),
      row("Bot speed", "How fast bots play", select("bot_speed", [["slow", "Relaxed"], ["normal", "Normal"], ["fast", "Fast"]])),
    ),
  );
  const actions = isHost
    ? h("div", { class: "lobby-actions" }, h("button", { class: "btn", disabled: n < 2, onclick: () => send({ type: "swap" }), title: "Swap the seats" }, "🔀 Swap seats"), h("button", { class: "btn primary big", disabled: n < 2, onclick: () => send({ type: "start" }) }, n < 2 ? "Waiting for an opponent" : "🏛️ Begin the duel"))
    : h("div", { class: "lobby-actions" }, h("span", { class: "waiting" }, `Waiting for ${hostName} to start the game…`));
  morph(main, h("section", { class: "lobby", id: "lobby" }, h("div", { class: "lobby-hero" }, h("h1", {}, "7 Wonders Duel"), h("p", {}, "Raise four Wonders, grow your city and win by the sword, by science or by points.")), h("div", { class: "lobby-grid" }, seatsPanel, h("div", { class: "lobby-col" }, settingsPanel)), actions));
}

// ------------------------------------------------------------------ the table
const isMine = (st) => !!st && st.status === "playing" && !!st.game && !st.game.over && st.game.legal.length > 0 && !S.ui.pending;
const canAct = (st) => isMine(st) && !S.ui.anim;
const actor = (g) => (g.pending ? g.pending.seat : g.current);

function ensureTable(main) {
  if (S.parts && main.querySelector(".table")) return S.parts;
  const parts = { track: buildTrack() };
  const table = h(
    "div",
    { class: "table" },
    h("section", { class: "board", id: "board" }, parts.track.el, h("div", { class: "ptokens", id: "ptokens" })),
    h("section", { class: "city me", id: "city-me" }),
    h("section", { class: "center", id: "center" }, h("div", { class: "statusbar", id: "statusbar" }), h("div", { class: "stage", id: "stage" })),
    h("section", { class: "city opp", id: "city-opp" }),
  );
  main.replaceChildren(table);
  S.parts = parts;
  S.layoutKey = "";
  S.watch?.disconnect();
  S.watch = new ResizeObserver(() => layout());
  S.watch.observe(table.querySelector("#stage"));
  return parts;
}

function renderTable(st, main) {
  const parts = ensureTable(main);
  const g = st.game;
  const me = bottomSeat(st);
  parts.track.update(g, me, [seatName(st, me), seatName(st, 1 - me)]);
  morph($("#ptokens"), [h("span", { class: "pt-label" }, "Progress"), ...g.board_tokens.map((t) => tokenFace(S.cfg.tokens[t], { key: `bt-${t}`, cls: pickableToken(st, t) ? "pickable" : "" }))]);
  morph($("#city-me"), cityNodes(st, me));
  morph($("#city-opp"), cityNodes(st, 1 - me));
  $("#city-me").dataset.seat = me;
  $("#city-opp").dataset.seat = 1 - me;
  renderStatus(st);
  renderStage(st);
  layout();
}

const pickableToken = (st, t) => {
  const p = st.game.pending;
  return !!p && p.kind === "progress" && p.options.includes(t) && canAct(st);
};

// ---- the two cities
function cityNodes(st, seat) {
  const g = st.game;
  const s = st.seats[seat] || { name: "?" };
  const sc = g.score?.[seat];
  const mine = seat === st.you.seat;
  const turn = !g.over && actor(g) === seat && g.phase !== "over";
  const sci = g.science[seat];
  const distinct = Object.keys(sci).length;
  const head = h(
    "div",
    { class: `c-head ${turn ? "turn" : ""}`, "data-key": "head" },
    avatar({ ...s, connected: s.connected }, seat),
    h("div", { class: "who" }, h("b", { class: "pname" }, s.name, mine ? " (you)" : ""), h("small", {}, seat === 0 ? "first player" : "second player", s.bot ? ` · ${botInfo(s.bot)?.label ?? "bot"}` : "", s.autoplay ? " · autopilot" : "", !s.bot && !s.connected ? " · offline" : "")),
    h("span", { class: "coins", title: "Coins" }, ic("coin"), h("b", {}, g.coins[seat])),
    sc ? h("span", { class: "vp", title: scoreTip(sc) }, ic("laurel"), h("b", {}, sc.total)) : null,
  );
  const science = h("div", { class: "c-sci", "data-key": "sci", title: `${distinct} of 6 different scientific symbols: six win the game` }, SCI_ORDER.map((k) => h("span", { class: `sci ${sci[k] ? "on" : ""} ${sci[k] >= 2 ? "pair" : ""}`, "data-key": k, title: SCI_NAMES[k] }, ic(`sci-${k}`), sci[k] > 1 ? h("i", {}, sci[k]) : null)), h("span", { class: "sci-n" }, `${distinct}/6`));
  const market = h("div", { class: "c-market", "data-key": "market" }, ...[..."cwsgp"].map((r) => h("span", { class: "res-chip", "data-key": r, title: `${RES_NAMES[r]}: you produce ${g.fixed[seat][r] || 0}; buying one costs ${g.prices[seat][r]} coins` }, ic(`res-${r}`), g.fixed[seat][r] ? h("i", { class: "n" }, g.fixed[seat][r]) : null, h("b", {}, g.prices[seat][r]))), ...g.choices[seat].map((c, i) => h("span", { class: "choice-chip", "data-key": `ch${i}`, title: `Produces one of: ${[...c].map((r) => RES_NAMES[r]).join(", ")} each turn` }, [...c].map((r) => ic(`res-${r}`)))));
  const tokens = g.tokens[seat].length ? h("div", { class: "c-tokens", "data-key": "tokens" }, g.tokens[seat].map((t) => tokenFace(S.cfg.tokens[t], { key: `tk-${t}` }))) : null;
  const wonders = h("div", { class: "c-wonders", "data-key": "wonders" }, g.wonders[seat].map((w) => wonderFace(wonder(w.id), { built: w.built, key: `w-${w.id}` })));
  const rows = CITY_COLORS.map((col) => {
    const ids = g.cards[seat].filter((id) => card(id).color === col);
    return ids.length ? h("div", { class: `c-row c-${col}`, "data-key": `row-${col}` }, h("span", { class: "dot", title: COLOR_NAMES[col] }), ids.map((id) => chip(card(id)))) : null;
  }).filter(Boolean);
  return [head, science, market, tokens, wonders, h("div", { class: "c-cards", "data-key": "cards" }, rows.length ? rows : h("p", { class: "empty" }, "No buildings yet"))];
}

function scoreTip(sc) {
  return `Victory points: military ${sc.military}, civilian ${sc.blue}, scientific ${sc.green}, commercial ${sc.yellow}, guilds ${sc.purple}, Wonders ${sc.wonders}, Progress ${sc.progress}, coins ${sc.coins}`;
}

function chip(c) {
  const eff = [];
  if (c.prod) eff.push(...[...c.prod].map((r) => ic(`res-${r}`, "res")));
  if (c.choice) eff.push(...[...c.choice].map((r) => ic(`res-${r}`, "res")));
  if (c.trade) eff.push(ic("coin"), ...[...c.trade].map((r) => ic(`res-${r}`, "res")));
  if (c.shields) eff.push(h("span", { class: "n-shield" }, ic("shield"), h("b", {}, c.shields)));
  if (c.science) eff.push(ic(`sci-${c.science}`, "sci"));
  if (c.gain || c.per || c.guild) eff.push(ic(c.guild ? "crown" : "coin"));
  if (c.vp) eff.push(h("span", { class: "n-vp" }, c.vp));
  return h("button", { class: `chip c-${c.color}`, "data-card": c.id, "data-key": c.id, title: c.name, onclick: () => showDetail({ card: c.id }) }, eff.slice(0, 3), c.gives ? ic(`chain-${c.gives}`, "ch") : null);
}

// ---- status line above the table
function renderStatus(st) {
  const g = st.game;
  const mine = isMine(st);
  const a = actor(g);
  let text;
  let sub = "";
  if (g.over) text = g.winner == null ? "Shared victory" : `${seatName(st, g.winner)} wins`;
  else if (g.pending && mine) text = { wonder: "Choose a Wonder", progress: "Choose a Progress token", destroy: "Discard one of their cards", revive: "Build a card from the discard pile", first: `Who opens Age ${ROMAN[g.age]}?` }[g.pending.kind];
  else if (g.pending) text = `${seatName(st, a)} is ${{ wonder: "choosing a Wonder", progress: "choosing a Progress token", destroy: "choosing a card to discard", revive: "choosing a card to revive", first: "choosing who opens the Age" }[g.pending.kind]}…`;
  else if (mine) text = "Your turn";
  else text = `${seatName(st, a)}${st.seats[a]?.bot ? " is thinking…" : "'s turn"}`;
  if (mine && !g.pending && g.phase === "play") sub = "Pick a highlighted card";
  if (g.again && !g.over) sub = "plays again after this";
  morph($("#statusbar"), [
    h("span", { class: `st-dot seat${a}` }),
    h("b", { class: "st-text" }, text),
    sub ? h("small", { class: "st-sub" }, sub) : null,
    h("span", { class: "spacer" }),
    S.timer.endAt ? h("span", { class: "turn-timer" }, h("i", {})) : null,
    g.over && S.ui.overHidden ? h("button", { class: "btn small primary", id: "show-result", onclick: () => {
      S.ui.overHidden = false;
      S.ui.promptKey = "";
      renderOverlay();
    } }, "Show the result") : null,
    g.phase !== "draft" ? h("span", { class: "st-chip", title: "Seven Wonders are built in all; the eighth is returned to the box" }, ic("wonder"), `${g.wonders.flat().filter((w) => w.built).length}/7`) : null,
    g.phase !== "draft" ? h("button", { class: "st-chip btn-chip", id: "discard-btn", title: "The discard pile is open to both players", onclick: () => {
      S.ui.discardOpen = true;
      renderOverlay();
    } }, ic("trash"), g.discard.length) : null,
  ]);
}

// ---- the stage: the Wonder draft or the card structure
function renderStage(st) {
  const g = st.game;
  const stage = $("#stage");
  if (g.phase === "draft") {
    const mine = canAct(st) && g.pending?.kind === "wonder";
    const inner = h("div", { class: "draft", "data-key": "draft" }, h("h3", {}, "Wonder selection"), h("p", { class: "tip" }, "Eight Wonders will be built or left unbuilt over the game, but only seven can ever stand. Each of you takes four."), h("p", { class: "tip" }, mine ? "Click a Wonder to read what it does; Choose takes it." : "Click a Wonder to read what it does."), h("div", { class: "offer" }, g.offer.map((id) => h("div", { class: `offer-card ${mine ? "pickable" : ""}`, "data-key": id }, h("div", { class: "offer-face", title: "What does it do?", onclick: () => showDetail({ wonder: id, offer: true }) }, wonderFace(wonder(id), { cls: "big" })), mine ? h("button", { class: "btn primary small offer-choose", onclick: () => act({ type: "pick_wonder", wonder: id }) }, "Choose") : null))));
    morph(stage, [inner]);
    return;
  }
  const layout = S.cfg.layouts[g.age];
  if (!layout) return;
  const xs = layout.map((s) => s.x);
  const xmin = Math.min(...xs);
  const xmax = Math.max(...xs);
  const rows = Math.max(...layout.map((s) => s.row)) + 1;
  const costs = Object.fromEntries((g.costs || []).map((c) => [c.slot, c]));
  const open = canAct(st) && !g.pending;
  const slots = g.slots.map((sl, i) => {
    if (!sl.present) return null;
    const spot = layout[i];
    const c = sl.card ? card(sl.card) : null;
    const cost = costs[i];
    const free = sl.free;
    const badge = open && free && cost ? h("div", { class: `afford ${cost.build == null ? "no" : ""}` }, cost.build == null ? "—" : cost.chain ? "free" : cost.build === 0 ? "free" : [ic("coin"), cost.build]) : null;
    return h("div", { class: `slot ${free ? "free" : "covered"} ${open && free ? "open" : ""}`, "data-slot": i, "data-key": `a${g.age}s${i}`, style: { "--x": String((spot.x - xmin) / 2), "--r": String(spot.row), zIndex: spot.row + 1 }, onclick: () => c && onSlot(st, i) }, c ? cardFace(c) : cardBack(g.age), badge);
  });
  const wrap = h("div", { class: "struct", "data-key": "struct", style: { "--cols": String((xmax - xmin) / 2 + 1), "--rows": String(rows) } }, slots);
  morph(stage, [wrap]);
}

function layout() {
  const stage = $("#stage");
  const st = S.state;
  const g = st?.game;
  if (!stage || !g || g.phase === "draft" || !S.cfg.layouts[g.age]) return;
  const spots = S.cfg.layouts[g.age];
  const xs = spots.map((s) => s.x);
  const cols = (Math.max(...xs) - Math.min(...xs)) / 2 + 1;
  const rows = Math.max(...spots.map((s) => s.row)) + 1;
  const r = stage.getBoundingClientRect();
  const w = r.width - 8;
  const hgt = r.height - 8;
  const byW = w / cols;
  const byH = hgt / (1.42 + (rows - 1) * 0.6 * 1.42);
  const stacked = window.matchMedia("(max-width: 1000px)").matches;
  const cw = Math.max(46, Math.min(124, Math.floor(stacked ? byW : Math.min(byW, byH > 0 ? byH : byW))));
  if (cw !== S.cw) {
    S.cw = cw;
    stage.style.setProperty("--cw", `${cw}px`);
  }
  if (!stage.style.getPropertyValue("--cw")) stage.style.setProperty("--cw", `${cw}px`);
}

function onSlot(st, i) {
  const g = st.game;
  const sl = g.slots[i];
  if (!sl.card) return;
  if (!canAct(st) || g.pending || !sl.free) {
    showDetail({ card: sl.card });
    return;
  }
  sfx.select();
  S.ui.sel = { slot: i, card: sl.card };
  renderOverlay();
}

// ------------------------------------------------------------------ dialogs
function modal(title, sub, body, cls = "") {
  return h("div", { class: "backdrop prompt-bd" }, h("div", { class: `modal prompt ${cls}` }, h("h2", {}, title), sub ? h("p", { class: "sub" }, sub) : null, body));
}

function showDetail(d) {
  S.ui.detail = d;
  renderOverlay();
}

function closeAll() {
  S.ui.sel = null;
  S.ui.detail = null;
  S.ui.discardOpen = false;
  renderOverlay();
}

function renderOverlay() {
  const st = S.state;
  if (!st?.game) {
    overlay.replaceChildren();
    return;
  }
  const g = st.game;
  const p = g.pending;
  let key = "";
  let content = null;
  if (g.over && st.status === "game_over" && !S.ui.anim && !S.ui.overHidden) {
    key = `over:${g.winner}:${g.turn}`;
    content = overDialog(st);
  } else if (S.ui.discardOpen) {
    key = `discard:${g.discard.length}`;
    content = discardDialog(st);
  } else if (S.ui.detail) {
    key = `detail:${JSON.stringify(S.ui.detail)}`;
    content = detailDialog(S.ui.detail);
  } else if (p && canAct(st) && ["progress", "destroy", "revive", "first"].includes(p.kind)) {
    key = `p:${g.turn}:${p.kind}:${p.options.join(",")}`;
    content = promptDialog(st, p);
  } else if (S.ui.sel && !p && !g.over) {
    key = `sel:${S.ui.sel.card}:${canAct(st)}:${g.coins[0]}:${g.coins[1]}:${g.turn}`;
    content = pickDialog(st, S.ui.sel);
  }
  if (!content) {
    if (S.ui.promptKey || overlay.firstChild) overlay.replaceChildren();
    S.ui.promptKey = "";
    return;
  }
  if (key === S.ui.promptKey) return;
  S.ui.promptKey = key;
  overlay.replaceChildren(content);
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && (S.ui.sel || S.ui.detail || S.ui.discardOpen)) closeAll();
});

const coinChip = (n) => h("span", { class: "inline-coin" }, ic("coin"), h("b", {}, n));

function dismissable(content) {
  content.addEventListener("click", (e) => {
    if (e.target === content) closeAll();
  });
  return content;
}

function detailDialog(d) {
  if (d.card) {
    const c = card(d.card);
    return dismissable(h("div", { class: "backdrop pick-bd" }, h("div", { class: "pick" }, h("div", { class: "pk-face", style: { "--w": "240px" } }, cardFace(c)), h("div", { class: "pk-info" }, h("h2", {}, c.name), h("p", { class: `kind c-${c.color}` }, COLOR_NAMES[c.color], ` · Age ${ROMAN[c.age]}${c.color === "purple" ? " · Guild" : ""}`), h("ul", { class: "lines" }, cardLines(c).map((l) => h("li", {}, l))), costText(c), h("div", { class: "pk-actions" }, h("button", { class: "btn", onclick: closeAll }, "Close"))))));
  }
  if (d.wonder) {
    const w = wonder(d.wonder);
    return dismissable(h("div", { class: "backdrop pick-bd" }, h("div", { class: "pick wide" }, h("div", { class: "pk-face wonder-face", style: { "--w": "300px" } }, wonderFace(w)), h("div", { class: "pk-info" }, h("h2", {}, w.name), h("ul", { class: "lines" }, wonderLines(w).map((l) => h("li", {}, l))), h("p", { class: "cost-line" }, "Cost to build later: ", [...w.cost].map((r) => ic(`res-${r}`, "res"))), wonderActions(d)))));
  }
  const t = S.cfg.tokens[d.token];
  return dismissable(h("div", { class: "backdrop pick-bd" }, h("div", { class: "pick" }, h("div", { class: "pk-face" }, tokenFace(t, { w: 120 })), h("div", { class: "pk-info" }, h("h2", {}, t.name), h("p", {}, t.text), h("div", { class: "pk-actions" }, h("button", { class: "btn", onclick: closeAll }, "Close"))))));
}

/** The buttons under a Wonder's description: in the draft, the player choosing may take it from there. */
function wonderActions(d) {
  const st = S.state;
  const g = st?.game;
  const choosing = d.offer && g?.phase === "draft" && canAct(st) && g.pending?.kind === "wonder" && g.offer.includes(d.wonder);
  if (!choosing) return h("div", { class: "pk-actions" }, h("button", { class: "btn", onclick: closeAll }, "Close"));
  return h("div", { class: "pk-actions" }, h("button", { class: "btn primary", onclick: () => { closeAll(); act({ type: "pick_wonder", wonder: d.wonder }); } }, "Choose this Wonder"), h("button", { class: "btn", onclick: closeAll }, "Back"));
}

function costText(c) {
  const parts = [];
  if (c.needs) parts.push(h("span", {}, "Free with ", ic(`chain-${c.needs}`, "ch"), " (", c.needs, ") · "));
  if (!c.coins && !c.cost && !c.needs) return h("p", { class: "cost-line" }, "Cost: free");
  return h("p", { class: "cost-line" }, "Cost: ", c.coins ? coinChip(c.coins) : null, [...(c.cost || "")].map((r) => ic(`res-${r}`, "res")), c.needs ? [" or the ", ic(`chain-${c.needs}`, "ch"), " ", c.needs, " symbol"] : null);
}

function pickDialog(st, sel) {
  const g = st.game;
  const c = card(sel.card);
  const cost = (g.costs || []).find((x) => x.card === sel.card);
  const mine = canAct(st) && cost;
  const gain = 2 + g.cards[st.you.seat ?? 0].filter((id) => card(id).color === "yellow").length;
  const buildLabel = !cost ? "" : cost.chain ? "Build for free (chain)" : cost.build === 0 ? "Build (free)" : cost.build == null ? `Not enough coins: it costs ${cost.price}` : `Build for ${cost.build} coin${cost.build === 1 ? "" : "s"}`;
  const wonders = mine ? g.wonders[st.you.seat].filter((w) => !w.built) : [];
  const wonderRows = wonders.map((w) => {
    const pay = cost.wonders[w.id];
    const full = g.wonders.flat().filter((x) => x.built).length >= 7;
    return h("button", { class: "btn wonder-pick", disabled: pay == null || full, onclick: () => act({ type: "wonder", card: sel.card, wonder: w.id }) }, h("b", {}, wonder(w.id).name), h("span", { class: `wp-cost ${pay == null ? "short" : ""}`, title: pay == null ? `You need ${cost.wonder_prices[w.id]} coins, you have ${g.coins[st.you.seat]}` : "" }, pay == null ? [ic("coin"), cost.wonder_prices[w.id]] : pay === 0 ? "free" : [ic("coin"), pay]), h("span", { class: "wp-res" }, [...wonder(w.id).cost].map((r) => ic(`res-${r}`, "res"))));
  });
  return dismissable(
    h("div", { class: "backdrop pick-bd" }, h("div", { class: "pick" }, h("div", { class: "pk-face", style: { "--w": "240px" } }, cardFace(c)), h("div", { class: "pk-info" }, h("h2", {}, c.name), h("p", { class: `kind c-${c.color}` }, COLOR_NAMES[c.color], ` · Age ${ROMAN[c.age]}`), h("ul", { class: "lines" }, cardLines(c).map((l) => h("li", {}, l))), costText(c),
      mine ? h("div", { class: "pk-actions col" },
        h("button", { class: "btn primary", disabled: cost.build == null, onclick: () => act({ type: "build", card: sel.card }) }, buildLabel),
        h("button", { class: "btn", onclick: () => act({ type: "discard", card: sel.card }) }, "Discard for ", coinChip(`+${gain}`)),
        wonders.length ? h("div", { class: "wonder-picks" }, h("h4", {}, "Or use it to raise a Wonder"), wonderRows) : g.wonders.flat().filter((x) => x.built).length >= 7 ? h("p", { class: "tip" }, "Seven Wonders are built: no more can be raised.") : null,
        h("button", { class: "btn ghost", onclick: closeAll }, "Close"),
      ) : h("div", { class: "pk-actions" }, h("button", { class: "btn", onclick: closeAll }, "Close"))))),
  );
}

function discardDialog(st) {
  const g = st.game;
  return dismissable(h("div", { class: "backdrop pick-bd" }, h("div", { class: "pick discard-view" }, h("div", { class: "pk-info full" }, h("h2", {}, "Discard pile"), h("p", { class: "sub" }, g.discard.length ? `${g.discard.length} cards. Both players may look at the pile at any time.` : "Nothing has been discarded yet."), h("div", { class: "grid cards" }, g.discard.map((id) => h("div", { class: "g-item", onclick: () => showDetail({ card: id }) }, cardFace(card(id), { w: 86 })))), h("div", { class: "pk-actions" }, h("button", { class: "btn", onclick: closeAll }, "Close"))))));
}

function promptDialog(st, p) {
  const g = st.game;
  if (p.kind === "progress") {
    const lib = p.source === "library";
    return modal(lib ? "The Great Library" : "Progress token", lib ? "Three tokens were set aside at the start. Take one; the other two go back to the box." : "You gathered a pair of identical scientific symbols. Take a Progress token.", h("div", { class: "grid tokens" }, p.options.map((t) => h("button", { class: "tok-pick", "data-token": t, onclick: () => act({ type: "pick_token", token: t }) }, tokenFace(S.cfg.tokens[t], { w: 86 }), h("b", {}, S.cfg.tokens[t].name), h("small", {}, S.cfg.tokens[t].text)))));
  }
  if (p.kind === "destroy") return modal("Discard a card", `Choose one of your opponent's ${p.color} cards to put in the discard pile.`, h("div", { class: "grid cards" }, p.options.map((id) => h("button", { class: "card-pick", "data-card": id, onclick: () => act({ type: "pick_destroy", card: id }) }, cardFace(card(id), { w: 92 })))));
  if (p.kind === "revive") return modal("The Mausoleum", "Choose a card from the discard pile and build it for free.", h("div", { class: "grid cards" }, p.options.map((id) => h("button", { class: "card-pick", "data-card": id, onclick: () => act({ type: "pick_revive", card: id }) }, cardFace(card(id), { w: 92 })))));
  const you = st.you.seat;
  const weak = g.pawn === 0 ? "You played the last card of the Age" : "Your military is the weaker";
  return modal(`Who opens Age ${ROMAN[g.age]}?`, `${weak}, so you choose.`, h("div", { class: "choices" }, h("button", { class: "btn primary big", "data-choice": "me", onclick: () => act({ type: "choose_first", seat: you }) }, "I begin"), h("button", { class: "btn big", "data-choice": "opp", onclick: () => act({ type: "choose_first", seat: 1 - you }) }, `${seatName(st, 1 - you)} begins`)));
}

function overDialog(st) {
  const g = st.game;
  const you = st.you.seat;
  const won = g.winner != null && g.winner === you;
  const title = g.winner == null ? "A shared victory" : you == null ? `${seatName(st, g.winner)} wins` : won ? "You win!" : "You lose";
  const rows = [["military", "Military"], ["blue", "Civilian (blue)"], ["green", "Scientific (green)"], ["yellow", "Commercial (yellow)"], ["purple", "Guilds"], ["wonders", "Wonders"], ["progress", "Progress tokens"], ["coins", "Coins (3 = 1 point)"], ["total", "Total"]];
  const table = h("table", { class: "score" }, h("thead", {}, h("tr", {}, h("th", {}), [0, 1].map((i) => h("th", { class: g.winner === i ? "win" : "" }, seatName(st, i))))), h("tbody", {}, rows.map(([k, label]) => h("tr", { class: k === "total" ? "total" : "" }, h("td", {}, label), [0, 1].map((i) => h("td", {}, g.score[i][k]))))));
  const isHost = st.host === S.me;
  return h("div", { class: "backdrop over-bd" }, h("div", { class: "modal over" }, h("h2", {}, title), h("p", { class: "sub" }, g.win_reason[0].toUpperCase() + g.win_reason.slice(1)), table, h("div", { class: "actions" }, isHost ? h("button", { class: "btn primary", onclick: () => send({ type: "play_again" }) }, "Play again") : null, isHost ? h("button", { class: "btn", onclick: () => send({ type: "to_lobby" }) }, "Back to the lobby") : null, h("button", { class: "btn ghost", onclick: () => {
    S.ui.overHidden = true;
    overlay.replaceChildren();
    S.ui.promptKey = "";
    renderStatus(S.state);
  } }, "Look at the table"))));
}

// ------------------------------------------------------------------ hover zoom for cards, Wonders and tokens
let zoomFor = null;
function hideZoom() {
  zoomFor = null;
  $("#zoom")?.classList.add("hidden");
}
function showZoom(el) {
  if (zoomFor === el) return;
  const zoom = $("#zoom");
  if (!zoom || !S.cfg) return;
  let face = null;
  if (el.dataset.card) face = cardFace(card(el.dataset.card), { w: 190 });
  else if (el.dataset.wonder) face = wonderFace(wonder(el.dataset.wonder), { w: 260 });
  else if (el.dataset.token) face = tokenFace(S.cfg.tokens[el.dataset.token], { w: 110, label: true });
  if (!face) return;
  zoomFor = el;
  zoom.replaceChildren(face);
  zoom.classList.remove("hidden");
  const r = el.getBoundingClientRect();
  const zr = zoom.getBoundingClientRect();
  const left = r.right + 10 + zr.width < innerWidth ? r.right + 10 : Math.max(6, r.left - zr.width - 10);
  zoom.style.left = `${left}px`;
  zoom.style.top = `${Math.min(Math.max(6, r.top - 10), innerHeight - zr.height - 6)}px`;
}
document.addEventListener("pointerover", (e) => {
  if (e.pointerType === "touch") return;
  const el = e.target.closest?.(".chip[data-card], .city [data-wonder], .city [data-token], #ptokens [data-token], .chip-ref");
  if (el && !el.closest(".zoom")) showZoom(el);
  else if (!e.target.closest?.(".zoom")) hideZoom();
});
document.addEventListener("click", (e) => {
  const w = e.target.closest?.(".city [data-wonder], .chip-ref[data-wonder]");
  const t = e.target.closest?.(".city [data-token], #ptokens [data-token], .chip-ref[data-token]");
  const c = e.target.closest?.(".chip-ref[data-card]");
  if (e.target.closest(".tok-pick")) return;
  if (t && !t.closest(".pickable")) showDetail({ token: t.dataset.token });
  else if (w) showDetail({ wonder: w.dataset.wonder });
  else if (c) showDetail({ card: c.dataset.card });
  else if (t?.closest(".pickable")) return;
});

function tickTimer() {
  const left = Math.max(0, S.timer.endAt - performance.now());
  const frac = S.timer.total ? left / (S.timer.total * 1000) : 0;
  for (const el of document.querySelectorAll(".turn-timer i")) {
    el.style.transform = `scaleX(${frac})`;
    el.parentElement.classList.toggle("low", left < 10000);
  }
}

for (const ev of ["pointerdown", "keydown"]) window.addEventListener(ev, unlockAudio, { capture: true });

// ------------------------------------------------------------------ boot
async function boot() {
  installIcons(PAINT_DEFS);
  S.cfg = await fetch(`${BASE}api/config`).then((r) => r.json());
  router();
}
boot().catch((e) => {
  console.error(e);
  app.replaceChildren(h("div", { class: "center-msg" }, h("p", {}, "Could not load the game. Is the server running?")));
});
