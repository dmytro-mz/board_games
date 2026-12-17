// The cards, drawn as SVG: four suits with their own emblem (flag, sword, helm, shield), the Knights that are the two
// Wild cards, and the back with a sly grin. All art is our own. The emblems live once in a hidden <svg> of <symbol>s
// and the cards <use> them.

import { h } from "/static/shared/dom.js";

export const SUIT_KEYS = ["flag", "sword", "helm", "shield"];
const RANKS = [-3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9];
export const isWild = (c) => c >= 48;
export const suitOf = (c) => (c < 48 ? Math.floor(c / 12) : -1);
export const rankOf = (c) => (c < 48 ? RANKS[c % 12] : c === 48 ? 0 : 10);
export const cardOf = (suit, rank) => suit * 12 + RANKS.indexOf(rank);
export const num = (n) => (n < 0 ? `−${-n}` : String(n));
export const cardName = (c, suits) => (isWild(c) ? `Knight ${rankOf(c)}` : `${suits?.[suitOf(c)] || SUIT_KEYS[suitOf(c)]} ${num(rankOf(c))}`);

// Hand order: Knights first, then the suits, each from high to low.
export const handOrder = (c) => (isWild(c) ? -20 + rankOf(c) / 20 : suitOf(c) * 20 + (10 - rankOf(c)));

const DEFS = `
<svg id="sf-defs" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="sf-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c4"/><stop offset=".5" stop-color="#e6b84a"/><stop offset="1" stop-color="#a8741a"/></linearGradient>
    <linearGradient id="sf-iron" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4f58"/><stop offset="1" stop-color="#1d2026"/></linearGradient>
    <linearGradient id="sf-steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e8ecf2"/><stop offset=".5" stop-color="#aab3c0"/><stop offset="1" stop-color="#6d7684"/></linearGradient>
    <linearGradient id="sf-parch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf4e0"/><stop offset="1" stop-color="#eadfc0"/></linearGradient>
    <radialGradient id="sf-backglow" cx=".5" cy=".5" r=".65"><stop offset="0" stop-color="#8a2f3a"/><stop offset="1" stop-color="#3a1018"/></radialGradient>
    <pattern id="sf-lattice" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="none"/><path d="M0 0H14M0 0V14" stroke="#e6b84a" stroke-opacity=".24" stroke-width="1"/></pattern>
    <pattern id="sf-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" stroke="currentColor" stroke-opacity=".16" stroke-width="2"/></pattern>
    <symbol id="sf-s0" viewBox="0 0 100 100"><rect x="22" y="6" width="7" height="90" rx="3.5" fill="currentColor"/><circle cx="25.5" cy="8" r="6" fill="currentColor"/><path d="M30 14C48 8 66 24 88 18L72 38L88 58C66 64 48 48 30 56Z" fill="currentColor"/><path d="M34 24C48 22 62 32 76 28" stroke="#fff" stroke-opacity=".45" stroke-width="4" stroke-linecap="round" fill="none"/></symbol>
    <symbol id="sf-s1" viewBox="0 0 100 100"><path d="M50 3L60 15V64H40V15Z" fill="currentColor"/><path d="M50 10V60" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/><rect x="22" y="64" width="56" height="9" rx="4.5" fill="currentColor"/><rect x="45" y="73" width="10" height="16" rx="3" fill="currentColor"/><circle cx="50" cy="93" r="6" fill="currentColor"/></symbol>
    <symbol id="sf-s2" viewBox="0 0 100 100"><path d="M22 92V42C22 20 34 10 50 10C66 10 78 20 78 42V92Z" fill="currentColor"/><path d="M28 48H72V56H54V86H46V56H28Z" fill="#000" fill-opacity=".55"/><path d="M34 22C40 16 46 14 50 14" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="34" cy="70" r="2.4" fill="#000" fill-opacity=".45"/><circle cx="66" cy="70" r="2.4" fill="#000" fill-opacity=".45"/><path d="M50 10C46 4 52 0 60 2C58 6 56 8 50 10Z" fill="currentColor"/></symbol>
    <symbol id="sf-s3" viewBox="0 0 100 100"><path d="M12 12H88V48C88 76 70 90 50 97C30 90 12 76 12 48Z" fill="currentColor"/><path d="M44 12H56V97H44ZM12 38H88V50H12Z" fill="#fff" fill-opacity=".34"/><circle cx="50" cy="44" r="9" fill="#fff" fill-opacity=".55"/><path d="M20 20H34" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/></symbol>
    <symbol id="sf-star" viewBox="0 0 20 20"><path d="M10 0L12.2 7.8L20 10L12.2 12.2L10 20L7.8 12.2L0 10L7.8 7.8Z" fill="currentColor"/></symbol>
    <symbol id="sf-knightfig" viewBox="0 0 100 100">
      <path d="M50 4C40 4 36 12 40 18C34 14 28 18 30 26C32 32 40 34 46 32Z" fill="#c8362d" stroke="#6e1a14" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M24 94V44C24 24 36 12 52 12C68 12 80 24 80 44V94Z" fill="url(#sf-steel)" stroke="#2b3038" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M24 40H80V50H24Z" fill="#14171c"/><path d="M48 40H56V94H48Z" fill="#14171c" fill-opacity=".85"/>
      <path d="M24 56H80" stroke="#2b3038" stroke-width="1.5"/>
      <g fill="#14171c" fill-opacity=".7"><circle cx="36" cy="68" r="2.2"/><circle cx="36" cy="76" r="2.2"/><circle cx="68" cy="68" r="2.2"/><circle cx="68" cy="76" r="2.2"/></g>
      <path d="M30 24C36 17 42 14 48 14" stroke="#fff" stroke-opacity=".7" stroke-width="3.5" stroke-linecap="round" fill="none"/>
      <path d="M22 90H82V96H22Z" fill="url(#sf-gold)" stroke="#7a4f08" stroke-width="1.5" stroke-linejoin="round"/>
    </symbol>
    <symbol id="sf-grin" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="40" fill="url(#sf-gold)" stroke="#7a4f08" stroke-width="2.5"/>
      <path d="M26 36L46 44M74 36L54 44" stroke="#3a1018" stroke-width="7" stroke-linecap="round" fill="none"/>
      <path d="M22 58Q50 94 78 58Q50 68 22 58Z" fill="#3a1018" stroke="#3a1018" stroke-width="4" stroke-linejoin="round"/>
      <path d="M33 63L37 70M45 67L47 75M55 67L53 75M67 63L63 70" stroke="#fff1c4" stroke-width="3.2" stroke-linecap="round" fill="none"/>
    </symbol>
  </defs>
</svg>`;

