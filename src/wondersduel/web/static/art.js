// Faces of the game pieces, all drawn in the browser from the data: Age cards, Wonders and Progress tokens. The scenes
// are our own small SVG paintings, built from the card's kind and a hash of its id (so each card looks the same
// every time, and no two look alike); nothing of the published artwork is copied.
import { h } from "/static/shared/dom.js";
import { NS, ic } from "./icons.js";

export { ic };
export const COLOR_NAMES = { brown: "Raw goods", grey: "Manufactured goods", blue: "Civilian", green: "Scientific", yellow: "Commercial", red: "Military", purple: "Guild" };
export const RES_NAMES = { c: "Clay", w: "Wood", s: "Stone", g: "Glass", p: "Papyrus" };
export const SCI_NAMES = { globe: "Armillary sphere", wheel: "Wheel", sundial: "Sundial", mortar: "Mortar", square: "Set square", quill: "Quill", law: "Law" };
export const CHAIN_NAMES = { horseshoe: "Horseshoe", sword: "Sword", tower: "Tower", book: "Book", gear: "Gear", mask: "Mask", moon: "Moon", drop: "Drop", vase: "Vase", barrel: "Barrel", target: "Target", helmet: "Helmet", harp: "Harp", lamp: "Lamp", pillar: "Pillar", sun: "Sun", portico: "Portico" };
export const COLOR_HEX = { brown: "#8a5a2b", grey: "#8a8f96", blue: "#3478c0", green: "#43a04e", yellow: "#e8b52c", red: "#c8452a", purple: "#8c4cab" };

const coinN = (n, cls = "") => h("span", { class: `coin-n ${cls}` }, ic("coin"), h("b", {}, n));
const laurelN = (n, cls = "") => h("span", { class: `laurel-n ${cls}` }, ic("laurel"), h("b", {}, n));
const colorIc = (color) => h("span", { class: "colorcard", style: { color: COLOR_HEX[color] } }, ic("cardcol"));
const res = (r, cls = "") => ic(`res-${r}`, `res ${cls}`);
const slash = () => h("i", { class: "slash" }, "/");

/** The icons a card shows in its header band, in the order of the printed card. */
export function effectNodes(c) {
  const out = [];
  if (c.prod) out.push(...[...c.prod].map((r) => res(r)));
  if (c.choice) out.push(...[...c.choice].flatMap((r, i) => (i ? [slash(), res(r)] : [res(r)])));
  if (c.trade) {
    for (const r of c.trade) out.push(h("span", { class: "trade" }, coinN(1, "sm"), res(r, "sm")));
  }
  if (c.shields) out.push(...Array.from({ length: c.shields }, () => ic("shield", "shield")));
  if (c.science) out.push(h("span", { class: "sci" }, ic(`sci-${c.science}`)));
  if (c.gain) out.push(coinN(c.gain, "big"));
  if (c.per) {
    out.push(c.per === "wonder" ? ic("wonder", "wonder-mini") : colorIc(c.per));
    out.push(coinN(c.per_n));
  }
  if (c.guild) out.push(...guildNodes(c.guild));
  if (c.vp) out.push(laurelN(c.vp, c.color === "blue" ? "big" : ""));
  return out;
}

function guildNodes(g) {
  const col = { merchants: "yellow", magistrates: "blue", scientists: "green", tacticians: "red" }[g];
  if (col) return [colorIc(col), coinN(1, "sm"), laurelN(1, "sm")];
  if (g === "shipowners") return [colorIc("brown"), colorIc("grey"), coinN(1, "sm"), laurelN(1, "sm")];
  if (g === "builders") return [ic("wonder", "wonder-mini"), laurelN(2)];
  return [coinN(3, "sm"), laurelN(1, "sm")]; // moneylenders
}

export function costNodes(c) {
  const out = [];
  if (c.needs) out.push(h("span", { class: "chain-in", title: `Free with the ${c.needs} symbol` }, ic(`chain-${c.needs}`)));
  if (c.coins) out.push(coinN(c.coins));
  for (const r of c.cost || "") out.push(res(r));
  return out;
}

