// Motion and sound for what just happened: floating numbers, dice, card reveals, banners. Everything here ends by itself.
import * as A from "./art.js";
import { cardFace } from "./cards.js";
import { S, card, hero, mySeat } from "./state.js";
import { sfx } from "./sound.js";
import { ICONS } from "./text.js";
import { reducedMotion, stageScale } from "./app.js";
import { avatar, esc } from "./table.js";

const $ = (id) => document.getElementById(id);
const later = (fn, ms) => setTimeout(fn, ms);

function at(el, dx = 0, dy = 0) {
  const s = $("app").getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const k = stageScale();
  return [(r.left - s.left + r.width / 2) / k + dx, (r.top - s.top + r.height / 2) / k + dy];
}
const shown = (el) => !!el && el.getClientRects().length > 0;

/** A dialog, prompt, travel card or menu is open: floating numbers and banners would draw over it, so they are left out. */
function overlayOpen() {
  return !!($("modal")?.firstChild || $("popwrap")?.firstChild || document.querySelector("#dockw .dock:not(.wait), #dockw .ask, .backdrop, .menu"));
}

function float(el, html, cls = "") {
  if (!shown(el) || reducedMotion() || overlayOpen()) return;
  const [x0, y] = at(el);
  const x = Math.min(x0, $("app").offsetWidth - 70);
  const f = document.createElement("div");
  f.className = `floater ${cls}`;
  f.style.left = `${x}px`;
  f.style.top = `${y}px`;
  f.innerHTML = html;
  $("tbl").append(f);
  later(() => f.remove(), 1500);
}

const playerEl = (seat) => document.querySelector(`.hero[data-seat="${seat}"]`);

// ------------------------------------------------------------------ reveals: a card that turns over beside the board
// A reveal sits over the player column, under every dock and dialog, lasts at most 1.4 s (less while others wait), at
// most three wait (the oldest goes first), and they are dropped when a decision of yours opens or the turn passes.
// A click or Escape dismisses the one showing.
const queue = [];
let cur = null;
let gen = 0;
export function reveal(id, label) {
  queue.push({ id, label });
  while (queue.length > 3) queue.shift();
  if (!cur) nextReveal();
}
function nextReveal() {
  const item = queue.shift();
  const w = $("revealw");
  if (!item || !w) {
    cur = null;
    return;
  }
  const el = document.createElement("div");
  el.className = "reveal";
  el.title = "Click to dismiss";
  el.innerHTML = `<div class="rcap">${item.label}</div><div class="rcard"><div class="rface">${cardFace(item.id)}</div></div>`;
  const entry = { el, done: false, timer: 0 };
  entry.close = () => {
    if (entry.done) return;
    entry.done = true;
    clearTimeout(entry.timer);
    el.classList.add("out");
    later(() => {
      el.remove();
      if (cur === entry) nextReveal();
    }, 260);
  };
  el.addEventListener("click", entry.close);
  w.append(el);
  cur = entry;
  entry.timer = later(entry.close, reducedMotion() ? 1000 : queue.length ? 900 : 1400);
}
/** Dismiss the reveal or battle result on show (Escape); false when there is none. */
export function dismissReveal() {
  if (fight) {
    fight.close();
    return true;
  }
  if (!cur || cur.done) return false;
  cur.close();
  return true;
}
/** Drop every reveal, shown, waiting or scheduled. */
export function clearReveals() {
  gen++;
  queue.length = 0;
  if (cur) {
    cur.done = true;
    clearTimeout(cur.timer);
    cur.el.remove();
    cur = null;
  }
  fights.length = 0;
  fight?.drop();
}
/** A reveal a little later, unless the reveals were cleared in between. */
function revealLater(ms, fn) {
  const g = gen;
  later(() => g === gen && fn(), ms);
}

function banner(text, cls = "") {
  const w = $("revealw");
  if (!w || reducedMotion() || overlayOpen()) return;
  w.querySelectorAll(".banner").forEach((x) => x.remove());
  const b = document.createElement("div");
  b.className = `banner ${cls}`;
  b.textContent = text;
  w.append(b);
  later(() => b.remove(), 1700);
}

