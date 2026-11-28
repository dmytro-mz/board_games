import { frameLoop, gameBase, leaveRoom, NAME_KEY, socketUrl, TOKEN_KEY } from "/static/shared/platform.js";
import { copyText, h, morph, openDialog, s, toast } from "/static/shared/dom.js";
import { COLORS, devSvg, exy, hxy, installDefs, islandSvg, pct, resIcon, roadPiece, robberPiece, robberSpot, setBoard, townPiece, VB, vxy } from "./board.js";
import { costRow, showRules } from "./rules.js";
import { getVolume, isMuted, setMuted, setVolume, sfx, unlockAudio } from "./sound.js";

// The turn timer only draws frames while a timer is running (`tickTimer`, kicked after every render).
const kickTimer = frameLoop(tickTimer, () => S.timer.endAt && S.state?.status === "playing");

const BASE = gameBase(import.meta.url); // /g/<key>/: this game's server routes
const RES = ["lumber", "brick", "wool", "grain", "ore"];
const RES_NAME = { lumber: "Lumber", brick: "Brick", wool: "Wool", grain: "Grain", ore: "Ore" };
const DEV_TEXT = {
  knight: "Move the robber and steal a card.",
  victory: "1 victory point (kept secret).",
  road_building: "Build 2 roads for free.",
  plenty: "Take any 2 resources from the bank.",
  monopoly: "Take every card of one resource from all other players.",
};
const SUMMARY_DELAY = 1600;

const app = document.getElementById("app");
const overlay = document.getElementById("overlay");
const URL_TOKEN = takeTokenFromUrl();

const S = {
  config: { reactions: [], layouts: [], board: null, costs: {}, dev_names: {}, colors: [] },
  token: URL_TOKEN || localStorage.getItem(TOKEN_KEY) || newToken(),
  name: localStorage.getItem(NAME_KEY) || "",
  code: null,
  ws: null,
  retry: 0,
  reconnectTimer: null,
  connected: false,
  fatal: null,
  me: null,
  bots: [],
  log: [],
  state: null,
  ui: freshUi(),
  timer: { endAt: 0, total: 0, lastTick: 0 },
  islandKey: "",
};
localStorage.setItem(TOKEN_KEY, S.token);

function freshUi() {
  return { mode: null, robberHex: null, sideOpen: false, unread: 0, menu: false, summaryHidden: false, summaryAt: 0, pending: false, hot: null, dialog: null };
}

function takeTokenFromUrl() {
  const params = new URLSearchParams(location.search);
  const t = params.get("me");
  if (!t || !/^[0-9a-f]{16,64}$/.test(t)) return null;
  history.replaceState({}, "", location.pathname);
  return t;
}

function newToken() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

const ADJECTIVES = ["Brave", "Salty", "Sunny", "Windy", "Golden", "Quiet", "Clever", "Lucky", "Busy", "Hardy"];
const NOUNS = ["Settler", "Shepherd", "Miner", "Builder", "Sailor", "Farmer", "Mason", "Woodcutter", "Trader", "Pioneer"];
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const suggestName = () => `${pick(ADJECTIVES)} ${pick(NOUNS)}`;

function saveName(name) {
  name = (name || "").trim().slice(0, 20);
  if (!name) return S.name;
  S.name = name;
  localStorage.setItem(NAME_KEY, name);
  return name;
}

const $ = (sel) => document.querySelector(sel);
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const seatName = (st, seat) => st.seats[seat]?.name || "?";
const colorOf = (st, seat) => st.seats[seat]?.color || S.config.colors[seat] || "white";
const botInfo = (key) => S.bots.find((b) => b.key === key);
const total = (cards) => Object.values(cards || {}).reduce((a, b) => a + b, 0);
const can = (hand, what) => Object.entries(S.config.costs[what] || {}).every(([r, n]) => (hand?.[r] || 0) >= n);
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

// ------------------------------------------------------------------ routing + socket
function router() {
  const match = location.pathname.match(/\/r\/([A-Za-z0-9]{4,8})\/?$/);
  overlay.replaceChildren();
  if (match) enterRoom(match[1].toUpperCase());
  else leaveRoom();
}
window.addEventListener("popstate", router);

function brandMark(cls = "") {
  return h(
    "span",
    { class: `brand-mark ${cls}` },
    s("svg", { viewBox: "-1.1 -1.1 2.2 2.2" }, s("polygon", { points: "0,-1 0.866,-0.5 0.866,0.5 0,1 -0.866,0.5 -0.866,-0.5", fill: "#e8c56a", stroke: "#f6e7b8", "stroke-width": 0.12 }), s("path", { d: "M -0.32 0.42 V 0.0 L 0 -0.28 L 0.32 0.0 V 0.42 Z", fill: "#d33a2c", stroke: "#8e1f16", "stroke-width": 0.06 })),
  );
}

function logo() {
  return h("div", { class: "logo small" }, brandMark("logo-mark"), h("span", { class: "logo-word" }, "New Shores"));
}

async function enterRoom(code) {
  closeSocket();
  Object.assign(S, { code, state: null, log: [], fatal: null, me: null, connected: false, retry: 0 });
  S.ui = freshUi();
  document.title = `New Shores · ${code}`;
  if (!S.name && !URL_TOKEN) await askName(`Join table ${code}`);
  buildShell();
  connect();
}

function connect() {
  const ws = new WebSocket(socketUrl(BASE, S.code));
  S.ws = ws;
  ws.onopen = () => ws.send(JSON.stringify({ type: "hello", token: S.token, name: S.name }));
  ws.onmessage = (e) => onMessage(JSON.parse(e.data));
  ws.onclose = () => {
    if (S.ws !== ws) return;
    S.connected = false;
    renderConn();
    if (S.fatal) return;
    const delay = Math.min(8000, 400 * 2 ** S.retry++);
    S.reconnectTimer = setTimeout(connect, delay);
  };
}

function closeSocket() {
  clearTimeout(S.reconnectTimer);
  const ws = S.ws;
  S.ws = null;
  if (ws) ws.close();
}

function send(msg) {
  if (S.ws && S.ws.readyState === WebSocket.OPEN) S.ws.send(JSON.stringify(msg));
  else toast("Not connected. Reconnecting…", true);
}

function act(action) {
  S.ui.mode = null;
  S.ui.robberHex = null;
  S.ui.pending = true;
  send({ type: "action", action });
  render();
}

function onMessage(msg) {
  switch (msg.type) {
    case "welcome":
      S.me = msg.you;
      S.bots = msg.bots;
      S.log = msg.log;
      S.connected = true;
      S.retry = 0;
      renderConn();
      renderFeed();
      break;
    case "state":
      applyState(msg);
      break;
    case "log":
      S.log.push(msg.entry);
      appendFeed(msg.entry);
      if (msg.entry.kind === "chat" && msg.entry.member !== S.me) {
        sfx.chat();
        if (!S.ui.sideOpen && window.matchMedia("(max-width: 1100px)").matches) {
          S.ui.unread++;
          renderTop();
        }
      }
      break;
    case "react":
      showReaction(msg);
      break;
    case "error":
      S.ui.pending = false;
      toast(msg.message, true);
      sfx.error();
      if (S.state) render();
      break;
    case "fatal":
      S.fatal = msg.message;
      closeSocket();
      app.replaceChildren(h("div", { class: "center-msg" }, h("div", {}, logo(), h("h2", {}, msg.message), h("p", {}, "Tables close a while after everyone has left."), h("button", { class: "btn primary big", onclick: () => leaveRoom() }, "Back to the start"))));
      break;
  }
}

// ------------------------------------------------------------------ state + animation
function applyState(next) {
  const prev = S.state;
  const events = next.event?.events || [];
  const live = prev && next.seq === prev.seq + 1 && !document.hidden && prev.game && next.game && prev.status !== "lobby";
  const before = live ? snapshot(prev) : null;
  S.state = next;
  S.ui.pending = false;
  if (!prev) renderFeed();
  const g = next.game;
  if (g && g.time_left != null) {
    S.timer.endAt = performance.now() + g.time_left * 1000;
    S.timer.total = g.time_total;
  } else S.timer.endAt = 0;
  kickTimer();
  if (next.status !== prev?.status) {
    S.ui.summaryHidden = false;
    S.ui.summaryAt = next.status === "game_over" && prev?.status === "playing" ? performance.now() + SUMMARY_DELAY : 0;
    if (S.ui.summaryAt) setTimeout(renderOverlay, S.ui.summaryAt - performance.now() + 20);
  }
  const fresh = next.event?.kind === "game_start";
  if ((fresh || next.status !== "playing") && S.ui.closeDiscard) S.ui.closeDiscard();
  if (fresh) S.ui = { ...freshUi(), sideOpen: S.ui.sideOpen, unread: S.ui.unread };
  const me = g?.me;
  if (!me?.my_turn) S.ui.mode = null;
  if (g?.phase !== "robber") S.ui.robberHex = null;
  if (S.ui.mode && !modeSpots(g, S.ui.mode).length) S.ui.mode = null;
  render();
  if (fresh && !document.hidden) {
    sfx.horn();
    setTimeout(sfx.shuffle, 300);
    dropIn();
  }
  if (before) animate(before, events, next);
  afterApply(prev, next);
}

