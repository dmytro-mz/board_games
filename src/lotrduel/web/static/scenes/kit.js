// Shared kit for the card and tile paintings. Every scene is a function returning an SVG fragment on a 100 x 110 canvas
// (tiles: 100 x 100) that ends up as a <symbol id="a-<id>"> inside one hidden <svg> shared by the whole page, so:
//   * gradient / clip / mask ids must be unique page-wide: build them with `ids("<card id>")`;
//   * no feTurbulence / feDisplacementMap (too slow with dozens of cards); `blur` (a Gaussian blur) is fine, sparingly.
// All art is original; nothing is traced from the published game.

export const W = 100;
export const H = 110;

// ---- tiny deterministic random numbers (so a scene looks the same on every load)
export function rng(seed = 1) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const f = (n) => Math.round(n * 100) / 100; // keep path strings short

// ---- ids: const u = ids("balrog"); u("sky") -> "balrog-sky"
export const ids = (card) => (name) => `${card}-${name}`;

// ---- gradients. `stops` = [[offset, colour, opacity?], ...]. Directions are in objectBoundingBox units unless `abs`.
export const lin = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1, abs = false) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${abs ? ' gradientUnits="userSpaceOnUse"' : ""}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</linearGradient>`;
export const rad = (id, stops, cx = 0.5, cy = 0.5, r = 0.5, abs = false) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"${abs ? ' gradientUnits="userSpaceOnUse"' : ""}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</radialGradient>`;
export const defs = (...x) => `<defs>${x.join("")}</defs>`;

// ---- primitives
export const P = (d, fill, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
export const PS = (d, fill, stroke, w = 0.5, extra = "") => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
export const C = (cx, cy, r, fill, extra = "") => `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${fill}" ${extra}/>`;
export const E = (cx, cy, rx, ry, fill, extra = "") => `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" ${extra}/>`;
export const R = (x, y, w, h, fill, rx = 0, extra = "") => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${rx}" fill="${fill}" ${extra}/>`;
export const L = (x1, y1, x2, y2, stroke, w = 1, extra = "") => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
export const G = (inner, transform = "", extra = "") => `<g${transform ? ` transform="${transform}"` : ""} ${extra}>${inner}</g>`;
export const at = (x, y, s = 1, rot = 0) => `translate(${f(x)} ${f(y)})${s !== 1 ? ` scale(${s})` : ""}${rot ? ` rotate(${rot})` : ""}`;

// ---- page-wide shared defs (installed once by scenes.js): a blur for glows, a soft grain tile and a vignette.
export const KIT_DEFS = [
  `<filter id="k-blur2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2"/></filter>`,
  `<filter id="k-blur5" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>`,
  `<filter id="k-blur1" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.8"/></filter>`,
  // paper-like grain: a 20 x 20 tile of faint specks (cheap: a pattern, not a turbulence filter)
  `<pattern id="k-grain" width="20" height="20" patternUnits="userSpaceOnUse">${(() => {
    const r = rng(7);
    let o = "";
    for (let i = 0; i < 46; i++) o += `<circle cx="${f(r() * 20)}" cy="${f(r() * 20)}" r="${f(0.12 + r() * 0.22)}" fill="${r() > 0.5 ? "#fff" : "#000"}" opacity="${f(0.05 + r() * 0.09)}"/>`;
    return o;
  })()}</pattern>`,
  `<radialGradient id="k-vig" cx="0.5" cy="0.48" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.62"/></radialGradient>`,
  `<linearGradient id="k-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.5"/></linearGradient>`,
].join("");

// Finish a scene: grain + vignette over everything (opts.vig 0 turns the vignette off, opts.bottom darkens the foot).
export function finish(inner, { vig = 1, grain = 1, bottom = 1, h = H } = {}) {
  return `${inner}${grain ? `<rect width="${W}" height="${h}" fill="url(#k-grain)"/>` : ""}${vig ? `<rect width="${W}" height="${h}" fill="url(#k-vig)" opacity="${vig}"/>` : ""}${bottom ? `<rect y="${h * 0.62}" width="${W}" height="${h * 0.38}" fill="url(#k-floor)" opacity="${bottom}"/>` : ""}`;
}

