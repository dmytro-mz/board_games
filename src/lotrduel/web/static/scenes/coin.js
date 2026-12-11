// Paintings: coin. Each entry is `"<card id>": () => svgFragment` on a 100 x 110 canvas (see ./kit.js).
// Yellow Coins cards (gold, glints, warm light) and the purple Chapter 3 war cards (violet dusk and fire).
import * as K from "./kit.js";

const { rng, f, ids, lin, rad, defs, P, PS, C, E, R, L, finish, glow, mist, flame, embers } = K;

export const SCENES = {};
const g1 = (n) => Math.round(n * 10) / 10; // one decimal: keeps big hoards small

// ======================================================================================================
// Gold kit: coin symbols (<use>d many times so a hoard stays small), glints, heaps, fans, gems
// ======================================================================================================
const coinSym = (u, id, g) =>
  `<g id="${u(id)}"><ellipse cx="-.3" cy=".5" rx="1.1" ry=".5" fill="#000" opacity=".3"/><ellipse cy=".24" rx="1" ry=".46" fill="url(#${u("ge")})"/><ellipse rx="1" ry=".46" fill="url(#${u(g)})" stroke="#7c4a0b" stroke-width=".06"/><ellipse rx=".66" ry=".29" fill="none" stroke="#a76a10" stroke-width=".08" opacity=".7"/><path d="M-.72 -.1Q-.3 -.4 .38 -.37" fill="none" stroke="#fff9d6" stroke-width=".1" stroke-linecap="round" opacity=".9"/></g>`;
const tiltSym = (u, id, g) =>
  `<g id="${u(id)}"><ellipse cx="-.1" cy=".6" rx=".8" ry=".9" fill="#000" opacity=".25"/><ellipse cx=".26" rx=".5" ry="1" fill="url(#${u("ge")})"/><ellipse cx="-.06" rx=".5" ry="1" fill="url(#${u(g)})" stroke="#7c4a0b" stroke-width=".06"/><ellipse cx="-.06" rx=".3" ry=".66" fill="none" stroke="#a76a10" stroke-width=".07" opacity=".6"/><path d="M-.38 -.72Q-.52 0 -.36 .6" fill="none" stroke="#fff9d6" stroke-width=".09" stroke-linecap="round" opacity=".85"/></g>`;
const goldDefs = (u) =>
  defs(
    gemDefs(u),
    rad(u("gf"), [[0, "#fffbe0"], [0.22, "#ffe36e"], [0.6, "#f0b02a"], [1, "#a8680e"]], 0.34, 0.3, 0.85),
    rad(u("gd"), [[0, "#f6d070"], [0.5, "#cf8e22"], [1, "#6a3c08"]], 0.34, 0.3, 0.85),
    lin(u("ge"), [[0, "#d29a26"], [1, "#5b3407"]]),
    rad(u("gl"), [[0, "#fff", 1], [0.22, "#fff3bd", 0.75], [1, "#ffcf55", 0]]),
    coinSym(u, "c1", "gf"),
    coinSym(u, "c3", "gd"),
    tiltSym(u, "t1", "gf"),
    tiltSym(u, "t3", "gd"),
  );

// A four-point glint: soft halo plus a thin cross.
const glint = (u, x, y, s, o = 1) => {
  const a = s * 0.09;
  s *= 0.8;
  return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s * 1.3)}" fill="url(#${u("gl")})" opacity="${o * 0.8}"/><path d="M${f(x)} ${f(y - s)}Q${f(x + a)} ${f(y - a)} ${f(x + s)} ${f(y)}Q${f(x + a)} ${f(y + a)} ${f(x)} ${f(y + s)}Q${f(x - a)} ${f(y + a)} ${f(x - s)} ${f(y)}Q${f(x - a)} ${f(y - a)} ${f(x)} ${f(y - s)}Z" fill="#fffbe8" opacity="${o}"/>`;
};

// Render coin points [{x,y,s,r,v}] back to front (sorted by y) with contact shadows.
function coins(u, pts) {
  pts.sort((a, b) => a.y - b.y);
  let us = "";
  for (const p of pts) us += `<use href="#${u(p.v || "c1")}" transform="translate(${g1(p.x)} ${g1(p.y)}) rotate(${Math.round(p.r || 0)}) scale(${g1(p.s)})"/>`;
  return us;
}
const pickV = (r, tilt = 0.1, dim = 0.28) => (r() < tilt ? (r() < dim ? "t3" : "t1") : r() < dim ? "c3" : "c1");

// Profile of a mound: 0..1 over dx in -1..1.
const prof = (dx, pw = 0.7) => Math.pow(Math.max(0, 1 - dx * dx), pw);
function heapPts(seed, cx, base, hw, ht, n, s0, pw = 0.7, dim = 0.3) {
  const r = rng(seed), pts = [];
  for (let i = 0; i < n; i++) {
    const dx = r() * 2 - 1, pf = prof(dx, pw);
    const y = base - ht * pf * (0.3 + 0.7 * Math.sqrt(r()));
    const k = (y - (base - ht)) / ht;
    pts.push({ x: cx + dx * hw, y, s: s0 * (0.82 + 0.3 * r() + 0.18 * k), r: (r() - 0.5) * 70, v: pickV(r, 0.12, dim + (y > base - ht * 0.35 ? 0.3 : 0)) });
  }
  return pts;
}
function moundPath(cx, base, hw, ht, pw = 0.7, k = 16, down = 0) {
  let d = `M${f(cx - hw)} ${f(base + down)}`;
  for (let i = 0; i <= k; i++) {
    const dx = -1 + (2 * i) / k;
    d += `L${g1(cx + dx * hw)} ${g1(base - ht * prof(dx, pw))}`;
  }
  return d + `L${f(cx + hw)} ${f(base + down)}Z`;
}
function fanPts(seed, x0, y0, x1, y1, spread, n, s0, s1, dim = 0.25) {
  const r = rng(seed), pts = [];
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), px = -dy / len, py = dx / len;
  for (let i = 0; i < n; i++) {
    const t = Math.pow(r(), 1.35), o = (r() + r() - 1) * spread * (0.3 + t);
    pts.push({ x: x0 + dx * t + px * o, y: y0 + dy * t + py * o * 0.7, s: s0 + (s1 - s0) * t * (0.8 + 0.4 * r()), r: (r() - 0.5) * 80, v: pickV(r, 0.1, dim) });
  }
  return pts;
}
// Many short coin-rim arcs inside a rectangle: reads as a field of overlapping coins.
function arcs(seed, n, x0, y0, x1, y1, color, o = 0.5, w = 0.35, len = 2.2) {
  const r = rng(seed);
  let d = "";
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), l = len * (0.6 + r() * 0.8);
    d += `M${g1(x)} ${g1(y)}q${g1(l / 2)} ${g1(-l * 0.45)} ${g1(l)} ${g1((r() - 0.5) * 0.6)}`;
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" opacity="${o}" stroke-linecap="round"/>`;
}
// Faceted gems: five colours as <use>able symbols (unit size, ~2 wide); gem(u, x, y, scale, colour 0-4, rotation).
const JEW = [["#d62a3a", "#ff9aa6", "#6a0c16"], ["#2e86d8", "#a6dcff", "#0e3a6a"], ["#3ecf7a", "#bff5d4", "#0e5a30"], ["#a64ad8", "#e2b4ff", "#4a1a6a"], ["#f2f2fa", "#ffffff", "#7a86a6"]];
const gemDefs = (u) =>
  JEW.map(([c, hi, dk], k) => `<g id="${u("j" + k)}"><path d="M-1 -.35L-.5 -.95L.5 -.95L1 -.35L0 1Z" fill="${c}" stroke="${dk}" stroke-width=".1" stroke-linejoin="round"/><path d="M-.5 -.95L.5 -.95L.28 -.35L-.28 -.35Z" fill="${hi}" opacity=".8"/><path d="M-1 -.35L-.28 -.35L0 1Z" fill="${hi}" opacity=".32"/><path d="M1 -.35L.28 -.35L0 1Z" fill="${dk}" opacity=".5"/><path d="M-.18 -.78L.1 -.78L0 -.55Z" fill="#fff" opacity=".95"/></g>`).join("");
const gem = (u, x, y, s, k, rot = 0) => `<use href="#${u("j" + k)}" transform="translate(${g1(x)} ${g1(y)}) rotate(${rot}) scale(${g1(s)})"/>`;
// Soft background discs (depth of field).
function bokeh(seed, n, x0, y0, x1, y1, cols, rmin = 1.5, rmax = 5, o = 0.22) {
  const r = rng(seed);
  let out = "";
  for (let i = 0; i < n; i++) {
    const c = cols[Math.floor(r() * cols.length)], rr = rmin + r() * (rmax - rmin);
    out += `<circle cx="${f(x0 + r() * (x1 - x0))}" cy="${f(y0 + r() * (y1 - y0))}" r="${f(rr)}" fill="${c}" opacity="${f(o * (0.5 + r()))}" stroke="${c}" stroke-opacity=".35" stroke-width=".25"/>`;
  }
  return out;
}
// Wavy wood-grain strokes inside a box.
function grain(seed, n, x0, y0, x1, y1, color, o = 0.25, w = 0.25) {
  const r = rng(seed);
  let d = "";
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), l = 8 + r() * 22;
    d += `M${g1(x)} ${g1(y)}c${g1(l * 0.3)} ${g1(-0.6 + r() * 1.2)} ${g1(l * 0.6)} ${g1(-0.6 + r() * 1.2)} ${g1(l)} ${g1((r() - 0.5) * 1.4)}`;
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" opacity="${o}" stroke-linecap="round"/>`;
}

// ======================================================================================================
// YELLOW: gold-coins-1  a spilled leather purse on a wooden table by candlelight
// ======================================================================================================
SCENES["gold-coins-1"] = () => {
  const u = ids("gc1");
  let o = goldDefs(u) + defs(
    lin(u("wall"), [[0, "#080f12"], [0.55, "#16272a"], [1, "#2c2a22"]]),
    lin(u("tab"), [[0, "#7c4a22"], [0.4, "#4c2a13"], [1, "#1b0d06"]]),
    lin(u("lea"), [[0, "#1c0e05"], [0.45, "#5a3416"], [1, "#b4743a"]], 0, 0.2, 1, 0.8),
    lin(u("wax"), [[0, "#b79a6e"], [0.55, "#fbeac0"], [1, "#fff6dc"]], 0, 0, 1, 0),
    lin(u("brass"), [[0, "#6b4a12"], [0.5, "#e8bd5a"], [1, "#8a5e18"]], 0, 0, 1, 0),
    rad(u("warm"), [[0, "#ffc060", 0.55], [0.5, "#ff9030", 0.18], [1, "#ff7a20", 0]], 0.5, 0.5, 0.5),
  );
  o += `<rect width="100" height="110" fill="url(#${u("wall")})"/>`;
  o += glow(u("wg"), 76, 38, 58, "#ff9a3c", 0.5);
  // out-of-focus shelf, bottles and books behind (one blur on the group)
  o += `<g filter="url(#k-blur2)" opacity=".8">${R(0, 44, 56, 2.4, "#3b2814")}${R(3, 24, 6, 20, "#1b3a3a")}${R(11, 18, 5, 26, "#3a2a14")}${R(18, 26, 7, 18, "#5a2a1c")}${R(27, 20, 4.5, 24, "#24392c")}${P("M34 44V26Q37 20 40 26V44Z", "#6a4a24")}${R(44, 28, 8, 16, "#2c2418")}${R(0, 18, 56, 1.4, "#2a1c0e")}</g>`;
  o += bokeh(11, 16, 4, 14, 70, 46, ["#ffc566", "#ffd88a", "#6fc0b8"], 1.6, 4.6, 0.3);
  // table top
  o += P("M0 59L100 57L100 110L0 110Z", `url(#${u("tab")})`);
  o += `<path d="M0 59L100 57" stroke="#d29a5a" stroke-width=".5" opacity=".5"/>`;
  let seams = "";
  for (let i = -3; i < 6; i++) { const x = i * 28 - 8; seams += `M${x} 59L${f(50 + (x - 50) * 2.6)} 112`; }
  o += `<path d="${seams}" stroke="#120804" stroke-width=".7" opacity=".7" fill="none"/>`;
  o += grain(21, 36, 0, 60, 100, 108, "#150a04", 0.4, 0.3) + grain(22, 22, 0, 60, 100, 108, "#c88848", 0.18, 0.25);
  o += `<ellipse cx="76" cy="66" rx="46" ry="22" fill="url(#${u("warm")})"/>`;
  // candle on the right
  o += E(78, 60.5, 9, 2.4, "#000", 'opacity=".45"');
  o += `<ellipse cx="78" cy="59.2" rx="8.4" ry="2.2" fill="url(#${u("brass")})" stroke="#4a3008" stroke-width=".3"/><ellipse cx="78" cy="58.6" rx="6" ry="1.4" fill="#3a2406" opacity=".6"/>`;
  o += `<path d="M75.2 58.8V42Q78 40.6 80.8 42V58.8Q78 60.2 75.2 58.8Z" fill="url(#${u("wax")})" stroke="#9c845c" stroke-width=".25"/><ellipse cx="78" cy="42" rx="2.8" ry=".9" fill="#fff4cf"/><path d="M76.1 42.4Q76 46 76.6 49" stroke="#fff" stroke-width=".5" opacity=".7" fill="none"/>`;
  o += glow(u("fg"), 78, 36, 22, "#ffd27a", 0.75) + glow(u("fg2"), 78, 37, 8, "#fff6d0", 0.95);
  o += `<g transform="translate(78 42)">${flame(0, 0, 8, "#ff8a1e", "#fff0a0")}</g>`;
  // purse: shadow, body, ruffled mouth, cord
  o += E(30, 84, 24, 4.5, "#000", 'opacity=".5"');
  o += `<path d="M11 72C8 62 15 53 27 52C36 51.5 44 56 47 64C48 68 48 74 46 79C38 86 20 87 13 80C11 77.5 11 75 11 72Z" fill="url(#${u("lea")})" stroke="#1c0e05" stroke-width=".5"/>`;
  o += `<path d="M14 62C20 55 30 54 38 57C32 58 24 60 16 70Z" fill="#e8a868" opacity=".28"/><path d="M13 80C22 85 36 85 45 79C38 82 24 83 14 77Z" fill="#000" opacity=".4"/>`;
  o += `<path d="M44 60C36 62 30 66 25 73M45 66C37 69 31 73 27 79M43 74C36 76 30 79 26 84M40 56C32 58 22 58 16 63" stroke="#150902" stroke-width=".55" fill="none" opacity=".7"/><path d="M42 58C35 60 30 64 26 70M44 70C38 72 33 76 30 81" stroke="#e0a25a" stroke-width=".3" fill="none" opacity=".55"/>`;
  o += `<path d="M14 78C22 84 34 85 43 80" stroke="#f0d49a" stroke-width=".35" fill="none" stroke-dasharray=".9 .9" opacity=".7"/>`;
  o += `<ellipse cx="47" cy="71" rx="4.2" ry="9.4" transform="rotate(-8 47 71)" fill="#150a03" stroke="#5a3414" stroke-width="2.3"/><ellipse cx="47" cy="71" rx="4.2" ry="9.4" transform="rotate(-8 47 71)" fill="none" stroke="#c88a4a" stroke-width=".5" opacity=".6" stroke-dasharray="2 1.2"/>`;
  o += `<path d="M41 56C44 66 44 76 40 85" stroke="#2a1608" stroke-width="1.6" fill="none"/><path d="M41 56C44 66 44 76 40 85" stroke="#e7c585" stroke-width=".9" fill="none"/><path d="M40.5 85C37 91 29 93 22 90M40 85C42 91 40 94 34 96" stroke="#e7c585" stroke-width=".8" fill="none"/>`;
  o += `<path d="M22 90l-2.2 1.6l-.4 2.4l2.6-.4l1.8-1.8Z" fill="#9a6a2a" stroke="#4a2a0c" stroke-width=".3"/>`;
  // the spill: a heap at the mouth, a fan across the table, strays
  let pts = heapPts(31, 53, 78, 7, 11, 26, 2.1);
  pts = pts.concat(fanPts(32, 52, 74, 76, 87, 9, 48, 2.0, 3.0));
  const r = rng(5);
  [[84, 78, 2.6], [88, 86, 2.9], [66, 91, 3.3], [34, 94, 3], [92, 70, 2.4], [60, 80, 3.4]].forEach(([x, y, s]) => pts.push({ x, y, s, r: (r() - 0.5) * 90, v: "c1" }));
  pts.push({ x: 73, y: 83, s: 3.6, r: -14, v: "t1" }, { x: 82, y: 90, s: 3.2, r: 22, v: "t3" }, { x: 58, y: 86, s: 3.9, r: 8, v: "c1" });
  o += coins(u, pts);
  // light: candle rim and glints on the hoard
  o += `<ellipse cx="76" cy="82" rx="30" ry="14" fill="url(#${u("warm")})" opacity=".6"/>`;
  o += glint(u, 62, 82, 4.2) + glint(u, 74, 79, 3.2) + glint(u, 55, 74, 2.8, 0.9) + glint(u, 84, 88, 2.6) + glint(u, 66, 91, 3, 0.9) + glint(u, 52, 77, 2.4, 0.8);
  o += mist(u("m"), 54, 12, "#ffcf8a", 0.12);
  return finish(o, { vig: 1, bottom: 0.7 });
};

