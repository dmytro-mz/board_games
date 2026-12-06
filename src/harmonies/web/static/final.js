// The dialogs that sit on top of the table (choosing a Nature's Spirit, the final scores), the score pad and the small
// celebrations.

import { h, morph, openDialog } from "/static/shared/dom.js";
import { cardEl } from "./cards.js";
import { cubeSvg, tokenSvg } from "./pieces.js";
import { cardText, showCard } from "./rules.js";
import { sfx } from "./sound.js";
import { $, calm, card, cap, hooks, plural, S, send, seatName, viewSeat } from "./state.js";
import { avatar, renderBoardOnly } from "./table.js";

const overlay = () => document.getElementById("overlay");
const fx = () => document.getElementById("fx");
let closeSpirit = null;
let shownOver = false;

const ROWS = [
  ["trees", "Trees", "green"],
  ["mountains", "Mountains", "gray"],
  ["fields", "Fields", "yellow"],
  ["buildings", "Buildings", "red"],
  ["water", "Water", "blue"],
];

function waterLabel(st, part, side) {
  return side === "A" ? `River of ${part.water_note}` : plural(part.water_note, "island");
}

// ------------------------------------------------------------------ the score pad
export function renderScorePanel(st) {
  const box = $("#scorepanel");
  const g = st.game;
  if (!box || !g) return;
  box.classList.toggle("open", S.ui.scoreOpen);
  const v = viewSeat(st);
  const players = g.players;
  const best = Math.max(...players.map((p) => p.score));
  const pick = S.ui.lit && S.ui.lit.seat === v ? S.ui.lit.category : null;
  const lit = (cat) => () => {
    S.ui.lit = pick === cat ? null : { seat: v, category: cat };
    hooks.render();
  };
  const head = h("tr", {}, h("th", {}), st.seats.map((seat, i) => h("th", { class: `c-${seat.color}${i === v ? " viewing" : ""}`, title: seat.name }, avatar(seat, true, !!seat.bot))));
  const line = (label, get, cls = "", onclick = null, key = "") =>
    h("tr", { class: `${cls}${onclick ? " pick" : ""}${key && pick === key ? " on" : ""}`, onclick }, h("td", { class: "lbl" }, label), players.map((p, i) => h("td", { class: `n${i === v ? " viewing" : ""}` }, get(p, i))));
  const rows = ROWS.map(([key, label, color]) => line([tokenSvg(color, 20), label, key === "water" ? h("small", {}, g.side === "A" ? " river" : " islands") : null], (p) => h("span", {}, p.parts[key], key === "water" ? h("small", { class: "note" }, ` ${waterLabel(st, p.parts, g.side)}`) : null), "hab", lit(key), key));
  const pad = h(
    "table",
    { class: "pad" },
    h("thead", {}, head),
    h(
      "tbody",
      {},
      h("tr", { class: "sub" }, h("td", { colspan: players.length + 1 }, "Landscapes (tap a row to see it on the board)")),
      rows,
      line("Landscapes", (p) => p.landscape, "tot"),
      h("tr", { class: "sub" }, h("td", { colspan: players.length + 1 }, "Animals")),
      line([cubeSvg(18), "Animal cards"], (p) => p.parts.animals),
      g.spirits ? line("Nature's Spirit", (p) => (p.parts.spirit == null ? "–" : p.parts.spirit)) : null,
      line("Total", (p) => h("b", {}, p.score), "grand"),
    ),
  );
  morph(box, [h("div", { class: "rail-head" }, h("span", {}, "Score pad"), h("button", { class: "icon-btn close-score", onclick: () => ((S.ui.scoreOpen = false), renderScorePanel(S.state)), title: "Close" }, "✕")), pad, g.solo ? soloBox(st, g) : null]);
}

function soloBox(st, g) {
  const sc = S.config.scoring;
  const total = g.players[0].score;
  const next = sc.suns.find(([floor]) => floor > total);
  const earned = [...sc.suns].reverse().find(([floor]) => total >= floor);
  return h("div", { class: "solo-box" }, h("b", {}, earned ? `${"☀".repeat(Math.min(8, earned[1]))} ${earned[1]}` : "No suns yet"), h("small", {}, next ? `${next[0] - total} more points for ${next[1]} suns` : "The top rating!"));
}

// ------------------------------------------------------------------ dialogs
export function renderOverlay(force = false) {
  const st = S.state;
  const g = st?.game;
  const needSpirit = !!(g && g.me?.choose_spirit);
  if (needSpirit) return openSpirit(st);
  if (closeSpirit) {
    closeSpirit();
    closeSpirit = null;
  }
  const over = st?.status === "game_over" && g?.result;
  const due = S.ui.summaryAt && performance.now() >= S.ui.summaryAt;
  if (!over || S.ui.summaryHidden || (!due && !force && S.ui.summaryAt)) {
    if (overlay().firstChild && (!over || S.ui.summaryHidden)) overlay().replaceChildren();
    if (!over) shownOver = false;
    return;
  }
  if (overlay().firstChild) return;
  showFinal(st);
}

