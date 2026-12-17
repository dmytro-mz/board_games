// The choreography of a move: the events of a state (deal, play, trick, round end) replayed as flights, pops and
// sweeps. The state itself is drawn in its final form at once; this only decorates it, and every animation ends.
// The middle of the felt is the exception: it shows `S.stage` (the cards of the trick still on the table), which the
// events fill and empty in turn.

import { h } from "/static/shared/dom.js";
import { backEl } from "./cards.js";
import { sfx } from "./sound.js";
import { $, calm, hooks, MS, S, signed } from "./state.js";
import { renderCentre } from "./table.js";

const fx = () => document.getElementById("fx");
const timers = new Set();
const sweeping = new Set(); // the flights of a trick being swept away

function later(ms, fn) {
  const id = setTimeout(() => {
    timers.delete(id);
    fn();
  }, Math.max(0, ms));
  timers.add(id);
}

// A new state (or leaving) while a choreography is still running: drop what was planned.
export function cancelAnim() {
  for (const id of timers) clearTimeout(id);
  timers.clear();
  // A sweep cut short must not leave its cards invisible (the next trick's lead reuses the winner's slot) nor
  // empty the felt later, when its promises settle.
  for (const a of sweeping) a.cancel();
  sweeping.clear();
  fx().replaceChildren();
}

const rectOf = (el) => el?.getBoundingClientRect() ?? null;
const seatPlate = (seat) => document.querySelector(`.seat[data-seat="${seat}"] .plate`);
const discardRect = () => rectOf(document.querySelector("#discard .dpile")) || deckRect();
function deckRect() {
  const a = rectOf(document.querySelector("#deck .pile .card.back"));
  if (a) return a;
  const f = rectOf($("#felt"));
  return f ? { left: f.left + f.width / 2 - 20, top: f.top + f.height / 2 - 28, width: 40, height: 56 } : null;
}
const centreOf = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const EASE = "cubic-bezier(.2,.8,.25,1)";

// The rectangle of a hand card, kept before the next render takes it out of the hand.
export function captureHand(events, mySeat) {
  const out = {};
  for (const ev of events) {
    if (ev.kind === "play" && ev.seat === mySeat) {
      const el = document.querySelector(`#hand .card[data-card="${ev.card}"]`);
      if (el) out[ev.card] = rectOf(el);
    }
  }
  return out;
}