// ======================================================================================================
// YELLOW: gold-coins-2  a heap of coins in a dwarven vault, a torch on the pillar
// ======================================================================================================
SCENES["gold-coins-2"] = () => {
  const u = ids("gc2");
  let o = goldDefs(u) + defs(
    lin(u("st"), [[0, "#0a0d16"], [0.6, "#202a40"], [1, "#3a3f55"]]),
    lin(u("pil"), [[0, "#161c2c"], [0.5, "#3a4560"], [1, "#6a6a78"]], 0, 0, 1, 0),
    lin(u("pil2"), [[0, "#0c101c"], [1, "#222a3e"]], 0, 0, 1, 0),
    lin(u("hp"), [[0, "#f2c04a"], [0.45, "#b27418"], [1, "#2c1806"]]),
    lin(u("sh"), [[0, "#06040a", 0], [0.45, "#06040a", 0.1], [1, "#06040a", 0.8]], 0, 0, 1, 0),
    rad(u("torch"), [[0, "#ffb050", 0.7], [0.5, "#ff7a20", 0.22], [1, "#ff6010", 0]]),
  );
  o += `<rect width="100" height="110" fill="url(#${u("st")})"/>`;
  // far hall: arches receding, rune bands
  o += P("M20 70V34Q50 6 80 34V70Z", "#04060c");
  o += P("M30 70V40Q50 20 70 40V70Z", "#0d1220");
  o += `<path d="M26 70V38Q50 12 74 38V70" fill="none" stroke="#3c4a6a" stroke-width=".5" opacity=".6"/>`;
  o += glow(u("far"), 50, 52, 24, "#6a8ac8", 0.25);
  let runes = "";
  for (let i = 0; i < 13; i++) runes += `M${f(26 + i * 4)} 21l1.2 2.4l-1.2 2.4l-1.2-2.4Z`;
  // pillars left and right with knotwork bands
  const pillar = (x0, x1, g, near) => {
    let s = `<rect x="${x0}" y="0" width="${x1 - x0}" height="80" fill="url(#${u(g)})"/>`;
    for (let y = 12; y < 78; y += 11) s += `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="3.4" fill="#06080f" opacity=".5"/><path d="M${x0} ${y + 1}h${x1 - x0}" stroke="${near ? "#9ab0e0" : "#4a5878"}" stroke-width=".3" opacity=".5"/>`;
    return s;
  };
  o += pillar(0, 15, "pil", true) + pillar(84, 100, "pil2", false);
  o += `<path d="${runes}" fill="#9fc0ff" opacity=".35"/>`;
  // carved knot on left pillar
  let knot = "";
  for (let y = 16; y < 76; y += 11) knot += `M3 ${y + 5}q4.5-3 9 0q-4.5 3-9 0M3 ${y + 5}q4.5 3 9 0`;
  o += `<path d="${knot}" fill="none" stroke="#a9bbe6" stroke-width=".35" opacity=".45"/>`;
  o += `<path d="M15 0V80" stroke="#ffb868" stroke-width=".6" opacity=".7"/>`;
  // torch in an iron sconce on the left pillar
  o += `<ellipse cx="22" cy="34" rx="40" ry="46" fill="url(#${u("torch")})"/>`;
  o += `<path d="M15 44h8l-1.4 -4h-5.2Z" fill="#14100c" stroke="#5a4a38" stroke-width=".3"/><path d="M18.4 41L19 30h2l.6 11Z" fill="#3a2410" stroke="#150c04" stroke-width=".3"/><path d="M16.4 30.4h6l-1 2h-4Z" fill="#14100c"/>`;
  o += glow(u("tg"), 20, 26, 12, "#ffe0a0", 0.9);
  o += `<g transform="translate(20 31)">${flame(0, 0, 10, "#ff7a14", "#ffe98a")}${flame(-1.4, 0.5, 6.4, "#e8480c", "#ffb84a")}</g>`;
  o += embers(3, 14, "#ffc060", 6, 30).replace(/cx="(\d+(?:\.\d+)?)"/g, (m, x) => `cx="${f(8 + x * 0.28)}"`);
  // distant hoard row
  o += P(moundPath(66, 70, 26, 8, 0.8, 12), "#2a2430") + `<path d="${moundPath(66, 70, 26, 8, 0.8, 12)}" fill="#c78a22" opacity=".25"/>`;
  o += arcs(3, 40, 44, 62, 92, 70, "#f5d060", 0.5, 0.3, 1.4);
  o += mist(u("m1"), 56, 18, "#7a8ac0", 0.22);
  // the heap: three overlapping mounds, lit from the torch on the left
  const mounds = [[56, 46, 42, 0.62], [20, 24, 22, 0.7], [90, 24, 28, 0.7]];
  const hd = mounds.map(([cx, hw, ht, pw]) => moundPath(cx, 100, hw, ht, pw, 18)).join("");
  o += E(54, 99, 54, 6, "#000", 'opacity=".5"');
  o += P(hd, `url(#${u("hp")})`);
  o += `<clipPath id="${u("cl")}"><path d="${hd}"/></clipPath><g clip-path="url(#${u("cl")})">${arcs(8, 110, 0, 52, 104, 100, "#fff0a0", 0.5, 0.32, 2.4)}${arcs(9, 90, 0, 52, 104, 100, "#4a2a05", 0.55, 0.35, 2.4)}</g>`;
  let pts = [];
  mounds.forEach(([cx, hw, ht, pw], i) => (pts = pts.concat(heapPts(41 + i, cx, 99, hw, ht, [60, 24, 26][i], 2.5, pw))));
  o += coins(u, pts);
  o += P(hd, `url(#${u("torch")})`, 'opacity=".85"');
  o += `<rect width="100" height="100" fill="url(#${u("sh")})" opacity=".55"/>`;
  // loose rubies and a goblet half buried
  o += gem(u, 70, 66, 2.2, 0, -10) + gem(u, 40, 74, 1.9, 1, 12) + gem(u, 26, 84, 1.7, 2, 4);
  o += glint(u, 44, 56, 4.5) + glint(u, 30, 72, 3.6) + glint(u, 58, 46, 3.2, 0.9) + glint(u, 70, 64, 3) + glint(u, 20, 88, 3, 0.9) + glint(u, 50, 82, 2.8, 0.9) + glint(u, 80, 78, 2.4, 0.8);
  o += `<path d="M100 0V30Q92 20 84 28V0Z" fill="#05070d" opacity=".7"/>`;
  return finish(o, { vig: 1.1, bottom: 0.6 });
};

// ======================================================================================================
// YELLOW: gold-coins-3  a hand scooping coins out of a heap, coins streaming through the fingers
// ======================================================================================================
SCENES["gold-coins-3"] = () => {
  const u = ids("gc3");
  let o = goldDefs(u) + defs(
    lin(u("bg"), [[0, "#0a0c12"], [0.6, "#1c1a1e"], [1, "#2e2118"]]),
    lin(u("skin"), [[0, "#f0c28c"], [0.5, "#cf8f5c"], [1, "#7e4528"]]),
    lin(u("slv"), [[0, "#2b4a38"], [0.6, "#16261c"], [1, "#0a120d"]], 0, 0, 1, 0),
    lin(u("lea"), [[0, "#8a5a2a"], [1, "#3a2210"]]),
    lin(u("hp"), [[0, "#f3c24a"], [0.5, "#a96e16"], [1, "#2a1606"]]),
    lin(u("sh"), [[0, "#05040a", 0.7], [0.5, "#05040a", 0.12], [1, "#05040a", 0]], 0, 0, 1, 0),
    rad(u("warm"), [[0, "#ffd070", 0.6], [0.5, "#ff9a30", 0.18], [1, "#ff8a20", 0]]),
  );
  o += `<rect width="100" height="110" fill="url(#${u("bg")})"/>`;
  o += glow(u("lamp"), 20, 18, 52, "#ffa850", 0.55);
  o += `<g filter="url(#k-blur2)" opacity=".7">${R(2, 10, 9, 60, "#2a2630")}${R(30, 6, 7, 64, "#1e1c26")}${R(60, 10, 10, 60, "#24202a")}${P("M0 14Q20 0 40 12", "none", 'stroke="#3a3440" stroke-width="3"')}</g>`;
  o += bokeh(4, 12, 4, 8, 90, 50, ["#ffc566", "#ffd88a", "#e89a4a"], 1.8, 5, 0.28);
  // the heap below
  const hd = moundPath(46, 101, 60, 30, 0.7, 20);
  o += E(46, 100, 62, 5, "#000", 'opacity=".5"') + P(hd, `url(#${u("hp")})`);
  o += `<clipPath id="${u("cl")}"><path d="${hd}"/></clipPath><g clip-path="url(#${u("cl")})">${arcs(8, 90, 0, 70, 100, 100, "#fff0a0", 0.5, 0.3, 2.2)}${arcs(9, 70, 0, 70, 100, 100, "#4a2a05", 0.55, 0.32, 2.2)}</g>`;
  o += coins(u, heapPts(61, 46, 100, 60, 30, 62, 2.7, 0.7));
  o += `<ellipse cx="30" cy="80" rx="44" ry="18" fill="url(#${u("warm")})"/>`;
  // streams of coins falling from the fingertips
  let fall = [], st = "";
  const r = rng(77);
  for (let i = 0; i < 15; i++) {
    const t = i / 14, x = 31 - t * 7 + (r() - 0.5) * 4, y = 44 + t * 28 + (r() - 0.5) * 3;
    fall.push({ x, y, s: 2.5 + t * 0.4, r: (r() - 0.5) * 120, v: r() < 0.35 ? "t1" : "c1" });
    st += `M${g1(x)} ${g1(y - 9)}L${g1(x)} ${g1(y - 1.5)}`;
  }
  o += `<path d="${st}" stroke="#ffe9a0" stroke-width=".9" opacity=".25" stroke-linecap="round"/>`;
  o += coins(u, fall);
  // sleeve, leather cuff, forearm
  o += P("M100 20L90 24C88 32 88 42 90 52L100 56Z", `url(#${u("slv")})`, 'stroke="#05090a" stroke-width=".4"');
  o += `<path d="M99 25C95 28 93 31 92 36M99 33C96 36 94 39 93.6 44M99 42C97 45 95.6 48 95 52" stroke="#4a7a5a" stroke-width=".4" fill="none" opacity=".5"/>`;
  o += `<path d="M90 25L72 36C70 41 70 49 73 55L90 53Z" fill="url(#${u("skin")})" stroke="#5a2e18" stroke-width=".4"/>`;
  o += `<path d="M89 30L74 40M89 36L73 46M89 43L73 51" stroke="#7e4528" stroke-width=".35" opacity=".4" fill="none"/><path d="M90 25L72 36" stroke="#ffe8c0" stroke-width=".6" opacity=".7"/><path d="M89 53L73 55C72 52 71 48 72 44C78 50 84 52 89 51Z" fill="#5a2a14" opacity=".5"/>`;
  o += `<path d="M88.4 23.6L94 22.6L95 55L89.6 56C87.4 46 87.4 32 88.4 23.6Z" fill="url(#${u("lea")})" stroke="#1a0e05" stroke-width=".4"/><path d="M92 23V55" stroke="#e0b070" stroke-width=".35" stroke-dasharray=".9 .8" opacity=".7"/><circle cx="90.6" cy="39" r="1.1" fill="#e8c060" stroke="#6a4a10" stroke-width=".25"/>`;
  // the palm: a dish, then four curled fingers (far to near: little, ring, middle, index)
  const sk = `url(#${u("skin")})`;
  o += `<path d="M74 34C68 32 56 34 50 39C46 44 48 52 54 56C62 59 72 58 76 54C78 48 78 40 74 34Z" fill="${sk}" stroke="#5a2e18" stroke-width=".45"/>`;
  [[39, 17, 3.7, 4], [43, 21, 4.1, 5], [47.5, 23, 4.3, 5.5], [52, 20, 4.1, 5]].forEach(([y0, len, w, up], i) => {
    const d = `M52 ${y0}Q${f(52 - len * 0.6)} ${y0 + 3.4} ${f(52 - len)} ${y0 - up + 2}`;
    o += `<path d="${d}" fill="none" stroke="#5a2e18" stroke-width="${w + 0.9}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${sk}" stroke-width="${w}" stroke-linecap="round"/><path d="M${f(52 - len * 0.55)} ${y0 + 1.6}Q${f(52 - len * 0.8)} ${y0 + 1} ${f(52 - len * 0.95)} ${y0 - up + 1.2}" fill="none" stroke="#ffe3bc" stroke-width=".55" opacity=".6" stroke-linecap="round"/><path d="M${f(52 - len * 0.35)} ${y0 - w * 0.4}l-.3 ${w * 0.8}M${f(52 - len * 0.65)} ${y0 + 1 - w * 0.4}l-.2 ${w * 0.8}" stroke="#7a4024" stroke-width=".35"/>`;
  });
  // coins heaped on palm and fingers
  let hp = heapPts(66, 58, 53, 22, 19, 48, 2.5, 0.8);
  hp.push({ x: 33, y: 41, s: 2.4, r: -30, v: "c1" }, { x: 36, y: 46, s: 2.4, r: 40, v: "t1" }, { x: 31, y: 44, s: 2.2, r: 10, v: "c1" });
  o += coins(u, hp);
  // thumb across the front
  o += `<path d="M72 56C66 56 58 52 50 46C47 44 44.4 45.4 45.8 48C48 51 56 59 64 61C68 62 72 60 72 56Z" fill="${sk}" stroke="#5a2e18" stroke-width=".5" stroke-linejoin="round"/><path d="M47 46.6C54 51 61 57 70 59" stroke="#ffe3bc" stroke-width=".6" fill="none" opacity=".7"/><path d="M50 53L52 55.5M56 56.5L57.6 59" stroke="#7a4024" stroke-width=".35"/><path d="M72 56C66 61 56 59 50 52C56 58 66 60 72 57Z" fill="#5a2a14" opacity=".5"/>`;
  o += `<rect width="100" height="100" fill="url(#${u("sh")})" opacity=".5"/>`;
  o += glint(u, 56, 36, 4.4) + glint(u, 66, 42, 3) + glint(u, 44, 42, 3.2, 0.9) + glint(u, 30, 62, 3, 0.9) + glint(u, 26, 82, 3.6) + glint(u, 56, 80, 3.2, 0.9) + glint(u, 78, 86, 2.6, 0.8);
  return finish(o, { vig: 1, bottom: 0.6 });
};

// ======================================================================================================
// YELLOW: gold-coins-4  coins pouring from a cracked clay jar in a cave, a shaft of daylight from above
// ======================================================================================================
SCENES["gold-coins-4"] = () => {
  const u = ids("gc4");
  let o = goldDefs(u) + defs(
    lin(u("bg"), [[0, "#0a1220"], [0.6, "#16243a"], [1, "#2a3a4c"]]),
    lin(u("rk"), [[0, "#0a0e18"], [1, "#2a3446"]], 0, 0, 1, 0),
    lin(u("fl"), [[0, "#3a4a5e"], [0.5, "#1c2636"], [1, "#0a0f18"]]),
    lin(u("jar"), [[0, "#e8a470"], [0.45, "#b86a3a"], [1, "#4a2214"]], 0, 0, 1, 0),
    lin(u("js"), [[0, "#000", 0], [0.5, "#000", 0.06], [1, "#000", 0.6]], 0, 0, 1, 0),
    lin(u("ray"), [[0, "#e8f4ff", 0.5], [0.7, "#c8e0ff", 0.12], [1, "#c8e0ff", 0]]),
    lin(u("hp"), [[0, "#f6c850"], [0.5, "#b0721a"], [1, "#2a1606"]]),
    rad(u("warm"), [[0, "#ffd070", 0.75], [0.45, "#ff9a30", 0.25], [1, "#ff8a20", 0]]),
  );
  o += `<rect width="100" height="110" fill="url(#${u("bg")})"/>`;
  // skylight hole and the shaft of light
  o += `<path d="M8 0C10 6 14 11 20 11L24 8L30 12L36 9L41 0Z" fill="#e8f4ff"/><path d="M8 0C10 6 14 11 20 11L24 8L30 12L36 9L41 0" fill="none" stroke="#7a94bc" stroke-width=".8"/>` + glow(u("sk"), 26, 4, 24, "#e0f0ff", 0.7);
  o += `<path d="M13 4L36 6L66 78L8 80Z" fill="url(#${u("ray")})"/><path d="M20 6L30 6L46 78L22 78Z" fill="#fff" opacity=".07"/>`;
  // cave walls framing: dark rock masses with lit edges, stalactites
  o += P("M0 0H10Q14 18 8 30Q14 46 6 62Q10 74 0 80Z", `url(#${u("rk")})`);
  o += P("M100 0H44Q48 8 46 18Q52 12 54 4L58 12Q60 22 64 14Q66 28 72 24Q76 16 80 30Q86 40 100 36Z", `url(#${u("rk")})`);
  o += `<path d="M10 0Q14 18 8 30Q14 46 6 62Q10 74 0 80" fill="none" stroke="#8aa4c8" stroke-width=".5" opacity=".5"/>`;
  o += P("M44 0Q48 8 46 18Q52 12 54 4L58 12Q60 22 64 14Q66 28 72 24", "none", 'stroke="#7f9ac2" stroke-width=".4" opacity=".5"');
  o += `<path d="M100 36Q90 44 92 60Q84 70 100 84Z" fill="#0a0e18" opacity=".8"/>`;
  o += mist(u("m1"), 44, 26, "#7a98c8", 0.2) + `<g opacity=".8">${bokeh(6, 14, 8, 8, 70, 70, ["#cfe4ff"], 0.3, 0.7, 0.5)}</g>`;
  // rocky floor
  o += P("M0 78C20 74 40 76 60 74C80 72 90 76 100 74V110H0Z", `url(#${u("fl")})`);
  o += `<path d="M0 78C20 74 40 76 60 74C80 72 90 76 100 74" fill="none" stroke="#9ab4d8" stroke-width=".5" opacity=".5"/>`;
  o += grain(5, 24, 0, 80, 100, 108, "#0a0f18", 0.5, 0.35);
  o += [[8, 84, 5, 2], [20, 98, 7, 2.4], [44, 100, 6, 2], [84, 100, 8, 2.4], [90, 82, 4, 1.4]].map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#1a2436"/><path d="M${x - rx} ${y}Q${x} ${y - ry * 1.6} ${x + rx} ${y}" fill="none" stroke="#7a94bc" stroke-width=".4" opacity=".6"/>`).join("");
  // the jar, lying with its mouth to the lower right (drawn upright, then rotated)
  o += E(38, 78, 22, 4.5, "#000", 'opacity=".5"');
  o += `<g transform="translate(36 56) rotate(115)">
<path d="M-5.5 -21C-5 -16 -9 -12 -13 -6C-17 0 -16 10 -10 15C-6 18 6 18 10 15C16 10 17 0 13 -6C9 -12 5 -16 5.5 -21Z" fill="url(#${u("jar")})" stroke="#2a1008" stroke-width=".5"/>
<path d="M-5.5 -21C-5 -16 -9 -12 -13 -6C-17 0 -16 10 -10 15C-6 18 6 18 10 15C16 10 17 0 13 -6C9 -12 5 -16 5.5 -21Z" fill="url(#${u("js")})"/><path d="M-9 -12C-13 -6 -14 6 -9 13" fill="none" stroke="#ffe0b0" stroke-width=".7" opacity=".55"/><path d="M8 -12C12 -6 12.6 6 9 13" fill="none" stroke="#1a0804" stroke-width="1.2" opacity=".4"/>
<path d="M-5.4 -18C-14 -21 -18 -12 -12.4 -8" fill="none" stroke="#2a1008" stroke-width="3"/><path d="M-5.4 -18C-14 -21 -18 -12 -12.4 -8" fill="none" stroke="url(#${u("jar")})" stroke-width="2.1"/>
<ellipse cx="0" cy="-21.5" rx="7" ry="2.2" fill="#c07a46" stroke="#2a1008" stroke-width=".4"/><ellipse cx="0" cy="-21.5" rx="5" ry="1.4" fill="#fff0a0"/><ellipse cx="0" cy="-21.3" rx="4.4" ry="1" fill="#ffd048"/>
<path d="M-14.5 -3Q0 1 14.5 -3M-15.5 3Q0 7 15.5 3" fill="none" stroke="#3a1a0c" stroke-width=".9" opacity=".8"/><path d="M-14 -1.2Q0 2.8 14 -1.2" fill="none" stroke="#f0b27c" stroke-width=".3" opacity=".6" stroke-dasharray="1.4 1"/>
<path d="M-8 -11L-4 -5L-9 0L-3 7L-7 13" fill="none" stroke="#ffd860" stroke-width="1.6" stroke-linejoin="round"/><path d="M-8 -11L-4 -5L-9 0L-3 7L-7 13" fill="none" stroke="#1c0a04" stroke-width=".7" stroke-linejoin="round"/>
<path d="M2 5l3-2l2 3l-2 3l-3-1Z" fill="#1c0a04"/><path d="M3 5.4l2-1.2l1 1.8" fill="none" stroke="#ffd860" stroke-width=".5"/>
<path d="M-11 -4C-14 2 -13 9 -9 14" fill="none" stroke="#ffd2a0" stroke-width=".6" opacity=".5"/>
</g>`;
  // gold light from the crack on the jar
  o += glow(u("cg"), 31, 61, 10, "#ffd870", 0.55);
  // the pour: mouth near (56,65), falling arc, splash and pile on the floor
  const r = rng(12);
  let arc = [], st = "";
  for (let i = 0; i < 13; i++) {
    const t = i / 12, x = 56 + t * 12 + (r() - 0.5) * 3, y = 65 + 18 * t * t + t * 4 + (r() - 0.5) * 2;
    arc.push({ x, y, s: 2.1 + t * 0.7, r: (r() - 0.5) * 100, v: r() < 0.3 ? "t1" : "c1" });
    st += `M${g1(x - 2.4)} ${g1(y - 1.8)}L${g1(x)} ${g1(y)}`;
  }
  o += `<path d="${st}" stroke="#fff0b0" stroke-width=".8" opacity=".3" stroke-linecap="round"/>`;
  const pile = moundPath(70, 92, 28, 15, 0.75, 14);
  o += P(pile, `url(#${u("hp")})`) + `<clipPath id="${u("cl")}"><path d="${pile}"/></clipPath><g clip-path="url(#${u("cl")})">${arcs(8, 50, 40, 76, 100, 94, "#fff0a0", 0.55, 0.3, 2)}${arcs(9, 36, 40, 76, 100, 94, "#4a2a05", 0.55, 0.3, 2)}</g>`;
  let pts = heapPts(91, 70, 92, 28, 15, 40, 2.6, 0.75).concat(arc, fanPts(92, 66, 88, 38, 94, 8, 12, 2.4, 2.8), fanPts(93, 28, 66, 36, 76, 4, 8, 2, 2.3));
  o += coins(u, pts);
  o += `<ellipse cx="68" cy="84" rx="30" ry="14" fill="url(#${u("warm")})"/>`;
  o += glint(u, 62, 80, 4.2) + glint(u, 72, 84, 3.2) + glint(u, 58, 66, 3.2, 0.9) + glint(u, 82, 88, 2.6, 0.9) + glint(u, 31, 62, 3, 0.9) + glint(u, 52, 88, 2.4, 0.8);
  // foreground stalactite and rock silhouettes
  o += `<path d="M0 90Q14 84 26 92Q30 100 22 110H0Z" fill="#060a12"/><path d="M0 90Q14 84 26 92" fill="none" stroke="#6a86b0" stroke-width=".5" opacity=".5"/>`;
  return finish(o, { vig: 1, bottom: 0.7 });
};

