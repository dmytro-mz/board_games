import { frameLoop, gameBase, leaveRoom, NAME_KEY, socketUrl, TOKEN_KEY } from "/static/shared/platform.js";
import { copyText, h, morph, openDialog, s, toast } from "/static/shared/dom.js";
import { ROMAN, RUNES, RACE_NAMES, SKILL_NAMES, art, cardFace, ic, installArt, tileFace, tokenFace, tokenShort } from "./art.js";
import { SIDE_COLOR, buildMap, buildTrack } from "./board.js";
import { pieceSvg } from "./pieces.js";
import { rulesDialog } from "./rules.js";
import { cardLines, costLine, tileText } from "./texts.js";
import { getVolume, isMuted, setMuted, setVolume, sfx, unlockAudio } from "./sound.js";

// The turn timer only draws frames while a timer is running (`tickTimer`, kicked after every render).
const kickTimer = frameLoop(tickTimer, () => S.timer.endAt && S.state?.status === "playing");

const BASE = gameBase(import.meta.url); // /g/<key>/: this game's server routes
const app = document.getElementById("app");
const overlay = document.getElementById("overlay");
const URL_TOKEN = takeTokenFromUrl();
const SIDE_NAMES = ["Fellowship of the Ring", "Sauron"];
const SIDE_SHORT = ["Fellowship", "Sauron"];
const COLORS = ["grey", "green", "red", "purple", "yellow", "blue"];
const SKILLS = ["ruse", "strength", "courage", "knowledge", "leadership"];
const RACES = ["elves", "ents", "hobbits", "humans", "dwarves", "wizards"];
const MS = { take: 720, discard: 620, tile: 760, coins: 380, units: 480, conflict: 800, move: 640, remove: 600, quest: 700, bonus: 420, token: 700, chapter: 2000, extra: 800 };

const S = {
  cfg: null,
  cards: {},
  tiles: {},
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
  layoutKey: "",
  lay: { areaH: 150, sw: 70 },
};
localStorage.setItem(TOKEN_KEY, S.token);

function freshUi() {
  return { sel: null, menu: false, sideOpen: false, moveFrom: null, pending: false, promptKey: "", unread: 0, winShown: false, anim: false };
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

const ADJECTIVES = ["Bold", "Brave", "Wandering", "Stubborn", "Merry", "Wise", "Grim", "Swift", "Gentle", "Loyal"];
const NOUNS = ["Ranger", "Hobbit", "Wanderer", "Captain", "Dwarf", "Rider", "Scout", "Pilgrim", "Keeper", "Smith"];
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
const bottomSeat = (st) => st.you.seat ?? 0; // the seat drawn at the bottom: yours, or the Fellowship for watchers
const cardOf = (id) => S.cards[id];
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
  document.title = `Duel for Middle-earth · ${code}`;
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
  S.ui.sel = null;
  S.ui.moveFrom = null;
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
      showFatal(msg.message);
      break;
  }
}

function showFatal(message) {
  app.replaceChildren(h("div", { class: "center-msg" }, h("div", {}, h("h2", {}, message), h("p", {}, "Tables close a while after everyone has left."), h("button", { class: "btn primary big", onclick: () => leaveRoom() }, "Start a new table"))));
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
  const before = live ? recordRects(prev) : null;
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
    S.layoutKey = "";
    if (!document.hidden) sfx.shuffle();
  }
  if (next.status === "lobby") S.parts = null;
  if (S.ui.sel && !selAvailable(next)) S.ui.sel = null;
  if (S.ui.moveFrom && !(g?.pending?.kind === "move" && isMine(next))) S.ui.moveFrom = null;
  const plan = live ? timeline(events, prev, next) : { items: [], total: 0, fresh: {} };
  if (calm.matches) plan.total = Math.min(plan.total, 250); // reduced motion: no flights, so no waiting for them
  S.busyUntil = performance.now() + plan.total;
  S.ui.anim = plan.total > 0;
  render(plan.fresh, prev);
  if (live) runTimeline(plan, before, next);
  if (plan.total > 0) later(() => {
    S.ui.anim = false;
    render();
  }, plan.total + 30);
  afterApply(prev, next, plan.total);
}

function afterApply(prev, next, delay) {
  if (isMine(next) && !(prev && isMine(prev))) {
    later(() => sfx.turn(), Math.max(0, delay - 100));
    if (document.hidden) document.title = "🔔 Your turn! · Duel for Middle-earth";
  }
  if (next.status === "game_over" && prev?.status === "playing") {
    const g = next.game;
    const won = g.winner != null && g.winner === next.you.seat;
    later(() => {
      renderOverlay();
      if (g.winner == null) sfx.chapter();
      else if (won) sfx.fanfare();
      else if (next.you.seat != null) sfx.lose();
      else sfx.fanfare();
    }, delay + 500);
  }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && S.code) document.title = `Duel for Middle-earth · ${S.code}`;
});

// ------------------------------------------------------------------ animation timeline
// The state is drawn at once in its final form; the events that led to it are replayed on top, in order, as flights,
// pops and flashes. `timeline` assigns each event a start time; `fresh` tells the renderer what is new (and when).
function timeline(events, prev, next) {
  const items = [];
  const fresh = { pop: true, delay: {}, reveal: new Set(), chapter: false, tokens: new Set() };
  let t = 0;
  const add = (kind, ev, dur) => {
    items.push({ t, kind, ev, dur });
    t += dur;
  };
  for (const ev of events) {
    switch (ev.kind) {
      case "chapter":
        if (prev.game.chapter !== next.game.chapter) {
          fresh.chapter = true;
          add("chapter", ev, MS.chapter);
        }
        break;
      case "take":
        add("take", ev, MS.take);
        break;
      case "discard":
        add("discard", ev, MS.discard);
        break;
      case "tile":
        add("tile", ev, MS.tile);
        break;
      case "coins":
        if (ev.n) add("coins", ev, ev.quiet ? 0 : MS.coins);
        break;
      case "units":
        fresh.delay[ev.region] = Math.min(fresh.delay[ev.region] ?? Infinity, t);
        add("units", ev, MS.units);
        break;
      case "fortress":
        fresh.delay[`f:${ev.region}:${ev.seat}`] = t;
        add("fortress", ev, 420);
        break;
      case "conflict":
        add("conflict", ev, MS.conflict);
        break;
      case "move":
        fresh.delay[ev.dst] = Math.min(fresh.delay[ev.dst] ?? Infinity, t + MS.move * 0.6);
        add("move", ev, MS.move);
        break;
      case "remove_unit":
      case "remove_fortress":
      case "discard_grey":
        add(ev.kind, ev, MS.remove);
        break;
      case "quest":
        if (ev.n) add("quest", ev, MS.quest);
        break;
      case "bonus":
        add("bonus", ev, MS.bonus);
        break;
      case "token":
        fresh.tokens.add(ev.token);
        add("token", ev, MS.token);
        break;
      case "extra_turn":
        add("extra", ev, MS.extra);
        break;
      case "reveal":
        ev.cards.forEach((c) => fresh.reveal.add(c));
        add("reveal", ev, 360);
        break;
      default:
        break;
    }
  }
  return { items, total: Math.min(t, 5200), fresh };
}

function runTimeline(plan, before, next) {
  for (const it of plan.items) later(() => playItem(it, before, next), it.t);
}

