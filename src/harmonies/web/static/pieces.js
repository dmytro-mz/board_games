// The pieces: tokens, Animal cubes and hexes, drawn as SVG (our own art). Every token is a little disc seen from
// above and a bit from the side: a lighter top with an icon, a darker rim. Coordinates are in "token units": the
// disc has radius 42, the top face sits at y = -2 and each token is 11 thick, so a stack is built by lifting each
// token by 11.

import { s } from "/static/shared/dom.js";

export const COLORS = ["blue", "gray", "brown", "green", "yellow", "red"];
export const THICK = 11;
export const RADIUS = 42;

export const PALETTE = {
  blue: { top: "#35a4d6", rim: "#1b6f9f", hi: "#8fdcf6", ink: "#0f4c70", name: "water" },
  gray: { top: "#a7abb6", rim: "#6c7080", hi: "#d6d9e2", ink: "#4a4e5c", name: "mountain" },
  brown: { top: "#a8683a", rim: "#6a3e1e", hi: "#d49762", ink: "#47280f", name: "trunk" },
  green: { top: "#8dc03f", rim: "#527d1f", hi: "#c4e67f", ink: "#34550f", name: "foliage" },
  yellow: { top: "#f7c32f", rim: "#c58a07", hi: "#ffe38a", ink: "#8a5a00", name: "field" },
  red: { top: "#dd4b3b", rim: "#932a20", hi: "#ff9a86", ink: "#6a1710", name: "building" },
};

// What each colour is for, in words (used by tooltips and the rule book).
export const COLOR_ROLE = {
  blue: "Water: rivers and islands",
  gray: "Gray: Mountains (stack up to three)",
  brown: "Brown: tree trunks and the base of Buildings",
  green: "Green: tree tops (on 0, 1 or 2 brown)",
  yellow: "Yellow: Fields",
  red: "Red: Buildings (on brown, gray or red)",
};

// ------------------------------------------------------------------ the icon on top of each token
function icon(color) {
  const p = PALETTE[color];
  const g = (...kids) => s("g", { transform: "translate(0 -2)" }, ...kids);
  switch (color) {
    case "blue":
      return g(
        s("path", { d: "M-24 -10 q8 -9 16 0 t16 0 t16 0", fill: "none", stroke: "#fff", "stroke-opacity": 0.8, "stroke-width": 5, "stroke-linecap": "round" }),
        s("path", { d: "M-24 4 q8 -9 16 0 t16 0 t16 0", fill: "none", stroke: "#fff", "stroke-opacity": 0.55, "stroke-width": 5, "stroke-linecap": "round" }),
        s("path", { d: "M-18 17 q6 -7 12 0 t12 0 t12 0", fill: "none", stroke: "#fff", "stroke-opacity": 0.35, "stroke-width": 4.5, "stroke-linecap": "round" }),
      );
    case "gray":
      return g(
        s("path", { d: "M-24 14 L-8 -16 L2 -2 L10 -12 L24 14 Z", fill: p.ink, "fill-opacity": 0.5 }),
        s("path", { d: "M-8 -16 L-1 -3 L-9 6 L-14 4 Z", fill: "#fff", "fill-opacity": 0.45 }),
        s("path", { d: "M10 -12 L16 -1 L8 6 L4 2 Z", fill: "#fff", "fill-opacity": 0.35 }),
      );
    case "brown":
      return g(
        s("circle", { r: 24, fill: "none", stroke: p.ink, "stroke-opacity": 0.4, "stroke-width": 3 }),
        s("circle", { r: 15, fill: "none", stroke: p.ink, "stroke-opacity": 0.45, "stroke-width": 3 }),
        s("circle", { r: 6, fill: p.ink, "fill-opacity": 0.5 }),
      );
    case "green":
      return g(
        s("path", { d: "M-20 14 C-24 -14 0 -26 22 -20 C26 4 4 22 -20 14 Z", fill: "#fff", "fill-opacity": 0.4 }),
        s("path", { d: "M-18 12 C-6 2 4 -6 18 -16", fill: "none", stroke: p.ink, "stroke-opacity": 0.6, "stroke-width": 3, "stroke-linecap": "round" }),
        s("path", { d: "M-4 2 l-2 -10 M4 -4 l8 2 M2 -2 l-3 8", fill: "none", stroke: p.ink, "stroke-opacity": 0.45, "stroke-width": 2.4, "stroke-linecap": "round" }),
      );
    case "yellow":
      return g(
        ...[0, 72, 144, 216, 288].map((a) => s("ellipse", { cx: 0, cy: -15, rx: 8.5, ry: 11, fill: "#fff", "fill-opacity": 0.6, transform: `rotate(${a})` })),
        s("circle", { r: 7, fill: p.ink, "fill-opacity": 0.55 }),
      );
    case "red":
      return g(
        s("path", { d: "M-22 -2 L0 -22 L22 -2 L17 -2 L17 18 L-17 18 L-17 -2 Z", fill: "#fff", "fill-opacity": 0.55 }),
        s("rect", { x: -5, y: 3, width: 10, height: 15, rx: 2, fill: p.ink, "fill-opacity": 0.65 }),
        s("rect", { x: -14, y: 2, width: 6, height: 6, fill: p.ink, "fill-opacity": 0.4 }),
        s("rect", { x: 8, y: 2, width: 6, height: 6, fill: p.ink, "fill-opacity": 0.4 }),
      );
  }
  return null;
}