const hash = (s) => {
  let x = 2166136261;
  for (const ch of s) x = Math.imul(x ^ ch.charCodeAt(0), 16777619);
  return x >>> 0;
};

const PAL = {
  brown: ["#efd2a0", "#9a6a35", "#4f3218", "#6b8f3a"],
  grey: ["#d6dee5", "#86919b", "#3e4750", "#9cb0be"],
  red: ["#f5ac86", "#a8402a", "#531c12", "#e8c26a"],
  green: ["#c3e6b8", "#4a9650", "#1f4f2a", "#f1e3b0"],
  blue: ["#a9d0f4", "#4380bf", "#1c4271", "#f1ece0"],
  yellow: ["#ffe596", "#d89c2f", "#7e5210", "#a8472a"],
  purple: ["#dcb8ee", "#9050ad", "#46215c", "#f0d680"],
};

function motif(c, k, p) {
  const [, mid, dark, accent] = p;
  const n = (v) => ((k >>> v) % 7) / 7;
  switch (c.color) {
    case "brown": {
      const r = c.prod[0];
      const two = c.prod.length > 1;
      if (r === "w") {
        const trees = [20, 46, 72].map((x, i) => `<path d="M${x} 52L${x + 9} 24L${x + 18} 52z" fill="${i % 2 ? "#3f7a34" : "#2f6a2a"}"/><rect x="${x + 7}" y="50" width="4" height="8" fill="#5a3715"/>`).join("");
        const logs = Array.from({ length: two ? 6 : 3 }, (_, i) => `<ellipse cx="${30 + (i % 3) * 14 + (i > 2 ? 7 : 0)}" cy="${62 - (i > 2 ? 8 : 0)}" rx="6.500" ry="6" fill="#c8964f" stroke="#5a3715" stroke-width="1"/><ellipse cx="${30 + (i % 3) * 14 + (i > 2 ? 7 : 0)}" cy="${62 - (i > 2 ? 8 : 0)}" rx="3" ry="2.800" fill="none" stroke="#8a5f2a"/>`).join("");
        return trees + logs;
      }
      if (r === "c") {
        const bricks = Array.from({ length: two ? 9 : 5 }, (_, i) => {
          const row = Math.floor(i / 3);
          const col = i % 3;
          return `<rect x="${26 + col * 17 + (row % 2) * 8}" y="${58 - row * 9}" width="16" height="8" fill="#c4552a" stroke="#6e2a10" stroke-width="1"/>`;
        }).join("");
        return `<ellipse cx="50" cy="62" rx="40" ry="7" fill="#7a3a1c"/>${bricks}`;
      }
      const blocks = Array.from({ length: two ? 7 : 4 }, (_, i) => `<path d="M${18 + i * 9} ${60 - (i % 4) * 8}l9 -9h18l-9 9z" fill="#c9ced4"/><rect x="${18 + i * 9}" y="${60 - (i % 4) * 8}" width="18" height="9" fill="${i % 2 ? "#9aa1a9" : "#868d96"}" stroke="#3a3f47" stroke-width=".8"/>`).join("");
      return `<path d="M4 64L30 36l22 12 22-20 22 36z" fill="#6d737b"/>${blocks}`;
    }
    case "grey":
      return c.prod === "g"
        ? `<path d="M42 14h16v16l16 30a7 7 0 0 1-6 10H32a7 7 0 0 1-6-10l16-30z" fill="#d6f0ff" stroke="#17506f" stroke-width="2"/><path d="M30 52h40" stroke="#2f8fc8" stroke-width="7"/><circle cx="45" cy="58" r="2.500" fill="#fff8"/><circle cx="56" cy="46" r="2" fill="#fff8"/>`
        : `<path d="M22 22h50a8 8 0 0 1 8 8v34H30a8 8 0 0 1-8-8z" fill="#f8e8c2" stroke="#62421a" stroke-width="2"/><path d="M22 22a8 8 0 0 0 0 16h8M38 38h34M38 48h34M38 58h24" fill="none" stroke="#62421a" stroke-width="2"/>${[0, 1, 2].map((i) => `<path d="M${10 + i * 6} 70V40" stroke="#7a9b4a" stroke-width="2.400"/>`).join("")}`;
    case "red": {
      const banners = Array.from({ length: Math.max(1, c.shields || 1) }, (_, i) => `<path d="M${22 + i * 22} 14v22l7 -5 7 5V14z" fill="#b8301f" stroke="#2a0a05" stroke-width="1.300"/>`).join("");
      const tower = `<path d="M30 66V30h-5v-8h8v4h6v-4h8v4h6v-4h8v8h-5v36z" fill="#b8a898" stroke="#3a2e22" stroke-width="1.500"/><path d="M45 66V52a5 5 0 0 1 10 0v14z" fill="#2a1a12"/>`;
      return `${tower}${banners}<g stroke="#e8e0d0" stroke-width="2"><path d="M12 70L22 36M88 70L78 36"/></g><path d="M22 36l-3 -7 6 2zM78 36l-3 -7 6 2z" fill="#e8e0d0"/>`;
    }
    case "green":
      return `<circle cx="50" cy="30" r="19" fill="${accent}" stroke="${dark}" stroke-width="2"/><use href="#wd-sci-${c.science}" x="34" y="14" width="32" height="32" color="${dark}"/><path d="M14 66V44M30 66V44M70 66V44M86 66V44" stroke="#f3ecd6" stroke-width="6"/><path d="M8 44h30M62 44h30" stroke="#f3ecd6" stroke-width="3"/>`;
    case "blue": {
      const cols = 3 + Math.min(3, Math.floor((c.vp || 3) / 2));
      const w = 70 / cols;
      const cs = Array.from({ length: cols }, (_, i) => `<rect x="${15 + i * w + w * 0.18}" y="34" width="${w * 0.64}" height="28" fill="#f4f1e8" stroke="#8a8a80" stroke-width="1"/>`).join("");
      return `<path d="M10 34L50 12l40 22z" fill="#e7e2d4" stroke="#8a8a80" stroke-width="1.500"/>${cs}<rect x="10" y="62" width="80" height="6" fill="#d8d3c4"/><rect x="6" y="68" width="88" height="4" fill="#bdb8a8"/><circle cx="${40 + n(2) * 20}" cy="26" r="3" fill="${mid}"/>`;
    }
    case "yellow": {
      if (c.id === "lighthouse") return `<path d="M44 66L47 20h6l3 46z" fill="#f2efe6" stroke="#6a6a60"/><path d="M45 36h10M46 50h8" stroke="#c0392b" stroke-width="5"/><path d="M40 20h20v-5l-10-6-10 6z" fill="#c0392b"/><path d="M56 22l34 -8v14z" fill="#fff59a" opacity=".7"/><path d="M0 66q12 -5 25 0t25 0 25 0 25 0v8H0z" fill="#3c78b8"/>`;
      if (c.id === "port") return `<path d="M8 62q10 -10 30 -10h30q14 0 24 10z" fill="#7a4f23"/><path d="M48 52V14l22 30z" fill="#f2efe6" stroke="#8a8a80"/><path d="M44 52V20L28 46z" fill="#e8d8b0"/><path d="M0 64q12 -4 25 0t25 0 25 0 25 0v8H0z" fill="#3c78b8"/>`;
      if (c.id === "arena") return `<ellipse cx="50" cy="52" rx="42" ry="14" fill="#c9a363" stroke="#6a4a1a" stroke-width="2"/><ellipse cx="50" cy="52" rx="26" ry="7" fill="#e8d3a0"/>${Array.from({ length: 7 }, (_, i) => `<path d="M${14 + i * 12} 50v-14a5 5 0 0 1 10 0v14z" fill="#7a5a30"/>`).join("")}`;
      const crates = `<rect x="14" y="52" width="16" height="14" fill="#9a6a35" stroke="#4f3218"/><rect x="70" y="50" width="16" height="16" fill="#9a6a35" stroke="#4f3218"/>`;
      return `<path d="M14 34L24 18h52l10 16z" fill="${accent}"/><path d="M14 34q9 8 18 0t18 0 18 0 18 0" fill="#f4e4c4"/><path d="M20 38v28M80 38v28" stroke="#5a3715" stroke-width="3"/>${crates}<circle cx="50" cy="60" r="7" fill="#f0c33c" stroke="#7a5410" stroke-width="1.500"/>`;
    }
    case "purple":
      return `<path d="M14 68V30M86 68V30" stroke="#efe3f6" stroke-width="9"/><path d="M8 30h24M68 30h24" stroke="#efe3f6" stroke-width="4"/><circle cx="50" cy="38" r="19" fill="${accent}" stroke="${dark}" stroke-width="2.500"/><g transform="translate(36 24)" color="${dark}"><svg width="28" height="28" viewBox="0 0 24 24"><use href="#wd-${c.guild === "builders" ? "wonder" : c.guild === "moneylenders" ? "coin" : "cardcol"}"/></svg></g><path d="M30 68h40l-5 -10H35z" fill="#e1d3ea"/>`;
    default:
      return "";
  }
}

