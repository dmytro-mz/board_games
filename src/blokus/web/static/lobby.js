// The table's own lobby: who sits where and which colours each of them plays, the way to play that follows from the
// number of seats (two teams for four players, a brainteaser for one), the turn timer and the bot speed.

import { h, morph, s } from "/static/shared/dom.js";
import { KEYS, pieceSvg } from "./pieces.js";
import { showRules } from "./rules.js";
import { avatar } from "./table.js";
import { botInfo, colorName, S, send, variantOf } from "./state.js";

function toggle(on, disabled, onclick, label) {
  return h("button", { class: `switch${on ? " on" : ""}`, role: "switch", "aria-checked": String(on), "aria-label": label, disabled, onclick }, h("i", {}));
}

// A little board: its shape, with the four corners where the colours start (or the tiling rectangle).
function miniBoard(v, max = 120) {
  const k = max / Math.max(v.w, v.h);
  const sq = [];
  for (let y = 0; y < v.h; y++) for (let x = 0; x < v.w; x++) sq.push(s("rect", { class: "sq", x: x + 0.05, y: y + 0.05, width: 0.9, height: 0.9, rx: 0.15 }));
  const dots = v.first_corner ? [[0, 0, 0], [v.w - 1, 0, 1], [v.w - 1, v.h - 1, 2], [0, v.h - 1, 3]].map(([x, y, c]) => s("rect", { class: `mini-start c${c}`, x: x + 0.05, y: y + 0.05, width: 0.9, height: 0.9, rx: 0.15 })) : [];
  return s("svg", { class: "mini-board", viewBox: `0 0 ${v.w} ${v.h}`, width: v.w * k, height: v.h * k, "aria-hidden": "true" }, s("rect", { class: "board-bg", x: -0.3, y: -0.3, width: v.w + 0.6, height: v.h + 0.6, rx: 0.8 }), sq, dots);
}

function colourMap(st, v) {
  // Which seat plays which colour in the way to play the table has now.
  if (v.puzzle) return null;
  const rows = KEYS.map((_, c) => {
    const seat = v.seat_colors.findIndex((cs) => cs.includes(c));
    const who = seat >= 0 ? st.seats[seat]?.name : "everyone in turn";
    const team = v.groups.findIndex((gr) => gr.includes(seat));
    return h("div", { class: `cmap-row c${c}`, "data-key": `cm${c}` }, h("i", { class: "cdot" }), h("b", {}, colorName(c)), h("span", {}, who || "(empty seat)"), v.groups.some((gr) => gr.length > 1) && team >= 0 ? h("small", {}, `team ${team + 1}`) : null);
  });
  return h("div", { class: "cmap" }, rows);
}

