// The rule book: a short, illustrated version of the rules this table plays.

import { h, openDialog } from "/static/shared/dom.js";
import { cardEl, cardOf } from "./cards.js";
import { S } from "./state.js";

export function showRules() {
  let close = () => {};
  const section = (title, ...body) => h("div", { class: "rsec" }, h("h3", {}, title), ...body);
  const demo = (cards) => h("div", { class: "cards-demo" }, cards.map((c) => cardEl(c, { title: "" })));
  const hand = S.config.hand || {};
  const target = S.config.target || 40;
  const box = h(
    "div",
    { class: "modal rules" },
    h("div", { class: "rules-head" }, h("h2", {}, "How to play Schadenfreude"), h("button", { class: "icon-btn", onclick: () => close(), title: "Close" }, "✕")),
    h(
      "div",
      { class: "rules-body" },
      section(
        "The goal",
        h("p", {}, `Collect cards in tricks: their values are your points. You want to finish as close to ${target} as you can, but anyone who goes over ${target} is out. So push your opponents over it while you stay under.`),
      ),
      section(
        "The cards",
        h("p", {}, "Four suits (dagger, potion, helm, axe) of twelve cards: −3, −2, −1 and 1 to 9, plus two Jesters worth 0 and 10 that belong to every suit. With three players the −2, −1 and 9 of each suit are left out."),
        demo([cardOf(0, -3), cardOf(1, 4), cardOf(2, 9), cardOf(3, 1), 48, 49]),
      ),
      section(
        "A round",
        h(
          "ul",
          {},
          h("li", {}, `Everybody gets ${hand["3"]} cards (${hand["5"]} with five players); with three or four players two cards stay aside, unseen.`),
          h("li", {}, "The leader plays any card, then the others play one each, clockwise. You must follow the suit that was led if you can. A Jester may always be played, even if you could follow."),
          h("li", {}, "If a Jester is led, the first card that is not a Jester sets the suit. A Jester counts as a card of the suit led."),
          h("li", {}, "A card that does not follow the suit can never win the trick."),
        ),
      ),
      section(
        "Who wins a trick",
        h("p", {}, h("b", {}, "The second highest card of the suit led"), " wins (Jesters count as that suit). If only one player followed the suit, that card wins."),
        h("p", {}, "The winner collects the card they played and every card that did not follow suit, and leads the next trick. The other cards of the suit are discarded."),
      ),
      section(
        "Your score pile",
        h("p", {}, "Cards you collect lie face up in front of you, so everybody sees them. If you collect a card with the same value as one you already have, both are discarded (with three of a value you keep one). Only the values in the pile count."),
      ),
      section(
        "Scoring and the next round",
        h("p", {}, `When all cards are played, every player moves their marker up by the total of their pile. A marker never goes below 0. If nobody is over ${target}, the cards are shuffled and dealt again; the player with the lowest marker leads (a tie is drawn).`),
      ),
      section(
        "The end of the game",
        h("p", {}, `As soon as somebody is over ${target}, the game ends. Players over ${target} are out. Of the others, the highest marker wins. If two or more share it, they all lose and the next highest wins. Exactly ${target} is a perfect score.`),
      ),
      section(
        "Table rule (the host chooses in the lobby)",
        h("ul", {}, h("li", {}, h("b", {}, "Cards gone: "), "a helper that shows which cards have been played this round. Off, as in the box: remember them yourself.")),
      ),
      h("p", { class: "muted" }, "Click a card to play it. Bright cards are the ones you may play; on a touch screen tap once to lift a card and again to play it. The board (the tower, or the strip above the table on a narrow screen) shows every marker; the dashed ring is where it would land if the round ended now."),
    ),
  );
  close = openDialog(box);
}
