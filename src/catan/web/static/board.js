// The island as SVG: sea, beaches, painted terrain tiles, number tokens, harbours, pieces and the robber.
// Geometry comes from the server once (`setBoard`): hex centres, corner positions, sides as corner pairs.
// The art is our own: every terrain is a <symbol> drawn from plain shapes and gradients (no filters, no images),
// installed once in a hidden <svg> (`installDefs`) and placed with <use>.

import { s } from "/static/shared/dom.js";

export const VB = { x: -5.75, y: -5.85, w: 11.5, h: 11.1 };
let B = null; // {hexes, vertices, edges, hex_vertices, coast}

export function setBoard(board) {
  B = board;
}
export const board = () => B;

export const pct = (x, y) => ({ left: ((x - VB.x) / VB.w) * 100, top: ((y - VB.y) / VB.h) * 100 });
export const vxy = (v) => ({ x: B.vertices[v][0], y: B.vertices[v][1] });
export const hxy = (h) => ({ x: B.hexes[h][0], y: B.hexes[h][1] });
export function exy(e) {
  const [a, b] = B.edges[e];
  const p = vxy(a);
  const q = vxy(b);
  return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, angle: (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI };
}

export const COLORS = {
  red: { fill: "#d33a2c", dark: "#8e1f16", light: "#f07a6a" },
  blue: { fill: "#2f64cc", dark: "#173b86", light: "#7ea3f0" },
  orange: { fill: "#f08a1c", dark: "#a5550a", light: "#ffc077" },
  white: { fill: "#f4efe3", dark: "#8f8573", light: "#ffffff" },
};

export const RES_COLORS = {
  wood: "#2f7a3b",
  brick: "#c0562b",
  sheep: "#8cc24f",
  straw: "#e3b733",
  stone: "#7f8a98",
};

const HEX_PTS = [0, 1, 2, 3, 4, 5].map((k) => {
  const a = ((60 * k - 90) * Math.PI) / 180;
  return [Math.cos(a), Math.sin(a)];
});
const hexPoints = (r = 1, cx = 0, cy = 0) => HEX_PTS.map(([x, y]) => `${(cx + x * r).toFixed(4)},${(cy + y * r).toFixed(4)}`).join(" ");

// ------------------------------------------------------------------ art
function grad(id, stops, { x1 = 0, y1 = 0, x2 = 0, y2 = 1, radial = false, r = 0.75, cx = 0.5, cy = 0.45 } = {}) {
  const kids = stops.map(([o, c]) => s("stop", { offset: o, "stop-color": c }));
  return radial ? s("radialGradient", { id, cx, cy, r }, kids) : s("linearGradient", { id, x1, y1, x2, y2 }, kids);
}

function tree(x, y, k = 1) {
  const g = [
    s("rect", { x: x - 0.025 * k, y: y - 0.02 * k, width: 0.05 * k, height: 0.1 * k, fill: "#5b3a1f" }),
    s("path", { d: `M ${x} ${y - 0.42 * k} L ${x + 0.17 * k} ${y - 0.16 * k} L ${x - 0.17 * k} ${y - 0.16 * k} Z`, fill: "#2c6a32" }),
    s("path", { d: `M ${x} ${y - 0.33 * k} L ${x + 0.21 * k} ${y - 0.04 * k} L ${x - 0.21 * k} ${y - 0.04 * k} Z`, fill: "#245a2a" }),
    s("path", { d: `M ${x} ${y - 0.42 * k} L ${x + 0.17 * k} ${y - 0.16 * k} L ${x} ${y - 0.16 * k} Z`, fill: "#3f8a44" }),
    s("path", { d: `M ${x} ${y - 0.33 * k} L ${x + 0.21 * k} ${y - 0.04 * k} L ${x} ${y - 0.04 * k} Z`, fill: "#347a3a" }),
  ];
  return s("g", {}, g);
}

