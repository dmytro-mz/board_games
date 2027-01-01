// Motion and sound for what just happened: floating numbers, dice, card reveals, banners. Everything here ends by itself.
import { toast } from "/static/shared/dom.js";
import * as A from "./art.js";
import { cardFace, enemyFace, enemyOf } from "./cards.js";
import { S, asked, card, hero, mySeat } from "./state.js";
import { sfx } from "./sound.js";
import { ICONS, fmt, hinted } from "./text.js";
import { reducedMotion, stageScale } from "./app.js";
import { left, waitedFor } from "./pace.js";
import { avatar, cues, esc } from "./table.js";

const $ = (id) => document.getElementById(id);
const later = (fn, ms) => setTimeout(fn, ms);

const FLASH = new WeakMap(); // element -> {class: its timer}
/** Give an element a class for a while. The same again starts over: the timer of the first never ends the second. */
function flash(el, cls, ms, delay = 0) {
  if (!el) return;
  const timers = FLASH.get(el) ?? {};
  FLASH.set(el, timers);
  if (el.classList.contains(cls)) {
    clearTimeout(timers[cls]);
    el.classList.remove(cls);
    void el.offsetWidth; // the animation begins again
  }
  el.style.animationDelay = delay ? `${delay}ms` : "";
  el.classList.add(cls);
  timers[cls] = later(() => {
    el.classList.remove(cls);
    el.style.animationDelay = "";
  }, ms + delay);
}

function at(el, dx = 0, dy = 0) {
  const s = $("app").getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const k = stageScale();
  return [(r.left - s.left + r.width / 2) / k + dx, (r.top - s.top + r.height / 2) / k + dy];
}
const shown = (el) => !!el && el.getClientRects().length > 0;
/** Shown, and not scrolled out of the window (a phone). */
function inView(el) {
  if (!shown(el)) return false;
  const r = el.getBoundingClientRect();
  const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
  return x > 0 && y > 0 && x < innerWidth && y < innerHeight;
}

/** A dialog, prompt, travel card or menu is in sight: floating numbers and banners would draw over it, so they are left out. */
function overlayOpen() {
  return !!($("popwrap")?.firstChild || document.querySelector("#pnl.own #modal>*, #modal:not(.wait)>*, #dockw:not(.wait) :is(.dock:not(.wait), .ask), .backdrop, .menu"));
}

function float(el, html, cls = "") {
  if (!shown(el) || reducedMotion() || overlayOpen()) return;
  const [x0, y] = at(el);
  const x = Math.max(70, Math.min(x0, $("app").offsetWidth - 70));
  const f = document.createElement("div");
  f.className = `floater ${cls}`;
  f.style.left = `${x}px`;
  f.style.top = `${y}px`;
  f.innerHTML = html;
  $("tbl").append(f);
  later(() => f.remove(), 1500);
}

const playerEl = (seat) => document.querySelector(`.hero[data-seat="${seat}"]`);
const tabEl = (name) => document.querySelector(`.rt[data-a="tab|${name}"]`);
// the parts of a player card that numbers rise from, and what stands for them in your own tray
const INTRAY = { ".res.gold": ".sport", ".rrow": ".lcols", ".vp": ".qcard" };
/** Where to show what happens to a hero: their player card (or a part of it). On a phone that may be out of sight: then
 * your own tray, else the tab that leads there. */
function spot(seat, part = "") {
  const own = seat === mySeat();
  const panel = playerEl(seat);
  const tray = (sel) => own && document.querySelector(`#tray ${sel}`);
  const places = [part && panel?.querySelector(part), panel, INTRAY[part] && tray(INTRAY[part]), tray(".sport"), own && tabEl("me"), !own && tabEl("players"), tabEl("map")];
  return places.find(inView);
}

/** Where the markers of a card come and go: the card itself in your own tray, else its hero. */
function cardSpot(seat, id) {
  const own = seat === (mySeat() ?? S.state.game.turn.seat);
  return [...(own ? document.querySelectorAll(`#tray [data-key="dv-${id}"], #tray [data-key="gf-${id}"]`) : [])].find(inView) ?? spot(seat, ".hrow");
}

