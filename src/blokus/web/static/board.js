// The board: the squares, the pieces on them, the dots that show where the next piece may go and the ghost of the
// piece being placed. Legality lives on the server: the client only reads the zone it sends (`forbid` squares are never
// legal, a piece must also cover a `touch` square) to colour the ghost and explain a refusal.

import { h, s, toast } from "/static/shared/dom.js";
import { block, bounds, flipX, piece, turnCw } from "./pieces.js";
import { sfx } from "./sound.js";
import { $, act, calm, colorName, hooks, S, variantOf } from "./state.js";

let built = null; // { key, w, h } of the svg that exists
let parts = null; // the layers of the svg
let occ = new Set(); // squares with a piece on them
let bannerTimer = 0;
const view = { z: 1, x: 0, y: 0 }; // the zoom: 1 shows the whole board; x, y is the top-left of what is shown
const touches = new Map(); // fingers on the board (pinch and two-finger pan)
let gesture = null;
let drag = null; // a pan with the mouse

export const boardWrap = () => h("div", { class: "board-wrap", id: "board-wrap" }, h("div", { class: "board-banner", id: "banner" }));

// ------------------------------------------------------------------ the svg
function build(v) {
  const { w, h: rows } = v;
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < w; x++) cells.push(s("rect", { class: "sq", x: x + 0.04, y: y + 0.04, width: 0.92, height: 0.92, rx: 0.12 }));
  const starts = v.first_corner
    ? [[0, 0], [w - 1, 0], [0, rows - 1], [w - 1, rows - 1]].map(([x, y]) => s("circle", { class: "start", cx: x + 0.5, cy: y + 0.5, r: 0.26 }))
    : [];
  parts = {
    pieces: s("g", { class: "pieces" }),
    hints: s("g", { class: "hints" }),
    remote: s("g", { class: "ghost remote" }), // the piece another player is holding over the board
    ghost: s("g", { class: "ghost" }),
    fx: s("g", { class: "fx" }),
  };
  const hit = s("rect", { class: "hit", x: -0.3, y: -0.3, width: w + 0.6, height: rows + 0.6, fill: "transparent" });
  const svg = s(
    "svg",
    { class: "board-svg", id: "board", viewBox: `-0.25 -0.25 ${w + 0.5} ${rows + 0.5}`, preserveAspectRatio: "xMidYMid meet", role: "img", "aria-label": "The board" },
    s("rect", { class: "board-bg", x: -0.25, y: -0.25, width: w + 0.5, height: rows + 0.5, rx: 0.35 }),
    s("g", { class: "squares" }, cells),
    starts,
    parts.pieces,
    parts.hints,
    parts.remote,
    parts.ghost,
    parts.fx,
    hit,
  );
  hit.addEventListener("pointermove", onMove);
  hit.addEventListener("pointerdown", onDown);
  hit.addEventListener("pointerleave", onLeave);
  hit.addEventListener("pointerup", onUp);
  hit.addEventListener("pointercancel", onUp);
  hit.addEventListener("contextmenu", (e) => e.preventDefault());
  hit.addEventListener("click", onClick);
  hit.addEventListener("wheel", onWheel, { passive: false });
  built = { key: `${w}x${rows}`, w, h: rows, svg };
  Object.assign(view, { z: 1, x: -0.25, y: -0.25 });
  touches.clear();
  gesture = drag = null;
  return svg;
}

function ensure(v) {
  const wrap = $("#board-wrap");
  if (!wrap) return null;
  if (!built || built.key !== `${v.w}x${v.h}` || !wrap.contains(built.svg)) wrap.prepend(build(v));
  return built;
}

const idxCells = (idxs, w) => idxs.map((i) => [i % w, Math.floor(i / w)]);

function pieceGroup(color, id, idxs, w, fresh) {
  const cells = idxCells(idxs, w);
  const g = s("g", { class: `pc c${color}${fresh ? " drop" : ""}`, "data-key": `${color}-${id}` }, cells.map(([x, y], i) => block(x, y, { style: `--i:${i}` })));
  if (fresh) {
    const cx = cells.reduce((a, c) => a + c[0] + 0.5, 0) / cells.length;
    const cy = cells.reduce((a, c) => a + c[1] + 0.5, 0) / cells.length;
    const ring = s("circle", { class: `ring c${color}`, cx, cy, r: 1.6 });
    parts.fx.append(ring);
    ring.addEventListener("animationend", () => ring.remove(), { once: true });
    setTimeout(() => ring.remove(), 1200);
  }
  return g;
}

