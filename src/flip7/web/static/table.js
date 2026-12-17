// The table: the other players' lanes on top, your own lane below them, the dock (piles, Hit / Stay, who gets an Action
// card) and the round scores. A lane is one player's line of cards: score modifiers and action cards above, Number
// cards below. Everything is drawn from `shown(st)`: the server's state at rest, the animated copy while a move plays.

import { h, morph } from "/static/shared/dom.js";
import { backEl, cardEl, cardName, isFlip3, isFreeze, typeOf } from "./cards.js";
import { sfx } from "./sound.js";
import { $, act, botInfo, hooks, S, send, shown, signed } from "./state.js";

export function avatar(seat, online, bot, idx = seat?.seat ?? 0) {
  const label = bot ? "🤖" : (seat.name || "?").trim().charAt(0).toUpperCase();
  return h("span", { class: `avatar p${idx % 8} ${bot ? "" : online ? "online" : "offline"}` }, label);
}

export const nameOf = (st, i) => st.seats[i]?.name || "?";

export function ensureTableLayout(main) {
  main.replaceChildren(
    h(
      "div",
      { class: "table", id: "table" },
      h("div", { class: "status", id: "status" }),
      h("div", { class: "board", id: "board" }, h("div", { class: "others", id: "others" }), h("div", { class: "mine", id: "mine" }), h("div", { class: "over-host", id: "overhost" })),
      h("div", { class: "dock", id: "dock" }),
    ),
  );
}

export function renderTable(st) {
  const g = shown(st);
  if (!g) return;
  layout(st, g);
  renderStatus(st, g);
  renderLanes(st, g);
  renderDock(st, g);
  renderOverHost(st, g);
}

// ------------------------------------------------------------------ sizes
// The cards of a lane are as big as the board allows: a lane is a head, a short row for the modifiers and action cards,
// and a row for up to seven Number cards (which overlap when the lane is narrow).
const GAP = 8;
const TOP_SCALE = 0.62;
const headH = () => (innerWidth < 860 ? 26 : 32);
const ROWS = 1.4 * (1 + TOP_SCALE); // the rows of a lane in card widths: the modifier row and the number row
const laneHeight = (cw) => headH() + 34 + cw * ROWS;

export function layout(st, g) {
  const board = $("#board");
  if (!board) return;
  const W = board.clientWidth;
  const H = board.clientHeight;
  const seated = st.you.seat != null;
  const n = g.n;
  const opp = seated ? n - 1 : n;
  const narrow = W < 700;
  let mineCw = 0;
  let mineH = 0;
  if (seated) {
    mineCw = Math.round(Math.max(36, Math.min(narrow ? (W - 24) / 5 : W / 9, (H * (opp > 8 ? 0.3 : 0.42) - headH() - 34) / ROWS, 112)));
    mineH = Math.round(laneHeight(mineCw));
  }
  const rows = narrow ? Math.ceil(opp / 2) : opp <= 4 ? 1 : opp <= 10 ? 2 : 3; // 11 or more opponents: three rows keep the lanes wide enough for their heads
  const cols = Math.max(1, Math.ceil(opp / rows));
  const oH = H - (seated ? mineH + GAP : 0);
  // A lane never gets smaller than one whose cards can still be read; when the rows do not fit, the other players scroll.
  const minLane = headH() + 34 + 22 * ROWS;
  const fit = (oH - GAP * (rows - 1)) / rows;
  const scroll = fit < minLane;
  const lh = scroll ? minLane : fit;
  const lw = (W - GAP * (cols - 1)) / cols;
  const oppCw = Math.round(Math.max(18, Math.min((lh - headH() - 34) / ROWS, (lw - 14) / 4.3, narrow ? 52 : 100)));
  S.lay = { W, H, cols, rows, mineCw, oppCw, mineW: W, oppW: lw };
  const t = $("#table");
  t.style.setProperty("--cw-me", `${mineCw}px`);
  t.style.setProperty("--cw-op", `${oppCw}px`);
  t.style.setProperty("--cols", String(cols));
  t.style.setProperty("--mine-h", `${mineH}px`);
  t.style.setProperty("--lane-h", `${Math.round(lh)}px`);
  $("#others")?.classList.toggle("scroll", scroll);
  t.classList.toggle("narrow", narrow);
}