// ------------------------------------------------------------------ what lies over the table: cards that turn over, results of dice, banners
// They are items of one queue and show one after the other, in the order things happened.
// - News (`news`: a card, dice, a monster that comes) is read and acknowledged: it stays until its OK button (or Escape).
//   The questions and dialogs that follow from it stay out of sight until then, and so does everything that happened later:
//   this page goes on to it when the last item of the step was read (pace.js). Nobody else waits for that.
// - A brief result (`brief`: the outcome for the player who pressed Resolve) does the same, but leaves by itself.
// - A banner (whose turn it is) leaves by itself and holds up nothing but, for some, the dialog.
// An item: {news, brief, kind, mine (it is about this player), due (not before), full, least (ms on show: alone, with
// others waiting), hold, lines (the log of that step), make() -> element or null, sound()}
const waiting = [];
const showing = new Set();
const QUESTIONS = () => [$("modal"), $("dockw")].filter(Boolean);
const items = () => [...waiting, ...showing];
const held = () => items().some((x) => x.hold && !x.done);
/** Something to press OK on. */
export const unread = () => items().some((x) => x.news && !x.done);
/** Something of the step on show is still to be seen: what happened later waits. */
export const reading = () => items().some((x) => (x.news || x.brief) && !x.done);
/** How many wait behind the one that shows. */
export const unreadHere = () => waiting.filter((x) => x.news && !x.done).length;
let onFree = []; // what begins when the dialog that was held back comes into sight
/** Hold the dialog back, or let it come: nothing is left that has to be seen before it. */
function gate() {
  const wait = held();
  QUESTIONS().forEach((x) => x.classList.toggle("wait", wait));
  if (!wait) for (const f of onFree.splice(0)) f();
}
let wake = 0;

function finish(item, now = false) {
  if (item.done) return;
  item.done = true;
  clearTimeout(item.timer);
  const next = performance.now() + OUT;
  for (const x of waiting) x.due = Math.min(x.due, next); // put away: what comes after it need not wait longer
  if (!item.el) waiting.splice(waiting.indexOf(item), 1); // it never came to show
  if ((item.news || item.brief) && !reading()) S.hooks.moveOn(); // before the dialog comes: more may have happened since
  if (item.hold) gate();
  if (!item.el) return;
  const gone = () => {
    item.el.remove();
    showing.delete(item);
    pump();
  };
  if (now) return gone();
  item.el.classList.add("out");
  item.timer = later(gone, OUT);
}
const OUT = 240; // the fading of .out (game.css)
function begin(item) {
  item.el = item.make();
  if (!item.el) return finish(item);
  waiting.splice(waiting.indexOf(item), 1);
  showing.add(item);
  if (item.lines?.length) (item.el.querySelector(".bside") ?? item.el).insertAdjacentHTML("beforeend", `<ul class="rlines sc">${item.lines.map((t) => `<li>${fmt(t)}</li>`).join("")}</ul>`);
  if (item.news) addOk(item);
  if (item.brief) item.el.addEventListener("click", () => finish(item));
  $(item.kind === "result" ? "pnl" : "revealw").append(item.el);
  if (item.news) writeNotes();
  if (item.el.querySelector(".sc")) cues(item.el);
  if (!document.hidden) item.sound?.();
  item.start = performance.now();
  item.end = item.start + (waiting.length ? item.least : item.full);
  if (Number.isFinite(item.end)) item.timer = later(() => finish(item), item.end - item.start);
  if (item.news && document.activeElement === document.body) item.el.querySelector(".okbtn").focus({ preventScroll: true });
}
/** The button that says it was read, between how much is still unread and whether the others wait for this player. */
function addOk(item) {
  item.el.insertAdjacentHTML("beforeend", '<div class="okrow"><small class="todo"></small><button type="button" class="btn pri okbtn">OK</button><small class="calls"></small></div>');
  item.el.querySelector(".okbtn").addEventListener("click", () => finish(item));
}
const CALLS = { "": "", turn: "Your turn: the others wait" };
export function writeNotes() {
  const foot = document.querySelector(":is(.reveal, .bres):not(.out) .okrow");
  if (!foot) return;
  const n = left();
  const kind = waitedFor();
  const words = [n ? `${n} more to read` : "", CALLS[kind] ?? "The others wait for your answer"];
  [foot.firstChild, foot.lastChild].forEach((el, i) => el.textContent !== words[i] && (el.textContent = words[i]));
}
/** The player tries to act and has not read what is on show: point at its OK. */
export function nudge() {
  const el = document.querySelector(":is(.reveal, .bres):not(.out)");
  flash(el, "nudge", 700);
  el?.querySelector(".okbtn")?.focus({ preventScroll: true });
}
/** Show the first in line, when the place is free. */
function pump() {
  clearTimeout(wake);
  if (!$("revealw")) return;
  while (!showing.size && waiting.length) {
    const item = waiting[0];
    const wait = item.due - performance.now();
    if (wait > 0) {
      wake = later(pump, wait + 1);
      return;
    }
    begin(item);
  }
}
function show(item) {
  waiting.push(item);
  for (const x of showing) hurry(x);
  if (item.hold) gate(); // whatever is asked meanwhile, or was asked before it, waits
  pump();
}
/** Something else waits: a banner on show leaves when its least time is over. */
function hurry(x) {
  const end = Math.max(performance.now(), x.start + x.least);
  if (x.done || end >= x.end) return;
  clearTimeout(x.timer);
  x.end = end;
  x.timer = later(() => finish(x), end - performance.now());
}
/** Take these away unread: the game they belong to is gone, or a banner is old. */
const drop = (test) => items().filter(test).forEach((x) => finish(x, true));
/** The player goes on: a brief result has been seen. */
export const putAway = () => items().filter((x) => x.brief).forEach((x) => finish(x));
/** Acknowledge the news on show (Escape); false when there is none. */
export function dismissReveal() {
  const item = [...showing].find((x) => (x.news || x.brief) && !x.done);
  if (item) finish(item);
  return !!item;
}
/** The game is gone: drop everything, and show whatever was held back for it. */
export function clearResults() {
  onFree = [];
  drop(() => true);
  clearTimeout(landed);
  gate();
  QUESTIONS().forEach((x) => x.classList.remove("landing"));
}

