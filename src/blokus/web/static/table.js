// The table: the players on the left, the status line and the board in the middle, the tray of pieces on the right.

import { h, morph } from "/static/shared/dom.js";
import { boardWrap, canChoose, choosePiece, confirmPlace, deselect, flip, getZoom, ghostState, renderBoard, resetZoom, rotate, zoomBy } from "./board.js";
import { pieceSvg, piece } from "./pieces.js";
import { sfx } from "./sound.js";
import { $, act, botInfo, colorName, hooks, plural, S, send, variantOf } from "./state.js";

export function avatar(seat, online, bot, color = null) {
  const label = bot ? "🤖" : (seat.name || "?").trim().charAt(0).toUpperCase();
  const c = color ?? seat.colors?.[0] ?? 0;
  return h("span", { class: `avatar c${c} ${bot ? "" : online ? "online" : "offline"}` }, label);
}

const minus = (n) => (n < 0 ? `−${-n}` : n > 0 ? `+${n}` : "0");

export function renderTable(st) {
  renderPlayers(st);
  renderStage(st);
  renderBoard(st);
  renderTray();
  renderDock();
}

// ------------------------------------------------------------------ the players
function colorRow(st, g, c, shared = false) {
  const sc = g.scores[c];
  const over = g.phase === "over";
  const on = !over && g.current === c;
  const total = v().pieces.length;
  const state = g.out[c] ? (sc.done ? "done" : "blocked") : on ? "on turn" : "";
  return h(
    "button",
    { class: `crow c${c}${on ? " on" : ""}${S.ui.tray === c ? " viewing" : ""}${g.out[c] ? " out" : ""}`, "data-key": `cr${c}`, title: `Show ${colorName(c)}'s pieces`, onclick: () => viewColor(c) },
    h("i", { class: "cdot" }),
    h("span", { class: "cname" }, colorName(c), shared ? h("small", {}, " shared") : null),
    h("span", { class: "cmeta" }, `${total - sc.pieces}/${total}`, h("small", {}, " pieces")),
    h("span", { class: "cleft", title: "Squares still in the box" }, sc.left, h("small", {}, " ▪")),
    state ? h("span", { class: `cstate ${state.replace(" ", "-")}` }, state) : null,
  );
}

const v = () => variantOf(S.state);

function seatCard(st, g, i, groupTotal = null) {
  const seat = st.seats[i];
  const bot = seat.bot ? botInfo(seat.bot) : null;
  const sub = bot ? `${bot.label} ${"★".repeat(bot.stars)}` : seat.autoplay ? "autopilot" : seat.connected ? (i === st.you.seat ? "you" : "online") : "offline";
  const over = g.phase === "over";
  const active = !over && g.controller === i;
  const total = seat.colors.reduce((a, c) => a + g.scores[c].total, 0);
  const win = over && g.result && !g.result.puzzle && g.result.winners.some((gi) => v().groups[gi].includes(i));
  return h(
    "div",
    { class: `pcard c${seat.colors[0] ?? 0}${active ? " active" : ""}${win ? " winner" : ""}`, "data-key": `p${i}`, "data-seat": i },
    h(
      "div",
      { class: "p-top" },
      avatar(seat, seat.connected, !!seat.bot),
      h("div", { class: "p-id" }, h("b", {}, seat.name), h("small", {}, sub, seat.member === st.host ? " · host" : "", active ? " · on turn" : "")),
      groupTotal == null ? h("div", { class: "p-score", title: "Points so far (squares left, minus)" }, win ? "👑 " : "", minus(total)) : null,
    ),
    h("div", { class: "crows" }, seat.colors.map((c) => colorRow(st, g, c))),
  );
}

function renderPlayers(st) {
  const box = $("#players");
  const g = st.game;
  if (!box || !g) return;
  const vr = v();
  const cards = [];
  if (vr.puzzle) {
    const placed = g.placed.reduce((a, l) => a + l.length, 0);
    const all = vr.pieces.length * 4;
    cards.push(
      h(
        "div",
        { class: "pcard puzzle", "data-key": "puzzle" },
        h("div", { class: "p-top" }, avatar(st.seats[0], st.seats[0].connected, false, 0), h("div", { class: "p-id" }, h("b", {}, vr.title), h("small", {}, "Brainteaser")), h("div", { class: "p-score" }, placed, h("small", {}, `/${all}`))),
        h("div", { class: "meter" }, h("i", { style: { width: `${(placed / all) * 100}%` } })),
        h("div", { class: "crows" }, [0, 1, 2, 3].map((c) => colorRow(st, g, c))),
      ),
    );
  } else if (vr.groups.some((gr) => gr.length > 1)) {
    vr.groups.forEach((seats, gi) => {
      const tot = g.groups[gi].total;
      const win = g.phase === "over" && g.result?.winners.includes(gi);
      cards.push(
        h(
          "div",
          { class: `team${win ? " winner" : ""}`, "data-key": `team${gi}` },
          h("div", { class: "team-head" }, h("b", {}, `Team ${gi + 1}`), h("span", { class: "team-score" }, win ? "👑 " : "", minus(tot))),
          seats.map((i) => seatCard(st, g, i, tot)),
        ),
      );
    });
  } else {
    st.seats.forEach((_, i) => cards.push(seatCard(st, g, i)));
    if (vr.shared >= 0) {
      const next = g.controller != null && g.current === vr.shared ? st.seats[g.controller]?.name : null;
      cards.push(
        h(
          "div",
          { class: "pcard shared", "data-key": "shared" },
          h("div", { class: "p-top" }, h("span", { class: `avatar c${vr.shared}` }, "★"), h("div", { class: "p-id" }, h("b", {}, "Shared colour"), h("small", {}, "played in turn, not scored"))),
          h("div", { class: "crows" }, colorRow(st, g, vr.shared, true)),
          next ? h("small", { class: "shared-next" }, `${next} plays it now`) : null,
        ),
      );
    }
  }
  const watching = st.spectators.filter((x) => x.connected);
  morph(box, [cards, watching.length ? h("div", { class: "pl-sub watching" }, `👀 Watching: ${watching.map((x) => x.name).join(", ")}`) : null]);
}

