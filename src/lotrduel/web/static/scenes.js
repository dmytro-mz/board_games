// The pictures on the cards and tiles: small painted scenes, all drawn here as SVG on a 100 x 100 grid
// (original art in a storybook style; nothing is copied from the published game). `sceneSymbols()` returns one
// <symbol id="a-<card id>"> per card and tile, plus the shared gradients.

const G = (id, stops, dir = "v") =>
  `<linearGradient id="g-${id}" ${dir === "v" ? 'x1="0" y1="0" x2="0" y2="1"' : 'x1="0" y1="0" x2="1" y2="0"'}>${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;
const RG = (id, c, a = 0.95) => `<radialGradient id="g-${id}"><stop offset="0" stop-color="${c}" stop-opacity="${a}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;

export const GRADIENTS = [
  G("day", [[0, "#7fb4e8"], [0.7, "#d9ecf6"], [1, "#f5f0d0"]]),
  G("dusk", [[0, "#2a2f6a"], [0.5, "#b4527a"], [1, "#f2a45e"]]),
  G("fire", [[0, "#3a0f10"], [0.5, "#b8381a"], [1, "#ff9a3a"]]),
  G("ice", [[0, "#10264a"], [0.6, "#2f6aa8"], [1, "#9ec8e8"]]),
  G("night", [[0, "#0a0f24"], [1, "#2a3a6a"]]),
  G("gold", [[0, "#5a3410"], [0.6, "#c88a2a"], [1, "#f6d26a"]]),
  G("dawn", [[0, "#5a6fb0"], [0.55, "#f0b08a"], [1, "#fde9b0"]]),
  G("storm", [[0, "#161a2e"], [0.6, "#3a4666"], [1, "#6a7a92"]]),
  G("forest", [[0, "#173a24"], [0.6, "#3f8a4a"], [1, "#b8d88a"]]),
  G("cave", [[0, "#0a1228"], [0.55, "#1f4a84"], [1, "#56a0d0"]]),
  G("swamp", [[0, "#30382a"], [1, "#8a9a78"]]),
  G("stone", [[0, "#3a3a44"], [1, "#8a8a94"]]),
  G("water", [[0, "#2a6a9a"], [1, "#6ab4d4"]]),
  G("wood", [[0, "#6a4220"], [1, "#a8743a"]]),
  RG("glowg", "#ffd770"),
  RG("glowr", "#ff6a2a"),
  RG("glowb", "#9ad0ff"),
  RG("glowp", "#d8a8ff"),
  RG("glowy", "#fff3b0"),
].join("");

const S = (inner, sky) => `${sky ? `<rect width="100" height="100" fill="url(#g-${sky})"/>` : ""}${inner}`;
const P = (d, f, x = "") => `<path d="${d}" fill="${f}" ${x}/>`;
const C = (cx, cy, r, f, x = "") => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}" ${x}/>`;
const E = (cx, cy, rx, ry, f, x = "") => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${x}/>`;
const R = (x, y, w, h, f, rx = 0, e = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${e}/>`;
const L = (x1, y1, x2, y2, c, w = 1, e = "") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${e}/>`;
const glow = (cx, cy, r, g) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#g-${g})"/>`;

// Mountain range: a jagged ridge between y0 (peaks) and the bottom.
function mountains(y0, c, shift = 0, snow = "") {
  const pts = [0, 14, 26, 38, 52, 66, 80, 100];
  const hs = [0.8, 0.2, 0.7, 0, 0.6, 0.1, 0.5, 0.9];
  let d = `M0 100 L0 ${y0 + 14}`;
  pts.forEach((x, i) => (d += ` L${x} ${y0 + 20 * (1 - hs[(i + shift) % 8])}`));
  d += " L100 100Z";
  let out = P(d, c);
  if (snow) out += P(`M${pts[2]} ${y0 + 20 * (1 - hs[(2 + shift) % 8])} l-5 7 l4 -2 l2 4 l2 -4 l4 2z`, snow, 'opacity=".85"');
  return out;
}
const hills = (y, c, amp = 6, ph = 0) => P(`M0 100V${y} Q25 ${y - amp + ph} 50 ${y} T100 ${y - ph}V100Z`, c);
const ground = (y, c) => R(0, y, 100, 100 - y, c);