// ======================================================================================================
// YELLOW: bags-of-gold  heavy tied sacks on a cart in a merchant's cellar, one spilling, lamplight
// ======================================================================================================
// A burlap sack: belly, gathered neck with a ruffle, tied cord with tails. Lit from the right.
function sack(u, cx, base, w, h, tilt = 0) {
  const nw = w * 0.14, yn = base - h * 0.84, hw = w / 2;
  const body = `M${g1(cx - hw)} ${base - 1}C${g1(cx - hw * 1.26)} ${g1(base - h * 0.3)} ${g1(cx - hw * 0.8)} ${g1(base - h * 0.7)} ${g1(cx - nw)} ${g1(yn)}Q${g1(cx - nw * 2.2)} ${g1(base - h * 1.04)} ${g1(cx - nw * 0.6)} ${g1(base - h * 0.98)}Q${cx} ${g1(base - h * 0.9)} ${g1(cx + nw * 0.6)} ${g1(base - h * 0.98)}Q${g1(cx + nw * 2.2)} ${g1(base - h * 1.04)} ${g1(cx + nw)} ${g1(yn)}C${g1(cx + hw * 0.8)} ${g1(base - h * 0.7)} ${g1(cx + hw * 1.26)} ${g1(base - h * 0.3)} ${g1(cx + hw)} ${base - 1}Q${cx} ${base + 2.5} ${g1(cx - hw)} ${base - 1}Z`;
  let s = `<g transform="rotate(${tilt} ${cx} ${base})"><ellipse cx="${cx + 2}" cy="${base + 1}" rx="${g1(hw * 1.15)}" ry="2.6" fill="#000" opacity=".5"/>`;
  s += `<path d="${body}" fill="url(#${u("bur")})" stroke="#2a1a08" stroke-width=".5" stroke-linejoin="round"/><path d="${body}" fill="url(#${u("wv")})" opacity=".7"/><path d="${body}" fill="url(#${u("sl")})"/>`;
  // folds and the stencil
  s += `<path d="M${g1(cx - hw * 0.8)} ${g1(base - h * 0.5)}C${g1(cx - hw * 0.5)} ${g1(base - h * 0.55)} ${g1(cx - hw * 0.3)} ${g1(base - h * 0.7)} ${g1(cx - nw)} ${g1(yn + 1)}M${g1(cx + hw * 0.7)} ${g1(base - h * 0.45)}C${g1(cx + hw * 0.5)} ${g1(base - h * 0.55)} ${g1(cx + hw * 0.3)} ${g1(base - h * 0.7)} ${g1(cx + nw)} ${g1(yn + 1)}M${g1(cx - hw * 0.2)} ${g1(base - h * 0.15)}Q${g1(cx - hw * 0.1)} ${g1(base - h * 0.4)} ${g1(cx - nw * 1.2)} ${g1(yn + 2)}" fill="none" stroke="#2a1608" stroke-width=".5" opacity=".6"/>`;
  s += `<path d="M${g1(cx + hw * 0.5)} ${g1(base - h * 0.62)}Q${g1(cx + hw * 0.62)} ${g1(base - h * 0.4)} ${g1(cx + hw * 0.7)} ${g1(base - h * 0.2)}" fill="none" stroke="#fff0c0" stroke-width=".8" opacity=".35"/>`;
  s += `<circle cx="${cx}" cy="${g1(base - h * 0.4)}" r="${g1(w * 0.12)}" fill="none" stroke="#3a1c0a" stroke-width=".7" opacity=".7"/><path d="M${g1(cx - w * 0.06)} ${g1(base - h * 0.4)}h${g1(w * 0.12)}M${cx} ${g1(base - h * 0.4 - w * 0.06)}v${g1(w * 0.12)}" stroke="#3a1c0a" stroke-width=".6" opacity=".7"/>`;
  // neck: ruffle + the cord (wound twice, knotted, tails)
  s += `<path d="M${g1(cx - nw * 1.5)} ${g1(yn - 1.5)}q${g1(nw * 1.5)} 1.4 ${g1(nw * 3)} 0" fill="none" stroke="#1a0e04" stroke-width=".5" opacity=".7"/>`;
  [0, 1.6].forEach((d) => (s += `<path d="M${g1(cx - nw * 1.05)} ${g1(yn + d)}Q${cx} ${g1(yn + d + 1.5)} ${g1(cx + nw * 1.05)} ${g1(yn + d)}" fill="none" stroke="#2a1608" stroke-width="1.3"/><path d="M${g1(cx - nw * 1.05)} ${g1(yn + d)}Q${cx} ${g1(yn + d + 1.5)} ${g1(cx + nw * 1.05)} ${g1(yn + d)}" fill="none" stroke="#e2bf80" stroke-width=".8"/>`));
  s += `<circle cx="${g1(cx + nw * 0.4)}" cy="${g1(yn + 1.7)}" r="1" fill="#c9a060" stroke="#2a1608" stroke-width=".3"/><path d="M${g1(cx + nw * 0.4)} ${g1(yn + 2.2)}q-2 3.4 -1 5.6M${g1(cx + nw * 0.4)} ${g1(yn + 2.2)}q2.4 2.6 3.4 4.8" fill="none" stroke="#e2bf80" stroke-width=".7" stroke-linecap="round"/></g>`;
  return s;
}
SCENES["bags-of-gold"] = () => {
  const u = ids("bag");
  let o = goldDefs(u) + defs(
    lin(u("wall"), [[0, "#0a0c10"], [0.6, "#241c1a"], [1, "#3c2a1c"]]),
    lin(u("bur"), [[0, "#4a3016"], [0.45, "#a47c3c"], [1, "#f6d082"]], 0, 0, 1, 0),
    lin(u("sl"), [[0, "#0a0604", 0.55], [0.5, "#0a0604", 0.05], [1, "#0a0604", 0]], 0, 0, 1, 0),
    `<pattern id="${u("wv")}" width="1.3" height="1.3" patternUnits="userSpaceOnUse"><path d="M0 .65h1.3M.65 0v1.3" stroke="#3a2410" stroke-width=".3" opacity=".6"/></pattern>`,
    lin(u("wood"), [[0, "#6a4222"], [0.5, "#3a2210"], [1, "#150a04"]]),
    lin(u("hp"), [[0, "#f3c24a"], [0.5, "#a96e16"], [1, "#2a1606"]]),
    rad(u("warm"), [[0, "#ffd080", 0.7], [0.45, "#ff9a30", 0.22], [1, "#ff8a20", 0]]),
  );
  o += `<rect width="100" height="110" fill="url(#${u("wall")})"/>`;
  // brick wall with an arch, a barrel (soft focus)
  let br = "";
  for (let y = 4; y < 70; y += 6) for (let x = ((y / 6) % 2) * 6; x < 100; x += 12) br += `M${x} ${y}h11v5h-11Z`;
  o += `<path d="${br}" fill="none" stroke="#0e0a08" stroke-width=".5" opacity=".7"/>`;
  o += P("M-4 70V30Q30 0 70 18Q90 24 104 40V70Z", "#06080c", 'opacity=".5"');
  o += glow(u("lg"), 70, 30, 56, "#ff9a40", 0.65);
  o += `<g filter="url(#k-blur1)"><ellipse cx="86" cy="62" rx="14" ry="3" fill="#000" opacity=".5"/><path d="M73 40Q70 52 73 63H99Q102 52 99 40Z" fill="#4a2c14"/><path d="M73 40Q86 36 99 40" fill="none" stroke="#2a1608" stroke-width=".6"/><path d="M71.6 46H100.4M71.4 57H100.6" stroke="#161008" stroke-width="1.4"/><path d="M92 40Q98 52 94 63H99Q102 52 99 40Z" fill="#c88a4a" opacity=".4"/></g>`;
  // cart bed and wheel
  o += P("M0 68H100V110H0Z", `url(#${u("wood")})`);
  let pl = "";
  for (let i = 0; i < 8; i++) pl += `M0 ${70 + i * 7}H100`;
  o += `<path d="${pl}" stroke="#0a0502" stroke-width=".7" opacity=".7"/><path d="M0 68H100" stroke="#d29a5a" stroke-width=".5" opacity=".6"/>` + grain(2, 24, 0, 70, 100, 108, "#0a0502", 0.5, 0.3) + grain(3, 14, 0, 70, 100, 108, "#c88848", 0.18, 0.25);
  o += `<g><circle cx="2" cy="60" r="30" fill="#1a0e06" stroke="#2c1a0a" stroke-width="3.4"/><circle cx="2" cy="60" r="30" fill="none" stroke="#6a6a70" stroke-width=".8"/><circle cx="2" cy="60" r="24" fill="#0e0804"/>${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M2 60L${g1(2 + 24 * Math.cos(i * 0.785))} ${g1(60 + 24 * Math.sin(i * 0.785))}" stroke="#4a2c14" stroke-width="2.4" stroke-linecap="round"/>`).join("")}<circle cx="2" cy="60" r="5" fill="#2a1a0c" stroke="#7a7a82" stroke-width=".7"/></g>`;
  // sacks: tall one behind, one left, one spilling at right
  o += sack(u, 50, 82, 32, 44, -2);
  o += sack(u, 24, 90, 28, 32, 4);
  o += sack(u, 78, 90, 28, 28, 14);
  // front spill from the right sack's mouth and loose coins
  let pts = fanPts(21, 84, 70, 66, 92, 9, 36, 2.1, 3.0).concat(heapPts(22, 84, 74, 6, 7, 12, 2.2));
  const r = rng(9);
  [[36, 92, 3], [50, 90, 3.2], [58, 94, 2.6], [95, 86, 2.4]].forEach(([x, y, s]) => pts.push({ x, y, s, r: (r() - 0.5) * 80, v: "c1" }));
  o += coins(u, pts);
  // lantern hanging from a chain
  o += `<path d="M70 0V14" stroke="#171210" stroke-width=".8"/>`;
  o += glow(u("lamp"), 70, 22, 22, "#fff0b0", 0.95);
  o += `<path d="M66 15h8l1.2 3H64.8Z" fill="#171210" stroke="#4a3a28" stroke-width=".3"/><path d="M65.4 18.2H74.6L73.6 29H66.4Z" fill="#ffe9a0" fill-opacity=".85" stroke="#171210" stroke-width=".7"/><path d="M70 18V29M67.8 18.4L67.4 28.8M72.2 18.4L72.6 28.8" stroke="#171210" stroke-width=".4"/><path d="M65.4 29h9.2l-.8 1.8H66.2Z" fill="#171210"/><g transform="translate(70 28.2)">${flame(0, 0, 8, "#ff9a20", "#fffbe0")}</g>`;
  o += `<ellipse cx="66" cy="82" rx="40" ry="20" fill="url(#${u("warm")})" opacity=".7"/>`;
  o += glint(u, 72, 84, 4) + glint(u, 64, 90, 3.2) + glint(u, 56, 91, 2.8, 0.9) + glint(u, 80, 77, 3, 0.9) + glint(u, 90, 83, 2.4, 0.8);
  return finish(o, { vig: 1, bottom: 0.6 });
};

// ======================================================================================================
// Chests
// ======================================================================================================
// Open iron-bound chest, front face (x,y)-(x+w, y-h); lid stands open behind it, lidH tall. Returns {back, front}.
function chest(u, x, y, w, h, lidH) {
  const top = y - h, st = `url(#${u("steel")})`, cx = x + w / 2;
  let back = "", front = "";
  // lid seen from inside: wood frame, crimson lining with gold studs
  back += `<path d="M${g1(x + w * 0.03)} ${g1(top - 1)}L${g1(x - w * 0.01)} ${g1(top - lidH)}Q${cx} ${g1(top - lidH - 3)} ${g1(x + w * 1.01)} ${g1(top - lidH)}L${g1(x + w * 0.97)} ${g1(top - 1)}Z" fill="url(#${u("wood")})" stroke="#1a0c04" stroke-width=".5"/>`;
  back += `<path d="M${g1(x + w * 0.09)} ${g1(top - 3)}L${g1(x + w * 0.06)} ${g1(top - lidH + 2.4)}Q${cx} ${g1(top - lidH - 0.4)} ${g1(x + w * 0.94)} ${g1(top - lidH + 2.4)}L${g1(x + w * 0.91)} ${g1(top - 3)}Z" fill="url(#${u("vel")})" stroke="#2a0608" stroke-width=".4"/>`;
  let studs = "";
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) studs += `<circle cx="${g1(x + w * (0.18 + i * 0.128) + j * w * 0.06)}" cy="${g1(top - lidH * (0.3 + j * 0.34))}" r=".6"/>`;
  back += `<g fill="#f0cc66" opacity=".85">${studs}</g>`;
  back += `<path d="M${g1(x - w * 0.01)} ${g1(top - lidH)}Q${cx} ${g1(top - lidH - 3)} ${g1(x + w * 1.01)} ${g1(top - lidH)}" fill="none" stroke="#e0a860" stroke-width=".6" opacity=".7"/>`;
  back += `<rect x="${g1(x + w * 0.03)}" y="${g1(top - 3)}" width="${g1(w * 0.94)}" height="5" fill="#0a0402"/>`;
  // front face
  front += `<rect x="${x}" y="${top}" width="${w}" height="${h}" rx="1" fill="url(#${u("wood")})" stroke="#1a0c04" stroke-width=".6"/>`;
  front += `<path d="M${x} ${g1(top + h / 3)}H${x + w}M${x} ${g1(top + (2 * h) / 3)}H${x + w}" stroke="#150a04" stroke-width=".5" opacity=".8"/>` + grain(x + 3, 16, x, top, x + w - 6, y, "#150a04", 0.45, 0.3) + grain(x + 4, 10, x, top, x + w - 6, y, "#d29a5a", 0.2, 0.25);
  for (const bx of [x + w * 0.1, x + w * 0.83]) front += `<rect x="${g1(bx)}" y="${top}" width="${g1(w * 0.07)}" height="${h}" fill="${st}" stroke="#05060a" stroke-width=".4"/><path d="M${g1(bx + w * 0.012)} ${top}V${y}" stroke="#d6dcea" stroke-width=".4" opacity=".6"/>`;
  front += `<rect x="${x}" y="${top}" width="${w}" height="${g1(h * 0.15)}" fill="${st}" stroke="#05060a" stroke-width=".4"/><rect x="${x}" y="${g1(y - h * 0.13)}" width="${w}" height="${g1(h * 0.13)}" fill="${st}" stroke="#05060a" stroke-width=".4"/><path d="M${x} ${g1(top + 0.6)}H${x + w}" stroke="#e8ecf6" stroke-width=".5" opacity=".7"/>`;
  let rv = "";
  for (const bx of [x + w * 0.135, x + w * 0.865]) for (let k = 0; k < 3; k++) rv += `<circle cx="${g1(bx)}" cy="${g1(top + h * (0.3 + k * 0.22))}" r=".8"/>`;
  front += `<g fill="#9aa4b8" stroke="#05060a" stroke-width=".2">${rv}</g>`;
  front += `<rect x="${g1(cx - w * 0.06)}" y="${g1(top + h * 0.08)}" width="${g1(w * 0.12)}" height="${g1(h * 0.38)}" rx="1.2" fill="url(#${u("brass")})" stroke="#4a3008" stroke-width=".4"/><circle cx="${cx}" cy="${g1(top + h * 0.22)}" r=".9" fill="#1a0c04"/><path d="M${cx} ${g1(top + h * 0.22)}l-.5 2.4h1Z" fill="#1a0c04"/>`;
  return { back, front };
}
const chestDefs = (u) =>
  defs(
    lin(u("wood"), [[0, "#7a4a24"], [0.5, "#4a2a14"], [1, "#2a1508"]]),
    lin(u("steel"), [[0, "#5a6074"], [0.5, "#2a2e3c"], [1, "#12141c"]], 0, 0, 1, 0),
    lin(u("vel"), [[0, "#b02838"], [0.6, "#6a1220"], [1, "#2a0610"]]),
    lin(u("brass"), [[0, "#7a5416"], [0.5, "#f0c860"], [1, "#8a5e18"]], 0, 0, 1, 0),
    lin(u("hp"), [[0, "#f6cc58"], [0.5, "#b0721a"], [1, "#2a1606"]]),
  );
