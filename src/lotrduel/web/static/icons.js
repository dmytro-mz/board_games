// Icons: skills, races, chaining symbols, region banners, pieces. All original SVG, drawn on a 32 x 32 grid and kept as
// <symbol>s in one hidden <svg> (installArt in art.js), so a card or a pawn is only a <use>.

const GOLD = "#e0b85a";
const GOLD_D = "#8a6420";
const CREAM = "#f6ecd2";

// Shared gradients (the icon style: dark outline, 2 tone, a soft top light). Page-unique ids, defined once.
const GRADS = `<linearGradient id="g-rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe596"/><stop offset="1" stop-color="#a06c18"/></linearGradient><linearGradient id="g-coin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#d89a22"/></linearGradient><linearGradient id="g-stand" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#aeb8c6"/></linearGradient><linearGradient id="g-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef3f8"/><stop offset="1" stop-color="#8d9db0"/></linearGradient>`;

// A round medallion in the colour of a Skill, as on the cards: dark outline, gold rim, face, soft gloss.
const medal = (fill, edge, inner) =>
  `<circle cx="16" cy="16" r="15" fill="#1b110a"/><circle cx="16" cy="16" r="14" fill="url(#g-rim)"/><circle cx="16" cy="16" r="11.8" fill="${fill}" stroke="rgba(0,0,0,.45)" stroke-width="1"/><g stroke="rgba(0,0,0,.4)" stroke-width=".9" stroke-linejoin="round" paint-order="stroke">${inner}</g><path d="M5.8 13.4a10.4 10.4 0 0 1 20.4 0c-6 3-14.4 3-20.4 0z" fill="#fff" opacity=".17"/>`;

const SKILL = {
  // Ruse: a half-white, half-dark mask
  ruse: medal(
    "#171a33",
    GOLD,
    `<path d="M16 7.5c-4.6 0-7.6 3-7.6 7.8 0 5.2 3.2 8.6 7.6 9.2z" fill="#171a33" stroke="${CREAM}" stroke-width="1.2"/><path d="M16 7.5c4.6 0 7.6 3 7.6 7.8 0 5.2-3.2 8.6-7.6 9.2z" fill="${CREAM}"/><path d="M11.2 14.2q1.7-1.1 3 .2M17.6 14.4q1.5-1.3 3.2-.2" stroke="#171a33" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M12 19.4q4 2.6 8 0" stroke="#171a33" stroke-width="1.2" fill="none" stroke-linecap="round"/>`,
  ),
  // Strength: a raised fist
  strength: medal(
    "#2d79b8",
    GOLD,
    `<g stroke="#1d4f80" stroke-width=".9" stroke-linejoin="round"><rect x="11.2" y="19.6" width="9.8" height="5.2" rx="1.3" fill="#e4d6b0"/><rect x="7.6" y="7.6" width="3.8" height="6.4" rx="1.9" fill="${CREAM}"/><rect x="11.5" y="6.8" width="3.8" height="7.2" rx="1.9" fill="${CREAM}"/><rect x="15.4" y="7" width="3.8" height="7" rx="1.9" fill="${CREAM}"/><rect x="19.3" y="8.4" width="3.7" height="5.8" rx="1.85" fill="${CREAM}"/><rect x="7.6" y="13.2" width="3.8" height="5.6" rx="1.9" fill="#f3e6c4"/><rect x="11.5" y="13.2" width="3.8" height="5.6" rx="1.9" fill="#f3e6c4"/><rect x="15.4" y="13.2" width="3.8" height="5.6" rx="1.9" fill="#f3e6c4"/><rect x="19.3" y="13.2" width="3.7" height="5.2" rx="1.85" fill="#f3e6c4"/><path d="M6.2 18.6c0-1.6 1-2.7 2.5-2.7h10.4c1.7 0 2.8 1 2.8 2.5s-1.1 2.6-2.8 2.6H8.8c-1.5 0-2.6-1-2.6-2.4z" fill="#fffaf0"/></g><path d="M9.2 10.4v1.6M13.2 9.8v2M17.2 10v1.8" stroke="#1d4f80" stroke-width=".7" stroke-linecap="round" opacity=".45" fill="none"/>`,
  ),
  // Courage: a heart with a flame
  courage: medal(
    "#d8512e",
    GOLD,
    `<path d="M16 24.2c-5.6-3.6-8-6.7-8-10 0-2.5 1.9-4.2 4-4.2 1.7 0 3.2 1 4 2.6.8-1.6 2.3-2.6 4-2.6 2.1 0 4 1.7 4 4.2 0 3.3-2.4 6.4-8 10z" fill="${CREAM}"/><path d="M16 22c-2.4-1.8-3.3-3.2-3.3-4.4 0-1.5 1-2.1 2-2.6-.1 1 .6 1.5 1 1.8.2-1.2.9-2.2 1.9-2.8.1 1.5 1.9 2.6 1.9 4.3 0 1.4-1 2.8-3.5 3.7z" fill="#d8512e"/>`,
  ),
  // Knowledge: an open book
  knowledge: medal(
    "#2f8a4d",
    GOLD,
    `<path d="M7.6 11.2c3-1.3 6-1.1 8.4.7 2.4-1.8 5.4-2 8.4-.7v11c-3-1.2-6-1-8.4.8-2.4-1.8-5.4-2-8.4-.8z" fill="${CREAM}"/><path d="M16 11.9v11" stroke="#2f8a4d" stroke-width="1"/><path d="M9.6 14.4q3-.9 5 .3M9.6 17.2q3-.9 5 .3M17.4 14.7q2-1.2 5-.3M17.4 17.5q2-1.2 5-.3" stroke="#2f8a4d" stroke-width=".8" fill="none" stroke-linecap="round"/>`,
  ),
  // Leadership: a crown
  leadership: medal(
    "#7c3b93",
    GOLD,
    `<path d="M8.4 21.8l-1-9.4 4.6 3.5 4-6.1 4 6.1 4.6-3.5-1 9.4z" fill="${CREAM}"/><rect x="8.6" y="22.2" width="14.8" height="2.2" rx=".8" fill="${CREAM}"/><circle cx="16" cy="8.9" r="1.3" fill="${CREAM}"/><circle cx="7.6" cy="12" r="1.2" fill="${CREAM}"/><circle cx="24.4" cy="12" r="1.2" fill="${CREAM}"/>`,
  ),
};

