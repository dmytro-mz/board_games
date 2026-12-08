// The 18 Alliance tokens, painted as <symbol>s (id `tk-<race>-<effect>`, viewBox 60 x 70) once per document: an embossed heater shield
// with a gold rim, the Race's colour, the Race emblem as a crest on top and a big pictogram of what the token does. All drawn here.
// Ids are page-unique (`tk-...`). Pictograms use the game's own icons (#i-turn, #i-coin, #i-unit, #i-move ...) where they exist.

import { SKILL_COLORS } from "./icons.js";

// [light, base, dark] per Race; the lightness differs too, so they stay apart without colour vision (the crest tells the rest).
const RACE_COLORS = {
  elves: ["#5fd1b0", "#1f957c", "#0b4a44"],
  dwarves: ["#f4a068", "#c45f2a", "#64260f"],
  humans: ["#79a4ee", "#3868be", "#14295e"],
  hobbits: ["#d2e57a", "#8ba530", "#3e4d16"],
  ents: ["#c99a68", "#8b5b34", "#3a2211"],
  wizards: ["#bb92e6", "#7d50b6", "#31164d"],
};
const RACES = Object.keys(RACE_COLORS);

const SHIELD = "M4 6.5Q30 0 56 6.5V36Q55 56 30 67.5Q5 56 4 36Z";
const INNER = "M7.4 9.4Q30 4.2 52.6 9.4V35.6Q51.6 53.4 30 63.6Q8.4 53.4 7.4 35.6Z";

const CARD = { red: "#bd3b27", green: "#3b8c4b", blue: "#2f70bb", yellow: "#dbab22" };
const CARD_MARK = {
  red: `<path d="M3.2 4.6l5 6.4M8.2 4.6l-5 6.4" stroke="#f8eed6" stroke-width="1.7" stroke-linecap="round"/>`,
  green: `<path d="M5.5 4.2l3 6.2h-6z" fill="#f8eed6"/>`,
  blue: `<rect x="3.9" y="3.6" width="3.2" height="7.2" rx=".8" fill="#f8eed6"/>`,
  yellow: `<circle cx="5.5" cy="7.5" r="2.7" fill="#f8eed6"/>`,
};

// A Chapter card as the "when you play ..." trigger: its colour plus its colour-blind mark, a little tilted.
const card = (color, x = 0, y = 0, rot = -9) =>
  `<g transform="translate(${x} ${y}) rotate(${rot} 5.5 7.5)"><rect width="11" height="15" rx="1.8" fill="${CARD[color]}" stroke="#f8eed6" stroke-width="1.1"/>${CARD_MARK[color]}</g>`;