const news = (kind, mine, make, sound, due = 150) => ({ news: true, kind, mine, due: performance.now() + due, full: Infinity, least: Infinity, hold: true, lines: null, make, sound });
const BRIEF = 3000; // how long the outcome shows for the player who pressed Resolve
const brief = (item) => ({ ...item, news: false, brief: true, full: BRIEF, least: BRIEF });
/** A card (or several, side by side) that turns over. */
function reveal(ids, label, { mine = false, sound = sfx.flip } = {}) {
  const many = ids.length > 1;
  const face = (id) => (card(id).kind === "monster" ? enemyFace(id) : cardFace(id));
  return news(
    "reveal",
    mine,
    () => {
      const el = document.createElement("div");
      el.className = many ? "reveal many" : "reveal one";
      el.setAttribute("role", "status");
      el.innerHTML = `<div class="rcap">${label}</div><div class="rcards sc">${ids.map((id, i) => `<div class="rcard"><div class="rface"${many ? ` style="animation-delay:${i * 90}ms"` : ""}>${face(id)}</div></div>`).join("")}</div>`;
      return el;
    },
    sound,
  );
}
/** News without a card or dice: a monster comes. The words are the log of that step. */
function story() {
  return news(
    "story",
    true,
    () => {
      const el = document.createElement("div");
      el.className = "reveal story";
      el.setAttribute("role", "status");
      el.innerHTML = `<div class="rcap">What happened</div>`;
      return el;
    },
    null,
  );
}

/** Whose turn it is, across the board. Yours and the final round wait for their place; the others are left out when it is taken. */
function banner(text, cls, due, hold = false) {
  const item = { kind: "banner", mine: !!cls, due: performance.now() + due, full: 1700, least: cls ? 1100 : 500, hold };
  if (!cls && items().length) return;
  item.make = () => {
    if (reducedMotion() || overlayOpen()) return null;
    const el = document.createElement("div");
    el.className = `banner ${cls}`;
    el.textContent = text;
    return el;
  };
  show(item);
}

// ------------------------------------------------------------------ flights: one-off, transform and opacity only, under 0.7 s
const zoneEl = (reg) => document.querySelector(`.zone4[data-key="z-${reg}"]`);
const bump = (el) => !reducedMotion() && el?.animate([{ transform: "scale(1)" }, { transform: "scale(1.07)" }, { transform: "scale(1)" }], { duration: 260, easing: "ease-out" });
/** A monster flies to an obstacle zone (from the war track, or from the zone it leaves), which gives a small bump when it lands. */
function monsterFlight(from, reg) {
  const zone = zoneEl(reg);
  if (reducedMotion() || overlayOpen()) return;
  if (!shown(zone)) return float(tabEl("map"), A.sv("monster", 26, "#f0c890"), "up"); // a phone that shows something else
  if (!shown(from)) return bump(zone);
  const [x0, y0] = at(from);
  const [x1, y1] = at(zone);
  const f = document.createElement("div");
  f.className = "flyer";
  f.innerHTML = A.sv("monster", 30, "#f0c890");
  f.style.left = `${x1}px`;
  f.style.top = `${y1}px`;
  $("tbl").append(f);
  const a = f.animate(
    [
      { transform: `translate(-50%,-50%) translate(${x0 - x1}px, ${y0 - y1}px) scale(.6)`, opacity: 0 },
      { opacity: 1, offset: 0.15 },
      { transform: `translate(-50%,-50%) translate(${(x0 - x1) / 2}px, ${(y0 - y1) / 2 - 60}px) scale(1.25)`, offset: 0.55 },
      { transform: "translate(-50%,-50%) scale(1)", opacity: 1, offset: 0.9 },
      { transform: "translate(-50%,-50%) scale(.8)", opacity: 0 },
    ],
    { duration: 620, easing: "ease-in-out" },
  );
  a.onfinish = a.oncancel = () => {
    f.remove();
    bump(zone);
  };
}