function afterApply(prev, next) {
  const was = prev?.game?.me;
  const now = next.game?.me;
  const phase = next.game?.phase;
  const started = now?.my_turn && ["roll", "setup_settlement"].includes(phase) && !(was?.my_turn && prev.game.phase === phase);
  if (started) {
    setTimeout(sfx.turn, 300);
    if (document.hidden) document.title = "🔔 Your turn! · New Shores";
  }
  if (now?.discard && !was?.discard) setTimeout(() => openDiscard(), 700);
  if (!now?.discard && S.ui.closeDiscard) S.ui.closeDiscard(); // the autopilot discarded for us (timer)
  if (now?.answer && !was?.answer) sfx.offer();
  if (prev?.status === "playing" && next.status === "game_over") {
    const r = next.game.result;
    setTimeout(() => {
      if (next.you.seat === r.winner) {
        sfx.fanfare();
        confetti();
      } else if (next.you.seat != null) sfx.lose();
      else sfx.badge();
    }, 600);
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && S.code) document.title = `New Shores · ${S.code}`;
});

// Where things were before this state (for flights that start at an old position).
function snapshot(prev) {
  return { robber: prev.game.robber };
}

function boardPoint(x, y) {
  const r = $("#board")?.getBoundingClientRect();
  if (!r) return null;
  return { x: r.left + ((x - VB.x) / VB.w) * r.width, y: r.top + ((y - VB.y) / VB.h) * r.height, unit: r.width / VB.w };
}

function centre(el) {
  const r = el?.getBoundingClientRect();
  return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
}

// Where a seat's cards go: my own hand slot, else their player card.
function seatTarget(st, seat, res = null) {
  if (seat === st.you.seat) {
    const slot = res ? $(`.hand .rcard[data-res="${res}"]`) : $(".hand");
    const c = centre(slot);
    if (c) return c;
  }
  return centre($(`.pcard[data-seat="${seat}"] .pc-cards`)) || centre($(`.pcard[data-seat="${seat}"]`));
}

function flyCard(from, to, { res = null, dev = null, back = false, delay = 0, dur = 650 } = {}) {
  if (!from || !to || calm.matches) return;
  const el = h("div", { class: `fly-card ${back ? "back" : ""} ${res ? `r-${res}` : ""} ${dev ? "dev" : ""}` }, res && !back ? resIcon(res) : null, dev ? devSvg(dev) : null);
  el.style.left = `${from.x}px`;
  el.style.top = `${from.y}px`;
  document.body.append(el);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lift = -Math.min(90, 30 + Math.hypot(dx, dy) * 0.18);
  const anim = el.animate(
    [
      { transform: "translate(-50%, -50%) scale(0.4) rotate(-10deg)", opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * 0.15}px), calc(-50% + ${dy * 0.15 + lift * 0.6}px)) scale(1.1) rotate(4deg)`, opacity: 1, offset: 0.22 },
      { transform: `translate(calc(-50% + ${dx * 0.6}px), calc(-50% + ${dy * 0.6 + lift}px)) scale(1) rotate(-3deg)`, opacity: 1, offset: 0.62 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.55) rotate(0deg)`, opacity: 0.25 },
    ],
    { duration: dur, delay, easing: "cubic-bezier(.35,.1,.3,1)", fill: "both" },
  );
  anim.onfinish = () => el.remove();
}

function bump(el, delay = 0) {
  if (!el || calm.matches) return;
  el.animate([{ transform: "none" }, { transform: "scale(1.18)" }, { transform: "none" }], { duration: 320, delay, easing: "ease-out" });
}

function animate(before, events, st) {
  let t = 0; // ms: events play one after another
  for (const ev of events) {
    switch (ev.kind) {
      case "roll":
        rollDice(ev.dice);
        sfx.dice();
        t += calm.matches ? 0 : 720;
        break;
      case "produce":
        later(t, () => produce(ev, st));
        t += 300;
        break;
      case "must_discard":
        later(t, sfx.robber);
        break;
      case "discard": {
        const from = seatTarget(st, ev.seat);
        const bank = centre($(".bank-box"));
        let i = 0;
        for (const [r, n] of Object.entries(ev.cards)) for (let k = 0; k < n; k++) flyCard(from, bank, { res: r, delay: t + 60 * i++, dur: 560 });
        later(t, () => sfx.cards(i));
        break;
      }
      case "robber":
        later(t, () => moveRobber(before.robber, ev.hex, st));
        t += calm.matches ? 0 : 650;
        break;
      case "steal":
        later(t, () => {
          flyCard(seatTarget(st, ev.victim), seatTarget(st, ev.seat, ev.resource), { res: ev.resource, back: !ev.resource, dur: 700 });
          sfx.steal();
        });
        t += 300;
        break;
      case "build":
        later(t, () => popPiece(ev, st));
        if (ev.income) later(t + 350, () => incomeFlights(ev.vertex, ev.income, ev.seat, st));
        break;
      case "longest":
      case "army":
        later(t + 250, () => badgeBanner(ev, st));
        break;
      case "buy":
        later(t, () => {
          flyCard(centre($(".deck-box")), seatTarget(st, ev.seat), { back: ev.card == null, dev: ev.card, dur: 700 });
          sfx.cards(1);
        });
        break;
      case "dev":
        later(t, () => showDevPlay(ev, st));
        if (ev.card === "monopoly") {
          let i = 0;
          for (const [seat, n] of Object.entries(ev.taken)) for (let k = 0; k < Math.min(n, 5); k++) flyCard(seatTarget(st, Number(seat)), seatTarget(st, ev.seat, ev.resource), { res: ev.resource, delay: t + 600 + 80 * i++ });
        }
        if (ev.card === "plenty") {
          let i = 0;
          for (const [r, n] of Object.entries(ev.cards)) for (let k = 0; k < n; k++) flyCard(centre($(".bank-box")), seatTarget(st, ev.seat, r), { res: r, delay: t + 600 + 120 * i++ });
        }
        t += calm.matches ? 0 : 500;
        break;
      case "bank": {
        const me = seatTarget(st, ev.seat, ev.give);
        const bank = centre($(".bank-box"));
        for (let k = 0; k < ev.count; k++) flyCard(me, bank, { res: ev.give, delay: t + 70 * k, dur: 520 });
        flyCard(bank, seatTarget(st, ev.seat, ev.get), { res: ev.get, delay: t + 380, dur: 600 });
        later(t, sfx.coin);
        break;
      }
      case "trade": {
        let i = 0;
        for (const [r, n] of Object.entries(ev.give)) for (let k = 0; k < n; k++) flyCard(seatTarget(st, ev.seat, r), seatTarget(st, ev.with, r), { res: r, delay: t + 80 * i++ });
        for (const [r, n] of Object.entries(ev.get)) for (let k = 0; k < n; k++) flyCard(seatTarget(st, ev.with, r), seatTarget(st, ev.seat, r), { res: r, delay: t + 80 * i++ });
        later(t, sfx.deal);
        break;
      }
      case "offer":
        if (ev.seat !== st.you.seat) later(t, () => bump($(".offer-bar")));
        break;
      case "game_over":
        break;
    }
  }
}

function later(ms, fn) {
  if (ms <= 0) fn();
  else setTimeout(fn, ms);
}

function rollDice(dice) {
  const box = $(".dice-box");
  if (!box) return;
  const dies = [...box.querySelectorAll(".die")];
  if (calm.matches) return;
  dies.forEach((d, i) => {
    let n = 0;
    const faces = setInterval(() => {
      setFace(d, 1 + Math.floor(Math.random() * 6));
      if (++n >= 7) {
        clearInterval(faces);
        setFace(d, dice[i]);
      }
    }, 80);
    d.animate(
      [
        { transform: `translate(${i ? 40 : -40}px, -60px) rotate(${i ? 200 : -240}deg) scale(0.8)` },
        { transform: `translate(${i ? 10 : -12}px, 6px) rotate(${i ? 40 : -50}deg) scale(1.05)`, offset: 0.55 },
        { transform: `translate(0, -6px) rotate(${i ? -8 : 10}deg)`, offset: 0.78 },
        { transform: "none" },
      ],
      { duration: 650, easing: "cubic-bezier(.3,.7,.4,1)" },
    );
  });
}

function setFace(die, n) {
  die.dataset.n = n;
}

// Hexes with the rolled number light up, then cards fly to their owners.
function produce(ev, st) {
  const g = st.game;
  const hot = [];
  for (let hx = 0; hx < g.layout.number.length; hx++) if (g.layout.number[hx] === ev.total) hot.push(hx);
  for (const hx of hot) {
    const ring = $(`.spots .hot-ring[data-hex="${hx}"]`);
    if (ring && !calm.matches) ring.animate([{ opacity: 0, transform: "translate(-50%,-50%) scale(0.6)" }, { opacity: 1, transform: "translate(-50%,-50%) scale(1.15)", offset: 0.3 }, { opacity: 0.9, transform: "translate(-50%,-50%) scale(1)", offset: 0.75 }, { opacity: 0, transform: "translate(-50%,-50%) scale(1.3)" }], { duration: 1400, easing: "ease-out" });
  }
  let i = 0;
  let mine = 0;
  for (const [hx, seat, r, n] of ev.flows) {
    const c = hxy(hx);
    const from = boardPoint(c.x, c.y);
    const res = RES[r];
    for (let k = 0; k < n; k++) flyCard(from, seatTarget(st, seat, res), { res, delay: 250 + 110 * i++, dur: 720 });
    if (seat === st.you.seat) mine += n;
  }
  if (i) later(250, () => sfx.cards(Math.min(6, i)));
  if (mine) later(900, () => bump($(".hand")));
  if (ev.blocked != null) {
    const rob = $("#board .robber .body");
    if (rob && !calm.matches) rob.animate([{ transform: "none" }, { transform: "translateY(-0.18px) scale(1.15)" }, { transform: "none" }], { duration: 450, delay: 300 });
  }
}

