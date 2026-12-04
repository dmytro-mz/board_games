// Hex geometry and drawing: tiles, the player's environment as a pan/zoom SVG, mini maps.
//
// Axial coordinates (q, r), pointy-top hexes of circumradius R in "world" units. Direction d (0..5, clockwise from
// north-east) has its edge between corner d and corner d+1, corner k at angle -90 + 60k degrees.
// Terrain textures are patterns in world space, so neighbouring tiles of one terrain run on into each other.

import { morph, s } from "/static/shared/dom.js";
import { TERRAIN_COLOR } from "./art.js";

export const R = 100;
export const SQ3 = Math.sqrt(3);
export const DIRS = [[1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1]];
export const key = (q, r) => `${q},${r}`;
export const hexXY = (q, r) => ({ x: R * SQ3 * (q + r / 2), y: R * 1.5 * r });
export const neighbor = (q, r, d) => [q + DIRS[d][0], r + DIRS[d][1]];

const corner = (cx, cy, k, rad = R) => {
  const a = ((-90 + 60 * k) * Math.PI) / 180;
  return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
};
const f = (n) => Math.round(n * 10) / 10;
const pts = (list) => list.map(([x, y]) => `${f(x)},${f(y)}`).join(" ");
export const hexPoints = (cx, cy, rad = R) => pts(Array.from({ length: 6 }, (_, k) => corner(cx, cy, k, rad)));

// ------------------------------------------------------------------ one tile
// Where the tile's terrain changes: the first edge of the second terrain (the split is always three and three).
function split(edges) {
  if (edges.every((e) => e === edges[0])) return null;
  const start = edges.findIndex((e, i) => e !== edges[(i + 5) % 6]);
  return { start, second: edges[start], first: edges[(start + 3) % 6] };
}

// A soft wavy line from corner `a` to the opposite corner, used as the border between two terrains.
function wave(cx, cy, a, forward) {
  const p0 = corner(cx, cy, a);
  const p1 = corner(cx, cy, a + 3);
  const [dx, dy] = [p1[0] - p0[0], p1[1] - p0[1]];
  const len = Math.hypot(dx, dy);
  const [nx, ny] = [-dy / len, dx / len];
  const k = (forward ? 1 : -1) * 0.2 * R;
  const c1 = [p0[0] + dx * 0.3 + nx * k, p0[1] + dy * 0.3 + ny * k];
  const c2 = [p0[0] + dx * 0.7 - nx * k, p0[1] + dy * 0.7 - ny * k];
  return { p0, p1, d: `C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p1[0])},${f(p1[1])}`, back: `C${f(c2[0])},${f(c2[1])} ${f(c1[0])},${f(c1[1])} ${f(p0[0])},${f(p0[1])}` };
}

export function tileArt(edges, cx, cy) {
  const sp = split(edges);
  const first = sp ? sp.first : edges[0];
  const out = [s("polygon", { class: "t-base", points: hexPoints(cx, cy), fill: `url(#pat-${first})` })];
  if (sp) {
    const st = sp.start;
    // the second terrain covers corners st .. st+3; its border runs from corner st+3 back to corner st
    const w = wave(cx, cy, st, true);
    const poly = [1, 2].map((i) => corner(cx, cy, st + i));
    const region = `M${f(w.p0[0])},${f(w.p0[1])} L${poly.map(([x, y]) => `${f(x)},${f(y)}`).join(" L")} L${f(w.p1[0])},${f(w.p1[1])} ${w.back}`;
    out.push(s("path", { class: "t-second", d: region, fill: `url(#pat-${sp.second})` }));
    const line = `M${f(w.p0[0])},${f(w.p0[1])} ${w.d}`;
    out.push(s("path", { d: line, fill: "none", stroke: "#10201a", "stroke-opacity": 0.14, "stroke-width": 11, "stroke-linecap": "round" }));
    out.push(s("path", { d: line, fill: "none", stroke: "#fff", "stroke-opacity": 0.28, "stroke-width": 3.4, "stroke-linecap": "round" }));
  }
  return out;
}

