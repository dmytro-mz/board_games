// The table: the felt with the players around it and the trick in the middle, the dock (bidding, hints) and your hand.

import { h, morph, toast } from "/static/shared/dom.js";
import { backEl, cardEl, cardName, handOrder, isJester, isWizard, suitIcon, suitOf } from "./cards.js";
import { sfx } from "./sound.js";
import { $, act, botInfo, hooks, myTurn, plural, S, send, signed, suitName } from "./state.js";

let RX = 41; // the ellipse the players sit on, in % of the felt (a little narrower on a phone)
const RY = 39.5;

export function avatar(seat, online, bot, idx = seat?.seat ?? 0) {
  const label = bot ? "🤖" : (seat.name || "?").trim().charAt(0).toUpperCase();
  return h("span", { class: `avatar p${idx % 6} ${bot ? "" : online ? "online" : "offline"}` }, label);
}

export const nameOf = (st, i) => st.seats[i]?.name || "?";

// Where seat `i` sits on the felt, with the viewer at the bottom and play going clockwise (to the left).
function polar(st, i, rx, ry) {
  const n = st.seats.length;
  const me = st.you.seat ?? 0;
  const k = (i - me + n) % n;
  const a = ((90 + (360 * k) / n) * Math.PI) / 180;
  return { x: 50 + rx * Math.cos(a), y: 50 + ry * Math.sin(a), k };
}

export function renderTable(st) {
  layout();
  renderStatus(st);
  renderSeats(st);
  renderCentre();
  renderDock(st);
  renderHand(st);
  renderTracker(st);
}

// ------------------------------------------------------------------ sizes
let lastSize = "";
export function layout() {
  const t = $("#table");
  const felt = $("#felt");
  if (!t || !felt) return false;
  const W = t.clientWidth;
  const H = t.clientHeight;
  const narrow = W < 700;
  const cw = Math.round(Math.max(48, Math.min(0.13 * H, narrow ? W / 5.4 : W / 9, 96)));
  const fw = felt.clientWidth;
  const fh = felt.clientHeight;
  const tw = Math.round(Math.max(34, Math.min(fw / (narrow ? 8 : 10), fh / 6.3, 76)));
  const pw = narrow ? Math.max(86, Math.min(110, fw / 3.6)) : Math.max(128, Math.min(172, fw / 6.4));
  RX = fw < 520 ? 35.5 : 41;
  const ds = narrow ? 0.72 : fh < 470 ? 0.78 : 1; // the pile of the trump card shrinks where the room is tight
  // the hand's room is reserved for the biggest hand of the whole game (the last round), so it never changes size
  const most = S.state?.game?.rounds || 1;
  const handRows = rowsFor(most, Math.max(200, ($("#handbox")?.clientWidth ?? W) - 8), cw);
  const handH = Math.round(18 + 1.4 * cw + (handRows - 1) * 0.58 * cw + 4);
  const key = `${cw}/${tw}/${Math.round(pw)}/${ds}/${handH}`;
  if (key !== lastSize) {
    lastSize = key;
    t.style.setProperty("--hand-h", `${handH}px`);
    t.style.setProperty("--cw", `${cw}px`);
    t.style.setProperty("--tw", `${tw}px`);
    t.style.setProperty("--pw", `${Math.round(pw)}px`);
    t.style.setProperty("--ds", String(ds));
  }
  return true;
}

// ------------------------------------------------------------------ the status line
// What the status bar holds (it has one fixed height for the whole game: nothing here may wrap or come and go):
//   always   the round, the trump colour, the colour led, the bids against the tricks (a chip each, a fixed width),
//            whose turn it is / what to do (one line, cut with an ellipsis, the full text in its title), the turn timer
//            when the table has one, and the helper button when the table has it on.
// Kept out on purpose: scores and the score pad (the top bar and the player plates have them), the trick number
// (it is in the text), the dealer (a badge on the plate), the rule book.
// Possible later: the cards left in the draw pile, a "last trick" peek, the name of the leading player.
export function trumpLabel(g) {
  if (g.trump >= 0) return h("span", { class: `st-trump s${g.trump}`, title: `${suitName(g.trump)} is trump: its cards beat the colour led` }, suitIcon(g.trump), suitName(g.trump), h("span", { class: "lg" }, " is trump"));
  if (g.phase === "trump") return h("span", { class: "st-trump none", title: "The dealer names the trump colour" }, "Trump ", h("span", { class: "lg" }, "to be named"), h("span", { class: "sm" }, "?"));
  return h("span", { class: "st-trump none", title: g.trump_card == null ? "The last round: every card is dealt, so no trump" : "A Jester was turned up: no trump" }, "No trump");
}