// A pearl string draped from (x0,y0) to (x1,y1) with sag.
function pearls(x0, y0, x1, y1, sag, n) {
  let s = "";
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag;
    s += `<circle cx="${g1(x)}" cy="${g1(y)}" r="1" fill="#f6f0e8" stroke="#a8a0b0" stroke-width=".2"/><circle cx="${g1(x - 0.3)}" cy="${g1(y - 0.3)}" r=".3" fill="#fff"/>`;
  }
  return s;
}
function goblet(x, y, s, tilt = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${s})"><ellipse cx="0" cy="0" rx="3" ry=".9" fill="#a8760e" stroke="#4a2c06" stroke-width=".3"/><path d="M-.7 0Q-.4 -3 -.5 -5H.5Q.4 -3 .7 0Z" fill="#d9a02a" stroke="#4a2c06" stroke-width=".25"/><ellipse cx="0" cy="-3" rx="1.3" ry=".6" fill="#f3c448"/><path d="M-3.2 -11Q-3.4 -5.2 0 -5Q3.4 -5.2 3.2 -11Z" fill="#f2c040" stroke="#5a3608" stroke-width=".3"/><path d="M-2.4 -10.4Q-2.6 -6.4 -1 -5.6" fill="none" stroke="#fffbe0" stroke-width=".5" opacity=".9"/><ellipse cx="0" cy="-11" rx="3.2" ry="1" fill="#7a1f2a" stroke="#5a3608" stroke-width=".3"/><ellipse cx="0" cy="-11" rx="2.4" ry=".6" fill="#c8384a"/><path d="M-3.2 -8.4H3.2" stroke="#8a5810" stroke-width=".4"/><circle cx="0" cy="-8" r=".5" fill="#2e86d8"/></g>`;
}
function crown(u, x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx=".6" cy="-3" rx="9" ry="7.4" fill="#1a0a02" opacity=".4"/><path d="M-6 0L-7 -7L-3.5 -4L-1.5 -9L0 -4.5L1.5 -9L3.5 -4L7 -7L6 0Z" fill="#ffd44a" stroke="#2a1404" stroke-width=".5" stroke-linejoin="round"/><path d="M-6 0L-6.4 -3.4L-3.8 -2L-2 -5L0 -2.5L2 -5L3.8 -2L6.4 -3.4L6 0Z" fill="#c78a1c" opacity=".6"/><path d="M-6.4 0H6.4V1.8Q0 2.8 -6.4 1.8Z" fill="#e6b034" stroke="#5a3608" stroke-width=".35"/><path d="M-5.6 .6Q0 1.6 5.6 .6" fill="none" stroke="#fffbe0" stroke-width=".4"/><circle cx="-7" cy="-7" r=".7" fill="#fff0b0"/><circle cx="7" cy="-7" r=".7" fill="#fff0b0"/><circle cx="-1.5" cy="-9" r=".7" fill="#fff0b0"/><circle cx="1.5" cy="-9" r=".7" fill="#fff0b0"/>${gem(u, 0, 0.2, 0.9, 0)}${gem(u, -3.6, 0.5, 0.6, 1)}${gem(u, 3.6, 0.5, 0.6, 2)}</g>`;
}
function gems(u, seed, n, cx, base, hw, ht, s0, pw = 0.7) {
  const r = rng(seed);
  let out = "";
  for (let i = 0; i < n; i++) {
    const dx = r() * 2 - 1, y = base - ht * prof(dx, pw) * (0.45 + 0.55 * r());
    out += gem(u, cx + dx * hw, y, s0 * (0.8 + r() * 0.5), Math.floor(r() * 5), Math.round((r() - 0.5) * 50));
  }
  return out;
}

// ---- treasure-chests-1: one open iron-bound chest brimming with coins and jewels
SCENES["treasure-chests-1"] = () => {
  const u = ids("tc1");
  let o = goldDefs(u) + chestDefs(u) + defs(
    lin(u("bg"), [[0, "#0a0a12"], [0.6, "#1c1822"], [1, "#2c2018"]]),
    lin(u("fl"), [[0, "#3a2c20"], [1, "#0c0806"]]),
    rad(u("aura"), [[0, "#fff0a0", 0.95], [0.35, "#ffc040", 0.45], [1, "#ff9a20", 0]]),
  );
  o += `<rect width="100" height="110" fill="url(#${u("bg")})"/>`;
  let br = "";
  for (let y = 2; y < 70; y += 7) for (let x = ((y / 7) % 2) * 7; x < 100; x += 14) br += `M${x} ${y}h13v6h-13Z`;
  o += `<path d="${br}" fill="none" stroke="#08060a" stroke-width=".5" opacity=".8"/>`;
  o += `<ellipse cx="50" cy="52" rx="56" ry="48" fill="url(#${u("aura")})"/>`;
  o += `<g opacity=".5">${K.rays(50, 56, 12, "#ffe9a0", 0.22, 90, 0.4)}</g>`;
  o += P("M0 78C30 74 70 74 100 78V110H0Z", `url(#${u("fl")})`) + `<path d="M0 78C30 74 70 74 100 78" fill="none" stroke="#d8a860" stroke-width=".5" opacity=".5"/>`;
  o += E(50, 88, 36, 4, "#000", 'opacity=".55"');
  const c = chest(u, 22, 88, 56, 22, 30);
  o += c.back;
  // the hoard inside, rising above the rim
  const hd = moundPath(50, 70, 25, 19, 0.7, 14);
  o += P(hd, `url(#${u("hp")})`) + `<clipPath id="${u("cl")}"><path d="${hd}"/></clipPath><g clip-path="url(#${u("cl")})">${arcs(7, 50, 22, 50, 78, 70, "#fff0a0", 0.55, 0.3, 2)}${arcs(8, 30, 22, 50, 78, 70, "#4a2a05", 0.5, 0.3, 2)}</g>`;
  o += coins(u, heapPts(31, 50, 71, 26, 20, 46, 2.5, 0.7));
  o += gems(u, 32, 9, 50, 70, 22, 17, 2.4);
  o += pearls(36, 56, 62, 60, 5, 12);
  o += `<g transform="translate(60 58)"><circle r="2" fill="none" stroke="#f2c040" stroke-width="1"/>${gem(u, 0, -2.4, 1, 0)}</g>`;
  o += c.front;
  // spill over the rim and on the floor
  let sp = fanPts(33, 52, 69, 30, 92, 5, 14, 2.2, 3.1).concat(fanPts(34, 52, 69, 72, 92, 5, 12, 2.2, 3.1));
  o += coins(u, sp);
  o += gem(u, 80, 88, 2, 1, 12) + gem(u, 18, 90, 1.8, 2, -20);
  o += glint(u, 50, 54, 6) + glint(u, 38, 60, 4) + glint(u, 62, 58, 4.4) + glint(u, 30, 80, 3) + glint(u, 70, 82, 3.4) + glint(u, 46, 66, 3);
  return finish(o, { vig: 0.95, bottom: 0.6 });
};

// ---- treasure-chests-2: two chests, a crown and goblets
SCENES["treasure-chests-2"] = () => {
  const u = ids("tc2");
  let o = goldDefs(u) + chestDefs(u) + defs(
    lin(u("bg"), [[0, "#0a0a14"], [0.6, "#1a1a2a"], [1, "#2c2420"]]),
    lin(u("fl"), [[0, "#3a2e28"], [1, "#0c0806"]]),
    rad(u("aura"), [[0, "#fff0a0", 0.85], [0.4, "#ffc040", 0.35], [1, "#ff9a20", 0]]),
  );
  o += `<rect width="100" height="110" fill="url(#${u("bg")})"/>`;
  // vault arches, cool
  o += `<path d="M0 78V20Q20 4 36 20V78Z" fill="#0c0e18"/><path d="M64 78V20Q80 4 100 20V78Z" fill="#0c0e18"/><path d="M38 78V30Q50 18 62 30V78Z" fill="#070810"/>`;
  o += `<path d="M0 20Q20 4 36 20M64 20Q80 4 100 20M38 30Q50 18 62 30" fill="none" stroke="#4a5a84" stroke-width=".6" opacity=".6"/>`;
  o += `<ellipse cx="50" cy="56" rx="60" ry="46" fill="url(#${u("aura")})"/><g opacity=".5">${K.rays(50, 60, 14, "#ffe9a0", 0.2, 90, 0.4)}</g>`;
  o += P("M0 80C30 76 70 76 100 80V110H0Z", `url(#${u("fl")})`) + `<path d="M0 80C30 76 70 76 100 80" fill="none" stroke="#d8a860" stroke-width=".5" opacity=".5"/>`;
  // big chest on the right first, the smaller one in front on the left
  o += E(74, 90, 30, 3.6, "#000", 'opacity=".55"');
  const cb = chest(u, 50, 90, 48, 20, 26);
  o += cb.back;
  const h2 = moundPath(74, 72, 21, 17, 0.7, 14);
  o += P(h2, `url(#${u("hp")})`) + coins(u, heapPts(41, 74, 73, 22, 19, 38, 2.4)) + gems(u, 42, 7, 74, 72, 18, 15, 2.2) + pearls(60, 62, 84, 63, 4, 10);
  o += crown(u, 74, 56, 1.6);
  o += cb.front;
  o += E(26, 91, 24, 3.2, "#000", 'opacity=".55"');
  const ca = chest(u, 6, 92, 40, 17, 20);
  o += ca.back;
  o += P(moundPath(26, 75, 17, 13, 0.7, 12), `url(#${u("hp")})`) + coins(u, heapPts(43, 26, 76, 18, 14, 30, 2.3)) + gems(u, 44, 5, 26, 75, 14, 11, 2);
  o += goblet(18, 70, 1.15, -4) + goblet(34, 69, 1.0, 8);
  o += ca.front;
  o += coins(u, fanPts(45, 40, 88, 52, 92, 6, 14, 2.2, 3).concat(fanPts(46, 20, 90, 6, 94, 5, 8, 2.2, 2.8)));
  o += glint(u, 74, 50, 6) + glint(u, 66, 66, 4) + glint(u, 84, 62, 3.6) + glint(u, 26, 70, 3.6) + glint(u, 44, 90, 3) + glint(u, 56, 86, 3, 0.9) + glint(u, 18, 62, 3);
  return finish(o, { vig: 0.95, bottom: 0.6 });
};

// ---- treasure-chests-3: a dragon's hoard under the Lonely Mountain
SCENES["treasure-chests-3"] = () => {
  const u = ids("tc3");
  let o = goldDefs(u) + chestDefs(u) + defs(
    lin(u("bg"), [[0, "#0a0408"], [0.5, "#3a1408"], [1, "#a85a14"]]),
    rad(u("aura"), [[0, "#fffbd0", 1], [0.25, "#ffd860", 0.7], [0.6, "#ff9a20", 0.28], [1, "#ff6a10", 0]]),
    lin(u("sh"), [[0, "#0a0204", 0.5], [0.5, "#0a0204", 0], [1, "#0a0204", 0.5]], 0, 0, 1, 0),
    lin(u("col"), [[0, "#0c0608"], [0.5, "#3a2418"], [1, "#0c0608"]], 0, 0, 1, 0),
  );
  o += `<rect width="100" height="110" fill="url(#${u("bg")})"/>`;
  [[6, 8], [88, 8], [26, 5], [70, 5]].forEach(([x, w], i) => (o += `<rect x="${x - w / 2}" y="0" width="${w}" height="78" fill="url(#${u("col")})" opacity="${i < 2 ? 0.95 : 0.7}"/>`));
  o += P("M0 22Q50 -10 100 22V0H0Z", "#050204") + `<path d="M0 22Q50 -10 100 22" fill="none" stroke="#a85a28" stroke-width=".5" opacity=".6"/>`;
  o += `<ellipse cx="50" cy="48" rx="70" ry="54" fill="url(#${u("aura")})"/>`;
  o += `<g opacity=".6">${K.rays(50, 40, 18, "#fff0b0", 0.22, 110, 0.4)}</g>`;
  o += mist(u("m"), 30, 30, "#ffb060", 0.2);
  // the mountain of gold: three overlapping mounds
  const mounds = [[50, 50, 68, 0.52], [8, 34, 30, 0.7], [94, 36, 40, 0.7]];
  const hd = mounds.map(([cx, hw, ht, pw]) => moundPath(cx, 100, hw, ht, pw, 22)).join("");
  o += E(50, 99, 56, 6, "#000", 'opacity=".5"') + P(hd, `url(#${u("hp")})`);
  o += `<clipPath id="${u("cl")}"><path d="${hd}"/></clipPath><g clip-path="url(#${u("cl")})">${arcs(7, 120, 0, 36, 100, 100, "#fff0a0", 0.55, 0.3, 2.2)}${arcs(8, 90, 0, 36, 100, 100, "#4a2a05", 0.5, 0.3, 2.2)}</g>`;
  let pts = [];
  mounds.forEach(([cx, hw, ht, pw], i) => (pts = pts.concat(heapPts(51 + i, cx, 99, hw, ht, [84, 26, 30][i], 2.3, pw))));
  o += coins(u, pts);
  const c1 = chest(u, 2, 94, 30, 14, 14);
  o += c1.back + P(moundPath(17, 82, 11, 7, 0.7, 8), `url(#${u("hp")})`) + coins(u, heapPts(61, 17, 82, 11, 8, 12, 2)) + c1.front;
  const c2 = chest(u, 70, 92, 30, 14, 14);
  o += c2.back + P(moundPath(85, 80, 11, 7, 0.7, 8), `url(#${u("hp")})`) + coins(u, heapPts(62, 85, 80, 11, 8, 12, 2)) + c2.front;
  o += `<path d="M24 62Q31 57 38 62Q38 74 31 79Q24 74 24 62Z" fill="#a8341a" stroke="#f2c040" stroke-width=".8"/><path d="M31 58V77M25 66H37" stroke="#f2c040" stroke-width=".6"/>`;
  o += goblet(74, 68, 1.3, 14) + goblet(40, 82, 1.1, -10) + crown(u, 62, 54, 1.25);
  o += gems(u, 71, 14, 50, 96, 52, 56, 2.3, 0.55);
  o += pearls(12, 72, 32, 82, 4, 10);
  o += coins(u, fanPts(72, 20, 90, 60, 96, 22, 16, 2.3, 3.2));
  // the Arkenstone: a white jewel burning on the summit
  o += glow(u("ark"), 50, 34, 24, "#ffffff", 0.95) + gem(u, 50, 34, 4.6, 4);
  o += glint(u, 50, 33, 11) + glint(u, 30, 56, 5) + glint(u, 70, 52, 4.4) + glint(u, 40, 74, 4) + glint(u, 62, 82, 4) + glint(u, 22, 82, 3.4) + glint(u, 80, 74, 3.4) + glint(u, 50, 88, 3.2);
  o += `<rect width="100" height="100" fill="url(#${u("sh")})"/>`;
  return finish(o, { vig: 1, bottom: 0.5 });
};

// ======================================================================================================
// War kit (purple Chapter 3 cards)
// ======================================================================================================
const spearW = () => "";
// Wavy pennant on a pole: pole from (x,y) up `len`; flag blowing in direction dir.
function banner(x, y, len, col, dir = 1, emblem = "#f4d27a", seed = 1) {
  const r = rng(seed), w = len * 0.5 * dir, h = len * 0.3, t = y - len;
  const p = `M${x} ${t + 1}Q${g1(x + w * 0.3)} ${g1(t - 1.2)} ${g1(x + w * 0.6)} ${g1(t + 0.8)}T${g1(x + w)} ${g1(t + 1.5)}L${g1(x + w * 0.86)} ${g1(t + h * 0.5)}L${g1(x + w * 1.02)} ${g1(t + h * 0.78)}L${g1(x + w * 0.78)} ${g1(t + h * 0.9)}Q${g1(x + w * 0.5)} ${g1(t + h * 1.15)} ${g1(x + w * 0.3)} ${g1(t + h * 0.95)}Q${g1(x + w * 0.1)} ${g1(t + h * 0.8)} ${x} ${g1(t + h)}Z`;
  return `<path d="M${x} ${y}V${g1(t - 1)}" stroke="#1a1018" stroke-width="${g1(len * 0.04 + 0.3)}" stroke-linecap="round"/><circle cx="${x}" cy="${g1(t - 1.2)}" r="${g1(len * 0.025 + 0.4)}" fill="#c8b070"/><path d="${p}" fill="${col}" stroke="#08040c" stroke-width=".3"/><path d="M${x} ${t + 1}Q${g1(x + w * 0.3)} ${g1(t - 1.2)} ${g1(x + w * 0.6)} ${g1(t + 0.8)}T${g1(x + w)} ${g1(t + 1.5)}" fill="none" stroke="#fff" stroke-width=".3" opacity=".35"/><circle cx="${g1(x + w * 0.42)}" cy="${g1(t + h * 0.5)}" r="${g1(h * 0.2)}" fill="none" stroke="${emblem}" stroke-width="${g1(h * 0.07 + 0.1)}"/><circle cx="${g1(x + w * 0.42)}" cy="${g1(t + h * 0.5)}" r="${g1(h * 0.07)}" fill="${emblem}"/>`;
}
// Smoke column: puffs rising from (x,y) height h, drifting dx; `lit` warms the underside.
function smoke(seed, x, y, h, dx, n, w, col = "#1c1026", lit = "#ff7a30", o = 0.7) {
  const r = rng(seed);
  let out = "";
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), cx = x + dx * t + (r() - 0.5) * w * 0.4, cy = y - h * t, rr = w * (0.4 + t * 0.9) * (0.8 + r() * 0.4);
    out += `<ellipse cx="${g1(cx)}" cy="${g1(cy)}" rx="${g1(rr)}" ry="${g1(rr * 0.75)}" fill="${col}" opacity="${g1((o * (1 - t * 0.55)) * 100) / 100}"/>`;
    if (lit && t < 0.6) out += `<ellipse cx="${g1(cx - rr * 0.1)}" cy="${g1(cy + rr * 0.3)}" rx="${g1(rr * 0.7)}" ry="${g1(rr * 0.4)}" fill="${lit}" opacity="${g1(0.28 * (1 - t) * 100) / 100}"/>`;
  }
  return out;
}
// Courses of stone blocks (mortar lines) in a box.
function blocks(seed, x0, y0, x1, y1, bw, bh, col = "#0a0612", o = 0.6) {
  const r = rng(seed);
  let d = "";
  for (let y = y0, j = 0; y < y1; y += bh, j++) {
    d += `M${x0} ${g1(y)}H${x1}`;
    for (let x = x0 + (j % 2) * bw * 0.5 + r() * 1.5; x < x1; x += bw * (0.8 + r() * 0.5)) d += `M${g1(x)} ${g1(y)}v${g1(bh)}`;
  }
  return `<path d="${d}" fill="none" stroke="${col}" stroke-width=".35" opacity="${o}"/>`;
}
function ladder(x0, y0, x1, y1, w = 2.4, rungs = 9, col = "#3a2418", hl = "#d88a4a") {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = (-dy / l) * w * 0.5, ny = (dx / l) * w * 0.5;
  let s = `<path d="M${g1(x0 + nx)} ${g1(y0 + ny)}L${g1(x1 + nx)} ${g1(y1 + ny)}M${g1(x0 - nx)} ${g1(y0 - ny)}L${g1(x1 - nx)} ${g1(y1 - ny)}" stroke="${col}" stroke-width=".9" stroke-linecap="round"/><path d="M${g1(x0 - nx)} ${g1(y0 - ny)}L${g1(x1 - nx)} ${g1(y1 - ny)}" stroke="${hl}" stroke-width=".25" opacity=".7"/>`;
  let rg = "";
  for (let i = 1; i < rungs; i++) { const t = i / rungs; rg += `M${g1(x0 + dx * t + nx)} ${g1(y0 + dy * t + ny)}L${g1(x0 + dx * t - nx)} ${g1(y0 + dy * t - ny)}`; }
  return s + `<path d="${rg}" stroke="${col}" stroke-width=".6"/>`;
}
const warDefs = (u) => defs(
  lin(u("sky"), [[0, "#130c2a"], [0.4, "#3c1c58"], [0.72, "#b8423c"], [1, "#ff9a3c"]]),
  lin(u("stone"), [[0, "#3e3052"], [0.5, "#241a34"], [1, "#120c1c"]]),
  lin(u("wood"), [[0, "#6a4028"], [0.5, "#3a2214"], [1, "#180c08"]]),
  lin(u("iron"), [[0, "#9a9ab0"], [0.5, "#3a3a4c"], [1, "#14141c"]]),
  lin(u("gnd"), [[0, "#33203c"], [1, "#0a0610"]]),
  rad(u("fire"), [[0, "#ffd070", 0.9], [0.4, "#ff7a20", 0.4], [1, "#ff4a10", 0]]),
);
// Fine stars (kit stars are too coarse for small cards)
const starField = (seed, n, h = 40, o = 0.7) => { const r = rng(seed); let d = ""; for (let i = 0; i < n; i++) d += `<circle cx="${g1(r() * 100)}" cy="${g1(r() * h)}" r="${g1(0.12 + r() * 0.28)}" fill="#fff" opacity="${g1(o * (0.4 + r() * 0.6))}"/>`; return d; };
// A burning torch/brazier flame with glow (id must be unique).
const fireAt = (u, id, x, y, h, glowR = null) => glow(u(id), x, y - h * 0.5, glowR || h * 2.4, "#ff9a3a", 0.85) + flame(x, y, h, "#ff6a1a", "#ffe08a");
function peak(apex, left, right, base, lit, shade, snow, seed) {
  const r = rng(seed), [ax, ay] = apex;
  const jag = (x0, y0, x1, y1, n) => {
    let d = "";
    for (let i = 1; i < n; i++) { const t = i / n; d += `L${g1(x0 + (x1 - x0) * t + (r() - 0.5) * 3)} ${g1(y0 + (y1 - y0) * t + (r() - 0.5) * 2)}`; }
    return d + `L${x1} ${y1}`;
  };
  const midx = ax + (r() - 0.5) * 3;
  const lp = `M${ax} ${ay}${jag(ax, ay, left, base, 5)}L${midx} ${base}Z`;
  const rp = `M${ax} ${ay}${jag(ax, ay, right, base, 5)}L${midx} ${base}Z`;
  let s = P(rp, shade) + P(lp, lit);
  s += P(`M${ax} ${ay}L${g1(ax - (ax - left) * 0.26)} ${g1(ay + (base - ay) * 0.26)}L${g1(ax - 2)} ${g1(ay + (base - ay) * 0.2)}L${g1(ax + 1)} ${g1(ay + (base - ay) * 0.3)}L${g1(ax + (right - ax) * 0.24)} ${g1(ay + (base - ay) * 0.26)}Z`, snow, 'opacity=".85"');
  s += `<path d="${[0.3, 0.5, 0.7].map((t) => `M${g1(ax + (left - ax) * t * 0.5)} ${g1(ay + (base - ay) * t)}L${g1(ax + (r() - 0.3) * 4)} ${g1(ay + (base - ay) * (t - 0.2))}`).join("")}" stroke="${shade}" stroke-width=".5" opacity=".5" fill="none"/>`;
  return s;
}

