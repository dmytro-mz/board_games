import { NAME_KEY, frameLoop, gameBase, leaveRoom, socketUrl } from "/static/shared/platform.js";
import { copyText, h, openDialog, toast } from "/static/shared/dom.js";
import { S, act, asked, clearView, fail, game, logged, pageDialog, send, syncUi } from "./state.js";
import { sfx, unlockAudio, setMuted, setVolume, toggleSound } from "./sound.js";
import { renderLobby } from "./lobby.js";
import { findPictures } from "./art.js";
import { buildTable, noteMoves, renderTable, tableClick } from "./table.js";
import { clearResults, dismissReveal, nudge, playEvents, putAway, showReaction, unread } from "./fx.js";
import { clock, comeBack, moveOn, receive } from "./pace.js";
import "./hints.js";
import { panelClick, renderPanels, renderLogFeed, appendLogEntries, rulesDialog, toggleFullScreen, waitingFree } from "./panels.js";

const BASE = gameBase(import.meta.url);
const stage = document.getElementById("app");
const vp = document.getElementById("vp");
let mode = null; // "lobby" | "table"
let layout = ""; // what the compact layout was last fitted to
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
export const reducedMotion = () => calm.matches;

// ------------------------------------------------------------------ the 1440x900 stage, scaled to the window
// A phone (a low or narrow window) gets the compact layout instead, at a readable size. The lobby becomes scrolling
// sections. The table shows one part at a time, picked on a rail of tabs (map, your sheet, the players, the log); held
// upright (`up`) the rail lies at the bottom and the map and your tray share one tab. Only the board is scaled, dialogs a
// little.
let scale = 1;
export const stageScale = () => scale;
export const isCompact = () => vp.classList.contains("cmp");
const BOARD = [966, 644];
const ZONES = 138; // the obstacle zones end here, from the left edge of the board
function fit() {
  const compact = innerHeight < 520 || innerWidth < 900;
  const up = compact && innerHeight > innerWidth;
  vp.classList.toggle("cmp", compact);
  vp.classList.toggle("up", up);
  if (compact) {
    scale = 1;
    stage.style.transform = "";
    stage.style.left = stage.style.top = "0px";
    vp.classList.remove("lk");
    vp.style.setProperty("--k", 1);
    // game.css: the rail is 64 px wide or 56 px high, the header 44 px, upright 78 px
    const room = innerWidth - (up ? 0 : 64);
    const high = innerHeight - (up ? 78 + 56 : 44);
    // "Where do you go?" takes the free strip beside the map (a wide phone) or a bar above it: the map stays in full view.
    // Which region, or which obstacle: the zones on the left edge of the board stay in view. The question takes the free
    // strip, else what is right of the zones; held upright it lies under the board (which gives way when it is short).
    // Which space of your sheet: the sheet stays in view, held upright in place of the board.
    const ask = askedOn(S.state);
    const zones = ask === "region" || ask === "obstacle";
    const strip = (ask === "move" || ask === "region") && !up ? room - (high * BOARD[0]) / BOARD[1] : 0;
    const beside = strip >= (zones ? 240 : 190);
    const above = ask === "move" && !beside ? (up ? 58 : 42) : 0;
    const large = S.ui.mapzoom && !zones;
    const bw = room - (beside ? strip : 0);
    const bh = up ? Math.min(high - above - (zones ? Math.min(270, high * 0.52) : 0), large ? high * 0.6 : (bw * BOARD[1]) / BOARD[0]) : high - above;
    const whole = Math.min(bw / BOARD[0], bh / BOARD[1]);
    const bk = large ? Math.max(whole * 1.9, up ? 0.8 : 0) : whole;
    const bx = zones && !beside && !up ? 0 : Math.max(0, (bw - BOARD[0] * bk) / 2);
    vp.classList.toggle("sd", beside);
    vp.classList.toggle("mz", large);
    vp.classList.toggle("zq", zones);
    vp.classList.toggle("rq", ask === "row");
    vp.style.setProperty("--zx", `${Math.ceil(64 + ZONES * bk)}px`);
    vp.style.setProperty("--sd", `${Math.floor(strip)}px`);
    vp.style.setProperty("--by", `${above}px`);
    vp.style.setProperty("--bh", `${up && ask === "row" ? 0 : Math.floor(bh + above)}px`);
    vp.style.setProperty("--bk", bk.toFixed(4));
    vp.style.setProperty("--bx", `${bx}px`);
    vp.style.setProperty("--mk", up ? 1 : Math.min(1, Math.max(innerWidth / 1125, innerHeight / 520)).toFixed(4));
    return;
  }
  const k = Math.min(innerWidth / 1440, innerHeight / 900);
  scale = k;
  stage.style.transform = `scale(${k})`;
  vp.style.setProperty("--k", k);
  // a small window makes the place names tiny: their ribbons grow back by up to a third
  vp.classList.toggle("lk", k < 0.9);
  vp.style.setProperty("--lk", Math.min(1.35, 1 / k).toFixed(3));
  stage.style.left = `${Math.max(0, (innerWidth - 1440 * k) / 2)}px`;
  stage.style.top = `${Math.max(0, (innerHeight - 900 * k) / 2)}px`;
}
/** What an open question is about, so that it stays in view: where to go, which region or obstacle, which space of your
 * sheet ("": nothing of the table). */