function incomeFlights(v, income, seat, st) {
  const p = vxy(v);
  const from = boardPoint(p.x, p.y);
  let i = 0;
  for (const [r, n] of Object.entries(income)) for (let k = 0; k < n; k++) flyCard(from, seatTarget(st, seat, r), { res: r, delay: 120 * i++ });
  if (i) sfx.cards(i);
}

function popPiece(ev, st) {
  sfx.build(ev.piece);
  const key = ev.piece === "road" ? `r${ev.edge}` : `v${ev.vertex}`;
  const el = document.querySelector(`#board [data-key="${key}"] .body`);
  if (!el || calm.matches) return;
  if (ev.piece === "road") el.animate([{ transform: "scaleX(0.1) scaleY(1.6)", opacity: 0 }, { transform: "scaleX(1.15) scaleY(1.1)", opacity: 1, offset: 0.6 }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.3,1.4,.5,1)" });
  else el.animate([{ transform: "translateY(-0.9px) scale(1.5)", opacity: 0 }, { transform: "translateY(0.04px) scale(0.92)", opacity: 1, offset: 0.65 }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.4,.1,.5,1)" });
  const ring = document.querySelector(`#board [data-key="${key}"]`);
  if (ring && ev.piece !== "road") {
    const p = vxy(ev.vertex);
    const dust = s("circle", { cx: p.x, cy: p.y + 0.12, r: 0.1, fill: "none", stroke: "rgba(255,255,255,0.85)", "stroke-width": 0.04, class: "dust" });
    $("#board .fx")?.append(dust);
    dust.animate([{ r: 0.1, opacity: 1 }, { r: 0.5, opacity: 0 }], { duration: 500, delay: 320, easing: "ease-out" }).onfinish = () => dust.remove();
  }
}

function moveRobber(fromHex, toHex, st) {
  sfx.robber();
  const el = $("#board .robber .body");
  if (!el || calm.matches || fromHex == null) return;
  const a = robberSpot(fromHex, st.game.layout);
  const b = robberSpot(toHex, st.game.layout);
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  el.animate(
    [
      { transform: `translate(${dx}px, ${dy}px)` },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 0.9}px) scale(1.2)`, offset: 0.5 },
      { transform: "translate(0, 0.05px) scale(0.95, 1.05)", offset: 0.85 },
      { transform: "none" },
    ],
    { duration: 620, easing: "cubic-bezier(.4,.1,.4,1)" },
  );
}

function badgeBanner(ev, st) {
  if (ev.seat == null) return;
  sfx.badge();
  const what = ev.kind === "longest" ? "Longest Road" : "Largest Army";
  const icon = ev.kind === "longest" ? "🛤" : "⚔️";
  banner(h("div", { class: `banner badge-banner c-${colorOf(st, ev.seat)}` }, h("span", { class: "bb-icon" }, icon), h("div", {}, h("small", {}, ev.seat === st.you.seat ? "You take the" : `${seatName(st, ev.seat)} takes the`), h("b", {}, what), h("small", {}, "+2 points"))));
}

function showDevPlay(ev, st) {
  if (ev.card === "knight") sfx.knight();
  else sfx.dev();
  const name = S.config.dev_names[ev.card] || ev.card;
  let extra = "";
  if (ev.card === "monopoly") extra = `${RES_NAME[ev.resource]}: ${total(ev.taken)} taken`;
  if (ev.card === "plenty") extra = Object.entries(ev.cards).map(([r, n]) => `${n}× ${RES_NAME[r]}`).join(", ");
  banner(h("div", { class: `banner dev-banner c-${colorOf(st, ev.seat)}` }, h("div", { class: "devcard big" }, devSvg(ev.card, "dicon"), h("span", {}, name)), h("div", { class: "db-text" }, h("small", {}, ev.seat === st.you.seat ? "You play" : `${seatName(st, ev.seat)} plays`), h("b", {}, name), extra ? h("small", {}, extra) : null)));
}

function banner(el) {
  const host = $(".board-area");
  if (!host) return;
  host.append(el);
  if (calm.matches) {
    setTimeout(() => el.remove(), 1600);
    return;
  }
  el.animate([{ transform: "translate(-50%, 20px) scale(0.7) rotateX(60deg)", opacity: 0 }, { transform: "translate(-50%, 0) scale(1.04)", opacity: 1, offset: 0.18 }, { transform: "translate(-50%, 0) scale(1)", opacity: 1, offset: 0.82 }, { transform: "translate(-50%, -16px) scale(0.96)", opacity: 0 }], { duration: 1900, easing: "ease-out", fill: "both" }).onfinish = () => el.remove();
}

// The opening: tiles settle onto the sea one after another.
function dropIn() {
  if (calm.matches) return;
  const tiles = [...document.querySelectorAll("#board .tile")];
  tiles.forEach((el, i) => {
    el.animate([{ opacity: 0, transform: "translateY(-0.6px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: 40 + i * 35, easing: "cubic-bezier(.3,1.3,.5,1)", fill: "backwards" });
  });
  document.querySelectorAll("#board .tok-wrap").forEach((el, i) => el.animate([{ opacity: 0, transform: "scale(0.3)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: 700 + i * 30, easing: "cubic-bezier(.3,1.5,.5,1)", fill: "backwards" }));
  document.querySelectorAll("#board .town .body, #board .road .body").forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(-0.7px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: 1300 + i * 45, easing: "cubic-bezier(.3,1.4,.5,1)", fill: "backwards" }));
}

// ------------------------------------------------------------------ shell
function buildShell() {
  const input = h("input", { class: "text", placeholder: "Say something…", maxlength: 240, enterkeyhint: "send" });
  const form = h(
    "form",
    {
      class: "chat-form",
      onsubmit: (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        send({ type: "chat", text });
        input.value = "";
      },
    },
    input,
    h("button", { class: "btn small" }, "Send"),
  );
  app.replaceChildren(
    h(
      "div",
      { class: "shell" },
      h("header", { class: "topbar", id: "topbar" }),
      h("main", { class: "main", id: "main" }, h("div", { class: "center-msg" }, h("p", {}, "Charting the island…"))),
      h(
        "aside",
        { class: "side", id: "side" },
        h("div", { class: "players", id: "players" }),
        h("div", { class: "side-head" }, "Table log", h("button", { class: "icon-btn only-narrow", onclick: toggleSide, title: "Close" }, "✕")),
        h("div", { class: "feed", id: "feed" }),
        h("div", { class: "reactions" }, (S.config.reactions || []).map((emoji) => h("button", { title: "React", onclick: () => send({ type: "react", emoji }) }, emoji))),
        form,
      ),
    ),
    h("div", { id: "conn", class: "conn-banner hidden" }, "Reconnecting…"),
  );
  renderTop();
}

function renderConn() {
  $("#conn")?.classList.toggle("hidden", S.connected || !!S.fatal || !S.code);
}

function toggleSide() {
  S.ui.sideOpen = !S.ui.sideOpen;
  if (S.ui.sideOpen) S.ui.unread = 0;
  $("#side")?.classList.toggle("open", S.ui.sideOpen);
  renderTop();
}

function feedEntry(entry) {
  const time = new Date(entry.ts * 1000).toLocaleTimeString();
  if (entry.kind === "chat") return h("div", { class: "entry chat", title: time }, h("b", {}, entry.name), ": ", entry.text);
  const st = S.state;
  const color = entry.seat != null && st?.seats[entry.seat] ? colorOf(st, entry.seat) : null;
  return h("div", { class: "entry log", title: time }, color ? h("span", { class: `who c-${color}` }) : null, entry.text);
}

function renderFeed() {
  const feed = $("#feed");
  if (!feed) return;
  feed.replaceChildren(...S.log.map(feedEntry));
  feed.scrollTop = feed.scrollHeight;
}

function appendFeed(entry) {
  const feed = $("#feed");
  if (!feed) return;
  const atBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 60;
  feed.append(feedEntry(entry));
  while (feed.children.length > 400) feed.firstChild.remove();
  if (atBottom || entry.member === S.me) feed.scrollTop = feed.scrollHeight;
}

function iconBtn(glyph, title, onclick, cls = "", badge = 0) {
  return h("button", { class: `icon-btn ${cls}`, title, "aria-label": title, onclick }, glyph, badge ? h("span", { class: "badge-dot" }, badge) : null);
}

const volumeControl = (() => {
  const btn = h("button", { class: "icon-btn" });
  const range = h("input", { type: "range", min: 0, max: 100, step: 1, class: "vol-range", "aria-label": "Volume" });
  const label = h("span", { class: "vol-pct" });
  const sync = () => {
    const vol = getVolume();
    const off = isMuted() || vol === 0;
    btn.textContent = off ? "🔇" : vol < 0.4 ? "🔉" : "🔊";
    btn.title = off ? "Sound off. Click to turn on" : "Click to mute";
    range.value = String(Math.round(vol * 100));
    label.textContent = off ? "off" : `${Math.round(vol * 100)}%`;
  };
  btn.addEventListener("click", () => {
    unlockAudio();
    if (isMuted() || getVolume() === 0) {
      setMuted(false);
      if (getVolume() === 0) setVolume(0.8);
      sync();
      sfx.select();
    } else {
      setMuted(true);
      sync();
    }
  });
  range.addEventListener("input", () => {
    setVolume(Number(range.value) / 100);
    if (isMuted()) setMuted(false);
    sync();
  });
  range.addEventListener("change", () => sfx.select());
  sync();
  const place = () => {
    const r = btn.getBoundingClientRect();
    wrap.style.setProperty("--vol-top", `${r.bottom + 4}px`);
    wrap.style.setProperty("--vol-right", `${Math.max(8, window.innerWidth - r.right - 60)}px`);
  };
  const wrap = h("div", { class: "vol", onpointerenter: place, onfocusin: place }, btn, h("div", { class: "vol-pop" }, h("span", {}, "🔈"), range, label));
  return wrap;
})();

function renderTop() {
  const top = $("#topbar");
  if (!top) return;
  const st = S.state;
  const g = st?.game;
  let info = "";
  if (st?.status === "lobby") info = "Lobby";
  else if (g) info = g.phase.startsWith("setup") ? "Founding the settlements" : `Turn ${g.turn}`;
  const before = [
    h("span", { class: "brand", title: "Leave", onclick: leaveTable }, brandMark("brand-mark-top"), h("span", { class: "brand-word" }, "New Shores")),
    h("span", { class: "chip code", title: "Copy table code", onclick: copyCode }, "📋 ", S.code),
    h("button", { class: "btn primary small invite-btn", title: `Copy the invite link (${inviteUrl()})`, onclick: copyInvite }, "🔗 ", h("span", { class: "invite-label" }, "Copy invite link")),
    h("span", { class: "round-info" }, info),
    h("span", { class: "spacer" }),
    iconBtn("📖", "Rule book", () => showRules(S.config)),
  ];
  const after = [iconBtn("💬", "Log & players", toggleSide, "only-narrow", S.ui.unread), iconBtn("⋯", "Menu", toggleMenu)];
  if (volumeControl.parentNode !== top) top.replaceChildren(h("span", { class: "top-l" }), volumeControl, h("span", { class: "top-r" }));
  morph(top.firstChild, before);
  morph(top.lastChild, after);
  const menu = document.getElementById("menu");
  if (!S.ui.menu) menu?.remove();
  else if (menu) morph(menu, [...renderMenu().childNodes]);
  else document.body.append(renderMenu());
}

function toggleMenu() {
  S.ui.menu = !S.ui.menu;
  renderTop();
}

function renderMenu() {
  const st = S.state;
  const isHost = st?.host === S.me;
  const item = (label, fn) =>
    h(
      "button",
      {
        onclick: () => {
          S.ui.menu = false;
          renderTop();
          fn();
        },
      },
      label,
    );
  return h(
    "div",
    { class: "menu", id: "menu" },
    item("📖 Rule book", () => showRules(S.config)),
    item("📱 Continue on another device", async () => {
      const url = `${inviteUrl()}?me=${S.token}`;
      const ok = await copyText(url);
      toast(ok ? "Personal link copied. Open it on your other device (don't share it!)" : url, !ok);
    }),
    item("✏️ Change my name", async () => {
      const name = await askName("Change your name", true);
      if (name) send({ type: "rename", name });
    }),
    isHost && st?.status !== "lobby"
      ? item("⏹ End game, back to lobby", () => {
          if (confirm("End the current game for everyone?")) send({ type: "to_lobby" });
        })
      : null,
    item("🚪 Leave table", leaveTable),
  );
}

document.addEventListener("click", (e) => {
  if (S.ui.menu && !e.target.closest(".menu") && !e.target.closest('[title="Menu"]')) {
    S.ui.menu = false;
    renderTop();
  }
});

function leaveTable() {
  S.ui.menu = false;
  document.getElementById("menu")?.remove();
  closeSocket();
  leaveRoom();
}

function inviteUrl() {
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const base = S.config.public_url || (local && S.config.lan_url) || location.origin;
  return `${base.replace(/\/$/, "")}/r/${S.code}`;
}

async function copyCode() {
  const ok = await copyText(S.code);
  toast(ok ? `Table code ${S.code} copied` : `Table code: ${S.code}`, !ok);
}

async function copyInvite() {
  const ok = await copyText(inviteUrl());
  toast(ok ? "Invite link copied. Send it to your fellow settlers!" : inviteUrl(), !ok);
}

function askName(title, dismissable = false) {
  return new Promise((resolve) => {
    const suggestion = S.name || suggestName();
    const input = h("input", { class: "text", value: S.name, placeholder: suggestion, maxlength: 20, style: { width: "100%" } });
    let close = null;
    const done = (e) => {
      e?.preventDefault();
      const name = saveName(input.value || suggestion);
      close();
      resolve(name);
    };
    close = openDialog(h("div", { class: "modal" }, h("h2", {}, title), h("p", { class: "sub" }, "Pick a name the other settlers will see."), h("form", { onsubmit: done }, input, h("div", { class: "actions" }, h("button", { class: "btn primary", type: "submit" }, "Set sail!")))), { dismissable, onClose: () => resolve(null) });
    input.focus();
  });
}

// ------------------------------------------------------------------ render
function render() {
  renderView();
  kickTimer();
}

function renderView() {
  renderTop();
  const st = S.state;
  const main = $("#main");
  if (!st || !main) return;
  if (st.status === "lobby") renderPlayers(st);
  else morph($("#players"), []);
  if (st.status === "lobby") renderLobby(st, main);
  else renderGame(st, main);
  renderOverlay();
}

function avatar(seat, online, bot) {
  const label = bot ? "🤖" : (seat.name || "?").trim().charAt(0).toUpperCase();
  return h("span", { class: `avatar c-${seat.color} ${bot ? "" : online ? "online" : "offline"}` }, label);
}

function renderPlayers(st) {
  const box = $("#players");
  if (!box) return;
  const g = st.game;
  const isHost = st.host === S.me;
  const rows = st.seats.map((s, i) => {
    const bot = s.bot ? botInfo(s.bot) : null;
    const sub = bot ? `${bot.label} ${"★".repeat(bot.stars)}` : s.autoplay ? "autopilot" : s.connected ? (i === st.you.seat ? "you" : "online") : "offline";
    const current = g && st.status === "playing" && g.current === i;
    return h(
      "div",
      { class: `pl-row ${current ? "current" : ""}`, "data-seat": i },
      avatar(s, s.connected, !!s.bot),
      h("div", { class: "pl-id" }, h("span", { class: "pl-name" }, s.name, s.member === st.host ? h("small", {}, " · host") : null), h("span", { class: "pl-sub" }, sub)),
      isHost && !s.bot && !s.connected && st.status === "playing" ? h("button", { class: "btn small", onclick: () => send({ type: "autoplay", seat: i, on: !s.autoplay }) }, s.autoplay ? "Wait" : "Bot plays") : null,
      g ? h("span", { class: "pl-score", title: "Victory points" }, `${g.players[i].points}`) : null,
    );
  });
  const watching = st.spectators.filter((s) => s.connected);
  morph(box, [rows, watching.length ? h("div", { class: "pl-sub watching" }, `👀 Watching: ${watching.map((s) => s.name).join(", ")}`) : null]);
}

// ------------------------------------------------------------------ lobby
function miniIsland(layout, start = null) {
  const pieces = [];
  if (start) {
    start.forEach((pairs, seat) => {
      const color = S.config.colors[seat];
      for (const [v, e] of pairs) {
        pieces.push(roadPiece(e, color));
        const p = vxy(v);
        pieces.push(townPiece(1, color, p.x, p.y));
      }
    });
  }
  return s("svg", { class: "mini-island", viewBox: `${VB.x} ${VB.y} ${VB.w} ${VB.h}`, "aria-hidden": "true" }, islandSvg(layout), pieces);
}

function renderLobby(st, main) {
  const isHost = st.host === S.me;
  const mySeat = st.you.seat;
  const n = st.seats.length;
  const set = st.settings;
  const change = (k, v) => send({ type: "settings", changes: { [k]: v } });
  const hostName = st.seats.find((s) => s.member === st.host)?.name || st.spectators.find((s) => s.member === st.host)?.name || "the host";
  const max = S.config.max_seats || 4;
  const min = S.config.min_seats || 3;

  const card = (l) => {
    const on = set.layout === l.key;
    return h(
      "button",
      { class: `layout-card ${on ? "on" : ""}`, "data-key": `layout-${l.key}`, disabled: !isHost && !on, "aria-pressed": on ? "true" : "false", onclick: () => isHost && change("layout", l.key) },
      h("div", { class: `mini-board ${l.key}` }, l.preview ? cachedIsland(l.preview, l.preview.start ? l.preview.start.slice(0, Math.max(3, n)) : []) : null, l.key === "variable" ? h("span", { class: "shuffle-mark" }, "🎲") : null),
      h("div", { class: "lc-text" }, h("span", { class: "lc-name" }, l.name), h("span", { class: "lc-blurb" }, l.blurb)),
      l.key === "beginner" ? h("span", { class: "lc-tag" }, "first game") : null,
    );
  };
  const layouts = h("section", { class: "panel layouts-panel" }, h("h3", {}, "Island", isHost ? h("small", {}, "choose the set-up") : h("small", {}, "chosen by the host")), h("div", { class: "layout-grid" }, S.config.layouts.map(card)));

  const seatRows = [];
  for (let i = 0; i < max; i++) {
    const seat = st.seats[i];
    const color = S.config.colors[i];
    if (!seat) {
      seatRows.push(h("div", { class: "seat-empty", "data-key": `empty${i}` }, h("span", { class: `side-dot c-${color}` }), i < min ? "Empty seat" : "Empty seat (optional)", mySeat == null ? h("button", { class: "btn small primary", onclick: () => send({ type: "sit" }) }, "Take it") : null));
      continue;
    }
    const bot = seat.bot ? botInfo(seat.bot) : null;
    const isMe = i === mySeat;
    seatRows.push(
      h(
        "div",
        { class: `seat-row c-${seat.color}`, "data-key": `seat${i}` },
        s("svg", { class: "seat-piece", viewBox: "-0.4 -0.4 0.8 0.65" }, townPiece(1, seat.color)),
        h("div", { class: "seat-id" }, h("span", { class: "name" }, seat.name), h("span", { class: "side-name" }, i === 0 ? `${seat.color} · plays first` : seat.color)),
        seat.member === st.host ? h("span", { class: "tag host" }, "Host") : null,
        isMe ? h("span", { class: "tag you" }, "You") : null,
        bot ? h("span", { class: "tag stars", title: bot.description }, "★".repeat(bot.stars)) : null,
        !seat.bot && !seat.connected ? h("span", { class: "tag" }, "offline") : null,
        isMe ? h("button", { class: "icon-btn", title: "Leave seat (watch instead)", onclick: () => send({ type: "stand" }) }, "⏏") : null,
        isHost && !isMe ? h("button", { class: "icon-btn", title: "Remove", onclick: () => send({ type: "remove_seat", seat: i }) }, "✕") : null,
      ),
    );
  }
  const spectators = st.spectators.filter((s) => s.connected);
  const seatsPanel = h(
    "section",
    { class: "panel" },
    h("h3", {}, "Settlers", h("small", {}, `${n} / ${max}`)),
    h("div", { class: "seat-list" }, seatRows),
    isHost ? h("div", { class: "seat-tools" }, h("button", { class: "btn small", disabled: n < 2, onclick: () => send({ type: "shuffle" }) }, "🔀 Shuffle the order")) : null,
    spectators.length ? h("p", { class: "waiting" }, "Watching: ", spectators.map((s) => s.name).join(", ")) : null,
  );
  const botsPanel = h(
    "section",
    { class: "panel" },
    h("h3", {}, "Fill seats with bots", isHost ? null : h("small", {}, "host only")),
    h(
      "div",
      { class: "bot-grid" },
      S.bots.map((b) =>
        h(
          "button",
          { class: "bot-btn", "data-key": `bot-${b.key}`, disabled: !isHost || n >= max, title: b.description, onclick: () => send({ type: "add_bot", bot: b.key }) },
          h("span", { class: "bot-face" }, "🤖"),
          h("span", { class: "bot-txt" }, h("span", { class: "bname" }, b.label, " ", h("span", { class: "stars" }, "★".repeat(b.stars))), h("span", { class: "bdesc" }, b.description)),
        ),
      ),
    ),
  );
  const select = (k, options) =>
    h(
      "select",
      { class: "select", "data-setting": k, disabled: !isHost, onchange: (e) => change(k, isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value)) },
      options.map(([value, label]) => {
        const opt = h("option", { value }, label);
        opt.selected = String(set[k]) === String(value);
        return opt;
      }),
    );
  const row = (label, help, control) => h("div", { class: "setting" }, h("span", { class: "label" }, label, h("small", {}, help)), control);
  const settingsPanel = h(
    "section",
    { class: "panel" },
    h("h3", {}, "Table rules", isHost ? null : h("small", {}, "set by the host")),
    h(
      "div",
      { class: "settings" },
      row("Turn timer", "The autopilot finishes your turn when time runs out", select("turn_timer", (S.config.turn_timers || [0]).map((v) => [v, v ? `${v} s` : "Off"]))),
      row(
        "Bot speed",
        "How quickly the bots play",
        select("bot_speed", [
          ["slow", "Relaxed"],
          ["normal", "Normal"],
          ["fast", "Fast"],
        ]),
      ),
    ),
    h("div", { class: "costs-card" }, h("h4", {}, "Building costs"), [["Road", "road"], ["Settlement", "settlement"], ["City", "city"], ["Development card", "dev"]].map(([name, key]) => h("div", { class: "cost-line" }, h("span", {}, name), costRow(S.config.costs[key] || {})))),
  );
  const ready = n >= min;
  const actions = isHost
    ? h("div", { class: "lobby-actions" }, h("button", { class: "btn ghost", onclick: () => showRules(S.config) }, "📖 Rule book"), h("button", { class: "btn primary big", disabled: !ready, onclick: () => send({ type: "start" }) }, ready ? "⛵ Set sail!" : `Need ${min - n} more (players or bots)`))
    : h("div", { class: "lobby-actions" }, h("button", { class: "btn ghost", onclick: () => showRules(S.config) }, "📖 Rule book"), h("span", { class: "waiting" }, `Waiting for ${hostName} to start the game…`));
  morph(main, h("section", { class: "lobby", id: "lobby" }, layouts, h("div", { class: "lobby-grid" }, h("div", { class: "lobby-col" }, seatsPanel, botsPanel), settingsPanel), actions));
}

// ------------------------------------------------------------------ game: what can I do
function modeSpots(g, mode) {
  const me = g?.me;
  if (!me?.my_turn) return [];
  if (mode === "road") return me.roads;
  if (mode === "settlement") return me.settlements;
  if (mode === "city") return me.cities;
  return [];
}

// The board shows these clickable spots right now.
function activeSpots(st) {
  const g = st.game;
  const me = g.me;
  if (!me?.my_turn || S.ui.pending || st.status !== "playing") return { kind: null, list: [] };
  if (g.phase === "setup_settlement") return { kind: "settlement", list: me.settlements };
  if (g.phase === "setup_road" || g.phase === "road_building") return { kind: "road", list: me.roads };
  if (g.phase === "robber") return { kind: "hex", list: Object.keys(me.robber).map(Number) };
  if (g.phase === "main" && S.ui.mode) return { kind: S.ui.mode, list: modeSpots(g, S.ui.mode) };
  return { kind: null, list: [] };
}

function clickSpot(kind, id) {
  const st = S.state;
  if (kind === "hex") {
    const victims = st.game.me.robber[String(id)] || [];
    if (victims.length <= 1) return act({ type: "robber", hex: id, victim: victims[0] ?? null });
    S.ui.robberHex = id;
    sfx.select();
    return render();
  }
  if (kind === "road") return act({ type: "road", edge: id });
  if (kind === "settlement") return act({ type: "settlement", vertex: id });
  if (kind === "city") return act({ type: "city", vertex: id });
}

function setMode(mode) {
  S.ui.mode = S.ui.mode === mode ? null : mode;
  sfx.select();
  render();
}

document.addEventListener("keydown", (e) => {
  if (e.target.closest?.("input, textarea, select") || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "Escape" && (S.ui.mode || S.ui.robberHex != null)) {
    S.ui.mode = null;
    S.ui.robberHex = null;
    render();
  }
});

for (const ev of ["pointerdown", "keydown"]) window.addEventListener(ev, unlockAudio, { capture: true });
let resizeTimer = 0;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (S.state && S.state.status !== "lobby") render();
  }, 60);
});

// ------------------------------------------------------------------ game: layout
function renderGame(st, main) {
  const r = main.getBoundingClientRect();
  const wide = r.width > 760 && r.width / Math.max(1, r.height) > 1.2;
  const view = h(
    "div",
    { class: `game ${wide ? "wide" : "tall"}`, id: "game" },
    h("div", { class: "pcards" }, st.seats.map((_, i) => playerCard(st, i))),
    h("div", { class: "board-area" }, renderBoard(st), offerBar(st)),
    dock(st),
  );
  morph(main, view);
  sizeBoard();
}

function sizeBoard() {
  const area = $(".board-area");
  const board = $("#board");
  if (!area || !board) return;
  const r = area.getBoundingClientRect();
  const aspect = VB.w / VB.h;
  const w = Math.max(200, Math.min(r.width - 8, (r.height - 8) * aspect));
  board.style.width = `${w}px`;
  board.style.height = `${w / aspect}px`;
}

function playerCard(st, i) {
  const g = st.game;
  const seat = st.seats[i];
  const p = g.players[i];
  const current = st.status === "playing" && g.current === i;
  const waiting = g.discards[String(i)] != null || (g.offer && g.offer.seat !== i && st.status === "playing" && g.offer.answers[String(i)] === undefined);
  const bot = seat.bot ? botInfo(seat.bot) : null;
  const status = bot ? h("span", { title: bot.description }, "bot ", h("span", { class: "stars" }, "★".repeat(bot.stars))) : seat.autoplay ? "autopilot" : !seat.connected ? "offline" : i === st.you.seat ? "you" : "";
  const answer = g.offer && g.offer.answers[String(i)];
  return h(
    "div",
    { class: `pcard c-${seat.color} ${current ? "current" : ""} ${i === st.you.seat ? "mine" : ""}`, "data-seat": i, "data-key": `pc${i}` },
    h(
      "div",
      { class: "pc-head" },
      h("span", { class: "pc-dot" }),
      h("span", { class: "pc-name" }, seat.name),
      status ? h("small", { class: "pc-status" }, status) : null,
      current && i !== st.you.seat ? h("span", { class: "thinking" }, h("i"), h("i"), h("i")) : null,
      pointsBadge(st, i, p),
    ),
    h(
      "div",
      { class: "pc-stats" },
      h("span", { class: `pc-cards ${p.cards > 7 ? "many" : ""}`, title: "Resource cards" }, h("i", { class: "mini-card" }), p.cards),
      h("span", { class: "pc-devs", title: "Development cards (hidden)" }, h("i", { class: "mini-card dev" }), p.devs),
      h("span", { class: `pc-knights ${g.army === i ? "has" : ""}`, title: "Knights played" }, "⚔️", p.knights),
      h("span", { class: `pc-road ${g.longest === i ? "has" : ""}`, title: "Longest road" }, "🛤", p.road),
    ),
    g.longest === i || g.army === i ? h("div", { class: "pc-badges" }, g.longest === i ? h("span", { class: "badge" }, "Longest Road") : null, g.army === i ? h("span", { class: "badge" }, "Largest Army") : null) : null,
    waiting && g.discards[String(i)] != null ? h("div", { class: "pc-note" }, `discarding ${g.discards[String(i)]}…`) : null,
    answer === true ? h("div", { class: "pc-note yes" }, "✓ accepts") : answer === false ? h("div", { class: "pc-note no" }, "✗ declines") : null,
  );
}

// The painted island is built once per layout and only moved by `morph` (it has its own key and is never diffed).
const islands = new Map();
function cachedIsland(layout, extra = null) {
  const key = JSON.stringify(layout) + (extra ? JSON.stringify(extra) : "");
  let node = islands.get(key);
  if (!node) {
    node = extra ? miniIsland(layout, extra) : islandSvg(layout);
    node.setAttribute("data-key", `isl${islands.size}`);
    if (islands.size > 12) islands.clear();
    islands.set(key, node);
  }
  return node;
}

function pointsBadge(st, i, p) {
  const me = st.game.me;
  const mine = i === st.you.seat && me && st.status === "playing";
  const secret = mine ? me.points - p.points : 0;
  const pts = p.points;
  const title = secret ? `${pts} visible victory points, plus ${secret} from secret cards only you can see` : "Victory points";
  return h("span", { class: "pc-points", title }, h("b", {}, pts), secret ? h("small", { class: "secret" }, `+${secret}★`) : null, h("small", {}, `/${S.config.win_points}`));
}

function renderBoard(st) {
  const g = st.game;
  const layout = g.layout;
  const island = cachedIsland(layout);
  const pieces = [];
  const last = g.last;
  for (const [e, seat] of g.roads) pieces.push(roadPiece(e, colorOf(st, seat), { "data-key": `r${e}`, class: `road ${last?.edge === e ? "last" : ""}` }));
  for (const [v, seat, kind] of g.buildings) {
    const p = vxy(v);
    pieces.push(townPiece(kind, colorOf(st, seat), p.x, p.y, { "data-key": `v${v}`, class: `town k${kind} ${last?.vertex === v ? "last" : ""}` }));
  }
  const rp = robberSpot(g.robber, layout);
  const robber = robberPiece(rp.x, rp.y, { "data-key": "robber" });
  const svg = s("svg", { class: "board-svg", viewBox: `${VB.x} ${VB.y} ${VB.w} ${VB.h}` }, island, s("g", { class: "pieces", "data-key": "pieces" }, pieces, robber), s("g", { class: "fx", "data-key": "fx" }));
  return h("div", { id: "board", class: `board ${activeSpots(st).kind ? "picking" : ""}` }, svg, spotsLayer(st), diceBox(st), bankBox(st), promptBanner(st));
}

// HTML buttons over the board: the places you can pick glow (compositor-only pulses), and the rolled-number rings.
function spotsLayer(st) {
  const g = st.game;
  const { kind, list } = activeSpots(st);
  const out = [];
  for (let hx = 0; hx < g.layout.number.length; hx++) {
    if (!g.layout.number[hx]) continue;
    const c = hxy(hx);
    const p = pct(c.x, c.y);
    out.push(h("div", { class: "hot-ring", "data-hex": hx, "data-key": `hot${hx}`, style: { left: `${p.left}%`, top: `${p.top}%` } }));
  }
  for (const id of list) {
    let p;
    let style = {};
    let cls = `spot ${kind}`;
    if (kind === "road") {
      const m = exy(id);
      p = pct(m.x, m.y);
      style = { "--rot": `${m.angle}deg` };
    } else if (kind === "hex") {
      const c = hxy(id);
      p = pct(c.x, c.y);
      if ((g.me.robber[String(id)] || []).length) cls += " rob";
      if (S.ui.robberHex === id) cls += " chosen";
    } else {
      const v = vxy(id);
      p = pct(v.x, v.y);
    }
    out.push(
      h(
        "button",
        { class: cls, "data-key": `${kind}${id}`, "data-id": id, title: kind === "hex" ? "Move the robber here" : `Build a ${kind} here`, style: { left: `${p.left}%`, top: `${p.top}%`, ...style }, onclick: () => clickSpot(kind, id) },
        h("span", {}),
      ),
    );
  }
  if (S.ui.robberHex != null && g.phase === "robber") out.push(victimPicker(st, S.ui.robberHex));
  return h("div", { class: "spots" }, out);
}

function victimPicker(st, hx) {
  const g = st.game;
  const c = hxy(hx);
  const p = pct(c.x, c.y + 0.7);
  const victims = g.me.robber[String(hx)] || [];
  return h(
    "div",
    { class: "victims", "data-key": "victims", style: { left: `${p.left}%`, top: `${p.top}%` } },
    h("small", {}, "Steal from"),
    victims.map((v) => h("button", { class: `btn small victim c-${colorOf(st, v)}`, onclick: () => act({ type: "robber", hex: hx, victim: v }) }, h("span", { class: "pc-dot" }), seatName(st, v), h("small", {}, ` ${g.players[v].cards}🂠`))),
  );
}

const DIE_PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
function die(n, i) {
  return h("div", { class: `die d${i}`, "data-n": n || 0, "data-key": `die${i}` }, [1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => h("i", { class: `pip p${k}` })));
}

function diceBox(st) {
  const g = st.game;
  const d = g.dice || [0, 0];
  const mine = g.me?.my_turn && g.phase === "roll" && !S.ui.pending;
  return h(
    "div",
    { class: `dice-box ${g.dice ? "" : "idle"} ${mine ? "ready" : ""}`, "data-key": "dice", title: mine ? "Roll the dice" : g.dice ? `Rolled ${d[0] + d[1]}` : "" , onclick: mine ? () => act({ type: "roll" }) : null },
    die(d[0], 0),
    die(d[1], 1),
    g.dice ? h("span", { class: `dice-total ${d[0] + d[1] === 7 ? "seven" : ""}` }, d[0] + d[1]) : null,
  );
}

function bankBox(st) {
  const g = st.game;
  return h(
    "div",
    { class: "bank-box", "data-key": "bank", title: "The bank" },
    RES.map((r, i) => h("span", { class: `bank-res r-${r} ${g.bank[i] < 4 ? "low" : ""}`, title: `${RES_NAME[r]}: ${g.bank[i]} left` }, resIcon(r), h("b", {}, g.bank[i]))),
    h("span", { class: "deck-box", title: `${g.deck} development cards left` }, h("i", { class: "mini-card dev" }), h("b", {}, g.deck)),
  );
}

function promptBanner(st) {
  const g = st.game;
  const me = g.me;
  let text = null;
  let cls = "";
  const cur = g.current;
  const curName = cur != null ? seatName(st, cur) : "";
  if (st.status === "game_over") {
    const r = g.result;
    text = [h("b", {}, r.winner === st.you.seat ? "🏆 You win!" : `🏆 ${seatName(st, r.winner)} wins!`), ` ${r.points[r.winner]} points.`];
    cls = "over";
  } else if (me?.discard) {
    text = [h("b", {}, "A seven! "), `Discard ${me.discard} cards.`];
    cls = "yours";
  } else if (me?.my_turn) {
    cls = "yours";
    switch (g.phase) {
      case "setup_settlement":
        text = [h("b", {}, "Your turn: "), `place your ${g.players[st.you.seat].pieces.settlement === 5 ? "first" : "second"} settlement on a glowing corner.`];
        break;
      case "setup_road":
        text = [h("b", {}, "Now a road "), "next to your new settlement."];
        break;
      case "roll":
        text = [h("b", {}, "Your turn: "), "roll the dice", me.playable.includes("knight") ? " (or play a knight first)" : "", "."];
        break;
      case "robber":
        text = S.ui.robberHex != null ? [h("b", {}, "Choose "), "whom to rob."] : [h("b", {}, "Move the robber: "), "tap a hex. Red ones have someone to rob."];
        break;
      case "road_building":
        text = [h("b", {}, "Road Building: "), `place ${plural(g.free_roads, "free road")}.`];
        break;
      case "main":
        text = S.ui.mode ? [h("b", {}, `Build a ${S.ui.mode}: `), "tap a glowing spot (Esc to cancel)."] : [h("b", {}, "Build, trade or play a card. "), "End your turn when you're done."];
        break;
    }
  } else if (st.status === "playing") {
    const discarding = Object.keys(g.discards).map((s) => seatName(st, Number(s)));
    if (g.phase === "discard") text = [`Waiting for ${discarding.join(", ")} to discard…`];
    else if (g.phase.startsWith("setup")) text = [h("span", { class: `pc-dot c-${colorOf(st, cur)}` }), ` ${curName} is choosing a spot…`];
    else if (g.phase === "roll") text = [h("span", { class: `pc-dot c-${colorOf(st, cur)}` }), ` ${curName} is about to roll…`];
    else if (g.phase === "robber") text = [h("span", { class: `pc-dot c-${colorOf(st, cur)}` }), ` ${curName} moves the robber…`];
    else text = [h("span", { class: `pc-dot c-${colorOf(st, cur)}` }), ` ${curName}'s turn`];
    cls = "waiting";
  }
  return h("div", { class: `prompt ${cls}`, "data-key": "prompt" }, h("div", { class: "timer-track" }, h("div", { class: "timer-bar" })), h("span", { class: "prompt-text" }, text));
}

// Phones: the same prompt above the hand (the board has no room for it).
function dockPrompt(st) {
  const p = promptBanner(st);
  p.className = `${p.className} in-dock`;
  p.setAttribute("data-key", "dock-prompt");
  return p;
}

// ------------------------------------------------------------------ game: the dock (my hand and actions)
function rcard(r, n, extra = {}) {
  return h("div", { class: `rcard r-${r} ${n ? "" : "none"}`, "data-res": r, "data-key": `rc-${r}`, title: `${RES_NAME[r]}: ${n}`, ...extra }, resIcon(r), h("span", { class: "rc-name" }, RES_NAME[r]), h("b", { class: "rc-n" }, n));
}

function dock(st) {
  const g = st.game;
  const me = g.me;
  if (!me) {
    return h("div", { class: "dock watching", "data-key": "dock" }, dockPrompt(st), offerBar(st, "dock"), h("p", { class: "watch-note" }, "👀 You are watching this game."));
  }
  const hand = me.hand;
  const devGroups = {};
  for (const d of me.devs) {
    const k = d.kind;
    devGroups[k] ||= { n: 0, fresh: 0 };
    devGroups[k].n++;
    if (d.new) devGroups[k].fresh++;
  }
  const devs = Object.entries(devGroups).map(([k, { n, fresh }]) => {
    const playable = me.playable.includes(k) && !S.ui.pending;
    return h(
      "button",
      { class: `devcard ${playable ? "playable" : ""} ${k === "victory" ? "vp" : ""}`, "data-key": `dc-${k}`, disabled: !playable, title: `${S.config.dev_names[k]}: ${DEV_TEXT[k]}${fresh ? ` (${fresh} bought this turn)` : ""}`, onclick: () => playDev(k) },
      devSvg(k),
      h("span", { class: "dc-name" }, S.config.dev_names[k]),
      n > 1 ? h("b", { class: "dc-n" }, `×${n}`) : null,
      fresh ? h("small", { class: "dc-new" }, "new") : null,
    );
  });
  const my = me.my_turn && !S.ui.pending;
  const main = my && g.phase === "main";
  const pieces = g.players[st.you.seat].pieces;
  const buildBtn = (key, label, spots, left) => {
    const ok = main && can(hand, key) && spots.length > 0 && left > 0;
    return h(
      "button",
      { class: `act build ${S.ui.mode === key ? "on" : ""}`, "data-act": key, "data-key": `b-${key}`, disabled: !ok, title: !main ? "" : left <= 0 ? `No ${key}s left` : !can(hand, key) ? "Not enough resources" : !spots.length ? "No place to build" : `Build a ${key}`, onclick: () => setMode(key) },
      h("span", { class: "act-name" }, label, h("small", {}, ` ${left}`)),
      costRow(S.config.costs[key]),
    );
  };
  const actions = [
    g.phase === "roll" && my ? h("button", { class: "act roll primary", "data-act": "roll", "data-key": "b-roll", onclick: () => act({ type: "roll" }) }, "🎲 Roll dice") : null,
    buildBtn("road", "Road", me.roads, pieces.road),
    buildBtn("settlement", "Settlement", me.settlements, pieces.settlement),
    buildBtn("city", "City", me.cities, pieces.city),
    h("button", { class: "act build", "data-act": "buy", "data-key": "b-buy", disabled: !(main && can(hand, "dev") && g.deck > 0), title: "Buy a development card", onclick: () => act({ type: "buy" }) }, h("span", { class: "act-name" }, "Card"), costRow(S.config.costs.dev)),
    h("button", { class: "act trade", "data-act": "trade", "data-key": "b-trade", disabled: !main || (g.offer && g.offer.seat === st.you.seat), onclick: openTrade }, "🤝 Trade"),
    h("button", { class: `act end ${main ? "primary" : ""}`, "data-act": "end", "data-key": "b-end", disabled: !main, onclick: () => act({ type: "end" }) }, "End turn ➜"),
  ];
  return h(
    "div",
    { class: "dock", "data-key": "dock" },
    dockPrompt(st),
    offerBar(st, "dock"),
    h("div", { class: "hand-row" }, h("div", { class: "hand", "data-key": "hand" }, RES.map((r) => rcard(r, hand[r] || 0))), devs.length ? h("div", { class: "devs", "data-key": "devs" }, devs) : null),
    h("div", { class: "actions", "data-key": "actions" }, actions),
  );
}

function cardsInline(cards) {
  const out = [];
  for (const [r, n] of Object.entries(cards)) out.push(h("span", { class: `inline-res r-${r}` }, resIcon(r), n > 1 ? h("b", {}, `×${n}`) : null));
  return h("span", { class: "inline-cards" }, out);
}

function offerBar(st, where = "board") {
  const g = st.game;
  const o = g.offer;
  if (!o || st.status !== "playing") return null;
  const bar = offerBarFor(st, g, o);
  bar.classList.add(`at-${where}`);
  bar.setAttribute("data-key", `offer-${where}-${o.id}`);
  return bar;
}

function offerBarFor(st, g, o) {
  const mine = o.seat === st.you.seat;
  const me = g.me;
  const name = seatName(st, o.seat);
  if (mine) {
    const others = st.seats.map((_, i) => i).filter((i) => i !== o.seat);
    return h(
      "div",
      { class: "offer-bar mine", "data-key": `offer${o.id}` },
      h("span", { class: "ob-text" }, "You offer ", cardsInline(o.give), " for ", cardsInline(o.get)),
      h(
        "span",
        { class: "ob-answers" },
        others.map((i) => {
          const a = o.answers[String(i)];
          if (a === true) return h("button", { class: `btn small primary c-${colorOf(st, i)}`, onclick: () => act({ type: "trade", offer: o.id, with: i }) }, `Trade with ${seatName(st, i)}`);
          return h("span", { class: `ob-ans ${a === false ? "no" : ""}` }, seatName(st, i), a === false ? " ✗" : " …");
        }),
      ),
      h("button", { class: "btn small ghost", onclick: () => act({ type: "cancel_offer" }) }, "Withdraw"),
    );
  }
  const canPay = me && Object.entries(o.get).every(([r, n]) => (me.hand[r] || 0) >= n);
  return h(
    "div",
    { class: "offer-bar", "data-key": `offer${o.id}` },
    h("span", { class: "ob-text" }, h("span", { class: `pc-dot c-${colorOf(st, o.seat)}` }), ` ${name} offers `, cardsInline(o.give), " for ", cardsInline(o.get)),
    me?.answer
      ? h("span", { class: "ob-buttons" }, h("button", { class: "btn small primary", disabled: !canPay, title: canPay ? "" : "You don't have those cards", onclick: () => send({ type: "action", action: { type: "respond", offer: o.id, accept: true } }) }, "Accept"), h("button", { class: "btn small", onclick: () => send({ type: "action", action: { type: "respond", offer: o.id, accept: false } }) }, "Decline"))
      : h("span", { class: "ob-wait" }, me && o.answers[String(st.you.seat)] === true ? "You accepted: waiting for their choice…" : me && o.answers[String(st.you.seat)] === false ? "You declined." : g.offer_wait ? "Waiting for answers…" : ""),
  );
}

// ------------------------------------------------------------------ dialogs
function stepper(value, onChange, { max = 19, label = null, res = null } = {}) {
  return h("div", { class: "stepper" }, res ? resIcon(res) : null, label ? h("span", {}, label) : null, h("button", { class: "icon-btn", disabled: value <= 0, onclick: () => onChange(value - 1) }, "−"), h("b", {}, value), h("button", { class: "icon-btn", disabled: value >= max, onclick: () => onChange(value + 1) }, "+"));
}

function openDiscard() {
  const st = S.state;
  const me = st?.game?.me;
  if (!me?.discard || S.ui.dialog === "discard" || st.status !== "playing") return;
  S.ui.dialog = "discard";
  const need = me.discard;
  const pickd = Object.fromEntries(RES.map((r) => [r, 0]));
  const body = h("div", { class: "discard-grid" });
  const btn = h("button", { class: "btn primary" });
  let close = null;
  const draw = () => {
    const n = total(pickd);
    morph(body, RES.map((r) => h("div", { class: `dg-row r-${r}`, "data-key": r }, rcard(r, me.hand[r] - pickd[r]), stepper(pickd[r], (v) => ((pickd[r] = v), draw()), { max: Math.min(me.hand[r], pickd[r] + need - n) }))));
    btn.disabled = n !== need;
    btn.textContent = n === need ? `Discard ${need}` : `Choose ${need - n} more`;
  };
  btn.onclick = () => {
    send({ type: "action", action: { type: "discard", cards: Object.fromEntries(Object.entries(pickd).filter(([, v]) => v)) } });
    close();
  };
  draw();
  close = openDialog(h("div", { class: "modal discard" }, h("h2", {}, "🦹 The robber strikes"), h("p", { class: "sub" }, `You hold more than 7 cards: give ${need} back to the bank.`), body, h("div", { class: "actions" }, btn)), {
    dismissable: false,
    onClose: () => {
      S.ui.dialog = null;
      S.ui.closeDiscard = null;
    },
  });
  S.ui.closeDiscard = close;
}

function resPicker(title, sub, count, onDone, disabledFn = () => false) {
  const picked = [];
  let close = null;
  const row = h("div", { class: "res-pick" });
  const chosen = h("div", { class: "res-chosen" });
  const draw = () => {
    morph(row, RES.map((r) => h("button", { class: `rcard r-${r} pickable`, "data-key": r, disabled: disabledFn(r, picked), onclick: () => {
      picked.push(r);
      sfx.select();
      if (picked.length === count) {
        close();
        onDone(picked);
      } else draw();
    } }, resIcon(r), h("span", { class: "rc-name" }, RES_NAME[r]))));
    morph(chosen, picked.map((r, i) => h("span", { class: `inline-res r-${r}`, "data-key": `p${i}` }, resIcon(r))));
  };
  draw();
  close = openDialog(h("div", { class: "modal picker" }, h("h2", {}, title), h("p", { class: "sub" }, sub), row, chosen));
}

function playDev(kind) {
  const st = S.state;
  const g = st.game;
  if (kind === "knight") return act({ type: "knight" });
  if (kind === "road_building") return act({ type: "road_building" });
  if (kind === "plenty") return resPicker("Year of Plenty", "Take any two resources from the bank (tap twice for two of the same).", 2, (res) => act({ type: "plenty", resources: res }), (r, picked) => g.bank[RES.indexOf(r)] <= picked.filter((x) => x === r).length);
  if (kind === "monopoly") return resPicker("Monopoly", "Name a resource: every other player hands you all their cards of it.", 1, (res) => act({ type: "monopoly", resource: res[0] }));
}

function openTrade() {
  const st = S.state;
  const g = st.game;
  const me = g.me;
  let tab = "bank";
  let give = null;
  let get = null;
  const offerGive = Object.fromEntries(RES.map((r) => [r, 0]));
  const offerGet = Object.fromEntries(RES.map((r) => [r, 0]));
  const body = h("div", { class: "trade-body" });
  const nav = h("div", { class: "rules-tabs" });
  let close = null;
  const draw = () => {
    morph(nav, [["bank", "🏦 Bank & harbours"], ["table", "🤝 Offer to the table"]].map(([k, label]) => h("button", { class: `tab ${tab === k ? "on" : ""}`, "data-key": k, onclick: () => ((tab = k), draw()) }, label)));
    if (tab === "bank") {
      const rate = (r) => me.rates[r];
      morph(body, [
        h("p", { class: "sub", "data-key": "s1" }, "Give:"),
        h("div", { class: "res-pick", "data-key": "give" }, RES.map((r) => h("button", { class: `rcard r-${r} pickable ${give === r ? "on" : ""}`, "data-key": r, disabled: (me.hand[r] || 0) < rate(r), onclick: () => ((give = r), get === r && (get = null), draw()) }, resIcon(r), h("span", { class: "rc-name" }, `${rate(r)}:1`), h("b", { class: "rc-n" }, me.hand[r] || 0)))),
        h("p", { class: "sub", "data-key": "s2" }, "Get one:"),
        h("div", { class: "res-pick", "data-key": "get" }, RES.map((r, i) => h("button", { class: `rcard r-${r} pickable ${get === r ? "on" : ""}`, "data-key": r, disabled: r === give || g.bank[i] === 0, onclick: () => ((get = r), draw()) }, resIcon(r), h("span", { class: "rc-name" }, RES_NAME[r]), h("small", { class: "rc-bank" }, `bank ${g.bank[i]}`)))),
        h("div", { class: "actions", "data-key": "a" }, h("button", { class: "btn primary", disabled: !give || !get, onclick: () => (close(), act({ type: "bank", give, get })) }, give && get ? `Trade ${rate(give)} ${RES_NAME[give]} for 1 ${RES_NAME[get]}` : "Choose what to give and get")),
      ]);
    } else {
      const ok = total(offerGive) > 0 && total(offerGet) > 0;
      morph(body, [
        h("div", { class: "offer-cols", "data-key": "cols" }, h("div", { class: "oc" }, h("h4", {}, "You give"), RES.map((r) => h("div", { "data-key": `g${r}` }, stepper(offerGive[r], (v) => ((offerGive[r] = v), v && (offerGet[r] = 0), draw()), { max: me.hand[r] || 0, res: r })))), h("div", { class: "oc" }, h("h4", {}, "You get"), RES.map((r) => h("div", { "data-key": `t${r}` }, stepper(offerGet[r], (v) => ((offerGet[r] = v), v && (offerGive[r] = 0), draw()), { max: 9, res: r }))))),
        h("p", { class: "sub", "data-key": "hint" }, "Everyone sees the offer and answers. You choose whom to trade with."),
        h("div", { class: "actions", "data-key": "a" }, h("button", { class: "btn primary", disabled: !ok, onclick: () => (close(), act({ type: "offer", give: strip(offerGive), get: strip(offerGet) })) }, "Offer to everyone")),
      ]);
    }
  };
  draw();
  close = openDialog(h("div", { class: "modal trade" }, h("div", { class: "rules-head" }, h("h2", {}, "Trade"), h("button", { class: "icon-btn", title: "Close", onclick: () => close() }, "✕")), nav, body));
}

const strip = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));

