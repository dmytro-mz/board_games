// The rule book: a short, illustrated version of the rules this table plays.

import { h, openDialog } from "/static/shared/dom.js";
import { tile } from "./tiles.js";
import { S } from "./state.js";

const row = (...colors) => h("span", { class: "rrow" }, colors.map((c) => h("span", { class: "rtile" }, tile(c))));

export function showRules() {
  let close = () => {};
  const section = (title, ...body) => h("div", { class: "rsec" }, h("h3", {}, title), ...body);
  const wall = h("div", { class: "rwall" }, S.config.wall.map((r) => row(...r)));
  const box = h(
    "div",
    { class: "modal rules" },
    h("div", { class: "rules-head" }, h("h2", {}, "How to play Azul"), h("button", { class: "icon-btn", onclick: () => close(), title: "Close" }, "✕")),
    h(
      "div",
      { class: "rules-body" },
      section("The goal", h("p", {}, "Lay tiles on your wall to score the most points. The game ends after the round in which somebody completes a horizontal row of five tiles.")),
      section(
        "A round: take tiles",
        h("ul", {}, h("li", {}, "On your turn take ", h("b", {}, "all tiles of one colour"), " from one factory display. The tiles left on that display move to the centre. ", h("i", {}, "Or"), " take all tiles of one colour from the centre."), h("li", {}, "The first player to take from the centre also takes the first-player marker. It goes on the first free space of their floor line (it costs points) and that player starts the next round."), h("li", {}, "Put the tiles on one of your five pattern lines (line 1 holds one tile, line 5 holds five), filling from the right. A line only ever holds one colour. Tiles that do not fit fall on the floor line."), h("li", {}, "You may not use a line if your wall row already has that colour.")),
      ),
      section("A round: wall-tiling", h("p", {}, "When all factories and the centre are empty, each complete pattern line (top to bottom) moves its rightmost tile to the wall space of its colour, and the other tiles of the line go to the lid. Incomplete lines stay for the next round. Then the floor is paid."), wall, h("p", { class: "muted" }, "Every row has the five colours, each row moved one space to the right.")),
      section(
        "Scoring a tile",
        h("ul", {}, h("li", {}, "A tile with no neighbours scores 1."), h("li", {}, "Otherwise it scores one point for each tile in the unbroken run it joins along its row (itself included, if the run is longer than one) and the same for its column. A tile that completes both a row run and a column run scores both."), h("li", {}, "Floor line: −1, −1, −2, −2, −2, −3, −3 for its first to seventh tile (the marker counts as a tile). You never drop below 0.")),
      ),
      section("The end of the game", h("p", {}, `After the round in which a row is complete, bonuses are added: +${S.config.scoring.row} per complete row, +${S.config.scoring.col} per complete column and +${S.config.scoring.color} for each colour of which all five tiles are on the wall. The highest score wins; a tie goes to the player with more complete rows, else it is shared.`)),
      section("The grey side (free wall)", h("p", {}, "The rulebook's variant: a finished line's tile may go to any free space of its wall row, as long as no colour appears twice in any column. You choose each time; everything else is the same.")),
      section("How to play it here", h("p", {}, "Click a tile in a factory or the centre: all tiles of its colour are picked up. Then click a lit pattern line (keys 1–5) or the floor line (F). Esc puts the tiles back. Click another player's board to look at it closely.")),
    ),
  );
  close = openDialog(box);
}
