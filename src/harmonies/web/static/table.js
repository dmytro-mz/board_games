// The table: the player list, the middle of the table (central board, Animal cards), the board of the player being
// looked at with their cards above it, and the dock (what to do now). Everything is patched into the page with
// `morph`; clicks only send intents, the server decides.

import { h, morph, s } from "/static/shared/dom.js";
import { boardSvg, layoutOf, miniBoard } from "./board.js";
import { cardEl } from "./cards.js";
import { PALETTE, tokenSvg } from "./pieces.js";
import { showCard } from "./rules.js";
import { sfx } from "./sound.js";
import { $, act, botInfo, card, cap, colorOf, hooks, myTurn, plural, S, send, viewSeat } from "./state.js";

const layouts = {};
export const layoutFor = (side) => (layouts[side] ||= layoutOf(S.config, side));
const heldCls = (k) => (S.hold.has(k) ? " held" : "");

export function avatar(seat, online, bot) {
  const label = bot ? "🤖" : (seat.name || "?").trim().charAt(0).toUpperCase();
  return h("span", { class: `avatar c-${seat.color} ${bot ? "" : online ? "online" : "offline"}` }, label);
}

export function renderTable(st) {
  renderPlayers(st);
  renderMarket(st);
  renderStage(st);
  renderDock();
}

// ------------------------------------------------------------------ the players
function renderPlayers(st) {
  const box = $("#players");
  const g = st.game;
  if (!box || !g) return;
  const viewing = viewSeat(st);
  const players = S.vis?.players ?? g.players;
  const current = S.vis ? S.vis.current : g.current;
  const layout = layoutFor(g.side);
  const cards = st.seats.map((seat, i) => {
    const p = players[i];
    const over = g.phase === "over" && !S.vis;
    const active = !over && current === i && g.phase !== "over";
    const bot = seat.bot ? botInfo(seat.bot) : null;
    const sub = bot ? `${bot.label} ${"★".repeat(bot.stars)}` : seat.autoplay ? "autopilot" : seat.connected ? (i === st.you.seat ? "you" : "online") : "offline";
    const winner = over && g.result?.winners.includes(i);
    const free = p.stacks.filter((x) => !x.length).length;
    return h(
      "button",
      { class: `pcard c-${seat.color}${active ? " active" : ""}${viewing === i ? " viewing" : ""}${winner ? " winner" : ""}`, "data-key": `p${i}`, "data-seat": i, onclick: () => selectView(i), title: `Show ${seat.name}'s board` },
      h("div", { class: "p-top" }, avatar(seat, seat.connected, !!seat.bot), h("div", { class: "p-id" }, h("b", {}, seat.name), h("small", {}, sub, seat.member === st.host ? " · host" : "", i === 0 && st.seats.length > 1 ? " · starts" : "")), h("div", { class: "p-score", title: "Points so far" }, winner ? "👑 " : "", h("b", { "data-score": i }, p.score))),
      h(
        "div",
        { class: "p-stats" },
        h("span", { class: "stat", title: "Empty spaces on the board" }, h("i", { class: "hexdot" }), `${free} free`),
        h("span", { class: "stat", title: "Animals settled" }, h("i", { class: "cubedot" }), p.cubes_placed),
        h("span", { class: "stat", title: "Cards above the board" }, "🃏 ", p.active.length),
        active ? h("span", { class: "turn-flag" }, "on turn") : null,
      ),
      h("div", { class: "p-map", "data-key": `m${i}` }, miniBoard({ layout, side: g.side, stacks: p.stacks, cubes: new Map(p.cubes) }, 108)),
    );
  });
  const watching = st.spectators.filter((x) => x.connected);
  morph(box, [cards, watching.length ? h("div", { class: "pl-sub watching" }, `👀 Watching: ${watching.map((x) => x.name).join(", ")}`) : null]);
}

export function selectView(seat) {
  S.ui.view = seat;
  S.ui.lit = null;
  sfx.select();
  renderTable(S.state);
}