// Margin between neighbouring cards so that `count` cards of width `cw` fit in `avail` pixels (they overlap if needed).
function fan(count, cw, avail) {
  if (count <= 1) return 0;
  const gap = Math.min(6, Math.max(2, cw * 0.1));
  const need = count * cw + (count - 1) * gap;
  if (need <= avail) return gap;
  return Math.min(gap, (avail - cw) / (count - 1) - cw);
}

// ------------------------------------------------------------------ the status bar
function roundChips(st, g) {
  const dealer = st.seats[g.dealer]?.name || "?";
  return [
    h("span", { class: "st-round", "data-key": "round" }, `Round ${g.round}`, h("small", {}, ` · first to ${S.config.win_score}`)),
    h("span", { class: "st-chip", "data-key": "dealer", title: `${dealer} deals this round` }, h("b", { class: "dl" }, "D"), h("span", { class: "lg" }, dealer)),
    h("span", { class: "st-chip", "data-key": "pile", title: `${g.deck} cards in the draw pile, ${g.discard} in the discard pile` }, "🂠 ", g.deck),
  ];
}

function oddsChip(st, g) {
  if (!st.settings.tracker || st.you.seat == null || g.phase === "round_over" || g.phase === "over") return null;
  const p = bustChance(g, st.you.seat);
  const cls = p >= 0.4 ? "hot" : p >= 0.2 ? "warm" : "";
  return h("span", { class: `st-chip odds ${cls}`, "data-key": "odds", title: "Chance that your next card is a duplicate of one in your line" }, `Bust ${Math.round(p * 100)}%`);
}

// The chance that the next card of the draw pile busts this player (a duplicate they cannot cancel).
export function bustChance(g, seat) {
  const pl = g.players[seat];
  if (!pl || pl.chance != null || !g.deck) return 0;
  const held = new Set(pl.numbers.map((c) => typeOf(c)));
  let bad = 0;
  held.forEach((t) => (bad += g.remaining[t] || 0));
  return bad / g.deck;
}

function statusText(st, g) {
  const name = (i) => nameOf(st, i);
  const you = st.you.seat;
  if (g.phase === "over") return `${name(g.result.winners[0])} wins the game`;
  if (g.phase === "round_over") return g.flip7 != null ? `${name(g.flip7)} flipped 7! Round ${g.round} is over` : `Round ${g.round} is over`;
  const pend = g.pending;
  if (g.phase === "assign" && pend) {
    const card = cardName(pend.card);
    return pend.seat === you ? `Choose who gets the ${card}` : `${name(pend.seat)} is choosing who gets ${card}`;
  }
  const flip = g.flips?.[g.flips.length - 1];
  if (flip) return `${name(flip.seat)} is flipping three cards`;
  if (g.turn == null) return "";
  if (g.turn === you) return "Your turn: Hit or Stay?";
  return `${name(g.turn)} is thinking…`;
}

function renderStatus(st, g) {
  const box = $("#status");
  if (!box) return;
  const mine = (g.phase === "turn" || g.phase === "assign") && st.game.me?.my_turn && !S.anim;
  const text = statusText(st, g);
  morph(box, [
    h("div", { class: "st-chips", "data-key": "chips" }, roundChips(st, g), oddsChip(st, g)),
    h("span", { class: `st-text${mine ? " yours" : ""}`, "data-key": "text", title: text }, text),
    h(
      "div",
      { class: "st-tools", "data-key": "tools" },
      S.timer.endAt ? h("span", { class: "timer", "data-key": "timer" }, h("i", { id: "timerbar" })) : null,
      st.settings.tracker ? h("button", { class: `btn small${S.ui.tracker ? " primary" : ""}`, "data-key": "trk", title: "The cards left in the draw pile", onclick: () => ((S.ui.tracker = !S.ui.tracker), hooks.render()) }, "🔎", h("span", { class: "lg" }, " Cards left")) : null,
    ),
  ]);
}

export function tickTimer() {
  const bar = $("#timerbar");
  if (!bar || !S.timer.endAt) return;
  const left = Math.max(0, S.timer.endAt - performance.now()) / 1000;
  const total = S.timer.total || 1;
  bar.style.transform = `scaleX(${Math.min(1, left / total)})`;
  bar.classList.toggle("low", left < 6);
}

