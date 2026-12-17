import { frameLoop, gameBase, leaveRoom, NAME_KEY, socketUrl, TOKEN_KEY } from "/static/shared/platform.js";
import { copyText, h, morph, openDialog, s, toast } from "/static/shared/dom.js";
import { installDefs, meepleSvg, tileSvg } from "./art.js";
import { Board, key, T } from "./board.js";
import { showRules } from "./rules.js";
import { getVolume, isMuted, setMuted, setVolume, sfx, unlockAudio } from "./sound.js";

// The turn timer only draws frames while a timer is running (`tickTimer`, kicked after every render).
const kickTimer = frameLoop(tickTimer, () => S.timer.endAt && S.state?.status === "playing");

const BASE = gameBase(import.meta.url); // /g/<key>/: this game's server routes
const SUMMARY_DELAY = 1700;
const SCORE_DELAY = 650; // a move's scoring is shown once its tile and follower have landed
const CATS = [["city", "🏰", "Cities"], ["road", "🛤️", "Roads"], ["monastery", "⛪", "Monasteries"], ["farm", "🌾", "Farms"]];
const FOLLOWER = { city: "knight", road: "thief", monastery: "monk", field: "farmer" };
const WHERE = { city: "in the city", road: "on the road", monastery: "in the monastery", field: "in the field" };

const app = document.getElementById("app");
const overlay = document.getElementById("overlay");
const fx = document.getElementById("fx");
const URL_TOKEN = takeTokenFromUrl();
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const $ = (sel) => document.querySelector(sel);

const S = {
  config: { reactions: [], tiles: {}, tile_order: [], colors: [], rotations: {} },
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
  places: new Map(), // "x,y" -> [[rot, [pieces for a follower]]]: where the tile in my hand may go
  fresh: new Set(), // tiles and followers that arrived with the last move (they animate in)
  freshM: new Set(),
  flash: [], // features that just scored, lit for a moment
  timers: [],
};
localStorage.setItem(TOKEN_KEY, S.token);

