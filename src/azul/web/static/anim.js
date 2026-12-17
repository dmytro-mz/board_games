// Animations. A state that comes with events is rendered first (so the page is always right); the tiles that have
// just arrived are held invisible (`S.hold`) while a copy of each flies in from where it was, and are released when
// it lands. Everything here ends: an idle table draws no frames.
//
// The game moves through its phases one snapshot at a time (a pick; the wall-tiling of all players; the floors; the
// refill), so each snapshot has only a few kinds of event. The durations add up to `eventMs` in state.js, which the
// server's bots wait for.

import { h } from "/static/shared/dom.js";
import { sfx } from "./sound.js";
import { tile } from "./tiles.js";
import { calm, eventMs, hooks, S, TILE_ROW_MS } from "./state.js";

const fx = () => document.getElementById("fx");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mid = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const plain = (r) => ({ left: r.left, top: r.top, width: r.width, height: r.height });
const liveRect = (key) => {
  const el = document.querySelector(`[data-slot="${CSS.escape(key)}"]`) || (key === "bag" || key === "lid" ? document.getElementById(key) : null);
  return el ? plain(el.getBoundingClientRect()) : null;
};
const shrink = (r, k) => (r ? { left: r.left + (r.width * (1 - k)) / 2, top: r.top + (r.height * (1 - k)) / 2, width: r.width * k, height: r.height * k } : r);

// ------------------------------------------------------------------ what things looked like before the new state
export function captureRects() {
  const rects = new Map();
  for (const el of document.querySelectorAll("[data-slot]")) rects.set(el.dataset.slot, plain(el.getBoundingClientRect()));
  for (const id of ["bag", "lid"]) {
    const el = document.getElementById(id);
    if (el) rects.set(id, plain(el.getBoundingClientRect()));
  }
  return rects;
}

// Which tiles of the new state arrive by flying: they stay invisible until their flight lands.
export function holdsFor(events, prev, st) {
  const hold = new Set();
  const g = st.game;
  const pg = prev?.game;
  for (const ev of events) {
    switch (ev.kind) {
      case "take": {
        if (ev.line !== "floor" && ev.placed) {
          const cap = ev.line + 1;
          const now = g.players[ev.seat].lines[ev.line][1];
          for (let k = 0; k < ev.placed; k++) hold.add(`l:${ev.seat}:${ev.line}:${cap - now + k}`);
        }
        for (const i of ev.floor_slots) hold.add(`f:${ev.seat}:${i}`);
        for (const [c, n] of ev.to_center) for (let k = 0; k < n; k++) hold.add(`cen:${c}:${(pg?.center[c] ?? 0) + k}`);
        break;
      }
      case "tile":
        hold.add(`w:${ev.seat}:${ev.row}:${ev.col}`);
        break;
      case "refill":
        ev.factories.forEach((f, i) => f.forEach((_, j) => hold.add(`fac:${i}:${j}`)));
        hold.add("marker");
        break;
    }
  }
  return hold;
}

export function holdsForDeal(st) {
  const hold = new Set(["marker"]);
  st.game.factories.forEach((f, i) => f.forEach((_, j) => hold.add(`fac:${i}:${j}`)));
  return hold;
}

function release(...keys) {
  let changed = false;
  for (const k of keys) changed = S.hold.delete(k) || changed;
  if (changed) hooks.render();
}

