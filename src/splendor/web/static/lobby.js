// The table's own lobby: who sits where, the turn timer and the bot speed.

import { h, morph } from "/static/shared/dom.js";
import { avatar } from "./board.js";
import { showRules } from "./rules.js";
import { chip } from "./sprite.js";
import { botInfo, S, send } from "./state.js";

export function renderLobby(st, main) {
  const isHost = st.host === S.me;
  const mySeat = st.you.seat;
  const n = st.seats.length;
  const set = st.settings;
  const change = (k, val) => send({ type: "settings", changes: { [k]: val } });
  const hostName = st.seats.find((x) => x.member === st.host)?.name || st.spectators.find((x) => x.member === st.host)?.name || "the host";
  const max = S.config.max_seats || 4;
  const seatRows = [];
  for (let i = 0; i < max; i++) {
    const seat = st.seats[i];
    if (!seat) {
      seatRows.push(h("div", { class: "seat-empty", "data-key": `empty${i}` }, h("span", { class: "side-dot" }), i < 2 ? "Needs a player (a bot will do)" : "Empty seat", mySeat == null ? h("button", { class: "btn small primary", onclick: () => send({ type: "sit" }) }, "Take it") : null));
      continue;
    }
    const bot = seat.bot ? botInfo(seat.bot) : null;
    const isMe = i === mySeat;
    seatRows.push(
      h(
        "div",
        { class: `seat-row s${i}`, "data-key": `seat${i}` },
        h("span", { class: "seat-dot" }, avatar(seat, seat.connected, !!seat.bot, i)),
        h("div", { class: "seat-id" }, h("span", { class: "name" }, seat.name), h("span", { class: "side-name" }, bot ? bot.label : isMe ? "you" : seat.connected ? "online" : "offline")),
        i === 0 && n > 1 ? h("span", { class: "tag", title: "Plays first" }, "1st") : null,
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
    h("p", { class: "hint" }, `Two to four players. With ${Math.max(2, n)} players there are ${S.config.supply?.[Math.max(2, Math.min(4, n))] ?? 4} gems of each colour and ${Math.max(2, n) + 1} nobles. Bots fill empty seats.`),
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
  const settingsPanel = h(
    "section",
    { class: "panel" },
    h("h3", {}, "Table rules", isHost ? null : h("small", {}, "set by the host")),
    h(
      "div",
      { class: "settings" },
      row("Turn timer", "The autopilot plays your move when time runs out", select("turn_timer", (S.config.turn_timers || [0]).map((x) => [x, x ? `${x} s` : "Off"]))),
      row("Bot speed", "How quickly the bots play", select("bot_speed", [["slow", "Relaxed"], ["normal", "Normal"], ["fast", "Fast"]])),
    ),
  );
  const wayPanel = h(
    "section",
    { class: "panel way" },
    h("h3", {}, "How it plays"),
    h("p", { class: "way-text" }, "On your turn do one thing: take three gems of different colours (or two of one colour), reserve a card and take a gold, or buy a card. Every card you own is a permanent discount, and nobles visit whoever collects the right bonuses. The first to ", h("b", {}, `${S.config.win_points || 15} points`), " ends the game after the round."),
  );
  const people = st.seats.filter((x) => !x.bot).length;
  const ready = n >= 2 && people >= 1;
  const rules = h("button", { class: "btn ghost", onclick: () => showRules() }, "📖 Rule book");
  const actions = isHost
    ? h("div", { class: "lobby-actions" }, rules, h("button", { class: "btn primary big", disabled: !ready, onclick: () => send({ type: "start" }) }, ready ? "💎 Start the game" : n < 2 ? "Add a second player or a bot" : "A person has to play"))
    : h("div", { class: "lobby-actions" }, rules, h("span", { class: "waiting" }, `Waiting for ${hostName} to start the game…`));
  morph(main, h("section", { class: "lobby", id: "lobby" }, hero(), h("div", { class: "lobby-grid" }, h("div", { class: "lobby-col" }, seatsPanel), h("div", { class: "lobby-col" }, wayPanel, settingsPanel)), actions));
}

function hero() {
  return h(
    "div",
    { class: "hero", "data-key": "hero" },
    h("div", { class: "hero-art", "aria-hidden": "true" }, [0, 1, 2, 3, 4, 5].map((c) => h("span", { class: "hero-pc", style: { "--i": c } }, chip(c)))),
    h("div", { class: "hero-text" }, h("h1", {}, "Splendor"), h("p", {}, "Gather gems, buy the mines, ships and palaces that turn them into jewels, and win the favour of nobles before anyone else.")),
  );
}
