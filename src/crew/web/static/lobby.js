// The mission lobby: the crew on the left, the logbook of missions in the middle, the chosen mission on the right.

import { h, morph } from "/static/shared/dom.js";
import { COMM_TEXT, buoy, commBadge, helmet, octopus, ring, stopwatch } from "./art.js";
import { avatar, fmtTime, plural } from "./ui.js";

const SELECT_ICON = {
  free: ["Free task selection", () => octopus(20)],
  all_one: ["All tasks to one crew member", () => h("span", { class: "sel-glyph" }, "①")],
  captain_all: ["The captain takes all tasks", () => helmet(20)],
  hardest: ["The captain takes the hardest task first", () => helmet(20)],
  skip_captain: ["The captain takes no task", () => helmet(20)],
  volunteers: ["Volunteers take the tasks", () => h("span", { class: "sel-glyph" }, "🙋")],
};

// What a mission tile shows at a glance
function badges(m, size = 18) {
  const out = [];
  if (m.comm !== "normal" || (m.timed && m.timed.comm !== "normal")) out.push(h("span", { class: "tb", title: COMM_TEXT[m.comm] }, commBadge(m.comm, size)));
  if (m.timed) out.push(h("span", { class: "tb", title: "Real-time mission" }, stopwatch(size)));
  if (SELECT_ICON[m.select]) out.push(h("span", { class: "tb", title: SELECT_ICON[m.select][0] }, SELECT_ICON[m.select][1]()));
  if (m.rule) out.push(h("span", { class: "tb rule", title: m.text }, "!"));
  return out;
}

function tile(S, m, st, pick) {
  const rec = st.lobby.logbook[String(m.number)];
  const sel = st.settings.mission === m.number;
  const next = st.lobby.next === m.number;
  return h(
    "button",
    { class: `mtile${sel ? " sel" : ""}${rec?.done ? " done" : ""}${next ? " next" : ""}`, "data-key": `m${m.number}`, "data-mission": m.number, onclick: () => pick(m.number), title: `Mission ${m.number}` },
    h("span", { class: "mnum" }, h("b", {}, m.number)),
    h("span", { class: "mring" }, m.difficulty != null ? ring(m.difficulty, 26) : h("span", { class: "mnone", title: "The mission's own rule is the task" }, "◆")),
    h("span", { class: "mbad" }, badges(m, 16)),
    rec?.done ? h("span", { class: "mcheck", title: rec.attempts != null ? `Accomplished in ${plural(rec.attempts, "attempt")}` : "Accomplished" }, "✓", rec.attempts != null ? h("small", {}, rec.attempts) : null) : null,
    next && !rec?.done ? h("span", { class: "mnext" }, "next") : null,
  );
}