function playItem({ kind, ev, dur }, before, st) {
  const me = bottomSeat(st);
  const g = st.game;
  switch (kind) {
    case "chapter":
      showChapterBanner(ev.chapter);
      sfx.chapter();
      break;
    case "take": {
      sfx.card();
      const dest = document.querySelector(`.area [data-key="card:${ev.card}"]`);
      const from = ev.from_discard ? $("#discard")?.getBoundingClientRect() : before.get(`card:${ev.card}`);
      if (dest && from) flyCard(ev.card, from, dest, dur);
      if (ev.paid) floatText(coinAnchor(ev.seat), `−${ev.paid}`, "neg");
      if (ev.chain) floatText(coinAnchor(ev.seat), "⛓ free", "pos");
      break;
    }
    case "discard": {
      sfx.discard();
      const from = before.get(`card:${ev.card}`);
      const dest = $("#discard");
      if (from && dest) flyCard(ev.card, from, dest, dur, true);
      break;
    }
    case "tile": {
      sfx.fortress();
      const from = before.get(`tile:${ev.tile}`);
      const dest = document.querySelector(`.area [data-key="tile:${ev.tile}"]`);
      if (from && dest) flyTile(ev.tile, from, dest, dur);
      if (ev.paid) floatText(coinAnchor(ev.seat), `−${ev.paid}`, "neg");
      break;
    }
    case "coins":
      if (ev.n > 0) {
        floatText(coinAnchor(ev.seat), `+${ev.n}`, "pos");
        sfx.coin();
      } else {
        floatText(coinAnchor(ev.seat), `${ev.n}`, "neg");
        sfx.loseCoin();
      }
      bump(coinAnchor(ev.seat));
      break;
    case "units":
      sfx.unit();
      S.parts.map.flash(ev.region, "arrive");
      break;
    case "fortress":
      sfx.fortress();
      S.parts.map.flash(ev.region, "arrive");
      break;
    case "conflict":
      sfx.clash();
      S.parts.map.flash(ev.region, "clash");
      ghostPawns(ev.region, [0, 1], "die", ev.n);
      break;
    case "move": {
      sfx.march();
      ghostMove(ev.src, ev.dst, ev.seat, dur);
      break;
    }
    case "remove_unit":
      sfx.remove();
      S.parts.map.flash(ev.region, "hit");
      ghostPawns(ev.region, [1 - ev.seat], "die", 1);
      break;
    case "remove_fortress":
      sfx.remove();
      S.parts.map.flash(ev.region, "hit");
      break;
    case "discard_grey":
      sfx.remove();
      break;
    case "quest": {
      sfx.ring();
      const fig = S.parts.track.figure(ev.who);
      fig.classList.remove("hop");
      void fig.offsetWidth;
      fig.classList.add("hop");
      break;
    }
    case "bonus":
      sfx.bonus();
      S.parts.track.pulse(ev.seat, ev.step);
      break;
    case "token": {
      sfx.token();
      const el = document.querySelector(`.area [data-key="token:${ev.token}"]`);
      el?.classList.add("pop");
      break;
    }
    case "extra":
      sfx.extra();
      banner(`${seatName(st, ev.seat)} takes another turn`);
      break;
    case "reveal":
      sfx.reveal();
      break;
    default:
      break;
  }
  void g;
  void me;
}

const coinAnchor = (seat) => document.querySelector(`.area[data-seat="${seat}"] .coins`);
function bump(el) {
  if (!el) return;
  el.classList.remove("bump");
  void el.offsetWidth;
  el.classList.add("bump");
}

function floatText(anchor, text, cls) {
  if (!anchor) return;
  const r = anchor.getBoundingClientRect();
  const el = h("div", { class: `float ${cls}`, style: { left: `${r.left + r.width / 2}px`, top: `${r.top}px` } }, text);
  document.body.append(el);
  setTimeout(() => el.remove(), 1300);
}

function banner(text, ms = 1500) {
  const el = h("div", { class: "toast-banner" }, text);
  document.body.append(el);
  setTimeout(() => el.remove(), ms);
}

function showChapterBanner(ch) {
  const el = h("div", { class: "chapter-banner" }, h("div", { class: "cb-inner" }, h("small", {}, "The tale continues"), h("b", {}, `Chapter ${ROMAN[ch]}`)));
  document.body.append(el);
  setTimeout(() => el.remove(), MS.chapter);
}

const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const narrowScreen = () => window.matchMedia("(max-width: 900px)").matches;

