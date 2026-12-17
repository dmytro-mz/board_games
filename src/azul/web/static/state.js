// The client's shared state and the small helpers every module uses.

import { gameBase, NAME_KEY, TOKEN_KEY } from "/static/shared/platform.js";
import { toast } from "/static/shared/dom.js";

export const BASE = gameBase(import.meta.url); // /g/azul/: this game's server routes
export const $ = (sel) => document.querySelector(sel);
export const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
export const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// How long the browsers take to animate the events of one move. The server's bots wait for the same total
// (`event_seconds` in room.py), so a bot never starts before the last move has landed.
export const TILE_ROW_MS = 420; // wall-tiling: one pattern line after the other, all players at once
export function eventMs(events) {
  let t = 0;
  const rows = events.filter((e) => e.kind === "tile" || e.kind === "lost").map((e) => e.row);
  if (rows.length) t += 550 + TILE_ROW_MS * (Math.max(...rows) + 1);
  for (const e of events) {
    if (e.kind === "take") t += 950;
    else if (e.kind === "floor") t += e.tiles.length ? 900 : 0;
    else if (e.kind === "refill") t += 1200;
    else if (e.kind === "bonus") t += 300 + 500 * (!!e.rows.length + !!e.cols.length + !!e.colors.length);
    else if (e.kind === "over") t += 800;
  }
  return t;
}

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
    sel: null, // the tiles picked up: { src: "3" | "center", color }
    view: null, // the seat whose board is shown large
    pending: false, // an action is on its way to the server
    summaryHidden: false,
    summaryAt: 0,
  };
}

export const S = {
  config: { colors: [], wall: [], floor: [], factories: {}, scoring: {}, reactions: [], bots: [] },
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
  hold: new Set(), // pieces that have arrived but whose flight has not landed yet: they stay invisible
  anim: 0, // counts applied states: an animation of an older state stops when a newer one is applied
};
localStorage.setItem(TOKEN_KEY, S.token);

// Hooks the modules fill in so they can call each other without importing in a circle.
export const hooks = { render: () => {}, renderTop: () => {}, renderOverlay: () => {} };

export const botInfo = (k) => S.bots.find((b) => b.key === k);
export const seatName = (st, seat) => st.seats[seat]?.name || "?";
export const colorName = (c) => cap(S.config.colors[c] || "");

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

// Which seat's board is shown large: the one picked in the rail, else mine, else the one on turn.
export function viewSeat(st) {
  const g = st.game;
  if (S.ui.view != null && st.seats[S.ui.view]) return S.ui.view;
  if (st.you.seat != null) return st.you.seat;
  return g?.current != null ? g.current : 0;
}

export const myTurn = (st) => !!st?.game?.me?.my_turn;
