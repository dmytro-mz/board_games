// Replays the events of a move on a copy of the game (`S.anim.g`): a card flies from the pile to a player's line, a bust
// shakes the lane, a Freeze ices it over, three cards flip one after the other. The copy starts as the state before the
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

function flyer(card, from, to, ms, { faceDown = true } = {}) {
  if (!from || !to || calm.matches) return;
  const cw = laneCw(to.seat ?? -1);
  const el = h("div", { class: "flyer" }, h("div", { class: "flip" }, h("div", { class: "side front" }, cardEl(card, { title: "" })), faceDown ? h("div", { class: "side rear" }, backEl()) : null));
  el.style.setProperty("--cw", `${cw}px`);
  el.style.width = `${cw}px`;
  el.style.height = `${cw * 1.4}px`;
  fx().append(el);
  const x0 = from.left + from.width / 2 - cw / 2;
  const y0 = from.top + from.height / 2 - (cw * 1.4) / 2;
  const x1 = to.left + to.width / 2 - cw / 2;
  const y1 = to.top + to.height / 2 - (cw * 1.4) / 2;
  const move = el.animate([{ transform: `translate(${x0}px, ${y0}px) scale(0.9)` }, { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 18}px) scale(1.12)`, offset: 0.55 }, { transform: `translate(${x1}px, ${y1}px) scale(1)` }], { duration: ms, easing: "cubic-bezier(.3,.7,.3,1)", fill: "forwards" });
  if (faceDown) el.firstChild.animate([{ transform: "rotateY(180deg)" }, { transform: "rotateY(180deg)", offset: 0.25 }, { transform: "rotateY(0deg)" }], { duration: ms, easing: "ease-out", fill: "forwards" });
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
      flyer(ev.card, rectOf(document.getElementById("pile-deck")), { ...rectOf(laneEl(ev.seat)?.querySelector(".line-nums")), seat: ev.seat }, MS.draw * 0.92);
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
      flyer(ev.card, rectOf(laneEl(ev.seat)?.querySelector(".line-top")), { ...rectOf(laneEl(ev.target)?.querySelector(".line-top")), seat: ev.target }, MS.assign * 0.9, { faceDown: false });
      if (ev.seat !== ev.target) bubble(ev.target, cardName(ev.card), "give");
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
      pl.bust = ev.card;
      pl.points = 0;
      sfx.bust();
      bubble(ev.seat, `BUST −${ev.lost}`, "bad");
      shake(ev.seat);
      break;
    }
    case "stay": {
      pl.status = "stay";
      pl.points = ev.points;
      sfx.stay();
      bubble(ev.seat, `Stays · ${ev.points}`, "stay");
      break;
    }
    case "freeze": {
      pl.status = "frozen";
      pl.freeze = ev.card;
      pl.points = ev.points;
      sfx.freeze();
      bubble(ev.seat, `Frozen · ${ev.points}`, "ice");
      break;
    }
    case "flip3": {
      g.flips = [{ seat: ev.seat, card: ev.card, left: 3, aside: [] }];
      sfx.flip3();
      bubble(ev.seat, "Flip Three!", "gold");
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
