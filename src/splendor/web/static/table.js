// The table: the opponents in the rail, the status line, the nobles, the three rows of cards and the bank in the
// middle, my place and the dock (what the current selection will do, and its buttons) on the right.

import { h, morph } from "/static/shared/dom.js";
import {
  backAction,
  backMoves,
  canPickGem,
  cardMoves,
  clearGems,
  gemAction,
  nobleMoves,
  pickGem,
  selectCard,
  submit,
} from "./actions.js";
import { avatar, panelEl } from "./board.js";
import { backEl, cardEl, nobleEl, zoomNoble } from "./cards.js";
import { chip, gem, gemName } from "./sprite.js";
import { sfx } from "./sound.js";
import { $, cap, hooks, legalActions, payment, plural, S, send, seatName } from "./state.js";

export { avatar };

export function renderTable(st) {
  renderRail(st);
  renderStatus(st);
  renderStage(st);
  renderMine(st);
  renderDock(st);
}

// ------------------------------------------------------------------ the rail: everyone but me
function renderRail(st) {
  const box = $("#rail");
  if (!box) return;
  const you = st.you.seat;
  const others = st.seats.map((_, i) => i).filter((i) => i !== you);
  const watching = st.spectators.filter((x) => x.connected);
  morph(box, [others.map((i) => h("div", { class: "rail-item", "data-key": `r${i}` }, panelEl(st, i))), watching.length ? h("div", { class: "watching", "data-key": "watch" }, `👀 ${watching.map((x) => x.name).join(", ")}`) : null]);
}

function renderMine(st) {
  const box = $("#mine");
  if (!box) return;
  const you = st.you.seat;
  // a spectator looks at the player on turn
  const seat = you ?? st.game.current ?? 0;
  morph(box, [panelEl(st, seat, { big: true })]);
}

// ------------------------------------------------------------------ the status line
export function statusText(st) {
  const g = st.game;
  const who = (seat) => st.seats[seat];
  if (g.phase === "over") return "Game over";
  const cur = who(g.current);
  if (g.me?.my_turn) {
    if (g.phase === "return") return `Too many tokens: give back ${g.excess}`;
    if (g.phase === "noble") return "Several nobles want to visit you: choose one";
    return g.final ? "Your turn · the last round" : "Your turn";
  }
  if (g.phase === "return") return `${cur.name} gives tokens back…`;
  if (g.phase === "noble") return `${cur.name} chooses a noble…`;
  return `${cur.name}${cur.bot ? " is thinking…" : "'s turn"}`;
}

