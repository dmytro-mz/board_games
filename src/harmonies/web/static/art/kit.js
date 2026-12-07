// The kit every card picture is built from: skies, hills, water, trees and so on, as functions that return SVG markup
// for a card box of 100 x 170 units. Pictures live in `art/<card>.js`; a picture may use the kit, its own markup or both.
//
// SVG ids are global on the page, so a picture that needs a gradient or a clip path must make its id with `uid()`.

let uids = 0;
export const uid = (p = "u") => `${p}${++uids}`;

// ------------------------------------------------------------------ shared gradients (installed once)
export const SKIES = {
  day: ["#79c6ee", "#d8f0fb"],
  dawn: ["#ff9fb2", "#ffe2a8"],
  dusk: ["#5b4a9a", "#ff9a6b"],
  night: ["#101b44", "#4b4a96"],
  gold: ["#ffcf5a", "#fff2c2"],
  mist: ["#aab9c6", "#eef3f0"],
  ice: ["#8fcff0", "#f4fbff"],
  swamp: ["#8db39a", "#f0e7a8"],
  storm: ["#3d4258", "#9a8fa2"],
  rose: ["#f9a6c0", "#fde6c4"],
  deep: ["#1f7fc0", "#0b3a6a"],
  teal: ["#4cc1b8", "#0e6a78"],
  forest: ["#bfe0b0", "#f7f2c4"],
  desert: ["#ffc766", "#ffe7ae"],
  cave: ["#20284a", "#6a5a8e"],
  lilac: ["#b8a4e6", "#fbe3ee"],
  sea: ["#ffa8b8", "#7b5cb0"],
};

export function skyDefs() {
  return Object.entries(SKIES)
    .map(([k, [a, b]]) => `<linearGradient id="hs-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`)
    .join("");
}

