// The rule book dialog: how a turn goes, how things score, and a guide to the 24 kinds of tile with how many are left.

import { h, openDialog } from "/static/shared/dom.js";
import { tileSvg } from "./art.js";

const SECTIONS = [
  [
    "A turn",
    h("ol", {}, h("li", {}, h("b", {}, "Place the tile"), " you drew so that every edge that touches another tile continues it: city to city, road to road, field to field."), h("li", {}, h("b", {}, "Deploy a follower"), " (optional) on the tile you just placed, as a knight in a city, a thief on a road, a monk in a monastery or a farmer in a field. Not on a feature that already has a follower, even one far away on connected tiles. You have 7 followers."), h("li", {}, h("b", {}, "Score"), " every road, city and monastery the tile completed. Their followers go back to their owners. You may deploy a follower on a feature you complete this very turn: it scores and comes home at once.")),
  ],
  [
    "Scoring while you play",
    h("ul", {}, h("li", {}, h("b", {}, "Road"), ": 1 point per tile. Complete when both ends meet a village or crossing, a city, a monastery, or it closes into a loop."), h("li", {}, h("b", {}, "City"), ": 2 points per tile and 2 per pennant. Complete when it is closed by walls with no holes. A tile with two city parts counts once."), h("li", {}, h("b", {}, "Monastery"), ": 9 points when all eight tiles around it are placed."), h("li", {}, "Most followers on a feature takes all its points. A tie: everyone tied scores in full.")),
  ],
  [
    "The end",
    h("p", {}, "The game ends when the last tile has been placed. Then: unfinished roads score 1 per tile; unfinished cities 1 per tile and 1 per pennant; unfinished monasteries 1 for the monastery and 1 per tile around it."),
    h("p", {}, h("b", {}, "Farms"), " (farmers lie down and never go home): a farm scores 3 for each ", h("b", {}, "completed"), " city that touches it, for the player with the most farmers on it (a tie: all tied score). Roads, cities and the edge of the land separate farms. Most points wins; a tie is a shared victory."),
  ],
  [
    "Good to know",
    h("ul", {}, h("li", {}, "Two fields that only touch at a corner are not connected; they may well join later."), h("li", {}, "A tile that fits nowhere goes back into the box and you draw another."), h("li", {}, "Followers are scarce: seven go quickly. Placing them where they come home soon keeps you in the game."), h("li", {}, "On your turn click a glowing place on the table, turn the tile with ", h("kbd", {}, "R"), " or the buttons, click a marker on the tile to send a follower (or none), then press ", h("b", {}, "Place"), " (", h("kbd", {}, "Enter"), ").")),
  ],
];

// The distribution sheet, left to right and top to bottom: [kind, turn as drawn on the sheet, the starting tile?]
const SHEET = [
  ["B", 0], ["A", 0], ["C", 0], ["R", 0], ["Q", 0],
  ["T", 0], ["S", 0], ["N", 0], ["M", 0], ["P", 0],
  ["O", 0], ["G", 1], ["F", 1], ["I", 0], ["H", 0],
  ["E", 0], ["J", 0], ["K", 0], ["L", 0], ["D", 0],
  ["U", 0], ["V", 0], ["W", 0], ["X", 0], ["D", 0, true],
];

export function showRules(config, state, start = "rules") {
  const unseen = state?.game?.unseen || null;
  const tab = { now: start };
  const body = h("div", { class: "rules-body" });
  const tabs = h("div", { class: "tabs" });
  let close = () => {};
  const draw = () => {
    tabs.replaceChildren(
      h("button", { class: `tab${tab.now === "rules" ? " on" : ""}`, onclick: () => ((tab.now = "rules"), draw()) }, "Rules"),
      h("button", { class: `tab${tab.now === "tiles" ? " on" : ""}`, onclick: () => ((tab.now = "tiles"), draw()) }, "The 24 tiles"),
    );
    if (tab.now === "rules") {
      body.replaceChildren(...SECTIONS.map(([title, ...content]) => h("section", { class: "rsec" }, h("h3", {}, title), ...content)));
    } else {
      body.replaceChildren(
        h("p", { class: "rsec-note" }, `72 tiles in the order and the turn of the distribution sheet.${unseen ? " Counts show the tiles still to be drawn." : ""}`),
        h(
          "div",
          { class: "guide" },
          SHEET.map(([k, rot, start]) => {
            const t = config.tiles[k];
            const total = start ? 1 : t.count - (k === "D" ? 1 : 0);
            const left = unseen && !start ? unseen[k] || 0 : null;
            const title = start ? "Starting tile (a D tile): placed first, upright" : t.title;
            return h(
              "div",
              { class: `guide-tile${start ? " start" : ""}${left === 0 ? " none" : ""}`, title },
              tileSvg(k, rot, 64),
              h("b", {}, start ? "Start" : k),
              h("small", {}, left == null ? `×${total}` : `${left} of ${total} left`),
              h("span", { class: "gt-name" }, title),
            );
          }),
        ),
      );
    }
  };
  draw();
  const box = h("div", { class: "modal rules" }, h("div", { class: "rules-head" }, h("h2", {}, "Carcassonne"), h("button", { class: "icon-btn", title: "Close", onclick: () => close() }, "✕")), tabs, body);
  close = openDialog(box);
}
