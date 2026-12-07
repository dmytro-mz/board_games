// All the pictures: playing cards (one SVG each, used as a CSS background so a card costs no DOM nodes), suit
// glyphs, sonar and other tokens, and the little cards drawn on task cards. Everything is our own drawing.

import { h, s } from "/static/shared/dom.js";

export const SUIT_KEYS = ["blue", "green", "pink", "yellow", "sub"];
export const SUIT_NAME = ["blue", "green", "pink", "yellow", "submarine"];
export const suitOf = (c) => (c < 36 ? Math.floor(c / 9) : 4);
export const valueOf = (c) => (c < 36 ? (c % 9) + 1 : c - 35);

const PALETTE = [
  { top: "#78c4ff", mid: "#2f86dc", bot: "#0f3a7d", ink: "#0d3f8f", chip: "#e8f4ff" }, // blue
  { top: "#c4ef7a", mid: "#6db63a", bot: "#245e1c", ink: "#2c6a16", chip: "#f1fbdf" }, // green
  { top: "#ffa5cf", mid: "#e0559a", bot: "#7e1f55", ink: "#a02566", chip: "#ffeaf4" }, // pink
  { top: "#ffe487", mid: "#eeb02b", bot: "#8a5a0d", ink: "#9a6407", chip: "#fff6d8" }, // yellow
];
export const SUIT_HEX = PALETTE.map((p) => p.mid);

// ------------------------------------------------------------------ suit glyphs (24 x 24, drawn with strokes)
// Each colour has its own mark, so the cards can be told apart without the colours.
const GLYPH = {
  0: '<path d="M12 4.5a7.5 7.5 0 0 1 7.2 5.4"/><path d="M19.8 5.2v5h-5"/><path d="M12 19.5a7.5 7.5 0 0 1-7.2-5.4"/><path d="M4.2 18.8v-5h5"/>',
  1: '<path d="M4.5 6.5h15L12 19.5z"/><circle cx="4.5" cy="6.5" r="1.9" class="f"/><circle cx="19.5" cy="6.5" r="1.9" class="f"/><circle cx="12" cy="19.5" r="1.9" class="f"/>',
  2: '<path d="M6 6.5h9a3 3 0 0 1 3 3V18H6z"/><circle cx="6" cy="6.5" r="1.9" class="f"/><circle cx="18" cy="18" r="1.9" class="f"/>',
  3: '<path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/><circle cx="5.5" cy="5.5" r="1.9" class="f"/><circle cx="18.5" cy="5.5" r="1.9" class="f"/><circle cx="5.5" cy="18.5" r="1.9" class="f"/><circle cx="18.5" cy="18.5" r="1.9" class="f"/>',
};

function glyphSvg(suit, color, sw = 2.3) {
  return `<g fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${GLYPH[suit].replaceAll('class="f"', `fill="${color}" stroke="none"`)}</g>`;
}

// A suit mark as an element (used in chips, the rule book and the crew board).
export function suitIcon(suit, { size = 18, color = null, cls = "" } = {}) {
  const c = color || PALETTE[suit].ink;
  const svg = s("svg", { viewBox: "0 0 24 24", width: size, height: size, class: `suit-icon ${cls}`, "aria-hidden": "true" });
  svg.innerHTML = glyphSvg(suit, c);
  return svg;
}

// ------------------------------------------------------------------ the pictures on the cards (value 1-9)
// Dark silhouettes over the colour: a diver, an octopus, a temple, a manta, an anchor, a dolphin, a wreck, a shoal of
// fish and a jellyfish.
const fish = (x, y, k = 1, flip = 1) =>
  `<g transform="translate(${x} ${y}) scale(${k * flip} ${k})"><ellipse rx="9" ry="4.6"/><path d="M7 0l9-6v12z"/><circle cx="-4.5" cy="-1" r="1.1" fill="#fff" fill-opacity=".6"/></g>`;