// Where the animal icons of a tile sit (relative to its centre): one big, or two or three smaller.
export function iconSpots(n, keystone, big = false) {
  if (big) {
    if (keystone || n === 1) return [[0, 0, 42]];
    if (n === 2) return [[-36, 2, 34], [36, 2, 34]];
    return [[0, -32, 30], [-37, 22, 30], [37, 22, 30]];
  }
  if (keystone) return [[0, 0, 33]];
  if (n === 1) return [[0, 0, 31]];
  if (n === 2) return [[-30, 2, 26], [30, 2, 26]];
  return [[0, -27, 24], [-30, 19, 24], [30, 19, 24]];
}

// The tile drawn at world centre (cx, cy). `info` is the catalogue entry; `edges` the terrain on each direction.
export function tileNode(info, edges, cx, cy, { token = null, id = null, cls = "", icons = true, big = false } = {}) {
  const parts = [
    s("polygon", { class: "t-shadow", points: hexPoints(cx, cy + 6, R - 1), fill: "#06120d", "fill-opacity": 0.34 }),
    ...tileArt(edges, cx, cy),
    s("polygon", { class: "t-rim", points: hexPoints(cx, cy, R - 3.5), fill: "none", stroke: "#fff", "stroke-opacity": 0.3, "stroke-width": 2.6, "stroke-linejoin": "round" }),
    s("polygon", { class: "t-edge", points: hexPoints(cx, cy, R - 0.8), fill: "none", stroke: "#0b1a14", "stroke-opacity": 0.6, "stroke-width": 2.2, "stroke-linejoin": "round" }),
  ];
  if (icons && info) {
    const spots = iconSpots(info.animals.length, info.keystone, big);
    const g = s("g", { class: `icons${token ? " covered" : ""}`, transform: `translate(${f(cx)} ${f(cy)})` });
    info.animals.forEach((a, i) => {
      const [x, y, r] = spots[i];
      g.append(s("use", { href: `#ic-${a}`, x: x - r, y: y - r, width: r * 2, height: r * 2 }));
      if (info.keystone) g.append(s("use", { href: "#cone-white", x: x + r * 0.45, y: y + r * 0.25, width: r * 0.52, height: r * 0.88, class: "keycone" }));
    });
    parts.push(g);
  }
  if (token) parts.push(s("g", { class: "tok", transform: `translate(${f(cx)} ${f(cy)})` }, s("use", { href: `#tok-${token}`, x: -40, y: -40, width: 80, height: 80 })));
  return s("g", { class: `tile ${cls}`, "data-key": id }, parts);
}

// A stand-alone drawing of a tile (the market, the hand, flying copies), centred in a 200 x 210 box.
export function tileSvg(info, edges, { token = null, size = 80, cls = "", icons = true } = {}) {
  return s("svg", { class: `tile-svg ${cls}`, viewBox: "-104 -104 208 212", width: size, height: Math.round((size * 212) / 208), "aria-hidden": "true" }, tileNode(info, edges, 0, 0, { token, icons, big: size <= 130 }));
}

export const tokenSvg = (animal, size = 40, cls = "") => s("svg", { class: `token-svg ${cls}`, viewBox: "-52 -52 104 104", width: size, height: size, "aria-hidden": "true" }, s("use", { href: `#tok-${animal}`, x: -50, y: -50, width: 100, height: 100 }));
export const natureSvg = (size = 28, cls = "") => s("svg", { class: `token-svg ${cls}`, viewBox: "-52 -52 104 104", width: size, height: size, "aria-hidden": "true" }, s("use", { href: "#nature", x: -50, y: -50, width: 100, height: 100 }));
export const iconSvg = (animal, size = 24, cls = "") => s("svg", { class: `token-svg ${cls}`, viewBox: "-52 -52 104 104", width: size, height: size, "aria-hidden": "true" }, s("use", { href: `#ic-${animal}`, x: -50, y: -50, width: 100, height: 100 }));

