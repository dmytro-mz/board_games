// The sprite: five gems and the gold joker, drawn as vector symbols (original art), plus the chips made of them.
// Every gem and token in the client is a `<use>` of one of these symbols, so they cost no requests and stay sharp.

import { s } from "/static/shared/dom.js";
import { S } from "./state.js";

export const GEM_COLORS = ["#eef3fa", "#2f73d4", "#27a064", "#d83a3c", "#363642", "#f2bd2e"];
const DARK = ["#9cabc0", "#173f8e", "#0f6a42", "#8f1d27", "#0e0e14", "#a8700f"];
const LIGHT = ["#ffffff", "#7fb0ff", "#7be0a6", "#ff8f8a", "#7b7b8d", "#ffe58a"];

const NS = "http://www.w3.org/2000/svg";
let installed = false;

function grad(id, c) {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${LIGHT[c]}"/><stop offset="0.5" stop-color="${GEM_COLORS[c]}"/><stop offset="1" stop-color="${DARK[c]}"/></linearGradient>`;
}

// The five gem shapes are different silhouettes on purpose: a diamond, an oval, a step-cut rectangle, a round brilliant,
// a rounded onyx cabochon, so colours are never the only way to tell them apart.
const GEM_SHAPES = [
  // diamond: kite with a girdle and crown facets
  (g) => `<path d="M12 1.6 21.4 8.6 12 22.4 2.6 8.6Z" fill="url(#${g})" stroke="${DARK[0]}" stroke-width="0.9" stroke-linejoin="round"/><path d="M2.6 8.6h18.8M8.2 8.6 12 1.6l3.8 7M8.2 8.6 12 22.4l3.8-13.8" fill="none" stroke="${DARK[0]}" stroke-width="0.7" stroke-linejoin="round" opacity="0.8"/><path d="M12 1.6 8.2 8.6h7.6Z" fill="#fff" opacity="0.55"/>`,
  // sapphire: oval with a table and radiating facets
  (g) => `<ellipse cx="12" cy="12" rx="9.4" ry="10.6" fill="url(#${g})" stroke="${DARK[1]}" stroke-width="0.9"/><ellipse cx="12" cy="12" rx="4.6" ry="5.4" fill="none" stroke="#cfe2ff" stroke-width="0.8" opacity="0.8"/><path d="M12 1.4v5.2M12 17.4v5.2M2.6 12h4.8M16.6 12h4.8M5.4 4.8l3.4 3.6M18.6 4.8l-3.4 3.6M5.4 19.2l3.4-3.6M18.6 19.2l-3.4-3.6" stroke="#cfe2ff" stroke-width="0.6" opacity="0.65"/><path d="M7 6.2q2.4-3 6-3.2" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity="0.6"/>`,
  // emerald: rectangle with cut corners and a step-cut table
  (g) => `<path d="M7 1.8h10l5 5v10.4l-5 5H7l-5-5V6.8Z" fill="url(#${g})" stroke="${DARK[2]}" stroke-width="0.9" stroke-linejoin="round"/><path d="M8.6 5.4h6.8l3 3v7l-3 3H8.6l-3-3v-7Z" fill="none" stroke="#c9f5dc" stroke-width="0.8" opacity="0.85"/><path d="M10 8.8h4l1.4 1.4v3.6L14 15.2h-4l-1.4-1.4v-3.6Z" fill="#c9f5dc" opacity="0.35"/><path d="M4.2 7.4 8 3.6" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity="0.6"/>`,
  // ruby: round brilliant with a star of facets
  (g) => `<path d="M12 1.6 19.6 4.4 22.4 12l-2.8 7.6L12 22.4l-7.6-2.8L1.6 12l2.8-7.6Z" fill="url(#${g})" stroke="${DARK[3]}" stroke-width="0.9" stroke-linejoin="round"/><path d="M12 1.6 8.2 7.8 1.6 12M12 1.6l3.8 6.2L22.4 12M12 22.4l-3.8-6.2L1.6 12M12 22.4l3.8-6.2L22.4 12" fill="none" stroke="#ffd0cc" stroke-width="0.7" opacity="0.7"/><path d="M8.2 7.8h7.6l2.4 4.2-2.4 4.2H8.2L5.8 12Z" fill="#ffb9b3" opacity="0.4"/>`,
  // onyx: a rounded square cabochon, glossy and dark
  (g) => `<rect x="2.4" y="2.4" width="19.2" height="19.2" rx="6.4" fill="url(#${g})" stroke="${DARK[4]}" stroke-width="0.9"/><rect x="5.6" y="5.6" width="12.8" height="12.8" rx="4.2" fill="none" stroke="#8b8b9c" stroke-width="0.7" opacity="0.7"/><path d="M6 8.6q.6-3 3.6-3.6" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity="0.5"/>`,
  // gold: a joker coin with a four-pointed star
  (g) => `<circle cx="12" cy="12" r="10" fill="url(#${g})" stroke="${DARK[5]}" stroke-width="0.9"/><circle cx="12" cy="12" r="7.4" fill="none" stroke="#fff3c0" stroke-width="0.8" opacity="0.8"/><path d="M12 4.6l1.9 5.5 5.5 1.9-5.5 1.9L12 19.4l-1.9-5.5L4.6 12l5.5-1.9Z" fill="#fff3c0" stroke="${DARK[5]}" stroke-width="0.6" stroke-linejoin="round"/>`,
];