function freshUi() {
  return { menu: false, sideOpen: false, unread: 0, cell: null, rot: 0, piece: null, pending: false, summaryHidden: false, summaryAt: 0, turnKey: "" };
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

const ADJECTIVES = ["Brave", "Wandering", "Quiet", "Jolly", "Bold", "Cunning", "Gentle", "Noble", "Merry", "Sly"];
const NOUNS = ["Knight", "Bard", "Miller", "Falconer", "Baker", "Squire", "Mason", "Pilgrim", "Archer", "Cooper"];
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
const tileInfo = (k) => S.config.tiles[k];
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const seatName = (st, seat) => st.seats[seat]?.name || "?";
const colorOf = (st, seat) => st.seats[seat]?.color || S.config.colors[seat] || "red";
const later = (fn, ms) => S.timers.push(setTimeout(fn, ms));
function clearTimers() {
  S.timers.forEach(clearTimeout);
  S.timers = [];
}

// ------------------------------------------------------------------ routing + socket
function router() {
  const match = location.pathname.match(/\/r\/([A-Za-z0-9]{4,8})\/?$/);
  overlay.replaceChildren();
  if (match) enterRoom(match[1].toUpperCase());
  else leaveRoom();
}
window.addEventListener("popstate", router);

function brandMark(cls = "") {
  return h("span", { class: `brand-mark ${cls}` }, s("svg", { viewBox: "0 0 100 100" }, s("rect", { width: 100, height: 100, rx: 22, fill: "#3a2a1a" }), s("path", { d: "M14 80 V40 h10 v8 h8 v-8 h10 v8 h8 v-8 h10 v8 h8 v-8 h10 V80 Z", fill: "#e6c88c", stroke: "#f6ecd2", "stroke-width": 3 }), s("path", { d: "M40 80 V58 a10 10 0 0 1 20 0 V80 Z", fill: "#6a4a26" }), s("path", { d: "M20 40 L32 22 L44 40 Z M56 40 L68 22 L80 40 Z", fill: "#c4452e" })));
}

function logo() {
  return h("div", { class: "logo small" }, brandMark("logo-mark"), h("span", { class: "logo-word" }, "Carcassonne"));
}

async function enterRoom(code) {
  closeSocket();
  clearTimers();
  Object.assign(S, { code, state: null, log: [], fatal: null, me: null, connected: false, retry: 0, layout: "" });
  S.fresh = new Set();
  S.freshM = new Set();
  S.flash = [];
  S.ui = freshUi();
  document.title = `Carcassonne · ${code}`;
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
      process(msg);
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

// ------------------------------------------------------------------ states
function process(next) {
  const prev = S.state;
  const events = next.event?.kind === "move" ? next.event.events : [];
  const live = !!prev && !document.hidden && next.event?.kind === "move" && prev.seq < next.seq;
  S.state = next;
  S.ui.pending = false;
  if (!prev) renderFeed();
  const g = next.game;
  if (g && g.time_left != null) {
    S.timer.endAt = performance.now() + g.time_left * 1000;
    S.timer.total = g.time_total;
  } else S.timer.endAt = 0;
  if (next.status !== prev?.status) {
    S.ui.summaryHidden = false;
    S.ui.summaryAt = next.status === "game_over" && prev?.status === "playing" ? performance.now() + SUMMARY_DELAY + (events.some((e) => e.kind === "score") ? 1400 : 0) : 0;
    if (S.ui.summaryAt) later(renderOverlay, S.ui.summaryAt - performance.now() + 30);
  }
  syncUi(next);
  S.fresh = new Set();
  S.freshM = new Set();
  if (live && !calm.matches) {
    for (const e of events) {
      if (e.kind === "tile") S.fresh.add(e.id);
      if (e.kind === "meeple") S.freshM.add(e.id);
    }
  }
  render();
  if (live) playEvents(events, next);
  afterApply(prev, next);
}

// The places where my tile may go, and forgetting what I had chosen when the situation has changed.
function syncUi(next) {
  const g = next.game;
  const me = g?.me;
  S.places = new Map();
  if (me?.my_turn) for (const [x, y, rots] of me.placements) S.places.set(key(x, y), rots);
  const turnKey = me?.my_turn ? `${g.turn}:${g.tile}` : "";
  if (turnKey !== S.ui.turnKey) {
    S.ui.turnKey = turnKey;
    S.ui.cell = null;
    S.ui.piece = null;
    if (turnKey) S.ui.rot = 0;
  }
  if (S.ui.cell && !S.places.has(key(...S.ui.cell))) {
    S.ui.cell = null;
    S.ui.piece = null;
  }
}

function afterApply(prev, next) {
  const was = prev?.game;
  const now = next.game;
  if (!now) return;
  const mine = now.me?.my_turn && !(was?.me?.my_turn && was.turn === now.turn);
  if (mine) {
    later(() => sfx.turn(), prev ? 500 : 120);
    if (document.hidden) document.title = "🔔 Your turn! · Carcassonne";
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) document.title = S.code ? `Carcassonne · ${S.code}` : "Carcassonne";
});

// What a move looks like: the tile drops, the follower lands, then what was completed lights up and its points pop.
function playEvents(events, st) {
  const quiet = calm.matches;
  let at = SCORE_DELAY;
  for (const e of events) {
    if (e.kind === "tile") sfx.tile();
    if (e.kind === "meeple") later(() => sfx.meeple(), 260);
    if (e.kind === "discard") sfx.discard();
    if (e.kind === "score") {
      const color = colorOf(st, e.seats[0]);
      later(() => {
        sfx.score(e.points);
        S.flash.push({ cells: e.cells, color, id: e });
        renderBoard(S.state);
        if (!quiet) popScore(e, color);
        bumpScores(e.seats);
        later(() => {
          S.flash = S.flash.filter((f) => f.id !== e);
          renderBoard(S.state);
        }, 1500);
      }, at);
      at += 120;
    }
  }
}

function popScore(e, color) {
  if (!S.board) return;
  const xs = e.cells.map((c) => c[0]);
  const ys = e.cells.map((c) => c[1]);
  const wx = ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * T;
  const wy = ((Math.min(...ys) + Math.max(...ys) + 1) / 2) * T;
  const p = S.board.screenPoint(wx, wy);
  const bit = h("div", { class: `pop-score c-${color}` }, `+${e.points}`);
  bit.style.left = `${p.x}px`;
  bit.style.top = `${p.y}px`;
  fx.append(bit);
  bit.animate([{ transform: "translate(-50%, -30%) scale(0.5)", opacity: 0 }, { transform: "translate(-50%, -60%) scale(1.1)", opacity: 1, offset: 0.25 }, { transform: "translate(-50%, -150%) scale(1)", opacity: 0 }], { duration: 1500, easing: "ease-out" }).finished.then(() => bit.remove(), () => bit.remove());
}

function bumpScores(seats) {
  for (const i of seats) {
    const el = document.querySelector(`.p-score[data-seat="${i}"]`);
    if (!el) continue;
    el.classList.remove("bump");
    void el.offsetWidth;
    el.classList.add("bump");
  }
}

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
      h("main", { class: "main", id: "main" }, h("div", { class: "center-msg" }, h("p", {}, "Raising the drawbridge…"))),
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
  return `Turn ${Math.ceil(g.turn / st.seats.length)} · ${plural(g.stack, "tile")} left`;
}

