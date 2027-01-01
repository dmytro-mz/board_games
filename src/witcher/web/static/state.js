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
 * already answered with "end anyway" (`quest:side`) · notes: what is told in passing (a good fortune card, the war track),
 * until the player's next action */
const atTable = () => ({ zoom: null, sheet: null, view: null, mons: null, trade: null, aside: false, away: false, tabWas: null, sel: null, count: null, picks: [], ask: null, asked: new Set(), notes: [] });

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
  log: [], // what the table has said up to the step on show
  later: [], // and what comes after it
  state: null, // the game as of the step this player has read up to (pace.js)
  live: null, // the last state that came in
  reacts: {},
  // draft, newName: words typed but not sent yet; a question that closes their dialog does not lose them
  ui: { menu: false, chat: false, draft: "", newName: null, unread: 0, mapzoom: false, tab: null, pend: false, ...atTable() },
  hooks: { render() {}, logged() {}, ready: () => true },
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

/** A question of yours (or the end of the game) opens: whatever you were looking at gives way, so that nothing can hide
 * it. The turn menu is no such question: the table shows it, and a card may stay open while you play from it. */
export function clearView() {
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
  if (S.ui.pend || !S.hooks.ready()) return; // something is still to be read: fx.js points at it
  S.ui.pend = true;
  S.ui.sel = null;
  S.ui.notes = [];
  if (action.t !== "bribe") S.ui.zoom = null; // what follows must not hide behind the card (a friend may be bribed again)
  send({ type: "action", action });
}

// ------------------------------------------------------------------ the log keeps pace with the table (pace.js)
const at = (step) => step.split(".").reduce((sum, n) => sum * 1e6 + Number(n), 0);
const isLater = (e, st) => !!e.step && !!st?.game && at(e.step) > at(st.step);
/** A line of the log came in: one of a step that this player has not got to yet waits. */
export function logged(e) {
  if (isLater(e, S.state)) return void S.later.push(e);
  S.log.push(e);
  S.hooks.logged([e]);
}
/** The whole log comes (again): `releaseLog` gives what belongs to the table on show. */
export function putOffLog(log) {
  S.log = [];
  S.later = log;
  if (S.state) releaseLog(S.state);
}
export function releaseLog(st) {
  const next = S.later.filter((e) => !isLater(e, st));
  if (!next.length) return;
  S.later = S.later.filter((e) => isLater(e, st));
  S.log.push(...next);
  S.hooks.logged(next);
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