// ======================================================================================================
// War figures: shaded, lit figures built from joints. Every figure is a <symbol>-like <g> drawn once per scene
// (torso, neck, head, tapered limbs, armour plates, weapons) and <use>d with a scale and flip.
// Order inside: cloak, far arm, legs, torso, belt/skirt, near arm, pauldron, NECK, head, weapons.
// ======================================================================================================
const g2 = (n) => Math.round(n * 100) / 100;
let FK = null; // { u, hl, used }
const figStart = (u, hl = "#ffb070") => (FK = { u, hl, used: new Map(), heads: new Set() });
const F = (id) => `url(#${FK.u(id)})`;
// Tapered limb with round ends, a lit edge on the +x side and a shaded edge opposite.
function limb(a, b, w0, w1, fill, fx = true) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, sg = nx > 0 ? 1 : -1;
  const Q = (p, w, s) => `${g2(p[0] + nx * w * s)} ${g2(p[1] + ny * w * s)}`;
  const d = `M${Q(a, w0, 1)}L${Q(b, w1, 1)}A${g2(w1)} ${g2(w1)} 0 0 0 ${Q(b, w1, -1)}L${Q(a, w0, -1)}A${g2(w0)} ${g2(w0)} 0 0 0 ${Q(a, w0, 1)}Z`;
  const edge = (k) => `M${g2(a[0] + nx * w0 * k * sg)} ${g2(a[1] + ny * w0 * k * sg)}L${g2(b[0] + nx * w1 * k * sg)} ${g2(b[1] + ny * w1 * k * sg)}`;
  return `<path d="${d}" fill="${fill}"/>` + (fx ? `<path d="${edge(0.55)}" stroke="${FK.hl}" stroke-width="${g2(w1 * 0.22)}" opacity=".38" fill="none"/><path d="${edge(-0.62)}" stroke="#000" stroke-width="${g2(w1 * 0.3)}" opacity=".22" fill="none"/>` : "");
}
const orcHead = () =>
  `<g transform="scale(.235)"><path d="M-5 0L-11 -6L-5 4Z" fill="${F("os")}" stroke="#0c1008" stroke-width=".5"/><path d="M-4 -2L8 -4C11 -3 12.4 0 11.6 2.2L12.6 3.8L10.2 5.2L10.6 7.8L8 8.6C5 10.4 0 10 -3.4 6.4Z" fill="${F("os")}" stroke="#0c1008" stroke-width=".5" stroke-linejoin="round"/><path d="M-4 -2L8 -4C10 -3.4 11.4 -1.6 11.6 0.4C8 -1 2 -0.8 -4 1Z" fill="#000" opacity=".35"/><path d="M5 2C8 2.4 11 1.6 11.6 0.6" stroke="${FK.hl}" stroke-width=".6" fill="none" opacity=".6"/><path d="M-7.5 0C-8 -8 -1 -11.6 6 -9L8 -4L3 -3L-3 -1Z" fill="${F("oa")}" stroke="#07040c" stroke-width=".5"/><path d="M-7 -2C-6 -8 -1 -10.8 5.4 -8.6" fill="none" stroke="${FK.hl}" stroke-width=".7"/><path d="M-0.6 -10.2L1.4 -16L3.2 -9.4Z" fill="${F("oa")}" stroke="#07040c" stroke-width=".4"/><path d="M6.4 -1.6C8 -2.6 9.6 -2.4 10.4 -1.4C9 -0.4 7.6 -0.4 6.4 -1.6Z" fill="#ffd040"/><ellipse cx="8.4" cy="-1.6" rx=".5" ry=".9" fill="#2a0a00"/><path d="M5 -3.4L10 -2.6L8 -4.6Z" fill="#141a0e"/><path d="M3.6 4.6Q8 3.6 10.4 5.2" fill="none" stroke="#1a0a0a" stroke-width=".9"/><path d="M9.4 5.4L10.4 1.8L8.2 4.8Z" fill="#f0e6cc" stroke="#6a5a3a" stroke-width=".2"/><path d="M5.6 5.2L6.6 7L7.6 5.2Z" fill="#f0e6cc"/><path d="M11.4 1.2L12.2 2.6" stroke="#0a0a08" stroke-width=".8"/></g>`;
const manHead = (plume) =>
  `<g transform="scale(-.205 .205)"><path d="M-6 8C-8 4 -7 -1 -4 -4L5 -4C7 0 7 6 5 10C2 12 -3 12 -6 8Z" fill="${F("ms")}" stroke="#2a1008" stroke-width=".4"/><path d="M-6 8C-8 4 -7 -1 -4 -4L-2 -3C-3 2 -3 6 -2 10C-4 10 -5.4 9.4 -6 8Z" fill="#ffb878" opacity=".4"/><path d="M5 -3L7 3C7.4 6 6.4 9 5 10Z" fill="#6a3418" opacity=".6"/><path d="M-5 5C-4 8 -1 10 3 10.6L5 10C3 12 -2 12.6 -5 10Z" fill="#2a1a10"/><path d="M-6.4 -1L-9 0.6L-6.6 3Z" fill="#c88a5a" stroke="#2a1008" stroke-width=".3"/><path d="M-5.6 -0.2C-3.6 -1.2 -2 -0.8 -0.6 0.4" fill="none" stroke="#1a0c08" stroke-width="1"/><ellipse cx="-3.2" cy="1.2" rx="1" ry=".6" fill="#fff6e0"/><circle cx="-3.4" cy="1.2" r=".45" fill="#1a0c08"/><path d="M-6 4.6L-3 5.4" stroke="#6a3020" stroke-width=".6"/><path d="M-8 -1C-8.6 -7 -3 -10.4 3 -9.4C7 -8.6 8 -4 7.4 -1L5 -3L-4 -3Z" fill="${F("st")}" stroke="#1a1428" stroke-width=".5"/><path d="M-3.6 -3L-3 6" stroke="#3a4058" stroke-width="1.4"/><path d="M-6 -3.4L-7 5L-4 6Z" fill="${F("st")}" stroke="#1a1428" stroke-width=".4"/><path d="M-7.6 -5.6C-6 -9 -2 -10.2 2 -9.6" fill="none" stroke="${FK.hl}" stroke-width=".7" opacity=".9"/>${plume ? `<path d="M1 -9.6C6 -14 14 -12 20 -6C14 -8 8 -7 5 -4Z" fill="${F(plume)}" stroke="#2a0810" stroke-width=".4"/>` : ""}</g>`;
const POSE = {};
const defPose = (nm, p) => (POSE[nm] = { nm, ...p });
// orc poses
defPose("carry", { n: [2.4, -4.8], h: [3.9, -7.1], a: [[3.8, -3.6, 3.4, -6.6], [-0.6, -5.2, 0.8, -6.8]], l: [[1.8, 3.2, 3, 6.4], [-1.8, 3.4, -3.2, 6.4]] });
defPose("carry2", { n: [2.6, -4.8], h: [4.1, -7.1], a: [[4.2, -3.8, 3.8, -6.8], [-0.4, -5.4, 1, -6.8]], l: [[3.2, 2.8, 4.2, 6.4], [-1.2, 3.6, -2.6, 6.4]] });
defPose("hack", { n: [3, -4.8], h: [4.7, -7], a: [[2.2, -7.6, 3.4, -10.4], [5.8, -4.2, 7.2, -2.8]], l: [[4.6, 2.6, 7, 6.2], [-1.4, 3.8, -4.6, 6.4]],
  wp: `<path d="M3.2 -10.6C6.6 -13.4 11.4 -10.6 11.2 -4.2C9.4 -9 6.4 -9.6 3.6 -9Z" fill="${"#c8d0e8"}" stroke="#1a1428" stroke-width=".2"/><path d="M3.4 -10.4C6.8 -12.8 11 -10.4 11 -5" fill="none" stroke="#fff" stroke-width=".25"/><path d="M2.4 -9.6L4.6 -11.2" stroke="#7a5a2a" stroke-width=".9" stroke-linecap="round"/>` });
defPose("slash", { n: [2.6, -4.9], h: [4.2, -7.2], a: [[4.6, -3.4, 7.2, -4.6], [0.4, -4.6, 1.6, -3.4]], l: [[3.8, 2.6, 6, 6], [-1.2, 3.6, -3.8, 6.4]],
  wp: `<path d="M7.2 -4.8C10.6 -9 16 -8.4 18 -3.6C15 -6.4 11.4 -6.4 8 -3.8Z" fill="#c8d0e8" stroke="#1a1428" stroke-width=".2"/><path d="M7.6 -5C11 -8.4 15.6 -8 17.6 -4" fill="none" stroke="#fff" stroke-width=".25"/><path d="M6.6 -3.6L7.6 -5.6" stroke="#7a5a2a" stroke-width=".9" stroke-linecap="round"/>` });
defPose("climb", { n: [2.4, -5.2], h: [3.6, -7.6], a: [[2.6, -7.6, 3.4, -10.2], [4.4, -7.2, 4.6, -10.6]], l: [[3.6, 0.8, 3.8, 4.4], [1.4, 3.6, 1.8, 7.2]] });
defPose("banner", { n: [2.2, -5], h: [3.4, -7.4], a: [[3.4, -4.4, 3.6, -7.4], [0, -4.6, 1.6, -3.6]], l: [[1.6, 3.2, 2.6, 6.4], [-1.6, 3.4, -3, 6.4]] });
// men
defPose("guard", { n: [0.8, -5.2], h: [1.2, -7.6], a: [[3, -3.4, 4.4, -4.6], [-0.4, -6.4, 0.2, -9.4]], l: [[2.4, 3, 3.2, 6.4], [-1.6, 3.4, -2.6, 6.4]],
  wp0: `<path d="M0.2 -9.6L-3.2 -18.6L-2.2 -19L1.2 -10Z" fill="${"#c8d0e8"}" stroke="#1a1428" stroke-width=".2"/><path d="M-0.2 -10.4L-2.8 -18" stroke="#fff" stroke-width=".22"/><path d="M-1.4 -9.4L1.8 -10.6" stroke="#c8a050" stroke-width=".8" stroke-linecap="round"/>`,
  wp: `<circle cx="5.2" cy="-4.2" r="3.7" fill="#0a0c20"/><circle cx="5.2" cy="-4.2" r="3.4" fill="${"url(#SHF)"}" stroke="${"url(#STF)"}" stroke-width=".55"/><path d="M5.2 -4.2L5.2 -7M5.2 -4.2L8 -3.4M5.2 -4.2L3 -2M5.2 -4.2L3.2 -6.4" stroke="#e0b860" stroke-width=".28" opacity=".8"/><circle cx="5.2" cy="-4.2" r="1.1" fill="url(#STF)" stroke="#1a1428" stroke-width=".15"/><path d="M2 -5.2C2.4 -7.4 4 -8 5.6 -7.9" stroke="${"#ffb86a"}" stroke-width=".22" fill="none"/>` });
defPose("march", { n: [1.4, -5.2], h: [2.3, -7.6], a: [[2.6, -3.4, 3.2, -5.2], [-0.8, -3.2, -1.6, -1.8]], l: [[2.4, 3.2, 3.2, 6.4], [-1.4, 3.4, -2.8, 6.4]],
  wp: `<path d="M3.2 3L3.4 -17" stroke="#3a2a22" stroke-width=".35"/><path d="M3.4 -17L4 -19L3.2 -18.4L2.6 -19.2Z" fill="#dfe4f0" stroke="#1a1428" stroke-width=".12"/>` });