export function installSprite() {
  if (installed) return;
  installed = true;
  let defs = "";
  for (let c = 0; c < 6; c++) {
    defs += grad(`gm${c}`, c);
    defs += `<symbol id="gem${c}" viewBox="0 0 24 24" overflow="visible">${GEM_SHAPES[c](`gm${c}`)}</symbol>`;
    // a chip: a rim with notches, a coloured face and the gem on it
    defs += `<symbol id="chip${c}" viewBox="0 0 48 48" overflow="visible"><circle cx="24" cy="26" r="21" fill="#000" opacity="0.28"/><circle cx="24" cy="24" r="22" fill="${DARK[c]}"/><circle cx="24" cy="24" r="21" fill="url(#gm${c})"/><circle cx="24" cy="24" r="21" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.2"/><g stroke="${c === 0 ? "#8493aa" : "rgba(255,255,255,0.7)"}" stroke-width="3.4" stroke-linecap="butt" opacity="0.9"><path d="M24 2.4v4.4M24 41.2v4.4M2.4 24h4.4M41.2 24h4.4M8.7 8.7l3.1 3.1M36.2 36.2l3.1 3.1M8.7 39.3l3.1-3.1M36.2 11.8l3.1-3.1"/></g><circle cx="24" cy="24" r="14.4" fill="${c === 4 ? "#22222c" : "rgba(0,0,0,0.12)"}" stroke="rgba(255,255,255,0.45)" stroke-width="1"/><use href="#gem${c}" x="13" y="13" width="22" height="22"/></symbol>`;
  }
  defs += `<symbol id="crown" viewBox="0 0 24 24"><path d="M3 18 2 7l5.2 4.4L12 4l4.8 7.4L22 7l-1 11Z" fill="#f2bd2e" stroke="#a8700f" stroke-width="1" stroke-linejoin="round"/><rect x="3" y="18" width="18" height="2.6" rx="1" fill="#d99b1e" stroke="#a8700f" stroke-width="0.8"/></symbol>`;
  const svg = document.createElementNS(NS, "svg");
  svg.id = "sprite";
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  svg.innerHTML = `<defs>${defs}</defs>`;
  document.body.prepend(svg);
}

export const gemName = (c) => (c === 5 ? "gold" : S.config.gem_names?.[c] || "");

// A gem (0-4) or the gold joker (5) as a small icon.
export function gem(c, cls = "gem") {
  return s("svg", { class: cls, viewBox: "0 0 24 24", "aria-label": gemName(c) }, s("use", { href: `#gem${c}` }));
}

// A token: the chip with its gem.
export function chip(c, cls = "tk") {
  return s("svg", { class: cls, viewBox: "0 0 48 48", "aria-label": gemName(c) }, s("use", { href: `#chip${c}` }));
}
