// The table: the score track, the felt with the players around it and the trick in the middle, the dock (hints) and
// your hand.

import { h, morph, toast } from "/static/shared/dom.js";
import { backEl, cardEl, cardName, chipEl, handOrder, isWild, meeple, num, rankOf, suitIcon, suitOf } from "./cards.js";
import { sfx } from "./sound.js";
import { $, act, botInfo, hooks, myTurn, plural, S, send, signed, suitName } from "./state.js";

let RX = 41; // the ellipse the players sit on, in % of the felt (a little narrower on a phone)
const RY = 39.5;
const TARGET = () => S.config.target || 40;
const TRACK_MAX = 52; // the track runs a little past 40: the zone where a player is out

export function avatar(seat, online, bot, idx = seat?.seat ?? 0) {
  const el = h("span", { class: `avatar p${idx % 6} ${bot ? "bot" : online ? "online" : "offline"}`, title: seat?.name || "" });
  el.append(meeple(idx));
  return el;
}

export const nameOf = (st, i) => st.seats[i]?.name || "?";
export const sumOf = (pile) => pile.reduce((a, c) => a + rankOf(c), 0);

// The piles and markers as they are drawn: while a trick's cards are still on their way, the state before it.
const piles = (g) => S.stage.hold?.piles ?? g.piles;
const scores = (g) => S.stage.hold?.scores ?? g.scores;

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
  renderStrip(st);
  renderTower(st);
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
  const W = $("#handbox")?.clientWidth || t.clientWidth;
  const H = t.clientHeight;
  const narrow = W < 700;
  const cw = Math.round(Math.max(48, Math.min(0.13 * H, narrow ? W / 5.4 : W / 9, 96)));
  const fw = felt.clientWidth;
  const fh = felt.clientHeight;
  const tw = Math.round(Math.max(34, Math.min(fw / (narrow ? 8 : 10), fh / 6.3, 76)));
  const pw = narrow ? Math.max(92, Math.min(112, fw / 3.5)) : Math.max(136, Math.min(176, fw / 6.2));
  RX = fw < 520 ? 35.5 : 41;
  const ds = narrow ? 0.72 : fh < 470 ? 0.78 : 1; // the side piles shrink where the room is tight
  // the hand's room is reserved for the biggest hand of the game, so it never changes size
  const most = S.state?.game?.tricks || 12;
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
//   always   the round and trick, the suit led, whose turn it is / what to do (one line, cut with an ellipsis, the
//            full text in its title), the turn timer when the table has one, and the helper button when it is on.
// Kept out on purpose: the scores (the track and the player plates have them), the rule book.
function roundChip(g) {
  const trick = g.phase === "play" ? g.trick_no : g.tricks;
  return h("span", { class: "st-round", "data-key": "round", title: `Round ${g.round}, trick ${trick} of ${g.tricks}` }, h("span", { class: "lg" }, `Round ${g.round}`, h("small", {}, ` · trick ${trick}/${g.tricks}`)), h("span", { class: "sm" }, `R${g.round}`, h("small", {}, ` ${trick}/${g.tricks}`)));
}

function ledChip(g) {
  if (g.phase === "play" && g.led >= 0) return h("span", { class: `st-led s${g.led}`, title: `${suitName(g.led)} was led: follow it if you can (a Jester always follows)` }, suitIcon(g.led), suitName(g.led), h("span", { class: "lg" }, " led"));
  const wild = g.phase === "play" && g.trick.length && g.led < 0;
  return h("span", { class: "st-led none", title: wild ? "A Jester was led: the first card that is not a Jester sets the suit" : "The suit led shows here during the play" }, wild ? "Jester led" : "Led —");
}

export function statusText(st) {
  const g = st.game;
  if (g.phase === "over") return "Game over";
  if (g.phase === "round_over") return `Round ${g.round} scored`;
  if (g.me?.my_turn) return `Your turn · trick ${g.trick_no} of ${g.tricks}`;
  const seat = st.seats[g.turn];
  return `${seat?.name || "?"}${seat?.bot ? " is thinking…" : "'s turn"} · trick ${g.trick_no} of ${g.tricks}`;
}

