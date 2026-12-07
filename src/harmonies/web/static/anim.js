// Animations. A state that comes with events is rendered first (so the page is always right); the things that have
// just arrived are held invisible (`S.hold`) while a copy of each flies in from where it was, and are released when
// it lands. Everything here ends: an idle table draws no frames.

import { h } from "/static/shared/dom.js";
import { cubeSvg, tokenSvg } from "./pieces.js";
import { cardEl } from "./cards.js";
import { sfx } from "./sound.js";
import { $, calm, card, eventMs, hooks, MS, S, viewSeat } from "./state.js";

const fx = () => document.getElementById("fx");
const rectOf = (el) => (el ? el.getBoundingClientRect() : null);
const q1 = (sel) => document.querySelector(sel);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mid = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

// ------------------------------------------------------------------ what things looked like before the new state
export function captureRects() {
  const piles = [...document.querySelectorAll(".pile")].map((p) => [...p.querySelectorAll(".tkw")].map((t) => rectOf(t)));
  const out = {
    piles,
    hand: [...document.querySelectorAll("#hand .hand-tk")].map((e) => ({ rect: rectOf(e), color: [...e.querySelectorAll(".tk")].pop()?.getAttribute("class")?.split("tk-")[1] })),
    row: [...document.querySelectorAll(".row-slot")].map((e) => rectOf(e.querySelector(".acard") || e)),
    my: {},
    strips: {},
    cells: {},
    pouch: rectOf(q1(".supply.pouch svg")),
    deck: rectOf(q1(".supply.deck .deck-back")),
  };
  for (const el of document.querySelectorAll("#mycards .acard")) {
    const id = Number(el.dataset.card);
    out.my[id] = rectOf(el);
    out.strips[id] = [...el.querySelectorAll(".slot")].map((sl) => rectOf(sl));
  }
  out.done = {};
  for (const el of document.querySelectorAll(".done-pile .acard")) out.done[Number(el.dataset.card)] = rectOf(el);
  for (const el of document.querySelectorAll("#board .cell")) out.cells[el.dataset.key.slice(1)] = rectOf(el);
  return out;
}

// Which pieces of the new state arrive by flying: they stay invisible until their flight lands.
export function holdsFor(events) {
  const hold = new Set();
  for (const ev of events) {
    switch (ev.kind) {
      case "take":
        ev.tokens.forEach((_, j) => hold.add(`hand${j}`));
        break;
      case "place":
        hold.add(`t:${ev.seat}:${ev.cell}:${ev.level}`);
        break;
      case "undo":
        for (const k of undoKeys(ev)) hold.add(k);
        break;
      case "card":
      case "spirit":
        hold.add(`mycard${ev.card}`);
        break;
      case "cube":
        hold.add(`c:${ev.seat}:${ev.cell}`);
        break;
      case "complete":
        hold.add(`done${ev.card}`);
        break;
      case "refill":
        for (const [i, tokens] of ev.spaces) tokens.forEach((_, j) => hold.add(`pile${i}-${j}`));
        break;
      case "row":
        for (const [slot] of ev.slots) hold.add(`row${slot}`);
        break;
      case "swap_card":
        hold.add(`row${ev.slot}`);
        break;
    }
  }
  return hold;
}

// What comes back when an action is taken back: the pieces that arrive are held invisible until their flight lands.
function undoKeys(ev) {
  switch (ev.what) {
    case "place":
    case "discard":
      return [`hand${ev.index}`];
    case "take":
      return ev.tokens.map((_, j) => `pile${ev.space}-${j}`);
    case "card":
    case "swap_card":
      return [`row${ev.slot}`];
    case "cube":
      return ev.reopened ? [`mycard${ev.card}`] : [];
  }
  return [];
}

function release(...keys) {
  let changed = false;
  for (const k of keys) changed = S.hold.delete(k) || changed;
  if (changed) hooks.render();
}

