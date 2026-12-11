// Paintings: red (Units / army). Each entry is `"<card id>": () => svgFragment` on a 100 x 110 canvas (see ./kit.js).
import * as K from "./kit.js";
const { rng, f, ids, lin, rad, defs, P, PS, C, E, R, L, G, at, sky, glow, rays, stars, clouds, mist, ridge, pines, flame, embers, finish } = K;

// ---------------------------------------------------------------------------------------------------------------
// private helpers
// ---------------------------------------------------------------------------------------------------------------
const fx = f;
const f1 = (n) => Math.round(n * 10) / 10;
const pts = (a) => a.map(([x, y], i) => `${i ? "L" : "M"}${f1(x)} ${f1(y)}`).join("");
// short brush strokes scattered in a box (texture / hatching)
function hatch(seed, n, x, y, w, h, col, o = 0.25, sw = 0.3, len = 3, ang = -0.6) {
  const r = rng(seed);
  let d = "";
  for (let i = 0; i < n; i++) {
    const px = x + r() * w, py = y + r() * h, l = len * (0.5 + r());
    d += `M${fx(px)} ${fx(py)}l${fx(Math.cos(ang) * l)} ${fx(Math.sin(ang) * l)}`;
  }
  return `<path d="${d}" stroke="${col}" stroke-width="${sw}" opacity="${o}" fill="none" stroke-linecap="round"/>`;
}
function sparks(seed, n, x0, y0, x1, y1, col = "#ffc060", sz = 0.35) {
  const r = rng(seed);
  let o = "";
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0);
    o += `<path d="M${fx(x)} ${fx(y)}l${fx((r() - 0.3) * 1.6)} ${fx(-r() * 2.4)}" stroke="${col}" stroke-width="${fx(sz * (0.5 + r()))}" opacity="${fx(0.5 + r() * 0.5)}" stroke-linecap="round"/>`;
  }
  return o;
}
// a swallow-tailed pennant flying from (x, y); w long, h tall; dir -1 flies to the left
function pennant(x, y, w, h, col, dark, dir = 1, emblem = "") {
  const d = `M0 0C${fx(w * 0.3)} ${fx(-h * 0.25)} ${fx(w * 0.62)} ${fx(h * 0.22)} ${fx(w)} ${fx(-h * 0.02)}L${fx(w * 0.8)} ${fx(h * 0.5)}L${fx(w * 0.98)} ${fx(h * 0.98)}C${fx(w * 0.62)} ${fx(h * 1.2)} ${fx(w * 0.3)} ${fx(h * 0.78)} 0 ${fx(h)}Z`;
  return `<g transform="translate(${fx(x)} ${fx(y)})${dir < 0 ? " scale(-1 1)" : ""}">${PS(d, col, dark, 0.3)}${P(`M0 ${fx(h * 0.55)}C${fx(w * 0.3)} ${fx(h * 0.35)} ${fx(w * 0.62)} ${fx(h * 0.75)} ${fx(w * 0.97)} ${fx(h * 0.98)}C${fx(w * 0.62)} ${fx(h * 1.2)} ${fx(w * 0.3)} ${fx(h * 0.78)} 0 ${fx(h)}Z`, dark, 'opacity=".35"')}<path d="M${fx(w * 0.12)} ${fx(h * 0.1)}C${fx(w * 0.3)} ${fx(h * 0.3)} ${fx(w * 0.3)} ${fx(h * 0.6)} ${fx(w * 0.18)} ${fx(h * 0.9)}" stroke="#fff" stroke-width="0.3" opacity="0.25" fill="none"/>${emblem}</g>`;
}
// spear: shaft from (x1,y1) (butt) to (x2,y2) (tip) with a leaf head
function spear(x1, y1, x2, y2, o = {}) {
  const { shaft = "#5a4128", head = "#d8dde6", w = 0.5, hl = 3.2 } = o;
  const a = Math.atan2(y2 - y1, x2 - x1), ca = Math.cos(a), sa = Math.sin(a);
  const bx = x2 - ca * hl, by = y2 - sa * hl, nx = -sa * hl * 0.2, ny = ca * hl * 0.2;
  return `<path d="M${fx(x1)} ${fx(y1)}L${fx(bx)} ${fx(by)}" stroke="${shaft}" stroke-width="${w}" stroke-linecap="round"/><path d="M${fx(bx + nx)} ${fx(by + ny)}L${fx(x2)} ${fx(y2)}L${fx(bx - nx)} ${fx(by - ny)}L${fx(bx - ca * hl * 0.2)} ${fx(by - sa * hl * 0.2)}Z" fill="${head}"/>`;
}