const svgOf = (view, inner, cls = "art-svg") => {
  const el = document.createElementNS(NS, "svg");
  el.setAttribute("viewBox", view);
  el.setAttribute("class", cls);
  el.setAttribute("preserveAspectRatio", "xMidYMid slice");
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = inner;
  return el;
};

const cache = new Map();
const cached = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key).cloneNode(true);
};

export function scene(c) {
  return cached(`card:${c.id}`, () => makeScene(c));
}

function makeScene(c) {
  const k = hash(c.id);
  const p = PAL[c.color];
  const sx = 18 + ((k >>> 3) % 64);
  const hills = `<path d="M0 50q${20 + (k % 20)} -${12 + (k % 10)} 40 -4t40 -2 20 6v26H0z" fill="${p[1]}" opacity=".55"/>`;
  const body = `<rect width="100" height="72" fill="${p[0]}"/><circle cx="${sx}" cy="${14 + (k % 9)}" r="${6 + (k % 4)}" fill="#fff" opacity=".55"/>${hills}<rect y="62" width="100" height="10" fill="${p[2]}" opacity=".85"/>${motif(c, k, p)}`;
  return svgOf("0 0 100 72", body);
}

export function cardFace(c, o = {}) {
  const el = h(
    "div",
    { class: `card c-${c.color} ${o.cls || ""}`.trim(), "data-card": c.id, ...(o.key ? { "data-key": o.key } : {}), style: o.w ? { "--w": `${o.w}px` } : {} },
    h("div", { class: "hd" }, h("div", { class: "fx" }, effectNodes(c)), c.gives ? h("div", { class: "chain-out", title: `Gives the ${c.gives} symbol` }, ic(`chain-${c.gives}`)) : null),
    h("div", { class: "art" }, scene(c), h("div", { class: "nm" }, c.name)),
    h("div", { class: "cost" }, costNodes(c)),
  );
  return el;
}