function sheep(x, y, k = 1, flip = false) {
  const d = flip ? -1 : 1;
  return s(
    "g",
    {},
    s("ellipse", { cx: x, cy: y + 0.11 * k, rx: 0.15 * k, ry: 0.035 * k, fill: "rgba(40,70,20,0.25)" }),
    [-0.07, -0.02, 0.04, 0.08].map((dx) => s("rect", { x: x + dx * k * d - 0.012 * k, y: y + 0.03 * k, width: 0.024 * k, height: 0.08 * k, fill: "#3a3329" })),
    [[-0.07, 0], [0, -0.035], [0.07, 0], [-0.03, 0.03], [0.04, 0.03]].map(([dx, dy]) => s("circle", { cx: x + dx * k * d, cy: y + dy * k, r: 0.065 * k, fill: "#fbf8ef" })),
    s("ellipse", { cx: x + 0.14 * k * d, cy: y - 0.02 * k, rx: 0.045 * k, ry: 0.055 * k, fill: "#3a3329" }),
    s("circle", { cx: x - 0.02 * k * d, cy: y - 0.05 * k, r: 0.03 * k, fill: "#ffffff" }),
  );
}

function sheaf(x, y, k = 1) {
  const stalks = [-0.06, -0.03, 0, 0.03, 0.06].map((dx) => s("path", { d: `M ${x + dx * 0.4 * k} ${y + 0.12 * k} L ${x + dx * k} ${y - 0.16 * k}`, stroke: "#a8761c", "stroke-width": 0.018 * k, "stroke-linecap": "round" }));
  const ears = [-0.06, -0.03, 0, 0.03, 0.06].map((dx) => s("ellipse", { cx: x + dx * k, cy: y - 0.17 * k, rx: 0.018 * k, ry: 0.05 * k, fill: "#f6d76b", transform: `rotate(${dx * 220} ${x + dx * k} ${y - 0.17 * k})` }));
  return s("g", {}, stalks, ears, s("rect", { x: x - 0.04 * k, y: y + 0.0, width: 0.08 * k, height: 0.03 * k, fill: "#8a5a14", rx: 0.01 }));
}

function peak(x, y, w, hgt, snow = true) {
  const top = { x: x + w * 0.05, y: y - hgt };
  const parts = [
    s("path", { d: `M ${x - w / 2} ${y} L ${top.x} ${top.y} L ${x + w / 2} ${y} Z`, fill: "#7b8592" }),
    s("path", { d: `M ${top.x} ${top.y} L ${x + w / 2} ${y} L ${x + w * 0.12} ${y} Z`, fill: "#5b6470" }),
  ];
  if (snow) {
    const sy = top.y + hgt * 0.32;
    parts.push(s("path", { d: `M ${top.x} ${top.y} L ${top.x + w * 0.16} ${sy} L ${top.x + w * 0.05} ${sy - hgt * 0.06} L ${top.x - w * 0.04} ${sy + hgt * 0.02} L ${top.x - w * 0.15} ${sy} Z`, fill: "#f4f7fb" }));
  }
  return s("g", {}, parts);
}

function mound(x, y, w, hgt, a, b) {
  return s(
    "g",
    {},
    s("path", { d: `M ${x - w / 2} ${y} Q ${x - w * 0.25} ${y - hgt} ${x} ${y - hgt} Q ${x + w * 0.3} ${y - hgt} ${x + w / 2} ${y} Z`, fill: a }),
    s("path", { d: `M ${x + w * 0.05} ${y - hgt * 0.98} Q ${x + w * 0.3} ${y - hgt} ${x + w / 2} ${y} L ${x + w * 0.1} ${y} Z`, fill: b }),
  );
}

function bricks(x, y, k = 1) {
  const out = [];
  const w = 0.11 * k;
  const hh = 0.05 * k;
  for (let row = 0; row < 3; row++) {
    const n = 3 - row;
    for (let i = 0; i < n; i++) {
      const bx = x - (n * w) / 2 + i * w;
      const by = y - row * hh;
      out.push(s("rect", { x: bx + 0.004, y: by, width: w - 0.008, height: hh - 0.006, fill: i % 2 ? "#a8431c" : "#b9512a", stroke: "#7a2e12", "stroke-width": 0.006 }));
    }
  }
  return s("g", {}, out);
}