function renderStatus(st) {
  const box = $("#status");
  const g = st.game;
  if (!box || !g) return;
  const mine = g.phase !== "over" && !!g.me?.my_turn;
  const text = statusText(st);
  morph(box, [
    h("div", { class: "st-chips", "data-key": "chips" }, roundChip(g), ledChip(g)),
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

// ------------------------------------------------------------------ the score track
// Everybody's marker on the board from 0 to 40 (and the zone beyond it, where a player is out). During the play a
// hollow ring shows where the marker would land if the round ended now (the pile each player holds is public).
const pct = (v) => (Math.max(0, Math.min(TRACK_MAX, v)) / TRACK_MAX) * 100;

function renderStrip(st) {
  const box = $("#track");
  if (!box?.offsetParent) return; // the tower shows the board on a wide screen
  const g = st.game;
  if (!box || !g) return;
  const t = TARGET();
  const now = scores(g);
  const pl = piles(g);
  const live = g.phase === "play" || (g.phase === "round_over" && !!S.stage.hold);
  const marks = st.seats.map((_, i) => ({ i, at: now[i], to: Math.max(0, now[i] + sumOf(pl[i])) }));
  // lanes: markers that would overlap sit on different rows; when all rows are taken a marker is nudged to the right
  const railW = Math.max(100, box.clientWidth - 44);
  const MK = 20;
  const lanes = [-99, -99];
  const laneOf = {};
  const dxOf = {};
  for (const m of [...marks].sort((a, b) => a.at - b.at || a.i - b.i)) {
    const x = (pct(m.at) / 100) * railW;
    let l = lanes.findIndex((p) => x - p >= MK);
    let at = x;
    if (l < 0) {
      l = lanes.indexOf(Math.min(...lanes));
      at = lanes[l] + MK;
    }
    lanes[l] = at;
    laneOf[m.i] = l;
    dxOf[m.i] = at - x;
  }
  const ticks = [];
  for (let v = 0; v <= t; v += 10) ticks.push(h("span", { class: `tick${v === t ? " goal" : ""}`, "data-key": `tk${v}`, style: { left: `${pct(v)}%` } }, h("i", {}), v));
  const nodes = [
    h("div", { class: "rail", "data-key": "rail" }, h("div", { class: "bar", "data-key": "bar" }), h("div", { class: "bust", "data-key": "bust", style: { left: `${pct(t)}%` }, title: `Over ${t} and you are out` }, h("span", {}, `over ${t}: out`)), ticks),
    ...marks.flatMap((m) => {
      const seat = st.seats[m.i];
      const lane = laneOf[m.i];
      const diff = live && m.to !== m.at;
      const out = [
        h("span", { class: `mk p${m.i % 6}${m.at > t ? " out" : ""}${st.you.seat === m.i ? " me" : ""}`, "data-key": `mk${m.i}`, title: `${seat.name}: ${m.at}`, style: { "--p": pct(m.at) / 100, "--lane": lane, "--dx": `${dxOf[m.i].toFixed(1)}px` } }, meeple(m.i)),
      ];
      if (diff) {
        const a = Math.min(pct(m.at), pct(m.to));
        const w = Math.abs(pct(m.to) - pct(m.at));
        out.push(h("span", { class: `lk p${m.i % 6}`, "data-key": `lk${m.i}`, style: { "--p": a / 100, "--w": w / 100, "--lane": lane } }));
        out.push(h("span", { class: `gh p${m.i % 6}${m.to > t ? " out" : ""}`, "data-key": `gh${m.i}`, title: `${seat.name} would be at ${m.to}`, style: { "--p": pct(m.to) / 100, "--lane": lane } }));
      }
      return out;
    }),
  ];
  morph(box, nodes);
}

// ------------------------------------------------------------------ the tower
// The board of the box, on a wide screen: a castle wall of forty numbered squares winding up from 1 (bottom right) to 40
// (top right), a start zone below the first square and a pit for everybody over 40. Every player's piece stands on their
// marker's square; a dashed ring shows where it would land if the round ended now.
function cellOf(n) {
  const r = Math.floor((n - 1) / 5);
  const k = (n - 1) % 5;
  return { col: r % 2 === 0 ? 4 - k : k, row: 7 - r };
}
const ROWS = 9.4; // eight rows of squares and a taller row for the start zone and the pit
function slotOf(score) {
  if (score >= 1 && score <= 40) {
    const { col, row } = cellOf(score);
    return { x: ((col + 0.5) / 5) * 100, y: ((row + 0.5) / ROWS) * 100, zone: score };
  }
  const y = ((8 + 0.7) / ROWS) * 100;
  return score > 40 ? { x: 80, y, zone: "out" } : { x: 30, y, zone: "start" };
}

function renderTower(st) {
  const box = $("#tower");
  const g = st.game;
  if (!box || !g || !box.offsetParent) return;
  const t = TARGET();
  const now = scores(g);
  const pl = piles(g);
  const live = g.phase === "play" || (g.phase === "round_over" && !!S.stage.hold);
  const cells = [];
  for (let n = 1; n <= 40; n++) {
    const { col, row } = cellOf(n);
    cells.push(h("div", { class: `tw-cell${n % 5 === 0 ? " five" : ""}${n === t ? " goal" : ""}`, "data-key": `c${n}`, style: { "--c": col, "--r": row } }, n));
  }
  const spots = new Map();
  const stand = st.seats.map((_, i) => {
    const at = now[i];
    const to = Math.max(0, at + sumOf(pl[i]));
    const slot = slotOf(at);
    const list = spots.get(slot.zone) || [];
    list.push(i);
    spots.set(slot.zone, list);
    return { i, at, to, slot };
  });
  const pieces = stand.flatMap((m) => {
    const list = spots.get(m.slot.zone);
    const wide = m.slot.zone === "start" || m.slot.zone === "out";
    const dx = (list.indexOf(m.i) - (list.length - 1) / 2) * (wide ? 26 : list.length > 3 ? 11 : 15);
    const seat = st.seats[m.i];
    const out = [h("span", { class: `tw-pc p${m.i % 6}${m.at > t ? " out" : ""}${st.you.seat === m.i ? " me" : ""}`, "data-key": `pc${m.i}`, title: `${seat.name}: ${m.at}`, style: { left: `${m.slot.x}%`, top: `${m.slot.y}%`, "--dx": `${dx.toFixed(1)}px`, "--z": list.indexOf(m.i) } }, meeple(m.i))];
    if (live && m.to !== m.at) {
      const to = slotOf(m.to);
      out.push(h("span", { class: `tw-gh p${m.i % 6}${m.to > t ? " out" : ""}`, "data-key": `gh${m.i}`, title: `${seat.name} would be at ${m.to}`, style: { left: `${to.x}%`, top: `${to.y}%`, "--dx": `${(m.i - (st.seats.length - 1) / 2) * 5}px` } }));
    }
    return out;
  });
  const legend = stand.map((m) => {
    const seat = st.seats[m.i];
    const diff = live && m.to !== m.at;
    return h("div", { class: `tw-row p${m.i % 6}${m.at > t ? " out" : ""}`, "data-key": `row${m.i}` }, avatar(seat, seat.connected, !!seat.bot, m.i), h("span", { class: "nm" }, seat.name), h("b", { class: "num" }, m.at, diff ? h("small", {}, ` → ${m.to}`) : null));
  });
  morph(box, [
    h("div", { class: "tw-wall", "data-key": "wall" }, h("div", { class: "tw-board", "data-key": "board" }, cells, h("div", { class: "tw-zone start", "data-key": "start" }, "start"), h("div", { class: "tw-zone out", "data-key": "pit" }, `${t + 1}+`), pieces)),
    h("div", { class: "tw-legend", "data-key": "legend" }, legend),
  ]);
}

// ------------------------------------------------------------------ the players
function pileRow(pile) {
  const cards = pile.slice().sort((a, b) => rankOf(a) - rankOf(b) || a - b);
  return h("div", { class: "pile-row", "data-key": "pile", title: pile.length ? "Score pile (the same value twice cancels)" : "Nothing in the score pile yet" }, cards.length ? cards.map((c) => chipEl(c)) : h("span", { class: "pile-none" }, "no cards yet"));
}

function seatNode(st, g, i, tall) {
  const seat = st.seats[i];
  const { x, y, k } = polar(st, i, RX, RY);
  const bot = seat.bot ? botInfo(seat.bot) : null;
  const on = g.phase === "play" && g.actors.includes(i);
  const sub = bot ? bot.label : seat.autoplay ? "autopilot" : seat.connected ? (k === 0 ? "you" : "online") : "offline";
  const shown = g.hand_sizes[i];
  const pile = piles(g)[i];
  const mark = scores(g)[i];
  const sum = sumOf(pile);
  const to = Math.max(0, mark + sum);
  const play = g.phase === "play";
  const leads = g.phase === "play" && (g.trick.length ? g.trick[0][0] === i : g.turn === i);
  return h(
    "div",
    { class: `seat p${i % 6}${k === 0 ? " me" : ""}${on ? " turn" : ""}${mark > TARGET() ? " out" : ""}`, "data-key": `seat${i}`, "data-seat": i, style: { "--x": `${x}%`, "--y": `${y}%` } },
    h(
      "div",
      { class: "plate" },
      leads ? h("span", { class: "leadtag", title: "Leads this trick" }, "★") : null,
      h("div", { class: "who" }, avatar(seat, seat.connected, !!seat.bot, i), h("div", { class: "nm" }, h("b", {}, seat.name), h("small", {}, sub))),
      h(
        "div",
        { class: "nums" },
        h("span", { class: "marker num", title: `Marker on the board: ${mark}` }, mark, h("small", {}, `/${TARGET()}`)),
        h("span", { class: `gain num${sum > 0 ? " up" : sum < 0 ? " down" : ""}${play && to > TARGET() ? " danger" : ""}`, title: `The score pile is worth ${signed(sum)} (a marker never goes below 0)` }, signed(sum), h("small", {}, play && sum !== 0 ? ` → ${to}` : " pile")),
      ),
      pileRow(pile),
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
  const tall = ($("#felt")?.clientHeight ?? 0) >= 520; // the row of card backs only when there is room for it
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
  renderPiles(g);
  renderRoundPanel(st);
}

// The cards left aside (hidden) and the discard pile (everything that lost a trick or cancelled a pair).
function renderPiles(g) {
  const deck = $("#deck");
  if (deck) {
    morph(deck, g.aside > 0 ? [h("div", { class: "pile", "data-key": "pile", title: `${g.aside} cards were left out of this round's deal` }, backEl(), backEl()), h("div", { class: "cap", "data-key": "cap" }, `${g.aside} aside`)] : []);
  }
  const box = $("#discard");
  if (!box) return;
  const count = S.stage.hold ? S.stage.hold.discard : g.discard.length;
  const top = g.discard[count - 1];
  morph(box, [
    h("div", { class: `dpile${count ? "" : " empty"}`, "data-key": "dpile", title: `${count} discarded this round` }, count ? [count > 2 ? backEl("under") : null, top != null ? cardEl(top, { cls: "dtop", title: `Discarded: ${cardName(top, S.config.suits)}` }) : null] : null),
    h("div", { class: "cap", "data-key": "cap" }, count ? `Discard · ${count}` : "Discard"),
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
      h("h4", {}, `Round ${last.round} scored`, h("small", {}, `nobody is over ${TARGET()} yet`)),
      h(
        "table",
        { class: "rr" },
        h("thead", {}, h("tr", {}, h("th", {}, "Player"), h("th", {}, "Pile"), h("th", {}, "Gain"), h("th", {}, "Marker"))),
        h(
          "tbody",
          {},
          last.rows.map((r) =>
            h(
              "tr",
              { "data-key": `rr${r.seat}` },
              h("td", {}, h("span", { class: "nm2" }, avatar(st.seats[r.seat], true, !!st.seats[r.seat].bot, r.seat), nameOf(st, r.seat))),
              h("td", { class: "pl" }, h("span", { class: "pile-row flat" }, r.pile.length ? r.pile.map((c) => chipEl(c)) : h("span", { class: "pile-none" }, "—"))),
              h("td", { class: `pts ${r.gain >= 0 ? "up" : "down"}` }, signed(r.gain)),
              h("td", { class: "tot num" }, r.before, h("small", {}, " → "), r.score),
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
  if (led < 0) return "A Jester was led: play any card; the first card that is not a Jester sets the suit.";
  const must = me.legal.length < me.hand.length;
  const name = suitName(led);
  return must ? `Follow ${name} if you can. A Jester always goes.` : `You have no ${name}: play any card (it goes to whoever wins the trick).`;
}

// The dock never changes height: an invisible copy of the largest thing it can hold (the end-of-game buttons and the
// note under them) sits in the same grid cell as the real content and sets the height.
function dockSizer() {
  return h(
    "div",
    { class: "overbox sizer", "data-key": "sizer", "aria-hidden": "true" },
    h("div", { class: "bids" }, ["🏆 Show results", "📋 Score pad", "Play again", "Back to lobby"].map((t) => h("button", { class: "btn small", tabindex: "-1" }, t))),
    h("p", { class: "hint" }, "The host can start the next game."),
  );
}

export function renderDock(st) {
  const box = $("#dock");
  const g = st?.game;
  if (!box || !g) return;
  morph(box, [dockSizer(), ...dockContent(st, g)]);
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
  let text = "";
  let mine = false;
  if (!me) text = "You are watching this table.";
  else if (g.phase === "play" && me.my_turn) {
    text = followHint(g);
    mine = true;
  } else if (g.phase === "round_over") text = "Look at the scores. The next round is dealt in a moment.";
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
  const three = g.n_cards < 50;
  const cell = (c, cls = "") => {
    const absent = three && !isWild(c) && [-2, -1, 9].includes(rankOf(c));
    return h("span", { class: `cell s${suitOf(c)} ${cls}${gone.has(c) ? " gone" : ""}${mine.has(c) ? " held" : ""}${absent ? " absent" : ""}`, title: cardName(c, S.config.suits) }, num(rankOf(c)));
  };
  morph(box, [
    h(
      "div",
      { class: "tracker", "data-key": "trk" },
      h("h5", {}, "Cards played this round"),
      [0, 1, 2, 3].map((s) => h("div", { class: "trow" }, suitIcon(s), Array.from({ length: 12 }, (_, k) => cell(s * 12 + k)))),
      h("div", { class: "trow" }, [48, 49].map((c) => cell(c, "kn"))),
    ),
  ]);
}

export function ensureTableLayout(main) {
  main.replaceChildren(
    h(
      "div",
      { class: "table", id: "table" },
      h("div", { class: "status", id: "status" }),
      h("div", { class: "track", id: "track" }),
      h("aside", { class: "tower", id: "tower", "aria-label": "Score board" }),
      h("section", { class: "felt", id: "felt" }, h("div", { class: "felt-bg" }), h("div", { id: "deck", class: "deck" }), h("div", { id: "discard", class: "discard" }), h("div", { id: "slots" }), h("div", { id: "seats" }), h("div", { id: "roundpanel" }), h("div", { id: "tracker" })),
      h("div", { class: "dock", id: "dock" }),
      h("div", { class: "handbox", id: "handbox" }, h("div", { class: "hand", id: "hand" })),
    ),
  );
}