defPose("torch", { n: [1.2, -5.3], h: [2, -7.7], a: [[2.8, -7, 3.6, -9.6], [-0.8, -3.2, -1.2, -1.8]], l: [[2.2, 3.2, 3, 6.4], [-1.4, 3.4, -2.8, 6.4]], wp: `<path d="M3.6 -9.6L3.9 -12.4" stroke="#3a2210" stroke-width=".55" stroke-linecap="round"/>` });
defPose("lean", { n: [3.2, -4.2], h: [4.8, -6.4], a: [[4.6, -2.6, 7, -1.6], [2.2, -2.4, 5, -0.8]], l: [[2.8, 3, 4, 6.4], [-2.4, 3.6, -5, 6.4]] });
defPose("point", { n: [0.6, -5.4], h: [1, -7.8], a: [[3.2, -6.4, 6.2, -8.4], [-0.6, -3.2, -0.6, -1.6]], l: [[1.4, 3.2, 1.8, 6.4], [-1, 3.2, -1.6, 6.4]],
  back: `<path d="M-1 -5C-4 -2 -5.6 2 -5.8 7L-3 6L-2 8L0 6L1.4 7.4L1 -4Z" fill="${"url(#CLK)"}" stroke="#0a0610" stroke-width=".2"/>` });
defPose("hurl", { n: [1.2, -5.2], h: [1.8, -7.6], a: [[3.6, -7.4, 5.4, -9.8], [-0.6, -3.8, -0.4, -2]], l: [[2.4, 3, 3.4, 6.4], [-1.4, 3.4, -2.6, 6.4]] });
defPose("ride", { n: [2.6, -4.8], h: [4, -7], a: [[4.4, -2.8, 6.4, -3.4], [3, -2.6, 4.2, -3.2]], l: [[2.8, 2.2, 1.2, 6.2], [2.4, 2.6, 0.6, 6.4]],
  back: `<path d="M0 -4.6C-3 -4 -6 -1 -8.6 3.6C-6 2.6 -4 3.2 -2.6 5L-1.4 0Z" fill="url(#CLK)" stroke="#0a0610" stroke-width=".2"/>`,
  wp: `<path d="M-4 -4L24 -1" stroke="#4a3220" stroke-width=".5"/><path d="M24 -1L28 -.6L24.4 .2Z" fill="#dfe4f0" stroke="#1a1428" stroke-width=".12"/><path d="M18.6 -1.8L25.6 -4L23.6 -1.2Z" fill="url(#PEN)" stroke="#2a0810" stroke-width=".15"/>` });
