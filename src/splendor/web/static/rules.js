// The rule book: a short, illustrated version of the rules this table plays.

import { h, openDialog } from "/static/shared/dom.js";
import { cardEl, nobleEl } from "./cards.js";
import { chip } from "./sprite.js";
import { S } from "./state.js";

const chips = (...cs) => h("span", { class: "rchips" }, cs.map((c) => chip(c, "tk mini-tk")));

export function showRules() {
  let close = () => {};
  const section = (title, ...body) => h("div", { class: "rsec" }, h("h3", {}, title), ...body);
  const win = S.config.win_points || 15;
  // card 37 is a level 2 card with a cost of several gems; any card shows the layout
  const sample = S.config.cards.length > 40 ? 52 : 0;
  const box = h(
    "div",
    { class: "modal rules" },
    h("div", { class: "rules-head" }, h("h2", {}, "How to play Splendor"), h("button", { class: "icon-btn", onclick: () => close(), title: "Close" }, "✕")),
    h(
      "div",
      { class: "rules-body" },
      section("The goal", h("p", {}, `You are a merchant in the Renaissance. Gather gems, buy cards that turn them into prestige points and permanent discounts, and attract nobles. The first player to reach ${win} prestige points triggers the end of the game; everybody then finishes the round.`)),
      section(
        "On your turn: one of four actions",
        h(
          "ul",
          {},
          h("li", {}, h("b", {}, "Take three gems"), " of different colours ", chips(0, 1, 2), " (if the bank has fewer than three colours left, as many as there are)."),
          h("li", {}, h("b", {}, "Take two gems"), " of the same colour ", chips(3, 3), `, only if at least ${S.config.take2_min || 4} of that colour are in the bank.`),
          h("li", {}, h("b", {}, "Reserve a card"), " from the table, or blindly the top card of a deck, into your hand (at most three), and take a gold joker ", chips(5), " if any is left."),
          h("li", {}, h("b", {}, "Buy a card"), " from the table or from your hand."),
        ),
      ),
      section("Tokens", h("p", {}, `You may hold at most ${S.config.token_limit || 10} tokens (gold included) at the end of your turn. If you hold more, give back exactly the excess, any colours, including the ones you just took. A gold joker pays for one gem of any colour.`)),
      section(
        "Buying",
        h("p", {}, "Pay the cost shown on the card. Each card you own gives a bonus gem of its colour, and every bonus counts as a gem you do not have to pay for. A card with enough bonuses behind it can cost nothing. Paid tokens go back to the bank; the empty place on the table is refilled from the deck at once."),
        sample ? h("div", { class: "rsample" }, cardEl(sample, { cls: "tiny" })) : null,
      ),
      section("Nobles", h("div", { class: "rsample" }, nobleEl(0, { cls: "sm" })), h("p", {}, `At the end of your turn, if your bonuses (cards only) match what a noble asks for, he visits you: ${S.config.noble_points || 3} prestige points. You cannot refuse, and only one noble comes per turn (you choose if several would).`)),
      section("The end of the game", h("p", {}, `When a player has ${win} or more points at the end of their turn, the round is played out so everybody has had the same number of turns. The most points win; on a tie the player who bought the fewest cards wins; if that is equal too, the victory is shared.`)),
      section("How to play it here", h("p", {}, "Click gems in the bank to pick them (three different, or one colour twice) and press Take gems (Enter). Click a card to select it, then Buy or Reserve; you can also click a deck to reserve its top card blind. Esc drops the selection. Cards you can buy right now glow green. When you hold too many tokens, click your own tokens to choose what to give back.")),
    ),
  );
  close = openDialog(box);
}