function flyIn(el, from, { duration = 430, delay = 0, grow = 1 } = {}) {
  const to = el.getBoundingClientRect();
  const a = centreOf(from);
  const b = centreOf(to);
  const s = (from.width * grow) / to.width;
  return el.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${s})` }, { transform: "none" }], { duration, delay, easing: EASE, fill: "backwards" }).finished.catch(() => {});
}

function ghostBack(from, to, { delay = 0, duration = 430, fade = false } = {}) {
  const g = h("div", { class: "flyer" }, backEl());
  g.style.setProperty("--gw", `${to.width}px`);
  g.style.transformOrigin = "0 0";
  fx().append(g);
  const s0 = Math.max(0.2, from.width / to.width);
  const end = fade ? "0.55" : "1";
  const frames = [
    { transform: `translate(${from.left}px, ${from.top}px) scale(${s0})`, opacity: 1 },
    { transform: `translate(${to.left}px, ${to.top}px) scale(${fade ? 0.5 : 1})`, opacity: fade ? 0 : 1 },
  ];
  const anim = g.animate(frames, { duration, delay, easing: "cubic-bezier(.25,.7,.3,1)", fill: "both" });
  void end;
  anim.finished.then(() => g.remove(), () => g.remove());
}

export function pop(el, scale = 1.35, duration = 380) {
  if (!el || calm.matches) return;
  el.animate([{ transform: "scale(1)" }, { transform: `scale(${scale})`, offset: 0.4 }, { transform: "scale(1)" }], { duration, easing: "ease-out" });
}

function bubble(seat, text, good) {
  if (good === "neutral") return bubbleAt(seat, text, "#e6b84a");
  return bubbleAt(seat, text, good ? "#8ddc9a" : "#ff8d7a");
}

function bubbleAt(seat, text, color) {
  const plate = seatPlate(seat);
  if (!plate || calm.matches) return;
  const r = plate.getBoundingClientRect();
  const b = h("div", { class: "bubble", style: { color, borderColor: color } }, text);
  b.style.left = `${r.left + r.width / 2}px`;
  b.style.top = `${r.top}px`;
  fx().append(b);
  b.animate([{ transform: "translate(-50%, 0) scale(0.6)", opacity: 0 }, { transform: "translate(-50%, -22px) scale(1.15)", opacity: 1, offset: 0.25 }, { transform: "translate(-50%, -64px) scale(1)", opacity: 0 }], { duration: 1500, easing: "ease-out" }).finished.then(() => b.remove(), () => b.remove());
}

// ------------------------------------------------------------------ the deal
function dealCards() {
  const deck = deckRect();
  const hand = [...document.querySelectorAll("#hand .card")];
  if (!deck || calm.matches) return;
  const step = Math.min(85, 950 / Math.max(hand.length, 1));
  hand.forEach((el, i) => {
    const to = el.getBoundingClientRect();
    const delay = 120 + i * step;
    ghostBack(deck, to, { delay, duration: 430 });
    el.animate([{ opacity: 0, transform: "scaleX(0)" }, { opacity: 1, transform: "none" }], { delay: delay + 400, duration: 170, easing: "ease-out", fill: "backwards" });
  });
  const others = [...document.querySelectorAll(".seat:not(.me) .plate")];
  const per = Math.min(4, Math.max(1, hand.length));
  for (let j = 0; j < per; j++) {
    others.forEach((p, k) => {
      const r = p.getBoundingClientRect();
      const to = { left: r.left + r.width / 2 - 14, top: r.top + r.height / 2 - 20, width: 28 };
      ghostBack(deck, to, { delay: 160 + j * 170 + k * 45, duration: 380, fade: true });
    });
  }
  sfx.deal(hand.length + others.length * 2);
}

// ------------------------------------------------------------------ one event after another
export function runEvents(events, st, from) {
  const g = st.game;
  const me = st.you.seat;
  let t = 0;
  for (const ev of events) {
    const at = t;
    switch (ev.kind) {
      case "deal":
        dealCards();
        break;
      case "play":
        later(at, () => {
          S.stage.trick.push({ seat: ev.seat, card: ev.card });
          renderCentre();
          const el = document.querySelector(`.slot[data-seat="${ev.seat}"] .card`);
          if (!el || calm.matches) return sfx.play();
          let origin = ev.seat === me ? from[ev.card] : null;
          if (!origin) {
            const plate = seatPlate(ev.seat);
            const r = plate ? plate.getBoundingClientRect() : null;
            if (r) origin = { left: r.left + r.width / 2 - 20, top: r.top + r.height / 2 - 28, width: 40, height: 56 };
          }
          if (origin) flyIn(el, origin, { duration: 440 });
          sfx.play();
        });
        break;
      case "trick":
        later(at + 120, () => {
          const entry = S.stage.trick.find((p) => p.seat === ev.winner);
          if (entry) entry.win = true;
          renderCentre();
          sfx.trick(ev.winner === me);
        });
        later(at + 1000, () => sweep(ev));
        break;
      case "round_end":
        later(at, () => {
          for (const r of ev.rows) {
            bubble(r.seat, signed(r.gain), r.gain >= 0);
            if (r.seat === me) r.gain > 0 ? sfx.hit() : sfx.miss();
          }
        });
        break;
      case "over":
        later(at + 250, () => {
          for (const seat of ev.busted) bubbleAt(seat, "OUT!", "#ff8d7a");
          for (const seat of ev.winners) bubbleAt(seat, "WINS!", "#e6b84a");
        });
        break;
      default:
        break;
    }
    t += MS[ev.kind] || 0;
  }
  return t;
}

// The trick is over: the cards that go to the winner fly to their plate, the rest to the discard pile.
function sweep(ev) {
  const winner = ev.winner;
  const cards = [...document.querySelectorAll("#slots .slot .card")];
  const plate = seatPlate(winner);
  const finish = () => {
    sweeping.clear();
    S.stage.trick = [];
    S.stage.hold = null;
    hooks.render();
    for (const c of ev.kept) pop(document.querySelector(`.seat[data-seat="${winner}"] .chip-card[data-card="${c}"]`), 1.5, 460);
    if (ev.pairs.length && !calm.matches) {
      bubble(winner, "pair cancels!", "neutral");
      sfx.pair();
    }
  };
  if (!plate || !cards.length || calm.matches) return finish();
  const target = centreOf(plate.getBoundingClientRect());
  const dump = discardRect();
  const toDump = dump ? centreOf(dump) : target;
  const goesToWinner = new Set([...ev.kept, ...ev.pairs.map((p) => p[0])]);
  let done = 0;
  cards.forEach((el, i) => {
    const c = centreOf(el.getBoundingClientRect());
    const mine = goesToWinner.has(Number(el.dataset.card));
    const to = mine ? target : toDump;
    const a = el.animate(
      [{ transform: "none", opacity: 1 }, { transform: `translate(${to.x - c.x}px, ${to.y - c.y}px) scale(${mine ? 0.35 : 0.5}) rotate(${(i % 2 ? 1 : -1) * 18}deg)`, opacity: mine ? 0 : 0.9 }],
      { duration: 560, delay: i * 40, easing: "cubic-bezier(.5,0,.8,.4)", fill: "forwards" },
    );
    sweeping.add(a);
    // only a sweep that ran to its end empties the felt; a cancelled one (a newer state took over) does nothing
    a.finished.then(() => {
      if (++done === cards.length) finish();
    }, () => {});
  });
}