/** A card leaves a hero for its discard pile: its title on a slip that lifts off, tips over and fades. */
function cardLeaves(seat, id) {
  const el = spot(seat);
  if (reducedMotion() || !el || overlayOpen()) return;
  const [x0, y] = at(el);
  const x = Math.max(110, Math.min(x0, $("app").offsetWidth - 110));
  const f = document.createElement("div");
  f.className = "slip";
  f.textContent = card(id).title;
  f.style.left = `${x}px`;
  f.style.top = `${y}px`;
  $("tbl").append(f);
  const a = f.animate(
    [
      { transform: "translate(-50%,-50%) scale(.7)", opacity: 0 },
      { transform: "translate(-50%,-110%) scale(1)", opacity: 1, offset: 0.25 },
      { transform: "translate(-50%,-110%) scale(1)", opacity: 1, offset: 0.6 },
      { transform: "translate(-50%,40%) rotate(14deg) scale(.8)", opacity: 0 },
    ],
    { duration: 1100, easing: "ease-in-out" },
  );
  a.onfinish = a.oncancel = () => f.remove();
}

/** The token that just landed on a space of the sheet in the tray (when the tray shows that hero). */
function slotTok(next, seat, row, which) {
  if (reducedMotion() || seat !== (mySeat() ?? next.game.turn.seat)) return null;
  const r = document.querySelector(`#tray .arow5[data-key="ar-${row}"]`);
  return r?.querySelector(which) ?? null;
}
const DROP = [
  { transform: "translateY(-26px) scale(1.7)", opacity: 0 },
  { transform: "translateY(2px) scale(.92)", opacity: 1, offset: 0.6 },
  { transform: "translateY(-3px) scale(1.04)", offset: 0.8 },
  { transform: "none", opacity: 1 },
];
const SHAKE = [
  { transform: "translateY(-22px) scale(1.6)", opacity: 0 },
  { transform: "none", opacity: 1, offset: 0.4 },
  { transform: "translateX(-3px) rotate(-8deg)", offset: 0.55 },
  { transform: "translateX(3px) rotate(7deg)", offset: 0.7 },
  { transform: "translateX(-2px) rotate(-4deg)", offset: 0.85 },
  { transform: "none", opacity: 1 },
];
const land = (el, frames, ms) => el?.animate(frames, { duration: ms, easing: "ease-out" });

// ------------------------------------------------------------------ results: a battle, a roll of the hero dice
// A card over the board tells what happened, written from the events: the dice, the totals or "Success"/"Failure", and
// what the card that asked for them brought (`by` in an event names the card it comes from). Every battle has one, also
// when its dialog was open: there the outcome was not to be seen. The card that a hero turned over just before shares the
// window with the dice it asked for (`face`).
const LAND = 900; // a die's tumble (game.css)
const STAT = { att: ["sw", "sword", "#f08b95"], def: ["sh", "shield", "#8cc3f2"], sp: ["sp", "ritual", "#c9a8ff"] };

/** The rolls of hero dice (and Archery Training's battle dice) in these events: one result per card that asked. `i`: where
 * among the events it stands. */
function heroRolls(events) {
  const out = [];
  let last = null;
  events.forEach((e, i) => {
    if (e.e !== "roll") {
      const from = e.by && out.findLast((r) => r.card === e.by);
      if (from && e.s === from.rolls.at(-1).s) from.got.push(e);
      if (["invcard", "ffcard", "battle", "action", "turn"].includes(e.e)) last = null; // something else begins
    } else if (last && last.card === e.card) last.rolls.push(e);
    else out.push((last = { rolls: [e], card: e.card, s: e.s, got: [], i }));
  });
  return out;
}

/** The battles that were fought out in these events (`bt`: the one that was open before them). */
function foughtBattles(events, bt) {
  const open = [];
  const out = [];
  if (bt) open.push({ on: true, s: bt.who, enemy: bt.enemy, card: bt.card, title: bt.title, by: bt.by, dice: bt.dice, token: bt.token, got: [], i: -1 });
  events.forEach((e, i) => {
    const b = open.at(-1);
    if (e.e === "battle") open.push({ s: e.s, enemy: e.enemy, card: e.card, title: e.title, by: e.by, dice: [], token: e.token, got: [], i: -1 });
    else if (!b) return;
    else if (e.e === "broll" || e.e === "brerolled") Object.assign(b, { dice: e.dice, i: b.i < 0 ? i : b.i });
    else if (e.e === "bresult") {
      Object.assign(b, { res: e.res, won: e.won, i: b.i < 0 ? i : b.i });
      out.push(b); // what it brings is still being added
    } else if (e.e === "bend") open.pop();
    else if (e.s === b.s && e.by === b.card) b.got.push(e);
  });
  return out;
}

