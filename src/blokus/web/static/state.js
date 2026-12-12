// The client's shared state and the small helpers every module uses.

import { gameBase, NAME_KEY, TOKEN_KEY } from "/static/shared/platform.js";
import { toast } from "/static/shared/dom.js";

export const BASE = gameBase(import.meta.url); // /g/blokus/: this game's server routes
export const $ = (sel) => document.querySelector(sel);
export const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
export const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// How long each event takes in the browsers. The server's bots wait for the same total (`EVENT_SECONDS` in room.py),
// so a bot never starts before the last move has landed.
export const MS = { place: 700, pass: 1000, undo: 400, over: 900 };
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

const readHints = () => {
  try {
    return localStorage.getItem("blokus.hints") !== "0";
  } catch {
    return true;
  }
};

export function freshUi() {
  return {
    menu: false, // the ⋯ menu
    sideOpen: false, // the chat and log drawer: closed until someone asks for it
    unread: 0,
    tray: null, // the colour whose pieces are shown
    sel: null, // the piece picked in the tray
    shape: null, // its cells in the way it is turned now
    pos: null, // where the ghost hangs on the board: its top-left square
    touch: false, // the last pointer on the board was a finger
    hints: readHints(), // little dots on the squares where the next piece may go
    pending: false, // an action is on its way to the server
    summaryHidden: false,
    summaryAt: 0,
  };
}

export const S = {
  config: { colors: [], pieces: [], variants: {}, puzzles: [], reactions: [], bots: [], scoring: {} },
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
  live: false, // the state being rendered came with a move: new pieces animate
};
localStorage.setItem(TOKEN_KEY, S.token);

// Hooks the modules fill in so they can call each other without importing in a circle.
export const hooks = { render: () => {}, renderTop: () => {}, renderOverlay: () => {}, tray: () => {}, dock: () => {} };

export const botInfo = (k) => S.bots.find((b) => b.key === k);
export const variantOf = (st) => S.config.variants[st.variant] || S.config.variants.classic;
export const colorName = (c) => cap(S.config.colors[c] || "");
export const seatName = (st, seat) => st.seats[seat]?.name || "?";

// The seat that owns a colour for good (null: the shared colour of a three-player game).
export function ownerOf(st, color) {
  const v = variantOf(st);
  const i = v.seat_colors.findIndex((cs) => cs.includes(color));
  return i < 0 ? null : i;
}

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

export const myTurn = (st) => !!st?.game?.me?.my_turn;
