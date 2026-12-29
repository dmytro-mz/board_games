// The client's one state object and the few actions every view needs.
import { NAME_KEY, TOKEN_KEY } from "/static/shared/platform.js";
import { openDialog, toast } from "/static/shared/dom.js";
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

/** What the player has open, picked or answered at the table, as it is when a game begins. `syncUi` below is the one place
 * that takes any of it away when the game moves on.
 * zoom {id, ch, own}: a card in large (own: from my hand or play area) · sheet: a seat · view: a discard pile · mons: a
 * region · trade: the offer being put together · aside: the battle, the cards or the result
 * stepped aside · away: so did the question of the game, and with it all that lies over the map (`tabWas`: the tab to come back
 * to on a phone) · sel {go}: a place on the map · count,
 * picks: the number and the dice chosen so far · ask: a side quest still waiting at "End turn" · asked: such quests
 * already answered with "end anyway" (`quest:side`) */
const atTable = () => ({ zoom: null, sheet: null, view: null, mons: null, trade: null, aside: false, away: false, tabWas: null, sel: null, count: null, picks: [], ask: null, asked: new Set() });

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
  // draft, newName: words typed but not sent yet; a question that closes their dialog does not lose them
  ui: { menu: false, chat: false, draft: "", newName: null, unread: 0, mapzoom: false, tab: null, pend: false, ...atTable() },
  hooks: { render() {} },
  dialogs: new Set(), // how to close each dialog that lies over the whole page (rules, a new name, ending the game)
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
/** Do I hold this card, in my hand or in play? */
export const holds = (p, id) => !!p && [p.dev, p.gf, p.held].some((list) => Array.isArray(list) && list.some((x) => x.id === id));

const gameNo = (st) => (st?.game ? st.step.split(".")[0] : "");
/** Names the question this player has to answer: every step of the game opens a new one. "": nothing is asked. */
const question = (st) => (st?.game?.over ? "over" : asked(st) ? st.step : "");

/** Names the news the table waits for this player to read. "": none. */
const unread = (st) => (st?.game?.reading?.you ? st.step : "");

/** A question of yours (or the end of the game) opens: whatever you were looking at gives way, so that nothing can hide
 * it. The turn menu is no such question: the table shows it, and a card may stay open while you play from it. */
function clearView() {
  Object.assign(S.ui, { zoom: null, sheet: null, view: null, mons: null, menu: false });
  if (document.getElementById("vp").classList.contains("cmp")) S.ui.chat = false; // on a phone the log covers the table
  const name = document.getElementById("newname")?.value;
  for (const close of [...S.dialogs]) close();
  if (name != null) S.ui.newName = name;
}

/** A new state came in: drop everything the player had open, picked or answered that no longer fits it. */
export function syncUi(prev, next) {
  const u = S.ui;
  const g = next.game;
  u.pend = false;
  if (!g || gameNo(prev) !== gameNo(next)) {
    Object.assign(u, atTable()); // another game, or none
    S.reacts = {};
    if (!g) return;
  }
  // answers to a question die with it: it was answered, the time ran out, or somebody else decides now
  if (question(prev) !== question(next)) {
    Object.assign(u, { aside: false, away: false, tabWas: null, sel: null, count: null, picks: [], ask: null, trade: null });
    if (question(next) && asked(next)?.kind !== "turn") clearView();
  }
  // so does news that the table waits for: its OK must not lie behind a sheet, a card or the rules
  if (unread(next) && unread(prev) !== unread(next)) clearView();
  const p = g.players[next.you.seat];
  if (u.zoom?.own && !holds(p, u.zoom.id)) u.zoom = null; // the card was used
  if (u.mons && !g.zones[u.mons].mon.length) u.mons = null;
  // "end the turn anyway" counts while the hero stays where that side quest waits
  const waits = (key) => {
    const [id, i] = key.split(":");
    return p?.quest?.id === id && !p.quest.sq[i] && card(id).sides[i].arg === p.loc;
  };
  u.asked = new Set([...u.asked].filter(waits));
}

export const isHost = () => S.state?.host === S.state?.you.member;
export function send(msg) {
  if (S.ws && S.ws.readyState === WebSocket.OPEN) S.ws.send(JSON.stringify(msg));
  else toast("Not connected. Reconnecting…", true);
}

/** Send a game action the server listed as legal (or a trade offer). */
export function act(action) {
  if (S.ui.pend) return;
  if (S.state?.game?.reading?.you) {
    clearView(); // opened since: the OK comes back into sight
    S.ui.trade = null;
    S.hooks.render();
    return toast("First press OK on what happened");
  }
  S.ui.pend = true;
  S.ui.sel = null;
  if (action.t !== "bribe") S.ui.zoom = null; // what follows must not hide behind the card (a friend may be bribed again)
  send({ type: "action", action });
}

export function fail(message) {
  S.ui.pend = false;
  toast(message, true);
  sfx.error();
}

/** A dialog over the whole page that a question of the game may close. Returns how to close it. */
export function pageDialog(content, onClose) {
  const close = openDialog(content, {
    onClose() {
      S.dialogs.delete(close);
      onClose?.();
    },
  });
  S.dialogs.add(close);
  return close;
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
