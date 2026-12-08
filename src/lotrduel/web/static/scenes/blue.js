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
  cold: { dark: "#141f26", mid: "#587068", hi: "#b2cabc", rim: "#a8c8ff", line: "#0b1216", eyeEdge: "#8aa8a0" },
  teal: { dark: "#1c2a26", mid: "#71887a", hi: "#e2e4b0", rim: "#ffd48a", line: "#0e1713", eyeEdge: "#a8b890" },
  warm: { dark: "#38302a", mid: "#a29a7e", hi: "#ffe8b4", rim: "#ffc860", line: "#1a120b", eyeEdge: "#d8c080" },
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
    const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
    return { x: q[0], y: q[1], dx: dx / m, dy: dy / m, w: wAt(q[2]) };
  });
}
// A tapered, shaded tube: skin base, a shadow strip on the side away from the light, a highlight strip, a rim light, sinew lines.
function tube(p, ws, pal, lt, o = {}) {
  const { per = 3, rim = true, shade = 0.55, sin = 0 } = o;
  const s = samp(p, ws, per);
  const side = (k, off) => {
    const A = [], B = [];
    for (const q of s) {
      const nx = -q.dy, ny = q.dx, c = nx * lt[0] + ny * lt[1];
      const cx = q.x + nx * c * off * q.w, cy = q.y + ny * c * off * q.w, h = (q.w * k) / 2;
      A.push([cx + nx * h, cy + ny * h]);
      B.push([cx - nx * h, cy - ny * h]);
    }
    return [A, B];
  };
  const poly = ([A, B]) => `M${pts(A)}L${pts(B.slice().reverse())}Z`;
  const base = side(1, 0);
  let out = PS(poly(base), pal.mid, pal.line, 0.22, 'stroke-opacity=".6"');
  out += P(poly(side(0.56, -0.26)), pal.dark, `opacity="${shade}"`);
  out += P(poly(side(0.22, 0.3)), pal.hi, 'opacity=".38"');
  if (sin) {
    const a = Math.floor(s.length * 0.22), b = Math.ceil(s.length * 0.86);
    for (const sg of [-0.2, 0.18]) {
      let d = "";
      for (let i = a; i < b; i++) { const q = s[i]; d += `${i === a ? "M" : "L"}${f1(q.x - q.dy * sg * q.w)} ${f1(q.y + q.dx * sg * q.w)}`; }
      out += `<path d="${d}" fill="none" stroke="${pal.line}" stroke-width=".22" opacity=".28"/>`;
    }
  }
  if (rim && pal.rim) {
    const q = s[s.length >> 1];
    const useA = -q.dy * lt[0] + q.dx * lt[1] > 0;
    out += `<path d="M${pts(useA ? base[0] : base[1])}" fill="none" stroke="${pal.rim}" stroke-width=".36" opacity=".55" stroke-linecap="round"/>`;
  }
  return out;
}
// a smooth skin tube: one gradient across the limb (shadow edge -> lit edge), outline and rim light; optional sinew lines
function tubeG(id, p, ws, pal, lt, o = {}) {
  const { per = 4, sin = 0, cap = 0 } = o;
  const s = samp(p, ws, per);
  const A = [], B = [];
  for (const q of s) { const nx = -q.dy, ny = q.dx, h = q.w / 2; A.push([q.x + nx * h, q.y + ny * h]); B.push([q.x - nx * h, q.y - ny * h]); }
  const a = s[0], b = s[s.length - 1], m = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  let nx = -(b.y - a.y) / m, ny = (b.x - a.x) / m;
  if (nx * lt[0] + ny * lt[1] < 0) { nx = -nx; ny = -ny; }
  const mid = s[s.length >> 1], W = Math.max(...ws) * 0.56;
  let out = defs(lin(id, [[0, pal.dark], [0.3, mix2(pal.dark, pal.mid, 0.55)], [0.62, pal.mid], [0.9, mix2(pal.mid, pal.hi, 0.5)], [1, pal.hi]], f1(mid.x - nx * W), f1(mid.y - ny * W), f1(mid.x + nx * W), f1(mid.y + ny * W), true));
  out += PS(`M${pts(A)}L${pts(B.slice().reverse())}Z`, `url(#${id})`, pal.line, 0.22, 'stroke-opacity=".55"');
  if (cap) out += `<circle cx="${f1(a.x)}" cy="${f1(a.y)}" r="${f1(a.w / 2)}" fill="url(#${id})"/>`;
  if (sin) {
    const i0 = Math.floor(s.length * 0.2), i1 = Math.ceil(s.length * 0.85);
    for (const sg of [-0.18, 0.16]) {
      let d = "";
      for (let i = i0; i < i1; i++) { const q = s[i]; d += `${i === i0 ? "M" : "L"}${f1(q.x - q.dy * sg * q.w)} ${f1(q.y + q.dx * sg * q.w)}`; }
      out += `<path d="${d}" fill="none" stroke="${pal.line}" stroke-width=".22" opacity=".34"/>`;
    }
  }
  if (pal.rim) out += `<path d="M${pts(nx * (A[0][0] - a.x) + ny * (A[0][1] - a.y) > 0 ? A : B)}" fill="none" stroke="${pal.rim}" stroke-width=".34" opacity=".5" stroke-linecap="round"/>`;
  return out;
}
const rotl = (lt, a) => {
  const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180);
  return [lt[0] * c + lt[1] * s, -lt[0] * s + lt[1] * c];
};
// a shaded rounded mass (shoulder, hip)
function blob(x, y, rx, ry, rot, pal, lt) {
  const e = (cx, cy, a, b, fill, ex = "") => `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(a)}" ry="${f1(b)}" transform="rotate(${rot} ${f1(cx)} ${f1(cy)})" fill="${fill}" ${ex}/>`;
  return e(x, y, rx, ry, pal.mid) + e(x - lt[0] * rx * 0.3, y - lt[1] * ry * 0.3, rx * 0.72, ry * 0.72, pal.dark, 'opacity=".28"');
}
// at big scales thin the ink (stroke widths) so a huge shape keeps fine lines
const ink = (g, sc) => {
  const k = sc > 2 ? Math.sqrt(2 / sc) : 1;
  return k === 1 ? g : g.replace(/stroke-width="([\d.]+)"/g, (m, w) => `stroke-width="${Math.round(w * k * 100) / 100}"`);
};