// Races, as on the green cards: a simple pale emblem (the same marks sit on the Alliance tokens' shields).
const RACE = {
  // Elves: the phial of Galadriel
  elves: `<g stroke="#4a3418" stroke-width="1.6" stroke-linejoin="round"><path d="M4.6 27.4C2.8 14.4 11 4.6 27.6 4.2c.6 14.8-7.6 24.2-23 23.2z" fill="#f6ecd2"/></g><path d="M6.6 25.4C12.6 18 18.4 11.8 25 6.6" stroke="#8a6c3c" stroke-width="1.7" stroke-linecap="round" fill="none"/><path d="M11.4 20.6c-.2-3 .8-5.4 2.6-7.4M15.4 16.6c.2-2.6 1.4-4.6 3.4-6M12.6 21.6c2.6.2 4.8-.6 6.8-2.4M17 17.4c2.2.2 4-.4 5.6-1.8" stroke="#8a6c3c" stroke-width="1.2" stroke-linecap="round" fill="none"/><path d="M8.4 4.6l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="#f6ecd2" stroke="#4a3418" stroke-width="1" stroke-linejoin="round"/>`,
  // Ents: an old tree
  ents: `<g stroke="#4a3418" stroke-width="1.6" stroke-linejoin="round"><path d="M10.8 15.4h10.4l1.6 4.4 2.2 7.6H7z" fill="#c0883e"/><path d="M16 2.6c3.2 0 5.2 1.8 5.8 4 3 .2 5 2.4 5 5.4 0 3-2.2 5.2-5 5.4H10.2c-2.8-.2-5-2.4-5-5.4 0-3 2-5.2 5-5.4.6-2.2 2.6-4 5.8-4z" fill="#f6ecd2"/></g><circle cx="13" cy="21" r="1.5" fill="#3a2410"/><circle cx="19" cy="21" r="1.5" fill="#3a2410"/><path d="M13.4 24.8h5.2" stroke="#3a2410" stroke-width="1.5" stroke-linecap="round"/><path d="M10.6 8.6a2.6 2.6 0 0 1 3-1.4M20 9.4a2.4 2.4 0 0 1 2.2 1.6" stroke="#8a6c3c" stroke-width="1.3" stroke-linecap="round" fill="none"/>`,
  // Hobbits: the round door
  hobbits: `<g stroke="#4a3418" stroke-width="1.6" stroke-linejoin="round"><path d="M3.2 4.6c-.6-1.4.6-2.4 2-2C12 4 19 11 21.6 18.6l-3.4 1.6C15.6 14.4 9.6 8 3.2 4.6z" fill="#f6ecd2"/><path d="M17.6 18.4c0-3 2.4-4.4 5.2-4.2 3.8.4 6 3 5.8 7-.2 4.2-3.4 6.8-7 6.4-3.2-.4-4.2-5-4-9.2z" fill="#f6ecd2"/></g><ellipse cx="23.2" cy="16.2" rx="3.6" ry="1.9" fill="#4a3418" transform="rotate(8 23.2 16.2)"/><path d="M5.6 4.2C11 6 16.4 11 19 17" stroke="#8a6c3c" stroke-width="1" fill="none" stroke-linecap="round" opacity=".7"/><path d="M22.4 12.2c-2.2-1.6 2-3.2-.2-5.4" stroke="#b9c4d2" stroke-width="1.5" stroke-linecap="round" fill="none"/>`,
  // Humans: the horn of Gondor
  humans: `<g fill="#4a3418"><circle cx="7.60" cy="10.40" r="6.75"/><circle cx="7.58" cy="13.61" r="6.27"/><circle cx="7.95" cy="16.40" r="5.92"/><circle cx="8.65" cy="18.77" r="5.60"/><circle cx="9.65" cy="20.70" r="5.30"/><circle cx="10.89" cy="22.20" r="5.01"/><circle cx="12.32" cy="23.25" r="4.74"/><circle cx="13.91" cy="23.84" r="4.48"/><circle cx="15.60" cy="23.98" r="4.22"/><circle cx="17.35" cy="23.64" r="3.97"/><circle cx="19.10" cy="22.82" r="3.73"/><circle cx="20.82" cy="21.51" r="3.49"/><circle cx="22.45" cy="19.71" r="3.25"/><circle cx="23.95" cy="17.41" r="3.02"/><circle cx="25.28" cy="14.59" r="2.80"/><circle cx="26.37" cy="11.26" r="2.57"/><circle cx="27.20" cy="7.40" r="2.35"/></g><g fill="#f6ecd2"><circle cx="7.60" cy="10.40" r="5.90"/><circle cx="7.58" cy="13.61" r="5.42"/><circle cx="7.95" cy="16.40" r="5.07"/><circle cx="8.65" cy="18.77" r="4.75"/><circle cx="9.65" cy="20.70" r="4.45"/><circle cx="10.89" cy="22.20" r="4.16"/><circle cx="12.32" cy="23.25" r="3.89"/><circle cx="13.91" cy="23.84" r="3.63"/><circle cx="15.60" cy="23.98" r="3.37"/><circle cx="17.35" cy="23.64" r="3.12"/><circle cx="19.10" cy="22.82" r="2.88"/><circle cx="20.82" cy="21.51" r="2.64"/><circle cx="22.45" cy="19.71" r="2.40"/><circle cx="23.95" cy="17.41" r="2.17"/><circle cx="25.28" cy="14.59" r="1.95"/><circle cx="26.37" cy="11.26" r="1.72"/><circle cx="27.20" cy="7.40" r="1.50"/></g><ellipse cx="7.6" cy="9.2" rx="6.4" ry="2.9" fill="#f6ecd2" stroke="#4a3418" stroke-width="1.5"/><ellipse cx="7.6" cy="9.5" rx="4.7" ry="1.8" fill="#6a4a22"/><path d="M22.2 10.4C25 9.2 27.8 7.8 28 4.6" stroke="#8a6c3c" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".0"/><path d="M10.6 17.6C11.2 25 22.4 25 24.2 13.6" fill="none" stroke="#4a3418" stroke-width="3.6" stroke-linecap="round"/><path d="M10.6 17.6C11.2 25 22.4 25 24.2 13.6" fill="none" stroke="#c0883e" stroke-width="1.8" stroke-linecap="round"/><circle cx="10.6" cy="17.4" r="1.7" fill="#dfe5ec" stroke="#4a3418" stroke-width="1.2"/><circle cx="24.4" cy="13.4" r="1.7" fill="#dfe5ec" stroke="#4a3418" stroke-width="1.2"/><path d="M5.6 20c.4 4 1.6 6 3.6 7" stroke="#fff" stroke-opacity=".55" stroke-width="1.3" fill="none" stroke-linecap="round"/><circle cx="27.6" cy="5.6" r="2.1" fill="#f6ecd2" stroke="#4a3418" stroke-width="1.3"/>`,
  // Dwarves: a warhammer
  dwarves: `<g transform="rotate(38 16 16)" stroke="#4a3418" stroke-width="1.6" stroke-linejoin="round"><rect x="13.6" y="9" width="4.8" height="21" rx="1.4" fill="#b88a50"/><rect x="5.6" y="2.6" width="20.8" height="9.8" rx="2" fill="#dfe5ec"/><path d="M10.6 2.8v9.4M21.4 2.8v9.4" fill="none" stroke="#7d8b9c" stroke-width="1.4"/></g>`,
  // Wizards: a pointed hat
  wizards: `<g stroke="#4a3418" stroke-width="1.6" stroke-linejoin="round"><path d="M9 21c2-6.4 4.4-12.4 9.8-17 1.2-1 2.8.2 2.2 1.8-1.2 2.8.2 6.4 1.4 15.2z" fill="#f6ecd2"/><path d="M3.4 24.4c0-2.4 5.8-4 12.6-4s12.6 1.6 12.6 4-5.8 4-12.6 4-12.6-1.6-12.6-4z" fill="#f6ecd2"/></g><path d="M9.4 17.6c4.2 1.6 9.8 1.6 13.6 0" stroke="#8a6c3c" stroke-width="2.4" fill="none"/><path d="M15.6 7.6l1.3 3 3 1.3-3 1.3-1.3 3-1.3-3-3-1.3 3-1.3z" fill="#c0883e" stroke="#4a3418" stroke-width="1" stroke-linejoin="round"/>`,
  // Eagle: wings spread
  eagle: `<g stroke="#4a3418" stroke-width="1.5" stroke-linejoin="round" fill="#f6ecd2"><path d="M15.2 11.6C10.6 6.4 5.4 4.6 1.6 6.6c2.6.8 3.6 2.4 3.4 4.4-2.4.2-3.2 1.8-2.8 3.4 2-.2 3.4.4 3.8 1.8-1 .8-1 2 0 2.8 1.8-.4 3.2 0 3.8 1.4 1.8-.2 3-1 3.4-2.6 1.4.8 2.8 0 3.6-1.4z"/><path d="M16.8 11.6c4.6-5.2 9.8-7 13.6-5-2.6.8-3.6 2.4-3.4 4.4 2.4.2 3.2 1.8 2.8 3.4-2-.2-3.4.4-3.8 1.8 1 .8 1 2 0 2.8-1.8-.4-3.2 0-3.8 1.4-1.8-.2-3-1-3.4-2.6-1.4.8-2.8 0-3.6-1.4z"/><path d="M16 7.6c1.8 0 3 1.4 3 3l-.4 4.4 3 5.6-3 .6 1.2 6-3.8-2.8-3.8 2.8 1.2-6-3-.6 3-5.6-.4-4.4c0-1.6 1.2-3 3-3z"/></g><path d="M14.6 4.4L16 6.6l1.4-2.2z" fill="#c0883e" stroke="#4a3418" stroke-width="1.2" stroke-linejoin="round"/><circle cx="16" cy="9.4" r=".9" fill="#4a3418"/>`,
};