function terrainSymbol(kind) {
  const clip = "url(#hex-clip)";
  const base = s("polygon", { points: hexPoints(1), fill: `url(#g-${kind})` });
  let art = [];
  switch (kind) {
    case "forest":
      art = [
        [-0.5, -0.3, 0.9],
        [-0.12, -0.52, 0.8],
        [0.32, -0.42, 1],
        [0.6, -0.05, 0.85],
        [-0.62, 0.22, 1],
        [0.5, 0.42, 1.05],
        [-0.3, 0.62, 0.95],
        [0.1, 0.78, 0.8],
        [-0.72, 0.62, 0.7],
        [0.78, 0.38, 0.65],
      ]
        .sort((a, b) => a[1] - b[1])
        .map(([x, y, k]) => tree(x, y, k));
      art.unshift(s("ellipse", { cx: 0, cy: 0.1, rx: 0.52, ry: 0.4, fill: "#46883f", opacity: 0.6 }));
      break;
    case "hills":
      art = [
        mound(-0.45, -0.25, 0.8, 0.38, "#d27a46", "#b35a2b"),
        mound(0.42, -0.35, 0.9, 0.42, "#cf7343", "#ad5428"),
        mound(0.55, 0.55, 0.8, 0.36, "#d27a46", "#b35a2b"),
        mound(-0.5, 0.62, 0.9, 0.42, "#cc7041", "#a95226"),
        bricks(0.0, 0.82, 0.9),
        s("path", { d: "M -0.9 0.1 Q -0.6 0.02 -0.35 0.1", stroke: "#a6542c", "stroke-width": 0.03, fill: "none", opacity: 0.6 }),
        s("path", { d: "M 0.35 0.08 Q 0.6 0.0 0.9 0.1", stroke: "#a6542c", "stroke-width": 0.03, fill: "none", opacity: 0.6 }),
      ];
      break;
    case "pasture":
      art = [
        ...[
          [-0.6, -0.4],
          [0.55, -0.6],
          [0.7, 0.05],
          [-0.75, 0.2],
          [-0.15, 0.75],
          [0.35, 0.65],
          [-0.2, -0.72],
        ].map(([x, y]) => s("path", { d: `M ${x - 0.05} ${y} L ${x} ${y - 0.08} M ${x} ${y} L ${x + 0.02} ${y - 0.1} M ${x + 0.05} ${y} L ${x + 0.06} ${y - 0.07}`, stroke: "#4f8a2b", "stroke-width": 0.022, "stroke-linecap": "round" })),
        s("path", { d: "M -0.86 -0.05 Q -0.3 -0.2 0.2 -0.1 T 0.86 -0.2", stroke: "#b0d97a", "stroke-width": 0.05, fill: "none", opacity: 0.7 }),
        sheep(-0.35, -0.42, 1.05),
        sheep(0.42, -0.25, 0.9, true),
        sheep(-0.5, 0.48, 0.95, true),
        sheep(0.5, 0.52, 1.05),
      ];
      break;
    case "fields": {
      const rows = [];
      for (let i = -6; i <= 6; i++) {
        const y = i * 0.16;
        rows.push(s("path", { d: `M -1 ${y + 0.25} Q 0 ${y - 0.05} 1 ${y + 0.25}`, stroke: i % 2 ? "#c99628" : "#f2d266", "stroke-width": 0.06, fill: "none", opacity: 0.8 }));
      }
      art = [rows, sheaf(-0.5, -0.38, 1.1), sheaf(0.5, -0.4, 1), sheaf(-0.55, 0.55, 1), sheaf(0.55, 0.52, 1.1), sheaf(0.0, 0.8, 0.85)];
      break;
    }
    case "mountains":
      art = [
        peak(-0.42, -0.08, 0.9, 0.7),
        peak(0.38, -0.18, 1.0, 0.85),
        peak(-0.6, 0.72, 0.75, 0.55, false),
        peak(0.62, 0.78, 0.8, 0.6),
        peak(0.0, 0.95, 0.6, 0.35, false),
        s("circle", { cx: -0.1, cy: 0.5, r: 0.06, fill: "#4c5560" }),
        s("circle", { cx: 0.05, cy: 0.56, r: 0.04, fill: "#4c5560" }),
      ];
      break;
    case "desert":
      art = [
        s("path", { d: "M -1 -0.2 Q -0.5 -0.5 0 -0.25 T 1 -0.35 L 1 1 L -1 1 Z", fill: "#e2c27e", opacity: 0.7 }),
        s("path", { d: "M -1 0.45 Q -0.4 0.15 0.15 0.45 T 1 0.4 L 1 1 L -1 1 Z", fill: "#d4ad62", opacity: 0.7 }),
        s("path", { d: "M -0.75 -0.5 Q -0.45 -0.62 -0.15 -0.5", stroke: "#f6e6b6", "stroke-width": 0.03, fill: "none" }),
        s("path", { d: "M 0.25 0.62 Q 0.55 0.5 0.8 0.6", stroke: "#f6e6b6", "stroke-width": 0.03, fill: "none" }),
        s("g", { transform: "translate(0.55 -0.35)" }, s("rect", { x: -0.035, y: -0.2, width: 0.07, height: 0.3, rx: 0.035, fill: "#5f8a3a" }), s("path", { d: "M -0.02 -0.05 h -0.08 v -0.1", stroke: "#5f8a3a", "stroke-width": 0.05, fill: "none", "stroke-linecap": "round" }), s("path", { d: "M 0.02 -0.0 h 0.08 v -0.12", stroke: "#5f8a3a", "stroke-width": 0.05, fill: "none", "stroke-linecap": "round" })),
        s("ellipse", { cx: -0.55, cy: 0.42, rx: 0.09, ry: 0.05, fill: "#a88a56" }),
        s("ellipse", { cx: -0.45, cy: 0.46, rx: 0.05, ry: 0.03, fill: "#8f7547" }),
      ];
      break;
  }
  return s("symbol", { id: `t-${kind}`, viewBox: "-1 -1 2 2", overflow: "visible" }, s("g", { "clip-path": clip }, base, art));
}

