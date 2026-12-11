// The 18 Alliance tokens, painted as <symbol>s (id `tk-<race>-<effect>`, viewBox 60 x 70) once per document: an embossed heater shield
// with a glossy gold rim, a field in the Race's colour, the Race emblem as a jewelled crest on top and one bold pictogram of what the
// token does (cream / steel / gold objects with a dark outline, one light from the top left). All drawn here; ids are page-unique
// (`tk-...`). The pictograms are built from small helper symbols (`tk-g-*`: card, turn arrow, coin, Ring, arrow, red X, tower, pin,
// plus badge); only the Race emblems, the Eagle and the Unit standee come from icons.js (#i-<race>, #i-eagle, #i-stand).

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
const INNER = "M8 10Q30 4.9 52 10V35.6Q51 52.8 30 62.8Q9 52.8 8 35.6Z";
const INK = "#1a1006";

// Chapter card faces: [light, dark] and the colour-blind mark printed on the card.
const CARD = { red: ["#ef6a4e", "#9a2414"], green: ["#62c06c", "#1f6a30"], blue: ["#5ea2ea", "#1d4c94"], yellow: ["#ffd75a", "#c48a14"], grey: ["#c4cad4", "#6a7482"] };
const CARD_MARK = {
  red: `<path d="M3.6 5.4l4.8 5.6M8.4 5.4l-4.8 5.6" stroke="#fff6e0" stroke-width="1.8" stroke-linecap="round"/>`,
  green: `<path d="M6 4.6l3.2 6.4H2.8z" fill="#fff6e0"/>`,
  blue: `<rect x="4.3" y="4.4" width="3.4" height="7.2" rx=".9" fill="#fff6e0"/>`,
  yellow: `<circle cx="6" cy="8.2" r="2.8" fill="#fff6e0"/>`,
  grey: `<path d="M6 4.2v6.4M3.4 8.2L6 11l2.6-2.8" fill="none" stroke="#fff6e0" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`,
};

// --- helper symbols (each in its own viewBox), drawn once in tokenDefs()
const f = (n) => +n.toFixed(2);

