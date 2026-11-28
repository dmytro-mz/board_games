// The rule book (our own words), opened from the lobby and from the table.

import { h, openDialog } from "/static/shared/dom.js";
import { devSvg, resIcon } from "./board.js";

const RES_LABEL = { wood: "Wood", brick: "Brick", sheep: "Sheep", straw: "Straw", stone: "Stone" };
const TERRAIN = [
  ["forest", "Forest", "wood"],
  ["hills", "Hills", "brick"],
  ["pasture", "Pasture", "sheep"],
  ["fields", "Fields", "straw"],
  ["mountains", "Mountains", "stone"],
];

export function costRow(cost) {
  const out = [];
  for (const [r, n] of Object.entries(cost)) for (let i = 0; i < n; i++) out.push(resIcon(r, "ricon cost-i"));
  return h("span", { class: "cost" }, out);
}

export function showRules(config, start = "basics") {
  const tabs = [
    ["basics", "The game"],
    ["turn", "A turn"],
    ["build", "Building"],
    ["cards", "Development cards"],
    ["sea", "Seafarers"],
    ["table", "At this table"],
  ];
  let tab = start;
  const body = h("div", { class: "rules-body" });
  const nav = h("div", { class: "rules-tabs" });
  const sec = (title, ...children) => h("section", {}, h("h3", {}, title), ...children);
  const p = (...c) => h("p", {}, ...c);
  const li = (...c) => h("li", {}, ...c);
  const costs = config.costs || {};
  const win = config.win_points || 10;

  const pages = {
    basics: () => [
      sec("Goal", p("Three or four settlers share an island of 19 hexes. Build roads, settlements and cities, trade for what you lack, and be the first to reach ", h("b", {}, `${win} victory points`), " on your own turn.")),
      sec(
        "The island",
        p("Each terrain produces one resource. Every hex except the desert carries a number: when the dice show it, the hex pays every settlement and city on its corners."),
        h("div", { class: "terrain-list" }, TERRAIN.map(([t, name, r]) => h("div", { class: "terrain-item" }, h("span", { class: `swatch sw-${t}` }), h("b", {}, name), " → ", resIcon(r), " ", RES_LABEL[r]))),
        p("The dots under a number show how likely it is: 6 and 8 (in red) come up most often, 2 and 12 least."),
      ),
      sec(
        "Victory points",
        h(
          "ul",
          {},
          li("Settlement: 1 point. City: 2 points."),
          li(h("b", {}, "Longest Road"), ": 2 points for the first player with an unbroken road of at least 5 sides. Someone with a longer road takes it over."),
          li(h("b", {}, "Largest Army"), ": 2 points for the first player who has played 3 knights. Someone with more knights takes it over."),
          li("Each Victory Point card: 1 point, kept secret until it wins the game."),
        ),
      ),
      sec(
        "Starting the game",
        h(
          "ul",
          {},
          li(h("b", {}, "Starting set-up for beginners"), ": a fixed island where every player already has two settlements and two roads. Each player receives one resource for every terrain next to their second settlement."),
          li(h("b", {}, "Variable"), ": the terrain, numbers and harbours are shuffled (red numbers never touch). In turn order everyone places a settlement and a road next to it; then in reverse order a second pair. The second settlement pays one card from each neighbouring terrain."),
          li("Settlements may never stand on a corner next to another settlement or city (the distance rule)."),
        ),
      ),
    ],
    turn: () => [
      sec(
        "1. Roll for production",
        p("Roll two dice. Every hex showing that number pays: 1 card to each settlement on its corners, 2 to each city. Everyone collects, not just the player rolling."),
        p("If the bank cannot pay everybody a resource, nobody gets that resource (unless only one player is owed it: they take what is left)."),
      ),
      sec(
        "Rolling a 7: the robber",
        h(
          "ul",
          {},
          li("Nobody collects. Everyone with more than 7 cards discards half of them (rounded down)."),
          li("You move the robber to another hex. While it stands there the hex pays nothing."),
          li("You steal one random card from a player with a settlement or city on that hex."),
        ),
      ),
      sec(
        "2. Trade",
        h(
          "ul",
          {},
          li(h("b", {}, "With the bank"), ": 4 of one resource for 1 of your choice. A settlement on a ", h("b", {}, "3:1 harbour"), " trades 3 for 1; on a ", h("b", {}, "2:1 harbour"), " that harbour's resource trades 2 for 1."),
          li(h("b", {}, "With other players"), ": on your turn you may offer any cards for any cards. Others accept or decline; you choose whom to trade with. Players who are not on turn can't trade with each other."),
        ),
      ),
      sec("3. Build", p("Build as much as you can afford, in any order, mixed with trading. You may play one development card at any time during your turn, even before rolling. Then end your turn.")),
    ],
    build: () => [
      sec(
        "Costs",
        h(
          "div",
          { class: "cost-table" },
          [
            ["Road", "road", "Sits on a side of a hex. It must touch your road, settlement or city. Up to 15."],
            ["Settlement", "settlement", "On a free corner touching your road, at least two sides from every other settlement. 1 point. Up to 5."],
            ["City", "city", "Replaces one of your settlements (it goes back to your supply). 2 points and double production. Up to 4."],
            ["Development card", "dev", "Drawn from the deck. Kept hidden until played."],
            ["Ship (Seafarers)", "ship", "Sits on a side with sea. It must touch your ship, settlement or city. Up to 15."],
          ].map(([name, key, text]) => h("div", { class: "cost-line" }, h("b", {}, name), costs[key] ? costRow(costs[key]) : null, h("span", {}, text))),
        ),
      ),
      sec("Roads and rivals", p("A rival's settlement on a corner cuts your road there: you can't build through it, and it splits your road for the Longest Road.")),
    ],
    cards: () => [
      sec(
        "The deck",
        p("25 cards. You may play only one per turn, and not one you bought this same turn. Victory Point cards are never played: they count when you win."),
        h(
          "div",
          { class: "dev-list" },
          [
            ["knight", "Knight (14)", "Move the robber and steal a card, as on a 7. Played knights stay face up; 3 or more may give you the Largest Army."],
            ["road_building", "Road Building (2)", "Place 2 roads for free."],
            ["plenty", "Year of Plenty (2)", "Take any 2 resources from the bank."],
            ["monopoly", "Monopoly (2)", "Name a resource: every other player gives you all their cards of it."],
            ["victory", "Victory Point (5)", "1 secret point."],
          ].map(([k, name, text]) => h("div", { class: "dev-line" }, devSvg(k, "dicon big"), h("div", {}, h("b", {}, name), h("p", {}, text)))),
        ),
      ),
    ],
    sea: () => [
      sec("The expansion", p("Turn it on under ", h("b", {}, "Table rules → Expansion"), " and pick a scenario. The sea opens up: islands to settle, gold to find, a pirate to fear. Everything in the base game still holds, with these additions.")),
      sec(
        "Ships",
        h(
          "ul",
          {},
          li("A ship goes on a side with sea on at least one side (the frame counts as sea). It must touch your own ship or your settlement or city: ", h("b", {}, "not a road"), ". A road and a ship can't share a side, and roads only connect to ships through your own town."),
          li("A ship can't pass a rival's town, and no new ship may be placed on a side of the pirate's hex."),
          li(h("b", {}, "Moving a ship"), ": once per turn, after rolling, you may move one ship that has an open end (no ship or town of yours there), wasn't built this turn, isn't on a line of ships linking two of your towns and isn't next to the pirate. Put it anywhere a new ship could go."),
          li("At the start you may place a ship instead of a road next to a settlement on the coast."),
          li(h("b", {}, "Longest Route"), ": roads and ships count together, but a road and a ship only join at one of your towns."),
        ),
      ),
      sec(
        "Gold fields and the pirate",
        h(
          "ul",
          {},
          li(h("b", {}, "Gold fields"), " pay a resource of your choice: 1 per settlement, 2 per city."),
          li(h("b", {}, "The pirate"), ": on a 7 (or a knight) you move the robber ", h("b", {}, "or"), " the pirate to another sea hex, and steal from a player with a ship on its sides. Road Building builds two roads, two ships, or one of each."),
        ),
      ),
      sec(
        "Scenarios",
        h(
          "div",
          { class: "dev-list" },
          (config.scenarios || []).map((sc) => h("div", { class: "scenario-line" }, h("b", {}, `${sc.number}. ${sc.name}`), h("small", {}, ` · ${sc.win} points`), h("p", {}, sc.blurb), sc.rules.length ? h("ul", {}, sc.rules.map((r) => li(r))) : null)),
        ),
      ),
      sec(
        "The Wonders of Catan",
        h(
          "div",
          { class: "cost-table" },
          Object.values(config.wonders || {}).map((w) => h("div", { class: "cost-line" }, h("b", {}, w.name), costRow(w.cost), h("span", {}, `Needs ${w.needs}. Four levels, the same cost each.`))),
        ),
      ),
    ],
    table: () => [
      sec(
        "Playing here",
        h(
          "ul",
          {},
          li(h("b", {}, "Roll"), " with the dice button. Cards fly from the hexes to whoever collects them."),
          li(h("b", {}, "Build"), ": pick Road, Settlement or City in the bar under the board; the places you can build glow. Tap one."),
          li(h("b", {}, "Trade"), ": the Trade button opens the bank (with your harbour rates) and offers to the table. Offers to you appear above your cards with Accept / Decline."),
          li(h("b", {}, "Development cards"), " sit next to your resource cards; tap a playable one to use it."),
          li(h("b", {}, "The robber"), ": hexes glow; tap one, then choose whom to rob if there is more than one player there."),
        ),
      ),
      sec(
        "Table options",
        h(
          "ul",
          {},
          li(h("b", {}, "Island: "), "the starting set-up for beginners or a variable island."),
          li(h("b", {}, "Expansion: "), "Seafarers, with a scenario and its fixed or variable set-up."),
          li(h("b", {}, "Turn timer: "), "when time runs out, the autopilot finishes your turn."),
          li(h("b", {}, "Bots: "), "the Homesteader, the Trader and the Governor, from gentle to strong. Bots answer your offers and make their own."),
        ),
      ),
    ],
  };

  const show = (key) => {
    tab = key;
    nav.replaceChildren(...tabs.map(([k, label]) => h("button", { class: `tab ${k === tab ? "on" : ""}`, onclick: () => show(k) }, label)));
    body.replaceChildren(...pages[key]());
    body.scrollTop = 0;
  };
  let close = null;
  const modal = h("div", { class: "modal rules" }, h("div", { class: "rules-head" }, h("h2", {}, "How to play Catan"), h("button", { class: "icon-btn", title: "Close", onclick: () => close() }, "✕")), nav, body);
  show(tab);
  close = openDialog(modal);
}
