// A card face: the picture of the animal in its habitat, the habitat pattern printed at the bottom (a few little hex
// tokens, the one with the orange cube is where the cube goes) and the coloured strip down the right edge with one
// space for each cube and the points it is worth.

import { h, s } from "/static/shared/dom.js";
import { BASE_K, BUILDING_BASE, cubeBody, hexPoints, hexXY, PALETTE, stackBody } from "./pieces.js";
import { cardArt, skyDefs } from "./scenes.js";

const STRIP = { blue: "#2f9fd0", gray: "#8d909c", green: "#82b23c", yellow: "#e9b928", red: "#d2483c" };
const STRIP_DARK = { blue: "#1d6f96", gray: "#5d606c", green: "#4f7a1f", yellow: "#a87a0a", red: "#8f2a22" };

export function installScenery() {
  if (document.getElementById("hm-sky")) return;
  const svg = s("svg", { id: "hm-sky", width: 0, height: 0, style: { position: "absolute" }, "aria-hidden": "true" });
  svg.innerHTML = `<defs>${skyDefs()}</defs>`;
  document.body.prepend(svg);
}

const artCache = new Map();
function artGroup(id) {
  if (!artCache.has(id)) artCache.set(id, cardArt(id));
  const g = s("g", { class: "art" });
  g.innerHTML = artCache.get(id);
  return g;
}

// Turn the pattern to the orientation that is widest (the bottom of a card is wide and short); of equal ones take the
// one with the cube on the right, like the printed cards.
function bestTurn(pattern) {
  let best = null;
  for (let t = 0; t < 6; t++) {
    const cells = pattern.map(([dq, dr, st]) => ({ ...turn(dq, dr, t), st, cube: dq === 0 && dr === 0 }));
    const pts = cells.map((c) => hexXY(c.q, c.r, 1));
    const w = Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x)) + 2;
    const hgt = Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y)) + 1.8;
    const cubeX = pts[cells.findIndex((c) => c.cube)].x;
    const cubeY = pts[cells.findIndex((c) => c.cube)].y;
    const score = hgt / w - cubeX * 0.001 + cubeY * 0.0001; // lower is wider, cube to the right
    if (!best || score < best.score - 1e-9) best = { score, cells, t };
  }
  return best.cells;
}

function turn(q, r, times) {
  for (let i = 0; i < times; i++) [q, r] = [-r, q + r];
  return { q, r };
}

// The pattern as little tokens on cream hex tiles, in units of the tile's radius: a token is 0.74 wide, each token of
// a stack lifts the next one by 0.3 (so a stack of three is plainly three), the cube is a small one on top.
const TOKEN_R = 0.72, LIFT = 0.42, SINK = 0.14;

