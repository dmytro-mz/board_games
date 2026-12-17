// Development cards, noble tiles and deck backs. The art is generated from the card number (original scenes: mines,
// ships and palaces in the colour of the card's gem), built once per card and cached as SVG markup.

import { h, s } from "/static/shared/dom.js";
import { gem, GEM_COLORS } from "./sprite.js";
import { cap, plural, S } from "./state.js";

const PAL = [
  ["#eef3fa", "#b9c9de", "#8ea4c2", "#566f8f", "#ffffff"], // diamond
  ["#a9ccf8", "#4f8fe0", "#2f66b8", "#1b3c76", "#d4e6ff"], // sapphire
  ["#b3ebc9", "#4cbf84", "#2a8a5c", "#14543a", "#dcffe9"], // emerald
  ["#ffbcb0", "#e5675c", "#b53a3a", "#6f1d25", "#ffddd6"], // ruby
  ["#b4b4c8", "#70708c", "#3f3f56", "#1b1b29", "#e1e1f0"], // onyx
];

function rng(seed) {
  let a = (seed * 2654435761 + 12345) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n) => Math.round(n * 10) / 10;

function crystals(r, p, cx, base, n, big) {
  let out = "";
  for (let i = 0; i < n; i++) {
    const x = cx + (r() - 0.5) * 46;
    const w = (6 + r() * 7) * big;
    const hgt = (14 + r() * 22) * big;
    const lean = (r() - 0.5) * 8;
    out += `<path d="M${f(x - w)} ${base}L${f(x - w * 0.5 + lean)} ${f(base - hgt * 0.8)}L${f(x + lean)} ${f(base - hgt)}L${f(x + w * 0.5 + lean)} ${f(base - hgt * 0.8)}L${f(x + w)} ${base}Z" fill="${p[4]}" opacity="${f(0.55 + r() * 0.4)}" stroke="${p[3]}" stroke-width="0.6"/><path d="M${f(x)} ${base}L${f(x + lean)} ${f(base - hgt)}" stroke="${p[3]}" stroke-width="0.5" opacity="0.6"/>`;
  }
  return out;
}

function sceneMine(r, p, CARD) {
  let o = `<rect width="100" height="140" fill="url(#sk${CARD})"/>`;
  o += `<path d="M0 78 22 54 40 70 60 46 82 66 100 52V140H0Z" fill="${p[2]}" opacity="0.7"/>`;
  let ridge = "M0 92";
  for (let x = 10; x <= 100; x += 10) ridge += `L${x} ${f(86 + r() * 16 - 4)}`;
  o += `<path d="${ridge}V140H0Z" fill="${p[3]}"/>`;
  const mx = 30 + r() * 40;
  o += `<path d="M${f(mx - 14)} 104V84q14-18 28 0v20Z" fill="#0b0b12" opacity="0.85"/><path d="M${f(mx - 14)} 104V84q14-18 28 0" fill="none" stroke="#8a6a3a" stroke-width="2.4"/><path d="M${f(mx - 10)} 104V90M${f(mx + 10)} 104V90" stroke="#8a6a3a" stroke-width="2"/>`;
  o += crystals(r, p, mx + (r() - 0.5) * 30, 116, 3 + Math.floor(r() * 3), 1);
  return o;
}

function sceneShip(r, p, CARD) {
  let o = `<rect width="100" height="140" fill="url(#sk${CARD})"/><circle cx="${f(20 + r() * 60)}" cy="${f(36 + r() * 12)}" r="${f(9 + r() * 5)}" fill="${p[4]}" opacity="0.8"/>`;
  for (let i = 0; i < 4; i++) {
    const y = 92 + i * 10;
    let wave = `M0 ${y}`;
    for (let x = 0; x <= 100; x += 12.5) wave += `Q${f(x + 6.25)} ${f(y + (i % 2 ? 4 : -4))} ${f(x + 12.5)} ${y}`;
    o += `<path d="${wave}V140H0Z" fill="${i % 2 ? p[2] : p[3]}" opacity="${f(0.55 + i * 0.12)}"/>`;
  }
  const sx = 24 + r() * 32;
  const sy = 90;
  o += `<path d="M${f(sx - 18)} ${sy}h40l-7 10h-26Z" fill="#3a2a1a" stroke="#1a120a" stroke-width="0.8"/><path d="M${f(sx + 2)} ${sy}V${sy - 44}" stroke="#2a1d10" stroke-width="1.6"/>`;
  o += `<path d="M${f(sx + 4)} ${sy - 2}V${sy - 40}L${f(sx + 20)} ${sy - 4}Z" fill="${p[4]}" stroke="${p[3]}" stroke-width="0.7"/><path d="M${f(sx)} ${sy - 4}V${sy - 36}L${f(sx - 14)} ${sy - 4}Z" fill="${p[4]}" opacity="0.85" stroke="${p[3]}" stroke-width="0.7"/>`;
  if (r() > 0.4) o += `<path d="M${f(70 + r() * 10)} 80l8-16 8 16Z" fill="${p[4]}" opacity="0.6"/>`;
  return o;
}