// Small resource icons (cards, harbours, buttons): the art on a round badge of its terrain's colour.
const BADGE = { wood: ["#cfe8c0", "#4f8a3f"], brick: ["#f6d2bd", "#b9532a"], sheep: ["#a8d46a", "#5f9a2a"], straw: ["#f4dc8a", "#b98d14"], stone: ["#d6dde6", "#5d6876"] };
function resourceIcon(kind) {
  const g = [s("circle", { r: 0.76, fill: BADGE[kind][0], stroke: BADGE[kind][1], "stroke-width": 0.06 })];
  switch (kind) {
    case "wood":
      g.push(
        ...[
          [-0.3, 0.25],
          [0.3, 0.25],
          [0, -0.18],
        ].map(([x, y]) => s("g", {}, s("rect", { x: x - 0.32, y: y - 0.17, width: 0.64, height: 0.34, rx: 0.06, fill: "#8a5a2b" }), s("ellipse", { cx: x + 0.32, cy: y, rx: 0.12, ry: 0.17, fill: "#e2b77a", stroke: "#8a5a2b", "stroke-width": 0.04 }), s("ellipse", { cx: x + 0.32, cy: y, rx: 0.05, ry: 0.07, fill: "none", stroke: "#a8763f", "stroke-width": 0.025 }))),
      );
      break;
    case "brick":
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 3 - (row % 2); i++) {
          const x = -0.6 + i * 0.42 + (row % 2) * 0.21;
          g.push(s("rect", { x, y: 0.25 - row * 0.26, width: 0.38, height: 0.22, rx: 0.03, fill: (row + i) % 2 ? "#b44a22" : "#cf5f31", stroke: "#7a2e12", "stroke-width": 0.03 }));
        }
      }
      break;
    case "sheep":
      g.push(s("g", { transform: "translate(0 0.02)" }, sheep(0, 0, 3.1)));
      break;
    case "straw":
      g.push(s("g", { transform: "scale(3) translate(0 0.03)" }, sheaf(0, 0, 1.2)));
      break;
    case "stone":
      g.push(
        s("path", { d: "M -0.65 0.45 L -0.4 -0.1 L -0.05 -0.25 L 0.15 0.1 L 0 0.45 Z", fill: "#7c8794", stroke: "#4a525c", "stroke-width": 0.04 }),
        s("path", { d: "M -0.1 0.45 L 0.15 -0.05 L 0.45 -0.4 L 0.68 0.05 L 0.55 0.45 Z", fill: "#9aa4b0", stroke: "#4a525c", "stroke-width": 0.04 }),
        s("path", { d: "M 0.45 -0.4 L 0.52 -0.05 L 0.15 -0.05 Z", fill: "#c7cfd8" }),
        s("path", { d: "M -0.4 -0.1 L -0.3 0.15 L -0.05 -0.25 Z", fill: "#a9b2bd" }),
      );
      break;
  }
  return s("symbol", { id: `i-${kind}`, viewBox: "-0.8 -0.8 1.6 1.6", overflow: "visible" }, g);
}