// Chaining symbols: a bevelled plate in the colour of the card that gives it, with one bold cream pictogram (dark outline,
// dark inner details). Same plate for the symbol in a card's header (what it gives) and in its cost strip (what makes it free).
const FG = "#fff3d2";
const PLATE = { red: ["#e5674a", "#8e2314"], green: ["#58b862", "#206a30"], blue: ["#589be0", "#1d4c92"], yellow: ["#f0c040", "#a8731a"] };
const DEFS = Object.entries(PLATE)
  .map(([k, [a, b]]) => `<linearGradient id="cg-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`)
  .join("");
// pictogram helpers: F = filled shape with an outline, T = thick stroke with an outline, D = dark detail, S = pale detail
const F = (d, fill = FG, w = 2.2) => `<path d="${d}" fill="${fill}" stroke="currentColor" stroke-width="${w}" stroke-linejoin="round" paint-order="stroke"/>`;
const T = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w + 2}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${FG}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const D = (d, w = 1.4) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const S = (d, w = 1.2) => `<path d="${d}" fill="none" stroke="${FG}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const chTile = (kind, glyph) => {
  const dk = PLATE[kind][1];
  return (
    `<rect x="1" y="1" width="30" height="30" rx="7.5" fill="#1b110a"/><rect x="2" y="2" width="28" height="28" rx="6.6" fill="url(#cg-${kind})"/>` +
    `<path d="M2 13V9a7 7 0 0 1 7-7h14a7 7 0 0 1 7 7v4c-9 3.4-19 3.4-28 0z" fill="#fff" opacity=".15"/>` +
    `<rect x="2.7" y="2.7" width="26.6" height="26.6" rx="5.9" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1"/>` +
    `<g color="#2a1208" style="color:${dk}">${glyph}</g>`
  );
};
const CHAIN = {
  // red: war gear
  bow: chTile("red", T("M11.5 5.6c14.5 5.6 14.5 15.2 0 20.8", 2.8) + S("M11.5 5.6v20.8", 1.1) + T("M4.8 16H25", 1.9) + F("M27.6 16l-5.4-3.9v7.8z") + S("M4.8 16l-1.6-2.4M4.8 16l-1.6 2.4", 1.3)),
  helmet: chTile("red", F("M6.6 22.4V16C6.6 10.4 10.6 6 16 6s9.4 4.4 9.4 10v6.4l-3.4 3H10z") + D("M10.4 16.6h11.2v2.2h-4.6v6.6h-2v-6.6h-4.6z", 1.6) + S("M16 6.8v4.4", 1.4)),
  sword: chTile("red", `<g transform="translate(0 -1.6)">` + F("M16 3.6l3.2 4.6V19h-6.4V8.2z") + D("M16 8.2V18", 1.3) + F("M8.6 19h14.8v3.2H8.6z") + F("M14.4 22.2h3.2v4h-3.2z") + F("M16 28.2a1.8 1.8 0 1 0 0-.1z", FG, 1.8) + `</g>`),
  armor: chTile("red", F("M10.2 5L5.6 8.8l2.4 4.6 2.6-1.2V26h10.8V12.2l2.6 1.2 2.4-4.6L21.8 5c-1.2 2.8-3.2 3.8-5.8 3.8S11.4 7.8 10.2 5z") + D("M10.6 18.4h10.8", 1.8) + D("M16 8.8v6.2", 1.4)),
  axe: chTile("red", `<g transform="translate(-2.2 1) translate(16 16) rotate(25) scale(.86) translate(-16 -16)">` + T("M16 4.4V28.6", 2.8) + F("M17 5.6l10.4-3c2.4 6.4 2.4 13.6 0 20.4L17 19.8z") + F("M15 8.4l-4.2 2.6L15 14z") + S("M22.4 6.4c1.2 4.2 1.2 8 0 12", 1.2) + `</g>`),
  // green: the Free Peoples' crafts
  anvil: chTile("green", F("M4.4 8.2H26.6V12.2h-6.2c-.4 2-1.6 3.2-3.4 3.4V19h4l2.2 5.6H9L11.2 19h4.2v-3.4C10.6 15.2 6.4 12.6 4.4 8.2z") + F("M7.6 24.6h16.8V28H7.6z") + S("M9 10.2h14", 1.1)),
  harp: chTile("green", F("M7.6 27V8c0-1.6 1.8-2.4 3-1.4C19 11.6 24 17 24.2 27z") + D("M11.4 27V12M14.6 27V14.4M17.8 27V17.8M21 27V21.6", 1.3) + F("M5.6 26.8h20.8v2.6H5.6z", FG, 1.8)),
  horseshoe: chTile("green", F("M7.4 5.8h5.8v12.4c0 1.8 1.2 2.8 2.8 2.8s2.8-1 2.8-2.8V5.8h5.8v12.4c0 5.6-3.6 9.4-8.6 9.4s-8.6-3.8-8.6-9.4z") + D("M10.3 10.4h.1M10.3 15.4h.1M10.3 20.2h.1M21.7 10.4h.1M21.7 15.4h.1M21.7 20.2h.1", 1.9)),
  cookpot: chTile("green", F("M8 14h16v4.4c0 4-3.4 7.2-8 7.2s-8-3.2-8-7.2z") + F("M5.2 11.8h21.6v3H5.2z", FG, 1.9) + T("M12 8.6c-1.8-1.6 1.8-2.6 0-4.4M17 8.6c-1.8-1.6 1.8-2.6 0-4.4M22 8.6c-1.8-1.6 1.8-2.6 0-4.4", 1.5) + D("M10.4 17.6c.4 3 2.2 4.4 5.6 4.4", 1.1)),
  scroll: chTile("green", F("M8.6 6.2h14.8v18.4H8.6z") + F("M6.2 4.4h19.6a2.4 2.4 0 0 1 0 4.8H6.2a2.4 2.4 0 0 1 0-4.8z", "#f1dcaa", 1.9) + F("M6.2 22.4h19.6a2.4 2.4 0 0 1 0 4.8H6.2a2.4 2.4 0 0 1 0-4.8z", "#f1dcaa", 1.9) + D("M11.6 12h8.8M11.6 15.6h8.8M11.6 19.2h5.6", 1.5)),
  acorn: chTile("green", F("M8.2 14.6h15.6c-.4 7.6-3.6 12.6-7.8 12.6s-7.4-5-7.8-12.6z", "#f0cf86") + F("M6.4 15c-.2-4 4-6.6 9.6-6.6s9.8 2.6 9.6 6.6z") + D("M16 8.4V5M10 12.6l1.6.4M14 11.2l1.4.6M19 12l1.6-.3", 1.3) + S("M12 19.4c.6 2.4 1.8 4 3.2 4.8", 1.4)),
  // blue: the Fellowship's journey
  fish: chTile("blue", F("M3.6 16c3.8-6.4 11.6-8 16.4-4.2l7-4.2v16.8l-7-4.2C15.2 24 7.4 22.4 3.6 16z") + D("M20.2 11.8c1.6 2.6 1.6 5.8 0 8.4", 1.3) + `<circle cx="10.2" cy="14.6" r="1.7" fill="currentColor"/>` + S("M8.4 18.4c2.2 1.4 5 1.4 7 0", 1.1)),
  unicorn: chTile("blue", F("M8.6 28.2c.2-5 .8-9 2.8-12.6L7.6 12l4.2-1.6.2-5.2 4 3c4.8.4 9.4 3.4 9.8 8.8.2 2.6-1.2 4.6-3.2 5.2l-3.6 1v6.2z") + F("M18.6 10.6L27 1.8l-2.8 10.8z") + D("M12.4 18.2c1.4-2.4 1.6-5.4.4-8.2", 1.4) + `<circle cx="19.6" cy="15.2" r="1.3" fill="currentColor"/>` + D("M24.8 19.6h.1", 1.8)),
  mug: chTile("blue", T("M20.2 12.4h2.4c2.6 0 3.8 1.8 3.8 3.8v1.2c0 2-1.2 3.8-3.8 3.8h-2.4", 2.6) + F("M6 10h14.4v14c0 1.8-1.4 3.2-3.2 3.2H9.2C7.4 27.2 6 25.8 6 24z") + D("M6 15h14.4", 1.4) + F("M6.2 9.6c-1.8-.6-2-3.4.4-4.2 1-2 3.6-2.2 4.6-.6 1.6-1.2 4.2-.4 4.6 1.4 2-.2 3.2 1.8 2.2 3.4", FG, 2) + S("M10 19.8v4.4M14 19.8v4.4", 1.4)),
  campfire: chTile("blue", T("M5.6 27.6l20.8-6.4", 3.2) + T("M5.6 21.2l20.8 6.4", 3.2) + F("M16 2.6c.8 5 7.6 8 7.6 14.2 0 3.8-3.2 6.2-7.6 6.2s-7.6-2.4-7.6-6.2c0-3 1.6-4.8 3.2-6.4.4 2 1.4 3 2.6 3.2C13.6 10 15 6.6 16 2.6z") + F("M16 13.6c1.6 2.8 3.6 4 3.6 6.4 0 1.8-1.6 2.8-3.6 2.8s-3.6-1-3.6-2.8c0-1.6 1.2-2.4 2-3.4.4.8.8 1.2 1.4 1.4.2-1.2.2-2.4.2-4.4z", "currentColor", 0)),
  bedroll: chTile("blue", F("M8.6 8.6h16.4a2.2 2.2 0 0 1 2.2 2.2v10.4a2.2 2.2 0 0 1-2.2 2.2H8.6z") + F("M8.6 7.4a5.8 8.8 0 1 0 0 17.6 5.8 8.8 0 0 0 0-17.6z", "#f1dcaa", 2) + D("M8.6 12.4c-1.8.4-2.6 1.8-2.4 3.6.2 1.6 1.4 2.4 2.8 2.2", 1.3) + D("M16.4 8.8v14.4M22.2 8.8v14.4", 2.1) + D("M5.6 28h21", 1.8)),
  // yellow: treasure
  chest: chTile("yellow", F("M5 14.2c0-5.4 4.4-8.4 11-8.4s11 3 11 8.4z") + F("M5 14.2h22V26.4H5z", "#f1dcaa") + D("M10.6 6.4v20M21.4 6.4v20", 2.1) + F("M13.4 12.4h5.2v6h-5.2z", "currentColor", 0) + `<circle cx="16" cy="14.8" r="1.1" fill="${FG}"/><path d="M16 15.2v2" stroke="${FG}" stroke-width="1.1" stroke-linecap="round"/>`),
};