function flyCard(id, from, destEl, dur, toDiscard = false) {
  if (calm.matches) return;
  const dest = destEl.getBoundingClientRect ? destEl.getBoundingClientRect() : destEl;
  const w = from.width;
  const ghost = cardFace(cardOf(id), { cls: "ghost-card" });
  ghost.style.setProperty("--w", `${w}px`);
  ghost.style.cssText += `;position:fixed;left:${from.left}px;top:${from.top}px;z-index:90;pointer-events:none;transform-origin:0 0;margin:0`;
  document.body.append(ghost);
  const sx = dest.width / w;
  const dx = dest.left - from.left;
  const dy = dest.top - from.top;
  const hold = destEl.classList ? destEl : null;
  hold?.classList.add("hold");
  const anim = ghost.animate(
    [
      { transform: "translate(0,0) scale(1) rotate(0)", opacity: 1 },
      { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 26}px) scale(${1 + (sx - 1) * 0.5}) rotate(${toDiscard ? -6 : 2}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px,${dy}px) scale(${sx}) rotate(0)`, opacity: toDiscard ? 0.2 : 1 },
    ],
    { duration: dur, easing: "cubic-bezier(.3,.7,.3,1)", fill: "forwards" },
  );
  anim.onfinish = () => {
    ghost.remove();
    hold?.classList.remove("hold");
    hold?.classList.add("landed");
    setTimeout(() => hold?.classList.remove("landed"), 500);
  };
}

function flyTile(id, from, destEl, dur) {
  if (calm.matches) return;
  const dest = destEl.getBoundingClientRect();
  const ghost = tileFace(S.tiles[id], { cls: "ghost-card" });
  ghost.style.setProperty("--w", `${from.width / 1.6}px`);
  ghost.style.cssText += `;position:fixed;left:${from.left}px;top:${from.top}px;z-index:90;pointer-events:none;transform-origin:0 0;margin:0`;
  document.body.append(ghost);
  destEl.classList.add("hold");
  const anim = ghost.animate(
    [{ transform: "translate(0,0) scale(1)" }, { transform: `translate(${dest.left - from.left}px,${dest.top - from.top}px) scale(${dest.width / from.width})` }],
    { duration: dur, easing: "cubic-bezier(.3,.7,.3,1)", fill: "forwards" },
  );
  anim.onfinish = () => {
    ghost.remove();
    destEl.classList.remove("hold");
  };
}

function pawnGhost(side, x, y, cls) {
  const el = pieceSvg(side, `pw ghost s${side} ${cls}`);
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  document.body.append(el);
  return el;
}

function ghostPawns(region, sides, cls, n) {
  const c = S.parts.map.center(region);
  for (const side of sides)
    for (let i = 0; i < Math.min(n, 3); i++) {
      const el = pawnGhost(side, c.x + (side ? 14 : -14) + i * 6 - 6, c.y, cls);
      setTimeout(() => el.remove(), 800);
    }
  const boom = h("span", { class: "boom", style: { left: `${c.x}px`, top: `${c.y}px` } }, "✦");
  if (cls === "die" && sides.length === 2) document.body.append(boom);
  setTimeout(() => boom.remove(), 800);
}

function ghostMove(src, dst, seat, dur) {
  if (calm.matches) return;
  const a = S.parts.map.center(src);
  const b = S.parts.map.center(dst);
  const el = pawnGhost(seat, a.x, a.y, "fly");
  const anim = el.animate([{ transform: "translate(-50%,-50%) scale(1)" }, { transform: `translate(calc(-50% + ${(b.x - a.x) / 2}px), calc(-50% + ${(b.y - a.y) / 2 - 22}px)) scale(1.4)`, offset: 0.5 }, { transform: `translate(calc(-50% + ${b.x - a.x}px), calc(-50% + ${b.y - a.y}px)) scale(1)` }], { duration: dur * 0.9, easing: "ease-in-out", fill: "forwards" });
  anim.onfinish = () => el.remove();
}

// Where every card, tile and the discard pile was before the new state is drawn (for flights).
function recordRects(prev) {
  const map = new Map();
  for (const el of document.querySelectorAll("#pyramid [data-key], #tiles [data-key]")) {
    const r = el.getBoundingClientRect();
    if (r.width) map.set(el.dataset.key, r);
  }
  void prev;
  return map;
}

// ------------------------------------------------------------------ chrome: shell, top bar, menu, side panel
function buildShell() {
  app.replaceChildren(
    h(
      "div",
      { class: "shell" },
      h("header", { class: "topbar", id: "topbar" }),
      h("main", { class: "main", id: "main" }, h("div", { class: "center-msg" }, h("p", {}, "Gathering the Fellowship…"))),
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
  else if (g) info = `Chapter ${ROMAN[g.chapter]}`;
  const before = [h("span", { class: "brand" }, "Duel for Middle-earth"), h("span", { class: "chip code", title: "Copy table code", onclick: copyCode }, "📋 ", S.code), h("span", { class: "round-info" }, info), h("span", { class: "spacer" }), st?.status === "lobby" ? h("button", { class: "btn primary small invite-btn", title: `Copy the invite link (${inviteUrl()})`, onclick: copyInvite }, "🔗 ", h("span", { class: "invite-label" }, "Copy invite link")) : null, iconBtn("❓", "How to play", () => rulesDialog(S.cfg))].filter(Boolean);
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
    item("🔗 Copy invite link", copyInvite),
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
  const re = /\[\[(card|tile|token):([^\]]+)\]\]/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    out.push(text.slice(last, m.index));
    const [, kind, id] = m;
    if (kind === "card" && cardOf(id)) out.push(h("span", { class: `chip-card c-${cardOf(id).color}`, "data-card": id }, cardOf(id).name));
    else if (kind === "tile" && S.tiles[id]) out.push(h("span", { class: "chip-card chip-tile", "data-tile": id }, S.tiles[id].name));
    else if (kind === "token") {
      const [race, eff] = id.split(":");
      out.push(h("span", { class: "chip-card chip-token", "data-token": id }, `${RACE_NAMES[race]} token`));
    }
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return out;
}

function feedEntry(entry) {
  if (entry.kind === "chat") return h("div", { class: "entry chat" }, h("b", {}, entry.name), ": ", entry.text);
  const st = S.state;
  const dot = entry.seat != null && st?.seats[entry.seat] ? h("span", { class: "who", style: { background: SIDE_COLOR[entry.seat] } }) : null;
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

// One tap on an emoji sends a reaction that pops up big on every other screen.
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
  const mine = msg.member === S.me;
  if (mine) {
    // a small echo by my own name, so I see it went out
    const plate = document.querySelector(`.area[data-seat="${msg.seat}"] .pname`);
    const r = (plate || document.body).getBoundingClientRect();
    const el = h("div", { class: "reaction", style: { left: `${r.left + 20}px`, top: `${r.top}px` } }, msg.emoji);
    document.body.append(el);
    setTimeout(() => el.remove(), 2200);
    return;
  }
  // everybody else gets it big over the middle of the table, with the sender's name
  const name = (msg.seat != null && S.state?.seats[msg.seat]?.name) || "Someone";
  const box = (document.querySelector(".map-wrap") || document.body).getBoundingClientRect();
  const el = h("div", { class: "reaction big", style: { left: `${box.left + box.width / 2}px`, top: `${box.top + box.height / 2}px` } }, h("span", { class: "emo" }, msg.emoji), h("span", { class: "from" }, name));
  document.body.append(el);
  sfx.chat();
  setTimeout(() => el.remove(), 2800);
}

// ------------------------------------------------------------------ render
function render(fresh = {}, prev = null) {
  renderTop();
  const st = S.state;
  const main = $("#main");
  if (!st || !main) return;
  if (st.status === "lobby") renderLobby(st, main);
  else renderTable(st, main, fresh, prev);
  renderSide(st);
  renderOverlay();
  kickTimer();
}

function avatar(s, side) {
  const label = s.bot ? "🤖" : (s.name || "?").trim().charAt(0).toUpperCase();
  return h("span", { class: `avatar side${side} ${s.bot ? "bot" : s.connected ? "online" : "offline"}` }, label);
}

function renderLobby(st, main) {
  S.parts = null;
  const isHost = st.host === S.me;
  const mySeat = st.you.seat;
  const n = st.seats.length;
  const hostName = st.seats.find((s) => s.member === st.host)?.name || st.spectators.find((s) => s.member === st.host)?.name || "the host";
  const random = st.settings.sides === "random";
  const seatRows = [];
  st.seats.forEach((s, i) => {
    const bot = s.bot ? botInfo(s.bot) : null;
    const isMe = i === mySeat;
    if (i === 1) seatRows.push(h("div", { class: "versus-line" }, "AGAINST"));
    seatRows.push(
      h(
        "div",
        { class: `seat-row side${i}` },
        avatar(s, i),
        h("span", { class: "name" }, s.name),
        h("span", { class: "tag" }, random ? "side drawn at the start" : SIDE_SHORT[i]),
        s.member === st.host ? h("span", { class: "tag host" }, "Host") : null,
        isMe ? h("span", { class: "tag you" }, "You") : null,
        bot ? h("span", { class: "tag stars", title: bot.description }, "★".repeat(bot.stars)) : null,
        !s.bot && !s.connected ? h("span", { class: "tag" }, "offline") : null,
        isMe ? h("button", { class: "icon-btn", title: "Leave seat (watch instead)", onclick: () => send({ type: "stand" }) }, "⏏") : null,
        isHost && !isMe ? h("button", { class: "icon-btn", title: "Remove", onclick: () => send({ type: "remove_seat", seat: i }) }, "✕") : null,
      ),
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
    isHost && n < 2
      ? h("div", { class: "seat-tools" }, S.bots.map((b) => h("button", { class: "btn small bot-add", "data-key": `bot-${b.key}`, title: `${b.label}: ${b.description}`, onclick: () => send({ type: "add_bot", bot: b.key }) }, "🤖+ ", b.label, " ", h("span", { class: "stars" }, "★".repeat(b.stars)))))
      : null,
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
      row("Sides", "Who leads the Fellowship and who plays Sauron", select("sides", [["random", "Drawn at random"], ["fixed", "As seated (first seat: Fellowship)"]])),
      row("Turn timer", "The autopilot finishes your turn when time runs out", select("turn_timer", [[0, "Off"], [30, "30 s"], [60, "1 min"], [90, "90 s"], [180, "3 min"], [300, "5 min"]])),
      row("Bot speed", "How fast bots play", select("bot_speed", [["slow", "Relaxed"], ["normal", "Normal"], ["fast", "Fast"]])),
    ),
  );
  const actions = isHost
    ? h("div", { class: "lobby-actions" }, h("button", { class: "btn", disabled: n < 2, onclick: () => send({ type: "swap" }), title: "Swap the seats" }, "🔀 Swap seats"), h("button", { class: "btn primary big", disabled: n < 2, onclick: () => send({ type: "start" }) }, n < 2 ? "Waiting for an opponent" : "⚔️ Begin the duel"))
    : h("div", { class: "lobby-actions" }, h("span", { class: "waiting" }, `Waiting for ${hostName} to start the game…`));
  morph(main, h("section", { class: "lobby", id: "lobby" }, h("div", { class: "lobby-hero" }, h("h1", {}, "The Lord of the Rings"), h("h2", {}, "Duel for Middle-earth"), h("p", {}, "Race to Mount Doom, rally the free peoples, or conquer the map.")), h("div", { class: "lobby-grid" }, seatsPanel, h("div", { class: "lobby-col" }, settingsPanel)), actions));
}

// ------------------------------------------------------------------ the table
const legalOf = (g, type) => (g.legal || []).filter((a) => a.type === type);
function isMine(st) {
  return !!st && st.status === "playing" && st.game && !st.game.over && st.game.current === st.you.seat && st.game.legal.length > 0 && !S.ui.pending;
}
const canAct = (st) => isMine(st) && !S.ui.anim;

function ensureTable(st, main) {
  if (S.parts && main.querySelector(".table")) return S.parts;
  const parts = {
    map: buildMap(S.cfg, onRegion),
    track: buildTrack(S.cfg),
  };
  const table = h(
    "div",
    { class: "table" },
    h("section", { class: "area opp", id: "area-opp" }),
    h(
      "div",
      { class: "mid" },
      h("div", { class: "mid-l" }, h("div", { class: "map-wrap" }, parts.map.el), parts.track.el),
      h(
        "div",
        { class: "mid-r" },
        h("div", { class: "rhead" }, h("div", { class: "turnbar", id: "turnbar" })),
        h("div", { class: "pyr-wrap" }, h("div", { class: "pyramid", id: "pyramid" })),
        h("div", { class: "tiles", id: "tiles" }),
        h("div", { class: "panel-act", id: "actpanel" }),
      ),
    ),
    h("section", { class: "area me", id: "area-me" }),
  );
  main.replaceChildren(table);
  S.parts = parts;
  S.layoutKey = "";
  // a strip grows to a second row (or shrinks back) when its content or the fonts change: size the table again then
  S.stripWatch?.disconnect();
  S.stripWatch = new ResizeObserver(() => layout());
  for (const id of ["area-opp", "area-me"]) S.stripWatch.observe(table.querySelector(`#${id}`));
  return parts;
}

function renderTable(st, main, fresh, prev) {
  const parts = ensureTable(st, main);
  layout();
  const g = st.game;
  const me = bottomSeat(st);
  const opp = 1 - me;
  $("#area-opp").dataset.seat = opp;
  $("#area-me").dataset.seat = me;
  morph($("#area-opp"), areaNodes(st, opp, "opp"));
  morph($("#area-me"), areaNodes(st, me, "me"));
  morph($("#tiles"), tilesRow(st, fresh));
  morph($("#pyramid"), pyramidNodes(st, fresh, prev));
  $("#pyramid").dataset.chapter = g.chapter;
  const ui = mapUi(st);
  parts.map.update(g, ui, fresh);
  parts.track.update(g);
  parts.map.el.classList.toggle("choosing", !!(ui.targets || ui.sources));
  layout();
  for (const [key, ms] of Object.entries(fresh.delay || {})) {
    if (key.startsWith("f:")) continue;
    const r = parts.map.rgn[key];
    if (r) r.node.style.setProperty("--d", `${ms}ms`);
  }
}

function skillsOf(seat, g) {
  const fixed = {};
  const alts = [];
  for (const id of g.area[seat]) {
    const c = cardOf(id);
    if (c.color !== "grey") continue;
    for (const entry of c.gives) {
      if (entry.length === 1) fixed[entry[0]] = (fixed[entry[0]] || 0) + 1;
      else alts.push(entry);
    }
  }
  const wild = g.tokens_owned[seat].some((t) => t.endsWith(":skill_any"));
  return { fixed, alts, wild };
}

function areaNodes(st, seat, where) {
  const g = st.game;
  const s = st.seats[seat];
  const active = g.current === seat && !g.over;
  const cards = g.area[seat].map(cardOf);
  const byColor = Object.fromEntries(COLORS.map((c) => [c, cards.filter((x) => x.color === c)]));
  const { fixed, alts, wild } = skillsOf(seat, g);
  const races = {};
  for (const c of cards) if (c.race) races[c.race] = (races[c.race] || 0) + 1;
  const eagle = g.tokens_owned[seat].includes("hobbits:eagle");
  const chains = [...new Set(cards.map((c) => c.chain_out).filter(Boolean))];
  const fortsLeft = S.cfg.fortresses_each - Object.values(g.fortress).filter((f) => f[seat]).length;
  const sub = s.bot ? `${botInfo(s.bot)?.label || "bot"} bot` : s.autoplay ? "autopilot" : s.connected ? (seat === st.you.seat ? "you" : "online") : "offline";
  const timer = active && S.timer.endAt ? h("div", { class: "turn-timer" }, h("i", { id: `timer-${seat}` })) : null;
  const regionsHeld = Object.keys(g.units).filter((r) => g.units[r][seat] || g.fortress[r][seat]).length;
  // a pile per colour: its cards are the invisible landing spots of the flights and unfold when the pile is hovered
  const piles = COLORS.map((color) => {
    const list = byColor[color];
    return h("div", { class: `tpile c-${color} ${list.length ? "" : "empty"}`, "data-key": `stack:${color}`, tabindex: 0, title: list.length ? `${list.length} ${color} card${list.length > 1 ? "s" : ""}` : "" }, h("i", { class: "pback" }), h("b", { class: "pn" }, list.length || ""), h("div", { class: "pile-cards" }, list.map((c) => cardFace(c, { mini: true, key: `card:${c.id}`, onclick: () => select("card", c.id) }))));
  });
  const tiles = g.tiles_owned[seat].map((id) => h("div", { class: "tchip", "data-key": `tile:${id}`, "data-tile": id, title: S.tiles[id].name }, ic(`r-${S.tiles[id].region}`)));
  const tokens = g.tokens_owned[seat].map((id) => tokenFace(id, S.cfg, { cls: "small", key: `token:${id}` }));
  return [
    h("div", { class: `hud-id pinfo side${seat} ${active ? "active" : ""}`, "data-key": "pinfo" },
      avatar(s, seat),
      h("div", { class: "pid" }, h("b", { class: "pname", title: s.name }, s.name), h("span", { class: "psub" }, `${SIDE_NAMES[seat]} · ${sub}`), active ? h("span", { class: "hud-turn" }, seat === st.you.seat ? "Your turn" : s.bot ? "thinking…" : "playing") : null),
      st.host === S.me && !s.bot && !s.connected && st.status === "playing" ? h("button", { class: "btn small", title: "Let the autopilot play for them while they are away", onclick: () => send({ type: "autoplay", seat, on: !s.autoplay }) }, s.autoplay ? "Wait" : "Bot plays") : null,
      timer,
    ),
    h("div", { class: "hud-res", "data-key": "res" },
      h("span", { class: "coins", title: "Coins" }, ic("coin"), h("b", {}, g.coins[seat]), h("small", {}, "Coins")),
      h("span", { class: "hres", title: "Units in your supply" }, ic("unit", "ic-unit", "Units"), h("b", {}, g.unit_supply[seat]), h("small", {}, "in reserve")),
      h("span", { class: "hres forts", title: "Fortresses in your supply" }, ic("fort", "ic-fort", "Fortresses"), h("b", {}, fortsLeft), h("small", {}, "Fortresses")),
      h("span", { class: "hres", title: "Regions where you are present (7 wins at once)" }, ic(`r-${seat === 0 ? "gondor" : "mordor"}`), h("b", {}, `${regionsHeld}/7`)),
    ),
    h("div", { class: "hud-sk skills", "data-key": "sk", title: "Skills: each symbol may pay one cost per turn" },
      SKILLS.map((k) => h("span", { class: `sk ${fixed[k] ? "" : "zero"}`, title: SKILL_NAMES[k] }, ic(k), h("i", {}, fixed[k] || 0))),
      alts.map((a) => h("span", { class: "sk alt" }, a.map((k) => ic(k)))),
      wild ? h("span", { class: "sk alt wild", title: "Once per turn, any Skill" }, ic("ruse"), ic("leadership")) : null,
      !Object.keys(fixed).length && !alts.length && !wild ? h("span", { class: "none" }, "no Skills") : null,
    ),
    h("div", { class: "hud-rs", "data-key": "rs" },
      h("div", { class: "races-row", title: "Race symbols on your Green cards (six different win at once)" },
        RACES.map((r) => h("span", { class: `rs ${races[r] ? "on" : ""}`, title: `${RACE_NAMES[r]}: ${races[r] || 0}` }, ic(r), races[r] > 1 ? h("i", {}, `×${races[r]}`) : null)),
        eagle ? h("span", { class: "rs on", title: "Eagle: counts as a Race" }, ic("eagle")) : null,
      ),
      chains.length ? h("div", { class: "chains", title: "Chaining symbols you own" }, chains.map((c) => ic(`ch-${c}`))) : null,
    ),
    h("div", { class: "hud-tab", "data-key": "tab" }, h("div", { class: "tiles-own" }, tiles), h("div", { class: "tokens-own" }, tokens), h("div", { class: "piles-own" }, piles)),
  ];
}

function tilesRow(st, fresh) {
  const g = st.game;
  const mine = canAct(st) && !g.pending;
  const costs = g.costs?.tiles || {};
  const coins = g.coins[bottomSeat(st)];
  const tiles = g.tiles_shown.map((id) => {
    const t = S.tiles[id];
    const el = tileFace(t, { cls: `${mine ? "open" : ""} look ${S.ui.sel?.id === id ? "selected" : ""}`, onclick: () => select("tile", id) });
    const cost = costs[id];
    if (mine && cost != null) el.append(h("span", { class: `price ${cost > coins ? "no" : ""}` }, ic("coin"), h("b", {}, cost)));
    return el;
  });
  const left = g.tiles_left;
  return [h("div", { class: "tile-list", "data-key": "tl" }, tiles, g.tiles_shown.length === 0 ? h("span", { class: "none" }, "no Landmark tiles") : null), h("div", { class: "piles", "data-key": "piles" }, h("div", { class: "pile", title: `${left} Landmark tiles face down` }, ic("tile"), h("b", {}, left)), h("button", { class: "pile tk-pile", title: "Alliance tokens still in their stacks. Click to see them all", onclick: () => tokenSupplyDialog(st) }, s("svg", { class: "ic", viewBox: "0 0 60 70", "aria-hidden": "true" }, s("use", { href: "#tk-hobbits-eagle" })), h("b", {}, tokenCount(g)), h("small", {}, "tokens")), h("div", { class: "pile", id: "discard", title: "The discard pile (face down)" }, h("span", { class: "dback" }, "✕"), h("b", {}, g.discard_n)))];
}

function pyramidNodes(st, fresh, prev) {
  const g = st.game;
  const half = "var(--half)";
  const rows = Math.max(...g.slots.map((s) => s.r)) + 1;
  const xs = g.slots.map((s) => s.x);
  const xmin = Math.min(...xs);
  const mine = canAct(st) && !g.pending;
  const costs = g.costs?.cards || {};
  const coins = g.coins[bottomSeat(st)];
  const nodes = [];
  g.slots.forEach((slot, i) => {
    if (slot.taken) return;
    const style = { left: `calc(${slot.x - xmin} * ${half})`, top: `calc(${slot.r} * var(--rowh))`, zIndex: slot.r + 1 };
    let face;
    if (!slot.up) face = cardFace(null, { back: true, key: `slot-back:${i}`, cls: "facedown", chapter: g.chapter });
    else {
      const c = cardOf(slot.card);
      const isOpen = mine && slot.open;
      face = cardFace(c, { key: `card:${c.id}`, cls: `${isOpen ? "open" : ""} look ${S.ui.sel?.id === c.id ? "selected" : ""} ${fresh.reveal?.has(c.id) ? "flipin" : ""}`, onclick: () => select("card", c.id) });
      if (isOpen) {
        const cost = costs[c.id];
        if (cost) face.append(h("span", { class: `price ${cost.chain ? "chain" : cost.coins > coins ? "no" : ""}` }, cost.chain ? ic(`ch-${c.chain_in}`) : ic("coin"), h("b", {}, cost.chain ? "free" : cost.coins)));
      }
    }
    if (fresh.chapter) style["--di"] = `${i * 40}ms`;
    nodes.push(h("div", { class: `slot ${slot.open ? "open" : ""} ${fresh.chapter ? "deal" : ""}`, "data-key": `slot:${i}`, style }, face));
  });
  void rows;
  void prev;
  return nodes;
}

// Clicking a card or a Landmark tile opens it big in the middle of the screen (a dialog with its details and, on your turn,
// the choices); anyone may look at any face-up card, only the one on turn may take it.
function select(type, id) {
  S.ui.sel = S.ui.sel && S.ui.sel.id === id ? null : { type, id };
  hideZoom();
  sfx.select();
  render();
}
const closePick = () => {
  S.ui.sel = null;
  render();
};
function selAvailable(st) {
  const sel = S.ui.sel;
  const g = st.game;
  if (!sel || !g) return !sel;
  if (sel.type === "tile") return g.tiles_shown.includes(sel.id) || g.tiles_owned.some((l) => l.includes(sel.id));
  return g.slots.some((s) => !s.taken && s.up && s.card === sel.id) || g.area.some((l) => l.includes(sel.id));
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && S.ui?.sel) closePick();
});