function askedOn(st) {
  const pd = asked(st);
  if (S.ui.away || (st?.game?.bt && !S.ui.aside)) return ""; // the player looks at the whole map, or a battle covers it
  return ["move", "region", "row"].includes(pd?.kind) ? pd.kind : ["obstacle", "which"].includes(pd?.why) ? "obstacle" : "";
}
addEventListener("resize", () => {
  fit();
  render();
});
fit();

// ------------------------------------------------------------------ a phone held upright: the map is small, so say once that sideways it is larger
const UPRIGHT = "witcher.upright"; // "keep it upright" was chosen on this device
let uprightOk = false;
try {
  uprightOk = !!localStorage.getItem(UPRIGHT);
} catch {
  /* storage blocked: the hint comes back on the next visit */
}
function rotateHint() {
  const upright = mode === "table" && innerWidth < 700 && innerHeight > innerWidth * 1.1;
  const el = document.getElementById("rotate");
  if (!upright || uprightOk) return el?.remove();
  if (el) return;
  const close = () => {
    uprightOk = true;
    try {
      localStorage.setItem(UPRIGHT, "1");
    } catch {
      /* see above */
    }
    rotateHint();
  };
  const phone = `<svg width="96" height="96" viewBox="0 0 96 96" fill="none" stroke="#f0d58a" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><g class="rot-ph"><rect x="30" y="14" width="36" height="64" rx="7"/><path d="M44 70h8"/></g><path d="M78 30a34 34 0 0 1 4 26M82 56l-8-3M82 56l3-8" stroke="#9fb0c8" stroke-width="3"/></svg>`;
  const box = h("div", { class: "rot-box" }, h("div", { class: "rot-ic" }), h("h2", {}, "Turn your phone sideways"), h("p", {}, "The table is wide: held sideways the map is larger. Upright you can play as well, with your sheet under the map."), h("button", { class: "btn", onclick: close }, "Keep it upright"));
  box.firstChild.innerHTML = phone;
  document.body.append(h("div", { id: "rotate", class: "rotate", role: "dialog", "aria-label": "Turn your phone sideways" }, box));
}
addEventListener("resize", rotateHint);

// ------------------------------------------------------------------ routing and the socket
const code = () => location.pathname.match(/\/r\/([A-Za-z0-9]{4,8})\/?$/)?.[1].toUpperCase() ?? null;

async function boot() {
  const c = code();
  if (!c) return leaveRoom();
  S.code = c;
  document.title = `The Witcher Adventure Game · ${c}`;
  const cfg = fetch(`${BASE}api/config`).then((r) => r.json());
  [S.cfg] = await Promise.all([cfg, cfg.then((c) => findPictures(render, c.pictures))]);
  if (!S.name && !S.urlToken) await askName(`Join table ${c}`);
  stage.replaceChildren(h("div", { class: "center-msg" }, h("p", {}, "Gathering the heroes…")));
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
    banner();
    if (S.fatal) return;
    S.reconnectTimer = setTimeout(connect, Math.min(8000, 400 * 2 ** S.retry++));
  };
}

