// All art is drawn here, from the tile data: a field background, roads, cities with walls, monasteries, villages and
// the followers. Each tile kind becomes one <g id="tile-X"> in a hidden <defs> (printed orientation, 100 x 100); the
// board and every thumbnail just <use> it (rotated), so a board of 72 tiles is 72 elements, not thousands.

import { s } from "/static/shared/dom.js";
import { SHAPES } from "./shapes.js";

export const PLAYER_COLOR = { red: "#d8473c", blue: "#3f7fdb", green: "#3fa653", yellow: "#e8c53a", black: "#3a3a44" };

const f = (n) => Math.round(n * 10) / 10;

// ------------------------------------------------------------------ cities
// The outline of a city and its wall come from shapes.js (traced from the distribution sheet): a fill, and the runs of
// wall along the edge that is not the tile border.
const sameSides = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const shapeOf = (tile, piece) => SHAPES[tile.key].cities.find((c) => sameSides(c.sides, piece.sides));

function cityFill(shape) {
  const g = s("g", {});
  g.append(s("path", { d: shape.fill, fill: "url(#cv-sand)" }));
  g.append(s("path", { d: shape.fill, fill: "url(#cv-roofs)" }));
  return g;
}

function cityWall(shape) {
  const g = s("g", {});
  for (const d of shape.walls) {
    g.append(s("path", { d, fill: "none", stroke: "#5c3f1c", "stroke-width": 7.5, "stroke-linecap": "round", "stroke-linejoin": "round" }));
    g.append(s("path", { d, fill: "none", stroke: "#c8a45e", "stroke-width": 4.4, "stroke-linecap": "round", "stroke-linejoin": "round", "stroke-dasharray": "5 3.4" }));
  }
  return g;
}

function shieldNode(x, y, upright) {
  return s("g", { transform: `translate(${f(x)} ${f(y)})${upright ? ` rotate(${-upright})` : ""}` }, s("path", { d: "M-8,-9 H8 V2 C8,8 3,11 0,13 C-3,11 -8,8 -8,2 Z", fill: "#2f62b8", stroke: "#f6f0dc", "stroke-width": 1.6, "stroke-linejoin": "round" }), s("path", { d: "M-8,-2 H8 M0,-9 V13", stroke: "#f6f0dc", "stroke-width": 2.4 }));
}

function rotatePoint(x, y, turns) {
  for (let i = 0; i < turns; i++) [x, y] = [100 - y, x];
  return [x, y];
}

// ------------------------------------------------------------------ roads
const roadPath = (tile, piece) => SHAPES[tile.key].roads.find((r) => sameSides(r.sides, piece.sides)).d;

function houses(cx, cy, n = 3, seed = 0) {
  const out = [];
  const spots = [[-9, -8], [8, -6], [-2, 9], [10, 8], [-10, 8]];
  for (let i = 0; i < n; i++) {
    const [dx, dy] = spots[(i + seed) % spots.length];
    out.push(s("g", { transform: `translate(${cx + dx} ${cy + dy})` }, s("rect", { x: -4.2, y: -2, width: 8.4, height: 6.4, fill: "#f0e2bd", stroke: "#6d4f2b", "stroke-width": 1 }), s("path", { d: "M-5.6,-1.8 L0,-7 L5.6,-1.8 Z", fill: "#c4452e", stroke: "#6d4f2b", "stroke-width": 1, "stroke-linejoin": "round" })));
  }
  return out;
}