const MOTIF = [
  "",
  // 1 diver with bubbles
  `<circle cx="50" cy="66" r="11"/><ellipse cx="53" cy="65" rx="6.5" ry="5.2" fill="#fff" fill-opacity=".28"/><rect x="39" y="76" width="22" height="30" rx="8"/><rect x="31" y="78" width="9" height="22" rx="4"/><path d="M42 104l-8 16M58 104l8 14" stroke="#04121f" stroke-opacity=".34" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M60 84l14 8" stroke="#04121f" stroke-opacity=".34" stroke-width="6" stroke-linecap="round"/><g fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.4"><circle cx="66" cy="52" r="4"/><circle cx="72" cy="40" r="2.8"/><circle cx="68" cy="30" r="2"/></g>`,
  // 2 octopus
  `<path d="M26 74a24 24 0 0 1 48 0z"/><g fill="none" stroke="#04121f" stroke-opacity=".34" stroke-width="6" stroke-linecap="round"><path d="M32 74q-10 14 2 24q8 8 2 18"/><path d="M42 74q-4 18 4 28q4 8 -2 18"/><path d="M58 74q4 18 -4 28q-4 8 2 18"/><path d="M68 74q10 14 -2 24q-8 8 -2 18"/></g><circle cx="42" cy="60" r="4" fill="#fff" fill-opacity=".55"/><circle cx="58" cy="60" r="4" fill="#fff" fill-opacity=".55"/>`,
  // 3 temple
  `<path d="M20 70L50 50l30 20z"/><rect x="23" y="70" width="54" height="6"/><rect x="27" y="76" width="7" height="28"/><rect x="40" y="76" width="7" height="28"/><rect x="53" y="76" width="7" height="28"/><rect x="66" y="76" width="7" height="28"/><rect x="19" y="104" width="62" height="6"/><rect x="14" y="110" width="72" height="7"/>`,
  // 4 manta ray
  `<path d="M50 52C32 54 16 68 8 84C26 78 38 80 50 98C62 80 74 78 92 84C84 68 68 54 50 52Z"/><path d="M50 98q-3 14 4 30" fill="none" stroke="#04121f" stroke-opacity=".34" stroke-width="3.5" stroke-linecap="round"/><circle cx="42" cy="68" r="2.2" fill="#fff" fill-opacity=".6"/><circle cx="58" cy="68" r="2.2" fill="#fff" fill-opacity=".6"/>`,
  // 5 anchor
  `<g fill="none" stroke="#04121f" stroke-opacity=".34" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><circle cx="50" cy="52" r="6.5"/><path d="M50 59V106"/><path d="M38 68H62"/><path d="M24 88Q30 110 50 106Q70 110 76 88"/><path d="M24 88l-2 -10M76 88l2 -10"/></g>`,
  // 6 dolphin
  `<path d="M14 96C26 64 56 50 84 62C72 62 64 70 66 80C60 74 44 76 34 94C30 102 22 104 12 100Z"/><path d="M52 58l7-16 6 20z"/><path d="M80 66l10-8-2 14z"/><circle cx="74" cy="64" r="1.8" fill="#fff" fill-opacity=".7"/>`,
  // 7 shipwreck
  `<g transform="rotate(-9 50 90)"><path d="M16 94h68l-9 20H25z"/><path d="M50 94V48" stroke="#04121f" stroke-opacity=".34" stroke-width="4" fill="none"/><path d="M52 52l24 36H52z"/><path d="M48 58l-14 28h14z" fill-opacity=".22"/></g><g fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.4"><circle cx="30" cy="70" r="3"/><circle cx="36" cy="58" r="2"/></g>`,
  // 8 shoal
  `${fish(36, 62, 1.15)}${fish(62, 54, 1)}${fish(54, 82, 1.3)}${fish(28, 98, 0.9)}${fish(72, 100, 1.05)}${fish(46, 116, 0.8)}`,
  // 9 jellyfish
  `<path d="M26 72a24 24 0 0 1 48 0z"/><g fill="none" stroke="#04121f" stroke-opacity=".34" stroke-width="3.4" stroke-linecap="round"><path d="M32 72q-5 16 2 30"/><path d="M42 72q4 20 -2 36"/><path d="M52 72q-3 20 3 38"/><path d="M62 72q5 18 -1 34"/><path d="M70 72q4 12 -1 24"/></g><circle cx="42" cy="62" r="3" fill="#fff" fill-opacity=".5"/><circle cx="58" cy="60" r="2" fill="#fff" fill-opacity=".5"/>`,
];

