// The table's own lobby: who sits where, which side of the personal boards everyone plays on (A by default), whether
// the Nature's Spirit cards are in (off by default), the turn timer and the bot speed.

import { h, morph, s } from "/static/shared/dom.js";
import { boardSvg, layoutOf } from "./board.js";
import { cardEl } from "./cards.js";
import { showRules } from "./rules.js";
import { botInfo, card, S, send } from "./state.js";
import { avatar, layoutFor } from "./table.js";
import { tokenSvg } from "./pieces.js";

// A small sample of what each side scores, so the choice explains itself.
function sample(side) {
  const layout = layoutFor(side);
  const idx = (q, r) => layout.cells.findIndex((c) => c.q === q && c.r === r);
  const stacks = layout.cells.map(() => []);
  const put = (q, r, st) => {
    const i = idx(q, r);
    if (i >= 0) stacks[i] = st;
  };
  if (side === "A") {
    [[0, 1], [0, 2], [1, 1], [1, 2], [2, 1], [2, 2], [3, 1]].forEach(([q, r]) => put(q, r, ["blue"]));
    put(4, -1, ["brown", "green"]);
    put(2, -1, ["gray", "gray"]);
    put(3, -1, ["gray"]);
    put(4, 0, ["yellow"]);
    put(4, 1, ["yellow"]);
    put(0, 4, ["gray", "red"]);
  } else {
    [[1, 1], [2, 0], [3, 0], [3, 1], [4, 0], [5, -1]].forEach(([q, r]) => put(q, r, ["blue"]));
    put(0, 1, ["brown", "green"]);
    put(2, 2, ["yellow"]);
    put(3, 2, ["yellow"]);
    put(6, -2, ["gray", "red"]);
    put(5, 0, ["gray"]);
  }
  return boardSvg({ layout, side, stacks, cubes: new Map() });
}

function boardChoice(side, set, isHost) {
  const on = set.board === side;
  const info = side === "A" ? ["Side A", "The river", "Your longest river scores: 2, 5, 8, 11, 15 points for 2 to 6 tokens, and 4 more for each one after that."] : ["Side B", "The islands", "Water cuts the board into islands, and every island is worth 5 points. A slightly bigger board with 25 spaces."];
  return h(
    "button",
    { class: `board-choice${on ? " on" : ""}`, "data-board": side, disabled: !isHost, "aria-pressed": String(on), title: info[2], onclick: () => send({ type: "settings", changes: { board: side } }) },
    h("div", { class: "bc-art" }, sample(side)),
    h("div", { class: "bc-text" }, h("b", {}, `${info[0]} · ${info[1]}`), h("small", {}, info[2])),
    on ? h("span", { class: "bc-check", "aria-hidden": "true" }, "✓") : null,
  );
}

function toggle(on, disabled, onclick, label) {
  return h("button", { class: `switch${on ? " on" : ""}`, role: "switch", "aria-checked": String(on), "aria-label": label, disabled, onclick }, h("i", {}));
}