export function installDefs() {
  if (document.getElementById("sf-defs")) return;
  document.body.insertAdjacentHTML("afterbegin", DEFS);
}

const use = (id, x, y, w, extra = "") => `<use href="#${id}" x="${x}" y="${y}" width="${w}" height="${w}" ${extra}/>`;
const label = (k) => num(k);

function numberFace(c) {
  const s = suitOf(c);
  const k = rankOf(c);
  const neg = k < 0;
  const size = label(k).length > 1 ? 44 : 58;
  const idx = (rot) =>
    `<g ${rot ? 'transform="rotate(180 50 70)"' : ""}><text class="idx" x="15" y="25" text-anchor="middle">${label(k)}</text>${use(`sf-s${s}`, 7.5, 29, 15)}</g>`;
  return `<rect class="cbg${neg ? " neg" : ""}" x="1.5" y="1.5" width="97" height="137" rx="9"/>
<rect class="cfr" x="6" y="6" width="88" height="128" rx="6"/>
${neg ? '<rect class="cfr hatch" x="6" y="6" width="88" height="128" rx="6"/>' : ""}
<g class="ink">${use(`sf-s${s}`, 14, 34, 72, 'opacity=".17"')}<text class="num" x="50" y="${size > 50 ? 91 : 86}" text-anchor="middle" style="font-size:${size}px">${label(k)}</text>${idx(false)}${idx(true)}</g>`;
}

