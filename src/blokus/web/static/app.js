import { frameLoop, leaveRoom, socketUrl } from "/static/shared/platform.js";
import { copyText, h, morph, openDialog, s, toast } from "/static/shared/dom.js";
import { banner, confirmPlace, deselect, drawRemote, flip, passText, resetZoom, rotate, zoomBy } from "./board.js";
import { renderOverlay, showReaction } from "./final.js";
import { renderLobby } from "./lobby.js";
import { showRules } from "./rules.js";
import { getVolume, isMuted, setMuted, setVolume, sfx, unlockAudio } from "./sound.js";
import { $, BASE, calm, eventMs, freshUi, hooks, plural, S, saveName, URL_TOKEN, variantOf } from "./state.js";
import { ensureTableLayout, renderDock, renderTable, renderTray, tickTimer } from "./table.js";

// The turn timer only draws frames while a timer is running (`tickTimer`, kicked after every render).
const kickTimer = frameLoop(tickTimer, () => S.timer.endAt && S.state?.status === "playing");

const SUMMARY_DELAY = 1500;
const app = document.getElementById("app");
const overlay = document.getElementById("overlay");

const ADJECTIVES = ["Sharp", "Quiet", "Clever", "Brave", "Steady", "Bold", "Swift", "Cheerful", "Curious", "Patient"];
const NOUNS = ["Builder", "Planner", "Architect", "Tiler", "Mason", "Strategist", "Pioneer", "Surveyor", "Puzzler", "Scout"];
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

function brandSvg() {
  const svg = s(
    "svg",
    { viewBox: "0 0 100 100" },
    s("rect", { width: 100, height: 100, rx: 22, fill: "#0f1830" }),
    s("rect", { x: 14, y: 14, width: 36, height: 36, rx: 6, fill: "#2b6fe0" }),
    s("rect", { x: 50, y: 14, width: 36, height: 36, rx: 6, fill: "#f4c21c" }),
    s("rect", { x: 50, y: 50, width: 36, height: 36, rx: 6, fill: "#e2412f" }),
    s("rect", { x: 14, y: 50, width: 36, height: 36, rx: 6, fill: "#2aa04a" }),
  );
  return svg;
}
const brandMark = (cls = "") => h("span", { class: `brand-mark ${cls}` }, brandSvg());
const logo = () => h("div", { class: "logo small" }, brandMark("logo-mark"), h("span", { class: "logo-word" }, "Blokus"));

async function enterRoom(code) {
  closeSocket();
  Object.assign(S, { code, state: null, log: [], fatal: null, me: null, connected: false, retry: 0, queue: [], busyUntil: 0, layout: "", live: false });
  S.ui = freshUi();
  document.title = `Blokus · ${code}`;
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
    case "aim": {
      // The player on turn moves a piece over the board. Dropped when it belongs to a move we have not reached yet.
      const g = S.state?.game;
      if (!g || g.phase !== "playing" || msg.moves !== g.moves || msg.seat === S.state.you.seat) break;
      S.remoteAim = msg.cells ? { color: msg.color, cells: msg.cells } : null;
      drawRemote();
      break;
    }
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
  const live = !!prev && !skip && !document.hidden && next.game && prev.game && next.event?.kind === "move" && prev.seq < next.seq;
  S.state = next;
  S.remoteAim = next.game?.aim || null;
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
    S.layout = ""; // a new game: a fresh board
  }
  syncUi(prev, next);
  S.live = live;
  render();
  S.live = false;
  if (fresh && !document.hidden && !calm.matches) {
    S.busyUntil = performance.now() + 900;
    const wrap = $("#board-wrap");
    wrap?.classList.add("dealing");
    setTimeout(() => wrap?.classList.remove("dealing"), 900);
  } else if (live && events.length) {
    S.busyUntil = performance.now() + eventMs(events);
    celebrate(events);
  }
  afterApply(prev, next);
}

// Sounds and banners for the events of a move (the pieces animate themselves when the board renders them).
function celebrate(events) {
  let at = 0;
  for (const ev of events) {
    if (ev.kind === "place") {
      setTimeout(() => sfx.place(), at);
      at += 700;
    } else if (ev.kind === "undo") {
      sfx.undo();
    } else if (ev.kind === "pass") {
      const when = Math.max(250, at - 150);
      setTimeout(() => {
        sfx.pass();
        banner(passText(ev.color, ev.empty), ev.color);
      }, when);
      at = when + 1000;
    }
  }
}

