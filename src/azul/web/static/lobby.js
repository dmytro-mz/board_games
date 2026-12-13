// The table's own lobby: who sits where, which side of the boards is played, the turn timer and the bot speed.

import { h, morph } from "/static/shared/dom.js";
import { tile } from "./tiles.js";
import { showRules } from "./rules.js";
import { avatar } from "./table.js";
import { botInfo, S, send } from "./state.js";

function toggle(on, disabled, onclick, label) {
  return h("button", { class: `switch${on ? " on" : ""}`, role: "switch", "aria-checked": String(on), "aria-label": label, disabled, onclick }, h("i", {}));
}

// The wall of the chosen side: coloured spaces (every row the one above, moved one to the right) or plain ones.
function wallPreview(free) {
  const cells = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) cells.push(h("div", { class: `cell${free ? " plain" : ""}`, "data-key": `pv${r}${c}` }, free ? null : tile(S.config.wall[r][c], "pale")));
  return h("div", { class: `board preview${free ? " free" : ""}`, "data-key": "preview" }, h("div", { class: `wall${free ? " free" : ""}` }, cells));
}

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
        i === 0 && n > 1 ? h("span", { class: "tag", title: "Takes the first-player marker's place in round one" }, "1st") : null,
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
    h("p", { class: "hint" }, `Two to four players: ${S.config.factories?.[Math.max(2, Math.min(4, n))] ?? 5} factory displays for ${Math.max(2, n)} players. Bots fill empty seats.`),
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

  const wayPanel = h(
    "section",
    { class: "panel way" },
    h("h3", {}, "The boards"),
    h("div", { class: "way-body" }, h("div", { class: "way-art" }, wallPreview(set.free_wall)), h("div", { class: "way-text" }, h("b", {}, set.free_wall ? "Grey side: free wall" : "Coloured side: the usual game"), h("p", {}, set.free_wall ? "A finished line's tile may go to any space of its wall row, as long as no colour appears twice in a column. Same scoring." : "Each tile has its own space: every row has the five colours, each row moved one space along."))),
    row("Free wall", "Play the grey side of the boards (the rulebook's variant). Off: the coloured side", toggle(set.free_wall, !isHost, () => change("free_wall", !set.free_wall), "Free wall")),
  );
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
  const people = st.seats.filter((x) => !x.bot).length;
  const ready = n >= 2 && people >= 1;
  const rules = h("button", { class: "btn ghost", onclick: () => showRules() }, "📖 Rule book");
  const actions = isHost
    ? h("div", { class: "lobby-actions" }, rules, h("button", { class: "btn primary big", disabled: !ready, onclick: () => send({ type: "start" }) }, ready ? "🧱 Start the game" : n < 2 ? "Add a second player or a bot" : "A person has to play"))
    : h("div", { class: "lobby-actions" }, rules, h("span", { class: "waiting" }, `Waiting for ${hostName} to start the game…`));
  morph(main, h("section", { class: "lobby", id: "lobby" }, hero(), h("div", { class: "lobby-grid" }, h("div", { class: "lobby-col" }, seatsPanel, settingsPanel), wayPanel), actions));
}

function hero() {
  return h(
    "div",
    { class: "hero", "data-key": "hero" },
    h("div", { class: "hero-art", "aria-hidden": "true" }, [0, 1, 2, 3, 4].map((c) => h("span", { class: "hero-pc", style: { "--i": c } }, tile(c)))),
    h("div", { class: "hero-text" }, h("h1", {}, "Azul"), h("p", {}, "Take tiles from the factory displays, line them up and lay them on your wall. Neat patterns score; spilled tiles cost points.")),
  );
}