// ------------------------------------------------------------------ flights: one-off, transform and opacity only, under 0.7 s
/** A new monster flies from the war track to its obstacle zone, which gives a small bump when it lands. */
function monsterFlight(reg) {
  const from = document.querySelector(".wt4");
  const zone = document.querySelector(`.zone4[data-key="z-${reg}"]`);
  if (reducedMotion() || !shown(from) || !shown(zone)) return;
  const [x0, y0] = at(from);
  const [x1, y1] = at(zone);
  const f = document.createElement("div");
  f.className = "flyer";
  f.innerHTML = A.sv("monster", 30, "#f0c890");
  f.style.left = `${x1}px`;
  f.style.top = `${y1}px`;
  $("tbl").append(f);
  const a = f.animate(
    [
      { transform: `translate(-50%,-50%) translate(${x0 - x1}px, ${y0 - y1}px) scale(.6)`, opacity: 0 },
      { opacity: 1, offset: 0.15 },
      { transform: `translate(-50%,-50%) translate(${(x0 - x1) / 2}px, ${(y0 - y1) / 2 - 60}px) scale(1.25)`, offset: 0.55 },
      { transform: "translate(-50%,-50%) scale(1)", opacity: 1, offset: 0.9 },
      { transform: "translate(-50%,-50%) scale(.8)", opacity: 0 },
    ],
    { duration: 620, easing: "ease-in-out" },
  );
  a.onfinish = a.oncancel = () => {
    f.remove();
    zone.animate([{ transform: "scale(1)" }, { transform: "scale(1.07)" }, { transform: "scale(1)" }], { duration: 260, easing: "ease-out" });
  };
}

/** The token that just landed on a space of the sheet in the tray (when the tray shows that hero). */
function slotTok(next, seat, row, which) {
  if (reducedMotion() || seat !== (mySeat() ?? next.game.turn.seat)) return null;
  const r = document.querySelector(`#tray .arow5[data-key="ar-${row}"]`);
  return r?.querySelector(which) ?? null;
}
const DROP = [
  { transform: "translateY(-26px) scale(1.7)", opacity: 0 },
  { transform: "translateY(2px) scale(.92)", opacity: 1, offset: 0.6 },
  { transform: "translateY(-3px) scale(1.04)", offset: 0.8 },
  { transform: "none", opacity: 1 },
];
const SHAKE = [
  { transform: "translateY(-22px) scale(1.6)", opacity: 0 },
  { transform: "none", opacity: 1, offset: 0.4 },
  { transform: "translateX(-3px) rotate(-8deg)", offset: 0.55 },
  { transform: "translateX(3px) rotate(7deg)", offset: 0.7 },
  { transform: "translateX(-2px) rotate(-4deg)", offset: 0.85 },
  { transform: "none", opacity: 1 },
];
const land = (el, frames, ms) => el?.animate(frames, { duration: ms, easing: "ease-out" });

// ------------------------------------------------------------------ a battle that was over in one step
// With nothing to decide, a battle starts and ends inside one update and the battle dialog never opens. Then a card over
// the board tells what happened, written from the events: the enemy, the dice, the totals, what it brought. It blocks
// nothing, goes away by itself (or on a click or Escape), and several of them wait for each other.
const fights = [];
let fight = null;
const LAND = 900; // a die's tumble (game.css)
const STAT = [["att", "sw", "sword", "#f08b95"], ["def", "sh", "shield", "#8cc3f2"], ["sp", "sp", "ritual", "#c9a8ff"]];

/** The battles that ended in these events and whose last roll or totals no dialog has shown. */
function unseenBattles(events, prev) {
  const open = [];
  const out = [];
  const bt = prev.game.bt;
  if (bt) open.push({ s: bt.who, enemy: bt.enemy, title: bt.title, dice: bt.dice, token: bt.token, fresh: false, got: [] });
  for (const e of events) {
    const b = open.at(-1);
    if (e.e === "battle") open.push({ s: e.s, enemy: e.enemy, title: e.title, dice: [], token: e.token, fresh: true, got: [] });
    else if (!b) continue;
    else if (e.e === "broll" || e.e === "brerolled") Object.assign(b, { dice: e.dice, fresh: true });
    else if (e.e === "bmod" || e.e === "ability") b.fresh = true;
    else if (e.e === "bresult") b.res = e.res;
    else if (e.e === "bend") {
      b.won = e.won;
      open.pop();
      if (b.fresh && b.res) out.push(b);
    } else if (e.s === b.s) b.got.push(e);
  }
  return out;
}

const GOT = { wound: (e) => (e.sev ? ICONS.ws() : ICONS.w()), fate: () => ICONS.ff(), delay: () => "delayed", gfdraw: () => A.sv("crown", 16, "#f0c860"), dev: () => A.sv("book", 16, "#cfd8e6") };
function gotHtml(got) {
  const sum = {};
  for (const e of got) if (e.e === "vp" || e.e === "gold" || e.e === "lead") sum[e.e === "lead" ? e.c : e.e] = (sum[e.e === "lead" ? e.c : e.e] || 0) + e.n;
  const amounts = Object.entries(sum).filter(([, n]) => n).map(([k, n]) => `<span>${n > 0 ? "+" : "−"}${Math.abs(n)} ${k === "vp" ? "VP" : ICONS[k]()}</span>`);
  return [...amounts, ...got.filter((e) => GOT[e.e] && !e.flip).map((e) => `<span>${GOT[e.e](e)}</span>`)].join("");
}

