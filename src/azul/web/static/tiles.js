// The five Azul tiles, drawn as SVG symbols (one sprite in the page, every tile is a <use> of it) and the
// first-player marker. The look follows the printed tiles: a glossy square with a rounded edge and some thickness.
//   0 blue      plain cobalt blue
//   1 yellow    amber with a red filigree flower and scrolls
//   2 red       plain tomato red
//   3 black     black with turquoise rosettes joined by little flowers
//   4 white     a turquoise frame round a white square with an eight-pointed turquoise star
// All art here is our own drawing.

import { h } from "/static/shared/dom.js";

export const COLOR_NAMES = ["blue", "yellow", "red", "black", "white"];
const TEAL = "#4fbcc6";
const RED = "#e0352b";

// The body of a tile: its side (thickness), its face and a glossy sheen. `face` and `side` are colours.
const body = (face, side, extra = "") => `
  <rect x="3" y="7" width="94" height="90" rx="16" fill="${side}"/>
  <rect x="3" y="3" width="94" height="90" rx="16" fill="${face}"/>${extra}
  <rect x="3" y="3" width="94" height="90" rx="16" fill="url(#az-sheen)"/>
  <rect x="4.6" y="4.6" width="90.8" height="86.8" rx="14.6" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="1.5"/>`;

// ------------------------------------------------------------------ white: the star
function star(cx, cy, len, wide) {
  // Eight kites round the centre; each is cut in two along its axis, one half teal, one half pale (a pinwheel).
  let out = "";
  for (let i = 0; i < 8; i++) {
    const a = i * 45;
    const l = i % 2 ? len * 0.93 : len;
    out += `<g transform="translate(${cx} ${cy}) rotate(${a})">
      <path d="M0 0 L${wide} ${-l * 0.46} L0 ${-l} Z" fill="${TEAL}"/>
      <path d="M0 0 L${-wide} ${-l * 0.46} L0 ${-l} Z" fill="#a5dde2"/>
    </g>`;
  }
  return `${out}<circle cx="${cx}" cy="${cy}" r="${wide * 0.55}" fill="#e9f7f8"/><circle cx="${cx}" cy="${cy}" r="${wide * 0.3}" fill="${TEAL}"/>`;
}

// ------------------------------------------------------------------ black: rosettes
function rosette(cx, cy, r) {
  // A scalloped ring round a flower: eight petals, a ring, a heart.
  let scallops = "";
  let heart = "";
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    scallops += `<circle cx="${(cx + Math.cos(a) * r * 0.86).toFixed(2)}" cy="${(cy + Math.sin(a) * r * 0.86).toFixed(2)}" r="${(r * 0.2).toFixed(2)}"/>`;
    heart += `<ellipse cx="${cx}" cy="${cy - r * 0.43}" rx="${r * 0.11}" ry="${r * 0.2}" transform="rotate(${i * 45} ${cx} ${cy})"/>`;
  }
  return `<circle cx="${cx}" cy="${cy}" r="${r * 0.86}" fill="none" stroke="${TEAL}" stroke-width="1.7"/>
    <g fill="${TEAL}">${scallops}${heart}<circle cx="${cx}" cy="${cy}" r="${r * 0.15}"/></g>`;
}

// A bone between two rosettes: a bar with a knob at each end.
const bone = (cx, cy, vertical) => `<g transform="translate(${cx} ${cy})${vertical ? " rotate(90)" : ""}" fill="${TEAL}">
    <rect x="-4.5" y="-1.2" width="9" height="2.4"/><circle cx="-4.8" r="2.1"/><circle cx="4.8" r="2.1"/></g>`;

// A small four-lobed flower between rosettes.
const bud = (cx, cy, k = 1) => `<g transform="translate(${cx} ${cy}) scale(${k})" fill="${TEAL}">
    <path d="M0 -7 C2.4 -3 2.4 -3 0 0 C-2.4 -3 -2.4 -3 0 -7Z"/><path d="M0 7 C2.4 3 2.4 3 0 0 C-2.4 3 -2.4 3 0 7Z"/>
    <path d="M-7 0 C-3 2.4 -3 2.4 0 0 C-3 -2.4 -3 -2.4 -7 0Z"/><path d="M7 0 C3 2.4 3 2.4 0 0 C3 -2.4 3 -2.4 7 0Z"/>
    <circle r="1.9"/></g>`;