function renderTop() {
  const top = $("#topbar");
  if (!top) return;
  const st = S.state;
  const before = [
    h("span", { class: "brand" }, brandMark("brand-mark-top"), h("span", { class: "brand-word" }, "Carcassonne")),
    h("span", { class: "chip code", title: "Copy table code", onclick: copyCode }, "📋 ", S.code),
    h("button", { class: "btn primary small invite-btn", title: `Copy the invite link (${inviteUrl()})`, onclick: copyInvite }, "🔗 ", h("span", { class: "invite-label" }, "Copy invite link")),
    h("span", { class: "round-info" }, infoText(st)),
    h("span", { class: "spacer" }),
    iconBtn("📖", "Rule book", () => showRules(S.config, S.state)),
  ];
  const after = [iconBtn("💬", "Chat & log", toggleSide, "", S.ui.unread), iconBtn("⋯", "Menu", toggleMenu)];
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
    item("📖 Rule book", () => showRules(S.config, S.state)),
    item("🧩 The 24 tiles", () => showRules(S.config, S.state, "tiles")),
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
  toast(ok ? "Invite link copied. Send it to your fellow lords!" : inviteUrl(), !ok);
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
    close = openDialog(h("div", { class: "modal" }, h("h2", {}, title), h("p", { class: "sub" }, "Pick a name the other players will see."), h("form", { onsubmit: done }, input, h("div", { class: "actions" }, h("button", { class: "btn primary", type: "submit" }, "To the castle!")))), { dismissable, onClose: () => resolve(null) });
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
      h(
        "section",
        { class: "stage" },
        h("div", { class: "board-wrap" }, boardHost, h("div", { class: "hud", id: "hud" }), h("div", { class: "board-tools", id: "boardtools" })),
        h("div", { class: "dock", id: "dock" }),
      ),
    ),
  );
  S.board = new Board(boardHost, { onSpot: clickSpot, onGhost: () => rotate(1), onPiece: clickPiece, onFit: (user) => setFitButton(user) });
  $("#boardtools").append(
    h("button", { class: "icon-btn", title: "Zoom in", onclick: () => S.board.zoom(1.3) }, "+"),
    h("button", { class: "icon-btn", title: "Zoom out", onclick: () => S.board.zoom(1 / 1.3) }, "−"),
    h("button", { class: "icon-btn fit-btn", id: "fitbtn", title: "Show the whole land", onclick: () => S.board.fit() }, "⤢"),
  );
}

function setFitButton(user) {
  $("#fitbtn")?.classList.toggle("on", user);
}

function avatar(seat, online, bot) {
  const label = bot ? "🤖" : (seat.name || "?").trim().charAt(0).toUpperCase();
  return h("span", { class: `avatar c-${seat.color} ${bot ? "" : online ? "online" : "offline"}` }, label);
}

// ------------------------------------------------------------------ the table
function renderTable(st) {
  renderPlayers(st);
  renderHud(st);
  renderBoard(st);
  renderDock();
}

