// Card words carry icon tokens in braces ({r} red lead, {gold}, {sw} sword …); this turns them into small pictures.
import * as A from "./art.js";

const lead = (k, s = 16) => `<svg class="ti" width="${s}" height="${s}" viewBox="-14 -14 28 28">${A.leadDisc(k, 13)}</svg>`;
const proof = (c, s = 17) => `<svg class="ti" width="${s}" height="${s}" viewBox="0 0 32 32">${A.I.proof(c)}</svg>`;
// the glyph drawings leave a margin inside their 32-unit box: crop it so an icon sits as close to its words as a letter
const glyph = (k, c = "#f6dc92", s = 16) => `<span class="ti">${A.glyph(k, c, s).replace('viewBox="0 0 32 32"', 'viewBox="2.5 2.5 27 27"')}</span>`;
// on parchment (`dark`) the battle glyphs are drawn at full colour over a dark outline, like the printed icons
const GL = { sword: A.I.sword, shield: A.I.shield, ritual: A.I.ritual, sign: A.I.sign, dodge: A.I.dodge };
const INK = { sword: "#d0394a", shield: "#2f86d6", ritual: "#8b4fe2", sign: "#d8485a", dodge: "#7f93b6" };
const inked = (k, s = 18) => `<span class="ti tio"><svg width="${s}" height="${s}" viewBox="1.5 1.5 29 29"><g class="ol">${GL[k]("#1a120a")}</g>${GL[k](INK[k])}</svg></span>`;

export const ICONS = {
  r: (d) => lead("r", d ? 17 : 16), b: (d) => lead("b", d ? 17 : 16), p: (d) => lead("p", d ? 17 : 16), L: (d) => lead("rbp", d ? 17 : 16),
  rp: (d) => proof("r", d ? 19 : 17), bp: (d) => proof("b", d ? 19 : 17), pp: (d) => proof("p", d ? 19 : 17),
  gold: (d) => A.sv("coin", d ? 17 : 15), vp: (d) => A.sv("vp", d ? 16 : 14, d ? "#b8862a" : "#f0d58a"),
  sw: (d) => (d ? inked("sword") : glyph("sword", "#f08b95")), sh: (d) => (d ? inked("shield") : glyph("shield", "#8cc3f2")),
  sp: (d) => (d ? inked("ritual") : glyph("ritual", "#c9a8ff")), sign: (d) => (d ? inked("sign") : glyph("sign", "#ff9aa6")),
  dg: (d) => (d ? inked("dodge") : glyph("dodge", "#b7c6dd")),
  w: (d) => A.woundTok(0, d ? 18 : 17), ws: (d) => A.woundTok(1, d ? 18 : 17), ff: (d) => A.fateTok(d ? 18 : 17),
  ch: (d) => `<span class="mrk ti${d ? " dk" : ""}" style="width:14px;height:14px"></span>`,
  en: (d) => A.sv("monster", d ? 17 : 15, d ? "#6a3c12" : "#d9a96a"),
}; // fmt: skip

/** Name the hint of a drawing (hints.js has the words): `data-h` on its outermost element. */
export const hinted = (key, drawing) => drawing.replace(/^<(\w+)/, `<$1 data-h="${key}"`);
for (const [k, draw] of Object.entries(ICONS)) ICONS[k] = (d) => hinted(k, draw(d));
/** Gold, victory points and a monster at any size, with their hints. */
export const coin = (s = 16) => hinted("gold", A.sv("coin", s));
export const vp = (s, col) => hinted("vp", A.sv("vp", s, col));
export const beast = (s, col) => hinted("en", A.sv("monster", s, col));

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** "Receive {r}{r}" -> html with the icons drawn (`dark`: for parchment). A number, its icon and the stop after it stay together. */
export function fmt(text, dark = false) {
  const words = esc(text ?? "").replace(/\bdelayed\b/, '<span class="kw" data-h="delayed">delayed</span>'); // a word of the rules has its hint
  return words.replace(/(\d*)\{(\w+)\}([.,:;)]?)/g, (m, n, k, stop) => {
    if (!ICONS[k]) return m;
    return n || stop ? `<span class="tp">${n}${ICONS[k](dark)}${stop}</span>` : ICONS[k](dark);
  });
}
