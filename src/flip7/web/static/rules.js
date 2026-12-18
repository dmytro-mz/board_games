// The rule book: a short, illustrated version of the rules this table plays.

import { h, openDialog } from "/static/shared/dom.js";
import { cardEl } from "./cards.js";
import { S } from "./state.js";

export function showRules() {
  let close = () => {};
  const section = (title, ...body) => h("div", { class: "rsec" }, h("h3", {}, title), ...body);
  const demo = (cards) => h("div", { class: "cards-demo" }, cards.map((c) => cardEl(c, { title: "" })));
  const goal = S.config.win_score || 200;
  const box = h(
    "div",
    { class: "modal rules" },
    h("div", { class: "rules-head" }, h("h2", {}, "How to play Flip 7"), h("button", { class: "icon-btn", onclick: () => close(), title: "Close" }, "✕")),
    h(
      "div",
      { class: "rules-body" },
      section(
        "The goal",
        h("p", {}, `Be the first to reach ${goal} points. You score the number cards in front of you at the end of a round. The more valuable a number is, the more copies of it are in the deck, so the cards you want are also the ones that bust you.`),
      ),
      section(
        "A round",
        h(
          "ul",
          {},
          h("li", {}, "The dealer gives everybody one card, face up. An Action card that comes up is played at once."),
          h("li", {}, h("b", {}, "Hit or Stay: "), "going round, each player still in the round takes another card (Hit) or banks their points and is out until the next round (Stay). You can only Stay with a card in front of you."),
          h("li", {}, h("b", {}, "Bust: "), "a second Number card of a value already in your line busts you: you are out and score nothing for the round."),
          h("li", {}, h("b", {}, "Flip 7: "), "seven different Number cards (the 0 counts) end the round for everybody at once and score 15 extra points."),
          h("li", {}, "The round also ends when everybody has stayed or busted. Everyone who did not bust scores the cards in front of them."),
        ),
        demo([22, 11, 55, 7, 0]),
      ),
      section(
        "Number cards",
        h("p", {}, "There are as many cards of a number as the number is worth: twelve 12s, eleven 11s … down to a single 1 and a single 0. The 0 is worth nothing but counts as a Number card toward a Flip 7."),
      ),
      section(
        "Score modifiers",
        h("p", {}, "+2, +4, +6, +8 and +10 add their points to your score, ×2 doubles your Number cards (not the +cards). They are not Number cards: they cannot bust you and do not count toward a Flip 7. A ×2 with no Number card scores nothing."),
        demo([79, 80, 81, 82, 83, 84]),
      ),
      section(
        "Action cards",
        h(
          "ul",
          {},
          h("li", {}, h("b", {}, "Freeze: "), "give it to any player still in the round (yourself too). They bank what they have and are out for the round."),
          h("li", {}, h("b", {}, "Flip Three: "), "give it to any player still in the round (yourself too). They must take the next three cards one at a time, stopping early only on a bust or a Flip 7. Freeze and Flip Three cards that come up meanwhile wait until the three cards are done, then you hand them out (and they are lost if you bust or flip 7)."),
          h("li", {}, h("b", {}, "Second Chance: "), "keep it. If you would bust, it and the duplicate are discarded instead and you stay in. You may only hold one: a second one goes to another player still in who has none, or is discarded. An unused one is discarded at the end of the round."),
        ),
        demo([85, 88, 91]),
        h("p", {}, "If you are the only player still in the round, you must play a Freeze or Flip Three on yourself."),
      ),
      section(
        "The end of the game",
        h("p", {}, `When a round ends and somebody has ${goal} points or more, the player with the most points wins. If the best score is tied, everybody plays another round. The deal passes to the left each round.`),
      ),
      section(
        "At this table",
        h("ul", {}, h("li", {}, h("b", {}, "Odds helper: "), "the host can show the cards left in the pile and your chance of a bust. Off, as in the box: count the cards yourself.")),
      ),
      h("p", { class: "muted" }, "Press Hit to draw, Stay to bank your points. When you must hand out a Freeze or Flip Three, click the player who gets it."),
    ),
  );
  close = openDialog(box);
}