function monasteryNode() {
  return s(
    "g",
    {},
    s("ellipse", { cx: 50, cy: 62, rx: 25, ry: 6, fill: "#2d4d1c", "fill-opacity": 0.25 }),
    s("rect", { x: 30, y: 40, width: 31, height: 21, fill: "#efe2c0", stroke: "#5c3f1c", "stroke-width": 1.6 }),
    s("path", { d: "M26,41 L45.5,24 L65,41 Z", fill: "#c4452e", stroke: "#5c3f1c", "stroke-width": 1.6, "stroke-linejoin": "round" }),
    s("rect", { x: 61, y: 27, width: 11, height: 34, fill: "#e6d6ac", stroke: "#5c3f1c", "stroke-width": 1.6 }),
    s("path", { d: "M59,28 L66.5,14 L74,28 Z", fill: "#a8341f", stroke: "#5c3f1c", "stroke-width": 1.6, "stroke-linejoin": "round" }),
    s("path", { d: "M66.5,14 V6 M63.5,9 H69.5", stroke: "#5c3f1c", "stroke-width": 1.6, "stroke-linecap": "round" }),
    s("path", { d: "M40,61 V50 A4.6,4.6 0 0 1 49.2,50 V61 Z", fill: "#6a4a26" }),
    s("rect", { x: 63.8, y: 40, width: 5.4, height: 7, rx: 2.4, fill: "#6a4a26" }),
  );
}

// ------------------------------------------------------------------ one tile
// `tile-X-r` is the tile turned r quarter turns: the ground (fields, roads, walls) is turned, the little things that
// stand on it (the monastery, village houses, pennants) keep their upright look at their turned positions.
export function tileGroup(tile, rot) {
  const g = s("g", { id: `tile-${tile.key}-${rot}` });
  const ground = s("g", { transform: rot ? `rotate(${90 * rot} 50 50)` : null, "clip-path": "url(#cv-clip)" });
  ground.append(s("rect", { width: 100, height: 100, fill: "url(#cv-grass)" }));
  ground.append(s("rect", { width: 100, height: 100, fill: "url(#cv-tufts)" }));
  const roads = tile.pieces.filter((p) => p.kind === "road");
  for (const r of roads) ground.append(s("path", { d: roadPath(tile, r), fill: "none", stroke: "#a58a57", "stroke-width": 12.8, "stroke-linecap": "butt", "stroke-linejoin": "round" }));
  for (const r of roads) ground.append(s("path", { d: roadPath(tile, r), fill: "none", stroke: "#eadcb4", "stroke-width": 8.6, "stroke-linecap": "butt", "stroke-linejoin": "round" }));
  const cities = tile.pieces.filter((p) => p.kind === "city").map((p) => shapeOf(tile, p));
  for (const c of cities) ground.append(cityFill(c)); // all the fills first: two cities may touch at a corner
  for (const c of cities) ground.append(cityWall(c));
  g.append(ground);
  if (tile.pieces.some((p) => p.kind === "city" && p.shield)) {
    const [x, y] = rotatePoint(...SHAPES[tile.key].shield, rot);
    g.append(shieldNode(x, y, 0));
  }
  if (tile.pieces.some((p) => p.kind === "monastery")) g.append(monasteryNode());
  const villages = roads.filter((r) => r.end === "village");
  if (villages.length) {
    const [vx, vy] = SHAPES[tile.key].village;
    g.append(s("circle", { cx: vx, cy: vy, r: villages.length > 2 ? 10 : 8, fill: "#d9c690", stroke: "#a58a57", "stroke-width": 1.4 }));
    g.append(...houses(vx, vy, villages.length > 2 ? 3 : 2, tile.key.charCodeAt(0)));
  }
  g.append(s("rect", { width: 100, height: 100, fill: "none", stroke: "#10200a", "stroke-opacity": 0.6, "stroke-width": 2 }));
  g.append(s("rect", { x: 1.5, y: 1.5, width: 97, height: 97, fill: "none", stroke: "#fff", "stroke-opacity": 0.16, "stroke-width": 1.2 }));
  return g;
}

// ------------------------------------------------------------------ followers
// A pawn with a round head and spread arms; farmers lie on their side (rotate 90).
const MEEPLE = "M0,-4 C-3.6,-4 -5.6,-3 -7,-1 L-13,5 L-10,8 L-6.4,5 L-8.4,13.5 L-1.6,13.5 L0,9.4 L1.6,13.5 L8.4,13.5 L6.4,5 L10,8 L13,5 L7,-1 C5.6,-3 3.6,-4 0,-4 Z";