// ------------------------------------------------------------------ map interactions
function mapUi(st) {
  const g = st.game;
  const p = g.pending;
  if (!p || !canAct(st)) return {};
  const set = (xs) => new Set(xs);
  switch (p.kind) {
    case "red_region":
    case "place_region":
    case "remove_unit":
    case "remove_fortress":
      return { targets: set(p.options) };
    case "move": {
      const from = S.ui.moveFrom;
      if (!from) return { sources: set(p.options.map((o) => o.split(">")[0])) };
      return { sources: set(p.options.map((o) => o.split(">")[0])), targets: set(p.options.filter((o) => o.startsWith(`${from}>`)).map((o) => o.split(">")[1])), chosen: from };
    }
    default:
      return {};
  }
}

function onRegion(region) {
  const st = S.state;
  if (!canAct(st)) return;
  const p = st.game.pending;
  if (!p) return;
  if (p.kind === "move") {
    const from = S.ui.moveFrom;
    if (from && p.options.includes(`${from}>${region}`)) return act({ type: "choose", value: `${from}>${region}` });
    const sources = new Set(p.options.map((o) => o.split(">")[0]));
    if (sources.has(region)) {
      S.ui.moveFrom = from === region ? null : region;
      sfx.select();
      render();
    }
    return;
  }
  if (p.options.includes(region)) act({ type: "choose", value: region });
}