function nextFight() {
  const b = fights.shift();
  const root = $("pnl");
  if (!b || !root) return;
  const mine = b.s === mySeat();
  const who = hero(S.state.game.players[b.s].hero);
  const heroId = S.state.game.players[b.s].hero;
  const dice = b.dice.map((d, i) => `<span class="dcell${reducedMotion() ? "" : " rolling"}" style="animation-delay:${i * 45}ms">${A.die(d.f, d.s === "h" ? heroId : null, 56)}</span>`).join("");
  const stats = STAT.filter(([need]) => b.enemy[need]).map(([need, have, icon, col]) => `<span class="bst ${b.res[have] >= b.enemy[need] ? "ok" : "bad"}">${A.glyph(icon, col, 20)}<b>${b.res[have]}</b><small>/ ${b.enemy[need]}</small></span>`).join("");
  const end = b.token ? (b.won ? "Defeated!" : "It stands its ground") : "The battle is over";
  const el = document.createElement("div");
  el.className = `bres${mine ? " mine" : ""}`;
  el.title = "Click to dismiss";
  el.setAttribute("role", "status");
  el.innerHTML = `<div class="brh">${avatar(heroId, 40, 25)}<b>${who.name}</b><span>${b.token ? "fights" : "in the battle of"}</span><b>${esc(b.title)}</b></div><div class="brd">${dice}</div>
<div class="brr"${reducedMotion() ? "" : ` style="animation-delay:${LAND + b.dice.length * 45}ms"`}><div class="brs">${stats}</div><div class="bre ${b.won ? "ok" : ""}">${end}</div><div class="brg">${gotHtml(b.got)}</div></div>`;
  const me = { drop() {
    clearTimeout(me.timer);
    el.remove();
    if (fight === me) fight = null;
  }, close() {
    if (el.classList.contains("out")) return;
    el.classList.add("out");
    clearTimeout(me.timer);
    me.timer = later(() => {
      me.drop();
      nextFight();
    }, 220);
  } }; // fmt: skip
  el.addEventListener("click", me.close);
  root.append(el);
  me.timer = later(me.close, fights.length ? 2600 : mine ? 4600 : 3200);
  fight = me;
}
function showFights(list) {
  fights.push(...list);
  while (fights.length > 3) fights.shift();
  if (!fight) nextFight();
}

/** The totals (and a prompt that follows from them) appear when the dice have landed, not while they tumble. */
function landing(ms) {
  if (reducedMotion()) return;
  const els = [document.querySelector(".v-battle"), $("dockw")].filter(Boolean);
  els.forEach((x) => x.classList.add("landing"));
  later(() => els.forEach((x) => x.classList.remove("landing")), ms);
}

