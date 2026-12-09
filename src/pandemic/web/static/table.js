// The card piles beside the board, and the reveals that play draws, epidemics and infections out one card at a time,
// the way they happen at a real table. The game state is already final when a reveal starts: the map holds back the
// cubes a card hasn't reached yet (S.ui.fx.pending), the dock hides the drawn cards until they land
// (S.ui.fx.pendHand), and the piles show the counts of the moment (S.ui.stage.view).
import { cityScreen } from "./board.js";
import { CITIES, DNAME } from "./data.js";
import { S, g, infectionRate, mySeat } from "./store.js";
import { sfx } from "./sound.js";
import { $, cardHtml, cardName, clamp, glyph, icon, isEv, plural, reduced, setHtml } from "./ui.js";

let hooks = { changed() {}, piles() {}, map() {}, hand() {} };
export function initTable(h) {
  hooks = h;
}

const ST = () => S.ui.stage;
export const staging = () => ST().queue.length > 0;

/* ================================================================ piles */
export function pileView() {
  const game = g();
  const v = ST().view;
  return {
    pdeck: v ? v.pdeck : game.player_deck,
    pdisc: v ? v.pdisc : game.player_discard,
    ideck: v ? v.ideck : game.infection_deck,
    idisc: v ? v.idisc : game.infection_discard,
  };
}

// The pile you play from next: the player deck when you draw, the infection deck when you go on infecting.
export function readyPile() {
  const game = g();
  const seat = mySeat();
  if (!game || seat == null || game.result || game.current !== seat || game.waiting_for !== seat) return null;
  if (S.state.seats[seat]?.autoplay) return null;
  if (game.step === "draw") return { pile: "pdeck", label: "Draw 2" };
  if (game.over_limit != null || game.forecast) return null;
  if (game.step === "epidemic") return { pile: "ideck", label: "Intensify" };
  if (game.step === "infect") return { pile: "ideck", label: game.quiet_night ? "Quiet night" : `Infect ${infectionRate()}` };
  return null;
}

function miniPlayer(c) {
  if (!c) return '<span class="mini empty"></span>';
  if (c === "epidemic") return '<span class="mini epi"><span class="bio">☣︎</span><span>Epidemic</span></span>';
  if (isEv(c)) return `<span class="mini event">${icon("event", 12)}<span>${cardName(c)}</span></span>`;
  return `<span class="mini ${CITIES[c].color}"><span>${CITIES[c].name}</span></span>`;
}

function miniInf(id) {
  if (!id) return '<span class="mini empty"></span>';
  return `<span class="mini inf">${glyph(CITIES[id].color, 10)}<span>${CITIES[id].name}</span></span>`;
}

const PLAYER_BACK = `<span class="cback p">${icon("cards", 40)}</span>`;
const INF_BACK = '<span class="cback i"><span>☣︎</span></span>';

export function renderPiles() {
  const el = $("#piles");
  if (!el || !g()) return;
  const v = pileView();
  const r = readyPile();
  const go = (k) => (r?.pile === k ? `<span class="go">${r.label}</span>` : "");
  const on = (k) => (r?.pile === k ? "ready" : "");
  const pd = v.pdisc;
  const id = v.idisc;
  setHtml(
    el,
    `<div class="pg"><span class="pg-l">Player cards</span><div class="pg-row">
      <button class="pile deck ${on("pdeck")} ${v.pdeck ? "" : "out"}" id="pdeck" title="Player deck: ${plural(v.pdeck, "card")}, about ${Math.floor(v.pdeck / 2)} turns" aria-label="Player deck, ${plural(v.pdeck, "card")}${r?.pile === "pdeck" ? ": draw 2 cards" : ""}">${PLAYER_BACK.replace("40", "18")}<b class="cnt">${v.pdeck}</b>${go("pdeck")}</button>
      <button class="pile" id="pdisc" title="Player discard pile" aria-label="Player discard pile, ${plural(pd.length, "card")}">${miniPlayer(pd[pd.length - 1])}<b class="cnt">${pd.length}</b></button>
    </div></div>
    <div class="pg"><span class="pg-l">Infection</span><div class="pg-row">
      <button class="pile deck inf ${on("ideck")} ${v.ideck ? "" : "out"}" id="ideck" title="Infection deck: ${plural(v.ideck, "card")}" aria-label="Infection deck, ${plural(v.ideck, "card")}${r?.pile === "ideck" ? `: ${r.label}` : ""}">${INF_BACK}<b class="cnt">${v.ideck}</b>${go("ideck")}</button>
      <button class="pile" id="idisc" title="Infection discard pile" aria-label="Infection discard pile, ${plural(id.length, "card")}">${miniInf(id[id.length - 1])}<b class="cnt">${id.length}</b></button>
    </div></div>
    ${staging() ? `<button class="btn small skip" id="stage-skip" title="Show the result now (Esc)">${icon("skip", 14)}Skip</button>` : ""}`,
  );
}