export function cardBack(age, o = {}) {
  return h("div", { class: `card back age${age} ${o.cls || ""}`.trim(), ...(o.key ? { "data-key": o.key } : {}) }, h("div", { class: "back-mark" }, ["", "I", "II", "III"][age]));
}

/** A one-line band of a card, for the stacks in a city. */
export function cardBand(c, o = {}) {
  return h("div", { class: `band c-${c.color} ${o.cls || ""}`.trim(), "data-card": c.id, ...(o.key ? { "data-key": o.key } : {}) }, h("div", { class: "bfx" }, effectNodes(c).slice(0, 4)), h("span", { class: "bnm" }, c.name), c.gives ? ic(`chain-${c.gives}`, "bchain") : null);
}

// ------------------------------------------------------------------ Wonders
const WONDER_SCENE = {
  pyramids: ["#f7c46b", `<circle cx="120" cy="22" r="11" fill="#fff3c0"/><path d="M10 76L70 22l60 54zM86 76L128 38l42 38z" fill="#e0a24a" stroke="#8a5a1c"/><path d="M70 22L130 76H70z" fill="#c4842e"/><rect y="76" width="170" height="26" fill="#d9a85a"/>`],
  great_library: ["#f0b98a", `<path d="M24 78V40l61-18 61 18v38z" fill="#f1e6cc" stroke="#7a6a48" stroke-width="2"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="${34 + i * 21}" y="44" width="9" height="34" fill="#fff8e8" stroke="#a59a7a"/>`).join("")}<path d="M24 78h122v8H24z" fill="#cdbf9a"/><path d="M60 58h50v8H60z" fill="#b94a2c"/>`],
  hanging_gardens: ["#bde0a8", `<path d="M20 90V70h130v20zM34 70V52h102v18zM50 52V36h70v16z" fill="#c9b27a" stroke="#6a5a30" stroke-width="1.500"/>${[28, 60, 96, 128].map((x) => `<circle cx="${x}" cy="66" r="7" fill="#3f8a3f"/>`).join("")}${[60, 85, 110].map((x) => `<circle cx="${x}" cy="48" r="6" fill="#5aa04a"/>`).join("")}<circle cx="85" cy="32" r="7" fill="#3f8a3f"/>`],
  temple_of_artemis: ["#243a66", `<circle cx="132" cy="22" r="10" fill="#f4eed0"/><circle cx="137" cy="20" r="9" fill="#243a66"/><path d="M26 44l59-18 59 18z" fill="#e8e0c8" stroke="#8a826a" stroke-width="1.500"/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${32 + i * 21}" y="46" width="8" height="32" fill="#f1ead4" stroke="#8a826a"/>`).join("")}<rect x="22" y="78" width="126" height="8" fill="#cfc6aa"/><path d="M84 76l8 -20l8 20z" fill="#f2c85c" opacity=".7"/>`],
  mausoleum: ["#6fb7c4", `<path d="M30 82V52h110v30z" fill="#ece6d6" stroke="#7a7466" stroke-width="1.500"/>${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${36 + i * 14.500}" y="54" width="6" height="26" fill="#fff9e8" stroke="#aaa28c"/>`).join("")}<path d="M38 52L85 26l47 26z" fill="#d8d0bc" stroke="#7a7466"/><path d="M62 38L85 14l23 24z" fill="#c9a24a"/><rect x="20" y="82" width="130" height="8" fill="#b9b19a"/>`],
  great_lighthouse: ["#27456f", `<path d="M70 86L76 30h18l6 56z" fill="#ece6d6" stroke="#7a7466" stroke-width="1.500"/><rect x="72" y="22" width="26" height="10" fill="#c9a24a"/><path d="M76 22l9 -12 9 12z" fill="#b94a2c"/><path d="M98 25L170 6v38z" fill="#fff2a0" opacity=".55"/><path d="M0 84q14 -7 28 0t28 0 28 0 28 0 28 0 28 0v18H0z" fill="#2f6aa8"/>`],
  colossus: ["#9dd0e6", `<path d="M70 90l6 -34h18l6 34z" fill="#c8845a" stroke="#6a3a1a" stroke-width="1.500"/><circle cx="85" cy="40" r="9" fill="#d8946a" stroke="#6a3a1a" stroke-width="1.500"/><path d="M76 54l-18 -26" stroke="#d8946a" stroke-width="7" stroke-linecap="round"/><path d="M52 18q4 -9 8 0q-2 9 -8 0z" fill="#ff8a2a"/><path d="M0 88q14 -6 28 0t28 0 28 0 28 0 30 0v14H0z" fill="#3a7ab8"/>`],
  statue_of_zeus: ["#3b2c5a", `<path d="M30 90V64h110v26z" fill="#6a5a3a"/><path d="M62 64l6 -34h34l6 34z" fill="#e0c24f" stroke="#6a4a10" stroke-width="1.500"/><circle cx="85" cy="22" r="10" fill="#efe0b0" stroke="#6a4a10" stroke-width="1.500"/><path d="M118 8l-12 22h9l-7 20 18 -26h-10z" fill="#fff59a"/>`],
  sphinx: ["#f09a6a", `<path d="M10 90V58q0 -12 24 -12h54q34 0 48 22v22z" fill="#d49a52" stroke="#7a4a1c" stroke-width="1.500"/><circle cx="50" cy="34" r="12" fill="#e0aa62" stroke="#7a4a1c" stroke-width="1.500"/><path d="M36 30q14 -20 28 0v14H36z" fill="#2c4aa0" opacity=".8"/><path d="M100 20L150 78H100z" fill="#c4783a" opacity=".6"/>`],
  circus_maximus: ["#f1b27a", `<ellipse cx="85" cy="68" rx="76" ry="24" fill="#c9a363" stroke="#6a4a1a" stroke-width="2"/><ellipse cx="85" cy="68" rx="50" ry="12" fill="#ead2a0"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${22 + i * 16.500} 58v-18a5.500 5.500 0 0 1 11 0v18z" fill="#8a6a40"/>`).join("")}<path d="M60 68h16l4 -6h18" stroke="#b8301f" stroke-width="3"/><circle cx="64" cy="72" r="3.500" fill="#3a2a18"/>`],
  piraeus: ["#a8d6f0", `<path d="M0 78q14 -6 28 0t28 0 28 0 28 0 28 0 30 0v24H0z" fill="#3a7ab8"/><path d="M40 74l6 14h54l8 -14z" fill="#7a4f23"/><path d="M72 74V26l30 40z" fill="#f2efe6" stroke="#8a8a80"/><path d="M68 74V34L46 66z" fill="#e8d8b0"/><path d="M120 50l-8 22h30l-6 -12h-10z" fill="#9a6a35"/>`],
  appian_way: ["#cfe8a8", `<path d="M0 100V60h170v40z" fill="#7aa84a"/><path d="M70 100L82 52h6l12 48z" fill="#c9c0a8"/>${[18, 42, 122, 146].map((x) => `<path d="M${x} 70l-5 -34l5 -6l5 6z" fill="#2c6a34"/>`).join("")}<path d="M0 52q30 -14 60 -2t60 0 50 -4v14H0z" fill="#8fbf7a"/>`],
};