let HID = 0;
// ---- a hand with five proper fingers (palm, knuckles, tapering fingers, thumb); s = 1 gives a hand 8 units long
function hand(w, ang, o) {
  const { pal, lt, s = 1, curl = 0.4, spread = 10, bend = 1, thumb = 1, tendons = 1 } = o;
  const full = s >= 1.7;
  const d = dir(ang), pd = [-d[1], d[0]];
  const pl = 3.4 * s, km = add(w, d, pl);
  let out = "";
  const fing = (b, a, L, wd, segs = [0.44, 0.32, 0.24], bd = bend, cm = 1) => {
    const j1 = add(b, dir(a), L * segs[0]), j2 = add(j1, dir(a + bd * curl * 40 * cm), L * segs[1]), t = add(j2, dir(a + bd * curl * 85 * cm), L * segs[2]);
    if (full) {
      let g = tubeG(`gh${++HID}`, [b, j1, j2, t], [wd * 1.1, wd * 0.95, wd * 0.8, wd * 0.52], { ...pal, rim: null }, lt, { per: 4 });
      if (s > 2.4) g += `<ellipse cx="${f1(t[0])}" cy="${f1(t[1])}" rx="${f1(wd * 0.34)}" ry="${f1(wd * 0.22)}" transform="rotate(${f1(a + bd * curl * 85)} ${f1(t[0])} ${f1(t[1])})" fill="${pal.hi}" opacity=".35"/>`;
      return g;
    }
    const dd = `M${pts([b, j1, j2, t])}`, sh = [lt[0] * wd * 0.12, lt[1] * wd * 0.12];
    return `<path d="${dd}" fill="none" stroke="${pal.dark}" stroke-width="${f1(wd * 1.15)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${dd}" transform="translate(${f1(sh[0])} ${f1(sh[1])})" fill="none" stroke="${pal.mid}" stroke-width="${f1(wd * 0.66)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  };
  const lens = [0.8, 0.96, 0.9, 0.68];
  const fs = [];
  for (let i = 0; i < 4; i++) {
    const c = i - 1.5;
    fs.push([add(km, pd, c * 1.0 * s), ang + c * spread, 5.4 * s * lens[i], [0.8, 1, 1.1, 1.3][i]]);
  }
  // fingers on the shadow side first so the lit ones overlap them
  const ordr = lt[0] * pd[0] + lt[1] * pd[1] > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0];
  if (thumb) out += fing(add(add(w, d, pl * 0.3), pd, thumb * 1.45 * s), ang + thumb * 34, 5.6 * s, 1.1 * s, [0.5, 0.5, 0], thumb > 0 ? bend : -bend);
  out += full ? tubeG(`gh${++HID}`, [w, add(w, d, pl * 0.5), km], [1.6 * s, 3.0 * s, 3.6 * s], { ...pal, rim: null }, lt, { per: 3 }) : tube([w, add(w, d, pl * 0.5), km], [1.9 * s, 3.2 * s, 3.6 * s], pal, lt, { per: 3, rim: false });
  if (tendons && full) for (const c of [-1, 0, 1]) out += `<path d="M${pts([add(w, pd, c * 0.5 * s), add(km, pd, c * 1.1 * s)])}" stroke="${pal.line}" stroke-width=".2" opacity=".22" fill="none"/>`;
  for (const i of ordr) out += fing(fs[i][0], fs[i][1], fs[i][2], 0.9 * s, undefined, undefined, fs[i][3]);
  if (full) for (let i = 0; i < 4; i++) out += C(fs[i][0][0], fs[i][0][1], 0.5 * s, pal.hi, 'opacity=".25"');
  return s > 2 ? ink(out, s * 1.1) : out;
}
// a foot: heel, arch, ball and five long toes
function foot(a, ang, o) {
  const { pal, lt, s = 1, curl = 0.2 } = o;
  const d = dir(ang), pd = [-d[1], d[0]];
  const ball = add(a, d, 5.2 * s);
  let out = tubeG(`gh${++HID}`, [add(a, d, -1.4 * s), add(a, d, 1.6 * s), ball], [2.6 * s, 2.0 * s, 2.3 * s], { ...pal, rim: null }, lt, { per: 3 });
  const L = [3.4, 3.1, 2.9, 2.5, 2.0];
  for (let i = 0; i < 5; i++) {
    const c = i - 2, b = add(ball, pd, c * 0.62 * s), a2 = ang + c * 6, t1 = add(b, dir(a2), L[i] * 0.55 * s), t2 = add(t1, dir(a2 + curl * 50), L[i] * 0.45 * s), dd = `M${pts([b, t1, t2])}`, wd = (i === 0 ? 1.15 : 0.8) * s;
    out += `<path d="${dd}" fill="none" stroke="${pal.dark}" stroke-width="${f1(wd * 1.1)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${dd}" transform="translate(${f1(lt[0] * wd * 0.1)} ${f1(lt[1] * wd * 0.1)})" fill="none" stroke="${pal.mid}" stroke-width="${f1(wd * 0.62)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  return out;
}
// a neck with tendons, from base a (inside the torso) to b (inside the head)
function neck(id, a, b, w, pal, lt) {
  let out = tubeG(id, [a, mix(a, b, 0.5), b], [w * 1.4, w * 0.95, w * 1.1], { ...pal, rim: null }, lt);
  const d = [b[0] - a[0], b[1] - a[1]], m = Math.hypot(d[0], d[1]) || 1, n = [-d[1] / m, d[0] / m];
  for (const sg of [-1, 1]) out += `<path d="M${pts([add(b, n, sg * w * 0.42), add(mix(a, b, 0.5), n, sg * w * 0.2), add(a, n, sg * w * 0.1)])}" fill="none" stroke="${pal.line}" stroke-width=".3" opacity=".4"/>`;
  out += `<path d="M${pts([add(mix(a, b, 0.62), n, -w * 0.1), add(mix(a, b, 0.5), n, w * 0.12)])}" stroke="${pal.hi}" stroke-width=".35" opacity=".3" fill="none"/>`;
  return out;
}
// ---- torsos, drawn in local coordinates: neck base at (0,0), pelvis at (0,h); `a` = rotate(a) puts the pelvis in place
function chestSide(id, x, y, a, w, h, pal, lt, flip = 1) {
  const X = (k) => f1(w * k), Y = (k) => f1(h * k);
  const l = rotl([lt[0] * flip, lt[1]], a);
  const d = `M${X(-0.1)} ${Y(-0.03)}C${X(-0.3)} ${Y(-0.03)} ${X(-0.62)} ${Y(0.05)} ${X(-0.6)} ${Y(0.24)}C${X(-0.58)} ${Y(0.42)} ${X(-0.42)} ${Y(0.6)} ${X(-0.4)} ${Y(0.76)}C${X(-0.4)} ${Y(0.88)} ${X(-0.56)} ${Y(0.96)} ${X(-0.46)} ${Y(1.05)}C${X(-0.3)} ${Y(1.14)} ${X(0.22)} ${Y(1.14)} ${X(0.34)} ${Y(1.05)}C${X(0.3)} ${Y(0.9)} ${X(0.22)} ${Y(0.8)} ${X(0.14)} ${Y(0.7)}C${X(0.22)} ${Y(0.6)} ${X(0.7)} ${Y(0.52)} ${X(0.66)} ${Y(0.3)}C${X(0.64)} ${Y(0.14)} ${X(0.42)} ${Y(0.02)} ${X(0.2)} ${Y(-0.03)}Z`;
  let o = defs(lin(`${id}-c`, [[0, pal.dark], [0.55, pal.mid], [1, pal.hi]], 0.5 - l[0] * 0.5, 0.5 - l[1] * 0.5, 0.5 + l[0] * 0.5, 0.5 + l[1] * 0.5));
  o += PS(d, `url(#${id}-c)`, pal.line, 0.3, 'stroke-opacity=".7"');
  const ln = (dd, op = 0.3, col = pal.line, wd = 0.3) => `<path d="${dd}" fill="none" stroke="${col}" stroke-width="${wd}" opacity="${op}" stroke-linecap="round"/>`;
  o += ln(`M${X(0.18)} ${Y(0.22)}Q${X(0.56)} ${Y(0.3)} ${X(0.5)} ${Y(0.44)}`, 0.35);
  for (let i = 0; i < 3; i++) o += ln(`M${X(-0.3)} ${Y(0.32 + i * 0.09)}Q${X(0.1)} ${Y(0.36 + i * 0.09)} ${X(0.38 - i * 0.05)} ${Y(0.48 + i * 0.09)}`, 0.17);
  o += ln(`M${X(-0.24)} ${Y(0.08)}Q${X(-0.44)} ${Y(0.18)} ${X(-0.28)} ${Y(0.3)}`, 0.32) + ln(`M${X(-0.22)} ${Y(0.1)}Q${X(-0.38)} ${Y(0.18)} ${X(-0.26)} ${Y(0.26)}`, 0.22, pal.hi);
  o += ln(`M${X(-0.5)} ${Y(0.1)}C${X(-0.52)} ${Y(0.3)} ${X(-0.38)} ${Y(0.6)} ${X(-0.34)} ${Y(0.96)}`, 0.22);
  o += ln(`M${X(0.26)} ${Y(0.62)}Q${X(0.4)} ${Y(0.64)} ${X(0.5)} ${Y(0.6)}M${X(0.06)} ${Y(0.88)}Q${X(0.28)} ${Y(0.86)} ${X(0.32)} ${Y(0.98)}`, 0.28);
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)}) scale(${flip} 1)">${o}</g>`;
}
function chest(id, x, y, a, w, h, pal, lt) {
  const X = (k) => f1(w * k), Y = (k) => f1(h * k);
  const l = rotl(lt, a);
  const d = `M${X(-0.1)} ${Y(-0.04)}C${X(-0.2)} ${Y(-0.02)} ${X(-0.34)} ${Y(0)} ${X(-0.5)} ${Y(0.05)}C${X(-0.58)} ${Y(0.08)} ${X(-0.6)} ${Y(0.16)} ${X(-0.56)} ${Y(0.3)}C${X(-0.5)} ${Y(0.5)} ${X(-0.34)} ${Y(0.62)} ${X(-0.3)} ${Y(0.74)}C${X(-0.36)} ${Y(0.88)} ${X(-0.48)} ${Y(0.96)} ${X(-0.46)} ${Y(1.06)}L${X(0.46)} ${Y(1.06)}C${X(0.48)} ${Y(0.96)} ${X(0.36)} ${Y(0.88)} ${X(0.3)} ${Y(0.74)}C${X(0.34)} ${Y(0.62)} ${X(0.5)} ${Y(0.5)} ${X(0.56)} ${Y(0.3)}C${X(0.6)} ${Y(0.16)} ${X(0.58)} ${Y(0.08)} ${X(0.5)} ${Y(0.05)}C${X(0.34)} ${Y(0)} ${X(0.2)} ${Y(-0.02)} ${X(0.1)} ${Y(-0.04)}Q0 ${Y(-0.08)} ${X(-0.1)} ${Y(-0.04)}Z`;
  let o = defs(lin(`${id}-c`, [[0, pal.dark], [0.5, pal.mid], [1, pal.hi]], 0.5 - l[0] * 0.5, 0.5 - l[1] * 0.5, 0.5 + l[0] * 0.5, 0.5 + l[1] * 0.5), rad(`${id}-b`, [[0, pal.dark, 0.55], [1, pal.dark, 0]]));
  o += PS(d, `url(#${id}-c)`, pal.line, 0.3, 'stroke-opacity=".7"');
  o += `<circle cx="0" cy="${Y(0.76)}" r="${f1(w * 0.3)}" fill="url(#${id}-b)"/>`;
  const ln = (dd, op = 0.3, col = pal.line, wd = 0.3) => `<path d="${dd}" fill="none" stroke="${col}" stroke-width="${wd}" opacity="${op}" stroke-linecap="round"/>`;
  for (const sg of [-1, 1]) {
    o += ln(`M${X(sg * 0.07)} ${Y(0.035)}Q${X(sg * 0.3)} ${Y(0.0)} ${X(sg * 0.48)} ${Y(0.06)}`, 0.5, pal.hi) + ln(`M${X(sg * 0.07)} ${Y(0.06)}Q${X(sg * 0.3)} ${Y(0.03)} ${X(sg * 0.48)} ${Y(0.09)}`, 0.3);
    o += ln(`M${X(sg * 0.06)} ${Y(0.23)}Q${X(sg * 0.3)} ${Y(0.29)} ${X(sg * 0.52)} ${Y(0.2)}`, 0.34);
    for (let i = 0; i < 3; i++) o += ln(`M${X(sg * 0.1)} ${Y(0.32 + i * 0.1)}Q${X(sg * 0.3)} ${Y(0.35 + i * 0.1)} ${X(sg * (0.5 - i * 0.04))} ${Y(0.45 + i * 0.1)}`, 0.16);
    o += ln(`M${X(sg * 0.32)} ${Y(0.88)}Q${X(sg * 0.2)} ${Y(0.97)} ${X(sg * 0.04)} ${Y(1.01)}`, 0.3);
  }
  o += ln(`M0 ${Y(0.3)}V${Y(0.92)}`, 0.18) + ln(`M${X(-0.12)} ${Y(0.5)}Q0 ${Y(0.52)} ${X(0.12)} ${Y(0.5)}M${X(-0.12)} ${Y(0.62)}Q0 ${Y(0.64)} ${X(0.12)} ${Y(0.62)}`, 0.16);
  o += `<circle cx="0" cy="${Y(0.8)}" r=".4" fill="${pal.line}" opacity=".5"/><path d="M-.9 ${Y(0.0)}Q0 ${Y(0.045)} .9 ${Y(0.0)}" fill="${pal.dark}" opacity=".5"/>`;
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})">${o}</g>`;
}
// a tattered loincloth hanging from (x, y); ang 0 = straight down
function cloth(x, y, ang = 0, s = 1) {
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${ang}) scale(${s})"><path d="M-4 0C-4.6 3-5.4 6-4.4 8.6L-2.9 7.4L-1.9 10.2L-0.4 7.6L1.2 10.6L2.7 7.4L4.1 8.8C5 5 4.6 2.5 4 0Q0 1.7-4 0Z" fill="#4d4333" stroke="#17120c" stroke-width=".3"/><path d="M-1 .8C-1.2 4-1 6-1.9 10.2L-0.4 7.6L1.2 10.6L2.7 7.4L4.1 8.8C4.8 5 4.6 2.5 4 0Z" fill="#7b6a4e" opacity=".5"/><path d="M-3 1.5L-2.6 6M0.6 1.8L0.8 6.8" stroke="#17120c" stroke-width=".28" opacity=".5"/></g>`;
}

