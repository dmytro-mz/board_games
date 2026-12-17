// The table: opponents in the rail, the status line and the factories in the middle, my board and the dock on the right.

import { h, morph } from "/static/shared/dom.js";
import { boardEl } from "./board.js";
import { renderOffer } from "./offer.js";
import { sfx } from "./sound.js";
import { $, hooks, plural, S, send, seatName, viewSeat } from "./state.js";

export function avatar(seat, online, bot, i = 0) {
  const label = bot ? "🤖" : (seat.name || "?").trim().charAt(0).toUpperCase();
  return h("span", { class: `avatar s${i} ${bot ? "" : online ? "online" : "offline"}` }, label);
}

export function renderTable(st) {
  renderRail(st);
  renderStatus(st);
  renderOffer(st);
  renderMine(st);
  renderDock(st);
}

function lookAt(seat) {
  S.ui.view = seat;
  S.ui.sel = null;
  sfx.select();
  hooks.render();
}

// ------------------------------------------------------------------ the rail: everyone but the board shown large
function renderRail(st) {
  const box = $("#rail");
  if (!box) return;
  const v = viewSeat(st);
  const boards = st.seats.map((_, i) => i).filter((i) => i !== v);
  const watching = st.spectators.filter((x) => x.connected);
  morph(box, [
    boards.map((i) => h("div", { class: "rail-item", "data-key": `r${i}`, title: `Look at ${seatName(st, i)}'s board`, onclick: () => lookAt(i) }, boardEl(st, i))),
    watching.length ? h("div", { class: "watching", "data-key": "watch" }, `👀 ${watching.map((x) => x.name).join(", ")}`) : null,
  ]);
}

function renderMine(st) {
  const box = $("#mine");
  if (!box) return;
  const v = viewSeat(st);
  morph(box, [boardEl(st, v, { big: true })]);
}

// ------------------------------------------------------------------ the status line above the factories
export function statusText(st) {
  const g = st.game;
  const you = st.you.seat;
  if (g.phase === "over") return "Game over";
  if (g.phase === "tiling" || g.phase === "floor") return g.pending && Object.keys(g.pending).length ? waitingText(st) : "Wall-tiling: finished lines move to the wall";
  if (g.phase === "refill") return "A new round: the factories are filled again";
  if (g.phase === "bonus") return "Final bonuses";
  if (g.me?.my_turn) return S.ui.sel ? "Now choose a pattern line, or drop them on the floor" : "Your turn · take all tiles of one colour from a factory or the centre";
  const seat = st.seats[g.current];
  return `${seat?.name || "?"}${seat?.bot ? " is thinking…" : you === g.current ? "" : "'s turn"}`;
}

function waitingText(st) {
  const g = st.game;
  if (g.me?.choice) return "Your wall: choose a space for the finished line's tile";
  const names = Object.keys(g.pending).map((s) => seatName(st, Number(s)));
  return `Waiting for ${names.join(", ")} to choose a wall space`;
}

function renderStatus(st) {
  const el = $("#status");
  const g = st.game;
  if (!el || !g) return;
  const turn = g.phase === "offer" ? g.current : null;
  morph(el, [
    h("span", { class: `st-dot${turn == null ? " none" : ` s${turn}`}` }),
    h("span", { class: "st-text" }, statusText(st)),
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

// ------------------------------------------------------------------ under my board: a hint and the buttons
export function hintText(st) {
  const g = st.game;
  if (g.phase === "over") return "";
  const you = st.you.seat;
  if (you == null) return "You are watching. Click a board to look at it closely.";
  if (viewSeat(st) !== you) return "You are looking at another board.";
  if (g.me?.choice) return "Click a highlighted space on your wall.";
  if (!g.me?.my_turn) return g.phase === "offer" ? `Wait for your turn. Round ${g.round}.` : "";
  const sel = S.ui.sel;
  if (!sel) return "Click a tile: you take every tile of its colour from that factory (the rest go to the centre) or from the centre.";
  const p = g.me.legal[sel.src]?.[sel.color] || [];
  return p.length ? "Click a lit pattern line (keys 1–5), or the floor line (F). Esc puts the tiles back." : "No pattern line takes these: they will fall on the floor. Click the floor line (F).";
}

export function renderDock(st) {
  const box = $("#dock");
  const g = st.game;
  if (!box || !g) return;
  const you = st.you.seat;
  const btn = (key, label, title, onclick, cls = "") => h("button", { class: `btn small ${cls}`, "data-key": key, title, onclick }, label);
  const isHost = st.host === S.me;
  if (g.phase === "over") {
    morph(box, [
      h("div", { class: "dock-row", "data-key": "over" }, btn("results", "🏆 Show results", "Open the results again", () => ((S.ui.summaryHidden = false), hooks.renderOverlay(true)), "primary"), isHost ? btn("again", "Play again", "Start a new game with the same seats", () => send({ type: "play_again" })) : null, isHost ? btn("lobby", "Back to lobby", "Go back to the lobby to change the seats or the rules", () => send({ type: "to_lobby" })) : null),
      h("p", { class: "hint", "data-key": "hint" }, isHost ? "" : "The host can start the next game."),
    ]);
    return;
  }
  const away = you != null && viewSeat(st) !== you;
  morph(box, [
    h("div", { class: "dock-row", "data-key": "row" }, away ? btn("back", "↩ Your board", "Show your own board", () => lookAt(you), "primary") : null, S.ui.sel ? btn("cancel", "✕ Put the tiles back", "Esc", () => ((S.ui.sel = null), sfx.deselect(), hooks.render())) : null),
    h("p", { class: "hint", "data-key": "hint" }, hintText(st)),
    h("p", { class: "round", "data-key": "round" }, `Round ${g.round} · ${plural(g.bag, "tile")} in the bag, ${g.lid.reduce((a, b) => a + b, 0)} in the lid`),
  ]);
}

export function ensureTableLayout(main) {
  main.replaceChildren(
    h(
      "div",
      { class: "table", id: "table" },
      h("aside", { class: "rail", id: "rail" }),
      h("section", { class: "stage" }, h("div", { class: "stage-status", id: "status" }), h("div", { class: "offer-wrap" }, h("div", { class: "offer", id: "offer" }))),
      h("section", { class: "mine-col" }, h("div", { class: "mine", id: "mine" }), h("div", { class: "dock", id: "dock" })),
    ),
  );
}