// Region banners: a cloth with the region's emblem.
const banner = (c1, c2, mark) =>
  `<path d="M4.4 1.8h23.2v23.6L16 31.4 4.4 25.4z" fill="#1b110a" stroke="#1b110a" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.4 2.8h21.2v22L16 30.2 5.4 24.8z" fill="${c1}"/><path d="M5.4 2.8h21.2v4.6H5.4z" fill="${c2}" opacity=".4"/><path d="M6.6 4v20.1L16 28.8l9.4-4.7V4z" fill="none" stroke="#f6dc8a" stroke-opacity=".8" stroke-width=".9" stroke-linejoin="round"/><g transform="translate(0 1)">${mark}</g>`;
const REGION = {
  lindon: banner("#2b7f8f", "#fff", `<path d="M7.5 18.6c3.2 1.4 14 1.4 17 0l-1.8 3.4c-3.4 1.2-10 1.2-13.4 0z" fill="${CREAM}"/><path d="M16 5.6v11.6l7.4-1.4c-1-4.6-3.6-8.6-7.4-10.2z" fill="${CREAM}"/><path d="M14.8 8.2v8.6l-6.4.2c.6-3.8 2.8-7 6.4-8.8z" fill="${CREAM}" opacity=".7"/>`),
  arnor: banner("#1b1b1f", "#fff", `<path d="M16 7.6l-2.6 3.4-5.8-1.4 2.6 5.4-3 1.6 5 2 1.6-1.8 2.2 5.6 2.2-5.6 1.6 1.8 5-2-3-1.6 2.6-5.4-5.8 1.4z" fill="#e8c26a"/>`),
  rhovanion: banner("#3f7a2c", "#fff", `<path d="M16 6c3.4 3.6 5.4 6.6 3.8 11-1.2 1.4-2.8 1.2-3.8-.6-1 1.8-2.6 2-3.8.6C10.6 12.6 12.6 9.6 16 6z" fill="#d8e08a"/><path d="M16 9v14" stroke="#d8e08a" stroke-width="1.4"/><path d="M11 18.4c2 .2 3.4 1.2 5 3.6 1.6-2.4 3-3.4 5-3.6" stroke="#d8e08a" stroke-width="1.3" fill="none"/>`),
  enedwaith: banner("#7a2a55", "#fff", `<circle cx="16" cy="14.5" r="7.2" fill="none" stroke="${CREAM}" stroke-width="1.5"/><path d="M9.6 16c3.4-5.4 9.2-5.4 11.6-1.4-2 .4-3 1.6-3 3.4-2.2-1.4-5.6-1.4-8.6-2z" fill="${CREAM}"/><path d="M12 19.4q4 2.6 8-1" stroke="${CREAM}" stroke-width="1.2" fill="none"/>`),
  rohan: banner("#25623a", "#fff", `<path d="M9.4 21.5c1-4 .4-7.4 3-9.6l-1.4-3.2 3.6 1.4c1.8-.6 4.4-.2 5.8 1.6 1 1.4 1 3.6 0 5.2l-2 1.6c0 1.4.6 2.4 1.6 3.4h-1.9c-1.4-.8-2.4-2-2.8-3.4-.6 1.4-1.6 2.6-2.6 3.4z" fill="${CREAM}"/>`),
  gondor: banner("#1b3a74", "#fff", `<path d="M16 24V13.6M16 17l-5-4.4M16 17l5-4.4M16 20.4l-6-1.4M16 20.4l6-1.4" stroke="${CREAM}" stroke-width="1.5" stroke-linecap="round" fill="none"/><circle cx="16" cy="9.6" r="3.2" fill="${CREAM}"/><circle cx="11" cy="11.4" r="2.4" fill="${CREAM}"/><circle cx="21" cy="11.4" r="2.4" fill="${CREAM}"/><circle cx="9.6" cy="16.5" r="1.8" fill="${CREAM}" opacity=".85"/><circle cx="22.4" cy="16.5" r="1.8" fill="${CREAM}" opacity=".85"/><path d="M5 5.2v.1M27 5.2v.1" stroke="#fff" opacity="0"/>`),
  mordor: banner("#b02a1c", "#ffb27a", `<circle cx="16" cy="14.6" r="3.6" fill="#f1b84a"/><g stroke="#f1b84a" stroke-width="1.7" stroke-linecap="round"><path d="M16 5.4v4M16 19.6v4M6.8 14.6h4M21.2 14.6h4M9.5 8l2.8 2.8M19.7 18.4l2.8 2.8M22.5 8l-2.8 2.8M12.3 18.4L9.5 21.2"/></g><ellipse cx="16" cy="14.6" rx="1.1" ry="3" fill="#7a1810"/>`),
};