function renderStatus(st) {
  const el = $("#status");
  const g = st.game;
  if (!el || !g) return;
  const turn = g.phase !== "over" ? g.current : null;
  morph(el, [
    h("span", { class: `st-dot${turn == null ? " none" : ` s${turn}`}` }),
    h("span", { class: "st-text" }, statusText(st)),
    g.final && g.phase !== "over" ? h("span", { class: "final-tag", "data-key": "final", title: "Somebody has 15 points: everyone finishes the round" }, "🏁 Last round") : null,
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

// ------------------------------------------------------------------ nobles, the three rows and the bank
function renderStage(st) {
  const g = st.game;
  const box = $("#stagebody");
  if (!box) return;
  const play = g.me?.my_turn && g.phase === "play";
  const legal = legalActions(st);
  const nm = g.me?.my_turn && g.phase === "noble" ? nobleMoves(st) : [];

  const nobles = h(
    "div",
    { class: "nobles", "data-key": "nobles" },
    g.nobles.map((id) => {
      const mv = nm.find((a) => a.noble === id);
      const el = nobleEl(id, { cls: mv ? "can" : "" });
      el.onclick = mv ? () => (sfx.select(), submit(mv)) : () => zoomNoble(id);
      return el;
    }),
  );

  const rows = [2, 1, 0].map((lv) => {
    const level = lv + 1;
    const deckN = g.decks[lv];
    const deckLegal = play && legal.some((a) => a.type === "reserve" && a.from === "deck" && a.level === level);
    const deckSel = S.ui.sel?.kind === "deck" && S.ui.sel.level === level;
    const deck = h(
      "div",
      { class: `deck${deckN ? "" : " empty"}${deckLegal ? " can" : ""}${deckSel ? " sel" : ""}`, "data-key": `deck${level}`, "data-slot": `deck:${level}`, title: `Level ${level} deck: ${plural(deckN, "card")}${deckLegal ? ". Click to reserve the top card blind" : ""}`, onclick: deckLegal ? () => selectCard({ kind: "deck", level }) : null },
      deckN ? backEl(level, "") : h("div", { class: "card ghost" }),
      h("span", { class: "deck-n" }, deckN),
    );
    const slots = g.market[lv].map((card, slot) => {
      if (card == null) return h("div", { class: "mslot", "data-key": `s${level}${slot}` }, h("div", { class: "card ghost" }));
      const buy = play && legal.some((a) => a.type === "buy" && a.from === "market" && a.level === level && a.slot === slot);
      const res = play && legal.some((a) => a.type === "reserve" && a.from === "market" && a.level === level && a.slot === slot);
      const sel = S.ui.sel?.kind === "market" && S.ui.sel.level === level && S.ui.sel.slot === slot;
      const cls = `${buy ? "can-buy" : ""}${sel ? " sel" : ""}`.trim();
      const clickable = buy || res;
      return h("div", { class: `mslot${clickable ? " can" : ""}`, "data-key": `s${level}${slot}`, onclick: clickable ? () => selectCard({ kind: "market", level, slot }) : null }, cardEl(card, { cls }));
    });
    return h("div", { class: `mrow l${level}`, "data-key": `row${level}` }, deck, slots);
  });

  const bank = h(
    "div",
    { class: "bank", "data-key": "bank" },
    [0, 1, 2, 3, 4, 5].map((c) => bankPile(st, c, play)),
  );
  morph(box, [nobles, h("div", { class: "market", "data-key": "market" }, rows), bank]);
}

function bankPile(st, c, play) {
  const g = st.game;
  const n = g.bank[c];
  const gems = c < 5;
  const can = play && gems && n > 0 && canPickGem(st, c);
  const picked = gems ? S.ui.gems.filter((x) => x === c).length : 0;
  const chips = [];
  for (let i = 0; i < Math.min(n, 7); i++) chips.push(h("span", { class: "bchip", style: { "--i": i } }, chip(c)));
  return h(
    "div",
    { class: `bpile${n ? "" : " zero"}${can ? " can" : ""}${picked ? " picked" : ""}${gems ? "" : " gold"}`, "data-key": `bk${c}`, "data-slot": `bank:${c}`, title: `${cap(gemName(c))}: ${n} left${gems ? "" : ". Reserving a card gives you one"}`, onclick: can ? () => pickGem(st, c) : null },
    h("div", { class: "bstack" }, chips),
    h("b", { class: "bn" }, n),
    picked ? h("i", { class: "bpick" }, `+${picked}`) : null,
  );
}

// ------------------------------------------------------------------ the dock: what happens next, and the buttons
function payLine(pay) {
  const bits = [];
  for (let c = 0; c < 6; c++) if (pay[c]) bits.push(h("span", { class: "pay" }, h("span", { class: "pay-n" }, pay[c]), chip(c, "tk mini-tk")));
  return bits.length ? bits : [h("span", { class: "pay free" }, "nothing: your bonuses cover it")];
}

function hintText(st) {
  const g = st.game;
  if (g.phase === "over") return "";
  if (st.you.seat == null) return "You are watching this game.";
  if (!g.me?.my_turn) return g.phase === "play" ? "Wait for your turn." : "";
  if (g.phase === "return") return "Click your tokens (in your place, on the right) to choose what to give back.";
  if (g.phase === "noble") return "Click the noble you want.";
  return "Click gems in the bank (three different, or two of one colour), or click a card to buy or reserve it.";
}

export function renderDock(st) {
  const box = $("#dock");
  const g = st.game;
  if (!box || !g) return;
  const btn = (key, label, title, onclick, cls = "", disabled = false) => h("button", { class: `btn small ${cls}`, "data-key": key, title, disabled, onclick }, label);
  const isHost = st.host === S.me;
  if (g.phase === "over") {
    morph(box, [
      h("div", { class: "dock-row", "data-key": "over" }, btn("results", "🏆 Show results", "Open the results again", () => ((S.ui.summaryHidden = false), hooks.renderOverlay(true)), "primary"), isHost ? btn("again", "Play again", "Start a new game with the same seats", () => send({ type: "play_again" })) : null, isHost ? btn("lobby", "Back to lobby", "Go back to the lobby to change the seats", () => send({ type: "to_lobby" })) : null),
      h("p", { class: "hint", "data-key": "hint" }, isHost ? "" : "The host can start the next game."),
    ]);
    return;
  }
  const rows = [];
  const mine = g.me?.my_turn;
  if (mine && g.phase === "play") {
    const sel = S.ui.sel;
    const gems = S.ui.gems;
    if (sel) {
      const mv = cardMoves(st, sel);
      const you = g.players[st.you.seat];
      let card = null;
      if (sel.kind === "market") card = g.market[sel.level - 1][sel.slot];
      else if (sel.kind === "reserve") card = you.reserved[sel.index]?.card;
      const info = [];
      if (card != null) {
        const spec = S.config.cards[card];
        const p = payment(card, you);
        info.push(h("div", { class: "dock-card", "data-key": "dc" }, cardEl(card, { cls: "tiny" }), h("div", { class: "dock-cost" }, h("b", {}, `Level ${spec.level} · ${cap(gemName(spec.bonus))}${spec.points ? ` · ${plural(spec.points, "point")}` : ""}`), p.ok ? h("div", { class: "payrow" }, "You pay ", payLine(p.pay)) : h("div", { class: "payrow no" }, "You cannot pay for it yet"))));
      } else info.push(h("div", { class: "dock-cost", "data-key": "dc" }, h("b", {}, `Level ${sel.level} deck`), h("div", { class: "payrow" }, "The top card, unseen, goes to your hand.")));
      rows.push(...info);
      rows.push(h("div", { class: "dock-row", "data-key": "cardbtns" }, sel.kind !== "deck" ? btn("buy", "Buy", "Buy this card", () => submit(mv.buy), "primary", !mv.buy) : null, sel.kind !== "reserve" ? btn("reserve", "Reserve", "Put it in your hand and take a gold", () => submit(mv.reserve), "", !mv.reserve) : null, btn("cancel", "✕", "Esc", () => selectCard(sel))));
    } else if (gems.length) {
      const action = gemAction(st);
      rows.push(h("div", { class: "dock-row picks", "data-key": "picks" }, "Take ", gems.map((c) => chip(c, "tk mini-tk")), action ? null : h("span", { class: "more" }, " … pick more")));
      rows.push(h("div", { class: "dock-row", "data-key": "gembtns" }, btn("take", "Take gems", "Enter", () => submit(action), "primary", !action), btn("clear", "✕", "Esc", () => clearGems())));
    }
  } else if (mine && g.phase === "return") {
    const action = backAction(st);
    const left = g.excess - S.ui.back.reduce((a, b) => a + b, 0);
    rows.push(h("div", { class: "dock-row picks", "data-key": "picks" }, left > 0 ? `Give back ${left} more: ` : "Give back: ", S.ui.back.flatMap((n, c) => Array.from({ length: n }, () => chip(c, "tk mini-tk")))));
    rows.push(h("div", { class: "dock-row", "data-key": "backbtns" }, btn("give", "Give back", "Enter", () => submit(action), "primary", !action), btn("reset", "Reset", "Esc", () => ((S.ui.back = [0, 0, 0, 0, 0, 0]), hooks.render()), "", S.ui.back.every((n) => !n))));
  }
  rows.push(h("p", { class: "hint", "data-key": "hint" }, hintText(st)));
  rows.push(h("p", { class: "round", "data-key": "round" }, `Round ${g.round} · first to ${S.config.win_points} points${g.final ? ", this is the last round" : ""}`));
  morph(box, rows);
}

export function ensureTableLayout(main) {
  main.replaceChildren(
    h(
      "div",
      { class: "table", id: "table" },
      h("aside", { class: "rail", id: "rail" }),
      h("section", { class: "stage" }, h("div", { class: "stage-status", id: "status" }), h("div", { class: "stage-wrap" }, h("div", { class: "stage-body", id: "stagebody" }))),
      h("section", { class: "mine-col" }, h("div", { class: "mine", id: "mine" }), h("div", { class: "dock", id: "dock" })),
    ),
  );
}

export { seatName };