// ------------------------------------------------------------------ scenery pieces
export const sky = (k) => `<rect width="100" height="170" fill="url(#hs-${k})"/>`;
export const sun = (x, y, r, c = "#fff3b0") => `<circle cx="${x}" cy="${y}" r="${r * 2}" fill="${c}" opacity=".22"/><circle cx="${x}" cy="${y}" r="${r * 1.4}" fill="${c}" opacity=".35"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
export const cloud = (x, y, k = 1, c = "#fff", o = 0.9) => `<g transform="translate(${x} ${y}) scale(${k})" fill="${c}" opacity="${o}"><ellipse cx="0" cy="0" rx="13" ry="5"/><ellipse cx="-6" cy="-4" rx="7" ry="5.6"/><ellipse cx="5" cy="-5" rx="8" ry="6.4"/></g>`;
export const stars = (n, seed = 3) => Array.from({ length: n }, (_, i) => { const a = Math.sin(seed * 12.9 + i * 78.2) * 43758.5; const b = Math.sin(seed * 4.1 + i * 31.7) * 24634.6; return `<circle cx="${((a - Math.floor(a)) * 96 + 2).toFixed(1)}" cy="${((b - Math.floor(b)) * 70 + 2).toFixed(1)}" r="${0.5 + (i % 3) * 0.4}" fill="#fff" opacity=".85"/>`; }).join("");
export const hills = (y, c, amp = 8, ph = 0, o = 1) => `<path d="M0 ${y} C20 ${y - amp} 30 ${y + amp * 0.6} 50 ${y - amp * 0.4 + ph} S80 ${y - amp} 100 ${y + ph} V170 H0 Z" fill="${c}" opacity="${o}"/>`;
export const peaks = (y, c, list, snow) => list.map(([x, h, w]) => `<path d="M${x - w} ${y} L${x} ${y - h} L${x + w} ${y} Z" fill="${c}"/>${snow ? `<path d="M${x} ${y - h} L${x + w * 0.32} ${y - h + h * 0.34} L${x + w * 0.1} ${y - h + h * 0.28} L${x - w * 0.12} ${y - h + h * 0.36} L${x - w * 0.34} ${y - h + h * 0.32} Z" fill="${snow}"/>` : ""}`).join("");
let waterIds = 0;
export const water = (y, a, b, waves = "#fff") => {
  const id = `hw${++waterIds}`; // unique per call: a gradient id is shared by the whole page
  const lines = [0, 1, 2, 3, 4, 5].map((i) => `<path d="M${(i * 17) % 60} ${y + 8 + i * 9} q5 -3 10 0 t10 0 t10 0" fill="none" stroke="${waves}" stroke-width="1" opacity=".35"/>`).join("");
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect y="${y}" width="100" height="${170 - y}" fill="url(#${id})"/>${lines}`;
};
export const pine = (x, y, k = 1, c = "#2f7a4a", t = "#5a3a22") => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-1.6" y="-4" width="3.2" height="10" fill="${t}"/><path d="M0 -34 L10 -16 H4 L13 -4 H-13 L-4 -16 H-10 Z" fill="${c}"/></g>`;
export const round = (x, y, k = 1, c = "#5aa83c", t = "#6a4426") => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-2" y="-10" width="4" height="18" fill="${t}"/><circle cx="0" cy="-20" r="13" fill="${c}"/><circle cx="-5" cy="-24" r="6" fill="#fff" opacity=".12"/></g>`;
export const birch = (x, y, k = 1, c = "#9ac870") => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-2.4" y="-40" width="4.8" height="48" fill="#f1efe6"/><path d="M-2.4 -28 h4.8 M-2.4 -16 h4.8 M-2.4 -4 h4.8" stroke="#6c6a60" stroke-width="1.2"/><ellipse cx="0" cy="-42" rx="11" ry="9" fill="${c}"/></g>`;
export const palm = (x, y, k = 1, c = "#2e9a58") => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 8 C3 -10 2 -24 -2 -36" stroke="#7a5230" stroke-width="3.4" fill="none"/><g fill="${c}"><path d="M-2 -36 C-16 -44 -26 -34 -30 -26 C-18 -32 -10 -32 -2 -36 Z"/><path d="M-2 -36 C10 -46 24 -40 30 -30 C18 -34 8 -34 -2 -36 Z"/><path d="M-2 -36 C-6 -50 4 -56 12 -54 C6 -48 2 -42 -2 -36 Z"/></g></g>`;
export const bare = (x, y, k = 1, c = "#5a4a3a") => `<g transform="translate(${x} ${y}) scale(${k})" stroke="${c}" stroke-linecap="round" fill="none"><path d="M0 8 V-24 M0 -10 L-9 -22 M0 -16 L8 -28 M0 -24 L-5 -34 M0 -24 L5 -33" stroke-width="2.4"/></g>`;
export const grass = (y, c = "#6fae3c") => `<path d="M0 ${y} Q10 ${y - 5} 20 ${y} T40 ${y} T60 ${y} T80 ${y} T100 ${y} V170 H0 Z" fill="${c}"/>`;
export const reeds = (x, y, k = 1, c = "#7a8a3a") => `<g transform="translate(${x} ${y}) scale(${k})" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"><path d="M0 0 C-1 -14 -3 -22 -6 -28 M3 0 C4 -16 5 -24 8 -32 M-4 0 C-6 -10 -10 -16 -14 -20"/><path d="M7 -32 v-9 M5 -22 l3 -7" stroke="#6a4a2a" stroke-width="3"/></g>`;
export const rock = (x, y, k = 1, c = "#8a8f9c") => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-14 6 C-16 -6 -8 -14 2 -14 C12 -14 18 -6 16 6 Z" fill="${c}"/><path d="M-8 -6 C-4 -12 4 -12 8 -8" stroke="#fff" stroke-width="1.6" fill="none" opacity=".35"/></g>`;
export const flowers = (y, colors, n = 12, seed = 1) => Array.from({ length: n }, (_, i) => { const a = Math.sin(seed * 9.1 + i * 31.7) * 9999; const x = (a - Math.floor(a)) * 94 + 3; const yy = y + (i % 4) * 5 + ((a * 7) % 1) * 4; return `<g transform="translate(${x.toFixed(1)} ${yy.toFixed(1)})"><circle r="2.6" fill="${colors[i % colors.length]}"/><circle r="1" fill="#f6d34a"/></g>`; }).join("");
export const lily = (x, y, k = 1, c = "#3f9f4a") => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse rx="11" ry="3.6" fill="${c}"/><path d="M0 0 L9 -2" stroke="#2a7a3a" stroke-width="1"/></g>`;
export const pad = (x, y, k = 1) => `${lily(x, y, k)}<g transform="translate(${x + 3 * k} ${y - 3 * k})"><circle r="2.6" fill="#ffd0e0"/><circle r="1" fill="#f6d34a"/></g>`;
export const fence = (x0, x1, y, c = "#7a5230") => `<g stroke="${c}" stroke-width="2.4" stroke-linecap="round"><path d="M${x0} ${y} H${x1} M${x0} ${y + 7} H${x1}"/>${Array.from({ length: Math.round((x1 - x0) / 10) + 1 }, (_, i) => `<path d="M${x0 + i * 10} ${y - 5} V${y + 12}"/>`).join("")}</g>`;
export const house = (x, y, k = 1, wall = "#d8a870", roof = "#b4452c") => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-12" y="-12" width="24" height="18" fill="${wall}"/><path d="M-15 -10 L0 -24 L15 -10 Z" fill="${roof}"/><rect x="-3" y="-4" width="6" height="10" fill="#6a4426"/><rect x="5" y="-9" width="5" height="5" fill="#ffe9a0"/></g>`;
export const barn = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-18 8 V-10 L-10 -22 H10 L18 -10 V8 Z" fill="#c8402c"/><path d="M-18 -10 L-10 -22 H10 L18 -10" fill="none" stroke="#f4e8d0" stroke-width="2"/><path d="M-9 8 V-6 H9 V8 M-9 -6 L9 8 M9 -6 L-9 8" stroke="#f4e8d0" stroke-width="1.6" fill="none"/><rect x="20" y="-18" width="8" height="26" fill="#6a6ab8"/><path d="M19 -18 L24 -26 L29 -18 Z" fill="#4a4a98"/></g>`;
export const windmill = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-9 14 L-5 -10 H5 L9 14 Z" fill="#d9b86a"/><path d="M-6 -10 L0 -18 L6 -10 Z" fill="#a8742e"/><g stroke="#7a5a2a" stroke-width="2" stroke-linecap="round"><path d="M0 -12 L-18 -30 M0 -12 L18 -30 M0 -12 L-18 6 M0 -12 L18 6"/></g><g fill="#f4e8c8" opacity=".85"><path d="M-3 -14 L-18 -32 L-22 -28 L-8 -12 Z M3 -14 L18 -32 L22 -28 L8 -12 Z"/></g></g>`;
export const hut = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-22 10 V-4 L0 -22 L22 -4 V10 Z" fill="#b97b4a"/><path d="M-24 -3 L0 -24 L24 -3" fill="none" stroke="#7a3a22" stroke-width="3"/><rect x="-5" y="-4" width="10" height="14" fill="#c8402c"/><path d="M-16 0 V10 M-8 0 V10 M8 0 V10 M16 0 V10" stroke="#8a5a30" stroke-width="1"/></g>`;
export const iceberg = (x, y, k = 1, c = "#f4fbff") => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-22 6 L-14 -14 L-6 -4 L4 -22 L14 -2 L24 6 Z" fill="${c}"/><path d="M4 -22 L14 -2 L24 6 L6 6 Z" fill="#cfe7f6"/><path d="M-14 -14 L-6 -4 L-12 6 L-22 6 Z" fill="#e6f3fb"/></g>`;
export const ray = (x, c = "#fff7c8", o = 0.35) => `<path d="M${x} 0 L${x + 22} 0 L${x - 6} 120 L${x - 34} 120 Z" fill="${c}" opacity="${o}"/>`;
export const vine = (x, y1, y2, c = "#3d8a3a") => `<path d="M${x} ${y1} C${x + 6} ${(y1 + y2) / 2 - 8} ${x - 6} ${(y1 + y2) / 2 + 8} ${x} ${y2}" stroke="${c}" stroke-width="2" fill="none"/>${[0.3, 0.55, 0.8].map((f) => `<ellipse cx="${x + (f > 0.5 ? 4 : -4)}" cy="${y1 + (y2 - y1) * f}" rx="4" ry="2" fill="${c}"/>`).join("")}`;
export const waterfall = (x, y0, y1, w = 12) => `<path d="M${x} ${y0} H${x + w} L${x + w + 3} ${y1} H${x - 3} Z" fill="#e8f7ff" opacity=".9"/><path d="M${x + 3} ${y0} V${y1} M${x + 8} ${y0} V${y1}" stroke="#b6dff2" stroke-width="1.4" opacity=".8"/><ellipse cx="${x + w / 2}" cy="${y1 + 1}" rx="${w}" ry="3" fill="#fff" opacity=".7"/>`;
export const branch = (x1, y1, x2, y2, c = "#6a4426") => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M${(x1 + x2) / 2} ${(y1 + y2) / 2} l6 -7 M${x2 - 8} ${y2 - 1} l4 -6" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`;
export const leaf = (x, y, r, c = "#4aa84a") => `<ellipse cx="${x}" cy="${y}" rx="${r * 1.7}" ry="${r}" fill="${c}" transform="rotate(${(x * 7) % 50 - 25} ${x} ${y})"/>`;
export const bubbles = (n = 8) => Array.from({ length: n }, (_, i) => `<circle cx="${(12 + i * 11) % 92}" cy="${30 + ((i * 37) % 70)}" r="${1 + (i % 3)}" fill="#fff" opacity=".4"/>`).join("");
export const kelp = (x, h = 60, c = "#2f9a6a") => `<path d="M${x} 170 C${x - 6} ${170 - h * 0.4} ${x + 6} ${170 - h * 0.7} ${x} ${170 - h}" stroke="${c}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
export const coral = (x, y, c = "#f26b7a") => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="3.2" fill="none" stroke-linecap="round"><path d="M0 0 V-14 M0 -7 L-6 -14 M0 -9 L6 -17"/></g>`;
export const grassTufts = (y, c = "#4a8a2a") => [8, 24, 44, 66, 86].map((x, i) => `<path d="M${x} ${y + (i % 2) * 4} l-2 -7 M${x} ${y + (i % 2) * 4} l1 -9 M${x} ${y + (i % 2) * 4} l4 -6" stroke="${c}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`).join("");
export const wheat = (y, c = "#d9a830") => Array.from({ length: 14 }, (_, i) => `<path d="M${4 + i * 7} ${y + (i % 3) * 3} V${y - 12 - (i % 4) * 2}" stroke="${c}" stroke-width="1.4"/><ellipse cx="${4 + i * 7}" cy="${y - 14 - (i % 4) * 2}" rx="1.5" ry="3.4" fill="${c}"/>`).join("");