export function wonderScene(id) {
  return cached(`wonder:${id}`, () => makeWonderScene(id));
}

function makeWonderScene(id) {
  const w = WONDER_SCENE[id] || ["#ddd", ""];
  return svgOf("0 0 170 100", `<rect width="170" height="100" fill="${w[0]}"/>${w[1]}`);
}

export function wonderEffects(w) {
  const out = [];
  if (w.gain) out.push(coinN(w.gain, "big"));
  if (w.steal) out.push(h("span", { class: "steal" }, coinN(w.steal, "neg")));
  if (w.choice) out.push(...[...w.choice].flatMap((r, i) => (i ? [slash(), res(r)] : [res(r)])));
  if (w.shields) out.push(...Array.from({ length: w.shields }, () => ic("shield", "shield")));
  if (w.destroy) out.push(h("span", { class: "destroy" }, colorIc(w.destroy), h("i", { class: "x" }, "✕")));
  if (w.effect === "library") out.push(ic("tok-law", "lib"));
  if (w.effect === "mausoleum") out.push(ic("cards", "mausoleum"));
  if (w.again) out.push(ic("again", "again"));
  if (w.vp) out.push(laurelN(w.vp, "big"));
  return out;
}

export function wonderFace(w, o = {}) {
  return h(
    "div",
    { class: `wonder ${o.built ? "built" : ""} ${o.cls || ""}`.trim(), "data-wonder": w.id, ...(o.key ? { "data-key": o.key } : {}), style: o.w ? { "--w": `${o.w}px` } : {} },
    h("div", { class: "w-art" }, wonderScene(w.id)),
    h("div", { class: "w-cost" }, [...w.cost].map((r) => res(r))),
    h("div", { class: "w-fx" }, wonderEffects(w)),
    h("div", { class: "w-nm" }, w.name),
    o.built ? h("div", { class: "w-built" }, "Built") : null,
  );
}