// ------------------------------------------------------------------ rendering
export function renderBoard(st) {
  const g = st.game;
  if (!g) return;
  const v = variantOf(st);
  const b = ensure(v);
  if (!b) return;
  const fresh = S.live && !calm.matches;
  const want = new Map();
  occ = new Set();
  g.placed.forEach((list, c) => list.forEach(([id, idxs]) => {
    want.set(`${c}-${id}`, [c, id, idxs]);
    idxs.forEach((i) => occ.add(i));
  }));
  const have = new Map([...parts.pieces.children].map((el) => [el.getAttribute("data-key"), el]));
  for (const [key, el] of have) if (!want.has(key)) el.remove();
  for (const [key, [c, id, idxs]] of want) if (!have.has(key)) parts.pieces.append(pieceGroup(c, id, idxs, v.w, fresh));
  const last = g.last ? `${g.last.color}-${g.last.piece}` : null;
  for (const el of parts.pieces.children) el.classList.toggle("last", el.getAttribute("data-key") === last);
  const wrap = $("#board-wrap");
  wrap.classList.toggle("mine", !!g.me?.my_turn && g.phase === "playing");
  wrap.classList.toggle("over", g.phase === "over");
  renderHints(st);
  drawGhost();
  drawRemote();
}

function zone(st) {
  const me = st.game?.me;
  if (!me?.my_turn || S.ui.tray == null) return null;
  return me.zones?.[String(S.ui.tray)] || null;
}

function renderHints(st) {
  const z = zone(st);
  const v = variantOf(st);
  const dots = [];
  if (z && z.touch && st.settings.assist) {
    for (let i = 0; i < z.touch.length; i++) {
      if (z.touch[i] === "1" && z.forbid[i] === "0") dots.push(s("circle", { class: `hint c${S.ui.tray}`, cx: (i % v.w) + 0.5, cy: Math.floor(i / v.w) + 0.5, r: 0.14 }));
    }
  }
  parts.hints.replaceChildren(...dots);
}

// ------------------------------------------------------------------ the ghost
// Why a placement would be refused, or null when it is fine.
export function problem(cells, st = S.state) {
  const z = zone(st);
  const v = variantOf(st);
  if (!z) return "It is not your turn";
  let touches = z.touch == null;
  for (const [x, y] of cells) {
    if (x < 0 || y < 0 || x >= v.w || y >= v.h) return "Keep the piece on the board";
    const i = y * v.w + x;
    if (occ.has(i)) return "That square is taken";
    if (z.forbid[i] === "1") return "Pieces of one colour may only touch at corners";
    if (z.touch && z.touch[i] === "1") touches = true;
  }
  if (!touches) return st.game.placed[S.ui.tray].length ? "A new piece must touch one of your colour's pieces at a corner" : "The first piece must cover a corner of the board";
  return null;
}

const ghostCells = () => (S.ui.sel != null && S.ui.shape && S.ui.pos ? S.ui.shape.map(([x, y]) => [x + S.ui.pos.x, y + S.ui.pos.y]) : null);

// What another player holds over the board right now (S.remoteAim, from `aim` messages and the snapshot).
export function drawRemote() {
  if (!parts) return;
  const aim = S.remoteAim;
  if (!aim || S.state?.game?.phase !== "playing") return parts.remote.replaceChildren();
  parts.remote.setAttribute("class", `ghost remote c${aim.color}`);
  parts.remote.replaceChildren(...aim.cells.map(([x, y]) => block(x, y)));
}

// Telling the others which piece we hold: at most one message per AIM_GAP ms, always ending with the latest.
const AIM_GAP = 60;
let aimWanted = ""; // what the others should see ("" = nothing)
let aimSent = ""; // what they were last told
let aimCells = null;
let aimTimer = 0;
let aimAt = 0;

function shareAim(cells) {
  const g = S.state?.game;
  const mine = !!g?.me?.my_turn && g.phase === "playing";
  aimCells = mine ? cells : null;
  aimWanted = aimCells ? `${S.ui.tray}|${aimCells.join(";")}` : "";
  if (!mine) aimSent = ""; // the server has forgotten it with the move
  if (aimWanted === aimSent || aimTimer) return;
  const wait = aimAt + AIM_GAP - performance.now();
  if (wait <= 0) flushAim();
  else aimTimer = setTimeout(flushAim, wait);
}

