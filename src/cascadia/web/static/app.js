import { frameLoop, gameBase, leaveRoom, NAME_KEY, socketUrl, TOKEN_KEY } from "/static/shared/platform.js";
import { copyText, h, morph, openDialog, s, toast } from "/static/shared/dom.js";
import { installDefs, TERRAIN_COLOR } from "./art.js";
import { BoardView, corridors, hexXY, iconSvg, key, miniMap, natureSvg, rotated, tileSvg, tokenSvg } from "./board.js";
import { cardFace, showCard, showRules } from "./rules.js";
import { getVolume, isMuted, setMuted, setVolume, sfx, unlockAudio } from "./sound.js";

// The turn timer only draws frames while a timer is running (`tickTimer`, kicked after every render).
const kickTimer = frameLoop(tickTimer, () => S.timer.endAt && S.state?.status === "playing");

const BASE = gameBase(import.meta.url); // /g/<key>/: this game's server routes
const ANIMALS = ["bear", "elk", "salmon", "hawk", "fox"];
const ANIMAL_NAME = { bear: "bear", elk: "elk", salmon: "salmon", hawk: "hawk", fox: "fox" };
const TERRAINS = ["mountain", "forest", "prairie", "wetland", "river"];
const TERRAIN_NAME = { mountain: "Mountains", forest: "Forests", prairie: "Prairies", wetland: "Wetlands", river: "Rivers" };
const SUMMARY_DELAY = 1500;
// How long each step of a move takes; the token pops while the middle is refilled, so it only waits a moment. The
// server's bots wait for the same total (`event_seconds` in room.py).
const MS = { pick: 800, unpick: 800, tile: 650, token: 100, refill: 850, wipe: 1500, nature: 300, discard: 600, slide: 600, discard_token: 600, game_over: 800 };
const eventMs = (events) => events.reduce((t, e) => t + (MS[e.kind] || 0), 0);

const app = document.getElementById("app");
const overlay = document.getElementById("overlay");
const fx = document.getElementById("fx");
const URL_TOKEN = takeTokenFromUrl();
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const $ = (sel) => document.querySelector(sel);

const S = {
  config: { reactions: [], tiles: [], cards: {}, colors: [], card_letters: [], card_choices: [] },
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
  board: null,
  layout: "",
  queue: [],
  pumpTimer: 0,
  busyUntil: 0,
  vis: null, // while a move is animated: the table as it looks between its events (the market, scores, who is on turn)
  hold: new Set(), // things that have arrived but whose flight has not landed yet: they stay invisible
  last: {}, // seat -> the tile it placed last
  anim: 0, // counts applied states: an animation of an older state stops when a newer one is applied
};
localStorage.setItem(TOKEN_KEY, S.token);

