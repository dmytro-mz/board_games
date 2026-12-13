// The cards, drawn as SVG: four colours with their own emblem (flame, sun, leaf, drop), the Wizard's hat, the Jester's
// cap and the back. All art is our own. The emblems live once in a hidden <svg> of <symbol>s and the cards <use> them.

import { h } from "/static/shared/dom.js";

export const SUIT_KEYS = ["red", "yellow", "green", "blue"];
const WIZARD0 = 52;
const JESTER0 = 56;
export const isWizard = (c) => c >= WIZARD0 && c < JESTER0;
export const isJester = (c) => c >= JESTER0;
export const suitOf = (c) => (c < WIZARD0 ? Math.floor(c / 13) : -1);
export const rankOf = (c) => (c < WIZARD0 ? (c % 13) + 1 : 0);
export const cardName = (c, suits) => (isWizard(c) ? "Wizard" : isJester(c) ? "Jester" : `${suits[suitOf(c)] || SUIT_KEYS[suitOf(c)]} ${rankOf(c)}`);

// Hand order: Wizards first, then the colours (high to low), Jesters last.
export const handOrder = (c) => (isWizard(c) ? -1 : isJester(c) ? 100 : suitOf(c) * 20 + (14 - rankOf(c)));

const DEFS = `
<svg id="wz-defs" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="wz-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset=".5" stop-color="#f1b92b"/><stop offset="1" stop-color="#b8780f"/></linearGradient>
    <linearGradient id="wz-violet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a2aa6"/><stop offset="1" stop-color="#2a1260"/></linearGradient>
    <linearGradient id="wz-parch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f0ff"/><stop offset="1" stop-color="#d9d0ee"/></linearGradient>
    <linearGradient id="wz-hat" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b79cf5"/><stop offset=".55" stop-color="#8a62e0"/><stop offset="1" stop-color="#6a42bb"/></linearGradient>
    <radialGradient id="wz-backglow" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#6a3fc0"/><stop offset="1" stop-color="#25104f"/></radialGradient>
    <pattern id="wz-lattice" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="none"/><path d="M0 0H14M0 0V14" stroke="#ffd75e" stroke-opacity=".22" stroke-width="1"/></pattern>
    <symbol id="wz-s0" viewBox="0 0 100 100"><path d="M50 4C54 22 76 34 76 60C76 80 64 94 50 94C36 94 24 80 24 60C24 46 32 38 38 30C40 40 44 44 48 44C46 30 46 16 50 4Z" fill="currentColor"/><path d="M50 52C58 62 62 70 58 79C56 84 52 87 50 87C44 87 40 79 42 71C44 63 48 59 50 52Z" fill="#fff" opacity=".42"/></symbol>
    <symbol id="wz-s1" viewBox="0 0 100 100"><g fill="currentColor"><circle cx="50" cy="50" r="21"/><path id="wz-ray" d="M50 5L58 27H42Z"/><use href="#wz-ray" transform="rotate(45 50 50)"/><use href="#wz-ray" transform="rotate(90 50 50)"/><use href="#wz-ray" transform="rotate(135 50 50)"/><use href="#wz-ray" transform="rotate(180 50 50)"/><use href="#wz-ray" transform="rotate(225 50 50)"/><use href="#wz-ray" transform="rotate(270 50 50)"/><use href="#wz-ray" transform="rotate(315 50 50)"/></g><circle cx="43" cy="43" r="8" fill="#fff" opacity=".42"/></symbol>
    <symbol id="wz-s2" viewBox="0 0 100 100"><path d="M16 86C8 44 38 12 90 12C92 60 62 92 16 86Z" fill="currentColor"/><path d="M20 84C40 62 60 42 80 20" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M44 62L40 40M60 46L66 62" stroke="#fff" stroke-opacity=".35" stroke-width="3.5" stroke-linecap="round" fill="none"/></symbol>
    <symbol id="wz-s3" viewBox="0 0 100 100"><path d="M50 5C50 5 22 44 22 64C22 80 34 95 50 95C66 95 78 80 78 64C78 44 50 5 50 5Z" fill="currentColor"/><path d="M36 62C36 71 40 79 47 83" stroke="#fff" stroke-opacity=".55" stroke-width="6" stroke-linecap="round" fill="none"/></symbol>
    <symbol id="wz-star" viewBox="0 0 20 20"><path d="M10 0L12.2 7.8L20 10L12.2 12.2L10 20L7.8 12.2L0 10L7.8 7.8Z" fill="currentColor"/></symbol>
    <symbol id="wz-hatfig" viewBox="0 0 100 100">
      <path d="M58 5C47 11 45 30 37 52L28 76L74 76L67 52C61 38 63 19 58 5Z" fill="url(#wz-hat)" stroke="#2a1260" stroke-width="2" stroke-linejoin="round"/>
      <path d="M58 5C52 9 49 16 48 24" stroke="#fff" stroke-opacity=".45" stroke-width="3" stroke-linecap="round" fill="none"/>
      <path d="M32 64L70 64L73 76L28 76Z" fill="url(#wz-gold)" stroke="#7a4f08" stroke-width="1.5" stroke-linejoin="round"/>
      <ellipse cx="51" cy="78" rx="42" ry="9" fill="url(#wz-hat)" stroke="#2a1260" stroke-width="2"/>
      <ellipse cx="51" cy="76" rx="30" ry="4.6" fill="#2a1260" opacity=".45"/>
      <use href="#wz-star" x="42" y="38" width="15" height="15" color="#ffe9a0"/>
      <use href="#wz-star" x="56" y="22" width="8" height="8" color="#ffe9a0"/>
    </symbol>
    <symbol id="wz-capfig" viewBox="0 0 100 100">
      <path d="M22 76C8 56 7 40 12 28C32 38 40 56 44 76Z" fill="#26a5a0" stroke="#10504d" stroke-width="2" stroke-linejoin="round"/>
      <path d="M38 76C38 46 44 26 51 12C60 28 64 48 62 76Z" fill="#d6407a" stroke="#6e1538" stroke-width="2" stroke-linejoin="round"/>
      <path d="M56 76C58 56 68 38 90 28C94 42 92 58 78 76Z" fill="#f2b705" stroke="#7a5a00" stroke-width="2" stroke-linejoin="round"/>
      <g fill="url(#wz-gold)" stroke="#7a4f08" stroke-width="1.5"><circle cx="12" cy="28" r="6.5"/><circle cx="51" cy="12" r="6.5"/><circle cx="90" cy="28" r="6.5"/></g>
      <rect x="14" y="74" width="72" height="13" rx="6.5" fill="#5b3aa0" stroke="#2a1260" stroke-width="2"/>
      <g fill="#ffd75e"><path d="M30 80.5L34 76.5L38 80.5L34 84.5Z"/><path d="M48 80.5L52 76.5L56 80.5L52 84.5Z"/><path d="M66 80.5L70 76.5L74 80.5L70 84.5Z"/></g>
    </symbol>
  </defs>
</svg>`;