function banner() {
  let el = document.getElementById("conn");
  if (!el) {
    el = h("div", { id: "conn", class: "conn-banner" }, "Reconnecting…");
    document.body.append(el);
  }
  el.hidden = S.connected || !!S.fatal;
}

function onMessage(msg) {
  switch (msg.type) {
    case "welcome":
      S.me = msg.you;
      S.bots = msg.bots;
      S.connected = true;
      S.retry = 0;
      banner();
      comeBack(msg.log);
      renderLogFeed();
      break;
    case "state":
      receive(msg, applyState);
      if (document.hidden && asked(msg)) document.title = "🔔 Your turn! · The Witcher";
      break;
    case "log":
      logged(msg.entry);
      if (msg.entry.kind === "chat" && msg.entry.member !== S.me) {
        sfx.chat();
        if (!S.ui.chat) {
          S.ui.unread++;
          render();
        }
      }
      break;
    case "react":
      showReaction(msg);
      break;
    case "error":
      fail(msg.message);
      render();
      break;
    case "fatal":
      S.fatal = msg.message;
      if (S.ws) S.ws.close();
      stage.replaceChildren(h("div", { class: "center-msg" }, h("div", {}, h("h2", {}, msg.message), h("p", {}, "Tables close a while after everyone has left."), h("button", { class: "btn pri", onclick: () => leaveRoom() }, "Start a new table"))));
      break;
  }
}

/** The table moves on to this state: the present one, or the next one this player has not seen (pace.js). */
function applyState(next) {
  const prev = S.state;
  const acted = S.ui.pend; // this is what came of the player's own click
  S.state = next;
  syncUi(prev, next);
  const events = next.event?.events || [];
  if (!document.hidden) noteMoves(events);
  followPrompt(prev, next);
  render();
  const pg = prev?.game;
  const ng = next.game;
  const another = pg && prev.step.split(".")[0] !== next.step.split(".")[0]; // begun while this page was not connected
  if (next.event?.kind === "game_start" || !ng || another) clearResults();
  // a page that was loaded anew has not seen the table before this step: it is told the news, nothing moves
  if (ng && (pg || next.event?.news)) playEvents(another ? null : prev, next, acted, document.hidden || !pg);
  if (next.status === "playing" && prev && prev.status !== "playing" && !document.hidden) sfx.war();
  const g = next.game;
  const mine = asked(next);
  if (mine?.kind === "turn" && asked(prev)?.kind !== "turn" && g.turn.n === 0 && !document.hidden) setTimeout(() => sfx.turn(), 250);
  // the turn menu does not close what you are reading: a word says that it is your turn
  const covered = S.ui.zoom || S.ui.sheet != null || S.ui.view || S.ui.mons || S.dialogs.size;
  if (mine?.kind === "turn" && pg && pg.turn.seat !== g.turn.seat && covered) toast("It is your turn");
}
S.hooks.logged = appendLogEntries;
S.hooks.moveOn = () => moveOn(applyState);
/** May the player act now? Not before they have read what is on show: it is brought to the front. What only passes by is
 * put away, and what they pressed counts when the table is still the one they saw. */
S.hooks.ready = () => {
  const step = S.state?.step;
  putAway();
  if (!unread()) return S.state?.step === step;
  clearView();
  S.ui.trade = null;
  render();
  nudge();
  return false;
};
/** On the compact table a prompt of yours brings up the part it is about: the map to travel, your sheet for your turn. */
function followPrompt(prev, next) {
  if (!isCompact() || !next.game) return;
  const pd = asked(next);
  if (!pd || (asked(prev)?.kind === pd.kind && askedOn(prev) === askedOn(next))) return;
  const tab = pd.kind === "turn" || pd.kind === "row" ? "me" : askedOn(next) ? "map" : null;
  if (tab) {
    S.ui.tab = tab;
    S.ui.chat = false;
  }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && S.code) document.title = `The Witcher Adventure Game · ${S.code}`;
});

