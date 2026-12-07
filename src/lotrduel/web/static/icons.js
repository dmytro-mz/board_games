// Icons: skills, races, chaining symbols, region banners, pieces. All original SVG, drawn on a 32 x 32 grid and kept as
// <symbol>s in one hidden <svg> (installArt in art.js), so a card or a pawn is only a <use>.

const GOLD = "#e0b85a";
const GOLD_D = "#8a6420";
const CREAM = "#f6ecd2";

// A round medallion in the colour of a Skill, as on the cards.
const medal = (fill, edge, inner) =>
  `<circle cx="16" cy="16" r="14.2" fill="${edge}"/><circle cx="16" cy="16" r="12.2" fill="${fill}"/><circle cx="16" cy="16" r="12.2" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="1"/>${inner}`;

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
    `<path d="M11 21v-7.2c0-1 .8-1.6 1.6-1.6.5-.9 1.7-1 2.4-.4.7-.7 1.9-.6 2.4.3 1-.2 1.9.5 1.9 1.6v2.2l1.6-.8c.9-.4 1.7.7 1 1.4l-2.3 3.8c-.6 1-1.5 1.7-2.7 1.7z" fill="${CREAM}"/><path d="M13.6 12.8v3.4M16.2 12.2v4M18.6 12.7v3.4" stroke="#2d79b8" stroke-width=".9" fill="none"/>`,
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
  elves: `<path d="M13 6h6v3.2c0 1-.5 1.6-1.4 2.3 2.6 1.4 4.4 4 4.4 7 0 3.6-2.8 6-6 6s-6-2.4-6-6c0-3 1.8-5.6 4.4-7-.9-.7-1.4-1.3-1.4-2.3z" fill="#e8d8b4" stroke="#8a6c3c" stroke-width="1.2" stroke-linejoin="round"/><path d="M11 17.6h10" stroke="#8a6c3c" stroke-width="1"/><circle cx="16" cy="21.3" r="1.2" fill="#8a6c3c" opacity=".5"/>`,
  ents: `<path d="M16 4.6l2.1 3.3 3-1.5-.4 3.9 4 .1-2 3.4 3.1 2.5-3.9 1 .8 3.9-4-1.4-.5 4.3-3.1-.2-.4 3.6h-1.6l-.4-3.6-3.1.2-.5-4.3-4 1.4.8-3.9-3.9-1 3.1-2.5-2-3.4 4-.1-.4-3.9 3 1.5z" fill="#e7cfa0" stroke="#8a6c3c" stroke-width="1" stroke-linejoin="round" transform="translate(0 -.4) scale(.97) translate(.5 .5)"/><path d="M16 12v15" stroke="#8a6c3c" stroke-width="1.2"/>`,
  hobbits: `<path d="M6 21.5c1.4 3 5 4 9 3 4-1 6.6-4 6.4-8.4l1.7-1.2V8.6c0-1.2 1.4-1.6 2.2-.8 1 1.1.4 2.3 0 3v5c0 1.4-2 3-3.2 5-1.5 2.7-4.6 5-9 5-4.4 0-7.7-2.8-8.8-6.5z" fill="#d8b480" stroke="#7a5424" stroke-width="1.1" stroke-linejoin="round" transform="translate(-1 -3) scale(.95)"/><circle cx="23.8" cy="6.6" r="1.1" fill="#e8e8e8" opacity=".8"/><circle cx="26.2" cy="4.6" r=".8" fill="#e8e8e8" opacity=".6"/>`,
  humans: `<path d="M5.6 11.5c.6 7 3.4 13.5 10 15 4.6 1 8.6-1.6 10-5.5.5-1.4-.4-2.8-1.8-2.8-2 0-2.4 2-5 2.2-3 .2-5-2.4-5-5.4V8.8c0-2.4-2.2-3.4-4-3.4-2.4 0-4.4 2.4-4.2 6.1z" fill="#efe1bd" stroke="#8a6c3c" stroke-width="1.1" transform="rotate(-10 16 16) scale(.9) translate(1.8 1.4)"/><path d="M8 11c2 0 3.4 1 4.4 2.6" stroke="#8a6c3c" stroke-width="1" fill="none"/>`,
  dwarves: `<rect x="14.6" y="9" width="2.8" height="18" rx="1" fill="#b88a50" stroke="#6a4a22" stroke-width=".9" transform="rotate(35 16 18)"/><path d="M6.8 6.2l8.8-1.6 3 4.4-3.6 3.6-8.2-.6z" fill="#d6d6d6" stroke="#6e6e6e" stroke-width="1.1" stroke-linejoin="round" transform="translate(4.4 2.4)"/>`,
  wizards: `<circle cx="16" cy="15.4" r="8.8" fill="#f0e6c8" stroke="#8a7a52" stroke-width="1.2"/><ellipse cx="13" cy="12" rx="3.2" ry="2.2" fill="#fff" opacity=".7" transform="rotate(-30 13 12)"/><path d="M10 25.4h12l-1.6 2.4h-8.8z" fill="#8a7a52"/>`,
  eagle: `<path d="M24.6 5.6C13 7 7.4 14 6.4 25.2c2.6-.8 4.6-2.4 6-5 1.4 2 3.6 2.6 6.4 1.4-1.4-1-1.8-1.8-2.2-3 2.6.3 4-.6 5.2-2.2-1-.4-1.6-1-2-1.8 2.4-.2 3.8-1.2 4.8-3.4-1-.2-1.6-.6-2.2-1.2 1.6-1.4 2.4-3.2 2.2-5.8z" fill="#eadfc2" stroke="#8a6c3c" stroke-width="1" stroke-linejoin="round"/><path d="M7 25l9-12" stroke="#8a6c3c" stroke-width="1" opacity=".7"/>`,
};