// Development card icons.
function devIcon(kind) {
  const g = [];
  switch (kind) {
    case "knight":
      g.push(
        s("path", { d: "M 0 -0.7 L 0.55 -0.5 L 0.5 0.1 Q 0.4 0.55 0 0.75 Q -0.4 0.55 -0.5 0.1 L -0.55 -0.5 Z", fill: "#7a2a2a", stroke: "#3a1414", "stroke-width": 0.05 }),
        s("path", { d: "M 0 -0.55 L 0.4 -0.4 L 0.36 0.08 Q 0.28 0.42 0 0.58 Z", fill: "#a43a3a" }),
        s("path", { d: "M -0.08 -0.45 h 0.16 v 0.3 h 0.22 v 0.16 h -0.22 v 0.45 h -0.16 v -0.45 h -0.22 v -0.16 h 0.22 Z", fill: "#f1d58a" }),
      );
      break;
    case "victory":
      g.push(s("path", { d: "M 0 -0.72 L 0.18 -0.22 L 0.7 -0.22 L 0.28 0.1 L 0.44 0.62 L 0 0.3 L -0.44 0.62 L -0.28 0.1 L -0.7 -0.22 L -0.18 -0.22 Z", fill: "#f2c94c", stroke: "#a77a12", "stroke-width": 0.05 }));
      break;
    case "road_building":
      g.push(
        s("rect", { x: -0.6, y: -0.35, width: 0.95, height: 0.2, rx: 0.06, fill: "#9a6a35", stroke: "#5a3a18", "stroke-width": 0.04, transform: "rotate(-25)" }),
        s("rect", { x: -0.3, y: 0.15, width: 0.95, height: 0.2, rx: 0.06, fill: "#9a6a35", stroke: "#5a3a18", "stroke-width": 0.04, transform: "rotate(-25)" }),
        s("path", { d: "M 0.35 -0.62 l 0.12 0.2 l -0.06 0.04 l 0.16 0.24 l -0.32 -0.2 l 0.06 -0.04 Z", fill: "#5a6470" }),
      );
      break;
    case "plenty":
      g.push(
        s("path", { d: "M -0.65 0.45 Q -0.55 -0.2 0.05 -0.45 Q 0.45 -0.6 0.62 -0.35 Q 0.2 -0.2 0.05 0.1 Q -0.2 0.5 -0.65 0.45 Z", fill: "#d9a441", stroke: "#8a5f12", "stroke-width": 0.04 }),
        s("circle", { cx: 0.45, cy: -0.42, r: 0.14, fill: "#d3483a" }),
        s("circle", { cx: 0.62, cy: -0.18, r: 0.12, fill: "#7bb34a" }),
        s("circle", { cx: 0.3, cy: -0.18, r: 0.1, fill: "#f2c94c" }),
      );
      break;
    case "monopoly":
      g.push(
        s("path", { d: "M -0.6 0.35 L -0.6 -0.35 L -0.3 0 L 0 -0.5 L 0.3 0 L 0.6 -0.35 L 0.6 0.35 Z", fill: "#f2c94c", stroke: "#a77a12", "stroke-width": 0.05 }),
        s("rect", { x: -0.6, y: 0.35, width: 1.2, height: 0.18, fill: "#d9a92c", stroke: "#a77a12", "stroke-width": 0.05 }),
        s("circle", { cx: 0, cy: 0.05, r: 0.09, fill: "#c0392b" }),
      );
      break;
  }
  return s("symbol", { id: `d-${kind}`, viewBox: "-0.8 -0.8 1.6 1.6", overflow: "visible" }, g);
}

