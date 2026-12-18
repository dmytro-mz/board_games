// The cards, drawn as SVG: number cards with a colour of their own for every number, orange score modifiers, the three
// action cards (Freeze, Flip Three, Second Chance) and the back. All art is our own. Faces are built once per kind of
// card and cached; the gradients live in one hidden <svg>.

import { h } from "/static/shared/dom.js";
import { S } from "./state.js";

// Card ids run in the order of the kinds: 0, 1, 2 (×2), 3 (×3) … 12 (×12), +2 +4 +6 +8 +10 ×2, Freeze ×3, Flip Three ×3,
// Second Chance ×3. `S.config.counts` has how many of each kind there are.
let TYPE = null;
function types() {
  if (TYPE?.length) return TYPE;
  TYPE = [];
  S.config.counts.forEach((n, t) => {
    for (let i = 0; i < n; i++) TYPE.push(t);
  });
  return TYPE;
}
export const typeOf = (c) => types()[c];
export const isNumber = (c) => typeOf(c) < 13;
export const isPlus = (c) => typeOf(c) >= 13 && typeOf(c) <= 17;
export const isTimes = (c) => typeOf(c) === 18;
export const isModifier = (c) => typeOf(c) >= 13 && typeOf(c) <= 18;
export const isFreeze = (c) => typeOf(c) === 19;
export const isFlip3 = (c) => typeOf(c) === 20;
export const isChance = (c) => typeOf(c) === 21;
export const valueOf = (c) => (isNumber(c) ? typeOf(c) : isPlus(c) ? (typeOf(c) - 12) * 2 : 0);
export const cardName = (c) => S.config.labels[typeOf(c)] || "";
export const SEVEN = 7;

const DEFS = `
<svg id="f7-defs" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="f7-orange" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd569"/><stop offset="1" stop-color="#f39a1c"/></linearGradient>
    <linearGradient id="f7-ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bff0ff"/><stop offset="1" stop-color="#4aa8d8"/></linearGradient>
    <linearGradient id="f7-sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff08a"/><stop offset="1" stop-color="#f4bf12"/></linearGradient>
    <linearGradient id="f7-rose" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9b8a"/><stop offset="1" stop-color="#e2475a"/></linearGradient>
    <linearGradient id="f7-rainbow" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2475a"/><stop offset=".25" stop-color="#f4a31a"/><stop offset=".5" stop-color="#3cb35a"/><stop offset=".75" stop-color="#2b7be0"/><stop offset="1" stop-color="#8a45b8"/></linearGradient>
    <radialGradient id="f7-backglow" cx=".5" cy=".5" r=".65"><stop offset="0" stop-color="#1f7f93"/><stop offset="1" stop-color="#0a2f44"/></radialGradient>
    <pattern id="f7-dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="1.5" fill="#fff" fill-opacity=".14"/></pattern>
    <symbol id="f7-flake" viewBox="0 0 100 100"><g fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"><path id="f7-arm" d="M50 50V8M50 22L38 12M50 22L62 12"/><use href="#f7-arm" transform="rotate(60 50 50)"/><use href="#f7-arm" transform="rotate(120 50 50)"/><use href="#f7-arm" transform="rotate(180 50 50)"/><use href="#f7-arm" transform="rotate(240 50 50)"/><use href="#f7-arm" transform="rotate(300 50 50)"/></g></symbol>
    <symbol id="f7-heart" viewBox="0 0 100 100"><path d="M50 88C20 66 8 48 8 32C8 18 19 8 32 8C40 8 47 12 50 19C53 12 60 8 68 8C81 8 92 18 92 32C92 48 80 66 50 88Z" fill="currentColor"/></symbol>
  </defs>
</svg>`;

export function installDefs() {
  if (document.getElementById("f7-defs")) return;
  document.body.insertAdjacentHTML("afterbegin", DEFS);
}

// Corner index: the longer the text, the smaller, so it stays inside the frame (x 6 to 25). The rotated copy at the bottom
// occupies x 75-94, y 104-134: nothing else may reach into that box (plates and ribbons stop at x 74).
const corner = (txt, cls = "") => {
  const n = String(txt).length;
  return `<text class="idx ${cls}" x="15.5" y="${n > 2 ? 22 : 24}" font-size="${n > 2 ? 11 : n > 1 ? 15 : 19}" text-anchor="middle">${txt}</text>`;
};
const both = (inner) => `<g>${inner}</g><g transform="rotate(180 50 70)">${inner}</g>`;
const NAMES = ["ZERO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN", "ELEVEN", "TWELVE"];

function numberFace(v) {
  const rainbow = v === 0 ? ' fill="url(#f7-rainbow)"' : "";
  return `<rect class="cbg" x="1.5" y="1.5" width="97" height="137" rx="9"/>
<rect class="cfr" x="6" y="6" width="88" height="128" rx="6"/>
<path class="wing" d="M6 52Q22 70 6 88Z"/><path class="wing" d="M94 52Q78 70 94 88Z"/>
<text class="num${v > 9 ? " two" : ""}" x="50" y="${v > 9 ? 90 : 96}" text-anchor="middle"${rainbow}>${v}</text>
<rect class="plate" x="26" y="108" width="48" height="14" rx="3"/><text class="pname" x="50" y="118.5" text-anchor="middle">${NAMES[v]}</text>
${both(corner(v) + '<circle class="pip" cx="15.5" cy="33" r="3.2"/>')}`;
}

