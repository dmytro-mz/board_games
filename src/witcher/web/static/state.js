// The client's one state object and the few actions every view needs.
import { NAME_KEY, TOKEN_KEY } from "/static/shared/platform.js";
import { toast } from "/static/shared/dom.js";
import { sfx } from "./sound.js";

const URL_TOKEN = (() => {
  const t = new URLSearchParams(location.search).get("me");
  if (!t || !/^[0-9a-f]{16,64}$/.test(t)) return null;
  history.replaceState({}, "", location.pathname);
  return t;
})();

function newToken() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// storage can be blocked (private mode, strict settings): then the identity lasts for this visit only
const stored = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const S = {
  cfg: null,
  token: URL_TOKEN || stored(TOKEN_KEY) || newToken(),
  urlToken: URL_TOKEN,
  name: stored(NAME_KEY) || "",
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
  reacts: {},
  ui: { menu: false, chat: false, unread: 0, zoom: null, sheet: null, view: null, aside: false, mapzoom: false, usemenu: null, count: null, mons: null, pend: false, sel: null, picks: [], trade: null, ask: null, asked: new Set() },
  hooks: { render() {} },
};
try {
  localStorage.setItem(TOKEN_KEY, S.token);
} catch {
  /* see stored() */
}

export const hero = (id) => S.cfg.heroes[id];
export const card = (id) => S.cfg.cards[id];
export const game = () => S.state?.game ?? null;
export const mySeat = () => S.state?.you.seat ?? null;
/** The seat's time ran out: the autopilot finishes the turn and nothing is asked of its player. */
export const timedOut = (seat = mySeat(), st = S.state) => seat != null && !!st?.seats[seat]?.timed_out;
/** The open question of the game when it is this player's to answer, else null. */
export const asked = (st = S.state) => {
  const g = st?.game;
  return g?.pending && !g.over && g.pending.who === st.you.seat && !timedOut(st.you.seat, st) ? g.pending : null;
};
export const isHost = () => S.state?.host === S.state?.you.member;
export function send(msg) {
  if (S.ws && S.ws.readyState === WebSocket.OPEN) S.ws.send(JSON.stringify(msg));
  else toast("Not connected. Reconnecting…", true);
}

/** Send a game action the server listed as legal (or a trade offer). */
export function act(action) {
  if (S.ui.pend) return;
  S.ui.pend = true;
  S.ui.sel = null;
  send({ type: "action", action });
}

export function fail(message) {
  S.ui.pend = false;
  toast(message, true);
  sfx.error();
}

/** Keyboard play: every control (an element with data-a) of freshly parsed html gets a tab stop and a role.
 * Done on the parsed nodes before they are patched in, so the attributes are part of what morph compares. */
export function keyable(nodes) {
  for (const n of nodes) {
    if (n.nodeType !== 1) continue;
    const list = n.matches("[data-a]") ? [n, ...n.querySelectorAll("[data-a]")] : n.querySelectorAll("[data-a]");
    for (const el of list) {
      if (!el.getAttribute("data-a") || el.classList.contains("dim") || el.hasAttribute("tabindex")) continue;
      el.setAttribute("tabindex", "0");
      el.setAttribute("role", "button");
      // a button is named by its words; one drawn with icons only says what it does in its title
      const title = el.getAttribute("title");
      if (title && !el.hasAttribute("aria-label")) el.setAttribute("aria-label", title);
    }
  }
  return nodes;
}
