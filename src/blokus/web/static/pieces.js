// Pieces: turning and flipping shapes, and drawing a block (one square of a piece) in SVG.
// A shape is a list of [x, y] squares; pieces are always shown in cell units (1 square = 1 unit).

import { s } from "/static/shared/dom.js";
import { S } from "./state.js";

export const KEYS = ["blue", "yellow", "red", "green"];

export function normalize(cells) {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

export const bounds = (cells) => ({ w: Math.max(...cells.map((c) => c[0])) + 1, h: Math.max(...cells.map((c) => c[1])) + 1 });
export const turnCw = (cells) => normalize(cells.map(([x, y]) => [-y, x]));
export const flipX = (cells) => normalize(cells.map(([x, y]) => [-x, y]));
export const piece = (id) => S.config.pieces[id];

// One block: a coloured square with a lighter top and a soft highlight (all drawn from CSS variables, see .blk).
export function block(x, y, extra = {}) {
  return s(
    "g",
    { class: "blk", transform: `translate(${x} ${y})`, ...extra },
    s(
      "g",
      { class: "bk-in" },
      s("rect", { class: "bk-base", x: 0.02, y: 0.02, width: 0.96, height: 0.96, rx: 0.14 }),
      s("rect", { class: "bk-top", x: 0.09, y: 0.07, width: 0.82, height: 0.8, rx: 0.1 }),
      s("rect", { class: "bk-shine", x: 0.17, y: 0.14, width: 0.4, height: 0.12, rx: 0.06 }),
    ),
  );
}

// A piece as a small picture (tray, rules, lobby): `cell` is the size of one square in pixels.
export function pieceSvg(cells, color, { cell = 12, box = 0, cls = "" } = {}) {
  const b = bounds(cells);
  const w = box ? Math.max(box, b.w) : b.w;
  const h = box ? Math.max(box, b.h) : b.h;
  const ox = (w - b.w) / 2;
  const oy = (h - b.h) / 2;
  return s(
    "svg",
    { class: `pc-svg c${color} ${cls}`, viewBox: `0 0 ${w} ${h}`, width: w * cell, height: h * cell, "aria-hidden": "true" },
    cells.map(([x, y]) => block(x + ox, y + oy)),
  );
}