// The base of a Building on a card can be a brown, a gray or a red token: drawn as one disc in three equal parts
// (left to right: brown, gray, red), so the side of the stack shows all three.
export const BUILDING_BASE = "any";
export const BASE_K = 2; // the three-part base is drawn this many tokens thick, so all three parts show on its side
const THIRDS = ["brown", "gray", "red"];
const NS_SVG = "http://www.w3.org/2000/svg";
function ensureThirdClips() {
  if (document.getElementById("hm-thirds")) return;
  const svg = document.createElementNS(NS_SVG, "svg");
  svg.id = "hm-thirds";
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  const edges = [-100, -RADIUS / 3, RADIUS / 3, 100];
  svg.innerHTML = `<defs>${THIRDS.map((_, i) => `<clipPath id="third-${i}" clipPathUnits="userSpaceOnUse"><rect x="${edges[i]}" y="-100" width="${edges[i + 1] - edges[i]}" height="260"/></clipPath>`).join("")}</defs>`;
  document.body.prepend(svg);
}

function thirdsBody(thick) {
  ensureThirdClips();
  return s(
    "g",
    { class: "tk tk-any" },
    THIRDS.map((c, i) => s("g", { "clip-path": `url(#third-${i})` }, tokenBody(c, false, thick))),
    ...[-1, 1].map((k) => s("line", { x1: (k * RADIUS) / 3, x2: (k * RADIUS) / 3, y1: -2 - Math.sqrt(RADIUS * RADIUS - (RADIUS / 3) ** 2), y2: -2 + thick + Math.sqrt(RADIUS * RADIUS - (RADIUS / 3) ** 2), stroke: "#2a1a10", "stroke-opacity": 0.35, "stroke-width": 1.6 })),
  );
}

// One token disc at the origin (top face centre at y = -2).
export function tokenBody(color, withIcon = true, thick = THICK) {
  if (color === BUILDING_BASE) return thirdsBody(thick * BASE_K);
  const p = PALETTE[color];
  return s(
    "g",
    { class: `tk tk-${color}` },
    s("rect", { x: -RADIUS, y: -2, width: RADIUS * 2, height: thick, fill: p.rim }),
    s("circle", { cx: 0, cy: -2 + thick, r: RADIUS, fill: p.rim, stroke: p.ink, "stroke-opacity": 0.55, "stroke-width": 2 }),
    s("circle", { cx: 0, cy: -2, r: RADIUS, fill: p.top, stroke: p.rim, "stroke-width": 1.5 }),
    s("circle", { cx: 0, cy: -2, r: RADIUS - 5, fill: "none", stroke: p.hi, "stroke-opacity": 0.55, "stroke-width": 2 }),
    withIcon ? icon(color) : null,
  );
}

// A stack of tokens at the origin; the bottom token's top face is at y = -2 - (level 0).
export function stackBody(stack, thick = THICK) {
  let lift = 0;
  return s(
    "g",
    { class: "stack" },
    stack.map((c, k) => {
      const at = lift;
      lift += c === BUILDING_BASE ? thick * BASE_K : thick;
      return s("g", { transform: `translate(0 ${-at})`, "data-lv": k }, tokenBody(c, true, thick));
    }),
  );
}

const NS = "http://www.w3.org/2000/svg";