// ------------------------------------------------------------------ the events
const LEADN = { r: "red", b: "blue", p: "purple" };
export function playEvents(events, prev, next) {
  const g = next.game;
  const me = mySeat();
  let lag = 0; // what follows from a roll waits for the dice to land
  let rolled = 0;
  const later = (fn, ms) => setTimeout(fn, ms + lag);
  const seen = {};
  const unseen = unseenBattles(events, prev);
  if (unseen.length) showFights(unseen);
  const step = (kind, ms = 130) => {
    const d = seen[kind] ?? 0;
    seen[kind] = d + ms;
    return d;
  };
  for (const e of events) {
    switch (e.e) {
      case "gold":
        later(() => (float(playerEl(e.s)?.querySelector(".res.gold"), `${e.n > 0 ? "+" : ""}${e.n} ${ICONS.gold()}`, e.n > 0 ? "up" : "down"), e.n > 0 ? sfx.coin() : sfx.spend()), step("gold"));
        break;
      case "lead":
        later(() => (float(playerEl(e.s)?.querySelector(".rrow"), `${e.n > 0 ? "+" : ""}${e.n} ${ICONS[e.c]()}`, e.n > 0 ? "up" : "down"), e.n > 0 ? sfx.lead() : sfx.spend()), step("lead", 170));
        break;
      case "proof":
        later(() => (float(playerEl(e.s)?.querySelector(".rrow"), `${e.n > 0 ? "+" : ""}${e.n} ${ICONS[e.c + "p"]()}`, "up"), e.n > 0 && sfx.proof()), step("proof", 220));
        break;
      case "vp":
        later(() => (float(playerEl(e.s)?.querySelector(".vp"), `${e.n > 0 ? "+" : ""}${e.n} VP`, e.n > 0 ? "up vp" : "down vp"), e.n > 0 ? sfx.vp() : sfx.loseVp()), step("vp", 260) + 120);
        break;
      case "turn":
        later(() => banner(e.s === me ? "Your turn" : `${hero(g.players[e.s].hero).name}'s turn`, e.s === me ? "mine" : ""), 100);
        break;
      case "move":
        later(() => sfx.travel(), 60);
        break;
      case "action":
        later(() => (sfx.token(), land(slotTok(next, e.s, e.r, ".tok.act"), DROP, 480)), step("act", 120));
        break;
      case "broll":
        rolled = LAND + e.dice.length * 45;
        landing(rolled + 60);
        later(() => {
          sfx.dice();
          if (!reducedMotion()) {
            document.querySelectorAll(".v-battle #dice .dcell").forEach((d, i) => {
              d.classList.add("rolling");
              d.style.animationDelay = `${i * 45}ms`;
              setTimeout(() => d.classList.remove("rolling"), LAND + i * 45);
            });
          }
        }, 60);
        break;
      case "brerolled":
        rolled = LAND;
        landing(LAND + 60);
        later(() => {
          sfx.dice();
          e.idx.forEach((i) => {
            const d = document.getElementById(`die-${i}`);
            d?.classList.add("rolling");
            setTimeout(() => d?.classList.remove("rolling"), LAND);
          });
        }, 60);
        break;
      case "bresult": {
        const r = e.res;
        lag += rolled;
        rolled = 0;
        later(() => (r.sw ? sfx.sword() : sfx.shield()), 40);
        break;
      }
      case "bend":
        later(() => (e.won ? sfx.defeat() : sfx.shield()), 500);
        break;
      case "wound":
        later(() => (e.sev ? sfx.severe() : sfx.wound(), hit(e.s), land(slotTok(next, e.s, e.r, ".sp.ac > svg"), SHAKE, 600)), step("wound", 200));
        break;
      case "heal":
        later(() => sfx.heal(), step("heal", 200));
        break;
      case "fate":
      case "zff":
        if (e.e === "fate" || e.on) later(() => (sfx.fate(), e.s != null && hit(e.s), e.e === "fate" && land(slotTok(next, e.s, e.r, ".sp.ff > svg"), DROP, 520)), step("fate", 250));
        break;
      case "war":
        later(() => {
          sfx.war();
          document.querySelector(".wt4")?.classList.add("pulse");
          setTimeout(() => document.querySelector(".wt4")?.classList.remove("pulse"), 1200);
        }, 200);
        break;
      case "mon_in":
        later(() => (sfx.monster(), monsterFlight(e.reg)), step("mon", 300));
        break;
      case "mon_flip":
        later(() => sfx.flip(), 80);
        break;
      case "ffcard":
        revealLater(lag + step("rev", 400) + 150, () => (sfx.flip(), reveal(e.card, `${hero(g.players[e.s].hero).name} draws a foul fate card`)));
        break;
      case "invcard":
        revealLater(lag + step("rev", 400) + 150, () => (sfx.flip(), reveal(e.card, `${hero(g.players[e.s].hero).name} resolves an investigation card`)));
        break;
      case "gfdraw":
        revealLater(lag + step("rev", 400) + 150, () => {
          sfx.draw();
          if (e.s === me && e.card) reveal(e.card, "You draw a good fortune card");
          else float(playerEl(e.s), `+1 ${A.sv("crown", 16, "#f0c860")}`, "up");
        });
        break;
      case "dev":
        later(() => (sfx.draw(), float(playerEl(e.s), `+1 ${A.sv("book", 16, "#9fb0c8")}`, "up")), step("dev", 300));
        break;
      case "charge":
        later(() => e.n > 0 && sfx.charge(), step("ch", 150));
        break;
      case "peek":
        if (e.s === me && e.cards) revealLater(lag + 100, () => e.cards.forEach((c) => reveal(c, "You look at the top of the deck")));
        break;
      case "side":
      case "support":
      case "main_done":
        later(() => sfx.quest(), 100);
        break;
      case "quest":
        later(() => sfx.draw(), 100);
        break;
      case "delay":
        later(() => (sfx.delay(), float(playerEl(e.s), "zZz", "down")), 100);
        break;
      case "ability":
        later(() => sfx.select(), 50);
        break;
      case "final":
        later(() => banner("Final round!", "fin"), 300);
        break;
      case "over":
        later(() => (e.winner === me ? sfx.fanfare() : sfx.lose()), 600);
        break;
      case "offer":
        later(() => sfx.chat(), 50);
        break;
    }
  }
}

function hit(seat) {
  const el = playerEl(seat);
  if (!el) return;
  el.classList.add("hit");
  later(() => el.classList.remove("hit"), 600);
}

export function showReaction(msg) {
  if (msg.seat == null) return;
  S.reacts[msg.seat] = msg.emoji;
  S.hooks.render();
  sfx.chat();
  const el = playerEl(msg.seat);
  if (el) float(el.querySelector(".av"), `<span style="font-size:34px">${msg.emoji}</span>`, "emoji");
  later(() => {
    delete S.reacts[msg.seat];
    S.hooks.render();
  }, 4000);
}
