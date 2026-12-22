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

/** A dialog, prompt, travel card or menu is open: floating numbers and banners would draw over it, so they are left out. */
function overlayOpen() {
  return !!($("modal")?.firstChild || $("popwrap")?.firstChild || document.querySelector("#dockw .dock:not(.wait), #dockw .ask, .backdrop, .menu"));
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
// An item: {kind, wide, due (not before), full, least (ms on show: alone, with others waiting), make() -> element or null,
// sound(), onEnd()}
const waiting = [];
const showing = new Set();
let wake = 0;
const laneOf = (item) => (item.wide || isCompact() ? "board" : "side");
const rivals = (list, item) => [...list].filter((x) => laneOf(x) === laneOf(item));

function finish(item, now = false) {
  if (item.done) return;
  item.done = true;
  clearTimeout(item.timer);
  item.onEnd?.();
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
  if (same.length > 3) finish(same[0]);
  for (const x of rivals(showing, item)) {
    const end = Math.max(performance.now(), x.start + x.least);
    if (x.done || end >= x.end) continue;
    clearTimeout(x.timer);
    x.end = end;
    x.timer = later(() => finish(x), end - performance.now());
  }
  pump();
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
/** Drop every card, shown or waiting. Results of rolls and battles stay: they block nothing. */
export const clearReveals = () => drop((x) => x.kind === "reveal");
/** The game is gone: drop everything, and show whatever was held back for it. */
export function clearResults() {
  drop(() => true);
  clearTimeout(landed);
  QUESTIONS().forEach((x) => x.classList.remove("landing", "wait"));
}

/** A card (or several, side by side) that turns over. */
function reveal(ids, label, { due = 0, sound = sfx.flip, full = 1400, least = 900 } = {}) {
  const many = ids.length > 1;
  const face = (id) => (card(id).kind === "monster" ? enemyFace(id) : cardFace(id));
  const item = { kind: "reveal", wide: many, due: performance.now() + due, full, least, sound };
  item.make = () => {
    const el = document.createElement("div");
    el.className = many ? "reveal many" : "reveal";
    el.title = "Click to dismiss";
    el.innerHTML = `<div class="rcap">${label}</div><div class="rcards">${ids.map((id, i) => `<div class="rcard"><div class="rface"${many ? ` style="animation-delay:${i * 90}ms"` : ""}>${face(id)}</div></div>`).join("")}</div>`;
    el.addEventListener("click", () => finish(item));
    return el;
  };
  return item;
}

/** Whose turn it is, across the board. Yours and the final round wait for their place; the others are left out when it is taken. */
function banner(text, cls, due) {
  const item = { kind: "banner", wide: true, due: performance.now() + due, full: 1700, least: cls ? 1100 : 500 };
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
// card it comes from). A question of yours that follows from it waits until the dice lie.
const LAND = 900; // a die's tumble (game.css)
const READ = 1000; // the time to read a roll before the question it leads to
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
  if (bt) open.push({ s: bt.who, enemy: bt.enemy, card: bt.card, title: bt.title, dice: bt.dice, token: bt.token, fresh: false, got: [], i: -1 });
  events.forEach((e, i) => {
    const b = open.at(-1);
    if (e.e === "battle") open.push({ s: e.s, enemy: e.enemy, card: e.card, title: e.title, dice: [], token: e.token, fresh: true, got: [], i: -1 });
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
  return `<div class="brh">${avatar(heroId, 40, 25)}<b>${hero(heroId).name}</b><span>${b.token ? "fights" : "in the battle of"}</span><b>${esc(b.title)}</b></div><div class="brd">${dice}</div>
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

const QUESTIONS = () => [$("modal"), $("dockw")].filter(Boolean);
let holding = null; // the result that keeps your next question out of sight until it was shown and read (or put away)
/** The card over the board that tells a roll or a battle. `hold`: a question of yours waits for it. */
function result(b, hold) {
  const mine = b.s === mySeat();
  const lies = settled(b);
  const item = { kind: "result", wide: true, due: 0, full: lies + (hold ? READ : mine ? 3500 : 2100), least: lies + (hold ? READ : 1500), sound: () => later(() => sfx.dice(), 40) };
  if (hold) {
    holding = item;
    QUESTIONS().forEach((x) => x.classList.add("wait"));
    item.onEnd = () => holding === item && QUESTIONS().forEach((x) => x.classList.remove("wait"));
  }
  item.make = () => {
    const el = document.createElement("div");
    const seats = S.state.game.players;
    el.className = `bres${mine ? " mine" : ""}`;
    el.title = "Click to dismiss";
    el.setAttribute("role", "status");
    el.innerHTML = b.rolls ? rollResult(b, seats) : battleResult(b, seats);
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
const LONGEST = 4000; // what an event shows never comes later than this: the game goes on
const LEADN = { r: "red", b: "blue", p: "purple" };
export function playEvents(events, prev, next) {
  const g = next.game;
  const me = mySeat();
  let lag = 0; // what follows from a roll waits for the dice to land (but never so long that the game runs ahead)
  let rolled = 0;
  const later = (fn, ms) => setTimeout(fn, ms + lag);
  const seen = {};
  const battles = unseenBattles(events, prev);
  const results = [...battles, ...heroRolls(events)].sort((a, b) => a.i - b.i);
  const mine = asked(next); // a question of this player's own
  const waits = !!mine && mine.kind !== "turn";
  const hold = waits && results.at(-1)?.s === me ? results.at(-1) : null; // it goes away as the question appears
  /** A card that turns over `ms` after what came before it, unless it would only keep you from your question. */
  const turnOver = (i, ids, label, opts = {}) => {
    const item = reveal(ids, label, { ...opts, due: lag + (opts.due ?? 150) });
    if (hold && i < hold.i && laneOf(item) === "board") return;
    show(item);
    lag = Math.max(lag, Math.min(LONGEST, eta(item))); // what the card does comes with it
  };
  const step = (kind, ms = 130) => {
    const d = seen[kind] ?? 0;
    seen[kind] = d + ms;
    return d;
  };
  if (hold) drop((x) => laneOf(x) === "board"); // what is left of earlier moments does not keep you waiting
  const items = new Map(results.map((b) => [b, result(b, b === hold)]));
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
        if (!results.length && rolled) landing(rolled + 60);
        later(() => {
          if (!document.querySelector(".v-battle #dice .dcell")) return; // the result card plays its own dice
          sfx.dice();
          if (!reducedMotion()) {
            document.querySelectorAll(".v-battle #dice .dcell").forEach((d, k) => flash(d, "rolling", LAND, k * 45));
          }
        }, 60);
        break;
      case "brerolled":
        rolled = reducedMotion() || battles.length ? 0 : LAND;
        if (!results.length && rolled) landing(LAND + 60);
        later(() => {
          if (!document.querySelector(".v-battle #dice .dcell")) return;
          sfx.dice();
          if (reducedMotion()) return;
          e.idx.forEach((k) => flash($(`die-${k}`), "rolling", LAND));
        }, 60);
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
        // cards turned face up for everybody; the hero who picks among them has them in front already
        const picking = mine?.kind === "cards";
        if (!e.reveal || !e.cards || (e.s === me && picking)) break;
        const who = e.s === me ? "You reveal" : `${hero(g.players[e.s].hero).name} reveals`;
        turnOver(i, e.cards, `${who} ${e.cards.length === 1 ? "a card" : `${e.cards.length} cards`}`, { full: 2400 + e.cards.length * 500, least: 1200 + e.cards.length * 300 });
        break;
      }
      case "ffcard":
        turnOver(i, [e.card], `${hero(g.players[e.s].hero).name} draws a foul fate card`);
        break;
      case "invcard":
        turnOver(i, [e.card], `${hero(g.players[e.s].hero).name} resolves an investigation card`);
        break;
      case "gfdraw":
        if (e.s === me && e.card) turnOver(i, [e.card], "You draw a good fortune card", { sound: sfx.draw });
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
        if (e.s === me && e.cards) turnOver(i, e.cards, "On top of the deck, the first one on the left", { due: 100, full: 6000, least: 2500 });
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
        banner("Final round!", "fin", lag + 300);
        break;
      case "over":
        later(() => (e.winner === me ? sfx.fanfare() : sfx.lose()), 600);
        break;
      case "offer":
        later(() => sfx.chat(), 50);
        break;
    }
  });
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