/* ================================================================ reveal queue */
const STAGED = new Set(["draw", "epidemic", "intensify", "infect_step", "quiet_night"]);
const live = new Set(); // running animations, finished at once by Skip
const waits = new Set();
let idle = [];

// Later batches waiting behind this one: play faster so the table never lags far behind the game.
const pace = () => (ST().queue.length > 1 ? 0.45 : 1);

function wait(ms) {
  if (ST().skip) return Promise.resolve();
  return new Promise((res) => {
    const w = { res, t: setTimeout(() => (waits.delete(w), res()), ms * pace()) };
    waits.add(w);
  });
}

function anim(el, frames, ms, opts = {}) {
  if (ST().skip || !el) return Promise.resolve();
  const a = el.animate(frames, { duration: ms * pace(), easing: "cubic-bezier(.25,.8,.25,1)", fill: "forwards", ...opts, delay: (opts.delay || 0) * pace() });
  live.add(a);
  return a.finished.catch(() => {}).finally(() => live.delete(a));
}

export function skipStage() {
  const st = ST();
  if (!st.queue.length) return false;
  st.skip = true;
  for (const a of [...live]) a.finish();
  for (const w of [...waits]) {
    clearTimeout(w.t);
    waits.delete(w);
    w.res();
  }
  return true;
}

export function resetStage() {
  skipStage();
  ST().queue.length = 0;
  ST().view = null;
  S.ui.fx.pending = {};
  S.ui.fx.pendHand = [];
}

export const whenIdle = () => (staging() ? new Promise((r) => idle.push(r)) : Promise.resolve());

function pend(e, sign) {
  const fx = S.ui.fx;
  const p = ((fx.pending ||= {})[e.city] ||= {});
  p[e.color] = Math.max(0, (p[e.color] || 0) + sign * e.placed);
}

function unpend(e) {
  if (!e._pend) return;
  e._pend = false;
  pend(e, -1);
}

// Queue the card moments of one state update. Returns the events the reveal plays (their sounds and flashes too).
export function stageEvents(events, prev, next) {
  const st = ST();
  if (!prev || !next || reduced() || document.hidden || !events.some((e) => STAGED.has(e.kind))) return new Set();
  const used = new Set();
  const steps = [];
  let phase = false;
  let group = null;
  for (const e of events) {
    switch (e.kind) {
      case "draw":
        steps.push({ t: "draw", e });
        used.add(e);
        break;
      case "epidemic":
        steps.push({ t: "epi", e });
        used.add(e);
        phase = true;
        group = null;
        break;
      case "intensify":
        steps.push({ t: "intensify", e });
        used.add(e);
        break;
      case "infect_step":
        phase = true;
        group = null;
        used.add(e);
        break;
      case "quiet_night":
        steps.push({ t: "quiet", e });
        used.add(e);
        break;
      case "infect":
      case "prevented":
      case "outbreak":
        if (e.setup || !phase) break;
        if (e.kind !== "outbreak" && !e.via) {
          group = { t: "hit", e, chain: [] };
          steps.push(group);
        } else if (group) group.chain.push(e);
        else break;
        used.add(e);
        if (e.kind === "infect") {
          e._pend = true;
          pend(e, 1);
        }
        break;
    }
  }
  if (!steps.length) return used;
  const hand = [];
  for (const s of steps) if (s.t === "draw" && s.e.seat === mySeat()) hand.push(...s.e.cards.filter((c) => c && c !== "epidemic"));
  S.ui.fx.pendHand = [...(S.ui.fx.pendHand || []), ...hand];
  const view = { pdeck: prev.player_deck, pdisc: [...prev.player_discard], ideck: prev.infection_deck, idisc: [...prev.infection_discard] };
  st.queue.push({ steps, events: [...used], hand, view, focus: [], lines: [], tail: [] });
  if (st.queue.length === 1) st.view = view;
  if (!st.running) requestAnimationFrame(run);
  return used;
}

function finish(b) {
  for (const e of b.events) unpend(e);
  const left = [...(S.ui.fx.pendHand || [])];
  for (const c of b.hand) {
    const i = left.indexOf(c);
    if (i >= 0) left.splice(i, 1);
  }
  S.ui.fx.pendHand = left;
}

