import { frameLoop, leaveRoom, socketUrl } from "/static/shared/platform.js";
import { copyText, h, morph, openDialog, toast } from "/static/shared/dom.js";
import { captureRects, dealIn, holdsFor, runEvents, yourTurnBanner } from "./anim.js";
import { installCardDefs, installScenery } from "./cards.js";
import { renderOverlay, renderScorePanel, showReaction } from "./final.js";
import { renderLobby } from "./lobby.js";
import { installDefs } from "./pieces.js";
import { showRules } from "./rules.js";
import { getVolume, isMuted, setMuted, setVolume, sfx, unlockAudio } from "./sound.js";
import { $, BASE, calm, eventMs, freshUi, hooks, plural, S, saveName, URL_TOKEN, colorOf } from "./state.js";
import { renderDock, renderTable, tickTimer } from "./table.js";

// The turn timer only draws frames while a timer is running (`tickTimer`, kicked after every render).
const kickTimer = frameLoop(tickTimer, () => S.timer.endAt && S.state?.status === "playing");

const SUMMARY_DELAY = 1700;
const app = document.getElementById("app");
const overlay = document.getElementById("overlay");

const ADJECTIVES = ["Sunny", "Quiet", "Mossy", "Misty", "Brave", "Gentle", "Wandering", "Cheerful", "Curious", "Patient"];
const NOUNS = ["Gardener", "Botanist", "Hiker", "Birder", "Tracker", "Painter", "Shepherd", "Naturalist", "Forager", "Scout"];
const pickOne = (xs) => xs[Math.floor(Math.random() * xs.length)];
const suggestName = () => `${pickOne(ADJECTIVES)} ${pickOne(NOUNS)}`;

// ------------------------------------------------------------------ routing + socket
function router() {
  const match = location.pathname.match(/\/r\/([A-Za-z0-9]{4,8})\/?$/);
  overlay.replaceChildren();
  if (match) enterRoom(match[1].toUpperCase());
  else leaveRoom();
}
window.addEventListener("popstate", router);

function brandMark(cls = "") {
  return h("span", { class: `brand-mark ${cls}` }, brandSvg());
}

function brandSvg() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.innerHTML = `<rect width="100" height="100" rx="22" fill="#123946"/><ellipse cx="50" cy="66" rx="30" ry="12" fill="#1b6f9f"/><circle cx="50" cy="60" r="30" fill="#35a4d6"/><circle cx="50" cy="50" r="30" fill="#f7c32f"/><path d="M33 56 q17 -26 34 0" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>`;
  return svg;
}

function logo() {
  return h("div", { class: "logo small" }, brandMark("logo-mark"), h("span", { class: "logo-word" }, "Harmonies"));
}

async function enterRoom(code) {
  closeSocket();
  Object.assign(S, { code, state: null, log: [], fatal: null, me: null, connected: false, retry: 0, queue: [], busyUntil: 0, layout: "", last: {}, vis: null });
  S.hold.clear();
  S.ui = freshUi();
  document.title = `Harmonies · ${code}`;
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
      S.ui.pending = false;
      toast(msg.message, true);
      sfx.error();
      if (S.state) render();
      break;
    case "fatal":
      S.fatal = msg.message;
      closeSocket();
      app.replaceChildren(h("div", { class: "center-msg" }, h("div", {}, logo(), h("h2", {}, msg.message), h("p", {}, "Tables close a while after everyone has left."), h("button", { class: "btn primary big", onclick: () => leaveRoom() }, "Back to the start"))));
      break;
  }
}

// ------------------------------------------------------------------ states and the animation queue
// A state that arrives while the previous one is still being animated waits for it, so a move is never shown
// before the one before it has landed.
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
  if (S.queue.length > 3) S.queue = [S.queue.pop()]; // far behind: jump to the newest
  process(next, S.queue.length > 0);
  if (S.queue.length) schedulePump();
}