// a foot soldier, feet at (x, y), `h` tall, facing dir. Drawn on a 20-high grid.
function foot(x, y, h, o = {}) {
  const { cloth = "#35405e", clothD = "#1f2740", metal = "#9aa4b4", skin = "#d3a283", rim = "#ffd9a0", dir = 1, weapon = "spear", shield = null, plume = null, step = 0, tilt = 0, len = 26.5, emblem = "#f2ecd8", round = true, hose = null, beard = null } = o;
  const k = h / 20;
  const hs = hose || clothD, ho = mix(hs, "#000000", 0.4);
  let g = "";
  const sw = step ? 2.6 : 1.5;
  // spear (behind the shield)
  if (weapon === "spear") g += spear(5.4 - tilt * 0.08, 1.5, 6.6 + tilt, -len, { w: 0.5, hl: 3.4, shaft: "#6a4a2c" });
  // legs
  g += PS(`M-2.2 -9.4L${fx(-2 - sw)} -2L${fx(-2.4 - sw)} -0.3L${fx(0 - sw)} -0.3L${fx(0.4 - sw)} -2.6L0.6 -9.4Z`, ho, "#00000066", 0.2);
  g += PS(`M-0.6 -9.4L${fx(sw + 0.2)} -2.6L${fx(sw + 0.2)} -0.5L${fx(sw + 3)} -0.5L${fx(sw + 2.6)} -2L2.4 -9.4Z`, hs, "#00000066", 0.2);
  g += P(`M${fx(sw + 0.2)} -2.6L${fx(sw + 0.2)} -0.5L${fx(sw + 3)} -0.5L${fx(sw + 2.6)} -2Z`, "#2a1d12");
  // tunic skirt, torso (mail), belt
  g += PS(`M-3.8 -9.4C-4.4 -11.4 -4 -13.6 -3.4 -15.4C-1.8 -16.4 2 -16.4 3.6 -15.4C4.2 -13.6 4.6 -11.4 4.2 -9L3 -7.6L-3 -7.6Z`, cloth, "#00000066", 0.25);
  g += P(`M0.6 -15.8L3.6 -15.4C4.2 -13.6 4.6 -11.4 4.2 -9L3 -7.6L0.6 -7.6C1.4 -10 1.6 -13 0.6 -15.8Z`, "#000", 'opacity=".32"');
  g += P(`M-3.6 -15.2C-2 -16.4 2 -16.4 3.6 -15.2L3.4 -13.6C1.6 -14.6 -1.6 -14.6 -3.4 -13.6Z`, metal);
  g += `<path d="M-3.8 -10.6L4.4 -10.6" stroke="#2a1d12" stroke-width="0.8"/><path d="M-3.4 -15.2C-3.9 -13.4 -3.7 -11.6 -3.6 -10" stroke="${rim}" stroke-width="0.4" fill="none"/>`;
  // head
  g += P(`M-1.2 -15C-1 -16.4 -0.8 -17.2 -0.6 -17.8L1.6 -17.8C1.8 -17.2 2 -16.4 2.2 -15Z`, skin) + P(`M0.6 -15.2L1.6 -17.6L2.2 -15Z`, "#000", 'opacity=".2"');
  g += PS(`M-4.2 -14.6C-3.8 -16.2 -1.8 -16.8 0.5 -16.8C2.8 -16.8 4.4 -16.2 4.8 -14.6L4 -13.6L-3.4 -13.6Z`, metal, "#00000066", 0.25) + P(`M-3.8 -15.2C-2.6 -16 -0.6 -16.4 0.4 -16.4`, "none", `stroke="${rim}" stroke-width=".35"`);
  g += C(0.5, -19.1, 1.9, skin) + P(`M1.6 -19.3L2.6 -18.2L1.6 -17.9Z`, "#000", 'opacity=".2"') + C(1.5, -19.5, 0.22, "#241a14");
  if (beard) g += P(`M-1 -17.6C-0.8 -15.6 1.4 -15 2 -17C1 -16.4 -0.2 -16.8 -1 -17.6Z`, beard);
  g += `<g transform="translate(0.1 -0.9)">` + P(`M-2.1 -18.4C-2.2 -21 1 -21.6 2.3 -19.6L2.3 -18.6L1.2 -18.8L1.2 -17.2L0.7 -17.2L0.7 -18.8L-2.1 -18.6Z`, metal);
  g += P(`M-2 -19C-1.4 -20.8 0.6 -21.2 1.8 -20.4C0.6 -20.4 -0.8 -19.8 -2 -19Z`, "#fff", 'opacity=".7"');
  if (plume) g += P(`M-1.4 -21C-2.8 -23.8 0.4 -24.6 2 -22.2C0.8 -22.8 -0.4 -22.2 -1.4 -21Z`, plume);
  g += `</g>`;
  // arms / shield
  if (weapon === "sword") {
    g += `<path d="M1.8 -14.2L5.2 -15.6L7.4 -18.2" stroke="${cloth}" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M7.4 -18.2L10 -28" stroke="#e8edf5" stroke-width="0.9" stroke-linecap="round"/>`;
  }
  if (shield) {
    g += `<g transform="translate(0.6 -11.4)">${round ? C(0, 0, 4.4, shield, 'stroke="#00000099" stroke-width="0.4"') + C(0, 0, 3.7, "none", 'stroke="#e8d9a8" stroke-width="0.5" opacity=".75"') + P("M-3.6 2.2A4.4 4.4 0 0 0 3.8 2.2A4.8 4.8 0 0 1 -3.6 2.2Z", "#000", 'opacity=".25"') + P("M-3.3 -2.6A4.4 4.4 0 0 1 2.6 -3.4A5 5 0 0 0 -3.3 -2.6Z", "#fff", 'opacity=".4"') + C(0, 0, 0.8, "#cfc08a", 'stroke="#00000066" stroke-width="0.2"') + `<g transform="translate(0 -0.2) scale(0.36)">${tree(5.6, emblem)}</g>` : PS(`M-3.4 -4.6h6.8v5.6C2.4 4 0 5.4 0 5.4S-2.4 4 -3.4 1Z`, shield, "#000", 0.35)}</g>`;
  } else if (weapon === "spear") {
    g += `<path d="M-2.4 -14.6L-3.6 -11L-1.4 -9.6" stroke="${cloth}" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M2 -14.4L4.6 -11.4L5.6 -12.4" stroke="${cloth}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
  }
  return `<g transform="translate(${fx(x)} ${fx(y)}) scale(${dir * k} ${k})">${g}</g>`;
}
// a distant soldier (very small): silhouette + spear
function tiny(x, y, h, col, o = {}) {
  const { spearCol = "#c8ced8", dir = 1, sp = true, head = "#a9b0bd", shield = null } = o;
  const k = h / 10;
  return `<g transform="translate(${fx(x)} ${fx(y)}) scale(${dir * k} ${k})"><path d="M-1.4 0L-1.2 -4.4C-2.2 -5.6 -1.6 -7 0 -7.2C1.6 -7 2.2 -5.6 1.2 -4.4L1.4 0Z" fill="${col}"/><circle cx="0" cy="-8" r="1.15" fill="${head}"/>${shield ? `<circle cx="0.7" cy="-3.8" r="2.6" fill="${shield}" stroke="#00000066" stroke-width=".25"/><circle cx="0.7" cy="-3.8" r="0.7" fill="#d8cc9a"/>` : ""}${sp ? `<path d="M2 1L2.6 -13" stroke="${spearCol}" stroke-width="0.35"/><path d="M2.6 -13.2l-0.5 1.8h1z" fill="${spearCol}"/>` : ""}</g>`;
}

// a tapered limb through three points (a hip, b knee/hock, c fetlock), widths w1 > w2 > w3, ending in a hoof
function limb(p, ws, col, hoof = "#2c2624") {
  const seg = (a, b, wa, wb) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    return `M${fx(a[0] + (nx * wa) / 2)} ${fx(a[1] + (ny * wa) / 2)}L${fx(b[0] + (nx * wb) / 2)} ${fx(b[1] + (ny * wb) / 2)}L${fx(b[0] - (nx * wb) / 2)} ${fx(b[1] - (ny * wb) / 2)}L${fx(a[0] - (nx * wa) / 2)} ${fx(a[1] - (ny * wa) / 2)}Z`;
  };
  const [a, b, c] = p;
  const dx = c[0] - b[0], dy = c[1] - b[1], l = Math.hypot(dx, dy) || 1;
  const hx = c[0] + (dx / l) * 1.6, hy = c[1] + (dy / l) * 1.6;
  return `<path d="${seg(a, b, ws[0], ws[1])}${seg(b, c, ws[1], ws[2])}" fill="${col}" stroke="#00000044" stroke-width="0.2" stroke-linejoin="round"/><circle cx="${b[0]}" cy="${b[1]}" r="${fx(ws[1] / 2)}" fill="${col}"/><path d="${seg(c, [hx, hy], ws[2] + 0.4, ws[2] + 1.1)}" fill="${hoof}"/>`;
}
const mix = (a, b, t) => {
  const h = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const A = h(a), B = h(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
};
const vgrad = (id, base, lo = 0.35, hi = 0.4) => lin(id, [[0, mix(base, "#ffffff", lo)], [0.5, base], [1, mix(base, "#000000", hi)]]);
// horse leg poses: [far hind, near hind, far fore, near fore], each [hip, knee/hock, hoof]
const POSES = [
  [[[8, 14], [7, 22], [11.5, 26.5]], [[6, 13], [-0.5, 19], [-8, 22.5]], [[28, 14], [31, 21], [26, 24.4]], [[29, 14], [36, 18], [43.4, 19.6]]], // flying gallop
  [[[8, 14], [10, 22], [7, 27]], [[6, 13], [2, 21], [4, 27.4]], [[28, 14], [34, 19], [39, 24]], [[29, 14], [30, 22], [32.4, 27.4]]], // gathered
  [[[8, 14], [4, 21], [0, 26.6]], [[6, 13], [8, 21], [12, 26.4]], [[28, 14], [34, 18], [40, 21.6]], [[29, 14], [31, 22], [34.6, 26.8]]], // canter
];
// the horse outline (facing right): arched neck, refined head, deep chest, strong quarters
const HBODY = "M3 7C7 4.6 15 6.6 20 5.8C24 5 26 2 29 -2C31 -5 34 -8 36.4 -9.2L37 -12L38.4 -9C42 -7.6 45 -4 47 0C47.8 1.6 47 3.2 45.6 3C43.6 2.6 41.4 1 39.4 -1C38 1.4 36.4 3.4 35.4 5.6C34.4 8 33.6 10.6 33 13C32.6 16.6 30 18.6 26 19C20 19.6 14 19 9.4 17C6.4 15.6 3.6 13.4 1.4 10.6C0.6 9.2 1.4 7.6 3 7Z";
function horseG(gid, x, y, s, base, o = {}) {
  return defs(vgrad(gid, base)) + horse(x, y, s, { ...o, coat: `url(#${gid})`, leg: mix(base, "#000000", 0.12), shade: o.shade || mix(base, "#000000", 0.5) });
}
// A horse in profile facing right; feet reach y~27, nose x~47. s = scale, dir -1 mirrors. `rider` is drawn in its space.
function horse(x, y, s, o = {}) {
  const { coat = "#ece8e0", shade = "#9a98ae", mane = "#d6d2c4", leg = null, dir = 1, pose = 0, rim = "#fff2c8", rider = "", cloth = null, tail = null, hoof = "#2c2624", tack = "#5a3a22" } = o;
  const P4 = POSES[pose] || POSES[0];
  const lc = leg || coat, tc = tail || mane;
  let g = "";
  g += limb(P4[0], [4, 2.4, 1.6], shade, hoof) + limb(P4[2], [3.8, 2.3, 1.6], shade, hoof);
  // flowing tail (three strands)
  g += ribbon(bez([3, 7.6], [-3, 6.6], [-7, 11], [-11, 18], 10), 2.6, 0.4, tc) + ribbon(bez([2.4, 8.4], [-2, 9.6], [-5, 14], [-7, 21], 10), 2.2, 0.4, mix(tc, "#000000", 0.1)) + ribbon(bez([3, 7], [-1, 5], [-5, 6], [-9, 9], 10), 1.6, 0.3, mix(tc, "#ffffff", 0.3), "none", 0);
  g += PS(HBODY, coat, "#00000077", 0.3);
  // volumes: belly and under-neck shadow, shoulder, haunch, back and crest light
  g += P("M1.4 10.6C3.6 13.4 6.4 15.6 9.4 17C14 19 20 19.6 26 19C30 18.6 32.6 16.6 33 13C27 15.6 18 14.6 12 14C8 13.4 3.6 12.8 1.4 10.6Z", shade, 'opacity=".75"');
  g += P("M35.4 5.6C34.4 8 33.6 10.6 33 13C32 11 31 8 31.4 5C33 5.6 34.4 5.8 35.4 5.6Z", shade, 'opacity=".6"');
  g += P("M3 7C5 6.6 8 7.4 10.4 9C9 12 8.8 14.6 9.4 17C6.4 15.6 3.6 13.4 1.4 10.6C0.6 9.2 1.4 7.6 3 7Z", "#000", 'opacity=".13"');
  g += `<path d="M22 6.4C26 8 28.6 12 29.6 16.6M10.4 9C13 12 14 15 14 18M25 6C24 10 24.6 14 26 17.6" stroke="#000" stroke-width="0.35" opacity=".22" fill="none"/>`;
  g += `<path d="M3.4 6.8C8 4.8 15 6.4 20 5.6C24 4.8 26 2 29 -2C31 -5 34 -8 36.4 -9.2M38.6 -8.4C42 -7.4 45 -4 47 0" fill="none" stroke="${rim}" stroke-width="0.55" opacity=".9"/>`;
  g += P("M39 -3C41 -5 44 -4 46 -0.6C43 -2 40.6 -1.8 38.6 -0.6Z", "#fff", 'opacity=".28"');
  // head: eye, cheek, nostril, mouth, ear, bridle
  g += P("M39.4 -1C41.4 1 43.6 2.6 45.6 3C45 4 43.4 4.2 42 3.4C40.4 2.4 39.6 0.8 39.4 -1Z", "#000", 'opacity=".2"');
  g += `<path d="M38.6 -4.6C39.6 -3 40.2 -1.4 40 0.4M46.6 0.8C46.8 1.8 46.4 2.6 45.8 2.8M45 1.6C44 2 42.8 1.8 42 1.2" stroke="#2a1a1a" stroke-width="0.35" fill="none" stroke-linecap="round"/>`;
  g += `<path d="M45.2 -1.4q0.8 0.1 1.1 0.9" stroke="#2a1a1a" stroke-width="0.5" fill="none" stroke-linecap="round"/>`;
  g += `<path d="M39 -6.8q1.4 -1 2.8 -0.1" stroke="#150f14" stroke-width="0.65" fill="none" stroke-linecap="round"/>` + C(40.4, -6, 0.5, "#c8a070", 'opacity=".55"');
  g += P("M37 -12L38.4 -9L36.4 -9.2Z", shade) + P("M37.1 -10.8L37.9 -9.3L37 -9.3Z", "#e8a8a0", 'opacity=".5"');
  g += `<path d="M37 -8L38.4 -3M43.6 -1.6L42.6 1.6M38 -6L35.4 -1.4M45.6 2.2L41 0.4" stroke="${tack}" stroke-width="0.4" fill="none" opacity=".95"/>`;
  // mane: strands streaming back from the crest, and a forelock
  [[36, -8.8, 9, 2.6, 0], [33.4, -6.2, 10, 2.8, 1], [30.6, -3.2, 10, 2.8, 0], [27.8, 0, 9, 2.6, 1], [25.4, 3, 8, 2.2, 0]].forEach(([px, py, ln, w, d]) => {
    g += ribbon(bez([px, py], [px - ln * 0.3, py - 2.2], [px - ln * 0.7, py + 0.8], [px - ln, py + 4], 8), w, 0.3, d ? mix(mane, "#000000", 0.12) : mane);
  });
  g += ribbon(bez([37.6, -9.4], [39.4, -9.4], [40.6, -8.6], [40.8, -6.4], 6), 1.6, 0.3, mane);
  g += `<path d="M35 -8.2C30 -6.8 25.6 -3 22 2" stroke="#fff" stroke-width="0.3" opacity=".45" fill="none"/>`;
  if (cloth) {
    g += PS("M11 6.4C15 5.6 20 6 24 6.6L25.4 15.6C21 16.6 15.4 16.4 10 15.8Z", cloth, "#00000066", 0.3);
    g += P("M10 15.8L10.4 17.8L12.4 16.4L14 18.4L15.6 16.6L17.4 18.4L19 16.6L21 18.2L22.6 16.2L25.4 15.6Z", cloth);
    g += P("M11 6.4C15 5.6 20 6 24 6.6L24.4 8.6C20 8.2 15.4 8.2 10.8 8.8Z", "#fff", 'opacity=".22"');
  }
  g += limb(P4[1], [5, 2.5, 1.7], lc, hoof) + limb(P4[3], [4.2, 2.4, 1.7], lc, hoof);
  g += `<path d="M26 8C28 10 29.4 12.6 29.6 15.4" stroke="${rim}" stroke-width="0.4" opacity=".5" fill="none"/>`;
  g += rider;
  return `<g transform="translate(${fx(x)} ${fx(y)}) scale(${dir * s} ${s})">${g}</g>`;
}
// A rider in horse space, seated on the back at ~ (14, 5): hips -> torso -> shoulders -> neck -> head, arm from the shoulder joint.
// head: "helm" | "bare" | "hood"; weapon: "lance" | "staff" | "sword" | "none"
function rider(o = {}) {
  return `<g transform="translate(14 5) scale(0.9) translate(-14 -5)">${riderRaw(o)}</g>`;
}
function riderRaw(o = {}) {
  const { armor = "#c9d2e0", armorD = "#6c7a96", cloak = "#2c4a9a", cloakD = null, helm = "#d9e0ec", crest = "", head = "helm", hair = "#e8e8ee", skin = "#d9ab8c", weapon = "lance", to = [56, 2], rim = "#fff2c8", pennon = "", lanceCol = "#6b5a46", shield = null, beard = true, boots = "#3a2a22" } = o;
  const cd = cloakD || "#00000066";
  let g = "";
  // cloak streaming back from the shoulders over the horse's quarters
  g += `<path d="M16.4 -8C10 -8.6 3 -4 -2 4C2 3.4 5 4.4 7.4 5.4C6 7 5 8.6 4 10.6C8 9 11 8 13 7.4C15 4.6 16 -2 17.8 -6Z" fill="${cloak}" stroke="${cd}" stroke-width="0.3" stroke-linejoin="round"/>`;
  g += `<path d="M14.6 -6C9 -4.6 3.6 -0.6 -1 5M15 -2C10 0 6 3.4 3 8M15.6 2C12.4 3.6 9.4 6 7 9" stroke="#000" stroke-width="0.3" opacity=".3" fill="none"/><path d="M16 -7.6C9 -8.2 2 -3.4 -4 4" stroke="#fff" stroke-width="0.35" opacity=".35" fill="none"/>`;
  // far arm (holds the rein) behind the torso
  g += `<path d="M18 -6.4L22.6 -1L26.4 1.4" stroke="${armorD}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  // far leg
  g += PS("M13 5L21 9.4L22.6 11.8L20.2 12.8L12.6 8.6Z", armorD, "#000", 0.25);
  // torso (leans forward), tabard at the waist
  g += PS("M11.6 5.6C11.4 0 13.6 -5 16.2 -8.4C17.5 -9.4 20.2 -9.6 21.6 -8.4C23.4 -6.4 23.6 -2 21.6 1.8C21 3.4 20.4 4.4 19.8 5.6Z", armor, "#00000070", 0.3);
  g += P("M19 -9.4C21.4 -9.2 23 -7.4 23.2 -5.4C23.6 -2 22.4 1.6 20.4 5.6L18.4 5.6C19.6 1.6 19.8 -4 19 -9.4Z", armorD, 'opacity=".55"');
  g += `<path d="M11.8 3C11.6 -1 13.4 -5 16 -8.2" stroke="${rim}" stroke-width="0.5" fill="none"/><path d="M12 4.6L20 4.8" stroke="#00000077" stroke-width="0.7"/><path d="M13 -1C15.4 -0.2 18.8 -0.4 21.8 -2M14.4 -4.6C16.6 -4 19.4 -4.2 21.8 -5.4" stroke="#000" stroke-width="0.25" opacity=".3" fill="none"/>`;
  // near leg: thigh to knee, shin, boot with stirrup
  g += PS("M13.6 3.6C16.6 2.2 21.6 4.4 24 8.4L22.4 12L18.2 10.6C16 10 14.4 8 13.6 3.6Z", armorD, "#000", 0.25);
  g += PS("M22.8 9.2L24 11.6L21 19.2L18 19.2L19.4 11.4Z", armor, "#000", 0.25) + P("M17.6 19L21.4 19.4L23.4 18.2L22.6 20.6L17.4 20.8Z", boots) + `<path d="M20.4 12.4V20" stroke="#6a5a42" stroke-width="0.4"/>`;
  // neck (drawn before the head), shoulder joint, head
  g += P("M17.4 -7.6C17.2 -10.2 18.2 -12 18.8 -13L21.8 -12.4C22.2 -10.6 22 -9 21.8 -7.6Z", skin) + P("M19.6 -7.8C20.8 -9 21.6 -10.4 21.8 -12.4L22 -9L21.8 -7.6Z", "#000", 'opacity=".18"');
  g += E(19.2, -8.2, 3.4, 2.4, armor, 'stroke="#00000066" stroke-width=".3" transform="rotate(-16 19.2 -8.2)"') + `<path d="M16.4 -9.4C17.6 -10.4 19.4 -10.6 20.8 -9.8" stroke="${rim}" stroke-width="0.4" fill="none"/>`;
  g += `<g transform="translate(0.4 0.6)">` + C(20.6, -14.6, 2.7, skin) + P("M21.4 -13.6C22.8 -13.2 23.4 -14 23.4 -14.6C23.2 -13.2 22.4 -12.4 21.2 -12.4Z", "#000", 'opacity=".18"') + `<path d="M21.6 -15.6c0.6 -0.3 1.1 -0.1 1.4 0.3M22.6 -14.4l0.9 1-0.7 0.5" stroke="#2a1a1a" stroke-width="0.35" fill="none"/>`;
  if (head === "helm") {
    g += PS("M17.8 -14.6C17.4 -19 20.6 -20.6 23.2 -18.4C24 -17.2 24 -15.8 23.6 -15L22.2 -15.2L22.2 -12.8L21 -11.8L19 -12.4Z", helm, "#00000080", 0.3);
    g += P("M18 -16C18.6 -18.4 20.6 -19.6 22.4 -18.8C20.6 -18.8 19.2 -18 18 -16Z", "#fff", 'opacity=".7"') + `<path d="M22.2 -15.2L23.6 -15.2M22.2 -17.2L22.2 -12.8" stroke="#00000099" stroke-width="0.45"/>`;
    g += crest;
  } else if (head === "bare") {
    g += P("M18 -14.6C17.2 -19 20.6 -20.6 23.2 -18.4C23.8 -17.2 23.6 -16 23 -15.4C21.4 -17 19.4 -16.8 18 -14.6Z", hair);
    g += ribbon(bez([18.4, -16.4], [14, -17.4], [10.6, -15], [7, -12.4], 10), 2.2, 0.4, hair, "#9aa0b8", 0.15) + ribbon(bez([18.4, -14.6], [14.6, -14.8], [11.6, -12.6], [8.6, -9.4], 10), 1.8, 0.4, hair, "#9aa0b8", 0.15) + ribbon(bez([18.8, -13.4], [15.4, -12.8], [13, -10.6], [11, -8], 10), 1.4, 0.3, hair, "#9aa0b8", 0.15);
    if (beard) g += P("M19.6 -11.6C21.4 -10.4 23 -11.4 23.4 -13.2C23.2 -11.2 22.4 -8.4 20.4 -7.2C19.4 -8.4 19 -10.2 19.6 -11.6Z", hair) + `<path d="M20.6 -10.8C21 -9.4 21 -8.4 20.6 -7.6" stroke="#9aa0b8" stroke-width="0.25" fill="none"/>`;
  }
  g += `</g>`;
  if (shield) g += `<g transform="translate(15.4 -0.4)">${C(0, 0, 5.2, shield[0], 'stroke="#000" stroke-opacity=".6" stroke-width="0.4"')}${C(0, 0, 4.2, "none", `stroke="${shield[1]}" stroke-width="0.5"`)}${C(0, 0, 1.2, shield[1])}${C(-1.2, -1.4, 1.6, "#fff", 'opacity=".2"')}</g>`;
  // near arm from the shoulder joint, and the weapon
  const arm = (pts) => `<path d="${pts}" stroke="${armorD}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="${pts}" stroke="${armor}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  if (weapon === "lance" || weapon === "staff") {
    const hand = weapon === "lance" ? [27.4, -2.6] : [27.6, -15];
    g += arm(weapon === "lance" ? "M20 -8.4L23.6 -2.4L27.4 -2.6" : "M20 -8.4L25.6 -9L27.6 -15");
    const dx = to[0] - hand[0], dy = to[1] - hand[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
    const bx = hand[0] - ux * l * 0.36, by = hand[1] - uy * l * 0.36;
    g += `<path d="M${fx(bx)} ${fx(by)}L${to[0]} ${to[1]}" stroke="${lanceCol}" stroke-width="${weapon === "lance" ? 0.9 : 1.1}" stroke-linecap="round"/><path d="M${fx(bx - 0.2)} ${fx(by - 0.3)}L${to[0] - 0.2} ${to[1] - 0.3}" stroke="#fff" stroke-width="0.22" opacity=".4"/>`;
    g += C(hand[0], hand[1], 1.3, skin);
    if (weapon === "lance") {
      g += P(`M${to[0]} ${to[1]}L${fx(to[0] - ux * 4.4 - uy * 0.9)} ${fx(to[1] - uy * 4.4 + ux * 0.9)}L${fx(to[0] - ux * 4.4 + uy * 0.9)} ${fx(to[1] - uy * 4.4 - ux * 0.9)}Z`, "#eef2f8");
      if (pennon) g += `<g transform="translate(${fx(to[0] - ux * 5.4)} ${fx(to[1] - uy * 5.4)}) rotate(${fx((Math.atan2(uy, ux) * 180) / Math.PI)})">${pennon}</g>`;
    }
  } else if (weapon === "sword") {
    g += arm("M20 -8.4L25 -8L28 -13") + C(28, -13.2, 1.3, skin);
    g += `<path d="M28 -13.2L34.4 -27" stroke="#f2f6fb" stroke-width="1.1" stroke-linecap="round"/><path d="M26.2 -14.4l3.6 2" stroke="#caa04a" stroke-width="0.9"/>`;
  }
  return g;
}
// A very small mounted rider (far ranks): horse silhouette, rider, lance, ~450 bytes. Faces right; dir -1 mirrors.
function cav(x, y, s, col, o = {}) {
  const { cloak = "#2a4fb0", dir = 1, armor = "#cfd6e2", rim = "#fff2c8", lance = 24 } = o;
  const dk = mix(col, "#000000", 0.4);
  return `<g transform="translate(${fx(x)} ${fx(y)}) scale(${dir * s} ${s})"><path d="M-9 17L-4 22M-2 20L-5 27M18 18L24 20M16 20L18 27" stroke="${dk}" stroke-width="2.4" stroke-linecap="round"/><path d="${HBODY}" fill="${col}"/><path d="M3 7C9 4 20 6 28 1" stroke="${rim}" stroke-width="1" fill="none" opacity=".8"/><path d="M2 9C-4 10 -8 14 -11 20C-4 17 0 17 3 14Z" fill="${dk}"/><path d="M13 5L16 -6L22 -7L23 4Z" fill="${armor}"/><path d="M13 5L16 -6" stroke="${rim}" stroke-width=".8"/><path d="M18 -7h4v3h-4z" fill="${armor}"/><circle cx="20.4" cy="-10.4" r="3" fill="${armor}"/><path d="M12 -4C5 -4 1 1 -3 8C3 5 8 5 13 5Z" fill="${cloak}"/><path d="M21 -2L${lance} -16" stroke="#8a7a62" stroke-width="1"/></g>`;
}
// A small mounted figure (cheap): horse with lit back, a rider with neck, cloak and a lance. For the second rank.
function riderLite(x, y, s, o = {}) {
  const { coat = "#6a4a30", mane = null, cloak = "#2c4a9a", armor = "#b8a070", helm = "#c9b88a", dir = 1, rim = "#ffe9b0", lance = [58, 0], pose = 0, crest = "", pennon = "", head = "#d9ab8c" } = o;
  const P4 = POSES[pose] || POSES[0];
  const dark = mix(coat, "#000000", 0.45), mc = mane || dark;
  const lg = (p, c) => `<path d="M${p[0][0]} ${p[0][1]}L${p[1][0]} ${p[1][1]}L${p[2][0]} ${p[2][1]}" stroke="${c}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" fill="none"/>`;
  let g = lg(P4[0], dark) + lg(P4[2], dark);
  g += ribbon(bez([3, 7.6], [-3, 6.6], [-7, 11], [-11, 18], 8), 2.6, 0.4, mc);
  g += `<path d="${HBODY}" fill="${coat}"/><path d="M1.4 10.6C3.6 13.4 6.4 15.6 9.4 17C14 19 20 19.6 26 19C30 18.6 32.6 16.6 33 13C18 16 8 14 1.4 10.6Z" fill="#000" opacity=".28"/>`;
  g += `<path d="M3.4 6.8C8 4.8 15 6.4 20 5.6C24 4.8 26 2 29 -2C31 -5 34 -8 36.4 -9.2M38.4 -8.4C42 -7.4 45 -4 47 0" fill="none" stroke="${rim}" stroke-width="1.1" opacity=".95"/><path d="M11.8 3C11.6 -1 13.4 -5 16 -8.2M19.4 -16C21 -18 23 -18 24 -16.4" stroke="${rim}" stroke-width="0.9" fill="none"/>`;
  g += ribbon(bez([36, -8.6], [32, -7.4], [29, -4.6], [25, -1.4], 8), 2, 0.4, mc) + ribbon(bez([31, -3.6], [28, -2.4], [25, 0.6], [22, 2.4], 8), 1.8, 0.4, mc);
  g += lg(P4[1], mix(coat, "#000000", 0.2)) + lg(P4[3], mix(coat, "#000000", 0.2));
  g += `<path d="M16.4 -8C9 -9 1 -3 -6 6C-1 5 3 6.4 6.4 7.4L13 8C15 5 16 -2 17.8 -6Z" fill="${cloak}"/>`;
  g += `<path d="M13 5L21 9.4L22.4 12L18.2 10.6L12 7Z" fill="${mix(armor, "#000000", 0.4)}"/><path d="M22.8 9.2L24 11.6L21 19.2L18 19.2L19.4 11.4Z" fill="${armor}"/>`;
  g += `<path d="M11.6 5.6C11.4 0 13.6 -5 16.2 -8.4C17.5 -9.4 20.2 -9.6 21.6 -8.4C23.4 -6.4 23.6 -2 21.6 1.8L19.8 5.6Z" fill="${armor}"/><path d="M19 -9.4C21.4 -9.2 23 -7.4 23.2 -5.4C23.6 -2 22.4 1.6 20.4 5.6L18.4 5.6C19.6 1.6 19.8 -4 19 -9.4Z" fill="#000" opacity=".3"/><path d="M11.8 3C11.6 -1 13.4 -5 16 -8.2" stroke="${rim}" stroke-width="0.6" fill="none"/>`;
  g += `<path d="M17.4 -7.6C17.2 -10.2 18.2 -12 18.8 -13L21.8 -12.4L21.8 -7.6Z" fill="${head}"/><g transform="translate(0.4 0.6)"><circle cx="20.6" cy="-14.6" r="2.7" fill="${head}"/><path d="M17.8 -14.6C17.4 -19 20.6 -20.6 23.2 -18.4C24 -17.2 24 -15.8 23.6 -15L22.2 -15.2L22.2 -12.8L21 -11.8L19 -12.4Z" fill="${helm}"/>${crest}</g>`;
  g += `<path d="M20 -8.4L23.6 -2.4L27.4 -2.6" stroke="${armor}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M${fx(27.4 - (lance[0] - 27.4) * 0.36)} ${fx(-2.6 - (lance[1] + 2.6) * 0.36)}L${lance[0]} ${lance[1]}" stroke="#6b5a46" stroke-width="0.9" stroke-linecap="round"/><path d="M${lance[0]} ${lance[1]}l-4.4 0.4l0.6 -1.6z" fill="#eef2f8"/>${pennon ? `<g transform="translate(${lance[0] - 5} ${lance[1]})">${pennon}</g>` : ""}`;
  return `<g transform="translate(${fx(x)} ${fx(y)}) scale(${dir * s} ${s})">${g}</g>`;
}

export const SCENES = {};

// ===============================================================================================================
// FIRST LIGHT: Gandalf on the white horse and the riders of the Mark charge down a ridge into the sunrise
// ===============================================================================================================
SCENES["first-light"] = () => {
  const u = ids("first-light");
  let s = defs(
    lin(u("sky"), [[0, "#3c4f94"], [0.35, "#b97c9a"], [0.62, "#f7b878"], [0.8, "#ffe6a6"], [1, "#fff4c8"]]),
    lin(u("pl"), [[0, "#9a9a8a"], [0.4, "#8a9a6a"], [1, "#4a6a3a"]]),
    lin(u("ground"), [[0, "#a8a23c"], [0.25, "#587a30"], [1, "#16261a"]]),
    rad(u("sun"), [[0, "#fffbe6"], [0.25, "#fff0b0", 0.95], [0.6, "#ffc870", 0.35], [1, "#ff9a50", 0]])
  );
  s += `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  s += E(70, 46, 62, 62, `url(#${u("sun")})`);
  s += rays(70, 46, 14, "#fff2b8", 0.1, 130, 0.35);
  s += clouds(5, 20, 6, "#ffd9b0", 0.3, 1.1) + clouds(9, 33, 5, "#f7b9a0", 0.28, 1.3);
  s += C(70, 46, 6.5, "#fffdf0") + C(70, 46, 9, "#fff6c8", 'opacity=".5"');
  s += ridge(11, 52, 7, "#9a8fb0", { rim: "#ffe8b8", n: 5 });
  s += mist(u("m1"), 46, 14, "#ffe2b8", 0.55);
  s += ridge(23, 58, 6, "#6f7aa0", { rim: "#ffd9a0", n: 5, bottom: 70 }) + P("M0 66H100V96H0Z", `url(#${u("pl")})`);
  s += mist(u("m2"), 54, 12, "#ffd9b0", 0.45);
  for (let i = 0; i < 6; i++) s += tiny(64 + i * 3.4, 60 + i * 0.9, 3.4, "#2a3a2a", { spearCol: "#f2e4b0" });
  s += P(`M0 62C16 59 30 63 46 70C60 76 78 82 100 90L100 110L0 110Z`, `url(#${u("ground")})`);
  s += P(`M0 62C16 59 30 63 46 70C60 76 78 82 100 90L100 92C78 84 60 78 46 72C30 65 16 62 0 64Z`, "#ffe9a0", 'opacity=".5"');
  s += hatch(3, 50, 0, 70, 100, 40, "#d6d878", 0.3, 0.3, 2.4, -1.3);
  s += E(32, 84, 34, 5, "#f2c88a", 'opacity=".35" filter="url(#k-blur5)"');
  const GREEN = "#2f6a3a";
  const rid = (x, y, sc, coat, cl, o = {}) =>
    riderLite(x, y, sc, { coat, cloak: cl, rim: "#fff0c0", pose: o.pose || 0, lance: o.to || [58, 0], crest: P(`M18 -15.6C14.6 -18 11 -16 9 -12C12 -14.4 15 -14.4 17.6 -13.6Z`, "#e8d8a0") });
  s += rid(6, 66, 0.4, "#6a4a30", GREEN, { pose: 2 });
  s += rid(13, 71, 0.5, "#8a6a40", "#9a3a2a", { pose: 1 });
  s += pennant(33, 33, 15, 6.6, GREEN, "#143a20", 1) + `<path d="M33 35L30.4 71" stroke="#4a3a28" stroke-width="0.6"/>` + P(`M38.4 36.4c2 -1.4 4 -1 5 0.4c-0.4 1 -1 1.4 -1.8 1.6c-0.2 0.8 -0.6 1.2 -1.2 1.4c0 -0.6 -0.2 -1.1 -0.7 -1.6c-0.7 0.4 -1.2 0.2 -1.8 -0.6z`, "#f4ecd0", 'opacity=".9"');
  const gandalf = rider({ armor: "#f4f4f8", armorD: "#a6aac8", cloak: "#f2f2f6", cloakD: "#9aa0b8", head: "bare", weapon: "staff", to: [35, -36], lanceCol: "#f1ead4", skin: "#e0b090", rim: "#fff6d0" });
  s += horseG(u("gw"), 26, 61, 1.14, "#f1eff0", { shade: "#9c9cb6", mane: "#fffdf4", rim: "#fff6d0", pose: 0, rider: gandalf, tail: "#fffdf4" });
  s += rid(78, 92, 0.66, "#5a4030", "#d8c07a", { pose: 0, to: [56, 4] });
  s += glow(u("sg"), 63.4, 24.6, 12, "#fffbe0", 0.7) + rays(63.4, 24.6, 12, "#fffbe0", 0.15, 24, 0.3) + C(63.4, 24.6, 1.6, "#fff");
  s += sparks(5, 10, 20, 84, 70, 96, "#f0d890", 0.4);
  let g = "";
  const r = rng(8);
  for (let i = 0; i < 34; i++) {
    const x = r() * 100, h = 5 + r() * 9, lean = (r() - 0.3) * 4;
    g += `<path d="M${fx(x)} 112C${fx(x + lean * 0.3)} ${fx(112 - h * 0.6)} ${fx(x + lean)} ${fx(112 - h * 0.9)} ${fx(x + lean * 1.6)} ${fx(112 - h)}" stroke="#0e1a0e" stroke-width="${fx(0.5 + r() * 0.5)}" fill="none"/>`;
  }
  s += g;
  return finish(s, { vig: 0.6 });
};

// a cumulus cloud: a lit top and a shaded underside
function puff(seed, x, y, w, hi = "#ffffff", lo = "#a9b8d8", o = 1) {
  const r = rng(seed);
  let a = "", b = "";
  const n = 5;
  for (let i = 0; i < n; i++) {
    const cx = x + (i / (n - 1) - 0.5) * w, rr = w * (0.16 + 0.1 * Math.sin((i / (n - 1)) * Math.PI) + r() * 0.05);
    a += C(cx, y + rr * 0.15, rr, lo, `opacity="${o}"`);
    b += C(cx - rr * 0.18, y - rr * 0.16, rr * 0.86, hi, `opacity="${o}"`);
  }
  return a + b;
}

// ===============================================================================================================
// IMRAHIL'S CAVALRY: knights of Dol Amroth in silver and blue, swan-crested helms, charging in the sun
// ===============================================================================================================
SCENES["imrahils-cavalry"] = () => {
  const u = ids("imrahils-cavalry");
  const BLUE = "#2a4fb0", BLUED = "#14286a";
  let s = defs(
    lin(u("sky"), [[0, "#3f86d4"], [0.55, "#9ccbee"], [1, "#e6f1e8"]]),
    lin(u("grass"), [[0, "#b8c860"], [0.3, "#6a9a3c"], [1, "#1f4a2a"]]),
    rad(u("sun"), [[0, "#fffbe6"], [0.3, "#fff2b8", 0.7], [1, "#fff2b8", 0]])
  );
  s += `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  s += E(14, 14, 55, 55, `url(#${u("sun")})`) + rays(14, 14, 10, "#fffbe0", 0.08, 140, 0.3);
  s += puff(2, 62, 20, 44, "#ffffff", "#9fb8dc") + puff(5, 22, 36, 34, "#fffaf0", "#b4c2e0", 0.9) + puff(8, 92, 40, 30, "#ffffff", "#a8bcdc", 0.9);
  s += ridge(31, 52, 5, "#9db8d0", { rim: "#ffffff", n: 5 }) + mist(u("m"), 50, 10, "#e8f2ff", 0.6);
  // Dol Amroth on its headland, far right
  s += `<g opacity=".95">${P("M66 56C74 52 84 53 100 55L100 62L66 62Z", "#8aa4b8")}${P("M80 54L80 40L83 37L86 40L86 54Z", "#e8eef4")}${P("M80.5 40L83 37L85.5 40Z", BLUE)}${P("M88 55L88 45L90 43L92 45L92 55Z", "#d6e0ea")}${P("M74 55L74 47L76.4 45L78.8 47L78.8 55Z", "#dde6ee")}${P("M83 54L83 40L86 40L86 54Z", "#9fb0c6", 'opacity=".5"')}</g>`;
  s += P("M0 58C24 55 60 58 100 62L100 110L0 110Z", `url(#${u("grass")})`);
  s += P("M0 58C24 55 60 58 100 62L100 64C60 60 24 57 0 60Z", "#f6ffb0", 'opacity=".5"');
  s += hatch(4, 70, 0, 62, 100, 40, "#e2ec86", 0.28, 0.3, 2.4, -1.25) + hatch(5, 50, 0, 70, 100, 40, "#0c2a14", 0.35, 0.35, 2.6, -1.25);
  // far ranks
  for (let i = 0; i < 8; i++) s += cav(8 + i * 10.5, 57.5 + (i % 2) * 0.8, 0.17 + (i % 3) * 0.01, i % 2 ? "#dcdcdc" : "#8a8a96", { dir: -1, cloak: BLUE, lance: 52 });
  s += E(50, 72, 52, 5, "#d8e28a", 'opacity=".3" filter="url(#k-blur5)"');
  const swan = (c = "#f7f9fc") => P(`M18 -15C15 -20 10 -22 5 -20.4C8 -19 11 -18 13.4 -17C9.6 -17.4 6.6 -16.6 4 -14.6C8 -14 12 -14.6 15.4 -15.6Z`, c, 'stroke="#8896b0" stroke-width=".25"') + P(`M18 -15C16 -18 12 -19.6 8 -19.4C11 -18.4 13 -17.4 14.6 -16.2Z`, "#aab4cc", 'opacity=".5"');
  const penn = (len = 12) => pennant(0, 0, len, 4.4, BLUE, BLUED, 1);
  s += riderLite(100, 62, 0.72, { dir: -1, coat: "#d6d0c8", cloak: BLUE, armor: "#cfd6e2", helm: "#e6ecf4", lance: [62, -6], crest: swan(), pennon: penn(), pose: 1 });
  s += riderLite(25, 62, 0.56, { dir: -1, coat: "#8a8e9a", cloak: BLUE, armor: "#cfd6e2", helm: "#e6ecf4", lance: [64, -10], crest: swan(), pennon: penn(10), pose: 2 });
  s += riderLite(52, 71, 0.68, { dir: -1, coat: "#e4e0da", cloak: BLUE, armor: "#cfd6e2", helm: "#e6ecf4", lance: [66, -2], crest: swan(), pennon: penn(), pose: 0 });
  const hero = rider({ armor: "#dfe5ee", armorD: "#7a88a8", cloak: BLUE, cloakD: BLUED, helm: "#eef2f8", crest: swan(), to: [62, 4], pennon: pennant(0, 0, 13, 5, BLUE, BLUED, 1), lanceCol: "#e8e0cc", rim: "#fffbe0" });
  s += horseG(u("h"), 76, 64, 1.08, "#ece9e6", { dir: -1, shade: "#8d90a8", mane: "#f6f4ee", rim: "#fff8d8", pose: 0, rider: hero, tail: "#f6f4ee", cloth: BLUE });
  s += sparks(5, 10, 10, 84, 100, 96, "#fff0a0", 0.4);
  let g = "";
  const r = rng(8);
  for (let i = 0; i < 30; i++) {
    const x = r() * 100, h = 5 + r() * 8, lean = (r() - 0.5) * 4;
    g += `<path d="M${fx(x)} 112C${fx(x + lean * 0.3)} ${fx(112 - h * 0.6)} ${fx(x + lean)} ${fx(112 - h * 0.9)} ${fx(x + lean * 1.6)} ${fx(112 - h)}" stroke="#12301a" stroke-width="${fx(0.5 + r() * 0.5)}" fill="none"/>`;
  }
  s += g;
  return finish(s, { vig: 0.5 });
};

// the white tree of the Free Peoples (a small emblem for banners and shields), centred at 0,0, ~h tall
const tree = (h = 4, col = "#f4eed8") => `<g fill="${col}" stroke="${col}" stroke-linecap="round"><path d="M0 ${h * 0.5}V${-h * 0.1}M0 ${h * 0.1}L${-h * 0.28} ${-h * 0.2}M0 0L${h * 0.3} ${-h * 0.28}" stroke-width="${h * 0.07}" fill="none"/><circle cx="0" cy="${-h * 0.38}" r="${h * 0.2}" stroke="none"/><circle cx="${-h * 0.26}" cy="${-h * 0.22}" r="${h * 0.12}" stroke="none"/><circle cx="${h * 0.28}" cy="${-h * 0.26}" r="${h * 0.12}" stroke="none"/></g>`;
// stone blocks as thin joint lines over a rect
function blocks(x, y, w, h, bw, bh, col = "#000", o = 0.22, seed = 1) {
  const r = rng(seed);
  let d = "";
  for (let j = 0, yy = y; yy < y + h; j++, yy += bh) {
    d += `M${fx(x)} ${fx(yy)}h${fx(w)}`;
    for (let xx = x + (j % 2) * (bw / 2) + r() * 0.8; xx < x + w; xx += bw * (0.8 + r() * 0.4)) d += `M${fx(xx)} ${fx(yy)}v${fx(Math.min(bh, y + h - yy))}`;
  }
  return `<path d="${d}" stroke="${col}" stroke-width="0.25" opacity="${o}" fill="none"/>`;
}

// ===============================================================================================================
// SPEARMEN: a shield-and-spear wall of the Free Peoples on a stone rampart
// ===============================================================================================================
SCENES["spearmen"] = () => {
  const u = ids("spearmen");
  const BLUE = "#2a54b8", BLUED = "#14286a";
  let s = defs(
    lin(u("sky"), [[0, "#3f86d4"], [0.6, "#8cc4ee"], [1, "#e4f0ec"]]),
    lin(u("wall"), [[0, "#d8d0bc"], [0.35, "#a8a08e"], [1, "#4c4a4c"]]),
    lin(u("top"), [[0, "#e6dcc4"], [1, "#a8a08a"]]),
    lin(u("tw"), [[0, "#ffffff"], [0.55, "#e8e4d8"], [1, "#a9aebf"]], 0, 0, 1, 0),
    rad(u("sun"), [[0, "#fffbe6", 0.9], [1, "#fffbe6", 0]])
  );
  s += `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  s += E(12, 8, 50, 40, `url(#${u("sun")})`);
  s += puff(3, 70, 18, 40, "#ffffff", "#a4bddf") + puff(6, 22, 30, 30, "#fffcf4", "#b2c4e2", 0.9);
  s += ridge(41, 52, 6, "#8fb0cc", { rim: "#ffffff", n: 5 });
  // white citadel towers behind the wall
  const tower = (x, w, top, bot) => {
    let t = R(x, top, w, bot - top, `url(#${u("tw")})`);
    t += R(x - 0.8, top - 1.2, w + 1.6, 1.6, "#e4dfd0") + P(`M${x - 0.6} ${top - 1.2}h${w + 1.2}`, "none", 'stroke="#fff" stroke-width=".3"');
    for (let i = 0; i < 3; i++) t += R(x - 0.7 + i * ((w + 1.4) / 3 + 0.0), top - 3.2, (w + 1.4) / 5, 2, "#e4dfd0");
    t += P(`M${x + w * 0.5} ${top + 5}v4`, "none", 'stroke="#4a5068" stroke-width="0.9" stroke-linecap="round"') + P(`M${x + w * 0.5} ${top + 14}v3`, "none", 'stroke="#4a5068" stroke-width="0.8" stroke-linecap="round"');
    return t + blocks(x, top, w, bot - top, 4.4, 2.4, "#6a6a80", 0.18, x);
  };
  s += tower(6, 11, 36, 70) + tower(40, 15, 26, 70) + tower(80, 12, 38, 70);
  s += P(`M40 26h-2l2.2 -4.6l2.2 4.6zM79 38h-0.8l2.2 -5z`, "none");
  s += `<path d="M47.5 21.6V12" stroke="#5a4a3a" stroke-width=".5"/>` + pennant(47.6, 12, 11, 4.6, BLUE, BLUED, 1);
  s += `<path d="M86 33.8V25" stroke="#5a4a3a" stroke-width=".5"/>` + pennant(86.1, 25, 9, 4, BLUE, BLUED, 1);
  s += mist(u("m"), 56, 22, "#eaf2ff", 0.5);
  // the rampart: far parapet, walkway, and the front stone
  s += R(0, 66, 100, 5, "#c9c0aa") + R(0, 66, 100, 1, "#fff", 0, 'opacity=".5"');
  for (let i = 0; i < 9; i++) s += R(2 + i * 11.6, 61.6, 7, 4.6, "#d2c9b2") + R(2 + i * 11.6, 61.6, 7, 0.7, "#fff", 0, 'opacity=".6"');
  s += blocks(0, 66, 100, 5, 6, 2.5, "#6a5a4a", 0.25, 5);
  s += R(0, 71, 100, 22, `url(#${u("top")})`);
  s += blocks(0, 71, 100, 22, 7, 3, "#6a5a4a", 0.12, 7);
  // back rank (smaller), then front rank
  const COL = [["#2c4a8a", "#16264a"], ["#36485a", "#1a2430"], ["#4a3a28", "#241a10"], ["#28527a", "#12283c"]];
  for (let i = 0; i < 9; i++) {
    const c = COL[i % 4];
    s += tiny(5 + i * 11.4 + (i % 2) * 2, 76.5, 22 + (i * 7) % 3, c[0], { spearCol: "#d8dde6", head: "#d4dae6", shield: i % 3 === 0 ? "#f2ecd8" : BLUE });
  }
  s += mist(u("m3"), 70, 10, "#fff4d0", 0.25);
  for (let i = 0; i < 5; i++) {
    const c = COL[(i + 2) % 4];
    s += foot(12 + i * 19.5 + (i % 2) * 1.5, 90.5 - (i % 2) * 0.6, 37 + ((i * 3) % 3), { hose: i % 2 ? "#3a3a46" : "#4a3a2a", beard: i === 1 || i === 3 ? "#8a6a48" : null, cloth: c[0], clothD: c[1], metal: "#d4dae6", shield: i % 2 ? "#f2ecd8" : BLUE, emblem: i % 2 ? BLUE : "#f2ecd8", tilt: (i % 3) * 1.5 - 1.5, len: 30, plume: i % 2 ? "#f2ecd8" : "#c8d4f0", rim: "#fff0c0", step: i % 2 });
  }
  // front stone edge + merlons in the foreground (left and right)
  s += R(0, 91, 100, 19, `url(#${u("wall")})`) + R(0, 91, 100, 1.4, "#fff6dc", 0, 'opacity=".7"');
  s += blocks(0, 92, 100, 18, 8, 3.2, "#000", 0.25, 9);
  s += hatch(2, 30, 0, 92, 100, 18, "#000", 0.2, 0.3, 4, -0.1);
  s += sparks(3, 6, 10, 20, 90, 60, "#fff6c0", 0.3);
  return finish(s, { vig: 0.55 });
};

// an archer in profile facing right, hips at (x, y), `h` = full standing height. Hips -> torso -> shoulder joint -> neck -> head; both arms from the shoulder.
function archer(x, y, h, o = {}) {
  const { cloth = "#2a3a5a", clothD = "#14182a", cape = "#4a2a32", skin = "#d0a080", rim = "#ffb060", ang = 42, helm = "#6a7284", draw = 1, hood = false, flip = 1, leather = "#5a3a22" } = o;
  const k = h / 20, th = (ang * Math.PI) / 180, c = Math.cos(th), sn = Math.sin(th);
  const SH = [0.8, -15.6]; // shoulder joint
  const H = [SH[0] + 8.4 * c, SH[1] - 8.4 * sn - 0.6]; // bow hand
  const n = [sn, c];
  const T1 = [H[0] + n[0] * 8 - c * 1.6, H[1] + n[1] * 8 + sn * 1.6], T2 = [H[0] - n[0] * 8 - c * 1.6, H[1] - n[1] * 8 + sn * 1.6];
  const D = [1.6 - 0.6 * c * draw, -18 + 0.2 * sn]; // string hand at the cheek
  const arm = (pts, w, col) => `<path d="${pts}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  let g = "";
  // cloak and quiver behind
  g += `<path d="M-2 -16.4C-7 -15 -9.6 -9 -10.6 -2C-7.4 -4.6 -4 -5.6 -1.4 -5.4Z" fill="${cape}" stroke="#00000066" stroke-width="0.25"/><path d="M-3 -14C-6 -11 -7.6 -7 -8.6 -3.6" stroke="#000" stroke-width=".3" opacity=".3" fill="none"/>`;
  g += `<g transform="rotate(-22 -3.4 -13)"><path d="M-5.2 -19.6l-0.6 6.4h3.2l-0.2 -6.4Z" fill="${leather}" stroke="#000" stroke-width=".25"/><path d="M-5.4 -20.4l0.3 1M-4.4 -20.6l0 1.2M-3.4 -20.4l-0.3 1" stroke="#e8d8b0" stroke-width=".6" stroke-linecap="round"/><path d="M-5.6 -16.6h3.6" stroke="#2a1a10" stroke-width=".4"/></g>`;
  // legs
  g += PS("M-2.6 -9.6L-3.8 -0.4L-0.8 -0.4L0.2 -9.6Z", clothD, "#000", 0.2) + PS("M0 -9.6L2.8 -0.4L5.4 -0.4L2.6 -9.6Z", cloth, "#000", 0.2);
  // bow arm (far) first
  g += arm(`M${SH[0]} ${SH[1]}L${fx(SH[0] + (H[0] - SH[0]) * 0.55)} ${fx(SH[1] + (H[1] - SH[1]) * 0.55)}L${fx(H[0])} ${fx(H[1])}`, 1.9, mix(cloth, "#000000", 0.3));
  // torso with a belt and a lit front edge
  g += PS("M-3.4 -9.2C-4.2 -12 -4 -14.6 -2.8 -16.8C-1 -17.8 2 -17.6 3.2 -16C4 -14 3.6 -11 2.8 -9.2Z", cloth, "#000", 0.25);
  g += P("M1 -17.4C2.6 -17.2 3.4 -16.2 3.2 -16C4 -14 3.6 -11 2.8 -9.2L1 -9.2C1.8 -11.6 1.8 -14.6 1 -17.4Z", "#000", 'opacity=".3"');
  g += `<path d="M-3.4 -9.8L2.8 -9.8" stroke="${leather}" stroke-width="0.9"/><path d="M3.2 -16C4 -14 3.6 -11 2.8 -9.4" stroke="${rim}" stroke-width="0.5" fill="none"/><path d="M-3 -16L2.4 -10.6" stroke="${leather}" stroke-width="0.5" opacity=".8"/>`;
  g += C(SH[0] - 0.2, SH[1], 2, cloth, 'stroke="#00000066" stroke-width=".25"') + `<path d="M-1 -16.8C0 -17.6 1.4 -17.6 2.2 -16.8" stroke="${rim}" stroke-width="0.4" fill="none"/>`;
  // neck (before the head), head, hood or helm
  g += P("M-0.6 -16.2C-0.8 -17.4 -0.6 -18.6 -0.2 -19.2L2 -18.8C2.2 -18 2.2 -17.2 2.4 -16.2Z", skin) + P("M1.2 -16.4C1.8 -17.2 2 -18 2 -18.8L2.4 -16.2Z", "#000", 'opacity=".2"');
  g += C(1.2, -20.6, 2.2, skin);
  g += `<path d="M2.8 -20.6l0.9 0.9-0.8 0.5" stroke="#00000055" stroke-width="0.3" fill="none"/><path d="M2 -21.3c0.5 -0.3 1 -0.2 1.3 0.2" stroke="#201410" stroke-width="0.35" fill="none"/><path d="M0.6 -19.2C1.4 -18.4 2.6 -18.6 3 -19.4" stroke="#00000044" stroke-width="0.3" fill="none"/>`;
  g += hood
    ? PS("M-1.4 -20.4C-1.8 -24 1.6 -24.6 3 -22.4C2 -22.4 1 -21.8 0.6 -20.6L-0.4 -18.8C-1.6 -18.6 -2 -19.6 -1.4 -20.4Z", cape, "#000", 0.25)
    : PS("M-1 -21C-1.4 -24 2 -24.6 3.2 -22.4L3 -21.6L1.4 -21.6L0.6 -22.2L-0.4 -21.4Z", helm, "#000", 0.25) + `<path d="M-1 -22.6C0 -24 1.8 -24.2 2.8 -23" stroke="${rim}" stroke-width="0.4" fill="none"/>`;
  g += `<path d="M-1 -19.4C-2 -18.4 -2.6 -17 -2.6 -15.6" stroke="${cape}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
  // bow, string, arrow
  const mid = [H[0] + c * 1.4, H[1] - sn * 1.4];
  const bowD = `M${fx(T1[0])} ${fx(T1[1])}Q${fx(mid[0] + c * 2.4)} ${fx(mid[1] - sn * 2.4)} ${fx(T2[0])} ${fx(T2[1])}`;
  g += `<path d="${bowD}" stroke="#2a1a10" stroke-width="1" fill="none" stroke-linecap="round"/><path d="${bowD}" stroke="${rim}" stroke-width="0.25" opacity=".8" fill="none"/>`;
  g += `<path d="M${fx(T1[0])} ${fx(T1[1])}L${fx(D[0])} ${fx(D[1])}L${fx(T2[0])} ${fx(T2[1])}" stroke="#e8d8b0" stroke-width="0.22" fill="none"/>`;
  g += `<path d="M${fx(D[0])} ${fx(D[1])}L${fx(H[0] + c * 4)} ${fx(H[1] - sn * 4)}" stroke="#d8c8a0" stroke-width="0.45"/><path d="M${fx(H[0] + c * 4)} ${fx(H[1] - sn * 4)}l${fx(c * 1.8 + sn * 0.6)} ${fx(-sn * 1.8 + c * 0.6)}l${fx(-sn * 1.2)} ${fx(-c * 1.2)}z" fill="#e8edf5"/>`;
  g += C(H[0], H[1], 1.1, skin);
  // near arm: shoulder -> elbow (behind) -> hand at the cheek
  g += arm(`M${SH[0]} ${SH[1]}L${fx(-3 + 0.4 * c)} ${fx(-17.4 + 0.4 * sn)}L${fx(D[0])} ${fx(D[1] + 0.6)}`, 2.2, cloth) + C(D[0], D[1] + 0.6, 1, skin);
  g += `<path d="M${SH[0]} ${SH[1] - 0.6}L${fx(-3 + 0.4 * c)} ${fx(-17.8 + 0.4 * sn)}" stroke="${rim}" stroke-width="0.3" opacity=".7"/>`;
  return `<g transform="translate(${fx(x)} ${fx(y)}) scale(${flip * k} ${k})">${g}</g>`;
}
// a flying arrow with a tail, centred on (x, y), angle in degrees (0 = right, -90 = up)
const arrow = (x, y, a, len = 4, col = "#1a1420") => `<g transform="translate(${fx(x)} ${fx(y)}) rotate(${fx(a)})"><path d="M${-len / 2} 0H${len / 2}" stroke="${col}" stroke-width="0.35" stroke-linecap="round"/><path d="M${len / 2} 0l-0.9 -0.5v1z" fill="${col}"/><path d="M${-len / 2} 0l-0.8 -0.6M${-len / 2} 0l-0.8 0.6M${-len / 2 + 0.7} 0l-0.8 -0.6M${-len / 2 + 0.7} 0l-0.8 0.6" stroke="${col}" stroke-width="0.25"/></g>`;
// smoke: soft dark billows lit from below
function smoke(id, x, y, w, h, dark, lit, seed = 1) {
  const r = rng(seed);
  let o = "";
  for (let i = 0; i < 9; i++) {
    const t = i / 8, cx = x + (r() - 0.5) * w * 0.4 + t * w * 0.3, cy = y - t * h, rr = w * (0.2 + 0.18 * t + r() * 0.08);
    o += C(cx, cy, rr, dark, 'opacity=".55"') + C(cx - rr * 0.15, cy + rr * 0.3, rr * 0.7, lit, `opacity="${fx(0.3 * (1 - t))}"`);
  }
  return o;
}

// ===============================================================================================================
// ARCHERS: a rank of archers loosing a volley over a wall into the dusk, fire on the horizon
// ===============================================================================================================
SCENES["archers"] = () => {
  const u = ids("archers");
  let s = defs(
    lin(u("sky"), [[0, "#161a48"], [0.35, "#5a2e6a"], [0.62, "#c0545a"], [0.82, "#ff9a4a"], [1, "#ffd078"]]),
    rad(u("fire"), [[0, "#ffd58a", 0.95], [0.3, "#ff8a3a", 0.55], [1, "#ff5a2a", 0]]),
    lin(u("wall"), [[0, "#3c2c44"], [0.5, "#241a2c"], [1, "#14101a"]]),
    lin(u("wallL"), [[0, "#ff9a5a", 0.55], [1, "#ff9a5a", 0]], 1, 0, 0, 0)
  );
  s += `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  s += stars(7, 22, 26);
  s += E(62, 66, 70, 34, `url(#${u("fire")})`);
  s += clouds(3, 30, 5, "#5a2a5a", 0.5, 1.2) + clouds(4, 44, 5, "#c0545a", 0.35, 1.4);
  s += smoke("", 72, 62, 22, 40, "#3a2038", "#ff9a4a", 3) + smoke("", 38, 60, 16, 30, "#3a2038", "#ff9a4a", 5);
  s += ridge(14, 60, 4, "#2c1a3a", { rim: "#ff9a5a", n: 5 });
  // besiegers: towers, ladders, fires
  const tower = (x, y, h, w) => P(`M${x} ${y}V${y - h}H${x + w}V${y}Z`, "#1c1224") + P(`M${x - 0.6} ${y - h}h${w + 1.2}v-1.4h-${w + 1.2}z`, "#1c1224") + P(`M${x + w} ${y - h}V${y}H${x + w - 0.8}V${y - h}Z`, "#ff9a5a", 'opacity=".5"') + `<path d="M${x + w * 0.5} ${y - h * 0.6}v${h * 0.2}" stroke="#ff9a3a" stroke-width="0.8"/>` + C(x + 1, y, 1.3, "#0c0810") + C(x + w - 1, y, 1.3, "#0c0810");
  s += tower(78, 64, 14, 6) + tower(63, 63, 9, 4.4) + tower(90, 63, 8, 4);
  for (let i = 0; i < 7; i++) s += flame(50 + ((i * 29) % 50), 62 + (i % 3) * 1.4, 3 + (i % 4) * 1.2, "#ff6a1a", "#ffd45a");
  for (let i = 0; i < 11; i++) s += tiny(8 + i * 8, 64.6 + (i % 3) * 0.7, 2.6, "#1a1020", { sp: i % 2 === 0, spearCol: "#c88a60", head: "#2a1a28" });
  s += mist(u("mf"), 60, 10, "#ff9a5a", 0.4);
  // the volley: arrows on arcs rising from the archers
  const r = rng(9);
  for (let i = 0; i < 28; i++) {
    const x0 = 12 + r() * 40, a = 38 + r() * 6, t = r();
    const x = x0 + t * (40 + r() * 20), y = 70 - Math.sin(t * 3.0) * (36 + r() * 12) * (0.4 + t * 0.5) - t * 8;
    const ang = -50 + t * 100 + (r() - 0.5) * 8;
    s += arrow(x, y, ang, 2.8 + r() * 1.6, "#14101c");
  }
  // wall with archers
  const A = (x, y, h, ang, c) => archer(x, y, h, { ang, cloth: c[0], clothD: c[1], cape: c[2], hood: c[3] });
  s += A(70, 96, 22, 46, ["#2a2f48", "#14182a", "#4a2a32", false]) + A(57, 96, 24, 44, ["#2a3a48", "#10202a", "#2a2a3a", true]);
  s += P(`M0 86L0 110H100V92H80V86H71V92H53V86H44V92H26V86H17V92H8V86Z`, `url(#${u("wall")})`);
  s += archer(46, 100, 34, 40, { cloth: "#2c3250", clothD: "#14182a", cape: "#5a2a30", hood: true });
  s += archer(20, 101, 40, 48, { cloth: "#33385a", clothD: "#171a2c", cape: "#3a2a3a", helm: "#7a8296" });
  s += P(`M0 90L0 110H100V93H92V88H83V93H62V88H53V93H33V88H24V93H10V88H0Z`, "#0e0a14");
  s += P(`M0 88h10M24 88h9M53 88h9M83 88h9`, "none", 'stroke="#ff9a5a" stroke-width=".6" opacity=".7"');
  s += blocks(0, 89, 100, 21, 7, 3.2, "#ff9a5a", 0.12, 4);
  s += sparks(6, 18, 10, 40, 100, 90, "#ffb060", 0.3);
  return finish(s, { vig: 0.7 });
};


// sample a cubic Bezier into n+1 points
const bez = (p0, p1, p2, p3, n = 14) => {
  const o = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, d = t ** 3;
    o.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
  }
  return o;
};
// a tapered ribbon along a polyline (width w0 at the start, w1 at the end): returns a closed path `d`
function ribbonD(pl, w0, w1) {
  const n = pl.length, L = [], Rr = [];
  for (let i = 0; i < n; i++) {
    const a = pl[Math.max(0, i - 1)], b = pl[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * (i / (n - 1))) / 2;
    L.push([pl[i][0] - (dy / l) * w, pl[i][1] + (dx / l) * w]);
    Rr.push([pl[i][0] + (dy / l) * w, pl[i][1] - (dx / l) * w]);
  }
  return pts(L) + Rr.reverse().map(([x, y]) => `L${f1(x)} ${f1(y)}`).join("") + "Z";
}
const ribbon = (pl, w0, w1, fill, stroke = "none", sw = 0.3, extra = "") => `<path d="${ribbonD(pl, w0, w1)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" ${extra}/>`;
// A great war-oliphant (mumak) facing left, feet on y=0, ~40 tall; scaled by s. gid unique; tower = howdah with archers.
function oliphant(gid, x, y, s, o = {}) {
  const { skin = "#6a5a54", rim = "#ff9a50", cloth = "#8a1c14", trim = "#d8a640", tower = true, dir = 1, kind = 0, men = true } = o;
  let g = defs(vgrad(gid, skin, 0.22, 0.5));
  const T = `url(#${gid})`, dk = mix(skin, "#000000", 0.5), md = mix(skin, "#000000", 0.25);
  // far legs
  g += PS(`M-5 -14L-5.6 -1.4L-6 0H-15.4L-15.6 -2L-15 -14Z`, dk, "#000", 0.3) + PS(`M12 -14L12.4 -1.4L12.4 0H22.4L22 -2L22.4 -14Z`, dk, "#000", 0.3);
  // one silhouette: head, back, rump, hind leg, belly, front leg, chest
  const body = `M-26 -38C-22 -40.4 -14 -41 -6 -40.6C4 -40.8 14 -40 21 -36C27 -33 29.4 -27 28 -20C27.6 -16 26.4 -12 26 -6L26 0H13.6L13.6 -6.4C13.4 -10 12 -12 9 -12.4C3 -12.8 -2 -12 -6.6 -13.2L-7 -5L-6.6 0H-18.4L-18.2 -6L-19 -14C-20.6 -18 -22 -20 -26 -21C-30 -22 -33 -24 -33 -30C-32.6 -34.6 -30 -37 -26 -38Z`;
  g += PS(body, T, "#000000aa", 0.4);
  // shading: belly, hindquarter, under the chin; back light
  g += P(`M-19 -14C-14 -9 0 -9 9 -10C14 -9.4 20 -9 26 -8L26 -12C20 -10 12 -12 9 -12.4C3 -12.8 -2 -12 -6.6 -13.2Z`, "#000", 'opacity=".28"');
  g += P(`M28 -20C27.6 -16 26.4 -12 26 -6L26 0H20L21.4 -8C24 -12 26 -16 26 -22Z`, "#000", 'opacity=".3"');
  g += `<path d="M-26 -38C-22 -40.4 -14 -41 -6 -40.6C4 -40.8 14 -40 21 -36C25 -34 27.6 -31 28.4 -27" stroke="${rim}" stroke-width="0.8" fill="none" opacity=".85"/>`;
  g += `<path d="M-18 -14L-18.6 -5.6M13.6 -6.4L13.4 -12" stroke="${rim}" stroke-width="0.5" opacity=".6"/>`;
  // knee, leg and body wrinkles, toenails
  g += `<path d="M-18.6 -9C-14 -7.6 -9.6 -8 -7 -9.4M13.8 -8C18 -6.4 22 -6.8 25.8 -8.4M-18 -17C-13 -15 -9 -16 -6.8 -17.6M14 -33C16 -28 16 -22 14 -16M20 -30C22 -26 22 -21 20 -16M-4 -38C-4 -32 -2 -26 -4 -20" stroke="#000" stroke-width="0.35" opacity=".28" fill="none"/>`;
    // cloth, harness
  g += PS(`M-9 -40C-1 -42 12 -41.4 20 -37L25 -17C18 -11 2 -11 -6 -14Z`, cloth, "#2a0804", 0.4);
  g += P(`M-9 -40C-1 -42 12 -41.4 20 -37L21 -33C12 -37 -1 -37 -8.6 -33Z`, "#fff", 'opacity=".16"') + P(`M4 -40.4V-12L25 -17L20 -37Z`, "#000", 'opacity=".25"');
  g += `<path d="M-6 -14C2 -11 18 -11 25 -17" stroke="${trim}" stroke-width="1.1" fill="none"/><path d="M-6 -14l-1 3.6M-2 -12.6l-0.8 3.6M2 -12l-0.6 3.6M6 -11.6l-0.4 3.6M10 -11.6l-0.2 3.6M14 -12l0 3.6M18 -12.8l0.2 3.6M22 -14.2l0.4 3.4" stroke="${trim}" stroke-width="0.5"/>`;
  g += `<path d="M-1 -41V-12.6M8 -41.4V-11.6M16 -40.6V-12.6" stroke="${trim}" stroke-width="0.45" opacity=".8"/>` + C(8, -28, 2, trim, 'stroke="#2a0804" stroke-width=".3"') + C(8, -28, 0.8, cloth);
  // leg shading (a lit front edge, a shadow side) and a far leg showing between them
  g += P(`M-7 -14L-6.6 0H-12L-11 -14Z`, "#000", 'opacity=".22"') + P(`M26 -14L26 0H19.6L20.4 -14Z`, "#000", 'opacity=".22"');
  g += E(-12.4, -0.6, 6.4, 1.6, "#c0b2a0") + E(19.8, -0.6, 6.4, 1.6, "#c0b2a0");
  // ear
  g += PS(`M-22 -36C-14 -42 -5 -34 -7.4 -22C-9 -15.4 -14 -16 -17 -20.6C-20 -25 -22 -30 -22 -36Z`, md, "#000000aa", 0.4);
  g += P(`M-19 -33C-13 -37 -8 -31 -9.6 -22.6C-11 -18.4 -14.6 -19 -16.6 -22C-18.6 -26 -19 -29 -19 -33Z`, "#9a7a76", 'opacity=".55"') + `<path d="M-18 -31C-13 -31 -10 -27 -10 -22M-17.6 -26C-14 -26 -12 -23 -12 -19.6" stroke="#000" stroke-width="0.3" opacity=".3" fill="none"/>`;
  g += `<path d="M-22 -36C-14 -42 -5 -34 -7 -26" stroke="${rim}" stroke-width="0.5" opacity=".7" fill="none"/>`;
  // eye, brow, wrinkles
  g += `<path d="M-30 -29q1.7 -1.3 3.4 0" stroke="#150c0a" stroke-width="0.7" fill="none"/>` + C(-28.3, -28, 0.6, "#1a100c") + `<path d="M-32 -34C-29 -33 -27 -31 -26 -29M-33 -26C-30 -25 -28 -24 -26 -22" stroke="#000" stroke-width="0.3" opacity=".3" fill="none"/>`;
  // trunk (raised) and tusk
  const tr = bez([-31, -24], [-40, -22], [-46, -30], [-44.4, -38], 16).concat(bez([-44.4, -38], [-43.4, -43.4], [-38.6, -45], [-36.4, -41.4], 8).slice(1));
  g += ribbon(tr, 8.4, 2.2, T, "#000000aa", 0.4);
  g += `<path d="${pts(tr.map(([a, b], i) => [a - (i < 14 ? 1.7 : 0.6), b]).slice(0, 14))}" stroke="${rim}" stroke-width="0.5" fill="none" opacity=".7"/>`;
  g += `<path d="M-33.6 -22C-35.6 -22 -37.4 -23 -38.8 -24.4M-39 -28.8C-40.6 -28 -42 -26.6 -42.8 -25M-41 -34C-42.4 -33.6 -43.8 -33 -44.6 -32M-37 -38.6C-38.4 -38 -39.4 -37 -40 -36" stroke="#000" stroke-width="0.3" opacity=".4" fill="none"/>`;
  const tk = bez([-30, -20], [-36, -14], [-44, -11], [-48, -19], 14);
  g += ribbon(tk, 2.8, 0.5, "#f1e8d2", "#00000066", 0.3) + `<path d="${pts(tk.slice(1, 11).map(([a, b]) => [a + 0.5, b - 0.7]))}" stroke="#fff" stroke-width="0.35" opacity=".8" fill="none"/>`;
  g += `<path d="M-37.6 -13.6l-0.3 3" stroke="${trim}" stroke-width="1.3"/>`;
  if (tower) {
    g += P(`M-9 -42H18V-39.4H-9Z`, "#3a2416") + PS(`M-7 -56H16L17.6 -41.4H-8.6Z`, "#4a2e1c", "#1a0e08", 0.3) + P(`M-7 -56H0L0 -41.4H-8.6Z`, "#fff", 'opacity=".12"') + P(`M4 -56H16L17.6 -41.4H4Z`, "#000", 'opacity=".25"');
    g += P(`M-9.4 -56.4L4.5 -63.4L18 -56.4Z`, cloth, 'stroke="#2a0804" stroke-width=".3"') + `<path d="M-9.4 -56.4L4.5 -63.4L18 -56.4" stroke="${trim}" stroke-width=".5" fill="none"/>`;
    g += `<path d="M-6 -53V-43M-1 -53V-43M4 -53V-43M9 -53V-43M14 -53V-43M-7.4 -47.6H16.6" stroke="#1a0e08" stroke-width="0.4" opacity=".6"/>`;
    g += P(`M-5.6 -52.6V-46H-0.6V-52.6Z`, "#ff8a3a", 'opacity=".5"');
    if (men) g += archer(2, -46, 13, { flip: -1, ang: 35, cloth: "#2a1a14", clothD: "#180e08", cape: "#5a1a14", helm: "#4a3a3a" }) + archer(11, -46, 12, { flip: -1, ang: 50, cloth: "#2a1a14", clothD: "#180e08", cape: "#5a1a14", helm: "#4a3a3a" });
    g += `<path d="M4.5 -63.4V-71" stroke="#2a1a10" stroke-width=".5"/>` + pennant(4.5, -71, 8, 3.6, cloth, "#2a0804", -1);
  }
  g += `<path d="M27.6 -28C31 -26 32 -20 30 -12" stroke="${dk}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
  return `<g transform="translate(${fx(x)} ${fx(y)}) scale(${dir * s} ${s})">${g}</g>`;
}

// ===============================================================================================================
// OLIPHAUNTS: two great war-oliphants with towers and archers cross a burning plain
// ===============================================================================================================
SCENES["oliphaunts"] = () => {
  const u = ids("oliphaunts");
  let s = defs(
    lin(u("sky"), [[0, "#220a0c"], [0.35, "#7a1e14"], [0.65, "#e0601e"], [0.85, "#ffa848"], [1, "#ffd070"]]),
    lin(u("gr"), [[0, "#6a2a14"], [0.3, "#3a1a10"], [1, "#150a08"]]),
    rad(u("fire"), [[0, "#ffe09a", 0.95], [0.3, "#ff9a3a", 0.5], [1, "#ff6a1a", 0]])
  );
  s += `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  s += E(55, 62, 80, 36, `url(#${u("fire")})`);
  s += clouds(3, 24, 5, "#3a1010", 0.55, 1.3) + clouds(6, 38, 5, "#8a2a14", 0.4, 1.4);
  s += smoke("", 85, 66, 28, 56, "#2a0c0c", "#ff9a3a", 4) + smoke("", 14, 66, 20, 40, "#2a0c0c", "#ff9a3a", 8);
  s += ridge(19, 62, 4, "#4a1a14", { rim: "#ff9a50", n: 5 });
  s += mist(u("m"), 58, 14, "#ff8a3a", 0.5);
  s += P("M0 66C30 64 60 67 100 65L100 110L0 110Z", `url(#${u("gr")})`);
  s += hatch(3, 60, 0, 68, 100, 40, "#ff8a3a", 0.25, 0.3, 3, -0.1);
  for (let i = 0; i < 16; i++) s += flame(3 + ((i * 29) % 96), 66.5 + (i % 4) * 0.8, 2.6 + (i % 5) * 1.1, "#ff5a1a", "#ffd45a");
  // far host
  for (let i = 0; i < 14; i++) s += tiny(4 + i * 7, 68 + (i % 3) * 0.8, 3, "#1a0a0c", { spearCol: "#d89a60", head: "#2a1414" });
  // second oliphant behind, then the great one
  s += oliphant(u("g2"), 24, 76, 0.42, { skin: "#5a4a48", tower: true, men: false });
  s += mist(u("m2"), 62, 14, "#ff8a3a", 0.35);
  s += oliphant(u("g1"), 66, 91, 0.8, { skin: "#6a5a54", tower: true });
  // tiny defenders and fallen at the feet
  const F = [[20, 92, 7], [30, 95, 9], [40, 93, 6], [52, 98, 8], [80, 97, 8], [91, 94, 7]];
  for (const [x, y, h] of F) s += tiny(x, y, h, "#0e0608", { spearCol: "#ffcf80", head: "#1c1012", dir: x > 55 ? -1 : 1 });
  s += flame(14, 96, 6) + flame(88, 98, 5);
  s += E(50, 100, 60, 6, "#ff6a1a", 'opacity=".25" filter="url(#k-blur5)"');
  s += sparks(4, 36, 0, 40, 100, 100, "#ffc060", 0.3) + embers(5, 20, "#ffb050", 20, 90);
  return finish(s, { vig: 0.75 });
};

// a bat-like wing: arm from the shoulder S through the wrist Wr, fingers to `tips`, scalloped membrane back to `root`
function wing(S, Wr, tips, root, fill, bone, vein, sc = 0.28) {
  let d = `M${S[0]} ${S[1]}L${Wr[0]} ${Wr[1]}`;
  let prev = Wr;
  for (const t of tips) {
    const mx = (prev[0] + t[0]) / 2, my = (prev[1] + t[1]) / 2;
    d += `L${t[0]} ${t[1]}`;
    prev = t;
  }
  // scalloped lower edge from the last tip back to the root via the tips in reverse (curved inward)
  let edge = "";
  const all = [...tips, root];
  d = `M${S[0]} ${S[1]}L${Wr[0]} ${Wr[1]}L${tips[0][0]} ${tips[0][1]}`;
  for (let i = 0; i < all.length - 1; i++) {
    const a = all[i], b = all[i + 1];
    const mx = (a[0] + b[0]) / 2 + (Wr[0] - (a[0] + b[0]) / 2) * sc, my = (a[1] + b[1]) / 2 + (Wr[1] - (a[1] + b[1]) / 2) * sc;
    d += `Q${fx(mx)} ${fx(my)} ${b[0]} ${b[1]}`;
  }
  d += `L${S[0]} ${S[1]}Z`;
  let o = `<path d="${d}" fill="${fill}" stroke="#00000099" stroke-width="0.3" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#c8b8ff" stroke-width="0.4" stroke-linejoin="round" opacity=".55"/>`;
  o += `<path d="${tips.map((t) => `M${Wr[0]} ${Wr[1]}L${t[0]} ${t[1]}`).join("")}" stroke="${bone}" stroke-width="0.7" stroke-linecap="round" fill="none"/>`;
  o += `<path d="${tips.map((t) => `M${fx(Wr[0] + (t[0] - Wr[0]) * 0.3)} ${fx(Wr[1] + (t[1] - Wr[1]) * 0.3)}L${fx(S[0] + (t[0] - S[0]) * 0.55)} ${fx(S[1] + (t[1] - S[1]) * 0.55)}`).join("")}" stroke="${vein}" stroke-width="0.3" fill="none" opacity=".6"/>`;
  o += `<path d="M${S[0]} ${S[1]}L${Wr[0]} ${Wr[1]}" stroke="${bone}" stroke-width="1.7" stroke-linecap="round"/>` + C(Wr[0], Wr[1], 1.3, bone);
  return o;
}
// lightning bolt from (x, y) downwards
function bolt(x, y, seed, len = 40, col = "#e8f0ff") {
  const r = rng(seed);
  let px = x, py = y, d = `M${x} ${y}`;
  for (let i = 0; i < 7; i++) {
    px += (r() - 0.45) * 9; py += len / 7;
    d += `L${fx(px)} ${fx(py)}`;
  }
  return `<path d="${d}" stroke="${col}" stroke-width="1.6" fill="none" opacity=".35" filter="url(#k-blur1)"/><path d="${d}" stroke="#fff" stroke-width="0.5" fill="none" stroke-linejoin="round"/>`;
}

// flame licks: n curling tongues between x0 and x1 on baseline y, layered red / orange / yellow (a livelier flame than kit.flame)
function blaze(seed, x0, x1, y, hmin, hmax, n, pal = ["#c8300c", "#ff7a1a", "#ffd45a"], o = 1) {
  const r = rng(seed);
  let out = "";
  const tongue = (x, h, lean, w, col, op) => `<path d="M${fx(x - w)} ${fx(y)}C${fx(x - w * 1.1)} ${fx(y - h * 0.4)} ${fx(x + lean * 0.3 - w * 0.2)} ${fx(y - h * 0.62)} ${fx(x + lean)} ${fx(y - h)}C${fx(x + lean * 0.6 + w * 0.7)} ${fx(y - h * 0.55)} ${fx(x + w * 1.3)} ${fx(y - h * 0.3)} ${fx(x + w)} ${fx(y)}Z" fill="${col}" opacity="${op}"/>`;
  for (let i = 0; i < n; i++) {
    const x = x0 + (x1 - x0) * (i + r() * 0.8) / n, h = hmin + r() * (hmax - hmin), lean = (r() - 0.5) * h * 0.5, w = h * 0.17;
    out += tongue(x, h, lean, w, pal[0], o) + tongue(x + lean * 0.05, h * 0.72, lean * 0.7, w * 0.78, pal[1], o) + tongue(x + lean * 0.1, h * 0.4, lean * 0.4, w * 0.5, pal[2], o);
  }
  return out;
}

// ===============================================================================================================
// NAZGUL ON A FELL BEAST: sweeping above a battlefield, storm above and fire below
// ===============================================================================================================
SCENES["nazgul-bird"] = () => {
  const u = ids("nazgul-bird");
  let s = defs(
    lin(u("sky"), [[0, "#0e1022"], [0.4, "#2a3050"], [0.7, "#5a3a4a"], [1, "#c05a30"]]),
    lin(u("wm"), [[0, "#5a4a72"], [0.6, "#3e2a44"], [1, "#7a3a2a"]]),
    lin(u("wf"), [[0, "#2a2238"], [1, "#4a2a30"]]),
    lin(u("sk"), [[0, "#5a4e70"], [0.5, "#2c2236"], [1, "#4a2428"]]),
    rad(u("fire"), [[0, "#ffd08a", 0.9], [0.35, "#ff7a2a", 0.5], [1, "#ff5a1a", 0]]),
    rad(u("fl"), [[0, "#e8f0ff", 0.9], [0.4, "#a8b8ff", 0.4], [1, "#9ab0ff", 0]])
  );
  s += `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  s += E(66, 34, 56, 34, `url(#${u("fl")})`) + E(78, 14, 40, 26, `url(#${u("fl")})`);
  s += clouds(3, 18, 6, "#1a1c34", 0.7, 1.6) + clouds(5, 32, 6, "#3a3a5a", 0.6, 1.6) + clouds(6, 48, 6, "#6a3a40", 0.5, 1.5);
  s += E(50, 80, 70, 30, `url(#${u("fire")})`);
  s += bolt(88, 2, 3, 30) + bolt(8, 40, 5, 26, "#cfd8ff");
  s += clouds(8, 12, 5, "#101226", 0.6, 2);
  // battlefield below
  s += ridge(7, 74, 4, "#20121a", { rim: "#ff8a3a", n: 5 });
  s += mist(u("m"), 70, 14, "#ff7a3a", 0.5);
  s += smoke("", 22, 76, 14, 26, "#1a0e14", "#ff8a3a", 3) + smoke("", 80, 78, 16, 30, "#1a0e14", "#ff8a3a", 7);
  for (let i = 0; i < 18; i++) s += tiny(2 + i * 5.6, 79 + (i % 3) * 1.8, 3.4 + (i % 2), "#10080c", { spearCol: "#e8a060", head: "#1a1014" });
  for (let i = 0; i < 12; i++) s += flame(5 + ((i * 23) % 92), 83 + (i % 3) * 2.6, 3 + (i % 4) * 1.4, "#ff5a1a", "#ffd45a");
  s += P("M0 88C20 86 60 89 100 87L100 110L0 110Z", "#0e0709") + hatch(2, 30, 0, 86, 100, 24, "#ff7a3a", 0.18, 0.3, 3, -0.1);
  s += `<g transform="translate(0 7)">`;
  // far wing (behind)
  s += wing([52, 40], [40, 62], [[16, 66], [24, 80], [40, 82], [54, 68]], [54, 50], `url(#${u("wf")})`, "#2a2030", "#6a4a5a", 0.3);
  // tail and hind legs
  const tail = bez([68, 46], [80, 44], [84, 54], [93, 51], 14);
  s += ribbon(tail, 7, 1.2, `url(#${u("sk")})`, "#00000088", 0.3) + P(`M92 50.6L97 47L96 53.4Z`, "#2a2030", 'stroke="#00000088" stroke-width=".3"');
  s += ribbon(bez([62, 48], [66, 54], [62, 58], [64, 64], 8), 4.5, 1.4, `url(#${u("sk")})`, "#00000088", 0.3) + `<path d="M64 64l-3 3M64 64l0.4 4M64 64l3 2" stroke="#c8b8a0" stroke-width="0.6" stroke-linecap="round"/>`;
  // torso
  s += PS(`M45 39C49 34 59 35 66 41C70 45 67 50 61 51.4C54 53 47 49 45 39Z`, `url(#${u("sk")})`, "#000", 0.4);
  s += `<path d="M45.6 37.6C50 34 59 35 66 41" stroke="#cfd8ff" stroke-width="0.9" fill="none" opacity=".9"/><path d="M45 44C48 50 56 55 64 52" stroke="#ff8a3a" stroke-width="0.7" fill="none" opacity=".8"/>`;
  s += `<path d="M48 36C52 40 52 46 49 50M55 36C58 40 58 46 56 52" stroke="#000" stroke-width="0.4" opacity=".4" fill="none"/>`;
  // forelimb
  s += ribbon(bez([47, 44], [44, 50], [46, 56], [42, 60], 8), 3.6, 1.2, `url(#${u("sk")})`, "#00000088", 0.3) + `<path d="M42 60l-3.4 1.4M42 60l-1.2 3.4M42 60l2 3" stroke="#c8b8a0" stroke-width="0.5" stroke-linecap="round"/>`;
  // neck and head
  const neck = bez([50, 42], [43, 38], [41, 28], [32, 30], 14);
  s += ribbon(neck, 11, 5.4, `url(#${u("sk")})`, "#000", 0.4);
  s += `<path d="${pts(neck.map(([a, b]) => [a, b - 3.4]).slice(1, 12))}" stroke="#9ab0ff" stroke-width="0.5" fill="none" opacity=".6"/>`;
  s += `<path d="M44 40C42 36 40 34 38 33M46 44C43 41 41 38 38 37" stroke="#000" stroke-width="0.4" opacity=".35" fill="none"/>`;
  // head: skull, beak, open jaw with teeth, horns
  s += PS(`M35 26.6C31 24.4 24 26.6 17 33L13.4 36.4L19 37L20 38.6L27 36.4L31.6 37C35.6 37 37 31.6 35 26.6Z`, `url(#${u("sk")})`, "#000", 0.4);
  s += PS(`M19 37.4L13.6 40.4L23 41.4L27 37Z`, "#1a1218", "#000", 0.3) + `<path d="M15 38.4l0.8 1.4M17.4 38.6l0.8 1.6M20 38.6l0.6 1.8M22.6 38.4l0.4 1.6" stroke="#e8e0d0" stroke-width="0.5" stroke-linecap="round"/><path d="M15.2 37l0.6 -1.2M17.8 36.4l0.5 -1.2M20.4 36l0.4 -1" stroke="#e8e0d0" stroke-width="0.45"/>`;
  s += PS(`M33.4 26C34 23 36.4 20.8 39 20.4C37.4 22.2 36.4 24 36 26.6Z`, "#2a2030", "#000", 0.3);
  s += `<path d="M30 30q2 -1.6 4 0" stroke="#000" stroke-width="0.7" fill="none"/>` + C(31.6, 30.4, 0.9, "#d8ff9a") + C(31.6, 30.4, 2.2, "#d8ff9a", 'opacity=".2"') + `<path d="M17 34L31 31.4" stroke="#9ab0ff" stroke-width="0.45" opacity=".7"/>`;
  s += `<path d="M18 36C21 36.6 24 36.4 27 35.4" stroke="#000" stroke-width="0.35" opacity=".5" fill="none"/>`;
  // near wing
  s += wing([54, 38], [68, 12], [[94, 22], [95, 38], [86, 50], [74, 55]], [66, 46], `url(#${u("wm")})`, "#2c2434", "#9a6a7a", 0.3);
  s += ``;
  s += glow(u("wl"), 82, 40, 16, "#ff7a2a", 0.25);
  s += `<g transform="translate(13 5)">`;
  // the Nazgul: one clean dark silhouette (cloak, hood, crown) and a raised sword clear of the beast's head
  s += `<path d="M46 32C53 35 60 34 69 29C65 37 60 42 55 45C61 45 66 43 71 40C65 49 56 50 49 46Z" fill="#0c0a12" stroke="#000" stroke-width=".3"/><path d="M50 36C55 38 61 37 66 34M52 41C57 43 62 42 67 39" stroke="#3a3a52" stroke-width=".35" fill="none"/><path d="M46 32C53 35 60 34 69 29" stroke="#9ab0ff" stroke-width=".4" fill="none" opacity=".7"/>`;
  s += PS(`M42 31C41 35 42 40 46 44L52 44C51 38 50 34 48 31Z`, "#100e18", "#000", 0.3) + `<path d="M42.4 32C41.6 36 42.4 40 45 43" stroke="#9ab0ff" stroke-width="0.4" fill="none" opacity=".7"/>`;
  s += PS(`M41.4 27C41.4 23.4 45.4 22.4 47.4 25.4C48.4 27 48 30 47.4 31.4L42 31.4Z`, "#0a080e", "#000", 0.3) + P(`M43 28.8C44.6 28.2 46 28.6 46.8 29.4C45.8 30.4 44 30.6 43 29.8Z`, "#7ac8ff") + C(44.6, 29.4, 1.7, "#7ac8ff", 'opacity=".25"');
  s += P(`M41.8 25.4L41 21.6L42.8 23.8L43.6 20.4L44.8 23.4L46.4 20.6L46.4 24L48 22.4L47.8 25.4Z`, "#1c1824", 'stroke="#000" stroke-width=".25"') + `<path d="M41 21.6L42.8 23.8L43.6 20.4L44.8 23.4L46.4 20.6" stroke="#9ab0ff" stroke-width="0.3" fill="none" opacity=".8"/>`;
  s += `<path d="M44 34L40.6 30L38.6 27.4" stroke="#100e18" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M38.6 28L35.6 8" stroke="#eef2f8" stroke-width="1.1" stroke-linecap="round"/><path d="M39 27.6L36 9" stroke="#7a88a8" stroke-width=".3"/><path d="M36.6 27.6l4.2 -1.4" stroke="#6a5a4a" stroke-width=".9"/>`;
  s += glow(u("sw"), 36, 12, 8, "#cfe0ff", 0.4);
  s += `</g>`;
  s += `</g>`;
  // foreground: broken standards and spears against the fire
  s += `<path d="M7 112L9 62M92 112L90 56M16 112L22 74M84 112L78 70" stroke="#0a0508" stroke-width="1.2" stroke-linecap="round"/>` + P(`M9 62C14 61 17 66 22 65C19 68 17 70 15 74C12 71 10 69 9 70Z`, "#0a0508") + P(`M90 56C85 55 82 60 77 59C80 62 82 64 84 68C87 65 89 63 90 64Z`, "#0a0508") + `<path d="M9 62C14 61 17 66 22 65" stroke="#ff8a3a" stroke-width="0.4" fill="none" opacity=".6"/>`;
  s += spear(22, 112, 24, 70, { shaft: "#0a0508", head: "#1a1014", w: 0.8, hl: 4 }) + spear(78, 112, 76, 66, { shaft: "#0a0508", head: "#1a1014", w: 0.8, hl: 4 });
  s += sparks(4, 26, 0, 40, 100, 90, "#ffb060", 0.3) + embers(6, 20, "#ffb050", 50, 95);
  return finish(s, { vig: 0.75 });
};

// ===============================================================================================================
// ATTACK TROLL: a huge armoured war troll swings a mace into a line of defenders
// ===============================================================================================================
SCENES["attack-troll"] = () => {
  const u = ids("attack-troll");
  let s = defs(
    lin(u("sky"), [[0, "#1c0a14"], [0.4, "#6a2020"], [0.75, "#d4602a"], [1, "#ffb050"]]),
    lin(u("sk"), [[0, "#8a9a78"], [0.5, "#5a6a52"], [1, "#2e382e"]], 0, 0, 1, 1),
    lin(u("sk2"), [[0, "#4a5a46"], [1, "#222a24"]]),
    lin(u("iron"), [[0, "#8a8e9a"], [0.5, "#4a4e5a"], [1, "#1c1e26"]], 0, 0, 1, 1),
    lin(u("gr"), [[0, "#5a2a14"], [1, "#140a08"]]),
    rad(u("fire"), [[0, "#ffd08a", 0.9], [0.4, "#ff7a2a", 0.45], [1, "#ff5a1a", 0]]),
    rad(u("hit"), [[0, "#fff6c0", 1], [0.3, "#ffb050", 0.7], [1, "#ff6a1a", 0]])
  );
  s += `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  s += E(30, 66, 60, 30, `url(#${u("fire")})`);
  s += clouds(3, 18, 6, "#2a0e12", 0.6, 1.8) + clouds(5, 34, 5, "#7a2a1a", 0.4, 1.6);
  s += smoke("", 14, 66, 22, 44, "#2a0c0c", "#ff8a3a", 2) + smoke("", 92, 66, 18, 30, "#2a0c0c", "#ff8a3a", 6);
  // burning gatehouse far behind
  s += P("M0 68V52L6 52V48L12 48V52L20 52V46L30 46V68Z", "#2a1418") + P("M0 68H100V74H0Z", "#2a1418") + R(8, 56, 5, 10, "#ff8a3a", 0, 'opacity=".7"') + R(22, 54, 4, 12, "#ff6a1a", 0, 'opacity=".7"') + flame(10, 56, 8) + flame(24, 54, 7);
  s += mist(u("m"), 62, 14, "#ff8a3a", 0.45);
  s += P("M0 70C30 68 60 72 100 69L100 110L0 110Z", `url(#${u("gr")})`) + hatch(2, 40, 0, 72, 100, 40, "#ff7a3a", 0.2, 0.3, 3, -0.1);
  s += E(26, 82, 36, 7, "#ff7a2a", 'opacity=".25" filter="url(#k-blur5)"');
  s += `<circle cx="22" cy="72" r="15" fill="url(#${u("hit")})"/>`;
  s += `<g transform="translate(26 67) scale(.88) translate(-26 -67)">`;
  // troll: legs
  const SK = `url(#${u("sk")})`, SK2 = `url(#${u("sk2")})`, IR = `url(#${u("iron")})`;
  s += ribbon(bez([80, 78], [88, 84], [88, 94], [92, 104], 8), 15, 10, SK2, "#000000aa", 0.4);
  s += ribbon(bez([62, 78], [54, 84], [56, 96], [48, 106], 8), 16, 11, SK, "#000000aa", 0.4);
  s += P("M42 106C44 100 54 100 58 104L60 108L40 108Z", "#4a5448", 'stroke="#000" stroke-width=".4"') + P("M86 106C88 100 98 100 102 104L100 108L84 108Z", "#3a4438", 'stroke="#000" stroke-width=".4"');
  // loincloth and belt
  s += PS("M58 74L90 72L92 88C84 90 70 90 60 88Z", "#3a2418", "#000", 0.4) + R(58, 72, 33, 5, "#1a1218", 0, 'stroke="#000" stroke-width=".3"');
  for (let i = 0; i < 6; i++) s += C(61 + i * 5.6, 74.6, 0.8, "#b8bcc8");
  s += `<path d="M62 78L60 90M72 78V92M82 78L84 90" stroke="#000" stroke-width=".4" opacity=".4"/>`;
  // far arm (upper hand) behind torso
  s += ribbon(bez([88, 48], [96, 40], [90, 28], [78, 24], 10), 13, 8, SK2, "#000000aa", 0.4);
  // torso
  s += PS("M54 52C58 42 86 38 94 48C99 60 96 72 90 78L60 78C52 70 50 60 54 52Z", SK, "#000000aa", 0.5);
  s += P("M80 42C90 42 97 52 96 62C95 70 92 76 88 78L74 78C86 70 90 56 80 42Z", "#000", 'opacity=".32"');
  s += P("M54 52C58 42 70 40 80 42C70 46 62 52 60 62C57 64 52 60 54 52Z", "#c8d8a8", 'opacity=".22"');
  s += `<path d="M62 56C68 60 74 60 80 56M62 64C68 68 76 68 82 64M72 50V70" stroke="#000" stroke-width="0.45" opacity=".35" fill="none"/>`;
  // breast plate strapped on
  s += PS("M64 50L86 50L88 66L76 72L62 66Z", IR, "#000", 0.5) + `<path d="M64 52L86 52M63 58L87 58M63 64L87 64" stroke="#000" stroke-width="0.4" opacity=".5"/><path d="M66 51.4L84 51.4" stroke="#ffcf90" stroke-width="0.5" opacity=".7"/>`;
  for (const [x, y] of [[66, 54], [76, 54], [84, 54], [67, 61], [84, 61], [70, 67], [80, 67]]) s += C(x, y, 0.8, "#c8ccd8", 'stroke="#000" stroke-width=".2"');
  s += `<path d="M60 50L72 78M92 50L80 78" stroke="#2a1a10" stroke-width="1.6" opacity=".9"/>`;
  // spiked pauldron
  s += PS("M48 50C50 42 62 40 64 48C64 54 54 56 48 50Z", IR, "#000", 0.5) + P("M48 50C50 42 62 40 64 48", "none", 'stroke="#ffcf90" stroke-width=".6"');
  for (const [x, y, a] of [[50, 44, -60], [56, 41, -90], [62, 43, -120]]) s += `<path d="M${x} ${y}l${fx(Math.cos((a * Math.PI) / 180) * -4)} ${fx(Math.sin((a * Math.PI) / 180) * 4)}" stroke="#b8bcc8" stroke-width="1.4" stroke-linecap="round"/>`;
  // head
  s += PS("M54 38C54 30 64 25 72 29C77 32 77 40 72 44C70 48 62 49 58 46C55 44 54 41 54 38Z", SK, "#000000aa", 0.5);
  s += P("M72 29C77 32 77 40 72 44C70 40 70 34 66 31Z", "#000", 'opacity=".3"');
  s += P("M54 36C58 33 64 33 70 36C66 36 60 37 56 40Z", "#1a2018", 'opacity=".75"') + `<path d="M55 37C60 35 66 35.4 71 37.4" stroke="#c8d8a8" stroke-width="0.4" opacity=".5" fill="none"/>`;
  s += C(60, 39.4, 1.2, "#ffd84a") + C(60, 39.4, 3, "#ffa820", 'opacity=".25"') + C(67, 39, 1, "#ffd84a") + `<path d="M58 38l4 1.6M69 38l-3 1.4" stroke="#000" stroke-width="0.6"/>`;
  s += P("M56 44C58 47 66 48 70 45L69 47C65 51 59 50 56 47Z", "#1a0e0c") + `<path d="M57.4 45l0.6 2.4M60 46l0.4 2.6M63 46.2l0.2 2.6M66 46l0 2.4" stroke="#e8e0c8" stroke-width="0.8" stroke-linecap="round"/><path d="M56.6 44.4L55 40.6M69 44L70.4 41" stroke="#e8e0c8" stroke-width="1.1" stroke-linecap="round"/>`;
  s += PS("M55 33C56 29 62 27 68 29L66 32C62 30 58 31 55 33Z", IR, "#000", 0.4) + `<path d="M58 29L56 24M64 28L64 23" stroke="#b8bcc8" stroke-width="1.2" stroke-linecap="round"/>`;
  s += P("M73 34L77 31L76 38Z", "#5a6a52", 'stroke="#000" stroke-width=".3"');
  // the swing: motion trail, shaft, hands, mace
  s += `<path d="M82 14C62 24 44 42 28 64" stroke="#ffd8a0" stroke-width="6" opacity=".12" fill="none" stroke-linecap="round" filter="url(#k-blur2)"/><path d="M80 16C62 28 46 44 30 64" stroke="#fff0d0" stroke-width="1.6" opacity=".3" fill="none" stroke-linecap="round"/>`;
  s += `<path d="M80 18L28 66" stroke="#3a2412" stroke-width="2.6" stroke-linecap="round"/><path d="M80 17L28 65" stroke="#8a5a30" stroke-width="0.6" opacity=".7"/>`;
  s += ribbon(bez([58, 52], [50, 60], [46, 60], [42, 56], 8), 11, 8, SK, "#000000aa", 0.4);
  s += C(42, 56, 4, SK, 'stroke="#000" stroke-width=".4"') + `<path d="M39.6 54.6l4 3M39.4 56.4l3.6 2.4" stroke="#000" stroke-width="0.35" opacity=".5"/>`;
  s += C(77, 24, 3.6, SK2, 'stroke="#000" stroke-width=".4"');
  // mace head
  s += `<g transform="translate(26 67)">` + C(0, 0, 7, IR, 'stroke="#000" stroke-width=".5"');
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; s += `<path d="M${fx(Math.cos(a) * 6)} ${fx(Math.sin(a) * 6)}l${fx(Math.cos(a) * 4.6)} ${fx(Math.sin(a) * 4.6)}" stroke="#aab0bc" stroke-width="1.5" stroke-linecap="round"/>`; }
  s += C(-2, -2, 2.4, "#fff", 'opacity=".35"') + `<path d="M-5 4C-2 7 3 7 5 4" stroke="#ff8a3a" stroke-width="0.8" fill="none" opacity=".8"/></g>`;
  s += `</g>`;
  s += sparks(7, 30, 6, 56, 36, 80, "#ffe090", 0.5);
  // defenders: shield line being smashed
  const D = [[7, 94, 28, "#2a54b8", "#3a4a6a"], [18, 96, 30, "#f2ecd8", "#2a3a5a"], [38, 90, 26, "#2a54b8", "#4a3a28"]];
  s += foot(38, 88, 24, { shield: "#2a54b8", cloth: "#3a4a6a", clothD: "#1a2030", metal: "#c4ccd8", tilt: -3, dir: -1, step: 1, rim: "#ffa060" });
  s += foot(6, 92, 30, { shield: "#f2ecd8", emblem: "#2a54b8", cloth: "#2c4a8a", clothD: "#16264a", metal: "#c4ccd8", tilt: -2, dir: 1, rim: "#ffa060", plume: "#f2ecd8" });
  s += `<g transform="translate(14 58) rotate(-58)">${foot(0, 0, 22, { shield: "#2a54b8", cloth: "#4a3a28", clothD: "#241a10", metal: "#c4ccd8", tilt: 2, rim: "#ffa060", weapon: "sword" })}</g>`;
  s += `<g transform="translate(34 66) rotate(-30)">${C(0, 0, 5, "#2a54b8", 'stroke="#e8d9a8" stroke-width=".5"')}${C(0, 0, 1, "#cfc08a")}</g>`;
  s += `<path d="M34 62l-5 2M38 66l-4 1M30 70l-4 -1" stroke="#c8a070" stroke-width="0.5" stroke-linecap="round"/>`;
  // foreground: embers, fire, debris
  s += flame(96, 100, 8) + flame(4, 104, 7);
  s += embers(4, 30, "#ffb050", 30, 100) + sparks(11, 20, 0, 70, 100, 100, "#ffc060", 0.3);
  return finish(s, { vig: 0.75 });
};

// Gandalf the Grey, small: grey cloak, pointed hat, white beard, staff and sword. Feet at (x, y), h tall; dir -1 faces left.
function gandalfGrey(x, y, h, o = {}) {
  const { staff = true, sword = true, glowCol = "#cfe6ff", dir = 1 } = o;
  const k = h / 20;
  let g = "";
  g += `<path d="M6 -2L6 -29" stroke="#6a5038" stroke-width="0.9" stroke-linecap="round"/><path d="M5.8 -4L5.8 -28" stroke="#c9a070" stroke-width="0.25"/>` + (staff ? C(6, -30, 2.4, "#ffffff") + C(6, -30, 6, glowCol, 'opacity=".45"') : "");
  g += PS(`M-4.4 0C-3.6 -4 -3.4 -9 -2.6 -13L3 -13C3.6 -9 4 -4 4.6 0Z`, "#6a7482", "#1a1e28", 0.3);
  g += P(`M0.6 -13L3 -13C3.6 -9 4 -4 4.6 0L1 0C1.4 -4 1.2 -9 0.6 -13Z`, "#000", 'opacity=".3"') + `<path d="M-2.4 -12C-2.6 -8 -3 -4 -3.6 -1M0 -12L0 -1" stroke="#2a3040" stroke-width="0.3" fill="none"/>`;
  g += PS(`M-3.4 -12.6C-4.8 -10 -5.6 -6 -6.4 -1L-4 -1.4C-3.6 -6 -2.4 -9 -1.4 -12Z`, "#8a94a4", "#1a1e28", 0.25);
  g += P(`M-1.4 -13.6C-1.4 -17.6 2.2 -17.6 2.4 -13.6Z`, "#e0b090");
  g += P(`M-1 -13.2C-0.6 -8.6 1.4 -8.6 2 -13Z`, "#f0f0f4") + P(`M-1.6 -14.2L2.8 -14.2L1 -26L-0.2 -22Z`, "#7a8494") + `<path d="M-2.8 -14.2L3.8 -14.2" stroke="#1a1e28" stroke-width="0.9" stroke-linecap="round"/>`;
  g += `<path d="M1.6 -11L4.6 -9.4L6 -8.4" stroke="#6a7482" stroke-width="1.5" stroke-linecap="round" fill="none"/>`;
  if (sword) g += `<path d="M-3 -9L-7 -5" stroke="#6a7482" stroke-width="1.4" stroke-linecap="round"/><path d="M-7 -5L-12 2" stroke="#e8f2ff" stroke-width="0.8" stroke-linecap="round"/>`;
  return `<g transform="translate(${fx(x)} ${fx(y)}) scale(${dir * k} ${k})">${g}</g>`;
}

// ===============================================================================================================
// BALROG: a colossal winged demon of shadow and flame over a narrow bridge, a tiny wizard facing it
// ===============================================================================================================
SCENES["balrog"] = () => {
  const u = ids("balrog");
  let s = defs(
    lin(u("bg"), [[0, "#07040a"], [0.5, "#1c0a10"], [0.85, "#5a1a10"], [1, "#c8500c"]]),
    rad(u("aura"), [[0, "#ff9a3a", 0.85], [0.35, "#e8501a", 0.5], [1, "#a01808", 0]]),
    lin(u("body"), [[0, "#3a1c1c"], [0.5, "#190b0e"], [1, "#0a0508"]], 0, 0, 1, 1),
    lin(u("wing"), [[0, "#22101a"], [0.6, "#3a1618"], [1, "#8a3014"]]),
    lin(u("br"), [[0, "#7a6a60"], [1, "#3a2c2c"]]),
    rad(u("halo"), [[0, "#ffffff", 0.95], [0.3, "#cfe6ff", 0.55], [1, "#9ab8ff", 0]])
  );
  s += `<rect width="100" height="110" fill="url(#${u("bg")})"/>`;
  // cavern: dark columns lit from below, far arch
  for (let i = 0; i < 5; i++) {
    const x = 4 + i * 24, w = 8 + (i % 2) * 5;
    s += P(`M${x} 100V${20 + (i % 3) * 8}C${x + w * 0.5} ${14 + (i % 3) * 8} ${x + w} ${20 + (i % 3) * 8} ${x + w} ${20 + (i % 3) * 8}V100Z`, "#0e060a") + P(`M${x + w} ${22 + (i % 3) * 8}V100H${x + w - 1.2}V${22 + (i % 3) * 8}Z`, "#ff6a1a", 'opacity=".35"');
  }
  s += E(54, 44, 50, 44, `url(#${u("aura")})`);
  s += P("M0 0H100V6C86 14 76 4 62 12C52 4 44 14 30 6C18 14 8 6 0 10Z", "#08040a");
  for (const [x, h] of [[8, 14], [20, 10], [66, 12], [90, 15], [78, 9]]) s += P(`M${x - 3} 6L${x} ${6 + h}L${x + 3} 6Z`, "#0e060a");
  s += mist(u("m"), 62, 20, "#ff6a1a", 0.35);
  // the lower fire/lava
  s += P("M0 86H100V110H0Z", "#ff6a1a", 'opacity=".4"');
  s += blaze(3, 0, 100, 104, 8, 22, 14);
  // wings: shadow membranes with a fiery edge
  s += wing([42, 38], [12, 14], [[0, 34], [4, 52], [18, 58], [32, 54]], [40, 52], `url(#${u("wing")})`, "#2a1016", "#8a3a2a", 0.32);
  s += wing([66, 38], [96, 18], [[100, 36], [98, 54], [84, 60], [70, 54]], [68, 52], `url(#${u("wing")})`, "#2a1016", "#8a3a2a", 0.32);
  s += `<path d="M12 14L0 34M96 18L100 36" stroke="#ff8a3a" stroke-width="0.4" opacity=".6"/>`;
  // torso and shoulders: broad chest, narrow waist melting into the flames
  const BD = `url(#${u("body")})`;
  s += PS(`M28 38C29 30 40 27 54 28C68 27 79 30 80 38C80 46 74 52 70 58C68 64 64 72 54 76C44 72 40 64 38 58C34 52 28 46 28 38Z`, BD, "#000", 0.5);
  s += P(`M54 28C68 27 79 30 80 38C80 46 74 52 70 58C68 64 64 72 54 76Z`, "#000", 'opacity=".35"');
  s += `<ellipse cx="33" cy="37" rx="8" ry="6.4" fill="#2a1418" stroke="#000" stroke-width=".4"/><ellipse cx="75" cy="37" rx="8" ry="6.4" fill="#1a0c10" stroke="#000" stroke-width=".4"/><path d="M26 35C28 30 34 30 39 33M70 33C74 30 80 31 82 36" stroke="#ff8a3a" stroke-width="0.7" fill="none" opacity=".85"/>`;
  s += `<path d="M36 40C42 46 50 46 54 42C58 46 66 46 72 40" stroke="#ff7a2a" stroke-width="0.5" fill="none" opacity=".6"/><path d="M54 42V70" stroke="#000" stroke-width="0.7" opacity=".5"/><path d="M45 52C50 54 58 54 63 52M46 59C51 61 57 61 62 59M48 66C52 68 56 68 60 66" stroke="#000" stroke-width="0.8" opacity=".55" fill="none"/><path d="M40 34C42 28 48 28 54 29" stroke="#ff9a4a" stroke-width="0.6" fill="none" opacity=".7"/>`;
  const cr = rng(5);
  let ck = "";
  for (let i = 0; i < 18; i++) { let px = 36 + cr() * 36, py = 34 + cr() * 36; ck += `M${fx(px)} ${fx(py)}`; for (let j = 0; j < 3; j++) { px += (cr() - 0.5) * 5; py += 1.5 + cr() * 3.6; ck += `L${fx(px)} ${fx(py)}`; } }
  s += `<path d="${ck}" stroke="#ff7a1a" stroke-width="0.4" fill="none" opacity=".85" stroke-linejoin="round"/><path d="${ck}" stroke="#ffd45a" stroke-width="0.14" fill="none" opacity=".9"/>`;
  s += blaze(2, 36, 74, 78, 8, 20, 9, ["#a01808", "#ff6a1a", "#ffc450"], 0.9);
  // arms: sword of flame (left of picture) and whip (right)
  s += ribbon(bez([32, 38], [24, 44], [20, 48], [21, 40], 10), 11, 5.4, BD, "#000", 0.4) + ribbon(bez([78, 38], [86, 44], [88, 50], [87, 55], 10), 11, 5.4, BD, "#000", 0.4);
  s += `<path d="M30 36C24 42 20 44 21 40" stroke="#ff8a3a" stroke-width="0.5" fill="none" opacity=".8"/>`;
  s += C(21, 39, 3.4, "#1a0c0e", 'stroke="#000" stroke-width=".3"') + C(87, 55, 3.2, "#1a0c0e", 'stroke="#000" stroke-width=".3"');
  s += `<path d="M21 38L15 16" stroke="#ff8a1a" stroke-width="4" opacity=".45" stroke-linecap="round" filter="url(#k-blur1)"/><path d="M21 38L15 16" stroke="#ffe8b0" stroke-width="2" stroke-linecap="round"/><path d="M20.4 37L14.8 17" stroke="#fff" stroke-width="0.4" opacity=".8"/>` + blaze(4, 11, 20, 32, 6, 12, 3, ["#d8400c", "#ff8a1a", "#fff0a0"]) + blaze(5, 11, 19, 22, 5, 10, 3, ["#d8400c", "#ff8a1a", "#fff0a0"]);
  const whip = bez([87, 55], [102, 48], [100, 20], [76, 18], 18).concat(bez([76, 18], [66, 17], [62, 22], [66, 26], 6).slice(1));
  s += `<path d="${pts(whip)}" stroke="#ff5a10" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".6" filter="url(#k-blur1)"/><path d="${pts(whip)}" stroke="#ffb84a" stroke-width="0.9" fill="none" stroke-linecap="round"/><path d="${pts(whip)}" stroke="#fff4c0" stroke-width="0.3" fill="none"/>`;
  s += blaze(8, 83, 92, 58, 5, 10, 3) + sparks(3, 14, 60, 10, 100, 60, "#ffd080", 0.4);
  // horns, head, mane of fire
  s += blaze(6, 40, 70, 28, 14, 30, 12);
  s += ribbon(bez([46, 26], [38, 24], [34, 14], [38, 6], 10), 5, 0.8, "#241014", "#000", 0.35) + ribbon(bez([62, 26], [70, 24], [76, 14], [72, 6], 10), 5, 0.8, "#241014", "#000", 0.35);
  s += `<path d="M44 24C38 22 35 14 38 7M64 24C70 22 73 14 71 7" stroke="#ff8a3a" stroke-width="0.4" fill="none" opacity=".8"/>`;
  s += PS(`M45 24C45 18 63 18 63 24C63 32 59 38 54 40C49 38 45 32 45 24Z`, "#1a0c0e", "#000", 0.4);
  s += `<path d="M46.4 22C50 20.6 58 20.6 61.6 22" stroke="#ff8a3a" stroke-width="0.4" fill="none" opacity=".7"/>`;
  s += P(`M47 25L52 27L52 25.4Z`, "#ffe08a") + P(`M61 25L56 27L56 25.4Z`, "#ffe08a") + `<path d="M46 23.4L52 26L52 24.6L46.4 22.6M62 23.4L56 26L56 24.6L61.6 22.6" stroke="#000" stroke-width="0.9" fill="#0a0508" stroke-linejoin="round"/><path d="M47.4 25L51.4 26.4M60.6 25L56.6 26.4" stroke="#fff6c0" stroke-width="0.5"/><path d="M47 30C50 33 51 34 51.4 36M61 30C58 33 57 34 56.6 36" stroke="#000" stroke-width="0.5" opacity=".6" fill="none"/>`;
  s += `<path d="M52 30L54 36L56 30" stroke="#000" stroke-width="0.6" fill="none"/>` + P(`M49 34C52 36 56 36 59 34L58 37L54 38.4L50 37Z`, "#ff6a1a", 'opacity=".9"') + `<path d="M50.6 34.8l0.6 2M52.6 35.4l0.4 2.2M54 35.6v2.4M55.4 35.4l-0.4 2.2M57.4 34.8l-0.6 2" stroke="#fff0c0" stroke-width="0.5"/>`;
  s += glow(u("eg"), 54, 26, 14, "#ff9a3a", 0.45);
  // the bridge
  s += P("M-2 88L102 88L102 91L-2 91Z", `url(#${u("br")})`) + `<path d="M-2 88H102" stroke="#e8a060" stroke-width="0.7" opacity=".8"/>` + P("M-2 91L102 91L102 94L70 94L66 99L40 99L36 94L-2 94Z", "#1a1014") + blocks(-2, 88, 104, 3, 5, 3, "#000", 0.35, 3);
  s += `<path d="M44 91L50 96L40 99M64 91L60 97" stroke="#000" stroke-width=".4" opacity=".6"/>`;
  // Gandalf, tiny, with a halo
  s += E(41, 82, 15, 14, `url(#${u("halo")})`);
  s += gandalfGrey(41, 88, 13, { dir: 1 });
  s += sparks(8, 40, 0, 0, 100, 100, "#ffb060", 0.3) + embers(9, 30, "#ffd080", 10, 90);
  return finish(s, { vig: 0.8, bottom: 0.4 });
};

// An orc or an Uruk-hai in profile (facing right, mirrored by dir), feet at (x, y), `h` tall on a 40-unit grid.
function grunt(x, y, h, o = {}) {
  const { dir = 1, skin = "#4e5a3c", cloth = "#2c2426", armor = "#4a4c58", rim = "#ff9a50", kind = "orc", weapon = "scimitar", torch = false, shield = null, stride = 0, hand = false, plume = null } = o;
  const k = h / 40, sd = mix(skin, "#000000", 0.5), up = kind === "uruk";
  const hy = up ? 0 : 3; // the orc stoops
  let g = "";
  // legs
  g += ribbon(bez([-5, -18], [-8 - stride, -12], [-8 - stride * 1.5, -6], [-6 - stride * 2, -0.6], 6), 6.4, 4.2, sd, "#000", 0.3) + P(`M${-9 - stride * 2} -0.4l5 0 1 1.2h-7z`, "#1a1412");
  g += ribbon(bez([-1, -18], [4 + stride, -12], [2 + stride, -6], [4 + stride * 2, -0.6], 6), 7, 4.4, skin, "#000", 0.3) + P(`M${1 + stride * 2} -0.4l6 0 1.4 1.2h-8z`, "#1a1412");
  // far arm: torch or shield
  g += ribbon(bez([4, -31 + hy], [9, -27 + hy], [12, -26 + hy], [13, -31 + hy], 6), 4.6, 3.2, sd, "#000", 0.3);
  if (torch) g += `<path d="M13.6 -31L15.6 -43" stroke="#2a1a10" stroke-width="1.1" stroke-linecap="round"/>` + glow("", 0, 0, 0, "#000", 0).replace(/.*/, "") + blaze(Math.round(x * 7), 13.4, 18, -42, 6, 11, 2, ["#d8400c", "#ff8a1a", "#ffe080"]) + C(15.6, -46, 7, "#ff9a3a", 'opacity=".18"');
  if (shield) g += C(15, -28, 6.2, shield[0], 'stroke="#000" stroke-width=".4"') + C(15, -28, 5, "none", `stroke="${shield[1]}" stroke-width=".5"`) + C(15, -28, 1.4, shield[1]) + C(13, -30, 2, "#fff", 'opacity=".15"');
  // torso: stooped, ragged tunic, plate
  g += PS(`M-10 -17C-12 ${-24 + hy * 0.4} -10 ${-31 + hy * 0.4} -3.6 ${-35 + hy}C2 ${-37 + hy} 8 ${-34 + hy} 9 ${-28 + hy}C9.6 -22 6 -18 4 -16L-10 -16Z`, cloth, "#000", 0.35);
  g += P(`M2 ${-36 + hy}C8 ${-34 + hy} 9.4 ${-28 + hy} 9 -24C8 -20 6 -18 4 -16L1 -16C4 -22 4 -30 2 ${-36 + hy}Z`, "#000", 'opacity=".32"');
  g += PS(`M-6 ${-30 + hy}L5 ${-31 + hy}L6 -22L-3 -19L-8 -23Z`, armor, "#000", 0.35) + `<path d="M-6 ${-29 + hy}L5 ${-30 + hy}M-7 -25L5.6 -26" stroke="#000" stroke-width="0.35" opacity=".5"/><path d="M-5.6 ${-30 + hy}L4.6 ${-31 + hy}" stroke="${rim}" stroke-width="0.4" opacity=".8"/>`;
  g += P(`M-10 -16H4L5 -9L2 -8.6L1 -12L-2 -8L-4 -12L-8 -8L-9 -12Z`, cloth, 'stroke="#000" stroke-width=".3"') + R(-10, -17.4, 14.2, 1.6, "#1a1214", 0.4) + C(-3, -16.6, 0.9, "#b8bcc8");
  g += `<path d="M-10 ${-23 + hy * 0.3}C-11 ${-28 + hy * 0.4} -8.6 ${-32 + hy} -4 ${-35 + hy}" stroke="${rim}" stroke-width="0.6" fill="none" opacity=".9"/>`;
  // head
  const hx = up ? 3 : 5, hyy = up ? -36 : -34;
  g += `<path d="M-4 ${-30 + hy}C-3 ${-34 + hy} 0 ${-36 + hy} ${hx - 2} ${hyy + 1}L${hx + 6} ${hyy + 2}C${hx + 6} ${-31 + hy} 5 ${-29 + hy} 4 ${-28 + hy}Z" fill="${skin}" stroke="#000" stroke-width=".3"/><path d="M${hx + 1} ${hyy + 2}C${hx + 5} ${-33 + hy} 4 ${-30 + hy} 3 ${-28 + hy}" stroke="#000" stroke-width=".4" opacity=".3" fill="none"/>`;
  g += `<g transform="translate(${hx} ${hyy + 3}) scale(.8) translate(0 -3)">` + PS(`M-4 2C-5 -3 -1 -7 4 -6C8 -5 10 -2 9 1C10 3 9 5 6 5.4L3 8C0 8 -3 6 -4 2Z`, skin, "#000", 0.35)
    + P(`M-1 -1C2 -2 6 -1.6 8.6 0C6 0.6 2 0.4 -1 2Z`, "#000", 'opacity=".5"') + C(5.4, 0.4, 0.9, "#ffd84a") + C(5.4, 0.4, 2.4, "#ffa820", 'opacity=".25"')
    + P(`M3.4 4.8C5 6 7.4 6.4 9 5L8 8.4L4.6 8Z`, "#1a0e0c") + `<path d="M4.4 5.2l0.4 2.2M6.4 5.6l0.2 2.2M8 5.2l-0.2 2" stroke="#e8e0c8" stroke-width="0.6"/><path d="M3.2 4.6L2.6 1.6M8.6 4.4L9.8 2" stroke="#e8e0c8" stroke-width="0.8" stroke-linecap="round"/>`
    + P(`M-3.6 1L-8 -2L-4 -3Z`, sd) + `<path d="M-4 -2C-2 -5 2 -6.4 5 -5" stroke="${rim}" stroke-width="0.5" fill="none" opacity=".9"/>`;
  g += up
    ? PS(`M-4.6 0C-5 -5 -1 -8.4 4 -7.6C8 -7 9 -4 8.4 -1.4L6 -1.6L6 1L4.4 1.4L4.2 -1.6L-4 -1.2Z`, "#1c1c24", "#000", 0.35) + P(`M-4 -2.6C-3 -6.6 1 -8 4 -7.4C0 -7 -2.4 -5.4 -4 -2.6Z`, "#9aa0b0", 'opacity=".7"') + (hand ? `<g transform="translate(1.6 -3.2) scale(0.42)">${whiteHand(6)}</g>` : "")
    : PS(`M-4.4 -1C-4.4 -5.6 0 -8 4.4 -6.4C6 -5.8 6.8 -4 6.4 -2.6L-1 -2.2Z`, "#3c3c46", "#000", 0.35) + P(`M-3.6 -3C-3 -6 0.6 -7 3.6 -6C0.6 -6 -2 -4.8 -3.6 -3Z`, "#fff", 'opacity=".3"') + `<path d="M0.6 -6.9L1.6 -10" stroke="#8a8e9a" stroke-width="0.9" stroke-linecap="round"/>`;
  if (plume) g += P(`M-1 -7C-3 -11 1 -12 3 -8.4C1.6 -9 0 -8.4 -1 -7Z`, plume);
  g += `</g>`;
  // near arm + weapon
  const sh = [3, -30 + hy];
  if (weapon === "scimitar") {
    g += ribbon(bez(sh, [9, -26 + hy], [13, -29 + hy], [15, -33 + hy], 6), 5.2, 3.4, skin, "#000", 0.3) + C(15, -33 + hy, 2, skin, 'stroke="#000" stroke-width=".3"');
    g += `<path d="M15 ${-33 + hy}C20 ${-38 + hy} 26 ${-40 + hy} 30 ${-34 + hy}" stroke="#e8eef6" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M15 ${-33 + hy}C20 ${-38 + hy} 26 ${-40 + hy} 30 ${-34 + hy}" stroke="#7a8498" stroke-width="0.4" fill="none" transform="translate(0.3 0.8)"/>`;
  } else if (weapon === "spear") {
    g += ribbon(bez(sh, [9, -26 + hy], [13, -26 + hy], [16, -28 + hy], 6), 5.2, 3.4, skin, "#000", 0.3) + C(16, -28 + hy, 2, skin);
    g += spear(8, -5, 24, -58, { w: 1, hl: 5, shaft: "#3a2a1c", head: "#cfd4de" });
  } else if (weapon === "sword") {
    g += ribbon(bez(sh, [8, -28 + hy], [12, -33 + hy], [14, -38 + hy], 6), 5.2, 3.4, skin, "#000", 0.3) + C(14, -38 + hy, 2, skin);
    g += `<path d="M14 ${-38 + hy}L22 ${-56 + hy}" stroke="#d8dee8" stroke-width="2.4" stroke-linecap="round"/><path d="M14.6 ${-38 + hy}L22.4 ${-56 + hy}" stroke="#fff" stroke-width="0.5" opacity=".8"/><path d="M11 ${-40 + hy}l6 3" stroke="#6a5a4a" stroke-width="1.2"/>`;
  } else if (weapon === "axe") {
    g += ribbon(bez(sh, [8, -26 + hy], [12, -30 + hy], [14, -35 + hy], 6), 5.2, 3.4, skin, "#000", 0.3) + C(14, -35 + hy, 2, skin);
    g += `<path d="M10 ${-24 + hy}L19 ${-50 + hy}" stroke="#3a2a1c" stroke-width="1.2" stroke-linecap="round"/>` + P(`M17.6 ${-50 + hy}C25 ${-56 + hy} 28 ${-46 + hy} 20 ${-42 + hy}Z`, "#cfd4de", 'stroke="#000" stroke-width=".3"');
  }
  return `<g transform="translate(${fx(x)} ${fx(y)}) scale(${dir * k} ${k})">${g}</g>`;
}
// the Eye of Sauron on a black standard: a flaming eye (pennant body from `banner`)
const eyeEmblem = (w, h) => `<g transform="translate(${fx(w * 0.45)} ${fx(h * 0.5)})"><path d="M${-w * 0.28} 0C${-w * 0.1} ${-h * 0.34} ${w * 0.1} ${-h * 0.34} ${w * 0.28} 0C${w * 0.1} ${h * 0.34} ${-w * 0.1} ${h * 0.34} ${-w * 0.28} 0Z" fill="#ff7a1a"/><ellipse rx="${w * 0.07}" ry="${h * 0.3}" fill="#120808"/><path d="M${-w * 0.3} ${-h * 0.1}l${-w * 0.08} ${-h * 0.14}M${w * 0.3} ${-h * 0.1}l${w * 0.08} ${-h * 0.14}" stroke="#ff7a1a" stroke-width="0.4"/></g>`;

// ===============================================================================================================
// ORCS: a horde of Mordor orcs with spears and torches marching under a fiery sky
// ===============================================================================================================
SCENES["orcs"] = () => {
  const u = ids("orcs");
  let s = defs(
    lin(u("sky"), [[0, "#180608"], [0.35, "#5a1410"], [0.65, "#c8401a"], [0.85, "#ff8a2a"], [1, "#ffc060"]]),
    rad(u("fire"), [[0, "#ffe09a", 0.95], [0.3, "#ff8a2a", 0.55], [1, "#ff5a1a", 0]]),
    lin(u("gr"), [[0, "#4a1c10"], [0.4, "#26100c"], [1, "#0a0506"]])
  );
  s += `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  s += E(66, 52, 70, 30, `url(#${u("fire")})`);
  s += clouds(3, 14, 6, "#1c0808", 0.7, 1.6) + clouds(5, 28, 6, "#5a1810", 0.55, 1.6) + clouds(7, 40, 5, "#c8401a", 0.35, 1.5);
  // Mount Doom, spewing
  s += P("M44 62L58 36L64 32L70 30L76 34L88 62Z", "#2a0e0e") + P("M58 36L64 32L70 30L76 34L74 38L68 35L62 38Z", "#ff7a1a") + P("M62 40L64 50L60 62M70 36L70 52L66 62M74 40L78 52L82 62", "none", 'stroke="#ff6a1a" stroke-width=".7" opacity=".8"') + smoke("", 70, 32, 20, 28, "#200a0a", "#ff8a3a", 3);
  s += blaze(7, 62, 78, 34, 8, 16, 4, ["#c8300c", "#ff8a1a", "#ffe080"]);
  // far dark tower
  s += P("M14 62V40L16 32L18 40V62Z", "#1a0a0c") + P("M12 40L16 26L20 40Z", "#1a0a0c") + `<path d="M16 26V20" stroke="#1a0a0c" stroke-width=".6"/>` + `<ellipse cx="16" cy="40" rx="1.2" ry="2.6" fill="#ff7a1a"/>`;
  s += ridge(14, 62, 4, "#2a0e10", { rim: "#ff9a50", n: 5 }) + mist(u("m"), 56, 12, "#ff8a3a", 0.5);
  // the host on the plain: ranks of spears
  s += P("M0 64C30 62 60 66 100 63L100 110L0 110Z", `url(#${u("gr")})`);
  const rr = rng(3);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 11 - row * 2; i++) {
      const hh = 6 + row * 2.4, x = 3 + i * (9 + row * 1.8) + (row % 2) * 4 + rr() * 3, yy = 67 + row * 4.4 + rr();
      s += tiny(x, yy, hh + (i % 3), row === 2 ? "#1a1a16" : "#241c18", { spearCol: "#d8a070", head: "#3e4a32" });
      if (i % 4 === 1) s += C(x + 2, yy - hh * 1.2, hh * 0.5, "#ff8a2a", 'opacity=".5"') + C(x + 2, yy - hh * 1.2, hh * 0.18, "#ffe080");
    }
    s += mist(u("mr" + row), 66 + row * 4, 8, "#ff7a2a", 0.25);
  }
  for (const [bx, by] of [[30, 74], [60, 70], [90, 76]]) s += `<path d="M${bx} ${by + 4}V${by - 16}" stroke="#1a1010" stroke-width=".6"/>` + pennant(bx, by - 16, 10, 7, "#14080a", "#000", 1, eyeEmblem(10, 7));
  // foreground orcs, lit by torches and the sky
  s += grunt(15, 112, 52, { dir: 1, kind: "orc", skin: "#4a5636", weapon: "spear", torch: true, rim: "#ffb060" });
  s += grunt(85, 112, 46, { dir: 1, kind: "orc", skin: "#566044", weapon: "scimitar", shield: ["#2a1a18", "#8a6a40"], torch: false, rim: "#ffa050", stride: 1 });
  s += grunt(50, 104, 28, { dir: 1, kind: "orc", skin: "#4a5a3a", weapon: "axe", torch: true, rim: "#ffa050", stride: 1 });
  s += sparks(4, 28, 0, 30, 100, 100, "#ffc060", 0.35) + embers(5, 24, "#ffb050", 20, 100);
  return finish(s, { vig: 0.75 });
};


// The focal Uruk-hai: a heavy armoured brute seen from the front, feet at (x, y), `sc` scales a 64-unit-tall figure.
function urukHero(x, y, sc, o = {}) {
  const { rim = "#ff9a50", skin = "#585a4a" } = o;
  const sd = mix(skin, "#000000", 0.45), IR = "#555a68", IRD = "#2a2d38";
  let g = "";
  // shield arm (screen left) and shield, behind the body
  g += `<g transform="translate(-24 -36)">${C(0, 0, 13, "#14141a", 'stroke="#000" stroke-width=".6"')}${C(0, 0, 11.6, "none", 'stroke="#6a6e7c" stroke-width=".9"')}<g transform="translate(0 1.6)">${whiteHand(15)}</g>${C(0, 0, 2, "#6a6e7c", 'stroke="#000" stroke-width=".3"')}<path d="M-9 -8C-4 -12 4 -12 9 -8" stroke="${rim}" stroke-width=".6" fill="none" opacity=".7"/></g>`;
  // legs: greaves, knee plates, boots
  g += ribbon(bez([-6, -26], [-9, -18], [-8, -9], [-10, -1], 8), 12, 9, sd, "#000", 0.5) + ribbon(bez([6, -26], [9, -18], [8, -9], [11, -1], 8), 12, 9, skin, "#000", 0.5);
  g += PS("M-14 0C-14 -4 -6 -4 -5 0Z", "#14141a", "#000", 0.4) + PS("M5 0C5 -4 14 -4 15 0Z", "#14141a", "#000", 0.4);
  g += E(-8.6, -14, 4, 3.4, IR, 'stroke="#000" stroke-width=".4"') + E(8.6, -14, 4, 3.4, IR, 'stroke="#000" stroke-width=".4"') + `<path d="M-11 -15.6C-9 -17 -6.6 -16.6 -5.6 -15M6 -15.6C8 -17 10.4 -16.6 11.6 -15" stroke="#9aa0b4" stroke-width=".4" fill="none"/>`;
  // leather tassets and belt
  g += PS("M-11 -27L11 -27L12 -17L7 -19L4 -14L0 -19L-4 -14L-7 -19L-12 -17Z", "#1c1618", "#000", 0.4) + R(-11.6, -29, 23.2, 3, "#0e0a0c", 0.6) + C(0, -27.5, 1.6, "#9aa0b4", 'stroke="#000" stroke-width=".3"');
  // torso and breastplate
  g += PS("M-10 -27C-15 -34 -19 -42 -18 -48C-14 -52.6 -6 -53.6 0 -53.6C6 -53.6 14 -52.6 18 -48C19 -42 15 -34 10 -27Z", "#1a1c24", "#000", 0.5);
  g += PS("M-11 -30C-14.6 -36 -16 -42 -15 -47C-10 -50 -5 -50.6 0 -50.6C5 -50.6 10 -50 15 -47C16 -42 14.6 -36 11 -30Z", IR, "#000", 0.5);
  g += P("M0 -50.6C5 -50.6 10 -50 15 -47C16 -42 14.6 -36 11 -30L0 -30Z", "#000", 'opacity=".3"') + P("M-15 -47C-10 -50 -5 -50.6 0 -50.6C-6 -49 -11 -46 -14 -40C-15 -43 -15.4 -45 -15 -47Z", "#fff", 'opacity=".25"');
  g += `<path d="M0 -50V-30M-12 -38C-6 -36 6 -36 12 -38M-13 -44C-6 -42 6 -42 13 -44" stroke="#000" stroke-width=".5" opacity=".5" fill="none"/><path d="M-14 -46C-10 -49 -5 -49.6 0 -49.6" stroke="${rim}" stroke-width=".5" fill="none" opacity=".6"/>`;
  g += `<g transform="translate(0 -37)">${whiteHand(11)}</g>`;
  for (const [rx, ry] of [[-9, -46], [9, -46], [-11, -33], [11, -33]]) g += C(rx, ry, 0.8, "#aab0c0", 'stroke="#000" stroke-width=".2"');
  // neck, gorget, then the head
  g += P("M-4.4 -54L-5 -58.6L5 -58.6L4.4 -54Z", sd) + P("M0 -54L4.4 -54L5 -58.6L0 -58.6Z", "#000", 'opacity=".3"') + PS("M-6.4 -53C-4 -55.6 4 -55.6 6.4 -53L5.4 -51.6C3 -53.4 -3 -53.4 -5.4 -51.6Z", IR, "#000", 0.35);
  // pauldrons with spikes
  for (const sg of [-1, 1]) {
    g += PS(`M${sg * 12} -52C${sg * 16} -57 ${sg * 24} -54 ${sg * 24} -48C${sg * 23} -43 ${sg * 17} -43 ${sg * 14} -46Z`, IR, "#000", 0.5) + `<path d="M${sg * 13} -52.4C${sg * 17} -56 ${sg * 23} -54 ${sg * 23.6} -49" stroke="#d8dde8" stroke-width=".6" fill="none" opacity=".85"/><path d="M${sg * 14} -52.6L${sg * 16.4} -59L${sg * 18} -53.4ZM${sg * 19} -53.6L${sg * 22.4} -59.4L${sg * 22.6} -52.4ZM${sg * 23.4} -51.2L${sg * 28.4} -54.4L${sg * 24.6} -47.6Z" fill="#aab0c0" stroke="#000" stroke-width=".3"/>`;
  }
  // head: face, helm with nasal guard and cheek plates, tusks, glowing eyes
  g += PS("M-6.4 -64C-6.8 -59.6 -4.8 -56 0 -55C4.8 -56 6.8 -59.6 6.4 -64Z", skin, "#000", 0.45);
  g += P("M0 -55C4.8 -56 6.8 -59.6 6.4 -64L3 -64C3.4 -60 2.4 -57 0 -55Z", "#000", 'opacity=".3"');
  g += P("M-7 -63.6L-11 -66.6L-7.4 -61Z", skin, 'stroke="#000" stroke-width=".35"') + P("M7 -63.6L11 -66.6L7.4 -61Z", skin, 'stroke="#000" stroke-width=".35"');
  g += PS("M-7.6 -63C-8.6 -71 -3 -74 0.4 -74C4 -74 9 -71 7.8 -63L5.8 -62.6L5.4 -65.6L-5.4 -65.6L-5.8 -62.6Z", "#22242e", "#000", 0.5);
  g += P("M-7 -66C-6.6 -71 -3 -73.2 0.4 -73.2C-3 -72 -5.6 -69.6 -6.6 -65.6Z", "#9aa0b4", 'opacity=".7"') + `<g transform="translate(0 -69.4)">${whiteHand(4.4)}</g>`;
  g += P("M-0.9 -65.6H0.9L1.1 -59.4H-1.1Z", "#555a68", 'stroke="#000" stroke-width=".25"') + PS("M-7 -62.6L-5.4 -57.4L-3.6 -58.6L-4.4 -62.6Z", "#3a3d4a", "#000", 0.3) + PS("M7 -62.6L5.4 -57.4L3.6 -58.6L4.4 -62.6Z", "#3a3d4a", "#000", 0.3);
  g += `<path d="M-5.2 -63.2L-1.6 -62.4M5.2 -63.2L1.6 -62.4" stroke="#000" stroke-width="1.4" stroke-linecap="round"/>` + C(-3.2, -62.8, 0.9, "#ffd84a") + C(3.2, -62.8, 0.9, "#ffd84a") + C(-3.2, -62.8, 2.6, "#ff9a20", 'opacity=".28"') + C(3.2, -62.8, 2.6, "#ff9a20", 'opacity=".28"');
  g += P("M-1.2 -61.4L0 -59.4L1.2 -61.4Z", "#000", 'opacity=".45"') + P("M-3.6 -58.2C-1.4 -57 1.4 -57 3.6 -58.2L2.6 -56.4C0.8 -55.6 -0.8 -55.6 -2.6 -56.4Z", "#150a0a") + `<path d="M-2.6 -57.8l0.4 1.4M-0.8 -57.4l0.2 1.6M0.8 -57.4l-0.2 1.6M2.6 -57.8l-0.4 1.4" stroke="#e8e0c8" stroke-width=".55" stroke-linecap="round"/><path d="M-3.6 -57.6L-4.2 -61.2M3.6 -57.6L4.2 -61.2" stroke="#e8e0c8" stroke-width="1" stroke-linecap="round"/>`;
  g += `<path d="M-5 -60C-4 -58.6 -3 -58 -2 -57.6M3.4 -61.4l1 1.6" stroke="#000" stroke-width=".35" opacity=".5" fill="none"/>`;
  // sword arm raised from the right shoulder, heavy blade
  g += ribbon(bez([20, -49], [30, -52], [30, -60], [24, -66], 8), 9, 6.4, skin, "#000", 0.5) + PS("M17 -56C22 -62 30 -62 31 -54C28 -52 22 -52 18 -50Z", IR, "#000", 0.4);
  g += C(24, -66, 3.6, skin, 'stroke="#000" stroke-width=".4"') + `<path d="M22 -67L31.4 -95L34 -96L26 -65Z" fill="#eef2f8" stroke="#000" stroke-width=".3"/><path d="M25.2 -66L34.6 -96" stroke="#7a88a0" stroke-width="1.2"/><path d="M19 -67.6L29 -62.6" stroke="#6a5a4a" stroke-width="2.6" stroke-linecap="round"/><path d="M23 -68L32 -96" stroke="${rim}" stroke-width=".5" opacity=".7"/>`;
  g += `<path d="M18.4 -43C20 -42 22 -42 23.6 -43" stroke="#000" stroke-width="0.4" opacity=".4" fill="none"/>`;
  return `<g transform="translate(${fx(x)} ${fx(y)}) scale(${sc})">${g}</g>`;
}

// the White Hand of Isengard
const whiteHand = (sz = 5, col = "#f2f2ee") => `<g fill="${col}" stroke="${col}" stroke-linecap="round" stroke-width="${sz * 0.1}"><path d="M${-sz * 0.3} ${sz * 0.5}L${-sz * 0.34} 0L${sz * 0.34} 0L${sz * 0.3} ${sz * 0.5}Z" stroke="none"/><path d="M${-sz * 0.26} 0V${-sz * 0.5}M${-sz * 0.09} 0V${-sz * 0.62}M${sz * 0.09} 0V${-sz * 0.6}M${sz * 0.26} 0V${-sz * 0.46}M${-sz * 0.3} ${sz * 0.1}L${-sz * 0.52} ${-sz * 0.14}" fill="none"/></g>`;

// ===============================================================================================================
// URUK-HAI: massed armoured Uruk-hai with heavy blades and dark helms charging out of a smoky forest
// ===============================================================================================================
SCENES["uruk-hai"] = () => {
  const u = ids("uruk-hai");
  let s = defs(
    lin(u("sky"), [[0, "#0c1214"], [0.45, "#2e423e"], [0.75, "#8a6a52"], [1, "#f0944a"]]),
    rad(u("fire"), [[0, "#ffd080", 0.95], [0.4, "#f07a22", 0.55], [1, "#c8401a", 0]]),
    lin(u("gr"), [[0, "#2c2a22"], [0.4, "#16140e"], [1, "#060505"]])
  );
  s += `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  s += E(74, 64, 70, 40, `url(#${u("fire")})`);
  s += clouds(3, 14, 6, "#0a1012", 0.6, 1.8) + clouds(5, 30, 6, "#3a4a46", 0.5, 1.6);
  // forest: three layers of dark pines in mist
  s += pines(2, 70, 15, 24, 42, "#3e544c", "#8aaaa0", 0, 100) + mist(u("m1"), 52, 20, "#b8c8b8", 0.5);
  s += pines(5, 74, 12, 30, 48, "#243630", "#5a7a70", 0, 100) + mist(u("m2"), 56, 20, "#d0a888", 0.45);
  s += pines(8, 78, 8, 36, 56, "#0e1614", "#2a3e38", 0, 100);
  // smoke drifting through the trees
  s += smoke("", 86, 66, 26, 40, "#1a2020", "#ff8a3a", 4) + smoke("", 10, 64, 22, 30, "#1a2020", "#c8683a", 9);
  s += P("M0 76C30 74 60 78 100 75L100 110L0 110Z", `url(#${u("gr")})`) + hatch(2, 40, 0, 78, 100, 40, "#c8683a", 0.15, 0.3, 3, -0.1);
  s += E(60, 82, 70, 12, "#e8803a", 'opacity=".45" filter="url(#k-blur5)"');
  // the mass: one drawing of each type of Uruk, reused (<use>) in three ranks that fade into the smoke
  const V = [
    grunt(0, 0, 40, { dir: -1, kind: "uruk", skin: "#4a4a40", cloth: "#16161c", armor: "#4a4e5c", weapon: "sword", hand: true, rim: "#ff9a50" }),
    grunt(0, 0, 40, { dir: -1, kind: "uruk", skin: "#3e3e38", cloth: "#1c1618", armor: "#3a3e4c", weapon: "axe", shield: ["#16161c", "#f2f2ee"], hand: true, rim: "#ff8a40", stride: 1 }),
    grunt(0, 0, 40, { dir: -1, kind: "uruk", skin: "#464640", cloth: "#14141a", armor: "#3e4250", weapon: "spear", hand: true, rim: "#ff9a50", stride: 1 }),
  ];
  s += defs(V.map((v, i) => `<g id="${u("v" + i)}">${v}</g>`).join(""));
  const hz = rng(7);
  const rank = (n, y, sc, x0, x1, jit, mistY) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + hz() * jit) / n) * (x1 - x0), v = (i + (n % 3)) % 3, k = sc * (0.9 + hz() * 0.2);
      s += `<use href="#${u("v" + v)}" transform="translate(${fx(x)} ${fx(y + hz() * 1.6)}) scale(${fx(k)})"/>`;
    }
    s += mist(u("rm" + y), mistY, 9, "#c89a78", 0.28);
  };
  rank(16, 76, 0.26, 2, 102, 0.8, 66);
  for (const [bx, by] of [[16, 82], [58, 80]]) s += `<path d="M${bx} ${by + 4}V${by - 22}" stroke="#0c0c0e" stroke-width=".7"/>` + pennant(bx, by - 22, 9, 11, "#0c0c10", "#000", -1, `<g transform="translate(-4.5 5.5)">${whiteHand(6)}</g>`);
  rank(9, 88, 0.42, 6, 104, 0.9, 78);
  rank(5, 99, 0.62, 12, 108, 0.8, 88);
  s += glow(u("hg"), 44, 78, 30, "#ff9a50", 0.22) + urukHero(42, 114, 0.84);
  s += sparks(4, 24, 0, 30, 100, 100, "#ffb060", 0.3) + embers(5, 24, "#ff9a50", 20, 100);
  return finish(s, { vig: 0.8 });
};

// ===============================================================================================================
// MINAS TIRITH: the white city of seven tiers on a mountain spur, the white tower on top, a plain below
// ===============================================================================================================
SCENES["minas-tirith"] = () => {
  const u = ids("minas-tirith");
  let s = defs(
    lin(u("sky"), [[0, "#4a6cb4"], [0.45, "#a8b4d8"], [0.8, "#f6d6b0"], [1, "#fff0c8"]]),
    lin(u("mt"), [[0, "#3a4a72"], [0.55, "#6a7aa0"], [1, "#a8b0c8"]]),
    lin(u("wall"), [[0, "#fffaf0"], [0.5, "#e8e2d4"], [1, "#a6aec6"]], 0, 0, 1, 0),
    lin(u("wall2"), [[0, "#f0ead8"], [1, "#8a92ac"]]),
    lin(u("plain"), [[0, "#a8b46a"], [0.4, "#6a8a46"], [1, "#2a4a2a"]]),
    rad(u("sun"), [[0, "#fffbe6", 0.95], [0.3, "#fff0b0", 0.6], [1, "#fff0b0", 0]])
  );
  s += `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  s += E(8, 10, 60, 50, `url(#${u("sun")})`) + rays(8, 10, 12, "#fffbe0", 0.09, 150, 0.3);
  s += `<g transform="translate(55 94) scale(.9) translate(-55 -94)">`;
  // Mindolluin behind
  s += P(`M-14 98L-14 40L0 40L10 34L18 38L26 24L36 18L44 8L50 16L58 6L66 20L74 14L84 26L92 22L100 34L114 34L114 98Z`, `url(#${u("mt")})`);
  s += P("M44 8L50 16L46 22L42 18ZM58 6L66 20L60 24L55 14ZM36 18L40 26L33 28ZM74 14L84 26L78 28L72 20Z", "#f4f6ff", 'opacity=".85"');
  s += P("M44 8L58 6L66 20L74 14L84 26L100 34V98H70L58 40L50 16Z", "#000", 'opacity=".2"') + `<path d="M26 24L36 18L44 8L50 16M58 6L66 20L74 14L84 26" stroke="#fff6dc" stroke-width=".6" fill="none" opacity=".7"/>`;
  s += puff(4, 14, 40, 36, "#fff6e8", "#c8bcd0", 0.7) + puff(6, 88, 34, 30, "#fff6e8", "#c8bcd0", 0.7);
  s += mist(u("m0"), 56, 22, "#f6e8d4", 0.5);
  // the seven tiers, painted from the top down so that each wall hides the feet of the tier above it
  const cx = 52;
  const roofs = ["#5a78b0", "#6a84b8", "#7a8aa8"];
  const rr = rng(2);
  s += defs(lin(u("sh"), [[0, "#2a3058", 0.5], [1, "#2a3058", 0]]));
  // the white tower of Ecthelion with its silver pennant
  s += `<g>${P(`M${cx - 3.4} 40V9L${cx - 2} 7.6L${cx - 0.8} 4L${cx} 1.6L${cx + 0.8} 4L${cx + 2} 7.6L${cx + 3.4} 9V40Z`, `url(#${u("wall")})`, 'stroke="#6a7090" stroke-width=".25"')}${P(`M${cx + 0.2} 3V40H${cx + 3.4}V9L${cx + 2} 7.6L${cx + 0.8} 4Z`, "#4a5278", 'opacity=".32"')}${R(cx - 3.9, 8.6, 7.8, 1.3, "#e8e2d4", 0, 'stroke="#6a7090" stroke-width=".2"')}${R(cx - 0.45, 12, 0.9, 3, "#3a4468")}${R(cx - 0.45, 18, 0.9, 3, "#3a4468")}${R(cx - 0.45, 24, 0.9, 3, "#3a4468")}${R(cx - 0.45, 30, 0.9, 3, "#3a4468")}<path d="M${cx} 1.6V-3.6" stroke="#d8d0b8" stroke-width=".4"/></g>`;
  s += pennant(cx, -3.4, 10, 3.4, "#f4f0e4", "#9aa0b8", 1) + glow(u("tg"), cx, 6, 9, "#fff6c8", 0.4);
  const wallD = (ex, yt, w, h) => `M${fx(ex - w)} ${fx(yt + 2)}Q${fx(ex)} ${fx(yt - 3)} ${fx(ex + w)} ${fx(yt + 2)}Q${fx(ex + w + 1.6)} ${fx(yt + h * 0.7)} ${fx(ex + w - 3)} ${fx(yt + h + 1)}Q${fx(ex)} ${fx(yt + h + 4.4)} ${fx(ex - w + 3)} ${fx(yt + h + 1)}Q${fx(ex - w - 1.6)} ${fx(yt + h * 0.7)} ${fx(ex - w)} ${fx(yt + 2)}Z`;
  for (let t = 6; t >= 0; t--) {
    const yt = 88 - t * 10.6, w = 46 - t * 5.6, h = 7, ex = cx - t * 0.5;
    let hs = "";
    const n = 9 - Math.floor(t * 0.7);
    for (let i = 0; i < n; i++) {
      const hx = ex - w + 3 + ((i + rr() * 0.6) / n) * (2 * w - 7), hh = 3.4 + rr() * 4.6 + (i % 4 === 0 ? 3 : 0), hw = 2.6 + rr() * 2.8;
      hs += R(hx, yt - hh, hw, hh + 2, i % 2 ? "#f8f2e4" : "#e8e2d4") + R(hx + hw * 0.6, yt - hh, hw * 0.4, hh + 2, "#8a92ac", 0, 'opacity=".5"');
      hs += i % 4 === 0 ? P(`M${fx(hx - 0.3)} ${fx(yt - hh)}Q${fx(hx + hw / 2)} ${fx(yt - hh - hw * 1.1)} ${fx(hx + hw + 0.3)} ${fx(yt - hh)}Z`, "#6a84b8") : P(`M${fx(hx - 0.3)} ${fx(yt - hh)}h${fx(hw + 0.6)}l${fx(-hw * 0.5)} -1.5z`, roofs[i % 3]);
      if (i % 2) hs += R(hx + hw * 0.3, yt - hh * 0.6, 0.5, 1, "#3a4468");
    }
    s += hs;
    // the wall above casts a shadow over this tier's houses
    if (t < 6) {
      const y1 = 88 - (t + 1) * 10.6, w1 = 46 - (t + 1) * 5.6, e1 = cx - (t + 1) * 0.5;
      s += `<path d="M${fx(e1 - w1 + 3)} ${fx(y1 + h + 1)}Q${fx(e1)} ${fx(y1 + h + 4.4)} ${fx(e1 + w1 - 3)} ${fx(y1 + h + 1)}L${fx(e1 + w1 - 3)} ${fx(y1 + h + 6.4)}Q${fx(e1)} ${fx(y1 + h + 9.8)} ${fx(e1 - w1 + 3)} ${fx(y1 + h + 6.4)}Z" fill="url(#${u("sh")})"/>`;
    }
    s += P(wallD(ex, yt, w, h), `url(#${u("wall")})`, 'stroke="#6a7090" stroke-width=".25"');
    s += P(`M${fx(ex + 2)} ${fx(yt - 2.6)}Q${fx(ex + w * 0.5)} ${fx(yt - 2)} ${fx(ex + w)} ${fx(yt + 2)}Q${fx(ex + w + 1.6)} ${fx(yt + h * 0.7)} ${fx(ex + w - 3)} ${fx(yt + h + 1)}Q${fx(ex + w * 0.4)} ${fx(yt + h + 3.6)} ${fx(ex + 2)} ${fx(yt + h + 4.4)}Z`, "#4a5278", 'opacity=".3"');
    s += `<path d="M${fx(ex - w)} ${fx(yt + 2.2)}Q${fx(ex)} ${fx(yt - 2.8)} ${fx(ex + w)} ${fx(yt + 2.2)}" stroke="#fff" stroke-width=".5" fill="none" opacity=".85"/><path d="M${fx(ex - w + 3)} ${fx(yt + h + 1)}Q${fx(ex)} ${fx(yt + h + 4.4)} ${fx(ex + w - 3)} ${fx(yt + h + 1)}" stroke="#2a3058" stroke-width=".7" fill="none" opacity=".5"/>`;
    s += blocks(ex - w + 3, yt + 2.4, 2 * w - 6, h - 1, 4.2, 2.1, "#5a6488", 0.16, t + 5);
    const gx = ex - 6 - t * 0.5;
    s += P(`M${fx(gx - 2.2)} ${fx(yt + h + 2.6)}V${fx(yt + 4.6)}Q${fx(gx)} ${fx(yt + 2)} ${fx(gx + 2.2)} ${fx(yt + 4.6)}V${fx(yt + h + 2.6)}Z`, "#2a2a44");
    // round bastions at both ends, with blue conical roofs
    for (const sg of [-1, 1]) {
      const bx = ex + sg * (w - 1.2), by = yt + 1;
      s += R(bx - 2, by - 1, 4, h + 3.4, "#f0e8d8", 0.4, 'stroke="#6a7090" stroke-width=".2"') + R(bx + (sg > 0 ? 0 : -2), by - 1, 2, h + 3.4, "#8a92ac", 0.4, 'opacity=".4"') + P(`M${fx(bx - 2.5)} ${fx(by - 1)}L${fx(bx)} ${fx(by - 5)}L${fx(bx + 2.5)} ${fx(by - 1)}Z`, "#5a78b0", 'stroke="#2a3a70" stroke-width=".2"');
    }
  }
  // the rock keel: a pale grey-brown ridge that the tiers sit on and that cuts each wall (seen from above, like a ship's bow)
  s += defs(lin(u("rk"), [[0, "#d8c8b0"], [0.5, "#a89888"], [1, "#6a5c5a"]], 0, 0, 1, 0));
  s += P(`M${cx - 0.4} 18L${cx - 12} 96L${cx + 10} 96Z`, "#b8a894", 'opacity=".85"') + P(`M${cx + 0.4} 18L${cx + 10} 96L${cx + 1} 96Z`, "#4a3e44", 'opacity=".35"');
  for (let t = 6; t >= 0; t--) {
    const yt = 88 - t * 10.6, ex = cx - t * 0.5, hw = 2.2 + (6 - t) * 1.5, top = yt - 1.5, bot = yt + 10.5;
    s += P(`M${fx(ex - hw * 0.5)} ${fx(top)}L${fx(ex - hw)} ${fx(bot - 2)}L${fx(ex - hw * 0.3)} ${fx(bot)}L${fx(ex + hw * 0.7)} ${fx(bot - 1)}L${fx(ex + hw * 0.9)} ${fx(bot - 3)}L${fx(ex + hw * 0.4)} ${fx(top)}Z`, `url(#${u("rk")})`, 'stroke="#4a3e3c" stroke-width=".25"');
    s += P(`M${fx(ex + hw * 0.1)} ${fx(top)}L${fx(ex + hw * 0.4)} ${fx(top)}L${fx(ex + hw * 0.9)} ${fx(bot - 3)}L${fx(ex + hw * 0.7)} ${fx(bot - 1)}L${fx(ex + hw * 0.1)} ${fx(bot - 2)}Z`, "#3a2e34", 'opacity=".45"');
    s += `<path d="M${fx(ex - hw * 0.5)} ${fx(top)}L${fx(ex - hw)} ${fx(bot - 2)}" stroke="#fff6e4" stroke-width=".5" opacity=".7"/>` + E(ex - hw * 0.2, bot - 0.6, hw * 0.7, 0.7, "#7a9a58", 'opacity=".8"') + E(ex + hw * 0.3, top + 2.4, hw * 0.4, 0.5, "#8aa860", 'opacity=".7"');
  }
  s += P(`M${cx - 1} 18L${cx - 2.6} 40L${cx - 4.6} 60L${cx - 7.6} 80L${cx - 13} 99L${cx + 12} 99L${cx + 6} 80L${cx + 3.6} 60L${cx + 1.8} 40L${cx + 0.8} 18Z`, "none");
  s += P(`M${cx - 8} 91L${cx - 13} 99L${cx + 11} 99L${cx + 6} 91Q${cx - 1} 94 ${cx - 8} 91Z`, `url(#${u("rk")})`, 'stroke="#4a3e3c" stroke-width=".25"') + `<path d="M${cx - 8} 91L${cx - 13} 99" stroke="#fff6e4" stroke-width=".5" opacity=".7"/>` + E(cx - 5, 95.4, 2.4, 0.9, "#7a9a58", 'opacity=".8"') + E(cx + 4, 96, 2, 0.8, "#6a8a50", 'opacity=".8"');
  // banners: the White Tree on black on the upper tiers, small pennants on bastions
  s += standard(cx - 20.6, 20, 13, 14, "#14161e", tree(8, "#f4eed8"), { len: 15, amp: 1.4, ph: 0.6, trim: "#c8c8d0", edge: "#000", n: 4, dir: 1 });
  s += standard(cx + 26.6, 40, 10, 11, "#14161e", tree(6.4, "#f4eed8"), { len: 17, amp: 1.2, ph: 2, trim: "#c8c8d0", edge: "#000", n: 4, dir: -1 });
  for (const [bx, by] of [[cx - 21, 50], [cx + 20, 60], [cx - 14, 72]]) s += `<path d="M${bx} ${by}V${by - 8}" stroke="#4a4a60" stroke-width=".35"/>` + pennant(bx, by - 8, 5, 2.4, "#f4f0e4", "#9aa0b8", 1);
  s += `</g>`;
  // the plain below
  s += mist(u("m1"), 80, 12, "#f6e8d4", 0.5);
  s += P("M0 92C20 88 40 90 60 91C80 92 90 90 100 90L100 110L0 110Z", `url(#${u("plain")})`);
  s += P("M0 92C20 88 40 90 60 91C80 92 90 90 100 90L100 93C90 92 80 95 60 94C40 93 20 91 0 95Z", "#e8e0a0", 'opacity=".35"') + hatch(5, 60, 0, 93, 100, 20, "#d8d890", 0.25, 0.3, 1.6, -1.57) + hatch(6, 40, 0, 94, 100, 20, "#1a3a1a", 0.3, 0.35, 1.6, -1.57);
  s += `<path d="M20 110C30 100 46 96 56 92" stroke="#d8c898" stroke-width="2" opacity=".5" fill="none"/>`;
  for (let i = 0; i < 6; i++) s += tiny(14 + i * 13 + (i % 2) * 4, 97 + (i % 3), 4.4, "#2a3a4a", { spearCol: "#fff0c0", head: "#d0b090" });
  s += sparks(3, 8, 5, 5, 60, 40, "#fff6c0", 0.25);
  return finish(s, { vig: 0.5 });
};

// A standard on a pole: cloth `w` x `h` hanging from the pole top (x, y), waving to the right (dir 1) or left; pole runs down `len`.
function standard(x, y, w, h, col, emblem, o = {}) {
  const { dir = 1, len = 60, amp = 2.2, ph = 0, trim = "#d8c070", edge = null, fin = "#e8c860", pole = "#4a3624", lit = "#fff0c0" } = o;
  const N = o.n || 6, top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, dy = Math.sin(t * 5.2 + ph) * amp * (0.3 + t);
    top.push([x + dir * w * t, y + dy - t * 0.6]);
    bot.push([x + dir * w * t * 0.96, y + h * (1 - 0.06 * t) + dy * 1.05 + t * 1.2]);
  }
  let d = pts(top) + bot.slice().reverse().map(([a, b]) => `L${fx(a)} ${fx(b)}`).join("") + "Z";
  let g = `<path d="M${fx(x)} ${fx(y - 1.4)}V${fx(y + len)}" stroke="${pole}" stroke-width="${fx(w * 0.035 + 0.5)}" stroke-linecap="round"/><path d="M${fx(x - 0.2)} ${fx(y - 1)}V${fx(y + len)}" stroke="${lit}" stroke-width="0.2" opacity=".6"/>`;
  g += C(x, y - 2, w * 0.035 + 0.9, fin, 'stroke="#000" stroke-width=".15"');
  g += `<path d="${d}" fill="${col}" stroke="${edge || mix(col, "#000000", 0.6)}" stroke-width="0.3" stroke-linejoin="round"/>`;
  // fold shading
  for (let i = 0; i < N; i++) {
    const poly = pts([top[i], top[i + 1], bot[i + 1], bot[i]]) + "Z";
    g += `<path d="${poly}" fill="${i % 2 ? "#000" : "#fff"}" opacity="${i % 2 ? 0.2 : 0.1}"/>`;
  }
  g += `<path d="${pts(top)}" stroke="${lit}" stroke-width="0.4" fill="none" opacity=".75"/><path d="${pts(bot)}" stroke="#000" stroke-width="0.3" fill="none" opacity=".3"/>`;
  g += `<path d="${pts(top.map(([a, b]) => [a, b + h * 0.07]))} " stroke="${trim}" stroke-width="0.45" fill="none" opacity=".8"/>`;
  const mid = top[3], mb = bot[3];
  g += `<g transform="translate(${fx((mid[0] + mb[0]) / 2)} ${fx((mid[1] + mb[1]) / 2)}) scale(${dir * 1} 1)">${emblem}</g>`;
  return g;
}
// emblems, drawn about (0,0) in roughly a 10-unit box
const embTree = (c = "#f4eed8", sz = 11) => tree(sz, c);
const embHorse = (c = "#f4eed8") => `<g fill="${c}"><path d="M-5 3C-5 -1 -3 -2 -1 -2.4C0 -4 1.6 -5.6 3.4 -6.4L3.8 -4.8C4.8 -4.2 5.4 -3 5.2 -1.8L3.4 -1.6C2.4 -1 1.6 0 1.4 1.4L1.8 4.6L0.6 4.6L-0.2 1.8L-2 1.8L-3 4.6L-4.2 4.6Z"/><path d="M-5 -1C-6.4 -2 -7.4 -0.6 -6.6 1.2C-6 0 -5.4 -0.2 -5 0.4Z"/></g><path d="M-3.8 -1.4C-3 -3.4 -1.6 -4.6 0 -5" stroke="${c}" stroke-width="0.8" fill="none"/>`;
const embSwan = (c = "#f4f6fa") => `<g fill="${c}"><path d="M-5 2C-4 4 3 4.6 5.6 1.6C3.6 2.4 0 2.6 -2 1C-1 0 0 -0.6 1.6 -0.4C3 -2.2 3.4 -4.6 2 -6.2C1 -7 -0.4 -6.6 -0.6 -5.4C0.2 -5.8 1 -5.4 1 -4.2C0.4 -3 -1 -2 -2.4 -1.2C-4 -0.6 -5 0.4 -5 2Z"/></g><path d="M-6 5.4C-3 6.6 3 6.6 6 5.4" stroke="${c}" stroke-width="0.6" fill="none"/>`;
const embLeaf = (c = "#e8f0e0") => `<path d="M0 -6.4C3.8 -3.4 4 2 0 6.4C-4 2 -3.8 -3.4 0 -6.4Z" fill="${c}"/><path d="M0 -5.4V5.4" stroke="#2a5a3a" stroke-width="0.4"/>`;
const embStar = (c = "#f4eed8") => `<path d="M0 -6L1.4 -1.6L6 -1.6L2.3 1.2L3.7 5.6L0 2.9L-3.7 5.6L-2.3 1.2L-6 -1.6L-1.4 -1.6Z" fill="${c}"/>`;

// ===============================================================================================================
// BANNERS: a field of massed standards of the Free Peoples with an army below, in dawn light
// ===============================================================================================================
SCENES["banners"] = () => {
  const u = ids("banners");
  let s = defs(
    lin(u("sky"), [[0, "#3c4f94"], [0.3, "#9a78a8"], [0.58, "#f2a880"], [0.8, "#ffd89a"], [1, "#fff0c0"]]),
    rad(u("sun"), [[0, "#fffbe6"], [0.25, "#fff0b0", 0.9], [0.6, "#ffc070", 0.35], [1, "#ff9a50", 0]]),
    lin(u("gr"), [[0, "#5a5a3a"], [0.35, "#2a3a2a"], [1, "#0c1410"]])
  );
  s += `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  s += E(26, 58, 64, 56, `url(#${u("sun")})`) + rays(26, 58, 14, "#fff2b8", 0.1, 140, 0.3);
  s += C(26, 58, 6.4, "#fffdf0") + C(26, 58, 9, "#fff6c8", 'opacity=".5"');
  s += clouds(3, 16, 6, "#e8b8c0", 0.35, 1.5) + clouds(8, 30, 5, "#ffd0a0", 0.3, 1.5);
  s += ridge(6, 62, 5, "#8a7aa8", { rim: "#ffe8b8", n: 5 }) + mist(u("m0"), 56, 12, "#ffe2b8", 0.55) + ridge(17, 67, 4, "#5a5a80", { rim: "#ffd9a0", n: 5 });
  s += mist(u("m1"), 62, 14, "#ffd9b0", 0.5);
  // far standards on the horizon (simple pennants)
  const fc = ["#1a1c2a", "#2f6a3a", "#2a54b8", "#e8e4d8", "#8a2a22"];
  for (let i = 0; i < 16; i++) {
    const x = 4 + i * 6.1 + (i % 3) * 1.2, y = 54 + (i % 4) * 1.6;
    s += `<path d="M${fx(x)} ${fx(y + 10)}V${fx(y)}" stroke="#3a2a20" stroke-width=".3"/><path d="M${fx(x)} ${fx(y)}q2.2 -0.6 4.6 0.6l-0.6 1.5l0.6 1.5q-2.4 -1 -4.6 0.2z" fill="${fc[i % 5]}"/>`;
  }
  // the army: ranks of spears and helms, backlit
  s += P("M0 70C30 68 60 72 100 69L100 110L0 110Z", `url(#${u("gr")})`);
  const rr = rng(5);
  for (let row = 0; row < 3; row++) {
    const n = 20 - row * 5, hh = 5 + row * 3, yy = 72 + row * 7;
    let sp = "";
    for (let i = 0; i < n; i++) {
      const x = (i + 0.3 + rr() * 0.5) * (100 / n);
      sp += `M${fx(x + 3)} ${fx(yy + 1)}L${fx(x + 3.6)} ${fx(yy - hh * 1.9 - rr() * 5)}`;
      s += tiny(x, yy + rr(), hh, row === 2 ? "#0a0c12" : "#181a24", { sp: false, head: ["#6a7088", "#8a90a4", "#b8bece"][row] });
    }
    s += `<path d="${sp}" stroke="${row === 2 ? "#0a0c12" : "#14161e"}" stroke-width="${0.25 + row * 0.15}"/>`;
    s += mist(u("mr" + row), yy - 6, 8, "#ffc890", 0.22);
  }
  // the great standards in front
  s += standard(14, 30, 28, 22, "#14161e", embTree("#f4eed8", 15), { len: 82, amp: 2.6, ph: 0.4, trim: "#c8c8d0", edge: "#000" });
  s += standard(48, 36, 22, 15, "#2f6a3a", embHorse(), { len: 80, amp: 2, ph: 2, trim: "#e8d890" });
  s += standard(78, 26, 24, 17, "#2a54b8", embSwan(), { len: 92, amp: 2.4, ph: 1, dir: -1, trim: "#e8e4d8" });
  s += standard(92, 44, 16, 11, "#e8e4d8", embLeaf("#2f6a3a"), { len: 70, amp: 1.6, ph: 3, dir: -1, trim: "#8aa0a0", edge: "#7a8090" });
  s += standard(34, 54, 14, 9, "#8a2a22", embStar("#e8d890"), { len: 60, amp: 1.4, ph: 4, trim: "#e8d890" });
  s += sparks(3, 14, 5, 5, 95, 70, "#fff0b0", 0.3);
  return finish(s, { vig: 0.55 });
};

// A hulking stone-grey mountain troll facing right (dir -1 mirrors), feet on (x, y), `h` tall (60-unit grid). pose 0: club raised; 1: boulder overhead
function stoneTroll(gid, x, y, h, o = {}) {
  const { pose = 0, dir = 1, rim = "#bcd0ff", warm = "#ff9a50", skin = "#8a9096", seed = 1 } = o;
  const k = h / 60, dk = mix(skin, "#000000", 0.5);
  let g = defs(vgrad(gid, skin, 0.25, 0.55));
  const T = `url(#${gid})`;
  // legs
  g += ribbon(bez([-5, -28], [-9, -20], [-8, -8], [-9, -0.5], 6), 13, 10, mix(skin, "#000000", 0.25), "#000", 0.4) + ribbon(bez([5, -28], [10, -20], [9, -8], [11, -0.5], 6), 13.4, 10.4, T, "#000", 0.4);
  g += P("M-15 0C-15 -3 -6 -3 -4 0Z", dk, 'stroke="#000" stroke-width=".3"') + P("M6 0C6 -3 16 -3 17 0Z", dk, 'stroke="#000" stroke-width=".3"');
  // far arm
  if (pose === 0) g += ribbon(bez([-12, -48], [-20, -44], [-22, -34], [-17, -26], 8), 9, 7, mix(skin, "#000000", 0.3), "#000", 0.4) + C(-17, -25, 3.6, mix(skin, "#000000", 0.3), 'stroke="#000" stroke-width=".3"');
  else g += ribbon(bez([-12, -48], [-20, -52], [-18, -62], [-8, -70], 8), 9, 7, mix(skin, "#000000", 0.3), "#000", 0.4);
  // torso with belly, fur loin
  g += PS("M-15 -26C-19 -36 -17 -48 -9 -52C-1 -55 11 -53 15 -47C19 -39 17 -30 13 -26C8 -24 -8 -24 -15 -26Z", T, "#000000aa", 0.5);
  g += P("M4 -52C12 -52 18 -46 17 -38C16 -32 14 -28 12 -26C14 -34 12 -44 4 -52Z", "#000", 'opacity=".3"');
  g += `<path d="M-16 -40C-17 -46 -12 -51 -6 -52.4" stroke="${rim}" stroke-width="0.7" fill="none" opacity=".9"/><path d="M-6 -40C-2 -36 6 -36 10 -40M-10 -32C-4 -29 4 -29 10 -32" stroke="#000" stroke-width="0.5" opacity=".35" fill="none"/>`;
  g += P("M-14 -26L14 -26L16 -17L10 -19L6 -14L2 -19L-3 -13L-7 -19L-13 -15Z", "#5a4630", 'stroke="#000" stroke-width=".3"') + R(-14.4, -27.6, 29, 2.4, "#2a1c12", 0.6);
  // stone cracks, plates and lichen
  const r = rng(seed * 13);
  let ck = "", mo = "";
  for (let i = 0; i < 9; i++) { let px = -14 + r() * 28, py = -50 + r() * 22; ck += `M${fx(px)} ${fx(py)}l${fx((r() - 0.5) * 4)} ${fx(2 + r() * 3)}l${fx((r() - 0.5) * 4)} ${fx(2 + r() * 3)}`; mo += C(-12 + r() * 24, -50 + r() * 22, 0.8 + r() * 1.4, "#6a8a60", 'opacity=".4"'); }
  g += `<path d="${ck}" stroke="#000" stroke-width="0.35" opacity=".45" fill="none"/>` + mo;
  // near arm and weapon
  if (pose === 0) {
    g += `<path d="M20 -56L26 -88" stroke="#4a3220" stroke-width="3.4" stroke-linecap="round"/><path d="M19.4 -56L25 -86" stroke="#8a6a44" stroke-width="0.6" opacity=".7"/>` + PS("M20 -86C16 -92 18 -102 26 -102C34 -102 36 -92 30 -86Z", "#5a4a3a", "#000", 0.5) + `<path d="M22 -98l-2 -3M27 -102l0 -3M32 -98l2 -3M20 -92l-3 0M33 -90l3 0" stroke="#aab0b8" stroke-width="1.2" stroke-linecap="round"/>`;
    g += ribbon(bez([10, -48], [20, -50], [24, -56], [22, -58], 8), 10, 8, T, "#000", 0.4) + C(22, -58, 3.8, T, 'stroke="#000" stroke-width=".3"');
  } else {
    g += PS("M-14 -78C-22 -84 -14 -96 -2 -94C8 -94 16 -88 10 -78C4 -72 -6 -72 -14 -78Z", "#6a7078", "#000", 0.5) + `<path d="M-10 -84l4 3l-1 5M2 -90l-3 5l4 3M6 -82l-4 2" stroke="#000" stroke-width="0.4" opacity=".5" fill="none"/><path d="M-12 -88C-8 -92 0 -93 6 -90" stroke="${rim}" stroke-width="0.8" fill="none" opacity=".8"/>`;
    g += ribbon(bez([10, -48], [20, -54], [18, -66], [8, -74], 8), 10, 8, T, "#000", 0.4) + C(8, -74, 3.8, T, 'stroke="#000" stroke-width=".3"');
  }
  // thick neck, then the head sunk between the shoulders
  g += P("M-7 -54L-6 -49L8 -49L8.6 -54Z", mix(skin, "#000000", 0.2), 'stroke="#000" stroke-width=".3"');
  g += PS("M-8 -52C-9 -60 -3 -64 4 -62C10 -60 11 -54 9 -50L4 -47L-4 -47Z", T, "#000000aa", 0.45);
  g += P("M-9 -56C-5 -59 3 -59 10 -56C5 -57 -3 -56 -8 -53Z", "#14181c", 'opacity=".75"') + C(-1, -55, 0.9, "#ffcf4a") + C(5.4, -55, 0.9, "#ffcf4a") + C(-1, -55, 2.4, "#ff9a20", 'opacity=".3"') + C(5.4, -55, 2.4, "#ff9a20", 'opacity=".3"');
  g += P("M-4 -50C-1 -48 5 -48 8 -50L7 -47L-3 -47Z", "#120c0a") + `<path d="M-3 -50l-0.4 -2.4M8 -50l0.6 -2.6" stroke="#e8e0c8" stroke-width="1.1" stroke-linecap="round"/><path d="M-8 -52C-9 -58 -5 -63 1 -63" stroke="${rim}" stroke-width="0.7" fill="none" opacity=".9"/><path d="M9 -56L13 -58L10 -52Z" fill="${dk}"/>`;
  g += `<path d="M-14 -44C-12 -40 -9 -38 -6 -37" stroke="${warm}" stroke-width="0.5" fill="none" opacity=".6"/>`;
  return `<g transform="translate(${fx(x)} ${fx(y)}) scale(${dir * k} ${k})">${g}</g>`;
}

// ===============================================================================================================
// MOUNTAIN TROLLS: two hulking stone-grey trolls in a snowy pass at night, torches and tiny people below
// ===============================================================================================================
SCENES["mountain-trolls"] = () => {
  const u = ids("mountain-trolls");
  let s = defs(
    lin(u("sky"), [[0, "#060a1c"], [0.5, "#1a2a58"], [1, "#4a5e98"]]),
    lin(u("snow"), [[0, "#dfe8ff"], [0.4, "#9aaed8"], [1, "#2a3a68"]]),
    lin(u("cliff"), [[0, "#2a3048"], [1, "#0a0e1a"]]),
    rad(u("moon"), [[0, "#ffffff", 0.9], [0.2, "#e8f0ff", 0.5], [1, "#9ab8ff", 0]])
  );
  s += `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  s += stars(4, 40, 40);
  s += E(70, 22, 40, 40, `url(#${u("moon")})`) + C(70, 22, 6, "#f6f8ff") + C(68.4, 20.6, 1.4, "#d8e0f0", 'opacity=".5"') + C(72, 24, 1, "#d8e0f0", 'opacity=".4"');
  s += clouds(3, 30, 5, "#3a4a80", 0.4, 1.6);
  // far peaks
  s += P("M0 64L10 40L18 50L30 26L40 46L50 34L62 52L74 30L86 48L100 36L100 70L0 70Z", "#4a5c98") + P("M30 26L40 46L34 44L28 34ZM74 30L86 48L78 46L72 38ZM10 40L18 50L12 48Z", "#e8eeff", 'opacity=".85"') + P("M50 34L62 52L56 58L46 48Z", "#000", 'opacity=".2"');
  s += mist(u("m0"), 50, 18, "#9ab0e8", 0.45);
  s += P("M0 74L12 52L22 60L34 46L44 60L58 54L70 62L82 48L100 58L100 84L0 84Z", "#2c3a6a") + P("M12 52L22 60L16 62ZM34 46L44 60L38 58ZM82 48L100 58L90 56Z", "#cfdcff", 'opacity=".75"');
  s += mist(u("m1"), 62, 16, "#8aa0d8", 0.4);
  // trolls on the high shoulders
  s += stoneTroll(u("t1"), 24, 82, 34, { pose: 0, seed: 1 });
  s += stoneTroll(u("t2"), 76, 80, 31, { pose: 1, dir: -1, seed: 2, skin: "#7e868e" });
  // pass walls in the foreground, snow-capped, framing the scene
  s += P("M0 110V44C6 44 12 54 16 64C20 74 18 86 24 92L30 110Z", `url(#${u("cliff")})`) + P("M100 110V40C94 42 90 52 86 62C82 74 84 88 78 94L70 110Z", `url(#${u("cliff")})`);
  s += P("M0 44C6 44 12 54 16 64C13 60 8 54 0 52Z", "#dfe8ff") + P("M100 40C94 42 90 52 86 62C89 58 94 52 100 48Z", "#dfe8ff");
  s += `<path d="M16 64C20 74 18 86 24 92M86 62C82 74 84 88 78 94" stroke="#9ab8ff" stroke-width=".6" fill="none" opacity=".5"/>`;
  // snowy path winding up the pass, and the tiny company
  s += P("M30 110C34 98 50 96 52 90C54 84 44 84 48 78C50 76 56 76 56 76C58 76 60 78 56 82C50 90 66 92 70 110Z", `url(#${u("snow")})`, 'opacity=".95"');
  s += P("M30 110C34 98 50 96 52 90C54 84 44 84 48 78", "none", 'stroke="#fff" stroke-width=".5" opacity=".6"');
  for (const [x, y] of [[44, 98], [49, 94], [53, 90], [51, 85], [47, 81]]) s += tiny(x, y, 4 + (y - 80) * 0.06, "#1a2038", { head: "#c8a888", spearCol: "#cfd8e8" }) + C(x + 1.2, y - 6, 1.6, "#ff9a3a", 'opacity=".5"') + C(x + 1.2, y - 6, 0.5, "#ffe090");
  s += glow(u("tg"), 50, 90, 16, "#ff9a3a", 0.3);
  // falling snow
  const sr = rng(6);
  let sn = "";
  for (let i = 0; i < 46; i++) sn += `<circle cx="${fx(sr() * 100)}" cy="${fx(sr() * 100)}" r="${fx(0.25 + sr() * 0.45)}"/>`;
  s += `<g fill="#fff" opacity=".7">${sn}</g>`;
  return finish(s, { vig: 0.75 });
};

// One of the Nine, walking right through wind (the cloak streams to the left). Feet at (x, y), `h` tall, 20-unit grid.
// o.who: gandalf | aragorn | legolas | boromir | gimli | hobbit
function walker(x, y, h, o = {}) {
  const { who = "hobbit", cloak = "#5a5048", cloakD = null, hair = "#6a4a30", rim = "#e8f0ff", dir = 1, step = 0, gear = "" } = o;
  const k = h / 20, cd = cloakD || mix(cloak, "#000000", 0.45);
  const tall = who !== "hobbit" && who !== "gimli";
  const fat = who === "gimli" ? 1.3 : who === "hobbit" ? 1.2 : 1;
  const sk = who === "legolas" ? "#f0d8c4" : "#d8a888";
  let g = "";
  // staff / weapon behind
  if (who === "gandalf") g += `<path d="M5.4 0.4L7.6 -27" stroke="#6a5038" stroke-width="0.9" stroke-linecap="round"/><path d="M5.3 -2L7.3 -26" stroke="#d8b888" stroke-width="0.25"/>` + C(7.8, -28.2, 1.6, "#fff", 'opacity=".95"') + C(7.8, -28.2, 5.4, "#d8ecff", 'opacity=".35"');
  if (who === "aragorn") g += `<path d="M-1 -10L-6 -6" stroke="#5a4a38" stroke-width="1.4" stroke-linecap="round"/><path d="M-6 -6L-9 -4" stroke="#c9b888" stroke-width="0.9" stroke-linecap="round"/>`;
  if (who === "legolas") g += `<path d="M-2.4 -18C-6.4 -14 -6.4 -6 -2.4 -2" stroke="#6a4a2a" stroke-width="0.9" fill="none"/><path d="M-2.4 -18L-2.4 -2" stroke="#d8d0b0" stroke-width="0.2"/><path d="M-1 -15L-4.6 -20M0 -15L-2.8 -20.6" stroke="#c9b888" stroke-width="0.6"/>`;
  if (who === "boromir") g += C(-3, -12, 4.6, "#6a3a2a", 'stroke="#000" stroke-width=".3"') + C(-3, -12, 3.6, "none", 'stroke="#c8c0b0" stroke-width=".5"') + C(-3, -12, 1, "#c8c0b0");
  if (who === "gimli") g += `<path d="M-2.4 -10L-7 -17" stroke="#4a3220" stroke-width="0.9" stroke-linecap="round"/>` + P("M-6 -20C-10 -22 -11.6 -16 -7.4 -14Z", "#cfd6e0", 'stroke="#000" stroke-width=".25"');
  // legs
  const sw = (step ? 1 : -1) * 2.2 * fat;
  g += `<path d="M-0.4 -8L${fx(-1.6 - sw)} -0.6M0.6 -8L${fx(1.6 + sw)} -0.6" stroke="${cd}" stroke-width="${fx(1.8 * fat)}" stroke-linecap="round"/><path d="M${fx(-3.2 - sw)} -0.3h2.4M${fx(0.6 + sw)} -0.3h2.8" stroke="#1a1412" stroke-width="1" stroke-linecap="round"/>`;
  // cloak: wind-blown to the back
  const bw = (tall ? 3.6 : 3.2) * fat;
  g += `<path d="M${fx(-bw * 0.4)} -16.4C${fx(-bw * 1.6)} -14 ${fx(-bw * 3.2)} -9 ${fx(-bw * 5)} -3.4C${fx(-bw * 3.4)} -4 ${fx(-bw * 2)} -3.4 ${fx(-bw * 1)} -1.4L${fx(bw * 0.8)} -1.6C${fx(bw * 1.2)} -8 ${fx(bw * 0.9)} -13 ${fx(bw * 0.2)} -16.6Z" fill="${cloak}" stroke="${cd}" stroke-width="0.3" stroke-linejoin="round"/>`;
  g += `<path d="M${fx(bw * 0.2)} -16.6C${fx(bw * 0.9)} -13 ${fx(bw * 1.2)} -8 ${fx(bw * 0.8)} -1.6L${fx(-bw * 0.2)} -1.6C${fx(bw * 0.4)} -8 ${fx(bw * 0.4)} -13 ${fx(bw * 0.2)} -16.6Z" fill="#000" opacity=".28"/><path d="M${fx(-bw * 0.6)} -15C${fx(-bw * 1.4)} -11 ${fx(-bw * 2.4)} -8 ${fx(-bw * 3.4)} -5.4M${fx(-bw * 0.2)} -12C${fx(-bw * 1)} -8 ${fx(-bw * 1.6)} -5 ${fx(-bw * 2)} -3" stroke="#000" stroke-width="0.3" opacity=".35" fill="none"/>`;
  g += `<path d="M${fx(-bw * 0.4)} -16.4C${fx(-bw * 1.4)} -14.4 ${fx(-bw * 2.6)} -10.6 ${fx(-bw * 4)} -5.6" stroke="${rim}" stroke-width="0.4" fill="none" opacity=".8"/>`;
  // head and head-gear
  const hy = -18.4, hr = who === "hobbit" ? 2.2 : 1.9;
  g += `<path d="M-0.6 -15.4L-0.3 -17.6L1.7 -17.6L2 -15.4Z" fill="${sk}"/><path d="M0.8 -15.6L1.7 -17.4L2 -15.4Z" fill="#000" opacity=".2"/>` + C(0.9, hy, hr, sk);
  g += P(`M2 ${hy - 0.4}l1 0.6-1 0.6z`, "#000", 'opacity=".25"');
  if (who === "gandalf") {
    g += P(`M-0.4 ${hy + 0.4}C-0.2 ${hy + 4.6} 2.2 ${hy + 4.6} 2.4 ${hy + 0.8}L2.4 ${hy + 0.2}Z`, "#f4f4f8") + P(`M-3 ${hy - 1.6}L5 ${hy - 1.6}L3.4 ${hy - 3}L2 ${hy - 11.6}L0 ${hy - 3}Z`, "#6a7482", 'stroke="#1a1e28" stroke-width=".3"') + `<path d="M-3.6 ${hy - 1.6}H5.6" stroke="#1a1e28" stroke-width="0.9" stroke-linecap="round"/><path d="M0.2 ${hy - 3}L2 ${hy - 11}" stroke="#aab4c4" stroke-width="0.3"/>`;
  } else if (who === "aragorn" || who === "boromir") {
    g += P(`M-0.8 ${hy + 0.6}C-1.4 ${hy - 2.4} 1.2 ${hy - 3} 2.4 ${hy - 1}C1 ${hy - 1.6} -0.2 ${hy - 1.2} -0.8 ${hy + 0.6}Z`, hair) + P(`M-0.8 ${hy}C-2.4 ${hy + 2} -3.4 ${hy + 3.6} -3.6 ${hy + 5}C-2 ${hy + 4} -0.8 ${hy + 3} 0 ${hy + 1.6}Z`, hair) + (who === "aragorn" ? P(`M1.2 ${hy + 1}C1.6 ${hy + 2.4} 2.6 ${hy + 2.4} 2.6 ${hy + 0.8}Z`, mix(hair, "#000000", 0.2)) : "");
  } else if (who === "legolas") {
    g += P(`M-0.8 ${hy + 0.4}C-1.6 ${hy - 2.4} 1.2 ${hy - 3} 2.4 ${hy - 1}C1 ${hy - 1.6} -0.2 ${hy - 1.2} -0.8 ${hy + 0.4}Z`, "#e8d890") + P(`M-0.6 ${hy - 0.4}C-2.4 ${hy + 2} -3.4 ${hy + 5} -3.6 ${hy + 8}C-1.6 ${hy + 6} -0.4 ${hy + 3} 0.2 ${hy + 1}Z`, "#e8d890") + P(`M1 ${hy - 1.2}l1.2 -0.4-0.8 1z`, sk);
  } else if (who === "gimli") {
    g += P(`M-1.2 ${hy + 0.2}C-1.6 ${hy - 2.4} 1.4 ${hy - 3} 2.6 ${hy - 0.8}L2.6 ${hy - 0.2}L-1.2 ${hy}Z`, "#8a8e9a", 'stroke="#000" stroke-width=".25"') + P(`M-0.6 ${hy + 0.8}C-1 ${hy + 4.6} 2.6 ${hy + 5} 3.2 ${hy + 1}C2 ${hy + 2} 0.8 ${hy + 1.6} -0.6 ${hy + 0.8}Z`, "#b8683a");
  } else {
    g += P(`M-0.8 ${hy - 0.2}C-1.6 ${hy - 2.6} 1.4 ${hy - 3.2} 2.6 ${hy - 1}C1.4 ${hy - 1.8} 0 ${hy - 1.4} -0.8 ${hy - 0.2}Z`, "#6a4a2a") + `<path d="M-0.6 ${hy - 2.6}q0.6 -0.9 1.4 -0.4M0.8 ${hy - 3}q0.8 -0.8 1.5 -0.2" stroke="#6a4a2a" stroke-width="0.6" fill="none"/>`;
  }
  if (who === "hobbit") g += P(`M-1 ${hy - 0.6}C-2.4 ${hy + 1.4} -3 ${hy + 3.4} -3 ${hy + 5}L-0.6 ${hy + 4}Z`, cloak);
  // arm + extras
  g += `<path d="M0.8 -15L3.4 -11L${who === "gandalf" ? "5.4 -12" : "4.6 -10"}" stroke="${cloak}" stroke-width="1.5" stroke-linecap="round" fill="none"/>`;
  if (who === "hobbit" && o.pack) g += P(`M-3.6 -14C-6.4 -14 -6.8 -9 -4.2 -8L-0.4 -9Z`, "#8a6a40", 'stroke="#000" stroke-width=".3"');
  if (who === "hobbit" && o.sting) g += `<path d="M4.6 -10L8.6 -13" stroke="#8ae0ff" stroke-width="0.6"/>` + C(8.8, -13.2, 1.6, "#8ae0ff", 'opacity=".4"');
  g += gear;
  return `<g transform="translate(${fx(x)} ${fx(y)}) scale(${dir * k} ${k})">${g}</g>`;
}

// ===============================================================================================================
// FELLOWSHIP: the Nine Walkers crossing a snowy mountain pass
// ===============================================================================================================
SCENES["fellowship"] = () => {
  const u = ids("fellowship");
  let s = defs(
    lin(u("sky"), [[0, "#6a7ea8"], [0.5, "#b4c4dc"], [1, "#eef2f8"]]),
    lin(u("sn"), [[0, "#f4f8ff"], [0.5, "#c8d6ee"], [1, "#6a7ca8"]]),
    lin(u("mt"), [[0, "#5a6a94"], [1, "#9aa8cc"]]),
    rad(u("sun"), [[0, "#fff8e0", 0.95], [0.3, "#ffe8b0", 0.5], [1, "#ffe8b0", 0]])
  );
  s += `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  s += E(26, 24, 40, 30, `url(#${u("sun")})`) + C(26, 24, 4.4, "#fffaf0", 'opacity=".95"');
  s += clouds(3, 14, 6, "#dfe6f4", 0.5, 1.6) + clouds(6, 34, 5, "#c8d2e8", 0.45, 1.8);
  // Caradhras: a great peak with a plume of blown snow
  s += P("M20 78L40 34L52 14L60 28L66 22L80 46L100 56V80Z", `url(#${u("mt")})`) + P("M52 14L60 28L66 22L72 34L64 36L58 44L50 30Z", "#f8faff", 'opacity=".95"') + P("M60 28L66 22L80 46L100 56V80H82L70 52Z", "#1a2448", 'opacity=".32"');
  s += `<path d="M52 14L60 28L66 22L80 46M40 34L52 14" stroke="#fff" stroke-width=".5" fill="none" opacity=".8"/>`;
  s += P("M52 14C62 12 74 16 86 22C76 20 66 22 58 26Z", "#ffffff", 'opacity=".55"') + P("M54 16C66 16 78 22 92 30C80 26 68 26 58 30Z", "#ffffff", 'opacity=".35"');
  s += P("M0 74L14 52L26 62L38 48L48 70L100 70V84H0Z", "#7a8ab4") + mist(u("m0"), 60, 18, "#eef2f8", 0.6);
  // snowfield with a trail of footprints; dark rocks in the snow
  s += P("M0 66C20 62 40 66 60 60C76 56 90 54 100 54V110H0Z", `url(#${u("sn")})`);
  s += P("M0 66C20 62 40 66 60 60C76 56 90 54 100 54L100 57C90 58 76 60 60 64C40 70 20 66 0 70Z", "#fff", 'opacity=".8"');
  s += `<path d="M92 41L-4 99" stroke="#8a9cc8" stroke-width="3.6" opacity=".38" fill="none" stroke-linecap="round"/><path d="M92 40L-4 98" stroke="#fff" stroke-width="0.5" opacity=".5"/>`;
  s += hatch(3, 50, 0, 62, 100, 40, "#8aa0cc", 0.3, 0.3, 3, -0.25);
  // the Nine, far to near (Gandalf leads)
  s += walker(80, 53, 14, { who: "gandalf", cloak: "#8a94a6", step: 1, rim: "#fff" });
  s += walker(71, 57, 15.5, { who: "legolas", cloak: "#aab8a4", step: 0 });
  s += walker(63, 61, 16.5, { who: "boromir", cloak: "#7a3a2a", step: 1, hair: "#6a4a30" });
  s += walker(55, 65.5, 9.6, { who: "hobbit", cloak: "#6a5a3a", step: 0, sting: true, hair: "#5a3a20" });
  s += walker(48, 69, 9.4, { who: "hobbit", cloak: "#7a6a4a", step: 1, pack: true, hair: "#8a5a30" });
  s += walker(42, 72, 9.4, { who: "hobbit", cloak: "#5a6a4a", step: 0, hair: "#7a5a30" });
  s += walker(35, 75.5, 9.6, { who: "hobbit", cloak: "#6a4a4a", step: 1, hair: "#9a7a40" });
  s += walker(27, 80, 14, { who: "gimli", cloak: "#7a4a30", step: 0 });
  s += walker(16, 88, 23, { who: "aragorn", cloak: "#3a4a3a", step: 1, hair: "#2a1e18" });
  // wind-driven snow streaks and flakes
  const sr = rng(8);
  let st = "", fl = "";
  for (let i = 0; i < 70; i++) { const x = sr() * 110, y = sr() * 100, l = 3 + sr() * 9; st += `M${fx(x)} ${fx(y)}l${fx(-l)} ${fx(l * 0.18)}`; }
  for (let i = 0; i < 40; i++) fl += `<circle cx="${fx(sr() * 100)}" cy="${fx(sr() * 100)}" r="${fx(0.25 + sr() * 0.45)}"/>`;
  s += `<path d="${st}" stroke="#fff" stroke-width="0.3" opacity=".6" stroke-linecap="round"/><g fill="#fff" opacity=".8">${fl}</g>`;
  s += mist(u("m1"), 70, 20, "#eef2f8", 0.35);
  // foreground rocks
  s += P("M0 110V96C6 92 12 96 14 102L18 110Z", "#1a2240") + P("M100 110V94C94 88 88 92 84 100L80 110Z", "#1a2240") + `<path d="M0 96C6 92 12 96 14 102M100 94C94 88 88 92 84 100" stroke="#e8f0ff" stroke-width=".6" fill="none" opacity=".8"/>`;
  return finish(s, { vig: 0.5 });
};


