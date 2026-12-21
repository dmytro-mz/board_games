// Card words carry icon tokens in braces ({r} red lead, {gold}, {sw} sword …); this turns them into small pictures.
import * as A from "./art.js";

const lead = (k, s = 16) => `<svg class="ti" width="${s}" height="${s}" viewBox="-14 -14 28 28">${A.leadDisc(k, 13)}</svg>`;
const proof = (c, s = 17) => `<svg class="ti" width="${s}" height="${s}" viewBox="0 0 32 32">${A.I.proof(c)}</svg>`;
const glyph = (k, c = "#f6dc92", s = 16) => `<span class="ti">${A.glyph(k, c, s)}</span>`;
const INK = { sw: "#8a1f2c", sh: "#1f4f86", sp: "#5a3a9a", sign: "#8a2a3a", dg: "#3a4a66" };

export const ICONS = {
  r: () => lead("r"), b: () => lead("b"), p: () => lead("p"), L: () => lead("rbp"),
  rp: () => proof("r"), bp: () => proof("b"), pp: () => proof("p"),
  gold: () => A.sv("coin", 15), vp: () => A.sv("vp", 14, "#f0d58a"),
  sw: (d) => glyph("sword", d ? INK.sw : "#f08b95"), sh: (d) => glyph("shield", d ? INK.sh : "#8cc3f2"), sp: (d) => glyph("ritual", d ? INK.sp : "#c9a8ff"),
  sign: (d) => glyph("sign", d ? INK.sign : "#ff9aa6"), dg: (d) => glyph("dodge", d ? INK.dg : "#b7c6dd"),
  w: () => A.woundTok(0, 17), ws: () => A.woundTok(1, 17), ff: () => A.fateTok(17),
  ch: () => `<span class="mrk ti" style="width:13px;height:13px"></span>`,
  en: () => A.sv("monster", 15, "#d9a96a"),
}; // fmt: skip

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** "Receive {r}{r}" -> html with the icons drawn. */
export function fmt(text, dark = false) {
  return esc(text ?? "").replace(/\{(\w+)\}/g, (m, k) => (ICONS[k] ? ICONS[k](dark) : m));
}

export const COLS = { r: "red", b: "blue", p: "purple" };
export const COL_HEX = { r: "#c8404f", b: "#3f93d8", p: "#8a5bd0" };
export const lc = (k, s = 18) => lead(k, s);
export const pf = (c, s = 18) => proof(c, s);