export function renderLobby(st, main) {
  const isHost = st.host === S.me;
  const mySeat = st.you.seat;
  const n = st.seats.length;
  const set = st.settings;
  const change = (k, v) => send({ type: "settings", changes: { [k]: v } });
  const hostName = st.seats.find((x) => x.member === st.host)?.name || st.spectators.find((x) => x.member === st.host)?.name || "the host";
  const max = S.config.max_seats || 4;
  const min = S.config.min_seats || 1;
  const seatRows = [];
  for (let i = 0; i < max; i++) {
    const seat = st.seats[i];
    const color = S.config.player_colors[i];
    if (!seat) {
      seatRows.push(h("div", { class: "seat-empty", "data-key": `empty${i}` }, h("span", { class: `side-dot c-${color}` }), "Empty seat", mySeat == null ? h("button", { class: "btn small primary", onclick: () => send({ type: "sit" }) }, "Take it") : null));
      continue;
    }
    const bot = seat.bot ? botInfo(seat.bot) : null;
    const isMe = i === mySeat;
    seatRows.push(
      h(
        "div",
        { class: `seat-row c-${seat.color}`, "data-key": `seat${i}` },
        h("span", { class: `seat-dot c-${seat.color}` }, avatar(seat, seat.connected, !!seat.bot)),
        h("div", { class: "seat-id" }, h("span", { class: "name" }, seat.name), h("span", { class: "side-name" }, bot ? bot.label : isMe ? "you" : seat.connected ? "online" : "offline")),
        i === 0 && n > 1 ? h("span", { class: "tag", title: "Goes first" }, "1st") : null,
        seat.member === st.host ? h("span", { class: "tag host" }, "Host") : null,
        isMe ? h("span", { class: "tag you" }, "You") : null,
        bot ? h("span", { class: "tag stars", title: bot.description }, "★".repeat(bot.stars)) : null,
        isMe ? h("button", { class: "icon-btn", title: "Leave seat (watch instead)", onclick: () => send({ type: "stand" }) }, "⏏") : null,
        isHost && !isMe ? h("button", { class: "icon-btn", title: "Remove", onclick: () => send({ type: "remove_seat", seat: i }) }, "✕") : null,
      ),
    );
  }
  const spectators = st.spectators.filter((x) => x.connected);
  const seatsPanel = h(
    "section",
    { class: "panel" },
    h("h3", {}, "Players", h("small", {}, `${n} / ${max}`)),
    h("div", { class: "seat-list" }, seatRows),
    isHost
      ? h(
          "div",
          { class: "seat-tools" },
          S.bots.map((b) => h("button", { class: "btn small bot-add", "data-key": `bot-${b.key}`, disabled: n >= max, title: `${b.label}: ${b.description}`, onclick: () => send({ type: "add_bot", bot: b.key }) }, "🤖+ ", b.label, " ", h("span", { class: "stars" }, "★".repeat(b.stars)))),
          h("button", { class: "btn small", disabled: n < 2, onclick: () => send({ type: "shuffle" }) }, "🔀 Shuffle"),
        )
      : null,
    spectators.length ? h("p", { class: "waiting" }, "Watching: ", spectators.map((x) => x.name).join(", ")) : null,
    n === 1 ? h("p", { class: "hint" }, "One player alone plays the solo game: three piles, three cards, and your score earns suns. Add a bot or a friend for a duel.") : null,
  );
  const select = (k, options) =>
    h(
      "select",
      { class: "select", "data-setting": k, disabled: !isHost, onchange: (e) => change(k, isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value)) },
      options.map(([value, label]) => {
        const opt = h("option", { value }, label);
        opt.selected = String(set[k]) === String(value);
        return opt;
      }),
    );
  const row = (label, help, control, cls = "") => h("div", { class: `setting ${cls}` }, h("span", { class: "label" }, label, h("small", {}, help)), control);
  const spirits = S.config.cards.filter((c) => c.kind === "spirit");
  const settingsPanel = h(
    "section",
    { class: "panel" },
    h("h3", {}, "Table rules", isHost ? null : h("small", {}, "set by the host")),
    h(
      "div",
      { class: "settings" },
      row("Personal board", "Everyone plays on the same side", h("div", { class: "board-choices" }, boardChoice("A", set, isHost), boardChoice("B", set, isHost)), "stack"),
      row("Nature's Spirit cards", "Each player is dealt two Spirits and keeps one. Best after a few games", toggle(set.spirits, !isHost, () => change("spirits", !set.spirits), "Nature's Spirit cards")),
      set.spirits ? h("div", { class: "spirit-peek", "data-key": "peek" }, spirits.map((c) => cardEl(c, { key: `pk${c.id}`, cls: "tiny", onclick: () => import("./rules.js").then((m) => m.showCard(c)) }))) : null,
      row("Turn timer", "The autopilot finishes your turn when time runs out", select("turn_timer", (S.config.turn_timers || [0]).map((v) => [v, v ? `${v} s` : "Off"]))),
      row("Bot speed", "How quickly the bots play", select("bot_speed", [["slow", "Relaxed"], ["normal", "Normal"], ["fast", "Fast"]])),
    ),
  );
  const ready = n >= min;
  const rules = h("button", { class: "btn ghost", onclick: () => showRules("play") }, "📖 Rule book");
  const actions = isHost
    ? h("div", { class: "lobby-actions" }, rules, h("button", { class: "btn primary big", disabled: !ready, onclick: () => send({ type: "start" }) }, ready ? (n === 1 ? "🌿 Start the solo game" : "🌿 Start the game") : "Sit down first"))
    : h("div", { class: "lobby-actions" }, rules, h("span", { class: "waiting" }, `Waiting for ${hostName} to start the game…`));
  morph(main, h("section", { class: "lobby", id: "lobby" }, hero(), h("div", { class: "lobby-grid" }, h("div", { class: "lobby-col" }, seatsPanel), settingsPanel), actions));
}

function hero() {
  const row = ["blue", "gray", "brown", "green", "yellow", "red"];
  const stacks = [["blue"], ["gray", "gray", "gray"], ["brown", "brown", "green"], ["brown", "green"], ["yellow"], ["gray", "red"]];
  return h(
    "div",
    { class: "hero", "data-key": "hero" },
    h("div", { class: "hero-art", "aria-hidden": "true" }, row.map((c, i) => h("span", { class: "hero-tk", style: { "--i": i } }, tokenSvg(c, 64, stacks[i])))),
    h("div", { class: "hero-text" }, h("h1", {}, "Harmonies"), h("p", {}, "Stack coloured tokens into trees, mountains, rivers and fields, and settle the animals that love the habitats you grow.")),
  );
}
