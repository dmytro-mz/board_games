// Replays the events of a move on a copy of the game (`S.anim.g`): a card flies from the pile to a player's line, a bust
// shakes the lane, a Freeze ices it over, three cards flip one after the other (the card flights, the stamps and the status line say it; Freeze and Flip Three have no floating label). The copy starts as the state before the
// move and ends as the state the server sent, so nothing is ever shown that did not happen.

import { h } from "/static/shared/dom.js";
import { backEl, cardEl, cardName, isChance, isModifier, typeOf, isFlip3, isFreeze } from "./cards.js";
import { sfx } from "./sound.js";
import { calm, hooks, MS, S } from "./state.js";

const fx = () => document.getElementById("fx");
let timers = [];

export function cancelAnim() {
  timers.forEach(clearTimeout);
  timers = [];
  fx()?.querySelectorAll(".flyer, .bubble").forEach((el) => el.remove());
  S.anim = null;
}

// The game before anything was dealt: the table of a new game.
function blankGame(g) {
  const base = structuredClone(g);
  base.players = g.players.map(() => ({ numbers: [], mods: [], chance: null, freeze: null, bust: null, status: "active", points: 0 }));
  Object.assign(base, { round: 0, phase: "busy", turn: null, pending: null, flips: [], flip7: null, reason: null, totals: g.totals.map(() => 0), deck: 94, discard: 0, history: [], result: null });
  return base;
}

export function startAnim(prev, next) {
  const g = prev?.game && next.event?.kind !== "game_start" ? structuredClone(prev.game) : blankGame(next.game);
  g.pending = null;
  g.me = next.game.me;
  return { g };
}

// ------------------------------------------------------------------ the pieces
const rectOf = (el) => el?.getBoundingClientRect();
const laneEl = (seat) => document.querySelector(`.lane[data-seat="${seat}"]`);
const laneCw = (seat) => S.lay?.[Number(seat) === S.state?.you?.seat ? "mineCw" : "oppCw"] || 50;

// A plain copy of an element's box (a DOMRect cannot be spread: its fields live on the prototype).
function box(el, extra = {}) {
  const r = rectOf(el);
  return r ? { left: r.left, top: r.top, width: r.width, height: r.height, ...extra } : null;
}

// Where the next card of this kind will lie in the lane: the end of its row (modifiers and action cards: the small row above).
function slot(seat, card) {
  const lane = laneEl(seat);
  const small = isModifier(card) || isChance(card) || isFreeze(card) || isFlip3(card);
  const row = lane?.querySelector(small ? ".line-top" : ".line-nums");
  const r = rectOf(row);
  if (!r) return null;
  const cw = laneCw(seat) * (small ? 0.62 : 1);
  const last = row.lastElementChild ? rectOf(row.lastElementChild) : null;
  const left = Math.max(r.left, Math.min(last ? last.right + 4 : r.left, r.right - cw));
  return { left, top: r.top, width: cw, height: cw * 1.4, cw };
}