function roundChip(g) {
  return h("span", { class: "st-round", "data-key": "round", title: `Round ${g.round} of ${g.rounds}` }, h("span", { class: "lg" }, `Round ${g.round}`, h("small", {}, ` of ${g.rounds}`)), h("span", { class: "sm" }, `${g.round}`, h("small", {}, `/${g.rounds}`)));
}

function ledChip(g) {
  if (g.phase === "play" && g.led >= 0) return h("span", { class: `st-led s${g.led}`, title: `${suitName(g.led)} was led: follow it if you can` }, suitIcon(g.led), suitName(g.led), h("span", { class: "lg" }, " led"));
  return h("span", { class: "st-led none", title: g.phase === "play" ? "No colour to follow yet" : "The colour led shows here during the play" }, "Led —");
}

// The bids added up against the tricks of the round: over-bid (the table fights for tricks) or under-bid.
function bidsChip(g) {
  const known = g.bids.every((b) => b != null);
  const sum = g.bids.reduce((a, b) => a + (b ?? 0), 0);
  const play = g.phase === "play" || g.phase === "round_over";
  const tone = !known || !play ? "" : sum > g.round ? " over" : sum < g.round ? " under" : " even";
  return h("span", { class: `st-bids${tone}`, title: known ? `The bids add up to ${sum}, the round has ${g.round} tricks` : "Shown once everybody has bid" }, "Bids ", known ? `${sum}` : "—", h("small", {}, ` / ${g.round}`));
}

export function statusText(st) {
  const g = st.game;
  const me = st.you.seat;
  if (g.phase === "over") return "Game over";
  if (g.phase === "round_over") return `Round ${g.round} scored`;
  if (g.phase === "trump") return g.me?.my_turn ? "You name the trump colour" : `${nameOf(st, g.dealer)} names the trump colour`;
  if (g.phase === "bid") {
    if (g.options.bid_mode === "hidden") {
      const left = g.bid_done.filter((x) => !x).length;
      return g.me?.bid != null ? `Bid locked in. Waiting for ${plural(left, "player")}…` : "Everyone bids at once";
    }
    if (g.me?.my_turn) return "Your bid: how many tricks will you take?";
    return `${nameOf(st, g.turn)} is bidding…`;
  }
  if (g.me?.my_turn) return `Your turn · trick ${g.trick_no} of ${g.round}`;
  const seat = st.seats[g.turn];
  return `${seat?.name || "?"}${seat?.bot ? " is thinking…" : "'s turn"} · trick ${g.trick_no} of ${g.round}`;
}

function renderStatus(st) {
  const box = $("#status");
  const g = st.game;
  if (!box || !g) return;
  const mine = g.phase !== "over" && !!g.me?.my_turn;
  const text = statusText(st);
  morph(box, [
    h("div", { class: "st-chips", "data-key": "chips" }, roundChip(g), trumpLabel(g), ledChip(g), bidsChip(g)),
    h("span", { class: `st-text${mine ? " mine" : ""}`, "data-key": "text", title: text }, text),
    h(
      "div",
      { class: "st-tools", "data-key": "tools" },
      S.timer.endAt ? h("span", { class: "timer", "data-key": "timer" }, h("i", { id: "timerbar" })) : null,
      st.settings.tracker ? h("button", { class: `btn small${S.ui.tracker ? " primary" : ""}`, "data-key": "trk", title: "Which cards are gone this round", onclick: () => ((S.ui.tracker = !S.ui.tracker), renderTracker(S.state)) }, "🔎", h("span", { class: "lg" }, " Cards")) : null,
    ),
  ]);
}