// ------------------------------------------------------------------ one flight
function flight(node, from, to, { dur = 600, delay = 0, arc = 0, ease = "cubic-bezier(.3,.7,.25,1)", fade = false, spin = 0 } = {}) {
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
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - arc}px) scale(${(1 + k) / 2 + (arc ? 0.1 : 0)}) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(${spin}deg)`, opacity: fade ? 0 : 1 },
    ],
    { duration: dur, delay, easing: ease, fill: "both" },
  );
  return anim.finished.then(
    () => node.remove(),
    () => node.remove(),
  );
}

const ghost = (color) => h("div", { class: "ghost-tile" }, tile(color));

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

function flash(el, delay = 0) {
  if (!el || calm.matches) return;
  el.animate([{ transform: "scale(1)", filter: "brightness(1)" }, { transform: "scale(1.16)", filter: "brightness(1.4)", offset: 0.4 }, { transform: "scale(1)", filter: "brightness(1)" }], { duration: 520, delay, easing: "ease-out" });
}

function bump(el) {
  if (!el || calm.matches) return;
  el.animate([{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 420, easing: "ease-out" });
}

// ------------------------------------------------------------------ the events of one snapshot, one after the other
export function runEvents(events, rects, prev, st, stamp) {
  const stale = () => S.anim !== stamp;
  let t = 0;
  const tilingEvents = events.filter((e) => e.kind === "tile" || e.kind === "lost");
  let groupAt = null; // the wall-tiling of all players starts together
  for (const ev of events) {
    let at;
    if (ev.kind === "tile" || ev.kind === "lost") {
      if (groupAt === null) {
        groupAt = t;
        t += eventMs(tilingEvents);
      }
      at = groupAt;
    } else {
      at = t;
      t += eventMs([ev]);
    }
    (async () => {
      await sleep(at);
      if (stale()) return finish(ev);
      await play(ev, rects, prev, st);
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
  switch (ev.kind) {
    case "take":
      S.hold.clear();
      hooks.render();
      break;
    case "tile":
      release(`w:${ev.seat}:${ev.row}:${ev.col}`);
      break;
    case "refill":
      S.hold.clear();
      hooks.render();
      break;
  }
}

async function play(ev, rects, prev, st) {
  const g = st.game;
  const pg = prev?.game;
  switch (ev.kind) {
    case "take": {
      sfx.take(ev.count);
      const src = ev.source;
      const color = ev.color;
      let from = [];
      if (src === "center") for (let k = 0; k < (pg?.center[color] ?? 0); k++) from.push(rects.get(`cen:${color}:${k}`));
      else (pg?.factories[src] || []).forEach((c, j) => c === color && from.push(rects.get(`fac:${src}:${j}`)));
      // where the picked tiles go: the line, then the floor, then the lid
      const dests = [];
      if (ev.line !== "floor") {
        const cap = ev.line + 1;
        const now = g.players[ev.seat].lines[ev.line][1];
        for (let k = 0; k < ev.placed; k++) dests.push({ key: `l:${ev.seat}:${ev.line}:${cap - now + k}`, snd: sfx.place });
      }
      const floorSlots = ev.marker ? ev.floor_slots.slice(1) : ev.floor_slots;
      if (ev.marker && ev.floor_slots.length) {
        const mk = ev.floor_slots[0];
        flight(ghost(5), rects.get("marker"), liveRect(`f:${ev.seat}:${mk}`), { dur: 650, arc: 30, spin: -12 }).then(() => release(`f:${ev.seat}:${mk}`));
      }
      for (const i of floorSlots) dests.push({ key: `f:${ev.seat}:${i}`, snd: sfx.floor });
      for (let k = 0; k < ev.lid; k++) dests.push({ key: "lid", lid: true });
      const jobs = from.map(async (r, k) => {
        const d = dests[k];
        if (!d) return;
        const to = liveRect(d.key);
        await flight(ghost(color), r, d.lid ? shrink(to, 0.6) : to, { dur: 640, delay: k * 70, arc: 36, fade: !!d.lid, spin: (k % 2 ? 1 : -1) * 8 });
        if (!d.lid) release(d.key);
        d.snd?.();
      });
      // the other tiles of a factory slide to the centre
      if (src !== "center") {
        let shift = 0;
        for (const [c, n] of ev.to_center) {
          const old = pg?.center[c] ?? 0;
          const idx = [];
          (pg?.factories[src] || []).forEach((cc, j) => cc === c && idx.push(j));
          idx.forEach((j, k) => {
            const key = `cen:${c}:${old + k}`;
            jobs.push(
              flight(ghost(c), rects.get(`fac:${src}:${j}`), liveRect(key), { dur: 700, delay: 180 + (shift++) * 60, arc: 22, spin: 10 }).then(() => release(key)),
            );
          });
        }
      }
      await Promise.all(jobs);
      break;
    }
    case "tile": {
      const delay = ev.row * TILE_ROW_MS;
      const key = `w:${ev.seat}:${ev.row}:${ev.col}`;
      const to = liveRect(key);
      const from = rects.get(`l:${ev.seat}:${ev.row}:${ev.row}`);
      // the other tiles of the line go to the lid
      for (let j = 0; j < ev.row; j++) flight(ghost(ev.color), rects.get(`l:${ev.seat}:${ev.row}:${j}`), shrink(rects.get("lid"), 0.6), { dur: 600, delay: delay + 120, fade: true, arc: 16 });
      await flight(ghost(ev.color), from, to, { dur: 560, delay, arc: 22, ease: "cubic-bezier(.4,.1,.3,1)" });
      release(key);
      sfx.lay(ev.points);
      popup(to, `+${ev.points}`, "gain");
      bump(document.querySelector(`[data-slot="score:${ev.seat}"]`));
      break;
    }
    case "lost": {
      const delay = ev.row * TILE_ROW_MS;
      for (let j = 0; j <= ev.row; j++) flight(ghost(ev.color), rects.get(`l:${ev.seat}:${ev.row}:${j}`), shrink(rects.get("lid"), 0.6), { dur: 600, delay, fade: true });
      await sleep(delay + 600);
      break;
    }
    case "floor": {
      if (!ev.tiles.length) break;
      sfx.floor();
      const jobs = ev.tiles.map((t, i) => {
        const from = rects.get(`f:${ev.seat}:${i}`);
        const to = t === 5 ? liveRect(`badge:${ev.seat}`) || shrink(rects.get("lid"), 0.6) : shrink(rects.get("lid"), 0.6);
        return flight(ghost(t), from, to, { dur: 650, delay: i * 55, fade: t !== 5, arc: 14 });
      });
      if (ev.penalty) popup(rects.get(`f:${ev.seat}:0`), `${ev.penalty}`, "loss");
      bump(document.querySelector(`[data-slot="score:${ev.seat}"]`));
      await Promise.all(jobs);
      break;
    }
    case "refill": {
      sfx.refill();
      const bag = rects.get("bag");
      const from = bag && { left: bag.left + bag.width * 0.25, top: bag.top + bag.height * 0.1, width: bag.width * 0.5, height: bag.width * 0.5 };
      const jobs = [];
      let n = 0;
      ev.factories.forEach((f, i) =>
        f.forEach((c, j) => {
          const key = `fac:${i}:${j}`;
          jobs.push(flight(ghost(c), from, liveRect(key), { dur: 700, delay: n++ * 38, arc: 50, spin: (n % 2 ? 1 : -1) * 20 }).then(() => release(key)));
        }),
      );
      const badge = rects.get(`badge:${ev.starter}`);
      if (badge) jobs.push(flight(ghost(5), badge, liveRect("marker"), { dur: 700, delay: n * 38 * 0.5, arc: 30 }).then(() => release("marker")));
      else release("marker");
      await Promise.all(jobs);
      break;
    }
    case "bonus": {
      if (!ev.points) break;
      const seat = ev.seat;
      let at = 0;
      const cell = (r, c) => document.querySelector(`[data-slot="w:${seat}:${r}:${c}"]`);
      const groups = [];
      if (ev.rows.length) groups.push({ cells: ev.rows.flatMap((r) => [0, 1, 2, 3, 4].map((c) => cell(r, c))), text: `+${ev.rows.length * S.config.scoring.row}`, n: ev.rows.length });
      if (ev.cols.length) groups.push({ cells: ev.cols.flatMap((c) => [0, 1, 2, 3, 4].map((r) => cell(r, c))), text: `+${ev.cols.length * S.config.scoring.col}`, n: ev.cols.length });
      if (ev.colors.length) groups.push({ cells: ev.colors.flatMap((k) => [...document.querySelectorAll(`.board[data-seat="${seat}"] .wall .cell .tc${k}`)].map((el) => el.parentElement)), text: `+${ev.colors.length * S.config.scoring.color}`, n: ev.colors.length });
      for (const grp of groups) {
        await sleep(at);
        sfx.bonus();
        grp.cells.filter(Boolean).forEach((el, i) => flash(el, (i % 5) * 50));
        const first = grp.cells.find(Boolean);
        if (first) popup(first.getBoundingClientRect(), grp.text, "bonus");
        at = 500;
      }
      bump(document.querySelector(`[data-slot="score:${seat}"]`));
      break;
    }
  }
}

// The first deal: the tiles fly out of the bag to the factories.
export function dealIn(st, stamp) {
  if (calm.matches) return;
  sfx.refill();
  const bag = liveRect("bag");
  const from = bag && { left: bag.left + bag.width * 0.25, top: bag.top + bag.height * 0.1, width: bag.width * 0.5, height: bag.width * 0.5 };
  let n = 0;
  st.game.factories.forEach((f, i) =>
    f.forEach((c, j) => {
      const key = `fac:${i}:${j}`;
      flight(ghost(c), from, liveRect(key), { dur: 700, delay: n++ * 28, arc: 50, spin: (n % 2 ? 1 : -1) * 20 }).then(() => release(key));
    }),
  );
  const mk = liveRect("marker");
  flight(ghost(5), from, mk, { dur: 700, delay: n * 28, arc: 30 }).then(() => release("marker"));
  setTimeout(() => {
    if (S.anim === stamp && S.hold.size) {
      S.hold.clear();
      hooks.render();
    }
  }, 700 + n * 28 + 400);
}

export function yourTurnBanner() {
  if (calm.matches) return;
  const el = h("div", { class: "banner" }, "Your turn");
  fx().append(el);
  el.animate([{ transform: "translate(-50%, 16px) scale(0.9)", opacity: 0 }, { transform: "translate(-50%, 0) scale(1)", opacity: 1, offset: 0.2 }, { transform: "translate(-50%, 0) scale(1)", opacity: 1, offset: 0.7 }, { transform: "translate(-50%, -14px) scale(1)", opacity: 0 }], { duration: 1500 }).finished.then(
    () => el.remove(),
    () => el.remove(),
  );
}