async function run() {
  const st = ST();
  if (st.running || !st.queue.length) return;
  st.running = true;
  try {
    while (st.queue.length) {
      const b = st.queue[0];
      // far behind (fast bots): the oldest reveal is skipped so the table catches up
      const behind = st.queue.length > 2;
      st.view = b.view;
      Object.assign(S.ui.fx, { focus: [], lines: [] });
      hooks.changed();
      if (!behind) {
        for (const s of b.steps) {
          if (st.skip) break;
          // a card still on its way to a pile lands before the deck is shuffled or the next turn's cards come
          if (s.t !== "hit") await Promise.all(b.tail.splice(0));
          await PLAY[s.t](s, b);
        }
      }
      await Promise.all(b.tail.splice(0));
      finish(b);
      st.queue.shift();
      if (st.skip && !st.queue.length) break;
    }
  } finally {
    st.running = false;
    st.skip = false;
    st.view = null;
    st.queue.length = 0;
    live.clear();
    const fly = $("#fly");
    if (fly) fly.innerHTML = "";
    hooks.changed();
    for (const r of idle.splice(0)) r();
  }
}

/* ================================================================ animation pieces */
const CW = 96;
const CH = 132;
const rectOf = (sel) => {
  const el = typeof sel === "string" ? $(sel) : sel;
  const r = el?.getBoundingClientRect();
  return r && r.width && r.left < innerWidth && r.right > 0 ? r : null;
};
const at = (x, y, s) => ({ transform: `translate(${x}px, ${y}px) scale(${s})` });
const atRect = (r) => at(r.left, r.top, r.width / CW);
const FLIP = [{ transform: "rotateY(0deg)" }, { transform: "rotateY(180deg)" }];

function flier(front, back) {
  const el = document.createElement("div");
  el.className = "flier";
  el.innerHTML = `<div class="fl-in"><div class="fl-face fl-back">${back}</div><div class="fl-face fl-front">${front || back}</div></div>`;
  $("#fly").append(el);
  return el;
}

function infFront(id) {
  const c = CITIES[id];
  return `<span class="icard"><span class="ic-top">${glyph(c.color, 14)}Infection</span><b>${c.name}</b><span class="ic-col">${DNAME[c.color]}</span></span>`;
}

function banner(title, sub, cls = "") {
  const B = rectOf("#board");
  if (!B || ST().skip) return () => Promise.resolve();
  const el = document.createElement("div");
  el.className = `banner ${cls}`;
  el.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ""}`;
  el.style.left = `${B.left + B.width / 2}px`;
  el.style.top = `${B.top + Math.min(B.height * 0.3, 160)}px`;
  $("#fly").append(el);
  anim(el, [{ opacity: 0, transform: "translate(-50%, -50%) scale(.85)" }, { opacity: 1, transform: "translate(-50%, -50%) scale(1)" }], 240);
  return () => anim(el, [{ opacity: 1 }, { opacity: 0 }], 260).then(() => el.remove());
}

function bump(k) {
  const el = $(`.trk[data-t="${k}"]`);
  if (!el) return;
  el.classList.remove("bump");
  void el.offsetWidth;
  el.classList.add("bump");
}

async function playDraw(step, b) {
  const { seat, cards } = step.e;
  const deck = rectOf("#pdeck");
  const B = rectOf("#board");
  const mine = seat === mySeat();
  const land = (c) => {
    if (c === "epidemic") {
      b.view.pdisc = [...b.view.pdisc, "epidemic"];
      hooks.piles();
    } else if (mine && c) {
      const left = [...(S.ui.fx.pendHand || [])];
      left.splice(left.indexOf(c), 1);
      S.ui.fx.pendHand = left;
      b.hand.splice(b.hand.indexOf(c), 1);
      hooks.hand();
    }
  };
  b.view.pdeck -= cards.length;
  hooks.piles();
  if (!deck || !B) {
    cards.forEach(land);
    return;
  }
  const s = clamp((B.height * 0.46) / CH, 0.7, 1.35);
  const w = CW * s;
  const gap = 18;
  const x0 = B.left + B.width / 2 - (cards.length * w + (cards.length - 1) * gap) / 2;
  const y = B.top + B.height * 0.42 - (CH * s) / 2;
  const els = cards.map((c) => flier(c ? cardHtml(c) : null, PLAYER_BACK));
  const spot = (i) => at(x0 + i * (w + gap), y, s);
  sfx.card();
  await Promise.all(
    els.map((el, i) =>
      Promise.all([
        anim(el, [atRect(deck), spot(i)], 560, { delay: i * 160 }),
        cards[i] ? anim(el.firstElementChild, FLIP, 560, { delay: i * 160 }) : null,
      ]),
    ),
  );
  const epi = cards.includes("epidemic");
  if (epi) {
    sfx.epidemic();
    els.forEach((el, i) => cards[i] === "epidemic" && el.classList.add("boom"));
  }
  await wait(epi ? 1500 : 750);
  await Promise.all(
    els.map(async (el, i) => {
      const c = cards[i];
      const dest = c === "epidemic" ? rectOf("#pdisc") : mine && c ? rectOf(`#hand .pcard[data-card="${c}"]`) : rectOf(`#team .pl[data-i="${seat}"]`);
      const from = spot(i);
      if (dest) await anim(el, [from, atRect(dest)], 480, { delay: i * 120 });
      else await anim(el, [{ ...from, opacity: 1 }, { ...at(x0 + i * (w + gap), y - 70, s * 0.8), opacity: 0 }], 420, { delay: i * 120 });
      land(c);
      el.remove();
    }),
  );
}