// ------------------------------------------------------------------ the middle of the table
function pileEl(g, i, live) {
  const tokens = g.central[i];
  return h(
    "button",
    { class: `pile${tokens.length ? "" : " empty"}${live && tokens.length ? " live" : ""}`, "data-key": `pile${i}`, "data-i": i, disabled: !live || !tokens.length, onclick: () => act({ type: "take", space: i }), title: tokens.length ? "Take these three tokens" : "Empty" },
    tokens.map((c, j) => h("span", { class: `tkw tkw${j}${heldCls(`pile${i}-${j}`)}`, "data-key": `pk${i}-${j}`, "data-j": j }, tokenSvg(c, 44))),
  );
}

function renderMarket(st) {
  const box = $("#market");
  const g = st.game;
  if (!box || !g) return;
  const me = g.me;
  const central = S.vis?.central ?? g.central;
  const row = S.vis?.row ?? g.row;
  const n = g.central.length;
  const live = !!me?.can_take && !S.ui.pending;
  const pr = (i) => {
    const a = (-90 + (360 / n) * i) * (Math.PI / 180);
    return { left: `${50 + 32 * Math.cos(a)}%`, top: `${50 + 33 * Math.sin(a)}%` };
  };
  const piles = Array.from({ length: n }, (_, i) => {
    const el = pileEl({ central }, i, live);
    el.style.left = pr(i).left;
    el.style.top = pr(i).top;
    return el;
  });
  const mine = !!me?.can_card;
  const swapping = S.ui.swap && me?.can_swap;
  const cards = row.map((id, slot) =>
    h(
      "div",
      { class: `row-slot${id == null ? " empty" : ""}${heldCls(`row${slot}`)}`, "data-key": `row${slot}`, "data-slot": slot },
      id == null
        ? null
        : cardEl(card(id), {
            key: `rc${id}`,
            cls: `${(mine || swapping) && myTurn(st) ? "pickable" : ""}`,
            title: `${card(id).name}${mine ? ": click to take it" : ""}`,
            onclick: () => clickRowCard(slot, id),
          }),
    ),
  );
  const first = st.seats[0];
  morph(box, [
    h(
      "div",
      { class: "central" },
      h("div", { class: "central-board" }, s("svg", { class: "cb-art", viewBox: "0 0 100 100", "aria-hidden": "true" }, s("polygon", { points: "50,2 90,20 98,62 70,96 30,96 2,62 10,20", fill: "url(#wood)", stroke: "#1d120a", "stroke-width": 1.5 }), s("path", { d: "M50 18 L58 50 L50 44 L42 50 Z", fill: "#e8c880", opacity: 0.85 }), s("circle", { cx: 50, cy: 52, r: 5, fill: "#1d120a", opacity: 0.55 })), piles),
      h(
        "div",
        { class: "supplies" },
        h("div", { class: `supply pouch${heldCls("pouch")}`, title: "The pouch: tokens left to refill the central board" }, pouchSvg(), h("b", {}, g.pouch), h("small", {}, "in pouch")),
        h("div", { class: "supply deck", title: "Animal cards left in the draw pile" }, h("span", { class: "deck-back" }, deckBack()), h("b", {}, g.deck), h("small", {}, "cards left")),
      ),
    ),
    h("div", { class: "row-head" }, "Animal cards", swapping ? h("small", {}, "Pick one to swap for the next card") : mine ? h("small", {}, "You may take one this turn") : null, first && st.seats.length > 1 ? null : null),
    h("div", { class: "cardrow" }, cards),
  ]);
}

function pouchSvg() {
  return s("svg", { viewBox: "0 0 60 70", width: 40, "aria-hidden": "true" }, s("path", { d: "M18 6 C22 14 38 14 42 6 L46 12 C40 22 54 34 52 52 C50 64 40 68 30 68 C20 68 10 64 8 52 C6 34 20 22 14 12 Z", fill: "#d8c9a4", stroke: "#8a7a52", "stroke-width": 2 }), s("path", { d: "M18 6 C22 14 38 14 42 6", fill: "none", stroke: "#8a7a52", "stroke-width": 2.4 }), s("path", { d: "M14 10 Q30 18 46 10", fill: "none", stroke: "#7a5a2a", "stroke-width": 2.6, "stroke-linecap": "round" }), s("circle", { cx: 30, cy: 46, r: 8, fill: "#35a4d6", opacity: 0.85 }), s("circle", { cx: 22, cy: 54, r: 5, fill: "#f7c32f", opacity: 0.85 }), s("circle", { cx: 38, cy: 56, r: 5, fill: "#dd4b3b", opacity: 0.85 }));
}