function process(next, skip = false) {
  const prev = S.state;
  const events = next.event?.events || [];
  const live = !!prev && !skip && !document.hidden && !calm.matches && next.game && prev.game && next.event?.kind === "move" && prev.seq < next.seq;
  const rects = live ? captureRects() : null;
  S.state = next;
  S.anim++;
  S.ui.pending = false;
  if (!prev) renderFeed();
  const g = next.game;
  if (g && g.time_left != null) {
    S.timer.endAt = performance.now() + g.time_left * 1000;
    S.timer.total = g.time_total;
  } else S.timer.endAt = 0;
  if (next.status !== prev?.status) {
    S.ui.summaryHidden = false;
    S.ui.summaryAt = next.status === "game_over" && prev?.status === "playing" ? performance.now() + SUMMARY_DELAY + eventMs(events) : 0;
    if (S.ui.summaryAt) setTimeout(renderOverlay, S.ui.summaryAt - performance.now() + 30);
  }
  const fresh = next.event?.kind === "game_start";
  if (fresh) {
    S.ui = { ...freshUi(), sideOpen: S.ui.sideOpen, unread: S.ui.unread };
    S.last = {};
  }
  syncUi(next);
  if (live) S.hold = holdsFor(events);
  else if (!fresh) S.hold.clear();
  render();
  if (fresh && !document.hidden && !calm.matches) {
    S.busyUntil = performance.now() + 2300;
    dealIn();
  } else if (live && events.length) {
    S.busyUntil = performance.now() + eventMs(events);
    runEvents(events, rects, next, S.anim);
  }
  afterApply(prev, next);
}

// Forget what the player had chosen when the situation has changed.
function syncUi(next) {
  const g = next.game;
  const me = g?.me;
  if (!me?.my_turn || g?.took == null) S.ui.selColor = null;
  else if (!g.hand.includes(S.ui.selColor)) S.ui.selColor = g.hand[0] ?? null;
  if (!me?.can_swap) S.ui.swap = false;
  if (S.ui.view != null && !next.seats[S.ui.view]) S.ui.view = null;
  if (S.ui.lit && g?.phase !== "over" && !g) S.ui.lit = null;
}