// Pieces and effects.
const MISC = {
  coin: `<circle cx="16" cy="16" r="15" fill="#1b110a"/><circle cx="16" cy="16" r="14" fill="url(#g-coin)"/><circle cx="16" cy="16" r="11" fill="#e8b238" stroke="#a9741c" stroke-width="1.3"/><circle cx="16" cy="16" r="11" fill="none" stroke="#fff3b0" stroke-opacity=".55" stroke-width=".8" transform="translate(-.5 -.5)"/><path d="M6.4 13.2a10.4 10.4 0 0 1 19.2 0c-6 3-13.2 3-19.2 0z" fill="#fff" opacity=".28"/>`,
  ring: `<ellipse cx="16" cy="16" rx="10.6" ry="12.8" fill="none" stroke="#1b110a" stroke-width="7.4" transform="rotate(-24 16 16)"/><ellipse cx="16" cy="16" rx="10.6" ry="12.8" fill="none" stroke="#b97f1c" stroke-width="5.4" transform="rotate(-24 16 16)"/><ellipse cx="16" cy="16" rx="10.6" ry="12.8" fill="none" stroke="#f9da6a" stroke-width="3.2" transform="rotate(-24 16 16)"/><path d="M9.6 6.8c3-1.6 6.2-1 8.4.6" stroke="#fffbd8" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".8"/>`,
  unit: `<g transform="translate(5.5 0) scale(.84)" fill="currentColor" stroke="rgba(0,0,0,.55)" stroke-width="1.5" stroke-linejoin="round"><rect x="17.6" y="5" width="2.6" height="30.5"/><path d="M18.9 0.3C20.4 2.5 20.9 4.2 20.5 6.2H17.3C16.9 4.2 17.4 2.5 18.9 0.3Z"/><path d="M2 34.3V25C2 19 4.4 16 7 14.8C5.8 13.7 5.2 12.4 5.2 10.8C5.2 8.3 7.2 6.6 10 6.6C12.8 6.6 14.8 8.3 14.8 10.8C14.8 12.4 14.2 13.7 13 14.8C15.6 16 18 19 18 25V34.3Q18 35.5 16.8 35.5H3.2Q2 35.5 2 34.3Z"/><path d="M4.2 20.6H15.8V27.4C15.8 31.4 12.6 33.6 10 34.6C7.4 33.6 4.2 31.4 4.2 27.4Z" fill="rgba(0,0,0,.5)" stroke="none"/><path d="M10 23.4L11.2 26.2 14 27.3 11.2 28.4 10 31.2 8.8 28.4 6 27.3 8.8 26.2Z" fill="rgba(255,255,255,.88)" stroke="none"/></g>`,
  fort: `<g transform="translate(3.9 .5)" fill="currentColor" stroke="rgba(0,0,0,.55)" stroke-width="1.4" stroke-linejoin="round"><path d="M1.5 11.5V1.2H6.3V4.6H8.6V1.2H13.4V4.6H15.7V1.2H20.5V11.5H18.2V28.5H3.8V11.5Z"/><path d="M7 8H15V19.5L11 22.8 7 19.5Z" fill="rgba(0,0,0,.5)" stroke="none"/><path d="M11 10.6L11.9 13 14.3 14 11.9 15 11 17.4 10.1 15 7.7 14 10.1 13Z" fill="rgba(255,255,255,.88)" stroke="none"/><path d="M8.6 28.5V25.2A2.4 2.4 0 0 1 13.4 25.2V28.5Z" fill="rgba(0,0,0,.55)" stroke="none"/></g>`,
  move: `<path d="M3.2 12.6h13.6V6.4l12.4 9.6-12.4 9.6v-6.2H3.2z" fill="url(#g-steel)" stroke="#1b110a" stroke-width="2" stroke-linejoin="round"/><path d="M5.6 14.4h12.6V10l7 5.4" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>`,
  chev: `<path d="M22.5 5.5L8.5 16l14 10.5z" fill="#2a0e06" fill-opacity=".8" stroke="#fff" stroke-opacity=".3" stroke-width="1" stroke-linejoin="round"/>`,
  cross: `<path d="M7.4 7.4l17.2 17.2M24.6 7.4L7.4 24.6" stroke="#1b110a" stroke-width="7" stroke-linecap="round"/><path d="M7.4 7.4l17.2 17.2M24.6 7.4L7.4 24.6" stroke="#e33a32" stroke-width="4" stroke-linecap="round"/>`,
  turn: `<path d="M24 16a8 8 0 1 1-3-6.2" fill="none" stroke="#c9d4e0" stroke-width="3.2" stroke-linecap="round"/><path d="M17.4 4.6l5.4 4.6-6 3.4z" fill="#c9d4e0"/>`,
  tile: `<path d="M5 26.5V12h2.6V9h2.6v3h1.6V9h2.6v3h1.6V9h2.6v3h2.2v14.5z" fill="#cfd7e0" stroke="#5d6f86" stroke-width="1.1"/>`,
  mask_x: `<circle cx="16" cy="16" r="15" fill="#1b110a"/><circle cx="16" cy="16" r="14" fill="url(#g-coin)"/><circle cx="16" cy="16" r="11" fill="#e8b238" stroke="#a9741c" stroke-width="1.3"/><path d="M9.2 9.2l13.6 13.6M22.8 9.2L9.2 22.8" stroke="#1b110a" stroke-width="6.2" stroke-linecap="round"/><path d="M9.2 9.2l13.6 13.6M22.8 9.2L9.2 22.8" stroke="#e33a32" stroke-width="3.6" stroke-linecap="round"/>`,
  volcano: `<path d="M3 27L12 11l4 4 3-7 10 19z" fill="#6a2a1a"/><path d="M12.6 11.6l3.4 3.4 1.4-3.2c1.6.6 2 2.2 1 3.6l-2.4-1.4-2.4 3.4z" fill="#ff9a3a"/><path d="M15 6c1.6-2 1.4-3.6.6-4.6 2.6 1 4 3.6 1.4 5.8" fill="#ffb24a" opacity=".9"/>`,
  frodo: `<circle cx="16" cy="16" r="14.2" fill="#d8b04a"/><circle cx="16" cy="16" r="12.2" fill="#2f6a3a"/><path d="M16 7c-3.4 0-5.6 2.4-5.6 5.8 0 1.6.6 2.8 1.4 3.6-2.4 1.2-4 3.6-4 7.2h16.4c0-3.6-1.6-6-4-7.2.8-.8 1.4-2 1.4-3.6C21.6 9.4 19.4 7 16 7z" fill="#a8c890"/><circle cx="16" cy="12.6" r="3.4" fill="#f0d4b0"/><path d="M11.4 12.2c.6-3.6 8.6-3.6 9.2 0-1.4-1.4-7.8-1.4-9.2 0z" fill="#5a3a1e"/><ellipse cx="23" cy="23" rx="2.6" ry="3.2" fill="none" stroke="#f6d663" stroke-width="1.6" transform="rotate(-24 23 23)"/>`,
  nazgul: `<circle cx="16" cy="16" r="14.2" fill="#7a1f12"/><circle cx="16" cy="16" r="12.2" fill="#15101a"/><path d="M16 5.6c-3.8 0-6 2.8-6 6.6 0 1.8.6 3.2 1.6 4.2C9.2 17.6 7.6 20 7.6 24.4h16.8c0-4.4-1.6-6.8-4-8 1-1 1.6-2.4 1.6-4.2 0-3.8-2.2-6.6-6-6.6z" fill="#2a2434"/><ellipse cx="16" cy="12.6" rx="3.6" ry="4.2" fill="#07050a"/><circle cx="14.4" cy="12.4" r=".9" fill="#ff4a2a"/><circle cx="17.6" cy="12.4" r=".9" fill="#ff4a2a"/>`,
  fistx: `<path d="M9 28V12h3V9h2.6v3h2v-3h2.6v3H22v16z" fill="#b8c4d2" stroke="#5d6f86" stroke-width="1.2"/>`,
};