function wildFace(c) {
  const k = rankOf(c);
  const idx = (rot) =>
    `<g ${rot ? 'transform="rotate(180 50 70)"' : ""}><text class="idx gold" x="15" y="25" text-anchor="middle">${k}</text>${use("sf-star", 8.5, 31, 13, 'color="#e6b84a"')}</g>`;
  return `<rect class="cbg wild" x="1.5" y="1.5" width="97" height="137" rx="9"/>
<rect class="cfr gold" x="6" y="6" width="88" height="128" rx="6"/>
${use("sf-star", 70, 22, 10, 'color="#fff1c4" opacity=".7"')}${use("sf-star", 20, 100, 8, 'color="#fff1c4" opacity=".55"')}
${use("sf-knightfig", 17, 22, 66)}
<text class="num gold" x="50" y="111" text-anchor="middle" style="font-size:${k > 9 ? 30 : 34}px">${k}</text>
<text class="cap" x="50" y="126" text-anchor="middle">KNIGHT</text>${idx(false)}${idx(true)}`;
}

const BACK = `<rect x="1.5" y="1.5" width="97" height="137" rx="9" fill="#2a0c12" stroke="#12040a" stroke-width="2"/>
<rect x="6" y="6" width="88" height="128" rx="6" fill="url(#sf-backglow)" stroke="#e6b84a" stroke-opacity=".85" stroke-width="1.6"/>
<rect x="6" y="6" width="88" height="128" rx="6" fill="url(#sf-lattice)"/>
<circle cx="50" cy="70" r="27" fill="#2a0c12" stroke="#e6b84a" stroke-width="2"/>
${use("sf-grin", 28, 48, 44)}${use("sf-star", 14, 14, 10, 'color="#e6b84a"')}${use("sf-star", 76, 116, 10, 'color="#e6b84a"')}${use("sf-star", 76, 14, 7, 'color="#e6b84a" opacity=".7"')}${use("sf-star", 17, 119, 7, 'color="#e6b84a" opacity=".7"')}`;

const FACES = new Map();
function faceMarkup(c) {
  if (!FACES.has(c)) FACES.set(c, isWild(c) ? wildFace(c) : numberFace(c));
  return FACES.get(c);
}

const svg = (inner, cls) => `<svg class="${cls}" viewBox="0 0 100 140" aria-hidden="true">${inner}</svg>`;

// A face-up card. `title` is the accessible name.
export function cardEl(c, { title = "", cls = "", onclick = null } = {}) {
  const el = h("div", { class: `card face s${suitOf(c)}${isWild(c) ? " wild" : ""} ${cls}`.trim(), "data-card": c, title, role: "img", "aria-label": title, onclick });
  el.innerHTML = svg(faceMarkup(c), "art");
  return el;
}

// A face-down card.
export function backEl(cls = "") {
  const el = h("div", { class: `card back ${cls}`.trim(), "aria-hidden": "true" });
  el.innerHTML = svg(BACK, "art");
  return el;
}

// A score-pile card as a small chip: its value on the colour of its suit (the Knights are dark).
export function chipEl(c, cls = "") {
  return h("span", { class: `chip-card s${suitOf(c)}${isWild(c) ? " wild" : ""}${rankOf(c) < 0 ? " neg" : ""} ${cls}`.trim(), "data-card": c, title: cardName(c) }, num(rankOf(c)));
}

// The emblem of a suit as a small inline picture (status bar, rule book).
export function suitIcon(s, cls = "") {
  const el = h("span", { class: `suit-ico s${s} ${cls}`.trim(), "aria-hidden": "true" });
  el.innerHTML = `<svg viewBox="0 0 100 100"><use href="#sf-s${s}"/></svg>`;
  return el;
}
export function figure(id, cls = "") {
  const el = h("span", { class: `fig ${cls}`.trim(), "aria-hidden": "true" });
  el.innerHTML = `<svg viewBox="0 0 100 100"><use href="#${id}"/></svg>`;
  return el;
}