const SUB_ART = `<ellipse cx="50" cy="82" rx="30" ry="14" fill="url(#sb)"/><path d="M42 70q8-14 18 0z" fill="#e6a915"/><path d="M50 58v-8h9" stroke="#f6c43a" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="36" cy="82" r="4.4" fill="#bfe9ff" stroke="#7a5a08" stroke-width="1.2"/><circle cx="50" cy="82" r="4.4" fill="#bfe9ff" stroke="#7a5a08" stroke-width="1.2"/><circle cx="64" cy="82" r="4.4" fill="#bfe9ff" stroke="#7a5a08" stroke-width="1.2"/><path d="M80 82l11-8v16z" fill="#e6a915"/><circle cx="19" cy="82" r="3" fill="#f6c43a"/><g fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.3"><circle cx="86" cy="62" r="3"/><circle cx="91" cy="50" r="2"/></g>`;

const cache = new Map();

// The card as an SVG data URL, drawn once per card.
export function cardUrl(c) {
  let url = cache.get(c);
  if (!url) {
    url = `url("data:image/svg+xml,${encodeURIComponent(cardSvg(c))}")`;
    cache.set(c, url);
  }
  return url;
}

function cornerText(value, fill, stroke, suit, sub) {
  const mark = sub ? "" : `<g transform="translate(5 25) scale(.62)">${glyphSvg(suit, "#fff", 2.6)}</g>`;
  return `<g><text x="12.5" y="21" font-size="21" font-weight="900" font-family="'Arial Black','Helvetica Neue',Arial,sans-serif" text-anchor="middle" fill="${fill}" stroke="${stroke}" stroke-width="2.2" paint-order="stroke" stroke-linejoin="round">${value}</text>${mark}</g>`;
}

function cardSvg(c) {
  const su = suitOf(c);
  const v = valueOf(c);
  if (su === 4) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140"><defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16467a"/><stop offset=".55" stop-color="#0a2447"/><stop offset="1" stop-color="#020d1c"/></linearGradient><linearGradient id="sb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd84d"/><stop offset="1" stop-color="#d9930c"/></linearGradient></defs><rect width="100" height="140" rx="9" fill="url(#bg)"/><path d="M0 40L30 0h14L10 60zM60 0h12l-28 72-12-12z" fill="#fff" fill-opacity=".05"/><path d="M0 108q12-7 25 0t25 0 25 0 25 0v32H0z" fill="#06182f" fill-opacity=".55"/>${SUB_ART}<rect x="2.5" y="2.5" width="95" height="135" rx="7" fill="none" stroke="#9fd8ff" stroke-opacity=".4" stroke-width="1.2"/>${cornerText(v, "#fff", "#02101f", 4, true)}<g transform="rotate(180 50 70)">${cornerText(v, "#fff", "#02101f", 4, true)}</g></svg>`;
  }
  const p = PALETTE[su];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140"><defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.top}"/><stop offset=".5" stop-color="${p.mid}"/><stop offset="1" stop-color="${p.bot}"/></linearGradient><radialGradient id="gl" cx=".5" cy=".28" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="100" height="140" rx="9" fill="url(#bg)"/><rect width="100" height="140" rx="9" fill="url(#gl)"/><path d="M8 0l22 0-20 140H-6zM48 0h14L38 140H26zM78 0h10L70 140H58z" fill="#fff" fill-opacity=".07"/><g fill="#04121f" fill-opacity=".34">${MOTIF[v]}</g><path d="M0 120q12-6 25 0t25 0 25 0 25 0v20H0z" fill="#04121f" fill-opacity=".22"/><rect x="2.5" y="2.5" width="95" height="135" rx="7" fill="none" stroke="#fff" stroke-opacity=".42" stroke-width="1.2"/>${cornerText(v, "#fff", p.bot, su, false)}<g transform="rotate(180 50 70)">${cornerText(v, "#fff", p.bot, su, false)}</g></svg>`;
}

