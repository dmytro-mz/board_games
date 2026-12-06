// A personal board: a hex grid on a little map, with the stacks of tokens standing on it. `boardSvg` builds the SVG
// from a plain model (the caller patches it into the page with `morph`); `miniBoard` is the small version used in
// the player list.

import { s } from "/static/shared/dom.js";
import { cubeBody, hexPoints, hexXY, PALETTE, stackBody } from "./pieces.js";

export const SIZE = 40; // hex circumradius in board units
const TOKEN_K = 0.7; // token scale on the board

export function layoutOf(config, side) {
  const cells = config.sides[side].cells.map(([q, r]) => ({ q, r, ...hexXY(q, r, SIZE) }));
  const xs = cells.map((c) => c.x);
  const ys = cells.map((c) => c.y);
  const box = { x0: Math.min(...xs) - SIZE, x1: Math.max(...xs) + SIZE, y0: Math.min(...ys) - SIZE * 0.87, y1: Math.max(...ys) + SIZE * 0.87 };
  return { cells, box, neighbors: config.sides[side].neighbors };
}

function mapPath(b, pad) {
  const x0 = b.x0 - pad, x1 = b.x1 + pad, y0 = b.y0 - pad * 1.1, y1 = b.y1 + pad * 1.2;
  const w = x1 - x0, r = 26;
  const sag = (y1 - y0) * 0.22; // the bottom of the board curves in, like the printed one
  return `M${x0 + r},${y0} H${x1 - r} Q${x1},${y0} ${x1},${y0 + r} V${y1 - sag - 20} Q${x1},${y1 - 6} ${x1 - w * 0.2},${y1} H${x0 + w * 0.2} Q${x0},${y1 - 6} ${x0},${y1 - sag - 20} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} Z`;
}

// The map the board is printed with: side A is dry land with a path and two lakes, side B is a shallow sea.
function mapArt(side, b, pad) {
  const x0 = b.x0 - pad, x1 = b.x1 + pad, y0 = b.y0 - pad * 1.1, y1 = b.y1 + pad * 1.2;
  const w = x1 - x0, h = y1 - y0;
  const px = (f) => x0 + w * f, py = (f) => y0 + h * f;
  const paw = (x, y) => s("g", { transform: `translate(${x} ${y}) scale(0.9)`, opacity: 0.55 }, s("ellipse", { cx: 0, cy: 3, rx: 4, ry: 3.2, fill: "#5a4025" }), ...[-5, -1.8, 1.8, 5].map((dx, i) => s("circle", { cx: dx, cy: -3 + (i === 1 || i === 2 ? -2 : 0), r: 1.7, fill: "#5a4025" })));
  const paws = [paw(px(0.08), py(0.03)), paw(px(0.5), py(0.03)), paw(px(0.92), py(0.03))];
  if (side === "A") {
    return s(
      "g",
      { class: "map" },
      s("path", { d: `M${px(0)},${py(0.55)} C${px(0.12)},${py(0.5)} ${px(0.1)},${py(0.8)} ${px(0.3)},${py(0.9)} S${px(0.45)},${py(1)} ${px(0.5)},${py(1)}`, fill: "none", stroke: "#b89a5a", "stroke-width": 7, "stroke-linecap": "round", opacity: 0.45 }),
      s("path", { d: `M${px(1)},${py(0.35)} C${px(0.9)},${py(0.45)} ${px(0.94)},${py(0.7)} ${px(0.78)},${py(0.84)} S${px(0.6)},${py(0.98)} ${px(0.55)},${py(1)}`, fill: "none", stroke: "#b89a5a", "stroke-width": 6, "stroke-linecap": "round", opacity: 0.4 }),
      s("ellipse", { cx: px(0.06), cy: py(0.42), rx: 15, ry: 10, fill: "#58b3b5", stroke: "#c9efe9", "stroke-width": 2.2, opacity: 0.9 }),
      s("ellipse", { cx: px(0.95), cy: py(0.62), rx: 13, ry: 9, fill: "#58b3b5", stroke: "#c9efe9", "stroke-width": 2.2, opacity: 0.9 }),
      ...[0.1, 0.17, 0.84, 0.9].map((fx, i) => s("path", { d: `M${px(fx)},${py(0.14 + (i % 2) * 0.06)} l5,-14 l5,14 z`, fill: "#7d8f4c", opacity: 0.5 })),
      ...paws,
    );
  }
  return s(
    "g",
    { class: "map" },
    s("path", { d: `M${px(0.6)},${py(1)} C${px(0.78)},${py(0.9)} ${px(0.95)},${py(0.78)} ${px(1)},${py(0.72)} V${py(1)} Z`, fill: "#d8c085", opacity: 0.85 }),
    s("path", { d: `M${px(0.25)},${py(0)} C${px(0.3)},${py(0.08)} ${px(0.4)},${py(0.1)} ${px(0.45)},${py(0)} Z`, fill: "#d8c085", opacity: 0.85 }),
    ...[0.12, 0.3, 0.7, 0.88].map((fx, i) => s("path", { d: `M${px(fx)},${py(0.2 + i * 0.2)} q8,-6 16,0 t16,0`, fill: "none", stroke: "#e8fbf6", "stroke-width": 2.4, "stroke-linecap": "round", opacity: 0.55 })),
    ...paws,
  );
}

/**
 * model: { side, cells (layoutOf), stacks: [[color…]], cubes: Map<cell, cardId>,
 *          targets: Set<cell>  cells that take the selected token, chips: [{cell, card, color}] cubes that can be placed,
 *          lit: Map<cell, label> scoring badges, last: Set<cell> cells that changed last, onCell(i), onChip(chip) }
 */
