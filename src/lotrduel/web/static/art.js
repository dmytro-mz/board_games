// Components of the table as DOM: card faces, landmark tiles, Alliance tokens, icons. Sizes follow the CSS variable
// --w of the element (everything inside is in em), so the same builder serves the layout, the stacks and the zoom.

import { h, s } from "/static/shared/dom.js";
import { RACE_NAMES, SKILL_NAMES, symbols } from "./icons.js";
import { sceneDefs, sceneSymbol } from "./scenes.js";

const SVG = "http://www.w3.org/2000/svg";

export function installArt() {
  if (document.getElementById("lotr-art")) return;
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("id", "lotr-art");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  svg.innerHTML = sceneDefs() + symbols();
  document.body.prepend(svg);
}

// <svg class="ic ic-name"><use href="#i-name"/></svg>
export function ic(name, cls = "", title = "") {
  const el = s("svg", { class: `ic ic-${name} ${cls}`, viewBox: "0 0 32 32", "aria-hidden": "true" }, s("use", { href: `#i-${name}` }));
  if (title) el.append(s("title", {}, title));
  return el;
}

// Cards are painted on 100 x 110, tiles on 100 x 74 (see scenes.js).
export function art(id, cls = "") {
  const svg = artSvg(id, cls);
  const host = document.getElementById("lotr-art");
  if (host && !document.getElementById(`a-${id}`)) host.insertAdjacentHTML("beforeend", sceneSymbol(id));
  return svg;
}
const artSvg = (id, cls = "") => s("svg", { class: `art-svg ${cls}`, viewBox: id.startsWith("tile-") ? "0 0 100 74" : "0 0 100 110", preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" }, s("use", { href: `#a-${id}` }));

const regionIcon = (r) => ic(`r-${r}`, "ic-region");
const pawn = (n) => h("span", { class: "pawn-n" }, ic("unit", "ic-unit"), h("b", {}, n));

// What a Chapter card gives, drawn in its header.
function headerContent(card) {
  switch (card.color) {
    case "red":
      return [regionIcon(card.regions[0]), h("span", { class: "arrow" }, "‹"), pawn(card.units), h("span", { class: "arrow" }, "›"), regionIcon(card.regions[1])];
    case "grey":
      return card.gives.map((alts, i) => h("span", { class: "alts" }, alts.map((k, j) => [j ? h("i", { class: "slash" }, "/") : null, ic(k, "ic-skill", SKILL_NAMES[k])])));
    case "green":
      return [ic(card.race, "ic-race", RACE_NAMES[card.race])];
    case "blue":
      return Array.from({ length: card.rings }, () => ic("ring", "ic-ring-big"));
    case "yellow":
      return [h("span", { class: "coin-big" }, ic("coin", "ic-coin-big"), h("b", {}, card.coin_gain))];
    case "purple":
      return card.effects.map((e) => (e === "move" ? ic("move", "ic-eff") : e === "coin" ? ic("mask_x", "ic-eff", "Your opponent loses 1 Coin") : h("span", { class: "eff-remove" }, ic("unit", "ic-eff ic-unit-x"), ic("cross", "ic-eff-x"))));
    default:
      return [];
  }
}

// The cost row: a chaining symbol (free if you own its giver), Coins, then Skill symbols.
function costRow(card) {
  const items = [];
  if (card.chain_in) items.push(h("span", { class: "chain-in", title: "Free if you have the matching chaining symbol" }, ic(`ch-${card.chain_in}`)));
  if (card.coins) items.push(h("span", { class: "cost-coin" }, ic("coin"), h("b", {}, card.coins)));
  for (const k of card.skills || []) items.push(ic(k, "ic-skill-s", SKILL_NAMES[k]));
  return items.length ? h("div", { class: "cost" }, items) : null;
}

// A Chapter card. opts: mini (header band only), key (data-key), cls, back (a face-down card).
export function cardFace(card, opts = {}) {
  if (opts.back) return h("div", { class: `card back ${opts.cls || ""}`, "data-key": opts.key, "data-ch": opts.chapter }, h("div", { class: "back-rune" }, RUNES[opts.chapter] || "ᚹ"));
  const el = h(
    "div",
    { class: `card c-${card.color} ${opts.mini ? "mini" : ""} ${opts.cls || ""}`, "data-key": opts.key ?? `card:${card.id}`, "data-card": card.id, onclick: opts.onclick },
    h("div", { class: "hd" }, headerContent(card)),
    opts.mini ? h("div", { class: "nm" }, card.name) : [costRow(card), h("div", { class: "art" }, art(card.id)), h("div", { class: "nm" }, card.name)],
    card.chain_out ? h("span", { class: "chain-out", title: "Chaining symbol" }, ic(`ch-${card.chain_out}`)) : null,
  );
  return el;
}

// What a Landmark tile does besides raising the Fortress, as icons.
function tileEffects(t) {
  const out = [];
  if (t.units) out.push(pawn(t.units));
  if (t.coins) out.push(h("span", { class: "coin-big" }, ic("coin", "ic-coin-big"), h("b", {}, t.coins)));
  for (let i = 0; i < t.moves; i++) out.push(ic("move", "ic-eff"));
  for (let i = 0; i < t.rings; i++) out.push(ic("ring", "ic-ring-big"));
  if (t.other === "discard") out.push(h("span", { class: "fx-text" }, "play a card from the discard"));
  if (t.other === "alliance") out.push(h("span", { class: "fx-text" }, "ally with a Race"));
  if (t.other === "grey") out.push(h("span", { class: "fx-text" }, "discard an enemy Grey card"));
  return out;
}

// A Landmark tile. `cost` (when known) is the Coin price right now.
export function tileFace(t, opts = {}) {
  return h(
    "div",
    { class: `tile ${opts.cls || ""}`, "data-key": opts.key ?? `tile:${t.id}`, "data-tile": t.id, onclick: opts.onclick },
    h("div", { class: "art" }, art(`tile-${t.id}`)),
    h("div", { class: "tile-top" }, regionIcon(t.region), h("b", { class: "nm" }, t.name), h("span", { class: "fort-cost", title: "Plus 1 Coin per Fortress you already have on the board" }, ic("fort"), h("i", {}, "+1 each"))),
    h("div", { class: "cost" }, t.skills.map((k) => ic(k, "ic-skill-s", SKILL_NAMES[k]))),
    h("div", { class: "tile-fx" }, h("span", { class: "fort-gain" }, ic("fort"), h("i", {}, "›"), regionIcon(t.region)), tileEffects(t)),
  );
}

const SHORT = {
  yellow_turn: "Yellow card: another turn",
  red_anywhere: "Red card: Units to any region",
  skill_any: "Once a turn: any Skill",
  landmark_free: "Landmarks cost no extra Coins",
  landmark_turn: "Landmark: another turn",
  green_moves: "Green card: 2 movements",
  eagle: "Eagle: counts as a Race",
  blue_unit: "Blue card: 1 Unit anywhere",
  chain_coins: "Chaining: 3 Coins",
  yellow_quest: "Yellow card: 1 quest step",
  red_unit: "Red card: 1 extra Unit",
  discard_double: "Discard: double Coins",
  ent_turn: "Another turn",
  ent_fortress: "Remove an enemy Fortress",
  ent_choice: "3 maneuvers",
  wiz_quest: "2 quest steps",
  wiz_place: "Place 2 Units",
  wiz_discard: "Play a card from the discard",
};

// An Alliance token: a shield with the Race's mark.
export function tokenFace(tokenId, catalog, opts = {}) {
  const [race, effect] = tokenId.split(":");
  const info = catalog.tokens[race].find((t) => t.effect === effect);
  const el = h(
    "div",
    { class: `token ${opts.cls || ""} t-${race}`, "data-key": opts.key ?? `token:${tokenId}`, "data-token": tokenId, title: `${RACE_NAMES[race]}: ${info.text}` },
    s(
      "svg",
      { class: "shield", viewBox: "0 0 46 52", "aria-hidden": "true" },
      s("path", { d: "M3 4Q23-2 43 4V28Q42 44 23 50Q4 44 3 28Z", class: "shield-bg" }),
      s("use", { href: `#i-${race === "hobbits" && effect === "eagle" ? "eagle" : race}`, x: 8, y: 9, width: 30, height: 30 }),
    ),
    h("div", { class: "tk-text" }, SHORT[effect]),
  );
  if (opts.full) el.append(h("p", { class: "tk-full" }, info.text));
  return el;
}

// A face-down stack's back: rune of the chapter.
export const RUNES = { 1: "ᚹ", 2: "ᚱ", 3: "ᛉ" };
export const ROMAN = { 1: "I", 2: "II", 3: "III" };
export { RACE_NAMES, SKILL_NAMES };
