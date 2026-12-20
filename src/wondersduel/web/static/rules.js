// "How to play": the rules in short, with the Wonders, Progress tokens and the three Ages' cards as a quick reference.
import { h, openDialog } from "/static/shared/dom.js";
import { COLOR_NAMES, cardFace, ic, tokenFace, wonderFace, wonderLines } from "./art.js";

export function rulesDialog(cfg) {
  const sec = (title, ...body) => h("section", { class: "rule-sec" }, h("h3", {}, title), body);
  const li = (...x) => h("li", {}, x);
  const body = h(
    "div",
    { class: "rules-body" },
    sec("The goal", h("p", {}, "You each build a city over three Ages. The game can end at once by ", h("b", {}, "military supremacy"), " (the Conflict pawn reaches your opponent's capital) or ", h("b", {}, "scientific supremacy"), " (you own six different scientific symbols). Otherwise, after Age III, the most victory points wins; a tie goes to the most points from blue cards.")),
    sec("Your turn", h("p", {}, "Take a card that is not covered by another card, then do one of three things with it:"), h("ul", {}, li(h("b", {}, "Build it"), ": pay its cost and add it to your city. Some cards are free if you own a building showing the card's chaining symbol (white)."), li(h("b", {}, "Discard it"), " for 2 coins plus 1 per yellow card in your city."), li(h("b", {}, "Build a Wonder with it"), ": pay the Wonder's cost (not the card's) and slide the card under it. Only seven Wonders are ever built: when the seventh stands, the eighth goes back to the box.")), h("p", {}, "Then face-down cards that are now free are turned up. Some Wonders let you play again at once.")),
    sec("Paying", h("p", {}, "Resources are never spent: a card's production is yours every turn. What you lack, you buy from the bank for ", h("b", {}, "2 coins + the number of that resource your opponent produces"), " with brown and grey cards (yellow cards can set a price to 1). Wonders and yellow cards' production does not raise prices.")),
    sec("Military", h("p", {}, "Every shield moves the Conflict pawn one space towards your opponent's capital. Entering a zone with a looting token makes the player on that side lose 2 or 5 coins (the token is then gone). At the end, the pawn's zone is worth 2, 5 or 10 points to the player who is ahead.")),
    sec("Science", h("p", {}, "There are six scientific symbols on green cards and a seventh, Law, on a Progress token. A ", h("b", {}, "pair"), " of identical symbols lets you take one of the five Progress tokens on the board. ", h("b", {}, "Six different"), " symbols win the game.")),
    sec("Ages", h("p", {}, "Each Age lays 20 cards in its own pyramid, some face down. At the end of an Age the player with the weaker military (the pawn on their side) chooses who opens the next one. If the pawn is in the middle, whoever played the last card chooses.")),
    sec("Scoring", h("p", {}, "Military zone, blue, green, yellow and purple cards, Wonders, Progress tokens, and 1 point for each 3 coins.")),
    sec("Wonders", h("div", { class: "aid-grid wonders" }, cfg.wonder_order.map((id) => h("div", { class: "aid-item" }, wonderFace(cfg.wonders[id], { w: 170 }), h("p", {}, wonderLines(cfg.wonders[id]).join(" ")))))),
    sec("Progress tokens", h("div", { class: "aid-grid tokens" }, cfg.token_order.map((id) => h("div", { class: "aid-item" }, tokenFace(cfg.tokens[id], { w: 64 }), h("p", {}, h("b", {}, cfg.tokens[id].name), " ", cfg.tokens[id].text))))),
    sec("Card colours", h("ul", { class: "colors" }, ["brown", "grey", "blue", "green", "yellow", "red", "purple"].map((c) => li(h("span", { class: `swatch c-${c}` }), h("b", {}, COLOR_NAMES[c]), ": ", { brown: "raw goods: clay, wood, stone.", grey: "manufactured goods: glass, papyrus.", blue: "victory points.", green: "points, and a scientific symbol.", yellow: "coins, trading, odd resources; some give points.", red: "shields.", purple: "Guilds (Age III): points for what the richest cities hold." }[c])))),
  );
  return openDialog(h("div", { class: "modal rules" }, h("h2", {}, "How to play"), body, h("div", { class: "actions" }, h("button", { class: "btn primary", onclick: (e) => e.target.closest(".backdrop").click() }, "Close"))));
}

void cardFace;
void ic;
