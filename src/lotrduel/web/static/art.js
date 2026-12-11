// Components of the table as DOM: card faces, landmark tiles, Alliance tokens, icons. Sizes follow the CSS variable
// --w of the element (everything inside is in em), so the same builder serves the layout, the stacks and the zoom.

import { h, s } from "/static/shared/dom.js";
import { RACE_NAMES, SKILL_NAMES, symbols } from "./icons.js";
import { sceneDefs, sceneSymbol } from "./scenes.js";
import { tokenDefs } from "./token-art.js";

const SVG = "http://www.w3.org/2000/svg";

export function installArt() {
  if (document.getElementById("lotr-art")) return;
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("id", "lotr-art");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  svg.innerHTML = sceneDefs() + symbols() + tokenDefs();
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

const regionIcon = (r) => ic(`r-${r}`, "ic-region", r[0].toUpperCase() + r.slice(1));
// Icons with their own viewBox: the standee (the Unit as a raised hand) and the hanging ribbon tab of a chaining symbol.
const icv = (name, vb, cls, title = "") => {
  const el = s("svg", { class: `ic ${cls}`, viewBox: vb, "aria-hidden": "true" }, s("use", { href: `#i-${name}` }));
  if (title) el.append(s("title", {}, title));
  return el;
};
const pawn = (n) => h("span", { class: "pawn-n" }, icv("stand", "0 0 32 40", "ic-stand"), h("b", {}, n));
const coinBig = (n) => h("span", { class: "coin-big" }, ic("coin", "ic-coin-big"), h("b", {}, n));
const chev = (right) => ic("chev", right ? "ic-chev flip" : "ic-chev");
const tabIc = (name) => icv(`tab-${name}`, "0 0 32 44", "ic-tab");

// What a Chapter card gives, drawn big in its header band (the chaining symbol it gives hangs at the top right).
function headerContent(card) {
  switch (card.color) {
    case "red":
      return [regionIcon(card.regions[0]), chev(), pawn(card.units), chev(true), regionIcon(card.regions[1])];
    case "grey":
      return card.gives.map((alts) => h("span", { class: "alts" }, alts.map((k, j) => [j ? h("i", { class: "slash" }, "/") : null, ic(k, "ic-skill", SKILL_NAMES[k])])));
    case "green":
      return [ic(card.race, "ic-race", RACE_NAMES[card.race])];
    case "blue":
      return Array.from({ length: card.rings }, () => ic("ring", "ic-ring-big"));
    case "yellow":
      return [coinBig(card.coin_gain)];
    case "purple":
      return card.effects.map((e) => (e === "move" ? ic("move", "ic-eff") : e === "coin" ? ic("mask_x", "ic-eff", "Your opponent loses 1 Coin") : h("span", { class: "eff-remove" }, icv("stand", "0 0 32 40", "ic-eff ic-unit-x"), ic("cross", "ic-eff-x"))));
    default:
      return [];
  }
}

// The cost: big medallions (Coins, then Skills) floating over the top of the painting on their own dark discs. They shrink
// (and overlap a little) when many, so the row always fits beside the chaining-in tab.
function costRow(card) {
  const n = (card.coins ? 1 : 0) + (card.skills?.length || 0);
  if (!n) return null;
  const room = card.chain_in ? 5.95 : 8.3;
  const sz = Math.min(1.9, (room + (n - 1) * 0.2) / n);
  const items = [];
  if (card.coins) items.push(h("span", { class: "cost-coin" }, ic("coin"), h("b", {}, card.coins)));
  for (const k of card.skills || []) items.push(ic(k, "ic-skill-s", SKILL_NAMES[k]));
  return h("div", { class: `cost ${card.chain_in ? "tabbed" : ""}`, style: { "--sz": `${sz.toFixed(2)}em` } }, items);
}

// A Chapter card. opts: mini (header band only), key (data-key), cls, back (a face-down card).
// Frame: a tall header band (big effect icons, knotwork border, the chaining symbol it gives hanging at the top right),
// the chaining symbol it needs hanging under the band at the left, the cost medallions over the painting, the name.
export function cardFace(card, opts = {}) {
  if (opts.back) return h("div", { class: `card back ${opts.cls || ""}`, "data-key": opts.key, "data-ch": opts.chapter }, h("div", { class: "back-rune" }, RUNES[opts.chapter] || "ᚹ"));
  const out = card.chain_out ? h("span", { class: "chain-out", title: "Chaining symbol: makes a later card free" }, opts.mini ? ic(`ch-${card.chain_out}`) : tabIc(card.chain_out)) : null;
  return h(
    "div",
    { class: `card c-${card.color} ${opts.mini ? "mini" : ""} ${opts.cls || ""}`, "data-key": opts.key ?? `card:${card.id}`, "data-card": card.id, onclick: opts.onclick },
    h("div", { class: "hd" }, h("div", { class: "fx" }, headerContent(card)), out),
    opts.mini
      ? h("div", { class: "nm" }, card.name)
      : [
          h("div", { class: "art" }, art(card.id)),
          card.chain_in ? h("span", { class: "chain-in", title: "Free if you have the matching chaining symbol" }, tabIc(card.chain_in)) : null,
          costRow(card),
          h("div", { class: "nm" }, card.name),
        ],
  );
}

// What a Landmark tile does besides raising the Fortress, as icons.
function tileEffects(t) {
  const out = [];
  if (t.units) out.push(pawn(t.units));
  if (t.coins) out.push(coinBig(t.coins));
  for (let i = 0; i < t.moves; i++) out.push(ic("move", "ic-eff"));
  for (let i = 0; i < t.rings; i++) out.push(ic("ring", "ic-ring-big"));
  if (t.other === "discard") out.push(h("span", { class: "fx-text" }, "play a card from the discard"));
  if (t.other === "alliance") out.push(h("span", { class: "fx-text" }, "ally with a Race"));
  if (t.other === "grey") out.push(h("span", { class: "fx-text" }, "discard an enemy Grey card"));
  return out;
}

// A Landmark tile: a slim header strip (region banner with the Fortress it raises, name, what it gives) and a slim bottom
// strip (Skill cost + the Coin per Fortress already built); the painting shows between them.
export function tileFace(t, opts = {}) {
  return h(
    "div",
    { class: `tile ${opts.cls || ""}`, "data-key": opts.key ?? `tile:${t.id}`, "data-tile": t.id, onclick: opts.onclick },
    h("div", { class: "art" }, art(`tile-${t.id}`)),
    h("div", { class: "tile-top" }, h("span", { class: "tile-emb", title: `Raises a Fortress in ${t.region[0].toUpperCase() + t.region.slice(1)}` }, regionIcon(t.region), ic("fort", "ic-fort-b")), h("b", { class: "nm" }, t.name), h("div", { class: "tile-fx" }, tileEffects(t))),
    h(
      "div",
      { class: "tile-bot" },
      h("div", { class: "cost" }, t.skills.map((k) => ic(k, "ic-skill-s", SKILL_NAMES[k]))),
      h("span", { class: "fort-cost", title: "Plus 1 Coin per Fortress you already have on the board" }, ic("fort"), h("i", {}, "+1 each")),
    ),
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

export const tokenShort = (tokenId) => SHORT[tokenId.split(":")[1]];

// An Alliance token: an embossed shield in the Race's colour, its crest and a pictogram of the effect (token-art.js).
export function tokenFace(tokenId, catalog, opts = {}) {
  const [race, effect] = tokenId.split(":");
  const info = catalog.tokens[race].find((t) => t.effect === effect);
  const el = h(
    "div",
    { class: `token ${opts.cls || ""} t-${race}`, "data-key": opts.key ?? `token:${tokenId}`, "data-token": tokenId, "aria-label": `${RACE_NAMES[race]}: ${info.text}` },
    s("svg", { class: "shield", viewBox: "0 0 60 70", "aria-hidden": "true" }, s("use", { href: `#tk-${race}-${effect}` })),
    h("div", { class: "tk-text" }, SHORT[effect]),
  );
  if (opts.full) el.append(h("p", { class: "tk-full" }, info.text));
  return el;
}

// A face-down stack's back: rune of the chapter.
export const RUNES = { 1: "ᚹ", 2: "ᚱ", 3: "ᛉ" };
export const ROMAN = { 1: "I", 2: "II", 3: "III" };
export { RACE_NAMES, SKILL_NAMES };