// ------------------------------------------------------------------ one flight
function flight(node, from, to, { dur = 600, delay = 0, arc = 0, ease = "cubic-bezier(.3,.7,.25,1)", scaleFrom = 1, fade = false, rot = 0 } = {}) {
  if (!from || !to || calm.matches) return Promise.resolve();
  node.classList.add("fly");
  node.style.left = `${from.left}px`;
  node.style.top = `${from.top}px`;
  node.style.width = `${from.width}px`;
  node.style.height = `${from.height}px`;
  fx().append(node);
  const a = mid(from), b = mid(to);
  const dx = b.x - a.x, dy = b.y - a.y;
  const k = to.width && from.width ? to.width / from.width : 1;
  const anim = node.animate(
    [
      { transform: `translate(0px, 0px) scale(${scaleFrom}) rotate(0deg)`, opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - arc}px) scale(${(scaleFrom + k) / 2 + (arc ? 0.12 : 0)}) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(${rot}deg)`, opacity: fade ? 0 : 1 },
    ],
    { duration: dur, delay, easing: ease, fill: "both" },
  );
  return anim.finished.then(
    () => node.remove(),
    () => node.remove(),
  );
}

function tokenGhost(color) {
  const el = h("div", { class: "ghost-tk" }, tokenSvg(color, 100));
  return el;
}

function ripple(rect, color = "#fff6df") {
  if (!rect || calm.matches) return;
  const r = h("div", { class: "ripple" });
  const c = mid(rect);
  r.style.left = `${c.x - 35}px`;
  r.style.top = `${c.y - 35}px`;
  r.style.borderColor = color;
  fx().append(r);
  r.animate([{ transform: "scale(0.3)", opacity: 0.9 }, { transform: "scale(1.8)", opacity: 0 }], { duration: 650, easing: "ease-out" }).finished.then(() => r.remove(), () => r.remove());
}

function sparkle(rect, n = 10) {
  if (!rect || calm.matches) return;
  const c = mid(rect);
  for (let i = 0; i < n; i++) {
    const bit = h("i", { class: "spark" });
    bit.style.left = `${c.x}px`;
    bit.style.top = `${c.y}px`;
    fx().append(bit);
    const ang = (i / n) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 40 + Math.random() * 50;
    bit.animate([{ transform: "translate(-50%,-50%) scale(1)", opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) scale(0.2)`, opacity: 0 }], { duration: 800 + Math.random() * 300, easing: "ease-out" }).finished.then(() => bit.remove(), () => bit.remove());
  }
}

function bump(el, delay = 0) {
  if (!el || calm.matches) return;
  el.animate([{ transform: "scale(1)" }, { transform: "scale(1.09)" }, { transform: "scale(1)" }], { duration: 380, delay, easing: "ease-out" });
}

const cellRect = (seat, cell) => {
  const st = S.state;
  if (viewSeat(st) === seat) return rectOf(q1(`#board .cell[data-key="c${cell}"] .hex`));
  return rectOf(q1(`.pcard[data-seat="${seat}"] .p-map`));
};
const cardRect = (seat, id) => (viewSeat(S.state) === seat ? rectOf(q1(`#mycards .acard[data-card="${id}"]`)) : rectOf(q1(`.pcard[data-seat="${seat}"]`)));
const shrink = (r, k) => (r ? { left: r.left + (r.width * (1 - k)) / 2, top: r.top + (r.height * (1 - k)) / 2, width: r.width * k, height: r.height * k } : r);

// ------------------------------------------------------------------ the events of one move, one after the other
export async function runEvents(events, rects, st, stamp) {
  let t = 0;
  const stale = () => S.anim !== stamp;
  const prev = rects;
  for (const ev of events) {
    const at = t;
    t += MS[ev.kind] || 0;
    (async () => {
      await sleep(at);
      if (stale() && ev.kind !== "game_over") return finish(ev);
      await play(ev, prev, st, stale);
    })().catch(() => finish(ev));
  }
}

// Make sure nothing stays invisible if an animation was skipped.
function finish(ev) {
  switch (ev.kind) {
    case "take":
      ev.tokens.forEach((_, j) => release(`hand${j}`));
      break;
    case "place":
      release(`t:${ev.seat}:${ev.cell}:${ev.level}`);
      break;
    case "undo":
      release(...undoKeys(ev));
      break;
    case "card":
    case "spirit":
      release(`mycard${ev.card}`);
      break;
    case "cube":
      release(`c:${ev.seat}:${ev.cell}`);
      break;
    case "complete":
      release(`done${ev.card}`);
      break;
    case "refill":
      for (const [i, tokens] of ev.spaces) tokens.forEach((_, j) => release(`pile${i}-${j}`));
      break;
    case "row":
      for (const [slot] of ev.slots) release(`row${slot}`);
      break;
    case "swap_card":
      release(`row${ev.slot}`);
      break;
  }
}