// ------------------------------------------------------------------ the lanes
const STATUS = { active: "", stay: "stayed", bust: "bust", frozen: "frozen" };

function laneCards(g, i, cw, avail) {
  const pl = g.players[i];
  const top = [];
  if (pl.chance != null) top.push(cardEl(pl.chance, { cls: "small" }));
  if (pl.freeze != null) top.push(cardEl(pl.freeze, { cls: "small" }));
  for (const c of pl.mods) top.push(cardEl(c, { cls: "small" }));
  const nums = pl.numbers.map((c) => cardEl(c));
  if (pl.bust != null) nums.push(cardEl(pl.bust, { cls: "dup" }));
  const mt = fan(top.length, cw * TOP_SCALE, avail);
  const mn = fan(nums.length, cw, avail);
  top.forEach((el, k) => (el.style.marginLeft = k ? `${mt}px` : "0"));
  nums.forEach((el, k) => (el.style.marginLeft = k ? `${mn}px` : "0"));
  return [h("div", { class: "line-top", "data-key": "top" }, top), h("div", { class: "line-nums", "data-key": "nums" }, nums)];
}

function laneEl(st, g, i, mine) {
  const seat = st.seats[i];
  const pl = g.players[i];
  const bot = seat.bot ? botInfo(seat.bot) : null;
  const lay = S.lay || { mineCw: 60, oppCw: 40, mineW: 600, oppW: 300 };
  const cw = mine ? lay.mineCw : lay.oppCw;
  const avail = (mine ? lay.mineW : lay.oppW) - 18;
  const acting = (g.phase === "turn" || g.phase === "assign") && g.turn === i;
  const pend = g.pending;
  const many = pend?.targets?.length > 7; // a big table: the lanes are small, so the "Give" button is short
  const canGive = !S.anim && g.phase === "assign" && pend && pend.seat === st.you.seat && pend.targets.includes(i) && !S.ui.pending;
  const sub = bot ? bot.label : seat.autoplay ? "autopilot" : seat.connected ? (mine ? "you" : "online") : "offline";
  const stamp = pl.status === "bust" ? "BUST" : pl.status === "frozen" ? "FROZEN" : g.flip7 === i && (g.phase === "round_over" || g.phase === "over") ? "FLIP 7!" : "";
  const flipping = g.flips?.some((f) => f.seat === i);
  const label = pl.status === "bust" ? "0" : pl.points;
  const badge = pl.status === "stay" ? "stayed" : pl.status === "frozen" ? "frozen" : pl.status === "bust" ? "bust" : flipping ? "flipping 3" : "";
  const el = h(
    "div",
    {
      class: `lane p${i % 8}${mine ? " me" : ""}${acting ? " turn" : ""}${pl.status !== "active" ? ` out ${pl.status}` : ""}${canGive ? " target" : ""}`,
      "data-seat": i,
      "data-key": `lane${i}`,
      onclick: canGive ? () => act({ type: "assign", target: i }) : null,
    },
    h(
      "div",
      { class: "lane-head" },
      h("span", { class: "who" }, avatar(seat, seat.connected, !!seat.bot, i), g.dealer === i ? h("span", { class: "dealer", title: "Dealer" }, "D") : null, h("span", { class: "nm" }, h("b", {}, seat.name), h("small", {}, sub))),
      h("span", { class: "pts-box" }, badge ? h("span", { class: `badge ${pl.status}` }, badge) : null, h("span", { class: `pts${pl.status === "bust" ? " bust" : ""}`, title: "Points in this line" }, label), h("span", { class: "total", title: "Total score" }, g.totals[i])),
    ),
    h("div", { class: "line" }, ...laneCards(g, i, cw, avail)),
    !S.anim && g.phase === "assign" && pend?.seat === i ? h("div", { class: "holding", "data-key": "holding", title: `Holding ${cardName(pend.card)}` }, cardEl(pend.card, { cls: "small" })) : null,
    stamp ? h("div", { class: `stamp ${pl.status === "frozen" ? "ice" : pl.status === "bust" ? "bad" : "gold"}`, "data-key": "stamp" }, stamp) : null,
    canGive ? h("div", { class: `give${many && i !== st.you.seat ? " short" : ""}`, "data-key": "give" }, many && i !== st.you.seat ? "Give" : `Give ${cardName(pend.card)} to ${i === st.you.seat ? "yourself" : seat.name}`) : null,
  );
  return el;
}

