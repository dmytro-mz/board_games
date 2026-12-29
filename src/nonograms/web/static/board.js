// The board: one canvas with the numbers, the grid and everything that happens under the pointer.
//
// `createBoard(canvas, { onEdit, onChange })` owns the open sheet. Every change is a list of [what, old, new], where `what`
// is a cell index or the key of a number ("r3.1": the second number of row 3); the server gets the new values through
// onEdit, undo and redo replay the lists. Nothing is drawn while nothing changes.

export const EMPTY = 0, FILL = 1, CROSS = 2, DOT = 3;

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const FONT = '"Avenir Next","Segoe UI",system-ui,sans-serif';
const PAD = 14, RULER = 24; // px around the board; room for 5, 10, 15 … on the right and below
const NUM_W = 0.95, NUM_H = 0.92; // the space of one number, in cells
const MAX_CELL = 30, MAX_ZOOMED = 38;

const runs = (cells) => {
  const out = [];
  let n = 0;
  for (const v of cells) {
    if (v) n++;
    else if (n) { out.push(n); n = 0; }
  }
  if (n) out.push(n);
  return out;
};

export function createBoard(cv, { onEdit, onChange }) {
  const x = cv.getContext("2d");
  const INK = css("--ink"), SOFT = css("--soft"), LINE = css("--line"), THICK = css("--thick"), SHEET = css("--sheet"), CLUE = css("--clue"), PAPER = css("--paper");
  let G = null; // the open sheet
  let L = null; // where everything is on the canvas
  let tool = FILL, before = FILL; // the tool pressed before the dot

  // ---------------------------------------------------------------- the sheet
  const line = (row, k) => Array.from({ length: row ? G.p.w : G.p.h }, (_, i) => (row ? k * G.p.w + i : i * G.p.w + k));

  /** Finished lines, the crosses they bring and the numbers crossed off: all derived from the cells. */
  function derive() {
    const { p, g, num } = G, { w, h } = p;
    const full = (clue, idx) => {
      const r = runs(idx.map((i) => g[i] === FILL));
      return r.length === clue.length && r.every((v, i) => v === clue[i]);
    };
    G.rowDone = p.rows.map((c, y) => full(c, line(true, y)));
    G.colDone = p.cols.map((c, q) => full(c, line(false, q)));
    const shown = (G.shown = Uint8Array.from(g));
    for (let i = 0; i < w * h; i++) if (g[i] !== FILL && (G.rowDone[Math.floor(i / w)] || G.colDone[i % w])) shown[i] = CROSS;
    // A number is crossed off when its run is certain from an edge of the line; by hand wins, a finished line crosses all.
    const off = (row, k, clue, done) => {
      const out = clue.map(() => done);
      if (done) return out;
      const walk = (cells, nums, put) => {
        let i = 0;
        for (let k = 0; k < nums.length; k++) {
          while (i < cells.length && cells[i] === CROSS) i++;
          const a = i;
          while (i < cells.length && cells[i] === FILL) i++;
          if (i - a !== nums[k] || (i < cells.length && cells[i] !== CROSS)) return;
          put(k);
        }
      };
      const cells = line(row, k).map((i) => shown[i]);
      walk(cells, clue, (i) => (out[i] = true));
      walk(cells.reverse(), [...clue].reverse(), (i) => (out[clue.length - 1 - i] = true));
      return out.map((v, i) => num[`${row ? "r" : "c"}${k}.${i}`] ?? v);
    };
    G.rowOff = p.rows.map((c, y) => off(true, y, c, G.rowDone[y]));
    G.colOff = p.cols.map((c, q) => off(false, q, c, G.colDone[q]));
  }

  function put(change, k) {
    for (const c of change) {
      if (typeof c[0] === "string") {
        if (c[k] === undefined) delete G.num[c[0]];
        else G.num[c[0]] = c[k];
      } else G.g[c[0]] = c[k];
    }
    G.hint = G.wrong = null;
    derive();
    onEdit(change.filter((c) => typeof c[0] !== "string").map((c) => [c[0], c[k]]), change.filter((c) => typeof c[0] === "string").map((c) => [c[0], c[k] ?? null]));
    onChange("edit");
    draw();
  }
  function commit(change) {
    if (!change.length) return;
    G.past.push(change);
    G.next = [];
    put(change, 2);
  }
  const replaceDots = (v) => commit([...G.g].flatMap((c, i) => (c === DOT ? [[i, DOT, v]] : [])));

  // ---------------------------------------------------------------- the place of everything
  /** The board sits in the middle; while zooming, `keep(L)` says where its corner has to be for the pointed cell to stay put. */
  function layout(keep) {
    const W = cv.clientWidth, H = cv.clientHeight, d = devicePixelRatio || 1;
    if (!G || !W || !H) return;
    cv.width = Math.round(W * d);
    cv.height = Math.round(H * d);
    x.setTransform(d, 0, 0, d, 0, 0);
    const { p } = G, nx = Math.max(1, ...p.rows.map((r) => r.length)) * NUM_W + 0.3, ny = Math.max(1, ...p.cols.map((r) => r.length)) * NUM_H + 0.3;
    const roomW = W - 2 * PAD - RULER, roomH = H - 2 * PAD - RULER;
    const fit = Math.min(MAX_CELL, roomW / (p.w + nx), roomH / (p.h + ny));
    // zoomed in as far as is comfortable, and never so far that the numbers take over half the view
    G.zmax = Math.max(1, Math.min(MAX_ZOOMED, (0.5 * H) / ny, (0.5 * W) / nx) / fit);
    G.zoom = Math.min(G.zoom, G.zmax);
    const c = cellAt(fit, G.zoom), cw = Math.round(nx * c), ch = Math.round(ny * c);
    const vw = Math.min(p.w * c, roomW - cw), vh = Math.min(p.h * c, roomH - ch);
    L = { W, H, fit, c, cw, ch, vw, vh, X: Math.round((W - cw - vw - RULER) / 2) + cw, Y: Math.round((H - ch - vh - RULER) / 2) + ch, nw: NUM_W * c, nh: NUM_H * c };
    if (keep && G.zoom > 1) {
      const [a, b] = keep(L);
      L.X = Math.round(Math.max(PAD + cw, Math.min(W - PAD - RULER - vw, a)));
      L.Y = Math.round(Math.max(PAD + ch, Math.min(H - PAD - RULER - vh, b)));
    }
    pan(0, 0);
  }
  const cellAt = (fit, zoom) => Math.max(6, Math.floor(fit * zoom + 1e-6));

  function pan(dx, dy) {
    G.sx = Math.max(0, Math.min(G.p.w * L.c - L.vw, G.sx + dx));
    G.sy = Math.max(0, Math.min(G.p.h * L.c - L.vh, G.sy + dy));
    draw();
  }
  /** Zoom by a factor and keep the cell under (px, py) where it is; without a point, the middle of the view. */
  function zoomBy(k, px = L.X + L.vw / 2, py = L.Y + L.vh / 2) {
    const c = L.c, o = G.anchor; // a still pointer keeps its first cell, even if the board's edge pushed it aside for a step
    const { u, v } = o && o.px === px && o.py === py && o.sx === G.sx && o.sy === G.sy ? o : { u: (Math.max(px, L.X) - L.X + G.sx) / c, v: (Math.max(py, L.Y) - L.Y + G.sy) / c };
    G.zoom = Math.min(G.zmax, Math.max(1, G.zoom * k));
    if (cellAt(L.fit, G.zoom) === c) return;
    layout((n) => [px - u * n.c, py - v * n.c]);
    G.sx = u * L.c - (Math.max(px, L.X) - L.X);
    G.sy = v * L.c - (Math.max(py, L.Y) - L.Y);
    pan(0, 0);
    G.anchor = { px, py, u, v, sx: G.sx, sy: G.sy };
    onChange("zoom");
  }

  // ---------------------------------------------------------------- dragging a line
  /** The cells from where the button went down to the pointer, in one row or column. */
  function selected() {
    const a = G.drag, dx = a.x - a.x0, dy = a.y - a.y0, row = Math.abs(dx) >= Math.abs(dy), n = Math.abs(row ? dx : dy), s = Math.sign(row ? dx : dy);
    return Array.from({ length: n + 1 }, (_, i) => (row ? a.y0 : a.y0 + i * s) * G.p.w + (row ? a.x0 + i * s : a.x0));
  }
  /** What the drag changes. A line never overwrites the opposite kind unless it starts on it; white erases anything. Started
   *  on a cell of the tool's own kind it cleans cells of that kind and leaves the rest (automatic crosses stay). */
  function stroke() {
    const a = G.drag;
    if (!a) return [];
    const cells = selected(), from = G.shown[cells[0]], v = a.v, auto = (i) => G.rowDone[Math.floor(i / G.p.w)] || G.colDone[i % G.p.w];
    if (a.clean) return cells.filter((i) => G.g[i] === a.clean && !(a.clean === CROSS && auto(i))).map((i) => [i, a.clean, EMPTY]);
    const may = (o) => v === EMPTY || (v === DOT ? o === EMPTY || o === DOT : v === FILL ? o !== CROSS || from === CROSS : o !== FILL || from === FILL);
    return cells.filter((i) => may(G.shown[i]) && G.g[i] !== v).map((i) => [i, G.g[i], v]);
  }
  /** The live line: its ends (grown over the filled cells it touches) and the number shown. While filling, the number is the
   *  whole filled run at the pointer, old cells included; for the other tools it is the cells selected. */
  function span(now) {
    const s = selected(), { w, h } = G.p, pos = (i) => ({ x: i % w, y: Math.floor(i / w) }), a = pos(s[0]), b = pos(s.at(-1)), fill = G.drag.v === FILL;
    const along = (row) => {
      const cells = Array.from({ length: row ? w : h }, (_, i) => now[row ? a.y * w + i : i * w + a.x] === FILL), from = row ? a.x : a.y, to = row ? b.x : b.y;
      let lo = Math.min(from, to), hi = Math.max(from, to), n = hi - lo + 1;
      if (fill) {
        let e = to;
        while (e !== from && !cells[e]) e += Math.sign(from - to);
        if (cells[e]) {
          let p = e, q = e;
          while (cells[p - 1]) p--;
          while (cells[q + 1]) q++;
          n = q - p + 1;
        }
        while (cells[lo] && cells[lo - 1]) lo--;
        while (cells[hi] && cells[hi + 1]) hi++;
      }
      return { row, n, end: b, ...(row ? { x0: lo, x1: hi, y0: a.y, y1: a.y } : { x0: a.x, x1: a.x, y0: lo, y1: hi }) };
    };
    if (s.length > 1) return along(a.y === b.y);
    const r = along(true), c = along(false);
    return c.n > r.n ? c : r;
  }
  const picked = () => Array.from({ length: Math.abs(G.nums.i - G.nums.i0) + 1 }, (_, k) => Math.min(G.nums.i, G.nums.i0) + k);

  // ---------------------------------------------------------------- drawing
  const font = (size, weight = 600) => `${weight} ${size}px ${FONT}`;

  function draw() {
    if (!G || !L) return;
    const { p } = G, { c, X, Y, cw, ch, vw, vh, W, H, nw, nh } = L, f = 1 - G.fade, OX = X - G.sx, OY = Y - G.sy;
    const zone = (a, b, w, h, fn) => { x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip(); fn(); x.restore(); };
    const band = (row, k, alpha) => {
      x.globalAlpha = alpha;
      if (row) zone(X - cw, Y, cw + vw, vh, () => x.fillRect(X - cw, OY + k * c, cw + vw, c));
      else zone(X, Y - ch, vw, ch + vh, () => x.fillRect(OX + k * c, Y - ch, c, ch + vh));
    };
    x.clearRect(0, 0, W, H);
    // paper, and the row and column under the pointer
    x.globalAlpha = f;
    x.fillStyle = CLUE;
    x.fillRect(X - cw, Y, cw, vh);
    x.fillRect(X, Y - ch, vw, ch);
    x.globalAlpha = 1;
    x.fillStyle = SHEET;
    x.fillRect(X, Y, vw, vh);
    x.fillStyle = x.strokeStyle = INK;
    const now = Uint8Array.from(G.shown);
    for (const [i, , v] of stroke()) now[i] = v;
    if (!G.done) {
      const last = G.drag && selected().at(-1), at = G.drag ? { x: last % p.w, y: Math.floor(last / p.w) } : G.hover;
      if (at) { band(true, at.y, 0.09); band(false, at.x, 0.09); }
      if (G.hint) band(G.hint.row, G.hint.line, 0.2);
    }
    // cells
    zone(X, Y, vw + 2, vh + 2, () => {
      const x0 = Math.floor(G.sx / c), x1 = Math.min(p.w, Math.ceil((G.sx + vw) / c) + 1), y0 = Math.floor(G.sy / c), y1 = Math.min(p.h, Math.ceil((G.sy + vh) / c) + 1);
      const k = c * 0.3, r = Math.max(1.6, c * 0.15), crosses = new Path2D(), dots = new Path2D();
      const cross = (path, a, b) => { path.moveTo(a + k, b + k); path.lineTo(a + c - k + 0.5, b + c - k + 0.5); path.moveTo(a + c - k + 0.5, b + k); path.lineTo(a + k, b + c - k + 0.5); };
      const dot = (path, a, b) => { path.moveTo(a + c / 2 + 0.5 + r, b + c / 2 + 0.5); path.arc(a + c / 2 + 0.5, b + c / 2 + 0.5, r, 0, 7); };
      const g = G.done ? f : 1; // the hairline between filled cells closes when the picture is done
      x.globalAlpha = 1;
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
        const v = now[j * p.w + i], a = OX + i * c, b = OY + j * c;
        if (v === FILL) x.fillRect(a + g, b + g, c + (G.done ? 1 : 0) - g, c + (G.done ? 1 : 0) - g);
        else if (v === CROSS) cross(crosses, a, b);
        else if (v === DOT) dot(dots, a, b);
      }
      x.lineWidth = Math.max(1, c * 0.07);
      x.globalAlpha = 0.5 * f;
      x.stroke(crosses);
      x.globalAlpha = f;
      x.fill(dots);
      const o = G.hover;
      if (o && !G.drag && !G.nums && !G.done && now[o.y * p.w + o.x] === EMPTY && tool !== EMPTY) { // a faint preview of the tool
        const a = OX + o.x * c, b = OY + o.y * c, ghost = new Path2D();
        x.globalAlpha = 0.3;
        if (tool === FILL) x.fillRect(a + 1, b + 1, c - 1, c - 1);
        else if (tool === CROSS) { cross(ghost, a, b); x.stroke(ghost); }
        else { dot(ghost, a, b); x.fill(ghost); }
      }
    });
    // lines, every fifth one thick
    x.globalAlpha = f;
    for (const thick of [false, true]) {
      x.fillStyle = thick ? THICK : LINE;
      const t = thick ? 2 : 1, o = thick ? 0.5 : 0;
      zone(X - 1, Y - ch, vw + 3, ch + vh + 2, () => { for (let i = 0; i <= p.w; i++) if ((i % 5 === 0 || i === p.w) === thick) x.fillRect(OX + i * c - o, Y - ch, t, ch + vh + 1); });
      zone(X - cw, Y - 1, cw + vw + 2, vh + 3, () => { for (let i = 0; i <= p.h; i++) if ((i % 5 === 0 || i === p.h) === thick) x.fillRect(X - cw, OY + i * c - o, cw + vw + 1, t); });
    }
    x.fillStyle = THICK;
    x.fillRect(X - 1, Y - ch, 2, ch + vh);
    x.fillRect(X - cw, Y - 1, cw + vw, 2);
    x.fillStyle = SOFT;
    x.font = font(Math.max(10, Math.min(13, c * 0.7)));
    x.textBaseline = "middle";
    x.textAlign = "center";
    for (let i = 5; i <= p.w; i += 5) { const a = OX + i * c; if (a > X && a <= X + vw + 1) x.fillText(i, a, Y + vh + 13); }
    x.textAlign = "left";
    for (let i = 5; i <= p.h; i += 5) { const b = OY + i * c; if (b > Y && b <= Y + vh + 1) x.fillText(i, X + vw + 7, b); }
    // numbers
    const n = G.nums, live = (row, k, i, off) => (n && n.button !== 2 && n.row === row && n.line === k && picked().includes(i) ? n.cross || (row ? G.rowDone : G.colDone)[k] : off);
    const number = (v, off, a, b) => {
      x.globalAlpha = f * (off ? 0.5 : 1);
      x.fillText(v, a, b);
      if (!off) return;
      const s = c * 0.36;
      x.beginPath();
      x.moveTo(a - s, b + s * 0.45);
      x.lineTo(a + s, b - s * 0.45);
      x.stroke();
    };
    x.fillStyle = x.strokeStyle = INK;
    x.lineWidth = 1;
    x.textAlign = "center";
    x.font = font(Math.max(6, c * 0.68));
    zone(X - cw, Y, cw, vh, () => p.rows.forEach((r, y) => {
      const b = OY + (y + 0.5) * c + 1;
      if (!r.length) number(0, true, X - nw * 0.6, b);
      r.forEach((v, i) => number(v, live(true, y, i, G.rowOff[y][i]), X - (r.length - i - 0.5) * nw - 0.1 * c, b));
    }));
    zone(X, Y - ch, vw, ch, () => p.cols.forEach((r, q) => {
      const a = OX + (q + 0.5) * c + 0.5;
      if (!r.length) number(0, true, a, Y - nh * 0.5);
      r.forEach((v, i) => number(v, live(false, q, i, G.colOff[q][i]), a, Y - (r.length - i - 0.5) * nh - 0.05 * c));
    }));
    x.globalAlpha = 1;
    // the picture so far, in the corner between the numbers
    const m = Math.floor(Math.min(4, (cw - 12) / p.w, (ch - 12) / p.h) * 2) / 2;
    if (!G.done && m >= 1 && G.shown.includes(FILL)) {
      const a = Math.round(X - cw + (cw - m * p.w) / 2), b = Math.round(Y - ch + (ch - m * p.h) / 2);
      x.fillStyle = SHEET;
      x.fillRect(a - 3, b - 3, m * p.w + 6, m * p.h + 6);
      x.fillStyle = INK;
      G.shown.forEach((v, i) => { if (v === FILL) x.fillRect(a + (i % p.w) * m, b + Math.floor(i / p.w) * m, m, m); });
    }
    const badge = (v, a, b) => {
      x.fillStyle = PAPER;
      x.fillRect(a - 2, b - 2, 40, 30);
      x.fillStyle = INK;
      x.fillRect(a, b, 36, 26);
      x.fillStyle = SHEET;
      x.font = font(17, 700);
      x.textAlign = "center";
      x.fillText(v, a + 18, b + 14.5);
    };
    x.strokeStyle = INK;
    if (n) { // picked numbers; held with the right button: the space they need (sum + count - 1)
      const clue = (n.row ? p.rows : p.cols)[n.line], s = picked(), a = clue.length - s.at(-1) - 1, b = clue.length - s[0];
      const [rx, ry, rw, rh] = n.row ? [X - b * nw - 0.1 * c, OY + n.line * c, (b - a) * nw, c + 1] : [OX + n.line * c, Y - b * nh - 0.05 * c, c + 1, (b - a) * nh];
      x.lineWidth = 2;
      x.strokeRect(rx, ry, rw, rh);
      if (n.button === 2) {
        const need = s.reduce((v, i) => v + clue[i], 0) + s.length - 1;
        if (n.row) badge(need, rx + rw / 2 - 18, ry < 36 ? ry + rh + 8 : ry - 34);
        else badge(need, rx + rw + 8, ry + rh / 2 - 13);
      }
    }
    for (const i of G.wrong || []) {
      for (const [color, w] of [[SHEET, 5], [INK, 2]]) {
        x.beginPath();
        x.arc(OX + ((i % p.w) + 0.5) * c, OY + (Math.floor(i / p.w) + 0.5) * c, c * 0.85, 0, 7);
        x.strokeStyle = color;
        x.lineWidth = w;
        x.stroke();
      }
    }
    if (G.drag) {
      const s = span(now);
      x.strokeStyle = INK;
      x.lineWidth = 2.5;
      x.strokeRect(OX + s.x0 * c - 1, OY + s.y0 * c - 1, (s.x1 - s.x0 + 1) * c + 3, (s.y1 - s.y0 + 1) * c + 3);
      if (s.n > 1) {
        let a, b;
        if (s.row) { a = OX + (s.end.x + 0.5) * c - 18; b = OY + s.y0 * c - 36; if (b < 2) b = OY + (s.y0 + 1) * c + 10; }
        else { a = OX + (s.x0 + 1) * c + 10; b = OY + (s.end.y + 0.5) * c - 13; if (a > W - 38) a = OX + s.x0 * c - 46; }
        badge(s.n, a, b);
      }
    }
  }

  // ---------------------------------------------------------------- pointer, wheel, keys
  function cellUnder(e, clamp) {
    const r = cv.getBoundingClientRect(), a = e.clientX - r.left - L.X, b = e.clientY - r.top - L.Y;
    if (!clamp && (a < 0 || b < 0 || a >= L.vw || b >= L.vh)) return null;
    return { x: Math.max(0, Math.min(G.p.w - 1, Math.floor((a + G.sx) / L.c))), y: Math.max(0, Math.min(G.p.h - 1, Math.floor((b + G.sy) / L.c))) };
  }
  /** The number under the pointer: {row, line, i: its place in the line}. With `held`, the nearest one in that line. */
  function numberUnder(e, held) {
    const r = cv.getBoundingClientRect(), a = e.clientX - r.left, b = e.clientY - r.top;
    const row = held ? held.row : a < L.X && a >= L.X - L.cw && b >= L.Y && b < L.Y + L.vh;
    if (!held && !row && !(b < L.Y && b >= L.Y - L.ch && a >= L.X && a < L.X + L.vw)) return null;
    const k = held ? held.line : Math.floor((row ? b - L.Y + G.sy : a - L.X + G.sx) / L.c), clue = (row ? G.p.rows : G.p.cols)[k];
    if (!clue?.length) return null;
    const i = clue.length - 1 - Math.floor(row ? (L.X - 0.1 * L.c - a) / L.nw : (L.Y - b) / L.nh);
    if (!held && i < 0) return null;
    return { row, line: k, i: Math.max(0, Math.min(clue.length - 1, i)) };
  }
  const drop = () => { G.drag = G.nums = G.move = null; draw(); };
  const hold = (e) => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* the pointer is gone already */ } };

  cv.addEventListener("pointerdown", (e) => {
    if (!G) return;
    if (G.drag || G.nums) return drop(); // a second button calls the line off
    if (e.button === 1) { hold(e); G.move = [e.clientX, e.clientY]; return; }
    if (G.done) return;
    const n = numberUnder(e), q = cellUnder(e);
    if (n) {
      hold(e);
      G.nums = { ...n, i0: n.i, button: e.button, cross: !(n.row ? G.rowOff : G.colOff)[n.line][n.i] };
    } else if (q) {
      hold(e);
      const kind = e.button === 2 ? CROSS : tool, same = kind !== EMPTY && G.shown[q.y * G.p.w + q.x] === kind;
      G.drag = { x0: q.x, y0: q.y, ...q, v: same ? EMPTY : kind, clean: same ? kind : 0, button: e.button };
    } else return;
    draw();
  });
  cv.addEventListener("pointermove", (e) => {
    if (!G) return;
    if (G.move) {
      const [a, b] = G.move;
      G.move = [e.clientX, e.clientY];
      return pan(a - e.clientX, b - e.clientY);
    }
    if (G.done) return;
    if (G.nums) {
      const n = numberUnder(e, G.nums);
      if (n.i !== G.nums.i) { G.nums.i = n.i; draw(); }
      return;
    }
    if (G.drag) {
      const q = cellUnder(e, true);
      if (q.x !== G.drag.x || q.y !== G.drag.y) { Object.assign(G.drag, q); draw(); }
      return;
    }
    cv.style.cursor = numberUnder(e) ? "pointer" : "";
    const q = cellUnder(e), o = G.hover;
    if (q?.x !== o?.x || q?.y !== o?.y) { G.hover = q; draw(); }
  });
  cv.addEventListener("pointerup", (e) => {
    if (!G) return;
    if (G.move) { if (e.button === 1) G.move = null; return; }
    if (G.nums) {
      const n = G.nums;
      if (e.button !== n.button) return;
      const off = (n.row ? G.rowOff : G.colOff)[n.line], done = (n.row ? G.rowDone : G.colDone)[n.line];
      const change = n.button === 2 || done ? [] : picked().filter((i) => off[i] !== n.cross).map((i) => { const k = `${n.row ? "r" : "c"}${n.line}.${i}`; return [k, G.num[k], n.cross]; });
      G.nums = null;
      return change.length ? commit(change) : draw();
    }
    if (!G.drag || e.button !== G.drag.button) return;
    const change = stroke();
    G.hover = e.pointerType === "touch" ? null : cellUnder(e);
    G.drag = null;
    if (change.length) commit(change);
    else draw();
  });
  cv.addEventListener("pointercancel", () => G && drop());
  cv.addEventListener("pointerleave", () => { if (G?.hover && !G.drag) { G.hover = null; draw(); } });
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  // Wheel (or pinch) zooms at the pointer; Shift + wheel, a sideways swipe, a held middle button and the arrow keys move the view.
  cv.addEventListener("wheel", (e) => {
    if (!G) return;
    e.preventDefault();
    const m = e.deltaMode ? 30 : 1, dx = e.deltaX * m, dy = e.deltaY * m, r = cv.getBoundingClientRect();
    if (e.shiftKey) pan(dx || dy, 0);
    else if (Math.abs(dx) > Math.abs(dy)) pan(dx, 0);
    else zoomBy(Math.exp(-Math.max(-150, Math.min(150, dy)) * (e.ctrlKey ? 0.01 : 0.0016)), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  new ResizeObserver(() => layout()).observe(cv);

  // ---------------------------------------------------------------- what the page uses
  return {
    get sheet() { return G; },
    get tool() { return tool; },
    get busy() { return !!(G?.drag || G?.nums); },
    /** Show a sheet. The same puzzle keeps its view and undo history (a refresh from the server). */
    open(puzzle, cells, num, done) {
      const same = G?.p === puzzle && !(G.done && !done);
      if (!same) { G = { p: puzzle, past: [], next: [], drag: null, nums: null, move: null, hover: null, zoom: 1, sx: 0, sy: 0, fade: done ? 1 : 0, done }; tool = before = FILL; }
      G.g = Uint8Array.from(cells);
      G.num = { ...num };
      G.hint = G.wrong = null;
      const reveal = done && !G.done;
      G.done = done;
      derive();
      if (!same) layout();
      if (reveal) finish();
      else draw();
    },
    close() { G = null; },
    layout: () => layout(),
    /** Pressing the active tool again switches to the dot, and back. */
    pick(t) {
      if (tool !== t) { before = t === DOT ? tool : FILL; tool = t; }
      else if (t === DOT) tool = before;
      else { before = t; tool = DOT; }
      draw();
    },
    undo() { const c = G.past.pop(); if (c) { G.next.push(c); put(c, 1); } },
    redo() { const c = G.next.pop(); if (c) { G.past.push(c); put(c, 2); } },
    clearDots: () => replaceDots(EMPTY),
    fillDots: () => replaceDots(FILL),
    showHint(h) { G.hint = h; draw(); },
    showWrong(cells) { G.wrong = cells; draw(); },
    zoom: (k) => zoomBy(k),
    pan: (dx, dy) => pan(dx * L.c, dy * L.c),
    drop: () => G && drop(),
  };

  /** Solved: grid, crosses and numbers fade away until only the picture is left. */
  function finish() {
    const me = G, t0 = performance.now();
    G.drag = G.nums = G.hover = null;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { G.fade = 1; return draw(); }
    const step = (t) => {
      if (G !== me) return;
      G.fade = Math.min(1, Math.max(0, (t - t0) / 900));
      draw();
      if (G.fade < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
