// The client's shared state and the small helpers every module uses.

import { gameBase, NAME_KEY, TOKEN_KEY } from "/static/shared/platform.js";
import { toast } from "/static/shared/dom.js";

export const BASE = gameBase(import.meta.url); // /g/splendor/: this game's server routes
export const $ = (sel) => document.querySelector(sel);
export const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
export const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// How long the browsers take to animate the events of one move. The server's bots wait for the same total
// (`event_seconds` in room.py), so a bot never starts before the last move has landed.
export const EVENT_MS = { take: 800, return: 700, reserve: 900, buy: 1000, refill: 550, noble: 1100, final: 900, pass: 300, over: 800 };
export function eventMs(events) {
  return events.reduce((t, e) => t + (EVENT_MS[e.kind] || 0), 0);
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
    sel: null, // the card picked: { kind: "market", level, slot } | { kind: "reserve", index } | { kind: "deck", level }
    gems: [], // the gems picked in the bank, in the order clicked
    back: [0, 0, 0, 0, 0, 0], // tokens picked to give back
    pending: false, // an action is on its way to the server
    summaryHidden: false,
    summaryAt: 0,
  };
}

export const S = {
  config: { gems: [], gem_names: [], cards: [], nobles: [], supply: {}, reactions: [], bots: [] },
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
export const legalActions = (st) => st?.game?.me?.legal || [];

// What a card costs `player` and what they would hand over: gems first, gold for what is missing.
export function payment(card, player) {
  const spec = S.config.cards[card];
  const pay = [0, 0, 0, 0, 0, 0];
  let gold = 0;
  const need = [];
  for (let g = 0; g < 5; g++) {
    const n = Math.max(0, spec.cost[g] - player.bonus[g]);
    need.push(n);
    pay[g] = Math.min(n, player.tokens[g]);
    gold += n - pay[g];
  }
  pay[5] = gold;
  return { need, pay, ok: gold <= player.tokens[5] };
}