const GOT = { wound: (e) => (e.sev ? ICONS.ws() : ICONS.w()), fate: () => ICONS.ff(), delay: () => hinted("delayed", '<span class="kw">delayed: loses the next action</span>'), gfdraw: () => hinted("gfc", A.sv("crown", 16, "#f0c860")), dev: () => hinted("dev", A.sv("book", 16, "#cfd8e6")) };
function gotHtml(got) {
  const sum = {};
  for (const e of got) if (e.e === "vp" || e.e === "gold" || e.e === "lead") sum[e.e === "lead" ? e.c : e.e] = (sum[e.e === "lead" ? e.c : e.e] || 0) + e.n;
  const amounts = Object.entries(sum).filter(([, n]) => n).map(([k, n]) => `<span>${n > 0 ? "+" : "−"}${Math.abs(n)} ${k === "vp" ? "VP" : ICONS[k]()}</span>`);
  return [...amounts, ...got.filter((e) => GOT[e.e] && !e.flip).map((e) => `<span>${GOT[e.e](e)}</span>`)].join("");
}

const tumbling = (faces, heroOf, size, from = 0, still = false) =>
  faces.map((face, i) => `<span class="dcell${still || reducedMotion() ? "" : " rolling"}" style="animation-delay:${(from + i) * 45}ms">${A.die(face, heroOf(i), size)}</span>`).join("");
const after = (dice, still = false) => (still || reducedMotion() ? "" : ` style="animation-delay:${LAND + dice * 45}ms"`);

const faceOf = (b) => `<div class="bface">${cardFace(b.card)}</div>`;
/** `still`: the dice lay there already. */
function battleResult(b, seats, still) {
  const heroId = seats[b.s].hero;
  const dice = tumbling(b.dice.map((d) => d.f), (i) => (b.dice[i].s === "h" ? heroId : null), 56, 0, still);
  const stats = enemyOf(b.card).order.map((need) => [need, ...STAT[need]]).map(([need, have, icon, col]) => `<span class="bst ${b.res[have] >= b.enemy[need] ? "ok" : "bad"}">${hinted(`need.${need}`, A.glyph(icon, col, 20))}<b>${b.res[have]}</b><small>/ ${b.enemy[need]}</small></span>`).join("");
  const end = b.token ? (b.won ? "Defeated!" : "It stands its ground") : "The battle is over";
  return `<div class="brh">${avatar(heroId, 40, 25)}<b>${hero(heroId).name}</b><span>${b.token || b.face ? "fights" : "in the battle of"}</span><b class="ttl">${esc(b.title)}</b>${b.by ? `<span>(${esc(card(b.by).title)})</span>` : ""}</div>${b.face ? `${faceOf(b)}<div class="bside sc">` : `<div class="bwrap"><div class="bfoe">${enemyFace(b.card)}</div><div class="bmain">`}<div class="brd">${dice}</div>
<div class="brr"${after(b.dice.length, still)}><div class="brs">${stats}</div><div class="bre ${b.won ? "ok" : ""}">${end}</div><div class="brg">${gotHtml(b.got)}</div></div></div>${b.face ? "" : "</div>"}`;
}

function rollResult(b, seats) {
  const many = new Set(b.rolls.map((r) => r.s)).size > 1; // Dangerous Times: every hero rolls
  const who = hero(seats[b.s].hero);
  let n = 0;
  const groups = b.rolls.map((r) => {
    const heroId = seats[r.s].hero;
    const dice = tumbling(r.faces, () => (r.battle ? null : heroId), 52, n);
    n += r.faces.length;
    const word = r.battle ? `${r.ok}${hinted("sw", A.glyph("sword", "#f08b95", 18))}` : r.ok ? "Success" : "Failure";
    return `<div class="rgrp">${many ? `<small>${hero(heroId).name}</small>` : ""}<div class="brd">${dice}</div><div class="brr"${after(n)}><span class="rok ${r.ok ? "ok" : "bad"}">${word}</span></div></div>`;
  });
  const title = b.card ? `<span>${many ? "" : 'rolls<span class="ttl"> for</span>'}</span><b class="ttl">${esc(card(b.card).title)}</b>` : "<span>rolls</span>";
  return `<div class="brh">${many ? "" : `${avatar(seats[b.s].hero, 40, 25)}<b>${who.name}</b>`}${title}</div>${b.face ? `${faceOf(b)}<div class="bside sc">` : ""}<div class="rgrps">${groups.join("")}</div><div class="brr"${after(n)}><div class="brg">${many ? "" : gotHtml(b.got)}</div></div>${b.face ? "</div>" : ""}`;
}
/** The card over the board that tells a roll or a battle. */
function result(b, still = false) {
  const mine = b.s === mySeat();
  return news(
    "result",
    mine,
    () => {
      const el = document.createElement("div");
      const seats = S.state.game.players;
      el.className = `bres ${b.rolls ? "rolls" : "fought"}${b.face ? " faced" : ""}${mine ? " mine" : ""}`;
      el.setAttribute("role", "status");
      el.innerHTML = b.rolls ? rollResult(b, seats) : battleResult(b, seats, still);
      return el;
    },
    still ? null : () => later(() => sfx.dice(), 40),
    0,
  );
}

