import { frameLoop, leaveRoom, socketUrl } from "/static/shared/platform.js";
import { copyText, h, morph, openDialog, s, toast } from "/static/shared/dom.js";
import { cancelAnim, captureHand, runEvents } from "./anim.js";
import { installDefs } from "./cards.js";
import { renderOverlay, showPad, showReaction } from "./final.js";
import { renderLobby } from "./lobby.js";
import { showRules } from "./rules.js";
import { getVolume, isMuted, setMuted, setVolume, sfx, unlockAudio } from "./sound.js";
import { $, BASE, calm, eventMs, freshUi, hooks, plural, S, saveName, URL_TOKEN } from "./state.js";
import { ensureTableLayout, renderTable, tickTimer } from "./table.js";

// The turn timer only draws frames while a timer is running (`tickTimer`, kicked after every render).
const kickTimer = frameLoop(tickTimer, () => S.timer.endAt && S.state?.status === "playing");

const SUMMARY_DELAY = 1500;
const app = document.getElementById("app");
const overlay = document.getElementById("overlay");

const ADJECTIVES = ["Sly", "Wicked", "Gleeful", "Smug", "Cunning", "Merry", "Wry", "Sneaky", "Devious", "Cheeky"];
const NOUNS = ["Knight", "Squire", "Baron", "Jester", "Herald", "Duke", "Rogue", "Bard", "Marshal", "Cook"];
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
  return s(
    "svg",
    { viewBox: "0 0 100 100" },
    s("rect", { width: 100, height: 100, rx: 22, fill: "#0b0607" }),
    s("rect", { x: 5, y: 5, width: 90, height: 90, rx: 18, fill: "none", stroke: "#f08a24", "stroke-width": 3 }),
    s("path", { d: "M50 16C72 16 84 34 82 58C80 80 68 90 50 90C32 90 20 80 18 58C16 34 28 16 50 16Z", fill: "#d0281f", stroke: "#ff7a3a", "stroke-width": 2.5 }),
    s("path", { d: "M24 38L46 48M76 38L54 48", stroke: "#0b0607", "stroke-width": 6, "stroke-linecap": "round", fill: "none" }),
    s("path", { d: "M26 58Q50 100 74 58Q50 70 26 58Z", fill: "#150507", stroke: "#150507", "stroke-width": 3, "stroke-linejoin": "round" }),
    s("path", { d: "M34 63L37 71M44 67L46 77M56 67L54 77M66 63L63 71", stroke: "#ffe27a", "stroke-width": 3.4, "stroke-linecap": "round", fill: "none" }),
  );
}
const brandMark = (cls = "") => h("span", { class: `brand-mark ${cls}` }, brandSvg());
const logo = () => h("div", { class: "logo small" }, brandMark("logo-mark"), h("span", { class: "logo-word" }, "Schadenfreude"));