function viewColor(c) {
  S.ui.tray = c;
  S.ui.sel = null;
  S.ui.shape = null;
  S.ui.pos = null;
  sfx.select();
  hooks.render();
}

// ------------------------------------------------------------------ the status line above the board
export function statusText(st) {
  const g = st.game;
  const vr = v();
  if (g.phase === "over") return g.result?.puzzle ? (g.result.solved ? "Solved!" : "Stuck: no piece fits any more") : "Game over";
  if (vr.puzzle) return `${g.placed.reduce((a, l) => a + l.length, 0)} of ${vr.pieces.length * 4} pieces placed`;
  const seat = st.seats[g.controller];
  const color = colorName(g.current);
  if (g.me?.my_turn) return `Your turn · play ${color}`;
  const who = seat?.name || "?";
  const think = seat?.bot ? " is thinking…" : "";
  return `${who}${think || "'s turn"} · ${color}`;
}

function renderStage(st) {
  const stage = $("#stage-status");
  const g = st.game;
  if (!stage || !g) return;
  const color = g.phase === "playing" ? (g.me?.my_turn && !v().puzzle ? g.me.color : g.current) : null;
  morph(stage, [
    h("span", { class: `st-dot${color == null ? " none" : ` c${color}`}` }),
    h("span", { class: "st-text" }, statusText(st)),
    h("span", { class: "st-sub" }, v().puzzle ? v().blurb : ""),
    h(
      "span",
      { class: "zoombar", "data-key": "zoom" },
      h("button", { class: "btn small", title: "Zoom out (−)", onclick: () => zoomBy(1 / 1.4) }, "−"),
      h("button", { class: "btn small", id: "zoom-label", title: "Show the whole board (0)", onclick: () => resetZoom() }, `${Math.round(getZoom() * 100)}%`),
      h("button", { class: "btn small", title: "Zoom in (+). Ctrl + wheel or a pinch also zoom; drag to move the view", onclick: () => zoomBy(1.4) }, "+"),
    ),
    S.timer.endAt ? h("span", { class: "timer", "data-key": "timer" }, h("i", { id: "timerbar" })) : null,
  ]);
}

export function tickTimer() {
  const bar = $("#timerbar");
  if (!bar || !S.timer.endAt) return;
  const left = Math.max(0, S.timer.endAt - performance.now()) / 1000;
  const total = S.timer.total || 1;
  bar.style.width = `${Math.min(100, (left / total) * 100)}%`;
  bar.classList.toggle("low", left < 8);
}

// ------------------------------------------------------------------ the tray of pieces
export function renderTray() {
  const box = $("#tray");
  const st = S.state;
  const g = st?.game;
  if (!box || !g) return;
  const vr = v();
  const tray = S.ui.tray ?? 0;
  const zone = g.me?.my_turn ? g.me.zones?.[String(tray)] : null;
  const live = canChoose(st) && !!zone;
  const tabs = [0, 1, 2, 3].map((c) =>
    h(
      "button",
      { class: `tab c${c}${tray === c ? " on" : ""}${g.out[c] ? " out" : ""}${g.current === c && g.phase === "playing" ? " turn" : ""}`, "data-key": `tab${c}`, onclick: () => viewColor(c), title: `${colorName(c)}: ${g.scores[c].left} squares left` },
      h("i", { class: "cdot" }),
      h("span", {}, colorName(c)),
      h("small", {}, g.scores[c].left),
    ),
  );
  const have = new Set(vr.pieces.filter((id) => !g.placed[tray].some(([p]) => p === id)));
  const playable = zone?.playable ? new Set(zone.playable) : null; // only with the table's helpers on
  const slots = vr.pieces.map((id) => {
    const p = piece(id);
    if (!have.has(id)) return h("span", { class: "slot used", "data-key": `s${id}`, title: `${p.name} is on the board` }, pieceSvg(p.cells, tray, { cell: 10, box: 5 }));
    const sel = S.ui.sel === id;
    const dim = zone && playable && !playable.has(id);
    return h(
      "button",
      { class: `slot${sel ? " sel" : ""}${dim ? " dim" : ""}${live ? " live" : ""}`, "data-key": `s${id}`, disabled: !live, title: dim ? `${p.name} (${p.size}): fits nowhere right now` : `${p.name} (${p.size} squares)`, onclick: () => choosePiece(id) },
      pieceSvg(sel && S.ui.shape ? S.ui.shape : p.cells, tray, { cell: 10, box: 5 }),
      h("small", {}, p.size),
    );
  });
  const left = g.scores[tray].left;
  morph(box.querySelector(".tray-main"), [
    h("div", { class: "tabs", "data-key": "tabs" }, tabs),
    h("div", { class: `grid c${tray}`, "data-key": "grid" }, slots),
    h("div", { class: "tray-foot", "data-key": "foot" }, `${colorName(tray)}: ${plural(have.size, "piece")} left · ${plural(left, "square")}`),
  ]);
}