const use = (name, x, y, w, h = w, style = "") => `<use href="#i-${name}" x="${x}" y="${y}" width="${w}" height="${h}"${style ? ` style="${style}"` : ""}/>`;
const plus = (x, y, r = 4.6) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="#e8c35e" stroke="#6a4a14" stroke-width="1"/><path d="M${-r * 0.5} 0h${r}M0 ${-r * 0.5}v${r}" stroke="#4a3208" stroke-width="1.7" stroke-linecap="round"/></g>`;
const pawn = (x, y, w, h, color = "#f4ead0") => use("unit", x, y, w, h, `color:${color}`);

// five Skill colours as a wheel, the "any Skill" wildcard
function wheel() {
  const keys = ["ruse", "strength", "courage", "knowledge", "leadership"];
  const pt = (a) => `${(16 + 13.2 * Math.cos(a)).toFixed(2)} ${(16 + 13.2 * Math.sin(a)).toFixed(2)}`;
  const wedges = keys.map((k, i) => {
    const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const a1 = a0 + (2 * Math.PI) / 5;
    return `<path d="M16 16L${pt(a0)}A13.2 13.2 0 0 1 ${pt(a1)}Z" fill="${SKILL_COLORS[k]}" stroke="#f1e4bd" stroke-width="1"/>`;
  });
  const star = "M16 10.2l1.7 4 4.3.4-3.3 2.8 1 4.2L16 19.3l-3.7 2.3 1-4.2L10 14.6l4.3-.4z";
  return `${wedges.join("")}<circle cx="16" cy="16" r="13.7" fill="none" stroke="#e8c35e" stroke-width="2"/><circle cx="16" cy="16" r="6.4" fill="#f6ecd2" stroke="#8a6420" stroke-width="1"/><path d="${star}" fill="#d9a12a" stroke="#8a6420" stroke-width=".7" stroke-linejoin="round"/>`;
}

// seven regions as a little map, one of them lit
function map7() {
  const c = [[19, 19], [19, 8.5], [28.4, 13.7], [28.4, 24.3], [19, 29.5], [9.6, 24.3], [9.6, 13.7]];
  const edges = c.slice(1).map(([x, y]) => `<path d="M19 19L${x} ${y}" />`).join("");
  const ring = c.slice(1).map(([x, y], i) => `<path d="M${x} ${y}L${c[((i + 1) % 6) + 1][0]} ${c[((i + 1) % 6) + 1][1]}" />`).join("");
  const dots = c.map(([x, y], i) => (i === 3 ? "" : `<circle cx="${x}" cy="${y}" r="3.1" fill="#f3e9d0" stroke="#3a2a14" stroke-width="1"/>`)).join("");
  const [lx, ly] = c[3];
  return `<g stroke="#e8dcc0" stroke-width="1.5" opacity=".75">${edges}${ring}</g>${dots}<circle cx="${lx}" cy="${ly}" r="5.8" fill="#e8c35e" stroke="#7a1d12" stroke-width="1.8"/>${pawn(lx - 3.6, ly - 4.4, 7.2, 8.6, "#3a1a10")}`;
}

const pin = `<path d="M19 30.4C11.4 22.4 8.8 18.6 8.8 14a10.2 10.2 0 0 1 20.4 0c0 4.6-2.6 8.4-10.2 16.4z" fill="#f3e9d0" stroke="#5a3a12" stroke-width="1.3" stroke-linejoin="round"/>`;
const slash = `<circle cx="19.5" cy="19.5" r="12" fill="none" stroke="#e5413a" stroke-width="2.8"/><path d="M11 11l17 17" stroke="#e5413a" stroke-width="2.8" stroke-linecap="round"/>`;
const chain = `<g fill="none" stroke="#dfe5ec" stroke-width="2.4"><ellipse cx="4.8" cy="6" rx="3.6" ry="6" transform="rotate(-45 4.8 6)"/><ellipse cx="11" cy="12.2" rx="3.6" ry="6" transform="rotate(-45 11 12.2)"/></g>`;
const chev = (x, y) => `<path d="M${x} ${y}l4.2-3.6-4.2-3.6" fill="none" stroke="#f6d663" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;

// 32 x 32 boxes, one per token id (race:effect)
const GLYPH = {
  "elves:yellow_turn": card("yellow") + use("turn", 6, 6, 26),
  "elves:red_anywhere": card("red") + map7(),
  "elves:skill_any": wheel(),
  "dwarves:landmark_free": use("tile", -2, -2, 18) + use("coin", 7, 7, 24) + slash.replace(/19\.5/g, "19").replace('d="M11 11l17 17"', 'd="M10.6 10.6l16.8 16.8"'),
  "dwarves:landmark_turn": use("tile", -2, -2, 18) + use("turn", 6, 6, 26),
  "dwarves:green_moves": card("green") + use("move", 9, 3, 23) + use("move", 6, 14.5, 23),
  "hobbits:eagle": card("green") + use("eagle", 2, 2, 30),
  "hobbits:blue_unit": card("blue") + pin + pawn(12.8, 6.4, 12.4, 14.4, "#3a2a18"),
  "hobbits:chain_coins": chain + use("coin", 15, 17, 15) + use("coin", 8.5, 18.5, 15) + use("coin", 12, 10, 15),
  "humans:yellow_quest": card("yellow") + use("frodo", 8, 0, 22) + chev(16, 29),
  "humans:red_unit": card("red") + pawn(9, 3, 22, 27) + plus(26.5, 26),
  "humans:discard_double": `<g transform="translate(0 0) rotate(-9 5.5 7.5)"><rect width="11" height="15" rx="1.8" fill="#8d94a0" stroke="#f8eed6" stroke-width="1.1"/><path d="M5.5 3.6v6.4m-2.6-2.4l2.6 2.8 2.6-2.8" fill="none" stroke="#f8eed6" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></g>${use("coin", 6.5, 6.5, 25.5)}<text x="19.3" y="23.6" text-anchor="middle" font-size="10.5" font-weight="800" font-family="Georgia,serif" fill="#5a3a08">×2</text>`,
  "ents:ent_turn": use("turn", 1, 1, 30) + `<path d="M16 9.2c3.4 2.6 4 7.6 0 13.6-4-6-3.4-11 0-13.6z" fill="#7bc46a" stroke="#2a5a22" stroke-width=".9" stroke-linejoin="round"/><path d="M16 12v9.4" stroke="#2a5a22" stroke-width=".9"/>`,
  "ents:ent_fortress": use("fort", 1, 2, 29, 29, "color:#d6dbe4") + use("cross", 3, 3, 26),
  "ents:ent_choice": pawn(9, -1.5, 14, 17, "#f4ead0") + use("cross", 11.5, 1.5, 9.5) + use("mask_x", -2, 13.6, 18) + use("move", 15, 13.6, 18),
  "wizards:wiz_quest": use("frodo", 4, 0, 24) + chev(8.5, 29.5) + chev(17, 29.5),
  "wizards:wiz_place": pawn(-1, 6, 19, 23, "#e9dcc0") + pawn(13, 6, 19, 23, "#f8eed6") + plus(26.5, 5.5, 5.2),
  "wizards:wiz_discard": `<rect x="4" y="22.2" width="24" height="6.4" rx="1.6" fill="#8a6a3a" stroke="#f1e4bd" stroke-width="1"/><path d="M6.4 25.4h19.2" stroke="#f1e4bd" stroke-width=".8" opacity=".7"/><g transform="rotate(-11 15 12)"><rect x="8.6" y="2.8" width="13" height="18" rx="2" fill="${CARD.blue}" stroke="#f8eed6" stroke-width="1.2"/><path d="M15.1 7l1.5 3.2 3.4.4-2.5 2.3.7 3.4-3.1-1.7-3.1 1.7.7-3.4-2.5-2.3 3.4-.4z" fill="#f6d663"/></g><path d="M27 3.2l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" fill="#fff3b8" stroke="#a97a1c" stroke-width=".7" stroke-linejoin="round"/>`,
};