export function tickTimer() {
  const bar = $("#timerbar");
  if (!bar || !S.timer.endAt) return;
  const left = Math.max(0, S.timer.endAt - performance.now()) / 1000;
  const total = S.timer.total || 1;
  bar.style.transform = `scaleX(${Math.min(1, left / total)})`;
  bar.classList.toggle("low", left < 8);
}

// ------------------------------------------------------------------ the players
function tricksPill(st, g, i) {
  const bid = g.bids[i];
  const won = g.tricks_won[i] - (S.stage.pendingWin[i] || 0);
  const play = g.phase === "play" || g.phase === "round_over" || g.phase === "over";
  if (bid == null) {
    if (g.phase === "bid" && g.bid_done[i]) return h("span", { class: "tricks said", "data-key": "tp", title: "Has bid; shown when everybody has" }, "✓ bid");
    return h("span", { class: "tricks wait", "data-key": "tp", title: "No bid yet" }, "bid …");
  }
  if (!play) return h("span", { class: "tricks said", "data-key": "tp", title: `Bids ${bid}` }, bid, h("small", {}, "bid"));
  const cls = won === bid ? "hit" : won > bid ? "over" : "";
  const title = `Took ${plural(won, "trick")} so far, bid ${bid}`;
  return h("span", { class: `tricks ${cls}`, "data-key": "tp", title }, won, "/", bid, h("small", {}, "won/bid"));
}

function seatNode(st, g, i, tall) {
  const seat = st.seats[i];
  const { x, y, k } = polar(st, i, RX, RY);
  const bot = seat.bot ? botInfo(seat.bot) : null;
  const on = ["trump", "bid", "play"].includes(g.phase) && g.actors.includes(i);
  const sub = bot ? bot.label : seat.autoplay ? "autopilot" : seat.connected ? (k === 0 ? "you" : "online") : "offline";
  const shown = g.hand_sizes[i];
  const total = g.scores[i];
  return h(
    "div",
    { class: `seat p${i % 6}${k === 0 ? " me" : ""}${on ? " turn" : ""}`, "data-key": `seat${i}`, "data-seat": i, style: { "--x": `${x}%`, "--y": `${y}%` } },
    h(
      "div",
      { class: "plate" },
      g.dealer === i ? h("span", { class: "dealer", title: "Dealer" }, "D") : null,
      h("div", { class: "who" }, avatar(seat, seat.connected, !!seat.bot, i), h("div", { class: "nm" }, h("b", {}, seat.name), h("small", {}, sub))),
      h("div", { class: "nums" }, tricksPill(st, g, i), h("span", { class: `score num${total < 0 ? " neg" : ""}`, title: "Points" }, signed(total))),
      st.host === S.me && !seat.bot && !seat.connected && st.status === "playing"
        ? h("button", { class: "btn small away", title: "Let the autopilot play for them while they are away", onclick: () => send({ type: "autoplay", seat: i, on: !seat.autoplay }) }, seat.autoplay ? "Wait for them" : "Bot plays")
        : null,
      k !== 0 && shown > 0 && tall ? h("div", { class: "backs", title: `${plural(shown, "card")} in hand` }, Array.from({ length: Math.min(6, shown) }, () => backEl()), h("b", {}, shown)) : null,
    ),
  );
}

function renderSeats(st) {
  const box = $("#seats");
  const g = st.game;
  if (!box || !g) return;
  const tall = ($("#felt")?.clientHeight ?? 0) >= 500; // the row of card backs only when there is room for it
  morph(box, st.seats.map((_, i) => seatNode(st, g, i, tall)));
}