// A person (feet at y, total height h). Options: cloak, skin, hair, hood, hat, beard, weapon, shield, long.
function man(x, y, h, o = {}) {
  const c = o.cloak ?? "#37323a";
  const s = o.skin ?? "#e6c3a0";
  const hr = h * 0.115;
  const top = y - h;
  const w = h * (o.wide ?? 0.36);
  let g = "";
  const hx = x + (o.lean ?? 0);
  if (o.weapon === "sword") g += L(x + w * 0.9, y - h * 0.5, x + w * 1.4, top + h * 0.1, "#d8dde6", Math.max(1, h * 0.045)) + L(x + w * 0.62, y - h * 0.48, x + w * 1.2, y - h * 0.5, "#8a6a3a", Math.max(1, h * 0.04));
  if (o.weapon === "staff") g += L(x + w * 1.05, y + 1, x + w * 1.0, top - h * 0.08, "#6a4a22", Math.max(1, h * 0.04));
  if (o.weapon === "spear") g += L(x + w * 0.9, y, x + w * 1.0, top - h * 0.18, "#7a5a2a", Math.max(0.8, h * 0.03)) + P(`M${x + w * 1.0} ${top - h * 0.3} l${h * 0.035} ${h * 0.14} h${-h * 0.07}z`, "#cdd3dc");
  if (o.weapon === "axe") g += L(x + w * 0.9, y - h * 0.1, x + w * 1.05, top + h * 0.15, "#6a4a22", Math.max(1, h * 0.04)) + P(`M${x + w * 1.05} ${top + h * 0.12} q${h * 0.2} ${h * 0.02} ${h * 0.16} ${h * 0.2} q${-h * 0.1} ${-h * 0.04} ${-h * 0.16} ${-h * 0.06}z`, "#c8ced8");
  if (o.weapon === "hammer") g += L(x + w * 0.9, y - h * 0.05, x + w * 1.05, top + h * 0.12, "#6a4a22", Math.max(1, h * 0.045)) + R(x + w * 0.85, top + h * 0.02, h * 0.3, h * 0.17, "#b6bdc8", 1);
  if (o.weapon === "bow") g += `<path d="M${x + w * 1.0} ${top + h * 0.1} q${h * 0.34} ${h * 0.4} 0 ${h * 0.8}" fill="none" stroke="#8a5a2a" stroke-width="${Math.max(0.8, h * 0.035)}"/>` + L(x + w * 1.0, top + h * 0.1, x + w * 1.0, top + h * 0.9, "#e8e0c8", 0.5);
  // cloak / body
  g += P(`M${x - w * 0.46} ${top + h * 0.27} Q${x} ${top + h * 0.2} ${x + w * 0.46} ${top + h * 0.27} L${x + w * (o.long ? 0.95 : 0.8)} ${y} L${x - w * (o.long ? 0.95 : 0.8)} ${y}Z`, c);
  if (o.trim) g += P(`M${x - w * 0.1} ${top + h * 0.26} L${x + w * 0.1} ${top + h * 0.26} L${x + w * 0.16} ${y} L${x - w * 0.16} ${y}Z`, o.trim, 'opacity=".75"');
  // head
  if (o.hair && o.long) g += P(`M${hx - hr * 1.1} ${top + hr * 1.1} q${-hr * 0.2} ${h * 0.28} ${hr * 0.6} ${h * 0.34} h${hr * 1.3} q${hr * 0.8} ${-h * 0.06} ${hr * 0.6} ${-h * 0.34}z`, o.hair);
  g += C(hx, top + hr * 1.25, hr, s);
  if (o.beard) g += P(`M${hx - hr * 0.95} ${top + hr * 1.3} q${hr * 0.95} ${hr * 2.6} ${hr * 1.9} 0 q${-hr * 0.95} ${hr * 0.5} ${-hr * 1.9} 0z`, o.beard);
  if (o.hair) g += P(`M${hx - hr * 1.1} ${top + hr * 1.3} q${hr * 0.2} ${-hr * 1.9} ${hr * 1.1} ${-hr * 1.55} q${hr * 0.9} ${hr * 0.1} ${hr * 1.1} ${hr * 1.55} q${-hr * 0.5} ${-hr * 0.9} ${-hr * 1.1} ${-hr * 0.8} q${-hr * 0.7} 0 ${-hr * 1.1} ${hr * 0.8}z`, o.hair);
  if (o.hood) g += P(`M${hx - hr * 1.5} ${top + hr * 2.2} q${-hr * 0.1} ${-hr * 3.1} ${hr * 1.5} ${-hr * 2.4} q${hr * 1.6} ${-hr * 0.7} ${hr * 1.5} ${hr * 2.4} q${-hr * 0.6} ${-hr * 1.5} ${-hr * 1.5} ${-hr * 1.5} q${-hr * 0.9} 0 ${-hr * 1.5} ${hr * 1.5}z`, o.hoodc ?? c) + (o.dark ? E(hx, top + hr * 1.3, hr * 0.75, hr * 0.9, "#0c0c12") : "");
  if (o.hat) g += P(`M${hx - hr * 1.8} ${top + hr * 0.85} h${hr * 3.6} l${-hr * 0.4} ${-hr * 0.35} l${-hr * 0.9} ${-hr * 2.8} q${-hr * 0.55} ${-hr * 2.6} ${-hr * 1.3} ${hr * 2.8}z`, o.hat);
  if (o.helm) g += P(`M${hx - hr * 1.05} ${top + hr * 1.3} q0 ${-hr * 1.9} ${hr * 1.05} ${-hr * 1.9} q${hr * 1.05} 0 ${hr * 1.05} ${hr * 1.9}z`, o.helm) + R(hx - hr * 0.15, top + hr * 0.5, hr * 0.3, hr * 1.2, "#00000040");
  if (o.shield) g += C(x - w * 0.55, y - h * 0.42, h * 0.2, o.shield, 'stroke="#d8c690" stroke-width=".8"') + (o.emblem ? C(x - w * 0.55, y - h * 0.42, h * 0.07, o.emblem) : "");
  if (o.eye) g += C(hx - hr * 0.35, top + hr * 1.25, hr * 0.2, o.eye) + C(hx + hr * 0.35, top + hr * 1.25, hr * 0.2, o.eye);
  return g;
}

const horse = (x, y, s, c, rider = "") =>
  `<g transform="translate(${x} ${y}) scale(${s})">${P("M-14 0 q-1-12 3-15 q-1-6 4-9 l-2-5 l6 3 q6-1 10 2 q4 4 5 10 l3 2 l-3 2 q-3 6-8 6 q-2 4-2 8 h-3 q0-5 1-8 h-6 q0 5-1 8z", c)}${P("M-14 -14 q-6-1-9 6 q4-3 8-2z", c)}${rider ? `<g transform="translate(2 -22) scale(.55)">${rider}</g>` : ""}</g>`;