// Chaining symbols: a pale glyph on a small tile (colour = the card colour that gives it).
const CH_BASE = { red: ["#9a2d1e", "#e9a58a"], green: ["#2c6b3a", "#9fd3a4"], blue: ["#2a5f9a", "#a8cdf0"], yellow: ["#9a7414", "#f4dc8a"] };
const chTile = (kind, glyph) => {
  const [bg, fg] = CH_BASE[kind];
  return `<rect x="2.5" y="3" width="27" height="26" rx="4" fill="${bg}" stroke="${fg}" stroke-width="1.4"/><g fill="none" stroke="${fg}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>`;
};
const CHAIN = {
  bow: chTile("red", `<path d="M10 7q13 9 0 18"/><path d="M10 7v18"/><path d="M7 16h17m-3.4-3l3.4 3-3.4 3"/>`),
  helmet: chTile("red", `<path d="M7.5 20v-4.5c0-4.5 3.6-8 8.5-8s8.5 3.5 8.5 8V20z"/><path d="M7.5 20h17v3h-17zM12 20v-5h8v5"/>`),
  sword: chTile("red", `<path d="M16 6v15"/><path d="M12 21h8M16 21v5"/><path d="M14.6 8.5L16 6l1.4 2.5"/>`),
  armor: chTile("red", `<path d="M10 6.5c-2.2 1.4-3.4 3-3.6 5.5l2.6 1.2V24h14V13.2l2.6-1.2c-.2-2.5-1.4-4.1-3.6-5.5-.8 2.4-3 3.4-6 3.4s-5.2-1-6-3.4z"/><path d="M16 12v11"/>`),
  axe: chTile("red", `<path d="M11 26L21 8"/><path d="M17.5 9.2c4.6-3.4 8-1.8 8 .2 0 3-2.8 5.4-7.4 5.2z"/>`),
  anvil: chTile("green", `<path d="M6.5 11h15c0 3-2 4.4-4 4.6v3.4h4.5v3.5h-12V19H14v-3.4c-4.6-.4-6.5-2.8-7.5-4.6z"/><path d="M21.5 11.6h3.4c0 1.6-1.4 3-3.4 3.2"/>`),
  harp: chTile("green", `<path d="M9 25c-1-9 2-16 8-17 4 0 6 2.6 5.4 6-.6 3.4-4 5.4-4 9.4v2.6"/><path d="M12 22V10.6M15 21.4V9.4M18 17.4v-6.6"/><path d="M8.4 25.5h14"/>`),
  horseshoe: chTile("green", `<path d="M9 25.5V17c0-5.4 3-9.5 7-9.5s7 4.1 7 9.5v8.5h-4v-8.5c0-3-1.4-5.4-3-5.4s-3 2.4-3 5.4v8.5z"/><path d="M10.6 20.5h.1M10.6 24h.1M21.4 20.5h.1M21.4 24h.1"/>`),
  cookpot: chTile("green", `<path d="M8 14h16v4.6c0 3.6-3 6.4-8 6.4s-8-2.8-8-6.4z"/><path d="M6 14h20M10.5 11.4c-1-1.4 1-2.4 0-3.8M16 11.4c-1-1.4 1-2.4 0-3.8M21.5 11.4c-1-1.4 1-2.4 0-3.8"/>`),
  scroll: chTile("green", `<path d="M9.4 8.5h13.2v13.6c0 1.6 1.4 2.9 3 2.9H11.4c-1.6 0-3-1.3-3-2.9V10.2c0-1 .4-1.7 1-1.7z"/><path d="M12.6 12.6h7.4M12.6 16.2h7.4M12.6 19.6h5"/>`),
  acorn: chTile("green", `<path d="M7.5 14.2c0-3 3.8-5 8.5-5s8.5 2 8.5 5z"/><path d="M9 14.2c.4 6.6 3.4 11 7 11s6.6-4.4 7-11"/><path d="M16 9v-3"/>`),
  fish: chTile("blue", `<path d="M5.6 16c4-6 10-7 14-4l5.4-3.5v15L19.6 20c-4 3-10 2-14-4z"/><circle cx="11.6" cy="15" r=".9"/>`),
  unicorn: chTile("blue", `<path d="M9 26c.4-4 .8-7.4 2-10l-3-3.4 5-1.5L12 5.5 16 8.4c3.5.4 6.6 2.6 7.6 6.5.6 2.6 0 5.4-1.8 6.8l-4.2.6V26z"/><path d="M14 12.6l.1 0"/>`),
  mug: chTile("blue", `<path d="M7.5 9.5h13v14.5a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2z"/><path d="M20.5 12.5h2.4a2.6 2.6 0 0 1 0 8h-2.4"/><path d="M7.5 13.6h13M10.2 7.4c.3-1.6 3.2-1.6 3.6 0 .5-1.6 3.4-1.6 3.8 0"/>`),
  campfire: chTile("blue", `<path d="M16 6.5c1.6 3.2 5.6 5 5.6 10 0 3.6-2.4 6.2-5.6 6.2s-5.6-2.6-5.6-6.2c0-2.2 1-3.6 2.4-5 .2 1.6.9 2.4 1.9 2.6.4-3 .8-5 1.3-7.6z"/><path d="M8 26l16-3.6M8 22.4L24 26"/>`),
  bedroll: chTile("blue", `<path d="M7 11h18v10H7z"/><ellipse cx="7" cy="16" rx="3.2" ry="5"/><path d="M12 11v10M17 11v10"/><path d="M7 25.5h18"/>`),
  chest: chTile("yellow", `<path d="M6.5 14.5c0-4.4 4-7 9.5-7s9.5 2.6 9.5 7z"/><path d="M6.5 14.5h19V24h-19z"/><path d="M14 14.5h4v4h-4z"/>`),
};