function plusFace(amount, times) {
  const big = times ? "×2" : `+${amount}`;
  return `<rect class="cbg mod" x="1.5" y="1.5" width="97" height="137" rx="9"/>
<rect class="cfr light" x="6" y="6" width="88" height="128" rx="6"/>
<path d="M28 118H72M28 22H72" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-dasharray="2 5"/>
<text class="modnum" x="50" y="88" text-anchor="middle">${big}</text>
<text class="cap" x="50" y="${times ? 112 : 108}" text-anchor="middle">${times ? "NUMBERS" : "POINTS"}</text>
${both(corner(big, "light"))}`;
}

function freezeFace() {
  return `<rect class="cbg ice" x="1.5" y="1.5" width="97" height="137" rx="9"/>
<rect class="cfr light" x="6" y="6" width="88" height="128" rx="6"/>
<rect x="6" y="6" width="88" height="128" rx="6" fill="url(#f7-dots)"/>
<use href="#f7-flake" x="14" y="26" width="72" height="72" color="#fff"/>
<rect class="ribbon" x="26" y="104" width="48" height="16" rx="3"/><text class="rtext" x="50" y="116" text-anchor="middle">FREEZE</text>
${both('<use href="#f7-flake" x="8" y="10" width="15" height="15" color="#fff"/>')}`;
}

function flip3Face() {
  return `<rect class="cbg sun" x="1.5" y="1.5" width="97" height="137" rx="9"/>
<rect class="cfr light" x="6" y="6" width="88" height="128" rx="6"/>
<g stroke="#8a6500" stroke-width="2" stroke-linejoin="round">
  <rect x="22" y="30" width="34" height="48" rx="5" fill="#fff6dc" transform="rotate(-14 39 54)"/>
  <rect x="52" y="30" width="34" height="48" rx="5" fill="#fff6dc" transform="rotate(14 69 54)"/>
  <rect x="37" y="24" width="34" height="48" rx="5" fill="#fffdf2"/>
</g>
<text class="three" x="54" y="62" text-anchor="middle">3</text>
<rect class="ribbon sunr" x="26" y="100" width="48" height="22" rx="3"/><text class="rtext" x="50" y="109.5" text-anchor="middle">FLIP</text><text class="rtext" x="50" y="118.5" text-anchor="middle">THREE</text>
${both(corner(3, "light"))}`;
}

function chanceFace() {
  return `<rect class="cbg rose" x="1.5" y="1.5" width="97" height="137" rx="9"/>
<rect class="cfr light" x="6" y="6" width="88" height="128" rx="6"/>
<rect x="6" y="6" width="88" height="128" rx="6" fill="url(#f7-dots)"/>
<use href="#f7-heart" x="22" y="24" width="56" height="56" color="#fff"/>
<use href="#f7-heart" x="34" y="36" width="32" height="32" color="#e2475a"/>
<path d="M58 80C70 80 78 72 78 62" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
<rect class="ribbon rosr" x="26" y="100" width="48" height="22" rx="3"/><text class="rtext" x="50" y="109.5" text-anchor="middle">SECOND</text><text class="rtext" x="50" y="118.5" text-anchor="middle">CHANCE</text>
${both('<use href="#f7-heart" x="9" y="11" width="13" height="13" color="#fff"/>')}`;
}

const BACK = `<rect x="1.5" y="1.5" width="97" height="137" rx="9" fill="#0a2f44" stroke="#04161f" stroke-width="2"/>
<rect x="6" y="6" width="88" height="128" rx="6" fill="url(#f7-backglow)" stroke="#f4bf12" stroke-opacity=".85" stroke-width="1.6"/>
<rect x="6" y="6" width="88" height="128" rx="6" fill="url(#f7-dots)"/>
<circle cx="50" cy="70" r="30" fill="#0a2f44" stroke="#f4bf12" stroke-width="2"/>
<text x="50" y="87" text-anchor="middle" class="bignum">7</text>
<path d="M18 20H34M66 120H82" stroke="#f4bf12" stroke-width="3" stroke-linecap="round"/>`;

const FACES = new Map();
function faceMarkup(c) {
  const t = typeOf(c);
  if (!FACES.has(t)) {
    FACES.set(t, t < 13 ? numberFace(t) : t < 18 ? plusFace((t - 12) * 2, false) : t === 18 ? plusFace(2, true) : t === 19 ? freezeFace() : t === 20 ? flip3Face() : chanceFace());
  }
  return FACES.get(t);
}

const svg = (inner, cls) => `<svg class="${cls}" viewBox="0 0 100 140" aria-hidden="true">${inner}</svg>`;

// A face-up card. `title` is the accessible name.
export function cardEl(c, { title = cardName(c), cls = "", onclick = null } = {}) {
  const t = typeOf(c);
  const kind = t < 13 ? `number n${t}` : t < 19 ? "modifier" : t === 19 ? "freeze" : t === 20 ? "flip3" : "chance";
  const el = h("div", { class: `card face ${kind} ${cls}`.trim(), "data-card": c, "data-type": t, title, role: "img", "aria-label": title, onclick });
  el.innerHTML = svg(faceMarkup(c), "art");
  return el;
}

// A face-down card.
export function backEl(cls = "") {
  const el = h("div", { class: `card back ${cls}`.trim(), "aria-hidden": "true" });
  el.innerHTML = svg(BACK, "art");
  return el;
}

// An icon for a kind of card (status bar, buttons, rule book).
export function glyph(id, cls = "") {
  const el = h("span", { class: `glyph ${cls}`.trim(), "aria-hidden": "true" });
  el.innerHTML = `<svg viewBox="0 0 100 100"><use href="#${id}"/></svg>`;
  return el;
}