function turnArrow() {
  // a thick clockwise arrow (as on a "refresh" button), the head at the top pointing right
  const cx = 16, cy = 16.6, r = 9.8, a0 = -28, a1 = 256;
  const p = (a, rr = r) => [cx + rr * Math.cos((a * Math.PI) / 180), cy + rr * Math.sin((a * Math.PI) / 180)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  const arc = `M${f(x0)} ${f(y0)}A${r} ${r} 0 1 1 ${f(x1)} ${f(y1)}`;
  const t = [-Math.sin((a1 * Math.PI) / 180), Math.cos((a1 * Math.PI) / 180)];
  const n = [Math.cos((a1 * Math.PI) / 180), Math.sin((a1 * Math.PI) / 180)];
  const tip = [x1 + t[0] * 8.4, y1 + t[1] * 8.4], b1 = [x1 + n[0] * 6.6 - t[0] * 0.6, y1 + n[1] * 6.6 - t[1] * 0.6], b2 = [x1 - n[0] * 6.6 - t[0] * 0.6, y1 - n[1] * 6.6 - t[1] * 0.6];
  const head = `M${f(tip[0])} ${f(tip[1])}L${f(b1[0])} ${f(b1[1])}L${f(b2[0])} ${f(b2[1])}Z`;
  const [hx0, hy0] = p(10, r - 1.1), [hx1, hy1] = p(110, r - 1.1);
  return `<path d="${arc}" fill="none" stroke="${INK}" stroke-width="8"/><path d="${head}" fill="${INK}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
<path d="${arc}" fill="none" stroke="url(#tk-cream)" stroke-width="5.2"/><path d="${head}" fill="url(#tk-cream)"/>
<path d="M${f(hx0)} ${f(hy0)}A${r - 1.1} ${r - 1.1} 0 0 1 ${f(hx1)} ${f(hy1)}" fill="none" stroke="#7d8ea6" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>`;
}

const HELPERS = {
  // a Chapter card, 12 x 16, per colour
  ...Object.fromEntries(
    Object.keys(CARD).map((c) => [
      `card-${c}`,
      [`0 0 12 16`, `<rect x=".7" y=".7" width="10.6" height="14.6" rx="1.8" fill="url(#tk-c-${c})" stroke="${INK}" stroke-width="1.4"/><rect x="1.7" y="1.7" width="8.6" height="12.6" rx="1" fill="none" stroke="#fff6e0" stroke-width=".9" opacity=".85"/>${CARD_MARK[c]}<path d="M2.2 2.4h7.6" stroke="#fff" stroke-width=".8" opacity=".45"/>`],
    ]),
  ),
  turn: ["0 0 32 32", turnArrow()],
  coin: [
    "0 0 32 32",
    `<circle cx="16" cy="16" r="14.6" fill="${INK}"/><circle cx="16" cy="16" r="13.4" fill="url(#tk-gold)"/><circle cx="16" cy="16" r="12.7" fill="none" stroke="#9a5e0c" stroke-width="1.3" stroke-dasharray="1.1 1.1" opacity=".8"/><circle cx="16" cy="16" r="10" fill="none" stroke="#a0640c" stroke-width="1.3"/><circle cx="15.6" cy="15.6" r="10.2" fill="none" stroke="#fff4b8" stroke-width=".7" opacity=".7"/><path d="M7.4 11.6a9.6 9.6 0 0 1 8-6.4" fill="none" stroke="#fffbe6" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>`,
  ],
  ring: [
    "0 0 32 32",
    `<ellipse cx="16" cy="16" rx="8.6" ry="12.6" transform="rotate(24 16 16)" fill="none" stroke="${INK}" stroke-width="8"/><ellipse cx="16" cy="16" rx="8.6" ry="12.6" transform="rotate(24 16 16)" fill="none" stroke="#b47a14" stroke-width="5.6"/><ellipse cx="16" cy="16" rx="8.6" ry="12.6" transform="rotate(24 16 16)" fill="none" stroke="url(#tk-gold)" stroke-width="3.8"/><path d="M11.6 6.6c2.8-2.6 6.2-2.8 8.4-1.4" fill="none" stroke="#fffbe6" stroke-width="1.5" stroke-linecap="round"/><path d="M13.4 25.6c4 .8 8.6-2.6 10.4-8.4" fill="none" stroke="#7a4a06" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>`,
  ],
  // a steel arrow pointing right (32 x 16), as the movements on the purple cards
  arrow: [
    "0 0 32 16",
    `<path d="M1.6 5.2h5l2.4 1.4H18V1.6L30.6 8 18 14.4V9.4H9l-2.4 1.4h-5l2.2-2.8z" fill="url(#tk-steel)" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><path d="M19.6 4.2L27 8H9.4" fill="none" stroke="#fff" stroke-width="1" stroke-linejoin="round" opacity=".85"/><path d="M19.6 11.8L27 8" stroke="#56647a" stroke-width="1" opacity=".8"/>`,
  ],
  // a bold red X with a dark edge
  x: [
    "0 0 32 32",
    `<path d="M6 6l20 20M26 6L6 26" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M6 6l20 20M26 6L6 26" stroke="#d8261c" stroke-width="5" stroke-linecap="round"/><path d="M6.6 5.4l19.6 19.6M25.4 5.6L5.8 25.2" stroke="#ff8a74" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>`,
  ],
  // a stone Fortress tower (24 x 32), white stone shading to blue-grey on the right
  tower: [
    "0 0 24 32",
    `<path d="M3 30.6l1.4-17H2.4V4.4h4v3h2.8v-3h5.6v3h2.8v-3h4v9.2h-2l1.4 17z" fill="url(#tk-stone)" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M15.8 13.6l1.2 17h2.6l-1.4-17zM17.6 4.4v9.2h2.4V4.4z" fill="#6e7c90" opacity=".55"/><path d="M4.4 13.6h15.2" stroke="${INK}" stroke-width="1.1"/><path d="M9.2 30.6v-4.4a2.8 2.8 0 0 1 5.6 0v4.4z" fill="#2a2420"/><path d="M10.4 17.8h3.2v3.8h-3.2z" fill="#2a2420"/><path d="M4 6v6.4M5.4 16v12" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".9"/>`,
  ],
  // a map pin (24 x 32)
  pin: [
    "0 0 24 32",
    `<path d="M12 30.6C5 22.4 2.2 18.2 2.2 12.6a9.8 9.8 0 0 1 19.6 0c0 5.6-2.8 9.8-9.8 18z" fill="url(#tk-cream)" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12.4" r="5.8" fill="#3a2a18" stroke="#8a96aa" stroke-width=".8"/><path d="M4.6 9.6a8 8 0 0 1 5-5" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/>`,
  ],
  // a chaining banner (16 x 22): dark fabric, gold and light borders, a notched point, two steel chain links
  chain: [
    "0 0 16 22",
    `<path d="M1 .8h14v15.6L8 21.2 1 16.4z" fill="url(#tk-banner)" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/><path d="M2.4 2.2h11.2v13.4L8 19.4l-5.6-3.8z" fill="none" stroke="#e8b84a" stroke-width=".9"/><path d="M3.4 3.2h9.2v11.9L8 18.2l-4.6-3.1z" fill="none" stroke="#f6ecd2" stroke-width=".5" opacity=".7"/><g fill="none" stroke-linecap="round"><g stroke="${INK}" stroke-width="3.2"><rect x="3.2" y="3.6" width="5" height="7.6" rx="2.5" transform="rotate(-38 5.7 7.4)"/><rect x="7.8" y="8.4" width="5" height="7.6" rx="2.5" transform="rotate(-38 10.3 12.2)"/></g><g stroke="url(#tk-steel)" stroke-width="1.7"><rect x="3.2" y="3.6" width="5" height="7.6" rx="2.5" transform="rotate(-38 5.7 7.4)"/><rect x="7.8" y="8.4" width="5" height="7.6" rx="2.5" transform="rotate(-38 10.3 12.2)"/></g></g>`,
  ],
  // a gold "+" badge (16 x 16)
  plus: [
    "0 0 16 16",
    `<circle cx="8" cy="8" r="7.3" fill="${INK}"/><circle cx="8" cy="8" r="6.2" fill="url(#tk-gold)"/><path d="M8 4.2v7.6M4.2 8h7.6" stroke="#4a2c06" stroke-width="2.4" stroke-linecap="round"/><path d="M3.6 6.4a4.8 4.8 0 0 1 3-3" fill="none" stroke="#fffbe6" stroke-width="1" stroke-linecap="round"/>`,
  ],
  // a Landmark tile: a parchment tile with a tower on it (32 x 26)
  tile: [
    "0 0 32 26",
    `<rect x="1.4" y="11" width="29.2" height="14" rx="2.4" fill="url(#tk-parch)" stroke="${INK}" stroke-width="1.5"/><rect x="3" y="12.6" width="26" height="10.8" rx="1.2" fill="none" stroke="#7a5420" stroke-width=".8"/><path d="M3.2 13.2h25.6" stroke="#fff6dc" stroke-width=".8" opacity=".8"/><path d="M15.4 1.2v6" stroke="${INK}" stroke-width="1"/><path d="M15.4 1.2l5 1.6-5 1.6z" fill="#d8261c" stroke="${INK}" stroke-width=".7" stroke-linejoin="round"/><path d="M10.8 21.6l.9-9.4h-1.6V5.6h2.8v2h2.2v-2h2.4v2h2.2v-2h2.8v6.6h-1.6l.9 9.4z" fill="url(#tk-stone)" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/><path d="M14.4 21.6v-2.8a1.6 1.6 0 0 1 3.2 0v2.8z" fill="#2a2420"/><path d="M11.4 7v4.6" stroke="#fff" stroke-width=".9" stroke-linecap="round"/>`,
  ],
};

// --- pictogram pieces, placed in the 32 x 32 glyph box
const at = (id, x, y, w, h, extra = "") => `<use href="#${id}" x="${x}" y="${y}" width="${w}" height="${h}"${extra}/>`;
const card = (c, x = 0, y = 0, rot = -10, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot} 6 8) scale(${s})">${at(`tk-g-card-${c}`, 0, 0, 12, 16)}</g>`;
const turn = (x, y, s) => at("tk-g-turn", x, y, s, s);
const coin = (x, y, s, label = "", fs = 0.5) =>
  at("tk-g-coin", x, y, s, s) + (label ? `<text x="${f(x + s / 2)}" y="${f(y + s * 0.66)}" text-anchor="middle" font-size="${f(s * fs)}" font-weight="900" font-family="Georgia,serif" fill="#4a2a04">${label}</text>` : "");
