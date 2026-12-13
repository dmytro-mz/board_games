// The rule book: a short, illustrated version of the rules this table plays.

import { h, openDialog, s } from "/static/shared/dom.js";
import { block, pieceSvg } from "./pieces.js";
import { S } from "./state.js";

// A few squares of the board with some blocks, to show what may touch what.
function example(blocks, mark, w = 6, hgt = 4) {
  const sq = [];
  for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) sq.push(s("rect", { class: "sq", x: x + 0.04, y: y + 0.04, width: 0.92, height: 0.92, rx: 0.12 }));
  return h(
    "figure",
    { class: `example ${mark}` },
    s("svg", { class: "board-svg tiny", viewBox: `-0.2 -0.2 ${w + 0.4} ${hgt + 0.4}`, width: w * 22, height: hgt * 22 }, s("rect", { class: "board-bg", x: -0.2, y: -0.2, width: w + 0.4, height: hgt + 0.4, rx: 0.3 }), sq, s("g", {}, blocks.map(([x, y, c, ghost]) => s("g", { class: `pc c${c}${ghost ? " ghost ok" : ""}` }, block(x, y))))),
    h("figcaption", {}, mark === "yes" ? "✓ corners only" : "✗ edge to edge"),
  );
}

export function showRules() {
  const pieces = S.config.pieces;
  const gallery = h("div", { class: "gallery" }, pieces.map((p) => h("span", { class: "gal", title: `${p.name}: ${p.size} squares` }, pieceSvg(p.cells, 0, { cell: 11, box: 5 }))));
  const yes = example([[1, 1, 0], [2, 1, 0], [3, 2, 0, true], [3, 3, 0, true], [4, 3, 0, true]], "yes");
  const no = example([[1, 1, 0], [2, 1, 0], [3, 1, 0, true], [3, 2, 0, true], [4, 2, 0, true]], "no");
  let close = () => {};
  const section = (title, ...body) => h("div", { class: "rsec" }, h("h3", {}, title), ...body);
  const box = h(
    "div",
    { class: "modal rules" },
    h("div", { class: "rules-head" }, h("h2", {}, "How to play Blokus"), h("button", { class: "icon-btn", onclick: () => close(), title: "Close" }, "✕")),
    h(
      "div",
      { class: "rules-body" },
      section("The goal", h("p", {}, "Fit as many of your 21 pieces on the board as you can. When nobody can place a piece any more, the player with the highest score wins.")),
      section("Your pieces", h("p", {}, "Every colour has the same 21 pieces: one of one square, one of two, two of three, five of four and twelve of five squares. Pieces can be turned and flipped."), gallery),
      section(
        "Placing a piece",
        h("ul", {}, h("li", {}, "Blue goes first, then yellow, red and green."), h("li", {}, "Your first piece must cover one of the four corner squares of the board."), h("li", {}, "Every new piece must touch one of your own pieces, but only at the corners. Two pieces of one colour never share an edge."), h("li", {}, "Pieces of different colours may touch in any way. Pieces never move once they are placed.")),
        h("div", { class: "examples" }, yes, no),
        h("p", {}, "Choose a piece in the tray, then move over the board and click. R turns the piece, F flips it, Esc puts it back. On a phone, drag on the board and press Place. + and − (or the buttons above the board, Ctrl + wheel, a pinch) zoom the board, 0 shows it whole; drag to move a zoomed view (with a piece in hand: right mouse button, or two fingers)."),
      ),
      section("The end and the score", h("p", {}, "When a colour cannot place anything it sits out for good; the game ends when all four are blocked. Every square left in your tray is −1. If you placed all 21 pieces you earn +15, and +5 more if the last one was the single square.")),
      section(
        "Other ways to play",
        h("ul", {}, h("li", {}, h("b", {}, "Two teams of two (four players): "), "blue and red against yellow and green; a team adds its scores."), h("li", {}, h("b", {}, "Two players: "), "one has blue and red, the other yellow and green; each adds up their two colours."), h("li", {}, h("b", {}, "Three players: "), "each has a colour; the fourth is shared and played in turn. Its score is ignored.")),
      ),
      section(
        "Brainteasers (one player)",
        h("ul", {}, h("li", {}, h("b", {}, "All 84 pieces: "), "place all four sets on the 20 × 20 board with the usual rules (you choose the colour each turn). The harder version puts all five-square pieces first, then the fours, threes, twos and singles."), h("li", {}, h("b", {}, "20 four-square pieces: "), "fit them exactly into an 8 × 10 rectangle. Harder: pieces of one colour may not touch along an edge."), h("li", {}, h("b", {}, "48 five-square pieces: "), "fit them exactly into a 15 × 16 rectangle. Harder: the same colour-apart rule.")),
        h("p", {}, "Undo takes the last piece back as often as you like."),
      ),
    ),
  );
  close = openDialog(box);
}