// Forget what the player had chosen when the situation has changed, and follow the colour on turn.
function syncUi(prev, next) {
  const g = next.game;
  if (!g) return;
  const me = g.me;
  const moved = !prev?.game || prev.game.moves !== g.moves || prev.game.variant !== g.variant;
  if (moved || !me?.my_turn) {
    S.ui.sel = null;
    S.ui.shape = null;
    S.ui.pos = null;
  }
  if (me?.my_turn && me.color != null && (moved || S.ui.tray == null)) S.ui.tray = me.color;
  const puzzle = variantOf(next).puzzle;
  if (S.ui.tray == null || (puzzle && !g.scores[S.ui.tray].left)) {
    const mine = me?.colors?.[0];
    S.ui.tray = mine ?? [0, 1, 2, 3].find((c) => g.scores[c].left) ?? 0;
  }
  if (!me?.my_turn && g.current != null && next.status === "playing" && !prev?.game?.me?.my_turn && !(S.ui.tray != null && me?.colors?.includes(S.ui.tray))) S.ui.tray = me?.colors?.[0] ?? g.current;
}

function afterApply(prev, next) {
  const was = prev?.game;
  const now = next.game;
  if (!now || variantOf(next).puzzle) return;
  const mine = now.me?.my_turn && !(was?.me?.my_turn && was.moves === now.moves);
  if (mine) {
    setTimeout(() => sfx.turn(), S.busyUntil > performance.now() ? S.busyUntil - performance.now() + 60 : 120);
    if (document.hidden) document.title = "🔔 Your turn! · Blokus";
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) document.title = S.code ? `Blokus · ${S.code}` : "Blokus";
  if (!document.hidden && S.queue.length) {
    S.busyUntil = 0;
    pump();
  }
});

// ------------------------------------------------------------------ keyboard
document.addEventListener("keydown", (e) => {
  if (!S.state?.game || S.state.status === "lobby") return;
  if (e.target.closest?.("input, textarea, select") || e.ctrlKey || e.metaKey || e.altKey) return;
  if (document.querySelector(".backdrop")) return;
  const k = e.key.toLowerCase();
  if (k === "r" || k === " ") {
    e.preventDefault();
    rotate(e.shiftKey);
  } else if (k === "f") flip();
  else if (k === "escape") deselect();
  else if (k === "enter") confirmPlace();
  else if (k === "+" || k === "=") zoomBy(1.4);
  else if (k === "-") zoomBy(1 / 1.4);
  else if (k === "0") resetZoom();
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
  const color = entry.seat != null ? st?.seats[entry.seat]?.colors?.[0] : null;
  return h("div", { class: "entry log", title: time }, color != null ? h("span", { class: `who c${color}` }) : null, entry.text);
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
  const v = variantOf(st);
  return g.phase === "over" ? `${v.title} · game over` : `${v.title} · ${plural(g.moves, "move")}`;
}

function renderTop() {
  const top = $("#topbar");
  if (!top) return;
  const st = S.state;
  const before = [
    h("span", { class: "brand" }, brandMark("brand-mark-top"), h("span", { class: "brand-word" }, "Blokus")),
    h("span", { class: "chip code", title: "Copy table code", onclick: copyCode }, "📋 ", S.code),
    h("button", { class: "btn primary small invite-btn", title: `Copy the invite link (${inviteUrl()})`, onclick: copyInvite }, "🔗 ", h("span", { class: "invite-label" }, "Copy invite link")),
    h("span", { class: "round-info" }, infoText(st)),
    h("span", { class: "spacer" }),
    iconBtn("📖", "Rule book", () => showRules()),
  ];
  const after = [iconBtn("💬", "Chat & log (hidden until you open it)", toggleSide, "chat-btn", S.ui.unread), iconBtn("⋯", "Menu", toggleMenu)];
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
    close = openDialog(h("div", { class: "modal" }, h("h2", {}, "Your name"), h("p", { class: "sub" }, title === "Change your name" ? "Pick a name the other players will see." : `${title}. Pick a name the other players will see.`), h("form", { onsubmit: done }, input, h("div", { class: "actions" }, h("button", { class: "btn primary", type: "submit" }, "Let's play!")))), { dismissable, onClose: () => resolve(null) });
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
  }
  renderOverlay();
  kickTimer();
}

function ensureLayout(name, main) {
  if (S.layout === name) return;
  S.layout = name;
  if (name === "lobby") main.replaceChildren();
  else ensureTableLayout(main);
}

hooks.render = render;
hooks.renderTop = renderTop;
hooks.renderOverlay = renderOverlay;
hooks.tray = renderTray;
hooks.dock = renderDock;

async function boot() {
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