const BLACK = `${rosette(27, 27, 17.5)}${rosette(73, 27, 17.5)}${rosette(27, 73, 17.5)}${rosette(73, 73, 17.5)}
  ${bone(50, 27, false)}${bone(50, 73, false)}${bone(27, 50, true)}${bone(73, 50, true)}${bud(50, 50, 1.7)}
  <g fill="${TEAL}"><circle cx="11" cy="11" r="1.7"/><circle cx="89" cy="11" r="1.7"/><circle cx="11" cy="85" r="1.7"/><circle cx="89" cy="85" r="1.7"/></g>`;

// ------------------------------------------------------------------ yellow: the filigree
// One quarter (top left), mirrored three times: flower petals, two scrolls and a leaf.
const QUARTER = `
  <path d="M49 49 C44 46 43.5 39 49 31 Z"/>
  <path d="M49 49 C46 44 39 43.5 31 49 Z"/>
  <path d="M42 42 C37.5 37.5 36 32 31 30.5 C25 29 20.5 34 24 38.5 C27 42 32 39.5 30 36" fill="none" stroke="${RED}" stroke-width="3.1" stroke-linecap="round"/>
  <path d="M49.5 29 C47 22 41 21 38 15.5 C35.4 11 29 12 28.6 17 C28.3 21 33 22 33.6 18.4" fill="none" stroke="${RED}" stroke-width="3" stroke-linecap="round"/>
  <path d="M29 49.5 C22 47 21 41 15.5 38 C11 35.4 12 29 17 28.6 C21 28.3 22 33 18.4 33.6" fill="none" stroke="${RED}" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="20" cy="20" rx="8.2" ry="2.9" transform="rotate(-45 20 20)"/>
  <ellipse cx="38" cy="22" rx="4.2" ry="1.9" transform="rotate(-62 38 22)"/>
  <ellipse cx="22" cy="38" rx="4.2" ry="1.9" transform="rotate(-28 22 38)"/>
  <circle cx="10" cy="10" r="2.6"/><circle cx="49.5" cy="9.5" r="2.4"/><circle cx="9.5" cy="49.5" r="2.4"/>
  <circle cx="34.5" cy="34.5" r="1.9"/>
  <path d="M49.5 18 C46 14 44 11 40 10" fill="none" stroke="${RED}" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M18 49.5 C14 46 11 44 10 40" fill="none" stroke="${RED}" stroke-width="2.4" stroke-linecap="round"/>
  <ellipse cx="44" cy="11" rx="3.4" ry="1.6" transform="rotate(-20 44 11)"/>
  <ellipse cx="11" cy="44" rx="3.4" ry="1.6" transform="rotate(-70 11 44)"/>
  <ellipse cx="31" cy="44" rx="3.6" ry="1.6" transform="rotate(-35 31 44)"/>
  <ellipse cx="44" cy="31" rx="3.6" ry="1.6" transform="rotate(-55 44 31)"/>`;
const YELLOW = `<g fill="${RED}">
    <g id="az-q">${QUARTER}</g>
    <use href="#az-q" transform="translate(100 0) scale(-1 1)"/>
    <use href="#az-q" transform="translate(0 100) scale(1 -1)"/>
    <use href="#az-q" transform="translate(100 100) scale(-1 -1)"/>
    <circle cx="50" cy="50" r="3.4" fill="#f4a91c"/>
  </g>`;