// ---- landscape helpers ------------------------------------------------------------------------------------
// Midpoint-displaced ridge line from x=0 to x=100 around height y0; returns [pts] (array of [x, y]).
export function ridgePts(seed, y0, amp, n = 9, rough = 0.55) {
  const r = rng(seed);
  let pts = [
    [0, y0 + (r() - 0.5) * amp],
    [100, y0 + (r() - 0.5) * amp],
  ];
  let a = amp;
  for (let k = 0; k < n; k++) {
    const next = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      next.push(pts[i], [(x1 + x2) / 2, (y1 + y2) / 2 + (r() - 0.5) * a]);
    }
    next.push(pts[pts.length - 1]);
    pts = next;
    a *= rough;
    if (pts.length > 140) break;
  }
  return pts;
}
// A mountain layer: a filled ridge down to `bottom` with an optional lit rim (light from the upper left).
export function ridge(seed, y0, amp, fill, { rim, bottom = H, n = 7, rough = 0.55 } = {}) {
  const pts = ridgePts(seed, y0, amp, n, rough);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("");
  let out = P(`${line}L100 ${bottom}L0 ${bottom}Z`, fill);
  if (rim) out += `<path d="${line}" fill="none" stroke="${rim}" stroke-width="0.7" opacity="0.8" stroke-linejoin="round"/>`;
  return out;
}
// Sky with an optional sun/moon glow: kind "dawn" | "day" | "dusk" | "night" | "fire" | "storm" | "gold".
const SKIES = {
  dawn: [[0, "#44579c"], [0.5, "#e79a86"], [1, "#fde2a8"]],
  day: [[0, "#5d9bdc"], [0.7, "#bfe0f2"], [1, "#f3efcf"]],
  dusk: [[0, "#23285c"], [0.5, "#a64f78"], [1, "#f0a05a"]],
  night: [[0, "#070b1e"], [0.7, "#1c2b58"], [1, "#3a4f86"]],
  fire: [[0, "#2c0c10"], [0.5, "#a62f18"], [1, "#ff9a3a"]],
  storm: [[0, "#12162a"], [0.6, "#35405e"], [1, "#6c7a94"]],
  gold: [[0, "#5a3410"], [0.6, "#c88a2a"], [1, "#f6d26a"]],
};
export function sky(id, kind, h = H) {
  return `${defs(lin(`${id}-sky`, SKIES[kind]))}<rect width="${W}" height="${h}" fill="url(#${id}-sky)"/>`;
}
// A soft round glow (sun, fire light, magic): radial gradient, no filter.
export function glow(id, cx, cy, r, color, a = 0.9) {
  return `${defs(rad(`${id}`, [[0, color, a], [0.4, color, a * 0.35], [1, color, 0]]))}<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
}
export function rays(cx, cy, n, color, o = 0.2, len = 160, spread = 0.5) {
  let out = "";
  for (let i = 0; i < n; i++) {
    const a1 = (i / n) * 2 * Math.PI;
    const a2 = a1 + (spread / n) * 2 * Math.PI;
    out += `<path d="M${cx} ${cy}L${f(cx + len * Math.cos(a1))} ${f(cy + len * Math.sin(a1))}L${f(cx + len * Math.cos(a2))} ${f(cy + len * Math.sin(a2))}Z" fill="${color}" opacity="${o}"/>`;
  }
  return out;
}
export function stars(seed, n, h = 60) {
  const r = rng(seed);
  let o = "";
  for (let i = 0; i < n; i++) o += C(r() * 100, r() * h, 0.25 + r() * 0.55, "#fff", `opacity="${f(0.4 + r() * 0.6)}"`);
  return o;
}
// Soft cloud bank: overlapping ellipses.
export function clouds(seed, y, n, color, o = 0.5, size = 1) {
  const r = rng(seed);
  let out = "";
  for (let i = 0; i < n; i++) {
    const x = r() * 100, yy = y + (r() - 0.5) * 8, w = (10 + r() * 16) * size;
    out += E(x, yy, w, w * 0.2, color, `opacity="${o}"`) + E(x + w * 0.3, yy - w * 0.1, w * 0.6, w * 0.17, color, `opacity="${o}"`);
  }
  return out;
}
// Mist: a band that fades in and out (use between layers for depth).
export function mist(id, y, h, color = "#fff", o = 0.35) {
  return `${defs(lin(`${id}-mist`, [[0, color, 0], [0.5, color, o], [1, color, 0]]))}<rect y="${y}" width="100" height="${h}" fill="url(#${id}-mist)"/>`;
}
// Pine forest strip: trees from baseline y with heights in [min, max].
export function pines(seed, y, n, min, max, dark, light, x0 = 0, x1 = 100) {
  const r = rng(seed);
  let out = "";
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), h = min + r() * (max - min), w = h * 0.34;
    out += P(`M${f(x)} ${f(y - h)}L${f(x + w)} ${f(y - h * 0.3)}L${f(x + w * 0.4)} ${f(y - h * 0.3)}L${f(x + w * 1.1)} ${f(y)}L${f(x - w * 1.1)} ${f(y)}L${f(x - w * 0.4)} ${f(y - h * 0.3)}L${f(x - w)} ${f(y - h * 0.3)}Z`, dark);
    out += P(`M${f(x)} ${f(y - h)}L${f(x + w)} ${f(y - h * 0.3)}L${f(x + w * 0.4)} ${f(y - h * 0.3)}L${f(x)} ${f(y - h * 0.05)}Z`, light, 'opacity=".28"');
  }
  return out;
}
// A flame tongue (for fires, braziers, the Eye): base at (x,y), height h.
export function flame(x, y, h, outer = "#ff6a1a", inner = "#ffd45a") {
  const w = h * 0.34;
  return `<g transform="translate(${f(x)} ${f(y)})">${P(`M0 0C${f(-w * 1.6)} ${f(-h * 0.3)} ${f(-w * 0.7)} ${f(-h * 0.7)} ${f(-w * 0.1)} ${f(-h)}C${f(w * 0.2)} ${f(-h * 0.7)} ${f(w * 1.7)} ${f(-h * 0.5)} ${f(w * 1.2)} ${f(-h * 0.15)}C${f(w)} 0 ${f(w * 0.4)} ${f(h * 0.02)} 0 0Z`, outer)}${P(`M0 0C${f(-w * 0.8)} ${f(-h * 0.2)} ${f(-w * 0.3)} ${f(-h * 0.5)} ${f(w * 0.05)} ${f(-h * 0.7)}C${f(w * 0.2)} ${f(-h * 0.4)} ${f(w * 0.9)} ${f(-h * 0.3)} ${f(w * 0.6)} ${f(-h * 0.08)}C${f(w * 0.4)} 0 ${f(w * 0.1)} 0 0 0Z`, inner)}</g>`;
}
export function embers(seed, n, color = "#ffb050", y0 = 0, y1 = 80) {
  const r = rng(seed);
  let o = "";
  for (let i = 0; i < n; i++) o += C(r() * 100, y0 + r() * (y1 - y0), 0.25 + r() * 0.5, color, `opacity="${f(0.4 + r() * 0.6)}"`);
  return o;
}
// Mark every symbol id for the loader: scenes are registered as { id: () => svgFragment }.