const ring = (x, y, s) => at("tk-g-ring", x, y, s, s);
const arrow = (x, y, w) => at("tk-g-arrow", x, y, w, w / 2);
const cross = (x, y, s) => at("tk-g-x", x, y, s, s);
const tower = (x, y, h) => at("tk-g-tower", x, y, (h * 3) / 4, h);
const pin = (x, y, h) => at("tk-g-pin", x, y, (h * 3) / 4, h);
const plus = (x, y, s = 11) => at("tk-g-plus", x, y, s, s);
const tile = (x, y, w) => at("tk-g-tile", x, y, w, (w * 26) / 32);
const stand = (x, y, h) => at("i-stand", x, y, (h * 32) / 40, h);

// five Skill colours as a jewelled wheel: the "any Skill" wildcard
function wheel() {
  const keys = ["ruse", "strength", "courage", "knowledge", "leadership"];
  const pt = (a, r) => `${f(16 + r * Math.cos(a))} ${f(16 + r * Math.sin(a))}`;
  const wedges = keys.map((k, i) => {
    const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / 5 - Math.PI / 5;
    const a1 = a0 + (2 * Math.PI) / 5;
    return `<path d="M16 16L${pt(a0, 13)}A13 13 0 0 1 ${pt(a1, 13)}Z" fill="${SKILL_COLORS[k]}" stroke="${INK}" stroke-width=".9"/>`;
  });
  const star = "M16 7.4l2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6-4.6-4.1 6.1-.6z";
  return `<circle cx="16" cy="16" r="15.4" fill="${INK}"/>${wedges.join("")}<circle cx="16" cy="16" r="13" fill="url(#tk-gloss)"/><circle cx="16" cy="16" r="14" fill="none" stroke="url(#tk-rim)" stroke-width="2"/><path d="${star}" fill="url(#tk-cream)" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`;
}