// ---- heads: a large bald gaunt head, heavy-lidded pale glassy eyes in dark hollows, small flat nose, thin lipless mouth, small ears.
// `id` must be unique in the page (it names the gradients).
const MOODS = {
  gol: { lo: 0.5, li: 1.0, brow: 0.9, pu: 0.55, mouth: "snarl" },
  sme: { lo: 1.0, li: 0.2, brow: -1.0, pu: 0.95, mouth: "sad" },
  awe: { lo: 0.05, li: 0.05, brow: -0.3, pu: 0.8, mouth: "open" },
  sly: { lo: 0.8, li: 0.85, brow: 0.3, pu: 0.6, mouth: "thin" },
};
const EYE = "M-2 .15Q-1 -1.7 0 -1.7Q1.1 -1.7 2 .15Q1 1.7 0 1.7Q-1.1 1.7 -2 .15Z";
function headDefs(id, pal, lt, eye) {
  return defs(
    rad(`${id}-s`, [[0, pal.hi], [0.4, pal.mid], [1, pal.dark]], 0.5 + lt[0] * 0.28, 0.4 + lt[1] * 0.28, 0.9),
    rad(`${id}-e`, [[0, "#ffffff"], [0.5, eye], [1, pal.eyeEdge]], 0.5, 0.5, 0.6),
    rad(`${id}-h`, [[0, eye, 0.5], [0.5, eye, 0.14], [1, eye, 0]]),
    rad(`${id}-k`, [[0, pal.line, 0.75], [0.55, pal.dark, 0.45], [1, pal.dark, 0]]),
    rad(`${id}-i`, [[0, "#f6fff2"], [0.5, "#b4d6c8"], [1, "#58908a"]]),
  );
}
// a few lank strands hanging from behind the ears (drawn behind the skull)
const HAIR = (id, n = 6) => {
  const r = rng(id.length * 7 + 3);
  let o = "";
  for (let i = 0; i < n; i++) {
    const sg = i % 2 ? 1 : -1, x0 = sg * (3.8 + r() * 1.4), x1 = sg * (5.6 + r() * 2.4);
    o += `<path d="M${f1(x0)} ${f1(-4.4 + r() * 2)}Q${f1(x1 + sg * 1.4)} ${f1(0 + r() * 3)} ${f1(x1)} ${f1(5 + r() * 7)}" fill="none" stroke="#161a18" stroke-width="${f1(0.18 + r() * 0.16)}" opacity=".7" stroke-linecap="round"/>`;
  }
  return o;
};
const WISPS = (id) => {
  const r = rng(id.length * 3 + 1);
  let o = "";
  for (let i = 0; i < 3; i++) {
    const x0 = -2 + i * 2 + r(), yy = -7.4;
    o += `<path d="M${f1(x0)} ${yy}Q${f1(x0 + (r() - 0.4) * 3)} ${f1(-6.4)} ${f1(x0 + (r() - 0.5) * 4)} ${f1(-4.6 + r())}" fill="none" stroke="#161a18" stroke-width=".18" opacity=".55" stroke-linecap="round"/>`;
  }
  return o;
};
// front face
function face(id, x, y, s, o = {}) {
  const { pal, lt = [0, -1], rot = 0, mood = "gol", look = [0, 0], sx = 1, halo = 1, eye = "#e6efd6", mouth = true, pupil = 1, detail = 0, tear = 0 } = o;
  const m = MOODS[mood];
  let g = headDefs(id, pal, lt, eye) + `<defs><clipPath id="${id}-c"><path transform="translate(-2.9 -1.3)" d="${EYE}"/><path transform="translate(2.9 -1.3)" d="${EYE}"/></clipPath></defs>`;
  if (halo) g += `<circle cx="-2.9" cy="-1.3" r="${f1(6.5 * halo)}" fill="url(#${id}-h)"/><circle cx="2.9" cy="-1.3" r="${f1(6.5 * halo)}" fill="url(#${id}-h)"/>`;
  g += HAIR(id);
  for (const sg of [-1, 1]) g += `<g transform="scale(${sg} 1)"><path d="M5.3 -1.6C6.2 -2.4 7.2 -1.8 7.3 -.2C7.4 1.4 6.6 2.8 5.6 3.4Z" fill="${pal.mid}" stroke="${pal.line}" stroke-width=".25"/><path d="M5.9 -.8C6.5 -.8 6.7 .2 6.4 1.4C6.1 2 5.9 2.3 5.7 2.4" fill="none" stroke="${pal.dark}" stroke-width=".35" opacity=".6"/></g>`;
  g += PS("M0 -7.8C3.7 -7.8 5.7 -5.6 5.7 -2.6C5.7 -.2 5.1 1.8 4.5 3.6C3.9 5.4 2.5 7 .9 7.6L0 7.8L-.9 7.6C-2.5 7 -3.9 5.4 -4.5 3.6C-5.1 1.8 -5.7 -.2 -5.7 -2.6C-5.7 -5.6 -3.7 -7.8 0 -7.8Z", `url(#${id}-s)`, pal.line, 0.3, 'stroke-opacity=".7"');
  g += `<ellipse cx="-1.8" cy="-5.6" rx="2.6" ry="1.4" fill="${pal.hi}" opacity=".22" transform="rotate(-14 -1.8 -5.6)"/>`;
  g += WISPS(id);
  for (const sg of [-1, 1]) {
    g += `<circle cx="${sg * 5.1}" cy="-2.6" r="2.4" fill="url(#${id}-k)" opacity=".7"/><circle cx="${sg * 3.7}" cy="3.4" r="3.1" fill="url(#${id}-k)" opacity=".8"/>`;
    g += `<path d="M${sg * 5.2} .2Q${sg * 4.6} 1.3 ${sg * 3.8} 1.5" fill="none" stroke="${pal.hi}" stroke-width=".4" opacity=".4" stroke-linecap="round"/>`;
    g += `<path d="M${sg * 5.5} -3.5Q${sg * 3.4} ${f1(-5.1 + m.brow * 0.1)} ${sg * 0.7} ${f1(-3.9 + m.brow * 0.8)}" fill="none" stroke="${pal.dark}" stroke-width="1.5" opacity=".38" stroke-linecap="round"/><path d="M${sg * 5.3} -4.2Q${sg * 3.4} ${f1(-5.8 + m.brow * 0.1)} ${sg * 1} ${f1(-4.6 + m.brow * 0.8)}" fill="none" stroke="${pal.hi}" stroke-width=".35" opacity=".3" stroke-linecap="round"/>`;
    g += `<circle cx="${sg * 2.9}" cy="-1.1" r="3.2" fill="url(#${id}-k)" opacity=".75"/>`;
  }
  // eyes: almond, heavy lids, dark rings, wet lower rims
  for (const sg of [-1, 1]) {
    const cx = sg * 2.9, cy = -1.3;
    g += `<g transform="translate(${cx} ${cy})"><path d="${EYE}" fill="url(#${id}-e)"/></g>`;
  }
  g += `<g clip-path="url(#${id}-c)">`;
  for (const sg of [-1, 1]) {
    const cx = sg * 2.9, cy = -1.3, px = cx + look[0] * 0.8, py = cy + look[1] * 0.7 + 0.1;
    const yo = f1(cy - 1.7 + 0.45 + m.lo * 0.7), yi = f1(cy - 1.7 + 0.45 + m.li * 0.7), ym = f1((+yo + +yi) / 2 - 0.4);
    const ox = cx - sg * 2.3, ix = cx + sg * 2.3;
    g += `<circle cx="${f1(px)}" cy="${f1(py)}" r="1.25" fill="url(#${id}-i)"/><circle cx="${f1(px)}" cy="${f1(py)}" r="1.25" fill="none" stroke="#2a4a48" stroke-width=".18" opacity=".7"/>`;
    g += E(px, py, 0.52 * pupil * (m.pu > 0.8 ? 1.1 : 1), 0.52 * pupil * (m.pu > 0.8 ? 1.1 : 1.05), "#0a1012") + `<ellipse cx="${f1(px - 0.45)}" cy="${f1(py - 0.5)}" rx=".42" ry=".26" fill="#fff" opacity=".9" transform="rotate(-25 ${f1(px - 0.45)} ${f1(py - 0.5)})"/><circle cx="${f1(px + 0.4)}" cy="${f1(py + 0.45)}" r=".13" fill="#fff" opacity=".7"/>`;
    if (detail) g += `<path d="M${f1(cx + sg * 1.9)} ${cy + 0.2}Q${f1(cx + sg * 1.5)} ${cy + 0.1} ${f1(cx + sg * 1.3)} ${cy - 0.2}M${f1(cx + sg * 1.6)} ${cy - 0.9}Q${f1(cx + sg * 1.3)} ${cy - 0.7} ${f1(cx + sg * 1.2)} ${cy - 0.5}M${f1(cx - sg * 1.7)} ${cy + 0.7}Q${f1(cx - sg * 1.3)} ${cy + 0.6} ${f1(cx - sg * 1)} ${cy + 0.5}" stroke="#b25a52" stroke-width=".1" opacity=".55" fill="none"/>`;
    g += `<path d="M${f1(cx - 2.2)} ${f1(cy + 0.9)}Q${cx} ${f1(cy + 2.4)} ${f1(cx + 2.2)} ${f1(cy + 0.9)}" fill="none" stroke="#fff" stroke-width=".35" opacity=".3"/>`;
    g += `<path d="M${f1(ox)} ${f1(cy - 2.4)}L${f1(ix)} ${f1(cy - 2.4)}L${f1(ix)} ${yi}Q${cx} ${ym} ${f1(ox)} ${yo}Z" fill="${pal.mid}"/><path d="M${f1(ix)} ${yi}Q${cx} ${ym} ${f1(ox)} ${yo}" fill="none" stroke="${pal.line}" stroke-width=".42"/><path d="M${f1(ix)} ${f1(+yi + 0.3)}Q${cx} ${f1(+ym + 0.35)} ${f1(ox)} ${f1(+yo + 0.3)}" fill="none" stroke="#000" stroke-width=".7" opacity=".18"/>`;
  }
  g += `</g>`;
  for (const sg of [-1, 1]) {
    const cx = sg * 2.9, cy = -1.3;
    g += `<path d="M${f1(cx - 2.6)} ${f1(cy + 1)}Q${cx} ${f1(cy + 3.5)} ${f1(cx + 2.6)} ${f1(cy + 1)}" fill="none" stroke="${pal.dark}" stroke-width=".95" opacity=".4" stroke-linecap="round"/><path d="M${f1(cx - 2)} ${f1(cy + 2.3)}Q${cx} ${f1(cy + 4)} ${f1(cx + 2)} ${f1(cy + 2.3)}" fill="none" stroke="${pal.hi}" stroke-width=".3" opacity=".22"/>`;
    g += `<path d="M${f1(cx - sg * 2.7)} ${f1(cy - 2.5)}Q${cx} ${f1(cy - 3.9)} ${f1(cx + sg * 2.5)} ${f1(cy - 2.6)}" fill="none" stroke="${pal.line}" stroke-width=".3" opacity=".42"/>`;
  }
  // flat small nose, nasolabial folds, thin mouth
  g += `<path d="M-.5 -.5Q-.7 1 -1 1.7M.5 -.5Q.7 1 1 1.7" fill="none" stroke="${pal.line}" stroke-width=".26" opacity=".38"/><ellipse cx="0" cy="1.9" rx=".9" ry=".5" fill="${pal.hi}" opacity=".3"/><path d="M-1.5 2.2Q-1.7 1.6 -1 1.6M1.5 2.2Q1.7 1.6 1 1.6M-1.2 2.5Q0 3 1.2 2.5" fill="none" stroke="${pal.line}" stroke-width=".28" opacity=".55"/><ellipse cx="-.6" cy="2.4" rx=".32" ry=".22" fill="#000" opacity=".6"/><ellipse cx=".6" cy="2.4" rx=".32" ry=".22" fill="#000" opacity=".6"/>`;
  g += `<path d="M-1.4 2.2Q-3 3.8 -2.7 5.4M1.4 2.2Q3 3.8 2.7 5.4" fill="none" stroke="${pal.line}" stroke-width=".3" opacity=".32"/>`;
  if (mouth) {
    if (m.mouth === "snarl") g += `<path d="M-2.5 4.7Q0 5.7 2.5 4.7Q0 5.1 -2.5 4.7Z" fill="#150a0a" stroke="${pal.line}" stroke-width=".25"/><path d="M-1.8 4.95L-1.5 5.5L-1.2 5.05L-.8 5.6L-.4 5.1L0 5.6L.4 5.1L.8 5.6L1.2 5.05L1.5 5.5L1.8 4.95Z" fill="#d6cfa4"/><path d="M-2.5 4.7Q-2.8 5 -2.7 5.4M2.5 4.7Q2.8 5 2.7 5.4" fill="none" stroke="${pal.line}" stroke-width=".3"/>`;
    else if (m.mouth === "open") g += `<ellipse cx="0" cy="5.1" rx="1.1" ry="1" fill="#150a0a"/>`;
    else g += `<path d="M-2.3 4.8Q0 ${m.mouth === "sad" ? 4.7 : 5.1} 2.3 4.8M-2.3 4.8Q-2.6 5.1 -2.6 5.5M2.3 4.8Q2.6 5.1 2.6 5.5" fill="none" stroke="${pal.line}" stroke-width=".4" stroke-linecap="round"/>`;
    g += `<path d="M-1 6.2Q0 6.7 1 6.2" stroke="${pal.dark}" stroke-width=".4" opacity=".4" fill="none"/><path d="M-.8 7.1Q0 7.5 .8 7.1" stroke="${pal.hi}" stroke-width=".3" opacity=".35" fill="none"/>`;
  }
  if (detail) {
    g += `<path d="M-3.6 -5.6Q0 -6.8 3.6 -5.6M-3 -6.6Q0 -7.6 3 -6.6M-2 -4.7Q0 -5.2 2 -4.7" fill="none" stroke="${pal.line}" stroke-width=".26" opacity=".3"/>`;
    for (const sg of [-1, 1]) g += `<path d="M${sg * 5.5} -5.2Q${sg * 5.9} -3.6 ${sg * 5.5} -2" fill="none" stroke="#5a7a8a" stroke-width=".28" opacity=".5"/><path d="M${sg * 4.7} -1.4Q${sg * 4.4} .8 ${sg * 4} 2.2" fill="none" stroke="${pal.line}" stroke-width=".22" opacity=".3"/>`;
    g += spec(Math.round(id.length * 5), 24, -4, -1, 4, 7, pal.line, 0.32, 0.05);
  }
  if (tear) g += `<path d="M-3.9 1.6Q-4.4 3 -4 4.4Q-3.5 4.8 -3.3 4Q-3.3 2.6 -3.9 1.6Z" fill="#cfeaf2" opacity=".85"/><circle cx="-3.9" cy="3.5" r=".22" fill="#fff"/>`;
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(rot)}) scale(${f1(s * sx)} ${f1(s)})">${ink(g, s)}</g>`;
}
// profile, facing right (flip = -1 for left)
const EYEP = "M-1.5 .1Q-.8 -1.7 .1 -1.7Q1 -1.7 1.5 .1Q.8 1.7 .1 1.7Q-.8 1.7 -1.5 .1Z";
function profile(id, x, y, s, o = {}) {
  const { pal, lt = [0.6, -0.6], rot = 0, mood = "gol", look = [0.4, 0.2], halo = 1, eye = "#e6efd6", flip = 1, open = 0, detail = 0, pupil = 1 } = o;
  const m = MOODS[mood];
  const ex = 4.3, ey = -1.4;
  let g = headDefs(id, pal, lt, eye) + `<defs><clipPath id="${id}-c"><path transform="translate(${ex} ${ey})" d="${EYEP}"/></clipPath></defs>`;
  if (halo) g += `<circle cx="${ex + 0.2}" cy="${ey}" r="${f1(6.5 * halo)}" fill="url(#${id}-h)"/>`;
  const hr = rng(id.length * 11 + 5);
  for (let i = 0; i < 5; i++) {
    const x0 = -4.6 + hr() * 3.4;
    g += `<path d="M${f1(x0)} ${f1(-5.6 + hr() * 2)}Q${f1(x0 - 4.5 - hr() * 2)} ${f1(-1 + hr() * 3)} ${f1(x0 - 4 - hr() * 3)} ${f1(5 + hr() * 8)}" fill="none" stroke="#161a18" stroke-width="${f1(0.18 + hr() * 0.16)}" opacity=".7" stroke-linecap="round"/>`;
  }
  g += PS("M-5.6 .5C-6.4 -4.4 -3.6 -8 .8 -8C3.8 -8 5.4 -6 5.6 -3.8L5.9 -2.6C5.7 -1.8 5.9 -1.2 6.2 -.6L7 1.6C7.2 2.2 6.8 2.5 6 2.5L5.7 3.1C6 3.4 5.9 3.9 5.6 4.1L5.4 4.5C5.7 4.8 5.5 5.2 5.2 5.3C5.3 6 4.8 6.9 4 7.2C2.6 6.9 .4 6 -1 4.8C-3 3.8 -5.2 2.8 -5.6 .5Z", `url(#${id}-s)`, pal.line, 0.3, 'stroke-opacity=".7"');
  g += `<ellipse cx="-.6" cy="-5.8" rx="2.8" ry="1.4" fill="${pal.hi}" opacity=".2" transform="rotate(-12 -.6 -5.8)"/><circle cx="1.2" cy="3.3" r="3.6" fill="url(#${id}-k)" opacity=".85"/><circle cx="-4.4" cy="-.4" r="2.6" fill="url(#${id}-k)" opacity=".4"/><circle cx="3" cy="-3.6" r="2" fill="url(#${id}-k)" opacity=".5"/>`;
  g += `<path d="M-.2 -2C.6 -2.5 1.6 -2 1.7 -.8C1.8 .4 1.3 1.6 .5 2.1C-.1 1.8 -.4 .6 -.4 -.6C-.4 -1.4 -.3 -1.8 -.2 -2Z" fill="${pal.mid}" stroke="${pal.line}" stroke-width=".2" stroke-opacity=".5"/><path d="M.3 -1.3C.9 -1.3 1.2 -.6 1.1 .3" fill="none" stroke="${pal.dark}" stroke-width=".28" opacity=".5"/>`;
  g += `<path d="M6 -3.3Q3.6 -5.4 .8 -3.8" fill="none" stroke="${pal.dark}" stroke-width="1.6" opacity=".4" stroke-linecap="round"/><path d="M5.8 -4.2Q3.6 -6 1 -4.8" fill="none" stroke="${pal.hi}" stroke-width=".35" opacity=".4"/>`;
  g += `<g transform="translate(${ex} ${ey})"><path d="${EYEP}" fill="url(#${id}-e)"/></g>`;
  const px = ex + 0.35 + look[0] * 0.4, py = ey + look[1] * 0.6 + 0.1;
  const yo = f1(ey - 1.7 + 0.45 + m.lo * 0.7), yi = f1(ey - 1.7 + 0.45 + m.li * 0.7);
  g += `<g clip-path="url(#${id}-c)"><circle cx="${f1(px)}" cy="${f1(py)}" r="1.15" fill="url(#${id}-i)"/>${E(px, py, 0.46 * pupil, 0.52 * pupil, "#0a1012")}<ellipse cx="${f1(px - 0.4)}" cy="${f1(py - 0.5)}" rx=".38" ry=".25" fill="#fff" opacity=".9"/><path d="M${ex - 2} ${ey - 2.4}L${ex + 2} ${ey - 2.4}L${ex + 2} ${yi}Q${ex} ${f1((+yo + +yi) / 2 - 0.4)} ${ex - 2} ${yo}Z" fill="${pal.mid}"/><path d="M${ex + 2} ${yi}Q${ex} ${f1((+yo + +yi) / 2 - 0.4)} ${ex - 2} ${yo}" fill="none" stroke="${pal.line}" stroke-width=".4"/></g>`;
  g += `<path d="M${ex - 1.8} ${ey + 1}Q${ex} ${ey + 3.3} ${ex + 1.8} ${ey + 1}" fill="none" stroke="${pal.dark}" stroke-width=".9" opacity=".4" stroke-linecap="round"/><path d="M${ex - 1.6} ${ey - 2.4}Q${ex} ${ey - 3.6} ${ex + 1.8} ${ey - 2.4}" fill="none" stroke="${pal.line}" stroke-width=".28" opacity=".4"/>`;
  g += `<path d="M6.2 -.6L7 1.6" fill="none" stroke="${pal.hi}" stroke-width=".4" opacity=".55"/><path d="M5.7 2.6Q6.1 2.1 6.6 2.5" stroke="${pal.line}" stroke-width=".28" fill="none"/><ellipse cx="6.6" cy="2.2" rx=".24" ry=".2" fill="#000" opacity=".6"/>`;
  g += `<path d="M5.5 4.4Q4.2 4.8 3 4.5Q2.4 4.4 1.8 3.9" fill="none" stroke="${pal.line}" stroke-width=".42" stroke-linecap="round"/>`;
  if (open) g += `<path d="M5.5 4.4Q4.2 5.8 2.9 4.7Z" fill="#150a0a"/><path d="M5.3 4.45L5.1 5.2L4.6 4.5L4.2 5.2L3.8 4.55L3.4 5" fill="#d6cfa4"/>`;
  g += `<path d="M5.3 5.5Q4.4 6.5 3.4 6.4" fill="none" stroke="${pal.hi}" stroke-width=".28" opacity=".4"/>`;
  if (detail) g += `<path d="M1.4 -5.8Q3.8 -6.8 5.2 -5.4M1 -6.8Q3.4 -7.7 4.8 -6.6M4.6 -.8Q5 .6 4.1 1.6" fill="none" stroke="${pal.line}" stroke-width=".26" opacity=".3"/><path d="M4.8 3Q3.4 4 3.1 5.6M2.2 .8Q1.2 2.6 1.6 4.6" fill="none" stroke="${pal.line}" stroke-width=".28" opacity=".3"/>` + spec(Math.round(id.length * 3), 22, -2, -1, 5, 7, pal.line, 0.32, 0.05);
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(rot)}) scale(${f1(s * flip)} ${f1(s)})">${ink(g, s)}</g>`;
}