// ------------------------------------------------------------------ the middle of the felt
export function renderCentre() {
  const st = S.state;
  const g = st?.game;
  const slots = $("#slots");
  if (!g || !slots) return;
  const nodes = S.stage.trick.map((p) => {
    const { x, y } = polar(st, p.seat, RX * 0.4, RY * 0.35);
    const rot = ((p.seat * 37) % 11) - 5;
    return h(
      "div",
      { class: "slot", "data-key": `t${p.seat}`, "data-seat": p.seat, style: { "--sx": `${x}%`, "--sy": `${y}%`, "--rot": `${rot}deg` } },
      cardEl(p.card, { title: `${nameOf(st, p.seat)}: ${cardName(p.card, S.config.suits)}`, cls: p.win ? "win" : "" }),
    );
  });
  morph(slots, nodes);
  renderDeck(g);
  renderRoundPanel(st);
}

function renderDeck(g) {
  const deck = $("#deck");
  if (!deck) return;
  if (g.trump_card == null) {
    morph(deck, []);
    return;
  }
  const c = g.trump_card;
  const jester = isJester(c);
  const wizard = isWizard(c);
  const cap = jester ? "No trump" : wizard ? (g.phase === "trump" ? "Dealer picks" : "Trump") : "Trump";
  morph(deck, [
    h(
      "div",
      { class: "pile", "data-key": "pile" },
      backEl(),
      backEl(),
      backEl(),
      cardEl(c, { title: `Turned up: ${cardName(c, S.config.suits)}`, cls: `turned${jester ? " down" : ""}` }),
      wizard && g.trump >= 0 ? h("span", { class: "pick" }, suitIcon(g.trump)) : null,
    ),
    h("div", { class: "cap", "data-key": "cap" }, cap),
  ]);
}

function renderRoundPanel(st) {
  const box = $("#roundpanel");
  const g = st.game;
  if (!box) return;
  const show = g.phase === "round_over" && performance.now() >= S.ui.panelAt && g.history.length;
  if (!show) {
    morph(box, []);
    return;
  }
  const last = g.history[g.history.length - 1];
  const isHost = st.host === S.me;
  morph(box, [
    h(
      "div",
      { class: "panel-round", "data-key": "pr" },
      h("h4", {}, `Round ${last.round} scored`, h("small", {}, `${g.rounds - last.round} to go`)),
      h(
        "table",
        { class: "rr" },
        h("thead", {}, h("tr", {}, h("th", {}, "Player"), h("th", {}, "Bid"), h("th", {}, "Took"), h("th", {}, "Points"), h("th", {}, "Total"))),
        h(
          "tbody",
          {},
          last.rows.map((r) =>
            h(
              "tr",
              { "data-key": `rr${r.seat}` },
              h("td", {}, h("span", { class: "nm2" }, avatar(st.seats[r.seat], true, !!st.seats[r.seat].bot, r.seat), nameOf(st, r.seat))),
              h("td", {}, r.bid),
              h("td", { class: r.bid === r.took ? "ok" : "no" }, r.took, r.bid === r.took ? " ✓" : ""),
              h("td", { class: `pts ${r.points >= 0 ? "up" : "down"}` }, signed(r.points)),
              h("td", { class: "tot num" }, r.total),
            ),
          ),
        ),
      ),
      h("div", { class: "next-bar" }, h("i", { style: { "--dur": `${Math.max(1, g.next_in ?? S.config.round_pause)}s` } })),
      h("div", { class: "row" }, h("span", {}, "The next round is dealt in a moment"), isHost ? h("button", { class: "btn small primary", onclick: () => send({ type: "next" }) }, "Deal now") : null),
    ),
  ]);
}

// ------------------------------------------------------------------ the dock
function followHint(g) {
  const me = g.me;
  if (!me?.my_turn) return "";
  if (!g.trick.length) return "You lead: play any card.";
  const led = g.led;
  if (led < 0) return "No colour to follow: play any card.";
  const must = me.legal.length < me.hand.length;
  const name = suitName(led);
  return must ? `Follow ${name} if you can. A Wizard or a Jester always goes.` : `You have no ${name}: play any card (a trump may win it).`;
}