// ------------------------------------------------------------------ the turn timer counts down once a second without a loop of its own
const tickTimer = frameLoop(
  () => {
    const el = document.getElementById("timer");
    if (!el) return;
    const left = Math.max(0, (clock() - performance.now()) / 1000);
    const text = `⏱ ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")}`;
    if (el.textContent !== text) el.textContent = text;
    el.classList.toggle("low", left < 15);
  },
  () => clock() > performance.now() && !document.hidden,
);

// ------------------------------------------------------------------ rendering
// where keyboard focus goes when the control that had it is gone: the prompt that just opened, else the table
let keyboard = false; // the player is using the keyboard (a pointer press turns this off): only then focus is restored
addEventListener("keydown", () => (keyboard = true), true);
addEventListener("pointerdown", () => (keyboard = false), true);
const NEXTFOCUS = ".modal [data-a]:not(.dim, .info), .dock [data-a]:not(.lookb), .ask [data-a], g.reach, #tray [data-a]:not(.info)";
export function render() {
  const st = S.state;
  if (!st) return;
  const want = st.status === "lobby" || !st.game ? "lobby" : "table";
  if (want !== mode) {
    mode = want;
    stage.replaceChildren();
    stage.className = want === "lobby" ? "v-lobby" : "v-table";
    if (want === "table") buildTable(stage);
    fit();
    rotateHint();
  }
  // keyboard focus survives a re-render: patched controls keep it; a control drawn anew gets it back by its action
  const focused = keyboard && document.activeElement?.getAttribute?.("data-a");
  if (mode === "lobby") renderLobby(stage, st);
  else {
    const now = `${askedOn(st)}|${S.ui.mapzoom}`;
    if (isCompact() && now !== layout) {
      layout = now;
      fit();
    }
    renderTable(stage, st);
    renderPanels(stage, st);
    if (isCompact()) vp.style.setProperty("--dh", `${document.querySelector("#dockw .dock:not(.wait):not(.pill)")?.offsetHeight ?? 0}px`);
  }
  if (focused && (document.activeElement === document.body || !document.activeElement)) {
    const back = document.querySelector(`[data-a="${CSS.escape(focused)}"]`) || document.querySelector(NEXTFOCUS);
    back?.focus({ preventScroll: true });
  }
  tickTimer();
}
S.hooks.render = render;

// ------------------------------------------------------------------ one click handler for everything with data-a
document.addEventListener("click", (e) => {
  unlockAudio();
  const el = e.target.closest("[data-a]");
  if (S.ui.menu && !e.target.closest(".menu") && !e.target.closest("#b2")) {
    S.ui.menu = false;
    render();
  }
  if (!el) return;
  const [name, ...rest] = el.dataset.a.split("|");
  const arg = rest.join("|");
  if (name === "act") {
    sfx.click();
    const action = JSON.parse(arg);
    if (action.t === "end" && !unread()) {
      const w = waitingFree(game());
      if (w) {
        S.ui.ask = w;
        return render();
      }
    }
    return act(action);
  }
  if (name === "menu") {
    S.ui.menu = !S.ui.menu;
    return render();
  }
  if (name === "leave") return leaveTable();
  if (name === "copy") return copyInvite();
  if (name === "rules") return rulesDialog(S.cfg);
  if (name === "full") return void toggleFullScreen().then(render, () => toast("The browser did not allow full screen"));
  if (name === "mute") {
    toggleSound();
    render();
    sfx.select(); // heard at once: this loud
    return;
  }
  if (name === "send") return send(JSON.parse(arg));
  if (name === "rename") return renamePrompt();
  if (name === "end_game") return endGameDialog();
  if (!panelClick(name, arg, e)) tableClick(name, arg, e);
});

