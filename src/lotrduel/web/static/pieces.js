// The two kinds of pieces on the map, drawn as inline SVG in the manner of the real game's wooden standees: a Unit
// (pieceSvg: a chunky flat soldier with a spear behind and a shield in front) and a Fortress (towerSvg: a crenellated
// tower slab with a banner and a doorway), per side (0 Fellowship, 1 Sauron). Original shapes; no gradient ids are shared
// between pieces (each svg owns its own) so a piece hidden with display:none never breaks the others.

let uid = 0;
const star = (radii, inner) => {
  const n = radii.length;
  let d = "";
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? inner : radii[i >> 1];
    const a = (Math.PI * i) / n - Math.PI / 2;
    d += `${i ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
};
const STAR = [star([3.6, 3.6, 3.6, 3.6], 1.15), star([3.9, 2.6, 3.9, 2.6, 3.9, 2.6, 3.9, 2.6], 1)];

// ------------------------------------------------------------------------------------------------------ the Unit
// viewBox 0 0 25 38: body 2..18 wide, head top at 6.6, spear 17.6..20.2 reaching to the top.
const BODY = "M2 34.3V25C2 19 4.4 16 7 14.8C5.8 13.7 5.2 12.4 5.2 10.8C5.2 8.3 7.2 6.6 10 6.6C12.8 6.6 14.8 8.3 14.8 10.8C14.8 12.4 14.2 13.7 13 14.8C15.6 16 18 19 18 25V34.3Q18 35.5 16.8 35.5H3.2Q2 35.5 2 34.3Z";
const CREST = ["", "M10 7.4L8.8 2.4 10 3.8 11.2 2.4ZM6.2 9.6L4.3 5.4 7.9 7.4ZM13.8 9.6L15.7 5.4 12.1 7.4Z"];
const HELM = "M5.2 10.8C5.2 8.3 7.2 6.6 10 6.6C12.8 6.6 14.8 8.3 14.8 10.8L12.6 10.2Q10 9 7.4 10.2Z";
const SHIELD = "M4.2 20.6H15.8V27.4C15.8 31.4 12.6 33.6 10 34.6C7.4 33.6 4.2 31.4 4.2 27.4Z";
const SPEAR_TIP = "M18.9 0.3C20.4 2.5 20.9 4.2 20.5 6.2H17.3C16.9 4.2 17.4 2.5 18.9 0.3Z";
const U = [
  { hi: "#ecd7a6", lo: "#b48a50", edge: "#6a4d29", line: "#48331b", shaft: "#8a5d2e", tip: "#e8edf4", helm: "#aab4c3", face: "#ecccA3", shield: "#2a56ad", rim: "#e8bd45", star: "#f9db62" },
  { hi: "#f3f4f7", lo: "#a2a7b3", edge: "#585d69", line: "#272a31", shaft: "#2c2428", tip: "#555a64", helm: "#2f3239", face: "#7e8d5f", shield: "#d02f1f", rim: "#17100f", star: "#150e0d" },
];
export function pieceSvg(side, cls = "pw") {
  const c = U[side];
  const id = `pg${++uid}`;
  const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  el.setAttribute("class", cls);
  el.setAttribute("viewBox", "0 0 25 38");
  el.setAttribute("aria-hidden", "true");
  const crest = CREST[side] ? `<path d="${CREST[side]}" fill="${c.helm}" stroke="${c.line}" stroke-width=".8" stroke-linejoin="round"/>` : "";
  el.innerHTML =
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.hi}"/><stop offset="1" stop-color="${c.lo}"/></linearGradient></defs>` +
    `<g transform="translate(1.5 1.3)" fill="${c.edge}" stroke="${c.edge}" stroke-width="1.6" stroke-linejoin="round"><path d="${BODY}"/></g>` +
    `<rect x="17.6" y="5" width="2.6" height="30.5" fill="${c.shaft}" stroke="${c.line}" stroke-width=".9"/><path d="${SPEAR_TIP}" fill="${c.tip}" stroke="${c.line}" stroke-width=".9" stroke-linejoin="round"/>` +
    crest +
    `<path d="${BODY}" fill="url(#${id})" stroke="${c.line}" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<ellipse cx="10" cy="11.9" rx="2.9" ry="2.4" fill="${c.face}"/><path d="M8.7 12.2h.1M11.3 12.2h.1" stroke="${side ? "#e8d23a" : "#3a2a1a"}" stroke-width="1" stroke-linecap="round"/><path d="${HELM}" fill="${c.helm}" stroke="${c.line}" stroke-width=".7"/>` +
    `<path d="M3.6 20.6Q10 18 16.4 20.6" fill="none" stroke="${c.line}" stroke-width=".9" opacity=".55"/>` +
    `<path d="${SHIELD}" fill="${c.shield}" stroke="${c.rim}" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M5.4 21.8H10V33.2C7.6 32 5.4 30.2 5.4 27.4Z" fill="#fff" opacity=".16"/>` +
    `<path transform="translate(10 27.3)" d="${STAR[side]}" fill="${c.star}"/>`;
  return el;
}