async function playEpi(step) {
  const e = step.e;
  sfx.epidemic();
  bump("ir");
  const done = banner(
    `<span class="bio">☣︎</span> Epidemic ${e.number} of ${g().epidemics}`,
    `<b>Increase:</b> ${e.rate} cities per turn now · <b>Infect:</b> the bottom card of the infection deck gets 3 cubes`,
    "epi",
  );
  await wait(1700);
  await done();
}

// One infection card: off the deck, face up beside its city, the cubes land, onto the discard pile.
async function playHit(step, b) {
  const e = step.e;
  const id = e.city;
  const deck = rectOf("#ideck");
  const B = rectOf("#board");
  b.view.ideck = Math.max(0, b.view.ideck - 1);
  hooks.piles();
  if (!deck || !B) {
    reveal(step, b);
    b.view.idisc = [...b.view.idisc, id];
    return;
  }
  const el = flier(infFront(id), INF_BACK);
  const p = cityScreen(id);
  const s = 0.62;
  const w = CW * s;
  const h = CH * s;
  let x = p.x + 24;
  if (x + w > B.right - 56) x = p.x - 24 - w;
  const y = clamp(p.y - h / 2, B.top + 6, B.bottom - h - 6);
  sfx.card();
  await Promise.all([anim(el, [atRect(deck), at(x, y, s)], 600), anim(el.firstElementChild, FLIP, 600)]);
  const boom = reveal(step, b);
  if (boom) el.classList.add("hot");
  await wait(boom ? 1400 : e.kind === "prevented" ? 800 : 550);
  // onto the discard pile while the next card is already being turned over
  const dst = rectOf("#idisc");
  b.tail.push(
    anim(el, [at(x, y, s), dst ? atRect(dst) : { ...at(x, y - 40, s), opacity: 0 }], 440).then(() => {
      b.view.idisc = [...b.view.idisc, id];
      hooks.piles();
      el.remove();
    }),
  );
}

function reveal(step, b) {
  const fx = S.ui.fx;
  const all = [step.e, ...step.chain];
  const flash = [];
  let boom = false;
  for (const e of all) {
    if (e.kind === "infect") unpend(e);
    flash.push(e.city);
    if (e.kind === "outbreak") {
      boom = true;
      for (const t of e.to) b.lines.push([e.city, t]);
    }
  }
  const safe = step.e.kind === "prevented";
  b.focus.push(step.e.city);
  Object.assign(fx, { focus: [...b.focus], lines: [...b.lines], flash: [...new Set(flash)], flashAt: performance.now(), flashKind: boom ? "" : safe ? "safe" : "inf" });
  (boom ? sfx.outbreak : safe ? sfx.treat : sfx.infect)();
  if (boom) bump("ob");
  hooks.map();
  return boom;
}

async function playIntensify(step, b) {
  const n = step.e.cities.length;
  const from = rectOf("#idisc");
  const to = rectOf("#ideck");
  const done = banner("Intensify", "The infection discard pile is shuffled and put on top of the infection deck: these cities come back first.", "epi");
  await wait(700);
  b.view.idisc = [];
  hooks.piles();
  if (from && to && n) {
    await Promise.all(
      Array.from({ length: Math.min(n, 8) }, async (_, i) => {
        const el = flier(null, INF_BACK);
        await anim(el, [atRect(from), { transform: `translate(${(from.left + to.left) / 2}px, ${Math.min(from.top, to.top) - 50 - (i % 3) * 8}px) scale(${from.width / CW}) rotate(${(i % 2 ? 1 : -1) * 12}deg)` }, atRect(to)], 620, { delay: i * 90 });
        el.remove();
      }),
    );
  }
  b.view.ideck += n;
  hooks.piles();
  await wait(500);
  await done();
}

async function playQuiet() {
  sfx.event();
  const done = banner("One Quiet Night", "No cities are infected this time.");
  await wait(1300);
  await done();
}

const PLAY = { draw: playDraw, epi: playEpi, hit: playHit, intensify: playIntensify, quiet: playQuiet };

if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => document.hidden && skipStage());