// Replace gradient placeholders with the scene's ids at draw time
const fill = (s) => s.replace(/url\(#(SHF|STF|CLK|PEN)\)/g, (m, k) => F({ SHF: "sh", STF: "st", CLK: "clk", PEN: "pen" }[k]));
function figSym(kind, nm, v) {
  const p = POSE[nm], o = kind === "orc", [nx, ny] = p.n, [hx, hy] = p.h;
  const skin = o ? F("os") : F("ms"), sl = o ? F("os") : F("mm"), lg = o ? F("ol") : F("ol"), cl = F(v);
  const lw = o ? 1.9 : 1.45, aw = o ? 1.55 : 1.15, hw = o ? 2.5 : 1.9;
  const sN = [nx - 0.9, ny + 1.1], sF = [nx + 1.2, ny + 1.2];
  const arm = (s, [ex, ey, wx, wy]) => {
    let r = limb(s, [ex, ey], aw, aw * 0.82, sl) + limb([ex, ey], [wx, wy], aw * 0.82, aw * 0.66, sl);
    r += limb([ex + (wx - ex) * 0.4, ey + (wy - ey) * 0.4], [wx, wy], aw * 0.78, aw * 0.62, o ? F("ol") : F("st"), false);
    return r + `<circle cx="${wx}" cy="${wy}" r="${g2(aw * 0.62)}" fill="${o ? skin : F("st")}" stroke="#0a0610" stroke-width=".14"/>`;
  };
  let d = p.back || "";
  d += arm(sF, p.a[1]);
  if (p.wp0) d += p.wp0;
  for (const [kx, ky, fx, fy] of [p.l[1], p.l[0]]) {
    d += limb([0, 0.4], [kx, ky], lw, lw * 0.8, lg) + limb([kx, ky], [fx, fy], lw * 0.8, lw * 0.55, o ? lg : F("mm"), false);
    d += `<circle cx="${kx}" cy="${ky}" r="${g2(lw * 0.62)}" fill="${o ? F("op") : F("st")}" stroke="#0a0610" stroke-width=".14"/><path d="M${g2(fx - 0.9)} ${g2(fy - 0.5)}L${g2(fx + 2.2)} ${g2(fy - 0.2)}L${g2(fx + 2.3)} ${g2(fy + 0.6)}L${g2(fx - 0.9)} ${g2(fy + 0.6)}Z" fill="#1c1210" stroke="#0a0610" stroke-width=".14"/>`;
  }
  // torso
  const body = `M${g2(nx - hw - 0.5)} ${g2(ny + 0.6)}C${g2(nx - hw - 1)} ${g2(ny * 0.4)} ${-hw - 0.2} -1.4 ${-hw + 0.1} 0.9L${hw - 0.1} 0.9C${hw + 0.2} -1.4 ${g2(nx + hw + 1)} ${g2(ny * 0.4)} ${g2(nx + hw + 0.5)} ${g2(ny + 0.6)}Q${nx} ${g2(ny - 1.1)} ${g2(nx - hw - 0.5)} ${g2(ny + 0.6)}Z`;
  d += `<path d="${body}" fill="${o ? F("oa") : F("mm")}"/>`;
  if (o) d += `<path d="M${g2(nx - hw * 0.7)} ${g2(ny + 1.4)}L${g2(nx + hw * 0.7)} ${g2(ny + 1.4)}L${g2(hw * 0.6)} -1.4L${g2(-hw * 0.6)} -1.4Z" fill="${F("op")}" stroke="#0a0610" stroke-width=".15"/><path d="M${g2(nx - hw * 0.5)} ${g2(ny + 2.2)}L${g2(nx + hw * 0.5)} ${g2(ny + 2.2)}M${g2(-hw * 0.5)} -2.4L${g2(hw * 0.5)} -2.4" stroke="#0a0610" stroke-width=".18" opacity=".6"/><path d="M${g2(nx + hw * 0.5)} ${g2(ny + 1.5)}L${g2(hw * 0.5)} -1.5" stroke="${FK.hl}" stroke-width=".25" opacity=".4"/>`;
  else d += `<path d="M${g2(nx - hw * 0.8)} ${g2(ny + 1)}L${g2(nx + hw * 0.8)} ${g2(ny + 1)}L${g2(hw * 0.7)} 0.8L${g2(-hw * 0.7)} 0.8Z" fill="${cl}" stroke="#0a0610" stroke-width=".15"/><path d="M${g2(nx)} ${g2(ny + 1)}L0 0.8" stroke="#f0d070" stroke-width=".3" opacity=".8"/>`;
  d += `<path d="M${-hw} 0.1H${hw}V1.1H${-hw}Z" fill="${F("ol")}" stroke="#0a0610" stroke-width=".15"/><rect x="-0.5" y="0.05" width="1" height="1.1" fill="#d8b050" stroke="#0a0610" stroke-width=".1"/>`;
  d += `<path d="M${-hw} 1L${g2(-hw - 0.4)} 3.6L-0.7 3.2L0 4L0.7 3.2L${g2(hw + 0.4)} 3.6L${hw} 1Z" fill="${o ? F("cm") : cl}" stroke="#0a0610" stroke-width=".15"/><path d="M${g2(-hw * 0.4)} 1.4L${g2(-hw * 0.5)} 3.2M${g2(hw * 0.4)} 1.4L${g2(hw * 0.5)} 3.2" stroke="#000" stroke-width=".2" opacity=".4"/>`;
  if (p.mid) d += p.mid;
  d += arm(sN, p.a[0]);
  // pauldrons
  d += `<path d="M${g2(nx - hw - 0.9)} ${g2(ny + 1.8)}Q${g2(nx - hw - 0.5)} ${g2(ny - 1)} ${g2(nx + 0.4)} ${g2(ny - 0.3)}L${g2(nx + 0.2)} ${g2(ny + 1.1)}Z" fill="${o ? F("op") : F("st")}" stroke="#0a0610" stroke-width=".16"/><path d="M${g2(nx - hw - 0.5)} ${g2(ny + 0.2)}Q${g2(nx - 0.8)} ${g2(ny - 0.8)} ${g2(nx + 0.2)} ${g2(ny - 0.2)}" fill="none" stroke="${FK.hl}" stroke-width=".3" opacity=".8"/>`;
  if (o) d += `<path d="M${g2(nx - hw - 0.4)} ${g2(ny + 0.3)}L${g2(nx - hw - 1.3)} ${g2(ny - 1.3)}L${g2(nx - hw + 0.5)} ${g2(ny - 0.2)}ZM${g2(nx - 0.9)} ${g2(ny - 0.4)}L${g2(nx - 0.6)} ${g2(ny - 1.9)}L${g2(nx + 0.2)} ${g2(ny - 0.3)}Z" fill="${F("oa")}" stroke="#0a0610" stroke-width=".14"/>`;
  const nk = o ? 0.9 : 0.7;
  d += `<path d="M${g2(nx - nk)} ${g2(ny + 0.9)}L${g2(nx + nk + 0.1)} ${g2(ny + 0.9)}L${g2(hx + nk - 0.1)} ${g2(hy + 1.3)}L${g2(hx - nk)} ${g2(hy + 1.3)}Z" fill="${skin}" stroke="#0a0610" stroke-width=".14"/><path d="M${g2(nx - nk)} ${g2(ny + 0.9)}L${g2(hx - nk)} ${g2(hy + 1.3)}" stroke="#000" stroke-width=".35" opacity=".3"/>`;
  const hid = o ? "oh" : v === "cr" ? "mhp" : "mh";
  FK.heads.add(hid);
  d += `<use href="#${FK.u(hid)}" transform="translate(${hx} ${hy})"/>`;
  if (p.wp) d += p.wp;
  return fill(d);
}
// Place a figure; kind "orc" | "man", pose name, cloth variant (cb blue, cr crimson, cm violet), flip, fade (opacity).
function fg(x, y, s, kind, nm, v = "cb", flip = 1, fade = 1) {
  const id = `f-${kind}-${nm}-${v}`;
  FK.used.set(id, [kind, nm, v]);
  return `<use href="#${FK.u(id)}" transform="translate(${g1(x)} ${g1(y)}) scale(${g2(flip * s)} ${g2(s)})"${fade < 1 ? ` opacity="${fade}"` : ""}/>`;
}
const figEnd = () => {
  const gs = [
    lin(FK.u("os"), [[0, "#25301f"], [0.5, "#4a5a30"], [1, "#8a9a4c"]], 0, 0, 1, 0), lin(FK.u("ms"), [[0, "#7a4a30"], [0.5, "#c88a5c"], [1, "#ffc890"]], 0, 0, 1, 0),
    lin(FK.u("oa"), [[0, "#100c18"], [0.5, "#2a2234"], [1, "#5a4a60"]], 0, 0, 1, 0.3), lin(FK.u("op"), [[0, "#1c1014"], [0.5, "#4a2a28"], [1, "#a05a34"]], 0, 0, 1, 0.3),
    lin(FK.u("mm"), [[0, "#3a4258"], [0.5, "#7a86a8"], [1, "#d0d8f0"]], 0, 0, 1, 0.3), lin(FK.u("st"), [[0, "#4a5068"], [0.45, "#c8d0e8"], [0.6, "#ffffff"], [1, "#6a7088"]], 0, 0, 1, 1),
    lin(FK.u("ol"), [[0, "#241408"], [0.5, "#5a3a22"], [1, "#9a6a3a"]], 0, 0, 1, 0),
    lin(FK.u("cb"), [[0, "#141850"], [0.5, "#2c3a9a"], [1, "#6a7ae0"]], 0, 0, 1, 0), lin(FK.u("cr"), [[0, "#3a0818"], [0.5, "#8a1c34"], [1, "#e0506a"]], 0, 0, 1, 0), lin(FK.u("cm"), [[0, "#1a0c24"], [0.5, "#3a2050"], [1, "#6a4a80"]], 0, 0, 1, 0),
    lin(FK.u("clk"), [[0, "#0c1040"], [1, "#2a3a9a"]], 0, 0, 1, 0), lin(FK.u("pen"), [[0, "#8a1c34"], [1, "#e0506a"]], 0, 0, 1, 0), lin(FK.u("sh"), [[0, "#3a4aa8"], [0.5, "#1c2468"], [1, "#0c0e34"]], 0, 0, 1, 1),
  ];
  const syms = [...FK.used].map(([id, [kind, nm, v]]) => `<g id="${FK.u(id)}" stroke="#0a0610" stroke-width=".16" stroke-linejoin="round" stroke-linecap="round">${figSym(kind, nm, v)}</g>`).join("");
  const hd = [...FK.heads].map((h) => `<g id="${FK.u(h)}">${h === "oh" ? orcHead() : manHead(h === "mhp" ? "pen" : "")}</g>`).join("");
  return defs(gs.join("") + hd + syms);
};

// ---- horses: a galloping horse (side view, facing right, ground at y = 0) in a coat colour; riders are figures ("ride")
const COATS = { hb: ["#a05a30", "#5a2a14", "#3a1a0c"], hg: ["#dcdfe8", "#8a90a8", "#5a6078"], hk: ["#4a4258", "#1e1a2a", "#100c18"], hc: ["#c07a38", "#6a3414", "#4a2208"] };
function horseSym(c) {
  const fillc = F(c), dark = F(c + "d"), seg = (pts, ws, fl) => pts.slice(1).map((p, i) => limb(pts[i], p, ws[i], ws[i + 1], i === 2 ? F("hd") : fl)).join("");
  let d = seg([[5.4, -7.2], [7.6, -4], [5.8, -2.6], [6.8, -1.4]], [1.5, 1.0, 0.8, 0.8], dark) + seg([[-4.6, -7.8], [-6.4, -4], [-4, -2.6], [-4.8, -1.2]], [1.7, 1.1, 0.8, 0.8], dark);
  d += `<path d="M-6.6 -10C-9 -10.6 -12 -9 -14.4 -5.4C-12 -7.6 -9.4 -8.2 -6.8 -8.6Z" fill="#14101c" stroke="#0a0610" stroke-width=".15"/><path d="M-7 -10.2C-10 -10.6 -12.6 -8.6 -15 -4.6" fill="none" stroke="${FK.hl}" stroke-width=".25" opacity=".6"/>`;
  d += `<path d="M-6.6 -10.4C-6 -11.4 -3 -11.2 -1 -10.7C1 -10.4 2.4 -11.4 3.6 -11.5C5 -12.8 6.2 -15 8.6 -17L9 -18.5L9.8 -17.2C10.6 -16.9 11 -16.6 11.4 -16.2C12.4 -15.4 13.2 -14.2 13.8 -12.9L13.4 -12L12.4 -12.2C11.8 -12.6 11 -13 10.4 -12.8C9.6 -12.2 8.8 -11 8.4 -9.6C8.6 -8.6 8.2 -7.2 7 -6.4C4.4 -5.4 0.6 -5.4 -2.6 -5.8C-4.4 -5.8 -5.6 -6.2 -6.4 -7C-7.4 -8 -7.2 -9.4 -6.6 -10.4Z" fill="${fillc}" stroke="#0a0610" stroke-width=".2" stroke-linejoin="round"/>`;
  d += `<path d="M-4 -6.2C0 -5.2 4 -5.4 7 -6.6C4 -5 0 -4.8 -4 -5.2Z" fill="#000" opacity=".35"/><path d="M-6 -9C-4.6 -7.6 -4 -6.6 -3.6 -6M2 -10.2C3.4 -9 4.6 -7.8 5.6 -6.6" stroke="#000" stroke-width=".3" opacity=".3" fill="none"/><path d="M-6 -10.6C-3 -11.2 1 -10.7 3.6 -11.4C5.4 -12.4 7 -14.4 8.6 -16.4" fill="none" stroke="${FK.hl}" stroke-width=".4" opacity=".7"/><path d="M-6.6 -9.6C-7.2 -8.4 -6.8 -7.4 -6 -6.8" fill="none" stroke="${FK.hl}" stroke-width=".3" opacity=".5"/>`;
  d += seg([[6.2, -7.4], [9.4, -5.4], [12, -5.6], [13, -4.4]], [1.7, 1.1, 0.85, 0.85], fillc) + seg([[-5.4, -8], [-8, -5], [-11.6, -4.4], [-12.8, -3.4]], [1.9, 1.2, 0.85, 0.85], fillc);
  // mane, face, bridle, saddle blanket
  d += `<path d="M3.6 -11.8C5 -13 6.2 -15.2 8.6 -17.2C7 -15.6 6.4 -14.2 5.8 -12.6C5 -11.4 4.2 -10.8 3.6 -11.8Z" fill="#14101c"/><path d="M8.6 -17C7 -17.6 5.4 -16 4.6 -14.6M7.4 -15.6C5.6 -15.6 4.4 -14.2 3.8 -13" stroke="#14101c" stroke-width=".5" fill="none"/>`;
  d += `<circle cx="11" cy="-15" r=".38" fill="#0a0610"/><path d="M13 -12.9L13.6 -12.6" stroke="#0a0610" stroke-width=".5"/><path d="M10 -16.2L12.4 -13.6M11.2 -12.6L9.6 -14.6L8.6 -15.8" stroke="#2a1a10" stroke-width=".3" fill="none"/><path d="M12.8 -13.4L13.5 -12.4" stroke="#8a2a2a" stroke-width=".4"/>`;
  d += `<path d="M-2.8 -10.8L2.8 -11.3L3 -8.4L-2.6 -8.2Z" fill="${F("cr")}" stroke="#0a0610" stroke-width=".18"/><path d="M-2.6 -8.7L3 -8.9" stroke="#f0d070" stroke-width=".3"/><path d="M-1.6 -11.6C-0.6 -12.2 1.4 -12.2 2.2 -11.6L1.6 -10.8L-1 -10.8Z" fill="${F("ol")}" stroke="#0a0610" stroke-width=".15"/>`;
  return d;
}
const horseGrad = () => Object.entries(COATS).map(([k, [a, b, c]]) => lin(FK.u(k), [[0, a], [1, b]]) + lin(FK.u(k + "d"), [[0, b], [1, c]])).join("") + lin(FK.u("hd"), [[0, "#2a1a1a"], [1, "#0a0608"]]);
const horse = (x, y, s, coat = "hb", flip = 1, fade = 1) => {
  FK.horses = FK.horses || new Set();
  FK.horses.add(coat);
  return `<use href="#${FK.u("h-" + coat)}" transform="translate(${g1(x)} ${g1(y)}) scale(${g2(flip * s)} ${g2(s)})"${fade < 1 ? ` opacity="${fade}"` : ""}/>`;
};
// horse + seated rider (v = surcoat colour); ground shadow
const cav = (x, y, s, coat, v, flip = 1, fade = 1) =>
  `<ellipse cx="${g1(x - flip * 1.5 * s)}" cy="${g1(y + 1 * s)}" rx="${g1(14 * s)}" ry="${g1(1.4 * s)}" fill="#04100a" opacity=".4"/>` + horse(x, y, s, coat, flip, fade) + fg(x + flip * 0.6 * s, y - 10.8 * s, s, "man", "ride", v, flip, fade);
const figEnd2 = () => {
  let d = figEnd();
  if (FK.horses) d += defs(horseGrad() + [...FK.horses].map((c) => `<g id="${FK.u("h-" + c)}" stroke-linejoin="round" stroke-linecap="round">${horseSym(c)}</g>`).join(""));
  return d;
};

const groundShadow = (x, y, rx, o = 0.45) => `<ellipse cx="${g1(x)}" cy="${g1(y)}" rx="${g1(rx)}" ry="${g1(rx * 0.16)}" fill="#000" opacity="${o}"/>`;

// ======================================================================================================
// PURPLE: battering-ram  orcs carry an iron-headed ram against a great gate; fire and smoke
// ======================================================================================================
SCENES["battering-ram"] = () => {
  const u = ids("ram");
  figStart(u, "#ffb070");
  let o = warDefs(u);
  o += `<rect width="100" height="110" fill="url(#${u("sky")})"/>` + starField(3, 40, 30);
  o += glow(u("hz"), 66, 34, 56, "#ff8a3a", 0.55);
  o += K.ridge(7, 40, 14, "#2a1640", { bottom: 80 });
  o += smoke(11, 50, 16, 40, 44, 7, 7, "#241238", "#ff7a30", 0.8) + smoke(12, 92, 12, 18, 16, 5, 5, "#2a1640", "#ff7a30", 0.7);
  const wall = (x0, x1, top, bot) => `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${bot - top}" fill="url(#${u("stone")})"/>`;
  o += wall(38, 100, 18, 80) + blocks(5, 38, 18, 100, 80, 5.5, 3.4);
  let mer = "";
  for (let x = 38; x < 100; x += 6) mer += `M${x} 18V14h3.4V18Z`;
  o += P(mer, "#2a2040") + `<path d="${mer}" fill="none" stroke="#c0602a" stroke-width=".3" opacity=".6"/>`;
  o += wall(34, 54, 6, 80) + blocks(6, 34, 6, 54, 80, 4.6, 3.2) + wall(84, 100, 4, 80) + blocks(8, 84, 4, 100, 80, 4.6, 3.2);
  let m2 = "";
  for (let x = 34; x < 54; x += 5) m2 += `M${x} 6V2h2.6V6Z`;
  for (let x = 84; x < 100; x += 5) m2 += `M${x} 4V0h2.6V4Z`;
  o += P(m2, "#2a2040");
  o += `<ellipse cx="66" cy="70" rx="40" ry="34" fill="url(#${u("fire")})" opacity=".5"/>`;
  o += R(42, 26, 2.2, 6, "#ffb050", 0.6) + R(90, 22, 2.2, 6, "#ffb050", 0.6) + R(42, 44, 2.2, 6, "#ff8a30", 0.6);
  o += fireAt(u, "f1", 44, 6, 9, 20) + fireAt(u, "f2", 94, 4, 10, 22);
  o += `<path d="M52 80V46Q52 28 68 28Q84 28 84 46V80Z" fill="#0a0610"/><path d="M54 80V46Q54 31 68 31Q82 31 82 46V80Z" fill="url(#${u("wood")})"/>`;
  let pl = "";
  for (let x = 57; x < 82; x += 3.4) pl += `M${g1(x)} 30V80`;
  o += `<path d="${pl}" stroke="#0a0408" stroke-width=".4" opacity=".7"/><rect x="66.6" y="31" width="2.4" height="49" fill="#ffb050"/><rect x="64.6" y="31" width="6.4" height="49" fill="#ff7a20" opacity=".5"/>`;
  [40, 52, 64, 74].forEach((y) => (o += `<path d="M54 ${y}H82" stroke="url(#${u("iron")})" stroke-width="2.4"/><path d="M54 ${y - 1}H82" stroke="#d8d0f0" stroke-width=".25" opacity=".6"/>` + [58, 64, 72, 78].map((x) => `<circle cx="${x}" cy="${y}" r=".5" fill="#c0b8d8"/>`).join("")));
  o += `<path d="M52 80V46Q52 28 68 28Q84 28 84 46V80" fill="none" stroke="#1c1428" stroke-width="3.4"/><path d="M52 80V46Q52 28 68 28Q84 28 84 46V80" fill="none" stroke="#e0803a" stroke-width=".4" opacity=".7"/>`;
  o += `<path d="M56 56L61 58L58.4 61L62 63L58 66L61 69L56 68Z" fill="#ff9a3a" opacity=".9"/><path d="M60 52L63 58M58 70L63 64M62 50L59 55" stroke="#2a1008" stroke-width="1"/><path d="M58 59L67 64L59 69" fill="#ffe9a0" opacity=".6"/>`;
  // defenders on the wall (small, lit figures), a burning pot falling
  o += fg(60, 14.8, 0.5, "man", "march", "cb") + fg(72, 15, 0.46, "man", "march", "cb", -1) + fg(46, 15, 0.46, "man", "march", "cb");
  o += glow(u("pot"), 59, 24, 6, "#ffc060", 0.9) + `<circle cx="59" cy="24" r="1.3" fill="#3a2418"/><path d="M59 23l-2-4M59 23l3-3" stroke="#ff9a30" stroke-width="1" stroke-linecap="round"/>`;
  o += `<path d="M0 78C20 76 40 78 60 79C80 78 90 78 100 80V110H0Z" fill="url(#${u("gnd")})"/><path d="M0 78C20 76 40 78 60 79C80 78 90 78 100 80" fill="none" stroke="#e0803a" stroke-width=".5" opacity=".5"/><ellipse cx="66" cy="84" rx="30" ry="6" fill="#ff7a20" opacity=".25"/>`;
  const beamY = (x) => 76 - x * 0.224;
  // far rank, paler
  [[18, 1.1], [33, 0.95], [46, 0.85]].forEach(([x, s], i) => (o += groundShadow(x, beamY(x) + 4.6 * s - 2 + 6.4 * s, 5 * s) + fg(x, beamY(x) + 4.6 * s - 2, s, "orc", i % 2 ? "carry" : "carry2", "cm", 1, 0.8)));
  o += mist(u("m1"), 62, 14, "#6a3a6a", 0.25);
  const rb = (x) => `<rect x="${x}" y="-3.8" width="2.4" height="7.6" fill="url(#${u("iron")})" stroke="#0a0408" stroke-width=".3"/><path d="M${x + 0.4} -3.7V3.7" stroke="#e8e0ff" stroke-width=".25" opacity=".6"/>`;
  o += `<g transform="translate(-4 77) rotate(-12.6)"><rect x="0" y="-3.4" width="64" height="6.8" rx="1.4" fill="url(#${u("wood")})" stroke="#0a0408" stroke-width=".4"/><path d="M0 -2.8H64" stroke="#ff9a4a" stroke-width=".6" opacity=".85"/><path d="M0 1.8H64" stroke="#000" stroke-width="1.2" opacity=".4"/><path d="M4 -1L20 -1.4M30 0.4L52 0" stroke="#150a06" stroke-width=".4" opacity=".7"/>${[8, 20, 32, 44].map(rb).join("")}${rb(55)}<path d="M59 -5L65 -6.2C71 -6.4 75 -3.8 75.6 0C75 3.8 71 6.4 65 6.2L59 5Z" fill="url(#${u("iron")})" stroke="#0a0408" stroke-width=".5"/><path d="M62 -5.4C59.6 -11.6 66 -14.6 71 -11.4C67.6 -11.6 65.6 -9.6 65.4 -5.8Z" fill="url(#${u("iron")})" stroke="#0a0408" stroke-width=".4"/><path d="M62 5.4C59.6 11.6 66 14.6 71 11.4C67.6 11.6 65.6 9.6 65.4 5.8Z" fill="url(#${u("iron")})" stroke="#0a0408" stroke-width=".4"/><path d="M62 -5.6C60.4 -10.4 65 -13.2 69.6 -11.2" fill="none" stroke="#e8e0ff" stroke-width=".4" opacity=".8"/><path d="M60 -5.4H72" stroke="#fff" stroke-width=".35" opacity=".6"/><path d="M69 -2.4L73 -1.6L72 0L74 1.4L70 2.2Z" fill="#c8c8e0" stroke="#0a0408" stroke-width=".25"/><circle cx="67" cy="-3" r="1" fill="#ffb030"/><circle cx="67" cy="3" r="1" fill="#ffb030"/></g>`;
  // near rank: four big orcs under the beam
  [[8, 1.6, "carry"], [25, 1.4, "carry2"], [39, 1.2, "carry"], [51, 1.0, "carry2"]].forEach(([x, s, p]) => (o += groundShadow(x + 1, beamY(x) + 4.6 * s + 6.4 * s, 6 * s, 0.5) + fg(x, beamY(x) + 4.6 * s, s, "orc", p, "cm")));
  const rr = rng(5);
  let sp = "";
  for (let i = 0; i < 16; i++) { const a = -Math.PI * (0.2 + rr() * 1.2), l = 3 + rr() * 8; sp += `M59 62L${g1(59 + Math.cos(a) * l)} ${g1(62 + Math.sin(a) * l)}`; }
  o += glow(u("hit"), 59, 62, 9, "#fff0b0", 0.95) + `<path d="${sp}" stroke="#ffe08a" stroke-width=".5" stroke-linecap="round"/>` + embers(4, 22, "#ffc060", 20, 70);
  o += mist(u("m"), 76, 14, "#8a4a6a", 0.2);
  o += fireAt(u, "f3", 90, 94, 7, 16);
  o += figEnd2();
  return finish(o, { vig: 1, bottom: 0.6 });
};

// ======================================================================================================
// PURPLE: orcs-ch3  a surging orc army with banners and ladders against a wall, by night
// ======================================================================================================
SCENES["orcs-ch3"] = () => {
  const u = ids("orc");
  figStart(u, "#ffa860");
  let o = warDefs(u) + defs(lin(u("nsky"), [[0, "#080620"], [0.5, "#241446"], [1, "#6a2a5a"]]));
  o += `<rect width="100" height="110" fill="url(#${u("nsky")})"/>` + starField(2, 35, 40);
  o += glow(u("mn"), 22, 18, 22, "#c8b8ff", 0.5) + C(22, 18, 6, "#e8e0ff") + C(24, 17, 5.4, "#c0b4f0", 'opacity=".5"') + K.clouds(6, 20, 4, "#3a2a5a", 0.5, 1.4);
  o += glow(u("bf"), 78, 40, 46, "#ff7a30", 0.5);
  o += `<rect x="0" y="26" width="100" height="40" fill="url(#${u("stone")})"/>` + blocks(3, 0, 26, 100, 66, 6, 3.6) + `<rect x="0" y="26" width="100" height="40" fill="url(#${u("fire")})" opacity=".35"/>`;
  let mer = "";
  for (let x = 1; x < 100; x += 8) mer += `M${x} 26V21.4h4.6V26Z`;
  o += P(mer, "#34264a") + `<path d="${mer}" fill="none" stroke="#e0803a" stroke-width=".3" opacity=".6"/><path d="M0 26H100" stroke="#ff9a4a" stroke-width=".6" opacity=".6"/>`;
  [10, 36, 62, 88].forEach((x, i) => (o += fireAt(u, "t" + i, x, 25, 6, 15)));
  o += smoke(21, 78, 24, 20, -10, 5, 6, "#2a1a3a", "#ff7a30", 0.7);
  // defenders: lit men on the parapet
  [18, 46, 72, 92, 4].forEach((x, i) => (o += fg(x, 18.2, 0.5, "man", "march", "cb", i % 2 ? -1 : 1)));
  o += `<path d="M0 66H100V110H0Z" fill="url(#${u("gnd")})"/><path d="M0 66H100" stroke="#e0803a" stroke-width=".5" opacity=".5"/>`;
  // ladders and the orcs climbing them
  const lad = [[22, 76, 31, 22], [52, 78, 47, 22], [84, 76, 73, 22]];
  lad.forEach(([x0, y0, x1, y1]) => (o += ladder(x0, y0, x1, y1, 3.4, 12)));
  lad.forEach(([x0, y0, x1, y1], i) => [0.35, 0.75].forEach((t, j) => { const x = x0 + (x1 - x0) * t + 2.2, y = y0 + (y1 - y0) * t + 3; o += fg(x, y, 0.52 + (1 - t) * 0.2, "orc", "climb", "cm", 1, 0.95 - j * 0.02); }));
  o += mist(u("m1"), 60, 12, "#6a3a7a", 0.3);
  o += mist(u("m2"), 44, 20, "#5a3a7a", 0.14);
  // the horde in three ranks
  const rank = (seed, feet, n, s, fade, v) => {
    const r = rng(seed);
    let out = "";
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * 104 - 2 + (r() - 0.5) * 4, p = ["slash", "hack", "carry", "slash", "carry2"][Math.floor(r() * 5)];
      out += fg(x, feet + (r() - 0.5) * 2 - 6.4 * s, s * (0.9 + r() * 0.2), "orc", p, v, r() < 0.12 ? -1 : 1, fade);
    }
    return out;
  };
  o += rank(31, 72, 9, 0.5, 0.65, "cm");
  o += banner(14, 76, 24, "#1a0a24", 1, "#e84a2a", 3) + banner(86, 74, 24, "#1a0a24", -1, "#e84a2a", 4);
  o += mist(u("m3"), 66, 10, "#5a2a6a", 0.25);
  o += rank(32, 82, 6, 0.8, 0.9, "cm");
  o += banner(48, 84, 36, "#220c1e", 1, "#ff4a2a", 5);
  // foreground: three big orcs with faces to the wall
  o += groundShadow(16, 92, 10) + fg(14, 91 - 6.4 * 1.5, 1.5, "orc", "hack", "cm") + groundShadow(52, 92, 10) + fg(52, 91 - 6.4 * 1.4, 1.4, "orc", "carry", "cm") + groundShadow(84, 92, 10) + fg(88, 91 - 6.4 * 1.55, 1.55, "orc", "slash", "cm", -1);
  o += banner(56.8, 90, 40, "#14081c", 1, "#ff4a2a", 6);
  let ar = "";
  const r = rng(9);
  for (let i = 0; i < 9; i++) { const x = 6 + r() * 88, y = 30 + r() * 30; ar += `M${g1(x)} ${g1(y)}l${g1(-2.4)} ${g1(-4.4)}`; }
  o += `<path d="${ar}" stroke="#ffb860" stroke-width=".5" stroke-linecap="round"/>` + embers(8, 24, "#ffc060", 30, 80);
  o += figEnd2();
  return finish(o, { vig: 1.1, bottom: 0.4 });
};

// ======================================================================================================
// PURPLE: ballista  a siege ballista on a rampart looses a bolt at dusk; crew, sparks, burning camp below
// ======================================================================================================
SCENES["ballista"] = () => {
  const u = ids("bal");
  figStart(u, "#ffb070");
  let o = warDefs(u) + defs(lin(u("dsk"), [[0, "#1c1040"], [0.35, "#5a2a6a"], [0.65, "#d0584a"], [1, "#ffb060"]]), lin(u("tim"), [[0, "#a07040"], [0.5, "#6a4224"], [1, "#2a160c"]]));
  o += `<rect width="100" height="110" fill="url(#${u("dsk")})"/>` + starField(4, 26, 30, 0.6);
  o += glow(u("sun"), 84, 56, 40, "#ffd48a", 0.8) + K.clouds(14, 26, 4, "#7a3a6a", 0.5, 1.6) + K.clouds(15, 40, 3, "#e0705a", 0.5, 1.4);
  o += K.ridge(12, 58, 6, "#4a2a5a", { bottom: 80 }) + K.ridge(13, 66, 5, "#2e1a44", { bottom: 80 });
  for (const [x, y] of [[20, 66], [34, 70], [52, 68], [70, 67], [88, 70]]) o += glow(u(`cf${x}`), x, y, 6, "#ff9a3a", 0.8);
  o += smoke(23, 44, 66, 30, 14, 5, 4, "#3a2048", "#ff7a30", 0.6) + smoke(24, 82, 64, 22, 8, 4, 4, "#3a2048", "#ff7a30", 0.5);
  o += `<path d="${[[10, 68], [26, 72], [40, 70], [60, 70], [76, 71], [90, 70]].map(([x, y]) => [0, 1, 2, 3].map((k) => `M${x + k * 2.4} ${y + (k % 2)}v-3`).join("")).join("")}" stroke="#1a0e26" stroke-width=".7" stroke-linecap="round"/>`;
  o += mist(u("m"), 62, 14, "#b06a8a", 0.3);
  o += `<path d="M0 74H100V110H0Z" fill="url(#${u("stone")})"/>` + blocks(9, 0, 74, 100, 110, 7, 4) + `<path d="M0 74H100" stroke="#ff9a5a" stroke-width=".6" opacity=".8"/>`;
  let mer = "";
  for (let x = -2; x < 100; x += 17) mer += `M${x} 74V64h11V74Z`;
  o += P(mer, "#2c2040") + `<path d="${mer}" fill="none" stroke="#e0803a" stroke-width=".4" opacity=".7"/>` + blocks(10, 0, 64, 100, 74, 6, 3.4);
  // rear defenders on the parapet
  o += fg(30, 74 - 6.4 * 0.55 - 0.5, 0.55, "man", "march", "cb", 1, 0.85) + fg(58, 74 - 6.4 * 0.55 - 0.5, 0.55, "man", "march", "cr", 1, 0.85) + fg(96, 74 - 6.4 * 0.55 - 0.5, 0.55, "man", "march", "cb", -1, 0.85);
  // the ballista
  o += `<g transform="translate(18 76) rotate(-19)"><rect x="0" y="-3" width="50" height="5" rx="1" fill="url(#${u("tim")})" stroke="#1a0c08" stroke-width=".4"/><path d="M0 -2.6H50" stroke="#ffb060" stroke-width=".5" opacity=".8"/><rect x="6" y="-4.2" width="30" height="1.6" fill="#3a2214"/><path d="M6 -4.1H36" stroke="#e0a060" stroke-width=".3"/></g>`;
  o += `<path d="M28 76L24 86M44 70L50 86M36 74L36 90" stroke="#2a160c" stroke-width="2" stroke-linecap="round"/><path d="M26 82H48M26 78L48 86" stroke="#3a2214" stroke-width="1"/>`;
  o += `<g><rect x="54" y="45" width="5" height="26" rx="1" fill="url(#${u("tim")})" stroke="#1a0c08" stroke-width=".4" transform="rotate(8 56 58)"/><circle cx="53" cy="47" r="5.2" fill="#4a3220" stroke="#1a0c08" stroke-width=".5"/><circle cx="53" cy="47" r="3.2" fill="#c8a070"/><path d="M50 45l6 4M50 49l6-4" stroke="#6a4a2a" stroke-width=".5"/><circle cx="58" cy="70" r="5.2" fill="#4a3220" stroke="#1a0c08" stroke-width=".5"/><circle cx="58" cy="70" r="3.2" fill="#c8a070"/><path d="M55 68l6 4M55 72l6-4" stroke="#6a4a2a" stroke-width=".5"/></g>`;
  o += `<path d="M54 47C62 40 68 34 74 32" fill="none" stroke="#2a160c" stroke-width="3.2" stroke-linecap="round"/><path d="M54 46C62 39 68 33 74 31" fill="none" stroke="#e0a060" stroke-width=".6" opacity=".8"/><path d="M59 70C66 70 72 76 76 82" fill="none" stroke="#2a160c" stroke-width="3.2" stroke-linecap="round"/><path d="M59 69C66 69 72 75 76 81" fill="none" stroke="#e0a060" stroke-width=".6" opacity=".8"/><path d="M74 32C70 46 68 62 76 82" fill="none" stroke="#e8d8b0" stroke-width=".5"/>`;
  let tr = "";
  const rr = rng(21);
  for (let i = 0; i < 14; i++) { const t = rr(); tr += `M${g1(64 + t * 20)} ${g1(56 - t * 13 + (rr() - 0.5) * 3)}l${g1(1 + rr())} ${g1(-0.4)}`; }
  o += `<path d="M62 57L92 44" stroke="#ffd8a0" stroke-width="2.6" opacity=".25" stroke-linecap="round"/><path d="${tr}" stroke="#ffd070" stroke-width=".5" stroke-linecap="round"/>`;
  o += `<path d="M60 58L90 45" stroke="#2a1a14" stroke-width="1.1" stroke-linecap="round"/><path d="M60 57.6L90 44.6" stroke="#e8c890" stroke-width=".3"/><path d="M90 45l6-2.8l-3 5.2Z" fill="#dcd8e8" stroke="#2a2030" stroke-width=".3"/><path d="M60 58l-2.4 -2l3.4 -0.6M60 58l-3.2 1.4l3 1.4" fill="#e8d8b0" stroke="#2a1a14" stroke-width=".3"/>` + glow(u("bh"), 92, 44, 5, "#fff0c0", 0.9);
  // crew: loader leaning on the stock (left), captain pointing (right), an archer between
  o += groundShadow(12, 90, 9) + fg(10, 89.6 - 6.4 * 1.45, 1.45, "man", "lean", "cb");
  o += groundShadow(84, 90, 9) + fg(84, 89.6 - 6.4 * 1.5, 1.5, "man", "point", "cr");
  o += `<g transform="translate(40 90)"><path d="M-8 0h16v-7h-16Z" fill="#4a2e1a" stroke="#1a0c08" stroke-width=".4"/><path d="M-6 -7l1 -9M-3 -7l0 -10M0 -7l0 -9M3 -7l1 -10M6 -7l-1 -9" stroke="#e8d8b0" stroke-width=".4"/><path d="M-6 -16l-1 -2l2 0ZM-3 -17l-1 -2l2 0ZM0 -16l-1 -2l2 0ZM4 -17l-1 -2l2 0ZM5 -16l-1 -2l2 0Z" fill="#cfd4e0"/></g>`;
  let fa = "";
  const fr = rng(44);
  for (let i = 0; i < 7; i++) { const x = 20 + fr() * 70, y = 22 + fr() * 28; fa += `M${g1(x)} ${g1(y)}l${g1(-5)} ${g1(3 + fr() * 2)}`; }
  o += `<path d="${fa}" stroke="#ffc070" stroke-width=".5" stroke-linecap="round" opacity=".8"/>`;
  o += `<g transform="translate(92 70)"><path d="M-3 0V-12H3V0Z" fill="#1e1230"/><path d="M-4 -12h8l-1 -2h-6Z" fill="#1e1230"/>${fireAt(u, "tw", 0, -14, 7, 16)}</g>`;
  o += embers(8, 22, "#ffc060", 30, 70) + figEnd2();
  return finish(o, { vig: 1, bottom: 0.6 });
};

// ======================================================================================================
// PURPLE: swords-orc  orc swordsmen in a savage melee with the defenders: close, dynamic, fire-lit
// ======================================================================================================
SCENES["swords-orc"] = () => {
  const u = ids("swo");
  figStart(u, "#ffb070");
  let o = warDefs(u) + defs(lin(u("fs"), [[0, "#1a0c30"], [0.45, "#6a2a58"], [1, "#ff8a3a"]]));
  o += `<rect width="100" height="110" fill="url(#${u("fs")})"/>`;
  o += glow(u("hz"), 52, 60, 56, "#ff9a3a", 0.7) + K.ridge(5, 54, 8, "#2a1640", { bottom: 100 });
  o += smoke(31, 20, 56, 40, 20, 6, 8, "#2a1640", "#ff7a30", 0.8) + smoke(32, 86, 52, 40, -20, 6, 8, "#2a1640", "#ff7a30", 0.8);
  let mer = "";
  for (let x = 0; x < 100; x += 9) mer += `M${x} 66V54h6V66Z`;
  o += `<path d="M0 66H100V110H0Z" fill="#150c20"/>` + P(mer, "#150c20") + fireAt(u, "b1", 30, 54, 10, 22) + fireAt(u, "b2", 78, 54, 9, 20) + fireAt(u, "b3", 54, 54, 7, 16);
  o += `<path d="M0 88C30 84 60 90 100 86V110H0Z" fill="#1c1024"/>`;
  // background combatants (paler)
  o += fg(2, 76, 2.0, "orc", "slash", "cm", 1, 0.75) + fg(100, 76, 1.8, "man", "march", "cr", -1, 0.75);
  o += mist(u("m1"), 52, 30, "#7a3a6a", 0.3);
  // the main pair: the orc's scimitar comes down on the defender's shield
  o += groundShadow(30, 91, 22, 0.55) + fg(30, 70, 3.2, "orc", "hack", "cm");
  o += groundShadow(78, 92, 22, 0.55) + fg(78, 72, 3.0, "man", "guard", "cb", -1);
  const rr = rng(8);
  let sp = "";
  for (let i = 0; i < 22; i++) { const a = -Math.PI * (0.1 + rr() * 1.3), l = 3 + rr() * 11; sp += `M64 55L${g1(64 + Math.cos(a) * l)} ${g1(55 + Math.sin(a) * l)}`; }
  o += glow(u("fh"), 64, 55, 12, "#fff0b0", 1) + `<path d="${sp}" stroke="#ffe08a" stroke-width=".6" stroke-linecap="round"/><path d="M64 50L65.4 54L69 55L65.4 56L64 60L62.6 56L59 55L62.6 54Z" fill="#fff"/>`;
  o += `<path d="M26 14C46 8 66 22 70 52" fill="none" stroke="#ffd8a0" stroke-width="1.2" opacity=".18" stroke-linecap="round"/>`;
  o += embers(9, 26, "#ffc060", 10, 100);
  o += figEnd2();
  return finish(o, { vig: 1.1, bottom: 0.5 });
};

// ======================================================================================================
// PURPLE: mountain-army  an army marches through a snowy pass at dusk, torches and a long line of banners
// ======================================================================================================
SCENES["mountain-army"] = () => {
  const u = ids("mtn");
  figStart(u, "#ffb070");
  let o = defs(
    lin(u("sky"), [[0, "#171046"], [0.4, "#4a2a7a"], [0.75, "#c0647a"], [1, "#f4a888"]]),
    lin(u("snow"), [[0, "#e6e4ff"], [0.5, "#aeb0e0"], [1, "#6a6cae"]]),
    lin(u("sn2"), [[0, "#7c7cbc"], [1, "#2a2a6a"]]),
    lin(u("gnd"), [[0, "#5a5a9a"], [0.6, "#2c2c68"], [1, "#12123a"]]),
  );
  o += `<rect width="100" height="110" fill="url(#${u("sky")})"/>` + starField(6, 40, 40, 0.7);
  o += glow(u("sg"), 52, 50, 46, "#ffb890", 0.6) + K.clouds(8, 24, 3, "#c0707a", 0.45, 1.4);
  o += peak([60, 8], 22, 98, 62, "#e8a0b0", "#4a3a8a", "#fff4f4", 3) + peak([22, 22], -6, 52, 66, "#d890ac", "#3a2e7a", "#fff0f4", 4) + peak([92, 28], 62, 108, 66, "#d890ac", "#3a2e7a", "#fff0f4", 5);
  o += mist(u("m1"), 40, 26, "#e8a8b8", 0.4);
  o += K.ridge(9, 64, 5, "#6a5ca4", { bottom: 80, rim: "#f4c0c8" }) + K.pines(2, 66, 26, 3, 7, "#2a2c64", "#8a8ad0");
  o += mist(u("m2"), 56, 20, "#b0a0d0", 0.3);
  o += `<path d="M0 72C20 66 40 70 60 64C80 58 90 64 100 60V110H0Z" fill="url(#${u("snow")})"/><path d="M0 84C26 76 50 82 74 74C88 70 96 72 100 70V110H0Z" fill="url(#${u("sn2")})"/><path d="M0 98C30 90 60 96 100 88V110H0Z" fill="url(#${u("gnd")})"/>`;
  const P0 = [[94, 100], [80, 91], [58, 86], [38, 80], [26, 74], [36, 69], [56, 64], [66, 59], [56, 54], [42, 50], [48, 45], [58, 41], [54, 37]];
  let road = "";
  P0.forEach(([x, y], i) => { if (i) { const [px, py] = P0[i - 1], w = 1 + (y - 36) * 0.075; road += `<path d="M${px} ${py}L${x} ${y}" stroke="#454f8a" stroke-width="${g1(w * 1.4)}" stroke-linecap="round" opacity=".8" fill="none"/>`; } });
  o += road;
  let fx = "", gl = "";
  const rr = rng(33);
  let k = 0;
  for (let i = P0.length - 1; i >= 1; i--) {
    const [x0, y0] = P0[i], [x1, y1] = P0[i - 1], len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / (4.6 + (y0 - 36) * 0.035)));
    for (let j = 0; j < n; j++, k++) {
      const t = (j + rr() * 0.4) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, s = 0.12 + (y - 36) * 0.0085, fl = x0 < x1 ? -1 : 1;
      fx += fg(x, y - 6.4 * s, s * 1.05, "man", k % 4 === 1 ? "torch" : "march", k % 4 === 1 ? "cb" : k % 2 ? "cr" : "cb", fl, 0.95);
      if (k % 4 === 1) gl += `<circle cx="${g1(x + fl * s * 3.6)}" cy="${g1(y - 6.4 * s - s * 13)}" r="${g1(s * 3)}" fill="#ffb050" opacity=".55"/>`;
      if (k % 8 === 2) fx += banner(g1(x - fl * s * 2), g1(y), 4 + 36 * s, k % 4 ? "#6a1a4a" : "#3a2a8a", fl, "#f4d27a", k);
    }
  }
  o += gl + fx;
  // foreground: distinct soldiers near the camera
  o += groundShadow(20, 94, 12, 0.5) + banner(23.4, 92, 40, "#6a1a4a", 1, "#f4d27a", 7) + fg(18, 93 - 6.4 * 1.6, 1.6, "man", "march", "cr");
  o += groundShadow(44, 98, 11, 0.5) + fg(44, 97 - 6.4 * 1.5, 1.5, "man", "torch", "cb");
  o += groundShadow(82, 96, 12, 0.5) + fg(84, 95 - 6.4 * 1.65, 1.65, "man", "guard", "cb", -1);
  o += glow(u("tf"), 49, 70, 14, "#ff9a3a", 0.5) + `<g transform="translate(49.6 73.4)">${flame(0, 0, 4.4, "#ff7a1a", "#ffe08a")}</g>`;
  const sn = rng(2);
  let flk = "";
  for (let i = 0; i < 30; i++) flk += `<circle cx="${g1(sn() * 100)}" cy="${g1(sn() * 100)}" r="${g1(0.15 + sn() * 0.35)}" fill="#fff" opacity="${g1(0.3 + sn() * 0.5)}"/>`;
  o += flk + figEnd2();
  return finish(o, { vig: 1, bottom: 0.5 });
};