export function boardSvg(model) {
  const { cells, box } = model.layout;
  const side = model.side;
  const pad = 22;
  const vb = `${box.x0 - pad} ${box.y0 - pad * 1.1 - 6} ${box.x1 - box.x0 + pad * 2} ${box.y1 - box.y0 + pad * 2.3 + 14}`;
  const order = cells.map((c, i) => i).sort((a, b) => cells[a].y - cells[b].y || cells[a].x - cells[b].x);
  const hexes = cells.map((c, i) =>
    s(
      "g",
      { class: `cell${model.targets?.has(i) ? " target" : ""}${model.lit?.has(i) ? " lit" : ""}`, "data-key": `c${i}`, transform: `translate(${c.x} ${c.y})` },
      s("polygon", { class: "hex", points: hexPoints(SIZE, 2) }),
      s("polygon", { class: "hex-in", points: hexPoints(SIZE, 7) }),
    ),
  );
  const stacks = order.map((i) => {
    const c = cells[i];
    const st = model.stacks[i];
    const cube = model.cubes?.get(i);
    const lift = st.length * 11 * TOKEN_K;
    return s(
      "g",
      { class: `stk${model.last?.has(i) ? " last" : ""}`, "data-key": `s${i}`, transform: `translate(${c.x} ${c.y + 3})` },
      st.length ? s("g", { transform: `scale(${TOKEN_K})` }, stackBody(st)) : null,
      cube != null && st.length ? s("g", { class: "cube-on", "data-cube": cube, transform: `translate(0 ${-lift - 3})` }, cubeBody(0.62)) : null,
    );
  });
  const overlay = order.map((i) => {
    const c = cells[i];
    const chips = (model.chips || []).filter((ch) => ch.cell === i);
    const lbl = model.lit?.get(i);
    return s(
      "g",
      { class: "over", "data-key": `o${i}`, transform: `translate(${c.x} ${c.y})` },
      model.targets?.has(i) ? s("polygon", { class: "ring", points: hexPoints(SIZE, 3) }) : null,
      s("polygon", { class: `hit${model.targets?.has(i) ? " live" : ""}`, points: hexPoints(SIZE, 2), onclick: () => model.onCell?.(i), onpointerenter: () => model.onHover?.(i), onpointerleave: () => model.onHover?.(null) }),
      ...chips.map((ch, k) =>
        s(
          "g",
          { class: "chip", "data-key": `ch${i}-${ch.card}`, transform: `translate(${(k - (chips.length - 1) / 2) * 24} ${-12 - (model.stacks[i].length * 11 * TOKEN_K)})`, onclick: (e) => (e.stopPropagation(), model.onChip?.(ch)) },
          s("circle", { class: "chip-bg", r: 17, style: { fill: `${PALETTE[ch.color]?.top || "#fff"}` } }),
          s("g", { transform: "translate(0 2)" }, cubeBody(0.85)),
          s("title", {}, ch.name),
        ),
      ),
      lbl != null ? s("g", { class: "badge", transform: `translate(0 ${-10 - model.stacks[i].length * 11 * TOKEN_K})` }, s("rect", { x: -16, y: -10, width: 32, height: 20, rx: 10 }), s("text", { y: 5, "text-anchor": "middle" }, lbl)) : null,
    );
  });
  return s(
    "svg",
    { class: `board-svg side-${side}`, viewBox: vb, "data-key": "board-svg", role: "img", "aria-label": `Personal board, side ${side}` },
    s("path", { class: "map-shadow", d: mapPath(box, pad), transform: "translate(3 6)" }),
    s("path", { class: "map-base", d: mapPath(box, pad), fill: side === "A" ? "url(#sand)" : "url(#sea)" }),
    mapArt(side, box, pad),
    s("path", { class: "map-edge", d: mapPath(box, pad), fill: "none" }),
    s("g", { class: "hexes" }, hexes),
    s("g", { class: "stacks" }, stacks),
    s("g", { class: "ghost-layer", "data-key": "ghost-layer" }),
    s("g", { class: "overs" }, overlay),
  );
}

// A little board for the player list: the tops of the stacks as coloured dots.
export function miniBoard(model, px = 118) {
  const { cells, box } = model.layout;
  const side = model.side;
  const pad = 12;
  const vb = `${box.x0 - pad} ${box.y0 - pad} ${box.x1 - box.x0 + pad * 2} ${box.y1 - box.y0 + pad * 2}`;
  const dots = cells.map((c, i) => {
    const st = model.stacks[i];
    const top = st[st.length - 1];
    return s(
      "g",
      { transform: `translate(${c.x} ${c.y})` },
      s("polygon", { points: hexPoints(SIZE, 3), fill: side === "A" ? "#efe0b8" : "#dfeee5", stroke: side === "A" ? "#b79b62" : "#6ea8a2", "stroke-width": 3 }),
      top ? s("circle", { r: 23, cy: -(st.length - 1) * 5, fill: PALETTE[top].top, stroke: PALETTE[top].rim, "stroke-width": 4 }) : null,
      model.cubes?.has(i) ? s("circle", { r: 8, cy: -(st.length - 1) * 5 - 1, fill: "#f08a24", stroke: "#7a410c", "stroke-width": 3 }) : null,
    );
  });
  return s("svg", { class: "mini", viewBox: vb, width: px, "aria-hidden": "true" }, dots);
}