function renderPlayers(st) {
  const box = $("#players");
  const g = st.game;
  if (!box || !g) return;
  const cards = st.seats.map((seat, i) => {
    const sc = g.scores[i];
    const over = g.phase === "over";
    const active = !over && g.current === i;
    const bot = seat.bot ? botInfo(seat.bot) : null;
    const sub = bot ? `${bot.label} ${"★".repeat(bot.stars)}` : seat.autoplay ? "autopilot" : seat.connected ? (i === st.you.seat ? "you" : "online") : "offline";
    const winner = over && g.result?.winners.includes(i);
    const left = g.supply[i];
    return h(
      "div",
      { class: `pcard c-${seat.color}${active ? " active" : ""}${winner ? " winner" : ""}`, "data-key": `p${i}`, "data-seat": i },
      h("div", { class: "p-top" }, avatar(seat, seat.connected, !!seat.bot), h("div", { class: "p-id" }, h("b", {}, seat.name), h("small", {}, sub, seat.member === st.host ? " · host" : "")), h("div", { class: "p-score", "data-seat": i, title: "Points so far" }, winner ? "👑 " : "", sc.total)),
      h("div", { class: "p-stats" }, h("span", { class: "pips", title: `${plural(left, "follower")} in hand` }, Array.from({ length: S.config.followers }, (_, k) => meepleSvg(seat.color, 17, false, `pip${k >= left ? " used" : ""}`))), active ? h("span", { class: "turn-flag" }, "on turn") : null),
      h("div", { class: "p-cats" }, CATS.map(([k, ic, name]) => h("span", { title: `${name}: ${sc[k]} points` }, h("i", {}, ic), h("b", {}, sc[k])))),
    );
  });
  const watching = st.spectators.filter((x) => x.connected);
  morph(box, [cards, watching.length ? h("div", { class: "pl-sub watching" }, `👀 Watching: ${watching.map((x) => x.name).join(", ")}`) : null]);
}

function renderHud(st) {
  const box = $("#hud");
  const g = st.game;
  if (!box || !g) return;
  morph(box, [
    h("span", { class: "chip", "data-key": "left", title: "Tiles still in the stack" }, "🂠 ", g.stack, " left"),
    h("button", { class: "chip", "data-key": "guide", title: "What is left in the stack", onclick: () => showRules(S.config, S.state, "tiles") }, "🧩 Tiles"),
  ]);
}

function boardModel(st) {
  const g = st.game;
  const mine = !!g.me?.my_turn && g.phase === "play";
  let ghost = null;
  if (mine && S.ui.cell) {
    const rots = S.places.get(key(...S.ui.cell)) || [];
    const hit = rots.find(([r]) => r === S.ui.rot) || rots[0];
    if (hit) ghost = { x: S.ui.cell[0], y: S.ui.cell[1], tile: g.tile, rot: hit[0], pieces: hit[1], piece: hit[1].includes(S.ui.piece) ? S.ui.piece : null, color: colorOf(st, st.you.seat) };
  }
  return {
    tiles: g.board,
    meeples: g.meeples,
    catalogue: S.config.tiles,
    colors: st.seats.map((x) => x.color),
    spots: mine ? [...S.places.keys()].map((k) => k.split(",").map(Number)) : [],
    ghost,
    last: g.last?.id ?? null,
    fresh: S.fresh,
    freshM: S.freshM,
    flash: S.flash,
  };
}

function renderBoard(st) {
  if (!S.board || !st.game) return;
  S.board.render(boardModel(st));
}

// ------------------------------------------------------------------ placing: pick a spot, turn the tile, pick a follower
function turns(tile) {
  return S.config.rotations[tile] || [0];
}

function clickSpot(x, y) {
  const g = S.state?.game;
  const rots = S.places.get(key(x, y));
  if (!g?.me?.my_turn || !rots) return;
  // the nearest legal turn at or after the one the tile shows now
  const order = [0, 1, 2, 3].map((d) => (S.ui.rot + d) % 4);
  const r = order.find((o) => rots.some(([rr]) => rr === o)) ?? rots[0][0];
  S.ui.cell = [x, y];
  S.ui.rot = r;
  if (!rots.find(([rr]) => rr === r)?.[1].includes(S.ui.piece)) S.ui.piece = null;
  sfx.select();
  renderBoard(S.state);
  renderDock();
}