async function enterRoom(code) {
  closeSocket();
  Object.assign(S, { code, state: null, log: [], fatal: null, me: null, connected: false, retry: 0, queue: [], busyUntil: 0, layout: "" });
  S.ui = freshUi();
  document.title = `Schadenfreude · ${code}`;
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
  cancelAnim();
  const prev = S.state;
  const events = next.event?.events || [];
  const moving = next.event?.kind === "move" || next.event?.kind === "game_start";
  // Animate only a state that follows the one on screen: when the page skipped some (a slow tab, a backlog) the
  // events would be played on a trick that is no longer there. Every play is one move.
  const acts = events.filter((e) => e.kind === "play").length;
  const follows = next.event?.kind === "game_start" || (!!prev?.game && next.game?.moves === prev.game.moves + acts);
  const live = !!prev && !skip && !document.hidden && !!next.game && moving && prev.seq < next.seq && events.length > 0 && follows;
  const from = live ? captureHand(events, next.you.seat) : {};
  S.state = next;
  S.ui.pending = false;
  if (!prev) renderFeed();
  const g = next.game;
  if (g && g.time_left != null) {
    S.timer.endAt = performance.now() + g.time_left * 1000;
    S.timer.total = g.time_total;
  } else S.timer.endAt = 0;
  const fresh = next.event?.kind === "game_start";
  if (fresh) {
    S.ui = { ...freshUi(), sideOpen: S.ui.sideOpen, unread: S.ui.unread };
    S.layout = ""; // a new game: a fresh table
  }
  // the middle of the felt: the trick as it stood before these events (they put the cards down one by one)
  S.stage.hold = null;
  if (g) {
    const before = live && prev.game && !fresh ? prev.game.trick : live ? [] : g.trick;
    S.stage.trick = before.map(([seat, card]) => ({ seat, card }));
    // the piles and markers stay as they were until the cards of a won trick have been swept to their places
    if (live && !fresh && prev.game && events.some((e) => e.kind === "trick")) S.stage.hold = { piles: prev.game.piles, scores: prev.game.scores, discard: prev.game.discard.length };
  } else S.stage.trick = [];
  const total = live ? eventMs(events) : 0;
  S.ui.panelAt = live && events.some((e) => e.kind === "round_end") ? performance.now() + total : 0;
  if (next.status !== prev?.status) {
    S.ui.summaryHidden = false;
    S.ui.summaryAt = next.status === "game_over" && prev?.status === "playing" ? performance.now() + total + 1300 : 0;
    if (S.ui.summaryAt) setTimeout(renderOverlay, S.ui.summaryAt - performance.now() + 30);
  }
  syncUi(prev, next);
  render();
  if (live) {
    runEvents(events, next, from);
    S.busyUntil = performance.now() + total;
    if (S.ui.panelAt) setTimeout(() => S.state === next && render(), total + 40);
  }
  afterApply(prev, next);
}

// Forget what the player had lifted when the situation has changed.
function syncUi(prev, next) {
  const g = next.game;
  if (!g) return;
  if (!g.me?.my_turn || prev?.game?.moves !== g.moves) S.ui.sel = null;
}

function afterApply(prev, next) {
  const was = prev?.game;
  const now = next.game;
  if (!now?.me) return;
  const mine = now.me.my_turn && !(was?.me?.my_turn && was.moves === now.moves && was.phase === now.phase);
  if (mine) {
    setTimeout(() => sfx.turn(), S.busyUntil > performance.now() ? S.busyUntil - performance.now() + 60 : 120);
    if (document.hidden) document.title = "🔔 Your turn! · Schadenfreude";
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) document.title = S.code ? `Schadenfreude · ${S.code}` : "Schadenfreude";
  if (!document.hidden && S.queue.length) {
    S.busyUntil = 0;
    pump();
  }
});

// ------------------------------------------------------------------ input
document.addEventListener("pointerdown", (e) => {
  S.ui.touch = e.pointerType === "touch";
  unlockAudio();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && S.ui.sel != null) {
    S.ui.sel = null;
    render();
  }
});
let resizeFrame = 0;
window.addEventListener("resize", () => {
  if (resizeFrame) return;
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = 0;
    if (S.state?.game && S.state.status !== "lobby") render();
  });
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
  return h("div", { class: "entry log", title: time }, entry.seat != null ? h("span", { class: `who p${entry.seat % 6}` }) : null, entry.text);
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
  return g.phase === "over" ? "Schadenfreude · game over" : `Round ${g.round} · aim for ${S.config.target}`;
}

function renderTop() {
  const top = $("#topbar");
  if (!top) return;
  const st = S.state;
  const before = [
    h("span", { class: "brand" }, brandMark("brand-mark-top"), h("span", { class: "brand-word" }, "Schadenfreude")),
    h("span", { class: "chip code", title: "Copy table code", onclick: copyCode }, "📋 ", S.code),
    h("button", { class: "btn primary small invite-btn", title: `Copy the invite link (${inviteUrl()})`, onclick: copyInvite }, "🔗 ", h("span", { class: "invite-label" }, "Copy invite link")),
    h("span", { class: "round-info" }, infoText(st)),
    h("span", { class: "spacer" }),
    iconBtn("📋", "Score pad", () => st?.game && showPad()),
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
hooks.pad = showPad;

async function boot() {
  installDefs();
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
