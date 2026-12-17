// The table's own lobby: who sits where, the bidding and the other table rules, the turn timer and the bot speed.

import { h, morph } from "/static/shared/dom.js";
import { cardEl } from "./cards.js";
import { showRules } from "./rules.js";
import { avatar } from "./table.js";
import { botInfo, S, send } from "./state.js";

function toggle(on, disabled, onclick, label) {
  return h("button", { class: `switch${on ? " on" : ""}`, role: "switch", "aria-checked": String(on), "aria-label": label, disabled, onclick }, h("i", {}));
}

export function renderLobby(st, main) {
  const isHost = st.host === S.me;
  const mySeat = st.you.seat;
  const n = st.seats.length;
  const set = st.settings;
  const change = (k, val) => send({ type: "settings", changes: { [k]: val } });
  const hostName = st.seats.find((x) => x.member === st.host)?.name || st.spectators.find((x) => x.member === st.host)?.name || "the host";
  const max = S.config.max_seats || 6;
  const min = S.config.min_seats || 3;
  const rounds = S.config.rounds || {};
  const seatRows = [];
  for (let i = 0; i < max; i++) {
    const seat = st.seats[i];
    if (!seat) {
      seatRows.push(h("div", { class: "seat-empty", "data-key": `empty${i}` }, h("span", { class: "side-dot" }), i < min ? "Needs a player or a bot" : "Empty seat", mySeat == null ? h("button", { class: "btn small primary", onclick: () => send({ type: "sit" }) }, "Take it") : null));
      continue;
    }
    const bot = seat.bot ? botInfo(seat.bot) : null;
    const isMe = i === mySeat;
    seatRows.push(
      h(
        "div",
        { class: `seat-row p${i % 6}`, "data-key": `seat${i}` },
        h("span", { class: "seat-dot" }, avatar(seat, seat.connected, !!seat.bot, i)),
        h("div", { class: "seat-id" }, h("span", { class: "name" }, seat.name), h("span", { class: "side-name" }, bot ? bot.label : isMe ? "you" : seat.connected ? "online" : "offline")),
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
          h("button", { class: "btn small", disabled: n < 2, title: "Mix the seating order", onclick: () => send({ type: "shuffle" }) }, "🔀 Shuffle"),
        )
      : null,
    spectators.length ? h("p", { class: "waiting" }, "Watching: ", spectators.map((x) => x.name).join(", ")) : null,
    h("p", { class: "hint" }, `Wizard is for ${min} to ${max} players; bots fill the empty seats.`),
    n >= min ? h("div", { class: "rounds-line" }, h("span", { class: "tag now" }, `${n} players · ${rounds[String(n)]} rounds`)) : null,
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
  const bidding = h(
    "div",
    { class: "seg", role: "group", "aria-label": "Bidding" },
    [["turn", "In turn"], ["hidden", "All at once"]].map(([v, label]) => h("button", { class: set.bid_mode === v ? "on" : "", "data-bid": v, disabled: !isHost, "aria-pressed": String(set.bid_mode === v), onclick: () => change("bid_mode", v) }, label)),
  );
  const settingsPanel = h(
    "section",
    { class: "panel" },
    h("h3", {}, "Table rules", isHost ? null : h("small", {}, "set by the host")),
    h(
      "div",
      { class: "settings" },
      row("Bidding", set.bid_mode === "turn" ? "Each player says their bid in turn, left of the dealer" : "Everybody bids at once; the bids are shown together", bidding),
      set.bid_mode === "turn" ? row("No even bid", "The last bidder, if alone in the lead, may not make the bids add up to the tricks of the round", toggle(set.no_even, !isHost, () => change("no_even", !set.no_even), "No even bid")) : null,
      row("Cards gone", "A helper for everybody: shows which cards have been played this round. Off, as in the box: remember them yourself", toggle(set.tracker, !isHost, () => change("tracker", !set.tracker), "Cards gone")),
      row("Turn timer", "The autopilot decides for you when time runs out", select("turn_timer", (S.config.turn_timers || [0]).map((x) => [x, x ? `${x} s` : "Off"]))),
      row("Bot speed", "How quickly the bots play", select("bot_speed", [["slow", "Relaxed"], ["normal", "Normal"], ["fast", "Fast"]])),
    ),
  );
  const people = st.seats.filter((x) => !x.bot).length;
  const ready = n >= min && people >= 1;
  const rules = h("button", { class: "btn ghost", onclick: () => showRules() }, "📖 Rule book");
  const actions = isHost
    ? h("div", { class: "lobby-actions" }, rules, h("button", { class: "btn primary big", disabled: !ready, onclick: () => send({ type: "start" }) }, ready ? "🧙 Start the game" : n < min ? `Add ${min - n} more (bots fill seats)` : "A person has to play"))
    : h("div", { class: "lobby-actions" }, rules, h("span", { class: "waiting" }, `Waiting for ${hostName} to start the game…`));
  morph(main, h("section", { class: "lobby", id: "lobby" }, hero(), h("div", { class: "lobby-grid" }, seatsPanel, settingsPanel), actions));
}

function hero() {
  const cards = [52, 5, 30, 40, 56];
  return h(
    "div",
    { class: "hero", "data-key": "hero" },
    h("div", { class: "hero-art", "aria-hidden": "true" }, cards.map((c, i) => h("span", { style: { "--i": i }, class: "hero-card" }, cardEl(c)))),
    h("div", { class: "hero-text" }, h("h1", {}, "Wizard"), h("p", {}, "Predict exactly how many tricks you will take, then play your cards to make it so. A bid that is off, even by one, costs you.")),
  );
}