export function installDefs() {
  if (document.getElementById("catan-defs")) return;
  const defs = s(
    "defs",
    {},
    s("clipPath", { id: "hex-clip" }, s("polygon", { points: hexPoints(1) })),
    grad("g-forest", [
      [0, "#4f8f45"],
      [1, "#2d6330"],
    ]),
    grad("g-hills", [
      [0, "#e3925a"],
      [1, "#b45f32"],
    ]),
    grad("g-pasture", [
      [0, "#a9d466"],
      [1, "#78b143"],
    ]),
    grad("g-fields", [
      [0, "#f4d36a"],
      [1, "#d9a738"],
    ]),
    grad("g-mountains", [
      [0, "#a5aeb9"],
      [1, "#6f7985"],
    ]),
    grad("g-desert", [
      [0, "#f1dea8"],
      [1, "#dcbd78"],
    ]),
    grad("g-sea", [
      [0, "#3d8fc6"],
      [0.7, "#24679f"],
      [1, "#1a4f80"],
    ], { radial: true, r: 0.72 }),
    grad("g-token", [
      [0, "#fffaf0"],
      [1, "#efe2c4"],
    ], { radial: true, r: 0.7, cy: 0.35 }),
    grad("g-sand", [
      [0, "#f2dfa9"],
      [1, "#dcc07f"],
    ]),
    ["forest", "hills", "pasture", "fields", "mountains", "desert"].map(terrainSymbol),
    ["wood", "brick", "sheep", "straw", "stone"].map(resourceIcon),
    ["knight", "victory", "road_building", "plenty", "monopoly"].map(devIcon),
  );
  const svg = s("svg", { id: "catan-defs", width: 0, height: 0, style: { position: "absolute", width: "0", height: "0" }, "aria-hidden": "true" }, defs);
  document.body.prepend(svg);
}

const ICON_BOX = { x: -0.8, y: -0.8, width: 1.6, height: 1.6 };
export const resIcon = (kind, cls = "ricon") => s("svg", { class: cls, viewBox: "-0.8 -0.8 1.6 1.6" }, s("use", { href: `#i-${kind}`, ...ICON_BOX }));
export const devSvg = (kind, cls = "dicon") => s("svg", { class: cls, viewBox: "-0.8 -0.8 1.6 1.6" }, s("use", { href: `#d-${kind}`, ...ICON_BOX }));

// ------------------------------------------------------------------ the static island (once per layout)
const pipCount = (n) => (n ? 6 - Math.abs(7 - n) : 0);

export function numberToken(n, { x = 0, y = 0, r = 0.34, cls = "" } = {}) {
  const red = n === 6 || n === 8;
  const pips = pipCount(n);
  const dots = [];
  for (let i = 0; i < pips; i++) dots.push(s("circle", { cx: x + (i - (pips - 1) / 2) * 0.075, cy: y + r * 0.55, r: 0.028, fill: red ? "#c0281c" : "#2b2418" }));
  return s(
    "g",
    { class: `token ${cls}` },
    s("circle", { cx: x + 0.02, cy: y + 0.04, r, fill: "rgba(0,0,0,0.28)" }),
    s("circle", { cx: x, cy: y, r, fill: "url(#g-token)", stroke: "#b89c66", "stroke-width": 0.03 }),
    s("text", { x, y: y + 0.11, "text-anchor": "middle", class: `tok-n ${red ? "red" : ""}`, "font-size": n >= 10 ? 0.34 : 0.38 }, String(n)),
    dots,
  );
}

function seaArt() {
  const waves = [];
  const rng = mulberry(7);
  for (let i = 0; i < 46; i++) {
    const x = VB.x + rng() * VB.w;
    const y = VB.y + rng() * VB.h;
    if (Math.hypot(x, y) < 4.9) continue;
    const w = 0.25 + rng() * 0.3;
    waves.push(s("path", { d: `M ${x} ${y} q ${w / 2} -0.1 ${w} 0 q ${w / 2} 0.1 ${w} 0`, stroke: "rgba(255,255,255,0.28)", "stroke-width": 0.035, fill: "none", "stroke-linecap": "round" }));
  }
  return [s("rect", { x: VB.x, y: VB.y, width: VB.w, height: VB.h, fill: "url(#g-sea)" }), waves];
}