// ------------------------------------------------------------------ layout: card size from the room we have
// Landscape: a slim player strip on top and bottom; between them the map with the Quest of the Ring on the left and, on the
// right, the Chapter's pyramid, the Landmark tiles and the actions. The map is as large as the height allows.
function layout(force = false) {
  const main = $("#main");
  const table = main?.querySelector(".table");
  if (!table) return;
  const W = main.clientWidth;
  const H = main.clientHeight;
  const g = S.state?.game;
  const hudSum = $("#area-opp").offsetHeight + $("#area-me").offsetHeight; // the strips grow when their content needs a second row
  const key = `${W}x${H}/${g?.chapter}/${hudSum}`;
  if (!force && key === S.layoutKey) return;
  S.layoutKey = key;
  const portrait = W < 820 || W / H < 0.95;
  table.classList.toggle("portrait", portrait);
  let cw;
  if (portrait) {
    cw = Math.max(34, Math.min(68, (W - 20) / 6.6));
    table.style.setProperty("--mapw", `${W - 16}px`);
  } else {
    const gap = 8;
    const midH = H - hudSum - gap * 4;
    const late = g?.chapter === 3; // the third chapter's layout is taller and narrower
    const mapW = Math.max(300, Math.min(W * 0.55, (midH - gap - 24) / 0.872));
    const rightW = W - mapW - gap * 3 - 8;
    const pyrH = late ? 5.68 : 4.26; // pyramid height in card widths
    const fixedH = 36 + 20 + 18 + 16 + 34; // turn header, padding, gaps, the Landmarks label and the prompt line
    const tilesH = 0.84; // the Landmark tiles are 1.12 card widths wide and 0.73 as tall as wide
    cw = Math.max(34, Math.min(124, (rightW - 28) / (late ? 4.2 : 6.3), (midH - fixedH) / (pyrH + tilesH)));
    table.style.setProperty("--mapw", `${mapW}px`);
  }
  table.style.setProperty("--cw", `${cw}px`);
}
window.addEventListener("resize", () => layout());