function deckBack() {
  return s("svg", { viewBox: "0 0 40 56", width: 30, "aria-hidden": "true" }, s("rect", { x: 2, y: 2, width: 36, height: 52, rx: 5, fill: "#6a4a2a", stroke: "#2a1a0a", "stroke-width": 1.5 }), s("rect", { x: 6, y: 6, width: 28, height: 44, rx: 3, fill: "#a87a42" }), s("ellipse", { cx: 20, cy: 32, rx: 5, ry: 4, fill: "#6a4a2a" }), ...[[11, 22], [17, 18], [23, 18], [29, 22]].map(([x, y]) => s("circle", { cx: x, cy: y, r: 2.4, fill: "#6a4a2a" })));
}

function clickRowCard(slot, id) {
  const st = S.state;
  const me = st.game.me;
  if (!me?.my_turn) return showCard(card(id));
  // look at the card first; only then confirm taking it
  if (S.ui.swap && me.can_swap) {
    return showCard(card(id), 0, {
      label: "Swap this card",
      run: () => {
        S.ui.swap = false;
        act({ type: "swap_card", slot });
      },
    });
  }
  if (me.can_card) return showCard(card(id), 0, { label: "Take this card", run: () => act({ type: "card", slot }) });
  showCard(card(id));
}

// ------------------------------------------------------------------ the stage: cards and the board
function boardModel(st) {
  const g = st.game;
  const v = viewSeat(st);
  const p = (S.vis?.players ?? g.players)[v];
  const me = g.me;
  const mine = v === st.you.seat && me?.my_turn && !S.vis;
  const layout = layoutFor(g.side);
  const model = { layout, side: g.side, stacks: p.stacks, cubes: new Map(p.cubes), held: S.hold, last: new Set(S.last[v] || []) };
  if (mine && g.took != null && g.hand.length) {
    const color = selectedColor(g);
    if (color && me.place?.[color]) model.targets = new Set(me.place[color]);
    model.onCell = (i) => placeAt(i);
    model.onHover = (i) => hoverCell(i);
  }
  if (mine && me.cube) {
    model.chips = [];
    for (const [k, cells] of Object.entries(me.cube)) {
      const cs = p.active[Number(k)];
      if (!cs) continue;
      const c = card(cs[0]);
      for (const cell of cells) model.chips.push({ cell, card: c.id, k: Number(k), color: c.color, name: `Settle the ${c.name}` });
    }
    model.onChip = (ch) => act({ type: "cube", card: ch.k, cell: ch.cell });
  }
  const lit = litCells(st, v);
  if (lit) model.lit = lit;
  return model;
}

// Cells to label with their points: the score pad row being looked at, or everything once the game is over and
// the final scores have been put aside.
function litCells(st, v) {
  const g = st.game;
  const res = g.result;
  const pick = S.ui.lit && S.ui.lit.seat === v ? S.ui.lit.category : null;
  const after = g.phase === "over" && S.ui.summaryHidden;
  if (!pick && !after) return null;
  if (!res) return livePick(st, v, pick);
  const land = res.scores[v].landscapes;
  const out = new Map();
  for (const cat of pick ? [pick] : ["trees", "mountains", "fields", "buildings", "water"]) {
    if (cat === "water") {
      const w = land.water;
      if (w.kind === "river") w.cells.forEach((c, i) => out.set(c, i === w.cells.length - 1 ? `${w.length} → ${w.points}` : "·"));
      else w.groups.forEach((grp, i) => grp.forEach((c, j) => out.set(c, j === 0 ? `${i + 1}` : "·")));
      continue;
    }
    for (const item of land[cat]?.items || []) {
      if (!item.points && cat !== "mountains") continue;
      out.set(item.cells[0], item.points ? `+${item.points}` : "0");
      for (const c of item.cells.slice(1)) if (!out.has(c)) out.set(c, "·");
    }
  }
  return out;
}

