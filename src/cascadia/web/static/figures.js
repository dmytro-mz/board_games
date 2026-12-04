// The little pictures on the scoring cards: hex formations with the points next to them. The boards come from the
// server (game/figures.py, checked against the real scorer); this file only draws them.

import { h, s } from "/static/shared/dom.js";
import { ANIMAL_DARK } from "./art.js";
import { R, SQ3, hexPoints, hexXY } from "./board.js";

const f = (n) => Math.round(n * 10) / 10;
const SIGHT = ANIMAL_DARK.hawk;

// The hexes a line of sight runs over, between its two ends.
function between([q1, r1, q2, r2]) {
  const n = Math.max(Math.abs(q2 - q1), Math.abs(r2 - r1));
  return Array.from({ length: n - 1 }, (_, i) => [q1 + ((q2 - q1) / n) * (i + 1), r1 + ((r2 - r1) / n) * (i + 1)]);
}

// One picture as an SVG, drawn at `k` pixels per world unit (a hex is 200 units across its corners).
export function boardSvg(item, animal, k = 0.15) {
  const cells = item.cells.map(([q, r, a, mark]) => ({ q, r, animal: a || animal, mark }));
  const taken = new Set(cells.map((c) => `${c.q},${c.r}`));
  const empty = new Map();
  for (const [q, r] of [...(item.ghosts || []), ...(item.links || []).flatMap(between)]) if (!taken.has(`${q},${r}`)) empty.set(`${q},${r}`, [q, r]);

  const all = [...cells.map((c) => [c.q, c.r]), ...empty.values()].map(([q, r]) => hexXY(q, r));
  const pad = 7;
  const x0 = Math.min(...all.map((p) => p.x)) - (R * SQ3) / 2 - pad;
  const x1 = Math.max(...all.map((p) => p.x)) + (R * SQ3) / 2 + pad;
  const y0 = Math.min(...all.map((p) => p.y)) - R - pad;
  const y1 = Math.max(...all.map((p) => p.y)) + R + pad + 4;

  const ground = [];
  for (const [q, r] of empty.values()) {
    const { x, y } = hexXY(q, r);
    ground.push(s("polygon", { points: hexPoints(x, y, R - 6), fill: "none", stroke: "#8a7a52", "stroke-opacity": 0.55, "stroke-width": 5, "stroke-dasharray": "13 11", "stroke-linejoin": "round" }));
  }
  const tiles = [];
  const tokens = [];
  const badges = [];
  for (const c of cells) {
    const { x, y } = hexXY(c.q, c.r);
    tiles.push(s("polygon", { points: hexPoints(x, y, R - 3), fill: "#e7d9ae", stroke: "#a6955f", "stroke-width": 5, "stroke-linejoin": "round", opacity: c.mark === "no" ? 0.5 : 1 }));
    const tok = s("g", { transform: `translate(${f(x)} ${f(y)})`, opacity: c.mark === "no" ? 0.42 : 1 }, s("use", { href: `#tok-${c.animal}`, x: -56, y: -56, width: 112, height: 112 }));
    if (c.mark === "ok") tok.append(s("circle", { r: 59, fill: "none", stroke: "#2f9a62", "stroke-width": 8 }));
    tokens.push(tok);
    if (c.mark === "no") {
      badges.push(
        s("g", { transform: `translate(${f(x + 50)} ${f(y - 46)})` }, s("circle", { r: 20, fill: "#b23a30", stroke: "#fff7e0", "stroke-width": 4 }), s("path", { d: "M-8 -8 L8 8 M8 -8 L-8 8", stroke: "#fff", "stroke-width": 6, "stroke-linecap": "round" })),
      );
    }
  }
  const links = (item.links || []).map(([q1, r1, q2, r2]) => {
    const a = hexXY(q1, r1);
    const b = hexXY(q2, r2);
    return s("line", { x1: f(a.x), y1: f(a.y), x2: f(b.x), y2: f(b.y), stroke: SIGHT, "stroke-width": 9, "stroke-linecap": "round", "stroke-dasharray": "2 17", "stroke-opacity": 0.95 });
  });
  return s("svg", { class: "fig-svg", viewBox: `${f(x0)} ${f(y0)} ${f(x1 - x0)} ${f(y1 - y0)}`, width: Math.round((x1 - x0) * k), height: Math.round((y1 - y0) * k), "aria-hidden": "true" }, ...ground, ...tiles, ...links, ...tokens, ...badges);
}

// One row of a card's table with its formation: the formation, then its short label and the points in a bubble.
export const figurePanel = (item, animal, row) => h("div", { class: "fig" }, boardSvg(item, animal, 0.15), h("div", { class: "fig-foot" }, h("small", {}, row[0]), h("b", { class: "fig-pts" }, row[1])));

// The board that shows how a card counts, with its caption.
export const figureExample = (item, animal) => h("div", { class: "fig example" }, boardSvg(item, animal, 0.19), h("small", { class: "fig-cap" }, item.caption || ""));
