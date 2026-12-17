// A player's board: pattern lines (the staircase), the wall, the floor line and the score.

import { h } from "/static/shared/dom.js";
import { tile } from "./tiles.js";
import { act, hooks, S, viewSeat } from "./state.js";
import { sfx } from "./sound.js";

const held = (key) => S.hold.has(key);

// ------------------------------------------------------------------ what the player may do with the tiles in hand
export const picked = (st) => {
  const g = st.game;
  const sel = S.ui.sel;
  if (!sel || !g?.me?.my_turn || !g.me.legal) return null;
  const lines = g.me.legal[sel.src]?.[sel.color];
  return lines ? { ...sel, lines } : null;
};

export function place(line) {
  const st = S.state;
  const p = picked(st);
  if (!p) return;
  S.ui.sel = null;
  act({ type: "take", source: p.src === "center" ? "center" : Number(p.src), color: p.color, line });
}

export function chooseCol(col) {
  S.ui.sel = null;
  act({ type: "wall", col });
}

// What would happen to the tiles in hand on this line: how many fit, how many spill to the floor.
function lineInfo(g, seat, line, color, count) {
  const ln = g.players[seat].lines[line];
  const room = line + 1 - ln[1];
  const placed = Math.min(count, room);
  return { room, placed, spill: count - placed };
}

function lineEl(st, seat, i, mine, hand) {
  const g = st.game;
  const ln = g.players[seat].lines[i];
  const cap = i + 1;
  const legal = mine && hand && hand.lines.includes(i);
  const filled = ln[1];
  let preview = null;
  if (legal) {
    const count = hand.src === "center" ? g.center[hand.color] : g.factories[Number(hand.src)].filter((c) => c === hand.color).length;
    preview = lineInfo(g, seat, i, hand.color, count);
  }
  const slots = [];
  for (let j = 0; j < cap; j++) {
    const key = `l:${seat}:${i}:${j}`;
    const isFilled = j >= cap - filled;
    const emptyIndex = cap - filled - 1 - j; // 0 for the empty slot next to the tiles
    const pv = preview && !isFilled && emptyIndex < preview.placed;
    slots.push(
      h(
        "div",
        { class: `slot${isFilled ? " full" : ""}${legal && !isFilled ? " open" : ""}`, "data-key": key, "data-slot": key },
        isFilled ? tile(ln[0], held(key) ? "hold" : "") : null,
        pv ? h("span", { class: "pv" }, tile(hand.color)) : null,
      ),
    );
  }
  const title = legal ? `Line ${cap}: ${preview.placed} here${preview.spill ? `, ${preview.spill} to the floor` : ""}` : "";
  return h(
    "div",
    { class: `pl${legal ? " can" : ""}${filled === cap ? " done" : ""}`, "data-key": `pl${i}`, "data-line": i, title, onclick: legal ? () => place(i) : null },
    slots,
  );
}

function wallEl(st, seat, mine) {
  const g = st.game;
  const wall = g.players[seat].wall;
  const choice = mine ? g.me?.choice : null;
  const cells = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const key = `w:${seat}:${r}:${c}`;
      const t = wall[r][c];
      const can = choice && choice.row === r && choice.cols.includes(c);
      const printed = S.config.wall[r]?.[c];
      let inner = null;
      if (t >= 0) inner = tile(t, held(key) ? "hold" : "");
      else if (can) inner = h("span", { class: "pv" }, tile(choice.color));
      else if (!g.free_wall) inner = tile(printed, "pale");
      cells.push(h("div", { class: `cell${t >= 0 ? " full" : ""}${can ? " can" : ""}${g.free_wall && t < 0 ? " plain" : ""}`, "data-key": key, "data-slot": key, onclick: can ? () => chooseCol(c) : null }, inner));
    }
  }
  return h("div", { class: `wall${g.free_wall ? " free" : ""}`, "data-key": "wall" }, cells);
}

function floorEl(st, seat, mine, hand) {
  const g = st.game;
  const floor = g.players[seat].floor;
  const legal = mine && !!hand;
  const slots = S.config.floor.map((pen, i) => {
    const key = `f:${seat}:${i}`;
    const t = floor[i];
    return h("div", { class: `flr${t != null ? " full" : ""}`, "data-key": key, "data-slot": key }, h("i", { class: "pen" }, pen), t != null ? tile(t, held(key) ? "hold" : "") : null);
  });
  return h("div", { class: `floor${legal ? " can" : ""}`, "data-key": "floor", title: legal ? "Drop the tiles on the floor" : "", onclick: legal ? () => place("floor") : null }, slots);
}

export function boardEl(st, seat, { big = false } = {}) {
  const g = st.game;
  const p = g.players[seat];
  const seatInfo = st.seats[seat];
  const mine = seat === st.you.seat && seat === viewSeat(st);
  const hand = mine ? picked(st) : null;
  const on = g.phase === "offer" && g.current === seat;
  const over = g.phase === "over";
  const win = over && g.result?.winners.includes(seat);
  const marker = g.next_start === seat && g.phase !== "over";
  const waiting = !!g.pending?.[seat];
  const lines = h("div", { class: "lines", "data-key": "lines" }, [0, 1, 2, 3, 4].map((i) => lineEl(st, seat, i, mine, hand)));
  return h(
    "div",
    { class: `board s${seat}${big ? " big" : ""}${on ? " on" : ""}${win ? " win" : ""}${mine ? " mine" : ""}`, "data-key": `b${seat}`, "data-seat": seat },
    h(
      "div",
      { class: "b-head" },
      h("span", { class: `avatar s${seat}${seatInfo.bot ? "" : seatInfo.connected ? " online" : " offline"}` }, seatInfo.bot ? "🤖" : (seatInfo.name || "?").trim().charAt(0).toUpperCase()),
      h("span", { class: "b-name" }, seatInfo.name, on ? h("small", {}, " · on turn") : waiting ? h("small", {}, " · choosing a space") : null),
      marker ? h("span", { class: "badge-marker", "data-slot": `badge:${seat}`, title: "Starts the next round" }, tile(5)) : null,
      h("span", { class: "b-score", title: "Points", "data-slot": `score:${seat}` }, win ? "👑 " : "", p.score),
    ),
    h("div", { class: "b-body", "data-key": "body" }, lines, wallEl(st, seat, mine)),
    floorEl(st, seat, mine, hand),
  );
}

export function selectTiles(src, color) {
  const st = S.state;
  const legal = st?.game?.me?.legal?.[src]?.[color];
  if (!legal) return;
  const same = S.ui.sel && S.ui.sel.src === src && S.ui.sel.color === color;
  S.ui.sel = same ? null : { src, color };
  S.ui.view = st.you.seat; // the board where the tiles will go
  (same ? sfx.deselect : sfx.select)();
  hooks.render();
}
