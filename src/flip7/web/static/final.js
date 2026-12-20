// The score pad, the dialog that closes a game and the little celebrations.

import { h, openDialog } from "/static/shared/dom.js";
import { sfx } from "./sound.js";
import { calm, hooks, plural, S, send, signed } from "./state.js";
import { avatar, nameOf } from "./table.js";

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

const REASON = { stay: "stayed", bust: "busted", frozen: "frozen", active: "in" };

// The score pad: one row a round with what each player scored, and the running total.
export function showPad() {
  const st = S.state;
  const g = st?.game;
  if (!g) return;
  let close = () => {};
  const rows = g.history;
  const head = h("tr", {}, h("th", {}, "Round"), st.seats.map((s, i) => h("th", {}, h("span", { class: "nm2", style: { justifyContent: "center", display: "inline-flex", alignItems: "center", gap: "6px" } }, avatar(s, true, !!s.bot, i), s.name))));
  const body = rows.map((r) =>
    h(
      "tr",
      {},
      h("td", { class: "r" }, `${r.round}`, h("small", {}, r.reason === "flip7" ? "Flip 7" : r.reason === "exhausted" ? "no cards left" : "")),
      r.rows.map((c) => h("td", { class: c.status === "bust" ? "miss" : c.flip7 ? "hit" : "" }, h("b", {}, c.status === "bust" ? "0" : signed(c.points)), h("small", {}, c.flip7 ? "Flip 7!" : REASON[c.status] || ""), h("small", { class: "run" }, `${r.totals[c.seat]}`))),
    ),
  );
  const foot = h("tr", {}, h("td", { class: "r" }, "Total"), g.totals.map((v) => h("td", {}, v)));
  const empty = rows.length ? null : h("p", { class: "muted", style: { padding: "12px" } }, "No round has been scored yet.");
  close = openDialog(
    h(
      "div",
      { class: "modal pad" },
      h("div", { class: "rules-head" }, h("h2", {}, "Score pad"), h("button", { class: "icon-btn", onclick: () => close(), title: "Close" }, "✕")),
      h("p", { class: "sub" }, `Points banked each round, with the running total underneath. The first player past ${S.config.win_score} wins.`),
      h("div", { class: "pad-wrap" }, h("table", { class: "pad-t" }, h("thead", {}, head), h("tbody", {}, body), h("tfoot", {}, foot)), empty),
    ),
  );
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
  const winners = res.winners;
  const names = winners.map((i) => nameOf(st, i));
  const head = h("div", { class: "over-head" }, h("div", { class: "trophy" }, "🏆"), h("h2", {}, `${names[0]} wins!`), h("p", { class: "sub" }, `${res.scores[winners[0]]} points after ${plural(g.history.length, "round")}`));
  const busts = (i) => g.history.filter((r) => r.rows[i].status === "bust").length;
  const sevens = (i) => g.history.filter((r) => r.rows[i].flip7).length;
  const body = h(
    "div",
    { class: "rank-list" },
    res.order.map((i, pos) =>
      h("div", { class: `rank${winners.includes(i) ? " win" : ""}` }, h("span", { class: "pos" }, pos + 1), avatar(st.seats[i], true, !!st.seats[i].bot, i), h("b", {}, st.seats[i].name), h("small", {}, `${plural(busts(i), "bust")}${sevens(i) ? ` · ${sevens(i)}× Flip 7` : ""}`), h("span", { class: "tot num" }, winners.includes(i) ? "👑 " : "", res.scores[i])),
    ),
  );
  const actions = h(
    "div",
    { class: "actions" },
    h("button", { class: "btn ghost", onclick: hide }, "Look at the table"),
    h("button", { class: "btn", onclick: () => showPad() }, "📋 Score pad"),
    isHost ? h("button", { class: "btn", onclick: () => (hide(), send({ type: "to_lobby" })) }, "Back to lobby") : null,
    isHost ? h("button", { class: "btn primary", onclick: () => (hide(), send({ type: "play_again" })) }, "Play again") : h("span", { class: "waiting" }, "The host can start the next game"),
  );
  close = openDialog(h("div", { class: "modal over-modal" }, head, body, actions), { dismissable: false });
  sfx.win();
  confetti();
}

export function confetti() {
  if (calm.matches) return;
  const colors = ["#e2475a", "#f4bf12", "#3cb35a", "#2b7be0", "#27b3c4", "#ffffff"];
  for (let i = 0; i < 70; i++) {
    const bit = h("i", { class: "confetti", style: { left: `${Math.random() * 100}%`, background: colors[i % colors.length], borderRadius: i % 3 ? "2px" : "50%" } });
    fx().append(bit);
    bit.animate([{ transform: "translateY(-10vh) rotate(0deg)", opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 160}px, 105vh) rotate(${Math.random() * 720}deg)`, opacity: 0.9 }], { duration: 2200 + Math.random() * 1800, delay: Math.random() * 600, easing: "cubic-bezier(.3,.2,.5,1)" }).finished.then(() => bit.remove(), () => bit.remove());
  }
}

export function showReaction(msg) {
  const el = document.querySelector(`.lane[data-seat="${msg.seat}"] .avatar`) || document.querySelector(".brand");
  const r = el ? el.getBoundingClientRect() : { left: window.innerWidth / 2, top: 80, width: 0, height: 0 };
  const bit = h("div", { class: "reaction" }, msg.emoji);
  bit.style.left = `${r.left + r.width / 2}px`;
  bit.style.top = `${r.top}px`;
  fx().append(bit);
  bit.animate([{ transform: "translate(-50%,0) scale(0.6)", opacity: 0 }, { transform: "translate(-50%,-30px) scale(1.3)", opacity: 1, offset: 0.25 }, { transform: "translate(-50%,-110px) scale(1)", opacity: 0 }], { duration: 1800, easing: "ease-out" }).finished.then(() => bit.remove(), () => bit.remove());
}