function symbol(race, effect) {
  const [lt, base, dk] = RACE_COLORS[race];
  const glyph = GLYPH[`${race}:${effect}`];
  const emblem = `<use href="#i-${race}" x="21.4" y="6.2" width="17.6" height="17.6" filter="url(#tk-shadow)"/>`;
  return `<symbol id="tk-${race}-${effect}" viewBox="0 0 60 70">
  <path d="${SHIELD}" fill="url(#tk-rim)" stroke="#3a2608" stroke-width="1"/>
  <path d="${INNER}" fill="url(#tk-f-${race})" stroke="url(#tk-bevel)" stroke-width="1.4"/>
  <path d="${INNER}" fill="url(#tk-v-${race})"/>
  <path d="M7.4 9.4Q30 4.2 52.6 9.4V25Q30 31 7.4 25Z" fill="url(#tk-sheen)"/>
  <path d="M10.4 12.4Q30 8.4 49.6 12.4" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width=".9"/>
  <circle cx="30" cy="15.4" r="9.8" fill="${dk}" stroke="url(#tk-rim)" stroke-width="2"/>
  <circle cx="30" cy="15.4" r="8" fill="url(#tk-m-${race})" stroke="#000" stroke-opacity=".35" stroke-width=".6"/>
  ${emblem}
  <g filter="url(#tk-shadow)" transform="translate(13.2 26.6) scale(1.02)">${glyph}</g>
</symbol>`;
}

export function tokenDefs() {
  const grads = RACES.map((r) => {
    const [lt, base, dk] = RACE_COLORS[r];
    return `<linearGradient id="tk-f-${r}" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${lt}"/><stop offset=".4" stop-color="${base}"/><stop offset="1" stop-color="${dk}"/></linearGradient>
<radialGradient id="tk-v-${r}" cx=".5" cy=".62" r=".42"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".75" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="tk-m-${r}" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="${base}"/><stop offset="1" stop-color="${dk}"/></radialGradient>`;
  }).join("\n");
  const symbols = [];
  for (const race of RACES) for (const key of Object.keys(GLYPH).filter((k) => k.startsWith(`${race}:`))) symbols.push(symbol(race, key.split(":")[1]));
  return `<defs>
<linearGradient id="tk-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2c0"/><stop offset=".3" stop-color="#e0b04a"/><stop offset=".55" stop-color="#8e6420"/><stop offset=".8" stop-color="#d8aa48"/><stop offset="1" stop-color="#fbe49a"/></linearGradient>
<linearGradient id="tk-bevel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a1a06"/><stop offset=".5" stop-color="#6a4a18"/><stop offset="1" stop-color="#f6df98"/></linearGradient>
<linearGradient id="tk-sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<filter id="tk-shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy=".8" stdDeviation=".7" flood-color="#000" flood-opacity=".7"/></filter>
${grads}
</defs>
${symbols.join("\n")}`;
}
