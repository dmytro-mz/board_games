// The rule book: a short, illustrated version of the rules this table plays.

import { h, openDialog } from "/static/shared/dom.js";
import { cardEl, suitIcon } from "./cards.js";
import { S } from "./state.js";

export function showRules() {
  let close = () => {};
  const section = (title, ...body) => h("div", { class: "rsec" }, h("h3", {}, title), ...body);
  const demo = (cards) => h("div", { class: "cards-demo" }, cards.map((c) => cardEl(c, { title: "" })));
  const rounds = S.config.rounds || {};
  const box = h(
    "div",
    { class: "modal rules" },
    h("div", { class: "rules-head" }, h("h2", {}, "How to play Wizard"), h("button", { class: "icon-btn", onclick: () => close(), title: "Close" }, "✕")),
    h(
      "div",
      { class: "rules-body" },
      section(
        "The goal",
        h("p", {}, "Predict exactly how many tricks you will take in each round, then make it happen. A right prediction scores well, a wrong one costs points. The highest total after the last round wins."),
      ),
      section(
        "The cards",
        h("p", {}, "60 cards: four colours (red, yellow, green, blue) numbered 1 to 13, four Wizards and four Jesters. A Wizard beats everything; a Jester loses to everything."),
        demo([12, 26, 39, 52, 53, 56, 57]),
      ),
      section(
        "A round",
        h(
          "ul",
          {},
          h("li", {}, "Round 1 deals one card to each player, round 2 two cards, and so on. The dealer passes to the left each round."),
          h("li", {}, h("b", {}, "Trump: "), "after the deal the next card is turned up and its colour is trump. A Jester turned up means no trump; a Wizard means the dealer names the trump colour. In the last round every card is dealt, so there is no trump."),
          h("li", {}, h("b", {}, "Bidding: "), "starting left of the dealer, everyone says how many tricks they will take (0 up to the number of cards). The bids may add up to more or less than the tricks on offer."),
          h("li", {}, h("b", {}, "Play: "), "the player left of the dealer leads any card, then the others follow clockwise. You must follow the colour led if you can. A Wizard or a Jester may be played at any time, even if you could follow."),
        ),
      ),
      section(
        "Who wins a trick",
        h(
          "ul",
          {},
          h("li", {}, "The first Wizard played wins."),
          h("li", {}, "With no Wizard, the highest trump wins."),
          h("li", {}, "With no trump, the highest card of the colour led wins."),
          h("li", {}, "A Wizard led means anyone may play anything. A Jester led is a null card: the colour is that of the next card played that is not a Jester. If only Jesters are played, the first one wins. The winner of a trick leads the next."),
        ),
      ),
      section(
        "Scoring",
        h("p", {}, "Exactly right: 20 points plus 10 for each trick you took. Wrong: −10 for every trick too many or too few."),
        h("table", {}, h("tbody", {}, h("tr", {}, h("td", {}, "Bid 0, took 0"), h("td", {}, "+20")), h("tr", {}, h("td", {}, "Bid 2, took 2"), h("td", {}, "+40")), h("tr", {}, h("td", {}, "Bid 3, took 1"), h("td", {}, "−20")), h("tr", {}, h("td", {}, "Bid 0, took 1"), h("td", {}, "−10")))),
      ),
      section(
        "Length of the game",
        h("p", {}, `The game ends in the round where all 60 cards are dealt: ${Object.entries(rounds).map(([n, r]) => `${n} players play ${r} rounds`).join(", ")}.`),
      ),
      section(
        "Table rules (the host chooses in the lobby)",
        h(
          "ul",
          {},
          h("li", {}, h("b", {}, "Hidden bid: "), "everyone bids at the same moment and the bids are shown together."),
          h("li", {}, h("b", {}, "No even bid: "), "if the last bidder is alone in the lead, they may not bid so that the bids add up exactly to the tricks of the round."),
          h("li", {}, h("b", {}, "Cards gone: "), "a helper that shows which cards have already been played this round. Off, as in the box: remember them yourself."),
        ),
      ),
      h("p", { class: "muted" }, "Click a card to play it. Bright cards are the ones you may play; on a touch screen tap once to lift a card and again to play it."),
    ),
  );
  close = openDialog(box);
  void suitIcon;
}