/** The totals, and what is asked beside them, appear when the dice of a battle have landed, not while they tumble. */
let landed = 0;
function landing(ms) {
  const els = QUESTIONS();
  els.forEach((x) => x.classList.add("landing"));
  clearTimeout(landed);
  landed = later(() => els.forEach((x) => x.classList.remove("landing")), ms);
}

// ------------------------------------------------------------------ the events
/** What a step has for this player to read, in the order it happened: `told`, one entry for each window ({ok: it needs an
 * OK, make() -> its item}), and `notes`, told in passing. The server names the steps that may have something
 * (`event.news`); what was pressed there, `resolved` and `picked`, spares a window. */
export function newsOf(prev, next) {
  const g = next.game;
  const me = next.you.seat;
  const { events = [], lines: all = [], resolved, picked } = next.event ?? {};
  const own = me != null && next.event?.seat === me;
  const mine = asked(next); // a question of this player's own
  const lines = all.filter((t) => !t.startsWith("—"));
  const results = [...foughtBattles(events, next.event?.bt ?? prev?.game?.bt), ...heroRolls(events)].sort((a, b) => a.i - b.i);
  const told = [];
  const notes = [];
  let last = null; // the card that was turned over just now: the dice it asks for share its window
  const tell = (make, ok = true) => told.push({ ok, make });
  const turnOver = (e, ids, does, what, opts = {}) => {
    const own1 = e.s === me;
    last = { id: ids.length === 1 && ids[0], s: e.s, shown: false };
    if (mine?.kind === "cards" && ids.every((id) => mine.cards.includes(id))) return; // the hero who picks among them has them in front
    if (own && ids[0] === picked) return; // or has just picked it
    last.shown = true;
    const who = own1 ? `You ${does}` : `${hero(g.players[e.s].hero).name} ${does}s`;
    tell(() => reveal(ids, what && `${who} ${what}`, { mine: own1, ...opts }));
  };
  events.forEach((e, i) => {
    for (const b of results) {
      if (b.i !== i) continue;
      if (b.card && last?.id === b.card && last.s === b.s) {
        b.face = true;
        if (last.shown) told.pop();
      }
      const pressed = own && resolved && b.on; // the outcome of the fight in which this player pressed Resolve
      tell(() => (pressed ? brief(result(b, true)) : result(b)), !pressed);
      last = null;
    }
    if (e.e === "invdraw" && e.reveal && e.cards) turnOver(e, e.cards, "reveal", e.cards.length === 1 ? "a card" : `${e.cards.length} cards`);
    else if (e.e === "ffcard") turnOver(e, [e.card], "draw", "a foul fate card");
    else if (e.e === "invcard") turnOver(e, [e.card], "resolve", "an investigation card");
    else if (e.e === "main_done") turnOver(e, [e.card], "complete", "a main quest", { sound: sfx.quest });
    else if (e.e === "peek" && e.s === me && e.cards) tell(() => reveal(e.cards, "On top of the deck, the first one on the left", { mine: true }));
    else if (e.e === "gfdraw" && e.s === me && e.card) notes.push({ card: e.card });
  });
  const read = told.some((x) => x.ok); // the words of the step stand under it
  if (!read && events.some((e) => e.e === "mon_in")) tell(story);
  else if (!read && events.some((e) => e.e === "war")) notes.push(warNote(lines));
  if (next.event?.missed) {
    if (!told.length) tell(story);
    told[0].missed = next.event.missed;
  }
  return { told, notes, lines };
}
/** Where the war track went, in few words; all of them in the hint. */
function warNote(lines) {
  const i = lines.findIndex((t) => t.startsWith("The war track"));
  const more = lines.slice(Math.max(0, i), i + 2).filter((t, k) => !k || /foul fate/.test(t));
  const to = more[0]?.match(/advances to an? (.+)$/)?.[1];
  const reg = more[1]?.match(/appears in (the \w+ region)/)?.[1];
  const who = more[1]?.match(/goes to (.+?)\.?$/)?.[1];
  return { words: `War track${to ? `: ${to}` : " advances"}${reg ? ` in ${reg}` : who ? ` for ${who}` : ""}`, more: more.join(". ") || "The war track advances" };
}

