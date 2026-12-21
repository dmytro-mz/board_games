// Motion and sound for what just happened: floating numbers, dice, card reveals, banners. Everything here ends by itself.
import * as A from "./art.js";
import { cardFace } from "./cards.js";
import { S, card, hero, mySeat } from "./state.js";
import { sfx } from "./sound.js";
import { ICONS } from "./text.js";
import { reducedMotion } from "./app.js";

const $ = (id) => document.getElementById(id);
const later = (fn, ms) => setTimeout(fn, ms);
const stageK = () => ($("app").getBoundingClientRect().width || 1440) / 1440;

function at(el, dx = 0, dy = 0) {
  const s = $("app").getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const k = stageK();
  return [(r.left - s.left + r.width / 2) / k + dx, (r.top - s.top + r.height / 2) / k + dy];
}

function float(el, html, cls = "") {
  if (!el || reducedMotion()) return;
  const [x0, y] = at(el);
  const x = Math.min(x0, 1440 - 70);
  const f = document.createElement("div");
  f.className = `floater ${cls}`;
  f.style.left = `${x}px`;
  f.style.top = `${y}px`;
  f.innerHTML = html;
  $("tbl").append(f);
  later(() => f.remove(), 1500);
}

const playerEl = (seat) => document.querySelector(`.hero[data-seat="${seat}"]`);

// ------------------------------------------------------------------ reveals: a card that turns over in the middle of the board
let revealing = false;
const queue = [];
export function reveal(id, label, extra = "") {
  queue.push({ id, label, extra });
  if (!revealing) nextReveal();
}
function nextReveal() {
  const item = queue.shift();
  const w = $("revealw");
  if (!item || !w) {
    revealing = false;
    return;
  }
  revealing = true;
  const el = document.createElement("div");
  el.className = "reveal";
  el.innerHTML = `<div class="rcap">${item.label}</div><div class="rcard"><div class="rface">${cardFace(item.id)}</div></div>`;
  el.addEventListener("click", () => close());
  w.append(el);
  let done = false;
  const close = () => {
    if (done) return;
    done = true;
    el.classList.add("out");
    later(() => {
      el.remove();
      nextReveal();
    }, 260);
  };
  later(close, reducedMotion() ? 1000 : queue.length ? 1100 : 1900);
}

function banner(text, cls = "") {
  const w = $("revealw");
  if (!w || reducedMotion()) return;
  w.querySelectorAll(".banner").forEach((x) => x.remove());
  const b = document.createElement("div");
  b.className = `banner ${cls}`;
  b.textContent = text;
  w.append(b);
  later(() => b.remove(), 1700);
}

// ------------------------------------------------------------------ the events
const LEADN = { r: "red", b: "blue", p: "purple" };
export function playEvents(events, prev, next) {
  const g = next.game;
  const me = mySeat();
  let t = 0;
  const seen = {};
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
        later(() => sfx.token(), step("act", 120));
        break;
      case "broll":
        later(() => {
          sfx.dice();
          if (!reducedMotion()) {
            document.querySelectorAll("#dice .dcell").forEach((d, i) => {
              d.classList.add("rolling");
              d.style.animationDelay = `${i * 45}ms`;
              later(() => d.classList.remove("rolling"), 900 + i * 45);
            });
          }
        }, 60);
        break;
      case "brerolled":
        later(() => {
          sfx.dice();
          e.idx.forEach((i) => {
            const d = document.getElementById(`die-${i}`);
            d?.classList.add("rolling");
            later(() => d?.classList.remove("rolling"), 800);
          });
        }, 60);
        break;
      case "bresult": {
        const r = e.res;
        later(() => (r.sw ? sfx.sword() : sfx.shield()), 40);
        break;
      }
      case "bend":
        later(() => (e.won ? sfx.defeat() : sfx.shield()), 500);
        break;
      case "wound":
        later(() => (e.sev ? sfx.severe() : sfx.wound(), hit(e.s)), step("wound", 200));
        break;
      case "heal":
        later(() => sfx.heal(), step("heal", 200));
        break;
      case "fate":
      case "zff":
        if (e.e === "fate" || e.on) later(() => (sfx.fate(), e.s != null && hit(e.s)), step("fate", 250));
        break;
      case "war":
        later(() => {
          sfx.war();
          document.querySelector(".wt4")?.classList.add("pulse");
          later(() => document.querySelector(".wt4")?.classList.remove("pulse"), 1200);
        }, 200);
        break;
      case "mon_in":
        later(() => sfx.monster(), step("mon", 300));
        break;
      case "mon_flip":
        later(() => sfx.flip(), 80);
        break;
      case "ffcard":
        later(() => (sfx.flip(), reveal(e.card, `${hero(g.players[e.s].hero).name} draws a foul fate card`)), step("rev", 2500) + 150);
        break;
      case "invcard":
        later(() => (sfx.flip(), reveal(e.card, `${hero(g.players[e.s].hero).name} resolves an investigation card`)), step("rev", 2500) + 150);
        break;
      case "gfdraw":
        later(() => {
          sfx.draw();
          if (e.s === me && e.card) reveal(e.card, "You draw a good fortune card");
          else float(playerEl(e.s), `+1 ${A.sv("crown", 16, "#f0c860")}`, "up");
        }, step("rev", 2500) + 150);
        break;
      case "dev":
        later(() => (sfx.draw(), float(playerEl(e.s), `+1 ${A.sv("book", 16, "#9fb0c8")}`, "up")), step("dev", 300));
        break;
      case "charge":
        later(() => e.n > 0 && sfx.charge(), step("ch", 150));
        break;
      case "peek":
        if (e.s === me && e.cards) later(() => e.cards.forEach((c) => reveal(c, "You look at the top of the deck")), 100);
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
