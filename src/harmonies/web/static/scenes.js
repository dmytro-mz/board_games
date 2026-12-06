// The pictures on the cards: for every animal a little landscape that says where it lives (swamp, reef, river,
// pond, desert, tundra, canopy…) with the animal in it. Everything is drawn here as SVG markup in a 100 x 170 box;
// the bottom third is left quiet because the habitat pattern is printed over it.

import { A } from "./animals_a.js";
import { B } from "./animals_b.js";

const ANIMAL = { ...A, ...B };

// ------------------------------------------------------------------ shared gradients (installed once)
const SKIES = {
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
const sky = (k) => `<rect width="100" height="170" fill="url(#hs-${k})"/>`;
const sun = (x, y, r, c = "#fff3b0") => `<circle cx="${x}" cy="${y}" r="${r * 2}" fill="${c}" opacity=".22"/><circle cx="${x}" cy="${y}" r="${r * 1.4}" fill="${c}" opacity=".35"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const cloud = (x, y, k = 1, c = "#fff", o = 0.9) => `<g transform="translate(${x} ${y}) scale(${k})" fill="${c}" opacity="${o}"><ellipse cx="0" cy="0" rx="13" ry="5"/><ellipse cx="-6" cy="-4" rx="7" ry="5.6"/><ellipse cx="5" cy="-5" rx="8" ry="6.4"/></g>`;
const stars = (n, seed = 3) => Array.from({ length: n }, (_, i) => { const a = Math.sin(seed * 12.9 + i * 78.2) * 43758.5; const b = Math.sin(seed * 4.1 + i * 31.7) * 24634.6; return `<circle cx="${((a - Math.floor(a)) * 96 + 2).toFixed(1)}" cy="${((b - Math.floor(b)) * 70 + 2).toFixed(1)}" r="${0.5 + (i % 3) * 0.4}" fill="#fff" opacity=".85"/>`; }).join("");
const hills = (y, c, amp = 8, ph = 0, o = 1) => `<path d="M0 ${y} C20 ${y - amp} 30 ${y + amp * 0.6} 50 ${y - amp * 0.4 + ph} S80 ${y - amp} 100 ${y + ph} V170 H0 Z" fill="${c}" opacity="${o}"/>`;
const peaks = (y, c, list, snow) => list.map(([x, h, w]) => `<path d="M${x - w} ${y} L${x} ${y - h} L${x + w} ${y} Z" fill="${c}"/>${snow ? `<path d="M${x} ${y - h} L${x + w * 0.32} ${y - h + h * 0.34} L${x + w * 0.1} ${y - h + h * 0.28} L${x - w * 0.12} ${y - h + h * 0.36} L${x - w * 0.34} ${y - h + h * 0.32} Z" fill="${snow}"/>` : ""}`).join("");
let waterIds = 0;
const water = (y, a, b, waves = "#fff") => {
  const id = `hw${++waterIds}`; // unique per call: a gradient id is shared by the whole page
  const lines = [0, 1, 2, 3, 4, 5].map((i) => `<path d="M${(i * 17) % 60} ${y + 8 + i * 9} q5 -3 10 0 t10 0 t10 0" fill="none" stroke="${waves}" stroke-width="1" opacity=".35"/>`).join("");
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect y="${y}" width="100" height="${170 - y}" fill="url(#${id})"/>${lines}`;
};
const pine = (x, y, k = 1, c = "#2f7a4a", t = "#5a3a22") => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-1.6" y="-4" width="3.2" height="10" fill="${t}"/><path d="M0 -34 L10 -16 H4 L13 -4 H-13 L-4 -16 H-10 Z" fill="${c}"/></g>`;
const round = (x, y, k = 1, c = "#5aa83c", t = "#6a4426") => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-2" y="-10" width="4" height="18" fill="${t}"/><circle cx="0" cy="-20" r="13" fill="${c}"/><circle cx="-5" cy="-24" r="6" fill="#fff" opacity=".12"/></g>`;
const birch = (x, y, k = 1, c = "#9ac870") => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-2.4" y="-40" width="4.8" height="48" fill="#f1efe6"/><path d="M-2.4 -28 h4.8 M-2.4 -16 h4.8 M-2.4 -4 h4.8" stroke="#6c6a60" stroke-width="1.2"/><ellipse cx="0" cy="-42" rx="11" ry="9" fill="${c}"/></g>`;
const palm = (x, y, k = 1, c = "#2e9a58") => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 8 C3 -10 2 -24 -2 -36" stroke="#7a5230" stroke-width="3.4" fill="none"/><g fill="${c}"><path d="M-2 -36 C-16 -44 -26 -34 -30 -26 C-18 -32 -10 -32 -2 -36 Z"/><path d="M-2 -36 C10 -46 24 -40 30 -30 C18 -34 8 -34 -2 -36 Z"/><path d="M-2 -36 C-6 -50 4 -56 12 -54 C6 -48 2 -42 -2 -36 Z"/></g></g>`;
const bare = (x, y, k = 1, c = "#5a4a3a") => `<g transform="translate(${x} ${y}) scale(${k})" stroke="${c}" stroke-linecap="round" fill="none"><path d="M0 8 V-24 M0 -10 L-9 -22 M0 -16 L8 -28 M0 -24 L-5 -34 M0 -24 L5 -33" stroke-width="2.4"/></g>`;
const grass = (y, c = "#6fae3c") => `<path d="M0 ${y} Q10 ${y - 5} 20 ${y} T40 ${y} T60 ${y} T80 ${y} T100 ${y} V170 H0 Z" fill="${c}"/>`;
const reeds = (x, y, k = 1, c = "#7a8a3a") => `<g transform="translate(${x} ${y}) scale(${k})" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"><path d="M0 0 C-1 -14 -3 -22 -6 -28 M3 0 C4 -16 5 -24 8 -32 M-4 0 C-6 -10 -10 -16 -14 -20"/><path d="M7 -32 v-9 M5 -22 l3 -7" stroke="#6a4a2a" stroke-width="3"/></g>`;
const rock = (x, y, k = 1, c = "#8a8f9c") => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-14 6 C-16 -6 -8 -14 2 -14 C12 -14 18 -6 16 6 Z" fill="${c}"/><path d="M-8 -6 C-4 -12 4 -12 8 -8" stroke="#fff" stroke-width="1.6" fill="none" opacity=".35"/></g>`;
const flowers = (y, colors, n = 12, seed = 1) => Array.from({ length: n }, (_, i) => { const a = Math.sin(seed * 9.1 + i * 31.7) * 9999; const x = (a - Math.floor(a)) * 94 + 3; const yy = y + (i % 4) * 5 + ((a * 7) % 1) * 4; return `<g transform="translate(${x.toFixed(1)} ${yy.toFixed(1)})"><circle r="2.6" fill="${colors[i % colors.length]}"/><circle r="1" fill="#f6d34a"/></g>`; }).join("");
const lily = (x, y, k = 1, c = "#3f9f4a") => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse rx="11" ry="3.6" fill="${c}"/><path d="M0 0 L9 -2" stroke="#2a7a3a" stroke-width="1"/></g>`;
const pad = (x, y, k = 1) => `${lily(x, y, k)}<g transform="translate(${x + 3 * k} ${y - 3 * k})"><circle r="2.6" fill="#ffd0e0"/><circle r="1" fill="#f6d34a"/></g>`;
const fence = (x0, x1, y, c = "#7a5230") => `<g stroke="${c}" stroke-width="2.4" stroke-linecap="round"><path d="M${x0} ${y} H${x1} M${x0} ${y + 7} H${x1}"/>${Array.from({ length: Math.round((x1 - x0) / 10) + 1 }, (_, i) => `<path d="M${x0 + i * 10} ${y - 5} V${y + 12}"/>`).join("")}</g>`;
const house = (x, y, k = 1, wall = "#d8a870", roof = "#b4452c") => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-12" y="-12" width="24" height="18" fill="${wall}"/><path d="M-15 -10 L0 -24 L15 -10 Z" fill="${roof}"/><rect x="-3" y="-4" width="6" height="10" fill="#6a4426"/><rect x="5" y="-9" width="5" height="5" fill="#ffe9a0"/></g>`;
const barn = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-18 8 V-10 L-10 -22 H10 L18 -10 V8 Z" fill="#c8402c"/><path d="M-18 -10 L-10 -22 H10 L18 -10" fill="none" stroke="#f4e8d0" stroke-width="2"/><path d="M-9 8 V-6 H9 V8 M-9 -6 L9 8 M9 -6 L-9 8" stroke="#f4e8d0" stroke-width="1.6" fill="none"/><rect x="20" y="-18" width="8" height="26" fill="#6a6ab8"/><path d="M19 -18 L24 -26 L29 -18 Z" fill="#4a4a98"/></g>`;
const windmill = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-9 14 L-5 -10 H5 L9 14 Z" fill="#d9b86a"/><path d="M-6 -10 L0 -18 L6 -10 Z" fill="#a8742e"/><g stroke="#7a5a2a" stroke-width="2" stroke-linecap="round"><path d="M0 -12 L-18 -30 M0 -12 L18 -30 M0 -12 L-18 6 M0 -12 L18 6"/></g><g fill="#f4e8c8" opacity=".85"><path d="M-3 -14 L-18 -32 L-22 -28 L-8 -12 Z M3 -14 L18 -32 L22 -28 L8 -12 Z"/></g></g>`;
const hut = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-22 10 V-4 L0 -22 L22 -4 V10 Z" fill="#b97b4a"/><path d="M-24 -3 L0 -24 L24 -3" fill="none" stroke="#7a3a22" stroke-width="3"/><rect x="-5" y="-4" width="10" height="14" fill="#c8402c"/><path d="M-16 0 V10 M-8 0 V10 M8 0 V10 M16 0 V10" stroke="#8a5a30" stroke-width="1"/></g>`;
const iceberg = (x, y, k = 1, c = "#f4fbff") => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-22 6 L-14 -14 L-6 -4 L4 -22 L14 -2 L24 6 Z" fill="${c}"/><path d="M4 -22 L14 -2 L24 6 L6 6 Z" fill="#cfe7f6"/><path d="M-14 -14 L-6 -4 L-12 6 L-22 6 Z" fill="#e6f3fb"/></g>`;
const ray = (x, c = "#fff7c8", o = 0.35) => `<path d="M${x} 0 L${x + 22} 0 L${x - 6} 120 L${x - 34} 120 Z" fill="${c}" opacity="${o}"/>`;
const vine = (x, y1, y2, c = "#3d8a3a") => `<path d="M${x} ${y1} C${x + 6} ${(y1 + y2) / 2 - 8} ${x - 6} ${(y1 + y2) / 2 + 8} ${x} ${y2}" stroke="${c}" stroke-width="2" fill="none"/>${[0.3, 0.55, 0.8].map((f) => `<ellipse cx="${x + (f > 0.5 ? 4 : -4)}" cy="${y1 + (y2 - y1) * f}" rx="4" ry="2" fill="${c}"/>`).join("")}`;
const waterfall = (x, y0, y1, w = 12) => `<path d="M${x} ${y0} H${x + w} L${x + w + 3} ${y1} H${x - 3} Z" fill="#e8f7ff" opacity=".9"/><path d="M${x + 3} ${y0} V${y1} M${x + 8} ${y0} V${y1}" stroke="#b6dff2" stroke-width="1.4" opacity=".8"/><ellipse cx="${x + w / 2}" cy="${y1 + 1}" rx="${w}" ry="3" fill="#fff" opacity=".7"/>`;
const branch = (x1, y1, x2, y2, c = "#6a4426") => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M${(x1 + x2) / 2} ${(y1 + y2) / 2} l6 -7 M${x2 - 8} ${y2 - 1} l4 -6" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`;
const leaf = (x, y, r, c = "#4aa84a") => `<ellipse cx="${x}" cy="${y}" rx="${r * 1.7}" ry="${r}" fill="${c}" transform="rotate(${(x * 7) % 50 - 25} ${x} ${y})"/>`;
const bubbles = (n = 8) => Array.from({ length: n }, (_, i) => `<circle cx="${(12 + i * 11) % 92}" cy="${30 + ((i * 37) % 70)}" r="${1 + (i % 3)}" fill="#fff" opacity=".4"/>`).join("");
const kelp = (x, h = 60, c = "#2f9a6a") => `<path d="M${x} 170 C${x - 6} ${170 - h * 0.4} ${x + 6} ${170 - h * 0.7} ${x} ${170 - h}" stroke="${c}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
const coral = (x, y, c = "#f26b7a") => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="3.2" fill="none" stroke-linecap="round"><path d="M0 0 V-14 M0 -7 L-6 -14 M0 -9 L6 -17"/></g>`;
const place = (key, x, y, k = 1, flip = false) => `<g transform="translate(${x} ${y}) scale(${flip ? -k : k} ${k})">${ANIMAL[key]}</g>`;
const grassTufts = (y, c = "#4a8a2a") => [8, 24, 44, 66, 86].map((x, i) => `<path d="M${x} ${y + (i % 2) * 4} l-2 -7 M${x} ${y + (i % 2) * 4} l1 -9 M${x} ${y + (i % 2) * 4} l4 -6" stroke="${c}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`).join("");
const wheat = (y, c = "#d9a830") => Array.from({ length: 14 }, (_, i) => `<path d="M${4 + i * 7} ${y + (i % 3) * 3} V${y - 12 - (i % 4) * 2}" stroke="${c}" stroke-width="1.4"/><ellipse cx="${4 + i * 7}" cy="${y - 14 - (i % 4) * 2}" rx="1.5" ry="3.4" fill="${c}"/>`).join("");