/** `acted`: this player just did something on this page. A page nobody looks at (`hidden`) only keeps the news. */
export function playEvents(prev, next, acted, hidden = false) {
  const g = next.game;
  const me = mySeat();
  const events = next.event?.events ?? [];
  let lag = 0; // what follows from the dice of the battle dialog waits for them to land
  let rolled = 0;
  const later = (fn, ms) => setTimeout(fn, ms + lag);
  const seen = {};
  const fought = events.some((e) => e.e === "bresult");
  const mine = asked(next);
  if (!hidden) settle(acted, !!mine || g.over);
  const { told, notes, lines } = newsOf(prev, next);
  if (events.length) pass(notes);
  told.map((x, i) => {
    const item = x.make();
    const missed = x.missed ?? 0;
    if (i === told.length - 1) item.lines = lines;
    if (missed) item.lines = [`${missed} older card${missed > 1 ? "s" : ""} can only be read in the log`, ...(item.lines ?? [])];
    return item;
  }).forEach(show);
  if (hidden) return gate();
  const dice = []; // the dice of the battle dialog: they roll when it is in sight
  const step = (kind, ms = 130) => {
    const d = seen[kind] ?? 0;
    seen[kind] = d + ms;
    return d;
  };
  events.forEach((e) => {
    switch (e.e) {
      case "gold":
        later(() => (float(spot(e.s, ".res.gold"), `${e.n > 0 ? "+" : ""}${e.n} ${ICONS.gold()}`, e.n > 0 ? "up" : "down"), e.n > 0 ? sfx.coin() : sfx.spend()), step("gold"));
        break;
      case "lead":
        later(() => (float(spot(e.s, ".rrow"), `${e.n > 0 ? "+" : ""}${e.n} ${ICONS[e.c]()}`, e.n > 0 ? "up" : "down"), e.n > 0 ? sfx.lead() : sfx.spend()), step("lead", 170));
        break;
      case "proof":
        later(() => (float(spot(e.s, ".rrow"), `${e.n > 0 ? "+" : ""}${e.n} ${ICONS[e.c + "p"]()}`, "up"), e.n > 0 && sfx.proof()), step("proof", 220));
        break;
      case "vp":
        later(() => (float(spot(e.s, ".vp"), `${e.n > 0 ? "+" : ""}${e.n} VP`, e.n > 0 ? "up vp" : "down vp"), e.n > 0 ? sfx.vp() : sfx.loseVp()), step("vp", 260) + 120);
        break;
      case "turn":
        banner(e.s === me ? "Your turn" : `${hero(g.players[e.s].hero).name}'s turn`, e.s === me ? "mine" : "", lag + 100);
        break;
      case "move":
        later(() => sfx.travel(), 60);
        break;
      case "action":
        later(() => (sfx.token(), land(slotTok(next, e.s, e.r, ".tok.act"), DROP, 480)), step("act", 120));
        break;
      case "broll":
        rolled = reducedMotion() || fought ? 0 : LAND + e.dice.length * 45;
        dice.push([rolled, () => document.querySelectorAll(".v-battle #dice .dcell").forEach((d, k) => flash(d, "rolling", LAND, k * 45))]);
        break;
      case "brerolled":
        rolled = reducedMotion() || fought ? 0 : LAND;
        dice.push([rolled, () => e.idx.forEach((k) => flash($(`die-${k}`), "rolling", LAND))]);
        break;
      case "bresult": {
        const r = e.res;
        lag += rolled;
        rolled = 0;
        later(() => (r.sw ? sfx.sword() : sfx.shield()), 40);
        break;
      }
      case "roll":
        later(() => (e.ok ? sfx.success() : sfx.fail()), step("roll", 220));
        break;
      case "bend":
        later(() => (e.won ? sfx.defeat() : sfx.shield()), 500);
        break;
      case "wound":
        later(() => (e.sev ? sfx.severe() : sfx.wound(), hit(e.s), land(slotTok(next, e.s, e.r, ".sp.ac > svg"), SHAKE, 600)), step("wound", 200));
        break;
      case "heal":
        later(() => (sfx.heal(), float([slotTok(next, e.s, e.r, ".sp.ac"), spot(e.s, ".tks")].find(inView), e.eased ? `${ICONS.ws()} → ${ICONS.w()}` : `−1 ${e.sev ? ICONS.ws() : ICONS.w()}`, "up")), step("heal", 200));
        break;
      case "fate":
      case "zff":
        if (e.e === "fate" || e.on) later(() => (sfx.fate(), e.s != null && hit(e.s), e.e === "fate" && land(slotTok(next, e.s, e.r, ".sp.ff > svg"), DROP, 520)), step("fate", 250));
        break;
      case "war":
        later(() => {
          sfx.war();
          flash(document.querySelector(".wt4"), "pulse", 1200);
        }, 200);
        break;
      case "mon_in":
        later(() => (sfx.monster(), monsterFlight(document.querySelector(".wt4"), e.reg)), step("mon", 300));
        break;
      case "mon_move":
        later(() => (sfx.monster(), monsterFlight(zoneEl(e.a), e.b)), step("mon", 300) + 150);
        break;
      case "mon_out":
        later(() => (sfx.flip(), bump(zoneEl(e.reg))), step("mon", 300));
        break;
      case "mon_flip":
        later(() => sfx.flip(), 80);
        break;
      case "invdraw":
      case "invcard":
      case "ffcard":
      case "peek":
        break; // news: a card turns over (above)
      case "gfdraw":
        later(() => (sfx.draw(), float(spot(e.s), `+1 ${A.sv("crown", 16, "#f0c860")}`, "up")), step("rev", 400) + 150);
        break;
      case "dev":
        later(() => (sfx.draw(), float(spot(e.s), `+1 ${A.sv("book", 16, "#9fb0c8")}`, "up")), step("dev", 300));
        break;
      case "charge":
        later(() => {
          (e.n > 0 ? sfx.charge : sfx.discharge)();
          const whose = e.s === me ? "" : ` <small>${esc(card(e.card).title)}</small>`; // the others see only the hero's player card
          float(cardSpot(e.s, e.card), `${e.n > 0 ? "+" : "−"}${Math.abs(e.n)} ${ICONS.ch()}${whose}`, e.n > 0 ? "up" : "down");
        }, step("ch", 150));
        break;
      case "dev_out":
      case "gf_out":
        later(() => (sfx.flip(), cardLeaves(e.s, e.card)), step("out", 350) + 100);
        break;
      case "held_in":
        later(() => (sfx.draw(), float(spot(e.s), `+1 ${A.sv("scroll", 16, "#c9b48a")}`, "up")), step("held", 250) + 100);
        break;
      case "held_ch":
        later(() => (sfx.charge(), float(spot(e.s, `.hchip[data-a$="|${e.card}"]`), `+1 ${ICONS.ch()} <small>${esc(card(e.card).title)}</small>`, "up")), step("ch", 150));
        break;
      case "task":
        later(() => (sfx.quest(), float(spot(e.s, ".hrow"), `${A.sv("check", 18, "#7fe0a6")} Task done`, "up")), step("task", 300) + 80);
        break;
      case "unfate":
        if (!e.draw) later(() => (sfx.heal(), float(spot(e.s, ".tks"), `−1 ${ICONS.ff()}`, "up")), step("heal", 200));
        break;
      case "stand":
        later(() => sfx.token(), 60);
        break;
      case "declined":
        if (e.o === me) later(() => (sfx.fail(), toast(`${hero(g.players[e.s].hero).name} declines your trade`)), 60);
        break;
      case "traded":
        later(() => (sfx.coin(), e.s === me && toast(`${hero(g.players[e.o].hero).name} accepts your trade`)), 60);
        break;
      case "side":
      case "support":
      case "main_done":
        later(() => sfx.quest(), 100);
        break;
      case "quest":
        later(() => sfx.draw(), 100);
        break;
      case "delay":
        later(() => {
          sfx.delay();
          float(spot(e.s, ".av"), '<span class="zz">zZz</span> Delayed', "down");
          if (e.s === me && !told.length) toast("You are delayed: you lose your next action");
        }, 100);
        break;
      case "ability":
        later(() => sfx.select(), 50);
        break;
      case "final":
        banner("Final round!", "fin", lag + 300, true);
        break;
      case "over":
        onFree.push(() => setTimeout(() => (e.winner === me ? sfx.fanfare() : sfx.lose()), 600)); // with the dialog
        break;
      case "offer":
        later(() => sfx.chat(), 50);
        break;
    }
  });
  for (const [ms, tumble] of dice) {
    onFree.push(() => {
      if (S.state.step !== next.step || !document.querySelector(".v-battle #dice .dcell")) return; // a result card plays its own dice
      if (ms) landing(ms + 60);
      setTimeout(() => (sfx.dice(), ms && tumble()), 60);
    });
  }
  gate();
}
/** Notes join those of this action; where the war track stands now is all there is to say about it. */
function pass(notes) {
  const watching = mySeat() == null; // who only watches never acts: their notes go with the next step
  if (!notes.length && !(watching && S.ui.notes.length)) return;
  const all = watching ? notes : [...S.ui.notes, ...notes];
  S.ui.notes = [...all.filter((n) => !n.card).slice(-1), ...all.filter((n) => n.card)];
  S.hooks.render();
}
/** Who acts or is asked has moved on: a banner that still waits or shows is no longer news. News itself stays until read. */
function settle(acted, asks) {
  drop((x) => !x.news && !x.brief && (acted || (asks && !x.mine)));
}

const hit = (seat) => flash(playerEl(seat), "hit", 600);
const reactions = new Map(); // seat -> the timer that takes its reaction away: a new one starts it again
export function showReaction(msg) {
  if (msg.seat == null) return;
  S.reacts[msg.seat] = msg.emoji;
  S.hooks.render();
  sfx.chat();
  float(spot(msg.seat, ".av"), `<span style="font-size:34px">${msg.emoji}</span>`, "emoji");
  clearTimeout(reactions.get(msg.seat));
  const over = () => {
    delete S.reacts[msg.seat];
    S.hooks.render();
  };
  reactions.set(msg.seat, later(over, 4000));
}