function rotate(dir) {
  const g = S.state?.game;
  if (!g?.me?.my_turn || g.phase !== "play") return;
  const list = S.ui.cell ? (S.places.get(key(...S.ui.cell)) || []).map(([r]) => r) : turns(g.tile);
  if (list.length < 2) return;
  const i = list.indexOf(S.ui.rot);
  S.ui.rot = list[(i + dir + list.length) % list.length] ?? list[0];
  if (S.ui.cell) {
    const rots = S.places.get(key(...S.ui.cell));
    if (!rots.find(([r]) => r === S.ui.rot)?.[1].includes(S.ui.piece)) S.ui.piece = null;
  }
  sfx.rotate();
  renderBoard(S.state);
  renderDock();
}

function clickPiece(i) {
  S.ui.piece = S.ui.piece === i ? null : i;
  if (S.ui.piece == null) sfx.deselect();
  else sfx.meeple();
  renderBoard(S.state);
  renderDock();
}

function clearChoice() {
  if (!S.ui.cell) return;
  S.ui.cell = null;
  S.ui.piece = null;
  sfx.deselect();
  renderBoard(S.state);
  renderDock();
}

function confirmPlay() {
  const g = S.state?.game;
  if (!g?.me?.my_turn || !S.ui.cell || S.ui.pending) return;
  const [x, y] = S.ui.cell;
  act({ type: "play", x, y, rot: S.ui.rot, piece: S.ui.piece });
}

document.addEventListener("keydown", (e) => {
  if (e.target.closest?.("input, textarea, select") || e.ctrlKey || e.metaKey || e.altKey) return;
  const g = S.state?.game;
  if (!g?.me?.my_turn || g.phase !== "play" || overlay.firstChild || document.querySelector(".backdrop")) return;
  if (e.key === "r" || e.key === "R") rotate(1);
  else if (e.key === "e" || e.key === "E") rotate(-1);
  else if (e.key === "Escape") clearChoice();
  else if (e.key === "Enter") confirmPlay();
});

function handTile(st, rot, mine) {
  const g = st.game;
  if (!g.tile) return h("div", { class: "hand idle", "data-key": "hand" });
  return h(
    "div",
    { class: "hand", "data-key": "hand" },
    h("div", { class: "hand-tile", id: "handtile", title: mine && turns(g.tile).length > 1 ? "Click to turn" : tileInfo(g.tile).title, onclick: () => (mine ? rotate(1) : null) }, tileSvg(g.tile, rot, 88), h("span", { class: "count", title: "Tiles left in the stack after this one" }, g.stack)),
  );
}

