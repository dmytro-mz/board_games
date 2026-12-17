// The cards, drawn as SVG in the mood of the box: dark, saturated and slightly sinister. Four suits (dagger, potion, helm,
// axe), each a colour with its own cloaked character, and the two Jesters that are the Wild cards. The cards have a
// rough black ink frame, the value in a bright old-style numeral and the suit's little emblem in the corner. The back is a
// laughing red face. All art is our own; the characters and emblems live once in a hidden <svg> of <symbol>s and the cards
// <use> them. Meeples (the players' pieces) are busts in line art on a coloured silhouette.

import { h } from "/static/shared/dom.js";

export const SUIT_KEYS = ["dagger", "potion", "helm", "axe"];
const RANKS = [-3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9];
export const isWild = (c) => c >= 48;
export const suitOf = (c) => (c < 48 ? Math.floor(c / 12) : -1);
export const rankOf = (c) => (c < 48 ? RANKS[c % 12] : c === 48 ? 0 : 10);
export const cardOf = (suit, rank) => suit * 12 + RANKS.indexOf(rank);
export const num = (n) => (n < 0 ? `−${-n}` : String(n));
export const cardName = (c, suits) => (isWild(c) ? `Jester ${rankOf(c)}` : `${suits?.[suitOf(c)] || SUIT_KEYS[suitOf(c)]} ${num(rankOf(c))}`);

// Hand order: Jesters first, then the suits, each from high to low.
export const handOrder = (c) => (isWild(c) ? -20 + rankOf(c) / 20 : suitOf(c) * 20 + (10 - rankOf(c)));

// ------------------------------------------------------------------ the ink frame
// A hand-inked looking black border: the inner edge of the frame wobbles. Seeded, so every card has the same one.
function frameSymbol() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pts = [];
  const x0 = 4.2, y0 = 4.2, x1 = 95.8, y1 = 135.8;
  const wob = () => 0.2 + rnd() * 2.9;
  for (let x = x0; x < x1; x += 4.5) pts.push([x, y0 + wob()]);
  for (let y = y0; y < y1; y += 4.5) pts.push([x1 - wob(), y]);
  for (let x = x1; x > x0; x -= 4.5) pts.push([x, y1 - wob()]);
  for (let y = y1; y > y0; y -= 4.5) pts.push([x0 + wob(), y]);
  const inner = `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L")}Z`;
  return `<symbol id="sf-frame" viewBox="0 0 100 140"><path fill-rule="evenodd" fill="#0b0708" d="M9 0H91Q100 0 100 9V131Q100 140 91 140H9Q0 140 0 131V9Q0 0 9 0Z ${inner}"/></symbol>`;
}