// ---------------------------------------------------------------------------------------------------- the Fortress
// viewBox 0 0 24 30: a slab 1.5..20.5 wide with a broader top and battlements, a banner and a doorway.
const TOWER = [
  "M1.5 11.5V1.2H6.3V4.6H8.6V1.2H13.4V4.6H15.7V1.2H20.5V11.5H18.2V28.5H3.8V11.5Z",
  "M1.5 11.5V4.2L3.6 .5 5.8 4.4 7.4 3 8.8 5 11 0 13.2 5 14.6 3 16.2 4.4 18.4 .5 20.5 4.2V11.5H18.2V28.5H3.8V11.5Z",
];
const F = [
  { hi: "#e4d2a8", lo: "#a98a5c", top: "#f1ead8", edge: "#6c5230", line: "#43301a", cloth: "#2a56ad", rim: "#e8bd45", star: "#f9db62", door: "#6a4524", win: "#43301a" },
  { hi: "#6d717c", lo: "#32343b", top: "#4a4d56", edge: "#1a1b1f", line: "#0b0b0d", cloth: "#d02f1f", rim: "#16100f", star: "#150e0d", door: "#0c0c0f", win: "#c9301f" },
];
export function towerSvg(side) {
  const c = F[side];
  const id = `tg${++uid}`;
  const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  el.setAttribute("class", `rfort f${side}`);
  el.setAttribute("viewBox", "0 0 24 30");
  el.innerHTML =
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c.hi}"/><stop offset=".55" stop-color="${c.hi}"/><stop offset="1" stop-color="${c.lo}"/></linearGradient></defs>` +
    `<g transform="translate(1.6 1.2)" fill="${c.edge}" stroke="${c.edge}" stroke-width="1.4" stroke-linejoin="round"><path d="${TOWER[side]}"/></g>` +
    `<path d="${TOWER[side]}" fill="url(#${id})" stroke="${c.line}" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="M1.5 ${side ? 5 : 4.8}H20.5V11.5H1.5Z" fill="${c.top}" opacity="${side ? ".55" : ".8"}"/><path d="M1.5 11.5H20.5" stroke="${c.line}" stroke-width=".9"/>` +
    `<path d="M7 8H15V19.5L11 22.8 7 19.5Z" fill="${c.cloth}" stroke="${c.rim}" stroke-width="1" stroke-linejoin="round"/>` +
    `<path transform="translate(11 14) scale(.92)" d="${STAR[side]}" fill="${c.star}"/>` +
    `<path d="M8.6 28.5V25.2A2.4 2.4 0 0 1 13.4 25.2V28.5Z" fill="${c.door}" stroke="${c.line}" stroke-width=".8"/>` +
    `<path d="M4.4 7.2V9.4M17.6 7.2V9.4" stroke="${c.win}" stroke-width="1.2" stroke-linecap="round"/>`;
  return el;
}
