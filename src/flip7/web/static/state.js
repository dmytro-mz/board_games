// The client's shared state and the small helpers every module uses.

import { gameBase, NAME_KEY, TOKEN_KEY } from "/static/shared/platform.js";
import { toast } from "/static/shared/dom.js";

export const BASE = gameBase(import.meta.url); // /g/flip7/: this game's server routes
export const $ = (sel) => document.querySelector(sel);
export const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
export const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const signed = (n) => (n < 0 ? `−${-n}` : n > 0 ? `+${n}` : "0");

// How long each event takes in the browsers (ms). The server's bots wait for the same total (`EVENT_SECONDS` in
// room.py), so a bot never starts before the last card has landed.
export const MS = {
  deal: 900,
  draw: 550,
  place: 0,
  assign: 600,
  saved: 900,
  bust: 1000,
  stay: 600,
  freeze: 900,
  flip3: 800,
  aside: 400,
  fizzle: 500,
  flip7: 1300,
  reshuffle: 900,
  round_end: 500,
  over: 900,
};
export const eventMs = (events) => events.reduce((t, e) => t + (MS[e.kind] || 0), 0);

function newToken() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function takeTokenFromUrl() {
  const params = new URLSearchParams(location.search);
  const t = params.get("me");
  if (!t || !/^[0-9a-f]{16,64}$/.test(t)) return null;
  history.replaceState({}, "", location.pathname);
  return t;
}
export const URL_TOKEN = takeTokenFromUrl();

export function freshUi() {
  return {
    menu: false, // the ⋯ menu
    sideOpen: false, // the chat and log drawer: closed until someone asks for it
    unread: 0,
    pending: false, // an action is on its way to the server
    touch: false, // the last pointer was a finger
    tracker: false, // the "cards left" panel is open
    summaryHidden: false,
    summaryAt: 0,
    panelAt: 0, // the scores of a round show from this moment on
  };
}

export const S = {
  config: { labels: [], counts: [], reactions: [], bots: [], win_score: 200, round_pause: 8 },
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
  timer: { endAt: 0, total: 0 },
  layout: "",
  queue: [],
  pumpTimer: 0,
  busyUntil: 0,
  // While a move is being animated the table is drawn from this copy of the game, which the events change one by one
  // (`anim.js`); null at rest, when the table shows the state as the server sent it.
  anim: null,
};
localStorage.setItem(TOKEN_KEY, S.token);

// Hooks the modules fill in so they can call each other without importing in a circle.
export const hooks = { render: () => {}, renderTop: () => {}, renderOverlay: () => {}, pad: () => {} };

export const botInfo = (k) => S.bots.find((b) => b.key === k);
export const seatName = (st, seat) => st.seats[seat]?.name || "?";
// The game as the table shows it: the animated copy while a move plays, else the server's state.
export const shown = (st) => S.anim?.g || st?.game;

export function saveName(name) {
  name = (name || "").trim().slice(0, 20);
  if (!name) return S.name;
  S.name = name;
  localStorage.setItem(NAME_KEY, name);
  return name;
}

export function send(msg) {
  if (S.ws && S.ws.readyState === WebSocket.OPEN) S.ws.send(JSON.stringify(msg));
  else toast("Not connected. Reconnecting…", true);
}

// An intent is on its way: the controls stay still until the server's answer arrives (a double click would only
// be an error).
export function act(action) {
  if (S.ui.pending) return;
  S.ui.pending = true;
  send({ type: "action", action });
  hooks.render();
}

export const myTurn = (st) => !!st?.game?.me?.my_turn && !S.ui.pending && !S.anim;
