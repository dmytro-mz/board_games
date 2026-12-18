// The table: a pan/zoom SVG board. World units: one tile is 100 x 100, cell (x, y) covers [100x, 100x+100] x
// [100y, 100y+100] (x grows east, y south). The camera is one CSS transform on a single <g>; the board is patched with
// `morph`, so only what changed is touched, and tiles/followers are <use> references into art.js's hidden defs.

import { morph, s } from "/static/shared/dom.js";

export const T = 100;
export const key = (x, y) => `${x},${y}`;
const f = (n) => Math.round(n * 10) / 10;

export function rotAt([x, y], rot) {
  for (let i = 0; i < rot % 4; i++) [x, y] = [100 - y, x];
  return [x, y];
}

export class Board {
  constructor(host, { onSpot, onGhost, onPiece, onFit } = {}) {
    this.host = host;
    this.cb = { onSpot, onGhost, onPiece, onFit };
    this.cam = { k: 1, x: 0, y: 0 };
    this.user = null; // a camera the player set by hand; null = fit automatically
    this.box = { w: 800, h: 600 };
    this.bounds = null;
    this.fitted = false;
    this.gTiles = s("g", { class: "layer tiles" });
    this.gSpots = s("g", { class: "layer spots" });
    this.gFlash = s("g", { class: "layer flash" });
    this.gMeeples = s("g", { class: "layer meeples" });
    this.gGhost = s("g", { class: "layer ghost-layer" });
    this.gCam = s("g", { class: "camera" }, this.gTiles, this.gFlash, this.gSpots, this.gMeeples, this.gGhost);
    this.svg = s("svg", { class: "board-svg", width: "100%", height: "100%", role: "img", "aria-label": "The land" }, this.gCam);
    host.replaceChildren(this.svg);
    this.watch();
    this.pan();
  }

  watch() {
    this.ro = new ResizeObserver(() => {
      const r = this.host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      this.box = { w: r.width, h: r.height };
      this.svg.setAttribute("viewBox", `0 0 ${f(r.width)} ${f(r.height)}`);
      this.place(false);
    });
    this.ro.observe(this.host);
  }

  destroy() {
    this.ro.disconnect();
  }

  // The camera that shows every tile with a margin of one tile (the places where the next tile may go).
  autoCam() {
    const b = this.bounds;
    if (!b) return { k: 0.6, x: this.box.w / 2, y: this.box.h / 2 };
    const w = b.x1 - b.x0;
    const h = b.y1 - b.y0;
    const room = this.box.w < 700 ? 46 : 0; // on a phone the zoom buttons take the right edge
    const usable = this.box.w - room;
    const k = Math.min(usable / w, this.box.h / h, 1.15);
    return { k, x: usable / 2 - ((b.x0 + b.x1) / 2) * k, y: this.box.h / 2 - ((b.y0 + b.y1) / 2) * k };
  }

  place(animate = true) {
    const cam = this.user || this.autoCam();
    this.cam = cam;
    this.gCam.style.transition = animate && this.fitted ? "transform 480ms cubic-bezier(.3,.7,.2,1)" : "none";
    this.gCam.style.transform = `translate(${f(cam.x)}px, ${f(cam.y)}px) scale(${cam.k.toFixed(4)})`;
    this.fitted = true;
    this.cb.onFit?.(!!this.user);
  }

  fit() {
    this.user = null;
    this.place(true);
  }

  zoom(factor, at = { x: this.box.w / 2, y: this.box.h / 2 }) {
    const c = this.user || this.cam;
    const k = Math.min(2.6, Math.max(0.12, c.k * factor));
    const ratio = k / c.k;
    this.user = { k, x: at.x - (at.x - c.x) * ratio, y: at.y - (at.y - c.y) * ratio };
    this.place(false);
  }