// While the game is on, the score pad can already show what a category is made of (no points shown by the server).
function livePick(st, v, cat) {
  const stacks = st.game.players[v].stacks;
  const out = new Map();
  stacks.forEach((stack, i) => {
    const top = stack[stack.length - 1];
    if (cat === "trees" && top === "green") out.set(i, "·");
    if (cat === "mountains" && stack.length && stack.every((c) => c === "gray")) out.set(i, "·");
    if (cat === "fields" && top === "yellow") out.set(i, "·");
    if (cat === "buildings" && stack.length === 2 && top === "red") out.set(i, "·");
    if (cat === "water" && top === "blue") out.set(i, "·");
  });
  return out;
}

export function selectedColor(g) {
  if (!g.hand.length) return null;
  return g.hand.includes(S.ui.selColor) ? S.ui.selColor : g.hand[0];
}

function placeAt(cell) {
  const g = S.state.game;
  const color = selectedColor(g);
  if (color == null) return;
  const idx = g.hand.indexOf(color);
  if (!g.me.place?.[color]?.includes(cell)) return sfx.error();
  S.ui.hover = null;
  act({ type: "place", token: idx, cell });
}

function hoverCell(i) {
  if (S.ui.hover === i) return;
  S.ui.hover = i;
  const st = S.state;
  const g = st.game;
  const layer = $("#board .ghost-layer");
  if (!layer) return;
  layer.replaceChildren();
  const color = selectedColor(g);
  if (i == null || !color || !g.me?.place?.[color]?.includes(i)) return;
  const p = g.players[viewSeat(st)];
  const c = layoutFor(g.side).cells[i];
  const lvl = p.stacks[i].length;
  const k = 0.7;
  layer.append(s("g", { class: "ghost", transform: `translate(${c.x} ${c.y + 3 - lvl * 11 * k})`, opacity: 0.62 }, s("g", { transform: `scale(${k})` }, ghostToken(color))));
}

function ghostToken(color) {
  const p = PALETTE[color];
  return s("g", {}, s("rect", { x: -42, y: -2, width: 84, height: 11, fill: p.rim }), s("circle", { cx: 0, cy: 9, r: 42, fill: p.rim }), s("circle", { cx: 0, cy: -2, r: 42, fill: p.top, stroke: "#fff", "stroke-width": 3, "stroke-dasharray": "8 6" }));
}

function renderStage(st) {
  const g = st.game;
  const v = viewSeat(st);
  const p = (S.vis?.players ?? g.players)[v];
  const seat = st.seats[v];
  const mineView = v === st.you.seat;
  const ready = g.me?.cube ? new Set(Object.keys(g.me.cube).map(Number)) : new Set();
  const active = p.active.map(([id, placed], k) =>
    cardEl(card(id), { placed, key: `mc${id}`, cls: `mine${mineView && ready.has(k) && !S.vis ? " ready" : ""}${heldCls(`mycard${id}`)}`, title: `${card(id).name}${mineView && ready.has(k) ? ": settle it with the glowing cube on your board" : ""}`, onclick: () => showCard(card(id), placed) }),
  );
  const picking = p.choosing;
  const done = p.done.map(([id, placed]) => cardEl(card(id), { placed, key: `dc${id}`, cls: `mini${heldCls(`done${id}`)}`, title: `${card(id).name}: settled`, onclick: () => showCard(card(id), placed) }));
  const empties = Math.max(0, 4 - p.active.length);
  const slots = Array.from({ length: empties }, (_, i) => h("div", { class: "card-slot", "data-key": `slot${i}`, title: "A free place for a card" }, i === 0 && !p.active.length && !picking ? h("small", {}, "Take an animal card") : null));
  const head = h(
    "div",
    { class: "stage-head" },
    h("span", { class: `who c-${seat?.color}` }, h("i", { class: "dot" }), mineView ? "Your landscape" : `${seat?.name}'s landscape`),
    h("span", { class: "legend" }, "Cards above the board: ", plural(p.active.length, "card"), " · ", h("b", {}, `${p.cubes_placed}`), " settled"),
  );
  const model = boardModel(st);
  const svg = boardSvg(model);
  applyHolds(svg, v);
  morph($("#stage-body"), [
    head,
    h("div", { class: "mycards", id: "mycards" }, picking ? h("div", { class: "pending" }, "Choosing a Nature's Spirit…") : null, active, slots, done.length ? h("div", { class: "done-pile", title: "Completed cards" }, h("span", { class: "done-label" }, `✓ ${done.length}`), done) : null),
    h("div", { class: "board-wrap" }, h("div", { class: "board-host", id: "board", "data-side": g.side }, svg), boardNote(st, v)),
  ]);
}