// ------------------------------------------------------------------ Progress tokens
export function tokenFace(t, o = {}) {
  return h(
    "div",
    { class: `ptoken ${o.cls || ""}`.trim(), "data-token": t.id, ...(o.key ? { "data-key": o.key } : {}), title: `${t.name}: ${t.text}`, style: o.w ? { "--w": `${o.w}px` } : {} },
    h("div", { class: "pt-disc" }, ic(`tok-${t.id}`), t.vp ? h("b", { class: "pt-vp" }, t.vp) : null, t.coins ? h("b", { class: "pt-coin" }, `+${t.coins}`) : null),
    o.label ? h("div", { class: "pt-nm" }, t.name) : null,
  );
}

// ------------------------------------------------------------------ what a card does, in words
export function cardLines(c) {
  const out = [];
  if (c.prod) out.push(`Produces ${[...c.prod].map((r) => RES_NAMES[r]).join(" + ")} every turn.`);
  if (c.choice) out.push(`Produces one of ${[...c.choice].map((r) => RES_NAMES[r]).join(" / ")} each turn (does not raise your opponent's trading prices).`);
  if (c.trade) out.push(`You buy ${[...c.trade].map((r) => RES_NAMES[r]).join(" and ")} from the bank for 1 coin each.`);
  if (c.shields) out.push(`${c.shields} shield${c.shields > 1 ? "s" : ""}: the Conflict pawn moves ${c.shields} space${c.shields > 1 ? "s" : ""} towards your opponent's capital.`);
  if (c.science) out.push(`Scientific symbol: ${SCI_NAMES[c.science]}. Two matching symbols earn a Progress token; six different symbols win the game.`);
  if (c.gain) out.push(`Take ${c.gain} coins now.`);
  if (c.per) out.push(`Take ${c.per_n} coin${c.per_n > 1 ? "s" : ""} for each ${c.per === "wonder" ? "Wonder built in your city" : `${c.per} card in your city`} (this one included, if it counts) when you build it.`);
  if (c.guild) out.push(GUILD_TEXT[c.guild]);
  if (c.vp) out.push(`Worth ${c.vp} victory point${c.vp > 1 ? "s" : ""}.`);
  if (c.gives) out.push(`Gives the ${CHAIN_NAMES[c.gives]} symbol: a later card showing it is free.`);
  return out;
}
const GUILD_TEXT = {
  merchants: "Now: 1 coin per yellow card in the city that has the most. End: 1 point per yellow card in the city that has the most.",
  magistrates: "Now: 1 coin per blue card in the city that has the most. End: 1 point per blue card in the city that has the most.",
  scientists: "Now: 1 coin per green card in the city that has the most. End: 1 point per green card in the city that has the most.",
  tacticians: "Now: 1 coin per red card in the city that has the most. End: 1 point per red card in the city that has the most.",
  shipowners: "Now: 1 coin per brown and grey card in the city that has the most (one city for both). End: 1 point for each.",
  builders: "End: 2 points per Wonder in the city that has the most Wonders.",
  moneylenders: "End: 1 point per set of 3 coins in the richest city.",
};

export function wonderLines(w) {
  const out = [];
  if (w.gain) out.push(`Take ${w.gain} coins.`);
  if (w.steal) out.push(`Your opponent loses ${w.steal} coins.`);
  if (w.shields) out.push(`${w.shields} shield${w.shields > 1 ? "s" : ""}.`);
  if (w.choice) out.push(`Produces one of ${[...w.choice].map((r) => RES_NAMES[r]).join(" / ")} each turn.`);
  if (w.destroy) out.push(`Discard a ${w.destroy} card of your opponent's city.`);
  if (w.effect === "library") out.push("Draw 3 of the Progress tokens set aside at the start, take one and play it.");
  if (w.effect === "mausoleum") out.push("Build a card of your choice from the discard pile for free.");
  if (w.again) out.push("Play again at once.");
  if (w.vp) out.push(`Worth ${w.vp} victory point${w.vp > 1 ? "s" : ""}.`);
  return out;
}