// ------------------------------------------------------------------ one scene per card (index = card id)
export const SCENES = [
  // 0 Crocodile: a swamp, mangrove roots, murky water
  () => sky("swamp") + sun(78, 22, 8, "#fff0a0") + hills(60, "#7a9a5a", 6, 0, 0.8) + round(14, 74, 1.2, "#6a8a2a") + round(86, 70, 1, "#8a9a3a") + `<path d="M6 64 C6 52 12 44 18 40 M6 64 H34" stroke="#6a4426" stroke-width="2.4" fill="none"/>` + water(66, "#3f8f78", "#1e5a58", "#cfeeda") + pad(20, 92) + pad(76, 100, 0.9) + place("crocodile", 46, 84, 0.95) + reeds(90, 110, 1.1, "#5a7a2a") + reeds(8, 114, 1, "#5a7a2a"),
  // 1 Stingray: underwater, sun shafts, kelp and coral
  () => sky("deep") + ray(10) + ray(52, "#e8fbff", 0.28) + bubbles(10) + `<path d="M0 150 C20 138 40 150 60 142 S90 146 100 140 V170 H0 Z" fill="#1a5a7a"/>` + kelp(10, 70) + kelp(22, 48) + kelp(88, 62, "#3aa87a") + coral(68, 158) + coral(30, 160, "#f2a63a") + place("stingray", 46, 74, 0.82),
  // 2 Hippopotamus: river below a waterfall and cliffs
  () => sky("lilac") + `<path d="M0 0 H100 V80 H0 Z" fill="#c9a7d8" opacity=".5"/>` + `<path d="M0 90 V20 L20 8 L36 30 L40 90 Z" fill="#8f5aa6"/><path d="M60 90 V28 L78 6 L100 22 V90 Z" fill="#c78a3a"/><path d="M36 90 V34 L60 28 V90 Z" fill="#e8c46a"/>` + waterfall(40, 20, 86, 18) + water(84, "#4cc8c8", "#1c6a9a", "#fff") + rock(18, 96, 0.9, "#7a6c94") + place("hippopotamus", 46, 100, 0.95) + `<path d="M0 108 Q25 100 50 108 T100 108 V170 H0 Z" fill="#2a8aae" opacity=".55"/>`,
  // 3 Otter: a bright river through green banks
  () => sky("forest") + `<path d="M0 0 H100 V170 H0 Z" fill="#7ec46a"/><path d="M-6 16 C30 4 50 40 40 70 C34 92 54 110 110 100 V150 C60 160 10 130 12 92 C14 60 -2 40 -6 40 Z" fill="#2f95d8"/><path d="M0 24 C28 14 44 44 36 70 C30 94 52 116 100 108" stroke="#8fd8ff" stroke-width="2" fill="none" opacity=".7"/>` + round(80, 40, 1.1, "#3f9f46") + round(88, 78, 0.9, "#2f8a3a") + round(10, 120, 1, "#3f9f46") + `<g stroke="#6a4426" stroke-width="3" stroke-linecap="round"><path d="M30 56 l8 4 M26 62 l7 5"/></g>` + place("otter", 34, 94, 0.95) + `<ellipse cx="62" cy="116" rx="6" ry="2.6" fill="#f0a05a"/>`,
  // 4 Frog: a lily pond at dusk
  () => sky("teal") + `<path d="M0 50 C20 40 40 54 60 46 S90 50 100 44 V170 H0 Z" fill="#1d6d7a"/>` + reeds(8, 70, 1.2, "#8aa83a") + reeds(92, 74, 1.1, "#8aa83a") + [[22, 62], [60, 56], [80, 70], [30, 82], [70, 90], [14, 100], [88, 108]].map(([x, y], i) => pad(x, y, 0.8 + (i % 3) * 0.12)).join("") + `<g fill="#cfffe8" opacity=".5"><circle cx="76" cy="30" r="2"/><circle cx="52" cy="18" r="1.4"/></g>` + sun(80, 20, 7, "#fff6c8") + place("frog", 44, 92, 0.9) + `<g transform="translate(18 40) scale(.8)" opacity=".9"><ellipse cx="0" cy="0" rx="9" ry="2" fill="#7fd0e0"/><path d="M0 0 L-7 -6 M0 0 L7 -6" stroke="#bfefff" stroke-width="3" opacity=".8"/></g>`,
  // 5 Duck: a lake with a lodge, golden morning
  () => sky("gold") + sun(26, 30, 9, "#fff6c0") + hills(58, "#9cc06a", 6, 0, 0.85) + hut(70, 62, 0.9) + water(62, "#7cc8c0", "#2e8a9a", "#fff") + reeds(10, 82, 1.2, "#6a8a3a") + reeds(94, 90, 1.1, "#6a8a3a") + place("duck", 44, 92, 0.95) + `<path d="M12 104 q8 -3 16 0 t16 0 M50 110 q8 -3 16 0 t16 0" stroke="#fff" stroke-width="1.2" fill="none" opacity=".5"/>`,
  // 6 Flamingo: a pink lagoon at sunset
  () => sky("sea") + sun(70, 44, 10, "#ffe7b0") + `<path d="M0 62 H100" stroke="#fff" opacity=".3"/>` + water(62, "#a35cb8", "#4a3a8a", "#ffd0e8") + place("flamingo", 30, 86, 0.82) + place("flamingo", 66, 90, 0.7, true) + reeds(92, 108, 1, "#5a4a8a") + reeds(6, 110, 0.9, "#5a4a8a") + `<path d="M0 150 C30 140 70 146 100 138 V170 H0 Z" fill="#3a2a6a" opacity=".8"/>`,
  // 7 Lizard (chameleon): a sun-warmed pink wall and steps
  () => sky("rose") + `<rect x="0" y="40" width="64" height="130" fill="#e8a0b8"/><path d="M0 40 L32 14 L64 40 Z" fill="#d2543a"/><rect x="10" y="52" width="14" height="22" rx="7" fill="#7a9ae0"/><rect x="38" y="56" width="12" height="18" fill="#7a9ae0"/>` + [0, 1, 2, 3, 4].map((i) => `<rect x="${64 - i * 6}" y="${120 - i * 9}" width="${36 + i * 6}" height="9" fill="${i % 2 ? "#f4d0b0" : "#e8a98a"}"/>`).join("") + vine(14, 40, 100) + vine(54, 46, 110, "#5aa04a") + `<rect x="0" y="96" width="62" height="8" fill="#b8688a"/>` + place("lizard", 32, 90, 0.82),
  // 8 Shrew: a golden field with a windmill
  () => sky("gold") + sun(20, 26, 8, "#fff6c8") + hills(70, "#e8c050", 6, 0, 0.9) + windmill(70, 58, 1.1) + hills(92, "#d9a830", 5, 2) + wheat(120) + place("shrew", 38, 110, 0.82) + wheat(138, "#c89420"),
  // 9 Peacock: a twilight garden with arches
  () => sky("dusk") + stars(14, 5) + `<g fill="#3a3a8a"><path d="M10 100 V60 a14 18 0 0 1 28 0 V100 Z"/><path d="M62 100 V60 a14 18 0 0 1 28 0 V100 Z"/></g><g fill="#7a5ab8"><path d="M16 100 V62 a8 12 0 0 1 16 0 V100 Z"/><path d="M68 100 V62 a8 12 0 0 1 16 0 V100 Z"/></g><path d="M36 64 a14 14 0 0 1 28 0 Z" fill="#f2a0b8"/>` + water(100, "#5a4aa8", "#2a2a6a", "#cfc0ff") + place("peacock", 46, 96, 0.78) + grassTufts(118, "#2a7a5a"),
  // 10 Squirrel: an autumn wood with bird houses
  () => sky("dawn") + [[14, 100, 1.4, "#e86a2a"], [40, 96, 1.7, "#d9382a"], [70, 100, 1.5, "#f2a632"], [92, 94, 1.3, "#e86a2a"]].map(([x, y, k, c]) => round(x, y, k, c, "#6a4a2a")).join("") + `<g transform="translate(30 50)"><rect x="-6" y="-6" width="12" height="11" fill="#c28a52"/><path d="M-8 -6 L0 -14 L8 -6 Z" fill="#8a4a2a"/><circle cy="-1" r="2.4" fill="#2a1a10"/></g><g transform="translate(66 38)"><rect x="-6" y="-6" width="12" height="11" fill="#d29a62"/><path d="M-8 -6 L0 -14 L8 -6 Z" fill="#a85a2a"/><circle cy="-1" r="2.4" fill="#2a1a10"/></g>` + grass(118, "#c8742a") + `<path d="M-4 118 H86 V130 H-4 Z" fill="#8a5a30"/><circle cx="86" cy="124" r="6" fill="#b87a42"/>` + place("squirrel", 34, 104, 0.85) + `<g fill="#e84a1a" opacity=".85"><path d="M16 20 l4 3 l-2 4 Z M70 70 l4 3 l-3 4 Z M54 30 l3 4 l-4 2 Z"/></g>`,
  // 11 Hedgehog: a mossy woodland floor in sunbeams
  () => sky("forest") + ray(30, "#fff6c0", 0.45) + ray(60, "#fff6c0", 0.3) + [[10, 110, 1.6], [90, 108, 1.5]].map(([x, y, k]) => round(x, y, k, "#6a9a3a", "#5a3a22")).join("") + grass(112, "#8a9a3a") + `<path d="M62 112 V98 H82 V112 Z" fill="#8a5a30"/><ellipse cx="72" cy="98" rx="10" ry="3" fill="#c98a52"/>` + place("hedgehog", 38, 108, 0.85) + `<g fill="#c2402a"><circle cx="14" cy="130" r="3"/><circle cx="20" cy="133" r="3"/></g><path d="M12 126 q3 -6 6 0" fill="#e8d6a0"/>` + grassTufts(134, "#4a7a2a"),
  // 12 Bee: a daisy meadow under a blue sky
  () => sky("day") + cloud(20, 24, 1) + cloud(76, 38, 0.8) + hills(78, "#9acd5a", 7, 0) + hills(96, "#7ab83a", 6, 3) + `<g fill="#fff">${[[14, 120], [30, 128], [62, 124], [84, 118], [44, 138], [74, 140], [10, 144]].map(([x, y]) => `<g transform="translate(${x} ${y})">${[0, 60, 120, 180, 240, 300].map((a) => `<ellipse cy="-5" rx="2" ry="4.6" transform="rotate(${a})"/>`).join("")}<circle r="2.4" fill="#f6c231"/></g>`).join("")}</g>` + `<g transform="translate(62 70)"><path d="M0 40 V8" stroke="#4a9a2a" stroke-width="3"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<ellipse cy="-9" rx="3.4" ry="9" fill="#fff" transform="rotate(${a})"/>`).join("")}<circle r="5" fill="#f6c231"/></g>` + place("bee", 34, 76, 0.8),
  // 13 Bear: a pastel misty forest, flowers at its feet
  () => sky("lilac") + [10, 30, 70, 90].map((x, i) => birch(x, 100, 1.6 + (i % 2) * 0.3, "#c9a7e6")).join("") + `<path d="M0 110 Q40 100 100 112 V170 H0 Z" fill="#8ac078"/>` + `<g transform="translate(40 84)"><rect x="-34" y="-4" width="64" height="9" rx="4" fill="#7a5230" transform="rotate(-6)"/></g>` + flowers(112, ["#fff", "#f8b4d0", "#c8a0f0"], 14, 4) + place("bear", 48, 100, 0.8),
  // 14 Rabbit: an orchard and a cottage among white flowers
  () => sky("day") + hills(62, "#a8d478", 6, 0) + house(70, 66, 0.9, "#f0a060", "#c8502a") + round(20, 78, 1.3, "#6ab04a") + round(40, 72, 1, "#7ac05a") + `<g fill="#f26a3a"><circle cx="16" cy="56" r="2"/><circle cx="24" cy="62" r="2"/></g>` + grass(88, "#7ab040") + `<g fill="#fff">${Array.from({ length: 26 }, (_, i) => `<circle cx="${(i * 13) % 96 + 3}" cy="${96 + (i * 7) % 28}" r="2.6"/>`).join("")}</g>` + place("rabbit", 46, 112, 0.8) + grassTufts(138, "#3a7a2a"),
  // 15 Toucan: a tropical jungle with a waterfall
  () => sky("forest") + `<rect x="0" y="0" width="100" height="170" fill="#2a8a5a" opacity=".5"/>` + waterfall(60, 0, 100, 14) + palm(14, 110, 1.5) + palm(90, 104, 1.3, "#1f7a4a") + [[8, 28, 6], [28, 14, 5], [86, 40, 7], [70, 16, 5]].map(([x, y, r]) => leaf(x, y, r, "#2f9a4a")).join("") + branch(2, 82, 60, 76) + water(110, "#3aa6c8", "#1a6a9a") + place("toucan", 30, 62, 0.62) + `<g fill="#ff6a9a"><circle cx="16" cy="100" r="3"/><circle cx="84" cy="96" r="3"/></g>`,
  // 16 Dog: an autumn clearing before a log cabin
  () => sky("dawn") + [[10, 100, 1.5, "#e8802a"], [88, 98, 1.4, "#d9382a"]].map(([x, y, k, c]) => round(x, y, k, c, "#6a4a2a")).join("") + hut(66, 90, 0.95) + grass(104, "#b88a3a") + fence(4, 40, 100) + place("dog", 38, 100, 0.75) + `<g fill="#e8802a" opacity=".8"><path d="M22 40 l4 3 l-2 4 Z M52 22 l4 3 l-3 4 Z M80 52 l3 4 l-4 2 Z"/></g>`,
  // 17 Koala: a eucalyptus trunk against a pale sky
  () => sky("forest") + `<path d="M34 170 C34 110 40 60 56 0 H74 C62 60 56 110 62 170 Z" fill="#8a6a52"/><path d="M40 160 C42 100 50 50 62 0" stroke="#a88a72" stroke-width="3" fill="none" opacity=".6"/>` + branch(60, 74, 100, 50) + `<g fill="#5aa86a">${[[20, 30], [34, 16], [84, 24], [90, 54], [12, 62], [76, 10], [96, 78], [8, 90]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="10" ry="4" transform="rotate(${(x * 3) % 60 - 30} ${x} ${y})"/>`).join("")}</g>` + `<path d="M0 130 Q30 118 60 128 T100 124 V170 H0 Z" fill="#7ab86a"/>` + place("koala", 54, 96, 0.8),
  // 18 Wolf: a misty winter forest, birches
  () => sky("mist") + [8, 24, 60, 82, 94].map((x, i) => birch(x, 112, 1.5 + (i % 3) * 0.2, "#aab8a8")).join("") + `<path d="M0 108 Q30 100 60 108 T100 106 V170 H0 Z" fill="#dfe8e6"/><path d="M0 124 Q40 116 100 126 V170 H0 Z" fill="#c4d4d2"/>` + `<g fill="#fff" opacity=".8">${Array.from({ length: 16 }, (_, i) => `<circle cx="${(i * 29) % 96 + 2}" cy="${(i * 17) % 110 + 4}" r="1.1"/>`).join("")}</g>` + sun(76, 30, 7, "#fffbe8") + place("wolf", 36, 102, 0.62),
  // 19 Kingfisher: a branch over an ice-blue stream
  () => sky("ice") + [10, 28, 82].map((x, i) => bare(x, 76, 1.5 + (i % 2) * 0.3, "#6a7a94")).join("") + `<path d="M0 66 H100" stroke="#fff" opacity=".4"/>` + branch(-4, 56, 70, 50, "#7a5a40") + `<path d="M62 50 C70 44 80 46 86 40" stroke="#7a5a40" stroke-width="3" fill="none" stroke-linecap="round"/>` + water(72, "#3a9ae0", "#1a5aa8", "#e8fbff") + `<path d="M0 96 C30 90 60 98 100 90 V100 H0 Z" fill="#fff" opacity=".25"/>` + place("kingfisher", 40, 40, 0.62) + `<ellipse cx="82" cy="118" rx="8" ry="3" fill="#8a5a3a"/>`,
  // 20 Penguin: ice floes in a blue sea
  () => sky("ice") + sun(78, 22, 7, "#fffbe8") + iceberg(26, 60, 1.4) + iceberg(78, 56, 1.1, "#e8f5ff") + water(62, "#2a8ad8", "#0e4a9a", "#fff") + `<path d="M0 104 C20 96 40 100 60 98 S90 100 100 96 V120 H0 Z" fill="#f4fbff"/>` + place("penguin", 34, 84, 0.78) + place("penguin", 62, 92, 0.6, true) + `<path d="M0 112 C30 108 70 114 100 108 V170 H0 Z" fill="#e0f0fa"/>`,
  // 21 Bat: a cave mouth at dusk
  () => sky("cave") + stars(10, 8) + sun(80, 24, 6, "#ffe8a0") + `<path d="M0 0 H100 V170 H0 Z" fill="#2a2a50" opacity=".3"/><path d="M0 0 C10 40 8 90 0 130 Z M100 0 C90 40 92 90 100 130 Z" fill="#4a3a6a"/><path d="M-4 128 C6 40 34 6 50 6 C66 6 94 40 104 128 Z" fill="#1a1a38"/><path d="M8 126 C16 52 38 18 50 18 C62 18 84 52 92 126 Z" fill="#2a2a58"/>` + `<path d="M30 126 L34 96 L40 126 M62 126 L66 100 L72 126" fill="#3a3a6a"/>` + place("bat", 50, 62, 0.78) + `<path d="M0 126 Q30 114 60 124 T100 120 V170 H0 Z" fill="#3a3050"/>`,
  // 22 Fennec Fox: desert dunes at sunset
  () => sky("desert") + sun(74, 40, 12, "#fff0b0") + `<path d="M0 78 C20 62 50 70 70 64 S96 70 100 66 V170 H0 Z" fill="#f0a850"/><path d="M0 100 C30 84 60 98 100 86 V170 H0 Z" fill="#e08a3a"/><path d="M0 120 C30 108 70 122 100 112 V170 H0 Z" fill="#c8702a"/>` + `<g transform="translate(8 80)"><path d="M0 22 V6 C0 -4 14 -8 22 -2 V22 Z" fill="#a85a2a"/><path d="M4 22 V10 C4 2 12 0 16 4 V22 Z" fill="#2a1a10"/></g>` + `<g stroke="#8a5a2a" stroke-width="1.6" fill="none"><path d="M82 100 v-12 m-5 4 l5 -4 l5 4"/></g>` + place("fennec", 40, 98, 0.62),
  // 23 Polar Bear: a glacier, aurora and ice
  () => sky("night") + stars(18, 7) + `<path d="M0 30 C30 10 60 50 100 20 V50 C60 70 30 36 0 56 Z" fill="#5ae0b0" opacity=".35"/><path d="M0 50 C30 30 60 70 100 40 V60 C60 90 30 56 0 76 Z" fill="#a07af0" opacity=".28"/>` + peaks(100, "#8ab4e0", [[24, 40, 30], [68, 52, 34]], "#fff") + iceberg(80, 108, 1.1, "#e8f5ff") + `<path d="M0 108 C30 100 70 110 100 102 V170 H0 Z" fill="#dff0fa"/><path d="M0 128 C40 120 70 130 100 124 V170 H0 Z" fill="#c4def0"/>` + place("polarbear", 36, 108, 0.74),
  // 24 Eagle: a cliff face in a shaft of sun
  () => sky("gold") + `<path d="M-10 0 L60 0 L0 150 Z" fill="#fff6c0" opacity=".45"/>` + cloud(20, 40, 1.4, "#fff", 0.8) + cloud(76, 58, 1.1, "#fff", 0.7) + peaks(120, "#8a8fa0", [[24, 70, 36], [76, 56, 30]], "#f4f7fa") + `<path d="M0 118 C30 108 60 120 100 112 V170 H0 Z" fill="#6a6f82"/>` + `<path d="M62 150 L70 118 L80 150 Z M12 150 L22 124 L32 150 Z" fill="#5a5f72"/>` + place("eagle", 38, 72, 0.6),
  // 25 Meerkat: golden savanna grass
  () => sky("desert") + sun(22, 30, 9, "#fff4c0") + peaks(84, "#c2884a", [[70, 30, 40], [26, 22, 30]]) + hills(90, "#e8b850", 5, 0) + wheat(118, "#c98a20") + wheat(138, "#d9a030") + place("meerkat", 46, 98, 0.78) + `<ellipse cx="82" cy="124" rx="12" ry="5" fill="#b87a3a"/>`,
  // 26 Crow: a stormy sky over a barn and fence
  () => sky("storm") + `<path d="M30 0 L42 40 L34 38 L48 84" stroke="#fff8c0" stroke-width="2.6" fill="none" opacity=".9"/>` + cloud(26, 16, 1.6, "#2a2e44", 0.9) + cloud(76, 24, 1.3, "#3a3e58", 0.9) + hills(92, "#b8862a", 5, 0) + barn(66, 96, 0.95) + grass(106, "#c8942c") + fence(2, 50, 104, "#6a4a30") + place("crow", 24, 82, 0.62) + wheat(140, "#c8942c"),
  // 27 Llama: an Andean pass with a rainbow
  () => sky("lilac") + `<g fill="none" stroke-width="3" opacity=".6"><path d="M-6 70 C20 -4 80 -4 106 70" stroke="#ff7a8a"/><path d="M-2 70 C22 4 78 4 102 70" stroke="#ffc85a"/><path d="M2 70 C24 12 76 12 98 70" stroke="#7ad88a"/><path d="M6 70 C26 20 74 20 94 70" stroke="#6ab8f0"/></g>` + peaks(100, "#7a6aa8", [[18, 52, 34], [80, 62, 38]], "#fff") + `<path d="M0 98 C30 88 60 100 100 92 V170 H0 Z" fill="#a8c878"/><path d="M0 120 C30 112 70 122 100 114 V170 H0 Z" fill="#8aa860"/>` + place("llama", 44, 112, 0.72),
  // 28 Heron: a misty lake at dawn
  () => sky("mist") + sun(70, 36, 11, "#fff6d0") + `<g fill="#6a8a78" opacity=".7">${[[16, 90], [36, 84]].map(([x, y]) => `<g transform="translate(${x} ${y})"><rect x="-2" y="-30" width="4" height="34"/><path d="M-14 -30 C-8 -42 8 -42 14 -30 Z"/></g>`).join("")}</g>` + water(86, "#a6c8d8", "#5a8aa8", "#fff") + place("heron", 44, 76, 0.7) + reeds(90, 118, 1.1, "#6a8a5a") + reeds(10, 122, 1, "#6a8a5a") + `<path d="M20 104 q10 -3 20 0 t20 0" stroke="#fff" stroke-width="1.2" fill="none" opacity=".5"/>`,
  // 29 Raccoon: red-gold hills and berry bushes
  () => sky("rose") + `<path d="M0 70 C20 56 50 76 70 62 S94 66 100 60 V170 H0 Z" fill="#e8745a"/><path d="M0 90 C30 76 60 96 100 80 V170 H0 Z" fill="#f09a4a"/><path d="M0 108 C30 96 70 112 100 100 V170 H0 Z" fill="#9ac86a"/>` + `<g fill="#d8344a">${[[12, 126], [18, 130], [86, 124], [92, 130], [80, 130]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2"/>`).join("")}</g><path d="M6 140 C10 120 20 118 26 136 M78 140 C84 118 94 118 98 134" stroke="#6a4a3a" stroke-width="2" fill="none"/>` + place("raccoon", 46, 106, 0.8),
  // 30 Ladybug: a dandelion clock in a green meadow
  () => sky("forest") + `<g transform="translate(46 56)"><path d="M0 70 C-2 40 2 20 0 0" stroke="#5aa03a" stroke-width="3" fill="none"/>${Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * Math.PI * 2; return `<path d="M0 0 L${(Math.cos(a) * 26).toFixed(1)} ${(Math.sin(a) * 26).toFixed(1)}" stroke="#fff" stroke-width="1.2" opacity=".9"/><circle cx="${(Math.cos(a) * 26).toFixed(1)}" cy="${(Math.sin(a) * 26).toFixed(1)}" r="2.6" fill="#fff" opacity=".9"/>`; }).join("")}<circle r="4" fill="#d8d8c8"/></g>` + hills(112, "#8ac85a", 6, 0) + grass(128, "#5ea83a") + `<g fill="#f6c231">${[[14, 134], [84, 140]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4"/>`).join("")}</g>` + place("ladybug", 70, 62, 0.46),
  // 31 Black Panther: a golden tree trunk forest, pink mist floor
  () => sky("gold") + [[8, 160, 14], [34, 160, 8], [86, 160, 12]].map(([x, h, w]) => `<rect x="${x - w / 2}" y="0" width="${w}" height="${h}" fill="#c98a3a"/><path d="M${x - w / 2 + 2} 0 V${h}" stroke="#f0c070" stroke-width="2" opacity=".6"/>`).join("") + `<g fill="#f6b4c8">${[[20, 20], [74, 30], [60, 54]].map(([x, y]) => `<path d="M${x} ${y} l4 -7 l4 7 l-4 3 Z"/>`).join("")}</g>` + `<path d="M0 118 Q30 110 60 118 T100 114 V170 H0 Z" fill="#f4c0d0"/><path d="M0 134 Q40 126 100 134 V170 H0 Z" fill="#e8a0b8"/>` + place("panther", 44, 100, 0.7),
  // ---------------------------------------------------------------- Nature's Spirits
  // 32 Lion
  () => sky("gold") + sun(50, 40, 22, "#fff0a0") + hills(84, "#e8a838", 6, 0) + `<g opacity=".9">${["#e84a6a", "#f6a02a", "#f6d34a", "#4aba7a", "#4a8ae8", "#9a5ae0"].map((c, i) => `<path d="M${-8 + i * 4} 104 C20 ${84 - i * 3} 70 ${84 - i * 3} 108 ${104 + i * 2} V${120 + i * 4} H${-8 + i * 4} Z" fill="${c}" opacity=".55"/>`).join("")}</g>` + place("lion", 50, 70, 0.66) + flowers(130, ["#f6d34a", "#fff", "#f08a2a"], 12, 6),
  // 33 Butterfly
  () => sky("day") + cloud(24, 26, 1.4) + cloud(78, 52, 1.2) + hills(110, "#b8d878", 6, 0) + `<g stroke="#8a5ab8" stroke-width="2" fill="none">${[16, 28, 80, 90].map((x, i) => `<path d="M${x} 130 V${88 + (i % 2) * 8}"/>`).join("")}</g><g fill="#a07ad8">${[16, 28, 80, 90].map((x, i) => `<ellipse cx="${x}" cy="${84 + (i % 2) * 8}" rx="2.4" ry="8"/>`).join("")}</g>` + place("butterfly", 48, 66, 0.62),
  // 34 Deer
  () => sky("lilac") + `<g fill="#e8d4f0" opacity=".8"><path d="M6 100 V30 H16 V100 Z M30 100 V20 H40 V100 Z M60 100 V20 H70 V100 Z M84 100 V30 H94 V100 Z"/><path d="M0 24 H100 V34 H0 Z"/></g><g fill="#b898d8" opacity=".7"><path d="M10 100 V36 H14 V100 Z M64 100 V26 H67 V100 Z"/></g>` + `<path d="M0 100 H100 V108 H0 Z M8 108 H92 V116 H8 Z" fill="#c8b0e0"/><path d="M0 116 Q30 108 60 116 T100 112 V170 H0 Z" fill="#3a5a8a"/>` + `<g fill="#6ad0f0" opacity=".8">${[[14, 130], [26, 138], [78, 132], [90, 140]].map(([x, y]) => `<path d="M${x} ${y} q-5 -8 0 -14 q5 6 0 14z"/>`).join("")}</g>` + place("deer", 40, 74, 0.7),
  // 35 Owl
  () => sky("night") + stars(16, 2) + sun(80, 26, 8, "#f4f0d0") + [[10, 120, 1.8], [90, 118, 1.6]].map(([x, y, k]) => pine(x, y, k, "#1f4a3a", "#3a2a1a")).join("") + branch(0, 98, 100, 92, "#4a3a2a") + `<path d="M0 124 Q40 116 100 126 V170 H0 Z" fill="#1f3a30"/>` + place("owl", 50, 72, 0.64),
  // 36 Raven
  () => sky("night") + stars(12, 9) + sun(78, 30, 8, "#e8e4ff") + `<g fill="#1a2250">${[[0, 96, 18, 40], [20, 110, 14, 26], [64, 100, 16, 36], [84, 94, 16, 42]].map(([x, y, w, h]) => `<rect x="${x}" y="${y - h + 40}" width="${w}" height="${h + 40}"/>`).join("")}</g><g fill="#ffe28a">${[[4, 112], [10, 120], [68, 114], [74, 122], [88, 108], [92, 118]].map(([x, y]) => `<rect x="${x}" y="${y}" width="3" height="4"/>`).join("")}</g>` + `<path d="M0 134 H100 V170 H0 Z" fill="#12183a"/>` + place("raven", 40, 76, 0.7),
  // 37 Stork
  () => sky("dawn") + sun(24, 36, 11, "#fff0b8") + `<g fill="#c24a3a"><path d="M0 100 L30 80 L60 100 Z"/><path d="M50 100 L84 76 L110 100 Z"/></g><g fill="#d8b890"><rect x="0" y="100" width="60" height="70"/><rect x="50" y="100" width="60" height="70"/></g><rect x="40" y="62" width="20" height="40" fill="#a8482e"/><path d="M40 72 H60 M40 82 H60 M40 92 H60 M46 62 V102 M54 62 V102" stroke="#7a2e1c" stroke-width="1.4"/><rect x="38" y="58" width="24" height="6" fill="#8a3a22"/>` + place("stork", 50, 46, 0.55),
  // 38 Ram
  () => sky("ice") + peaks(120, "#8a96b8", [[16, 90, 40], [60, 112, 46], [92, 78, 30]], "#fff") + cloud(28, 40, 1.2, "#fff", 0.8) + `<path d="M0 118 C30 104 70 122 100 110 V170 H0 Z" fill="#6a7494"/><path d="M0 138 C40 126 70 140 100 130 V170 H0 Z" fill="#4a5478"/>` + place("ram", 48, 88, 0.64),
  // 39 Marmot
  () => sky("day") + peaks(92, "#8aa0c0", [[20, 40, 34], [74, 52, 38]], "#fff") + hills(96, "#6ab04a", 6, 0) + hills(116, "#4a9a3a", 6, 2) + flowers(126, ["#fff", "#f6a0c8", "#f6d34a"], 16, 8) + rock(56, 120, 1.7, "#8a8f9c") + place("marmot", 52, 96, 0.64),
  // 40 Dragonfly
  () => sky("teal") + ray(24, "#e8ffe8", 0.35) + `<g fill="#2f9a5a">${[[10, 90, 12], [88, 100, 14], [34, 118, 10], [70, 124, 12]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r * 1.5}" ry="${r * 0.5}"/>`).join("")}</g>` + water(96, "#2a9ab0", "#0e5a78", "#cfffee") + pad(20, 112, 1) + pad(76, 122, 1.1) + `<g fill="#ffb4d0">${[[24, 106], [74, 116]].map(([x, y]) => `<path d="M${x} ${y} q-4 -8 0 -12 q4 4 0 12z"/>`).join("")}</g>` + place("dragonfly", 50, 64, 0.6),
  // 41 Turtle
  () => sky("teal") + ray(40, "#fff8d0", 0.28) + bubbles(8) + `<path d="M0 100 C30 86 70 106 100 92 V170 H0 Z" fill="#1a7a98"/><path d="M0 130 C40 118 70 134 100 122 V170 H0 Z" fill="#0e5a78"/>` + `<g fill="#f2a63a" opacity=".9">${[[14, 136], [86, 130]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/>`).join("")}</g>` + kelp(8, 50) + kelp(92, 56, "#3aa87a") + place("turtle", 46, 82, 0.78),
];

// The art of a card as SVG markup (100 x 170).
export function cardArt(id) {
  return SCENES[id]?.() ?? sky("day");
}