const tree = (x, y, s, c = "#2d6a3a", t = "#5a3c1e") => `<g transform="translate(${x} ${y}) scale(${s})">${R(-1.6, -8, 3.2, 8, t)}${P("M0-34 L11-12 H-11Z", c)}${P("M0-26 L13-5 H-13Z", c, 'opacity=".9"')}</g>`;
const oak = (x, y, s, c = "#3e8a45") => `<g transform="translate(${x} ${y}) scale(${s})">${R(-2, -14, 4, 14, "#5a3c1e")}${C(0, -20, 11, c)}${C(-8, -14, 7, c)}${C(8, -14, 7, c)}</g>`;
const banner = (x, y, c, h = 26) => `${L(x, y, x, y - h, "#5a4a3a", 1.2)}${P(`M${x} ${y - h} h12 l-3 5 l3 5 h-12z`, c)}`;
const tower = (x, y, w, h, c, roof) => `${R(x - w / 2, y - h, w, h, c)}${P(`M${x - w / 2 - 1} ${y - h} h${w + 2} l-${w / 2 + 1} -${w * 0.7}z`, roof)}${R(x - 1.4, y - h * 0.5, 2.8, 5, "#0a0a14")}`;
const spearRow = (x0, y, n, gap, h, c = "#1a1418") => Array.from({ length: n }, (_, i) => man(x0 + i * gap, y, h, { cloak: c, weapon: "spear", helm: c })).join("");
const stars = (n, seed = 3) => Array.from({ length: n }, (_, i) => C(((i * 37 + seed * 11) % 97) + 1, ((i * 23 + seed * 7) % 45) + 2, 0.5 + ((i + seed) % 3) * 0.3, "#fff", 'opacity=".8"')).join("");
const coinPile = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${E(0, 2, 26, 9, "#9a6a14")}${P("M-26 2 q4-18 26-20 q22 2 26 20z", "#e8b83a")}${Array.from({ length: 14 }, (_, i) => E(-20 + ((i * 13) % 40), -12 + ((i * 7) % 12), 4, 2.4, i % 2 ? "#f6d663" : "#d9a42a", 'stroke="#a9771d" stroke-width=".4"')).join("")}</g>`;
const chest = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${R(-18, -14, 36, 16, "#7a4a22", 1.5)}${P("M-18 -14 q18-18 36 0z", "#8f5a2a")}${R(-18, -4, 36, 3, "#d8a83a")}${R(-3, -8, 6, 9, "#e8c04a", 1)}${R(-18, -14, 4, 16, "#5a3414")}${R(14, -14, 4, 16, "#5a3414")}</g>`;
const ringGlow = (x, y, r = 5) => `${glow(x, y, r * 2.6, "glowy")}<ellipse cx="${x}" cy="${y}" rx="${r * 0.8}" ry="${r}" fill="none" stroke="#f6d663" stroke-width="${r * 0.38}"/>`;
const gollum = (x, y, s = 1, c = "#9aa0a8") => `<g transform="translate(${x} ${y}) scale(${s})">${P("M-10 0 q-2-14 4-20 q-2-5 2-8 q6-2 8 4 q5 4 3 12 q4 4 3 12z", c)}${C(1, -28, 6, c)}${E(-1.6, -29, 2.2, 2.8, "#f4f9a0")}${E(4, -29, 2.2, 2.8, "#f4f9a0")}${C(-1.6, -29, 0.9, "#222")}${C(4, -29, 0.9, "#222")}${P("M-9-14 q-7 6-8 14 h4 q2-5 6-8z", c)}${P("M8 -12 q9 4 9 12 h-4 q-1-5-6-6z", c)}</g>`;
const orc = (x, y, h, c = "#1c1a1e", fire = true) => `${man(x, y, h, { cloak: c, skin: "#4a5a3a", helm: "#2a2a30", weapon: "sword", wide: 0.46 })}${fire ? "" : ""}`;
const elephant = (x, y, s, c = "#8a8a92") => `<g transform="translate(${x} ${y}) scale(${s})">${R(-22, -34, 44, 30, c, 14)}${P("M18-30 q18 0 20 12 q2 14-6 22 q-2-12-6-14 q-4-6-8-4z", c)}${R(-20, -8, 8, 16, c, 2)}${R(-6, -8, 8, 16, c, 2)}${R(8, -8, 8, 16, c, 2)}${P("M30 -12 q2 6 8 6 q-2 6-8 4z", "#f2efe4")}${R(-22, -42, 44, 10, "#a03a2a", 3)}${R(-18, -50, 36, 8, "#c4a14a", 3)}</g>`;
const bird = (x, y, s, c = "#16161c") => `<g transform="translate(${x} ${y}) scale(${s})">${P("M0 0 q-14-10-34-6 q12-2 22 8 q-4 4-6 10 q10-8 18-6 q8-2 18 6 q-2-6-6-10 q10-10 22-8 q-20-4-34 6z", c)}${P("M-6 4 q6-2 12 0 l-2 8 q-2 6-4 12 q-2-6-4-12z", c)}${P("M-2 -2 q2-6 4 0 l4 -1 l-2 4z", c)}</g>`;
const troll = (x, y, s, c = "#6a6a62") => `<g transform="translate(${x} ${y}) scale(${s})">${P("M-14 0 q-4-24 4-34 q-4-8 4-12 q10-2 12 6 q8 6 6 22 q4 10 2 18z", c)}${C(0, -44, 8, c)}${C(-3, -44, 1.4, "#ff9a3a")}${C(3, -44, 1.4, "#ff9a3a")}${P("M-14-30 q-14 8-12 26 h8 q-2-12 6-16z", c)}${P("M12-30 q14 8 12 26 h-8 q2-12-6-16z", c)}${R(18, -34, 5, 30, "#5a4024", 2)}${C(20, -36, 8, "#6a5a42")}</g>`;
const web = (x, y, r, c = "#d8d8e0") => `<g stroke="${c}" stroke-width=".5" fill="none" opacity=".8">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<line x1="${x}" y1="${y}" x2="${x + r * Math.cos((i * Math.PI) / 4)}" y2="${y + r * Math.sin((i * Math.PI) / 4)}"/>`).join("")}${[0.35, 0.65, 1].map((k) => `<circle cx="${x}" cy="${y}" r="${r * k}"/>`).join("")}</g>`;
const spider = (x, y, s, c = "#16121a") => `<g transform="translate(${x} ${y}) scale(${s})">${E(0, 0, 7, 5, c)}${C(-8, 0, 3.5, c)}${[-1, 1].map((d) => [0, 1, 2, 3].map((i) => `<path d="M${d * 5} ${-2 + i * 1.5} q${d * 10} ${-9 + i * 3} ${d * 14} ${6 + i * 3}" stroke="${c}" stroke-width="1.2" fill="none"/>`).join("")).join("")}${C(-9.5, -1, 0.9, "#ff4a4a")}</g>`;
const rays = (cx, cy, n, c, o = 0.25, len = 140) => Array.from({ length: n }, (_, i) => `<path d="M${cx} ${cy} L${cx + len * Math.cos((i / n) * 2 * Math.PI)} ${cy + len * Math.sin((i / n) * 2 * Math.PI)} L${cx + len * Math.cos(((i + 0.5) / n) * 2 * Math.PI)} ${cy + len * Math.sin(((i + 0.5) / n) * 2 * Math.PI)}Z" fill="${c}" opacity="${o}"/>`).join("");
const fire = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${P("M0 0 q-12-10-6-24 q2 8 8 8 q-4-14 6-26 q2 12 10 20 q4 10-2 22z", "#ff7a1a")}${P("M2 0 q-7-6-3-15 q2 5 5 5 q-1-8 4-13 q2 8 5 12 q1 6-3 11z", "#ffd04a")}</g>`;
const cityTiers = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 1, 2, 3, 4].map((i) => R(-34 + i * 6.4, -22 - i * 11, 68 - i * 12.8, 11, i % 2 ? "#e8e4da" : "#d6d1c4", 1)).join("")}${[0, 1, 2, 3, 4].map((i) => R(-34 + i * 6.4, -22 - i * 11, 68 - i * 12.8, 2.4, "#b6b0a0")).join("")}${R(-2.4, -80, 4.8, 30, "#f4f0e6")}${P("M-2.4 -80 l2.4-9 l2.4 9z", "#f4f0e6")}${L(0, -89, 0, -98, "#6a5a4a", 1)}${P("M0 -98 h9 l-2 3 l2 3 h-9z", "#2a5aa8")}${R(-4, -30, 8, 9, "#2a2218", 3)}</g>`;

// ------------------------------------------------------------------------------------------------ the cards
const SCENES = {
  // ---- red
  orcs: () => S(glow(70, 28, 40, "glowr") + mountains(40, "#241418") + ground(72, "#1a1014") + spearRow(8, 86, 7, 13, 24) + spearRow(14, 76, 6, 15, 18, "#241418") + fire(86, 78, 0.8) + fire(10, 80, 0.6), "fire"),
  fellowship: () => S(mountains(36, "#4a5a7a", 1, "#fff") + hills(70, "#2d5a3a", 6) + ground(78, "#2a4a30") + man(26, 90, 36, { cloak: "#6a6a74", hood: true, hoodc: "#5a5a64", weapon: "staff", dark: false }) + man(46, 90, 32, { cloak: "#2a4a8a", hair: "#d8c070", shield: "#d8dde6", emblem: "#2a4a8a", weapon: "sword" }) + man(64, 90, 30, { cloak: "#3a5a3a", hood: true, hoodc: "#2a4a2a", weapon: "bow" }) + man(80, 90, 22, { cloak: "#5a3a2a", hair: "#7a4a2a" }), "dusk"),
  balrog: () => S(glow(50, 40, 60, "glowr") + R(0, 78, 100, 22, "#120a0c") + P("M0 78 q10-6 20 0 t30 0 t30 0 t20 0", "#2a1214") + P("M30 80 q-2-30 8-46 q-8-6-6-16 q8 6 12 0 q4 6 12 0 q2 10-6 16 q10 16 8 46z", "#16101a") + P("M26 38 q-18-12-22-30 q14 8 24 18z", "#1c1016") + P("M72 38 q18-12 22-30 q-14 8-24 18z", "#1c1016") + C(44, 36, 2.2, "#ff6a2a") + C(56, 36, 2.2, "#ff6a2a") + P("M70 54 q14-10 22-6 q-8 2-14 10 q-6 6-12 4z", "#ff7a1a") + fire(30, 84, 1.1) + fire(70, 86, 1.3) + fire(50, 90, 1), "fire"),
  "uruk-hai": () => S(glow(30, 30, 40, "glowr") + mountains(42, "#1c1c24", 2) + ground(70, "#14121a") + [0, 1, 2, 3, 4].map((i) => man(14 + i * 18, 92 - (i % 2) * 6, 34 - (i % 2) * 4, { cloak: "#1c1c22", helm: "#26262c", skin: "#3a4a34", weapon: "spear", wide: 0.5 })).join("") + P("M62 40 l8 -20 l8 20z", "#e8e4da", 'opacity=".9"') + P("M66 40 l4 -9 l4 9z", "#2a1418"), "storm"),
  spearmen: () => S(glow(80, 20, 30, "glowy") + hills(56, "#3a6a4a", 4) + R(0, 60, 100, 40, "#2a4a34") + R(0, 52, 100, 16, "#8a8a92") + Array.from({ length: 9 }, (_, i) => R(i * 12 + 2, 46, 6, 7, "#8a8a92")).join("") + [0, 1, 2, 3, 4, 5].map((i) => man(12 + i * 15, 92, 34, { cloak: "#2a6a8a", helm: "#b8bec8", weapon: "spear", shield: "#d8dde6", emblem: "#2a6a8a" })).join("") + banner(88, 52, "#2a6a8a", 18), "day"),
  archers: () => S(rays(50, 100, 14, "#ff8a3a", 0.12) + stars(14) + mountains(48, "#1a1a2a", 3) + R(0, 70, 100, 30, "#161420") + [0, 1, 2, 3].map((i) => man(14 + i * 22, 90, 34, { cloak: "#2a2a34", helm: "#33333a", weapon: "bow", skin: "#4a5a3a" })).join("") + [0, 1, 2, 3, 4, 5].map((i) => `<path d="M${18 + i * 13} ${58 - (i % 3) * 8} l8 -12" stroke="#d8d0b8" stroke-width=".8"/>`).join("") + fire(8, 74, 0.7), "fire"),
  "first-light": () => S(rays(50, 62, 18, "#fff2b0", 0.3) + glow(50, 62, 36, "glowy") + C(50, 62, 9, "#fff8d0") + mountains(54, "#2a3a6a", 4) + hills(74, "#2a4a30", 5) + horse(38, 88, 0.9, "#e8e4e0") + man(74, 90, 36, { cloak: "#e8e4da", hair: "#e8e4da", long: true, beard: "#e8e4da", weapon: "staff", wide: 0.4 }), "dawn"),
  "attack-troll": () => S(glow(70, 40, 40, "glowr") + mountains(40, "#241c1c", 1) + ground(74, "#1c1414") + troll(60, 92, 1.1) + man(20, 90, 30, { cloak: "#2a6a8a", helm: "#b8bec8", weapon: "sword", shield: "#d8dde6", emblem: "#2a6a8a" }) + fire(90, 84, 0.8), "fire"),
  "minas-tirith": () => S(rays(50, 20, 12, "#fff", 0.1) + mountains(50, "#6a7a9a", 2, "#fff") + hills(86, "#4a7a4a", 3) + cityTiers(50, 92, 0.78), "day"),
  banners: () => S(glow(50, 30, 50, "glowy") + hills(78, "#3a5a3a", 4) + [8, 22, 36, 50, 64, 78, 90].map((x, i) => banner(x, 88 - (i % 2) * 6, i % 3 === 0 ? "#2a4a8a" : i % 3 === 1 ? "#d8dde6" : "#2a6a8a", 40)).join("") + [0, 1, 2, 3, 4].map((i) => man(10 + i * 20, 98, 22, { cloak: "#2a3a5a", helm: "#b8bec8", weapon: "spear" })).join(""), "dawn"),
  oliphaunts: () => S(glow(60, 30, 50, "glowr") + mountains(48, "#3a2a2a", 3) + ground(78, "#2a1c18") + elephant(36, 84, 0.78) + elephant(80, 80, 0.5, "#6a6a72") + fire(8, 82, 0.8), "fire"),
  "nazgul-bird": () => S(stars(10) + glow(30, 24, 30, "glowr") + mountains(60, "#1a1218", 5) + ground(86, "#120c10") + bird(50, 40, 1.15) + man(50, 36, 16, { cloak: "#0e0e14", hood: true, dark: true, weapon: "sword" }) + fire(86, 90, 0.6), "fire"),
  "mountain-trolls": () => S(glow(50, 30, 40, "glowb") + mountains(34, "#3a4a6a", 4, "#fff") + ground(78, "#2a3042") + troll(30, 92, 0.9, "#6a7a82") + troll(72, 90, 1.0, "#5a6a72"), "ice"),
  "imrahils-cavalry": () => S(glow(70, 20, 40, "glowy") + hills(70, "#4a7a4a", 4) + [0, 1, 2].map((i) => horse(24 + i * 26, 92 - i * 3, 0.85, i % 2 ? "#e8e4e0" : "#8a6a4a", man(0, 0, 40, { cloak: "#2a4a8a", helm: "#b8bec8", weapon: "spear" }))).join("") + banner(90, 70, "#2a4a8a", 30), "dawn"),
  // ---- green
  gimli: () => S(glow(50, 70, 50, "glowr") + mountains(40, "#3a2a2a", 2) + ground(80, "#2a1c18") + man(50, 94, 62, { cloak: "#7a4a22", helm: "#9aa0aa", beard: "#c8602a", weapon: "axe", wide: 0.62, skin: "#e0b890" }), "fire"),
  legolas: () => S(rays(30, 10, 12, "#fff6c0", 0.14) + tree(12, 96, 1.4, "#1f5a30") + tree(88, 96, 1.5, "#1f5a30") + tree(76, 90, 1.1, "#2d6a3a") + man(50, 96, 66, { cloak: "#2f6a3a", hair: "#f0dc88", long: true, weapon: "bow", wide: 0.3 }), "forest"),
  aragorn: () => S(mountains(40, "#4a5a7a", 3, "#fff") + hills(76, "#2d4a34", 6) + ground(82, "#22382a") + man(50, 94, 62, { cloak: "#3a4a34", hood: true, hoodc: "#2c3a28", weapon: "sword", skin: "#d8b890", beard: "#2a2218" }), "dusk"),
  "frodo-sam": () => S(rays(50, -10, 12, "#fff6c0", 0.1) + hills(62, "#3e8a45", 6) + R(0, 70, 100, 30, "#34753c") + man(34, 90, 38, { cloak: "#6a5a3a", hair: "#6a4a2a", skin: "#e6c3a0", wide: 0.5 }) + man(64, 92, 42, { cloak: "#8a5a2a", hair: "#a8602a", skin: "#e6c3a0", wide: 0.55 }) + C(48, 54, 4, "#8a8a92", 'opacity="0"'), "day"),
  gandalf: () => S(glow(60, 30, 50, "glowb") + mountains(54, "#4a4a62", 5, "#fff") + ground(86, "#2a2a3a") + man(50, 96, 74, { cloak: "#8a8e98", hat: "#7a7e88", beard: "#e8e8ee", weapon: "staff", long: true, wide: 0.42 }) + C(63, 22, 3, "#fff", 'opacity=".9"'), "storm"),
  saruman: () => S(glow(50, 40, 50, "glowr") + mountains(40, "#241c24", 2) + R(30, 40, 40, 60, "#16121a") + P("M28 40 L50 6 L72 40z", "#1a141a") + man(50, 96, 74, { cloak: "#e8e8ee", hair: "#f0f0f6", beard: "#f0f0f6", long: true, wide: 0.46, weapon: "staff" }) + C(66, 56, 6, "#ff9a3a") + glow(66, 56, 14, "glowr"), "fire"),
  treebeard: () => S(rays(20, 0, 10, "#fff6c0", 0.12) + tree(10, 100, 1.8, "#173a24") + tree(92, 100, 1.9, "#173a24") + R(36, 36, 28, 64, "#5a3e22", 6) + P("M30 40 q-10-20 6-28 q4 4 8 0 q8-8 16 0 q4 4 8 0 q16 8 6 28z", "#3a7a3a") + C(44, 52, 3, "#e8c860") + C(56, 52, 3, "#e8c860") + P("M42 60 q8 6 16 0", "#2a1a0a", 'stroke="#2a1a0a" stroke-width="1" fill="none"') + P("M36 80 q-14 0-18 12M64 80 q14 0 18 12", "none", 'stroke="#5a3e22" stroke-width="5" stroke-linecap="round"'), "forest"),
  quickbeam: () => S(rays(80, 0, 10, "#fff6c0", 0.14) + oak(14, 96, 1.5, "#2a6a38") + oak(88, 98, 1.6, "#2a6a38") + R(40, 40, 20, 60, "#6a4a2a", 5) + C(50, 28, 16, "#4a9a4a") + C(36, 34, 11, "#4a9a4a") + C(64, 34, 11, "#4a9a4a") + C(45, 52, 2.2, "#ffe070") + C(55, 52, 2.2, "#ffe070") + P("M44 60 q6 4 12 0", "none", 'stroke="#2a1a0a" stroke-width="1"'), "forest"),
  dwarves: () => S(glow(50, 76, 48, "glowr") + mountains(30, "#2a2230", 4) + ground(82, "#1a1418") + [0, 1, 2].map((i) => man(22 + i * 28, 94, 52 - (i === 1 ? 6 : 0), { cloak: ["#7a4a22", "#4a5a7a", "#8a2a2a"][i], helm: "#9aa0aa", beard: ["#c8602a", "#d8d0b0", "#3a2a1a"][i], weapon: i === 1 ? "hammer" : "axe", wide: 0.6, skin: "#e0b890" })).join("") + fire(50, 96, 0.8), "gold"),
  galadriel: () => S(glow(50, 40, 55, "glowy") + stars(22) + tree(10, 100, 1.5, "#173a24") + tree(92, 100, 1.5, "#173a24") + man(50, 96, 72, { cloak: "#e8f0f4", hair: "#f6e49a", long: true, wide: 0.4, skin: "#f2dcc4" }) + glow(50, 56, 12, "glowb") + C(50, 56, 3, "#dff4ff"), "night"),
  eowyn: () => S(glow(40, 20, 40, "glowy") + hills(70, "#4a7a4a", 5) + horse(66, 92, 1.1, "#f0ede6") + man(30, 94, 62, { cloak: "#e8eef2", hair: "#f2dc8a", long: true, shield: "#2a6a3a", emblem: "#e8e4da", weapon: "sword", wide: 0.4 }), "dawn"),
  "merry-pippin": () => S(rays(50, -10, 10, "#fff6c0", 0.1) + hills(60, "#3e8a45", 6) + R(0, 68, 100, 32, "#34753c") + man(32, 92, 40, { cloak: "#3a5a3a", hair: "#6a4a2a", wide: 0.5 }) + man(66, 92, 44, { cloak: "#8a3a2a", hair: "#a8602a", wide: 0.55 }) + R(42, 76, 14, 10, "#a8743a", 2), "day"),
  // ---- blue
  ...Object.fromEntries(
    [1, 2, 3, 4].map((v) => [`gollum-cave-${v}`, () => S(mountains(8, "#0e2146", v) + P("M0 0 V30 q8 8 14 0 q4 12 8 0 q4 14 8 0 q6 10 10 0 q6 12 12 0 q6 14 10 0 q8 10 14 0 V0z", "#0a1228") + glow(50 + v * 4, 70, 40, "glowb") + P("M0 100 V80 q50-12 100 0 V100z", "#16306a") + gollum(38 + v * 6, 92, 1.2) + ringGlow(78, 30 + v * 3, 4), "cave")]),
  ),
  ...Object.fromEntries(
    [1, 2, 3, 4, 5].map((v) => [`gollum-river-${v}`, () => S(glow(70, 14, 34, "glowy") + hills(46, "#2a5a4a", 5, v) + tree(12, 64, 1.1) + tree(88, 62, 1.2) + R(0, 60, 100, 40, "url(#g-water)") + [0, 1, 2, 3].map((i) => L(10 + i * 24 + v * 2, 70 + i * 5, 26 + i * 24 + v * 2, 70 + i * 5, "#e8f6ff", 0.8, 'opacity=".6"')).join("") + gollum(30 + v * 8, 78, 1.1) + E(30 + v * 8 + 20, 82, 10, 2, "#fff", 'opacity=".3"') + (v % 2 ? `<path d="M${58 + v * 4} 74 q8-10 16-2 q-3 8-8 8z" fill="#c8c8d0"/>` : ""), "day")]),
  ),
  ...Object.fromEntries(
    [1, 2, 3, 4, 5].map((v) => [`gollum-close-${v}`, () => S(glow(50, 50, 60, "glowb") + R(0, 0, 100, 100, "#0c1a3a", 0, 'opacity=".5"') + mountains(40, "#1c3a6a", v) + gollum(50, 98, 2.6) + ringGlow(80, 24 + v * 2, 6) + (v === 5 ? ringGlow(20, 30, 5) : ""), "cave")]),
  ),
  // ---- grey
  ...Object.fromEntries([1, 2].map((v) => [`dead-marshes-${v}`, () => S(R(0, 56, 100, 44, "#3a4a38") + P("M0 70 q20-8 40 0 t60 0 V100H0z", "#2a3a2c") + [0, 1, 2].map((i) => P(`M${10 + i * 34 + v * 3} 62 l2 -22 l1 16 l3-10 l-1 16z`, "#1a2218")).join("") + [0, 1, 2, 3].map((i) => C(20 + i * 20 + v * 4, 84 - (i % 2) * 6, 1.6, "#e8f6a8") + glow(20 + i * 20 + v * 4, 84 - (i % 2) * 6, 6, "glowy")).join("") + (v === 1 ? man(70, 74, 24, { cloak: "#3a3a2a", hood: true, wide: 0.4 }) : E(50, 90, 12, 4, "#9aa088", 'opacity=".8"')), "swamp")])),
  ...Object.fromEntries([1, 2].map((v) => [`dwarf-smith-${v}`, () => S(glow(50, 70, 50, "glowr") + R(0, 76, 100, 24, "#1a1418") + R(30, 62, 40, 8, "#4a4a52", 2) + P("M26 62 h48 l-6 -10 h-36z", "#6a6a72") + man(24 + v * 4, 92, 46, { cloak: "#7a3a22", helm: v === 1 ? "#9aa0aa" : "#5a5a62", beard: v === 1 ? "#c8602a" : "#d8d0b0", weapon: "hammer", wide: 0.6, skin: "#e0b890" }) + [0, 1, 2, 3, 4].map((i) => C(50 + i * 4 - 8, 54 - (i % 3) * 5, 1, "#ffd04a")).join(""), "fire")])),
  ...Object.fromEntries([1, 2].map((v) => [`archives-${v}`, () => S(R(0, 0, 100, 100, "#5a3a22") + [0, 1, 2].map((r) => Array.from({ length: 9 }, (_, i) => R(4 + i * 10.4, 8 + r * 28, 8.6, 22, ["#8a2a2a", "#2a5a8a", "#2f6a3a", "#c8a050", "#6a3a7a"][(i + r + v) % 5], 1)).join("") + R(0, 30 + r * 28, 100, 3, "#3a2210")).join("") + man(50, 100, 44, { cloak: "#f0e6d0", hood: true, hoodc: "#e8dcc0", wide: 0.5, weapon: "none" }) + R(40, 66, 20, 12, "#f6ecd2", 1) + L(50, 66, 50, 78, "#8a7a52", 0.6), "wood")])),
  ...Object.fromEntries([1, 2].map((v) => [`imrahil-${v}`, () => S(glow(70, 20, 40, "glowy") + hills(72, "#4a7a4a", 4) + cityTiers(78, 86, 0.4) + banner(20, 90, "#2a4a8a", 40) + man(46, 98, 66, { cloak: "#2a4a8a", helm: "#d8dde6", weapon: "sword", shield: "#e8e4da", emblem: "#2a4a8a", skin: "#d8b890", wide: 0.42 }), "dawn")])),
  ...Object.fromEntries([1, 2].map((v) => [`nazgul-${v}`, () => S(stars(12, v) + glow(60, 30, 40, "glowp") + mountains(56, "#1a1424", v) + ground(86, "#120e1a") + (v === 1 ? horse(52, 92, 1.5, "#0c0c12", man(0, 0, 42, { cloak: "#101018", hood: true, dark: true, weapon: "sword" })) : man(50, 96, 70, { cloak: "#101018", hood: true, dark: true, long: true, weapon: "sword", wide: 0.5 })), "night")])),
  spiders: () => S(web(80, 6, 70) + web(10, 20, 40) + spider(50, 52, 1.6) + spider(24, 74, 1) + spider(78, 78, 1.2) + L(50, 0, 50, 46, "#d8d8e0", 0.6) + tree(8, 100, 1.7, "#0f2a1a") + tree(94, 100, 1.9, "#0f2a1a"), "night"),
  oliphaunt: () => S(glow(70, 20, 40, "glowy") + hills(76, "#8a7a4a", 4) + ground(84, "#6a5a3a") + elephant(48, 92, 1.1), "day"),
  "lothlorien-cloak": () => S(rays(50, 20, 12, "#fff6c0", 0.14) + tree(10, 100, 1.7, "#1f5a30") + tree(92, 100, 1.7, "#1f5a30") + P("M30 20 Q50 10 70 20 L82 94 Q50 100 18 94Z", "#4a8a52") + P("M30 20 Q50 10 70 20 L66 30 Q50 22 34 30Z", "#3a7a42") + P("M50 24 c10 6 12 18 0 26 c-12-8-10-20 0-26z", "#d8e8a0") + L(50, 28, 50, 46, "#4a8a52", 1) + glow(50, 36, 14, "glowy"), "forest"),
  "captains-of-the-west": () => S(glow(50, 20, 40, "glowy") + hills(70, "#4a7a4a", 4) + banner(14, 90, "#2a4a8a", 44) + banner(88, 90, "#2a6a3a", 40) + man(34, 98, 58, { cloak: "#2a4a8a", helm: "#d8dde6", weapon: "sword", skin: "#d8b890" }) + man(54, 98, 62, { cloak: "#3a4a34", hood: true, hoodc: "#2c3a28", weapon: "sword", beard: "#2a2218" }) + man(72, 98, 54, { cloak: "#2f6a3a", hair: "#f0dc88", long: true, weapon: "bow" }), "dawn"),
  ambush: () => S(rays(30, 0, 10, "#fff6c0", 0.1) + tree(14, 100, 1.9, "#173a24") + tree(86, 100, 2, "#173a24") + tree(50, 100, 1.5, "#1f5a30") + [0, 1, 2].map((i) => man(24 + i * 26, 64 + (i % 2) * 6, 24, { cloak: "#1a3a22", hood: true, weapon: "bow" })).join("") + [0, 1, 2, 3].map((i) => `<path d="M${30 + i * 14} ${70 + (i % 2) * 6} l10 12" stroke="#e8e0c8" stroke-width=".8"/>`).join("") + man(58, 98, 40, { cloak: "#1c1a1e", helm: "#26262c", skin: "#4a5a3a", weapon: "sword", wide: 0.5 }), "forest"),
  // ---- yellow
  ...Object.fromEntries([1, 2, 3, 4].map((v) => [`gold-coins-${v}`, () => S(rays(50, 60, 14, "#fff6c0", 0.16) + R(0, 80, 100, 20, "#6a5a4a") + coinPile(50, 84, 1.5 - (v % 2) * 0.1) + E(18 + v * 6, 84, 6, 2.5, "#f6d663") + E(80 - v * 4, 86, 5, 2.2, "#f6d663"), "gold")])),
  "bags-of-gold": () => S(rays(50, 60, 14, "#fff6c0", 0.16) + R(0, 82, 100, 18, "#6a5a4a") + [0, 1, 2].map((i) => P(`M${24 + i * 26} 88 q-18-4-14-22 q4-8 6-12 h16 q2 4 6 12 q4 18-14 22z`, ["#a8743a", "#8f5a2a", "#b8843a"][i]) + R(30 + i * 26 - 2, 54, 10, 4, "#6a4020", 1) + C(34 + i * 26, 72, 6, "#f0c84a") + E(34 + i * 26, 72, 3, 3, "#a9771d")).join("") + coinPile(50, 94, 0.8), "gold"),
  "treasure-chests-1": () => S(rays(50, 60, 14, "#fff6c0", 0.2) + coinPile(30, 90, 1) + coinPile(72, 92, 0.9) + chest(50, 84, 1.8), "gold"),
  "treasure-chests-2": () => S(rays(50, 60, 16, "#fff6c0", 0.22) + coinPile(18, 92, 1) + coinPile(84, 92, 1) + chest(34, 82, 1.4) + chest(68, 86, 1.7), "gold"),
  "treasure-chests-3": () => S(rays(50, 60, 16, "#fff6c0", 0.22) + coinPile(50, 94, 1.5) + chest(50, 70, 1.4) + chest(22, 86, 1.1) + chest(80, 86, 1.1), "gold"),
  // ---- purple
  "battering-ram": () => S(glow(70, 30, 40, "glowr") + mountains(30, "#2a1c20", 2) + ground(70, "#1c1214") + R(10, 60, 80, 9, "#6a4220") + P("M88 58 l10 6 l-10 7z", "#8a8a92") + [0, 1, 2, 3].map((i) => man(18 + i * 18, 90, 28, { cloak: "#1c1c22", helm: "#26262c", skin: "#4a5a34", wide: 0.5 })).join("") + R(0, 74, 100, 3, "#3a2a1a") + fire(8, 70, 0.7), "fire"),
  "orcs-ch3": () => S(glow(30, 30, 40, "glowr") + mountains(44, "#201820", 4) + ground(68, "#16101a") + spearRow(10, 88, 6, 16, 28) + spearRow(18, 74, 5, 17, 18, "#241418") + fire(86, 76, 0.9), "fire"),
  ballista: () => S(glow(70, 30, 40, "glowy") + hills(74, "#4a6a44", 4) + R(0, 78, 100, 22, "#34523a") + R(20, 70, 50, 5, "#6a4220") + P("M30 70 l30 -26 l5 4 l-26 28z", "#7a4a22") + P("M54 40 q22 4 28 22 q-16-8-28-12z", "#a8743a") + L(60, 46, 94, 30, "#e8e0c8", 1) + P("M94 30 l-8 -2 l3 6z", "#b8bec8") + C(30, 82, 7, "#4a3018") + C(62, 82, 7, "#4a3018") + man(14, 94, 30, { cloak: "#2a6a8a", helm: "#b8bec8" }), "dawn"),
  "swords-orc": () => S(glow(50, 40, 50, "glowr") + mountains(40, "#241418", 1) + ground(70, "#1a1014") + [0, 1, 2].map((i) => man(24 + i * 26, 92 - (i % 2) * 4, 44 - (i % 2) * 4, { cloak: "#1c1a1e", helm: "#2a2a30", skin: "#4a5a3a", weapon: "sword", wide: 0.55 })).join("") + P("M10 30 l30 30M90 30 l-30 30", "none", 'stroke="#d8dde6" stroke-width="1.2" opacity=".5"') + fire(90, 82, 0.8), "fire"),
  "mountain-army": () => S(glow(50, 20, 40, "glowb") + mountains(20, "#3a4a6a", 1, "#fff") + mountains(46, "#2a3a5a", 4, "#fff") + ground(76, "#2a3042") + [0, 1, 2, 3, 4].map((i) => man(12 + i * 19, 94 - (i % 2) * 4, 32, { cloak: "#3a2a22", helm: "#9aa0aa", beard: "#c8602a", weapon: i % 2 ? "axe" : "hammer", wide: 0.6, skin: "#e0b890" })).join(""), "ice"),
  "hill-army": () => S(glow(40, 20, 40, "glowy") + hills(50, "#3e7a45", 6) + hills(66, "#2f6a3a", 5, 2) + [0, 1, 2, 3, 4].map((i) => man(12 + i * 19, 92 - (i % 2) * 5, 30, { cloak: ["#8a3a2a", "#3a5a8a", "#6a5a2a", "#2a5a3a", "#7a2a55"][i], helm: "#9aa0aa", weapon: "spear", shield: "#c8c0a0" })).join("") + banner(90, 70, "#8a3a2a", 28), "day"),
};

// ------------------------------------------------------------------------------------------------ landmark tiles
const TILE_SCENES = {
  "grey-havens": () => S(rays(50, 40, 14, "#fff6c0", 0.14) + R(0, 66, 100, 34, "url(#g-water)") + hills(60, "#c8d8c8", 4) + [0, 1, 2, 3, 4].map((i) => P(`M${16 + i * 16} 64 l0 -${20 + (i % 3) * 8} l5 -8 l5 8 l0 ${20 + (i % 3) * 8}z`, i % 2 ? "#f0ece0" : "#e0dccc")).join("") + P("M52 80 q16-4 28 0 q-4 8-14 8 q-10 0-14-8z", "#7a4a22") + R(65, 58, 1.4, 22, "#6a4a22") + P("M66 58 q16 8 12 20 h-12z", "#e8602a"), "dawn"),
  "helms-deep": () => S(stars(16) + mountains(40, "#3a4256", 2, "#fff") + R(14, 52, 72, 48, "#6a6a74") + Array.from({ length: 8 }, (_, i) => R(14 + i * 9.4, 46, 5.6, 7, "#6a6a74")).join("") + R(40, 66, 20, 34, "#1a1a22", 8) + glow(50, 80, 30, "glowr") + tower(18, 56, 14, 36, "#7a7a84", "#4a4a54") + tower(82, 56, 14, 36, "#7a7a84", "#4a4a54") + [0, 1, 2, 3].map((i) => man(10 + i * 26, 100, 12, { cloak: "#1c1a1e", helm: "#2a2a30" })).join(""), "storm"),
  isengard: () => S(glow(50, 30, 50, "glowr") + mountains(50, "#2a2a30", 3) + ground(84, "#1c1c22") + R(40, 8, 20, 78, "#1a1a20", 1) + P("M38 8 l12 -6 l12 6z", "#0e0e14") + C(50, 22, 5, "#ff7a2a") + glow(50, 22, 14, "glowr") + [0, 1, 2].map((i) => fire(16 + i * 34, 94, 0.7)).join(""), "fire"),
  "minas-tirith-tile": () => S(rays(50, 20, 12, "#fff", 0.12) + mountains(46, "#6a7a9a", 2, "#fff") + hills(88, "#4a7a4a", 3) + cityTiers(50, 96, 0.9), "day"),
  erebor: () => S(stars(14) + mountains(16, "#4a4258", 2, "#fff") + R(30, 40, 40, 60, "#1a1418", 6) + glow(50, 80, 34, "glowy") + coinPile(50, 94, 1) + P("M30 56 q20-30 40 0z", "#2a2028") + man(80, 98, 22, { cloak: "#7a4a22", helm: "#9aa0aa", beard: "#c8602a" }), "gold"),
  bree: () => S(glow(50, 20, 40, "glowy") + hills(60, "#4a7a4a", 5) + R(0, 70, 100, 30, "#3a6a3a") + [0, 1, 2].map((i) => R(10 + i * 30, 54, 22, 18, "#c8a070") + P(`M${8 + i * 30} 54 l13 -14 l13 14z`, "#8a3a2a") + R(17 + i * 30, 62, 6, 10, "#4a2a14") + R(26 + i * 30, 58, 5, 5, "#f6d663")).join("") + R(46, 82, 10, 6, "#6a4a22") + banner(90, 80, "#e0b040", 20), "dusk"),
  "barad-dur": () => S(glow(50, 30, 60, "glowr") + mountains(50, "#241418", 1) + ground(82, "#16101a") + P("M42 82 V30 q8-6 16 0 V82z", "#120c10") + P("M36 40 l14 -34 l14 34z", "#16101a") + E(50, 24, 4, 9, "#ffb03a") + E(50, 24, 1.6, 7, "#16101a") + glow(50, 24, 22, "glowr") + fire(14, 92, 0.9) + fire(86, 92, 0.9) + rays(50, 24, 16, "#ff6a2a", 0.14), "fire"),
};

export function sceneSymbols() {
  const out = [`<defs>${GRADIENTS}</defs>`];
  for (const [id, fn] of Object.entries({ ...SCENES, ...Object.fromEntries(Object.entries(TILE_SCENES).map(([k, f]) => [`tile-${k}`, f])) })) {
    out.push(`<symbol id="a-${id}" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">${fn()}</symbol>`);
  }
  return out.join("");
}

export const SCENE_IDS = Object.keys(SCENES);