function defsNode(config) {
  const d = s("defs", {});
  d.append(
    s("clipPath", { id: "cv-clip" }, s("rect", { width: 100, height: 100 })),
    s("linearGradient", { id: "cv-sandg", x1: 0, y1: 0, x2: 1, y2: 1 }, s("stop", { offset: 0, "stop-color": "#e6c88c" }), s("stop", { offset: 1, "stop-color": "#cfa763" })),
    s("pattern", { id: "cv-sand", width: 100, height: 100, patternUnits: "userSpaceOnUse" }, s("rect", { width: 100, height: 100, fill: "url(#cv-sandg)" })),
    s(
      "pattern",
      { id: "cv-roofs", width: 17, height: 15, patternUnits: "userSpaceOnUse" },
      s("rect", { x: 1.5, y: 7, width: 5.4, height: 4.4, fill: "#f1e3bd", opacity: 0.85 }),
      s("path", { d: "M0.6,7.2 L4.2,3.4 L7.8,7.2 Z", fill: "#c4452e", opacity: 0.85 }),
      s("rect", { x: 10, y: 2.4, width: 4.6, height: 3.8, fill: "#f1e3bd", opacity: 0.7 }),
      s("path", { d: "M9.2,2.6 L12.3,-0.6 L15.4,2.6 Z", fill: "#b13a26", opacity: 0.7 }),
    ),
    s("linearGradient", { id: "cv-grassg", x1: 0, y1: 0, x2: 1, y2: 1 }, s("stop", { offset: 0, "stop-color": "#a6cb5e" }), s("stop", { offset: 1, "stop-color": "#86b247" })),
    s("pattern", { id: "cv-grass", width: 100, height: 100, patternUnits: "userSpaceOnUse" }, s("rect", { width: 100, height: 100, fill: "url(#cv-grassg)" })),
    s(
      "pattern",
      { id: "cv-tufts", width: 33, height: 29, patternUnits: "userSpaceOnUse" },
      s("path", { d: "M5,9 l1.4,-4 M6.6,9 l0.2,-5 M8.2,9 l-1.2,-3.6", stroke: "#5f8a2b", "stroke-width": 1, "stroke-linecap": "round", fill: "none", opacity: 0.6 }),
      s("path", { d: "M22,23 l1.4,-4 M23.6,23 l0.2,-5 M25.2,23 l-1.2,-3.6", stroke: "#5f8a2b", "stroke-width": 1, "stroke-linecap": "round", fill: "none", opacity: 0.55 }),
      s("circle", { cx: 18, cy: 8, r: 0.9, fill: "#f4ecb0", opacity: 0.5 }),
    ),
    s("g", { id: "meeple" }, s("circle", { cx: 0, cy: -9, r: 5.6, class: "mp-body" }), s("path", { d: MEEPLE, class: "mp-body" }), s("path", { d: MEEPLE, class: "mp-shade" }), s("circle", { cx: 0, cy: -9, r: 5.6, class: "mp-shade" })),
  );
  for (const key of config.tile_order) for (let r = 0; r < 4; r++) d.append(tileGroup(config.tiles[key], r));
  return d;
}

let installed = false;
export function installDefs(config) {
  if (installed) return;
  installed = true;
  const svg = s("svg", { width: 0, height: 0, style: { position: "absolute" }, "aria-hidden": "true", id: "cv-defs" }, defsNode(config));
  document.body.prepend(svg);
}

// A stand-alone picture of a tile (the dock, the tile guide), turned `rot` quarter turns.
export function tileSvg(key, rot = 0, size = 80, cls = "") {
  return s("svg", { class: `tile-svg ${cls}`, viewBox: "-3 -3 106 106", width: size, height: size, "aria-hidden": "true" }, s("use", { href: `#tile-${key}-${rot}` }));
}

// A follower: `lying` for a farmer.
export function meepleSvg(color, size = 22, lying = false, cls = "") {
  return s("svg", { class: `meeple-svg c-${color} ${cls}`, viewBox: "-16 -16 32 32", width: size, height: size, "aria-hidden": "true" }, s("use", { href: "#meeple", transform: lying ? "rotate(90)" : "translate(0 1)" }));
}
