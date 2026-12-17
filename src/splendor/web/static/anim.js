// Animations. A state that comes with events is rendered first (so the page is always right); the cards and nobles that
// have just arrived somewhere are held invisible (`S.hold`) while a copy of each flies in from where it was, and are
// released when it lands. Tokens only fly: their counts are right from the start. Everything here ends: an idle table
// draws no frames. The durations add up to `eventMs` in state.js, which the server's bots wait for.

import { h } from "/static/shared/dom.js";
import { backEl, cardEl, nobleEl } from "./cards.js";
import { sfx } from "./sound.js";
import { chip } from "./sprite.js";
import { calm, eventMs, EVENT_MS, hooks, S } from "./state.js";

const fx = () => document.getElementById("fx");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mid = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const plain = (r) => ({ left: r.left, top: r.top, width: r.width, height: r.height });
const liveRect = (key) => {
  const el = document.querySelector(`[data-slot="${CSS.escape(key)}"]`);
  return el ? plain(el.getBoundingClientRect()) : null;
};

// ------------------------------------------------------------------ what things looked like before the new state
export function captureRects() {
  const rects = new Map();
  for (const el of document.querySelectorAll("[data-slot]")) rects.set(el.dataset.slot, plain(el.getBoundingClientRect()));
  return rects;
}

// Which pieces of the new state arrive by flying: they stay invisible until their flight lands.
export function holdsFor(events, prev, st) {
  const hold = new Set();
  const g = st.game;
  for (const ev of events) {
    switch (ev.kind) {
      case "buy":
        hold.add(`card:${ev.card}`);
        break;
      case "reserve":
        hold.add(ev.card != null ? `card:${ev.card}` : `rsv:${ev.seat}:${g.players[ev.seat].reserved.length - 1}`);
        break;
      case "refill":
        hold.add(`card:${ev.card}`);
        break;
      case "noble":
        hold.add(`noble:${ev.noble}`);
        break;
    }
  }
  return hold;
}

function release(...keys) {
  let changed = false;
  for (const k of keys) changed = S.hold.delete(k) || changed;
  if (changed) hooks.render();
}