// 32 x 32 boxes, one per token id (race:effect)
const GLYPH = {
  "elves:yellow_turn": card("yellow", 0, 1) + turn(5, 4, 26),
  "elves:red_anywhere": card("red", 0, 1) + pin(13.4, -0.6, 24) + stand(6.6, 12.4, 17.6),
  "elves:skill_any": `<g transform="translate(1.6 .4) scale(.9)">${wheel()}</g>`,
  "dwarves:landmark_free": tile(-1.4, -1.6, 21) + coin(10.4, 7.4, 20) + cross(11, 8, 19),
  "dwarves:landmark_turn": tile(-1.4, -1.6, 21) + turn(7, 5, 24.6),
  "dwarves:green_moves": card("green", 0, 1) + arrow(8, 5.4, 23) + arrow(5.4, 15.6, 23),
  "hobbits:eagle": at("i-eagle", 1, -1, 30, 30) + plus(21.6, 15.6, 10.6),
  "hobbits:blue_unit": card("blue", 0, 1) + stand(10.4, 2.4, 25) + plus(21.8, 12.6, 10.6),
  "hobbits:chain_coins": at("tk-g-chain", -0.4, -1.4, 15.6, 21.4) + coin(9.6, 6.6, 22, "3", 0.58),
  "humans:yellow_quest": card("yellow", 0, 1) + ring(8, 3.6, 24),
  "humans:red_unit": card("red", 0, 1) + stand(10.4, 2.4, 25) + plus(21.8, 12.6, 10.6),
  "humans:discard_double": card("grey", 0, 1) + coin(7, 5, 24) + `<text x="19" y="21.4" text-anchor="middle" font-size="11" font-weight="900" font-family="Georgia,serif" fill="#4a2a04">×2</text>`,
  "ents:ent_turn": turn(2, 0, 29),
  "ents:ent_fortress": tower(6, -0.4, 28) + cross(9.4, 8.4, 19),
  "ents:ent_choice":
    stand(-1.6, -0.4, 15) + cross(-0.8, 3.2, 10.4) + coin(20, 0.4, 12.6) + cross(21.1, 1.5, 10.4) + arrow(6.4, 19.4, 19.6) + `<g transform="translate(15.2 12.4)"><rect x="-6" y="-5.2" width="12" height="10.4" rx="2.8" fill="url(#tk-cream)" stroke="${INK}" stroke-width="1.3"/><text y="3.5" text-anchor="middle" font-size="9" font-weight="900" font-family="Georgia,serif" fill="#2a1a08">3×</text></g>`,
  "wizards:wiz_quest": ring(-3, 4.6, 20.4) + ring(14.4, 4.6, 20.4),
  "wizards:wiz_place": stand(3, 3, 23) + stand(13.6, 3, 23) + plus(22.6, 0, 10.6),
  "wizards:wiz_discard": card("grey", 3, 10, -14) + card("grey", 10, 11, 4) + card("blue", 9.4, -1, 10, 1.25) + `<path d="M27.4 1l1.3 3.3 3.3 1.3-3.3 1.3-1.3 3.3-1.3-3.3-3.3-1.3 3.3-1.3z" fill="#fff6c0" stroke="${INK}" stroke-width=".8" stroke-linejoin="round"/>`,
};

