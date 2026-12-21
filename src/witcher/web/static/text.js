// Card words carry icon tokens in braces ({r} red lead, {gold}, {sw} sword …); this turns them into small pictures.
import * as A from "./art.js";

const lead = (k, s = 16) => `<svg class="ti" width="${s}" height="${s}" viewBox="-14 -14 28 28">${A.leadDisc(k, 13)}</svg>`;
const proof = (c, s = 17) => `<svg class="ti" width="${s}" height="${s}" viewBox="0 0 32 32">${A.I.proof(c)}</svg>`;
// the glyph drawings leave a margin inside their 32-unit box: crop it so an icon sits as close to its words as a letter
const glyph = (k, c = "#f6dc92", s = 16, bold = false) => {
  const svg = A.glyph(k, c, s).replace('viewBox="0 0 32 32"', 'viewBox="2.5 2.5 27 27"');
  return `<span class="ti">${bold ? svg.replace('stroke-width="2"', 'stroke-width="2.7"') : svg}</span>`;
};
const INK = { sw: "#8a1f2c", sh: "#1f4f86", sp: "#3d1474", sign: "#8a2a3a", dg: "#3a4a66" };

export const ICONS = {
  r: () => lead("r"), b: () => lead("b"), p: () => lead("p"), L: () => lead("rbp"),
  rp: () => proof("r"), bp: () => proof("b"), pp: () => proof("p"),
  gold: () => A.sv("coin", 15), vp: () => A.sv("vp", 14, "#f0d58a"),
  sw: (d) => glyph("sword", d ? INK.sw : "#f08b95"), sh: (d) => glyph("shield", d ? INK.sh : "#8cc3f2"), sp: (d) => glyph("ritual", d ? INK.sp : "#c9a8ff", 16, d),
  sign: (d) => glyph("sign", d ? INK.sign : "#ff9aa6"), dg: (d) => glyph("dodge", d ? INK.dg : "#b7c6dd"),
  w: () => A.woundTok(0, 17), ws: () => A.woundTok(1, 17), ff: () => A.fateTok(17),
  ch: (d) => `<span class="mrk ti${d ? " dk" : ""}" style="width:13px;height:13px"></span>`,
  en: () => A.sv("monster", 15, "#d9a96a"),
}; // fmt: skip

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** "Receive {r}{r}" -> html with the icons drawn (`dark`: for parchment). An icon and the stop after it stay together. */
export function fmt(text, dark = false) {
  return esc(text ?? "").replace(/\{(\w+)\}([.,:;)]?)/g, (m, k, stop) => {
    if (!ICONS[k]) return m;
    return stop ? `<span class="tp">${ICONS[k](dark)}${stop}</span>` : ICONS[k](dark);
  });
}

export const COLS = { r: "red", b: "blue", p: "purple" };
export const COL_HEX = { r: "#c8404f", b: "#3f93d8", p: "#8a5bd0" };
export const lc = (k, s = 18) => lead(k, s);
export const pf = (c, s = 18) => proof(c, s);