function flyer(card, from, to, ms, { faceDown = true } = {}) {
  if (!from || !to || calm.matches) return;
  const cw = to.cw || laneCw(-1);
  const x0 = from.left + from.width / 2 - cw / 2;
  const y0 = from.top + from.height / 2 - (cw * 1.4) / 2;
  const x1 = to.left + to.width / 2 - cw / 2;
  const y1 = to.top + to.height / 2 - (cw * 1.4) / 2;
  const front = h("div", { class: "side front" }, cardEl(card, { title: "" }));
  const el = h("div", { class: "flyer" }, h("div", { class: "flip" }, front, faceDown ? h("div", { class: "side rear" }, backEl()) : null));
  el.style.width = `${cw}px`;
  el.style.height = `${cw * 1.4}px`;
  el.style.transform = `translate(${x0}px, ${y0}px) scale(0.9)`; // already at the start before the animation runs (no flash in the corner)
  if (faceDown) front.style.transform = "rotateY(180deg)";
  fx().append(el);
  const lift = Math.min(y0, y1) - 18;
  const move = el.animate([{ transform: `translate(${x0}px, ${y0}px) scale(0.9)` }, { transform: `translate(${(x0 + x1) / 2}px, ${lift}px) scale(1.12)`, offset: 0.55 }, { transform: `translate(${x1}px, ${y1}px) scale(1)` }], { duration: ms, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
  if (faceDown) front.animate([{ transform: "rotateY(180deg)" }, { transform: "rotateY(180deg)", offset: 0.25 }, { transform: "rotateY(0deg)" }], { duration: ms, easing: "ease-out", fill: "forwards" });
  move.finished.then(() => el.remove(), () => el.remove());
}

function bubble(seat, text, cls = "") {
  if (calm.matches) return;
  const lane = laneEl(seat);
  const r = rectOf(lane);
  if (!r) return;
  const el = h("div", { class: `bubble ${cls}` }, text);
  el.style.left = `${r.left + r.width / 2}px`;
  el.style.top = `${r.top + Math.min(r.height * 0.45, 70)}px`;
  fx().append(el);
  el.animate([{ transform: "translate(-50%, 0) scale(0.6)", opacity: 0 }, { transform: "translate(-50%, -14px) scale(1.15)", opacity: 1, offset: 0.2 }, { transform: "translate(-50%, -52px) scale(1)", opacity: 0 }], { duration: 1500, easing: "ease-out" }).finished.then(() => el.remove(), () => el.remove());
}

function shake(seat) {
  const el = laneEl(seat);
  if (el && !calm.matches) el.animate([{ translate: "0 0" }, { translate: "-7px 0" }, { translate: "6px 0" }, { translate: "-4px 0" }, { translate: "0 0" }], { duration: 420 });
}

// ------------------------------------------------------------------ one event
function apply(g, ev, st) {
  const pl = ev.seat != null ? g.players[ev.seat] : null;
  const name = (i) => st.seats[i]?.name || "?";
  switch (ev.kind) {
    case "deal": {
      g.discard += g.players.reduce((n, p) => n + p.numbers.length + p.mods.length + (p.chance != null) + (p.freeze != null) + (p.bust != null), 0);
      g.players = g.players.map(() => ({ numbers: [], mods: [], chance: null, freeze: null, bust: null, status: "active", points: 0 }));
      Object.assign(g, { round: ev.round, dealer: ev.dealer, phase: "busy", turn: null, flips: [], flip7: null, reason: null });
      sfx.deal(g.players.length);
      break;
    }
    case "draw": {
      g.deck = Math.max(0, g.deck - 1);
      g.turn = ev.seat;
      if (ev.why !== "flip3") g.flips = [];
      sfx.flip();
      flyer(ev.card, box(document.getElementById("pile-deck")), slot(ev.seat, ev.card), MS.draw);
      break;
    }
    case "place": {
      const t = typeOf(ev.card);
      if (isChance(ev.card)) pl.chance = ev.card;
      else if (isModifier(ev.card)) pl.mods.push(ev.card);
      else pl.numbers.push(ev.card);
      pl.points = ev.points;
      void t;
      break;
    }
    case "assign": {
      g.turn = ev.seat;
      sfx.give();
      flyer(ev.card, box(laneEl(ev.seat)?.querySelector(".line-top")), slot(ev.target, ev.card), MS.assign, { faceDown: false });
      break;
    }
    case "saved": {
      pl.chance = null;
      sfx.saved();
      bubble(ev.seat, "Second Chance!", "good");
      break;
    }
    case "bust": {
      pl.status = "bust";
      g.turn = null; // out of the round: nobody is on turn until the next card is drawn
      pl.bust = ev.card;
      pl.points = 0;
      sfx.bust();
      bubble(ev.seat, `BUST −${ev.lost}`, "bad");
      shake(ev.seat);
      break;
    }
    case "stay": {
      pl.status = "stay";
      g.turn = null;
      pl.points = ev.points;
      sfx.stay();
      bubble(ev.seat, `Stays · ${ev.points}`, "stay");
      break;
    }
    case "freeze": {
      pl.status = "frozen";
      g.turn = null;
      pl.freeze = ev.card;
      pl.points = ev.points;
      sfx.freeze();
      break;
    }
    case "flip3": {
      g.flips = [{ seat: ev.seat, card: ev.card, left: 3, aside: [] }];
      sfx.flip3();
      break;
    }
    case "aside": {
      bubble(ev.seat, `${cardName(ev.card)} set aside`, "give");
      break;
    }
    case "fizzle": {
      bubble(ev.seat, `${cardName(ev.card)} discarded`, "stay");
      break;
    }
    case "flip7": {
      g.flip7 = ev.seat;
      sfx.flip7();
      bubble(ev.seat, "FLIP 7!  +15", "gold");
      break;
    }
    case "reshuffle": {
      g.deck = ev.size;
      g.discard = 0;
      sfx.shuffle();
      break;
    }
    case "round_end": {
      g.totals = ev.totals;
      g.phase = "round_over";
      g.turn = null;
      g.flips = [];
      g.history = [...g.history, ev];
      sfx.end();
      break;
    }
    case "over": {
      g.phase = "over";
      break;
    }
  }
  void name;
}

export function runEvents(events, next, done) {
  let t = 0;
  for (const ev of events) {
    timers.push(
      setTimeout(() => {
        if (!S.anim) return;
        apply(S.anim.g, ev, next);
        hooks.render();
      }, t),
    );
    t += MS[ev.kind] || 0;
  }
  timers.push(
    setTimeout(() => {
      S.anim = null;
      done();
    }, t + 30),
  );
  return t;
}

export { isFlip3, isFreeze };