// ------------------------------------------------------------------ corridors (for highlighting only; the server scores)
export function corridors(board, tiles) {
  const edges = new Map();
  for (const [q, r, id, rot] of board) edges.set(key(q, r), rotated(tiles[id].edges, rot));
  const best = {};
  for (const terrain of new Set([...edges.values()].flat())) {
    const left = new Set([...edges].filter(([, e]) => e.includes(terrain)).map(([k]) => k));
    let top = [];
    while (left.size) {
      const start = left.values().next().value;
      left.delete(start);
      const seen = [start];
      for (let i = 0; i < seen.length; i++) {
        const [q, r] = seen[i].split(",").map(Number);
        for (let d = 0; d < 6; d++) {
          const nk = key(...neighbor(q, r, d));
          if (left.has(nk) && edges.get(seen[i])[d] === terrain && edges.get(nk)[(d + 3) % 6] === terrain) {
            left.delete(nk);
            seen.push(nk);
          }
        }
      }
      if (seen.length > top.length) top = seen;
    }
    best[terrain] = new Set(top);
  }
  return best;
}

export const rotated = (edges, rot) => Array.from({ length: 6 }, (_, d) => edges[(d - rot + 6) % 6]);

// ------------------------------------------------------------------ mini map
export function miniMap(board, tiles, { size = 96 } = {}) {
  const cells = board.map(([q, r, id, rot, token]) => ({ ...hexXY(q, r), edges: rotated(tiles[id].edges, rot), token, id, q, r }));
  if (!cells.length) return s("svg", {});
  const xs = cells.map((c) => c.x);
  const ys = cells.map((c) => c.y);
  const [x0, x1, y0, y1] = [Math.min(...xs) - R, Math.max(...xs) + R, Math.min(...ys) - R, Math.max(...ys) + R];
  const w = x1 - x0;
  const h = y1 - y0;
  const span = Math.max(w, h * 1.1, R * 6);
  const svg = s("svg", { class: "mini", viewBox: `${f(x0 - (span - w) / 2)} ${f(y0 - (span - h) / 2)} ${f(span)} ${f(span)}`, width: size, height: size, "aria-hidden": "true" });
  for (const c of cells) {
    const sp = split(c.edges);
    const g = s("g", { class: "mini-tile" });
    g.append(s("polygon", { points: hexPoints(c.x, c.y, R - 4), fill: TERRAIN_COLOR[sp ? sp.first : c.edges[0]], stroke: "#0b1a14", "stroke-opacity": 0.55, "stroke-width": 6 }));
    if (sp) {
      const st = sp.start;
      const poly = [0, 1, 2, 3].map((i) => corner(c.x, c.y, st + i, R - 4));
      g.append(s("polygon", { points: pts(poly), fill: TERRAIN_COLOR[sp.second] }));
    }
    if (c.token) g.append(s("circle", { cx: c.x, cy: c.y, r: 34, fill: "var(--" + c.token + ")", stroke: "#fff6df", "stroke-width": 7 }));
    svg.append(g);
  }
  return svg;
}

// ------------------------------------------------------------------ the environment: a pan/zoom board
export class BoardView {
  constructor(host, { onSpot, onTarget, onGhost, onFit } = {}) {
    this.host = host;
    this.cb = { onSpot, onTarget, onGhost, onFit };
    this.cam = { k: 1, x: 0, y: 0 };
    this.user = null; // a camera the player set by hand; null = fit automatically
    this.box = { w: 800, h: 600 };
    this.bounds = null;
    this.gSpots = s("g", { class: "layer spots" });
    this.gTiles = s("g", { class: "layer tiles" });
    this.gFx = s("g", { class: "layer fx" });
    this.gCam = s("g", { class: "camera" }, this.gSpots, this.gTiles, this.gFx);
    this.svg = s("svg", { class: "board-svg", width: "100%", height: "100%", role: "img", "aria-label": "Environment" }, this.gCam);
    host.replaceChildren(this.svg);
    this.watch();
    this.pan();
    this.fitted = false;
  }

