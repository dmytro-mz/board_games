// The rule book dialog and the faces of the scoring cards (drawn from the tables the server sends).

import { h, openDialog } from "/static/shared/dom.js";
import { iconSvg, natureSvg, tokenSvg } from "./board.js";
import { figureExample, figurePanel } from "./figures.js";

const ANIMALS = ["bear", "elk", "salmon", "hawk", "fox"];

// One line on how each card scores (the numbers are in its table).
export const CARD_TEXT = {
  bear: {
    all: "Bears score as groups of touching bears, whatever their shape. Two groups must never touch: they would be one group.",
    A: "Count the groups of exactly two bears. The more pairs, the more each is worth.",
    B: "Every group of exactly three bears scores 10.",
    C: "Groups of one, two and three bears each score; having all three sizes earns a bonus of 3.",
    D: "Groups of two, three and four bears score. Bigger or smaller groups do not.",
  },
  elk: {
    all: "Elk groups may touch each other, but every elk scores in one formation only. The best split into formations is counted for you.",
    A: "Straight lines of elk, side to side along any of the three directions. A line scores by its length (1 to 4).",
    B: "Formations in exact shapes, turned any way: one elk, a pair, a triangle of three, a rhombus of four.",
    C: "Every herd of touching elk scores by its size, in any shape.",
    D: "Elk standing around a hex in a ring: an arc of 1 to 6 of its six neighbours, the longer the arc the better.",
  },
  salmon: {
    all: "Salmon score in runs: groups where no salmon touches more than two others. A bigger tangle is not a run and scores nothing.",
    A: "Each run scores by its length, up to a run of seven.",
    B: "Each run scores by its length, up to a run of five.",
    C: "Only runs of three to five (or more) score; one and two are too short.",
    D: "A point for every salmon in the run plus a point for each animal token touching the run.",
  },
  hawk: {
    all: "Hawks like space. A line of sight runs straight from side to side of the hexes; another hawk blocks it, other animals and gaps do not.",
    A: "Each hawk with no hawk next to it counts; the more lone hawks, the more each is worth.",
    B: "Lone hawks that can also see another hawk along a line of sight count.",
    C: "3 points for every line of sight between two hawks.",
    D: "Pair up hawks that see each other (each hawk in one pair): a pair scores by how many kinds of animal lie between them.",
  },
  fox: {
    all: "Foxes score from what stands next to them. Every fox (or fox pair) is scored on its own.",
    A: "Each fox scores a point for every kind of animal around it, other foxes included.",
    B: "Each fox scores for the kinds of animal that appear twice (a pair) around it. Foxes do not count.",
    C: "Each fox scores the number of its most common neighbour (foxes do not count).",
    D: "Touching fox pairs (each fox in one pair) score for the pairs of animals around the two. Other foxes do not count.",
  },
};

const ANIMAL_NAME = { bear: "Bear", elk: "Elk", salmon: "Salmon", hawk: "Hawk", fox: "Fox" };

// The table of a card. A full card draws its formations like the printed cards (one picture for each row, or one
// example board under the table); the small card on the rail keeps the compact table.
function faceRows(config, table, rows, animal, letter, full) {
  const fig = full ? config.figures?.[letter === "F" ? "family" : animal]?.[letter] : null;
  if (!fig) return [h("div", { class: "scard-rows" }, rows)];
  if (fig.mode === "panels") return [h("div", { class: "figs" }, fig.items.map((item, i) => figurePanel(item, animal, table.rows[i])))];
  return [h("div", { class: "scard-rows" }, rows), h("div", { class: "figs" }, fig.items.map((item) => figureExample(item, animal)))];
}

export function cardFace(config, animal, letter, { full = false, onclick = null } = {}) {
  const family = letter === "F";
  const table = family ? config.family_card : config.cards[animal][letter];
  const rows = table.rows.map(([a, b]) => h("span", { class: `srow${String(a).length > 9 ? " wide" : ""}` }, h("span", { class: "k" }, a), h("b", {}, b)));
  return h(
    "div",
    { class: `scard ${animal}${full ? " full" : ""}`, "data-animal": animal, "data-letter": letter, onclick },
    h("div", { class: "scard-head" }, tokenSvg(animal, 34), h("div", { class: "scard-title" }, h("small", {}, ANIMAL_NAME[animal]), table.title), h("span", { class: "scard-letter" }, family ? "★" : letter)),
    h("div", { class: "scard-sub" }, `${table.head[0] || "Each"} → ${table.head[1].toLowerCase()}`),
    ...faceRows(config, table, rows, animal, letter, full),
    full ? h("p", { class: "scard-text" }, family ? "Every group of the same animal scores by its size, in any shape. Groups of one animal never touch." : CARD_TEXT[animal][letter]) : null,
  );
}

export function showCard(config, animal, letter) {
  const family = letter === "F";
  let close = () => {};
  const box = h("div", { class: "modal rules card-modal" }, h("h2", {}, `${ANIMAL_NAME[animal]} scoring`), cardFace(config, animal, letter, { full: true }), family ? null : h("p", { class: "sub" }, CARD_TEXT[animal].all), h("div", { class: "actions" }, h("button", { class: "btn primary", onclick: () => close() }, "Got it")));
  close = openDialog(box);
}

const sec = (title, ...body) => h("section", { class: "rsec" }, h("h3", {}, title), ...body);
const li = (...c) => h("li", {}, ...c);