// ------------------------------------------------------------------ the first-player marker
const MARKER = `
  <rect x="3" y="7" width="94" height="90" rx="46" fill="#b88a2e"/>
  <rect x="3" y="3" width="94" height="90" rx="46" fill="#f7ecd0"/>
  <rect x="3" y="3" width="94" height="90" rx="46" fill="url(#az-sheen)"/>
  <circle cx="50" cy="48" r="38" fill="none" stroke="#c99a35" stroke-width="3"/>
  <circle cx="50" cy="48" r="32" fill="none" stroke="#2c7fb8" stroke-width="2" stroke-dasharray="1 5.2" stroke-linecap="round"/>
  <path d="M41 36 L53 28 L53 68 L62 68 L62 74 L38 74 L38 68 L47 68 L47 37 L41 41 Z" fill="#1f5f93" transform="translate(0 -4)"/>`;

const SPRITE = `<svg id="az-sprite" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
  <linearGradient id="az-sheen" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".45" stop-color="#fff" stop-opacity=".06"/>
    <stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/>
  </linearGradient>
  <clipPath id="az-face"><rect x="3" y="3" width="94" height="90" rx="16"/></clipPath>
  <symbol id="azt0" viewBox="0 0 100 100">${body("#1b75ae", "#0d4d7a")}</symbol>
  <symbol id="azt1" viewBox="0 0 100 100">${body("#f5ab1b", "#b9760b")}<g clip-path="url(#az-face)">${YELLOW}</g>
    <rect x="3" y="3" width="94" height="90" rx="16" fill="url(#az-sheen)"/></symbol>
  <symbol id="azt2" viewBox="0 0 100 100">${body("#e24a3b", "#a1281f")}</symbol>
  <symbol id="azt3" viewBox="0 0 100 100">${body("#15191c", "#000")}<g clip-path="url(#az-face)">${BLACK}</g>
    <rect x="3" y="3" width="94" height="90" rx="16" fill="url(#az-sheen)"/></symbol>
  <symbol id="azt4" viewBox="0 0 100 100">${body("#4fbcc6", "#2a8892", `<rect x="12" y="12" width="76" height="72" rx="7" fill="#f1fafa"/><rect x="12" y="12" width="76" height="72" rx="7" fill="none" stroke="#2d99a4" stroke-opacity=".5" stroke-width="1.2"/>`)}
    <g>${star(50, 48, 37, 7.6)}</g><rect x="3" y="3" width="94" height="90" rx="16" fill="url(#az-sheen)"/></symbol>
  <symbol id="azmark" viewBox="0 0 100 100">${MARKER}</symbol>
</defs></svg>`;

export function installSprite() {
  if (document.getElementById("az-sprite")) return;
  document.body.insertAdjacentHTML("afterbegin", SPRITE);
}

const NS = "http://www.w3.org/2000/svg";

// A tile of colour `color` (0..4), or the first-player marker (`FIRST`, 5).
export function tile(color, cls = "") {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", `tile tc${color}${cls ? ` ${cls}` : ""}`);
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(NS, "use");
  use.setAttribute("href", color === 5 ? "#azmark" : `#azt${color}`);
  svg.append(use);
  return svg;
}

export const tileBox = (color, cls = "") => h("span", { class: `tilebox ${cls}` }, tile(color));

// The cloth bag the tiles come out of.
export function pouch() {
  const wrap = document.createElement("span");
  wrap.className = "pouch";
  wrap.innerHTML = `<svg viewBox="0 0 60 64" aria-hidden="true">
    <path d="M18 14 C22 8 38 8 42 14 L45 22 C58 34 56 58 30 59 C4 58 2 34 15 22 Z" fill="#d9c7a0" stroke="#8b7440" stroke-width="2"/>
    <path d="M17 21 C25 25 35 25 43 21" fill="none" stroke="#8b7440" stroke-width="2"/>
    <path d="M20 14 C24 18 36 18 40 14" fill="#bfa974" stroke="#8b7440" stroke-width="1.6"/>
    <g fill="none" stroke="#2c7fb8" stroke-width="1.6" stroke-linecap="round"><path d="M30 33 L30 49"/><path d="M22 41 L38 41"/><path d="M24 35 L36 47"/><path d="M36 35 L24 47"/></g></svg>`;
  return wrap;
}