  watch() {
    this.ro = new ResizeObserver(() => {
      const r = this.host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      this.box = { w: r.width, h: r.height };
      this.svg.setAttribute("viewBox", `0 0 ${f(r.width)} ${f(r.height)}`);
      this.place(false);
    });
    this.ro.observe(this.host);
  }

  destroy() {
    this.ro.disconnect();
  }

  // The camera that shows every tile and open spot with a margin.
  autoCam() {
    const b = this.bounds;
    if (!b) return { k: 0.6, x: this.box.w / 2, y: this.box.h / 2 };
    const pad = R * 0.85;
    const w = b.x1 - b.x0 + 2 * pad;
    const h = b.y1 - b.y0 + 2 * pad;
    const room = this.box.w < 700 ? 46 : 0; // on a phone the zoom buttons take the right edge
    const usable = this.box.w - room;
    const k = Math.min(usable / w, this.box.h / h, 0.95);
    return { k, x: usable / 2 - ((b.x0 + b.x1) / 2) * k, y: this.box.h / 2 - ((b.y0 + b.y1) / 2) * k };
  }

  place(animate = true) {
    const cam = this.user || this.autoCam();
    this.cam = cam;
    this.gCam.style.transition = animate && this.fitted ? "transform 520ms cubic-bezier(.3,.7,.2,1)" : "none";
    this.gCam.style.transform = `translate(${f(cam.x)}px, ${f(cam.y)}px) scale(${cam.k.toFixed(4)})`;
    this.fitted = true;
    this.cb.onFit?.(!!this.user);
  }

  fit() {
    this.user = null;
    this.place(true);
  }

  zoom(factor, at = { x: this.box.w / 2, y: this.box.h / 2 }) {
    const c = this.user || this.cam;
    const k = Math.min(2.2, Math.max(0.18, c.k * factor));
    const ratio = k / c.k;
    this.user = { k, x: at.x - (at.x - c.x) * ratio, y: at.y - (at.y - c.y) * ratio };
    this.place(false);
  }

