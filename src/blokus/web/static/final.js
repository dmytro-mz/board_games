// The dialog that closes a game and the little celebrations.

import { h, openDialog } from "/static/shared/dom.js";
import { sfx } from "./sound.js";
import { calm, colorName, hooks, plural, S, send, variantOf } from "./state.js";
import { avatar } from "./table.js";

const overlay = () => document.getElementById("overlay");
const fx = () => document.getElementById("fx");
const minus = (n) => (n < 0 ? `−${-n}` : n > 0 ? `+${n}` : "0");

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

function colorLines(g, colors, st) {
  const bonusRows = [];
  const rows = colors.map((c) => {
    const sc = g.result.colors[c];
    const note = sc.done ? (sc.mono_last ? "all placed, single square last (+20)" : "all placed (+15)") : sc.left ? `${plural(sc.left, "square")} left` : "";
    bonusRows.push(sc);
    return h("tr", { class: `c${c}` }, h("td", { class: "lbl" }, h("i", { class: "cdot" }), colorName(c)), h("td", { class: "note" }, note), h("td", { class: "n" }, minus(sc.total)));
  });
  void st;
  return h("table", { class: "final-colors" }, h("tbody", {}, rows));
}

function showFinal(st) {
  const g = st.game;
  const res = g.result;
  const v = variantOf(st);
  const isHost = st.host === S.me;
  let close = () => {};
  const hide = () => {
    S.ui.summaryHidden = true;
    close();
    hooks.render();
  };
  let head;
  let body;
  if (res.puzzle) {
    head = h("div", { class: "over-head" }, h("div", { class: "trophy" }, res.solved ? "🏆" : "🧩"), h("h2", {}, res.solved ? "Solved!" : "No piece fits any more"), h("p", { class: "sub" }, res.solved ? `All ${res.pieces} pieces are on the board.` : `${res.placed} of ${res.pieces} pieces placed, ${plural(res.squares_left, "square")} left in the box. Take some pieces back and try another way.`));
    body = null;
  } else {
    const order = res.groups.map((grp, i) => ({ grp, i })).sort((a, b) => b.grp.total - a.grp.total);
    const names = res.winners.map((i) => res.groups[i].seats.map((s) => st.seats[s].name).join(" & "));
    const tie = res.winners.length > 1;
    const team = v.key === "teams";
    head = h("div", { class: "over-head" }, h("div", { class: "trophy" }, "🏆"), h("h2", {}, tie ? "A tie!" : `${names[0]} ${team ? "win" : "wins"}!`), h("p", { class: "sub" }, tie ? `${names.join(" and ")} share ${res.groups[res.winners[0]].total} points.` : `${res.groups[res.winners[0]].total} points`));
    body = h(
      "div",
      { class: "results" },
      order.map(({ grp, i }, rank) =>
        h(
          "div",
          { class: `result${res.winners.includes(i) ? " win" : ""}` },
          h("div", { class: "r-head" }, h("span", { class: "rank" }, rank + 1), grp.seats.map((s) => avatar(st.seats[s], true, !!st.seats[s].bot)), h("b", {}, grp.seats.map((s) => st.seats[s].name).join(" & ")), h("span", { class: "r-total" }, res.winners.includes(i) ? "👑 " : "", minus(grp.total))),
          colorLines(g, grp.colors, st),
        ),
      ),
      v.shared >= 0 ? h("p", { class: "muted" }, `The shared ${colorName(v.shared)} is not scored.`) : null,
    );
  }
  const actions = h(
    "div",
    { class: "actions" },
    h("button", { class: "btn ghost", onclick: hide }, res.puzzle && !res.solved ? "Keep trying" : "Look at the board"),
    isHost ? h("button", { class: "btn", onclick: () => (hide(), send({ type: "to_lobby" })) }, "Back to lobby") : null,
    isHost ? h("button", { class: "btn primary", onclick: () => (hide(), send({ type: "play_again" })) }, "Play again") : h("span", { class: "waiting" }, "The host can start the next game"),
  );
  close = openDialog(h("div", { class: "modal over-modal" }, head, body, actions), { dismissable: false });
  if (!res.puzzle || res.solved) {
    sfx.win();
    confetti();
  } else sfx.end();
}

export function confetti() {
  if (calm.matches) return;
  const colors = ["#2b6fe0", "#f4c21c", "#e2412f", "#2aa04a", "#ffffff"];
  for (let i = 0; i < 70; i++) {
    const bit = h("i", { class: "confetti", style: { left: `${Math.random() * 100}%`, background: colors[i % colors.length], borderRadius: i % 3 ? "2px" : "50%" } });
    fx().append(bit);
    bit.animate([{ transform: "translateY(-10vh) rotate(0deg)", opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 160}px, 105vh) rotate(${Math.random() * 720}deg)`, opacity: 0.9 }], { duration: 2200 + Math.random() * 1800, delay: Math.random() * 600, easing: "cubic-bezier(.3,.2,.5,1)" }).finished.then(() => bit.remove(), () => bit.remove());
  }
}

export function showReaction(msg) {
  const el = document.querySelector(`.pcard[data-seat="${msg.seat}"] .avatar`) || document.querySelector(".brand");
  const r = el ? el.getBoundingClientRect() : { left: window.innerWidth / 2, top: 80, width: 0, height: 0 };
  const bit = h("div", { class: "reaction" }, msg.emoji);
  bit.style.left = `${r.left + r.width / 2}px`;
  bit.style.top = `${r.top}px`;
  fx().append(bit);
  bit.animate([{ transform: "translate(-50%,0) scale(0.6)", opacity: 0 }, { transform: "translate(-50%,-30px) scale(1.3)", opacity: 1, offset: 0.25 }, { transform: "translate(-50%,-110px) scale(1)", opacity: 0 }], { duration: 1800, easing: "ease-out" }).finished.then(() => bit.remove(), () => bit.remove());
}
