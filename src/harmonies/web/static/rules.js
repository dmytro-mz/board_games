// The rule book and the card viewer. The numbers come from the server's catalogue (`config.scoring`), so the book
// can never disagree with the game.

import { h, openDialog } from "/static/shared/dom.js";
import { cardEl, patternSvg } from "./cards.js";
import { BUILDING_BASE, PALETTE, tokenSvg } from "./pieces.js";
import { S } from "./state.js";

// "Tree (height 2)": what a pattern stack means in words.
export function stackWords(stack) {
  if (stack[0] === "*") return "Building (red on brown, gray or red)";
  const top = stack[stack.length - 1];
  if (top === "green") return stack.length === 1 ? "Tree (height 1)" : `Tree (height ${stack.length})`;
  if (top === "gray") return stack.length === 1 ? "Mountain (height 1)" : `Mountain (height ${stack.length})`;
  if (top === "blue") return "Water";
  if (top === "yellow") return "Field";
  if (top === "red") return "Building";
  return top;
}

export function cardText(c) {
  if (c.kind === "spirit") return c.rule;
  const parts = c.pattern.map(([dq, dr, st]) => `${stackWords(st)}${dq === 0 && dr === 0 ? " ★" : ""}`);
  return `Needs: ${parts.join(" + ")}. The ★ is where the cube goes.`;
}

// A big look at one card.
// `choice` ({ label, run }) turns it into a question: look at the card first, then take it (or go back).
export function showCard(c, placed = 0, choice = null) {
  const total = c.kind === "animal" ? c.points.length : 1;
  const left = total - placed;
  const rows = c.kind === "animal" ? [...c.points].reverse().map((p, i) => h("li", { class: i === total - 1 - placed + 1 - 1 && false ? "now" : "" }, h("b", {}, p), " points ", h("small", {}, i === 0 ? "when all cubes are off" : ""))) : null;
  let close = () => {};
  const box = h(
    "div",
    { class: "modal card-modal" },
    h("div", { class: "card-big" }, cardEl(c, { placed, key: "big", cls: "big", title: c.name })),
    h(
      "div",
      { class: "card-info" },
      h("h2", {}, c.name),
      h("p", { class: "sub" }, c.kind === "spirit" ? "Nature's Spirit" : `Animal card · ${total} cube${total === 1 ? "" : "s"}`, placed ? ` · ${left} left on the card` : ""),
      h("div", { class: "habitat" }, patternSvg(c)),
      h("p", {}, cardText(c)),
      c.kind === "animal" ? h("p", { class: "muted" }, "The card scores the points beside the topmost space with no cube. Turn the habitat any way you like: it only has to stand on your board exactly as drawn.") : h("p", { class: "muted" }, "A Spirit scores like an Animal card, but only once its cube is on your board, and it counts toward your four cards until then."),
      rows ? h("ul", { class: "pts-list" }, rows) : null,
    ),
    h(
      "div",
      { class: "actions" },
      choice ? h("button", { class: "btn", onclick: () => close() }, "Not this one") : null,
      choice
        ? h("button", { class: "btn primary glow", onclick: () => (close(), choice.run()) }, choice.label)
        : h("button", { class: "btn primary", onclick: () => close() }, "Close"),
    ),
  );
  close = openDialog(box);
}

const scoring = () => S.config.scoring;

function pieceRow(color, text) {
  return h("div", { class: "piece-row" }, tokenSvg(color, 34), h("span", {}, h("b", {}, PALETTE[color].name === "trunk" ? "Brown" : PALETTE[color].name === "foliage" ? "Green" : PALETTE[color].name === "field" ? "Yellow" : PALETTE[color].name === "water" ? "Blue" : PALETTE[color].name === "mountain" ? "Gray" : "Red"), " ", text));
}