async function play(ev, rects, st, stale) {
  switch (ev.kind) {
    case "take": {
      sfx.take();
      await Promise.all(
        ev.tokens.map(async (color, j) => {
          const from = rects.piles[ev.space]?.[j];
          const to = rectOf(q1(`#hand .hand-tk[data-i="${j}"]`)) || rectOf(q1(`.pcard[data-seat="${ev.seat}"]`));
          await flight(tokenGhost(color), shrink(from, 1), shrink(to, 0.9), { dur: 560, delay: j * 90, arc: 30 });
          release(`hand${j}`);
        }),
      );
      break;
    }
    case "place": {
      const idx = rects.hand.findIndex((x) => x.color === ev.color);
      const from = rects.hand[idx]?.rect || rectOf(q1(`.pcard[data-seat="${ev.seat}"]`));
      const to = cellRect(ev.seat, ev.cell);
      await flight(tokenGhost(ev.color), from, shrink(to, 0.8), { dur: 420, arc: 40 });
      release(`t:${ev.seat}:${ev.cell}:${ev.level}`);
      sfx.place(ev.level);
      ripple(to, "rgba(255,255,255,.7)");
      break;
    }
    case "undo": {
      sfx.undo();
      switch (ev.what) {
        case "place": {
          const from = cellRect(ev.seat, ev.cell);
          const to = rectOf(q1(`#hand .hand-tk[data-i="${ev.index}"]`));
          await flight(tokenGhost(ev.color), shrink(from, 0.8), to, { dur: 340, arc: 20 });
          break;
        }
        case "discard":
          break;
        case "take":
          // the three tokens go from the hand back to their pile
          await Promise.all(
            ev.tokens.map(async (color, j) => {
              const from = rects.hand[j]?.rect;
              const to = rectOf(q1(`.pile[data-i="${ev.space}"] .tkw[data-j="${j}"]`));
              await flight(tokenGhost(color), shrink(from, 0.9), to, { dur: 380, delay: j * 70, arc: 26 });
              release(`pile${ev.space}-${j}`);
            }),
          );
          break;
        case "card":
        case "swap_card": {
          const from = ev.what === "card" ? rects.my[ev.card] || cardRect(ev.seat, ev.card) : rects.deck;
          const to = rectOf(q1(`.row-slot[data-slot="${ev.slot}"] .acard`)) || rectOf(q1(`.row-slot[data-slot="${ev.slot}"]`));
          await flight(cardEl(card(ev.card), { key: "flyu" }), from, to, { dur: 420, arc: 24 });
          break;
        }
        case "cube": {
          const from = rects.cells[ev.cell] || cellRect(ev.seat, ev.cell);
          const strip = q1(`#mycards .acard[data-card="${ev.card}"]`);
          const n = card(ev.card).kind === "animal" ? card(ev.card).points.length : 1;
          const slots = strip ? [...strip.querySelectorAll(".slot")] : [];
          const to = rectOf(slots[Math.max(0, n - ev.placed - 1)] || strip);
          const cube = h("div", { class: "ghost-cube" }, cubeSvg(60));
          if (ev.reopened) {
            const fromCard = rects.done?.[ev.card];
            if (fromCard) await flight(cardEl(card(ev.card), { key: "flyu2", placed: n }), fromCard, rectOf(strip), { dur: 380, arc: 20 });
          }
          await flight(cube, from && { left: from.left, top: from.top, width: from.width * 0.7, height: from.height * 0.7 }, to && { left: to.left, top: to.top, width: to.width * 1.3, height: to.height * 1.3 }, { dur: 420, arc: 50 });
          break;
        }
      }
      release(...undoKeys(ev));
      break;
    }
    case "card": {
      const from = rects.row[ev.slot];
      const to = cardRect(ev.seat, ev.card);
      sfx.card();
      await flight(cardEl(card(ev.card), { key: "fly" }), from, to, { dur: 560, arc: 26 });
      release(`mycard${ev.card}`);
      bump(q1(`#mycards .acard[data-card="${ev.card}"]`));
      break;
    }
    case "spirit": {
      sfx.spirit();
      release(`mycard${ev.card}`);
      const el = q1(`#mycards .acard[data-card="${ev.card}"]`);
      bump(el);
      sparkle(rectOf(el), 8);
      break;
    }
    case "cube": {
      const strip = rects.strips[ev.card];
      const n = card(ev.card).kind === "animal" ? card(ev.card).points.length : 1;
      const from = strip ? strip[Math.max(0, n - ev.placed)] : null;
      const to = cellRect(ev.seat, ev.cell);
      const src = from || rectOf(q1(`.pcard[data-seat="${ev.seat}"]`));
      const cube = h("div", { class: "ghost-cube" }, cubeSvg(60));
      await flight(cube, src && { left: src.left, top: src.top, width: src.width * 1.3, height: src.height * 1.3 }, shrink(to, 0.7), { dur: 560, arc: 70 });
      release(`c:${ev.seat}:${ev.cell}`);
      sfx.cube();
      ripple(to, "#ffd28a");
      bump(q1(`#mycards .acard[data-card="${ev.card}"]`));
      break;
    }
    case "complete": {
      const from = rects.my[ev.card] || cardRect(ev.seat, ev.card);
      const to = rectOf(q1(".done-pile .acard[data-card='" + ev.card + "']")) || rectOf(q1(".done-pile")) || rectOf(q1(`.pcard[data-seat="${ev.seat}"]`));
      sfx.complete();
      sparkle(from, 14);
      await flight(cardEl(card(ev.card), { key: "fly2", placed: card(ev.card).points?.length || 1 }), from, to, { dur: 700, arc: 40, ease: "cubic-bezier(.4,.1,.3,1)" });
      release(`done${ev.card}`);
      break;
    }
    case "refill": {
      sfx.refill();
      const from = rects.pouch;
      await Promise.all(
        ev.spaces.flatMap(([i, tokens]) =>
          tokens.map(async (color, j) => {
            const to = rectOf(q1(`.pile[data-i="${i}"] .tkw[data-j="${j}"]`));
            await flight(tokenGhost(color), from && { left: from.left, top: from.top, width: from.width * 0.9, height: from.width * 0.9 }, to, { dur: 620, delay: (i * 3 + j) * 55, arc: 50 });
            release(`pile${i}-${j}`);
          }),
        ),
      );
      break;
    }
    case "row": {
      sfx.card();
      const from = rects.deck;
      await Promise.all(
        ev.slots.map(async ([slot, id], k) => {
          const to = rectOf(q1(`.row-slot[data-slot="${slot}"] .acard`)) || rectOf(q1(`.row-slot[data-slot="${slot}"]`));
          await flight(cardEl(card(id), { key: "fly3" }), from && { left: from.left, top: from.top, width: from.width, height: from.height }, to, { dur: 560, delay: k * 120, arc: 24 });
          release(`row${slot}`);
        }),
      );
      break;
    }
    case "swap_card": {
      sfx.card();
      const to = rectOf(q1(`.row-slot[data-slot="${ev.slot}"] .acard`));
      await flight(cardEl(card(ev.card), { key: "fly4" }), rects.deck, to, { dur: 520 });
      release(`row${ev.slot}`);
      break;
    }
    case "solo_discard": {
      sfx.discard();
      for (const pile of rects.piles) for (const r of pile) if (r) flight(tokenGhost("gray"), r, shrink(rects.pouch || r, 0.5), { dur: 480, fade: true });
      break;
    }
    case "final": {
      sfx.final();
      smallBanner(`Final round: ${st.seats[ev.seat]?.name || "someone"} ended the game`);
      break;
    }
  }
}