export function renderLobby(st, main) {
  const isHost = st.host === S.me;
  const mySeat = st.you.seat;
  const n = st.seats.length;
  const set = st.settings;
  const v = variantOf(st);
  const change = (k, val) => send({ type: "settings", changes: { [k]: val } });
  const hostName = st.seats.find((x) => x.member === st.host)?.name || st.spectators.find((x) => x.member === st.host)?.name || "the host";
  const max = S.config.max_seats || 4;
  const seatRows = [];
  for (let i = 0; i < max; i++) {
    const seat = st.seats[i];
    if (!seat) {
      seatRows.push(h("div", { class: "seat-empty", "data-key": `empty${i}` }, h("span", { class: "side-dot" }), "Empty seat", mySeat == null ? h("button", { class: "btn small primary", onclick: () => send({ type: "sit" }) }, "Take it") : null));
      continue;
    }
    const bot = seat.bot ? botInfo(seat.bot) : null;
    const isMe = i === mySeat;
    seatRows.push(
      h(
        "div",
        { class: `seat-row c${seat.colors[0] ?? 0}`, "data-key": `seat${i}` },
        h("span", { class: "seat-dot" }, avatar(seat, seat.connected, !!seat.bot)),
        h("div", { class: "seat-id" }, h("span", { class: "name" }, seat.name), h("span", { class: "side-name" }, bot ? bot.label : isMe ? "you" : seat.connected ? "online" : "offline")),
        h("span", { class: "chips" }, seat.colors.map((c) => h("i", { class: `chip-sq c${c}`, title: colorName(c) }))),
        i === 0 && n > 1 && !v.puzzle ? h("span", { class: "tag", title: "Blue goes first" }, "1st") : null,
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
    h("p", { class: "hint" }, "One seat is a brainteaser, two a duel, three share a colour, four play on their own or in two teams. Bots fill empty seats."),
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
    h("h3", {}, "How you will play"),
    h("div", { class: "way-body" }, h("div", { class: "way-art" }, miniBoard(v)), h("div", { class: "way-text" }, h("b", {}, v.title), h("p", {}, v.blurb))),
    colourMap(st, v),
    n === 4 ? row("Two teams of two", "Blue and red against yellow and green; a team adds its scores", toggle(set.teams, !isHost, () => change("teams", !set.teams), "Two teams")) : null,
    n === 1
      ? h(
          "div",
          { class: "puzzles", "data-key": "puzzles" },
          S.config.puzzles.map((key) => {
            const pv = S.config.variants[key];
            const on = set.puzzle === key;
            return h("button", { class: `puzzle-choice${on ? " on" : ""}`, "data-key": `pz-${key}`, "data-puzzle": key, disabled: !isHost, "aria-pressed": String(on), onclick: () => change("puzzle", key) }, h("span", { class: "pz-art" }, miniBoard(pv, 54)), h("span", { class: "pz-text" }, h("b", {}, pv.title), h("small", {}, pv.blurb)), on ? h("span", { class: "bc-check", "aria-hidden": "true" }, "✓") : null);
          }),
        )
      : null,
    n === 2 || n === 3 ? h("p", { class: "hint" }, n === 2 ? "Each player's colours are scored together." : "The shared colour's score is ignored; it is played by each of you in turn.") : null,
  );
  const settingsPanel = h(
    "section",
    { class: "panel" },
    h("h3", {}, "Table rules", isHost ? null : h("small", {}, "set by the host")),
    h(
      "div",
      { class: "settings" },
      row("Helpers for everybody", "Dots show where your next piece may start, and pieces that fit nowhere are dimmed. Off, as in the box: think for yourself", toggle(set.assist, !isHost, () => change("assist", !set.assist), "Helpers")),
      row("Turn timer", "The autopilot plays your move when time runs out", select("turn_timer", (S.config.turn_timers || [0]).map((x) => [x, x ? `${x} s` : "Off"]))),
      row("Bot speed", "How quickly the bots play", select("bot_speed", [["slow", "Relaxed"], ["normal", "Normal"], ["fast", "Fast"]])),
    ),
  );
  const people = st.seats.filter((x) => !x.bot).length;
  const ready = n >= 1 && people >= 1 && !(v.puzzle && st.seats[0]?.bot);
  const rules = h("button", { class: "btn ghost", onclick: () => showRules() }, "📖 Rule book");
  const actions = isHost
    ? h("div", { class: "lobby-actions" }, rules, h("button", { class: "btn primary big", disabled: !ready, onclick: () => send({ type: "start" }) }, ready ? `🧩 Start · ${v.title}` : n ? "A person has to play" : "Sit down first"))
    : h("div", { class: "lobby-actions" }, rules, h("span", { class: "waiting" }, `Waiting for ${hostName} to start the game…`));
  morph(main, h("section", { class: "lobby", id: "lobby" }, hero(), h("div", { class: "lobby-grid" }, h("div", { class: "lobby-col" }, seatsPanel, settingsPanel), wayPanel), actions));
}

function hero() {
  const row = [[2, 0], [7, 1], [14, 2], [10, 3], [4, 0], [12, 1]];
  return h(
    "div",
    { class: "hero", "data-key": "hero" },
    h("div", { class: "hero-art", "aria-hidden": "true" }, row.map(([id, c], i) => h("span", { class: "hero-pc", style: { "--i": i } }, pieceSvg(S.config.pieces[id].cells, c, { cell: 16, box: 5 })))),
    h("div", { class: "hero-text" }, h("h1", {}, "Blokus"), h("p", {}, "Fit as many of your 21 pieces on the board as you can. A new piece may only touch your own at the corners.")),
  );
}