function renderDock() {
  const box = $("#dock");
  const st = S.state;
  if (!box || !st?.game) return;
  const g = st.game;
  const you = st.you.seat;
  const mine = !!g.me?.my_turn;
  const cur = seatName(st, g.current);
  const pending = S.ui.pending;
  let main;
  const buttons = [];
  let cls = "";
  let rot = 0;
  if (g.phase === "over") {
    main = h("div", { class: "prompt" }, h("b", {}, "The land is full."), h("span", {}, " Look around the board, or open the final scores."));
    buttons.push(h("button", { class: "btn primary", onclick: () => { S.ui.summaryHidden = false; renderOverlay(true); } }, "🏆 Final scores"));
    cls = "over";
  } else if (mine) {
    cls = "mine";
    rot = S.ui.rot;
    const cell = S.ui.cell;
    const rots = cell ? S.places.get(key(...cell)) || [] : [];
    const options = rots.find(([r]) => r === S.ui.rot)?.[1] ?? [];
    const piece = S.ui.piece;
    const kind = piece != null ? tileInfo(g.tile).pieces[piece].kind : null;
    const canTurn = (cell ? rots.length : turns(g.tile).length) > 1;
    const left = g.supply[you];
    const stepOne = h("span", { class: `step${cell ? " done" : ""}` }, h("i", {}, cell ? "✓" : "1"), cell ? " Tile placed on the table" : ` Tile: click a glowing place${canTurn ? ", turn it with R" : ""}`);
    const followerText = !cell ? " Follower (optional): after the tile" : piece != null ? ` ${cap(FOLLOWER[kind])} ${WHERE[kind]}` : !left ? " No followers left in your hand" : options.length ? " Follower (optional): click a marker on the tile" : " No free place for a follower here";
    const stepTwo = h("span", { class: `step${piece != null ? " done" : ""}` }, h("i", {}, piece != null ? "✓" : "2"), followerText);
    main = h("div", { class: "prompt" }, h("div", { class: "steps" }, stepOne, stepTwo));
    if (canTurn) buttons.push(h("button", { class: "btn icon", title: "Turn counter-clockwise (E)", onclick: () => rotate(-1) }, "↺"), h("button", { class: "btn icon", title: "Turn clockwise (R)", onclick: () => rotate(1) }, "↻"));
    buttons.push(h("button", { class: "btn primary", disabled: !cell || pending, title: "Enter", onclick: confirmPlay }, piece != null ? `✓ Place with ${FOLLOWER[kind]}` : "✓ Place tile"));
    if (cell) buttons.push(h("button", { class: "btn ghost icon", title: "Start over (Esc)", onclick: clearChoice }, "✕"));
  } else {
    const bot = st.seats[g.current]?.bot;
    main = h("div", { class: "prompt waiting" }, h("span", { class: `dot c-${colorOf(st, g.current)}` }), h("b", {}, cur), h("span", {}, bot ? " is thinking…" : " is placing a tile…"));
    if (st.seats[g.current]?.connected === false && !bot) main = h("div", { class: "prompt waiting" }, h("b", {}, cur), h("span", {}, " is offline."), st.host === S.me ? h("button", { class: "btn small", onclick: () => send({ type: "autoplay", seat: g.current, on: true }) }, "Let a bot play") : null);
  }
  const timer = g.time_left != null && g.phase !== "over" ? h("div", { class: "timer", "data-key": "timer" }, h("i", { id: "timerbar" })) : null;
  morph(box, h("div", { class: `dock-in ${cls}`, id: "dockin" }, g.phase === "over" ? h("div", { class: "hand idle", "data-key": "hand" }) : handTile(st, rot, mine), h("div", { class: "dock-main" }, main, h("div", { class: "dock-actions" }, buttons)), timer));
}

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

function tickTimer() {
  const bar = document.getElementById("timerbar");
  if (!bar || !S.timer.endAt) return;
  const left = Math.max(0, S.timer.endAt - performance.now());
  bar.style.width = `${Math.min(100, (left / (S.timer.total * 1000)) * 100)}%`;
  bar.classList.toggle("low", left < 10000);
}

