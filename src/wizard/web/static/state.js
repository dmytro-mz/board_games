// The client's shared state and the small helpers every module uses.

import { gameBase, NAME_KEY, TOKEN_KEY } from "/static/shared/platform.js";
import { toast } from "/static/shared/dom.js";

export const BASE = gameBase(import.meta.url); // /g/wizard/: this game's server routes
export const $ = (sel) => document.querySelector(sel);
export const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
export const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const signed = (n) => (n < 0 ? `−${-n}` : n > 0 ? `+${n}` : "0");

// How long each event takes in the browsers (ms). The server's bots wait for the same total (`EVENT_SECONDS` in
// room.py), so a bot never starts before the last card has landed.
export const MS = { deal: 2300, trump: 700, bid: 450, reveal: 1100, play: 620, trick: 1700, round_end: 300, over: 900 };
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
    sel: null, // a card lifted by a first tap (touch screens)
    touch: false, // the last pointer was a finger
    tracker: false, // the "cards gone" panel is open
    summaryHidden: false,
    summaryAt: 0,
    panelAt: 0, // the scores of a round show from this moment on (after the last trick has been swept)
  };
}

export const S = {
  config: { suits: [], reactions: [], bots: [], rounds: {}, round_pause: 7 },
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
  // What the middle of the table shows while a move is being animated: the cards of the trick on the felt, and the
  // tricks that are won on the server but whose cards are still sitting on the table.
  stage: { trick: [], pendingWin: {}, shownBids: null },
};
localStorage.setItem(TOKEN_KEY, S.token);

// Hooks the modules fill in so they can call each other without importing in a circle.
export const hooks = { render: () => {}, renderTop: () => {}, renderOverlay: () => {}, pad: () => {} };

export const botInfo = (k) => S.bots.find((b) => b.key === k);
export const seatName = (st, seat) => st.seats[seat]?.name || "?";
export const suitName = (s) => S.config.suits[s] || "";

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

export const myTurn = (st) => !!st?.game?.me?.my_turn && !S.ui.pending;