  pan() {
    const pointers = new Map();
    let moved = 0;
    let pinch = 0;
    const local = (e) => {
      const r = this.host.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    this.svg.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      pointers.set(e.pointerId, local(e));
      moved = 0;
      pinch = 0;
    });
    this.svg.addEventListener("pointermove", (e) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const now = local(e);
      pointers.set(e.pointerId, now);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this.zoom(d / pinch, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        pinch = d;
        moved = 99;
        return;
      }
      moved += Math.abs(now.x - prev.x) + Math.abs(now.y - prev.y);
      if (moved < 7) return;
      this.svg.setPointerCapture?.(e.pointerId);
      this.host.classList.add("panning");
      const c = this.user || { ...this.cam };
      this.user = { k: c.k, x: c.x + now.x - prev.x, y: c.y + now.y - prev.y };
      this.place(false);
    });
    const up = (e) => {
      pointers.delete(e.pointerId);
      pinch = 0;
      if (!pointers.size) setTimeout(() => this.host.classList.remove("panning"), 0);
    };
    this.svg.addEventListener("pointerup", up);
    this.svg.addEventListener("pointercancel", up);
    this.svg.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.zoom(Math.exp(-e.deltaY * 0.0012), local(e));
    }, { passive: false });
    // a drag that moved must not count as a click on a spot
    this.svg.addEventListener("click", (e) => {
      if (moved > 7) {
        e.stopPropagation();
        e.preventDefault();
        moved = 0;
      }
    }, true);
  }

  // model: { tiles: [[x, y, tile, rot, id]], meeples: [[id, seat, x, y, piece, kind]], catalogue, colors: [name per seat],
  //          spots: [[x, y]], ghost: {x, y, tile, rot, pieces: [allowed], piece, color} | null, last: id | null,
  //          fresh: Set<id> (just placed), freshM: Set<id>, flash: [{cells, color}] }
  render(m) {
    const tileNodes = m.tiles.map(([x, y, tile, rot, id]) =>
      s("g", { class: `tg${m.fresh?.has(id) ? " fresh" : ""}${m.last === id ? " last" : ""}`, "data-key": `t${id}` }, s("use", { href: `#tile-${tile}-${rot}`, transform: `translate(${x * T} ${y * T})` })),
    );
    morph(this.gTiles, tileNodes);
    const lastTile = m.tiles.find((t) => t[4] === m.last);
    const marks = lastTile ? [s("rect", { class: "last-mark", "data-key": "last", x: lastTile[0] * T + 2, y: lastTile[1] * T + 2, width: T - 4, height: T - 4, rx: 3 })] : [];
    morph(this.gFlash, [...marks, ...(m.flash || []).flatMap((fl, i) => fl.cells.map(([x, y]) => s("rect", { class: `flash c-${fl.color}`, "data-key": `f${i}-${x},${y}`, x: x * T + 2, y: y * T + 2, width: T - 4, height: T - 4, rx: 3 })))]);
    morph(
      this.gSpots,
      (m.spots || []).map(([x, y]) => {
        const here = m.ghost && m.ghost.x === x && m.ghost.y === y;
        return s("rect", { class: `spot${here ? " chosen" : ""}`, "data-key": `s${key(x, y)}`, x: x * T + 4, y: y * T + 4, width: T - 8, height: T - 8, rx: 8, onclick: () => this.cb.onSpot?.(x, y) });
      }),
    );
    const tileOf = new Map(m.tiles.map((t) => [key(t[0], t[1]), t]));
    const meepleNodes = m.meeples.map(([id, seat, x, y, piece, kind]) => {
      const t = tileOf.get(key(x, y));
      const at = rotAt(m.catalogue[t[2]].pieces[piece].at, t[3]);
      return s(
        "g",
        { class: `mg${m.freshM?.has(id) ? " fresh" : ""}`, "data-key": `m${id}`, transform: `translate(${f(x * T + at[0])} ${f(y * T + at[1])})` },
        s("g", { class: "mg-in" }, s("use", { href: "#meeple", class: `mp c-${m.colors[seat]}`, transform: `scale(1.3)${kind === "field" ? " rotate(90) translate(0 -1)" : " translate(0 -3)"}` })),
      );
    });
    morph(this.gMeeples, meepleNodes);
    const ghost = [];
    if (m.ghost) {
      const g = m.ghost;
      const t = m.catalogue[g.tile];
      ghost.push(
        s(
          "g",
          { class: "ghost", "data-key": "ghost", onclick: () => this.cb.onGhost?.() },
          s("use", { href: `#tile-${g.tile}-${g.rot}`, transform: `translate(${g.x * T} ${g.y * T})` }),
          s("rect", { class: "ghost-edge", x: g.x * T + 1.5, y: g.y * T + 1.5, width: T - 3, height: T - 3, rx: 2 }),
        ),
      );
      for (const i of g.pieces) {
        const at = rotAt(t.pieces[i].at, g.rot);
        const chosen = g.piece === i;
        const px = g.x * T + at[0];
        const py = g.y * T + at[1];
        ghost.push(
          s(
            "g",
            { class: `slot${chosen ? " chosen" : ""}`, "data-key": `p${i}`, transform: `translate(${f(px)} ${f(py)})`, onclick: () => this.cb.onPiece?.(i) },
            s("circle", { r: 15 }),
            chosen ? s("use", { href: "#meeple", class: `mp c-${g.color}`, transform: `scale(1.3)${t.pieces[i].kind === "field" ? " rotate(90) translate(0 -1)" : " translate(0 -3)"}` }) : s("text", { y: 5, "text-anchor": "middle" }, "＋"),
            s("title", {}, { city: "Knight", road: "Thief", monastery: "Monk", field: "Farmer" }[t.pieces[i].kind]),
          ),
        );
      }
    }
    morph(this.gGhost, ghost);
    // bounds: every tile, plus a tile of room on each side (that is where the next tile goes)
    const xs = m.tiles.map((t) => t[0]);
    const ys = m.tiles.map((t) => t[1]);
    if (xs.length) {
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      this.bounds = { x0: (x0 - 1.1) * T, x1: (x1 + 2.1) * T, y0: (y0 - 1.1) * T, y1: (y1 + 2.1) * T };
    }
    this.place(true);
  }

  // The screen position of a world point (for floating labels).
  screenPoint(wx, wy) {
    const host = this.host.getBoundingClientRect();
    return { x: host.left + this.cam.x + wx * this.cam.k, y: host.top + this.cam.y + wy * this.cam.k };
  }
}