function openSpirit(st) {
  if (closeSpirit) return;
  const g = st.game;
  const options = g.players[st.you.seat].spirit_options || [];
  const box = h(
    "div",
    { class: "modal spirit-modal" },
    h("h2", {}, "Choose your Nature's Spirit"),
    h("p", { class: "sub" }, "You keep one and return the other to the box. A Spirit is settled like an animal; it scores for your landscapes at the end, but only once its cube is on your board."),
    h("div", { class: "spirit-options" }, options.map((id) => h("div", { class: "spirit-opt", "data-key": `so${id}` }, cardEl(card(id), { key: `sp${id}`, cls: "big" }), h("p", { class: "rule" }, card(id).rule), h("p", { class: "muted" }, cardText(card(id)).replace(card(id).rule, "")), h("button", { class: "btn primary", onclick: () => ((S.ui.pending = true), send({ type: "action", action: { type: "spirit", card: id } })) }, `Keep the ${card(id).name}`)))),
  );
  closeSpirit = openDialog(box, { dismissable: false });
}

function showFinal(st) {
  const g = st.game;
  const res = g.result;
  const isHost = st.host === S.me;
  const players = st.seats.map((seat, i) => ({ seat, i, sc: res.scores[i] }));
  const win = res.winners;
  const head = h("tr", {}, h("th", {}), players.map(({ seat, i }) => h("th", { class: `c-${seat.color}${win.includes(i) ? " win" : ""}` }, h("div", {}, win.includes(i) ? "👑" : "", avatar(seat, true, !!seat.bot)), h("small", {}, seat.name))));
  const line = (label, get, cls = "") => h("tr", { class: cls }, h("td", { class: "lbl" }, label), players.map((p) => h("td", { class: win.includes(p.i) ? "win" : "" }, get(p.sc, p.i))));
  const water = (sc) => {
    const w = sc.landscapes.water;
    return h("span", {}, w.points, h("small", {}, w.kind === "river" ? ` river ${w.length}` : ` ${plural(w.count, "island")}`));
  };
  const body = [
    h("tr", { class: "sub" }, h("td", { colspan: players.length + 1 }, "Landscapes")),
    ...ROWS.slice(0, 4).map(([key, label, color]) => line([tokenSvg(color, 22), label], (sc) => sc.landscapes[key].points)),
    line([tokenSvg("blue", 22), g.side === "A" ? "Water: river" : "Water: islands"], water),
    h("tr", { class: "sub" }, h("td", { colspan: players.length + 1 }, "Animals")),
    line([cubeSvg(18), "Animal cards"], (sc) => h("span", {}, sc.animals.reduce((a, x) => a + x.points, 0), h("small", {}, ` ${plural(sc.cubes, "cube")}`))),
    g.spirits ? line("Nature's Spirit", (sc) => (sc.spirit ? h("span", {}, sc.spirit.points, h("small", {}, ` ${card(sc.spirit.card).name}`)) : "–")) : null,
    line("Total", (sc) => h("b", { class: "count", "data-to": sc.total }, "0"), "grand"),
  ];
  const names = win.map((i) => seatName(st, i)).join(" & ");
  const solo = g.solo;
  const title = solo ? `${res.scores[0].total} points` : `${names} ${win.length > 1 ? "share the victory" : "wins"}!`;
  const suns = solo ? res.rating : null;
  const sub = solo ? `${"☀".repeat(Math.min(10, suns.suns))} ${plural(suns.suns, "sun")}` : win.length > 1 ? "A tie in points and in animals settled." : `${res.scores[win[0]].total} points`;
  let close = () => {};
  const hide = () => {
    S.ui.summaryHidden = true;
    close();
    hooks.render();
  };
  const box = h(
    "div",
    { class: "modal over-modal" },
    h("div", { class: "over-head" }, h("div", { class: "trophy" }, solo ? "🌄" : "🏆"), h("h2", {}, title), h("p", { class: "sub" }, sub), solo ? h("p", { class: "solo-detail" }, `Score ${suns.score_suns} ☀ · board ${g.side} +${suns.face}${suns.spirit ? ` · Spirit +${suns.spirit}` : ""}`) : null),
    h("div", { class: "pad-scroll" }, h("table", { class: "final" }, h("thead", {}, head), h("tbody", {}, body))),
    h("div", { class: "actions" }, h("button", { class: "btn ghost", onclick: hide }, "Look at the boards"), isHost ? h("button", { class: "btn", onclick: () => (hide(), send({ type: "to_lobby" })) }, "Back to lobby") : null, isHost ? h("button", { class: "btn primary", onclick: () => (hide(), send({ type: "play_again" })) }, "Play again") : h("span", { class: "waiting" }, "The host can start the next game")),
  );
  close = openDialog(box, { dismissable: false });
  shownOver = true;
  sfx.win();
  confetti();
  box.querySelectorAll(".count").forEach((el, i) => {
    const to = Number(el.dataset.to);
    if (calm.matches) return void (el.textContent = String(to));
    const t0 = performance.now() + 250 + i * 120;
    const step = () => {
      const k = Math.min(1, Math.max(0, (performance.now() - t0) / 900));
      el.textContent = String(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

export function confetti() {
  if (calm.matches) return;
  const colors = ["#f7c32f", "#35a4d6", "#8dc03f", "#dd4b3b", "#fff6df", "#a8683a"];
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

export { cap, renderBoardOnly, showCard };