// ------------------------------------------------------------------ lobby
function renderLobby(st, main) {
  const isHost = st.host === S.me;
  const mySeat = st.you.seat;
  const n = st.seats.length;
  const set = st.settings;
  const change = (k, v) => send({ type: "settings", changes: { [k]: v } });
  const hostName = st.seats.find((x) => x.member === st.host)?.name || st.spectators.find((x) => x.member === st.host)?.name || "the host";
  const max = S.config.max_seats || 5;
  const min = S.config.min_seats || 2;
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
  const spectators = st.spectators.filter((x) => x.connected);
  const seatsPanel = h(
    "section",
    { class: "panel" },
    h("h3", {}, "Players", h("small", {}, `${n} / ${max}`)),
    h("div", { class: "seat-list" }, seatRows),
    isHost
      ? h(
          "div",
          { class: "seat-tools" },
          S.bots.map((b) => h("button", { class: "btn small bot-add", "data-key": `bot-${b.key}`, disabled: n >= max, title: `${b.label}: ${b.description}`, onclick: () => send({ type: "add_bot", bot: b.key }) }, "🤖+ ", b.label, " ", h("span", { class: "stars" }, "★".repeat(b.stars)))),
          h("button", { class: "btn small", disabled: n < 2, title: "Shuffle the order of play", onclick: () => send({ type: "shuffle" }) }, "🔀 Shuffle"),
        )
      : null,
    spectators.length ? h("p", { class: "waiting" }, "Watching: ", spectators.map((x) => x.name).join(", ")) : null,
    n < min ? h("p", { class: "hint" }, `Carcassonne is for ${min} to ${max} players. Add a bot or wait for a friend.`) : h("p", { class: "hint" }, "A random player starts; play goes round the table in the order shown."),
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
  const settingsPanel = h(
    "section",
    { class: "panel" },
    h("h3", {}, "Table rules", isHost ? null : h("small", {}, "set by the host")),
    h(
      "div",
      { class: "settings" },
      row("Turn timer", "The autopilot finishes your turn when time runs out", select("turn_timer", (S.config.turn_timers || [0]).map((v) => [v, v ? `${v} s` : "Off"]))),
      row("Bot speed", "How quickly the bots play", select("bot_speed", [["slow", "Relaxed"], ["normal", "Normal"], ["fast", "Fast"]])),
    ),
    h("p", { class: "hint" }, "The base game: 72 tiles, 7 followers each, farmers included. Everything follows the original rule book."),
  );
  const ready = n >= min;
  const rules = h("button", { class: "btn ghost", onclick: () => showRules(S.config, null) }, "📖 Rule book");
  const actions = isHost
    ? h("div", { class: "lobby-actions" }, rules, h("button", { class: "btn primary big", disabled: !ready, onclick: () => send({ type: "start" }) }, ready ? "🏰 Start the game" : `Need ${min} players`))
    : h("div", { class: "lobby-actions" }, rules, h("span", { class: "waiting" }, `Waiting for ${hostName} to start the game…`));
  morph(main, h("section", { class: "lobby", id: "lobby" }, lobbyHero(), h("div", { class: "lobby-grid" }, h("div", { class: "lobby-col" }, seatsPanel), settingsPanel), actions));
}

function lobbyHero() {
  const picks = [["E", 0], ["U", 1], ["V", 0], ["A", 0], ["D", 0]];
  const tiles = picks.map(([k, rot], i) => s("g", { transform: `translate(${i * 90 + 4} 6) scale(0.86)` }, s("use", { href: `#tile-${k}-${rot}` })));
  return h("div", { class: "hero", "data-key": "hero" }, s("svg", { viewBox: "0 0 460 96", class: "hero-art", "aria-hidden": "true" }, tiles), h("div", { class: "hero-text" }, h("h1", {}, "Carcassonne"), h("p", {}, "Lay tiles to grow roads, cities and monasteries around the walled town, and send your followers to claim them.")));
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
  const body = [...CATS.map(([k, ic, name]) => line([h("span", { class: "cat-ic" }, ic), name], (sc) => sc[k])), line("Total", (sc) => h("b", { class: "count", "data-to": sc.total }, "0"), "grand")];
  const names = win.map((i) => seatName(st, i)).join(" & ");
  const title = `${names} ${win.length > 1 ? "share the victory" : "wins"}!`;
  const sub = `${res.scores[win[0]].total} points`;
  let close = () => {};
  const hide = () => {
    S.ui.summaryHidden = true;
    close();
    renderDock();
  };
  const box = h(
    "div",
    { class: "modal over-modal" },
    h("div", { class: "over-head" }, h("div", { class: "trophy" }, "🏆"), h("h2", {}, title), h("p", { class: "sub" }, sub)),
    h("div", { class: "pad-scroll" }, h("table", { class: "final" }, h("thead", {}, head), h("tbody", {}, body))),
    h("div", { class: "actions" }, h("button", { class: "btn ghost", onclick: hide }, "Look at the land"), isHost ? h("button", { class: "btn", onclick: () => (hide(), send({ type: "to_lobby" })) }, "Back to lobby") : null, isHost ? h("button", { class: "btn primary", onclick: () => (hide(), send({ type: "play_again" })) }, "Play again") : h("span", { class: "waiting" }, "The host can start the next game")),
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
  const colors = ["#e9b34a", "#d8473c", "#3f7fdb", "#3fa653", "#e8c53a", "#fff6df"];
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
  bit.animate([{ transform: "translateY(0) scale(0.6)", opacity: 0 }, { transform: "translateY(-30px) scale(1.3)", opacity: 1, offset: 0.2 }, { transform: "translateY(-110px) scale(1)", opacity: 0 }], { duration: 1800, easing: "ease-out" }).finished.then(() => bit.remove(), () => bit.remove());
}

// ------------------------------------------------------------------ boot
async function boot() {
  try {
    const res = await fetch(`${BASE}api/config`);
    S.config = await res.json();
    S.bots = S.config.bots || [];
  } catch {
    app.replaceChildren(h("div", { class: "center-msg" }, h("p", {}, "Cannot reach the server.")));
    return;
  }
  installDefs(S.config);
  router();
}

boot();