// ------------------------------------------------------------------ tokens
// The sonar token: a green disc with waves, or the red one once it has been used.
export function sonarToken({ used = false, size = 28, hidden = false, cls = "" } = {}) {
  const fill = used ? ["#ff8a7a", "#c0392b", "#7a1d14"] : ["#a6f08a", "#3fae3a", "#1b6a1f"];
  const id = `tk${used ? "r" : "g"}`;
  const svg = s("svg", { viewBox: "0 0 40 40", width: size, height: size, class: `token ${used ? "used" : "fresh"} ${cls}`, "aria-hidden": "true" });
  svg.innerHTML = `<defs><radialGradient id="${id}" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="${fill[0]}"/><stop offset=".6" stop-color="${fill[1]}"/><stop offset="1" stop-color="${fill[2]}"/></radialGradient></defs><circle cx="20" cy="20" r="18" fill="url(#${id})" stroke="#0a2a14" stroke-opacity=".5" stroke-width="1.5"/><circle cx="20" cy="20" r="14.2" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"/><g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M14 14.5a8.5 8.5 0 0 0 0 11"/><path d="M26 14.5a8.5 8.5 0 0 1 0 11"/><path d="M10.5 11.5a13 13 0 0 0 0 17" stroke-opacity=".7"/><path d="M29.5 11.5a13 13 0 0 1 0 17" stroke-opacity=".7"/></g><circle cx="20" cy="20" r="3.2" fill="#fff"/>${hidden ? '<path d="M9 31L31 9" stroke="#fff" stroke-width="2.6" stroke-opacity=".0"/>' : ""}`;
  return svg;
}

// The distress buoy.
export function buoy(size = 34, active = true) {
  const svg = s("svg", { viewBox: "0 0 40 52", width: size, height: size * 1.3, class: `buoy ${active ? "on" : "off"}`, "aria-hidden": "true" });
  svg.innerHTML = `<ellipse cx="20" cy="26" rx="18.5" ry="24.5" fill="${active ? "#14407d" : "#2a5e8d"}" stroke="#7fc0f0" stroke-width="1.5"/><path d="M12 38l3-17h10l3 17z" fill="#fff"/><path d="M12 38q8 5 16 0" fill="none" stroke="#fff" stroke-width="2"/><rect x="18.4" y="11" width="3.2" height="10" fill="#fff"/><circle cx="20" cy="9.5" r="2.4" fill="#ff5a4a"/><g fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" stroke-opacity=".8"><path d="M13 6a9 9 0 0 0 0 6"/><path d="M27 6a9 9 0 0 1 0 6"/></g>`;
  return svg;
}

// The captain's helmet badge.
export function helmet(size = 18) {
  const svg = s("svg", { viewBox: "0 0 24 24", width: size, height: size, class: "helmet", "aria-hidden": "true" });
  svg.innerHTML = `<circle cx="12" cy="12" r="10.5" fill="#f0b43a" stroke="#7a4d08" stroke-width="1.2"/><circle cx="12" cy="11.5" r="6.4" fill="#0e2f55" stroke="#fff3c4" stroke-width="1.4"/><path d="M8.6 9.5a4.4 4.4 0 0 1 3.4-2" stroke="#9fe0ff" stroke-width="1.5" fill="none" stroke-linecap="round"/><rect x="9.5" y="18.2" width="5" height="2.3" rx="1" fill="#7a4d08"/>`;
  return svg;
}

// A life ring with the number on it: the difficulty of a mission or a task.
export function ring(n, size = 30) {
  const svg = s("svg", { viewBox: "0 0 40 40", width: size, height: size, class: "lifering", "aria-hidden": "true" });
  svg.innerHTML = `<circle cx="20" cy="20" r="17.5" fill="#fff" stroke="#c42b2b" stroke-width="5"/><g stroke="#c42b2b" stroke-width="5"><path d="M20 2.5v6M20 31.5v6M2.5 20h6M31.5 20h6" /></g><circle cx="20" cy="20" r="10.6" fill="#fff"/><text x="20" y="25.4" text-anchor="middle" font-size="${String(n).length > 1 ? 14 : 16}" font-weight="900" font-family="'Arial Black',Arial,sans-serif" fill="#c42b2b">${n}</text>`;
  return svg;
}