// ------------------------------------------------------------------ end of game
function renderOverlay() {
  const st = S.state;
  const over = st && st.game && st.status === "game_over";
  if (!over || performance.now() < S.ui.summaryAt) {
    if (overlay.firstChild) overlay.replaceChildren();
    return;
  }
  if (S.ui.summaryHidden) {
    morph(overlay, h("div", { class: "mini-bar" }, "🏁 Game over", h("button", { class: "btn small primary", onclick: () => ((S.ui.summaryHidden = false), renderOverlay()) }, "Show results")));
    return;
  }
  const g = st.game;
  const r = g.result;
  const me = st.you.seat;
  const isHost = st.host === S.me;
  const won = me != null && me === r.winner;
  const title = me == null ? `🏆 ${seatName(st, r.winner)} wins!` : won ? "🏆 Victory!" : `${seatName(st, r.winner)} wins`;
  const order = st.seats.map((_, i) => i).sort((a, b) => r.points[b] - r.points[a]);
  const rows = order.map((i) =>
    h(
      "tr",
      { class: `c-${colorOf(st, i)} ${i === r.winner ? "winner" : ""}` },
      h("td", {}, h("span", { class: "pc-dot" }), " ", seatName(st, i)),
      h("td", {}, r.detail[i].settlements),
      h("td", {}, r.detail[i].cities),
      h("td", {}, r.detail[i].longest ? "+2" : ""),
      h("td", {}, r.detail[i].army ? "+2" : ""),
      h("td", {}, r.detail[i].victory || ""),
      h("td", {}, h("b", {}, r.points[i])),
    ),
  );
  const actions = [
    h("button", { class: "btn ghost", onclick: () => ((S.ui.summaryHidden = true), renderOverlay()) }, "👀 Look at the island"),
    isHost ? h("button", { class: "btn", onclick: () => send({ type: "to_lobby" }) }, "Back to lobby") : null,
    isHost ? h("button", { class: "btn primary", onclick: () => send({ type: "play_again" }) }, "Play again ↻") : h("span", { class: "grow" }, "Waiting for the host…"),
  ];
  morph(
    overlay,
    h(
      "div",
      { class: "backdrop" },
      h(
        "div",
        { class: `modal end ${won ? "won" : ""}` },
        h("h2", {}, title),
        h("p", { class: "sub" }, `${seatName(st, r.winner)} reached ${r.points[r.winner]} points on turn ${g.turn}.`),
        h("table", { class: "end-table" }, h("thead", {}, h("tr", {}, ["", "Settlements", "Cities", "Road", "Army", "VP cards", "Points"].map((x) => h("th", {}, x)))), h("tbody", {}, rows)),
        h("div", { class: "actions" }, actions),
      ),
    ),
  );
}