export function installDefs() {
  if (document.getElementById("wz-defs")) return;
  document.body.insertAdjacentHTML("afterbegin", DEFS);
}

const use = (id, x, y, w, extra = "") => `<use href="#${id}" x="${x}" y="${y}" width="${w}" height="${w}" ${extra}/>`;
const corner = (label, emblem) => `<text class="idx" x="14.5" y="25" text-anchor="middle">${label}</text>${emblem}`;

function numberFace(c) {
  const s = suitOf(c);
  const k = rankOf(c);
  const idx = (rot) =>
    `<g ${rot ? 'transform="rotate(180 50 70)"' : ""}>${corner(k, use(`wz-s${s}`, 6.5, 30, 16))}</g>`;
  return `<rect class="cbg" x="1.5" y="1.5" width="97" height="137" rx="9"/>
<rect class="cfr" x="6" y="6" width="88" height="128" rx="6"/>
<g class="ink">${use(`wz-s${s}`, 14, 34, 72, 'opacity=".17"')}<text class="num" x="50" y="${k > 9 ? 88 : 89}" text-anchor="middle">${k}</text>${idx(false)}${idx(true)}</g>`;
}

function wizardFace() {
  const idx = (rot) =>
    `<g ${rot ? 'transform="rotate(180 50 70)"' : ""}><text class="idx gold" x="14.5" y="25" text-anchor="middle">W</text>${use("wz-star", 8, 30, 13, 'color="#ffd75e"')}</g>`;
  return `<rect class="cbg wiz" x="1.5" y="1.5" width="97" height="137" rx="9"/>
<rect class="cfr gold" x="6" y="6" width="88" height="128" rx="6"/>
${use("wz-star", 70, 24, 10, 'color="#ffe9a0" opacity=".85"')}${use("wz-star", 24, 100, 9, 'color="#ffe9a0" opacity=".7"')}${use("wz-star", 78, 96, 6, 'color="#ffe9a0" opacity=".6"')}${use("wz-star", 28, 30, 6, 'color="#ffe9a0" opacity=".6"')}
${use("wz-hatfig", 12, 28, 78)}
<text class="cap" x="50" y="122" text-anchor="middle">WIZARD</text>${idx(false)}${idx(true)}`;
}