// Region banners: a cloth with the region's emblem.
const banner = (c1, c2, mark) =>
  `<path d="M5 2.5h22v22.6l-11 5.4-11-5.4z" fill="${c1}" stroke="${GOLD_D}" stroke-width="1.2" stroke-linejoin="round"/><path d="M5 2.5h22v5H5z" fill="${c2}" opacity=".45"/><g transform="translate(0 1)">${mark}</g>`;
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
  coin: `<circle cx="16" cy="16" r="14" fill="#a9771d"/><circle cx="16" cy="16" r="12.6" fill="#f0c84a"/><circle cx="16" cy="16" r="10" fill="none" stroke="#b98a22" stroke-width="1.2" stroke-dasharray="1.6 1.6"/><ellipse cx="12" cy="10.8" rx="4.4" ry="2.4" fill="#fff6c8" opacity=".5" transform="rotate(-30 12 10.8)"/>`,
  ring: `<ellipse cx="16" cy="16" rx="11" ry="13" fill="none" stroke="#a9771d" stroke-width="6" transform="rotate(-24 16 16)"/><ellipse cx="16" cy="16" rx="11" ry="13" fill="none" stroke="#f6d663" stroke-width="3.6" transform="rotate(-24 16 16)"/><path d="M10 6.4c3-1.4 6-.8 8 .6" stroke="#fff6c8" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".7"/>`,
  unit: `<path d="M16 2.4c1.9 0 3.2 1.4 3.2 3.2 0 1-.4 1.8-1 2.4 3.4 1.4 5.4 4.4 5.4 9.2v8.2H8.4v-8.2c0-4.8 2-7.8 5.4-9.2-.6-.6-1-1.4-1-2.4 0-1.8 1.3-3.2 3.2-3.2z" fill="currentColor" stroke="rgba(0,0,0,.45)" stroke-width="1.2" stroke-linejoin="round"/><path d="M10.6 24.4h10.8l1.2 3.4H9.4z" fill="currentColor" stroke="rgba(0,0,0,.45)" stroke-width="1.2" stroke-linejoin="round"/><path d="M12 12.2c1.4-1.6 6.6-1.6 8 0" stroke="rgba(255,255,255,.35)" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  fort: `<path d="M7 28.5V13h2.8V9.6h3v3.4h1.6V9.6h3v3.4h1.6V9.6h3V13H25v15.5z" fill="currentColor" stroke="rgba(0,0,0,.5)" stroke-width="1.2" stroke-linejoin="round"/><path d="M13.4 28.5v-6.6a2.6 2.6 0 0 1 5.2 0v6.6z" fill="rgba(0,0,0,.5)"/><path d="M8.6 14.6h14.8" stroke="rgba(255,255,255,.35)" stroke-width="1.2"/>`,
  move: `<path d="M3 13.2h14.5V8l11 8-11 8v-5.2H3z" fill="#c9d4e0" stroke="#5d6f86" stroke-width="1.4" stroke-linejoin="round"/>`,
  cross: `<path d="M7 7l18 18M25 7L7 25" stroke="#d62b2b" stroke-width="4.2" stroke-linecap="round"/>`,
  turn: `<path d="M24 16a8 8 0 1 1-3-6.2" fill="none" stroke="#c9d4e0" stroke-width="3.2" stroke-linecap="round"/><path d="M17.4 4.6l5.4 4.6-6 3.4z" fill="#c9d4e0"/>`,
  tile: `<path d="M5 26.5V12h2.6V9h2.6v3h1.6V9h2.6v3h1.6V9h2.6v3h2.2v14.5z" fill="#cfd7e0" stroke="#5d6f86" stroke-width="1.1"/>`,
  mask_x: `<circle cx="16" cy="16" r="14" fill="#c4a248"/><path d="M8 8l16 16M24 8L8 24" stroke="#d62b2b" stroke-width="3.6" stroke-linecap="round"/>`,
  volcano: `<path d="M3 27L12 11l4 4 3-7 10 19z" fill="#6a2a1a"/><path d="M12.6 11.6l3.4 3.4 1.4-3.2c1.6.6 2 2.2 1 3.6l-2.4-1.4-2.4 3.4z" fill="#ff9a3a"/><path d="M15 6c1.6-2 1.4-3.6.6-4.6 2.6 1 4 3.6 1.4 5.8" fill="#ffb24a" opacity=".9"/>`,
  frodo: `<circle cx="16" cy="16" r="14.2" fill="#d8b04a"/><circle cx="16" cy="16" r="12.2" fill="#2f6a3a"/><path d="M16 7c-3.4 0-5.6 2.4-5.6 5.8 0 1.6.6 2.8 1.4 3.6-2.4 1.2-4 3.6-4 7.2h16.4c0-3.6-1.6-6-4-7.2.8-.8 1.4-2 1.4-3.6C21.6 9.4 19.4 7 16 7z" fill="#a8c890"/><circle cx="16" cy="12.6" r="3.4" fill="#f0d4b0"/><path d="M11.4 12.2c.6-3.6 8.6-3.6 9.2 0-1.4-1.4-7.8-1.4-9.2 0z" fill="#5a3a1e"/><ellipse cx="23" cy="23" rx="2.6" ry="3.2" fill="none" stroke="#f6d663" stroke-width="1.6" transform="rotate(-24 23 23)"/>`,
  nazgul: `<circle cx="16" cy="16" r="14.2" fill="#7a1f12"/><circle cx="16" cy="16" r="12.2" fill="#15101a"/><path d="M16 5.6c-3.8 0-6 2.8-6 6.6 0 1.8.6 3.2 1.6 4.2C9.2 17.6 7.6 20 7.6 24.4h16.8c0-4.4-1.6-6.8-4-8 1-1 1.6-2.4 1.6-4.2 0-3.8-2.2-6.6-6-6.6z" fill="#2a2434"/><ellipse cx="16" cy="12.6" rx="3.6" ry="4.2" fill="#07050a"/><circle cx="14.4" cy="12.4" r=".9" fill="#ff4a2a"/><circle cx="17.6" cy="12.4" r=".9" fill="#ff4a2a"/>`,
  fistx: `<path d="M9 28V12h3V9h2.6v3h2v-3h2.6v3H22v16z" fill="#b8c4d2" stroke="#5d6f86" stroke-width="1.2"/>`,
};

export function symbols() {
  const out = [];
  const add = (id, body, view = "0 0 32 32") => out.push(`<symbol id="i-${id}" viewBox="${view}">${body}</symbol>`);
  for (const [k, v] of Object.entries(SKILL)) add(k, v);
  for (const [k, v] of Object.entries(RACE)) add(k, v);
  for (const [k, v] of Object.entries(CHAIN)) add(`ch-${k}`, v);
  for (const [k, v] of Object.entries(REGION)) add(`r-${k}`, v);
  for (const [k, v] of Object.entries(MISC)) add(k, v);
  return out.join("");
}

export const SKILL_COLORS = { ruse: "#222a55", strength: "#2d79b8", courage: "#d8512e", knowledge: "#2f8a4d", leadership: "#7c3b93" };
export const RACE_NAMES = { elves: "Elves", ents: "Ents", hobbits: "Hobbits", humans: "Humans", dwarves: "Dwarves", wizards: "Wizards", eagle: "Eagle" };
export const SKILL_NAMES = { ruse: "Ruse", strength: "Strength", courage: "Courage", knowledge: "Knowledge", leadership: "Leadership" };
export const RING_GOLD = "#f6d663";