// ------------------------------------------------------------------ the controls under the tray
export function hintText(st) {
  const g = st.game;
  if (g.phase === "over") return g.result?.puzzle && !g.result.solved ? "Take pieces back with Undo to try again." : "";
  if (!g.me?.my_turn) return v().puzzle ? "" : "Wait for your turn. You can look at every colour's pieces above.";
  if (!v().puzzle && S.ui.tray !== g.me.color) return `You are looking at ${colorName(S.ui.tray)}'s pieces. Click ${colorName(g.me.color)} above to play.`;
  if (S.ui.sel == null) return v().puzzle ? "Pick a colour and a piece, then put it on the board." : "Pick a piece, then put it on the board." + (st.settings.assist && g.me.zones?.[String(S.ui.tray)]?.touch ? " Dots show where your colour may grow." : "");
  const { cells, bad } = ghostState();
  if (!cells) return S.ui.touch ? "Touch the board to place the ghost, then press Place." : "Move over the board. R turns the piece, F flips it.";
  if (bad) return bad;
  return S.ui.touch ? "Looks good. Press Place." : "Click to place it. R turns, F flips, Esc puts it back.";
}

export function renderDock() {
  const box = $("#dock");
  const st = S.state;
  const g = st?.game;
  if (!box || !g) return;
  const mine = canChoose(st);
  const has = mine && S.ui.sel != null;
  const { cells, bad } = ghostState();
  const btn = (key, label, title, onclick, disabled, cls = "") => h("button", { class: `btn small ${cls}`, "data-key": key, title, disabled, onclick }, label);
  const canUndo = v().puzzle && g.me?.can_undo && !S.ui.pending;
  if (g.phase === "over") {
    // The game is finished: the way back to the results (and on to the next game) must never be lost.
    const isHost = st.host === S.me;
    morph(box, [
      h(
        "div",
        { class: "dock-over", "data-key": "over" },
        btn("results", "🏆 Show results", "Open the results again", () => ((S.ui.summaryHidden = false), hooks.renderOverlay(true)), false, "primary"),
        isHost ? btn("again", "Play again", "Start a new game with the same seats", () => send({ type: "play_again" }), false) : null,
        isHost ? btn("lobby", "Back to lobby", "Go back to the lobby to change the seats or the rules", () => send({ type: "to_lobby" }), false) : null,
        canUndo ? btn("undo", "↶ Undo", "Take the last piece back", () => act({ type: "undo" }), false) : null,
      ),
      h("p", { class: "hint", "data-key": "hint" }, hintText(st) || (isHost ? "" : "The host can start the next game.")),
    ]);
    return;
  }
  morph(box, [
    h(
      "div",
      { class: "dock-row", "data-key": "row" },
      btn("rl", "⟲", "Turn left (mouse wheel up)", () => rotate(true), !has),
      btn("rr", "⟳", "Turn right (R, mouse wheel)", () => rotate(), !has),
      btn("fl", "⇋ Flip", "Flip the piece (F)", () => flip(), !has),
      btn("ok", "✓ Place", "Put the piece on the board (Enter)", () => confirmPlace(), !has || !cells || !!bad, `primary${S.ui.touch && has ? " show" : ""}`),
      btn("no", "✕", "Put the piece back (Esc)", () => deselect(), !has),
      v().puzzle ? btn("undo", "↶ Undo", "Take the last piece back", () => act({ type: "undo" }), !canUndo) : null,
    ),
    h("p", { class: `hint${bad && cells ? " bad" : ""}`, "data-key": "hint" }, hintText(st)),
  ]);
}

export function ensureTableLayout(main) {
  main.replaceChildren(
    h(
      "div",
      { class: "table", id: "table" },
      h("aside", { class: "rail left", id: "players" }),
      h("section", { class: "stage" }, h("div", { class: "stage-status", id: "stage-status" }), boardWrap()),
      h("aside", { class: "tray", id: "tray" }, h("div", { class: "tray-main" }), h("div", { class: "dock", id: "dock" })),
    ),
  );
}
