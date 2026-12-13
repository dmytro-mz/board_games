// The middle of the table: the factory displays in a ring, the centre pool with the first-player marker, the bag and the lid.

import { h, morph } from "/static/shared/dom.js";
import { selectTiles } from "./board.js";
import { pouch, tile } from "./tiles.js";
import { S } from "./state.js";

const held = (key) => S.hold.has(key);

// Positions of the discs: a ring that leaves the middle to the centre pool.
export function ringLayout(n) {
  const R = 37;
  const chord = 2 * R * Math.sin(Math.PI / n);
  const d = Math.min(26, chord * 0.92);
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return { x: 50 + R * Math.cos(a), y: 50 + R * Math.sin(a), d };
  });
}

function facEl(st, i, pos) {
  const g = st.game;
  const f = g.factories[i];
  const sel = S.ui.sel;
  const legal = g.me?.legal?.[i];
  const tiles = [0, 1, 2, 3].map((j) => {
    const key = `fac:${i}:${j}`;
    const c = f[j];
    if (c == null) return h("div", { class: "ftile", "data-key": key, "data-slot": key });
    const can = legal && legal[c];
    const on = sel && sel.src === String(i) && sel.color === c;
    const rest = sel && sel.src === String(i) && sel.color !== c;
    return h("div", { class: `ftile${can ? " can" : ""}${on ? " sel" : ""}${rest ? " rest" : ""}`, "data-key": key, "data-slot": key, onclick: can ? () => selectTiles(String(i), c) : null }, tile(c, held(key) ? "hold" : ""));
  });
  return h(
    "div",
    { class: `fac${f.length ? "" : " empty"}`, "data-key": `fac${i}`, "data-fac": i, style: { left: `${pos.x}%`, top: `${pos.y}%`, width: `${pos.d}%`, height: `${pos.d}%` } },
    h("div", { class: "fac-in" }, tiles),
  );
}

function centerEl(st) {
  const g = st.game;
  const sel = S.ui.sel;
  const legal = g.me?.legal?.center;
  const items = [];
  if (g.marker) items.push(h("div", { class: `cslot marker${sel?.src === "center" ? " sel" : ""}`, "data-key": "marker", "data-slot": "marker", title: "First-player marker: whoever takes from the centre first takes it (and loses a point)" }, tile(5, held("marker") ? "hold" : "")));
  for (let c = 0; c < 5; c++) {
    for (let k = 0; k < g.center[c]; k++) {
      const key = `cen:${c}:${k}`;
      const can = legal && legal[c];
      const on = sel && sel.src === "center" && sel.color === c;
      const rest = sel && sel.src === "center" && sel.color !== c;
      items.push(h("div", { class: `cslot${can ? " can" : ""}${on ? " sel" : ""}${rest ? " rest" : ""}`, "data-key": key, "data-slot": key, onclick: can ? () => selectTiles("center", c) : null }, tile(c, held(key) ? "hold" : "")));
    }
  }
  return h("div", { class: `center${items.length ? "" : " empty"}`, "data-key": "center" }, h("div", { class: "center-in" }, items));
}

const lidLabel = (st) => st.game.lid.reduce((a, b) => a + b, 0);

export function renderOffer(st) {
  const box = document.getElementById("offer");
  if (!box) return;
  const g = st.game;
  const ring = ringLayout(g.factories.length);
  morph(box, [
    g.factories.map((_, i) => facEl(st, i, ring[i])),
    centerEl(st),
    h("div", { class: "pile bag", id: "bag", title: "The bag" }, pouch(), h("b", {}, g.bag), h("small", {}, "bag")),
    h("div", { class: "pile lid", id: "lid", title: "The lid of the box: tiles that fell are kept there until the bag runs out" }, h("b", {}, lidLabel(st)), h("small", {}, "lid")),
  ]);
}
