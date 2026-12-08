// Paintings: blue — Gollum and the Ring (14 cards). One character design (Gollum / Sméagol) built from tapered limbs,
// a gaunt head and long-fingered hands, shown in three families: caves, river and close-ups. Every card carries the Ring.
// Each entry is `"<card id>": () => svgFragment` on a 100 x 110 canvas (see ./kit.js).
import { rng, f, ids, lin, rad, defs, P, PS, C, E, R, L, glow, mist, finish, stars, embers, clouds, ridge, pines, rays } from "./kit.js";

const f1 = (n) => Math.round(n * 10) / 10;
const pts = (a) => a.map((p) => `${f1(p[0])} ${f1(p[1])}`).join("L");
const dir = (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// ---- skin palettes (dark = shadow side, mid, hi = lit side, rim = edge light, line = outlines)
const SK = {
  cold: { dark: "#1b2a2c", mid: "#62796f", hi: "#b6cdb8", rim: "#9cc0ff", line: "#080d12", eyeEdge: "#7fa6a2" },
  teal: { dark: "#22302b", mid: "#728a78", hi: "#d4dba6", rim: "#ffd27a", line: "#0d1612", eyeEdge: "#a2b78a" },
  warm: { dark: "#3a2a20", mid: "#9c8a6c", hi: "#ffe6a6", rim: "#ffc85a", line: "#1a110a", eyeEdge: "#d9b46a" },
};

// ---- geometry: Catmull-Rom samples [x, y, u] through control points
function spl(p, per = 3) {
  const out = [];
  const n = p.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = p[Math.max(i - 1, 0)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(i + 2, n - 1)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const c = (j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
      out.push([c(0), c(1), i + t]);
    }
  }
  out.push([p[n - 1][0], p[n - 1][1], n - 1]);
  return out;
}
function samp(p, ws, per) {
  const s = spl(p, per);
  const wAt = (u) => {
    const i = Math.min(Math.floor(u), ws.length - 2), t = u - i;
    return ws[i] * (1 - t) + ws[i + 1] * t;
  };
  return s.map((q, i) => {
    const a = s[Math.max(i - 1, 0)], b = s[Math.min(i + 1, s.length - 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const m = Math.hypot(dx, dy) || 1;
    return { x: q[0], y: q[1], dx: dx / m, dy: dy / m, w: wAt(q[2]) };
  });
}
// A tapered, shaded tube along p with widths ws: shadow body, lit core shifted toward the light, highlight, rim light.
function tube(p, ws, pal, lt, o = {}) {
  const { per = 3, lite = false, rim = true, k1 = 0.74, k2 = 0.32, op = 1 } = o;
  const s = samp(p, ws, per);
  const side = (k, off) => {
    const A = [], B = [];
    for (const q of s) {
      const cx = q.x + lt[0] * off * q.w, cy = q.y + lt[1] * off * q.w, h = (q.w * k) / 2;
      A.push([cx - q.dy * h, cy + q.dx * h]);
      B.push([cx + q.dy * h, cy - q.dx * h]);
    }
    return [A, B];
  };
  const poly = ([A, B]) => `M${pts(A)}L${pts(B.slice().reverse())}Z`;
  const base = side(1, 0);
  let out = PS(poly(base), pal.dark, pal.line, 0.3, op < 1 ? `opacity="${op}"` : "");
  out += P(poly(side(k1, 0.15)), pal.mid, op < 1 ? `opacity="${op}"` : "");
  if (!lite) out += P(poly(side(k2, 0.32)), pal.hi, 'opacity=".3"');
  if (rim && pal.rim) {
    const q = s[s.length >> 1];
    const useA = -q.dy * lt[0] + q.dx * lt[1] > 0;
    out += `<path d="M${pts(useA ? base[0] : base[1])}" fill="none" stroke="${pal.rim}" stroke-width=".36" opacity=".5" stroke-linecap="round"/>`;
  }
  return out;
}

// ---- hands and feet: a palm tube, long spidery fingers (strokes, or tubes when `full`) and a thumb
function hand(w, ang, o) {
  const { pal, lt, s = 1, curl = 0.5, spread = 12, bend = 1, full = false, n = 4, thumb = 1, len = 5, lens = [0.85, 1, 0.95, 0.7], thin = 1 } = o;
  const d = dir(ang), pd = [-d[1], d[0]];
  const ln = len * s;
  const km = add(w, d, ln * 0.4);
  let out = tube([w, add(w, d, ln * 0.2), km], [1.2 * s, 1.9 * s, 1.8 * s], pal, lt, { per: s > 2.5 ? 3 : 2, lite: s < 2.5, rim: false });
  const finger = (b, a, L, wd) => {
    const j1 = add(b, dir(a), L * 0.42), j2 = add(j1, dir(a + bend * curl * 38), L * 0.33), t = add(j2, dir(a + bend * curl * 80), L * 0.27);
    if (full) return tube([b, j1, j2, t], [wd * 1.15, wd * 0.9, wd * 0.72, wd * 0.4], pal, lt, { per: 3, lite: s < 2.5, rim: false });
    const dd = `M${pts([b, j1, j2, t])}`;
    const sh = [lt[0] * wd * 0.14, lt[1] * wd * 0.14];
    return `<path d="${dd}" fill="none" stroke="${pal.dark}" stroke-width="${f1(wd * 1.2)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${dd}" transform="translate(${f1(sh[0])} ${f1(sh[1])})" fill="none" stroke="${pal.mid}" stroke-width="${f1(wd * 0.62)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  };
  for (let i = 0; i < n; i++) {
    const c = i - (n - 1) / 2;
    out += finger(add(km, pd, c * 0.56 * s), ang + c * spread, ln * lens[i % lens.length] * 0.85, 0.6 * s * thin);
  }
  if (thumb) out += finger(add(add(w, d, ln * 0.28), pd, thumb * 1.0 * s), ang + thumb * 42, ln * 0.62, 0.75 * s * thin);
  return s > 2 ? ink(out, s * 1.1) : out;
}
// a shaded rounded mass (shoulder, hip, knee, knuckle)
function blob(x, y, rx, ry, rot, pal, lt) {
  const e = (cx, cy, a, b, fill, ex = "") => `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(a)}" ry="${f1(b)}" transform="rotate(${rot} ${f1(cx)} ${f1(cy)})" fill="${fill}" ${ex}/>`;
  return e(x, y, rx, ry, pal.dark) + e(x + lt[0] * rx * 0.2, y + lt[1] * ry * 0.2, rx * 0.74, ry * 0.74, pal.mid) + e(x + lt[0] * rx * 0.36, y + lt[1] * ry * 0.36, rx * 0.34, ry * 0.3, pal.hi, 'opacity=".5"');
}
// limb: {p: points, w: [w0, w1] or per-point widths, hand: {ang, ...}}
function limb(l, pal, lt) {
  const n = l.p.length;
  const w0 = l.w || [1.9, 0.9];
  const ws = w0.length === n ? w0 : l.p.map((_, i) => (w0[0] + (w0[1] - w0[0]) * (i / (n - 1))) * (i > 0 && i < n - 1 ? 1.1 : 1));
  let out = tube(l.p, ws, pal, lt, { per: 4 });
  if (l.hand) out += hand(l.p[n - 1], l.hand.ang, { pal, lt, ...l.hand });
  return out;
}
// ribcage and spine: a tube plus rib arcs and vertebra knobs. back = +1/-1: which normal side is the back.
function torso(sp, ws, pal, lt, o = {}) {
  const { back = 1, ribs = 5, front = false, from = 0.1, to = 0.62 } = o;
  let out = tube(sp, ws, pal, lt, { per: 4 });
  const s = samp(sp, ws, 4);
  for (let i = 0; i < ribs; i++) {
    const q = s[Math.floor((from + ((to - from) * i) / Math.max(ribs - 1, 1)) * (s.length - 1))];
    const nx = -q.dy, ny = q.dx;
    if (front) {
      const hw = q.w * 0.5;
      for (const sg of [-1, 1]) {
        const a = [q.x + sg * hw * 0.1, q.y], b = [q.x + sg * hw * 0.82, q.y + hw * 0.5 * (0.8 + i * 0.07)];
        out += `<path d="M${pts([a])}Q${pts([[q.x + sg * hw * 0.5, q.y - 0.1], b])}" fill="none" stroke="${pal.line}" stroke-width=".42" opacity=".5"/>`;
        out += `<path d="M${pts([[a[0], a[1] + 0.55]])}Q${pts([[q.x + sg * hw * 0.5, q.y + 0.5], [b[0], b[1] + 0.55]])}" fill="none" stroke="${pal.hi}" stroke-width=".3" opacity=".35"/>`;
      }
    } else {
      const a = [q.x + nx * back * q.w * 0.34, q.y + ny * back * q.w * 0.34], b = [q.x - nx * back * q.w * 0.46 + q.dx * q.w * 0.5, q.y - ny * back * q.w * 0.46 + q.dy * q.w * 0.5];
      const c = [(a[0] + b[0]) / 2 - q.dx * 0.3, (a[1] + b[1]) / 2 - q.dy * 0.3 + 0.6];
      out += `<path d="M${pts([a])}Q${pts([c, b])}" fill="none" stroke="${pal.line}" stroke-width=".45" opacity=".5"/>`;
      out += `<path d="M${pts([[a[0], a[1] + 0.6]])}Q${pts([[c[0], c[1] + 0.6], [b[0], b[1] + 0.6]])}" fill="none" stroke="${pal.hi}" stroke-width=".3" opacity=".32"/>`;
    }
  }
  if (!front) {
    for (let i = 0; i < s.length; i += 2) {
      const q = s[i];
      out += C(q.x - q.dy * back * q.w * 0.5, q.y + q.dx * back * q.w * 0.5, 0.42, pal.hi, 'opacity=".55"');
    }
  }
  return out;
}
// a front-view ribcage + sunken belly + hips, one shaded shape with ribs, sternum and collarbones
function chest(id, cx, y, w, h, pal, lt) {
  const X = (k) => f1(cx + w * k), Y = (k) => f1(y + h * k);
  const d = `M${X(-0.3)} ${Y(-0.02)}C${X(-0.5)} ${Y(0.02)} ${X(-0.62)} ${Y(0.14)} ${X(-0.58)} ${Y(0.34)}C${X(-0.56)} ${Y(0.55)} ${X(-0.34)} ${Y(0.66)} ${X(-0.3)} ${Y(0.78)}C${X(-0.4)} ${Y(0.9)} ${X(-0.46)} ${Y(0.98)} ${X(-0.42)} ${Y(1.06)}L${X(0.42)} ${Y(1.06)}C${X(0.46)} ${Y(0.98)} ${X(0.4)} ${Y(0.9)} ${X(0.3)} ${Y(0.78)}C${X(0.34)} ${Y(0.66)} ${X(0.56)} ${Y(0.55)} ${X(0.58)} ${Y(0.34)}C${X(0.62)} ${Y(0.14)} ${X(0.5)} ${Y(0.02)} ${X(0.3)} ${Y(-0.02)}Q${X(0)} ${Y(-0.1)} ${X(-0.3)} ${Y(-0.02)}Z`;
  let o = defs(lin(`${id}-c`, [[0, pal.dark], [0.5, pal.mid], [1, pal.hi]], 0.5 - lt[0] * 0.5, 0.5 - lt[1] * 0.5, 0.5 + lt[0] * 0.5, 0.5 + lt[1] * 0.5));
  o += PS(d, `url(#${id}-c)`, pal.line, 0.35);
  for (const sg of [-1, 1]) o += `<ellipse cx="${X(sg * 0.5)}" cy="${Y(0.07)}" rx="${f1(w * 0.17)}" ry="${f1(h * 0.075)}" fill="${pal.mid}" stroke="${pal.line}" stroke-width=".3"/><ellipse cx="${X(sg * 0.5 + lt[0] * 0.04)}" cy="${Y(0.06 + lt[1] * 0.02)}" rx="${f1(w * 0.1)}" ry="${f1(h * 0.04)}" fill="${pal.hi}" opacity=".45"/>`;
  o += `<path d="M${X(0)} ${Y(0.06)}V${Y(0.5)}" stroke="${pal.line}" stroke-width=".4" opacity=".4"/>`;
  for (const sg of [-1, 1]) {
    o += `<path d="M${X(sg * 0.04)} ${Y(0.04)}Q${X(sg * 0.3)} ${Y(0.02)} ${X(sg * 0.54)} ${Y(0.1)}" fill="none" stroke="${pal.hi}" stroke-width=".4" opacity=".55"/>`;
    for (let i = 0; i < 5; i++) {
      const yy = 0.16 + i * 0.1, wd = 0.54 - i * 0.045;
      o += `<path d="M${X(sg * 0.07)} ${Y(yy)}Q${X(sg * wd * 0.7)} ${Y(yy + 0.06)} ${X(sg * wd)} ${Y(yy + 0.13)}" fill="none" stroke="${pal.line}" stroke-width=".5" opacity=".5"/><path d="M${X(sg * 0.07)} ${Y(yy + 0.025)}Q${X(sg * wd * 0.7)} ${Y(yy + 0.085)} ${X(sg * wd)} ${Y(yy + 0.155)}" fill="none" stroke="${pal.hi}" stroke-width=".32" opacity=".4"/>`;
    }
    o += `<path d="M${X(sg * 0.22)} ${Y(0.78)}Q${X(sg * 0.4)} ${Y(0.92)} ${X(sg * 0.36)} ${Y(1.03)}" fill="none" stroke="${pal.line}" stroke-width=".5" opacity=".45"/>`;
  }
  o += `<ellipse cx="${X(0)}" cy="${Y(0.86)}" rx="${f1(w * 0.2)}" ry="${f1(h * 0.14)}" fill="${pal.dark}" opacity=".35"/><circle cx="${X(0)}" cy="${Y(0.9)}" r=".45" fill="${pal.line}" opacity=".6"/>`;
  return o;
}
// side-view ribcage from neck (x, y) to pelvis; the pelvis lies `ang` degrees clockwise from straight down; flip = -1 mirrors back/front.
function chestSide(id, x, y, ang, w, h, flip, pal, lt) {
  const X = (k) => f1(w * k), Y = (k) => f1(h * k);
  const d = `M${X(-0.08)} 0C${X(-0.55)} ${Y(0.06)} ${X(-0.62)} ${Y(0.3)} ${X(-0.47)} ${Y(0.52)}C${X(-0.4)} ${Y(0.72)} ${X(-0.46)} ${Y(0.9)} ${X(-0.3)} ${Y(1)}L${X(0.36)} ${Y(1)}C${X(0.2)} ${Y(0.86)} ${X(0.08)} ${Y(0.76)} ${X(0.16)} ${Y(0.62)}C${X(0.62)} ${Y(0.52)} ${X(0.72)} ${Y(0.2)} ${X(0.46)} ${Y(0.04)}Q${X(0.2)} ${Y(-0.05)} ${X(-0.08)} 0Z`;
  let o = defs(lin(`${id}-c`, [[0, pal.dark], [0.5, pal.mid], [1, pal.hi]], 0, 0, 1, 0.2));
  o += PS(d, `url(#${id}-c)`, pal.line, 0.35);
  for (let i = 0; i < 6; i++) {
    const yy = 0.09 + i * 0.075, b = 0.5 - i * 0.05;
    o += `<path d="M${X(-0.36)} ${Y(yy)}Q${X(0.05)} ${Y(yy + 0.02)} ${X(b)} ${Y(yy + 0.1)}" fill="none" stroke="${pal.line}" stroke-width=".5" opacity=".5"/><path d="M${X(-0.36)} ${Y(yy + 0.022)}Q${X(0.05)} ${Y(yy + 0.042)} ${X(b)} ${Y(yy + 0.122)}" fill="none" stroke="${pal.hi}" stroke-width=".32" opacity=".4"/>`;
  }
  for (let i = 0; i < 9; i++) o += C(w * (-0.5 + Math.sin(i / 8 * 3) * 0.04 - (i > 3 && i < 7 ? 0.02 : 0)), h * (0.06 + i * 0.1), 0.5, pal.hi, 'opacity=".6"');
  o += `<path d="M${X(-0.2)} ${Y(0.08)}Q${X(-0.05)} ${Y(0.2)} ${X(-0.26)} ${Y(0.3)}" fill="none" stroke="${pal.line}" stroke-width=".45" opacity=".4"/>`;
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${ang}) scale(${flip} 1)">${o}</g>`;
}
// a tattered loincloth hanging from (x, y); ang 0 = straight down
function cloth(x, y, ang = 0, s = 1) {
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${ang}) scale(${s})"><path d="M-4 0C-4.6 3-5.4 6-4.4 8.6L-2.9 7.4L-1.9 10.2L-0.4 7.6L1.2 10.6L2.7 7.4L4.1 8.8C5 5 4.6 2.5 4 0Q0 1.7-4 0Z" fill="#4d4333" stroke="#17120c" stroke-width=".3"/><path d="M-1 .8C-1.2 4-1 6-1.9 10.2L-0.4 7.6L1.2 10.6L2.7 7.4L4.1 8.8C4.8 5 4.6 2.5 4 0Z" fill="#7b6a4e" opacity=".5"/><path d="M-3 1.5L-2.6 6M0.6 1.8L0.8 6.8" stroke="#17120c" stroke-width=".28" opacity=".5"/></g>`;
}

// ---- heads. `id` must be unique in the page (it names the gradients).
const MOODS = {
  gol: { lo: 0.7, li: 1.5, brow: 1.1, eye: 0.58 },
  sme: { lo: 1.2, li: 0.2, brow: -1.1, eye: 0.95 },
  awe: { lo: 0.1, li: 0.1, brow: -0.2, eye: 0.8 },
  sly: { lo: 0.9, li: 1.0, brow: 0.5, eye: 0.62 },
};
function headDefs(id, pal, lt, eye) {
  return defs(
    rad(`${id}-s`, [[0, pal.hi], [0.42, pal.mid], [1, pal.dark]], 0.5 + lt[0] * 0.26, 0.45 + lt[1] * 0.26, 0.85),
    rad(`${id}-e`, [[0, "#ffffff"], [0.45, eye], [1, pal.eyeEdge]], 0.5, 0.5, 0.55),
    rad(`${id}-h`, [[0, eye, 0.55], [0.5, eye, 0.16], [1, eye, 0]]),
    rad(`${id}-k`, [[0, pal.line, 0.8], [0.55, pal.dark, 0.5], [1, pal.dark, 0]]),
    rad(`${id}-i`, [[0, "#f2fff4"], [0.55, "#a8d4c6"], [1, "#4a8582"]]),
  );
}
const HAIR = (id, flip = 1) => {
  const r = rng(id.length * 7 + 3);
  let o = "";
  for (let i = 0; i < 6; i++) {
    const x0 = -4.4 + r() * 8.8, x1 = x0 + (r() - 0.5) * 3, yy = -7 + r() * 1.4;
    o += `<path d="M${f1(x0)} ${f1(yy)}Q${f1(x1 + (x0 < 0 ? -2.2 : 2.2))} ${f1(-2 + r() * 3)} ${f1(x1 + (x0 < 0 ? -1.2 : 1.2))} ${f1(3 + r() * 7)}" fill="none" stroke="#14181a" stroke-width="${f1(0.22 + r() * 0.2)}" opacity=".78" stroke-linecap="round"/>`;
  }
  return o;
};
// at big scales thin the ink (stroke widths) so a huge face keeps fine lines
const ink = (g, sc) => {
  const k = sc > 2 ? Math.sqrt(2 / sc) : 1;
  return k === 1 ? g : g.replace(/stroke-width="([\d.]+)"/g, (m, w) => `stroke-width="${Math.round(w * k * 100) / 100}"`);
};
const WISPS = (id) => {
  const r = rng(id.length * 3 + 1);
  let o = "";
  for (let i = 0; i < 5; i++) {
    const x0 = -3.4 + i * 1.7 + r(), yy = -7.3;
    o += `<path d="M${f1(x0)} ${yy}Q${f1(x0 + (r() - 0.3) * 2.4)} ${f1(-6)} ${f1(x0 + (r() - 0.5) * 3.2)} ${f1(-3.6 + r() * 1.2)}" fill="none" stroke="#14181a" stroke-width=".2" opacity=".6" stroke-linecap="round"/>`;
  }
  return o;
};
// front face
function face(id, x, y, s, o = {}) {
  const { pal, lt = [0, -1], rot = 0, mood = "gol", look = [0, 0], sx = 1, halo = 1, eye = "#e6f6d0", mouth = true, pupil = 1, detail = 0, tear = 0 } = o;
  const m = MOODS[mood];
  const sk = `url(#${id}-s)`;
  let g = headDefs(id, pal, lt, eye) + `<defs><clipPath id="${id}-c"><ellipse cx="-2.8" cy="-1.2" rx="2.3" ry="2.75"/><ellipse cx="2.8" cy="-1.2" rx="2.3" ry="2.75"/></clipPath></defs>`;
  if (halo) g += `<circle cx="-2.8" cy="-1.2" r="${f1(7 * halo)}" fill="url(#${id}-h)"/><circle cx="2.8" cy="-1.2" r="${f1(7 * halo)}" fill="url(#${id}-h)"/>`;
  g += HAIR(id);
  for (const sg of [-1, 1]) g += `<g transform="scale(${sg} 1)"><path d="M5.2 -1.8C7.6 -2.6 9.4 -4.8 9.8 -7.8C8.4 -4 7.6 0.6 5.4 3.2Z" fill="${pal.mid}" stroke="${pal.line}" stroke-width=".3"/><path d="M6.2 -2C7.4 -3 8.4 -4.6 8.7 -6.2C7.8 -3.6 7.2 -0.6 6 1Z" fill="${pal.dark}" opacity=".6"/></g>`;
  g += PS("M0 -7.4C4 -7.4 6 -4.4 5.7 -0.6C5.5 2.6 3.4 6 1.1 7.2L0 7.6L-1.1 7.2C-3.4 6 -5.5 2.6 -5.7 -0.6C-6 -4.4 -4 -7.4 0 -7.4Z", sk, pal.line, 0.34);
  g += WISPS(id);
  // hollow cheeks, brow ridge shadow, cheekbone lights
  for (const sg of [-1, 1]) {
    g += `<circle cx="${sg * 3.6}" cy="3.4" r="3.2" fill="url(#${id}-k)" opacity=".75"/>`;
    g += `<path d="M${sg * 5.3} 0.6Q${sg * 4.6} 1.6 ${sg * 3.7} 1.7" fill="none" stroke="${pal.hi}" stroke-width=".45" opacity=".5" stroke-linecap="round"/>`;
    g += `<path d="M${sg * 5.9} ${f1(-3.4)}Q${sg * 3.2} ${f1(-5.1 + m.brow * 0.1)} ${sg * 0.5} ${f1(-3.5 + m.brow * 0.9)}" fill="none" stroke="${pal.dark}" stroke-width="1.2" opacity=".85" stroke-linecap="round"/>`;
    g += `<path d="M${sg * 5.6} ${f1(-4.1)}Q${sg * 3.2} ${f1(-5.9 + m.brow * 0.1)} ${sg * 0.8} ${f1(-4.5 + m.brow * 0.9)}" fill="none" stroke="${pal.hi}" stroke-width=".35" opacity=".4" stroke-linecap="round"/>`;
    g += `<circle cx="${sg * 2.8}" cy="-1.2" r="4.2" fill="url(#${id}-k)"/>`;
  }
  g += `<path d="M-2.4 -5.7Q0 -6.6 2.4 -5.7M-3 -6.5Q0 -7.4 3 -6.5" fill="none" stroke="${pal.dark}" stroke-width=".3" opacity=".5"/>`;
  // eyes
  for (const sg of [-1, 1]) g += E(sg * 2.8, -1.2, 2.3, 2.75, `url(#${id}-e)`);
  g += `<g clip-path="url(#${id}-c)">`;
  for (const sg of [-1, 1]) {
    const px = sg * 2.8 + look[0] * 0.95, py = -1.2 + look[1] * 1.0;
    if (detail) g += `<circle cx="${f1(px)}" cy="${f1(py)}" r="1.5" fill="url(#${id}-i)"/><circle cx="${f1(px)}" cy="${f1(py)}" r="1.5" fill="none" stroke="#2a4a48" stroke-width=".22" opacity=".8"/><path d="M${sg * 5} -1.4Q${sg * 4} -1.1 ${sg * 3.6} -0.8M${sg * 4.6} -2.6Q${sg * 4 } -2 ${sg * 3.5} -1.8M${sg * 4.8} 0.4Q${sg * 4.1} 0.2 ${sg * 3.6} -0.2M${sg * 1} -0.6Q${sg * 1.6} -0.7 ${sg * 1.9} -0.9" stroke="#b25a52" stroke-width=".13" opacity=".55" fill="none"/>`;
    g += E(px, py, (mood === "sme" || mood === "awe" ? 1.0 : 0.6) * pupil, m.eye * (pupil < 1 ? 0.85 : 1), "#0b1012") + C(px - 0.25, py - 0.35, 0.28, "#fff", 'opacity=".9"');
    const top = -4, ox = sg * 5.3, ix = sg * 0.4;
    g += `<path d="M${ox} ${top - 0.4}L${ix} ${top - 0.4}L${ix} ${f1(top + m.li * 1.6)}L${ox} ${f1(top + m.lo * 1.6)}Z" fill="${pal.mid}"/><path d="M${ix} ${f1(top + m.li * 1.6)}L${ox} ${f1(top + m.lo * 1.6)}" stroke="${pal.line}" stroke-width=".4"/>`;
  }
  g += `</g>`;
  if (detail) {
    g += `<path d="M-4 -5.4Q0 -6.4 4 -5.4M-3.4 -6.4Q0 -7.2 3.4 -6.4M-2 -4.6Q0 -5 2 -4.6" fill="none" stroke="${pal.line}" stroke-width=".28" opacity=".4"/>`;
    for (const sg of [-1, 1]) {
      g += `<path d="M${sg * 5.6} -1.2Q${sg * 5.2} .6 ${sg * 4.6} 1.6M${sg * 0.9} 1.4Q${sg * 2.6} 3.6 ${sg * 2.9} 5.6M${sg * 5.2} -3Q${sg * 5.9} -2.2 ${sg * 5.5} -1.4" fill="none" stroke="${pal.line}" stroke-width=".3" opacity=".45"/>`;
      g += `<path d="M${sg * 1.4} 1.2Q${sg * 3} 3.4 ${sg * 3.2} 5.4" fill="none" stroke="${pal.hi}" stroke-width=".25" opacity=".3" transform="translate(${sg * 0.3} 0.2)"/>`;
      g += `<path d="M${sg * 1} 1.5Q${sg * 2.8} 2.2 ${sg * 4.6} 1.6" fill="none" stroke="${pal.dark}" stroke-width=".5" opacity=".3"/>`;
      g += `<path d="M${sg * 5.5} -5.3Q${sg * 5.9} -3.6 ${sg * 5.5} -2" fill="none" stroke="#5a7a8a" stroke-width=".28" opacity=".5"/>`;
    }
    g += spec(Math.round(id.length * 5), 30, -4, -1, 4, 7, pal.line, 0.35, 0.05);
  }
  if (tear) g += `<path d="M-3.9 1.5Q-4.4 3 -4 4.4Q-3.5 4.8 -3.3 4Q-3.3 2.6 -3.9 1.5Z" fill="#cfeaf2" opacity=".85"/><circle cx="-3.9" cy="3.5" r=".22" fill="#fff"/>`;
  // nose + mouth
  g += `<path d="M-.55 -1.2Q-.9 1.3 -1.4 2.4Q0 3.2 1.4 2.4Q.9 1.3 .55 -1.2" fill="${pal.mid}" opacity=".55"/><path d="M-.55 -1.2Q-.9 1.3 -1.4 2.4M.55 -1.2Q.9 1.3 1.4 2.4" fill="none" stroke="${pal.line}" stroke-width=".25" opacity=".6"/><circle cx="-.7" cy="2.45" r=".3" fill="#000" opacity=".7"/><circle cx=".7" cy="2.45" r=".3" fill="#000" opacity=".7"/><path d="M-.3 -.8Q-.4 .8 -.8 1.9" stroke="${pal.hi}" stroke-width=".3" fill="none" opacity=".6"/>`;
  if (mouth) {
    if (mood === "sme") g += `<path d="M-2.2 4.6Q0 6 2.2 4.6" fill="none" stroke="${pal.line}" stroke-width=".45" stroke-linecap="round"/><path d="M-2.2 4.6Q-2.6 4.3 -2.7 3.9M2.2 4.6Q2.6 4.3 2.7 3.9" stroke="${pal.line}" stroke-width=".3" fill="none"/>`;
    else if (mood === "awe") g += `<ellipse cx="0" cy="5.1" rx="1.2" ry="1" fill="#1a0c0c"/>`;
    else g += `<path d="M-3 4.2Q0 5 3 4.2Q2 6.6 0 6.7Q-2 6.6-3 4.2Z" fill="#1a0c0c" stroke="${pal.line}" stroke-width=".3"/><path d="M-2.4 4.4L-2 5.5L-1.4 4.6L-.7 5.6L0 4.7L.7 5.6L1.4 4.6L2 5.5L2.4 4.4Z" fill="#e8e4cf"/>`;
    g += `<path d="M-1.2 7.1Q0 7.7 1.2 7.1" stroke="${pal.hi}" stroke-width=".3" opacity=".5" fill="none"/>`;
  }
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${rot}) scale(${f1(s * sx)} ${f1(s)})">${ink(g, s)}</g>`;
}
// profile, facing right (flip = -1 for left); detail adds iris, wrinkles, sinews
function profile(id, x, y, s, o = {}) {
  const { pal, lt = [0.6, -0.6], rot = 0, mood = "gol", look = [0.4, 0.2], halo = 1, eye = "#e6f6d0", flip = 1, open = 0, detail = 0, neck = 0, pupil = 1 } = o;
  const m = MOODS[mood];
  let g = headDefs(id, pal, lt, eye) + `<defs><clipPath id="${id}-c"><ellipse cx="4.4" cy="-1.6" rx="1.65" ry="2.45"/></clipPath></defs>`;
  if (halo) g += `<circle cx="4.6" cy="-1.6" r="${f1(7 * halo)}" fill="url(#${id}-h)"/>`;
  if (neck) g += `<path d="M-4.8 2.6C-4.4 6 -4.9 10 -4.6 15L2.6 15C1.8 11 1.2 8 1 5.6Z" fill="${pal.dark}" stroke="${pal.line}" stroke-width=".3"/><path d="M-2.2 6C-2.4 9 -2.6 12 -2.4 15L2.2 15C1.6 11.4 1 8.6 .6 6Z" fill="${pal.mid}" opacity=".85"/><path d="M-1 6.4Q-.4 10 -.8 14M.6 6.6Q1 10 .8 13" fill="none" stroke="${pal.line}" stroke-width=".35" opacity=".5"/><path d="M-1 9.6Q.4 8.6 1.2 9.8" fill="none" stroke="${pal.hi}" stroke-width=".3" opacity=".4"/>`;
  const hr = rng(id.length * 11 + 5);
  for (let i = 0; i < 8; i++) {
    const x0 = -4.8 + hr() * 5.8, yy = -7.2 + hr() * 1.5;
    g += `<path d="M${f1(x0)} ${f1(yy)}Q${f1(x0 - 7 - hr() * 3)} ${f1(-5 + hr() * 3)} ${f1(x0 - 6 - hr() * 4)} ${f1(3 + hr() * 8)}" fill="none" stroke="#14181a" stroke-width="${f1(0.22 + hr() * 0.2)}" opacity=".75" stroke-linecap="round"/>`;
  }
  g += `<path d="M-.4 -2C-2.8 -3 -5.8 -4.2 -7.6 -7C-4.6 -6.6 -2 -5 .2 -1Z" fill="${pal.mid}" stroke="${pal.line}" stroke-width=".3"/><path d="M-.6 -2C-2.6 -2.8 -4.6 -3.8 -6.2 -5.4C-4 -5 -2.2 -3.8 -.4 -1.2Z" fill="${pal.dark}" opacity=".6"/>`;
  g += PS("M-5.6 .5C-6.2 -4 -3.4 -7.2 .8 -7.2C3.8 -7.2 5.4 -5.8 5.8 -3.8L6.4 -2.6C6 -1.8 6 -1 6.4 -.2L8.6 2.4C8.8 3.1 8.2 3.5 6.8 3.4L6.1 3.9C6.5 4.2 6.4 4.6 5.8 4.8L5.4 5.2C5.9 5.5 5.7 6.1 5 6.2C5.2 6.8 4.6 7.6 3.6 7.9C2 7.6 0 6.6 -1.2 5.2C-3 4 -5.2 3 -5.6 .5Z", `url(#${id}-s)`, pal.line, 0.34);
  g += `<circle cx="1.2" cy="3.2" r="4.4" fill="url(#${id}-k)" opacity=".8"/>`;
  for (let i = 0; i < 7; i++) g += `<path d="M${f1(3.4 - i * 0.2)} ${f1(-6.4 + i * 0.1)}Q${f1(-1 - i * 0.6)} ${f1(-7 + i * 0.1)} ${f1(-4.6 - i * 0.1)} ${f1(-3.4 + i * 0.5)}" fill="none" stroke="#14181a" stroke-width=".2" opacity=".55"/>`;
  g += `<path d="M-1.2 5.4C-.4 2.6 1.4 1.2 3.4 .8" fill="none" stroke="${pal.dark}" stroke-width="1.6" opacity=".38" stroke-linecap="round"/><path d="M-2.6 -4C-4.4 -3 -5.2 -1 -5 .6" fill="none" stroke="${pal.dark}" stroke-width=".8" opacity=".25"/>`;
  g += `<path d="M6.5 -3.2Q3.6 -5.4 .6 -3.6" fill="none" stroke="${pal.dark}" stroke-width="1.5" opacity=".85" stroke-linecap="round"/><path d="M6.2 -4.2Q3.6 -6.2 1 -4.8" fill="none" stroke="${pal.hi}" stroke-width=".4" opacity=".5"/>`;
  g += E(4.4, -1.6, 2.2, 3, pal.dark, 'opacity=".7"') + E(4.4, -1.6, 1.65, 2.45, `url(#${id}-e)`);
  const px = 4.7 + look[0] * 0.6, py = -1.6 + look[1];
  g += `<g clip-path="url(#${id}-c)">`;
  if (detail) g += `<circle cx="${f1(px)}" cy="${f1(py)}" r="1.5" fill="url(#${id}-i)"/><circle cx="${f1(px)}" cy="${f1(py)}" r="1.5" fill="none" stroke="#2a4a48" stroke-width=".2" opacity=".8"/><path d="M3 -3.4Q3.4 -2.8 3.6 -2.4M3 .2Q3.4 -.2 3.8 -.6" stroke="#b25a52" stroke-width=".13" opacity=".55" fill="none"/>`;
  g += `${E(px, py, (mood === "sme" || mood === "awe" ? 0.95 : 0.55) * pupil, m.eye * 1.05, "#0b1012")}${C(px - 0.25, py - 0.4, 0.28, "#fff", 'opacity=".9"')}<path d="M2.4 -4.3L7 -4.3L7 ${f1(-4.3 + m.li * 1.3)}L2.4 ${f1(-4.3 + m.lo * 1.1)}Z" fill="${pal.mid}"/><path d="M2.4 ${f1(-4.3 + m.lo * 1.1)}L7 ${f1(-4.3 + m.li * 1.3)}" stroke="${pal.line}" stroke-width=".4"/></g>`;
  g += `<path d="M3 1.2Q4.6 2 6.2 1.4" fill="none" stroke="${pal.dark}" stroke-width=".5" opacity=".45"/>`;
  g += `<path d="M6.4 -.2L8.4 2.1" fill="none" stroke="${pal.hi}" stroke-width=".4" opacity=".6"/><path d="M6 3.3Q6.4 2.8 6.9 3.2" stroke="${pal.line}" stroke-width=".3" fill="none"/><circle cx="7.2" cy="3" r=".26" fill="#000" opacity=".7"/>`;
  // lips and teeth
  g += `<path d="M5.5 5.1Q4.4 5.5 3.2 5.3Q2.4 5.2 1.8 4.6" fill="none" stroke="${pal.line}" stroke-width=".5" stroke-linecap="round"/>`;
  if (open) g += `<path d="M5.7 4.9Q4 5.5 2.8 4.7Q3.4 7 5.2 6.4Z" fill="#1a0c0c"/><path d="M5.4 4.9L5.2 5.9L4.6 5L4.1 5.9L3.6 5L3.1 5.5" fill="#e8e4cf"/><path d="M4.4 6Q3.8 5.5 3.4 6.2" fill="#a8586a"/>`;
  else g += `<path d="M5.3 5.1L5.2 6L4.7 5.2M4 5.2L3.8 5.9L3.4 5.3" stroke="#e8e4cf" stroke-width=".4" fill="none"/>`;
  g += `<path d="M5.5 5.6Q4.6 6.8 3.6 6.8" fill="none" stroke="${pal.hi}" stroke-width=".3" opacity=".45"/><path d="M6.1 3.9Q6.5 4.3 5.9 4.8" fill="none" stroke="${pal.hi}" stroke-width=".3" opacity=".4"/>`;
  if (detail) {
    g += `<path d="M1.6 -5.8Q4 -6.8 5.4 -5.4M1.2 -6.8Q3.4 -7.6 5 -6.6M4.8 -.6Q5.2 .8 4.2 1.6" fill="none" stroke="${pal.line}" stroke-width=".28" opacity=".38"/><path d="M5.2 2.6Q3.4 4 3.2 5.8M2.4 .8Q1.4 2.6 1.8 4.8" fill="none" stroke="${pal.line}" stroke-width=".3" opacity=".35"/><path d="M-3.4 -5.2Q-3 -3 -3.6 -1" fill="none" stroke="#5a7a8a" stroke-width=".3" opacity=".5"/>`;
    g += spec(Math.round(id.length * 3), 26, -2, -1, 5, 7, pal.line, 0.35, 0.05);
  }
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${rot}) scale(${f1(s * flip)} ${f1(s)})">${ink(g, s)}</g>`;
}