function playTab() {
  const sc = scoring();
  return [
    h("section", { class: "rsec" }, h("h3", {}, "Your turn"), h("ol", {}, h("li", {}, h("b", {}, "Take 3 tokens"), " from one pile of the central board (always, exactly once)."), h("li", {}, h("b", {}, "Place them"), " on your board, one at a time. Between two tokens you may do the optional things."), h("li", {}, h("b", {}, "Take 1 Animal card"), " from the five face up (once, optional, up to 4 cards above your board). Take as many cubes as the card has spaces and put one on each."), h("li", {}, h("b", {}, "Settle animals"), " (as often as you can): when the habitat on a card stands on your board exactly as drawn, in any orientation, move the bottom cube to the token marked with the cube. A cube is final."), h("li", {}, "At the end of your turn three new tokens fill the pile you took, and the card row is refilled to five.")), h("p", {}, "The game ends when the pouch is empty at a refill, or when a player has 2 or fewer empty spaces after their turn. The round is played out so everyone has the same number of turns. Most points wins; a tie goes to the player with more Animal cubes placed.")),
    h("section", { class: "rsec" }, h("h3", {}, "Placing tokens"), h("p", {}, "A token goes on an empty space, or on top of tokens to build:"), pieceRow("green", "on 0, 1 or 2 brown tokens makes a Tree of height 1, 2 or 3."), pieceRow("gray", "stacks up to 3 high into a Mountain."), pieceRow("red", "on a brown, gray or red token makes a Building."), h("p", {}, "No other stacking. Never underneath a token, and never on a space with an Animal cube.")),
    h("section", { class: "rsec" }, h("h3", {}, "Scoring"), h("div", { class: "score-tables" },
      h("div", { class: "stable" }, h("h4", {}, "Trees"), tokenSvg("green", 30), h("p", {}, `Height 1: ${sc.tree[0]} · height 2: ${sc.tree[1]} · height 3: ${sc.tree[2]}`)),
      h("div", { class: "stable" }, h("h4", {}, "Mountains"), tokenSvg("gray", 30), h("p", {}, `Height 1: ${sc.mountain[0]} · 2: ${sc.mountain[1]} · 3: ${sc.mountain[2]}, but 0 unless next to another Mountain`)),
      h("div", { class: "stable" }, h("h4", {}, "Fields"), tokenSvg("yellow", 30), h("p", {}, `${sc.field} points for each group of 2 or more touching yellow tokens (small groups pay best)`)),
      h("div", { class: "stable" }, h("h4", {}, "Buildings"), tokenSvg("red", 30, [BUILDING_BASE, "red"]), h("p", {}, `${sc.building} points each, if at least 3 different colours touch it (top tokens only)`)),
      h("div", { class: "stable" }, h("h4", {}, "Water, side A: the river"), tokenSvg("blue", 30), h("p", {}, `Your longest river, counted along the shortest path from end to end: ${sc.river.map((p, i) => `${i + 1}→${p}`).join(", ")}, then +${sc.river_extra} for every token beyond the sixth`)),
      h("div", { class: "stable" }, h("h4", {}, "Water, side B: islands"), tokenSvg("blue", 30), h("p", {}, `${sc.island} points for each island: a space or group of spaces cut off from the others by water (at least 1 island)`)),
    ), h("p", {}, "Animal cards score the number beside their topmost space without a cube; a card with all its cubes still on it scores 0. A Nature's Spirit scores its own rule, but only when its cube has been placed.")),
    h("section", { class: "rsec" }, h("h3", {}, "Playing alone"), h("p", {}, "Three piles and three cards. After every turn the other six tokens leave the game and all piles are refilled; if you took no card you may swap one for the next. Your score earns suns:"), h("div", { class: "suns" }, sc.suns.slice().reverse().map(([floor, suns]) => h("span", { class: "sun" }, h("b", {}, floor), " → ", "☀".repeat(Math.min(suns, 8)), ` ${suns}`))), h("p", {}, `Side A adds ${sc.face.A} sun, side B ${sc.face.B}. With a Nature's Spirit: Lion, Butterfly, Raven or Stork add 1; no Spirit adds ${sc.no_spirit_bonus}; the others add nothing.`)),
  ];
}

function cardGrid(kind) {
  const cards = S.config.cards.filter((c) => c.kind === kind);
  return h("div", { class: "card-grid" }, cards.map((c) => h("div", { class: "cg" }, cardEl(c, { key: `rg${c.id}`, cls: "grid", onclick: () => showCard(c) }), h("small", {}, c.name))));
}

export function showRules(tab = "play") {
  let close = () => {};
  const tabs = [["play", "How to play"], ["animals", "Animals"], ["spirits", "Nature's Spirits"]];
  const body = h("div", { class: "rules-body" });
  const bar = h("div", { class: "tabs" });
  const render = (name) => {
    bar.replaceChildren(...tabs.map(([k, label]) => h("button", { class: `tab${k === name ? " on" : ""}`, onclick: () => render(k) }, label)));
    body.replaceChildren(...(name === "play" ? playTab() : name === "animals" ? [h("p", { class: "muted" }, "All 32 Animal cards. Tap one for a closer look."), cardGrid("animal")] : [h("p", { class: "muted" }, "Optional. Each player is dealt two Spirits and keeps one. A Spirit is settled like an animal and scores for your landscapes."), cardGrid("spirit")]));
  };
  render(tab);
  const box = h("div", { class: "modal rules" }, h("div", { class: "rules-head" }, h("h2", {}, "Harmonies"), h("button", { class: "icon-btn", onclick: () => close(), title: "Close" }, "✕")), bar, body);
  close = openDialog(box);
}