function boardNote(st, v) {
  const g = st.game;
  if (g.phase !== "over") {
    const free = g.players[v].stacks.filter((x) => !x.length).length;
    return h("div", { class: `board-note${free <= 4 ? " low" : ""}`, "data-key": "bn" }, free <= 2 ? `Only ${free} free — the game ends when someone has 2 or fewer` : `${free} free spaces`);
  }
  return null;
}

// Pieces that have arrived but whose flight has not landed yet stay invisible.
function applyHolds(svg, v) {
  for (const key of S.hold) {
    const m = key.match(/^t:(\d+):(\d+):(\d+)$/);
    if (!m || Number(m[1]) !== v) continue;
    const el = svg.querySelector(`.stk[data-key="s${m[2]}"] [data-lv="${m[3]}"]`);
    if (el) el.classList.add("held");
    if (key.startsWith("t:") && S.hold.has(`c:${v}:${m[2]}`)) svg.querySelector(`.stk[data-key="s${m[2]}"] .cube-on`)?.classList.add("held");
  }
  for (const key of S.hold) {
    const m = key.match(/^c:(\d+):(\d+)$/);
    if (!m || Number(m[1]) !== v) continue;
    svg.querySelector(`.stk[data-key="s${m[2]}"] .cube-on`)?.classList.add("held");
  }
}

export function renderBoardOnly() {
  const st = S.state;
  if (st?.game) renderStage(st);
}

// ------------------------------------------------------------------ the dock: what to do now
const UNDO_TITLE = {
  place: "Take back the token you just placed",
  take: "Put the tokens back on the central board",
  card: "Put the card back in the row",
  cube: "Take the cube back to its card",
  discard: "Take the token back from the box",
  swap_card: "Take back the card swap",
  spirit: "Choose your Nature's Spirit again",
};