export const octopus = (size = 22) => {
  const svg = s("svg", { viewBox: "0 0 40 40", width: size, height: size, class: "octo", "aria-hidden": "true" });
  svg.innerHTML = `<circle cx="20" cy="20" r="19" fill="#6a3aa6"/><g fill="#fff"><path d="M11 18a9 9 0 0 1 18 0v2H11z"/><path d="M11 21q-3 7 2 10-1-4 1-8zM16 21q-1 8 2 12 0-5 1-12zM21 21q1 7 4 12 -1-6-1-12zM26 21q4 4 3 10 3-3 1-10z"/></g><circle cx="16.5" cy="16.5" r="1.7" fill="#6a3aa6"/><circle cx="23.5" cy="16.5" r="1.7" fill="#6a3aa6"/>`;
  return svg;
};

export const stopwatch = (size = 22) => {
  const svg = s("svg", { viewBox: "0 0 40 40", width: size, height: size, class: "watch", "aria-hidden": "true" });
  svg.innerHTML = `<circle cx="20" cy="23" r="14" fill="#fff" stroke="#0c2f55" stroke-width="3"/><path d="M20 23V14M20 23l6 4" stroke="#0c2f55" stroke-width="3" stroke-linecap="round" fill="none"/><rect x="16" y="3" width="8" height="4" rx="1.5" fill="#0c2f55"/><path d="M31 9l3 3" stroke="#0c2f55" stroke-width="3" stroke-linecap="round"/>`;
  return svg;
};

// How the crew may talk in a mission, as a little badge.
export function commBadge(mode, size = 26) {
  if (mode === "normal") return sonarToken({ size });
  const wrap = h("span", { class: `comm-badge ${mode}` }, sonarToken({ size: size, used: mode === "none" }));
  const note = { currents: "?", rapture: "−2", none: "✕", unfamiliar: "1-9" }[mode];
  if (note) wrap.append(h("b", {}, note));
  return wrap;
}

export const COMM_TEXT = {
  normal: "Normal sonar: one message each.",
  currents: "Currents: show a card but place no token. The position (highest, only, lowest) must be guessed.",
  rapture: "Rapture of the deep: two fewer sonar tokens than the crew; anyone may take one, without talking.",
  none: "No communication at all.",
  unfamiliar: "Unfamiliar terrain: a random colour card decides each attempt: 1-3 normal, 4-6 currents, 7-9 rapture.",
};

// ------------------------------------------------------------------ the little cards on task cards
export function miniCard(item, big = false) {
  const kind = item[0];
  const cls = big ? "mini big" : "mini";
  if (kind === "c") {
    const [, su, v] = item;
    return h("span", { class: `${cls} k${su}`, title: `${SUIT_NAME[su]} ${v}` }, h("b", {}, v), suitIcon(su, { size: 11, color: "#fff" }));
  }
  if (kind === "v") return h("span", { class: `${cls} any`, title: `any ${item[1]}` }, h("b", {}, item[1]));
  if (kind === "s") return h("span", { class: `${cls} k${item[1]} plain`, title: `a ${SUIT_NAME[item[1]]} card` }, suitIcon(item[1], { size: 13, color: "#fff" }));
  if (kind === "sub") {
    return h("span", { class: `${cls} subm`, title: item[1] ? `submarine ${item[1]}` : "any submarine" }, item[1] ? h("b", {}, item[1]) : null, subIcon());
  }
  return h("span", {}, "?");
}

function subIcon() {
  const svg = s("svg", { viewBox: "0 0 24 14", width: 14, height: 8, "aria-hidden": "true" });
  svg.innerHTML = '<ellipse cx="11" cy="8" rx="9" ry="4.6" fill="#ffd24a"/><path d="M9 4.5q2-3.6 5 0z" fill="#e0a312"/><path d="M20 8l4-3v6z" fill="#e0a312"/><circle cx="7" cy="8" r="1.2" fill="#0d2a4a"/><circle cx="11" cy="8" r="1.2" fill="#0d2a4a"/><circle cx="15" cy="8" r="1.2" fill="#0d2a4a"/>';
  return svg;
}