// ---- the One Ring: a plain gold band seen at a tilt, fiery script along it, a bright glow
function ring(id, x, y, r, o = {}) {
  const { t = 0.62, rot = -14, glowR = 4.6, script = r > 2.4, spark = true, gl = 1 } = o;
  const ry = r * t, ri = r * 0.7, riy = ry * 0.7;
  let g = defs(
    rad(`${id}-g`, [[0, "#fffbe0", 0.95 * gl], [0.16, "#ffe27a", 0.78 * gl], [0.4, "#ffa21f", 0.3 * gl], [1, "#ff7a00", 0]]),
    lin(`${id}-b`, [[0, "#fff6b0"], [0.3, "#ffcf3e"], [0.62, "#d98a14"], [1, "#fff0a0"]], 0, 0, 1, 1),
  );
  g += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * glowR)}" fill="url(#${id}-g)"/>`;
  const sc = r / 10;
  let b = `<path d="M-10 1.2A10 ${f1(ry / sc)} 0 0 0 10 1.2L10 2.6A10 ${f1(ry / sc)} 0 0 1 -10 2.6Z" fill="#9a5a0a"/>`;
  b += `<ellipse cx="0" cy="2.1" rx="10" ry="${f1(ry / sc)}" fill="#a8640c" stroke="#5c3304" stroke-width=".4"/>`;
  b += `<ellipse cx="0" cy="0.5" rx="${f1(ri / sc)}" ry="${f1(riy / sc)}" fill="#2a1304" opacity=".6"/>`;
  b += `<path fill-rule="evenodd" d="M-10 0A10 ${f1(ry / sc)} 0 1 0 10 0A10 ${f1(ry / sc)} 0 1 0 -10 0ZM${f1(-ri / sc)} 0.4A${f1(ri / sc)} ${f1(riy / sc)} 0 1 0 ${f1(ri / sc)} 0.4A${f1(ri / sc)} ${f1(riy / sc)} 0 1 0 ${f1(-ri / sc)} 0.4Z" fill="url(#${id}-b)" stroke="#ffe9a0" stroke-width=".35"/>`;
  b += `<path d="M${f1(-ri / sc)} 0.4A${f1(ri / sc)} ${f1(riy / sc)} 0 0 1 ${f1(ri / sc)} 0.4A${f1((ri * 0.9) / sc)} ${f1((riy * 0.55) / sc)} 0 0 0 ${f1(-ri / sc)} 0.4Z" fill="#7a4306" opacity=".85"/>`;
  b += `<path d="M-8.6 -1.6A9 ${f1((ry / sc) * 0.9)} 0 0 1 -1 ${f1(-ry / sc + 0.4)}" fill="none" stroke="#fffdf0" stroke-width=".8" opacity=".85" stroke-linecap="round"/>`;
  if (script) {
    const rr = (10 + ri / sc) / 2, rry = ((ry + riy) / 2 / sc);
    for (let i = 0; i < 11; i++) {
      const a = 0.12 * Math.PI + (i / 10) * 0.76 * Math.PI, px = Math.cos(a) * rr, py = Math.sin(a) * rry + 0.2;
      const l = i % 3 === 0 ? 1.1 : 0.7;
      b += `<path d="M${f1(px)} ${f1(py - l * 0.5)}L${f1(px + (i % 2 ? 0.5 : -0.5))} ${f1(py + l * 0.5)}" stroke="${i % 4 === 0 ? "#fff1b0" : "#ff6a10"}" stroke-width=".55" stroke-linecap="round" opacity=".95"/>`;
    }
  }
  g += `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${rot}) scale(${f1(sc)})">${b}</g>`;
  if (spark) {
    const sx = x - r * 0.62, sy = y - r * 0.42, k = r * 1.35;
    g += `<path d="M${f1(sx)} ${f1(sy - k)}L${f1(sx + k * 0.12)} ${f1(sy - k * 0.12)}L${f1(sx + k)} ${f1(sy)}L${f1(sx + k * 0.12)} ${f1(sy + k * 0.12)}L${f1(sx)} ${f1(sy + k)}L${f1(sx - k * 0.12)} ${f1(sy + k * 0.12)}L${f1(sx - k)} ${f1(sy)}L${f1(sx - k * 0.12)} ${f1(sy - k * 0.12)}Z" fill="#fffbe6" opacity=".8"/>`;
  }
  return g;
}

