// A player's place: name and points, tokens, the cards bought (stacked by colour, only the top of each visible),
// the reserved cards and the nobles. The same markup is the big board (mine) and the small ones in the rail.

import { h, s } from "/static/shared/dom.js";
import { addBack, canAddBack, removeBack, selectCard } from "./actions.js";
import { backEl, cardEl, nobleEl, zoomNoble } from "./cards.js";
import { chip, gem } from "./sprite.js";
import { cap, legalActions, S } from "./state.js";

const GEMS = [0, 1, 2, 3, 4];

export function avatar(seat, online, bot, i = 0) {
  const label = bot ? "🤖" : (seat.name || "?").trim().charAt(0).toUpperCase();
  return h("span", { class: `avatar s${i} ${bot ? "" : online ? "online" : "offline"}` }, label);
}

function tokenSlot(st, seat, c, mine) {
  const g = st.game;
  const n = g.players[seat].tokens[c];
  const returning = mine && g.phase === "return" && g.me?.my_turn;
  const back = returning ? S.ui.back[c] : 0;
  const can = returning && (canAddBack(st, c) || back > 0);
  return h(
    "div",
    {
      class: `tkslot${n ? "" : " zero"}${can ? " can" : ""}${back ? " backing" : ""}`,
      "data-slot": `tok:${seat}:${c}`,
      "data-key": `tk${c}`,
      title: `${cap(c === 5 ? "gold" : S.config.gem_names[c])}: ${n}`,
      onclick: can ? () => (canAddBack(st, c) ? addBack(st, c) : removeBack(c)) : null,
    },
    chip(c),
    h("b", { class: "tkn" }, n),
    back ? h("i", { class: "tkback", onclick: (e) => (e.stopPropagation(), removeBack(c)) }, `−${back}`) : null,
  );
}

function stack(st, seat, c) {
  const p = st.game.players[seat];
  const cards = p.cards.filter((id) => S.config.cards[id].bonus === c);
  const bars = cards.map((id) => {
    const spec = S.config.cards[id];
    return h("div", { class: `mini g${c}${S.hold.has(`card:${id}`) ? " held" : ""}`, "data-slot": `card:${id}`, "data-key": `m${id}`, title: `${spec.points} point${spec.points === 1 ? "" : "s"}` }, spec.points ? h("b", {}, spec.points) : null);
  });
  return h("div", { class: `stack g${c}`, "data-key": `st${c}` }, h("div", { class: "stack-head" }, gem(c, "gem"), h("b", {}, p.bonus[c])), h("div", { class: "bars" }, bars));
}

function hand(st, seat, mine) {
  const g = st.game;
  const p = g.players[seat];
  const myTurn = mine && g.me?.my_turn && g.phase === "play";
  const slots = [];
  for (let i = 0; i < S.config.hand_limit; i++) {
    const r = p.reserved[i];
    let inner = null;
    let cls = "";
    let click = null;
    if (r) {
      if (r.card != null) {
        inner = cardEl(r.card);
        const buy = myTurn && legalActions(st).some((a) => a.type === "buy" && a.from === "reserve" && a.index === i);
        if (mine) {
          cls = buy ? " can-buy" : "";
          if (S.ui.sel?.kind === "reserve" && S.ui.sel.index === i) cls += " sel";
          click = () => selectCard({ kind: "reserve", index: i });
        }
      } else {
        inner = backEl(r.level, "", `rsv:${seat}:${i}`);
      }
      if (S.hold.has(`rsv:${seat}:${i}`)) cls += " held";
    }
    slots.push(h("div", { class: `hslot${r ? "" : " empty"}${cls}`, "data-key": `h${i}`, onclick: click }, inner));
  }
  return h("div", { class: "hand" }, slots);
}

export function panelEl(st, seat, { big = false } = {}) {
  const g = st.game;
  const p = g.players[seat];
  const info = st.seats[seat];
  const mine = st.you.seat === seat;
  const turn = g.phase !== "over" && g.current === seat;
  const win = g.phase === "over" && g.result?.winners.includes(seat);
  const tokens = [0, 1, 2, 3, 4, 5].map((c) => tokenSlot(st, seat, c, mine));
  const total = p.tokens.reduce((a, b) => a + b, 0);
  return h(
    "div",
    { class: `pb s${seat}${big ? " big" : ""}${turn ? " on" : ""}${win ? " win" : ""}`, "data-seat": seat, "data-key": `pb${seat}` },
    h(
      "div",
      { class: "pb-head" },
      avatar(info, info.connected, !!info.bot, seat),
      h("div", { class: "pb-name" }, h("b", {}, info.name), h("small", {}, mine ? "you" : info.bot ? "bot" : info.connected ? "" : "offline")),
      h("div", { class: "pb-score", title: `${p.points} prestige points`, "data-slot": `score:${seat}` }, s("svg", { class: "crown", viewBox: "0 0 24 24" }, s("use", { href: "#crown" })), p.points),
    ),
    h("div", { class: "pb-tokens" }, tokens, h("span", { class: `tk-total${total > S.config.token_limit ? " over" : ""}`, title: "Tokens in hand (at most 10 at the end of a turn)" }, `${total}/${S.config.token_limit}`)),
    h("div", { class: "pb-engine" }, GEMS.map((c) => stack(st, seat, c))),
    h("div", { class: "pb-low" }, hand(st, seat, mine), h("div", { class: "pb-nobles" }, p.nobles.map((n) => {
      const el = nobleEl(n, { cls: "sm" });
      el.onclick = () => zoomNoble(n);
      return el;
    }))),
  );
}