// The Unit as in the card headers: a flat white standee in the shape of a raised hand (the number goes over its palm).
// Own viewBox 32 x 40: drawn through tabIc/standIc in art.js.
const STAND = `<path d="M5.4 38.4V19.6c0-2.6 1.8-4.4 4.3-4.1V6c0-2.7 1.9-4.4 4.3-4.4s4.3 1.7 4.3 4.4v9.5l5.2-.9c2.8-.5 5.1 1.5 5.1 4.3v19.5z" fill="#1b110a" stroke="#1b110a" stroke-width="3" stroke-linejoin="round"/><path d="M5.4 38.4V19.6c0-2.6 1.8-4.4 4.3-4.1V6c0-2.7 1.9-4.4 4.3-4.4s4.3 1.7 4.3 4.4v9.5l5.2-.9c2.8-.5 5.1 1.5 5.1 4.3v19.5z" fill="url(#g-stand)"/><path d="M10.6 5.8v9.2M7.6 20.2v16.6" stroke="#fff" stroke-opacity=".8" stroke-width="1.2" stroke-linecap="round" fill="none"/><path d="M26.6 22v15.4" stroke="#7d8898" stroke-opacity=".6" stroke-width="1.4" stroke-linecap="round" fill="none"/>`;

// The chaining symbol as a hanging ribbon tab (viewBox 32 x 44): the plate's pictogram on a swallow-tailed ribbon in the
// symbol's colour. Used top-right of a card's header (what it gives) and under its band at the left (what makes it free).
const tab = (plate) => {
  const kind = /cg-(\w+)\)/.exec(plate)[1];
  const glyph = plate.slice(plate.indexOf("<g color"));
  return `<path d="M2.6 -2H29.4V36L16 43.6L2.6 36Z" fill="#1b110a" stroke="#1b110a" stroke-width="3" stroke-linejoin="round"/><path d="M3.6 -2H28.4V35.2L16 42.2L3.6 35.2Z" fill="url(#cg-${kind})"/><path d="M6.4 -2V33.6L16 39L25.6 33.6V-2" fill="none" stroke="#f1cf7a" stroke-width="1.3" stroke-linejoin="round"/><g transform="translate(0.4 -0.6) scale(.97)">${glyph}</g>`;
};