// ---- the figure: one skeleton (neck base, pelvis, joints from bone lengths and angles) drawn torso -> neck -> head -> limbs, all overlapping.
// o: pal, lt, x/y = pelvis, sc, view "side"|"front", ta = torso angle (pelvis -> neck, degrees; -90 = upright), na = neck angle, ht = extra head tilt,
//    head = face options (id, mood, look, profile (+1/-1 = facing), ...), arms/legs = [{a1, a2, ah|af, hand/foot opts, hide}] far limb first.
const LEN = { T: 26, N: 4.2, UA: 15, FA: 14, TH: 18, SH: 18 };
function gollum(o) {
  const { id, pal, lt, x, y, sc = 1, view = "side", ta = -90, na = -90, ht = 0, head = {}, arms = [], legs = [], cl = 1, flip = 1, w = 1, part = "all" } = o;
  const P0 = [x, y], nd = dir(ta), pd = [-nd[1], nd[0]];
  const N = add(P0, nd, LEN.T * sc);
  const far = { ...pal, dark: pal.dark, mid: mix2(pal.mid, pal.dark, 0.35) };
  const sh = (i) => (view === "front" ? add(add(N, nd, -2.6 * sc), pd, (i ? 1 : -1) * 5.4 * sc) : add(N, nd, -3 * sc));
  const hp = (i) => (view === "front" ? add(P0, pd, (i ? 1 : -1) * 3.3 * sc) : P0);
  const arm = (a, i) => {
    if (a.hide) return "";
    const S = sh(a.side ?? i), E = add(S, dir(a.a1), LEN.UA * sc), W2 = add(E, dir(a.a2), LEN.FA * sc);
    const pl = a.far ? far : pal, k = sc * w * (a.k || 1), pre = `${id}-a${i}`;
    const hnd = a.ah !== undefined && part !== "nohands" ? hand(W2, a.ah, { pal: pl, lt, s: sc * (a.hs || 1), ...(a.hand || {}) }) : "";
    if (part === "hands") return hnd;
    let g = tubeG(`${pre}a`, [S, mix(S, E, 0.45), mix(S, E, 0.85), E], [3.6 * k, 3.5 * k, 2.7 * k, 2.4 * k], pl, lt, { cap: 1 });
    g += tubeG(`${pre}b`, [E, mix(E, W2, 0.4), mix(E, W2, 0.78), W2], [2.5 * k, 2.8 * k, 1.95 * k, 1.5 * k], pl, lt, { sin: 1, cap: 1 });
    return g + hnd;
  };
  const leg = (l, i) => {
    if (l.hide) return "";
    const H = hp(l.side ?? i), K = add(H, dir(l.a1), LEN.TH * sc), A = add(K, dir(l.a2), LEN.SH * sc);
    const pl = l.far ? far : pal, k = sc * w * (l.k || 1), pre = `${id}-l${i}`;
    let g = tubeG(`${pre}a`, [H, mix(H, K, 0.4), mix(H, K, 0.85), K], [5.4 * k, 5 * k, 3.5 * k, 3.2 * k], pl, lt, { cap: 1 });
    g += tubeG(`${pre}b`, [K, mix(K, A, 0.3), mix(K, A, 0.7), A], [3.3 * k, 3.9 * k, 2.4 * k, 1.9 * k], pl, lt, { sin: 1, cap: 1 });
    if (l.af !== undefined) g += foot(A, l.af, { pal: pl, lt, s: sc * (l.fs || 1), ...(l.foot || {}) });
    return g;
  };
  const tor = view === "front" ? chest(`${id}-t`, N[0], N[1], ta + 90, 12.5 * sc * w, LEN.T * sc, pal, lt) : chestSide(`${id}-t`, N[0], N[1], ta + 90, 9.5 * sc * w, LEN.T * sc, pal, lt, flip);
  const top = add(N, dir(na), LEN.N * sc), hc = add(top, dir(na), 5.6 * sc * 0.84 * (head.sc || 1) + 0.5), hs = 0.84 * 1.15 * sc * (head.sc || 1);
  const hrot = na + 90 + ht;
  const hd = head.profile ? profile(`${id}-h`, hc[0], hc[1], hs, { pal, lt, rot: hrot, flip: head.profile, ...head }) : face(`${id}-h`, hc[0], hc[1], hs, { pal, lt, rot: hrot, ...head });
  const nk = neck(`${id}-nk`, add(N, nd, -1.2 * sc), add(top, dir(na), 1.5 * sc), 3.6 * sc * w, pal, lt);
  const L0 = legs.map((l, i) => leg(l, i)), A0 = arms.map((a, i) => arm(a, i));
  const farL = legs.filter((l) => l.far).length, farA = arms.filter((a) => a.far).length;
  let out = "";
  if (part === "hands") return A0.join("");
  if (view === "front") out += L0.join("") + (cl ? cloth(P0[0], P0[1] + 1 * sc, 0, sc * 1.05) : "") + tor + nk + hd + A0.join("");
  else out += L0.slice(0, farL).join("") + A0.slice(0, farA).join("") + (cl ? cloth(P0[0], P0[1] + 1 * sc, o.clAng || 0, sc) : "") + tor + L0.slice(farL).join("") + nk + hd + A0.slice(farA).join("");
  return out;
}
const mix2 = (c1, c2, t) => {
  const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const a = p(c1), b = p(c2);
  return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join("");
};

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
    let s = defs(lin(u("bg"), [[0, "#050a18"], [0.55, "#10213f"], [1, "#071022"]]), lin(u("beam"), [[0, "#bcd8ff", 0.34], [1, "#6a96d8", 0]], 0.8, 0, 0.2, 1), rad(u("lit"), [[0, "#ffb85a", 0.55], [1, "#ff9a2a", 0]]));
    s += `<rect width="100" height="110" fill="url(#${u("bg")})"/>`;
    s += facets(11, 0, 0, 100, 110, 7, 8, [["#02060f", 0.6], ["#0b1830", 0.4], ["#27456f", 0.28], ["#4d78a8", 0.2]], [0.5, -0.7]);
    s += cracks(5, 9, 5, 0, 95, 80);
    for (let i = 0; i < 4; i++) s += `<path d="M0 ${18 + i * 24}Q30 ${14 + i * 24} 55 ${20 + i * 24}T100 ${16 + i * 24}" fill="none" stroke="#02050c" stroke-width="${f1(0.5 + i * 0.1)}" opacity=".5"/><path d="M0 ${19.2 + i * 24}Q30 ${15.2 + i * 24} 55 ${21.2 + i * 24}T100 ${17.2 + i * 24}" fill="none" stroke="#7aa6d8" stroke-width=".25" opacity=".3"/>`;
    s += `<path d="M62 0H100V10L28 110H0Z" fill="url(#${u("beam")})"/>`;
    s += mist(u("m1"), 30, 40, "#7aa0d0", 0.1);
    s += `<circle cx="26" cy="84" r="34" fill="url(#${u("lit")})"/>`;
    // a human crawl down a steep slope, head lifted to look out at us, long arms reaching for the glint
    s += gollum({ id: u("g"), pal, lt, x: 72, y: 30, sc: 1.3, view: "side", ta: 150, na: -172, ht: 70, flip: 1, clAng: -20,
      head: { mood: "gol", look: [-0.3, 0.7], eye: "#d8f4ee", halo: 1.3, sx: 0.92 },
      arms: [{ far: 1, a1: 135, a2: 110, ah: 112, hand: { curl: 0.5, bend: -1 } }, { a1: 118, a2: 96, ah: 100, hand: { curl: 0.6, bend: -1, thumb: -1 } }],
      legs: [{ far: 1, a1: -15, a2: 95, af: 60 }, { a1: 10, a2: 100, af: 70 }] });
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
    // Gollum behind the pillar: head and shoulder round the edge, 3/4 turned toward the Ring
    const gl2 = { id: u("g"), pal, lt, x: 38, y: 102, sc: 1.35, view: "front", ta: -86, na: -100, ht: -8, cl: 0,
      head: { mood: "sly", look: [1, 0.2], sx: 0.9, eye: "#e4f8ee", halo: 1.5 },
      arms: [{ hide: 1 }, { a1: 80, a2: -170, ah: -172, hand: { curl: 0.9, bend: -1, thumb: -1 } }], legs: [{ hide: 1 }, { hide: 1 }] };
    s += gollum({ ...gl2, part: "nohands" });
    // the pillar in front
    s += `<path d="M0 0H30C34 18 27 38 32 56C36 76 30 94 40 110H0Z" fill="url(#${u("pil")})"/>`;
    s += facets(21, 0, 0, 40, 110, 4, 11, [["#000", 0.5], ["#10203c", 0.3], ["#2e4f80", 0.2]], [0.8, -0.2]).replace(/<path /g, `<path clip-path="url(#${u("pc")})" `);
    s += defs(`<clipPath id="${u("pc")}"><path d="M0 0H30C34 18 27 38 32 56C36 76 30 94 40 110H0Z"/></clipPath>`);
    s += `<path d="M30 0C34 18 27 38 32 56C36 76 30 94 40 110" fill="none" stroke="#ffbe6a" stroke-width=".9" opacity=".55"/><path d="M29 0C33 18 26 38 31 56C35 76 29 94 39 110" fill="none" stroke="#7aa4e0" stroke-width=".5" opacity=".4"/>`;
    for (let i = 0; i < 7; i++) s += `<path d="M${4 + i * 3.5} ${6 + i * 9}Q${10 + i * 3} ${30 + i * 6} ${8 + i * 3.5} ${70 + i * 5}" fill="none" stroke="#6b94d0" stroke-width=".3" opacity=".22"/>`;
    // fingers curled round the edge of the pillar
    s += gollum({ ...gl2, part: "hands" });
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
    const fig = () => gollum({ id: u("g"), pal, lt, x: 14, y: 54, sc: 1.25, view: "side", ta: -28, na: -30, ht: -40, flip: -1, clAng: 10,
      head: { profile: 1, mood: "sme", look: [1, 1], eye: "#d8f4ee", halo: 1.2 },
      arms: [{ far: 1, a1: 75, a2: 95, ah: 95, hand: { curl: 0.4 } }, { a1: 38, a2: 55, ah: 50, hand: { curl: 0.8, bend: 1 } }],
      legs: [{ far: 1, a1: -35, a2: 100, af: 8 }, { a1: -25, a2: 98, af: 4 }] });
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
    // Gollum squatting like a frog, front view, hands cupped round the Ring
    const gl4 = { id: u("g"), pal, lt, x: 50, y: 70, sc: 1.1, view: "front", ta: -90, na: -92, ht: 0, head: { mood: "gol", look: [0, 1], eye: "#e2f6ec", halo: 1.5 },
      arms: [{ a1: 105, a2: 62, ah: 5, hand: { curl: 0.9, bend: 1 } }, { a1: 75, a2: 118, ah: 175, hand: { curl: 0.9, bend: -1, thumb: -1 } }],
      legs: [{ a1: 200, a2: 78, af: 180 }, { a1: 340, a2: 102, af: 0 }] };
    s += gollum({ ...gl4, part: "nohands" });
    s += glow(u("g3"), 50, 68, 22, "#ffbe60", 0.42);
    s += ring(u("r"), 50, 69.5, 3.3, { rot: 0, t: 0.55, glowR: 5, spark: false });
    s += gollum({ ...gl4, part: "hands", pal: { ...pal, hi: "#ffe4a0" } });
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
    const g = gollum({ id: u("g"), pal, lt, x: 38, y: 60, sc: 0.85, view: "side", ta: -4, na: -48, ht: -42, flip: -1, clAng: 80,
      head: { profile: 1, mood: "sly", look: [1, 0.2], eye: "#f4f8c8", halo: 1.2 },
      arms: [{ far: 1, a1: 92, a2: 80, ah: 95, hand: { curl: 0.4 } }, { a1: 70, a2: 85, ah: 90, hand: { curl: 0.5 } }],
      legs: [{ far: 1, a1: 166, a2: 112, af: 150 }, { a1: 174, a2: 100, af: 140 }] });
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
    s += `<g clip-path="url(#${u("up")})">${ring(u("rr"), 54.8, 56, 0.8, { script: false, spark: false, gl: 0, glowR: 1 })}</g>`;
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
    // Gollum in the water, hands in the roots, head turned up toward the Ring
    s += gollum({ id: u("g"), pal, lt, x: 50, y: 100, sc: 1.5, view: "front", ta: -88, na: -82, ht: 8, cl: 0,
      head: { mood: "sly", look: [1, -0.5], sx: 0.92, eye: "#f4f4c8", halo: 1.4 },
      arms: [{ a1: 112, a2: 80, ah: 85, hand: { curl: 0.5 } }, { a1: -10, a2: -120, ah: -85, hand: { curl: 1, bend: -1, thumb: 1 } }], legs: [{ hide: 1 }, { hide: 1 }] });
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
    const g = gollum({ id: u("g"), pal, lt, x: 16, y: 56, sc: 1.1, view: "side", ta: -32, na: -34, ht: -34, flip: -1, clAng: 10,
      head: { profile: 1, mood: "gol", look: [0.6, 1], eye: "#e8f6d8", halo: 1.2 },
      arms: [{ far: 1, a1: 80, a2: 95, ah: 95, hand: { curl: 0.4 } }, { a1: 40, a2: 70, ah: 72, hand: { curl: 0.7, spread: 14, bend: 1 } }],
      legs: [{ far: 1, a1: -38, a2: 100, af: 5 }, { a1: -28, a2: 98, af: 2 }] });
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
    const g = gollum({ id: u("g"), pal, lt, x: 70, y: 72, sc: 1, view: "side", ta: 188, na: -146, ht: 56, flip: 1, clAng: -10,
      head: { profile: -1, mood: "gol", look: [-1, 0.1], eye: "#fff6c0", halo: 1.4 },
      arms: [{ far: 1, a1: 98, a2: 84, ah: 150, hand: { curl: 0.5, bend: 1 } }, { a1: 84, a2: 96, ah: 160, hand: { curl: 0.5, bend: 1 } }],
      legs: [{ far: 1, a1: 62, a2: 150, af: 175 }, { a1: 70, a2: 160, af: 178 }] });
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
    s += hand([6, 106], -66, { pal, lt: [0.5, -0.7], s: 6, curl: 0.55, bend: 1, spread: 11, thumb: -1, full: true, len: 5 });
    s += hand([94, 106], -114, { pal, lt: [-0.5, -0.7], s: 6, curl: 0.55, bend: -1, spread: 11, thumb: 1, full: true, len: 5 });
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
    s += tubeG(u("arm"), [[-8, 112], [10, 100], [28, 84], [42, 66]], [15, 12.4, 10.6, 9.6], pal, lt, { sin: 1 });
    s += hand([42, 66], -34, { pal, lt, s: 5.5, curl: 0.3, bend: 1, spread: 17, thumb: -1, full: true, len: 5.2 });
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
    s += tubeG(u("nk"), [[35, 64], [33, 84], [26, 112]], [14, 17, 30], { ...pal, rim: null }, lt, { sin: 1 }) + `<path d="M31 70Q33 88 31 108M40 68Q41 86 41 104" stroke="${pal.line}" stroke-width=".4" opacity=".35" fill="none"/>`;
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