// ======================================================================================================
// PURPLE: hill-army  an army deploys on green hills at sunrise: blocks of spears, banners, cavalry galloping
// ======================================================================================================
SCENES["hill-army"] = () => {
  const u = ids("hil");
  figStart(u, "#ffd890");
  let o = defs(
    lin(u("sky"), [[0, "#2c2a78"], [0.35, "#8a4a96"], [0.7, "#f08a8a"], [1, "#ffd090"]]),
    lin(u("h1"), [[0, "#8aa0a8"], [1, "#6a7e9a"]]),
    lin(u("h2"), [[0, "#5a9a62"], [0.5, "#3a7a58"], [1, "#245a4a"]]),
    lin(u("h3"), [[0, "#7ab05a"], [0.45, "#3e8a48"], [1, "#16402e"]]),
    lin(u("h4"), [[0, "#2a6a3a"], [1, "#08241a"]]),
  );
  o += `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  o += `<g opacity=".9">${K.rays(66, 46, 16, "#ffe6b0", 0.12, 120, 0.5)}</g>` + glow(u("sun"), 66, 46, 50, "#fff0c0", 0.95) + C(66, 46, 7, "#fffbe8");
  o += `<ellipse cx="22" cy="24" rx="26" ry="2.4" fill="#ffb8a0" opacity=".4"/><ellipse cx="78" cy="18" rx="22" ry="2" fill="#ffb8a0" opacity=".4"/><ellipse cx="44" cy="36" rx="30" ry="1.8" fill="#fff0d0" opacity=".45"/>`;
  o += K.ridge(5, 50, 7, `url(#${u("h1")})`, { bottom: 80 }) + `<path d="M8 52V44h3V47h2V44h3V52Z" fill="#7a8aaa"/>`;
  o += mist(u("m1"), 44, 14, "#ffd8b0", 0.5);
  o += K.ridge(7, 58, 8, `url(#${u("h2")})`, { bottom: 90, rim: "#d8f0a0" });
  o += mist(u("m2"), 56, 12, "#fff0d0", 0.45);
  // the army on the middle hill: blocks of pikes with coloured shields and banners
  const block = (x, y, w, rows, seed, col, shc) => {
    const r = rng(seed);
    let sp = "", sh = "";
    for (let j = 0; j < rows; j++) for (let i = 0; i * 1.7 < w; i++) { const px = x + i * 1.7 + (j % 2) * 0.8, py = y + j * 1.5; sp += `M${g1(px)} ${g1(py)}v${g1(-5 - r() * 1.2)}`; sh += `M${g1(px - 0.5)} ${g1(py)}h1`; }
    return `<path d="M${x - 1} ${y + 1}h${w + 2}l-0.8 ${g1(rows * 1.5)}h${-w}Z" fill="${col}" opacity=".9"/><path d="${sp}" stroke="#2a2040" stroke-width=".3"/><path d="${sh}" stroke="${shc}" stroke-width=".9" opacity=".85"/>`;
  };
  o += block(30, 66, 18, 3, 1, "#2a3a5a", "#e8c870") + block(52, 64, 20, 3, 2, "#4a2a4a", "#e05a7a") + block(18, 72, 14, 3, 3, "#4a2a4a", "#6a8ae0") + block(72, 72, 16, 3, 4, "#2a3a5a", "#e8c870");
  o += banner(40, 66, 11, "#b02a4a", 1, "#f4d27a", 1) + banner(62, 64, 12, "#3a4ab0", 1, "#f4d27a", 2) + banner(25, 72, 10, "#3a4ab0", 1, "#f4d27a", 3) + banner(80, 72, 10, "#b02a4a", 1, "#f4d27a", 4);
  o += `<path d="M0 74C20 70 40 76 60 74C80 72 90 76 100 72V110H0Z" fill="url(#${u("h3")})"/><path d="M0 74C20 70 40 76 60 74C80 72 90 76 100 72" fill="none" stroke="#e8f0a0" stroke-width=".6" opacity=".7"/>`;
  o += mist(u("m3"), 70, 12, "#ffe0c0", 0.35);
  // small cavalry in the middle distance, then three big riders in front
  [[12, 80, 0.5, "hk", "cb"], [34, 82, 0.55, "hb", "cb"], [58, 80, 0.5, "hg", "cb"]].forEach(([x, y, s, c, v]) => (o += cav(x, y, s, c, v, 1, 0.9)));
  o += `<path d="M0 94C20 90 50 96 100 90V110H0Z" fill="url(#${u("h4")})"/><path d="M0 94C20 90 50 96 100 90" fill="none" stroke="#c8e890" stroke-width=".6" opacity=".6"/>`;
  o += cav(20, 92, 1.2, "hg", "cb") + cav(54, 95, 1.5, "hb", "cr") + cav(88, 90, 1.15, "hk", "cb");
  o += banner(70, 94, 34, "#b02a4a", 1, "#f4d27a", 9);
  const g = rng(5);
  let dw = "";
  for (let i = 0; i < 12; i++) dw += `<circle cx="${g1(g() * 100)}" cy="${g1(72 + g() * 36)}" r="${g1(0.2 + g() * 0.3)}" fill="#fff6c8" opacity="${g1(0.4 + g() * 0.5)}"/>`;
  o += dw + figEnd2();
  return finish(o, { vig: 0.9, bottom: 0.55 });
};
