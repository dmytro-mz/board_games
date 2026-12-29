// The nonograms client: the connection, the puzzle list and the panel beside the board (board.js draws and edits the board).
//
// Edits show at once and are sent to the server, which keeps the sheet; each is remembered until its `ack`, so a dropped
// connection loses nothing: after reconnecting they are laid over the server's sheet and sent again.
import { NAME_KEY, TOKEN_KEY, gameBase, leaveRoom, roomCode, socketUrl } from "/static/shared/platform.js";
import { h, toast } from "/static/shared/dom.js";
import { CROSS, DOT, EMPTY, FILL, createBoard } from "./board.js";

const BASE = gameBase(import.meta.url);
const app = document.getElementById("app");
const $ = (id) => document.getElementById(id);
const store = {
  get(k, d = null) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
/** A "continue on another device" link carries the player's token: /r/CODE?me=TOKEN. */
function linkedToken() {
  const t = new URLSearchParams(location.search).get("me");
  if (!t || !/^[0-9a-f]{16,64}$/.test(t)) return null;
  history.replaceState({}, "", location.pathname);
  return t;
}
const token = linkedToken() || store.get(TOKEN_KEY) || Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
store.set(TOKEN_KEY, token);

const S = {
  puzzles: [], byId: new Map(),
  ws: null, state: null, fatal: null,
  sheets: {}, // puzzle id -> {cells: "0102…", sec, done}
  pending: new Map(), nextId: 1, // edits the server hasn't confirmed
  size: store.get("nonograms.size", "All"), hide: store.get("nonograms.hide") === "1",
  sec: 0, since: 0, asked: false, // the open puzzle's clock; whether Check was just pressed
};
let board = null;

// ------------------------------------------------------------------ connection
const send = (m) => { if (S.ws?.readyState === WebSocket.OPEN) S.ws.send(JSON.stringify(m)); };

function connect() {
  const ws = (S.ws = new WebSocket(socketUrl(BASE, roomCode())));
  ws.onopen = () => ws.send(JSON.stringify({ token, name: store.get(NAME_KEY, "") }));
  ws.onmessage = (e) => receive(JSON.parse(e.data));
  ws.onclose = () => {
    if (S.ws !== ws || S.fatal) return;
    document.body.classList.add("offline");
    setTimeout(connect, 1200);
  };
}

function receive(m) {
  switch (m.type) {
    case "sheets": // the first message that matters after (re)connecting
      document.body.classList.remove("offline");
      S.sheets = m.sheets;
      for (const edit of S.pending.values()) send(edit);
      if (document.hidden) send({ type: "pause", on: true });
      if (!S.state.open && !$("lobby")) showLobby();
      else if ($("lobby")) fillLobby();
      break;
    case "sheet":
      if (m.sheet) S.sheets[m.puzzle] = m.sheet;
      else delete S.sheets[m.puzzle];
      if ($("lobby") && !$("lobby").hidden) fillLobby();
      break;
    case "state":
      S.state = m;
      if (!m.open && board?.sheet && m.event?.kind === "close" && m.event.member === m.you) showLobby(); // closed on another screen
      friends();
      break;
    case "board": showBoard(m); break;
    case "ack":
      S.pending.delete(m.id);
      if (m.error) { toast(m.error, true); showBoard(m.board); }
      break;
    case "hint": onHint(m.hint); break;
    case "check": onCheck(m); break;
    case "error": toast(m.message, true); break;
    case "fatal":
      S.fatal = m.message;
      app.replaceChildren(h("div", { class: "note" }, h("p", {}, m.message), h("button", { class: "cta", onclick: leaveRoom }, "Back to the start")));
      break;
  }
}

// ------------------------------------------------------------------ the puzzle list
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const wanted = () => S.puzzles.filter((p) => S.size === "All" || p.size === S.size);
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Both views live side by side; `build` makes them once. */
function build() {
  if ($("lobby")) return;
  const hide = h("input", { type: "checkbox", id: "hide", checked: S.hide, onchange: (e) => { S.hide = e.target.checked; store.set("nonograms.hide", S.hide ? "1" : "0"); fillLobby(); } });
  hide.checked = S.hide;
  app.replaceChildren(
    h("main", { id: "lobby", class: "view" },
      h("div", { class: "head" },
        h("h1", { "aria-label": "Nonograms" }, wordmark()),
        h("div", { class: "count" }, h("span", { id: "count" }), " · ", h("button", { class: "link", id: "leave", onclick: leaveRoom }, "Leave room")),
        h("div", { class: "filters" },
          h("div", { class: "seg", id: "sizes" }, ["All", "Medium", "Big", "Huge"].map((s) => h("button", { "data-size": s, onclick: () => { S.size = s; store.set("nonograms.size", s); fillLobby(); } }, s))),
          h("label", { class: "check" }, hide, " Hide done"),
          h("button", { class: "cta", id: "random", onclick: random }, "Random puzzle"))),
      h("div", { id: "friends" }),
      h("div", { id: "tiles" }),
      credits()),
    h("main", { id: "game", class: "view", hidden: true },
      h("div", { id: "side" },
        h("button", { class: "link", id: "back", onclick: closePuzzle }, "← Puzzles"),
        h("div", { id: "info" }, h("div", { id: "title" }), h("div", { class: "meta", id: "meta" }), h("div", { class: "meta", id: "by" }), h("div", { class: "meta", id: "prog" })),
        h("div", { id: "modebox" }, h("div", { class: "modes" }, MODES.map(([t, name, key]) => modeButton(t, name, key))), h("div", { id: "modename" })),
        h("div", { class: "tools" }, TOOLS.map(([key, name, run], i) => h("button", { class: "tool", "data-tool": i, onclick: () => { run(); side(); } }, h("kbd", {}, key), name))),
        h("div", { id: "msg", role: "status" })),
      h("div", { id: "stage" }, h("canvas", { id: "board" }))));
  board = createBoard($("board"), { onEdit, onChange: (what) => { if (what === "edit") { S.asked = false; say(""); } side(); } });
}

function showLobby() {
  build();
  stopClock();
  board.close();
  $("game").hidden = true;
  $("lobby").hidden = false;
  fillLobby();
  friends();
}

function fillLobby() {
  $("count").replaceChildren(h("b", {}, S.puzzles.filter((p) => S.sheets[p.id]?.done).length), ` of ${S.puzzles.length} done`);
  for (const b of $("sizes").children) b.ariaPressed = String(b.dataset.size === S.size);
  const shown = wanted().filter((p) => !(S.hide && S.sheets[p.id]?.done));
  $("tiles").replaceChildren(...(shown.length ? shown.map(tile) : [h("div", { class: "empty" }, "All of these are done. Well solved!")]));
}

function tile(p) {
  const s = S.sheets[p.id];
  const share = s && !s.done ? Math.min(100, Math.round((100 * [...s.cells].filter((c) => c === "1").length) / p.filled)) : 0;
  return h("button", { class: `tile${s?.done ? " done" : ""}`, "data-puzzle": p.id, onclick: () => send({ type: "open", puzzle: p.id }) },
    h("div", { class: "pic" }, thumb(p, s),
      s?.done ? h("span", { class: "stamp" }, tick(), "Done") : null,
      s && !s.done ? h("div", { class: "bar" }, h("i", { style: { width: `${share}%` } })) : null),
    h("b", { title: p.title }, p.title),
    h("small", {}, `${p.w}×${p.h} · ${p.level}${s?.done ? ` · ${clock(s.sec)}` : ""}`));
}

function tick() {
  const el = h("span", { "aria-hidden": "true" });
  el.innerHTML = '<svg width="11" height="11" viewBox="0 0 11 11" style="display:block"><path d="M1 6l3 3 6-8" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  return el;
}

/** A tile's picture: an empty grid with what is filled so far, or the finished picture alone. */
function thumb(p, s) {
  const d = devicePixelRatio || 1, c = Math.max(1, Math.floor((148 * d) / Math.max(p.w, p.h))), W = p.w * c + 1, H = p.h * c + 1;
  const cv = h("canvas", { width: W, height: H, style: { width: `${W / d}px`, height: `${H / d}px` } }), x = cv.getContext("2d");
  if (!s?.done) {
    x.fillStyle = css("--line");
    for (let i = 0; i <= p.w; i += 5) x.fillRect(i * c, 0, 1, H);
    for (let i = 0; i <= p.h; i += 5) x.fillRect(0, i * c, W, 1);
    x.fillRect(p.w * c, 0, 1, H);
    x.fillRect(0, p.h * c, W, 1);
  }
  x.fillStyle = css("--ink");
  if (s) for (let i = 0; i < s.cells.length; i++) if (s.cells[i] === "1") x.fillRect((i % p.w) * c, Math.floor(i / p.w) * c, c, c);
  return cv;
}

function wordmark() {
  const F = { N: "1000111001101011001110001", O: "0111010001100011000101110", G: "0111110000100111000101111", R: "1111010001111101001010001", A: "0111010001111111000110001", M: "1000111011101011000110001", S: "0111110000011100000111110" };
  const text = "NONOGRAMS", c = 14, w = text.length * 6 + 1, rows = 7, cv = h("canvas", { id: "word", width: w * c + 2, height: rows * c + 2 }), x = cv.getContext("2d");
  x.fillStyle = css("--sheet");
  x.fillRect(0, 0, cv.width, cv.height);
  x.fillStyle = css("--line");
  for (let i = 0; i <= w; i++) x.fillRect(i * c, 0, 2, cv.height);
  for (let i = 0; i <= rows; i++) x.fillRect(0, i * c, cv.width, 2);
  x.fillStyle = css("--ink");
  [...text].forEach((ch, k) => [...F[ch]].forEach((v, i) => { if (v === "1") x.fillRect((1 + k * 6 + (i % 5)) * c + 2, (1 + Math.floor(i / 5)) * c + 2, c - 2, c - 2); }));
  return cv;
}

function credits() {
  const link = (href, text) => h("a", { href, target: "_blank", rel: "noopener" }, text);
  const by = (name) => S.puzzles.filter((p) => p.author === name).length;
  return h("p", { class: "credit" },
    `${by("Board Games")} puzzles are our own. ${by("Alexander Meshcheryakov")} are by Alexander Meshcheryakov (`, link("https://www.gnu.org/licenses/old-licenses/gpl-2.0.html", "GPL-2.0"),
    `), ${by("Jan Wolter")} by Jan Wolter (`, link("https://creativecommons.org/licenses/by/3.0/", "CC BY 3.0"),
    `) and ${by("Frederico Vera")} by Frederico Vera (`, link("https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 4.0"),
    "), collected in the open ", link("https://github.com/Sprunth/nonogram-db", "Nonogram Database"), ".");
}

/** What the others in the room are doing. */
function friends() {
  const box = $("friends");
  if (!box || !S.state) return;
  const others = S.state.members.filter((m) => m.id !== S.state.you && m.online);
  box.replaceChildren(...others.flatMap((m, i) => [i ? " · " : "", h("b", {}, m.name), m.puzzle ? ` is solving ${S.byId.get(m.puzzle)?.title}` : " is choosing", ` (${m.done} done)`]));
}

/** A random puzzle of the chosen size: an untouched one, else an unfinished one, else any. */
function random() {
  const all = wanted(), pool = [all.filter((p) => !S.sheets[p.id]), all.filter((p) => !S.sheets[p.id]?.done), all].find((a) => a.length);
  send({ type: "open", puzzle: pool[Math.floor(Math.random() * pool.length)].id });
}

// ------------------------------------------------------------------ solving
function showBoard(m) {
  build();
  const p = S.byId.get(m.puzzle), cells = Uint8Array.from(m.cells, Number), marks = { ...m.marks };
  if (!m.done) for (const e of S.pending.values()) {
    if (e.puzzle !== m.puzzle) continue;
    for (const [i, v] of e.cells) cells[i] = v;
    for (const [k, v] of e.marks) { if (v === null) delete marks[k]; else marks[k] = v; }
  }
  const fresh = board.sheet?.p !== p;
  $("lobby").hidden = true;
  $("game").hidden = false;
  board.open(p, cells, marks, m.done);
  S.sec = m.sec;
  S.since = Date.now();
  if (fresh) {
    S.asked = false;
    $("title").textContent = p.title;
    $("title").title = p.title;
    $("meta").textContent = `${p.w}×${p.h} · ${p.level}`;
    $("by").textContent = `by ${p.author}`;
    say("");
  }
  if (m.done) {
    stopClock();
    $("msg").replaceChildren(h("span", {}, `Done in ${clock(m.sec)}`), h("button", { class: "cta", id: "next", onclick: nextPuzzle }, "Next puzzle"));
  } else startClock();
  side();
}

function onEdit(cells, marks) {
  const edit = { type: "edit", id: S.nextId++, puzzle: board.sheet.p.id, cells, marks };
  S.pending.set(edit.id, edit);
  send(edit);
}

const closePuzzle = () => {
  send({ type: "close" });
  showLobby();
};

/** The next puzzle in the list that isn't done. */
function nextPuzzle() {
  const i = S.puzzles.indexOf(board.sheet.p), next = [...S.puzzles.slice(i + 1), ...S.puzzles.slice(0, i)].find((p) => !S.sheets[p.id]?.done);
  if (next) send({ type: "open", puzzle: next.id });
  else closePuzzle();
}

function onHint(hint) {
  if (!board.sheet || board.sheet.done) return;
  if (!hint) return say("There is a mistake somewhere. Try Check first.");
  if (!hint.cells) return say("Nothing more is certain from one line alone.");
  board.showHint(hint);
  say(`Look at ${hint.row ? "row" : "column"} ${hint.line + 1}: ${hint.cells} ${hint.cells > 1 ? "cells are" : "cell is"} certain.`);
}

function onCheck({ wrong, cells }) {
  if (!board.sheet || board.sheet.done) return;
  S.asked = wrong > 0 && !cells;
  board.showWrong(cells);
  if (!wrong) say("No mistakes so far.");
  else if (cells) say(`${wrong} wrong, circled on the board.`);
  else say(`${wrong} wrong ${wrong > 1 ? "cells" : "cell"}. Press C again to see where.`);
}

// ------------------------------------------------------------------ the panel beside the board
const GLYPH = {
  [FILL]: '<rect x="13" y="13" width="24" height="24" fill="currentColor"/>',
  [CROSS]: '<path d="M15 15l20 20M35 15L15 35" stroke="currentColor" stroke-width="3"/>',
  [EMPTY]: '<rect x="14" y="14" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  [DOT]: '<circle cx="25" cy="25" r="5.5" fill="currentColor"/>',
};
const MODES = [[FILL, "Filled", 1], [CROSS, "Cancel", 2], [EMPTY, "White", 3], [DOT, "Dot", 4]];
const TOOLS = [ // key, name, what it does, when it can
  ["Q", "Clear all dots", () => board.clearDots(), (g) => g.g.includes(DOT)],
  ["W", "Dots to filled", () => board.fillDots(), (g) => g.g.includes(DOT)],
  ["Z", "Undo", () => board.undo(), (g) => g.past.length],
  ["Y", "Redo", () => board.redo(), (g) => g.next.length],
  ["H", "Hint", () => send({ type: "hint" }), () => true],
  ["C", "Check", () => send({ type: "check", show: S.asked }), () => true],
  ["+", "Zoom in", () => board.zoom(1.3), (g) => g.zoom < g.zmax, true],
  ["−", "Zoom out", () => board.zoom(1 / 1.3), (g) => g.zoom > 1, true],
];

function modeButton(t, name, key) {
  const b = h("button", { class: "mode", "data-mode": t, "aria-label": name, onclick: () => { board.pick(t); side(); } }, h("i", {}), String(key));
  b.firstChild.innerHTML = `<svg viewBox="0 0 50 50">${GLYPH[t]}</svg>`;
  return b;
}

const say = (text) => $("msg").replaceChildren(text);

function side() {
  const g = board.sheet;
  if (!g) return;
  for (const b of document.querySelectorAll(".mode")) b.ariaPressed = String(Number(b.dataset.mode) === board.tool);
  $("modename").textContent = MODES.find((m) => m[0] === board.tool)[1];
  for (const b of document.querySelectorAll(".tool")) {
    const [, , , can, always] = TOOLS[b.dataset.tool];
    b.disabled = (g.done && !always) || !can(g);
  }
  progress();
}

const seconds = () => S.sec + (S.timer ? Math.floor((Date.now() - S.since) / 1000) : 0);
function progress() {
  const g = board.sheet;
  if (!g) return;
  const lines = [...g.rowDone, ...g.colDone];
  $("prog").textContent = `${clock(seconds())} · ${lines.filter(Boolean).length} of ${lines.length} lines`;
}

// The clock ticks only while an unsolved puzzle is open and visible.
function startClock() {
  stopClock();
  if (!document.hidden) S.timer = setInterval(progress, 1000);
}
function stopClock() {
  clearInterval(S.timer);
  S.timer = 0;
}
document.addEventListener("visibilitychange", () => {
  send({ type: "pause", on: document.hidden });
  if (!board?.sheet || board.sheet.done) return;
  if (document.hidden) {
    S.sec = seconds();
    stopClock();
  } else {
    S.since = Date.now();
    startClock();
  }
});

// By key position, so the shortcuts work in any keyboard layout.
const KEYS = {
  Digit1: () => board.pick(FILL), Digit2: () => board.pick(CROSS), Digit3: () => board.pick(EMPTY), Digit4: () => board.pick(DOT),
  Numpad1: () => board.pick(FILL), Numpad2: () => board.pick(CROSS), Numpad3: () => board.pick(EMPTY), Numpad4: () => board.pick(DOT),
  KeyQ: TOOLS[0][2], KeyW: TOOLS[1][2], KeyZ: (e) => (e.shiftKey ? board.redo() : board.undo()), KeyY: TOOLS[3][2], KeyH: TOOLS[4][2], KeyC: TOOLS[5][2],
  Equal: TOOLS[6][2], NumpadAdd: TOOLS[6][2], Minus: TOOLS[7][2], NumpadSubtract: TOOLS[7][2],
  ArrowLeft: () => board.pan(-3, 0), ArrowRight: () => board.pan(3, 0), ArrowUp: () => board.pan(0, -3), ArrowDown: () => board.pan(0, 3),
};
const ONCE = /^(Digit|Numpad\d|Key[QWHC])/; // holding these down does nothing more
addEventListener("keydown", (e) => {
  if (!board?.sheet || e.altKey || ((e.metaKey || e.ctrlKey) && e.code !== "KeyZ")) return;
  if (e.code === "Escape") return board.drop();
  const run = KEYS[e.code];
  if (!run || board.busy || (board.sheet.done && !/^(Equal|Minus|Numpad(Add|Sub)|Arrow)/.test(e.code))) return;
  e.preventDefault();
  if (e.repeat && ONCE.test(e.code)) return;
  run(e);
  side();
});

// ------------------------------------------------------------------ start
const config = await (await fetch(`${BASE}api/config`)).json();
S.puzzles = config.puzzles;
for (const p of S.puzzles) {
  p.filled = p.rows.flat().reduce((a, b) => a + b, 0);
  S.byId.set(p.id, p);
}
connect();