function endGameDialog() {
  S.ui.menu = false;
  render();
  let close = null;
  const yes = h("button", { class: "btn pri", onclick: () => (close(), send({ type: "to_lobby" })) }, "End the game");
  const box = h("div", { class: "modal2", role: "alertdialog", "aria-label": "End the game" }, h("h2", {}, "End the game?"), h("p", { class: "sub" }, "The game ends for everyone and the table goes back to the lobby. This cannot be undone."), h("div", { class: "actions" }, h("button", { class: "btn", onclick: () => close() }, "Keep playing"), yes));
  close = pageDialog(box);
  yes.focus();
}

// ------------------------------------------------------------------ keyboard play: Enter or Space presses the focused control, 1-9 pick a prompt's option
// only what is in sight: a card or another panel over the table hides the prompt, and so do dice that still roll
const KEYOPTS = "#dockw:not(.landing):not(.wait) .dock:not(.wait) :is(.opt.go, .colb), #modal:not(.wait) .v-pick .pickc";
document.addEventListener("keydown", (e) => {
  const t = e.target;
  if (e.altKey || e.ctrlKey || e.metaKey || t.closest?.("input, textarea, select, .backdrop")) return;
  if ((e.key === "Enter" || e.key === " ") && t.getAttribute?.("data-a")) {
    e.preventDefault();
    t.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    return;
  }
  if (/^[1-9]$/.test(e.key) && mode === "table") {
    const opt = document.querySelectorAll(document.querySelector("#pnl.own") ? ".v-zoom .zact [data-a^='act|']" : KEYOPTS)[Number(e.key) - 1];
    if (opt) {
      e.preventDefault();
      opt.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || document.querySelector(".backdrop")) return;
  const u = S.ui;
  if (u.zoom) u.zoom = null;
  else if (u.view) u.view = null;
  else if (u.mons) u.mons = null;
  else if (u.sheet != null) u.sheet = null;
  else if (u.trade) u.trade = null;
  else if (dismissReveal()) return;
  else if (u.ask) u.ask = null;
  else if (u.sel) u.sel = null;
  else if (u.chat) u.chat = false;
  else if (u.menu) u.menu = false;
  else return;
  render();
});
document.addEventListener("input", (e) => {
  if (e.target.matches("[data-vol]")) {
    setVolume(Number(e.target.value) / 100);
    setMuted(Number(e.target.value) === 0);
    render(); // the entry above the slider says whether there is sound
  }
});

export function leaveTable() {
  S.ws?.close();
  leaveRoom();
}

function inviteUrl() {
  const base = S.cfg.public_url || location.origin;
  return `${base}/r/${S.code}`;
}
async function copyInvite() {
  await copyText(inviteUrl());
  toast("Invite link copied");
}

export function askName(title, dismissable = false) {
  return new Promise((resolve) => {
    const suggestion = S.name || ["Geralt's friend", "Wandering bard", "Lone traveller", "Dwarven smith", "Lodge sorceress"][Math.floor(Math.random() * 5)];
    const input = h("input", { class: "text", id: "newname", value: (dismissable && S.ui.newName) || S.name, placeholder: suggestion, maxlength: 20, style: { width: "100%" } });
    let close = null;
    const done = (e) => {
      e?.preventDefault();
      const name = (input.value || suggestion).trim().slice(0, 20);
      S.name = name;
      try {
        localStorage.setItem(NAME_KEY, name);
      } catch {
        /* storage blocked (private mode): the name lasts for this visit */
      }
      resolve(name); // before `close`, which gives up without one
      close();
    };
    const box = h("div", { class: "modal2" }, h("h2", {}, title), h("p", { class: "sub" }, "Pick a name the others will see."), h("form", { onsubmit: done }, input, h("div", { class: "actions" }, h("button", { class: "btn pri", type: "submit" }, dismissable ? "Change it" : "Join the table"))));
    close = dismissable ? pageDialog(box, () => resolve(null)) : openDialog(box, { dismissable });
    S.ui.newName = null;
    input.focus();
  });
}

async function renamePrompt() {
  S.ui.menu = false;
  const name = await askName("Change your name", true);
  if (name) send({ type: "rename", name });
}

boot();