// `region` is [x, y, w, h] in card units.
export function patternGroup(card, region = [2, 100, 74, 66], marker = true, maxSize = 15) {
  const cells = bestTurn(card.pattern);
  const pts = cells.map((c) => ({ ...c, ...hexXY(c.q, c.r, 1), h: (c.st[0] === "*" ? 1 + BASE_K : c.st.length) }));
  const x0 = Math.min(...pts.map((p) => p.x)) - 1, x1 = Math.max(...pts.map((p) => p.x)) + 1;
  const baseUp = (p) => (p.st[0] === "*" ? (BASE_K - 1) * LIFT : 0); // the thick three-part base keeps its bottom, so its top rises
  const top = (p) => p.y - SINK - TOKEN_R - (p.h - 1) * LIFT - baseUp(p) - (p.cube && marker ? 0.28 : 0);
  const y0 = Math.min(...pts.map((p) => Math.min(top(p), p.y - 0.87))), y1 = Math.max(...pts.map((p) => p.y + 0.87));
  const [rx, ry, rw, rh] = region;
  const size = Math.min(maxSize, rw / (x1 - x0), rh / (y1 - y0));
  const ox = rx + rw / 2 - ((x0 + x1) / 2) * size;
  const oy = ry + rh - y1 * size - 1; // sit on the bottom of the region
  const k = (size * TOKEN_R) / 42;
  const thick = (LIFT * size) / k; // token thickness in token units
  const cubeK = (size * 0.78) / 26.6;
  const order = [...pts].sort((a, b) => a.y - b.y || a.x - b.x);
  return s(
    "g",
    { class: "pattern" },
    order.map((p) => {
      const x = ox + p.x * size, y = oy + p.y * size;
      // a Building's base can be brown, gray or red: its tile is drawn in three equal parts, one of each
      const draw = p.st[0] === "*" ? [BUILDING_BASE, "red"] : p.st;
      const lift = (p.h - 1) * LIFT * size + baseUp(p) * size;
      return s(
        "g",
        { transform: `translate(${x.toFixed(2)} ${y.toFixed(2)})`, "data-cell": `${p.q},${p.r}` },
        s("polygon", { points: hexPoints(size, 0), fill: "#000", "fill-opacity": 0.28, transform: `translate(0.6 1.2)` }),
        s("polygon", { points: hexPoints(size, 0), fill: "#f2e4c0", stroke: "#fff6dc", "stroke-width": size * 0.07, "stroke-linejoin": "round" }),
        s("polygon", { points: hexPoints(size, size * 0.12), fill: "none", stroke: "#b49a68", "stroke-opacity": 0.55, "stroke-width": size * 0.04 }),
        s("g", { transform: `translate(0 ${(-SINK * size - baseUp(p) * size).toFixed(2)}) scale(${k})` }, stackBody(draw, thick)),
        p.cube && marker ? s("g", { transform: `translate(0 ${(-SINK * size - lift - size * 0.34).toFixed(2)}) scale(${cubeK})` }, cubeBody(1)) : null,
        p.st[0] === "*" ? s("title", {}, "A Building: a red token on a brown, gray or red one") : null,
      );
    }),
  );
}

// The habitat alone, big and in its true layout (the rule book's card viewer).
export function patternSvg(card, px = 340) {
  return s("svg", { viewBox: "0 0 100 66", width: px, class: "hab-svg", role: "img", "aria-label": `${card.name}: the habitat` }, patternGroup(card, [2, 2, 96, 62], true, 28));
}

// What each Spirit card scores: the piece, how many of it (a note), and the points.
const SPIRIT_ROWS = {
  lion: [[["yellow"], 2, "1-2"], [["yellow"], 10, "3+"]],
  butterfly: [[["yellow"], 5, "group"]],
  deer: [[["brown", "green"], 4, "h2"], [["brown", "brown", "green"], 4, "h3"]],
  owl: [[["green"], 3, "h1"], [["brown", "green"], 3, "h2"], [["brown", "brown", "green"], 1, "h3"]],
  cat: [[["gray", "red"], 4, "group"]],
  stork: [[["gray", "red"], 6, "2+"]],
  ram: [[["gray", "gray"], 4, "h2"], [["gray", "gray", "gray"], 4, "h3"]],
  marmot: [[["gray"], 3, "h1"], [["gray", "gray"], 3, "h2"], [["gray", "gray", "gray"], 1, "h3"]],
  dragonfly: [[["blue"], 7, "2+"]],
  turtle: [[["blue"], 2, "each"]],
};