// ---- backgrounds: a facetted rock face (grid of jittered triangles binned by brightness; light from `lt`)
function facets(seed, x, y, w, h, nx, ny, bins, lt = [-0.6, -0.6]) {
  const r = rng(seed);
  const v = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push([x + ((i + (i > 0 && i < nx ? (r() - 0.5) * 0.9 : 0)) * w) / nx, y + ((j + (j > 0 && j < ny ? (r() - 0.5) * 0.9 : 0)) * h) / ny]);
  const out = bins.map(() => "");
  const tri = (a, b, c) => {
    const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3;
    const light = ((cx - x) / w - 0.5) * lt[0] + ((cy - y) / h - 0.5) * lt[1] + 0.5;
    const sc = Math.max(0, Math.min(0.999, r() * 0.62 + light * 0.45 - 0.07));
    out[Math.floor(sc * bins.length)] += `M${pts([a, b, c])}Z`;
  };
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = v[j * (nx + 1) + i], b = v[j * (nx + 1) + i + 1], c = v[(j + 1) * (nx + 1) + i], d = v[(j + 1) * (nx + 1) + i + 1];
      if (r() > 0.5) { tri(a, b, c); tri(b, d, c); } else { tri(a, b, d); tri(a, d, c); }
    }
  return bins.map(([c, o], k) => (out[k] ? `<path d="${out[k]}" fill="${c}" opacity="${o}"/>` : "")).join("");
}
// jagged crack lines
function cracks(seed, n, x0, y0, x1, y1, col = "#02050a", o = 0.7) {
  const r = rng(seed);
  let out = "";
  for (let i = 0; i < n; i++) {
    let x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), d = `M${f1(x)} ${f1(y)}`;
    const len = 3 + Math.floor(r() * 4);
    for (let k = 0; k < len; k++) { x += (r() - 0.5) * 7; y += 2 + r() * 5; d += `L${f1(x)} ${f1(y)}`; }
    out += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f1(0.25 + r() * 0.3)}" opacity="${o}" stroke-linejoin="round"/>`;
  }
  return out;
}
// stalactites (dir 1: hang from y0 downward) / stalagmites (dir -1: rise from y0)
function spikes(seed, n, x0, x1, y0, hmin, hmax, dir, dark, light, rim) {
  const r = rng(seed);
  let a = "", b = "", c = "";
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), h = hmin + r() * (hmax - hmin), w = 2.4 + h * 0.2 + r() * 2, tip = x + (r() - 0.5) * 2;
    a += `M${f1(x - w)} ${f1(y0)}Q${f1(x - w * 0.35)} ${f1(y0 + dir * h * 0.5)} ${f1(tip)} ${f1(y0 + dir * h)}Q${f1(x + w * 0.45)} ${f1(y0 + dir * h * 0.5)} ${f1(x + w)} ${f1(y0)}Z`;
    b += `M${f1(x - w)} ${f1(y0)}Q${f1(x - w * 0.35)} ${f1(y0 + dir * h * 0.5)} ${f1(tip)} ${f1(y0 + dir * h)}Q${f1(x - w * 0.1)} ${f1(y0 + dir * h * 0.45)} ${f1(x - w * 0.1)} ${f1(y0)}Z`;
    c += `M${f1(x - w)} ${f1(y0)}Q${f1(x - w * 0.35)} ${f1(y0 + dir * h * 0.5)} ${f1(tip)} ${f1(y0 + dir * h)}`;
  }
  return `<path d="${a}" fill="${dark}"/><path d="${b}" fill="${light}" opacity=".55"/>${rim ? `<path d="${c}" fill="none" stroke="${rim}" stroke-width=".35" opacity=".7"/>` : ""}`;
}
// concentric ripples
function ripples(x, y, n, r0, col, o = 0.5, sq = 0.28) {
  let out = "";
  for (let i = 0; i < n; i++) out += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(r0 * (1 + i * 0.7))}" ry="${f1(r0 * (1 + i * 0.7) * sq)}" fill="none" stroke="${col}" stroke-width=".3" opacity="${f1(o / (1 + i * 0.5))}"/>`;
  return out;
}
const spec = (seed, n, x0, y0, x1, y1, col = "#fff", o = 0.6, r0 = 0.25) => {
  const r = rng(seed);
  let out = "";
  for (let i = 0; i < n; i++) out += C(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), r0 + r() * 0.3, col, `opacity="${f1(o * (0.4 + r() * 0.6))}"`);
  return out;
};