export function showRules(config, tab = "play", game = null) {
  let close = () => {};
  const body = h("div", { class: "rules-body" });
  const tabs = h("div", { class: "tabs" });
  const pages = {
    play: () => [
      sec(
        "The idea",
        h("p", {}, "Each player builds a landscape of hexagonal habitat tiles and fills it with wildlife. Points come from the animals (five scoring cards, one per animal) and from big, connected stretches of each habitat. Most points wins."),
      ),
      sec(
        "A turn",
        h(
          "ol",
          {},
          li(h("b", {}, "Take a pair. "), "Four tile + token pairs lie in the middle. Take one pair: its tile and its animal token."),
          li(h("b", {}, "Place the tile. "), "Put it anywhere next to a tile you already have, turned any way you like. Habitats do not have to match, but matching edges build corridors."),
          li(h("b", {}, "Place the token. "), "Put it on a tile of yours that shows that animal and has no token yet. Or send it back to the bag. Placing on a keystone tile (one habitat, one animal) earns a Nature Token 🌲."),
          li(h("b", {}, "Refill. "), "The middle gets a new tile and a new token, and the next player goes."),
        ),
        h("p", {}, "You may place the token first and the tile second, or on the tile you just laid: the table lets you do both before you confirm."),
        h("p", {}, "Changed your mind? Until you press Place, ⇄ Change pick puts the tile and token back in the middle so you can take another pair (a Nature Token you spent on the pick comes back; tokens that were wiped stay wiped)."),
      ),
      sec(
        "Too many of one animal",
        h("p", {}, "If all four tokens in the middle are the same animal, they are wiped automatically and four new ones are drawn. If three are the same, the player on turn may wipe those three once per turn, for free. Wiped tokens go back into the bag afterwards."),
      ),
      sec(
        "Nature Tokens 🌲",
        h("p", {}, "Before taking a pair you may spend a Nature Token to do one of two things: take any tile together with any token (not necessarily a pair), or wipe as many of the four tokens as you like. You can spend several in one turn. Every Nature Token you still own at the end is worth a point."),
      ),
      sec(
        "The end",
        h("p", {}, "The game ends when a tile taken from the middle cannot be replaced because the stack is empty. Every player has then taken exactly 20 turns. In a solo game, the furthest pair is also discarded every turn and two new ones are drawn, so the game also lasts 20 turns."),
      ),
    ],
    scoring: () => {
      const cards = game?.cards;
      return [
        sec(
          "Wildlife",
          h("p", {}, cards ? "These are the scoring cards of this game." : "Each game uses one card for each animal. Cards A are the easiest to start with."),
          h("div", { class: "scard-row" }, ANIMALS.map((a) => cardFace(config, a, cards ? cards[a] : "A", { full: true }))),
        ),
        sec(
          "Habitats",
          h("p", {}, "For each of the five habitats, count the tiles in your biggest corridor: tiles joined along edges of that habitat (an edge counts when the touching edges of both tiles show it). One point per tile."),
        ),
        sec(
          "Habitat bonuses",
          h("ul", {}, li(h("b", {}, "Two players: "), "the player with the biggest corridor of a habitat gets 2 points, or 1 each when tied."), li(h("b", {}, "Three or four players: "), "3 points for the biggest corridor and 1 for the second biggest. Two tied for biggest get 2 each (nobody gets the 1). Three or more tied for biggest get 1 each. Ties for second get nothing."), li(h("b", {}, "Solo: "), "2 points for every habitat whose biggest corridor has 7 or more tiles.")),
        ),
        sec("Nature Tokens", h("p", {}, "1 point for each unspent Nature Token. A tie in total points goes to the player with more Nature Tokens left.")),
        game?.solo
          ? sec("Solo ratings", h("div", { class: "ratings" }, config.solo_ratings.map(([n, t]) => h("div", {}, h("b", {}, `${n}+`), " ", t))))
          : null,
      ];
    },
    cards: () => [
      h("p", { class: "sub" }, "All twenty scoring cards. A game uses one for each animal, picked in the lobby (or at random)."),
      ...ANIMALS.map((a) => sec(ANIMAL_NAME[a], h("p", { class: "sub" }, CARD_TEXT[a].all), h("div", { class: "scard-row" }, config.card_letters.map((l) => cardFace(config, a, l, { full: true }))))),
      sec("Family card", h("p", { class: "sub" }, "An optional simple variant: one card for every animal. A group of touching animals of one kind scores 2, 5 or 9 for sizes 1, 2 and 3 or more."), h("div", { class: "scard-row" }, ANIMALS.slice(0, 1).map((a) => cardFace(config, a, "F", { full: true })))),
    ],
  };
  const show = (name) => {
    tabs.replaceChildren(
      ...[["play", "How to play"], ["scoring", "Scoring"], ["cards", "All cards"]].map(([k, label]) => h("button", { class: `tab${k === name ? " on" : ""}`, onclick: () => show(k) }, label)),
    );
    body.replaceChildren(...pages[name]().filter(Boolean));
    body.scrollTop = 0;
  };
  const art = h("div", { class: "rules-art" }, natureSvg(30), iconSvg("bear", 26), iconSvg("elk", 26), iconSvg("salmon", 26), iconSvg("hawk", 26), iconSvg("fox", 26));
  const box = h("div", { class: "modal rules big" }, h("div", { class: "rules-head" }, h("h2", {}, "Cascadia"), art, h("button", { class: "icon-btn", onclick: () => close(), title: "Close" }, "✕")), tabs, body);
  show(tab);
  close = openDialog(box);
}