// ------------------------------------------------------------------ one flight
function flight(node, from, to, { dur = 650, delay = 0, arc = 0, ease = "cubic-bezier(.3,.7,.25,1)", spin = 0 } = {}) {
  if (!from || !to || calm.matches) return Promise.resolve();
  node.classList.add("fly");
  node.style.left = `${from.left}px`;
  node.style.top = `${from.top}px`;
  node.style.width = `${from.width}px`;
  node.style.height = `${from.height}px`;
  fx().append(node);
  const a = mid(from);
  const b = mid(to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const k = to.width && from.width ? to.width / from.width : 1;
  const anim = node.animate(
    [
      { transform: "translate(0px, 0px) scale(1) rotate(0deg)", opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - arc}px) scale(${(1 + k) / 2 + (arc ? 0.08 : 0)}) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(${spin}deg)`, opacity: 1 },
    ],
    { duration: dur, delay, easing: ease, fill: "both" },
  );
  return anim.finished.then(
    () => node.remove(),
    () => node.remove(),
  );
}

const ghostChip = (c) => h("div", { class: "ghost-chip" }, chip(c));

function bump(el) {
  if (!el || calm.matches) return;
  el.animate([{ transform: "scale(1)" }, { transform: "scale(1.2)" }, { transform: "scale(1)" }], { duration: 420, easing: "ease-out" });
}

function popup(rect, text, cls = "") {
  if (!rect || calm.matches) return;
  const c = mid(rect);
  const el = h("div", { class: `pop ${cls}` }, text);
  el.style.left = `${c.x}px`;
  el.style.top = `${c.y}px`;
  fx().append(el);
  el.animate([{ transform: "translate(-50%,-40%) scale(0.6)", opacity: 0 }, { transform: "translate(-50%,-110%) scale(1.15)", opacity: 1, offset: 0.25 }, { transform: "translate(-50%,-190%) scale(1)", opacity: 0 }], { duration: 1300, easing: "ease-out" }).finished.then(
    () => el.remove(),
    () => el.remove(),
  );
}

export function banner(text) {
  if (calm.matches) return;
  const el = h("div", { class: "banner" }, text);
  fx().append(el);
  el.animate([{ transform: "translate(-50%,-20px) scale(0.8)", opacity: 0 }, { transform: "translate(-50%,0) scale(1)", opacity: 1, offset: 0.2 }, { transform: "translate(-50%,0) scale(1)", opacity: 1, offset: 0.75 }, { transform: "translate(-50%,-12px) scale(1)", opacity: 0 }], { duration: 1600, easing: "ease-out" }).finished.then(
    () => el.remove(),
    () => el.remove(),
  );
}

// ------------------------------------------------------------------ the events of one snapshot, one after the other
export function runEvents(events, rects, prev, st, stamp) {
  const stale = () => S.anim !== stamp;
  let t = 0;
  for (const ev of events) {
    const at = t;
    t += eventMs([ev]);
    (async () => {
      await sleep(at);
      if (stale()) return finish(ev);
      await play(ev, rects, st);
    })().catch(() => finish(ev));
  }
  // Safety: whatever happens, nothing stays invisible.
  setTimeout(() => {
    if (S.anim === stamp && S.hold.size) {
      S.hold.clear();
      hooks.render();
    }
  }, t + 400);
}

function finish(ev) {
  if (ev.kind === "buy" || ev.kind === "refill" || ev.kind === "reserve" || ev.kind === "noble") {
    S.hold.clear();
    hooks.render();
  }
}

// tokens fly one by one, a little apart
function flyChips(tokens, fromKey, toKey, rects, { rev = false } = {}) {
  let i = 0;
  for (let c = 0; c < 6; c++) {
    for (let k = 0; k < tokens[c]; k++) {
      const from = rev ? rects.get(fromKey(c)) : rects.get(fromKey(c));
      const to = liveRect(toKey(c));
      if (from && to) flight(ghostChip(c), { ...from, left: from.left + from.width * 0.2, top: from.top + from.height * 0.2, width: from.width * 0.6, height: from.width * 0.6 }, { ...to, left: to.left + to.width * 0.15, top: to.top + to.height * 0.1, width: to.width * 0.7, height: to.width * 0.7 }, { dur: 520, delay: i * 80, arc: 24 }).then(() => bump(document.querySelector(`[data-slot="${CSS.escape(toKey(c))}"]`)));
      i++;
    }
  }
  return i;
}

async function play(ev, rects, st) {
  const g = st.game;
  switch (ev.kind) {
    case "take": {
      sfx.take(ev.tokens.reduce((a, b) => a + b, 0));
      flyChips(ev.tokens, (c) => `bank:${c}`, (c) => `tok:${ev.seat}:${c}`, rects);
      break;
    }
    case "return": {
      sfx.give();
      flyChips(ev.tokens, (c) => `tok:${ev.seat}:${c}`, (c) => `bank:${c}`, rects);
      break;
    }
    case "reserve": {
      sfx.reserve();
      const key = ev.card != null ? `card:${ev.card}` : `rsv:${ev.seat}:${g.players[ev.seat].reserved.length - 1}`;
      const from = ev.from === "deck" ? rects.get(`deck:${ev.level}`) : rects.get(`card:${ev.card}`);
      const node = ev.card != null ? cardEl(ev.card) : backEl(ev.level);
      flight(node, from, liveRect(key), { dur: 700, arc: 30, spin: -4 }).then(() => (release(key), bump(document.querySelector(`[data-slot="${CSS.escape(key)}"]`))));
      if (ev.gold) flyChips([0, 0, 0, 0, 0, 1], () => "bank:5", () => `tok:${ev.seat}:5`, rects);
      break;
    }
    case "buy": {
      sfx.buy();
      const key = `card:${ev.card}`;
      const from = rects.get(key) || rects.get(`rsv:${ev.seat}:${ev.index ?? 0}`);
      flight(cardEl(ev.card), from, liveRect(key), { dur: 780, arc: 36, spin: 3 }).then(() => (release(key), bump(document.querySelector(`[data-slot="${CSS.escape(key)}"]`))));
      flyChips(ev.paid, (c) => `tok:${ev.seat}:${c}`, (c) => `bank:${c}`, rects);
      const spec = S.config.cards[ev.card];
      if (spec.points) setTimeout(() => popup(liveRect(`score:${ev.seat}`), `+${spec.points}`, "gain"), 760);
      break;
    }
    case "refill": {
      sfx.deal();
      const key = `card:${ev.card}`;
      flight(cardEl(ev.card), liveRect(`deck:${ev.level}`), liveRect(key), { dur: 480, arc: 10 }).then(() => release(key));
      break;
    }
    case "noble": {
      sfx.noble();
      const key = `noble:${ev.noble}`;
      flight(nobleEl(ev.noble), rects.get(key), liveRect(key), { dur: 900, arc: 40, spin: 4 }).then(() => (release(key), popup(liveRect(`score:${ev.seat}`), `+${S.config.noble_points}`, "bonus")));
      break;
    }
    case "final":
      sfx.bell();
      banner("🏁 Last round!");
      break;
  }
  await sleep(0);
}

// The cards of a new game are dealt from their decks one after the other.
export function dealIn(stamp) {
  if (calm.matches) return;
  const cards = [...document.querySelectorAll(".mslot .card, .nobles .noble")];
  cards.forEach((el, i) => {
    if (S.anim !== stamp) return;
    el.animate([{ transform: "translateY(-26px) scale(0.7)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, delay: i * 55, easing: "cubic-bezier(.3,1.2,.5,1)", fill: "backwards" });
  });
  sfx.deal();
}

export { EVENT_MS };