// The dock never changes height: an invisible copy of the largest thing it can hold (the bid buttons of the
// last round) sits in the same grid cell as the real content and sets the height.
function dockSizer(g) {
  return h(
    "div",
    { class: "bidbox sizer", "data-key": "sizer", "aria-hidden": "true" },
    h("div", { class: "q" }, "How many tricks will you take?"),
    h("div", { class: "bids" }, Array.from({ length: g.rounds + 1 }, (_, k) => h("button", { class: "btn", tabindex: "-1" }, k))),
  );
}

export function renderDock(st) {
  const box = $("#dock");
  const g = st?.game;
  if (!box || !g) return;
  morph(box, [dockSizer(g), ...dockContent(st, g)]);
}

function dockContent(st, g) {
  const isHost = st.host === S.me;
  const me = g.me;
  if (g.phase === "over") {
    return [
      h(
        "div",
        { class: "overbox", "data-key": "overbox" },
        h(
        "div",
        { class: "bids", "data-key": "over" },
        h("button", { class: "btn small primary", onclick: () => ((S.ui.summaryHidden = false), hooks.renderOverlay(true)) }, "🏆 Show results"),
        h("button", { class: "btn small", onclick: () => hooks.pad() }, "📋 Score pad"),
        isHost ? h("button", { class: "btn small", onclick: () => send({ type: "play_again" }) }, "Play again") : null,
        isHost ? h("button", { class: "btn small", onclick: () => send({ type: "to_lobby" }) }, "Back to lobby") : null,
      ),
      !isHost ? h("p", { class: "hint", "data-key": "hint" }, "The host can start the next game.") : null,
      ),
    ];
  }
  if (g.phase === "trump" && myTurn(st)) {
    return [
      h(
        "div",
        { class: "bidbox", "data-key": "trump" },
        h("div", { class: "q" }, "A Wizard was turned up: name the trump"),
        h("div", { class: "trumps" }, [0, 1, 2, 3].map((s) => h("button", { class: `btn s${s}`, "data-key": `tr${s}`, onclick: () => (sfx.select(), act({ type: "trump", suit: s })) }, suitIcon(s), suitName(s)))),
      ),
    ];
  }
  if (g.phase === "bid" && myTurn(st) && me.bid == null) {
    const total = g.bids.reduce((a, b) => a + (b ?? 0), 0);
    const turnMode = g.options.bid_mode === "turn";
    const notes = [turnMode && g.bids.some((b) => b != null) ? `bid so far: ${total} of ${g.round}` : null, me.forbidden_bid != null ? `not ${me.forbidden_bid} (even bids)` : null].filter(Boolean);
    return [
      h(
        "div",
        { class: "bidbox", "data-key": "bid" },
        h("div", { class: "q" }, "How many tricks will you take?", notes.length ? h("small", {}, `  ·  ${notes.join("  ·  ")}`) : null),
        h(
          "div",
          { class: "bids" },
          Array.from({ length: g.round + 1 }, (_, k) =>
            h("button", { class: "btn", "data-key": `b${k}`, disabled: me.forbidden_bid === k, title: me.forbidden_bid === k ? "As the last bidder in the lead you may not make the bids even" : `Bid ${k}`, onclick: () => (sfx.select(), act({ type: "bid", bid: k })) }, k),
          ),
        ),
      ),
    ];
  }
  let text = "";
  let mine = false;
  if (!me) text = "You are watching this table.";
  else if (g.phase === "play" && me.my_turn) {
    text = followHint(g);
    mine = true;
  } else if (g.phase === "bid" && g.options.bid_mode === "hidden" && me.bid != null) text = `Your bid: ${me.bid}. The bids are shown when everybody has bid.`;
  else if (g.phase === "round_over") text = "Look at the scores. The next round is dealt in a moment.";
  return [text ? h("p", { class: `hint${mine ? " mine" : ""}`, "data-key": "hint" }, text) : null];
}

// ------------------------------------------------------------------ your hand
function rowsFor(n, W, cw) {
  const minStripe = Math.max(cw * 0.34, 24);
  const perRow = Math.max(1, Math.floor((W - cw) / minStripe) + 1);
  const rows = Math.min(3, Math.ceil(n / perRow));
  return Math.max(1, rows);
}