function scenePalace(r, p, CARD) {
  let o = `<rect width="100" height="140" fill="url(#sk${CARD})"/>`;
  for (let i = 0; i < 5; i++) o += `<circle cx="${f(r() * 100)}" cy="${f(10 + r() * 30)}" r="${f(0.6 + r() * 0.9)}" fill="${p[4]}" opacity="0.8"/>`;
  o += `<path d="M0 100h100v40H0Z" fill="${p[3]}"/>`;
  const towers = [[6, 18, 36], [24, 14, 52], [60, 14, 46], [78, 16, 34]];
  for (const [x, w, hgt] of towers) {
    const top = 104 - hgt - r() * 6;
    o += `<rect x="${x}" y="${f(top)}" width="${w}" height="${f(104 - top)}" fill="${p[2]}" stroke="${p[3]}" stroke-width="0.8"/><path d="M${x - 1.5} ${f(top)}L${x + w / 2} ${f(top - 12)}L${x + w + 1.5} ${f(top)}Z" fill="${p[3]}"/><path d="M${x + w / 2 - 2} ${f(top + 14)}v8a2 2 0 0 0 4 0v-8a2 2 0 0 0 -4 0Z" fill="${p[0]}" opacity="0.75"/>`;
  }
  o += `<rect x="38" y="62" width="22" height="44" fill="${p[1]}" stroke="${p[3]}" stroke-width="0.8"/><path d="M36 62a13 13 0 0 1 26 0Z" fill="${p[4]}" stroke="${p[3]}" stroke-width="0.8"/><path d="M43 106V88a6 6 0 0 1 12 0v18Z" fill="#0b0b12" opacity="0.8"/><path d="M49 49V40l8 3-8 3" fill="${GEM_COLORS[0]}" stroke="${p[3]}" stroke-width="0.6"/>`;
  return o;
}

const artCache = new Map();
export function artMarkup(card) {
  if (artCache.has(card)) return artCache.get(card);
  const spec = S.config.cards[card];
  const p = PAL[spec.bonus];
  const r = rng(card + 1);
  const scene = [sceneMine, sceneShip, scenePalace][spec.level - 1](r, p, card);
  const html = `<defs><linearGradient id="sk${card}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs>${scene}`;
  artCache.set(card, html);
  return html;
}

const costNode = (g, n) => h("span", { class: `cc g${g}` }, n);

