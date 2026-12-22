// Motion and sound for what just happened: floating numbers, dice, card reveals, banners. Everything here ends by itself.
import { toast } from "/static/shared/dom.js";
import * as A from "./art.js";
import { cardFace, enemyFace, enemyOf } from "./cards.js";
import { S, asked, card, hero, mySeat } from "./state.js";
import { sfx } from "./sound.js";
import { ICONS } from "./text.js";
import { isCompact, reducedMotion, stageScale } from "./app.js";
import { avatar, esc } from "./table.js";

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

// ------------------------------------------------------------------ what lies over the table for a moment: cards that turn over, results of dice, banners
// Each of them is an item with a place (`lane`): a single card lies over the player column ("side"), everything else over
// the middle of the board; on a phone all of them share that one place. In one place they show one after the other, in the
// order they happened, and the one on show leaves sooner when others wait. They lie under every dock and dialog, a click or
// Escape dismisses one, and of each kind at most three wait (the oldest goes first).
// What comes before a dialog or a question that would cover it is seen before it: such an item is held (`hold`), and the
// dialog stays out of sight (`.wait`) until every held item was on show for its time or was put away.
// An item: {kind, mine (it is about this player), wide, due (not before), full, least (ms on show: alone, with others
// waiting), hold, make() -> element or null, sound()}
const waiting = [];
const showing = new Set();
const QUESTIONS = () => [$("modal"), $("dockw")].filter(Boolean);
const held = () => [...waiting, ...showing].some((x) => x.hold && !x.done);
let onFree = []; // what begins when the dialog that was held back comes into sight
/** Hold the dialog back, or let it come: nothing is left that has to be seen before it. */
function gate() {
  const wait = held();
  QUESTIONS().forEach((x) => x.classList.toggle("wait", wait));
  if (!wait) for (const f of onFree.splice(0)) f();
}
let wake = 0;
const laneOf = (item) => (item.wide || isCompact() ? "board" : "side");
const rivals = (list, item) => [...list].filter((x) => laneOf(x) === laneOf(item));