export function renderHand(st) {
  const box = $("#hand");
  const g = st.game;
  if (!box || !g) return;
  const me = g.me;
  const cards = (me?.hand || []).slice().sort((a, b) => handOrder(a) - handOrder(b));
  const cw = parseFloat(getComputedStyle($("#table")).getPropertyValue("--cw")) || 80;
  const W = Math.max(200, $("#handbox").clientWidth - 8);
  const rows = rowsFor(cards.length, W, cw);
  const per = Math.ceil(cards.length / rows);
  const turn = !!me?.my_turn && g.phase === "play" && !S.ui.pending;
  const legal = new Set(me?.legal || []);
  const nodes = [];
  for (let r = 0; r < rows; r++) {
    const slice = cards.slice(r * per, (r + 1) * per);
    const k = slice.length;
    const stripe = k > 1 ? Math.min(cw + 8, (W - cw) / (k - 1)) : 0;
    const gap = k > 1 ? stripe - cw : 0;
    nodes.push(
      h(
        "div",
        { class: "hand-row", "data-key": `row${r}`, style: { "--gap": `${gap.toFixed(1)}px` } },
        slice.map((c) => {
          const ok = turn && legal.has(c);
          const dim = turn && !legal.has(c);
          const cls = `${ok ? "live legal" : ""}${dim ? " nolegal" : ""}${S.ui.sel === c ? " sel" : ""}`.trim();
          return cardEl(c, { title: cardName(c, S.config.suits), cls, onclick: () => clickCard(c, ok, dim) });
        }),
      ),
    );
  }
  morph(box, nodes);
}

// A click plays the card (on a touch screen the first tap lifts it, the second plays it).
function clickCard(c, ok, dim) {
  const g = S.state?.game;
  if (!g?.me?.my_turn || g.phase !== "play") return;
  if (dim) {
    sfx.error();
    toast(`You must follow ${suitName(g.led)}`, true);
    return;
  }
  if (!ok || S.ui.pending) return;
  if (S.ui.touch && S.ui.sel !== c) {
    S.ui.sel = c;
    sfx.select();
    hooks.render();
    return;
  }
  S.ui.sel = null;
  act({ type: "play", card: c });
}

// ------------------------------------------------------------------ the helper: cards that are gone
function renderTracker(st) {
  const box = $("#tracker");
  const g = st?.game;
  if (!box || !g) return;
  if (!st.settings.tracker || !S.ui.tracker) {
    morph(box, []);
    return;
  }
  const gone = new Set(g.played);
  const mine = new Set(g.me?.hand || []);
  if (g.trump_card != null) gone.add(g.trump_card);
  const cell = (c, label, cls = "") => h("span", { class: `cell s${suitOf(c)} ${cls}${gone.has(c) ? " gone" : ""}${mine.has(c) ? " held" : ""}`, title: cardName(c, S.config.suits) }, label);
  morph(box, [
    h(
      "div",
      { class: "tracker", "data-key": "trk" },
      h("h5", {}, "Cards gone this round"),
      [0, 1, 2, 3].map((s) => h("div", { class: "trow" }, suitIcon(s), Array.from({ length: 13 }, (_, k) => cell(s * 13 + k, k + 1)))),
      h("div", { class: "trow" }, [52, 53, 54, 55].map((c) => cell(c, "W", "wz")), [56, 57, 58, 59].map((c) => cell(c, "J", "jx"))),
    ),
  ]);
}

export function ensureTableLayout(main) {
  main.replaceChildren(
    h(
      "div",
      { class: "table", id: "table" },
      h("div", { class: "status", id: "status" }),
      h("section", { class: "felt", id: "felt" }, h("div", { class: "felt-bg" }), h("div", { id: "deck", class: "deck" }), h("div", { id: "slots" }), h("div", { id: "seats" }), h("div", { id: "roundpanel" }), h("div", { id: "tracker" })),
      h("div", { class: "dock", id: "dock" }),
      h("div", { class: "handbox", id: "handbox" }, h("div", { class: "hand", id: "hand" })),
    ),
  );
}