// A standalone SVG token (for piles, the hand, the rule book): `px` wide, `level` extra tokens lifted under it.
export function tokenSvg(color, px = 44, stack = null) {
  const stackColors = stack || [color];
  const lift = stackColors.slice(0, -1).reduce((n, c) => n + (c === BUILDING_BASE ? BASE_K : 1) * THICK, 0);
  const svg = document.createElementNS(NS, "svg");
  const top = -RADIUS - 4 - lift;
  svg.setAttribute("viewBox", `${-RADIUS - 3} ${top} ${RADIUS * 2 + 6} ${RADIUS * 2 + THICK + 8 + lift}`);
  svg.setAttribute("width", px);
  svg.setAttribute("class", "token-svg");
  svg.setAttribute("aria-hidden", "true");
  svg.append(stackBody(stackColors));
  return svg;
}

// ------------------------------------------------------------------ the Animal cube: a small wooden cube
export function cubeBody(size = 1) {
  const a = 14 * size;
  return s(
    "g",
    { class: "cube" },
    s("polygon", { points: `0,${-a} ${a * 0.95},${-a * 0.5} 0,0 ${-a * 0.95},${-a * 0.5}`, fill: "#ffc36b" }),
    s("polygon", { points: `${-a * 0.95},${-a * 0.5} 0,0 0,${a * 1.05} ${-a * 0.95},${a * 0.55}`, fill: "#e08a2c" }),
    s("polygon", { points: `${a * 0.95},${-a * 0.5} 0,0 0,${a * 1.05} ${a * 0.95},${a * 0.55}`, fill: "#c46f1a" }),
    s("polygon", { points: `0,${-a} ${a * 0.95},${-a * 0.5} ${a * 0.95},${a * 0.55} 0,${a * 1.05} ${-a * 0.95},${a * 0.55} ${-a * 0.95},${-a * 0.5}`, fill: "none", stroke: "#7a410c", "stroke-opacity": 0.55, "stroke-width": 1.2, "stroke-linejoin": "round" }),
    s("path", { d: `M${-a * 0.55},${-a * 0.42} L0,${-a * 0.7} L${a * 0.5},${-a * 0.42}`, fill: "none", stroke: "#fff", "stroke-opacity": 0.55, "stroke-width": 1.6, "stroke-linecap": "round" }),
  );
}

export function cubeSvg(px = 22) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "-16 -16 32 34");
  svg.setAttribute("width", px);
  svg.setAttribute("class", "cube-svg");
  svg.setAttribute("aria-hidden", "true");
  svg.append(cubeBody(1));
  return svg;
}

// ------------------------------------------------------------------ hex geometry (flat-top, axial q, r)
const SQ3 = Math.sqrt(3);
export const hexXY = (q, r, size) => ({ x: 1.5 * size * q, y: SQ3 * size * (r + q / 2) });
export function hexPoints(size, shrink = 0) {
  const k = size - shrink;
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i;
    return `${(k * Math.cos(a)).toFixed(2)},${(k * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
}

// Defs shared by every board (the wood and the map textures of the personal boards).
export function installDefs() {
  if (document.getElementById("hm-defs")) return;
  const defs = s(
    "svg",
    { id: "hm-defs", width: 0, height: 0, style: { position: "absolute" }, "aria-hidden": "true" },
    s(
      "defs",
      {},
      s("linearGradient", { id: "sand", x1: 0, y1: 0, x2: 0, y2: 1 }, s("stop", { offset: 0, "stop-color": "#e9d7a9" }), s("stop", { offset: 1, "stop-color": "#c9ad74" })),
      s("linearGradient", { id: "sea", x1: 0, y1: 0, x2: 0, y2: 1 }, s("stop", { offset: 0, "stop-color": "#6fc4c0" }), s("stop", { offset: 1, "stop-color": "#2e8b97" })),
      s("linearGradient", { id: "wood", x1: 0, y1: 0, x2: 1, y2: 1 }, s("stop", { offset: 0, "stop-color": "#5a3a24" }), s("stop", { offset: 1, "stop-color": "#352015" })),
      s("radialGradient", { id: "pit", cx: 0.5, cy: 0.4, r: 0.7 }, s("stop", { offset: 0, "stop-color": "#2a1a10" }), s("stop", { offset: 1, "stop-color": "#4a3020" })),
      s("filter", { id: "soft", x: "-20%", y: "-20%", width: "140%", height: "140%" }, s("feGaussianBlur", { stdDeviation: 2 })),
    ),
  );
  document.body.prepend(defs);
}