function jesterFace() {
  const idx = (rot) =>
    `<g ${rot ? 'transform="rotate(180 50 70)"' : ""}><text class="idx jes" x="14.5" y="25" text-anchor="middle">J</text><circle cx="14.5" cy="36" r="4" fill="url(#wz-gold)" stroke="#7a4f08" stroke-width="1"/></g>`;
  return `<rect class="cbg jest" x="1.5" y="1.5" width="97" height="137" rx="9"/>
<rect class="cfr jes" x="6" y="6" width="88" height="128" rx="6"/>
${use("wz-capfig", 12, 28, 78)}
<text class="cap jes" x="50" y="122" text-anchor="middle">JESTER</text>${idx(false)}${idx(true)}`;
}

const BACK = `<rect x="1.5" y="1.5" width="97" height="137" rx="9" fill="#1b0c3d" stroke="#0b0420" stroke-width="2"/>
<rect x="6" y="6" width="88" height="128" rx="6" fill="url(#wz-backglow)" stroke="#ffd75e" stroke-opacity=".8" stroke-width="1.6"/>
<rect x="6" y="6" width="88" height="128" rx="6" fill="url(#wz-lattice)"/>
<circle cx="50" cy="70" r="24" fill="#1b0c3d" stroke="#ffd75e" stroke-width="2"/><circle cx="50" cy="70" r="19" fill="none" stroke="#ffd75e" stroke-opacity=".5" stroke-width="1"/>
${use("wz-star", 34, 54, 32, 'color="#ffd75e"')}${use("wz-star", 14, 14, 10, 'color="#ffd75e"')}${use("wz-star", 76, 116, 10, 'color="#ffd75e"')}${use("wz-star", 76, 14, 7, 'color="#ffd75e" opacity=".7"')}${use("wz-star", 17, 119, 7, 'color="#ffd75e" opacity=".7"')}`;

const FACES = new Map();
function faceMarkup(c) {
  if (!FACES.has(c)) FACES.set(c, isWizard(c) ? wizardFace() : isJester(c) ? jesterFace() : numberFace(c));
  return FACES.get(c);
}

const svg = (inner, cls) => `<svg class="${cls}" viewBox="0 0 100 140" aria-hidden="true">${inner}</svg>`;

// A face-up card. `title` is the accessible name.
export function cardEl(c, { title = "", cls = "", onclick = null } = {}) {
  const el = h("div", { class: `card face s${suitOf(c)}${isWizard(c) ? " wizard" : ""}${isJester(c) ? " jester" : ""} ${cls}`.trim(), "data-card": c, title, role: "img", "aria-label": title, onclick });
  el.innerHTML = svg(faceMarkup(c), "art");
  return el;
}

// A face-down card.
export function backEl(cls = "") {
  const el = h("div", { class: `card back ${cls}`.trim(), "aria-hidden": "true" });
  el.innerHTML = svg(BACK, "art");
  return el;
}

// The emblem of a colour as a small inline picture (status bar, trump chooser, rule book).
export function suitIcon(s, cls = "") {
  const el = h("span", { class: `suit-ico s${s} ${cls}`.trim(), "aria-hidden": "true" });
  el.innerHTML = `<svg viewBox="0 0 100 100"><use href="#wz-s${s}"/></svg>`;
  return el;
}
export function figure(id, cls = "") {
  const el = h("span", { class: `fig ${cls}`.trim(), "aria-hidden": "true" });
  el.innerHTML = `<svg viewBox="0 0 100 100"><use href="#${id}"/></svg>`;
  return el;
}