  pan() {
    const pointers = new Map();
    let moved = 0;
    let pinch = 0;
    const local = (e) => {
      const r = this.host.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    this.svg.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      pointers.set(e.pointerId, local(e));
      moved = 0;
      pinch = 0;
    });
    this.svg.addEventListener("pointermove", (e) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const now = local(e);
      pointers.set(e.pointerId, now);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this.zoom(d / pinch, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        pinch = d;
        moved = 99;
        return;
      }
      moved += Math.abs(now.x - prev.x) + Math.abs(now.y - prev.y);
      if (moved < 7) return;
      this.svg.setPointerCapture?.(e.pointerId);
      this.host.classList.add("panning");
      const c = this.user || { ...this.cam };
      this.user = { k: c.k, x: c.x + now.x - prev.x, y: c.y + now.y - prev.y };
      this.place(false);
    });
    const up = (e) => {
      pointers.delete(e.pointerId);
      pinch = 0;
      if (!pointers.size) setTimeout(() => this.host.classList.remove("panning"), 0);
    };
    this.svg.addEventListener("pointerup", up);
    this.svg.addEventListener("pointercancel", up);
    this.svg.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.zoom(Math.exp(-e.deltaY * 0.0012), local(e));
    }, { passive: false });
    // a drag that moved must not count as a click on a spot
    this.svg.addEventListener("click", (e) => {
      if (moved > 7) {
        e.stopPropagation();
        e.preventDefault();
        moved = 0;
      }
    }, true);
  }

  // model: { tiles: [[q, r, id, rot, token]], catalogue, spots: [[q,r]], ghost: {q,r,rot,id}|null, targets: [[q,r]],
  //          held: Set, highlight: Set, mark: {q,r}|null, onSpot, onTarget }
  render(m) {
    const tiles = m.tiles;
    const cells = tiles.map(([q, r, id, rot, token, pending]) => ({ q, r, id, rot, token, pending, ...hexXY(q, r) }));
    const info = m.catalogue;
    const tileNodes = cells.map((c) => {
      const k = key(c.q, c.r);
      const cls = `${m.held?.has(k) ? "held" : ""}${m.highlight?.size ? (m.highlight.has(k) ? " lit" : " dim") : ""}${m.mark && m.mark.q === c.q && m.mark.r === c.r ? " last" : ""}${c.pending ? " pending" : ""}`;
      return tileNode(info[c.id], rotated(info[c.id].edges, c.rot), c.x, c.y, { token: m.heldTok?.has(k) ? null : c.token, id: `t${k}`, cls });
    });
    morph(this.gTiles, tileNodes);
    // open spots (where a tile may go)
    const spotNodes = (m.spots || []).map(([q, r]) => {
      const { x, y } = hexXY(q, r);
      const here = m.ghost && m.ghost.q === q && m.ghost.r === r;
      return s("polygon", { class: `spot${here ? " chosen" : ""}`, "data-key": `s${key(q, r)}`, points: hexPoints(x, y, R - 7), onclick: () => (m.onSpot || this.cb.onSpot)?.(q, r) });
    });
    morph(this.gSpots, spotNodes);
    // the preview of the tile being placed, and the rings around tiles that can take the token
    const fx = [];
    if (m.ghost) {
      const { x, y } = hexXY(m.ghost.q, m.ghost.r);
      const edges = rotated(info[m.ghost.id].edges, m.ghost.rot);
      const g = tileNode(info[m.ghost.id], edges, x, y, { token: m.ghost.token || null, id: "ghost", cls: "ghost" });
      g.addEventListener("click", () => (m.onGhost || this.cb.onGhost)?.());
      fx.push(g);
      // which edges meet an equal terrain next door
      const around = new Map(cells.map((c) => [key(c.q, c.r), rotated(info[c.id].edges, c.rot)]));
      for (let d = 0; d < 6; d++) {
        const nb = around.get(key(...neighbor(m.ghost.q, m.ghost.r, d)));
        if (!nb) continue;
        const [a, b] = [corner(x, y, d), corner(x, y, d + 1)];
        const same = nb[(d + 3) % 6] === edges[d];
        fx.push(s("line", { class: `join ${same ? "same" : "diff"}`, "data-key": `j${d}`, x1: f(a[0] + (b[0] - a[0]) * 0.16), y1: f(a[1] + (b[1] - a[1]) * 0.16), x2: f(a[0] + (b[0] - a[0]) * 0.84), y2: f(a[1] + (b[1] - a[1]) * 0.84) }));
      }
    }
    for (const [q, r] of m.targets || []) {
      const { x, y } = hexXY(q, r);
      const chosen = m.token && m.token.q === q && m.token.r === r;
      fx.push(s("g", { class: `target${chosen ? " chosen" : ""}`, "data-key": `r${key(q, r)}`, onclick: () => (m.onTarget || this.cb.onTarget)?.(q, r) }, s("polygon", { points: hexPoints(x, y, R - 6) }), s("circle", { cx: x, cy: y, r: 41 })));
    }
    morph(this.gFx, fx);
    // bounds: tiles, plus spots while placing
    const all = [...cells.map((c) => [c.x, c.y]), ...(m.spots || []).map(([q, r]) => { const p = hexXY(q, r); return [p.x, p.y]; })];
    const base = cells.length ? cells.map((c) => [c.x, c.y]) : all;
    const use = m.spots?.length && m.fitSpots ? all : base;
    if (use.length) {
      this.bounds = { x0: Math.min(...use.map((p) => p[0])) - R * 0.86, x1: Math.max(...use.map((p) => p[0])) + R * 0.86, y0: Math.min(...use.map((p) => p[1])) - R, y1: Math.max(...use.map((p) => p[1])) + R };
    }
    this.place(true);
  }

  // The screen position of a hex (for flights from and to the board).
  screenRect(q, r) {
    const { x, y } = hexXY(q, r);
    const host = this.host.getBoundingClientRect();
    const k = this.cam.k;
    return { left: host.left + this.cam.x + (x - R * 0.866) * k, top: host.top + this.cam.y + (y - R) * k, width: R * 1.732 * k, height: R * 2 * k };
  }
}