// ------------------------------------------------------------------ side panel: turn, actions, timer
function renderSide(st) {
  const bar = $("#turnbar");
  const panel = $("#actpanel");
  if (!bar || !panel) return;
  const g = st.game;
  $("#side").classList.toggle("is-lobby", st.status === "lobby" || !g);
  if (st.status === "lobby" || !g) {
    bar.replaceChildren();
    panel.replaceChildren(h("p", { class: "tip" }, "Take a seat, choose your opponent and begin the duel."));
    return;
  }
  const mine = isMine(st);
  const cur = g.current;
  bar.className = `turnbar ${cur != null ? `side${cur}` : ""}`;
  const text = g.over ? "The duel is over" : mine ? "Your turn" : `${seatName(st, cur)}${st.seats[cur]?.bot ? " is thinking…" : "'s turn"}`;
  morph(bar, [h("span", { class: "tb-chap" }, `Chapter ${ROMAN[g.chapter]}`), h("b", { class: "tb-text" }, text), g.extra_turn ? h("span", { class: "tb-extra" }, "another turn follows") : null]);
  morph(panel, panelContent(st));
}

const COIN = (n) => h("span", { class: "inline-coin" }, ic("coin"), h("b", {}, n));

function panelContent(st) {
  const g = st.game;
  const nodes = [];
  if (g.over) {
    // the result and its buttons live in the full-screen summary; the panel only shows them after "Look at the table"
    if (!S.ui.overHidden) return [];
    return [h("div", { class: "over-note" }, h("b", {}, g.winner == null ? "A shared victory" : `${seatName(st, g.winner)} wins`), h("p", {}, g.win_reason)), st.host === S.me ? h("button", { class: "btn primary", onclick: () => send({ type: "play_again" }) }, "Play again") : null, st.host === S.me ? h("button", { class: "btn", onclick: () => send({ type: "to_lobby" }) }, "Back to the lobby") : null];
  }
  const mine = isMine(st);
  const p = g.pending;
  if (!mine) {
    if (p) {
      const who = seatName(st, g.current);
      nodes.push(h("p", { class: "tip" }, p.kind === "token" ? `${who} is choosing an Alliance token.` : p.kind === "discard_card" ? `${who} is looking through the discard pile…` : `${who} is deciding…`));
    } else nodes.push(h("p", { class: "tip" }, st.you.seat == null ? "You are watching." : "Waiting for your opponent."));
    return nodes;
  }
  if (S.ui.anim) return [h("p", { class: "tip" }, "…")];
  if (p) return promptPanel(st, p);
  if (S.timer.endAt) nodes.push(h("div", { class: "turn-timer big" }, h("i", { id: "timer-side" })));
  return nodes;
}

// The big view of a card or a Landmark tile, with what it does and (on your turn) what you can do with it.
function pickDialog(st, sel) {
  const g = st.game;
  const me = st.you.seat;
  const mine = canAct(st) && !g.pending;
  const isCard = sel.type === "card";
  const c = isCard ? cardOf(sel.id) : null;
  const t = isCard ? null : S.tiles[sel.id];
  const slot = isCard ? g.slots.find((x) => !x.taken && x.up && x.card === sel.id) : null;
  const inLayout = isCard ? !!slot : g.tiles_shown.includes(sel.id);
  const open = isCard ? !!slot?.open : inLayout;
  const play = mine && open;
  const lines = [];
  const body = [];
  if (isCard) {
    for (const l of cardLines(c, S.cfg)) lines.push(h("p", { class: "pk-fx" }, l));
    if (c.chain_out) lines.push(h("p", { class: "pk-chain" }, ic(`ch-${c.chain_out}`), "Chaining symbol: a later card that shows it on its left is free."));
    const cost = [];
    if (c.chain_in) cost.push(h("span", { class: "pk-ch" }, ic(`ch-${c.chain_in}`), "free with this chaining symbol"));
    lines.push(h("p", { class: "pk-cost" }, h("b", {}, "Cost"), " ", costLine(c)));
    if (cost.length) lines.push(h("p", { class: "pk-cost" }, cost));
  } else {
    lines.push(h("p", { class: "pk-fx" }, tileText(t)));
    lines.push(h("p", { class: "pk-cost" }, h("b", {}, "Cost"), " 1 Coin per Fortress you already have on the board, plus a Coin per missing Skill: ", t.skills.map((k) => SKILL_NAMES[k]).join(", "), "."));
  }
  const actions = [];
  if (isCard && play) {
    const info = g.costs.cards[sel.id];
    const coins = g.coins[me];
    const acts = legalOf(g, "play").filter((a) => a.card === sel.id);
    const normal = acts.find((a) => !a.chain);
    const chained = acts.find((a) => a.chain);
    const gain = g.chapter * (g.tokens_owned[me].includes("humans:discard_double") ? 2 : 1);
    if (chained) actions.push(h("button", { class: "btn primary big", onclick: () => act(chained) }, ic(`ch-${c.chain_in}`, "ic-btn"), "Play for free (chaining)"));
    if (normal) actions.push(h("button", { class: `btn big ${chained ? "" : "primary"}`, onclick: () => act(normal) }, "Play ", info.coins ? ["for ", COIN(info.coins)] : "for free"));
    if (!normal && !chained) actions.push(h("p", { class: "tip warn" }, `Not enough Coins: it costs ${info.coins}, you have ${coins}.`));
    actions.push(h("button", { class: "btn big", onclick: () => act({ type: "discard", card: sel.id }) }, "Discard for ", COIN(gain)));
  } else if (!isCard && play) {
    const cost = g.costs.tiles[sel.id];
    const can = legalOf(g, "tile").some((a) => a.tile === sel.id);
    if (can) actions.push(h("button", { class: "btn primary big", onclick: () => act({ type: "tile", tile: sel.id }) }, "Take the tile for ", COIN(cost)));
    else actions.push(h("p", { class: "tip warn" }, `It costs ${cost} Coins and you have ${g.coins[me]}.`));
    lines.push(h("p", { class: "tip dim" }, "A Landmark ends your turn and no new tile is revealed."));
  } else if (isCard && inLayout && !open) lines.push(h("p", { class: "tip dim" }, "Another card still covers it, so nobody can take it yet."));
  else if (isCard && !inLayout) lines.push(h("p", { class: "tip dim" }, "Already played."));
  else if (!mine && inLayout) lines.push(h("p", { class: "tip dim" }, st.you.seat == null || !isMine(st) ? "You can take it on your turn." : "Wait for the animation to end."));
  body.push(h("div", { class: `pk-face ${isCard ? "" : "tile-face"}`, style: { "--w": isCard ? "clamp(190px, 44vh, 330px)" : "clamp(170px, 36vh, 290px)" } }, isCard ? cardFace(c, { key: "big" }) : tileFace(t, { key: "big" })));
  body.push(h("div", { class: "pk-info" }, h("h2", {}, isCard ? c.name : t.name), lines, h("div", { class: "pk-actions" }, actions, h("button", { class: "btn", onclick: closePick }, "Close"))));
  return h("div", { class: "backdrop pick-bd", onclick: (e) => e.target === e.currentTarget && closePick() }, h("div", { class: "pick" }, body));
}