function afterApply(prev, next) {
  const was = prev?.game;
  const now = next.game;
  if (!now) return;
  const mine = now.me?.my_turn && !(was?.me?.my_turn && was.turn === now.turn);
  if (mine) {
    setTimeout(() => {
      sfx.turn();
      yourTurnBanner();
    }, S.busyUntil > performance.now() ? S.busyUntil - performance.now() + 60 : 120);
    if (document.hidden) document.title = "🔔 Your turn! · Harmonies";
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) document.title = S.code ? `Harmonies · ${S.code}` : "Harmonies";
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
        S.ws?.send(JSON.stringify({ type: "chat", text }));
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
      h("main", { class: "main", id: "main" }, h("div", { class: "center-msg" }, h("p", {}, "Setting up the table…"))),
      // The chat and the log live in a drawer that stays closed until someone opens it with the 💬 button.
      h(
        "aside",
        { class: "side", id: "side", "aria-label": "Chat and table log" },
        h("div", { class: "side-head" }, "Chat & log", h("button", { class: "icon-btn", onclick: toggleSide, title: "Close the chat" }, "✕")),
        h("div", { class: "feed", id: "feed" }),
        h("div", { class: "reactions" }, (S.config.reactions || []).map((emoji) => h("button", { title: "React", onclick: () => S.ws?.send(JSON.stringify({ type: "react", emoji })) }, emoji))),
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
  if (S.ui.sideOpen) {
    const feed = $("#feed");
    if (feed) feed.scrollTop = feed.scrollHeight;
  }
}

function feedEntry(entry) {
  const time = new Date(entry.ts * 1000).toLocaleTimeString();
  if (entry.kind === "chat") return h("div", { class: "entry chat", title: time }, h("b", {}, entry.name), ": ", entry.text);
  const st = S.state;
  const color = entry.seat != null && st?.seats[entry.seat] ? colorOf(st, entry.seat) : null;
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

function infoText(st) {
  const g = st?.game;
  if (st?.status === "lobby" || !g) return "Lobby";
  if (g.phase === "over") return "Game over";
  return `Round ${g.round}${g.solo ? "" : ""} · ${plural(g.pouch, "token")} in the pouch${g.final ? " · final round" : ""}`;
}

function renderTop() {
  const top = $("#topbar");
  if (!top) return;
  const st = S.state;
  const inGame = st && st.status !== "lobby";
  const before = [
    h("span", { class: "brand" }, brandMark("brand-mark-top"), h("span", { class: "brand-word" }, "Harmonies")),
    h("span", { class: "chip code", title: "Copy table code", onclick: copyCode }, "📋 ", S.code),
    h("button", { class: "btn primary small invite-btn", title: `Copy the invite link (${inviteUrl()})`, onclick: copyInvite }, "🔗 ", h("span", { class: "invite-label" }, "Copy invite link")),
    h("span", { class: "round-info" }, infoText(st)),
    h("span", { class: "spacer" }),
    iconBtn("📖", "Rule book", () => showRules("play")),
  ];
  const after = [inGame ? iconBtn("📊", "Score pad", toggleScore, "score-btn") : null, iconBtn("💬", "Chat & log (hidden until you open it)", toggleSide, "chat-btn", S.ui.unread), iconBtn("⋯", "Menu", toggleMenu)];
  if (volumeControl.parentNode !== top) top.replaceChildren(h("span", { class: "top-l" }), volumeControl, h("span", { class: "top-r" }));
  morph(top.firstChild, before);
  morph(top.lastChild, after);
  const menu = document.getElementById("menu");
  if (!S.ui.menu) menu?.remove();
  else if (menu) morph(menu, [...renderMenu().childNodes]);
  else document.body.append(renderMenu());
}

function toggleScore() {
  S.ui.scoreOpen = !S.ui.scoreOpen;
  $("#scorepanel")?.classList.toggle("open", S.ui.scoreOpen);
  if (S.ui.scoreOpen) renderScorePanel(S.state);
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
    item("📖 Rule book", () => showRules("play")),
    item("🐾 All the animals", () => showRules("animals")),
    item("📱 Continue on another device", async () => {
      const url = `${inviteUrl()}?me=${S.token}`;
      const ok = await copyText(url);
      toast(ok ? "Personal link copied. Open it on your other device (don't share it!)" : url, !ok);
    }),
    item("✏️ Change my name", async () => {
      const name = await askName("Change your name", true);
      if (name) S.ws?.send(JSON.stringify({ type: "rename", name }));
    }),
    isHost && st?.status !== "lobby"
      ? item("⏹ End game, back to lobby", () => {
          if (confirm("End the current game for everyone?")) S.ws?.send(JSON.stringify({ type: "to_lobby" }));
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
  const base = S.config.public_url || (local && S.config.lan_url) || location.origin;
  return `${base.replace(/\/$/, "")}/r/${S.code}`;
}

async function copyCode() {
  const ok = await copyText(S.code);
  toast(ok ? `Table code ${S.code} copied` : `Table code: ${S.code}`, !ok);
}

async function copyInvite() {
  const ok = await copyText(inviteUrl());
  toast(ok ? "Invite link copied. Send it to your friends!" : inviteUrl(), !ok);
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
    close = openDialog(h("div", { class: "modal" }, h("h2", {}, title), h("p", { class: "sub" }, "Pick a name the other players will see."), h("form", { onsubmit: done }, input, h("div", { class: "actions" }, h("button", { class: "btn primary", type: "submit" }, "Let's play!")))), { dismissable, onClose: () => resolve(null) });
    input.focus();
  });
}

// ------------------------------------------------------------------ render
function render() {
  const st = S.state;
  renderTop();
  const main = $("#main");
  if (!st || !main) return;
  if (st.status === "lobby") {
    ensureLayout("lobby", main);
    renderLobby(st, main);
  } else {
    ensureLayout("table", main);
    renderTable(st);
    renderScorePanel(st);
  }
  renderOverlay();
  kickTimer();
}

function ensureLayout(name, main) {
  if (S.layout === name) return;
  S.layout = name;
  if (name === "lobby") {
    main.replaceChildren();
    return;
  }
  main.replaceChildren(
    h(
      "div",
      { class: "table", id: "table" },
      h("aside", { class: "rail left", id: "players" }),
      h("section", { class: "stage" }, h("div", { class: "stage-body", id: "stage-body" }), h("div", { class: "dock", id: "dock" })),
      h("aside", { class: "market", id: "market" }),
      h("aside", { class: `rail right${S.ui.scoreOpen ? " open" : ""}`, id: "scorepanel" }),
    ),
  );
}

hooks.render = render;
hooks.renderDock = renderDock;
hooks.renderTop = renderTop;
hooks.renderOverlay = renderOverlay;

async function boot() {
  installDefs();
  installScenery();
  installCardDefs();
  try {
    const res = await fetch(`${BASE}api/config`);
    S.config = await res.json();
    S.bots = S.config.bots || [];
  } catch {
    app.replaceChildren(h("div", { class: "center-msg" }, h("p", {}, "Cannot reach the server.")));
    return;
  }
  router();
}

boot();