function confetti() {
  const layer = h("div", { class: "confetti" });
  const colors = ["#f2c14e", "#d33a2c", "#2f64cc", "#f08a1c", "#f4efe3", "#7bb34a"];
  for (let i = 0; i < 90; i++) {
    layer.append(h("i", { style: { left: `${Math.random() * 100}%`, background: pick(colors), animationDuration: `${2.2 + Math.random() * 2}s`, animationDelay: `${Math.random() * 0.8}s`, transform: `rotate(${Math.random() * 360}deg)` } }));
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 5200);
}

function showReaction(msg) {
  const st = S.state;
  const name = st?.seats.find((s) => s.member === msg.member)?.name || st?.spectators.find((s) => s.member === msg.member)?.name || "";
  let rect = msg.seat != null ? $(`.pcard[data-seat="${msg.seat}"]`)?.getBoundingClientRect() : null;
  if (!rect) rect = msg.seat != null ? $(`.pl-row[data-seat="${msg.seat}"]`)?.getBoundingClientRect() : null;
  if (!rect || !rect.width) rect = $("#main")?.getBoundingClientRect();
  if (!rect) return;
  const bubble = h("div", { class: "bubble", style: { left: `${rect.left + rect.width / 2 + (Math.random() - 0.5) * 40}px`, top: `${rect.top + 10}px` } }, msg.emoji, h("small", {}, name));
  document.body.append(bubble);
  setTimeout(() => bubble.remove(), 2300);
}

function tickTimer() {
  const bars = document.querySelectorAll(".timer-bar");
  if (!bars.length) return;
  const st = S.state;
  let frac = 0;
  let low = false;
  if (S.timer.endAt && st?.status === "playing") {
    const left = Math.max(0, S.timer.endAt - performance.now());
    frac = S.timer.total ? left / (S.timer.total * 1000) : 0;
    low = left < 10000;
    if (left > 0 && left < 5000 && (st.game.me?.my_turn || st.game.me?.discard)) {
      const sec = Math.ceil(left / 1000);
      if (sec !== S.timer.lastTick) {
        S.timer.lastTick = sec;
        sfx.tick();
      }
    }
  }
  for (const bar of bars) {
    bar.style.transform = `scaleX(${frac.toFixed(4)})`;
    bar.classList.toggle("low", low);
  }
}

// ------------------------------------------------------------------ boot
async function boot() {
  S.config = await fetch(`${BASE}api/config`).then((r) => r.json());
  setBoard(S.config.board);
  installDefs();
  router();
}
boot().catch((e) => {
  console.error(e);
  app.replaceChildren(h("div", { class: "center-msg" }, h("p", {}, "Could not load the game. Is the server running?")));
});