function flushAim() {
  aimTimer = 0;
  if (aimWanted === aimSent || S.ws?.readyState !== WebSocket.OPEN) return;
  aimSent = aimWanted;
  aimAt = performance.now();
  S.ws.send(JSON.stringify({ type: "aim", color: S.ui.tray, cells: aimCells }));
}

export function drawGhost() {
  if (!parts) return;
  const cells = ghostCells();
  shareAim(cells);
  if (!cells || !S.state?.game) return parts.ghost.replaceChildren();
  const bad = problem(cells);
  parts.ghost.setAttribute("class", `ghost c${S.ui.tray} ${bad ? "bad" : "ok"}`);
  parts.ghost.replaceChildren(...cells.map(([x, y]) => block(x, y)));
}

function shake() {
  if (calm.matches) return;
  parts.ghost.classList.remove("shake");
  void parts.ghost.getBoundingClientRect();
  parts.ghost.classList.add("shake");
}

// ------------------------------------------------------------------ zoom and pan
const bounds0 = () => ({ x: -0.25, y: -0.25, w: built.w + 0.5, h: built.h + 0.5 });
export const getZoom = () => view.z;

function applyView() {
  if (!built) return;
  const b = bounds0();
  const w = b.w / view.z;
  const h = b.h / view.z;
  view.x = Math.min(Math.max(view.x, b.x), b.x + b.w - w);
  view.y = Math.min(Math.max(view.y, b.y), b.y + b.h - h);
  built.svg.setAttribute("viewBox", `${view.x} ${view.y} ${w} ${h}`);
  built.svg.classList.toggle("zoomed", view.z > 1);
  const label = $("#zoom-label");
  if (label) label.textContent = `${Math.round(view.z * 100)}%`;
}

// Zoom by `factor`, keeping the board point (px, py) where it is on the screen.
function zoomAt(factor, px, py) {
  const z = Math.min(6, Math.max(1, view.z * factor));
  if (z === view.z) return;
  const k = view.z / z;
  view.x = px - (px - view.x) * k;
  view.y = py - (py - view.y) * k;
  view.z = z;
  applyView();
}

export function zoomBy(factor) {
  if (!built) return;
  const b = bounds0();
  zoomAt(factor, view.x + b.w / view.z / 2, view.y + b.h / view.z / 2);
}

export function resetZoom() {
  if (!built) return;
  Object.assign(view, { z: 1, x: -0.25, y: -0.25 });
  applyView();
}

const unitsPerPixel = () => 1 / built.svg.getScreenCTM().a;

function panBy(dxPx, dyPx) {
  const k = unitsPerPixel();
  view.x -= dxPx * k;
  view.y -= dyPx * k;
  applyView();
}

// ------------------------------------------------------------------ the ghost follows the pointer
function toBoard(clientX, clientY) {
  const svg = built.svg;
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  return [p.x, p.y]; // in squares, fractions included
}

function aim(e) {
  if (S.ui.sel == null || !S.ui.shape) return;
  const [px, py] = toBoard(e.clientX, e.clientY);
  const b = bounds(S.ui.shape);
  // A finger would hide the piece, so the ghost hangs above it; near the bottom edge the lift fades out, so that the
  // last rows can still be reached.
  const lift = e.pointerType === "touch" ? Math.min(Math.ceil(b.h / 2) + 1, Math.max(0, built.h - py)) : 0;
  const cx = Math.floor(px);
  const cy = Math.floor(py - lift);
  const pos = { x: cx - Math.floor((b.w - 1) / 2), y: cy - Math.floor((b.h - 1) / 2) };
  if (S.ui.pos && S.ui.pos.x === pos.x && S.ui.pos.y === pos.y) return;
  S.ui.pos = pos;
  drawGhost();
  hooks.dock();
}

function pinch() {
  const [a, b] = [...touches.values()];
  return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
}

function onMove(e) {
  if (e.pointerType === "touch") {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture && touches.size === 2) {
      const now = pinch();
      const [bx, by] = toBoard(now.mx, now.my);
      zoomAt(now.d / gesture.d, bx, by);
      panBy(now.mx - gesture.mx, now.my - gesture.my);
      gesture = now;
      return;
    }
    if (e.buttons === 0) return;
  }
  if (drag) {
    panBy(e.clientX - drag.x, e.clientY - drag.y);
    drag = { x: e.clientX, y: e.clientY, moved: true };
    return;
  }
  aim(e);
}