function renderLanes(st, g) {
  const you = st.you.seat;
  const others = $("#others");
  const mine = $("#mine");
  if (!others || !mine) return;
  const order = [];
  for (let k = 1; k <= g.n; k++) {
    const i = ((you ?? -1) + k + g.n) % g.n;
    if (you == null || i !== you) order.push(i);
  }
  if (you == null) order.sort((a, b) => a - b);
  morph(others, order.map((i) => laneEl(st, g, i, false)));
  morph(mine, you != null ? [laneEl(st, g, you, true)] : []);
  if (others.classList.contains("scroll") && !S.anim) others.querySelector(".lane.turn")?.scrollIntoView({ block: "nearest" }); // keep the player whose turn it is in sight
  mine.classList.toggle("none", you == null);
}

// ------------------------------------------------------------------ the dock
function piles(g) {
  return h(
    "div",
    { class: "piles", "data-key": "piles" },
    h("div", { class: "pile", id: "pile-deck", title: `${g.deck} cards in the draw pile` }, backEl(), h("b", {}, g.deck), h("small", {}, "draw")),
    h("div", { class: "pile dim", id: "pile-discard", title: `${g.discard} cards in the discard pile` }, backEl(), h("b", {}, g.discard), h("small", {}, "discard")),
  );
}

function renderDock(st, g) {
  const dock = $("#dock");
  if (!dock) return;
  const you = st.you.seat;
  const me = st.game.me;
  const pend = g.pending;
  let mid;
  if (S.anim || you == null && g.phase !== "round_over") {
    mid = h("p", { class: "hint", "data-key": "hint" }, you == null ? "You are watching this game" : "");
  } else if (g.phase === "turn" && me?.my_turn && !S.ui.pending) {
    const line = g.players[you];
    mid = h(
      "div",
      { class: "choices", "data-key": "hs" },
      h("button", { class: "btn primary big hit", "data-key": "hit", onclick: () => (sfx.select(), act({ type: "hit" })) }, "Hit"),
      h("button", { class: "btn big stay", "data-key": "stay", disabled: !me.legal.some((a) => a.type === "stay"), title: me.legal.some((a) => a.type === "stay") ? "" : "You need a card in front of you to stay", onclick: () => (sfx.select(), act({ type: "stay" })) }, `Stay`, h("span", { class: "worth" }, `${line.points} pts`)),
    );
  } else if (g.phase === "assign" && pend && pend.seat === you && me?.my_turn) {
    mid = h(
      "div",
      { class: "assign", "data-key": "as" },
      h("div", { class: "assign-card" }, cardEl(pend.card, { cls: "small" }), h("span", {}, isFreeze(pend.card) ? "Freeze: they bank their points and are out" : isFlip3(pend.card) ? "Flip Three: they must take three cards" : "Second Chance: it must go to another player")),
      // Up to seven targets are buttons here; at a bigger table the dock would not hold them, so the lanes themselves are the buttons.
      pend.targets.length > 7
        ? h("div", { class: "hint", "data-key": "pick" }, "Tap the player who gets it")
        : h("div", { class: "targets" }, pend.targets.map((t) => h("button", { class: `btn small tg p${t % 8}`, "data-key": `tg${t}`, onclick: () => (sfx.select(), act({ type: "assign", target: t })) }, t === you ? "Myself" : nameOf(st, t)))),
    );
  } else if (g.phase === "round_over") {
    mid = h("p", { class: "hint", "data-key": "hint" }, "Scores are in. The next round is dealt in a moment.");
  } else if (g.phase === "over") {
    mid = h("p", { class: "hint", "data-key": "hint" }, "The game is over.");
  } else {
    const who = g.phase === "assign" && pend ? nameOf(st, pend.seat) : g.turn != null ? nameOf(st, g.turn) : "";
    mid = h("p", { class: "hint", "data-key": "hint" }, g.turn === you || (pend && pend.seat === you) ? "…" : who ? `Waiting for ${who}` : "");
  }
  morph(dock, [piles(g), h("div", { class: "dock-mid", "data-key": "mid" }, mid)]);
}