// A character: shapes in a 100 x 140 box, drawn to be seen small. (Hand-made, one per suit, and the Jester.)
const FIGURES = {
  // dagger: a hooded figure in a long indigo cloak, a bird-beak mask and a thin blade
  0: `
    <path d="M40 60C28 74 24 100 18 130H86C80 102 76 76 62 60Z" fill="url(#sf-g-cloak0)"/>
    <path d="M40 60C36 86 32 110 30 130M62 60C64 88 70 112 76 130M51 70C50 92 50 112 52 130" stroke="#150f45" stroke-width="2" fill="none" opacity=".7"/>
    <path d="M51 26C37 26 32 44 37 62H66C70 44 65 26 51 26Z" fill="url(#sf-g-hood0)"/>
    <path d="M51 32C43 32 41 44 43 56H61C63 44 59 32 51 32Z" fill="#241039"/>
    <circle cx="52" cy="46" r="8.5" fill="#efe0bd"/>
    <path d="M45 48L26 62L47 56Z" fill="#e7d5aa" stroke="#7b6a43" stroke-width="1"/>
    <circle cx="51" cy="44" r="2.2" fill="#1a0e22"/>
    <path d="M58 74C62 82 60 90 54 94" stroke="#3d2f93" stroke-width="7" stroke-linecap="round" fill="none"/>
    <circle cx="53" cy="95" r="4.4" fill="#d9b48c"/>
    <path d="M50 96L42 125L46 127L55 99Z" fill="url(#sf-g-steel)" stroke="#2a3140" stroke-width="1"/>
    <path d="M43 94H61L60 99H45Z" fill="#e6b84a" stroke="#7a4f08" stroke-width="1"/>`,
  // potion: a gaunt cook stirring a steaming cauldron
  1: `
    <path d="M26 112C26 86 30 64 46 58L62 58C74 62 76 84 72 112Z" fill="url(#sf-g-coat1)"/>
    <path d="M36 112L38 72M60 112L58 72" stroke="#2b0d12" stroke-width="2" opacity=".55"/>
    <path d="M38 92H64L66 112H36Z" fill="#e9dcb2" opacity=".9"/>
    <circle cx="50" cy="46" r="10.5" fill="#cfe0a6"/>
    <path d="M40 41C41 28 59 28 60 41Z" fill="#f4efe0" stroke="#bdb594" stroke-width="1"/>
    <path d="M47 47L45 56L52 53Z" fill="#b9c98f"/>
    <path d="M44 44.5h3M54 44.5h3" stroke="#1d1a10" stroke-width="2" stroke-linecap="round"/>
    <path d="M45 58Q50 62 56 58" stroke="#3b2a1a" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <path d="M64 78L36 118" stroke="#7a4a24" stroke-width="3.4" stroke-linecap="round"/>
    <ellipse cx="34" cy="121" rx="5" ry="3.4" transform="rotate(-48 34 121)" fill="#8f5b2e"/>
    <circle cx="65" cy="78" r="4.6" fill="#cfe0a6"/>
    <path d="M16 108H86L84 118C82 134 20 134 18 118Z" fill="url(#sf-g-pot1)" stroke="#0f1a1c" stroke-width="1.5"/>
    <ellipse cx="51" cy="108" rx="35" ry="8.5" fill="#1d2d30" stroke="#0f1a1c" stroke-width="1.5"/>
    <ellipse cx="51" cy="108.5" rx="30" ry="6" fill="#8fc43c"/>
    <path d="M30 108q4-3 9 0M54 106q5-3 11 1" stroke="#d5f08a" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M30 96q-4-6 1-10t0-9M70 98q4-6-1-10t0-9" stroke="#fff" stroke-opacity=".35" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  // helm: a guard in a bronze helmet and a green cloak with a long spear
  2: `
    <path d="M28 130C30 92 34 70 38 60L66 60C72 72 76 100 78 130Z" fill="url(#sf-g-cape2)"/>
    <path d="M20 132L80 36" stroke="#6a4a22" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M80 36L74 52L88 44Z" fill="url(#sf-g-steel)" stroke="#2a3140" stroke-width="1" transform="rotate(-8 80 40)"/>
    <path d="M36 60H66L68 100H34Z" fill="url(#sf-g-bronze)" stroke="#5b3a12" stroke-width="1.2"/>
    <path d="M38 70H64M37 80H65M36 90H66" stroke="#5b3a12" stroke-width="1.4" opacity=".7"/>
    <path d="M34 100H68L72 124H30Z" fill="#2f7a3e"/>
    <path d="M38 100L36 124M46 100L45 124M55 100L55 124M64 100L66 124" stroke="#123b1c" stroke-width="1.6" opacity=".6"/>
    <circle cx="51" cy="52" r="9" fill="#e2b98c"/>
    <path d="M37 52C36 32 66 32 65 52L69 56H33Z" fill="url(#sf-g-bronze)" stroke="#5b3a12" stroke-width="1.4"/>
    <path d="M47 56V47M55 56V47" stroke="#4a2f0d" stroke-width="2"/>
    <path d="M51 28C44 22 52 14 60 20C56 20 55 24 51 28Z" fill="#c8332a"/>
    <path d="M63 84C70 88 70 96 62 98" stroke="#e2b98c" stroke-width="6" stroke-linecap="round" fill="none"/>`,
  // axe: a hooded executioner with a great axe and a chopping block
  3: `
    <path d="M34 62L66 62L74 126H26Z" fill="url(#sf-g-tunic3)"/>
    <path d="M40 78H62L66 126H36Z" fill="#b2651e" opacity=".92"/>
    <path d="M40 78H62" stroke="#4d2a0a" stroke-width="1.6"/>
    <path d="M50 20C58 30 66 44 63 60H37C34 44 42 30 50 20Z" fill="url(#sf-g-hood3)"/>
    <path d="M42 46H47V51H42ZM53 46H58V51H53Z" fill="#12100c"/>
    <path d="M43 56Q50 62 58 56" stroke="#f2e4c0" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M71 56L28 122" stroke="#6a4420" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M12 104C18 90 38 90 44 108C34 104 22 108 12 104Z" fill="url(#sf-g-steel)" stroke="#232a36" stroke-width="1.3" transform="rotate(16 28 100)"/>
    <path d="M14 126H46L44 134H16Z" fill="#6a3f1c"/>
    <ellipse cx="30" cy="126" rx="16" ry="4.4" fill="#8a5a2a" stroke="#3b2310" stroke-width="1"/>
    <circle cx="68" cy="66" r="5" fill="#2d6a3a"/><circle cx="46" cy="94" r="5" fill="#2d6a3a"/>`,
  // the Jester: a three-horned cap, a grin and a harlequin coat
  J: `
    <path d="M30 56C14 52 8 38 12 24C26 30 36 40 40 54Z" fill="#1fb5a5" stroke="#0a5a52" stroke-width="1.2"/>
    <path d="M44 50C42 34 46 18 52 8C58 20 60 36 58 50Z" fill="#d63a85" stroke="#7a1749" stroke-width="1.2"/>
    <path d="M62 54C66 40 76 30 90 24C94 38 86 52 70 56Z" fill="#f2c230" stroke="#8a6600" stroke-width="1.2"/>
    <g fill="url(#sf-gold)" stroke="#7a4f08" stroke-width="1"><circle cx="12" cy="24" r="4.4"/><circle cx="52" cy="8" r="4.4"/><circle cx="90" cy="24" r="4.4"/></g>
    <circle cx="51" cy="64" r="14" fill="#cfe9b8" stroke="#3d5a2a" stroke-width="1.2"/>
    <path d="M38 52Q51 46 64 52L62 56Q51 52 40 56Z" fill="#3b2f93"/>
    <path d="M43 62L48 65M59 62L54 65" stroke="#1a1a12" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M40 70Q51 84 62 70Q51 74 40 70Z" fill="#2a0c14" stroke="#2a0c14" stroke-width="2" stroke-linejoin="round"/>
    <path d="M44 72L45 75M50 73L50 77M56 72L55 75" stroke="#fff6dc" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M32 84L40 78L51 82L62 78L70 84L66 92H36Z" fill="#fff" stroke="#999" stroke-width="1"/>
    <path d="M36 90H66L62 120H40Z" fill="#7a2fb0"/>
    <path d="M44 90L40 120M58 90L62 120" stroke="#f2c230" stroke-width="3.4"/>
    <path d="M51 90V120" stroke="#1fb5a5" stroke-width="3.4"/>
    <path d="M36 90L16 104M66 90L86 82" stroke="#d63a85" stroke-width="7" stroke-linecap="round"/>
    <circle cx="15" cy="105" r="4.4" fill="#cfe9b8"/><circle cx="87" cy="81" r="4.4" fill="#cfe9b8"/>
    <path d="M42 120L30 130Q24 134 26 128M60 120L72 130Q78 134 76 126" stroke="#1fb5a5" stroke-width="6" stroke-linecap="round" fill="none"/>`,
};

// The suit emblems (corner index and the small pictures): a dagger, a poison bottle, a helmet, an axe.
const EMBLEMS = `
    <symbol id="sf-s0" viewBox="0 0 100 100"><path d="M50 3L60 16V62H40V16Z" fill="currentColor"/><path d="M50 12V58" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/><rect x="24" y="62" width="52" height="9" rx="4.5" fill="currentColor"/><rect x="45" y="71" width="10" height="17" rx="3" fill="currentColor"/><circle cx="50" cy="93" r="6" fill="currentColor"/></symbol>
    <symbol id="sf-s1" viewBox="0 0 100 100"><rect x="38" y="4" width="24" height="14" rx="4" fill="currentColor"/><path d="M42 18H58V32C78 42 86 56 84 74C82 90 70 97 50 97C30 97 18 90 16 74C14 56 22 42 42 32Z" fill="currentColor"/><circle cx="50" cy="66" r="12" fill="#000" fill-opacity=".55"/><path d="M44 62h4M52 62h4M46 72h8" stroke="#fff" stroke-opacity=".85" stroke-width="3" stroke-linecap="round"/><path d="M28 54C30 46 36 42 42 40" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round" fill="none"/></symbol>
    <symbol id="sf-s2" viewBox="0 0 100 100"><path d="M18 92V48C18 22 32 8 50 8C68 8 82 22 82 48V92Z" fill="currentColor"/><path d="M24 52H76V60H54V90H46V60H24Z" fill="#000" fill-opacity=".55"/><path d="M30 24C36 17 42 13 50 13" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round" fill="none"/></symbol>
    <symbol id="sf-s3" viewBox="0 0 100 100"><path d="M52 18L58 94" stroke="currentColor" stroke-width="9" stroke-linecap="round"/><path d="M52 14C30 4 8 16 6 42C18 38 30 40 38 52C52 44 62 30 52 14Z" fill="currentColor"/><path d="M52 14C62 30 52 44 38 52" stroke="#000" stroke-opacity=".35" stroke-width="3" fill="none"/><path d="M14 30C24 22 34 22 42 26" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round" fill="none"/></symbol>
    <symbol id="sf-jester" viewBox="0 0 100 100"><path d="M10 70C4 46 10 26 24 16C26 34 36 46 44 54ZM56 54C56 36 52 22 50 8C60 18 66 36 64 54ZM66 52C74 40 82 30 94 24C98 44 88 62 70 66Z" fill="currentColor"/><circle cx="24" cy="16" r="6" fill="currentColor"/><circle cx="50" cy="8" r="6" fill="currentColor"/><circle cx="94" cy="24" r="5" fill="currentColor"/><rect x="14" y="68" width="72" height="16" rx="8" fill="currentColor"/></symbol>
    <symbol id="sf-star" viewBox="0 0 20 20"><path d="M10 0L12.2 7.8L20 10L12.2 12.2L10 20L7.8 12.2L0 10L7.8 7.8Z" fill="currentColor"/></symbol>`;

// The players' pieces: a bust (a knight, a viking, a witch, a queen, an archer) as line art on a coloured silhouette.
const MEEPLES = `
    <symbol id="sf-bust" viewBox="0 0 100 100"><path d="M8 95C8 74 22 66 33 62C24 56 22 44 27 33C32 19 46 12 58 14C74 16 84 30 80 45C78 54 73 59 67 62C79 66 92 75 92 95Z" fill="currentColor"/></symbol>
    <symbol id="sf-m0" viewBox="0 0 100 100"><use href="#sf-bust"/><g fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M30 60V40C30 26 40 20 52 20C64 20 72 28 72 40V60"/><path d="M30 42H72M38 42V58M46 42V58M54 42V58M62 42V58"/><path d="M58 20C66 10 78 12 82 20C74 16 68 18 66 24"/><path d="M26 94L48 76H72L94 94"/></g></symbol>
    <symbol id="sf-m1" viewBox="0 0 100 100"><use href="#sf-bust"/><g fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M32 40C32 28 42 22 52 22C62 22 70 28 70 40"/><path d="M30 38H72M26 24L32 40M76 24L70 40"/><path d="M34 48C32 62 38 74 52 78C66 74 70 62 68 48"/><path d="M44 58Q52 62 60 58M40 70Q52 84 64 70"/></g></symbol>
    <symbol id="sf-m2" viewBox="0 0 100 100"><use href="#sf-bust"/><g fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M22 44H80M34 44C38 28 46 16 54 6C60 18 64 30 68 44"/><path d="M36 50C32 66 28 80 20 92M46 54C44 70 40 82 36 94M60 52C64 68 70 80 78 92"/></g></symbol>
    <symbol id="sf-m3" viewBox="0 0 100 100"><use href="#sf-bust"/><g fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M34 46C32 24 54 14 66 28L70 46"/><path d="M30 46H72"/><path d="M40 50C40 62 44 70 52 72"/><path d="M80 34V60M72 40V62M88 40V62"/></g></symbol>
    <symbol id="sf-m4" viewBox="0 0 100 100"><use href="#sf-bust"/><g fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 46C34 42 62 42 82 46M30 44C36 28 48 14 60 4C62 20 66 32 70 44"/><path d="M34 52C30 66 26 78 18 92M44 56C42 70 38 82 32 94M62 54C66 68 72 80 80 92"/></g></symbol>`;

const GRADS = `
    <linearGradient id="sf-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c4"/><stop offset=".5" stop-color="#e6b84a"/><stop offset="1" stop-color="#a8741a"/></linearGradient>
    <linearGradient id="sf-g-steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f1f4f8"/><stop offset=".5" stop-color="#a9b3c1"/><stop offset="1" stop-color="#626c7b"/></linearGradient>
    <linearGradient id="sf-g-bronze" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0cd7e"/><stop offset=".55" stop-color="#b98230"/><stop offset="1" stop-color="#6e4a16"/></linearGradient>
    <linearGradient id="sf-g-cloak0" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6a58d0"/><stop offset="1" stop-color="#241a66"/></linearGradient>
    <linearGradient id="sf-g-hood0" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2554a"/><stop offset="1" stop-color="#8a1e2c"/></linearGradient>
    <linearGradient id="sf-g-coat1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8d2a3a"/><stop offset="1" stop-color="#3f1020"/></linearGradient>
    <linearGradient id="sf-g-pot1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4d7a76"/><stop offset="1" stop-color="#1b2f31"/></linearGradient>
    <linearGradient id="sf-g-cape2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3f9a4e"/><stop offset="1" stop-color="#14401f"/></linearGradient>
    <linearGradient id="sf-g-tunic3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a58b8"/><stop offset="1" stop-color="#1a1f58"/></linearGradient>
    <linearGradient id="sf-g-hood3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a9a46"/><stop offset="1" stop-color="#34501f"/></linearGradient>
    <radialGradient id="sf-bg0" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#4a98f2"/><stop offset=".6" stop-color="#1f56c0"/><stop offset="1" stop-color="#0c2060"/></radialGradient>
    <radialGradient id="sf-bg1" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#ffc83a"/><stop offset=".6" stop-color="#d98a14"/><stop offset="1" stop-color="#6b3608"/></radialGradient>
    <radialGradient id="sf-bg2" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#7cc24a"/><stop offset=".6" stop-color="#2f7a2e"/><stop offset="1" stop-color="#0d3a1a"/></radialGradient>
    <radialGradient id="sf-bg3" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#f25a3a"/><stop offset=".6" stop-color="#b8241e"/><stop offset="1" stop-color="#4f0a10"/></radialGradient>
    <radialGradient id="sf-bgj" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#9a9aa6"/><stop offset=".6" stop-color="#5a5a68"/><stop offset="1" stop-color="#25252e"/></radialGradient>
    <radialGradient id="sf-backglow" cx=".5" cy=".5" r=".7"><stop offset="0" stop-color="#2a1216"/><stop offset="1" stop-color="#0b0607"/></radialGradient>
    <pattern id="sf-speck" width="26" height="26" patternUnits="userSpaceOnUse"><g fill="#000" opacity=".22"><circle cx="4" cy="6" r="1"/><circle cx="17" cy="3" r=".7"/><circle cx="22" cy="15" r="1.2"/><circle cx="9" cy="20" r=".8"/><circle cx="14" cy="12" r=".6"/></g></pattern>
    <pattern id="sf-swirl" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M3 17C3 8 14 4 20 10C26 16 18 24 12 20C8 17 11 12 15 14" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="1.6"/></pattern>`;

const figureSymbols = () =>
  Object.entries(FIGURES)
    .map(([k, body]) => `<symbol id="sf-f${k}" viewBox="0 0 100 140">${body}</symbol>`)
    .join("");

const DEFS = `
<svg id="sf-defs" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs><clipPath id="sf-clip"><rect width="100" height="140" rx="9"/></clipPath>${GRADS}${EMBLEMS}${MEEPLES}${frameSymbol()}${figureSymbols()}</defs>
</svg>`;

export function installDefs() {
  if (document.getElementById("sf-defs")) return;
  document.body.insertAdjacentHTML("afterbegin", DEFS);
}

const use = (id, x, y, w, extra = "", hgt = w) => `<use href="#${id}" x="${x}" y="${y}" width="${w}" height="${hgt}" ${extra}/>`;

function numberFace(c) {
  const s = suitOf(c);
  const k = rankOf(c);
  const txt = num(k);
  const size = txt.length > 1 ? 23 : 28;
  const idx = (rot) => `<g ${rot ? 'transform="rotate(180 50 70)"' : ""}><text class="idx" x="${txt.length > 1 ? 15.5 : 14.5}" y="29" text-anchor="middle" style="font-size:${size}px">${txt}</text>${use(`sf-s${s}`, 8.5, 33, 13, 'class="emb"')}</g>`;
  return `<rect class="bg" x="0" y="0" width="100" height="140" rx="9" fill="url(#sf-bg${s})"/>
<rect x="0" y="0" width="100" height="140" rx="9" fill="url(#sf-swirl)"/>
<rect x="0" y="0" width="100" height="140" rx="9" fill="url(#sf-speck)"/>
<g clip-path="url(#sf-clip)"><g transform="translate(-9 -20) scale(1.18)">${use(`sf-f${s}`, 0, 0, 100, "", 140)}</g></g>
${use("sf-frame", 0, 0, 100, "", 140)}
${idx(false)}${idx(true)}`;
}

function wildFace(c) {
  const k = rankOf(c);
  const idx = (rot) =>
    `<g ${rot ? 'transform="rotate(180 50 70)"' : ""}><text class="idx wild" x="${k > 9 ? 15.5 : 14.5}" y="29" text-anchor="middle" style="font-size:${k > 9 ? 23 : 28}px">${k}</text>${use("sf-jester", 8, 33, 14, 'class="emb"')}</g>`;
  return `<rect x="0" y="0" width="100" height="140" rx="9" fill="url(#sf-bgj)"/>
<rect x="0" y="0" width="100" height="140" rx="9" fill="url(#sf-swirl)"/>
<rect x="0" y="0" width="100" height="140" rx="9" fill="url(#sf-speck)"/>
<g clip-path="url(#sf-clip)"><g transform="translate(-9 -20) scale(1.18)">${use("sf-fJ", 0, 0, 100, "", 140)}</g></g>
${use("sf-frame", 0, 0, 100, "", 140)}
${idx(false)}${idx(true)}`;
}

// The back: a laughing red face on black with a thin orange frame.
const BACK = `<rect x="0" y="0" width="100" height="140" rx="9" fill="url(#sf-backglow)"/>
<rect x="0" y="0" width="100" height="140" rx="9" fill="url(#sf-speck)"/>
<rect x="9" y="9" width="82" height="122" rx="6" fill="none" stroke="#f08a24" stroke-width="1.8"/>
<rect x="13" y="13" width="74" height="114" rx="4" fill="none" stroke="#f08a24" stroke-opacity=".45" stroke-width="1"/>
<path d="M50 24C70 24 80 40 78 62C76 82 66 96 50 96C34 96 24 82 22 62C20 40 30 24 50 24Z" fill="#d0281f" stroke="#ff7a3a" stroke-width="2"/>
<path d="M28 44L46 54M72 44L54 54" stroke="#0b0607" stroke-width="5" stroke-linecap="round"/>
<path d="M34 50Q38 54 44 52M66 50Q62 54 56 52" stroke="#ffd45a" stroke-width="2.4" stroke-linecap="round" fill="none"/>
<path d="M24 66Q50 112 76 66Q50 78 24 66Z" fill="#150507" stroke="#150507" stroke-width="3" stroke-linejoin="round"/>
<path d="M32 70L35 77M42 74L44 83M50 75L50 85M58 74L56 83M68 70L65 77" stroke="#ffe27a" stroke-width="3.4" stroke-linecap="round"/>
<path d="M30 118H70" stroke="#f08a24" stroke-opacity=".5" stroke-width="1.4"/>
${use("sf-star", 16, 16, 7, 'color="#f08a24"')}${use("sf-star", 77, 117, 7, 'color="#f08a24"')}`;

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
  el.innerHTML = svg(`${BACK}${use("sf-frame", 0, 0, 100, "", 140)}`, "art");
  return el;
}

// A score-pile card as a small chip: its value on the colour of its suit with its emblem (the Jesters are grey).
export function chipEl(c, cls = "") {
  const el = h("span", { class: `chip-card s${suitOf(c)}${isWild(c) ? " wild" : ""}${rankOf(c) < 0 ? " neg" : ""} ${cls}`.trim(), "data-card": c, title: cardName(c) });
  el.innerHTML = `<b>${num(rankOf(c))}</b><svg viewBox="0 0 100 100" aria-hidden="true"><use href="#${isWild(c) ? "sf-jester" : `sf-s${suitOf(c)}`}"/></svg>`;
  return el;
}

// The emblem of a suit as a small inline picture (status bar, rule book).
export function suitIcon(s, cls = "") {
  const el = h("span", { class: `suit-ico s${s} ${cls}`.trim(), "aria-hidden": "true" });
  el.innerHTML = `<svg viewBox="0 0 100 100"><use href="#sf-s${s}"/></svg>`;
  return el;
}

// A player's piece: the bust of a knight, a viking, a witch, a queen or an archer in the player's colour.
export const MEEPLE_NAMES = ["Knight", "Viking", "Witch", "Queen", "Archer"];
export function meeple(idx, cls = "") {
  const el = h("span", { class: `meeple p${idx % 6} ${cls}`.trim(), "aria-hidden": "true" });
  el.innerHTML = `<svg viewBox="0 0 100 100"><use href="#sf-m${idx % 5}"/></svg>`;
  return el;
}