function freshUi() {
  return { menu: false, sideOpen: false, unread: 0, scoreOpen: false, mode: null, nTile: null, nToken: null, wipe: new Set(), rot: 0, spot: null, token: null, view: null, hl: null, pickKey: "", summaryHidden: false, summaryAt: 0, pending: false, fit: false, natureMenu: false };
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

const ADJECTIVES = ["Wandering", "Quiet", "Mossy", "Misty", "Brave", "Cedar", "Wild", "Gentle", "Sunlit", "Hardy"];
const NOUNS = ["Ranger", "Botanist", "Hiker", "Birder", "Tracker", "Paddler", "Climber", "Naturalist", "Forager", "Scout"];
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const suggestName = () => `${pick(ADJECTIVES)} ${pick(NOUNS)}`;

function saveName(name) {
  name = (name || "").trim().slice(0, 20);
  if (!name) return S.name;
  S.name = name;
  localStorage.setItem(NAME_KEY, name);
  return name;
}

const botInfo = (k) => S.bots.find((b) => b.key === k);
const tileInfo = (id) => S.config.tiles[id];
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const seatName = (st, seat) => st.seats[seat]?.name || "?";
const colorOf = (st, seat) => st.seats[seat]?.color || S.config.colors[seat] || "coral";

// ------------------------------------------------------------------ routing + socket
function router() {
  const match = location.pathname.match(/\/r\/([A-Za-z0-9]{4,8})\/?$/);
  overlay.replaceChildren();
  if (match) enterRoom(match[1].toUpperCase());
  else leaveRoom();
}
window.addEventListener("popstate", router);

function brandMark(cls = "") {
  return h("span", { class: `brand-mark ${cls}` }, s("svg", { viewBox: "-1.1 -1.1 2.2 2.2" }, s("polygon", { points: "0,-1 0.866,-0.5 0.866,0.5 0,1 -0.866,0.5 -0.866,-0.5", fill: "#3f9a6a", stroke: "#bfe3c9", "stroke-width": 0.12 }), s("path", { d: "M0 -0.62 L-0.3 -0.12 L-0.14 -0.12 L-0.42 0.3 L-0.18 0.3 L-0.5 0.72 L0.5 0.72 L0.18 0.3 L0.42 0.3 L0.14 -0.12 L0.3 -0.12 Z", fill: "#f3ead3" })));
}

function logo() {
  return h("div", { class: "logo small" }, brandMark("logo-mark"), h("span", { class: "logo-word" }, "Cascadia"));
}

async function enterRoom(code) {
  closeSocket();
  Object.assign(S, { code, state: null, log: [], fatal: null, me: null, connected: false, retry: 0, queue: [], busyUntil: 0, layout: "", last: {} });
  S.hold.clear();
  S.ui = freshUi();
  document.title = `Cascadia · ${code}`;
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

function act(action) {
  S.ui.pending = true;
  send({ type: "action", action });
  renderDock();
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
      if (S.state) renderDock();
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
  if (S.queue.length > 2) S.queue = [S.queue.pop()]; // far behind: jump to the newest
  process(next, S.queue.length > 0);
  if (S.queue.length) schedulePump();
}

function process(next, skip = false) {
  const prev = S.state;
  const events = next.event?.events || [];
  const live = !!prev && !skip && !document.hidden && !calm.matches && next.game && prev.game && next.event?.kind === "move" && prev.seq < next.seq;
  const rects = live || next.event?.kind === "game_start" ? captureRects() : null;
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
  S.vis = live && events.length ? visFrom(prev.game) : null;
  if (live) S.hold = holdsFor(events, next);
  else if (!fresh) S.hold.clear();
  render();
  if (fresh && rects && !document.hidden && !calm.matches) {
    S.busyUntil = performance.now() + 2300;
    dealIn(next);
  } else if (live && events.length) {
    const ms = eventMs(events);
    S.busyUntil = performance.now() + ms;
    runEvents(events, rects, next, S.anim);
  }
  afterApply(prev, next);
}

// Forget what the player had chosen when the situation has changed.
function syncUi(next) {
  const g = next.game;
  const me = g?.me;
  const pk = g?.picked && me?.my_turn ? `${g.turn}:${g.picked.tile}` : "";
  if (pk !== S.ui.pickKey) {
    S.ui.pickKey = pk;
    S.ui.spot = null;
    S.ui.token = null;
    S.ui.rot = 0;
  }
  if (!me?.my_turn || g?.phase !== "select") {
    S.ui.mode = null;
    S.ui.natureMenu = false;
    S.ui.nTile = S.ui.nToken = null;
    S.ui.wipe.clear();
  }
  if (S.ui.view != null && !next.seats[S.ui.view]) S.ui.view = null;
  if (!(g && me?.my_turn && g.phase === "place")) {
    S.ui.spot = null;
    S.ui.token = null;
  }
  if (S.ui.mode === "wipe") for (const i of [...S.ui.wipe]) if (!g.tokens[i]) S.ui.wipe.delete(i);
}

function afterApply(prev, next) {
  const was = prev?.game;
  const now = next.game;
  if (!now) return;
  const mine = now.me?.my_turn && now.phase === "select" && !(was?.me?.my_turn && was.turn === now.turn);
  if (mine) {
    setTimeout(() => {
      sfx.turn();
      yourTurnBanner();
    }, S.busyUntil > performance.now() ? S.busyUntil - performance.now() + 60 : 120);
    if (document.hidden) document.title = "🔔 Your turn! · Cascadia";
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) document.title = S.code ? `Cascadia · ${S.code}` : "Cascadia";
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
      h("main", { class: "main", id: "main" }, h("div", { class: "center-msg" }, h("p", {}, "Unfolding the map…"))),
      h(
        "aside",
        { class: "side", id: "side" },
        h("div", { class: "side-head" }, "Table log", h("button", { class: "icon-btn", onclick: toggleSide, title: "Close" }, "✕")),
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
  const left = g.stack;
  return `Turn ${Math.floor((g.turn - 1) / st.seats.length) + 1} of ${g.turns_each} · ${plural(left, "tile")} left`;
}

function renderTop() {
  const top = $("#topbar");
  if (!top) return;
  const st = S.state;
  const inGame = st && st.status !== "lobby";
  const before = [
    h("span", { class: "brand" }, brandMark("brand-mark-top"), h("span", { class: "brand-word" }, "Cascadia")),
    h("span", { class: "chip code", title: "Copy table code", onclick: copyCode }, "📋 ", S.code),
    h("button", { class: "btn primary small invite-btn", title: `Copy the invite link (${inviteUrl()})`, onclick: copyInvite }, "🔗 ", h("span", { class: "invite-label" }, "Copy invite link")),
    h("span", { class: "round-info" }, infoText(st)),
    h("span", { class: "spacer" }),
    iconBtn("📖", "Rule book", () => showRules(S.config, "play", st?.game)),
  ];
  const after = [inGame ? iconBtn("📊", "Scoring cards and score", () => toggleScore(), "score-btn") : null, iconBtn("💬", "Chat & log", toggleSide, "", S.ui.unread), iconBtn("⋯", "Menu", toggleMenu)];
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
    item("📖 Rule book", () => showRules(S.config, "play", st?.game)),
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
  const base = S.config.public_url || (local && S.config.lan_url) || location.origin;
  return `${base.replace(/\/$/, "")}/r/${S.code}`;
}

async function copyCode() {
  const ok = await copyText(S.code);
  toast(ok ? `Table code ${S.code} copied` : `Table code: ${S.code}`, !ok);
}

async function copyInvite() {
  const ok = await copyText(inviteUrl());
  toast(ok ? "Invite link copied. Send it to your fellow rangers!" : inviteUrl(), !ok);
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
    close = openDialog(h("div", { class: "modal" }, h("h2", {}, title), h("p", { class: "sub" }, "Pick a name the other rangers will see."), h("form", { onsubmit: done }, input, h("div", { class: "actions" }, h("button", { class: "btn primary", type: "submit" }, "Into the wild!")))), { dismissable, onClose: () => resolve(null) });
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
  S.board?.destroy();
  S.board = null;
  if (name === "lobby") {
    main.replaceChildren();
    return;
  }
  const boardHost = h("div", { class: "board-host", id: "board" });
  main.replaceChildren(
    h(
      "div",
      { class: "table", id: "table" },
      h("aside", { class: "rail left", id: "players" }),
      h("section", { class: "stage" }, h("div", { class: "market", id: "market" }), h("div", { class: "board-wrap" }, boardHost, h("div", { class: "board-tools", id: "boardtools" })), h("div", { class: "dock", id: "dock" })),
      h("aside", { class: `rail right${S.ui.scoreOpen ? " open" : ""}`, id: "scorepanel" }),
    ),
  );
  S.board = new BoardView(boardHost, { onFit: (user) => setFitButton(user) });
}

function avatar(seat, online, bot) {
  const label = bot ? "🤖" : (seat.name || "?").trim().charAt(0).toUpperCase();
  return h("span", { class: `avatar c-${seat.color} ${bot ? "" : online ? "online" : "offline"}` }, label);
}

const viewSeat = (st) => {
  const g = st.game;
  if (S.ui.view != null && st.seats[S.ui.view]) return S.ui.view;
  if (st.you.seat != null) return st.you.seat;
  return g ? Math.min(g.current, st.seats.length - 1) : 0;
};

function selectView(seat) {
  S.ui.view = seat;
  S.ui.hl = null;
  sfx.select();
  S.board?.fit();
  renderTable(S.state);
}

// ------------------------------------------------------------------ the table
function renderTable(st) {
  renderPlayers(st);
  renderMarket(st);
  renderBoard(st);
  renderDock();
  renderScorePanel(st);
}

function natureChip(n, cls = "") {
  return h("span", { class: `nature-chip ${cls}`, title: `${plural(n, "Nature Token")}` }, natureSvg(20), h("b", {}, n));
}

function renderPlayers(st) {
  const box = $("#players");
  const g = st.game;
  if (!box || !g) return;
  const viewing = viewSeat(st);
  const players = S.vis?.players ?? g.players;
  const scores = S.vis?.scores ?? g.scores;
  const current = S.vis ? S.vis.current : g.current;
  const cards = st.seats.map((seat, i) => {
    const p = players[i];
    const sc = scores[i];
    const over = g.phase === "over" && !S.vis;
    const active = !over && current === i && g.phase !== "over";
    const bot = seat.bot ? botInfo(seat.bot) : null;
    const sub = bot ? `${bot.label} ${"★".repeat(bot.stars)}` : seat.autoplay ? "autopilot" : seat.connected ? (i === st.you.seat ? "you" : "online") : "offline";
    const winner = over && g.result?.winners.includes(i);
    return h(
      "button",
      { class: `pcard c-${seat.color}${active ? " active" : ""}${viewing === i ? " viewing" : ""}${winner ? " winner" : ""}`, "data-key": `p${i}`, "data-seat": i, onclick: () => selectView(i), title: `Show ${seat.name}'s environment` },
      h("div", { class: "p-top" }, avatar(seat, seat.connected, !!seat.bot), h("div", { class: "p-id" }, h("b", {}, seat.name), h("small", {}, sub, seat.member === st.host ? " · host" : "")), h("div", { class: "p-score", title: "Points so far" }, winner ? "👑 " : "", h("b", { "data-score": i }, sc.total))),
      h("div", { class: "p-stats" }, natureChip(p.nature, `n-${i}`), h("span", { class: "turns", title: "Turns played" }, `${p.turns}/${g.turns_each}`), active ? h("span", { class: "turn-flag" }, "on turn") : null),
      h("div", { class: "p-map", "data-key": `m${i}` }, miniMap(p.board, S.config.tiles, { size: 104 })),
    );
  });
  const watching = st.spectators.filter((s) => s.connected);
  morph(box, [cards, watching.length ? h("div", { class: "pl-sub watching" }, `👀 Watching: ${watching.map((s) => s.name).join(", ")}`) : null]);
}

// ------------------------------------------------------------------ the market: four tile + token pairs
const heldCls = (k) => (S.hold.has(k) ? " held" : "");

function renderMarket(st) {
  const box = $("#market");
  const g = st.game;
  if (!box || !g) return;
  const mine = g.me?.my_turn && g.phase === "select" && !S.vis;
  const mode = S.ui.mode;
  const tiles = S.vis ? S.vis.tiles : g.tiles;
  const tokens = S.vis ? S.vis.tokens : g.tokens;
  const left = S.vis ? S.vis.stack : g.stack;
  const pairs = [0, 1, 2, 3].map((i) => {
    const tid = tiles[i];
    const tok = tokens[i];
    const tileSel = mode === "nature" && S.ui.nTile === i;
    const tokSel = (mode === "nature" && S.ui.nToken === i) || (mode === "wipe" && S.ui.wipe.has(i));
    const tileBtn = tid == null
      ? h("div", { class: "m-tile empty", "data-key": `mt${i}` })
      : h("button", { class: `m-tile${mine ? " live" : ""}${mode === "nature" ? " pickable" : ""}${tileSel ? " chosen" : ""}`, "data-key": `mt${i}`, "data-slot": i, disabled: !mine, onclick: () => clickTile(i), title: mine ? "Take this tile with its token" : "" }, tileSvg(tileInfo(tid), tileInfo(tid).edges, { size: 104 }));
    const tokBtn = tok == null
      ? h("div", { class: "m-token empty", "data-key": `mk${i}` })
      : h("button", { class: `m-token${mine ? " live" : ""}${mode === "nature" || mode === "wipe" ? " pickable" : ""}${tokSel ? " chosen" : ""}`, "data-key": `mk${i}`, "data-slot": i, disabled: !mine, onclick: () => clickToken(i), title: mine ? (mode === "wipe" ? "Wipe this token" : "Take this token with its tile") : "" }, tokenSvg(tok, 54));
    return h("div", { class: `pair${mine && !mode ? " live" : ""}`, "data-key": `pair${i}`, "data-slot": i }, tileBtn, tokBtn);
  });
  const stack = h("div", { class: "supply", "data-key": "stack", title: `${plural(left, "tile")} left in the stack` }, h("div", { class: "back", id: "stack" }, s("svg", { viewBox: "-104 -104 208 208", width: 54, height: 54 }, s("use", { href: "#back", x: -100, y: -100, width: 200, height: 200 }))), h("b", {}, left), h("small", {}, "tiles"));
  const bagTotal = Object.values(g.bag).reduce((a, b) => a + b, 0);
  const bagTip = ANIMALS.map((a) => `${g.bag[a]} ${a}`).join(" · ");
  const bag = h("div", { class: "supply", "data-key": "bag", title: `In the bag: ${bagTip}` }, h("div", { class: "bag", id: "bag" }, bagSvg()), h("b", {}, bagTotal), h("small", {}, "tokens"));
  morph(box, [stack, h("div", { class: "pairs", "data-key": "pairs" }, pairs), bag]);
}

function bagSvg() {
  return s("svg", { viewBox: "-30 -34 60 68", width: 46, height: 52 }, s("path", { d: "M-12 -20 C-24 -6 -28 12 -22 26 C-14 34 14 34 22 26 C28 12 24 -6 12 -20 Z", fill: "#5a9a6a", stroke: "#2f6a42", "stroke-width": 2.4 }), s("path", { d: "M-12 -20 C-6 -14 6 -14 12 -20", fill: "none", stroke: "#2f6a42", "stroke-width": 2.4 }), s("path", { d: "M-13 -22 Q0 -30 13 -22 Q0 -16 -13 -22 Z", fill: "#8bc79a", stroke: "#2f6a42", "stroke-width": 2 }), s("path", { d: "M-14 -1 C-6 3 6 3 14 -1", fill: "none", stroke: "#bfe3c9", "stroke-width": 2.2, "stroke-opacity": 0.7 }), s("path", { d: "M0 6 L-6 18 L6 18 Z", fill: "#e8f5e9", "fill-opacity": 0.8 }));
}

function clickTile(i) {
  const g = S.state.game;
  if (!g.me?.my_turn || g.phase !== "select") return;
  unlockAudio();
  if (S.ui.mode === "nature") {
    S.ui.nTile = S.ui.nTile === i ? null : i;
    sfx.select();
    renderMarket(S.state);
    renderDock();
  } else if (S.ui.mode === "wipe") return;
  else {
    sfx.select();
    act({ type: "pick", slot: i });
  }
}

function clickToken(i) {
  const g = S.state.game;
  if (!g.me?.my_turn || g.phase !== "select") return;
  unlockAudio();
  if (S.ui.mode === "nature") {
    S.ui.nToken = S.ui.nToken === i ? null : i;
    sfx.select();
  } else if (S.ui.mode === "wipe") {
    if (S.ui.wipe.has(i)) S.ui.wipe.delete(i);
    else S.ui.wipe.add(i);
    sfx.select();
  } else {
    sfx.select();
    act({ type: "pick", slot: i });
    return;
  }
  renderMarket(S.state);
  renderDock();
}

// ------------------------------------------------------------------ the environment
function boardModel(st) {
  const g = st.game;
  const seat = viewSeat(st);
  const p = g.players[seat];
  const info = S.config.tiles;
  const m = { tiles: p.board, catalogue: info, held: new Set(), heldTok: new Set(), highlight: null, mark: S.last[seat] || null };
  for (const k of S.hold) {
    if (k.startsWith(`bt${seat}:`)) m.held.add(k.slice(k.indexOf(":") + 1));
    if (k.startsWith(`bk${seat}:`)) m.heldTok.add(k.slice(k.indexOf(":") + 1));
  }
  if (S.ui.hl) {
    const best = corridors(p.board, info)[S.ui.hl];
    m.highlight = best && best.size ? best : null;
  }
  const mine = seat === st.you.seat && g.me?.my_turn && g.phase === "place" && g.picked;
  if (mine) {
    const tile = info[g.picked.tile];
    const animal = g.picked.token;
    const spot = S.ui.spot;
    m.spots = g.me.spots;
    m.fitSpots = !spot;
    m.onSpot = clickSpot;
    m.onGhost = () => rotate(1);
    m.onTarget = clickTarget;
    const targets = (g.me.targets || []).map(([q, r]) => [q, r]);
    if (spot) {
      m.ghost = { q: spot[0], r: spot[1], rot: S.ui.rot, id: g.picked.tile, token: S.ui.token && S.ui.token.q === spot[0] && S.ui.token.r === spot[1] ? animal : null };
      if (tile.animals.includes(animal)) targets.push([spot[0], spot[1]]);
    }
    m.targets = targets;
    if (S.ui.token && S.ui.token !== "bag") {
      m.token = S.ui.token;
      const onGhost = spot && S.ui.token.q === spot[0] && S.ui.token.r === spot[1];
      if (!onGhost) m.tiles = p.board.map((t) => (t[0] === S.ui.token.q && t[1] === S.ui.token.r ? [t[0], t[1], t[2], t[3], animal, true] : t));
    }
  }
  return m;
}

function renderBoard(st) {
  if (!S.board) return;
  S.board.render(boardModel(st));
  const tools = $("#boardtools");
  if (tools && !tools.firstChild) {
    tools.append(
      h("button", { class: "icon-btn", title: "Zoom in", onclick: () => S.board.zoom(1.25) }, "＋"),
      h("button", { class: "icon-btn", title: "Zoom out", onclick: () => S.board.zoom(0.8) }, "－"),
      h("button", { class: "icon-btn fit-btn", id: "fitbtn", title: "Fit everything", onclick: () => S.board.fit() }, "⤢"),
    );
  }
}

function setFitButton(user) {
  $("#fitbtn")?.classList.toggle("on", user);
}

function clickSpot(q, r) {
  const g = S.state.game;
  if (!g.me?.my_turn || g.phase !== "place") return;
  unlockAudio();
  if (S.ui.spot && S.ui.spot[0] === q && S.ui.spot[1] === r) return rotate(1);
  S.ui.spot = [q, r];
  sfx.select();
  settleToken();
  renderBoard(S.state);
  renderDock();
}

// After the tile moved or turned: drop a token choice that no longer fits, or decide for the player.
function settleToken() {
  const g = S.state.game;
  const info = tileInfo(g.picked.tile);
  const animal = g.picked.token;
  const spot = S.ui.spot;
  const ok = new Set((g.me.targets || []).map(([q, r]) => key(q, r)));
  if (spot && info.animals.includes(animal)) ok.add(key(spot[0], spot[1]));
  if (S.ui.token && S.ui.token !== "bag" && !ok.has(key(S.ui.token.q, S.ui.token.r))) S.ui.token = null;
  if (S.ui.token === "bag" && ok.size) S.ui.token = S.ui.token; // returning it to the bag stays a free choice
  if (!S.ui.token && spot && !ok.size) S.ui.token = "bag";
}

function clickTarget(q, r) {
  S.ui.token = S.ui.token && S.ui.token !== "bag" && S.ui.token.q === q && S.ui.token.r === r ? null : { q, r };
  sfx.select();
  renderBoard(S.state);
  renderDock();
}

function rotate(dir) {
  const g = S.state?.game;
  if (!g?.picked || !g.me?.my_turn || g.phase !== "place") return;
  if (tileInfo(g.picked.tile).keystone) return;
  S.ui.rot = (S.ui.rot + dir + 6) % 6;
  sfx.rotate();
  settleToken();
  renderBoard(S.state);
  renderDock();
}

function confirmPlay() {
  const g = S.state.game;
  if (!S.ui.spot || !S.ui.token || S.ui.pending) return;
  const [q, r] = S.ui.spot;
  const token = S.ui.token === "bag" ? null : { q: S.ui.token.q, r: S.ui.token.r };
  act({ type: "play", tile: { q, r, rot: tileInfo(g.picked.tile).keystone ? 0 : S.ui.rot }, token });
}

document.addEventListener("keydown", (e) => {
  if (e.target.closest?.("input, textarea, select") || e.metaKey || e.ctrlKey) return;
  const g = S.state?.game;
  if (!g?.me?.my_turn || g.phase !== "place") return;
  if (e.key === "r" || e.key === "R" || e.key === "ArrowRight") rotate(e.shiftKey ? -1 : 1);
  else if (e.key === "e" || e.key === "E" || e.key === "ArrowLeft") rotate(-1);
  else if (e.key === "Enter") confirmPlay();
  else if (e.key === "Escape" && (S.ui.spot || S.ui.token)) {
    S.ui.spot = null;
    S.ui.token = null;
    renderBoard(S.state);
    renderDock();
  }
});

// ------------------------------------------------------------------ the dock: what to do now
function handNode(st) {
  const g = st.game;
  const pk = g.picked;
  if (!pk) return null;
  const mine = g.me?.my_turn;
  const rot = mine ? S.ui.rot : 0;
  const info = tileInfo(pk.tile);
  const edges = rotated(info.edges, info.keystone ? 0 : rot);
  return h(
    "div",
    { class: "hand", "data-key": "hand" },
    h("div", { class: `hand-tile${heldCls("hand")}`, id: "handtile", "data-key": "ht", title: mine && !info.keystone ? "Click to turn" : "", onclick: () => (mine ? rotate(1) : null) }, tileSvg(info, edges, { size: 104 })),
    h("div", { class: `hand-token${heldCls("hand")}`, id: "handtoken", "data-key": "hk" }, tokenSvg(pk.token, 56)),
  );
}

function renderDock() {
  const box = $("#dock");
  const st = S.state;
  if (!box || !st?.game) return;
  const g = st.game;
  const you = st.you.seat;
  const mine = g.me?.my_turn;
  const cur = seatName(st, g.current);
  const pending = S.ui.pending;
  let main;
  let buttons = [];
  let cls = "";
  if (g.phase === "over") {
    main = h("div", { class: "prompt" }, h("b", {}, "The trail ends here."), h("span", {}, " Take a look at the boards, or open the final scores."));
    buttons = [h("button", { class: "btn primary", onclick: () => { S.ui.summaryHidden = false; renderOverlay(true); } }, "🏆 Final scores")];
    cls = "over";
  } else if (mine && g.phase === "select") {
    const n = g.players[you].nature;
    cls = "mine";
    if (S.ui.mode === "nature") {
      const ready = S.ui.nTile != null && S.ui.nToken != null;
      main = h("div", { class: "prompt" }, h("b", {}, "🌲 Take any tile and any token."), h("span", {}, ready ? " Ready: spend a Nature Token." : " Choose a tile, then a token."));
      buttons = [h("button", { class: "btn primary", disabled: !ready || pending, onclick: () => act({ type: "nature_pick", tile: S.ui.nTile, token: S.ui.nToken }) }, "Spend 🌲 and take them"), h("button", { class: "btn ghost", onclick: () => setMode(null) }, "Cancel")];
    } else if (S.ui.mode === "wipe") {
      const k = S.ui.wipe.size;
      main = h("div", { class: "prompt" }, h("b", {}, "🌲 Wipe tokens."), h("span", {}, k ? ` ${plural(k, "token")} chosen.` : " Tap the tokens you want to replace."));
      buttons = [h("button", { class: "btn primary", disabled: !k || pending, onclick: () => act({ type: "nature_wipe", slots: [...S.ui.wipe].sort() }) }, `Spend 🌲 and wipe ${k || ""}`), h("button", { class: "btn ghost", onclick: () => setMode(null) }, "Cancel")];
    } else {
      main = h("div", { class: "prompt" }, h("b", {}, "Your turn."), h("span", {}, " Take a tile with its token from the middle."));
      if (g.can_wipe3) buttons.push(h("button", { class: "btn", disabled: pending, title: "Three tokens show the same animal: wipe them once this turn, for free", onclick: () => act({ type: "wipe3" }) }, h("span", { class: "btn-ic" }, iconSvg(g.overpopulated, 20)), "Wipe the 3 ", ANIMAL_NAME[g.overpopulated], "s"));
      buttons.push(
        h("button", { class: "btn", disabled: n < 1, title: n ? "Spend a Nature Token for a better pick" : "You have no Nature Tokens yet. Place a token on a keystone tile to earn one", onclick: () => (S.ui.natureMenu = !S.ui.natureMenu, renderDock()) }, h("span", { class: "btn-ic" }, natureSvg(20)), `Nature Token (${n})`),
      );
      if (S.ui.natureMenu && n >= 1) buttons.push(h("button", { class: "btn small", onclick: () => setMode("nature") }, "Any tile + any token"), h("button", { class: "btn small", onclick: () => setMode("wipe") }, "Wipe tokens"));
    }
  } else if (mine && g.phase === "place") {
    cls = "mine";
    const info = tileInfo(g.picked.tile);
    const spot = S.ui.spot;
    const tokenSet = S.ui.token;
    const animal = g.picked.token;
    const targets = g.me.targets.length + (spot && info.animals.includes(animal) ? 1 : 0);
    const steps = [
      h("span", { class: `step${spot ? " done" : ""}` }, h("i", {}, spot ? "✓" : "1"), " Tile: click a glowing spot", info.keystone ? "" : ", turn it with R"),
      h("span", { class: `step${tokenSet ? " done" : ""}` }, h("i", {}, tokenSet ? "✓" : "2"), tokenSet === "bag" ? " Token goes back to the bag" : targets ? ` Token: click a ringed tile (${ANIMAL_NAME[animal]})` : ` Token: no tile fits, it goes back`),
    ];
    main = h("div", { class: "prompt" }, h("div", { class: "steps" }, steps));
    if (!info.keystone) buttons.push(h("button", { class: "btn icon", title: "Turn counter-clockwise (E)", onclick: () => rotate(-1) }, "↺"), h("button", { class: "btn icon", title: "Turn clockwise (R)", onclick: () => rotate(1) }, "↻"));
    buttons.push(h("button", { class: `btn${tokenSet === "bag" ? " on" : ""}`, title: "Don't place the token: it goes back into the bag", onclick: () => ((S.ui.token = S.ui.token === "bag" ? null : "bag"), sfx.select(), renderBoard(st), renderDock()) }, "↩ To the bag"));
    buttons.push(h("button", { class: "btn", disabled: pending, title: g.picked.nature ? "Put the tile and token back and choose again. Your Nature Token comes back" : "Put the tile and token back and choose another pair", onclick: () => act({ type: "unpick" }) }, "⇄ Change pick"));
    buttons.push(h("button", { class: "btn primary", disabled: !spot || !tokenSet || pending, onclick: confirmPlay }, "✓ Place"));
    if (spot || tokenSet) buttons.push(h("button", { class: "btn ghost icon", title: "Start over (Esc)", onclick: () => { S.ui.spot = null; S.ui.token = null; renderBoard(st); renderDock(); } }, "✕"));
  } else {
    const bot = st.seats[g.current]?.bot;
    main = h("div", { class: "prompt waiting" }, h("span", { class: `dot c-${colorOf(st, g.current)}` }), h("b", {}, cur), h("span", {}, g.phase === "place" ? (bot ? " is placing the tile…" : " is placing the tile…") : bot ? " is choosing…" : " is choosing a pair…"));
    if (st.seats[g.current]?.connected === false && !bot) main = h("div", { class: "prompt waiting" }, h("b", {}, cur), h("span", {}, " is offline."), st.host === S.me ? h("button", { class: "btn small", onclick: () => send({ type: "autoplay", seat: g.current, on: true }) }, "Let a bot play") : null);
  }
  const hand = g.phase === "place" ? handNode(st) : null;
  const timer = g.time_left != null && g.phase !== "over" ? h("div", { class: "timer", "data-key": "timer" }, h("i", { id: "timerbar" })) : null;
  morph(box, h("div", { class: `dock-in ${cls}`, id: "dockin" }, hand || h("div", { class: "hand idle", "data-key": "hand" }), h("div", { class: "dock-main" }, main, h("div", { class: "dock-actions" }, buttons)), timer));
}

function setMode(mode) {
  S.ui.mode = mode;
  S.ui.nTile = S.ui.nToken = null;
  S.ui.wipe.clear();
  if (!mode) S.ui.natureMenu = false;
  sfx.select();
  renderMarket(S.state);
  renderDock();
}

function tickTimer() {
  const bar = document.getElementById("timerbar");
  if (!bar || !S.timer.endAt) return;
  const left = Math.max(0, S.timer.endAt - performance.now());
  bar.style.width = `${Math.min(100, (left / (S.timer.total * 1000)) * 100)}%`;
  bar.classList.toggle("low", left < 10000);
}

// ------------------------------------------------------------------ scoring cards and the score pad
function renderScorePanel(st) {
  const box = $("#scorepanel");
  const g = st.game;
  if (!box || !g) return;
  box.classList.toggle("open", S.ui.scoreOpen);
  const seat = viewSeat(st);
  const sc = g.scores[seat];
  const cards = h("div", { class: "cards" }, ANIMALS.map((a) => cardFace(S.config, a, g.cards[a], { onclick: () => showCard(S.config, a, g.cards[a]) })));
  const solo = g.solo;
  const row = (cells, cls = "") => h("tr", { class: cls }, cells.map((c) => (c instanceof Node ? c : h("td", {}, c))));
  const wild = ANIMALS.map((a) => row([h("td", { class: "lbl" }, iconSvg(a, 22), cap(a)), h("td", { class: "n" }, h("b", {}, sc.wildlife[a]))]));
  const hab = TERRAINS.map((t) => {
    const on = S.ui.hl === t;
    return h(
      "tr",
      { class: `hab${on ? " on" : ""}`, "data-key": `h-${t}`, onpointerenter: (e) => e.pointerType === "mouse" && setHl(t), onpointerleave: (e) => e.pointerType === "mouse" && setHl(null), onclick: () => setHl(S.ui.hl === t ? null : t), title: "Show this corridor on the map" },
      h("td", { class: "lbl" }, h("span", { class: "terr", style: { background: TERRAIN_COLOR[t] } }), TERRAIN_NAME[t]),
      h("td", { class: "n" }, h("b", {}, sc.corridors[t]), sc.bonus[t] ? h("small", { class: "bonus" }, ` +${sc.bonus[t]}`) : null),
    );
  });
  const pad = h(
    "table",
    { class: "pad" },
    h("thead", {}, h("tr", {}, h("th", { colspan: 2 }, `${seatName(st, seat)}'s points`))),
    h("tbody", {}, h("tr", { class: "sub" }, h("td", { colspan: 2 }, "Wildlife")), wild, h("tr", { class: "tot" }, h("td", {}, "Wildlife"), h("td", { class: "n" }, h("b", {}, sc.wildlife_total))), h("tr", { class: "sub" }, h("td", { colspan: 2 }, `Habitats (biggest corridor${solo ? ", 2 for 7+" : " + majority"})`)), hab, h("tr", { class: "tot" }, h("td", {}, "Habitats"), h("td", { class: "n" }, h("b", {}, sc.corridor_total + sc.bonus_total))), h("tr", { class: "nat" }, h("td", { class: "lbl" }, natureSvg(20), "Nature Tokens"), h("td", { class: "n" }, h("b", {}, sc.nature))), h("tr", { class: "grand" }, h("td", {}, "Total"), h("td", { class: "n" }, h("b", {}, sc.total)))),
  );
  morph(box, [h("div", { class: "rail-head" }, h("span", {}, g.family ? "Family card" : "Scoring cards"), h("button", { class: "icon-btn close-score", onclick: toggleScore, title: "Close" }, "✕")), cards, pad]);
}

function setHl(t) {
  if (S.ui.hl === t) return;
  S.ui.hl = t;
  renderBoard(S.state);
  renderScorePanel(S.state);
}

// ------------------------------------------------------------------ lobby
function renderLobby(st, main) {
  const isHost = st.host === S.me;
  const mySeat = st.you.seat;
  const n = st.seats.length;
  const set = st.settings;
  const change = (k, v) => send({ type: "settings", changes: { [k]: v } });
  const hostName = st.seats.find((s) => s.member === st.host)?.name || st.spectators.find((s) => s.member === st.host)?.name || "the host";
  const max = S.config.max_seats || 4;
  const min = S.config.min_seats || 1;
  const seatRows = [];
  for (let i = 0; i < max; i++) {
    const seat = st.seats[i];
    const color = S.config.colors[i];
    if (!seat) {
      seatRows.push(h("div", { class: "seat-empty", "data-key": `empty${i}` }, h("span", { class: `side-dot c-${color}` }), "Empty seat", mySeat == null ? h("button", { class: "btn small primary", onclick: () => send({ type: "sit" }) }, "Take it") : null));
      continue;
    }
    const bot = seat.bot ? botInfo(seat.bot) : null;
    const isMe = i === mySeat;
    seatRows.push(
      h(
        "div",
        { class: `seat-row c-${seat.color}`, "data-key": `seat${i}` },
        h("span", { class: `seat-dot c-${seat.color}` }, avatar(seat, seat.connected, !!seat.bot)),
        h("div", { class: "seat-id" }, h("span", { class: "name" }, seat.name), h("span", { class: "side-name" }, bot ? bot.label : isMe ? "you" : seat.connected ? "online" : "offline")),
        seat.member === st.host ? h("span", { class: "tag host" }, "Host") : null,
        isMe ? h("span", { class: "tag you" }, "You") : null,
        bot ? h("span", { class: "tag stars", title: bot.description }, "★".repeat(bot.stars)) : null,
        isMe ? h("button", { class: "icon-btn", title: "Leave seat (watch instead)", onclick: () => send({ type: "stand" }) }, "⏏") : null,
        isHost && !isMe ? h("button", { class: "icon-btn", title: "Remove", onclick: () => send({ type: "remove_seat", seat: i }) }, "✕") : null,
      ),
    );
  }
  const spectators = st.spectators.filter((s) => s.connected);
  const seatsPanel = h(
    "section",
    { class: "panel" },
    h("h3", {}, "Rangers", h("small", {}, `${n} / ${max}`)),
    h("div", { class: "seat-list" }, seatRows),
    isHost
      ? h(
          "div",
          { class: "seat-tools" },
          S.bots.map((b) => h("button", { class: "btn small bot-add", "data-key": `bot-${b.key}`, disabled: n >= max, title: `${b.label}: ${b.description}`, onclick: () => send({ type: "add_bot", bot: b.key }) }, "🤖+ ", b.label, " ", h("span", { class: "stars" }, "★".repeat(b.stars)))),
          h("button", { class: "btn small", disabled: n < 2, onclick: () => send({ type: "shuffle" }) }, "🔀 Shuffle"),
        )
      : null,
    spectators.length ? h("p", { class: "waiting" }, "Watching: ", spectators.map((s) => s.name).join(", ")) : null,
    n === 1 ? h("p", { class: "hint" }, "One ranger alone plays the solo game: a 20-turn challenge against the rating chart. Add a bot or a friend for a duel.") : null,
  );
  const select = (k, options) =>
    h(
      "select",
      { class: "select", "data-setting": k, disabled: !isHost, onchange: (e) => change(k, isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value)) },
      options.map(([value, label]) => {
        const opt = h("option", { value }, label);
        opt.selected = String(set[k]) === String(value);
        return opt;
      }),
    );
  const row = (label, help, control, cls = "") => h("div", { class: `setting ${cls}` }, h("span", { class: "label" }, label, h("small", {}, help)), control);
  const letters = S.config.card_choices;
  const cardRows = ANIMALS.map((a) =>
    h(
      "div",
      { class: "card-pick", "data-key": `cp-${a}` },
      tokenSvg(a, 30),
      h("div", { class: "seg" }, letters.map((l) => h("button", { class: `${set[a] === l ? "on" : ""}`, disabled: !isHost || set.family, "data-card": `${a}-${l}`, title: l === "random" ? "A random card" : `${cap(a)} card ${l}: ${S.config.cards[a][l].title}`, onclick: () => change(a, l) }, l === "random" ? "🎲" : l))),
      h("span", { class: "card-name" }, set[a] === "random" ? "random" : S.config.cards[a][set[a]].title),
    ),
  );
  const settingsPanel = h(
    "section",
    { class: "panel" },
    h("h3", {}, "Table rules", isHost ? null : h("small", {}, "set by the host")),
    h(
      "div",
      { class: "settings" },
      row("Scoring cards", set.family ? "The family card replaces them all" : "One scoring card per animal; A is gentlest", h("div", { class: "cards-pick" }, cardRows, isHost && !set.family ? h("div", { class: "preset" }, h("button", { class: "btn small", onclick: () => send({ type: "settings", changes: Object.fromEntries(ANIMALS.map((a) => [a, "A"])) }) }, "All A"), h("button", { class: "btn small", onclick: () => send({ type: "settings", changes: Object.fromEntries(ANIMALS.map((a) => [a, "random"])) }) }, "🎲 All random")) : null), "stack"),
      row("Family card", "One simple card for every animal: groups score 2, 5 or 9", familySelect(set, isHost)),
      row("Turn timer", "The autopilot finishes your turn when time runs out", select("turn_timer", (S.config.turn_timers || [0]).map((v) => [v, v ? `${v} s` : "Off"]))),
      row("Bot speed", "How quickly the bots play", select("bot_speed", [["slow", "Relaxed"], ["normal", "Normal"], ["fast", "Fast"]])),
    ),
  );
  const ready = n >= min;
  const rules = h("button", { class: "btn ghost", onclick: () => showRules(S.config, "play") }, "📖 Rule book");
  const actions = isHost
    ? h("div", { class: "lobby-actions" }, rules, h("button", { class: "btn primary big", disabled: !ready, onclick: () => send({ type: "start" }) }, ready ? (n === 1 ? "🌲 Start the solo trail" : "🌲 Start the trail") : "Sit down first"))
    : h("div", { class: "lobby-actions" }, rules, h("span", { class: "waiting" }, `Waiting for ${hostName} to start the game…`));
  morph(main, h("section", { class: "lobby", id: "lobby" }, lobbyHero(), h("div", { class: "lobby-grid" }, h("div", { class: "lobby-col" }, seatsPanel), settingsPanel), actions));
}

function familySelect(set, isHost) {
  return h("div", { class: "seg" }, [[false, "Off"], [true, "On"]].map(([v, label]) => h("button", { class: set.family === v ? "on" : "", disabled: !isHost, "data-family": String(v), onclick: () => send({ type: "settings", changes: { family: v } }) }, label)));
}

function lobbyHero() {
  const hexes = TERRAINS.map((t, i) => s("g", { transform: `translate(${i * 88 + 46} 52)` }, s("polygon", { points: "0,-50 43.3,-25 43.3,25 0,50 -43.3,25 -43.3,-25", fill: `url(#pat-${t})`, stroke: "#0b1a14", "stroke-opacity": 0.55, "stroke-width": 2.5 })));
  const animals = ANIMALS.map((a, i) => s("use", { href: `#tok-${a}`, x: i * 88 + 46 - 24, y: 52 - 24 + 38, width: 48, height: 48 }));
  return h("div", { class: "hero", "data-key": "hero" }, s("svg", { viewBox: "0 0 440 140", class: "hero-art", "aria-hidden": "true" }, hexes, animals), h("div", { class: "hero-text" }, h("h1", {}, "Cascadia"), h("p", {}, "Draft habitat tiles and wildlife tokens and grow the most harmonious corner of the Pacific Northwest.")));
}

// ------------------------------------------------------------------ the final scores
function renderOverlay(force = false) {
  const st = S.state;
  const over = st?.status === "game_over" && st.game?.result;
  const due = S.ui.summaryAt && performance.now() >= S.ui.summaryAt;
  if (!over || S.ui.summaryHidden || (!due && !force && S.ui.summaryAt)) {
    if (overlay.firstChild && (!over || S.ui.summaryHidden)) overlay.replaceChildren();
    return;
  }
  if (overlay.firstChild) return;
  const g = st.game;
  const res = g.result;
  const isHost = st.host === S.me;
  const players = st.seats.map((seat, i) => ({ seat, i, sc: res.scores[i] }));
  const win = res.winners;
  const head = h("tr", {}, h("th", {}), players.map(({ seat, i }) => h("th", { class: `c-${seat.color}${win.includes(i) ? " win" : ""}` }, h("div", {}, win.includes(i) ? "👑" : "", avatar(seat, true, !!seat.bot)), h("small", {}, seat.name))));
  const line = (label, get, cls = "") => h("tr", { class: cls }, h("td", { class: "lbl" }, label), players.map((p) => h("td", { class: win.includes(p.i) ? "win" : "" }, get(p.sc))));
  const body = [
    h("tr", { class: "sub" }, h("td", { colspan: players.length + 1 }, "Wildlife")),
    ...ANIMALS.map((a) => line([iconSvg(a, 22), `${cap(a)} `, h("small", {}, g.family ? "" : g.cards[a])], (sc) => sc.wildlife[a])),
    h("tr", { class: "sub" }, h("td", { colspan: players.length + 1 }, "Habitats")),
    ...TERRAINS.map((t) => line([h("span", { class: "terr", style: { background: TERRAIN_COLOR[t] } }), TERRAIN_NAME[t]], (sc) => h("span", {}, sc.corridors[t], sc.bonus[t] ? h("small", { class: "bonus" }, ` +${sc.bonus[t]}`) : null))),
    line([natureSvg(20), "Nature Tokens"], (sc) => sc.nature),
    line("Total", (sc) => h("b", { class: "count", "data-to": sc.total }, "0"), "grand"),
  ];
  const names = win.map((i) => seatName(st, i)).join(" & ");
  const title = g.solo ? `${res.scores[0].total} points` : `${names} ${win.length > 1 ? "share the trail" : "wins"}!`;
  const sub = g.solo ? (res.rating ? res.rating : "Keep exploring: 60 points earn a first rating.") : win.length > 1 ? "A tie in points and in Nature Tokens." : `${res.scores[win[0]].total} points`;
  let close = () => {};
  const hide = () => {
    S.ui.summaryHidden = true;
    close();
    renderDock();
  };
  const box = h(
    "div",
    { class: "modal over-modal" },
    h("div", { class: "over-head" }, h("div", { class: "trophy" }, g.solo ? "🏞️" : "🏆"), h("h2", {}, title), h("p", { class: "sub" }, sub)),
    h("div", { class: "pad-scroll" }, h("table", { class: "final" }, h("thead", {}, head), h("tbody", {}, body))),
    h("div", { class: "actions" }, h("button", { class: "btn ghost", onclick: hide }, "Look at the boards"), isHost ? h("button", { class: "btn", onclick: () => (hide(), send({ type: "to_lobby" })) }, "Back to lobby") : null, isHost ? h("button", { class: "btn primary", onclick: () => (hide(), send({ type: "play_again" })) }, "Play again") : h("span", { class: "waiting" }, "The host can start the next game")),
  );
  close = openDialog(box, { dismissable: false });
  sfx.win();
  confetti();
  box.querySelectorAll(".count").forEach((el, i) => {
    const to = Number(el.dataset.to);
    const t0 = performance.now() + 250 + i * 120;
    const step = () => {
      const k = Math.min(1, Math.max(0, (performance.now() - t0) / 900));
      el.textContent = String(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function confetti() {
  if (calm.matches) return;
  const colors = ["#e9b34a", "#7ed39a", "#5fabe4", "#f28b2d", "#e65c7b", "#fff6df"];
  for (let i = 0; i < 70; i++) {
    const bit = h("i", { class: "confetti", style: { left: `${Math.random() * 100}%`, background: colors[i % colors.length] } });
    fx.append(bit);
    bit.animate([{ transform: "translateY(-10vh) rotate(0deg)", opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 160}px, 105vh) rotate(${Math.random() * 720}deg)`, opacity: 0.9 }], { duration: 2200 + Math.random() * 1800, delay: Math.random() * 600, easing: "cubic-bezier(.3,.2,.5,1)" }).finished.then(() => bit.remove(), () => bit.remove());
  }
}

// ------------------------------------------------------------------ reactions
function showReaction(msg) {
  const el = document.querySelector(`.pcard[data-seat="${msg.seat}"] .avatar`) || document.querySelector(".brand");
  const r = el ? el.getBoundingClientRect() : { left: window.innerWidth / 2, top: 80, width: 0, height: 0 };
  const bit = h("div", { class: "reaction" }, msg.emoji);
  bit.style.left = `${r.left + r.width / 2}px`;
  bit.style.top = `${r.top}px`;
  fx.append(bit);
  bit.animate([{ transform: "translate(-50%,0) scale(0.6)", opacity: 0 }, { transform: "translate(-50%,-30px) scale(1.3)", opacity: 1, offset: 0.25 }, { transform: "translate(-50%,-110px) scale(1)", opacity: 0 }], { duration: 1800, easing: "ease-out" }).finished.then(() => bit.remove(), () => bit.remove());
}

// ------------------------------------------------------------------ animations
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rectOf = (el) => (el ? el.getBoundingClientRect() : null);
const q1 = (sel) => document.querySelector(sel);

// Where things were on screen before the new state replaced them.
function captureRects() {
  const turning = S.state?.game?.me?.my_turn && S.state.game.phase === "place" ? S.ui.rot : 0; // how the hand tile is turned
  const rects = { tile: {}, token: {}, hand: rectOf(q1("#handtile")), handToken: rectOf(q1("#handtoken")), turning, stack: rectOf(q1("#stack")), bag: rectOf(q1("#bag")), pair: {} };
  for (let i = 0; i < 4; i++) {
    rects.tile[i] = rectOf(q1(`.m-tile[data-key="mt${i}"]`));
    rects.token[i] = rectOf(q1(`.m-token[data-key="mk${i}"]`));
  }
  return rects;
}

// What stays hidden until its animation lands, for a state's events (the market is drawn from `S.vis` instead).
function holdsFor(events) {
  const hold = new Set();
  for (const ev of events) {
    if (ev.kind === "pick") hold.add("hand");
    else if (ev.kind === "tile") hold.add(`bt${ev.seat}:${key(ev.q, ev.r)}`);
    else if (ev.kind === "token") hold.add(`bk${ev.seat}:${key(ev.q, ev.r)}`);
  }
  return hold;
}

// The table before a move's events: the animation advances it event by event until it is the real one.
function visFrom(g) {
  return { tiles: [...g.tiles], tokens: [...g.tokens], stack: g.stack, players: g.players, scores: g.scores, current: g.current };
}

function visEnd() {
  S.vis = null;
  const st = S.state;
  if (!st?.game) return;
  renderMarket(st);
  renderPlayers(st);
}

// The players' boards, points and Nature Tokens catch up once the tile and token have landed.
function visStats() {
  if (!S.vis) return;
  S.vis.players = S.vis.scores = null;
  const st = S.state;
  if (st?.game) renderPlayers(st);
}

function release(...keys) {
  for (const k of keys) S.hold.delete(k);
  const st = S.state;
  if (!st?.game) return;
  renderMarket(st);
  renderBoard(st);
  renderDock();
}

function flight(node, from, to, { dur = 650, delay = 0, rot = 0, ease = "cubic-bezier(.3,.7,.25,1)", arc = 0, fade = false, scaleFrom = 1 } = {}) {
  if (!from || !to) return Promise.resolve();
  const el = h("div", { class: "fly" }, node);
  el.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`;
  fx.append(el);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const sc = to.width / Math.max(1, from.width);
  const frames = [{ transform: `translate(0,0) scale(${scaleFrom}) rotate(0deg)`, opacity: 1 }];
  if (arc) frames.push({ transform: `translate(${dx * 0.5}px,${dy * 0.5 - arc}px) scale(${(1 + sc) / 2 + 0.08}) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.5 });
  frames.push({ transform: `translate(${dx}px,${dy}px) scale(${sc}) rotate(${rot}deg)`, opacity: fade ? 0 : 1 });
  return el.animate(frames, { duration: dur, delay, easing: ease, fill: "both" }).finished.then(() => el.remove(), () => el.remove());
}

function ripple(rect, color = "#fff6df") {
  if (!rect || calm.matches) return;
  const el = h("div", { class: "ripple" });
  el.style.cssText = `left:${rect.left + rect.width / 2}px;top:${rect.top + rect.height / 2}px;border-color:${color}`;
  fx.append(el);
  el.animate([{ transform: "translate(-50%,-50%) scale(0.3)", opacity: 0.9 }, { transform: "translate(-50%,-50%) scale(2.4)", opacity: 0 }], { duration: 700, easing: "ease-out" }).finished.then(() => el.remove(), () => el.remove());
}

function bump(el, delay = 0) {
  el?.animate([{ transform: "scale(1)" }, { transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration: 420, delay, easing: "cubic-bezier(.3,1.6,.5,1)" });
}

const marketRect = (kind, i) => rectOf(q1(`.${kind === "tile" ? "m-tile" : "m-token"}[data-key="${kind === "tile" ? "mt" : "mk"}${i}"]`));

async function runEvents(events, rects, st, stamp) {
  const alive = () => stamp === S.anim;
  const hasToken = events.some((e) => e.kind === "token");
  const market = () => renderMarket(S.state);
  for (const ev of events) {
    if (!alive()) return;
    switch (ev.kind) {
      case "nature":
        sfx.spend();
        bump(q1(`.pcard[data-seat="${ev.seat}"] .nature-chip`));
        await sleep(MS.nature);
        break;
      case "pick": {
        sfx.pick();
        S.vis.tiles[ev.tile_slot] = null;
        S.vis.tokens[ev.token_slot] = null;
        market();
        const info = tileInfo(ev.tile);
        const f1 = flight(tileSvg(info, info.edges, { size: 104 }), rects.tile[ev.tile_slot], rectOf(q1("#handtile")), { dur: 700, arc: 40, rot: -6 });
        const f2 = flight(tokenSvg(ev.token, 54), rects.token[ev.token_slot], rectOf(q1("#handtoken")), { dur: 700, delay: 90, arc: 30 });
        await Promise.all([f1, f2, sleep(MS.pick - 60)]);
        if (!alive()) return;
        release("hand");
        break;
      }
      case "unpick": {
        sfx.deselect();
        const info = tileInfo(ev.tile);
        const edges = rotated(info.edges, info.keystone ? 0 : rects.turning);
        const f1 = flight(tileSvg(info, edges, { size: 104 }), rects.hand, marketRect("tile", ev.tile_slot), { dur: 640, arc: 36 });
        const f2 = flight(tokenSvg(ev.token, 54), rects.handToken, marketRect("token", ev.token_slot), { dur: 640, delay: 70, arc: 26 });
        await Promise.all([f1, f2]);
        if (!alive()) return;
        S.vis.tiles[ev.tile_slot] = ev.tile;
        S.vis.tokens[ev.token_slot] = ev.token;
        market();
        popEl(q1(`.m-tile[data-key="mt${ev.tile_slot}"]`));
        popEl(q1(`.m-token[data-key="mk${ev.token_slot}"]`), 60);
        await sleep(MS.unpick - 640);
        break;
      }
      case "tile": {
        sfx.tile();
        const info = tileInfo(ev.tile);
        const edges = rotated(info.edges, ev.rot);
        const viewing = viewSeat(S.state) === ev.seat;
        const k = key(ev.q, ev.r);
        S.last[ev.seat] = { q: ev.q, r: ev.r };
        if (viewing && S.board) {
          const mover = ev.seat === S.state.you.seat;
          if (!mover) await flight(tileSvg(info, edges, { size: 104 }), rects.hand, S.board.screenRect(ev.q, ev.r), { dur: 520, arc: 50 });
          if (!alive()) return;
          release(`bt${ev.seat}:${k}`);
          popTile(k, mover);
          await sleep(mover ? 260 : MS.tile - 520);
        } else {
          const map = rectOf(q1(`.pcard[data-seat="${ev.seat}"] .p-map`));
          await flight(tileSvg(info, edges, { size: 104 }), rects.hand, map, { dur: 520, arc: 30, fade: true });
          if (!alive()) return;
          release(`bt${ev.seat}:${k}`);
          if (!hasToken) visStats();
          ripple(rectOf(q1(`.pcard[data-seat="${ev.seat}"] .p-map`)));
          await sleep(MS.tile - 520);
        }
        if (!hasToken) visStats();
        break;
      }
      case "token": {
        const viewing = viewSeat(S.state) === ev.seat;
        const k = key(ev.q, ev.r);
        release(`bk${ev.seat}:${k}`);
        visStats();
        sfx.token();
        const chip = q1(`.pcard[data-seat="${ev.seat}"] .nature-chip`);
        if (viewing && S.board) {
          const rect = S.board.screenRect(ev.q, ev.r);
          popToken(k);
          ripple(rect, "#fff6df");
          if (ev.nature) {
            sfx.keystone();
            flight(natureSvg(40), rect, rectOf(chip), { dur: 760, delay: 160, arc: 60, scaleFrom: 0.8 }).then(() => bump(chip));
          }
        } else {
          ripple(rectOf(q1(`.pcard[data-seat="${ev.seat}"] .p-map`)));
          if (ev.nature) {
            sfx.keystone();
            bump(chip, 200);
          }
        }
        await sleep(MS.token);
        break;
      }
      case "discard_token": {
        sfx.discard();
        const to = rectOf(q1("#bag"));
        await flight(tokenSvg(ev.animal, 54), rects.handToken, to, { dur: 520, arc: 20, fade: true });
        bump(q1("#bag"));
        await sleep(MS.discard_token - 520);
        break;
      }
      case "refill": {
        sfx.refill();
        S.vis.stack -= 1;
        market();
        const info = tileInfo(ev.tile);
        const f1 = flight(tileSvg(info, info.edges, { size: 104 }), shrink(rects.stack, 0.9), marketRect("tile", ev.tile_slot), { dur: 620, arc: 18 });
        const f2 = flight(tokenSvg(ev.token, 54), shrink(rects.bag, 0.7), marketRect("token", ev.token_slot), { dur: 620, delay: 120, arc: 14 });
        await Promise.all([f1, f2]);
        if (!alive()) return;
        S.vis.tiles[ev.tile_slot] = ev.tile;
        S.vis.tokens[ev.token_slot] = ev.token;
        market();
        popEl(q1(`.m-tile[data-key="mt${ev.tile_slot}"]`));
        popEl(q1(`.m-token[data-key="mk${ev.token_slot}"]`), 60);
        await sleep(MS.refill - 640);
        break;
      }
      case "wipe": {
        sfx.wipe();
        smallBanner(ev.why === "four" ? "Overpopulation! Four equal tokens are wiped" : ev.why === "three" ? "Three equal tokens wiped" : "Tokens wiped");
        const shake = ev.slots.map((slot) => q1(`.m-token[data-key="mk${slot}"]`)?.animate([{ transform: "rotate(0deg) scale(1)", opacity: 1 }, { transform: "rotate(-14deg) scale(1.06)", opacity: 1, offset: 0.2 }, { transform: "rotate(12deg) scale(1.06)", opacity: 1, offset: 0.4 }, { transform: "rotate(-10deg) scale(1)", opacity: 0.9, offset: 0.6 }, { transform: "rotate(30deg) scale(0.4)", opacity: 0 }], { duration: 600, easing: "ease-in", fill: "forwards" }).finished);
        await Promise.all(shake.filter(Boolean).map((p) => p.catch(() => {})));
        if (!alive()) return;
        ev.slots.forEach((slot, n) => {
          S.vis.tokens[slot] = ev.new[n];
        });
        market();
        document.querySelectorAll("#market .m-token").forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
        ev.slots.forEach((slot, n) => popEl(q1(`.m-token[data-key="mk${slot}"]`), n * 90));
        await sleep(MS.wipe - 600);
        break;
      }
      case "discard": {
        sfx.discard();
        const out = [q1(`.m-tile[data-key="mt${ev.tile_slot}"]`), q1(`.m-token[data-key="mk${ev.token_slot}"]`)];
        await Promise.all(out.filter(Boolean).map((el) => el.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.6) translateY(20px)" }], { duration: 420, easing: "ease-in", fill: "forwards" }).finished.catch(() => {})));
        if (!alive()) return;
        S.vis.tiles[ev.tile_slot] = null;
        S.vis.tokens[ev.token_slot] = null;
        market();
        document.querySelectorAll("#market .m-tile, #market .m-token").forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
        await sleep(MS.discard - 420);
        break;
      }
      case "slide": {
        const before = { tile: {}, token: {} };
        for (const [from] of ev.tiles) before.tile[from] = marketRect("tile", from);
        for (const [from] of ev.tokens) before.token[from] = marketRect("token", from);
        const tiles = [null, null, null, null];
        const tokens = [null, null, null, null];
        for (const [from, to] of ev.tiles) tiles[to] = S.vis.tiles[from];
        for (const [from, to] of ev.tokens) tokens[to] = S.vis.tokens[from];
        S.vis.tiles = tiles;
        S.vis.tokens = tokens;
        market();
        const glide = (el, a) => {
          const b = rectOf(el);
          if (!el || !a || !b || (Math.abs(a.left - b.left) < 1 && Math.abs(a.top - b.top) < 1)) return;
          el.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.3,.7,.25,1)" });
        };
        for (const [from, to] of ev.tiles) glide(q1(`.m-tile[data-key="mt${to}"]`), before.tile[from]);
        for (const [from, to] of ev.tokens) glide(q1(`.m-token[data-key="mk${to}"]`), before.token[from]);
        await sleep(MS.slide);
        break;
      }
      case "game_over":
        sfx.end();
        await sleep(MS.game_over);
        break;
      default:
        break;
    }
  }
  if (alive()) visEnd();
}

const shrink = (r, k) => (r ? { left: r.left + (r.width * (1 - k)) / 2, top: r.top + (r.height * (1 - k)) / 2, width: r.width * k, height: r.height * k } : r);

function popEl(el, delay = 0) {
  el?.animate([{ transform: "scale(0.55)", opacity: 0.4 }, { transform: "scale(1.1)", opacity: 1, offset: 0.65 }, { transform: "scale(1)" }], { duration: 420, delay, easing: "cubic-bezier(.3,1.3,.5,1)", fill: "backwards" });
}

function popTile(k, soft) {
  const el = q1(`#board .tile[data-key="t${k}"]`);
  if (!el) return;
  el.style.transformBox = "fill-box";
  el.style.transformOrigin = "center";
  el.animate(soft ? [{ transform: "scale(1.06)" }, { transform: "scale(1)" }] : [{ transform: "translateY(-16px) scale(1.08)", opacity: 0.4 }, { transform: "translateY(2px) scale(1)", opacity: 1, offset: 0.7 }, { transform: "translateY(0) scale(1)" }], { duration: soft ? 280 : 460, easing: "cubic-bezier(.3,1.3,.5,1)" });
}

function popToken(k) {
  const el = q1(`#board .tile[data-key="t${k}"] .tok`);
  if (!el) return;
  el.style.transformBox = "fill-box";
  el.style.transformOrigin = "center";
  el.animate([{ transform: "scale(0.2)", opacity: 0 }, { transform: "scale(1.22)", opacity: 1, offset: 0.6 }, { transform: "scale(1)" }], { duration: 460, easing: "cubic-bezier(.3,1.3,.5,1)" });
}

function smallBanner(text) {
  const el = h("div", { class: "banner" }, text);
  fx.append(el);
  el.animate([{ transform: "translate(-50%, 10px) scale(0.9)", opacity: 0 }, { transform: "translate(-50%, 0) scale(1)", opacity: 1, offset: 0.15 }, { transform: "translate(-50%, 0) scale(1)", opacity: 1, offset: 0.8 }, { transform: "translate(-50%, -12px) scale(1)", opacity: 0 }], { duration: 1500, easing: "ease-out" }).finished.then(() => el.remove(), () => el.remove());
}

function yourTurnBanner() {
  if (calm.matches || document.hidden) return;
  smallBanner("Your turn");
}

// A new game: tiles and tokens are dealt out from the stack and the bag, and the starter tiles settle.
function dealIn(st) {
  sfx.deal();
  const g = st.game;
  const stack = rectOf(q1("#stack"));
  const bag = rectOf(q1("#bag"));
  const held = [];
  for (let i = 0; i < 4; i++) {
    const tile = q1(`.m-tile[data-key="mt${i}"]`);
    const tok = q1(`.m-token[data-key="mk${i}"]`);
    if (!tile || !tok) continue;
    const info = tileInfo(g.tiles[i]);
    const to = rectOf(tile);
    const toK = rectOf(tok);
    tile.classList.add("held");
    tok.classList.add("held");
    held.push([tile, tok]);
    flight(tileSvg(info, info.edges, { size: 104 }), shrink(stack, 0.9), to, { dur: 600, delay: 200 + i * 170, arc: 20 }).then(() => tile.classList.remove("held"));
    flight(tokenSvg(g.tokens[i], 54), shrink(bag, 0.7), toK, { dur: 560, delay: 330 + i * 170, arc: 14 }).then(() => tok.classList.remove("held"));
  }
  document.querySelectorAll("#board .tile").forEach((el, i) => {
    el.style.transformBox = "fill-box";
    el.style.transformOrigin = "center";
    el.animate([{ transform: "translateY(-30px) scale(1.12)", opacity: 0 }, { transform: "translateY(0) scale(1)", opacity: 1 }], { duration: 520, delay: 100 + i * 160, easing: "cubic-bezier(.3,1.3,.5,1)", fill: "backwards" });
  });
}

// ------------------------------------------------------------------ boot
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
  document.documentElement.style.setProperty("--cols", "1");
  router();
}

boot();