function symbol(race, effect) {
  const glyph = GLYPH[`${race}:${effect}`];
  return `<symbol id="tk-${race}-${effect}" viewBox="0 0 60 70">
<path d="${SHIELD}" fill="url(#tk-rim)" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
<path d="M6.2 8.3Q30 2.4 53.8 8.3" fill="none" stroke="#fff8d8" stroke-width=".9" stroke-linecap="round" opacity=".8"/>
<path d="${INNER}" fill="url(#tk-f-${race})" stroke="${INK}" stroke-width="1.1"/>
<path d="${INNER}" fill="url(#tk-v)"/>
<path d="${INNER}" fill="none" stroke="url(#tk-bevel)" stroke-width="1.6" transform="translate(30 36) scale(.955) translate(-30 -36)"/>
<path d="M9 11Q30 6.2 51 11V22Q30 17 9 26Z" fill="url(#tk-sheen)"/>
<circle cx="30" cy="16.2" r="10.4" fill="${INK}"/><circle cx="30" cy="16.2" r="9.6" fill="url(#tk-rim)"/>
<circle cx="30" cy="16.2" r="7.6" fill="url(#tk-m-${race})" stroke="${INK}" stroke-width=".8"/>
<use href="#i-${race}" x="21.8" y="8" width="16.4" height="16.4"/>
<path d="M24.4 12.4a7 7 0 0 1 6.6-3.8" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".55"/>
<g filter="url(#tk-shadow)" transform="translate(13.2 26.2) scale(1.05)">${glyph}</g>
</symbol>`;
}

export function tokenDefs() {
  const grads = RACES.map((r) => {
    const [lt, base, dk] = RACE_COLORS[r];
    return `<radialGradient id="tk-f-${r}" cx=".36" cy=".26" r=".9"><stop offset="0" stop-color="${lt}"/><stop offset=".45" stop-color="${base}"/><stop offset="1" stop-color="${dk}"/></radialGradient>
<radialGradient id="tk-m-${r}" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="${base}"/><stop offset="1" stop-color="${dk}"/></radialGradient>`;
  }).join("\n");
  const cards = Object.entries(CARD)
    .map(([c, [lt, dk]]) => `<linearGradient id="tk-c-${c}" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="${lt}"/><stop offset="1" stop-color="${dk}"/></linearGradient>`)
    .join("");
  const helpers = Object.entries(HELPERS)
    .map(([k, [vb, body]]) => `<symbol id="tk-g-${k}" viewBox="${vb}" overflow="visible">${body}</symbol>`)
    .join("\n");
  const symbols = [];
  for (const race of RACES) for (const key of Object.keys(GLYPH).filter((k) => k.startsWith(`${race}:`))) symbols.push(symbol(race, key.split(":")[1]));
  return `<defs>
<linearGradient id="tk-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".22" stop-color="#f2c85a"/><stop offset=".55" stop-color="#c98a22"/><stop offset=".8" stop-color="#8a5410"/><stop offset="1" stop-color="#5a3206"/></linearGradient>
<linearGradient id="tk-bevel" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
<radialGradient id="tk-v" cx=".5" cy=".62" r=".6"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
<linearGradient id="tk-sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="tk-gloss" cx=".4" cy=".2" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="tk-cream" x1="0" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#f4ecd8"/><stop offset="1" stop-color="#a9b6c8"/></linearGradient>
<radialGradient id="tk-gold" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff2a6"/><stop offset=".45" stop-color="#f3c23c"/><stop offset="1" stop-color="#b8760e"/></radialGradient>
<linearGradient id="tk-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#cdd6e2"/><stop offset="1" stop-color="#7c8ca2"/></linearGradient>
<linearGradient id="tk-stone" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#d4dae4"/><stop offset="1" stop-color="#8c98aa"/></linearGradient>
<linearGradient id="tk-banner" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#3e4a7e"/><stop offset="1" stop-color="#141a3a"/></linearGradient>
<linearGradient id="tk-parch" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#f2dca4"/><stop offset="1" stop-color="#b08a4a"/></linearGradient>
<filter id="tk-shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx=".4" dy="1" stdDeviation=".8" flood-color="#000" flood-opacity=".65"/></filter>
${cards}
${grads}
</defs>
${helpers}
${symbols.join("\n")}`;
}
