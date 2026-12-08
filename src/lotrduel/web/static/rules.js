// "How to play": the rules in short, and the Player Aid (Landmark tiles, Alliance tokens, Quest track spaces).

import { h, openDialog } from "/static/shared/dom.js";
import { RACE_NAMES, ic, tileFace } from "./art.js";
import { BONUS_TEXT, ICONS } from "./quest-art.js";

export const LANDMARK_TEXT = {
  "barad-dur": "Place 1 Fortress in Mordor. Take all the cards in the discard, secretly choose 1, and play it for free.",
  bree: "Place 1 Fortress and 2 Units in Arnor. Complete 2 movements on the central board.",
  erebor: "Place 1 Fortress in Rhovanion. Take 5 Coins. Complete 1 movement.",
  "grey-havens": "Place 1 Fortress in Lindon. Take the top 2 tokens of any Race, reveal them and choose 1; the second goes back, face down, on top of its stack.",
  "helms-deep": "Place 1 Fortress and 3 Units in Rohan.",
  isengard: "Place 1 Fortress in Enedwaith. Discard 1 Grey card from your opponent's play area. Move your character 1 space on the Quest of the Ring track.",
  "minas-tirith-tile": "Place 1 Fortress and 1 Unit in Gondor. Move your character 2 spaces on the Quest of the Ring track.",
};

// A Quest Bonus space as on the track (the same generated medallion), for the Player Aid.
function medal(kind) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  el.setAttribute("class", "medal");
  el.setAttribute("viewBox", "-26 -26 52 52");
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = ICONS[kind];
  return el;
}

export function rulesDialog(cfg) {
  const sec = (title, ...body) => h("section", { class: "rule-sec" }, h("h3", {}, title), body);
  const li = (...x) => h("li", {}, x);
  const bonus = (icon, text) => h("div", { class: "bonus-row" }, icon, h("span", {}, text));
  const body = h(
    "div",
    { class: "rules-body" },
    sec("The goal", h("p", {}, "You play over three chapters. One of you leads the Fellowship of the Ring, the other is Sauron. You win at once if you fulfil one of three victory conditions:"), h("ul", {}, li(h("b", {}, "The Quest of the Ring. "), "Frodo and Sam reach Mount Doom (Fellowship), or the Nazgûl catch them (Sauron)."), li(h("b", {}, "Support of the Races. "), "Gather 6 different Race symbols on your Green cards (the Eagle token counts as one)."), li(h("b", {}, "Conquering Middle-earth. "), "Be present in all 7 regions, with a Fortress and/or at least 1 Unit."), li("If nobody has won after chapter 3, whoever is present in the most regions wins (a tie is shared).")), h("p", {}, "Sauron begins.")),
    sec("Your turn", h("p", {}, "Take a card from the layout that is not partly covered by another card, then play it in front of you or discard it for the Coins of the current chapter (1, 2 or 3). Or take a Landmark tile. After a card, the cards that are now free are turned face up."), h("p", {}, "When the last card of a chapter is taken, the next chapter is laid out and Landmark tiles are topped up to 3. The player who ended the chapter does not begin the next one.")),
    sec("What a card costs", h("ul", {}, li("A card may need Coins and Skill symbols. Your Grey cards give Skills. Each symbol pays one need per turn; a Skill you lack costs 1 Coin. A ", h("b", {}, "/"), " gives you one of its Skills per turn."), li("A card with a ", h("b", {}, "chaining symbol"), " on its left is free if one of your played cards shows that symbol in its top-right corner."), li("Landmark tiles cost 1 extra Coin for each of your Fortresses already on the board, besides their Skills."))),
    sec("The colours", h("ul", {}, li(h("b", {}, "Grey"), " Skills for later turns."), li(h("b", {}, "Yellow"), " Coins now."), li(h("b", {}, "Blue"), " One step on the Quest of the Ring per Ring."), li(h("b", {}, "Green"), " A Race. Two matching symbols, or (once per game) three different ones, let you reveal Alliance tokens and keep one."), li(h("b", {}, "Red"), " Place the shown number of Units in one of the two regions on its banners."), li(h("b", {}, "Purple"), " (chapter 3) Move a Unit, make your opponent lose a Coin, or remove an enemy Unit, in the order shown."))),
    sec("Units and conflicts", h("p", {}, "When Units arrive in a region where the enemy has Units, each side removes one Unit, again and again, until one side has none there. An enemy Fortress causes no conflict and does not stop you. A movement takes a Unit to a connected region and must be completed if you can.")),
    sec("The Quest of the Ring", h("p", {}, "Each Ring on a Blue card moves your character one space. When you reach or pass a Bonus space you get its effect. Frodo's moves carry the Nazgûl along, so the gap between them only ever shrinks."), ...Object.keys(BONUS_TEXT).map((kind) => bonus(medal(kind), BONUS_TEXT[kind]))),
    sec("Landmark tiles", h("div", { class: "aid-grid" }, cfg.tiles.map((t) => h("div", { class: "aid-tile", style: { "--w": "70px" } }, tileFace(t, { key: `rules:${t.id}` }), h("p", {}, LANDMARK_TEXT[t.id]))))),
    sec("Alliance tokens", h("p", {}, "There are 18 Alliance tokens: exactly 3 for each of the 6 Races, one stack of 3 per Race, face down. The table does not count the tokens left in a stack, so remember what has been revealed. Below is every token of every Race."), h("div", { class: "aid-races" }, Object.entries(cfg.tokens).map(([race, list]) => h("div", { class: "aid-race" }, h("h4", {}, ic(race, "ic-race"), RACE_NAMES[race], ["ents", "wizards"].includes(race) ? h("small", {}, " (their effects happen once, when you gain the token)") : null), h("ul", {}, list.map((t) => li(t.text))))))),
  );
  return openDialog(h("div", { class: "modal rules" }, h("h2", {}, "How to play"), body, h("div", { class: "actions" }, h("button", { class: "btn primary", onclick: (e) => e.target.closest(".backdrop").click() }, "Close"))));
}
