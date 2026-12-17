// The dialog that closes a game and the little celebrations.

import { h, openDialog } from "/static/shared/dom.js";
import { sfx } from "./sound.js";
import { calm, hooks, plural, S, send } from "./state.js";
import { avatar } from "./table.js";

const overlay = () => document.getElementById("overlay");
const fx = () => document.getElementById("fx");

export function renderOverlay(force = false) {
  const st = S.state;
  const g = st?.game;
  const over = st?.status === "game_over" && g?.result;
  const due = S.ui.summaryAt && performance.now() >= S.ui.summaryAt;
  if (!over || S.ui.summaryHidden || (!due && !force && S.ui.summaryAt)) {
    if (overlay().firstChild && (!over || S.ui.summaryHidden)) overlay().replaceChildren();
    return;
  }
  if (overlay().firstChild) return;
  showFinal(st);
}

function showFinal(st) {
  const g = st.game;
  const res = g.result;
  const isHost = st.host === S.me;
  let close = () => {};
  const hide = () => {
    S.ui.summaryHidden = true;
    close();
    hooks.render();
  };
  const order = st.seats.map((_, i) => i).sort((a, b) => res.scores[b] - res.scores[a] || res.rows[b] - res.rows[a]);
  const names = res.winners.map((i) => st.seats[i].name);
  const tie = res.winners.length > 1;
  const bonus = (i) => {
    const bits = [];
    if (res.rows[i]) bits.push(`${plural(res.rows[i], "row")} +${res.rows[i] * S.config.scoring.row}`);
    if (res.cols[i]) bits.push(`${plural(res.cols[i], "column")} +${res.cols[i] * S.config.scoring.col}`);
    if (res.colors[i]) bits.push(`${plural(res.colors[i], "colour")} +${res.colors[i] * S.config.scoring.color}`);
    return bits.join(" · ") || "no bonuses";
  };
  const head = h("div", { class: "over-head" }, h("div", { class: "trophy" }, "🏆"), h("h2", {}, tie ? "A tie!" : `${names[0]} wins!`), h("p", { class: "sub" }, tie ? `${names.join(" and ")} share ${res.scores[res.winners[0]]} points.` : `${res.scores[res.winners[0]]} points`));
  const body = h(
    "div",
    { class: "results" },
    order.map((i, rank) =>
      h("div", { class: `result${res.winners.includes(i) ? " win" : ""}` }, h("div", { class: "r-head" }, h("span", { class: "rank" }, rank + 1), avatar(st.seats[i], true, !!st.seats[i].bot, i), h("b", {}, st.seats[i].name), h("span", { class: "r-total" }, res.winners.includes(i) ? "👑 " : "", res.scores[i])), h("div", { class: "r-note" }, bonus(i))),
    ),
    tie ? h("p", { class: "muted" }, "Tied players: the one with more complete rows wins; if that is equal too, the victory is shared.") : null,
  );
  const actions = h(
    "div",
    { class: "actions" },
    h("button", { class: "btn ghost", onclick: hide }, "Look at the boards"),
    isHost ? h("button", { class: "btn", onclick: () => (hide(), send({ type: "to_lobby" })) }, "Back to lobby") : null,
    isHost ? h("button", { class: "btn primary", onclick: () => (hide(), send({ type: "play_again" })) }, "Play again") : h("span", { class: "waiting" }, "The host can start the next game"),
  );
  close = openDialog(h("div", { class: "modal over-modal" }, head, body, actions), { dismissable: false });
  sfx.win();
  confetti();
}

export function confetti() {
  if (calm.matches) return;
  const colors = ["#1b75ae", "#f5ab1b", "#e24a3b", "#4fbcc6", "#ffffff"];
  for (let i = 0; i < 70; i++) {
    const bit = h("i", { class: "confetti", style: { left: `${Math.random() * 100}%`, background: colors[i % colors.length], borderRadius: i % 3 ? "2px" : "50%" } });
    fx().append(bit);
    bit.animate([{ transform: "translateY(-10vh) rotate(0deg)", opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 160}px, 105vh) rotate(${Math.random() * 720}deg)`, opacity: 0.9 }], { duration: 2200 + Math.random() * 1800, delay: Math.random() * 600, easing: "cubic-bezier(.3,.2,.5,1)" }).finished.then(
      () => bit.remove(),
      () => bit.remove(),
    );
  }
}

export function showReaction(msg) {
  const el = document.querySelector(`.board[data-seat="${msg.seat}"] .avatar`) || document.querySelector(".brand");
  const r = el ? el.getBoundingClientRect() : { left: window.innerWidth / 2, top: 80, width: 0, height: 0 };
  const bit = h("div", { class: "reaction" }, msg.emoji);
  bit.style.left = `${r.left + r.width / 2}px`;
  bit.style.top = `${r.top}px`;
  fx().append(bit);
  bit.animate([{ transform: "translate(-50%,0) scale(0.6)", opacity: 0 }, { transform: "translate(-50%,-30px) scale(1.3)", opacity: 1, offset: 0.25 }, { transform: "translate(-50%,-110px) scale(1)", opacity: 0 }], { duration: 1800, easing: "ease-out" }).finished.then(
    () => bit.remove(),
    () => bit.remove(),
  );
}