// A card face. `opts.hold` hides it while a flight to it is under way.
export function cardEl(card, opts = {}) {
  const spec = S.config.cards[card];
  const art = s("svg", { class: "art", viewBox: "0 0 100 140", preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" });
  art.innerHTML = artMarkup(card);
  const costs = [];
  for (let g = 0; g < 5; g++) if (spec.cost[g]) costs.push(costNode(g, spec.cost[g]));
  return h(
    "div",
    { class: `card l${spec.level} g${spec.bonus}${opts.cls ? ` ${opts.cls}` : ""}${S.hold.has(`card:${card}`) ? " held" : ""}`, "data-slot": `card:${card}`, title: cardTitle(card) },
    art,
    h("div", { class: "ctop" }, spec.points ? h("span", { class: "pts" }, spec.points) : h("span"), gem(spec.bonus, "gem big")),
    h("div", { class: "costs" }, costs),
    h("span", { class: "lvl" }, "●".repeat(spec.level)),
  );
}

export function cardTitle(card) {
  const spec = S.config.cards[card];
  const cost = spec.cost.map((n, g) => (n ? `${n} ${S.config.gem_names[g]}` : "")).filter(Boolean).join(", ");
  return `Level ${spec.level} · ${cap(S.config.gem_names[spec.bonus])} bonus${spec.points ? ` · ${plural(spec.points, "point")}` : ""} · costs ${cost || "nothing"}`;
}

// The back of a card of that level (a deck, or a card reserved blindly).
export function backEl(level, cls = "", slot = null) {
  return h(
    "div",
    { class: `card back l${level}${cls ? ` ${cls}` : ""}`, "data-slot": slot, title: `A level ${level} card, face down` },
    s("svg", { class: "art", viewBox: "0 0 100 140", preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" }, s("use", { href: `#back${level}` })),
    h("span", { class: "lvl big" }, "●".repeat(level)),
  );
}

// ------------------------------------------------------------------ nobles
const SKIN = ["#f1c9a5", "#e0a97f", "#c98c63", "#f6d7bd", "#a86f4b"];
const ROBE = [
  ["#7a2e5b", "#d9a441"], ["#24527a", "#e6c15a"], ["#3c6e47", "#e9d27a"], ["#8a3a2a", "#f0c872"], ["#3d3a73", "#d6b24a"],
  ["#2f6a6a", "#e8c266"], ["#6a3f1e", "#e5bd5d"], ["#5b2a73", "#eacb73"], ["#22404f", "#d9b04a"], ["#7a4a2e", "#efd58a"],
];

function portrait(id) {
  const r = rng(id + 101);
  const [robe, trim] = ROBE[id % ROBE.length];
  const skin = SKIN[Math.floor(r() * SKIN.length)];
  const hat = id % 4;
  let o = `<defs><radialGradient id="nb${id}" cx="0.5" cy="0.35" r="0.8"><stop offset="0" stop-color="${trim}" stop-opacity="0.55"/><stop offset="1" stop-color="${robe}"/></radialGradient></defs><rect width="100" height="100" fill="url(#nb${id})"/>`;
  o += `<path d="M10 100q2-26 40-26t40 26Z" fill="${robe}" stroke="${trim}" stroke-width="2"/><path d="M38 78l12 14 12-14" fill="none" stroke="${trim}" stroke-width="2.4"/><rect x="43" y="64" width="14" height="14" rx="5" fill="${skin}"/>`;
  o += `<ellipse cx="50" cy="48" rx="15.5" ry="18" fill="${skin}" stroke="rgba(0,0,0,0.25)" stroke-width="0.8"/>`;
  o += `<circle cx="44" cy="48" r="1.5" fill="#222"/><circle cx="56" cy="48" r="1.5" fill="#222"/><path d="M45 58q5 3.4 10 0" fill="none" stroke="#7a3b2b" stroke-width="1.3" stroke-linecap="round"/>`;
  if (hat === 0) o += `<path d="M33 38 36 20l7 8 7-12 7 12 7-8 3 18Z" fill="#f2bd2e" stroke="#a8700f" stroke-width="1.2" stroke-linejoin="round"/><circle cx="50" cy="26" r="2.2" fill="#d83a3c"/>`;
  else if (hat === 1) o += `<path d="M30 40q0-24 20-24t20 24q-20-8-40 0Z" fill="${robe}" stroke="${trim}" stroke-width="1.6"/><path d="M62 24q14-6 16 12" fill="none" stroke="#f4f1e6" stroke-width="3" stroke-linecap="round"/>`;
  else if (hat === 2) o += `<path d="M32 42q2-22 18-22t18 22q-18-9-36 0Z" fill="#2a2018"/><path d="M28 40h44" stroke="${trim}" stroke-width="3" stroke-linecap="round"/>`;
  else o += `<path d="M32 40q4-18 18-18t18 18q-18-7-36 0Z" fill="${trim}" stroke="#a8700f" stroke-width="1"/><path d="M42 24l8-8 8 8" fill="none" stroke="#fff" stroke-width="1.6"/>`;
  return o;
}

export function nobleEl(id, opts = {}) {
  const req = S.config.nobles[id];
  const art = s("svg", { class: "art", viewBox: "0 0 100 100", "aria-hidden": "true" });
  art.innerHTML = portrait(id);
  const wants = [];
  for (let g = 0; g < 5; g++) if (req[g]) wants.push(h("span", { class: `nw g${g}` }, gem(g, "gem"), h("b", {}, req[g])));
  const text = req.map((n, g) => (n ? `${n} ${S.config.gem_names[g]}` : "")).filter(Boolean).join(", ");
  return h(
    "div",
    { class: `noble${opts.cls ? ` ${opts.cls}` : ""}${S.hold.has(`noble:${id}`) ? " held" : ""}`, "data-slot": `noble:${id}`, title: `Noble · ${S.config.noble_points} points · needs ${text} in bonuses` },
    art,
    h("span", { class: "npts" }, S.config.noble_points),
    h("div", { class: "nwants" }, wants),
  );
}

// The card backs and the crown are shared symbols.
export function installBacks() {
  const svg = document.querySelector("#sprite defs");
  if (!svg || svg.querySelector("#back1")) return;
  const tints = [["#3f8a5a", "#1c4f33"], ["#d1a23a", "#7d5a14"], ["#3d6fb4", "#1b3a6c"]];
  let o = "";
  tints.forEach(([a, b], i) => {
    o += `<symbol id="back${i + 1}" viewBox="0 0 100 140"><defs><linearGradient id="bg${i + 1}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="100" height="140" fill="url(#bg${i + 1})"/><rect x="7" y="7" width="86" height="126" rx="7" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.5"/><path d="M50 30 70 70 50 110 30 70Z" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="1.5"/><path d="M50 44 61 70 50 96 39 70Z" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.5)" stroke-width="1"/><path d="M12 20h14M74 20h14M12 120h14M74 120h14" stroke="rgba(255,255,255,0.45)" stroke-width="1.5"/></symbol>`;
  });
  svg.insertAdjacentHTML("beforeend", o);
}