export function renderDock() {
  const dock = $("#dock");
  const st = S.state;
  if (!dock || !st?.game) return;
  const g = st.game;
  const over = g.phase === "over";
  const me = g.me;
  const mine = !!me?.my_turn && !S.vis;
  const cur = S.vis ? S.vis.current : g.current;
  const curSeat = st.seats[cur];
  const hand = S.vis?.hand ?? g.hand;
  const sel = selectedColor({ hand });
  const handEls = hand.map((c, i) =>
    h(
      "button",
      { class: `hand-tk${mine && c === sel ? " sel" : ""}${heldCls(`hand${i}`)}`, "data-key": `hk${i}`, "data-i": i, disabled: !mine, title: mine ? `${PALETTE[c].name}: click to choose it` : PALETTE[c].name, onclick: () => selectToken(c) },
      tokenSvg(c, 56),
    ),
  );
  const actions = [];
  if (mine && me.can_undo) actions.push(h("button", { class: "btn", "data-key": "undo", onclick: () => ((S.ui.swap = false), act({ type: "undo" })), title: UNDO_TITLE[me.undo] || "Take back your last action" }, "↩ Undo"));
  if (mine && me.stuck?.length) actions.push(h("button", { class: "btn", onclick: () => act({ type: "discard", token: me.stuck[0] }), title: "This token fits nowhere on your board" }, "🗑 Set it aside"));
  if (mine && me.can_swap) actions.push(h("button", { class: `btn${S.ui.swap ? " on" : ""}`, onclick: () => ((S.ui.swap = !S.ui.swap), hooks.render()), title: "Solo: swap one face-up card for the next one" }, "🔄 Swap a card"));
  if (mine) actions.push(h("button", { class: `btn primary${me.can_end ? " glow" : ""}`, disabled: !me.can_end || S.ui.pending, onclick: () => ((S.ui.swap = false), act({ type: "end" })) }, "End turn ✓"));
  const timer = S.timer.endAt && !over ? h("div", { class: "timer" }, h("i", { id: "timerbar" })) : null;
  const body = over
    ? h("div", { class: "prompt" }, h("b", {}, "Game over."), " Look at the boards or open the final scores.", h("button", { class: "btn small", style: { marginLeft: "8px" }, onclick: () => ((S.ui.summaryHidden = false), hooks.renderOverlay(true)) }, "Final scores"))
    : mine
      ? h("div", { class: "dock-main" }, h("div", { class: "prompt" }, ...promptFor(st)), steps(g, me))
      : h("div", { class: "prompt waiting" }, h("span", { class: `dot c-${curSeat?.color}` }), h("b", {}, curSeat?.name || "…"), " is ", g.took == null ? "choosing tokens" : hand.length ? "placing tokens" : "finishing the turn", st.seats[cur]?.bot ? " 🤖" : "", g.final ? h("span", { class: "final-tag" }, "final round") : null);
  morph(dock, h("div", { class: `dock-in${mine ? " mine" : ""}${over ? " over" : ""}` }, h("div", { class: "hand", id: "hand" }, handEls), body, h("div", { class: "dock-actions" }, actions), timer));
}

function selectToken(c) {
  S.ui.selColor = c;
  sfx.select();
  renderDock();
  renderBoardOnly();
}

function promptFor(st) {
  const g = st.game;
  const me = g.me;
  if (me.choose_spirit) return ["Choose your ", h("b", {}, "Nature's Spirit"), "."];
  if (g.took == null) return ["Take ", h("b", {}, "three tokens"), " from one pile of the central board.", me.can_card ? " You may also take an animal card." : ""];
  if (g.hand.length) {
    const sel = selectedColor(g);
    const spots = me.place?.[sel]?.length || 0;
    return [
      "Place your ",
      h("b", {}, `${plural(g.hand.length, "token")}`),
      ": pick a token, then a ringed space.",
      spots ? ` The ${PALETTE[sel].name} token fits on ${plural(spots, "space")}.` : " That token fits nowhere.",
    ];
  }
  const settle = Object.keys(me.cube || {}).length;
  if (settle) return ["An animal can settle: click the ", h("b", {}, "glowing cube"), " on your board."];
  return ["Settle animals if you can, take a card, then ", h("b", {}, "end your turn"), "."];
}

function steps(g, me) {
  const took = g.took != null;
  const placed = took && !g.hand.length;
  const card = g.took_card;
  const items = [
    ["1", "Take 3 tokens", took],
    ["2", "Place them", placed],
    ["3", "Animal card", card, true],
    ["4", "Settle animals", false, true],
  ];
  return h("div", { class: "steps" }, items.map(([n, label, done, opt]) => h("span", { class: `step${done ? " done" : ""}${opt ? " opt" : ""}` }, h("i", {}, done ? "✓" : n), label, opt ? h("small", {}, "optional") : null)));
}

// ------------------------------------------------------------------ the turn timer
export function tickTimer() {
  const bar = $("#timerbar");
  if (!bar || !S.timer.endAt) return;
  const left = Math.max(0, S.timer.endAt - performance.now()) / 1000;
  const total = S.timer.total || 1;
  bar.style.width = `${Math.min(100, (left / total) * 100)}%`;
  bar.classList.toggle("low", left < 10);
}

export { cap, colorOf, send };
