// Every page goes through the game at its player's own pace. The server sends each step as the table is after it; while
// something is left to read here the later ones wait, and what the page shows is the game as of the step its player has
// read up to. Who is here, the chat, reactions and the clock are always the present ones.
// The words in fx.js: news (it has an OK), a brief result (it goes by itself). Nobody else waits for any of it: the server
// only hears what was read, so that a page that comes back begins with what was not.
import { S, asked, clearView, mySeat, putOffLog, releaseLog } from "./state.js";
import { newsOf, reading, unread, unreadHere, writeNotes } from "./fx.js";

const queue = []; // the steps that wait, oldest first. Steps without news are put together (`join`)
let got = 0; // the last step received (its `seq`): one that is sent again after a lost connection is known
let own = false; // the step on show was this player's doing
let open = 0; // the step on show has something to read: say so when it was read
let read = 0; // everything up to here was read
let said = 0; // and this much of it the server has been told on this connection
let drawn = false; // the page was drawn since `moveOn` began
let called = ""; // the step whose news was brought to the front because the table waits for this player

const gameNo = (st) => (st?.game ? st.step.split(".")[0] : "");

/** A state came from the server. `present(state)` lays it before the player (app.js). */
export function receive(msg, present) {
  const step = msg.event?.events ? msg.event : null; // else only who is here has changed, or whose time ran out
  if (step && msg.seq <= got) return;
  if (step) got = msg.seq;
  msg.at = performance.now();
  S.live = msg;
  const last = queue.at(-1) ?? S.state;
  if (!msg.game || (S.state && gameNo(S.state) !== gameNo(msg))) {
    queue.length = open = 0; // the game that was being read is gone
    put(msg, present);
  } else if (step || !last || last.step !== msg.step) join(msg);
  else if (queue.length) queue[queue.length - 1] = { ...msg, seq: last.seq, event: last.event };
  else present(msg);
  drawn = !queue.length;
  moveOn(present);
}

function join(msg) {
  const tail = queue.at(-1);
  if (!tail || tail.event?.news || msg.event?.news) return void queue.push(msg);
  const events = [...(tail.event?.events ?? []), ...(msg.event?.events ?? [])].slice(-30); // enough to see who walked where
  queue[queue.length - 1] = { ...msg, event: { kind: "move", events } };
}

/** Lay a step before the player. */
function put(st, present) {
  if (open) [read, open] = [open, 0]; // all of the one before was read, else this one would wait
  if (st.event?.events) own = st.event.seat != null && st.event.seat === st.you.seat;
  if (st.event?.news) open = st.seq;
  releaseLog(st);
  present(now(st));
  drawn = true;
}

/** What is always the present: who is here, and the clock. */
function now(st) {
  const { seats, spectators, host, settings } = S.live;
  if (!st.game) return st;
  const left = clock() - performance.now();
  const { time_left: _, ...game } = st.game;
  if (left > 0) Object.assign(game, { time_left: left / 1000, time_total: S.live.game.time_total });
  return { ...st, seats, spectators, host, settings, game };
}
/** When the running clock is over (0: none runs). While this page is behind, only its player's own clock is of interest. */
export function clock() {
  const left = S.live?.game?.time_left;
  return left == null || (queue.length && !asked(S.live)) ? 0 : S.live.at + left * 1000;
}

/** Go on to the next step with something to read, or to the present. Called when a state comes in and when the last thing
 * of a step was read. */
export function moveOn(present) {
  while (queue.length && !reading()) put(queue.shift(), present);
  if (open && !reading()) [read, open] = [open, 0];
  if (read > said && S.ws?.readyState === WebSocket.OPEN) S.ws.send(JSON.stringify({ type: "read", seq: (said = read) }));
  if (!S.live) return;
  if (S.state) S.state = now(S.state);
  // the table waits for this player, or it was their own doing: what is to be read must not lie behind what they opened
  const call = unread() && (own || asked(S.live)) ? S.live.step : "";
  if (call && call !== called) clearView();
  if (!drawn || queue.length || call !== called || unread()) S.hooks.render(); // (a phone's tab says that news waits there)
  [called, drawn] = [call, false];
  writeNotes();
}

/** A new connection: what was said on the old one may be lost, and the log comes again as a whole. */
export function comeBack(log) {
  said = 0;
  putOffLog(log);
}

/** How many more things this player has to press OK on after the one on show. */
export function left() {
  let n = unreadHere();
  let prev = S.state;
  for (const st of queue) {
    n += newsOf(prev, st).told.filter((x) => x.ok).length;
    prev = st;
  }
  return n;
}
/** Do the others wait for this player to decide, while they are still reading? What came of their own move does not count:
 * then it is simply their turn. */
export const waitedFor = () => {
  const pd = S.live && mySeat() != null ? asked(S.live) : null;
  return pd && (queue.length || !own) ? pd.kind : "";
};