function finish(item, now = false) {
  if (item.done) return;
  item.done = true;
  clearTimeout(item.timer);
  const next = performance.now() + OUT;
  for (const x of waiting) x.due = Math.min(x.due, next); // put away early: what comes after it need not wait longer
  if (item.hold) gate();
  if (!item.el) return void waiting.splice(waiting.indexOf(item), 1); // it never came to show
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
  $(item.kind === "result" ? "pnl" : "revealw").append(item.el);
  if (!document.hidden) item.sound?.();
  item.end = performance.now() + (rivals(waiting, item).length ? item.least : item.full);
  item.start = performance.now();
  item.timer = later(() => finish(item), item.end - item.start);
}
/** Show what can be shown now: the first in line of every free place. */
function pump() {
  clearTimeout(wake);
  if (!$("revealw")) return;
  const now = performance.now();
  const busy = new Set([...showing].map(laneOf));
  let next = 0;
  for (const item of [...waiting]) {
    const lane = laneOf(item);
    if (item.done || busy.has(lane)) continue;
    if (item.due > now) next = Math.min(next || item.due, item.due);
    else begin(item);
    if (!item.done) busy.add(lane); // its turn: the others keep behind it even if it is not due yet
  }
  if (next) wake = later(pump, next - now + 1);
}
function show(item) {
  waiting.push(item);
  const same = waiting.filter((x) => x.kind === item.kind);
  if (same.length > 3) finish(same.find((x) => !x.mine) ?? same[0]);
  for (const x of rivals(showing, item)) hurry(x);
  pump();
}
/** Something else waits: an item on show leaves when its least time is over. */
function hurry(x) {
  const end = Math.max(performance.now(), x.start + x.least);
  if (x.done || end >= x.end) return;
  clearTimeout(x.timer);
  x.end = end;
  x.timer = later(() => finish(x), end - performance.now());
}
/** In how many ms an item that waits will come to show. */
function eta(item) {
  const now = performance.now();
  let t = now;
  for (const x of rivals(showing, item)) if (x !== item) t = Math.max(t, (x.done ? now : x.end) + OUT);
  for (const x of rivals(waiting, item)) {
    t = Math.max(t, x.due);
    if (x === item) break;
    t += x.least + OUT;
  }
  return showing.has(item) ? 0 : t - now;
}
const drop = (test) => [...waiting, ...showing].filter(test).forEach((x) => finish(x, true));
/** Dismiss the result or card on show (Escape); false when there is none. */
export function dismissReveal() {
  const item = [...showing].find((x) => x.kind === "result") ?? [...showing].find((x) => x.kind === "reveal" && !x.done);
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

/** What stands in front of the board after this update: "all" (a dialog), "board" (a question of yours: it leaves only the
 * player column in sight, and on a phone nothing) or "". */
function inFront(st) {
  const { over, bt, pending } = st.game;
  const mine = asked(st);
  const dialog = over || mine?.kind === "cards" || (bt && pending?.kind !== "turn");
  return dialog && !S.ui.aside ? "all" : mine && mine.kind !== "turn" ? "board" : "";
}
const covers = (front, item) => front === "all" || (front === "board" && laneOf(item) === "board");
const goOn = (item) => (item.hold ? `<small class="rgo">${matchMedia("(hover:none)").matches ? "Tap" : "Click"} to go on</small>` : "");

const FLIP = 600; // a card turns over (game.css .rface): only then it can be read
const flipping = () => (reducedMotion() ? 0 : FLIP);
/** How long these cards take to read, by the number of their words: longer for the player they are about. */
function reading(ids, mine) {
  const words = ids.map((id) => `${card(id).title} ${card(id).text ?? card(id).lines?.join(" ") ?? ""}`).join(" ").split(/\s+/).length;
  const more = (ids.length - 1) * 700;
  return mine ? Math.max(2500, Math.min(4500 + more, 900 + words * 110)) : Math.max(1500, Math.min(2500 + more, 700 + words * 60));
}
/** A card (or several, side by side) that turns over. */
function reveal(ids, label, { mine = false, due = 0, sound = sfx.flip, extra = isCompact() ? 300 : 1200 } = {}) {
  const many = ids.length > 1;
  const face = (id) => (card(id).kind === "monster" ? enemyFace(id) : cardFace(id));
  const least = flipping() + reading(ids, mine);
  const item = { kind: "reveal", mine, wide: many, due: performance.now() + due, full: least + extra, least, sound };
  item.make = () => {
    const el = document.createElement("div");
    el.className = many ? "reveal many" : "reveal";
    el.title = "Click to dismiss";
    el.innerHTML = `<div class="rcap">${label}${goOn(item)}</div><div class="rcards">${ids.map((id, i) => `<div class="rcard"><div class="rface"${many ? ` style="animation-delay:${i * 90}ms"` : ""}>${face(id)}</div></div>`).join("")}</div>`;
    el.addEventListener("click", () => finish(item));
    return el;
  };
  return item;
}

/** Whose turn it is, across the board. Yours and the final round wait for their place; the others are left out when it is taken. */
function banner(text, cls, due, front = "") {
  const item = { kind: "banner", mine: !!cls, wide: true, due: performance.now() + due, full: 1700, least: cls ? 1100 : 500, hold: !!front };
  if (!cls && rivals([...waiting, ...showing], item).length) return;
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

// ------------------------------------------------------------------ results: a battle that was over in one step, a roll of the hero dice
// With nothing to decide, a battle starts and ends inside one update and the battle dialog never opens; a card that says
// "roll your hero dice" never opens one at all. Then a card over the board tells what happened, written from the events:
// the dice, the totals or "Success"/"Failure", and what the card that asked for them brought (`by` in an event names the
// card it comes from). A question or dialog that follows waits until the dice lie and were read.
const LAND = 900; // a die's tumble (game.css)
const READ = { roll: 1000, battle: 2200 }; // the time to read a result before what follows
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

/** The battles that ended in these events and whose last roll or totals no dialog has shown. */
function unseenBattles(events, prev) {
  const open = [];
  const out = [];
  const bt = prev.game.bt;
  if (bt) open.push({ s: bt.who, enemy: bt.enemy, card: bt.card, title: bt.title, by: bt.by, dice: bt.dice, token: bt.token, fresh: held(), got: [], i: -1 });
  events.forEach((e, i) => {
    const b = open.at(-1);
    if (e.e === "battle") open.push({ s: e.s, enemy: e.enemy, card: e.card, title: e.title, by: e.by, dice: [], token: e.token, fresh: true, got: [], i: -1 });
    else if (!b) return;
    else if (e.e === "broll" || e.e === "brerolled") Object.assign(b, { dice: e.dice, fresh: true, i: b.i < 0 ? i : b.i });
    else if (e.e === "bmod" || e.e === "ability") b.fresh = true;
    else if (e.e === "bresult") Object.assign(b, { res: e.res, i: b.i < 0 ? i : b.i });
    else if (e.e === "bend") {
      b.won = e.won;
      open.pop();
      if (b.fresh && b.res) out.push(b);
    } else if (e.s === b.s && e.by === b.card) b.got.push(e);
  });
  return out;
}

const GOT = { wound: (e) => (e.sev ? ICONS.ws() : ICONS.w()), fate: () => ICONS.ff(), delay: () => "delayed", gfdraw: () => A.sv("crown", 16, "#f0c860"), dev: () => A.sv("book", 16, "#cfd8e6") };
function gotHtml(got) {
  const sum = {};
  for (const e of got) if (e.e === "vp" || e.e === "gold" || e.e === "lead") sum[e.e === "lead" ? e.c : e.e] = (sum[e.e === "lead" ? e.c : e.e] || 0) + e.n;
  const amounts = Object.entries(sum).filter(([, n]) => n).map(([k, n]) => `<span>${n > 0 ? "+" : "−"}${Math.abs(n)} ${k === "vp" ? "VP" : ICONS[k]()}</span>`);
  return [...amounts, ...got.filter((e) => GOT[e.e] && !e.flip).map((e) => `<span>${GOT[e.e](e)}</span>`)].join("");
}

const tumbling = (faces, heroOf, size, from = 0) =>
  faces.map((face, i) => `<span class="dcell${reducedMotion() ? "" : " rolling"}" style="animation-delay:${(from + i) * 45}ms">${A.die(face, heroOf(i), size)}</span>`).join("");
const after = (dice) => (reducedMotion() ? "" : ` style="animation-delay:${LAND + dice * 45}ms"`);

function battleResult(b, seats) {
  const heroId = seats[b.s].hero;
  const dice = tumbling(b.dice.map((d) => d.f), (i) => (b.dice[i].s === "h" ? heroId : null), 56);
  const stats = enemyOf(b.card).order.map((need) => [need, ...STAT[need]]).map(([need, have, icon, col]) => `<span class="bst ${b.res[have] >= b.enemy[need] ? "ok" : "bad"}">${A.glyph(icon, col, 20)}<b>${b.res[have]}</b><small>/ ${b.enemy[need]}</small></span>`).join("");
  const end = b.token ? (b.won ? "Defeated!" : "It stands its ground") : "The battle is over";
  return `<div class="brh">${avatar(heroId, 40, 25)}<b>${hero(heroId).name}</b><span>${b.token ? "fights" : "in the battle of"}</span><b>${esc(b.title)}</b>${b.by ? `<span>(${esc(card(b.by).title)})</span>` : ""}</div><div class="brd">${dice}</div>
<div class="brr"${after(b.dice.length)}><div class="brs">${stats}</div><div class="bre ${b.won ? "ok" : ""}">${end}</div><div class="brg">${gotHtml(b.got)}</div></div>`;
}

function rollResult(b, seats) {
  const many = new Set(b.rolls.map((r) => r.s)).size > 1; // Dangerous Times: every hero rolls
  const who = hero(seats[b.s].hero);
  let n = 0;
  const groups = b.rolls.map((r) => {
    const heroId = seats[r.s].hero;
    const dice = tumbling(r.faces, () => (r.battle ? null : heroId), 52, n);
    n += r.faces.length;
    const word = r.battle ? `${r.ok}${A.glyph("sword", "#f08b95", 18)}` : r.ok ? "Success" : "Failure";
    return `<div class="rgrp">${many ? `<small>${hero(heroId).name}</small>` : ""}<div class="brd">${dice}</div><div class="brr"${after(n)}><span class="rok ${r.ok ? "ok" : "bad"}">${word}</span></div></div>`;
  });
  const title = b.card ? `<span>${many ? "" : "rolls for"}</span><b>${esc(card(b.card).title)}</b>` : "<span>rolls</span>";
  return `<div class="brh">${many ? "" : `${avatar(seats[b.s].hero, 40, 25)}<b>${who.name}</b>`}${title}</div><div class="rgrps">${groups.join("")}</div><div class="brr"${after(n)}><div class="brg">${many ? "" : gotHtml(b.got)}</div></div>`;
}
const diceOf = (b) => (b.rolls ? b.rolls.reduce((n, r) => n + r.faces.length, 0) : b.dice.length);
/** How long until the last die of a result lies still. */
const settled = (b) => (reducedMotion() ? 0 : LAND + diceOf(b) * 45);

/** The card over the board that tells a roll or a battle. */
function result(b, front) {
  const mine = b.s === mySeat();
  const lies = settled(b);
  const item = { kind: "result", mine, wide: true, due: 0, sound: () => later(() => sfx.dice(), 40), hold: !!front };
  const read = READ[b.rolls ? "roll" : "battle"];
  Object.assign(item, front ? { full: lies + read, least: lies + read } : { full: lies + (mine ? 3500 : 2100), least: lies + 1500 });
  item.make = () => {
    const el = document.createElement("div");
    const seats = S.state.game.players;
    el.className = `bres${mine ? " mine" : ""}`;
    el.title = "Click to dismiss";
    el.setAttribute("role", "status");
    el.innerHTML = (b.rolls ? rollResult(b, seats) : battleResult(b, seats)) + goOn(item);
    el.addEventListener("click", () => finish(item));
    return el;
  };
  return item;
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
const LONGEST = 6000; // what an event shows never comes later than this: the game goes on
/** `acted`: this player just did something on this page. */
export function playEvents(events, prev, next, acted) {
  const g = next.game;
  const me = mySeat();
  let lag = 0; // what follows from a roll waits for the dice to land (but never so long that the game runs ahead)
  let rolled = 0;
  const later = (fn, ms) => setTimeout(fn, ms + lag);
  const seen = {};
  const battles = unseenBattles(events, prev);
  const results = [...battles, ...heroRolls(events)].sort((a, b) => a.i - b.i);
  const mine = asked(next); // a question of this player's own
  const front = inFront(next);
  settle(front, acted, !!mine || g.over);
  /** A card that turns over `ms` after what came before it. */
  const turnOver = (ids, label, opts = {}) => {
    if (mine?.kind === "cards" && ids.every((id) => mine.cards.includes(id))) return; // the hero who picks among them has them in front
    const item = reveal(ids, label, { ...opts, due: lag + (opts.due ?? 150) });
    if (covers(front, item)) {
      // the battle with this card, or a question that repeats its words, leaves the time to read them
      const told = ids.length === 1 && (g.bt?.card === ids[0] || (mine?.src === ids[0] && mine.kind !== "move"));
      item.least = item.full = told ? flipping() + 1200 : item.least;
      item.hold = true;
    }
    show(item);
    lag = Math.max(lag, Math.min(LONGEST, eta(item))); // what the card does comes with it
  };
  const dice = []; // the dice of the battle dialog: they roll when it is in sight
  const step = (kind, ms = 130) => {
    const d = seen[kind] ?? 0;
    seen[kind] = d + ms;
    return d;
  };
  const items = new Map(results.map((b) => [b, result(b, front)]));
  events.forEach((e, i) => {
    for (const [b, item] of items) {
      if (b.i !== i) continue;
      show(item);
      lag = Math.max(lag, Math.min(LONGEST, eta(item) + settled(b)));
    }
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
        rolled = reducedMotion() || battles.length ? 0 : LAND + e.dice.length * 45;
        dice.push([rolled, () => document.querySelectorAll(".v-battle #dice .dcell").forEach((d, k) => flash(d, "rolling", LAND, k * 45))]);
        break;
      case "brerolled":
        rolled = reducedMotion() || battles.length ? 0 : LAND;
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
      case "invdraw": {
        // cards turned face up for everybody
        if (!e.reveal || !e.cards) break;
        const who = e.s === me ? "You reveal" : `${hero(g.players[e.s].hero).name} reveals`;
        turnOver(e.cards, `${who} ${e.cards.length === 1 ? "a card" : `${e.cards.length} cards`}`, { mine: e.s === me });
        break;
      }
      case "ffcard":
        turnOver([e.card], `${hero(g.players[e.s].hero).name} draws a foul fate card`, { mine: e.s === me });
        break;
      case "invcard":
        turnOver([e.card], `${hero(g.players[e.s].hero).name} resolves an investigation card`, { mine: e.s === me });
        break;
      case "gfdraw":
        if (e.s === me && e.card) turnOver([e.card], "You draw a good fortune card", { mine: true, sound: sfx.draw });
        else later(() => (sfx.draw(), float(spot(e.s), `+1 ${A.sv("crown", 16, "#f0c860")}`, "up")), step("rev", 400) + 150);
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
      case "peek":
        if (e.s === me && e.cards) turnOver(e.cards, "On top of the deck, the first one on the left", { mine: true, due: 100, extra: 3000 });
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
        later(() => (sfx.delay(), float(spot(e.s), "zZz", "down")), 100);
        break;
      case "ability":
        later(() => sfx.select(), 50);
        break;
      case "final":
        banner("Final round!", "fin", lag + 300, front);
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
      if (S.state !== next || !document.querySelector(".v-battle #dice .dcell")) return; // a result card plays its own dice
      if (ms) landing(ms + 60);
      setTimeout(() => (sfx.dice(), ms && tumble()), 60);
    });
  }
  gate();
}
/** What is left of earlier moments when new ones come. Who acts has moved on: the card on show leaves as soon as something
 * else comes. Who is asked is not kept waiting for what others did: only the card on show stays until it was read. */
function settle(front, acted, asks) {
  for (const x of [...waiting]) if (acted ? x.kind !== "result" || !x.mine : asks && !x.mine) finish(x, true);
  for (const x of [...showing]) {
    if (x.done) continue;
    if (acted) x.least = 0;
    if (!covers(front, x)) continue;
    if (acted || (asks && !x.mine && x.kind !== "reveal")) finish(x, true);
    else {
      x.hold = true;
      hurry(x);
    }
  }
  for (const x of [...waiting, ...showing]) x.hold = front ? x.hold || covers(front, x) : false; // nothing in front: nothing to hold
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