const PROMPT_TEXT = {
  red_region: (p) => `Place ${p.ctx.n} Unit${p.ctx.n > 1 ? "s" : ""} in a region: click it on the map.`,
  place_region: () => "Place 1 Unit in any region: click it on the map.",
  move: (p) => (S.ui.moveFrom ? "Now click where the Unit should go." : "Move a Unit: click the region it leaves, then the one it enters."),
  remove_unit: () => "Remove 1 enemy Unit: click its region.",
  remove_fortress: () => "Remove 1 enemy Fortress: click its region.",
  grey: () => "Discard 1 Grey card from your opponent's play area.",
  race: () => "Take the top 2 tokens of any Race.",
  token: () => "Choose 1 Alliance token to keep.",
  discard_card: () => "Choose 1 card from the discard pile and play it for free.",
  choice: (p) => `Choose a maneuver (${p.ctx.left} left).`,
};

function promptPanel(st, p) {
  const nodes = [h("p", { class: "tip prompt" }, PROMPT_TEXT[p.kind]?.(p) || "Choose.")];
  if (p.kind === "move" && S.ui.moveFrom) nodes.push(h("button", { class: "btn small", onclick: () => { S.ui.moveFrom = null; render(); } }, "Choose another Unit"));
  return nodes;
}

// ------------------------------------------------------------------ overlays: prompt dialogs, game over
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
  if (g.over && st.status === "game_over" && !S.ui.anim) {
    key = `over:${g.winner}`;
    if (S.ui.overHidden) return overlay.replaceChildren();
    content = overDialog(st);
  } else if (S.ui.sel && !p && !g.over) {
    key = `sel:${S.ui.sel.type}:${S.ui.sel.id}:${canAct(st)}:${g.coins[0]}:${g.coins[1]}:${g.turn}`;
    content = pickDialog(st, S.ui.sel);
  } else if (p && canAct(st) && ["token", "race", "choice", "discard_card", "grey"].includes(p.kind)) {
    key = `p:${g.turn}:${p.kind}:${p.options.join(",")}:${p.ctx.left ?? ""}`;
    content = promptDialog(st, p);
  } else if (p && p.kind === "token" && !isMine(st) && !S.ui.anim) {
    key = `watch:${g.turn}:${p.options.join(",")}`;
    content = watchTokens(st, p);
  }
  if (!content) {
    if (S.ui.promptKey || overlay.firstChild) overlay.replaceChildren(); // a new game resets promptKey, the old dialog must still go
    S.ui.promptKey = "";
    return;
  }
  if (key === S.ui.promptKey) return;
  S.ui.promptKey = key;
  overlay.replaceChildren(content);
}

function modal(title, sub, body, cls = "") {
  return h("div", { class: "backdrop prompt-bd" }, h("div", { class: `modal prompt ${cls}` }, h("h2", {}, title), sub ? h("p", { class: "sub" }, sub) : null, body));
}

// Alliance tokens still in their stacks (the three of a Race are public: 18 in all, minus those kept by a player).
function tokensLeft(g) {
  const owned = new Set(g.tokens_owned.flat());
  const out = {};
  for (const r of RACES) out[r] = S.cfg.tokens[r].map((t) => `${r}:${t.effect}`).filter((id) => !owned.has(id));
  return out;
}
const tokenCount = (g) => 18 - g.tokens_owned[0].length - g.tokens_owned[1].length;

function tokenSupplyDialog(st) {
  const g = st.game;
  const left = tokensLeft(g);
  const holder = (id) => g.tokens_owned.findIndex((t) => t.includes(id));
  const rows = RACES.map((r) =>
    h("div", { class: "tks-row" },
      h("div", { class: "tks-race" }, ic(r, "ic-race"), h("b", {}, RACE_NAMES[r]), h("small", {}, `${left[r].length} of 3 left`)),
      h("div", { class: "tks-toks" }, S.cfg.tokens[r].map((t) => {
        const id = `${r}:${t.effect}`;
        const who = holder(id);
        return h("div", { class: `tks-tok ${who >= 0 ? "taken" : ""}` }, tokenFace(id, S.cfg, { key: `tks:${id}` }), h("span", { class: "tks-name" }, tokenShort(id)), h("small", {}, who >= 0 ? (who === st.you.seat ? "You hold it" : `${seatName(st, who)} holds it`) : "in the stack"));
      })),
    ),
  );
  let close = null;
  close = openDialog(h("div", { class: "modal tks" }, h("h2", {}, "Alliance tokens"), h("p", { class: "sub" }, "There are 3 tokens for each Race. Alliances (and the Grey Havens) reveal tokens from the top of a Race's stack and you keep 1."), h("div", { class: "tks-grid" }, rows), h("div", { class: "actions" }, h("button", { class: "btn primary", onclick: () => close?.() }, "Close"))));
}