function mulberry(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function harbor(edge, kind) {
  const [a, b] = B.edges[edge];
  const p = vxy(a);
  const q = vxy(b);
  const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  const len = Math.hypot(m.x, m.y);
  const out = { x: m.x + (m.x / len) * 0.72, y: m.y + (m.y / len) * 0.72 };
  const plank = (from) => {
    const dx = out.x - from.x;
    const dy = out.y - from.y;
    const pts = [];
    for (let i = 1; i <= 3; i++) pts.push({ x: from.x + dx * (i * 0.2), y: from.y + dy * (i * 0.2) });
    return [
      s("line", { x1: from.x, y1: from.y, x2: from.x + dx * 0.72, y2: from.y + dy * 0.72, stroke: "#7a5230", "stroke-width": 0.1, "stroke-linecap": "round" }),
      s("line", { x1: from.x, y1: from.y, x2: from.x + dx * 0.72, y2: from.y + dy * 0.72, stroke: "#b8875a", "stroke-width": 0.055, "stroke-dasharray": "0.05 0.04" }),
    ];
  };
  const any = kind === "any";
  return s(
    "g",
    { class: "harbor" },
    plank(p),
    plank(q),
    s("circle", { cx: out.x + 0.02, cy: out.y + 0.04, r: 0.3, fill: "rgba(0,0,0,0.25)" }),
    s("circle", { cx: out.x, cy: out.y, r: 0.3, fill: any ? "#f7f1e1" : "#fffaf0", stroke: any ? "#6b5333" : RES_COLORS[kind], "stroke-width": 0.05 }),
    any ? s("text", { x: out.x, y: out.y + 0.035, "text-anchor": "middle", class: "harbor-t", "font-size": 0.2 }, "3:1") : [s("use", { href: `#i-${kind}`, x: out.x - 0.16, y: out.y - 0.21, width: 0.32, height: 0.32 }), s("text", { x: out.x, y: out.y + 0.22, "text-anchor": "middle", class: "harbor-t", "font-size": 0.13 }, "2:1")],
  );
}

export function islandSvg(layout) {
  const beach = B.hexes.map(([x, y]) => s("polygon", { points: hexPoints(1.16, x, y), fill: "url(#g-sand)" }));
  const beachEdge = B.hexes.map(([x, y]) => s("polygon", { points: hexPoints(1.24, x, y), fill: "#c9a96a" }));
  const tiles = B.hexes.map(([x, y], h) => {
    const t = layout.terrain[h];
    return s(
      "g",
      { class: `tile t-${t}`, "data-hex": h },
      s("use", { href: `#t-${t}`, x: x - 1, y: y - 1, width: 2, height: 2 }),
      s("polygon", { points: hexPoints(0.985, x, y), fill: "none", stroke: "rgba(255,255,255,0.22)", "stroke-width": 0.03 }),
      s("polygon", { points: hexPoints(1, x, y), fill: "none", stroke: "#6e5530", "stroke-width": 0.05, "stroke-linejoin": "round" }),
    );
  });
  const tokens = B.hexes.map(([x, y], h) => (layout.number[h] ? s("g", { class: "tok-wrap", "data-hex": h }, numberToken(layout.number[h], { x, y })) : null));
  return s("g", { class: "island", "data-layout": JSON.stringify(layout) }, seaArt(), beachEdge, beach, layout.harbors.map(([e, k]) => harbor(e, k)), tiles, tokens);
}

// ------------------------------------------------------------------ pieces
export function roadPiece(e, color, extra = {}) {
  const m = exy(e);
  const c = COLORS[color];
  return s(
    "g",
    { class: "road", transform: `translate(${m.x} ${m.y}) rotate(${m.angle})`, ...extra },
    s(
      "g",
      { class: "body" },
      s("rect", { x: -0.37, y: -0.1, width: 0.74, height: 0.2, rx: 0.06, fill: c.dark }),
      s("rect", { x: -0.35, y: -0.095, width: 0.7, height: 0.15, rx: 0.05, fill: c.fill }),
      s("rect", { x: -0.31, y: -0.08, width: 0.62, height: 0.04, rx: 0.02, fill: c.light, opacity: 0.6 }),
    ),
  );
}

export function townPiece(kind, color, x = 0, y = 0, extra = {}) {
  const c = COLORS[color];
  const body =
    kind === 2
      ? [
          s("path", { d: "M -0.3 0.17 L -0.3 -0.06 L -0.12 -0.06 L -0.12 -0.2 L 0.02 -0.34 L 0.16 -0.2 L 0.16 -0.06 L 0.3 -0.06 L 0.3 0.17 Z", fill: c.fill, stroke: c.dark, "stroke-width": 0.035, "stroke-linejoin": "round" }),
          s("path", { d: "M -0.12 -0.06 L 0.16 -0.06", stroke: c.dark, "stroke-width": 0.025 }),
          s("path", { d: "M 0.02 -0.34 L 0.16 -0.2 L 0.16 0.17 L 0.3 0.17 L 0.3 -0.06 L 0.16 -0.06", fill: "rgba(0,0,0,0.12)" }),
          s("rect", { x: -0.23, y: 0.0, width: 0.07, height: 0.08, fill: c.dark, opacity: 0.55 }),
          s("rect", { x: -0.02, y: -0.16, width: 0.07, height: 0.08, fill: c.dark, opacity: 0.55 }),
          s("rect", { x: 0.19, y: 0.02, width: 0.06, height: 0.15, fill: c.dark, opacity: 0.55 }),
        ]
      : [
          s("path", { d: "M -0.17 0.15 L -0.17 -0.05 L 0 -0.2 L 0.17 -0.05 L 0.17 0.15 Z", fill: c.fill, stroke: c.dark, "stroke-width": 0.035, "stroke-linejoin": "round" }),
          s("path", { d: "M 0 -0.2 L 0.17 -0.05 L 0.17 0.15 L 0.04 0.15 Z", fill: "rgba(0,0,0,0.13)" }),
          s("rect", { x: -0.05, y: 0.03, width: 0.07, height: 0.12, fill: c.dark, opacity: 0.55 }),
        ];
  return s("g", { class: `town k${kind}`, transform: `translate(${x} ${y}) scale(1.3)`, ...extra }, s("g", { class: "body" }, s("ellipse", { cx: 0.03, cy: kind === 2 ? 0.19 : 0.17, rx: kind === 2 ? 0.33 : 0.2, ry: 0.06, fill: "rgba(0,0,0,0.3)" }), body));
}

export function robberPiece(x, y, extra = {}) {
  return s(
    "g",
    { class: "robber", transform: `translate(${x} ${y})`, ...extra },
    s(
      "g",
      { class: "body" },
    s("ellipse", { cx: 0.03, cy: 0.3, rx: 0.2, ry: 0.06, fill: "rgba(0,0,0,0.35)" }),
    s("path", { d: "M -0.17 0.3 Q -0.19 0.02 -0.08 -0.08 L 0.08 -0.08 Q 0.19 0.02 0.17 0.3 Z", fill: "#3b3a40", stroke: "#18171b", "stroke-width": 0.03 }),
    s("circle", { cx: 0, cy: -0.17, r: 0.12, fill: "#3b3a40", stroke: "#18171b", "stroke-width": 0.03 }),
    s("path", { d: "M -0.1 -0.19 h 0.2", stroke: "#e9e1d0", "stroke-width": 0.035, "stroke-linecap": "round", opacity: 0.9 }),
    s("path", { d: "M -0.12 0.06 Q 0 0.12 0.12 0.06", stroke: "#57565e", "stroke-width": 0.04, fill: "none" }),
    s("ellipse", { cx: -0.05, cy: -0.22, rx: 0.04, ry: 0.025, fill: "rgba(255,255,255,0.25)" }),
    ),
  );
}

// Where the robber stands on a hex (beside the number token).
export const robberSpot = (h, layout) => {
  const c = hxy(h);
  return layout && !layout.number[h] ? { x: c.x, y: c.y } : { x: c.x - 0.5, y: c.y + 0.02 };
};