// ------------------------------------------------------------------ the scores of a round and the cards left
function renderOverHost(st, g) {
  const host = $("#overhost");
  if (!host) return;
  const showRound = !S.anim && (g.phase === "round_over" || g.phase === "over");
  const panels = [];
  if (showRound) panels.push(roundPanel(st, g));
  if (S.ui.tracker && st.settings.tracker && !showRound) panels.push(trackerPanel(st, g));
  morph(host, panels);
}

function roundPanel(st, g) {
  const last = g.history[g.history.length - 1];
  const isHost = st.host === S.me;
  const order = [...last.rows].sort((a, b) => g.totals[b.seat] - g.totals[a.seat]);
  const why = last.reason === "flip7" ? `${nameOf(st, g.flip7)} flipped 7!` : last.reason === "exhausted" ? "No cards were left" : "Everybody has stayed or busted";
  const result = (r) => (r.status === "bust" ? ["BUST", "no"] : r.flip7 ? ["FLIP 7", "ok"] : r.status === "frozen" ? ["frozen", ""] : r.status === "stay" ? ["stayed", ""] : ["", ""]);
  return h(
    "div",
    { class: "panel-round", "data-key": "round" },
    h("h4", {}, `Round ${g.round} scores`, h("small", {}, why)),
    h(
      "table",
      { class: "rr" },
      h("thead", {}, h("tr", {}, h("th", {}, "Player"), h("th", {}, ""), h("th", {}, "Round"), h("th", {}, "Total"))),
      h(
        "tbody",
        {},
        order.map((r) => {
          const [txt, cls] = result(r);
          return h("tr", {}, h("td", {}, h("span", { class: "nm2" }, avatar(st.seats[r.seat], true, !!st.seats[r.seat].bot, r.seat), st.seats[r.seat].name)), h("td", { class: cls }, txt), h("td", { class: `pts ${r.points > 0 ? "up" : "down"}` }, r.status === "bust" ? "0" : signed(r.points)), h("td", { class: "tot" }, g.totals[r.seat]));
        }),
      ),
    ),
    g.phase === "round_over"
      ? h("div", { class: "row" }, h("span", {}, g.totals.some((t) => t >= S.config.win_score) ? "A tie at the top: one more round" : "Next round in a moment"), isHost ? h("button", { class: "btn small primary", onclick: () => send({ type: "next" }) }, "Deal now") : null)
      : null,
    g.phase === "round_over" && g.next_in != null ? h("div", { class: "next-bar" }, h("i", { style: { "--dur": `${g.next_in}s` }, "data-key": `bar${g.round}` })) : null,
  );
}

function trackerPanel(st, g) {
  const you = st.you.seat;
  const held = new Set(you != null ? g.players[you].numbers.map((c) => typeOf(c)) : []);
  const counts = S.config.counts;
  const cell = (t, label, cls = "") => {
    const left = g.remaining[t] || 0;
    return h("span", { class: `cell ${cls}${left === 0 ? " gone" : ""}${held.has(t) ? " held" : ""}`, title: `${S.config.labels[t]}: ${left} of ${counts[t]} left` }, label, h("small", {}, left));
  };
  const nums = [];
  for (let v = 0; v < 13; v++) nums.push(cell(v, v, `n${v}`));
  const mods = [];
  for (let t = 13; t < 19; t++) mods.push(cell(t, S.config.labels[t], "mod"));
  const acts = [];
  const short = { 19: "Freeze", 20: "Flip 3", 21: "2nd chance" };
  for (let t = 19; t < 22; t++) acts.push(cell(t, short[t], "act"));
  const p = you != null ? bustChance(g, you) : null;
  return h(
    "div",
    { class: "tracker", "data-key": "tracker" },
    h("h5", {}, `Cards left in the pile: ${g.deck}`),
    h("div", { class: "trow" }, nums),
    h("div", { class: "trow" }, mods),
    h("div", { class: "trow" }, acts),
    p != null ? h("div", { class: "tnote" }, `Your next card busts you ${Math.round(p * 100)}% of the time${g.players[you].chance != null ? " (but you hold a Second Chance)" : ""}.`) : null,
    h("div", { class: "tnote muted" }, "Outlined: numbers in your line."),
  );
}