export function symbols() {
  const out = [`<defs>${DEFS}${GRADS}</defs>`];
  const add = (id, body, view = "0 0 32 32") => out.push(`<symbol id="i-${id}" viewBox="${view}">${body}</symbol>`);
  for (const [k, v] of Object.entries(SKILL)) add(k, v);
  for (const [k, v] of Object.entries(RACE)) add(k, v);
  for (const [k, v] of Object.entries(CHAIN)) add(`ch-${k}`, v);
  for (const [k, v] of Object.entries(CHAIN)) add(`tab-${k}`, tab(v), "0 0 32 44");
  add("stand", STAND, "0 0 32 40");
  for (const [k, v] of Object.entries(REGION)) add(`r-${k}`, v);
  for (const [k, v] of Object.entries(MISC)) add(k, v);
  return out.join("");
}

export const SKILL_COLORS = { ruse: "#222a55", strength: "#2d79b8", courage: "#d8512e", knowledge: "#2f8a4d", leadership: "#7c3b93" };
export const RACE_NAMES = { elves: "Elves", ents: "Ents", hobbits: "Hobbits", humans: "Humans", dwarves: "Dwarves", wizards: "Wizards", eagle: "Eagle" };
export const SKILL_NAMES = { ruse: "Ruse", strength: "Strength", courage: "Courage", knowledge: "Knowledge", leadership: "Leadership" };
export const RING_GOLD = "#f6d663";