function promptDialog(st, p) {
  const g = st.game;
  const me = st.you.seat;
  if (p.kind === "token") {
    return modal("The Free Peoples answer", "Choose 1 Alliance token to place in front of you. The others go back, face down, on top of their stacks.", h("div", { class: "token-row" }, p.options.map((id) => h("button", { class: "token-pick", onclick: () => act({ type: "choose", value: id }) }, tokenFace(id, S.cfg, { full: true, key: `pick:${id}` })))));
  }
  if (p.kind === "race") {
    return modal("Grey Havens", "Take the top 2 tokens of any Race, reveal them and keep 1.", h("div", { class: "race-row" }, p.options.map((r) => {
      const left = tokensLeft(g)[r];
      return h("button", { class: "race-pick", onclick: () => act({ type: "choose", value: r }) }, ic(r, "ic-race"), h("b", {}, RACE_NAMES[r]), h("small", {}, `${left.length} of 3 left`), h("ul", { class: "rp-list" }, left.map((id) => h("li", {}, tokenShort(id)))));
    })), "wide");
  }
  if (p.kind === "choice") {
    const labels = { remove: ["Remove 1 enemy Unit", h("span", { class: "eff-remove" }, ic("unit", "ic-eff ic-unit-x"), ic("cross", "ic-eff-x"))], coin: ["Your opponent loses 1 Coin", ic("mask_x")], move: ["Complete 1 movement", ic("move")] };
    return modal("The strength of the Ents", `Choose a maneuver, ${p.ctx.left} left.`, h("div", { class: "choice-row" }, p.options.map((o) => h("button", { class: "choice", onclick: () => act({ type: "choose", value: o }) }, labels[o][1], h("b", {}, labels[o][0])))));
  }
  if (p.kind === "discard_card") {
    return modal("The discard pile", "Choose 1 card to play for free. The rest go back, face down.", h("div", { class: "card-grid" }, p.options.map((id) => h("button", { class: "card-pick", style: { "--w": "104px" }, onclick: () => act({ type: "choose", value: id }) }, cardFace(cardOf(id), { key: `pick:${id}` })))), "wide");
  }
  if (p.kind === "grey") {
    return modal("Discard a Grey card", "Choose 1 Grey card from your opponent's play area.", h("div", { class: "card-grid" }, p.options.map((id) => h("button", { class: "card-pick", style: { "--w": "104px" }, onclick: () => act({ type: "choose", value: id }) }, cardFace(cardOf(id), { key: `pick:${id}` })))), "wide");
  }
  void me;
  return null;
}

function watchTokens(st, p) {
  return h("div", { class: "peek" }, h("b", {}, `${seatName(st, st.game.current)} is choosing:`), h("div", { class: "token-row small" }, p.options.map((id) => tokenFace(id, S.cfg, { key: `w:${id}` }))));
}

function overDialog(st) {
  const g = st.game;
  const won = g.winner != null && g.winner === st.you.seat;
  const title = g.winner == null ? "A shared victory" : st.you.seat == null ? `${seatName(st, g.winner)} wins` : won ? "Victory!" : "Defeat";
  const winnerSide = g.winner == null ? "" : SIDE_NAMES[g.winner];
  const cs = g.coins;
  const regions = [0, 1].map((p) => Object.keys(g.units).filter((r) => g.units[r][p] || g.fortress[r][p]).length);
  return h("div", { class: "backdrop over-bd" }, h("div", { class: `modal over ${won ? "won" : ""}` },
    h("div", { class: "over-ring" }, ic("ring")),
    h("h2", {}, title),
    g.winner != null ? h("p", { class: "over-side" }, `${seatName(st, g.winner)} · ${winnerSide}`) : null,
    h("p", { class: "sub" }, g.win_reason),
    h("table", { class: "over-table" },
      h("tr", {}, h("th"), h("th", {}, SIDE_SHORT[0]), h("th", {}, SIDE_SHORT[1])),
      h("tr", {}, h("td", {}, "Regions"), h("td", {}, regions[0]), h("td", {}, regions[1])),
      h("tr", {}, h("td", {}, "Coins"), h("td", {}, cs[0]), h("td", {}, cs[1])),
      h("tr", {}, h("td", {}, "Quest"), h("td", {}, `${g.frodo - 14}/14`), h("td", {}, `${14 - (g.frodo - g.nazgul)}/14`)),
    ),
    h("div", { class: "actions" }, st.host === S.me ? h("button", { class: "btn primary", onclick: () => send({ type: "play_again" }) }, "Play again") : h("span", { class: "waiting" }, "Waiting for the host…"), st.host === S.me ? h("button", { class: "btn", onclick: () => send({ type: "to_lobby" }) }, "Lobby") : null, h("button", { class: "btn", onclick: () => { S.ui.overHidden = true; overlay.replaceChildren(); S.ui.promptKey = ""; render(); } }, "Look at the table")),
  ));
}

// ------------------------------------------------------------------ zoom on hover
let zoomFor = null;
function hideZoom() {
  zoomFor = null;
  $("#zoom")?.classList.add("hidden");
}
function showZoom(el, x, y) {
  const box = $("#zoom");
  if (!box || zoomFor === el) return;
  zoomFor = el;
  let node = null;
  if (el.dataset.card) node = cardFace(cardOf(el.dataset.card), { key: "z" });
  else if (el.dataset.tile) node = tileFace(S.tiles[el.dataset.tile], { key: "z" });
  else if (el.dataset.token) node = tokenFace(el.dataset.token, S.cfg, { full: true, key: "z" });
  if (!node) return;
  box.style.setProperty("--w", el.dataset.token ? "130px" : "210px");
  box.replaceChildren(node);
  box.classList.remove("hidden");
  const r = box.getBoundingClientRect();
  const left = Math.min(window.innerWidth - r.width - 8, Math.max(8, x + 18));
  const top = Math.min(window.innerHeight - r.height - 8, Math.max(8, y - r.height / 2));
  box.style.left = `${left}px`;
  box.style.top = `${top}px`;
}
document.addEventListener("pointerover", (e) => {
  if (e.pointerType === "touch") return;
  const el = e.target.closest?.("[data-card],[data-tile],[data-token]");
  if (!el || el.closest("#zoom") || el.closest(".backdrop") || el.closest(".ghost-card")) return;
  showZoom(el, e.clientX, e.clientY);
});
document.addEventListener("pointermove", (e) => {
  const box = $("#zoom");
  if (!box || box.classList.contains("hidden") || !zoomFor) return;
  const r = box.getBoundingClientRect();
  box.style.left = `${Math.min(window.innerWidth - r.width - 8, Math.max(8, e.clientX + 18))}px`;
  box.style.top = `${Math.min(window.innerHeight - r.height - 8, Math.max(8, e.clientY - r.height / 2))}px`;
});
document.addEventListener("pointerout", (e) => {
  if (!zoomFor) return;
  const to = e.relatedTarget?.closest?.("[data-card],[data-tile],[data-token]");
  if (to !== zoomFor) hideZoom();
});
// touch: a long press on a small card shows it
document.addEventListener("contextmenu", (e) => {
  const el = e.target.closest?.("[data-card],[data-tile],[data-token]");
  if (el && !el.closest("#zoom")) {
    e.preventDefault();
    showZoom(el, e.clientX, e.clientY);
  }
});
document.addEventListener("click", (e) => {
  if (zoomFor && !e.target.closest("[data-card],[data-tile],[data-token]")) hideZoom();
});

// ------------------------------------------------------------------ turn timer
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
  installArt();
  S.cfg = await fetch(`${BASE}api/config`).then((r) => r.json());
  S.cards = Object.fromEntries(S.cfg.cards.map((c) => [c.id, c]));
  S.tiles = Object.fromEntries(S.cfg.tiles.map((t) => [t.id, t]));
  router();
}
boot().catch((e) => {
  console.error(e);
  app.replaceChildren(h("div", { class: "center-msg" }, h("p", {}, "Could not load the game. Is the server running?")));
});

void art;
void SKILL_NAMES;