export function renderLobby(S, st, main, { send, showRules }) {
  const isHost = st.host === S.me;
  const mySeat = st.you.seat;
  const n = st.seats.length;
  const set = st.settings;
  const cfg = S.config;
  const hostName = st.seats.find((x) => x.member === st.host)?.name || st.spectators.find((x) => x.member === st.host)?.name || "the host";
  const missions = cfg.missions;
  const sel = st.mission;
  const rec = st.lobby.logbook[String(sel.number)];
  const botInfo = (k) => S.bots.find((b) => b.key === k);

  // ---- the crew
  const seatRows = [];
  for (let i = 0; i < cfg.max_seats; i++) {
    const seat = st.seats[i];
    if (!seat) {
      seatRows.push(h("div", { class: "seat-empty", "data-key": `empty${i}` }, h("span", { class: `side-dot c-${cfg.colors[i]}` }), "Empty seat", mySeat == null ? h("button", { class: "btn small primary", onclick: () => send({ type: "sit" }) }, "Take it") : null));
      continue;
    }
    const bot = seat.bot ? botInfo(seat.bot) : null;
    const isMe = i === mySeat;
    seatRows.push(
      h(
        "div",
        { class: `seat-row c-${seat.color}`, "data-key": `seat${i}` },
        avatar(seat, seat.connected, !!seat.bot),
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
  const crewOk = n >= cfg.min_seats && n <= cfg.max_seats && st.seats.some((x) => !x.bot);
  const crewPanel = h(
    "section",
    { class: "panel crew-panel" },
    h("h3", {}, "The crew", h("small", {}, `${n} / ${cfg.max_seats}`)),
    h("div", { class: "seat-list" }, seatRows),
    isHost
      ? h(
          "div",
          { class: "seat-tools" },
          S.bots.map((b) => h("button", { class: "btn small bot-add", "data-key": `bot-${b.key}`, disabled: n >= cfg.max_seats, title: `${b.label}: ${b.description}`, onclick: () => send({ type: "add_bot", bot: b.key }) }, "🤖+ ", b.label, " ", h("span", { class: "stars" }, "★".repeat(b.stars)))),
          h("button", { class: "btn small", disabled: n < 2, onclick: () => send({ type: "shuffle" }), title: "Shuffle the seats" }, "🔀"),
        )
      : null,
    spectators.length ? h("p", { class: "waiting" }, "Watching: ", spectators.map((x) => x.name).join(", ")) : null,
    n < cfg.min_seats ? h("p", { class: "hint" }, `A crew has ${cfg.min_seats} to ${cfg.max_seats} members. ${isHost ? "Add bots to fill the empty seats." : "The host can add bots."}`) : null,
    h("div", { class: "seg speed" }, h("span", { class: "label" }, "Bots"), [["slow", "Relaxed"], ["normal", "Normal"], ["fast", "Fast"]].map(([v, label]) => h("button", { class: set.bot_speed === v ? "on" : "", disabled: !isHost, onclick: () => send({ type: "settings", changes: { bot_speed: v } }) }, label))),
  );

  // ---- the logbook of missions
  const pick = (num) => {
    if (!isHost) return;
    send({ type: "settings", changes: { mission: num } });
  };
  const story = missions.filter((m) => !m.epilogue);
  const epilogue = missions.filter((m) => m.epilogue);
  const done = Object.values(st.lobby.logbook).filter((r) => r.done).length;
  const logbook = h(
    "section",
    { class: "panel logbook" },
    h("h3", {}, "Logbook", h("small", {}, `${done} mission${done === 1 ? "" : "s"} accomplished`)),
    h("div", { class: "chapter" }, h("span", {}, "The search for Mu"), h("small", {}, "missions 1-32")),
    h("div", { class: "mgrid" }, story.map((m) => tile(S, m, st, pick))),
    h("div", { class: "chapter" }, h("span", {}, "Epilogue"), h("small", {}, "from 33 on, difficulty 18 and rising")),
    h("div", { class: "mgrid" }, epilogue.map((m) => tile(S, m, st, pick))),
    isHost && done > 0 ? h("div", { class: "logbook-tools" }, h("button", { class: "btn small ghost", onclick: () => confirm("Start a new, empty logbook for the crew?") && send({ type: "new_logbook" }) }, "New logbook")) : null,
  );

  // ---- the chosen mission
  const facts = [];
  if (sel.difficulty != null) facts.push(h("div", { class: "fact" }, ring(sel.difficulty, 30), h("span", {}, `Draw tasks with a total difficulty of ${sel.difficulty}.`)));
  else if (sel.fixed.length) facts.push(h("div", { class: "fact" }, h("span", { class: "sel-glyph" }, "▤"), h("span", {}, "The task cards are fixed: 0 tricks, exactly 3 tricks in a row, 2 tricks in a row, the first and the last trick.")));
  else facts.push(h("div", { class: "fact" }, h("span", { class: "mnone big" }, "◆"), h("span", {}, "No task cards: the mission's own rule is the whole task.")));
  const timedOn = sel.timed && set.timed;
  const commMode = timedOn ? sel.timed.comm : sel.comm;
  if (commMode !== "normal") facts.push(h("div", { class: "fact" }, commBadge(commMode, 28), h("span", {}, COMM_TEXT[commMode])));
  if (sel.rule || sel.select !== "round") facts.push(h("div", { class: "fact" }, h("span", { class: "fact-ic" }, sel.rule ? "❗" : SELECT_ICON[sel.select]?.[1]()), h("span", {}, sel.text)));
  if (sel.epilogue) facts.push(h("div", { class: "fact" }, buoy(16), h("span", {}, "Attempts are no longer counted, only the distress signal is noted.")));
  const clockRow = sel.timed
    ? h(
        "div",
        { class: "timed-pick" },
        h("div", { class: "label" }, stopwatch(18), " Real-time mission"),
        h("div", { class: "seg wide" }, [[true, `Beat the clock · ${fmtTime(sel.timed.seconds)}`], [false, "No time limit"]].map(([v, label]) => h("button", { class: set.timed === v ? "on" : "", disabled: !isHost, onclick: () => send({ type: "settings", changes: { timed: v } }) }, label))),
        h("p", { class: "hint" }, set.timed ? `Difficulty ${sel.timed.difficulty}; the clock starts when the first trick begins.` : `Played without a clock the printed alternative applies: ${sel.comm === "none" ? "no communication" : sel.comm === "currents" ? "currents" : sel.comm === "rapture" ? "rapture of the deep" : `difficulty ${sel.difficulty}`}${sel.number === 26 ? ", difficulty 12" : ""}.`),
      )
    : null;
  const tries = st.lobby.tries;
  const record = rec?.done
    ? h("p", { class: "record" }, `✓ Accomplished${rec.attempts != null ? ` in ${plural(rec.attempts, "attempt")}` : ""}${rec.distress ? " (with the distress signal)" : ""}${rec.wins > 1 ? ` · played ${rec.wins} times` : ""}`)
    : tries && st.lobby.next !== undefined && sel.number === st.settings.mission && tries > 0 ? h("p", { class: "record try" }, `${plural(tries, "failed attempt")} on this mission so far.`) : null;
  const startLabel = `Dive: mission ${sel.number}`;
  const detail = h(
    "section",
    { class: "panel detail" },
    h("div", { class: "detail-head" }, h("span", { class: "bignum" }, h("b", {}, sel.number)), h("div", {}, h("h2", {}, `Mission ${sel.number}`), h("small", {}, sel.epilogue ? "Epilogue" : "The search for Mu"))),
    h("div", { class: "facts" }, facts),
    clockRow,
    record,
  );
  const bar = h(
    "div",
    { class: "lobby-bar", "data-key": "bar" },
    h("span", { class: "bar-title" }, `Mission ${sel.number}`),
    isHost
      ? h("div", { class: "lobby-actions" }, h("button", { class: "btn ghost", onclick: showRules }, "📖 Rules"), h("button", { class: "btn primary big", disabled: !crewOk, onclick: () => send({ type: "start" }), title: crewOk ? "" : "Fill the crew to 3-5 members first" }, crewOk ? startLabel : n < cfg.min_seats ? "Fill the crew first" : "Sit down first"))
      : h("div", { class: "lobby-actions" }, h("button", { class: "btn ghost", onclick: showRules }, "📖 Rules"), h("span", { class: "waiting" }, `Waiting for ${hostName} to start…`)),
  );

  morph(main, h("section", { class: "lobby", id: "lobby" }, h("div", { class: "lobby-hero" }, h("h1", {}, "The Crew"), h("p", {}, "Mission Deep Sea · win the right tricks together, say almost nothing")), h("div", { class: "lobby-grid" }, h("div", { class: "lobby-side" }, crewPanel), logbook, detail), bar));
}