export function smallBanner(text) {
  if (calm.matches) return;
  const el = h("div", { class: "banner small" }, text);
  fx().append(el);
  el.animate([{ transform: "translate(-50%, 10px)", opacity: 0 }, { transform: "translate(-50%, 0)", opacity: 1, offset: 0.15 }, { transform: "translate(-50%, 0)", opacity: 1, offset: 0.8 }, { transform: "translate(-50%, -10px)", opacity: 0 }], { duration: 2400 }).finished.then(() => el.remove(), () => el.remove());
}

export function yourTurnBanner() {
  if (calm.matches) return;
  const el = h("div", { class: "banner" }, "Your turn");
  fx().append(el);
  el.animate([{ transform: "translate(-50%, 16px) scale(0.9)", opacity: 0 }, { transform: "translate(-50%, 0) scale(1)", opacity: 1, offset: 0.2 }, { transform: "translate(-50%, 0) scale(1)", opacity: 1, offset: 0.7 }, { transform: "translate(-50%, -14px) scale(1)", opacity: 0 }], { duration: 1500 }).finished.then(() => el.remove(), () => el.remove());
}

// The first deal: tokens drop onto the central board and the cards slide out of the pile.
export function dealIn() {
  if (calm.matches) return;
  sfx.deal();
  const market = $("#market");
  if (!market) return;
  market.classList.add("dealing");
  let n = 0;
  for (const el of market.querySelectorAll(".tkw")) el.style.setProperty("--n", String(n++));
  n = 0;
  for (const el of market.querySelectorAll(".row-slot")) el.style.setProperty("--n", String(n++));
  for (const el of document.querySelectorAll(".stage .board-wrap")) el.classList.add("dealing");
  setTimeout(() => {
    market.classList.remove("dealing");
    for (const el of document.querySelectorAll(".stage .board-wrap")) el.classList.remove("dealing");
  }, 2300);
}

export { eventMs };
