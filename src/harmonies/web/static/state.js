// The client's shared state and the small helpers every module uses.

import { gameBase, NAME_KEY, TOKEN_KEY } from "/static/shared/platform.js";
import { toast } from "/static/shared/dom.js";

export const BASE = gameBase(import.meta.url); // /g/harmonies/: this game's server routes
export const $ = (sel) => document.querySelector(sel);
export const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
export const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// How long each step of a move takes in the browsers. The server's bots wait for the same total (`EVENT_SECONDS` in
// room.py), so a bot never starts before the last move has landed.
export const MS = { take: 750, place: 550, undo: 400, card: 700, cube: 650, complete: 900, spirit: 700, swap_card: 700, discard_token: 500, solo_discard: 500, refill: 950, row: 650, final: 600, game_over: 800 };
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
    scoreOpen: false,
    view: null, // the seat whose board is shown
    selColor: null, // the token chosen in the hand
    hover: null, // a board cell the pointer is over
    lit: null, // { seat, category } highlighted in the score pad
    swap: false, // solo: choosing a card to swap
    pending: false, // an action is on its way to the server
    summaryHidden: false,
    summaryAt: 0,
    spiritShown: false,
  };
}

export const S = {
  config: { cards: [], sides: {}, colors: [], player_colors: [], scoring: {}, reactions: [], bots: [] },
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
  vis: null, // while a move is animated: what the table looked like between its events
  hold: new Set(), // pieces that have arrived but whose flight has not landed yet: they stay invisible
  anim: 0, // counts applied states: an animation of an older state stops when a newer one is applied
  last: {}, // seat -> cells that changed on its last turn
};
localStorage.setItem(TOKEN_KEY, S.token);

// Hooks the modules fill in so they can call each other without importing in a circle.
export const hooks = { render: () => {}, renderDock: () => {}, renderTop: () => {}, renderOverlay: () => {} };

export const card = (id) => S.config.cards[id];
export const botInfo = (k) => S.bots.find((b) => b.key === k);
export const seatName = (st, seat) => st.seats[seat]?.name || "?";
export const colorOf = (st, seat) => st.seats[seat]?.color || S.config.player_colors[seat] || "sun";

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

// Which seat's board is on screen: the one picked in the player list, else mine, else the one on turn.
export function viewSeat(st) {
  const g = st.game;
  if (S.ui.view != null && st.seats[S.ui.view]) return S.ui.view;
  if (st.you.seat != null) return st.you.seat;
  return g ? Math.min(g.current, st.seats.length - 1) : 0;
}

export const myTurn = (st) => !!st?.game?.me?.my_turn;