// reed blades (and a few cattail heads) rising from `base`
function reeds(seed, n, x0, x1, base, hmin, hmax, cols, lean = 3, cat = 0) {
  const r = rng(seed);
  const acc = cols.map(() => "");
  let heads = "";
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), h = hmin + r() * (hmax - hmin), l = lean * (r() - 0.35) * 2, w = 0.5 + r() * 0.5;
    acc[i % cols.length] += `M${f1(x - w)} ${f1(base)}Q${f1(x + l * 0.2)} ${f1(base - h * 0.55)} ${f1(x + l)} ${f1(base - h)}Q${f1(x + l * 0.3 + w * 0.5)} ${f1(base - h * 0.5)} ${f1(x + w)} ${f1(base)}Z`;
    if (cat && r() < cat) heads += `<ellipse cx="${f1(x + l * 0.88)}" cy="${f1(base - h * 0.88)}" rx=".9" ry="${f1(2.4 + r() * 1.2)}" transform="rotate(${f1(l * 3)} ${f1(x + l * 0.88)} ${f1(base - h * 0.88)})" fill="#3a2418"/>`;
  }
  return cols.map((c, i) => `<path d="${acc[i]}" fill="${c}"/>`).join("") + heads;
}
// wavelets: short horizontal strokes, longer toward the viewer
function waves(seed, n, y0, y1, cols, o = 0.5) {
  const r = rng(seed);
  let out = "";
  for (let i = 0; i < n; i++) {
    const t = r(), y = y0 + (y1 - y0) * t * t, len = 2 + t * 14 * (0.5 + r()), x = r() * 100;
    out += `<path d="M${f1(x)} ${f1(y)}q${f1(len * 0.25)} -0.5 ${f1(len * 0.5)} 0t${f1(len * 0.5)} 0" fill="none" stroke="${cols[i % cols.length]}" stroke-width="${f1(0.2 + t * 0.35)}" opacity="${f1(o * (0.4 + r() * 0.6))}" stroke-linecap="round"/>`;
  }
  return out;
}
// the golden path of a low light on water: stacked ellipses getting wider downward
function glitter(x, y0, y1, w, col = "#ffe29a") {
  let out = "";
  const r = rng(Math.round(x * 3 + y0));
  for (let y = y0; y < y1; y += 1.9 + (y - y0) * 0.05) {
    const k = (y - y0) / (y1 - y0), ww = w * (0.3 + k) * (0.5 + r() * 0.7);
    out += `<ellipse cx="${f1(x + (r() - 0.5) * 3 * k)}" cy="${f1(y)}" rx="${f1(ww)}" ry="${f1(0.28 + k * 0.4)}" fill="${col}" opacity="${f1(0.75 - k * 0.45)}"/>`;
  }
  return out;
}
// water surface laid over submerged things: a wavy top edge at y, gradient body, foam line
function waterOver(id, y, from, to, o = 0.75, x0 = 0, x1 = 100, bot = 110) {
  const r = rng(Math.round(y * 7));
  let d = `M${x0} ${f1(y)}`;
  for (let x = x0; x < x1; x += 6) d += `Q${f1(x + 1.5)} ${f1(y - 0.5 - r() * 0.8)} ${f1(x + 3)} ${f1(y)}T${f1(x + 6)} ${f1(y + (r() - 0.5) * 0.6)}`;
  return defs(lin(`${id}-wo`, [[0, from, o * 0.6], [0.2, from, o], [1, to, o]])) + `<path d="${d}L${x1} ${bot}L${x0} ${bot}Z" fill="url(#${id}-wo)"/><path d="${d}" fill="none" stroke="#e8fff0" stroke-width=".35" opacity=".55"/>`;
}
// soft horizontal cloud streaks (a gradient that fades out at both ends)
function streaks(id, seed, y, n, col, o = 0.4, w = 30) {
  const r = rng(seed);
  let out = defs(lin(`${id}-st`, [[0, col, 0], [0.5, col, o], [1, col, 0]], 0, 0, 1, 0));
  for (let i = 0; i < n; i++) out += `<ellipse cx="${f1(r() * 100)}" cy="${f1(y + (r() - 0.5) * 12)}" rx="${f1(w * (0.5 + r()))}" ry="${f1(0.9 + r() * 1.8)}" fill="url(#${id}-st)"/>`;
  return out;
}
const refl = (inner, y, op = 0.35) => `<g transform="translate(0 ${f1(2 * y)}) scale(1 -1)" opacity="${op}">${inner}</g>`;