function onDown(e) {
  S.ui.touch = e.pointerType === "touch";
  if (e.pointerType === "touch") {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) {
      gesture = pinch();
      S.ui.pos = null; // two fingers move the view, not the piece
      drawGhost();
      return;
    }
    if (view.z > 1 && S.ui.sel == null) return;
    aim(e);
    return;
  }
  if (e.button === 1 || e.button === 2 || (S.ui.sel == null && view.z > 1)) {
    drag = { x: e.clientX, y: e.clientY, moved: false };
    e.target.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  }
}

function onUp(e) {
  touches.delete(e.pointerId);
  if (touches.size < 2) gesture = null;
  if (drag) {
    drag = null;
    S.ui.skipClick = true;
  }
}

function onLeave(e) {
  if (e.pointerType === "touch" || S.ui.touch || drag) return;
  S.ui.pos = null;
  drawGhost();
  hooks.dock();
}

function onClick(e) {
  if (S.ui.skipClick) {
    S.ui.skipClick = false;
    return;
  }
  if (S.ui.sel == null || e.button !== 0) return;
  if (S.ui.touch) return; // a finger positions the ghost; the Place button confirms
  aim(e);
  confirmPlace();
}

function onWheel(e) {
  if (e.ctrlKey || e.metaKey) {
    // a pinch on a trackpad, or Ctrl + wheel: zoom where the pointer is
    e.preventDefault();
    const [bx, by] = toBoard(e.clientX, e.clientY);
    zoomAt(Math.exp(-e.deltaY * 0.01), bx, by);
  } else if (S.ui.sel != null) {
    e.preventDefault();
    rotate(e.deltaY < 0);
  } else if (view.z > 1) {
    e.preventDefault();
    panBy(-e.deltaX, -e.deltaY);
  }
}

// ------------------------------------------------------------------ choosing and turning the piece
export function canChoose(st = S.state) {
  const me = st?.game?.me;
  return !!me?.my_turn && st.game.phase === "playing" && !S.ui.pending;
}

export function choosePiece(id) {
  if (S.ui.sel === id) return deselect();
  S.ui.sel = id;
  S.ui.shape = piece(id).cells.map((c) => [...c]);
  S.ui.pos = null;
  sfx.select();
  hooks.render();
}

export function deselect() {
  if (S.ui.sel == null) return;
  S.ui.sel = null;
  S.ui.shape = null;
  S.ui.pos = null;
  sfx.deselect();
  hooks.render();
}

export function rotate(back = false) {
  if (S.ui.sel == null) return;
  let cells = S.ui.shape;
  for (let i = 0; i < (back ? 3 : 1); i++) cells = turnCw(cells);
  turnTo(cells);
}

export function flip() {
  if (S.ui.sel == null) return;
  turnTo(flipX(S.ui.shape));
}

function turnTo(cells) {
  const before = S.ui.shape ? bounds(S.ui.shape) : null;
  S.ui.shape = cells;
  const after = bounds(cells);
  if (S.ui.pos && before) S.ui.pos = { x: S.ui.pos.x + Math.floor((before.w - after.w) / 2), y: S.ui.pos.y + Math.floor((before.h - after.h) / 2) };
  sfx.turnPiece();
  drawGhost();
  hooks.tray();
  hooks.dock();
}

export function ghostState() {
  const cells = ghostCells();
  if (!cells) return { cells: null, bad: null };
  return { cells, bad: problem(cells) };
}

export function confirmPlace() {
  const { cells, bad } = ghostState();
  if (!cells) return;
  if (bad) {
    sfx.error();
    shake();
    toast(bad, true);
    return;
  }
  act({ type: "place", piece: S.ui.sel, cells, color: S.ui.tray });
}

// ------------------------------------------------------------------ banners
export function banner(text, color = null, ms = 1700) {
  const el = $("#banner");
  if (!el) return;
  el.textContent = text;
  el.className = `board-banner show${color == null ? "" : ` c${color}`}`;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove("show"), ms);
}

export const passText = (color, empty) => (empty ? `${colorName(color)} has placed every piece!` : `${colorName(color)} has no move left`);