function strip(card, placed, big) {
  const color = card.color;
  const fill = STRIP[color];
  const parts = [s("path", { d: "M80 0 H100 V170 H80 Z", fill, class: "strip-bg" }), s("path", { d: "M80 0 V170", stroke: STRIP_DARK[color], "stroke-width": 1.2, opacity: 0.6 })];
  if (card.kind === "animal") {
    const n = card.points.length;
    const left = n - placed; // cubes still on the card, from the top
    const descending = [...card.points].reverse();
    const gap = n >= 5 ? 24 : 25;
    for (let i = 0; i < n; i++) {
      const y = 13 + i * gap;
      const has = i < left;
      parts.push(
        s(
          "g",
          { class: `slot${has ? " full" : ""}`, "data-slot": i, transform: `translate(90 ${y})` },
          s("circle", { r: 7.4, fill: "#000", "fill-opacity": 0.22, stroke: STRIP_DARK[color], "stroke-width": 0.8 }),
          has ? s("g", { class: "slot-cube", transform: "translate(0 1.2)" }, cubeBody(0.34)) : null,
          s("text", { y: 16, "text-anchor": "middle", class: "pts" }, descending[i]),
        ),
      );
    }
  } else {
    const slot = placed ? null : s("g", { class: "slot full", "data-slot": 0, transform: "translate(90 13)" }, s("circle", { r: 7.4, fill: "#000", "fill-opacity": 0.22, stroke: STRIP_DARK[color], "stroke-width": 0.8 }), s("g", { class: "slot-cube", transform: "translate(0 1.2)" }, cubeBody(0.34)));
    parts.push(slot || s("g", { class: "slot", "data-slot": 0, transform: "translate(90 13)" }, s("circle", { r: 7.4, fill: "#000", "fill-opacity": 0.22, stroke: STRIP_DARK[color], "stroke-width": 0.8 })));
    (SPIRIT_ROWS[card.key] || []).forEach(([stack, pts, note], i, rows) => {
      const y = 42 + i * (rows.length > 2 ? 40 : 46);
      parts.push(
        s(
          "g",
          { transform: `translate(90 ${y})` },
          s("rect", { x: -9.5, y: -15, width: 19, height: 36, rx: 5, fill: "#000", "fill-opacity": 0.18 }),
          s("g", { transform: `translate(0 ${stack.length > 1 ? 1 : -1}) scale(0.19)` }, stackBody(stack)),
          s("text", { y: 7, "text-anchor": "middle", class: "pts note" }, note),
          s("text", { y: 17, "text-anchor": "middle", class: "pts spirit-pts" }, pts),
        ),
      );
    });
  }
  return s("g", { class: "strip" }, parts);
}

/**
 * A card as an HTML element. opts: { placed: cubes already taken off the card, cls, title, onclick, big }
 */
export function cardEl(card, opts = {}) {
  const { placed = 0 } = opts;
  const clip = `clip-${card.id}`;
  const spirit = card.kind === "spirit";
  const svg = s(
    "svg",
    { viewBox: "0 0 100 170", class: "card-svg", role: "img", "aria-label": card.name },
    s("defs", {}, s("clipPath", { id: clip }, s("rect", { width: 100, height: 170, rx: 8 }))),
    s(
      "g",
      { "clip-path": `url(#${clip})` },
      artGroup(card.id),
      s("rect", { y: 96, width: 100, height: 74, fill: "url(#card-shade)" }),
      spirit ? s("rect", { width: 100, height: 170, fill: "none", stroke: "#fff", "stroke-opacity": 0.5, "stroke-width": 5 }) : null,
      patternGroup(card),
      strip(card, placed, opts.big),
      s("g", { class: "nameplate", transform: "translate(4 6)" }, s("rect", { width: Math.min(74, 8 + card.name.length * 4.4), height: 11, rx: 5.5 }), s("text", { x: 5, y: 8, class: "nm" }, card.name)),
    ),
    s("rect", { width: 100, height: 170, rx: 8, fill: "none", stroke: "#1a1208", "stroke-opacity": 0.55, "stroke-width": 1.4 }),
  );
  return h(
    "div",
    { class: `acard k-${card.kind} ${opts.cls || ""}`, "data-card": card.id, "data-key": opts.key || `card${card.id}`, title: opts.title ?? card.name, onclick: opts.onclick },
    svg,
  );
}

export function installCardDefs() {
  if (document.getElementById("hm-card-defs")) return;
  const svg = s("svg", { id: "hm-card-defs", width: 0, height: 0, style: { position: "absolute" }, "aria-hidden": "true" }, s("defs", {}, s("linearGradient", { id: "card-shade", x1: 0, y1: 0, x2: 0, y2: 1 }, s("stop", { offset: 0, "stop-color": "#0a0a14", "stop-opacity": 0 }), s("stop", { offset: 1, "stop-color": "#0a0a14", "stop-opacity": 0.5 }))));
  document.body.prepend(svg);
}

export { PALETTE };