export const SCENES = {
  // 1: head-first down a rock wall, drawn to the glint of the Ring far below
  "gollum-cave-1": () => {
    const u = ids("gollum-cave-1"), pal = { ...SK.cold, rim: "#ffcf78" }, lt = [-0.7, 0.7];
    const arm = (p, h) => limb({ p, w: [3.3, 1.3], hand: { len: 6, ...h } }, pal, lt);
    let s = defs(lin(u("bg"), [[0, "#050a18"], [0.55, "#10213f"], [1, "#071022"]]), lin(u("beam"), [[0, "#bcd8ff", 0.34], [1, "#6a96d8", 0]], 0.8, 0, 0.2, 1), rad(u("lit"), [[0, "#ffb85a", 0.55], [1, "#ff9a2a", 0]]));
    s += `<rect width="100" height="110" fill="url(#${u("bg")})"/>`;
    s += facets(11, 0, 0, 100, 110, 7, 8, [["#02060f", 0.6], ["#0b1830", 0.4], ["#27456f", 0.28], ["#4d78a8", 0.2]], [0.5, -0.7]);
    s += cracks(5, 9, 5, 0, 95, 80);
    for (let i = 0; i < 4; i++) s += `<path d="M0 ${18 + i * 24}Q30 ${14 + i * 24} 55 ${20 + i * 24}T100 ${16 + i * 24}" fill="none" stroke="#02050c" stroke-width="${f1(0.5 + i * 0.1)}" opacity=".5"/><path d="M0 ${19.2 + i * 24}Q30 ${15.2 + i * 24} 55 ${21.2 + i * 24}T100 ${17.2 + i * 24}" fill="none" stroke="#7aa6d8" stroke-width=".25" opacity=".3"/>`;
    s += `<path d="M62 0H100V10L28 110H0Z" fill="url(#${u("beam")})"/>`;
    s += mist(u("m1"), 30, 40, "#7aa0d0", 0.1);
    s += `<circle cx="26" cy="84" r="34" fill="url(#${u("lit")})"/>`;
    // the Gollum (drawn small, then scaled up about the chest)
    let g = limb({ p: [[66, 40], [76, 52], [68, 66]], w: [3.4, 1.4], hand: { ang: 100, len: 5, curl: 0.7, bend: -1 } }, { ...pal, mid: "#3d5058", hi: "#7d9a9a" }, lt);
    g += arm([[51, 56], [35, 55], [27, 67]], { ang: 115, curl: 0.5, spread: 16, bend: -1, thumb: -1 });
    g += cloth(66, 38, 10, 0.95);
    g += blob(73, 33, 3.8, 3.2, 20, pal, lt);
    g += chestSide(u("cs"), 50, 57, -136, 9, 33, 1, pal, lt);
    g += limb({ p: [[71, 35], [84, 28], [91, 43]], w: [4.4, 1.7], hand: { ang: 80, len: 5, curl: 0.8, bend: -1 } }, pal, lt);
    g += arm([[55, 53], [63, 66], [60, 78]], { ang: 100, curl: 0.9, spread: 15, bend: 1, thumb: 1 });
    g += blob(55, 53, 3.4, 3, 0, pal, lt) + blob(51, 56, 3, 2.8, 0, pal, lt);
    g += `<path d="M50 56Q48 60 46 62" stroke="${pal.dark}" stroke-width="3.6" fill="none" stroke-linecap="round"/>`;
    g += face(u("f"), 43, 67, 1.1, { pal, lt, rot: 24, mood: "gol", look: [-0.6, 0.9], eye: "#d8f4ee", halo: 1.3 });
    s += `<g transform="translate(-10 -16) scale(1.2)">${g}</g>`;
    s += glow(u("warm"), 20, 84, 30, "#ffb050", 0.28);
    s += ring(u("r"), 20, 88, 3.6, { rot: -20, glowR: 4.6, spark: false });
    s += spec(3, 14, 20, 60, 70, 100, "#9ec0ee", 0.5);
    s += P("M0 100C14 93 26 99 38 96C52 94 64 102 100 96V110H0Z", "#02050b") + `<path d="M0 100C14 93 26 99 38 96C52 94 64 102 100 96" fill="none" stroke="#e8a64a" stroke-width=".4" opacity=".5"/>`;
    return finish(s, { vig: 0.9 });
  },
  // 2: peering round a great stalagmite at the Ring's glow across the cavern
  "gollum-cave-2": () => {
    const u = ids("gollum-cave-2"), pal = { ...SK.cold, rim: "#ffcf78" }, lt = [0.8, 0.2];
    let s = defs(lin(u("bg"), [[0, "#040813"], [0.5, "#0d1d38"], [1, "#143152"]], 0, 0, 0, 1), lin(u("pil"), [[0, "#020409"], [0.7, "#0a1426"], [1, "#16294a"]], 0, 0, 1, 0), rad(u("haze"), [[0, "#ffc874", 0.5], [0.4, "#c98a52", 0.18], [1, "#3a5a8a", 0]]));
    s += `<rect width="100" height="110" fill="url(#${u("bg")})"/>`;
    s += `<circle cx="70" cy="54" r="46" fill="url(#${u("haze")})"/>`;
    s += spikes(4, 7, 40, 100, 0, 8, 22, 1, "#0a1630", "#34588a", "#7ea0d4");
    s += spikes(6, 9, 30, 100, 78, 10, 30, -1, "#0b1932", "#2e4f80", "#6b92c6");
    s += mist(u("m1"), 46, 30, "#8fb4e0", 0.25);
    s += spikes(9, 6, 36, 100, 92, 14, 38, -1, "#060d1c", "#1e3862", "#4f78ae");
    s += `<path d="M47 52L86 52L66 78Z" fill="#ffd890" opacity=".07"/>`;
    s += ring(u("r"), 70, 55, 3.4, { rot: -12, glowR: 6, spark: false });
    s += mist(u("m2"), 58, 32, "#6a92c8", 0.22);
    // Gollum behind the pillar: shoulder, neck, head (3/4 turned toward the Ring)
    let g = chest(u("ch"), 38.5, 62, 15, 34, pal, lt);
    g += `<path d="M43 62Q44 56 45.5 53" stroke="${pal.line}" stroke-width="4.6" fill="none" stroke-linecap="round"/><path d="M43 62Q44 56 45.5 53" stroke="${pal.dark}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M44.4 61Q45.4 56 46.5 54" stroke="${pal.mid}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    g += face(u("f"), 46.5, 45, 1.3, { pal, lt, rot: -9, mood: "sly", look: [1, 0.2], sx: 0.9, eye: "#e4f8ee", halo: 1.5 });
    g += limb({ p: [[45, 66], [49, 63], [47, 56]], w: [3.4, 1.4] }, pal, lt);
    s += g;
    // the pillar in front
    s += `<path d="M0 0H30C34 18 27 38 32 56C36 76 30 94 40 110H0Z" fill="url(#${u("pil")})"/>`;
    s += facets(21, 0, 0, 40, 110, 4, 11, [["#000", 0.5], ["#10203c", 0.3], ["#2e4f80", 0.2]], [0.8, -0.2]).replace(/<path /g, `<path clip-path="url(#${u("pc")})" `);
    s += defs(`<clipPath id="${u("pc")}"><path d="M0 0H30C34 18 27 38 32 56C36 76 30 94 40 110H0Z"/></clipPath>`);
    s += `<path d="M30 0C34 18 27 38 32 56C36 76 30 94 40 110" fill="none" stroke="#ffbe6a" stroke-width=".9" opacity=".55"/><path d="M29 0C33 18 26 38 31 56C35 76 29 94 39 110" fill="none" stroke="#7aa4e0" stroke-width=".5" opacity=".4"/>`;
    for (let i = 0; i < 7; i++) s += `<path d="M${4 + i * 3.5} ${6 + i * 9}Q${10 + i * 3} ${30 + i * 6} ${8 + i * 3.5} ${70 + i * 5}" fill="none" stroke="#6b94d0" stroke-width=".3" opacity=".22"/>`;
    // hands curled round the edge of the pillar
    s += hand([47, 56], 195, { pal, lt, s: 1.25, curl: 1.1, bend: -1, spread: 10, thumb: -1, full: true, len: 6.2 });
    s += limb({ p: [[47, 92], [44, 86], [40, 85]], w: [3.2, 1.6] }, pal, lt);
    s += hand([40, 85], 190, { pal, lt, s: 1.1, curl: 0.9, bend: -1, spread: 10, thumb: -1, len: 6 });
    s += spec(8, 16, 30, 30, 100, 90, "#9ec6ff", 0.5);
    s += P("M0 104C30 98 52 106 100 100V110H0Z", "#02040a");
    return finish(s, { vig: 0.95 });
  },
  // 3: squatting on the shore of a black underground lake, looking at his own reflection with the Ring in hand
  "gollum-cave-3": () => {
    const u = ids("gollum-cave-3"), pal = { ...SK.cold, rim: "#ffcf78" }, lt = [0.7, 0.35];
    let s = defs(lin(u("bg"), [[0, "#03060f"], [0.6, "#0b1a32"], [1, "#1b3a5c"]]), lin(u("w"), [[0, "#244a66"], [0.35, "#0f2640"], [1, "#050c1a"]]), rad(u("arch"), [[0, "#bfe0ff", 0.85], [0.5, "#5c8cc0", 0.35], [1, "#2a4a78", 0]]), lin(u("str"), [[0, "#ffd88a", 0.7], [1, "#ffb040", 0]]));
    s += `<rect width="100" height="62" fill="url(#${u("bg")})"/>`;
    s += `<circle cx="66" cy="42" r="30" fill="url(#${u("arch")})"/>`;
    s += P("M54 62C54 44 60 34 68 33C76 34 82 44 82 62Z", "#cfe6ff", 'opacity=".5"');
    s += spikes(13, 8, 0, 100, 0, 8, 26, 1, "#050a16", "#27467a", "#8ab0e8");
    s += spikes(17, 6, 46, 100, 62, 8, 20, -1, "#0a1830", "#2a4a7c", "#7ea4d8");
    s += P("M40 62L46 40L52 62ZM86 62L92 44L100 62Z", "#08142a");
    s += mist(u("m1"), 44, 26, "#9cc0f0", 0.22);
    s += `<rect y="62" width="100" height="48" fill="url(#${u("w")})"/>`;
    // pilot: the figure is drawn twice (upright, and mirrored into the water)
    const fig = () => {
      let g = limb({ p: [[19, 55], [28, 50], [22, 60]], w: [3.6, 1.5], hand: { ang: 0, len: 4, curl: 0.4, thumb: 0 } }, { ...pal, mid: "#3d5058" }, lt);
      g += limb({ p: [[32, 46], [31, 56], [33, 61]], w: [2.8, 1.2], hand: { ang: 80, len: 5, curl: 0.5 } }, { ...pal, mid: "#3d5058" }, lt);
      g += cloth(19, 55, -10, 0.9);
      g += blob(20, 54, 3.8, 3.4, 20, pal, lt);
      g += chestSide(u("cs"), 37, 43, 57, 8, 21, 1, pal, lt);
      g += limb({ p: [[19, 55], [33, 49], [31, 60]], w: [4.6, 1.7], hand: { ang: 15, len: 5.4, curl: 0.3, thumb: 0 } }, pal, lt);
      g += limb({ p: [[36, 46], [42, 53], [48, 57]], w: [3.4, 1.3], hand: { ang: -8, len: 6, curl: 0.9, spread: 8, thumb: 1 } }, pal, lt);
      g += blob(36, 46, 3.2, 3, 0, pal, lt);
      g += `<path d="M37 44Q40 43 41 41" stroke="${pal.dark}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
      g += face(u("f"), 43, 40, 1.15, { pal, lt, rot: 28, mood: "sme", look: [0.7, 1], sx: 0.9, eye: "#d8f4ee", halo: 1.2 });
      return g;
    };
    s += `<defs><g id="${u("fg")}">${fig()}</g></defs>`;
    // rock bank
    const bank = "M0 56C10 58 24 57 32 60C36 66 30 76 26 110H0Z";
    s += `<g clip-path="url(#${u("wc")})" opacity=".62"><g transform="translate(0 124) scale(1 -1)"><use href="#${u("fg")}"/></g><rect x="30" y="62" width="70" height="48" fill="#06162c" opacity=".35"/></g>`;
    s += defs(`<clipPath id="${u("wc")}"><path d="M31 62H100V108H27Z"/></clipPath>`);
    for (let i = 0; i < 9; i++) s += `<path d="M${34 + (i * 37) % 50} ${64 + i * 4.4}h${8 + (i * 7) % 18}" stroke="${i % 2 ? "#7aa4d8" : "#02060e"}" stroke-width=".35" opacity=".5" stroke-linecap="round"/>`;
    s += `<path d="M53 57Q53 78 53 100" stroke="url(#${u("str")})" stroke-width="2.4" opacity=".6"/>` + `<ellipse cx="53" cy="62" rx="4" ry="1" fill="#ffd88a" opacity=".5"/>`;
    s += ripples(53, 63, 4, 2, "#ffe0a0", 0.7, 0.22) + ripples(33, 64, 2, 2, "#9ec6ff", 0.4);
    s += P(bank, "#06101f") + facets(27, 0, 54, 36, 56, 4, 8, [["#000", 0.5], ["#1b335c", 0.35], ["#3f6aa8", 0.25]], [0.7, -0.5]).replace(/<path /g, `<path clip-path="url(#${u("bc")})" `);
    s += defs(`<clipPath id="${u("bc")}"><path d="${bank}"/></clipPath>`);
    s += `<use href="#${u("fg")}"/>`;
    s += ring(u("r"), 53, 56, 3.2, { rot: -10, glowR: 5.5, spark: false });
    s += glow(u("g2"), 50, 52, 20, "#ffbe60", 0.25);
    s += `<path d="${bank}" fill="none" stroke="#7aa4e0" stroke-width=".4" opacity=".4"/>`;
    s += spec(2, 18, 40, 4, 100, 60, "#9fd4ff", 0.55);
    return finish(s, { vig: 0.9 });
  },
  // 4: squatting on a ledge above a bottomless chasm, the Ring cupped in his long fingers
  "gollum-cave-4": () => {
    const u = ids("gollum-cave-4"), pal = { ...SK.cold, rim: "#ffcf78", hi: "#e8dca6" }, lt = [0, 0.8];
    let s = defs(lin(u("bg"), [[0, "#0d2142"], [0.45, "#071225"], [1, "#010308"]]), lin(u("led"), [[0, "#3a587f"], [0.12, "#14253f"], [1, "#04080f"]]), rad(u("abyss"), [[0, "#4a78b8", 0.55], [1, "#10284c", 0]]), lin(u("beam"), [[0, "#cde4ff", 0.3], [1, "#6a96d8", 0]], 0.5, 0, 0.5, 1));
    s += `<rect width="100" height="110" fill="url(#${u("bg")})"/>`;
    s += `<ellipse cx="50" cy="40" rx="46" ry="30" fill="url(#${u("abyss")})"/>`;
    // far canyon walls with ledges, getting paler into the distance
    s += P("M0 0H34L26 24L38 40L22 60L30 78L0 100Z", "#0c1c38") + P("M100 0H62L74 26L58 44L76 64L66 82L100 104Z", "#0c1c38");
    s += facets(31, 0, 0, 40, 100, 4, 8, [["#000", 0.4], ["#1c3866", 0.3], ["#4a76b0", 0.2]], [0.7, -0.4]).replace(/<path /g, `<path clip-path="url(#${u("lc")})" `);
    s += facets(32, 60, 0, 40, 104, 4, 8, [["#000", 0.4], ["#1c3866", 0.3], ["#4a76b0", 0.2]], [-0.7, -0.4]).replace(/<path /g, `<path clip-path="url(#${u("rc")})" `);
    s += defs(`<clipPath id="${u("lc")}"><path d="M0 0H34L26 24L38 40L22 60L30 78L0 100Z"/></clipPath><clipPath id="${u("rc")}"><path d="M100 0H62L74 26L58 44L76 64L66 82L100 104Z"/></clipPath>`);
    s += `<path d="M34 0L26 24L38 40L22 60L30 78" fill="none" stroke="#8ab4ec" stroke-width=".5" opacity=".5"/><path d="M62 0L74 26L58 44L76 64L66 82" fill="none" stroke="#8ab4ec" stroke-width=".5" opacity=".4"/>`;
    s += `<path d="M30 0H70L58 110H42Z" fill="url(#${u("beam")})" opacity=".5"/>`;
    s += mist(u("m1"), 36, 26, "#8ab0e0", 0.2) + mist(u("m2"), 62, 22, "#7aa0d8", 0.25);
    s += spikes(41, 6, 28, 72, 0, 8, 22, 1, "#050b18", "#2a4a7c", "#7ea4d8");
    // the ledge
    s += `<path d="M10 72C30 70 70 71 92 70L100 78L100 110H0V80Z" fill="url(#${u("led")})"/>`;
    s += `<path d="M10 72C30 70 70 71 92 70" fill="none" stroke="#9cc0f0" stroke-width=".6" opacity=".6"/>`;
    s += cracks(33, 8, 6, 74, 96, 100, "#000", 0.7);
    // Gollum squatting, front view: far legs, torso, head, arms, ring
    const dk = { ...pal, mid: "#3f545b" };
    let g = limb({ p: [[53, 66], [72, 56], [64, 71]], w: [4.6, 1.8], hand: { ang: 0, len: 5, curl: 0.3, thumb: 0, n: 4, spread: 16 } }, pal, lt);
    g += limb({ p: [[47, 66], [28, 56], [36, 71]], w: [4.6, 1.8], hand: { ang: 180, len: 5, curl: 0.3, thumb: 0, n: 4, spread: 16 } }, pal, lt);
    g += cloth(50, 65, 0, 1.1);
    g += `<path d="M50 44V37" stroke="${pal.line}" stroke-width="4.2" stroke-linecap="round"/><path d="M50 44V37" stroke="${pal.dark}" stroke-width="3.7" stroke-linecap="round"/><path d="M49 43V38" stroke="${pal.mid}" stroke-width="1.6" stroke-linecap="round"/>`;
    g += chest(u("ch"), 50, 42, 11, 24, pal, lt);
    g += limb({ p: [[44.5, 44.5], [36, 55], [44, 66]], w: [3.6, 1.3] }, pal, lt);
    g += limb({ p: [[55.5, 44.5], [64, 55], [56, 66]], w: [3.6, 1.3] }, pal, lt);
    g += face(u("f"), 50, 31.5, 1.25, { pal, lt: [0, 0.6], rot: 3, mood: "gol", look: [0, 1], eye: "#e2f6ec", halo: 1.5 });
    s += g;
    s += glow(u("g3"), 50, 68, 22, "#ffbe60", 0.42);
    s += hand([44, 66], -10, { pal: { ...pal, hi: "#ffe4a0" }, lt, s: 1.1, curl: 1.0, bend: -1, thumb: 1, spread: 14, len: 5.2 });
    s += ring(u("r"), 50, 69.5, 3.3, { rot: 0, t: 0.55, glowR: 5, spark: false });
    s += hand([56, 66], 190, { pal: { ...pal, hi: "#ffe4a0" }, lt, s: 1.1, curl: 1.0, bend: 1, thumb: -1, spread: 14, len: 5.2 });
    s += spec(5, 16, 20, 5, 85, 70, "#a8ccff", 0.5);
    return finish(s, { vig: 0.9 });
  },
  // river 1: paddling a drifting log down the Anduin at golden hour, eyes fixed on the far Ring-glint
  "gollum-river-1": () => {
    const u = ids("gollum-river-1"), pal = { ...SK.teal }, lt = [-0.75, -0.1];
    let s = defs(lin(u("sky"), [[0, "#1f5468"], [0.45, "#6aa08c"], [0.78, "#f2c46c"], [1, "#ffe9b0"]]), lin(u("wat"), [[0, "#e8b862"], [0.18, "#6a9a8a"], [0.5, "#1f5a62"], [1, "#0a2c38"]]), lin(u("log"), [[0, "#8a6a3c"], [0.5, "#5a4024"], [1, "#2a1c10"]]));
    s += `<rect width="100" height="60" fill="url(#${u("sky")})"/>`;
    s += glow(u("sun"), 24, 54, 46, "#ffe9a8", 0.95) + `<circle cx="24" cy="54" r="5" fill="#fffbe6"/>`;
    s += streaks(u("c1"), 4, 24, 5, "#ffe0a8", 0.45) + streaks(u("c2"), 9, 38, 4, "#f6b27a", 0.4);
    s += ridge(3, 52, 7, "#5d9a96", { n: 5, bottom: 60 }) + mist(u("m0"), 48, 12, "#ffe7b0", 0.35);
    s += ridge(8, 56, 5, "#2f6f6a", { n: 5, bottom: 60, rim: "#f6d38a" }) + pines(12, 58, 15, 4, 10, "#1b4a4a", "#8fd0b0");
    s += `<rect y="58" width="100" height="52" fill="url(#${u("wat")})"/>`;
    s += glitter(24, 59, 100, 5) + waves(2, 22, 60, 108, ["#fff2c0", "#0a2c38", "#7fd0c0"], 0.6);
    s += ring(u("r"), 82, 49, 2.6, { rot: -10, glowR: 6.5, spark: false }) + `<path d="M82 52V84" stroke="#ffd47a" stroke-width="1.4" opacity=".35"/>`;
    s += P("M0 60C20 58 40 61 100 59V63H0Z", "#143c40", 'opacity=".7"');
    // the log
    const log = "M16 66C22 62 68 62 82 65C88 67 88 72 82 73.5C68 76 24 75 16 71.5C12 69.5 12 67.5 16 66Z";
    let g = limb({ p: [[34, 64], [27, 69], [21, 72]], w: [3.6, 1.4], hand: { ang: 190, len: 4.6, curl: 0.5, thumb: 0 } }, { ...pal, mid: "#4a6256" }, lt);
    g += limb({ p: [[54, 62], [57, 69], [58, 76]], w: [3.4, 1.3], hand: { ang: 95, len: 5.4, curl: 0.4, spread: 15 } }, { ...pal, mid: "#4a6256" }, lt);
    g += cloth(34, 63, 75, 0.9) + chestSide(u("cs"), 56, 60, 83, 8, 24, 1, pal, lt);
    g += `<path d="M57 60Q60 58 61 56" stroke="${pal.line}" stroke-width="3.8" fill="none" stroke-linecap="round"/><path d="M57 60Q60 58 61 56" stroke="${pal.dark}" stroke-width="3.3" fill="none" stroke-linecap="round"/>`;
    g += face(u("f"), 63, 52, 1.2, { pal, lt, rot: -14, mood: "sly", look: [1, 0.2], sx: 0.86, eye: "#f4f8c8", halo: 1.2 });
    g += limb({ p: [[53, 62], [49, 69], [53, 76]], w: [3.6, 1.3], hand: { ang: 100, len: 5.4, curl: 0.5, spread: 16, thumb: -1 } }, pal, lt);
    s += `<g transform="translate(-9 -14) scale(1.18)"><defs><g id="${u("fg")}">${g}</g></defs>`;
    s += refl(P(log, "#2a1c10"), 69, 0.4) + `<g opacity=".5" transform="translate(0 2) ">${refl(`<use href="#${u("fg")}"/>`, 70, 0.28)}</g>`;
    s += P(log, `url(#${u("log")})`, 'stroke="#1a1008" stroke-width=".4"');
    s += `<path d="M18 66C28 63.5 66 63 80 65.5" fill="none" stroke="#f6d38a" stroke-width=".7" opacity=".65"/>`;
    for (let i = 0; i < 9; i++) s += `<path d="M${22 + i * 6.4} ${65.5 + (i % 3) * 1.4}q1.5 2 .6 4.6" fill="none" stroke="#1a1008" stroke-width=".35" opacity=".5"/>`;
    s += `<ellipse cx="83" cy="69" rx="2.2" ry="4" fill="#8a6a3c" stroke="#1a1008" stroke-width=".3"/><ellipse cx="83" cy="69" rx="1.2" ry="2.4" fill="none" stroke="#3a2812" stroke-width=".3"/>`;
    s += `<use href="#${u("fg")}"/>`;
    s += waterOver(u("w1"), 71.5, "#2c6a70", "#0b3038", 0.8, 8, 92, 110);
    s += ripples(58, 77, 3, 3, "#d8fff0", 0.8, 0.22) + ripples(54, 77, 3, 3, "#d8fff0", 0.7, 0.22) + ripples(21, 73, 3, 4, "#d8fff0", 0.6, 0.22);
    s += `<path d="M12 74Q4 78 0 84M90 74Q96 78 100 84" fill="none" stroke="#e8fff0" stroke-width=".4" opacity=".5"/></g>`;
    s += reeds(21, 28, 0, 26, 108, 10, 34, ["#0b2e2e", "#123f3c"], 5, 0.18) + reeds(23, 23, 76, 100, 108, 8, 30, ["#0b2e2e", "#16463f"], -5, 0.15);
    s += spec(4, 22, 0, 40, 100, 100, "#fff3c0", 0.6);
    return finish(s, { vig: 0.75 });
  },
  // river 2: only the eyes above the water, the Ring's golden path leading to them
  "gollum-river-2": () => {
    const u = ids("gollum-river-2"), pal = { ...SK.teal, rim: "#ffd48a" }, lt = [0.2, -0.6];
    const WL = 64;
    let s = defs(lin(u("sky"), [[0, "#1d4a5e"], [0.5, "#78a890"], [1, "#f5c878"]]), lin(u("wat"), [[0, "#d8a85c"], [0.12, "#5c8e84"], [0.5, "#163e48"], [1, "#071e28"]]), `<clipPath id="${u("up")}"><rect width="100" height="${WL}"/></clipPath><clipPath id="${u("dn")}"><rect y="${WL}" width="100" height="50"/></clipPath>`);
    s += `<rect width="100" height="${WL}" fill="url(#${u("sky")})"/>`;
    s += glow(u("sun"), 78, 36, 40, "#ffe6a0", 0.8) + streaks(u("c1"), 6, 16, 6, "#ffe0a8", 0.4);
    s += ridge(13, 40, 7, "#4f8a88", { n: 5, bottom: WL }) + mist(u("m0"), 34, 14, "#ffe3a8", 0.35) + ridge(14, 47, 5, "#27605f", { n: 5, bottom: WL, rim: "#f6d38a" }) + pines(19, 50, 13, 4, 11, "#143c3e", "#7fc0a0", 40, 100);
    s += ring(u("r"), 80, 44, 3, { rot: -12, glowR: 6, spark: false });
    s += `<rect y="${WL - 8}" width="100" height="${110 - WL + 8}" fill="url(#${u("wat")})" opacity="0"/><rect y="${WL - 14}" width="100" height="${110 - WL + 14}" fill="url(#${u("wat")})"/>`;
    s += `<rect y="${WL - 14}" width="100" height="14" fill="url(#${u("wat")})"/>`;
    s += glitter(80, 54, 108, 4) + waves(3, 18, 58, 108, ["#fff2c0", "#072028", "#8fd8c8"], 0.55);
    // the head: above the surface sharp, below it dim and bent
    const head = (op) => face(u("f"), 46, 59, 2.35, { pal, lt, rot: -3, mood: "gol", look: [1, -0.1], eye: "#f6fad0", halo: 1.2, mouth: false }).replace(/<ellipse cx="[^"]*" cy="[^"]*" rx="[^"]*" ry="[^"]*" transform/g, (m) => m);
    s += `<g clip-path="url(#${u("dn")})" opacity=".42"><g transform="translate(0 ${WL * 2 + 3}) scale(1 -1)">${head()}</g><rect y="${WL}" width="100" height="50" fill="#0b3a3c" opacity=".55"/></g>`;
    s += `<g clip-path="url(#${u("up")})">${head()}</g>`;
    s += `<g clip-path="url(#${u("up")})">${ring(u("rr"), 55.4, 56.2, 0.8, { script: false, spark: false, gl: 0, glowR: 1 })}</g>`;
    s += `<path d="M20 ${WL}Q30 ${WL + 1.4} 46 ${WL + 0.6}T74 ${WL}" fill="none" stroke="#e8fff0" stroke-width=".5" opacity=".7"/>` + ripples(46, WL + 1.2, 5, 11, "#e8fff0", 0.8, 0.14) + ripples(46, WL + 2, 2, 20, "#9fd8c8", 0.5, 0.1);
    s += `<path d="M30 ${WL + 0.5}Q46 ${WL - 0.8} 62 ${WL + 0.5}" fill="none" stroke="#fff3c0" stroke-width=".4" opacity=".6"/>`;
    s += reeds(31, 32, 0, 22, 112, 22, 64, ["#082a2a", "#0f3a38"], 6, 0.2) + reeds(33, 28, 80, 100, 112, 20, 58, ["#082a2a", "#12423c"], -6, 0.2);
    s += `<path d="M10 92Q50 86 92 92V110H10Z" fill="#071e24" opacity=".6"/>`;
    s += spec(6, 24, 0, 10, 100, 100, "#fff0b0", 0.6);
    return finish(s, { vig: 0.85 });
  },
  // river 3: clinging to the mud bank at dusk, reeds all round, the Ring's glow above the bank
  "gollum-river-3": () => {
    const u = ids("gollum-river-3"), pal = { ...SK.teal, rim: "#ffc070", hi: "#e6dca8" }, lt = [0.7, -0.5];
    let s = defs(lin(u("sky"), [[0, "#241f4e"], [0.4, "#7a4a78"], [0.75, "#e08a58"], [1, "#ffd38a"]]), lin(u("wat"), [[0, "#6a5a78"], [0.3, "#2a4a5c"], [1, "#0a1c2c"]]), lin(u("bank"), [[0, "#4a3622"], [0.6, "#2a1e14"], [1, "#120c08"]], 0, 0, 1, 0));
    s += `<rect width="100" height="110" fill="url(#${u("sky")})"/>` + stars(5, 22, 28) + streaks(u("c1"), 3, 20, 6, "#f4b0a8", 0.4);
    s += glow(u("g"), 84, 30, 40, "#ffcf8a", 0.65);
    s += ridge(2, 50, 8, "#3a3868", { n: 5, bottom: 80 }) + mist(u("m0"), 44, 14, "#f0b890", 0.28) + pines(8, 54, 12, 5, 12, "#241f40", "#6a5a98", 0, 55);
    s += `<rect y="62" width="100" height="48" fill="url(#${u("wat")})"/>` + glitter(84, 64, 108, 3, "#ffc888") + waves(7, 16, 64, 108, ["#ffe0b0", "#0a1c2c", "#a89ac8"], 0.5);
    // the bank on the right with roots
    const bank = "M58 110C60 90 56 74 62 62C66 50 74 44 84 44C92 43 98 46 100 48V110Z";
    s += P(bank, `url(#${u("bank")})`) + `<path d="${bank}" fill="none" stroke="#ffc070" stroke-width=".6" opacity=".5"/>`;
    s += facets(41, 56, 44, 44, 66, 7, 11, [["#000", 0.3], ["#4a3622", 0.25], ["#9a7240", 0.18]], [-0.7, -0.4]).replace(/<path /g, `<path clip-path="url(#${u("bc")})" `) + defs(`<clipPath id="${u("bc")}"><path d="${bank}"/></clipPath>`);
    for (let i = 0; i < 6; i++) s += `<path d="M${64 + i * 5} 46Q${62 + i * 4} ${56 + i * 2} ${58 + i * 5} ${70 + i * 3}" fill="none" stroke="#1a120a" stroke-width="${f1(0.5 + (i % 3) * 0.3)}" opacity=".7"/>`;
    s += ring(u("r"), 83, 38, 3.4, { rot: -14, glowR: 6, spark: false });
    // Gollum in the water, hands in the roots
    let g = limb({ p: [[44, 66], [52, 58], [63, 52]], w: [3.4, 1.3], hand: { ang: -40, len: 5.2, curl: 1.0, bend: -1, spread: 14, thumb: -1, full: true } }, { ...pal, mid: "#566e60" }, lt);
    g += chest(u("ch"), 50, 62, 12, 30, pal, lt);
    g += limb({ p: [[55, 64], [63, 60], [66, 48]], w: [3.6, 1.3], hand: { ang: -75, len: 5.6, curl: 1.1, bend: -1, spread: 13, thumb: 1, full: true } }, pal, lt);
    g += `<path d="M50 63V55" stroke="${pal.line}" stroke-width="4.2" stroke-linecap="round"/><path d="M50 63V55" stroke="${pal.dark}" stroke-width="3.7" stroke-linecap="round"/>`;
    g += face(u("f"), 51, 48, 1.4, { pal, lt, rot: 9, mood: "sly", look: [1, -0.5], sx: 0.92, eye: "#f4f4c8", halo: 1.4 });
    s += g;
    s += waterOver(u("w1"), 80, "#3a566c", "#0a1c2c", 0.85, 0, 100, 110) + ripples(50, 81, 4, 8, "#ffe0b0", 0.7, 0.14);
    s += reeds(51, 25, 0, 40, 112, 18, 62, ["#10122a", "#1c2040"], 5, 0.22) + reeds(53, 18, 62, 100, 112, 8, 40, ["#12122c", "#1e2240"], -5, 0.2);
    s += spec(7, 20, 0, 20, 100, 100, "#ffd8a0", 0.5);
    return finish(s, { vig: 0.9 });
  },
  // river 4: fishing from a flat rock at twilight, a silver fish leaping from his grasp
  "gollum-river-4": () => {
    const u = ids("gollum-river-4"), pal = { ...SK.teal, rim: "#ffcf80", mid: "#6d8a84", hi: "#cfe0c8" }, lt = [0.5, -0.5];
    let s = defs(lin(u("sky"), [[0, "#0b1e3c"], [0.45, "#1f5a6e"], [0.8, "#c8a070"], [1, "#f4c882"]]), lin(u("wat"), [[0, "#d09860"], [0.15, "#285a6a"], [0.6, "#0d2e40"], [1, "#05141f"]]), lin(u("rock"), [[0, "#4a5a60"], [0.2, "#2a363c"], [1, "#0a1014"]]));
    s += `<rect width="100" height="62" fill="url(#${u("sky")})"/>` + stars(9, 26, 28);
    s += glow(u("hz"), 78, 56, 44, "#ffcf88", 0.7) + streaks(u("c1"), 5, 42, 4, "#f0b890", 0.4);
    s += ridge(21, 54, 6, "#2c5a68", { n: 5, bottom: 62 }) + mist(u("m0"), 46, 14, "#f0c898", 0.3) + ridge(23, 58, 4, "#173c48", { n: 5, bottom: 62 }) + pines(25, 60, 18, 4, 10, "#0e2a34", "#5a98a0");
    s += `<rect y="60" width="100" height="50" fill="url(#${u("wat")})"/>`;
    s += glitter(80, 61, 108, 5, "#ffd89a") + waves(11, 20, 62, 108, ["#ffe6b8", "#05141f", "#6fb8c0"], 0.5);
    s += ring(u("r"), 82, 55, 2.6, { rot: -14, glowR: 6, spark: false }) + `<path d="M82 58V90" stroke="#ffd47a" stroke-width="1.2" opacity=".3"/>`;
    // flat rock, left, Gollum crouching on it and striking at the water
    const rock = "M0 67C14 65 34 65 44 69C48 76 44 92 50 110H0Z";
    let g = limb({ p: [[22, 61], [28, 55], [23, 66]], w: [3.6, 1.5], hand: { ang: 0, len: 4.4, curl: 0.4, thumb: 0 } }, { ...pal, mid: "#4a6258" }, lt);
    g += limb({ p: [[33, 52], [36, 62], [40, 68]], w: [3, 1.3], hand: { ang: 80, len: 5.2, curl: 0.6 } }, { ...pal, mid: "#4a6258" }, lt);
    g += cloth(22, 61, -12, 0.9) + chestSide(u("cs"), 36, 49, 60, 8, 22, 1, pal, lt);
    g += limb({ p: [[22, 61], [36, 55], [33, 66]], w: [4.6, 1.7], hand: { ang: 10, len: 5.4, curl: 0.3, thumb: 0 } }, pal, lt);
    g += `<path d="M36 50Q40 48 42 45" stroke="${pal.line}" stroke-width="3.8" fill="none" stroke-linecap="round"/><path d="M36 50Q40 48 42 45" stroke="${pal.dark}" stroke-width="3.3" fill="none" stroke-linecap="round"/>`;
    g += face(u("f"), 44, 44, 1.2, { pal, lt, rot: 20, mood: "gol", look: [0.6, 1], sx: 0.88, eye: "#e8f6d8", halo: 1.2 });
    g += limb({ p: [[40, 50], [49, 57], [56, 66]], w: [3.4, 1.3], hand: { ang: 70, len: 5.8, curl: 0.7, spread: 16, thumb: 1 } }, pal, lt);
    s += P(rock, `url(#${u("rock")})`) + `<path d="M0 67C14 65 34 65 44 69" fill="none" stroke="#ffcf88" stroke-width=".6" opacity=".5"/>`;
    s += facets(3, 0, 66, 50, 44, 5, 5, [["#000", 0.5], ["#2a363c", 0.3], ["#6a7c80", 0.2]], [0.7, -0.5]).replace(/<path /g, `<path clip-path="url(#${u("rk")})" `) + defs(`<clipPath id="${u("rk")}"><path d="${rock}"/></clipPath>`);
    s += g;
    s += `<g transform="translate(64 62) rotate(-35)"><path d="M0 0C3-5 10-6 15-2C11 1 5 3 0 0Z" fill="#c8dce0" stroke="#41565c" stroke-width=".3"/><path d="M1 -1C4-3 9-4 13-2" fill="none" stroke="#fff" stroke-width=".5" opacity=".7"/><path d="M-1 0L-4-3L-4 3Z" fill="#9ab4b8"/><circle cx="12" cy="-1.6" r=".5" fill="#141c20"/></g>`;
    s += waterOver(u("w1"), 72, "#285a6a", "#05141f", 0.55, 44, 100, 110) + ripples(60, 74, 4, 4, "#e8fff0", 0.8, 0.2);
    for (let i = 0; i < 14; i++) s += C(56 + (i * 11) % 14, 60 + ((i * 7) % 12), 0.4, "#e8fff0", 'opacity=".8"');
    s += reeds(61, 21, 0, 10, 112, 16, 40, ["#071a22", "#0e2c34"], 5, 0.2) + reeds(63, 21, 78, 100, 112, 12, 40, ["#071a22", "#0e2c34"], -5, 0.2);
    s += spec(2, 18, 0, 20, 100, 100, "#ffe6b0", 0.5);
    return finish(s, { vig: 0.9 });
  },
  // river 5: stalking along the misty shore, a dark shape against the low sun
  "gollum-river-5": () => {
    const u = ids("gollum-river-5"), pal = { ...SK.teal, dark: "#141e1c", mid: "#46605a", hi: "#b8c8a0", rim: "#ffdc90" }, lt = [-0.8, 0.0];
    let s = defs(lin(u("sky"), [[0, "#3a6a74"], [0.45, "#b8c8a8"], [0.75, "#f8d78a"], [1, "#fff0c0"]]), lin(u("wat"), [[0, "#f4d890"], [0.2, "#8ab8a0"], [1, "#183a40"]]), lin(u("sand"), [[0, "#6a5a3a"], [0.4, "#3a3624"], [1, "#12140e"]]));
    s += `<rect width="100" height="64" fill="url(#${u("sky")})"/>` + glow(u("sun"), 30, 52, 52, "#fff2c0", 1) + `<circle cx="30" cy="52" r="6" fill="#fffdf0"/>` + rays(30, 52, 14, "#fff2c0", 0.07, 90, 0.4);
    s += ridge(31, 50, 6, "#8fb8a0", { n: 5, bottom: 64 }) + mist(u("m0"), 44, 18, "#fff2c8", 0.6) + ridge(33, 56, 4, "#5a8a80", { n: 5, bottom: 64 }) + pines(35, 58, 14, 4, 11, "#3a6a64", "#b8d8a8", 36, 100);
    s += mist(u("m1"), 50, 14, "#fff4d0", 0.6);
    s += ring(u("r"), 84, 54, 2.4, { rot: -12, glowR: 6, spark: false });
    s += `<rect y="62" width="100" height="48" fill="url(#${u("wat")})"/>` + glitter(30, 63, 90, 6, "#fff0b8") + waves(14, 16, 64, 90, ["#fffbe0", "#183a40", "#9fd8c8"], 0.5);
    s += mist(u("m2"), 60, 12, "#fff0c8", 0.5);
    // the shore strip
    s += `<path d="M0 86C20 83 50 85 100 82V110H0Z" fill="url(#${u("sand")})"/><path d="M0 86C20 83 50 85 100 82" fill="none" stroke="#ffe8a8" stroke-width=".8" opacity=".6"/>`;
    s += facets(18, 0, 82, 100, 28, 12, 3, [["#000", 0.4], ["#3a3624", 0.3], ["#8a7a4a", 0.2]], [-0.7, -0.3]).replace(/<path /g, `<path clip-path="url(#${u("sc")})" `) + defs(`<clipPath id="${u("sc")}"><path d="M0 86C20 83 50 85 100 82V110H0Z"/></clipPath>`);
    // Gollum on all fours, facing left, backlit
    let g = limb({ p: [[66, 77], [73, 78], [69, 88]], w: [3.8, 1.5], hand: { ang: 170, len: 5, curl: 0.5, thumb: 0, bend: 1 } }, { ...pal, mid: "#2e403c" }, lt);
    g += limb({ p: [[47, 78], [43, 85], [37, 90]], w: [3.4, 1.3], hand: { ang: 160, len: 5.6, curl: 0.5, thumb: 1, bend: 1 } }, { ...pal, mid: "#2e403c" }, lt);
    g += cloth(67, 76, 60, 0.9) + chestSide(u("cs"), 46, 76, -90, 9, 26, -1, pal, lt);
    g += limb({ p: [[67, 77], [77, 81], [72, 92]], w: [4.4, 1.7], hand: { ang: 175, len: 5.4, curl: 0.4, thumb: 0, bend: 1 } }, pal, lt);
    g += limb({ p: [[47, 78], [52, 86], [47, 92]], w: [3.6, 1.3], hand: { ang: 150, len: 5.8, curl: 0.6, thumb: 1, bend: 1 } }, pal, lt);
    g += `<path d="M46 76Q42 77 39 79" stroke="${pal.line}" stroke-width="3.8" fill="none" stroke-linecap="round"/><path d="M46 76Q42 77 39 79" stroke="${pal.dark}" stroke-width="3.3" fill="none" stroke-linecap="round"/>`;
    g += face(u("f"), 35, 81, 1.2, { pal, lt, rot: -24, mood: "gol", look: [-1, 0.1], sx: 0.9, eye: "#fff6c0", halo: 1.4 });
    s += `<g transform="translate(-17 -30) scale(1.3)">${g}</g>`;
    s += mist(u("m3"), 78, 18, "#fff0c8", 0.28);
    s += reeds(41, 19, 0, 18, 112, 14, 46, ["#16201a", "#243024"], 5, 0.2) + reeds(43, 21, 84, 100, 112, 14, 48, ["#16201a", "#263224"], -5, 0.2);
    s += spec(8, 26, 0, 10, 100, 100, "#fff8d0", 0.6);
    return finish(s, { vig: 0.7 });
  },
  // close 1: the face fills the frame, enormous eyes drinking the Ring's light
  "gollum-close-1": () => {
    const u = ids("gollum-close-1"), pal = { ...SK.warm, dark: "#1a1e1c", mid: "#6a7866", hi: "#f2dca0", rim: "#ffd070", eyeEdge: "#a0c0a0" }, lt = [0.5, 0.7];
    let s = defs(rad(u("bg"), [[0, "#5a3a14"], [0.5, "#1c1408"], [1, "#05060a"]], 0.72, 0.8, 0.9), rad(u("wm"), [[0, "#ffc860", 0.5], [0.5, "#ff9a30", 0.16], [1, "#ff8a20", 0]], 0.5, 0.5, 0.5));
    s += `<rect width="100" height="110" fill="url(#${u("bg")})"/>` + rays(74, 84, 12, "#ffd890", 0.06, 120, 0.4);
    s += face(u("f"), 46, 46, 5.6, { pal, lt, rot: -5, mood: "sme", look: [0.8, 0.9], eye: "#fbf6c8", halo: 1.1, detail: 1, pupil: 0.8 });
    s += `<circle cx="74" cy="86" r="62" fill="url(#${u("wm")})"/>`;
    s += ring(u("r"), 76, 82, 7.5, { rot: -14, glowR: 3.6, gl: 0.95 });
    s += spec(3, 26, 0, 0, 100, 100, "#ffe0a0", 0.5);
    return finish(s, { vig: 1 });
  },
  // close 2: long fingers closing round the Ring, "my precious", the face a pair of eyes in the dark above
  "gollum-close-2": () => {
    const u = ids("gollum-close-2"), pal = { ...SK.warm, dark: "#1a1c1a", mid: "#78856c", hi: "#fff0b0", rim: "#ffd878", eyeEdge: "#b0c8a0" }, lt = [0, -0.8];
    let s = defs(rad(u("bg"), [[0, "#6a4414"], [0.45, "#241808"], [1, "#04050a"]], 0.5, 0.55, 0.8), rad(u("wm"), [[0, "#fff0b0", 0.7], [0.4, "#ffc050", 0.25], [1, "#ff9020", 0]]));
    s += `<rect width="100" height="110" fill="url(#${u("bg")})"/>` + rays(50, 58, 16, "#ffd890", 0.07, 110, 0.4);
    s += face(u("f"), 50, 21, 2.5, { pal: { ...pal, hi: "#c8c090" }, lt: [0, 0.8], rot: 0, mood: "awe", look: [0, 1], eye: "#fff6c8", halo: 1.4, detail: 1, pupil: 0.6 });
    s += `<circle cx="50" cy="58" r="50" fill="url(#${u("wm")})"/>`;
    s += ring(u("r"), 50, 58, 11.5, { rot: -8, t: 0.64, glowR: 2.4, gl: 1 });
    s += hand([14, 104], -68, { pal, lt: [0.5, -0.7], s: 7, curl: 0.5, bend: 1, spread: 11, thumb: -1, full: true, len: 5 });
    s += hand([86, 104], -112, { pal, lt: [-0.5, -0.7], s: 7, curl: 0.5, bend: -1, spread: 11, thumb: 1, full: true, len: 5 });
    s += spec(8, 22, 10, 30, 90, 100, "#ffe8a8", 0.7);
    return finish(s, { vig: 1 });
  },
  // close 3: a hand reaching out of the darkness toward the Ring, eyes gleaming in the black
  "gollum-close-3": () => {
    const u = ids("gollum-close-3"), pal = { ...SK.warm, dark: "#120f0c", mid: "#6c7864", hi: "#ffe6a0", rim: "#ffcf68", eyeEdge: "#a0b890" }, lt = [0.8, -0.4];
    let s = defs(rad(u("bg"), [[0, "#4a3010"], [0.5, "#120d08"], [1, "#030408"]], 0.78, 0.36, 0.95), rad(u("wm"), [[0, "#ffe6a0", 0.6], [0.5, "#ffa83a", 0.2], [1, "#ff8a20", 0]]));
    s += `<rect width="100" height="110" fill="url(#${u("bg")})"/>` + rays(78, 36, 14, "#ffd890", 0.07, 120, 0.4);
    s += facets(14, 0, 0, 100, 110, 6, 7, [["#000", 0.5], ["#1a1208", 0.4], ["#4a3418", 0.2]], [0.8, -0.3]).replace(/<path /g, 'opacity-x="1" <path ').replace(/opacity-x="1" /g, "");
    s += `<rect width="100" height="110" fill="#05060a" opacity=".55"/>`;
    // eyes in the dark
    s += [[22, 31], [32, 29]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="3.4" fill="#d8f4e6"/><ellipse cx="${x + 1}" cy="${y + 0.2}" rx=".7" ry="1.6" fill="#050808"/><path d="M${x - 4} ${y - 3}L${x + 4} ${y - 1.6}" stroke="#050808" stroke-width="1.6" opacity=".85"/>`).join("");
    s += `<circle cx="78" cy="36" r="56" fill="url(#${u("wm")})"/>`;
    s += limb({ p: [[-8, 112], [10, 100], [28, 82], [42, 66]], w: [16, 11, 7.6, 5.2] }, pal, lt);
    s += hand([42, 66], -34, { pal, lt, s: 5, curl: 0.3, bend: 1, spread: 17, thumb: -1, full: true, len: 5.2 });
    s += ring(u("r"), 78, 36, 7.5, { rot: -16, glowR: 3.8 });
    s += spec(9, 24, 20, 10, 100, 100, "#ffe0a0", 0.6);
    return finish(s, { vig: 1 });
  },
  // close 4: Sméagol and Gollum in one face, one half warm and wet-eyed, the other cold and snarling
  "gollum-close-4": () => {
    const u = ids("gollum-close-4");
    const warm = { ...SK.warm, dark: "#2c241a", mid: "#9a8a68", hi: "#ffe8b0", rim: "#ffc860" }, cold = { ...SK.cold, dark: "#0f1a22", mid: "#52707a", hi: "#aac8d0", rim: "#9cc0ff" };
    let s = defs(lin(u("lw"), [[0, "#2a1a08"], [1, "#a86a20"]], 0, 0, 1, 0.4), lin(u("rc"), [[0, "#4a6aa0"], [1, "#050914"]], 0, 0, 1, 0.8), `<clipPath id="${u("L")}"><path d="M0 0H50.4L49.4 22L51 46L49.6 70L50.6 110H0Z"/></clipPath><clipPath id="${u("R")}"><path d="M100 0H50.4L49.4 22L51 46L49.6 70L50.6 110H100Z"/></clipPath>`);
    s += `<rect width="50" height="110" fill="url(#${u("lw")})"/><rect x="50" width="50" height="110" fill="url(#${u("rc")})"/>`;
    s += glow(u("gw"), 8, 70, 40, "#ffb040", 0.5) + glow(u("gc"), 96, 8, 40, "#a8c8ff", 0.4);
    s += `<g clip-path="url(#${u("L")})">${face(u("fl"), 50, 44, 5, { pal: warm, lt: [-0.7, 0.3], rot: 0, mood: "sme", look: [0.2, 0.8], eye: "#fff2c8", halo: 1, detail: 1, tear: 1, pupil: 1 })}</g>`;
    s += `<g clip-path="url(#${u("R")})">${face(u("fr"), 50, 44, 5, { pal: cold, lt: [0.7, -0.4], rot: 0, mood: "gol", look: [0.2, 0.8], eye: "#d8f4ee", halo: 1, detail: 1, pupil: 0.8 })}</g>`;
    s += `<path d="M50.4 0L49.4 22L51 46L49.6 70L50.6 110" fill="none" stroke="#fff" stroke-width=".35" opacity=".35"/>`;
    s += ring(u("r"), 50, 86, 6.2, { rot: -6, t: 0.6, glowR: 4, gl: 1 });
    s += spec(2, 24, 0, 0, 100, 100, "#ffe8b0", 0.5);
    return finish(s, { vig: 0.9 });
  },
  // close 5: in profile, nose to nose with the Ring; its glow gilds the wet face and shines in his eye
  "gollum-close-5": () => {
    const u = ids("gollum-close-5"), pal = { ...SK.warm, dark: "#161a18", mid: "#6e7c66", hi: "#ffe8a8", rim: "#ffd070", eyeEdge: "#a8c8a0" }, lt = [0.9, 0.05];
    let s = defs(rad(u("bg"), [[0, "#6a4414"], [0.45, "#1c1408"], [1, "#03040a"]], 0.85, 0.4, 0.95), rad(u("wm"), [[0, "#fff0b0", 0.7], [0.4, "#ffb040", 0.25], [1, "#ff8a20", 0]]));
    s += `<rect width="100" height="110" fill="url(#${u("bg")})"/>` + rays(88, 40, 16, "#ffd890", 0.08, 120, 0.4);
    s += profile(u("f"), 38, 44, 4.8, { pal, lt, rot: 2, mood: "sme", look: [1, 0.1], eye: "#fff6c8", halo: 1.1, detail: 1, neck: 1, open: 1, pupil: 0.85 });
    s += ring(u("rr"), 63.6, 36.8, 0.85, { script: false, spark: false, gl: 0, glowR: 1 });
    s += `<circle cx="86" cy="40" r="60" fill="url(#${u("wm")})"/>`;
    s += ring(u("r"), 89, 42, 8.5, { rot: -78, t: 0.5, glowR: 3.2, gl: 1 });
    s += spec(5, 24, 30, 0, 100, 100, "#ffe0a0", 0.6);
    return finish(s, { vig: 1 });
  },
  // @@scenes
};
void [f, ids, glow, mist, finish, stars, embers, R, L, mix];
