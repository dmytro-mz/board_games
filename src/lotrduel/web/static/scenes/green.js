// Paintings: green (race / character portraits). Each entry is `"<card id>": () => svgFragment` on a 100 x 110 canvas (see ./kit.js).
import * as K from "./kit.js";

const { P, PS, C, E, R, L, G, at, f, lin, rad, defs, rng, ids, finish, mist, glow, rays, stars, embers, flame, sky, ridge, pines, clouds } = K;

// ---- local helpers -------------------------------------------------------------------------------------------
const lg = (id, a, b, x1 = 0, y1 = 0, x2 = 1, y2 = 0) => lin(id, [[0, a], [1, b]], x1, y1, x2, y2);
const f1 = (n) => Math.round(n * 10) / 10;
const st = (d, col, w = 0.4, o = 1, extra = "") => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}"${o === 1 ? "" : ` opacity="${o}"`}${extra ? " " + extra : ""}/>`;
const url = (id) => `url(#${id})`;

// A bundle of curved strands from segment a-b to segment c-d (hair, beard, grass, mane...), one path, one colour.
function strands(seed, a, b, c, d, n, bend, col, w = 0.3, o = 0.6, jit = 1) {
  const r = rng(seed);
  let out = "";
  for (let i = 0; i < n; i++) {
    const t = (i + r() * 0.8) / n;
    const x0 = a[0] + (b[0] - a[0]) * t, y0 = a[1] + (b[1] - a[1]) * t;
    const x1 = c[0] + (d[0] - c[0]) * t + (r() - 0.5) * jit, y1 = c[1] + (d[1] - c[1]) * t + (r() - 0.5) * jit;
    const mx = (x0 + x1) / 2 + (r() - 0.5) * bend, my = (y0 + y1) / 2 + (r() - 0.5) * bend * 0.5;
    out += `M${f1(x0)} ${f1(y0)}Q${f1(mx)} ${f1(my)} ${f1(x1)} ${f1(y1)}`;
  }
  return st(out, col, w, o);
}

// A face in local units (about 10 wide, 13.5 tall, centre 0,0; light from the upper left). d = turn -1..1, the caller
// wraps it in a transform and draws hair / beard / headgear around it. The neck is a shaped column flaring into the
// trapezius, drawn first and shaded under the jaw, so the caller only has to draw the collar over its foot.
// opts: skin [light, mid, dark], brow colour/width/tilt (bt > 0 = stern, < 0 = worried), mouth: stern|smile|soft|open|grim|calm,
// eye colour, lid (upper-lid droop 0..1), lash, old (wrinkles 0..1), rosy, neck (length), gaze.
function head(u, nm, o = {}) {
  const { skin = ["#f6d3ae", "#d99f78", "#8a523e"], d = 0, brow = "#4a3020", bw = 0.7, mouth = "stern", eye = "#3b5566", old = 0, rosy = 0, neck = 4, gaze = 0, lid = 0.25, bt = 0.5, lash = 0, lips = "#b45a5c" } = o;
  const g = u(nm);
  const fx = d * 1.5;
  const dk = skin[2];
  const face = "M-4.6 -3C-4.9 -7 -2.4 -7 0 -7S4.9 -7 4.6 -3C4.8 0.2 4.1 3.4 2.4 5S0.9 6.5 0 6.5S-1.1 6.3 -2.4 5S-4.8 0.2 -4.6 -3Z";
  let s = defs(
    lin(g + "f", [[0, skin[0]], [0.5, skin[1]], [1, dk]], 0.05, 0.1, 1, 0.6),
    rad(g + "h", [[0, "#fff6e0", 0.6], [1, "#fff6e0", 0]]),
    rad(g + "w", [[0, "#ff7a60", 0.5], [1, "#ff7a60", 0]]),
    lin(g + "n", [[0, skin[1]], [0.55, skin[1]], [1, dk]], 0, 0, 1, 0),
  );
  // neck: from under the jaw, flaring into the shoulders; dark under the chin
  const nb = 5.2 + neck * 0.5;
  s += P(`M-2.7 2C-2.8 5 -3 7 -3.4 ${nb - 1.5}C-3.8 ${nb} -4.4 ${nb + 0.7} -4.9 ${nb + 1.6}L4.9 ${nb + 1.6}C4.4 ${nb + 0.7} 3.8 ${nb} 3.4 ${nb - 1.5}C3 7 2.9 5 2.7 2Z`, url(g + "n"));
  s += P(`M-2.7 3C-1 8.4 1.6 8.4 2.9 3C3.1 6 3.3 8 3.4 ${nb - 1.5}L-4.2 ${nb - 1.5}C-3.2 8 -2.8 6 -2.7 3Z`, "#1a0810", 'opacity=".34"');
  s += st(`M-3.6 ${nb - 0.5}C-2 ${nb + 0.6} -0.6 ${nb + 0.4} 0 ${nb - 0.4}M3.8 ${nb - 0.5}C2 ${nb + 0.6} 0.6 ${nb + 0.4} 0 ${nb - 0.4}`, dk, 0.25, 0.4);
  // ears
  const ear = (x, sx) => `<path d="M${x} -1.6C${x + sx * 1.6} -2.4 ${x + sx * 1.9} 0.8 ${x + sx * 0.9} 2.1C${x + sx * 0.4} 2.7 ${x} 2.4 ${x} 2Z" fill="${skin[1]}" stroke="${dk}" stroke-width="0.25"/><path d="M${x + sx * 0.5} -0.9Q${x + sx * 1.2} 0.4 ${x + sx * 0.5} 1.5" stroke="${dk}" stroke-width="0.25" fill="none" opacity=".6"/>`;
  if (d > -0.55) s += ear(-4.5, -1);
  if (d < 0.55) s += ear(4.5, 1);
  s += PS(face, url(g + "f"), dk, 0.3);
  // light and shade: far side, cheekbone, brow shelf, chin, warm blush, forehead sheen
  s += P("M2.4 -6.6C4.9 -6.3 5 -1 4.5 2.4C4 4.4 3.1 5.1 2.1 5.6C3 3 3.4 -2.2 2.4 -6.6Z", dk, 'opacity=".34"');
  s += P("M-4.4 0.6C-3 2.6 -1.6 3.2 -1.2 4.8C-2.4 5.4 -3.8 3.8 -4.5 1.4Z", dk, 'opacity=".12"');
  s += E(-1.2, -4.6, 2.9, 1.3, url(g + "h")) + E(-2.4 + fx * 0.4, 1.4, 1.7, 1.3, url(g + "h"), 'opacity=".75"') + E(-0.3 + fx * 0.5, -1.2, 0.5, 2.3, url(g + "h"), 'opacity=".5"');
  s += E(-2.7 + fx, 2.5, 1.8, 1.2, url(g + "w"), `opacity="${f(0.7 + rosy * 2)}"`) + E(2.7 + fx, 2.5, 1.8, 1.2, url(g + "w"), `opacity="${f(0.45 + rosy * 2)}"`);
  s += P("M-4 -2.6C-2 -3.6 2 -3.6 4 -2.6L4 -1.2C2 -1.9 -2 -1.9 -4 -1.2Z", dk, 'opacity=".16"');
  // eyes: socket shade, almond, iris tucked under the lid, catchlights, lid crease, lashes
  const eyeAt = (ex, sc, side) => {
    const w = 1.2 * sc, ir = ex + gaze * 0.3 + d * 0.25;
    const lidy = -0.35 - lid * 0.5;
    return (
      E(ex, -1.1, 1.95 * sc, 1.15, dk, 'opacity=".3"') +
      P(`M${f(ex - w)} -1Q${f(ex)} -2 ${f(ex + w)} -1Q${f(ex)} -0.2 ${f(ex - w)} -1Z`, "#f6efe2") +
      C(ir, -1, 0.66 * sc, eye) + C(ir, -1, 0.66 * sc, "none", 'stroke="#0d0d12" stroke-width=".18" opacity=".6"') + C(ir, -1, 0.3 * sc, "#0d0d12") + C(ir - 0.22, -1.25, 0.18, "#fff", 'opacity=".95"') + C(ir + 0.2, -0.75, 0.09, "#fff", 'opacity=".7"') +
      P(`M${f(ex - w - 0.1)} -1Q${f(ex)} ${f(-2.25 - (0.3 - lid) * 0.3)} ${f(ex + w + 0.1)} -1L${f(ex + w + 0.1)} ${f(-1.2 + lid * 0.7)}Q${f(ex)} ${f(-2.05 + lid * 0.9)} ${f(ex - w - 0.1)} ${f(-1.2 + lid * 0.7)}Z`, skin[1]) +
      st(`M${f(ex - w - 0.2)} -0.95Q${f(ex)} -2.25 ${f(ex + w + 0.2)} -0.95`, "#2a1612", 0.4 + lid * 0.4) +
      (lash ? st(`M${f(ex + side * (w + 0.15))} -1.05l${f(side * 0.55)} -0.35`, "#2a1612", 0.3) : "") +
      st(`M${f(ex - w * 0.7)} -0.45Q${f(ex)} -0.05 ${f(ex + w * 0.7)} -0.45`, dk, 0.18, 0.5) +
      st(`M${f(ex - w * 1.1)} -1.9Q${f(ex)} -2.9 ${f(ex + w * 1.1)} -1.9`, dk, 0.22, 0.55)
    );
  };
  const lsc = d > 0 ? 1 : 1 - Math.abs(d) * 0.18, rsc = d < 0 ? 1 : 1 - Math.abs(d) * 0.18;
  s += eyeAt(-2.15 + fx * 0.9, lsc, -1) + eyeAt(2.15 + fx * 1.0, rsc, 1);
  // brows as tapered shapes (inner end lower when stern)
  const brw = (ox, ix, sgn) => {
    const oy = -2.35 - 0.1 * bt, iy = -2.5 + bt * 0.5, my = -3.55 + bt * 0.15, mx = (ox + ix) / 2 + sgn * 0.2;
    return P(`M${f(ox)} ${f(oy)}Q${f(mx)} ${f(my)} ${f(ix)} ${f(iy)}L${f(ix)} ${f(iy + bw * 0.9)}Q${f(mx)} ${f(my + bw * 0.8)} ${f(ox)} ${f(oy + bw * 0.4)}Z`, brow);
  };
  s += brw(-4.1 + fx, -0.6 + fx, -1) + brw(4.1 + fx, 0.6 + fx, 1);
  // nose
  const nx = fx * 1.1;
  s += st(`M${f(nx * 0.5 - 0.3)} -1.2C${f(nx * 0.5)} 0.4 ${f(nx - 0.6)} 1.4 ${f(nx - 0.9)} 2.1`, "#fff", 0.35, 0.35);
  s += st(`M${f(nx * 0.5 + 0.7)} -1.4C${f(nx * 0.5 + 1.2)} 0.2 ${f(nx + 1.2)} 1.3 ${f(nx + 1.3)} 2.1`, dk, 0.4, 0.6);
  s += st(`M${f(nx - 1.4)} 2.2Q${f(nx)} 2.9 ${f(nx + 1.4)} 2.2`, dk, 0.35, 0.8) + st(`M${f(nx - 1.4)} 2Q${f(nx - 1.7)} 2.5 ${f(nx - 1)} 2.6M${f(nx + 1.4)} 2Q${f(nx + 1.7)} 2.5 ${f(nx + 1)} 2.6`, dk, 0.25, 0.6);
  s += C(nx - 0.65, 2.3, 0.26, "#3a1810", 'opacity=".55"') + C(nx + 0.65, 2.3, 0.26, "#3a1810", 'opacity=".55"') + E(nx - 0.1, 1.5, 0.35, 0.5, "#fff", 'opacity=".28"');
  // mouth: real lips, corner shading, philtrum
  const mx = fx, lp = lips, dlp = "#5a2228";
  s += st(`M${f(mx - 0.4)} 2.7Q${f(mx - 0.3)} 3.4 ${f(mx - 0.5)} 3.6M${f(mx + 0.4)} 2.7Q${f(mx + 0.3)} 3.4 ${f(mx + 0.5)} 3.6`, dk, 0.2, 0.5);
  const lipTop = (a, b) => P(`M${f(mx - a)} ${b}Q${f(mx - a * 0.5)} ${f(b - 0.45)} ${f(mx - 0.3)} ${f(b - 0.25)}Q${f(mx)} ${f(b - 0.4)} ${f(mx + 0.3)} ${f(b - 0.25)}Q${f(mx + a * 0.5)} ${f(b - 0.45)} ${f(mx + a)} ${b}Q${f(mx)} ${f(b + 0.2)} ${f(mx - a)} ${b}Z`, lp);
  if (mouth === "smile") {
    s += P(`M${f(mx - 2)} 3.7Q${f(mx)} 5.4 ${f(mx + 2)} 3.7Q${f(mx)} 4 ${f(mx - 2)} 3.7Z`, "#fff4ea") + st(`M${f(mx - 2.1)} 3.6Q${f(mx)} 5.2 ${f(mx + 2.1)} 3.6`, dlp, 0.4) + st(`M${f(mx - 1.6)} 4.4Q${f(mx)} 5.7 ${f(mx + 1.6)} 4.4`, lp, 0.45, 0.9) + st(`M${f(mx - 2.4)} 3.3Q${f(mx - 2.7)} 3.9 ${f(mx - 2.2)} 4.2M${f(mx + 2.4)} 3.3Q${f(mx + 2.7)} 3.9 ${f(mx + 2.2)} 4.2`, dk, 0.28, 0.6);
  } else if (mouth === "soft") {
    s += lipTop(1.9, 3.95) + P(`M${f(mx - 1.6)} 4Q${f(mx)} 5.1 ${f(mx + 1.6)} 4Q${f(mx)} 4.15 ${f(mx - 1.6)} 4Z`, "#cc7078") + st(`M${f(mx - 2)} 3.95Q${f(mx)} 4.35 ${f(mx + 2)} 3.95`, dlp, 0.3) + E(mx - 0.3, 4.4, 0.7, 0.2, "#fff", 'opacity=".35"') + st(`M${f(mx + 2.1)} 3.8l0.3 -0.3`, dk, 0.25, 0.6);
  } else if (mouth === "open") {
    s += P(`M${f(mx - 1.9)} 3.9Q${f(mx)} 3.3 ${f(mx + 1.9)} 3.9Q${f(mx + 1.4)} 5.8 ${f(mx)} 5.9Q${f(mx - 1.4)} 5.8 ${f(mx - 1.9)} 3.9Z`, "#4a1812") + P(`M${f(mx - 1.6)} 3.9Q${f(mx)} 3.45 ${f(mx + 1.6)} 3.9L${f(mx + 1.3)} 4.5L${f(mx - 1.3)} 4.5Z`, "#fff4ea") + E(mx, 5.3, 0.9, 0.5, "#c8505a") + st(`M${f(mx - 2)} 3.8Q${f(mx)} 3.2 ${f(mx + 2)} 3.8`, lp, 0.45) + st(`M${f(mx - 1.4)} 5.8Q${f(mx)} 6.4 ${f(mx + 1.4)} 5.8`, lp, 0.5);
  } else if (mouth === "grim") {
    s += lipTop(1.9, 4.1) + st(`M${f(mx - 2)} 4.4Q${f(mx)} 3.6 ${f(mx + 2)} 4.4`, dlp, 0.42) + st(`M${f(mx - 1.3)} 4.9Q${f(mx)} 5.2 ${f(mx + 1.3)} 4.9`, lp, 0.3, 0.7);
  } else {
    s += lipTop(1.9, 3.9) + P(`M${f(mx - 1.7)} 4Q${f(mx)} 5 ${f(mx + 1.7)} 4Q${f(mx)} 4.1 ${f(mx - 1.7)} 4Z`, "#c8686e") + st(`M${f(mx - 1.9)} 3.95Q${f(mx - 0.5)} 3.75 ${f(mx)} 3.95Q${f(mx + 0.5)} 3.75 ${f(mx + 1.9)} 3.95`, dlp, 0.34) + E(mx - 0.4, 4.45, 0.6, 0.18, "#fff", 'opacity=".3"');
  }
  s += st(`M${f(mx - 1.1)} 5.9Q${f(mx)} 6.3 ${f(mx + 1.1)} 5.9`, dk, 0.2, 0.35);
  // wrinkles
  if (old) {
    const w = (d2) => st(d2, dk, 0.22, 0.45 * old + 0.2);
    s += w("M-3.6 -4.6Q0 -5.6 3.6 -4.6") + w("M-3 -5.5Q0 -6.2 3 -5.5");
    s += w(`M${f(-3.6 + fx)} -0.7Q${f(-4.2 + fx)} -0.5 ${f(-4.4 + fx)} 0.3`) + w(`M${f(3.6 + fx)} -0.7Q${f(4.2 + fx)} -0.5 ${f(4.4 + fx)} 0.3`);
    s += w(`M${f(-1.8 + fx)} 1.6Q${f(-2.4 + fx)} 3 ${f(-1.9 + fx)} 4.1`) + w(`M${f(1.8 + fx)} 1.6Q${f(2.4 + fx)} 3 ${f(1.9 + fx)} 4.1`);
  }
  return s;
}

// A torso with sloping shoulders: the neck base (width ~7) at cx, top y, half width hw at the shoulder line, down to y1.
// Returns the path data; fill and outline are the caller's. The neck column of head() overlaps the top of it.
const torsoD = (cx, top, hw, y1, slope = 7, nh = 8) => `M${f(cx - nh)} ${top}C${f(cx - nh * 1.1)} ${f(top + slope * 0.12)} ${f(cx - hw * 0.7)} ${f(top + slope * 0.35)} ${f(cx - hw)} ${f(top + slope)}L${f(cx - hw * 1.05)} ${y1}L${f(cx + hw * 1.05)} ${y1}L${f(cx + hw)} ${f(top + slope)}C${f(cx + hw * 0.7)} ${f(top + slope * 0.35)} ${f(cx + nh * 1.1)} ${f(top + slope * 0.12)} ${f(cx + nh)} ${top}Z`;

// A relaxed hand, fingers up, thumb on the left (local: wrist at 0,3.4, about 6 wide, 8 tall). Rotate / scale it in place.
function hand(u, nm, skin, rot = 0, sc = 1, curl = 0.5) {
  const g = u(nm);
  const fing = (x, len, a, w = 1.15) => `<path d="M${f(-w / 2)} 0C${f(-w * 0.55)} ${f(-len * 0.4)} ${f(-w * 0.5)} ${f(-len * 0.8)} ${f(-w * 0.3)} ${f(-len + 0.4)}Q0 ${f(-len - 0.3)} ${f(w * 0.3)} ${f(-len + 0.4)}C${f(w * 0.5)} ${f(-len * 0.8)} ${f(w * 0.55)} ${f(-len * 0.4)} ${f(w / 2)} 0Z" fill="${url(g)}" stroke="${skin[2]}" stroke-width=".25" transform="translate(${x} -3.4) rotate(${a})"/><path d="M${x - 0.2} ${f(-3.4 - len * 0.45)}h0.4M${x - 0.2} ${f(-3.4 - len * 0.75)}h0.4" stroke="${skin[2]}" stroke-width=".2" opacity=".6" transform="rotate(${a} ${x} -3.4)"/>`;
  return G(
    defs(lin(g, [[0, skin[0]], [0.55, skin[1]], [1, skin[2]]], 0, 0, 1, 1)) +
      PS("M-1.5 4.4C-2.6 3 -2.8 0 -2.6 -2.6L2.8 -2.6C3 0 2.6 3 1.6 4.4Z", url(g), skin[2], 0.28) +
      fing(-1.55, 3.7 - curl, -9) + fing(-0.5, 4.2 - curl, -3) + fing(0.6, 3.9 - curl, 3) + fing(1.6, 3.0 - curl, 10, 1) +
      PS("M-2.5 0.6C-4.2 -0.6 -4.8 -2.6 -4 -4C-3 -3.4 -2.2 -2.4 -1.6 -1.2Z", skin[1], skin[2], 0.26) +
      st("M-1.4 1.8Q0 2.6 1.6 1.8", skin[2], 0.2, 0.5),
    at(0, 0, sc, rot),
  );
}

// A fist closed round a vertical haft (local: centre of the fist at 0,0, about 6 wide, 5 tall).
function fist(u, nm, skin, rot = 0, sc = 1) {
  const g = u(nm);
  return G(
    defs(lin(g, [[0, skin[0]], [0.6, skin[1]], [1, skin[2]]], 0, 0, 1, 1)) +
      PS("M-3 -2C-3.4 -3.2 -1 -3.4 1.5 -3.2C3.2 -3.1 3.6 -1 3.1 1.8C2.8 3.2 1 3.6 -1.2 3.4C-2.8 3.2 -3.2 0.5 -3 -2Z", url(g), skin[2], 0.3) +
      [-2.3, -0.8, 0.7, 2.1].map((y, i) => `<path d="M-3.4 ${y}C-1 ${y - 1} 2 ${y - 0.9} 3.5 ${y + 0.1}C3.7 ${y + 0.8} 2.4 ${y + 1.2} 0.5 ${y + 1.2}C-1.4 ${y + 1.2} -3.2 ${y + 1} -3.4 ${y}Z" fill="${url(g)}" stroke="${skin[2]}" stroke-width=".28"/><path d="M-2.4 ${y + 0.1}Q0 ${y - 0.5} 2.4 ${y + 0.1}" stroke="#fff" stroke-width=".2" opacity=".35" fill="none"/>`).join("") +
      PS("M-3.2 -3.1C-4.4 -3.6 -4.6 -1.6 -3.4 -0.6C-2.3 0.3 -1.4 -0.2 -1.3 -1Z", skin[1], skin[2], 0.28),
    at(0, 0, sc, rot),
  );
}

// A leather glove with a steel cuff closed round a vertical haft (local: centre 0,0, about 6 wide, 6 tall).
function glove(u, nm, rot = 0) {
  const g = u(nm);
  return G(
    defs(lin(g, [[0, "#a8693a"], [0.5, "#5a3218"], [1, "#24120a"]], 0, 0, 1, 1)) +
      PS("M-3.2 -2.6C-3.2 -3.6 -1 -3.9 1.6 -3.7C3.4 -3.5 3.8 -2 3.4 0.6C3.2 2.4 2 3.4 0 3.4C-2 3.4 -3.2 2.4 -3.2 0.6Z", url(g), "#14090a", 0.35) +
      st("M-3.1 -1.1Q0 -2 3.5 -1.1M-3.2 0.4Q0 -0.6 3.6 0.4M-3 1.9Q0 1 3.3 1.9", "#14090a", 0.3, 0.8) +
      st("M-2.6 -2.9Q0 -3.5 2.4 -3.1", "#ffd8a0", 0.3, 0.6) +
      [-1.6, 0, 1.6].map((x) => C(x, -3, 0.28, "#e8c878")).join("") +
      PS("M-3.4 -2.4C-4.8 -2.6 -5.2 -0.6 -4 0.8C-3 1.8 -2 1.4 -1.8 0.4L-1.6 -1.4Z", "#6a3a1c", "#14090a", 0.3) +
      st("M-3 3.1Q0 3.9 3.2 3.1", "#14090a", 0.4, 0.8),
    at(0, 0, 1, rot),
  );
}

// Curly hobbit hair in local head coordinates.
function curls(seed, base, hi, n = 16, rx = 5.4, ry = 6.2) {
  const r = rng(seed);
  let t = "";
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (1.02 + (i / (n - 1)) * 0.96), c = 1.3 + r() * 0.9;
    const x = Math.cos(a) * rx, y = -1.8 + Math.sin(a) * ry;
    t += C(x, y, c, base, `stroke="#1a0c06" stroke-width=".2"`) + st(`M${f(x - c * 0.5)} ${f(y - c * 0.1)}Q${f(x)} ${f(y - c * 0.9)} ${f(x + c * 0.5)} ${f(y - c * 0.1)}`, hi, 0.25, 0.7);
  }
  for (const sx of [-1, 1]) t += C(sx * 4.9, 0.2, 1.3, base, 'stroke="#1a0c06" stroke-width=".2"') + C(sx * 4.5, 1.8, 1.0, base);
  return t + P("M-4.8 -3.2C-3 -5.2 2 -5.6 4.8 -3.6L4.4 -4.8C2 -6.8 -2 -6.8 -4.4 -4.8Z", base);
}

// A dwarf bust in local units (head centred at 0,0, shoulders at y 7, body to y 48), placed with x, y, s.
// opts: skin, beard [hi, mid, dark], style long|forked|braided, gear hood|helm, gc [light, mid, dark], tunic [..3], eye, d, brow.
function dwarf(u, nm, o) {
  const { x, y, s, skin, beard, style = "long", gear = "hood", gc, tunic, seed = 1, d = 0, eye = "#4a4030", brow = beard[2], rosy = 0.2, mouth = "grim" } = o;
  const g = u(nm);
  let t = defs(lin(g + "b", [[0, beard[0]], [0.5, beard[1]], [1, beard[2]]], 0, 0, 0.7, 1), lin(g + "t", [[0, tunic[0]], [0.5, tunic[1]], [1, tunic[2]]], 0, 0, 1, 1), lin(g + "g", [[0, gc[0]], [0.5, gc[1]], [1, gc[2]]], 0, 0, 1, 1));
  // body: broad shoulders, mail gorget, studded belt
  t += PS(torsoD(0, 6.4, 15, 50, 7.5, 5.5), url(g + "t"), "#0a0806", 0.4);
  // arms: sleeves hanging from the shoulders, leather caps, fists on the tool or belt
  for (const sx of [-1, 1]) {
    t += PS(`M${sx * 15} 13C${sx * 18.4} 17 ${sx * 18} 23 ${sx * 15.4} 27L${sx * 10.4} 25.6C${sx * 11.6} 22 ${sx * 11.4} 18 ${sx * 10.6} 14.6Z`, url(g + "t"), "#0a0806", 0.4) + st(`M${sx * 16} 15C${sx * 17.4} 19 ${sx * 16.4} 23 ${sx * 15} 25`, "#fff", 0.3, 0.3) + st(`M${sx * 13.6} 17C${sx * 14.4} 20 ${sx * 13.6} 23 ${sx * 12.6} 25`, "#0a0806", 0.3, 0.5);
    t += PS(`M${sx * 15.2} 24.4L${sx * 10.2} 23.2L${sx * 9.8} 26.2L${sx * 14.8} 27.6Z`, "#4a2c18", "#140a06", 0.3) + E(sx * 14, 12.6, 3.6, 2.2, "#5a3820", `stroke="#140a06" stroke-width=".3" transform="rotate(${sx * 28} ${sx * 14} 12.6)"`) + C(sx * 14.6, 12.2, 0.5, "#d8b050");
  }
  t += strands(seed + 1, [-12, 14], [12, 14], [-13, 46], [13, 46], 5, 2, "#0a0806", 0.3, 0.5, 2) + st("M-11 14C-12 24 -12.4 34 -12.6 44", "#fff", 0.3, 0.25);
  t += PS("M-14 31C-4 34.4 4 34.4 14 31L14.2 35.4C4 39 -4 39 -14.2 35.4Z", "#4a2c18", "#140a06", 0.3) + PS("M-2.4 33.6H2.6V38H-2.4Z", "#d8b050", "#5a4010", 0.3) + [-9, -6, 6, 9].map((a) => C(a, 34.6, 0.5, "#d8b050")).join("");
  t += PS("M-8 6.8C-3 11.6 3 11.6 8 6.8L10.4 10.4C4 17.4 -4 17.4 -10.4 10.4Z", "#9a9eae", "#1a1c26", 0.3) + st("M-8 7.6C-3 12 3 12 8 7.6", "#fff", 0.3, 0.6);
  const hood = "M-8.2 10C-10.2 -2 -7.8 -10 -1 -12.6C1 -13.4 3.4 -15.8 6.8 -17.6C6.2 -15 5.8 -13.4 6.2 -11.8C8.8 -8 9.8 -1 8.2 10C4.6 6 -4.6 6 -8.2 10Z";
  const open = "M-5.4 -3.8C-5.4 -8 -2.4 -9.6 0 -9.6C2.4 -9.6 5.4 -8 5.4 -3.8C5.6 1 4.8 5 3 6.6C1.4 7.6 -1.4 7.6 -3 6.6C-4.8 5 -5.6 1 -5.4 -3.8Z";
  if (gear === "hood") t += PS(hood, url(g + "g"), "#0a0806", 0.35);
  t += G(head(u, nm + "h", { skin, d, brow, bw: 1.1, mouth, eye, neck: 1.2, old: 0, rosy }), "scale(1.1 1)");
  if (gear === "hood") t += `<path fill-rule="evenodd" d="${hood}${open}" fill="${url(g + "g")}" stroke="#0a0806" stroke-width=".3"/>` + st(open.split("C")[0] + "C-5.4 -8 -2.4 -9.6 0 -9.6C2.4 -9.6 5.4 -8 5.4 -3.8", gc[0], 0.4, 0.6) + st("M-7.2 -6C-6.4 -9 -3.4 -11.4 -0.4 -12", "#fff", 0.35, 0.35);
  t += P("M-5.2 -3.4H5.2V-0.4Q0 -1.8 -5.2 -0.4Z", "#14080a", 'opacity=".3"');
  t += st("M-4.4 -2.4Q-2.4 -3.8 -0.4 -2.6M0.8 -2.6Q2.8 -3.8 4.8 -2.4", brow, 1.3, 0.95) + st("M-4.2 -2.7Q-2.4 -3.9 -0.5 -2.8M1 -2.8Q2.8 -3.9 4.6 -2.7", beard[0], 0.35, 0.7);
  const bd = style === "forked" ? "M-5.4 -0.2C-9 6 -9.2 14 -6.8 22L-5.2 25.6L-2.4 20.8L0 24.6L2.4 20.8L5.2 25.6L6.8 22C9.2 14 9 6 5.4 -0.2C3 2.4 -3 2.4 -5.4 -0.2Z" : "M-5.4 -0.2C-8.8 6 -8.8 16 -4.8 23C-3.2 26 -1.4 28 0 29.6C1.4 28 3.2 26 4.8 23C8.8 16 8.8 6 5.4 -0.2C3 2.4 -3 2.4 -5.4 -0.2Z";
  t += PS(bd, url(g + "b"), "#0a0604", 0.4);
  t += strands(seed + 2, [-5, 3], [5, 3], [-6, 20], [6, 20], 9, 2, beard[0], 0.28, 0.5, 1.6) + strands(seed + 3, [-5, 4], [5, 4], [-4, 26], [4, 24], 9, 1.6, beard[2], 0.32, 0.55, 1.4);
  if (style === "braided") for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) t += E(sx * 3.4, 6 + i * 2.4, 1.5, 1.1, i % 2 ? beard[1] : beard[2], `stroke="#0a0604" stroke-width=".2" transform="rotate(${sx * 20} ${sx * 3.4} ${6 + i * 2.4})"`);
  if (style === "braided") t += E(-3.4 - 0.6, 20.4, 1.2, 0.9, "#e0b84a") + E(3.4 + 0.6, 20.4, 1.2, 0.9, "#e0b84a");
  t += PS("M0 2.6C-2.4 1.4 -6 1.6 -7.4 4.4C-7.8 6.2 -6 7.2 -4 6.6C-2.4 6 -1 4.8 0 4.8C1 4.8 2.4 6 4 6.6C6 7.2 7.8 6.2 7.4 4.4C6 1.6 2.4 1.4 0 2.6Z", url(g + "b"), "#0a0604", 0.3) + strands(seed + 4, [-7, 4], [-0.4, 3], [-7, 6.4], [-0.4, 5], 6, 0.6, beard[0], 0.2, 0.6, 0.4) + strands(seed + 5, [0.4, 3], [7, 4], [0.4, 5], [7, 6.4], 6, 0.6, beard[2], 0.2, 0.6, 0.4);
  if (gear === "helm") {
    t += PS("M-5.9 -2.6C-6.4 -8.8 -3.4 -12.6 0 -13C3.4 -12.6 6.4 -8.8 5.9 -2.6C3 -3.8 -3 -3.8 -5.9 -2.6Z", url(g + "g"), "#0a0806", 0.3) + PS("M-6 -2.4C-3 -3.6 3 -3.6 6 -2.4L5.8 -4.4C3 -5.6 -3 -5.6 -5.8 -4.4Z", gc[1], "#0a0806", 0.25) + st("M-5.4 -4.4C-3 -5.4 3 -5.4 5.4 -4.4", "#fff", 0.3, 0.6) + P("M-0.5 -13L0.6 -13L1 -5.6L-1 -5.6Z", gc[0], 'opacity=".7"') + PS("M-0.75 -3.8L0.95 -3.8L1 -1.2L0 -0.7L-0.8 -1.2Z", gc[1], "#0a0806", 0.2) + [-4.4, -2.3, 2.5, 4.5].map((a) => C(a, -4.1, 0.28, "#f0d890")).join("") + st("M-3.8 -10.4C-4.1 -8.4 -4.2 -6.6 -4.2 -5.6", "#fff", 0.4, 0.5);
  }
  for (const sx of [-1, 1]) t += G(PS("M-2.8 -2C-3 -3.2 3 -3.4 3.2 -1.8C3.4 1 2 3 0 3C-2 3 -3 1 -2.8 -2Z", skin[1], skin[2], 0.3) + st("M-2.6 -0.4Q0 -1.2 2.8 -0.4M-2.4 1.2Q0 0.4 2.6 1.2", skin[2], 0.25, 0.7), at(sx * 12.8, 28.6, 1));
  return G(t, at(x, y, s));
}

// ---- helpers for the Ents: tapered branches, twig trees and leaf sets -----------------------------------------
const qpt = (p0, c, p1, t) => [(1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0], (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]];
// A tapered limb along a quadratic curve from p0 to p1 (control c), width w0 -> w1, as one filled path.
function limb(p0, c, p1, w0, w1, fill, stroke = "#1a1208", sw = 0.35) {
  const n = 12, left = [], right = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = qpt(p0, c, p1, Math.max(0, t - 0.02)), b = qpt(p0, c, p1, Math.min(1, t + 0.02)), m = qpt(p0, c, p1, t);
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2;
    left.push([m[0] - (dy / l) * w, m[1] + (dx / l) * w]);
    right.push([m[0] + (dy / l) * w, m[1] - (dx / l) * w]);
  }
  const d = left.map(([x, y], i) => `${i ? "L" : "M"}${f1(x)} ${f1(y)}`).join("") + right.reverse().map(([x, y]) => `L${f1(x)} ${f1(y)}`).join("") + "Z";
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
}
// A recursive twig tree: returns { d: stroked path data per width class, tips: [[x, y, angle]] } for leaves/berries.
function twigs(seed, x, y, ang, len, depth, tips, out, w = 1.2) {
  const r = rng(seed + Math.round(x * 7 + y * 3 + depth));
  const bend = (r() - 0.5) * 0.7, a1 = ang + bend;
  const ex = x + Math.cos(a1) * len, ey = y + Math.sin(a1) * len;
  const cx = x + Math.cos(ang) * len * 0.6, cy = y + Math.sin(ang) * len * 0.6;
  (out[depth] ||= []).push(`M${f1(x)} ${f1(y)}Q${f1(cx)} ${f1(cy)} ${f1(ex)} ${f1(ey)}`);
  if (depth === 0) return tips.push([ex, ey, a1]);
  const kids = 2 + (r() > 0.6 ? 1 : 0);
  for (let k = 0; k < kids; k++) twigs(seed + k * 11, ex, ey, a1 + (k - (kids - 1) / 2) * (0.7 + r() * 0.4), len * (0.66 + r() * 0.12), depth - 1, tips, out, w * 0.7);
}
function twigTree(seed, x, y, ang, len, depth, col, w = 1.4) {
  const tips = [], out = {};
  twigs(seed, x, y, ang, len, depth, tips, out);
  let s = "";
  for (let dpt = depth; dpt >= 0; dpt--) if (out[dpt]) s += st(out[dpt].join(""), col, w * (0.35 + dpt * 0.26), 1);
  return { svg: s, tips };
}
// leaves as one path per colour: list of [x, y, angle, length]
function leafSet(list, fill, o = 1, stroke = "") {
  let d = "";
  for (const [x, y, a, L] of list) {
    const tx = x + Math.cos(a) * L, ty = y + Math.sin(a) * L, px = -Math.sin(a) * L * 0.34, py = Math.cos(a) * L * 0.34, mx = x + Math.cos(a) * L * 0.5, my = y + Math.sin(a) * L * 0.5;
    d += `M${f1(x)} ${f1(y)}Q${f1(mx + px)} ${f1(my + py)} ${f1(tx)} ${f1(ty)}Q${f1(mx - px)} ${f1(my - py)} ${f1(x)} ${f1(y)}Z`;
  }
  return `<path d="${d}" fill="${fill}" opacity="${o}"${stroke ? ` stroke="${stroke}" stroke-width=".15"` : ""}/>`;
}
function leafCloud(seed, tips, n, L, cols) {
  const r = rng(seed), lists = cols.map(() => []);
  for (const [x, y, a] of tips) for (let i = 0; i < n; i++) lists[Math.floor(r() * cols.length)].push([x + (r() - 0.5) * 2.4, y + (r() - 0.5) * 2.4, a + (r() - 0.5) * 3.2, L * (0.6 + r() * 0.7)]);
  return lists.map((l, i) => leafSet(l, cols[i], 0.92)).join("");
}

// ---- the scenes -----------------------------------------------------------------------------------------------
export const SCENES = {
  // GIMLI: a dwarf in a firelit hall of Moria / Erebor
  gimli: () => {
    const u = ids("gimli");
    const sk = ["#ffd8a8", "#e29a6c", "#74363a"];
    let o = defs(
      lin(u("bg"), [[0, "#0a0b16"], [0.5, "#1e1a2a"], [1, "#4a2214"]]),
      lin(u("col"), [[0, "#14151f"], [0.35, "#454b5e"], [1, "#0e0f18"]], 0, 0, 1, 0),
      rad(u("fire"), [[0, "#ffd070", 1], [0.28, "#ff8a2a", 0.6], [1, "#ff4a10", 0]]),
      lin(u("mailg"), [[0, "#f0b27a"], [0.35, "#8a8794"], [1, "#2b2d3c"]], 0, 0, 1, 0.4),
      lin(u("plate"), [[0, "#ffe3b8"], [0.3, "#a9a8b2"], [1, "#2a2c3a"]], 0, 0, 1, 1),
      lin(u("beard"), [[0, "#ff9a3c"], [0.45, "#c24a1a"], [1, "#5a1a12"]], 0, 0, 0.7, 1),
      lin(u("haft"), [[0, "#7a4a28"], [1, "#2a160c"]]),
      lin(u("blade"), [[0, "#f6f1e4"], [0.4, "#a4abbb"], [1, "#3b4052"]], 0, 0, 1, 1),
      `<pattern id="${u("ring")}" width="2.2" height="2" patternUnits="userSpaceOnUse"><path d="M0 1Q1.1 -.3 2.2 1M0 2Q1.1 .7 2.2 2" fill="none" stroke="#000" stroke-width=".28" opacity=".5"/><circle cx="1.1" cy=".5" r=".22" fill="#fff" opacity=".28"/></pattern>`,
    );
    o += `<rect width="100" height="110" fill="${url(u("bg"))}"/>`;
    // far hall: receding carved columns and a lit doorway
    o += glow(u("door"), 56, 44, 34, "#6a7aa8", 0.5);
    for (const [x, w, a] of [[34, 4, 0.5], [64, 4, 0.5], [18, 7, 0.75], [82, 7, 0.75]]) {
      o += R(x - w / 2, 0, w, 96, url(u("col")), 0, `opacity="${a}"`);
      o += R(x - w / 2 - 1, 4, w + 2, 3, "#2c3040", 0, `opacity="${a}"`);
      o += st(`M${x - w * 0.15} 8V94`, "#7f88a8", 0.3, a * 0.5);
    }
    o += `<path d="M0 22Q22 8 50 12Q80 8 100 22V0H0Z" fill="#06070e" opacity=".8"/>`;
    o += mist(u("m1"), 36, 36, "#8a90b8", 0.28);
    // fire (lit from below left)
    o += `<circle cx="14" cy="96" r="52" fill="${url(u("fire"))}" opacity=".9"/>`;
    o += P("M2 88H26L23 94Q14 98 5 94Z", "#2a1c18") + st("M3 89H25", "#c88a52", 0.5, 0.8);
    for (const [x, y, h, c1, c2] of [[8, 88, 12, "#ff5a14", "#ffd05a"], [14, 88, 18, "#ff6a1a", "#ffe08a"], [20, 88, 11, "#ff5a14", "#ffc84a"]]) o += flame(x, y, h, c1, c2);
    o += embers(3, 26, "#ffc060", 40, 92).replace(/cx="(\d+(\.\d+)?)"/g, (m, x) => `cx="${f(+x * 0.55 + 4)}"`);
    // haft (behind hands)
    o += `<path d="M71 108L74.4 108L70 18L67.2 18Z" fill="${url(u("haft"))}" stroke="#1a0c06" stroke-width=".4"/>`;
    o += st("M71.4 106L67.6 20", "#e0a060", 0.35, 0.6) + strands(2, [67.5, 30], [71, 100], [68, 32], [72, 104], 6, 0.5, "#1a0c06", 0.25, 0.5, 0.4);
    // cloak behind shoulders
    o += P("M10 110L14 70C18 58 30 54 40 54L58 54C70 54 80 60 86 72L92 110Z", "#2a1418");
    // body: mail shirt and shoulders
    o += PS("M13 110L15 82C16 70 25 62 38 59L56 59C70 62 80 70 82 82L84 110Z", url(u("mailg")), "#14151f", 0.5);
    o += P("M13 110L15 82C16 70 25 62 38 59L56 59C70 62 80 70 82 82L84 110Z", url(u("ring")), 'opacity=".9"');
    o += P("M40 59L56 59C60 70 60 84 58 110L44 110C44 84 42 70 40 59Z", "#4a1a18", 'opacity=".5"');
    // belt-line and tabard trim
    o += P("M30 110L34 78Q46 84 56 78L62 110Z", "#6a2218", 'opacity=".55"') + st("M34 80Q46 86 58 80", "#d8a850", 0.7, 0.8);
    // pauldrons (3 lames each)
    const paul = (x, sx) => {
      let s = "";
      for (let i = 0; i < 3; i++) {
        const y = 60 + i * 5.2, w = 15 - i * 1.5;
        s += PS(`M${x - sx * w * 0.5} ${y + 4}C${x - sx * w * 0.3} ${y - 3} ${x + sx * w * 0.5} ${y - 3} ${x + sx * w * 0.7} ${y + 4}C${x + sx * w * 0.4} ${y + 6.4} ${x - sx * w * 0.2} ${y + 6} ${x - sx * w * 0.5} ${y + 4}Z`, url(u("plate")), "#12131c", 0.45);
        s += st(`M${x - sx * w * 0.3} ${y + 0.3}Q${x} ${y - 1.6} ${x + sx * w * 0.4} ${y + 0.2}`, "#fff", 0.4, 0.55);
        s += C(x - sx * w * 0.35, y + 3, 0.5, "#e0c070") + C(x + sx * w * 0.3, y + 2, 0.45, "#e0c070");
      }
      return s;
    };
    o += paul(26, -1) + paul(70, 1);
    // collar / gorget under the beard
    o += PS("M36 58Q47 66 58 58L60 63Q47 72 34 63Z", url(u("plate")), "#12131c", 0.4);
    // head first (turned slightly to the right), then beard and moustache over the lower face
    const HS = 1.85, HX = 47, HY = 40;
    o += G(head(u, "h", { skin: sk, d: 0.35, brow: "#8a3a14", bw: 1.1, mouth: "grim", eye: "#4a5a48", rosy: 0.18, neck: 1.2 }), at(HX, HY, HS));
    o += G(P("M-5 -3.4H5V-0.2Q0 -1.6 -5 -0.2Z", "#1a0c14", 'opacity=".32"') + st("M-4.2 -2.6Q-2.4 -3.8 -0.4 -2.6M0.8 -2.6Q2.6 -3.8 4.6 -2.6", "#a0481a", 1.2, 0.9) + st("M-4 -2.8Q-2.4 -3.9 -0.5 -2.8M1 -2.8Q2.6 -3.9 4.4 -2.8", "#ffb460", 0.35, 0.8), at(HX, HY, HS));
    const bd = "M37.4 38C31 48 29.5 66 34.5 77C36.5 81 38 84 40.5 86L42.6 82.5C43.6 87.5 45.6 91 47.6 93.5C49.6 90.5 51.6 87.5 52.6 82.5L54.6 86C57.4 83.6 59 80 61 75C64.6 64 64 48 57.4 38C55 45 40 45 37.4 38Z";
    o += PS(bd, url(u("beard")), "#3a0e0a", 0.5);
    o += strands(4, [37, 44], [58, 44], [37, 79], [60, 78], 26, 3, "#ff9a40", 0.35, 0.5, 2);
    o += strands(5, [38, 46], [58, 46], [40, 86], [58, 82], 22, 3, "#4a0e0a", 0.4, 0.55, 2);
    o += strands(6, [38, 50], [56, 50], [44, 90], [54, 86], 12, 2, "#ffd080", 0.25, 0.45, 1.5);
    o += P("M54 40C60 48 61 62 58 76C62 66 63 50 57.4 38Z", "#20060a", 'opacity=".35"');
    // braids
    const braid = (x, y, sx) => {
      let s = "";
      for (let i = 0; i < 6; i++) {
        const yy = y + i * 3.2, xx = x + sx * i * 0.3;
        s += E(xx, yy, 2.4, 1.8, i % 2 ? "#d65a1e" : "#a8381a", `transform="rotate(${sx * 25} ${f(xx)} ${f(yy)})" stroke="#4a100a" stroke-width=".3"`);
        s += E(xx - 0.5, yy - 0.5, 1.2, 0.5, "#ffb060", `opacity=".6" transform="rotate(${sx * 25} ${f(xx)} ${f(yy)})"`);
      }
      s += E(x + sx * 1.8, y + 6 * 3.2 - 1.2, 1.9, 1.3, "#f0c850", 'stroke="#6a4a10" stroke-width=".3"') + E(x + sx * 1.4, y + 6 * 3.2 - 1.6, 0.9, 0.35, "#fff6c0");
      return s;
    };
    o += braid(41.6, 56, -1) + braid(53.6, 56, 1);
    // moustache with swept ends
    o += G(PS("M47.2 44C43.6 42.4 38.4 42.6 35.6 46.4C34.4 49 36.6 51.4 39.4 50.6C42.6 49.8 44.6 48 46 47.6C46.6 47.4 47.8 47.4 48.4 47.6C49.8 48 51.6 49.8 54.8 50.6C57.6 51.4 59.8 49 58.6 46.4C55.8 42.6 50.8 42.4 47.2 44Z", url(u("beard")), "#3a0e0a", 0.45) +
      strands(8, [37, 46], [46.6, 45], [36.5, 50], [46, 48], 8, 1, "#ffb060", 0.28, 0.65, 0.8) + strands(9, [47.6, 45], [57, 46], [48, 48], [57.6, 50], 8, 1, "#4a0e0a", 0.28, 0.6, 0.8), "translate(0 2.4)");
    // helm
    o += G(
      defs(lin(u("helm"), [[0, "#fff0cc"], [0.28, "#b0afba"], [0.7, "#4a4d5e"], [1, "#171822"]], 0, 0, 1, 0.6)) +
        PS("M-5.7 -2.6C-6.2 -8.5 -3.4 -12.8 0 -13.2C3.4 -12.8 6.2 -8.5 5.7 -2.6C3 -3.6 -3 -3.6 -5.7 -2.6Z", url(u("helm")), "#0d0e16", 0.3) +
        PS("M-5.8 -2.4C-3 -3.5 3 -3.5 5.8 -2.4L5.6 -4.4C3 -5.4 -3 -5.4 -5.6 -4.4Z", "#8a8d9c", "#0d0e16", 0.25) +
        st("M-5.4 -4.3C-3 -5.2 3 -5.2 5.4 -4.3", "#fff", 0.3, 0.6) +
        P("M-0.5 -13.2L0.6 -13.2L1 -5.4L-1 -5.4Z", "#d8d4c8", 'opacity=".75"') +
        P("M-0.75 -3.8L0.95 -3.8L1.0 -1.2L0 -0.7L-0.8 -1.2Z", "#9a9aa8", 'stroke="#0d0e16" stroke-width=".2"') +
        [-4.4, -2.3, 2.5, 4.5].map((x) => C(x + 0.1, -4.0, 0.3, "#f0d890")).join("") +
        st("M-3.8 -10.4C-4.1 -8.4 -4.2 -6.4 -4.2 -5.4", "#fff", 0.4, 0.5) +
        P("M-5.8 -2.4L-4.8 1.8L-3.6 1.5L-4.3 -2.6Z", "#8a8d9c", 'opacity=".9"') + P("M5.8 -2.4L4.8 1.8L3.6 1.5L4.3 -2.6Z", "#3a3d4e"),
      at(HX, HY, HS),
    );
    // arm, bracer and gloved fists on the haft
    o += PS("M78 64C84 70 84 80 80 88L72 82C73 76 72 70 70 66Z", url(u("mailg")), "#14151f", 0.45) + P("M78 64C84 70 84 80 80 88L72 82C73 76 72 70 70 66Z", url(u("ring")));
    o += G(glove(u, "g1", -4), at(70.2, 64.4, 1.15));
    o += G(glove(u, "g2", 0), at(70.6, 79, 1.1));
    // the axe head: bearded blade and a back spike
    o += PS("M67.4 17L67.4 44L69.4 44L69.4 17Z", "#4a4d5e", "#14151f", 0.3);
    o += PS("M68.8 23C75 17 84 17 88 24C91 31 90 38 86 44C84 40 80 37 76 36L69.4 35Z", url(u("blade")), "#10111a", 0.45);
    o += P("M68.8 23C75 17 84 17 88 24C91 31 90 38 86 44C86 36 88 28 84 23C78 20 72 21 68.8 26Z", "#fff", 'opacity=".12"');
    o += st("M70 24.6C75 21.6 82 21.6 86 25.6C89 31 88 37 85.6 41", "#fff", 0.45, 0.85);
    o += st("M71 29C76 26 81 27 83 31M71 33C75 31 79 32 80 35", "#10111a", 0.35, 0.6);
    o += `<path d="M68 21L58 26L67.4 30Z" fill="#6a6e80" stroke="#10111a" stroke-width=".35"/>`;
    o += P("M85 27L88.6 24L87 29Z", "#fff", 'opacity=".9"');
    // warm key light on the left of everything, cool shade on the right
    o += `<rect width="100" height="110" fill="${url(u("fire"))}" opacity=".18"/>`;
    o += embers(14, 14, "#ffd070", 20, 70);
    return finish(o, { vig: 1 });
  },
  // LEGOLAS: a fair elf drawing a bow in a sunlit beech wood
  legolas: () => {
    const u = ids("legolas");
    const sk = ["#fff0dc", "#efcaa6", "#9a6a62"];
    let o = defs(
      lin(u("bg"), [[0, "#f4ecaa"], [0.35, "#9ac272"], [1, "#143a26"]], 0.2, 0, 0.6, 1),
      lin(u("tun"), [[0, "#86a87a"], [0.5, "#41694a"], [1, "#1c3a2c"]], 0, 0, 1, 1),
      lin(u("cloak"), [[0, "#8aa89a"], [0.5, "#3e6258"], [1, "#16302c"]], 0, 0, 1, 1),
      lin(u("hair"), [[0, "#fff3b8"], [0.5, "#e8cf86"], [1, "#a9843e"]], 0, 0, 1, 1),
      lin(u("wood"), [[0, "#e8c27a"], [0.5, "#8a5a28"], [1, "#3a2210"]], 0, 0, 1, 0),
      rad(u("sun"), [[0, "#fffbd0", 0.95], [0.4, "#fff0a0", 0.4], [1, "#fff0a0", 0]]),
    );
    o += `<rect width="100" height="110" fill="${url(u("bg"))}"/>`;
    o += `<circle cx="6" cy="2" r="50" fill="${url(u("sun"))}"/>`;
    o += rays(6, -4, 9, "#fffbd8", 0.12, 150, 0.35);
    // far trunks (pale, bluish) and near trunks (dark, warm-lit edge)
    const trunk = (x, w, c0, c1, tilt = 0, hi = 0.5) =>
      `<path d="M${x - w / 2} 112L${x - w / 2 + tilt * 0.4} 0L${x + w / 2 + tilt * 0.4} 0L${x + w / 2} 112Z" fill="${lg(u(`t${x}`), c0, c1).replace(/<\/?linearGradient[^>]*>/g, "") && "url(#" + u(`t${x}`) + ")"}"/>`;
    const mk = (x, w, c0, c1, tilt, hi) => defs(lg(u(`t${x}`), c0, c1)) + trunk(x, w, c0, c1, tilt) + st(`M${x - w * 0.3} 108L${x - w * 0.3 + tilt * 0.4} 2`, "#fff6c0", 0.4, hi);
    o += [[30, 3, "#b4cc9a", "#7a9a80", 1, 0.2], [60, 4, "#a6c28e", "#6e9078", -1, 0.2], [82, 3, "#9ab88a", "#608470", 1, 0.2]].map((t) => mk(...t)).join("");
    o += mist(u("m1"), 30, 40, "#e8f4c0", 0.4);
    o += [[8, 9, "#6a7a4a", "#1c2c1c", 2, 0.5], [92, 11, "#5a6a40", "#141f16", -2, 0.35], [72, 5, "#587a52", "#1a3020", 1, 0.4]].map((t) => mk(...t)).join("");
    // canopy leaves and falling leaves
    const rr = rng(21);
    for (let i = 0; i < 34; i++) o += E(8 + rr() * 90, 6 + rr() * 22, 2 + rr() * 3, 0.9 + rr(), rr() > 0.5 ? "#b8d86a" : "#6a9a3a", `opacity="${f(0.18 + rr() * 0.3)}" transform="rotate(${f(rr() * 180)} 50 20)"`);
    o += mist(u("m2"), 56, 30, "#e0f0b0", 0.28);
    // cloak flowing behind
    o += PS("M58 48C70 44 86 52 92 72C95 86 96 100 98 112L52 112C60 100 62 80 56 64Z", url(u("cloak")), "#0e2220", 0.5);
    o += strands(3, [60, 52], [88, 62], [58, 100], [92, 108], 10, 5, "#0e2220", 0.4, 0.6, 3) + strands(4, [58, 52], [86, 62], [60, 96], [90, 104], 6, 4, "#b8d8c8", 0.3, 0.4, 3);
    // quiver and arrow flights
    o += G(PS("M-3 0L3 0L3.6 26L-3.2 26Z", "#6a4222", "#241208", 0.4) + st("M-2.4 3H3M-2.6 10H3.2M-2.8 17H3.4", "#c8924a", 0.5, 0.7) + [[-1.4, "#e8e0d0"], [0.4, "#c8483a"], [2, "#e8e0d0"]].map(([x, c], i) => `<path d="M${x} 1L${x - 0.4} -6.5L${x + 1} -6.5Z" fill="${c}" stroke="#241208" stroke-width=".2"/><path d="M${x + 0.3} -6.5L${x + 0.5} -12" stroke="#c8a870" stroke-width=".3"/>`).join(""), at(64, 36, 1, 16));
    // hair behind the head
    const HX = 50, HY = 33, HS = 1.65;
    o += G(PS("M-4.6 -3.5C-5.6 -9.5 1 -10.6 4.8 -7.6C9 -4.4 12 4 10.6 12C9.4 15.6 7.5 18.4 4.6 19.6C6 13 5.6 7 3.6 1.5Z", url(u("hair")), "#7a5a24", 0.3) + strands(5, [0, -9], [5, -7.5], [5, 14], [10, 12], 14, 5, "#b99448", 0.25, 0.7, 1.5) + strands(6, [1, -9], [6, -7], [6, 15], [10.6, 13], 8, 4, "#fffbd0", 0.22, 0.7, 1.5), at(HX, HY, HS));
    // torso (slim, turned three-quarters) and belt
    o += PS("M38 52C44 46 56 46 63 49C67 58 66 72 65 84L68 112L38 112C40 96 38 70 38 52Z", url(u("tun")), "#10241c", 0.5);
    o += st("M44 64C46 76 44 90 42 104M54 64C56 76 56 92 60 106M49 58C49 72 49 90 49 108", "#0e2218", 0.5, 0.5) + st("M41 60C42 70 40 84 40 96", "#bcdca0", 0.4, 0.4);
    o += PS("M39.6 82C48 87 58 86 65.4 81L65.6 87C58 92 48 93 39.4 88Z", "#5a3a20", "#1a0e08", 0.4) + st("M41 84C49 88 58 87 65 82.6", "#e0b070", 0.35, 0.7) + PS("M50 85.6L54.4 86.2L54.2 90L49.8 89.4Z", "#c9a24a", "#5a4010", 0.3);
    // drawing arm: upper arm up and back to the elbow, forearm along the arrow (behind the head)
    o += PS("M62 49C69 48 73 44 72 39C71 36 67 36 64 38L48 41L47 46L60 45C60 47 60 48 62 49Z", url(u("tun")), "#10241c", 0.45) + st("M64 40L50 43", "#bcdca0", 0.35, 0.5) + st("M66 41C68 43 67 46 64 47", "#0e2218", 0.4, 0.6);
    // neck and head (three-quarter, looking left)
    o += G(head(u, "h", { skin: sk, d: -0.5, brow: "#a68a4a", bw: 0.5, mouth: "calm", eye: "#5a7a9a", neck: 3, lid: 0.08 }), at(HX, HY, HS));
    // collar, leaf brooch
    o += PS("M44.5 47C48 53 56 53 60 47L62 51C56 58 46 58 42.5 51Z", "#2e5240", "#10241c", 0.4);
    o += P("M56 54C60 51 64 53 64 57C60 59 57 58 56 54Z", "#cfd8d8", 'stroke="#506058" stroke-width=".3"') + st("M56.4 54.6L62 56.4", "#6a7a78", 0.3);
    // pointed ear, hair front and a thin braid
    o += G(PS("M4.4 -1.8C5.6 -3.2 6.8 -6 7.6 -7.4C7.2 -4.2 6.6 -0.6 5.2 2Z", sk[1], sk[2], 0.25) + PS("M-4.9 -2.4C-5.6 -8.2 -1.5 -9.2 2.8 -8C5.6 -7.2 5.8 -4.4 4.9 -1.6C4.4 -3.6 3 -5.4 0.4 -5.6C-2.4 -5.6 -4 -4 -4.9 -2.4Z", url(u("hair")), "#7a5a24", 0.25) + strands(7, [-4.6, -3.4], [3.6, -7.6], [-2, -5.6], [4.6, -2.4], 9, 1.2, "#fffbd0", 0.2, 0.7, 0.5) + strands(8, [-4.6, -3.4], [3.6, -7.6], [-3, -5], [4.2, -3.2], 6, 1, "#a9843e", 0.2, 0.6, 0.5) + st("M4.4 -3.2C6 -1.4 6.4 2 5.6 5.4", "#e8cf86", 0.7, 0.95) + st("M4.6 -2C5.8 0 6 3 5.4 5.4", "#a9843e", 0.2, 0.8) + C(5.5, 5.8, 0.5, "#a9843e"), at(HX, HY, HS));
    // bow: wood limbs, grip wrap, string
    o += st("M33 17L47 42L33 68", "#f4ecd0", 0.3, 0.85);
    o += `<path d="M33.4 16C17 26 12 54 33.4 69C20 52 22 30 33.4 16Z" fill="${url(u("wood"))}" stroke="#241208" stroke-width=".4"/>`;
    o += st("M31 19C19 29 17 52 30 65", "#fff0b8", 0.3, 0.6);
    // arrow
    o += `<path d="M48 42.2L5 37" stroke="#caa56a" stroke-width="0.8" stroke-linecap="round"/><path d="M48 42.2L5 37" stroke="#fff4d0" stroke-width=".25" opacity=".7" transform="translate(0 -.3)"/>`;
    o += P("M5 37L10.6 35.4L10.6 38.8Z", "#d8dce4", 'stroke="#2a2e3a" stroke-width=".3"') + P("M45 42L52 40L51.4 42.6L47 43.4Z", "#e8e0d0", 'stroke="#5a4a3a" stroke-width=".2"') + P("M46 42.4L52 44.6L50 42.6Z", "#c8483a");
    // bow arm: shoulder, sleeve, bracer and hand on the grip
    o += E(40.5, 52, 5.4, 5.6, url(u("tun")), 'stroke="#10241c" stroke-width=".4"');
    o += PS("M41 47C33 43 27 40 21.2 37.4L19.6 43.2C26 46.6 32 52 36 58C38 57 40 55 41 52Z", url(u("tun")), "#10241c", 0.45) + st("M37 50C31 46 27 43 23 41", "#bcdca0", 0.35, 0.5) + st("M30 48C32 50 34 52 35 55", "#0e2218", 0.4, 0.5);
    o += PS("M19.4 37.6L25 40.8L23.4 45.4L18.2 42.4Z", "#6a4222", "#241208", 0.35) + st("M19.8 38.6L24.4 41.4", "#e0b070", 0.3, 0.7);
    o += G(fist(u, "f1", sk, 78, 0.8), at(15.8, 39.2, 1));
    o += G(fist(u, "f2", sk, 100, 0.75), at(47.4, 43.4, 1));
    // foreground leaves + dust motes
    o += PS("M0 94C10 92 16 100 20 112L0 112Z", "#0c1c14", "#0c1c14", 0.2) + PS("M100 88C90 92 84 100 82 112L100 112Z", "#0c1c14", "#0c1c14", 0.2);
    for (const [x, y, a] of [[8, 98, -30], [14, 104, 20], [90, 100, 200], [94, 94, 160], [84, 106, 220]]) o += `<path d="M0 0C4 -2 10 -1 12 3C8 6 3 5 0 0Z" fill="#29492a" stroke="#0c1c14" stroke-width=".3" transform="translate(${x} ${y}) rotate(${a})"/>`;
    o += embers(23, 22, "#fff6b0", 5, 90);
    return finish(o, { vig: 0.9 });
  },
  // ARAGORN: a weathered ranger in a hooded cloak, sword drawn, mountains in the mist
  aragorn: () => {
    const u = ids("aragorn");
    const sk = ["#f0c9a0", "#c78e68", "#5a3636"];
    let o = defs(
      lin(u("sky"), [[0, "#3a4a72"], [0.45, "#8c9cc0"], [0.8, "#f0c8a0"], [1, "#ffe6bc"]]),
      lin(u("cloak"), [[0, "#55654a"], [0.5, "#2c3a2c"], [1, "#101a14"]], 0, 0, 1, 0.7),
      lin(u("hood"), [[0, "#46583e"], [0.5, "#26352a"], [1, "#0e1812"]], 0, 0, 1, 1),
      lin(u("hair"), [[0, "#6a4a38"], [1, "#1a1010"]], 0, 0, 1, 1),
      lin(u("blade"), [[0, "#ffffff"], [0.3, "#c4cde0"], [0.55, "#7a869c"], [1, "#e8eef8"]], 0, 0, 1, 0),
      lin(u("jerk"), [[0, "#8a6a48"], [1, "#3a2818"]], 0, 0, 1, 1),
      rad(u("sun"), [[0, "#fff0c8", 0.95], [0.35, "#ffd89a", 0.45], [1, "#ffd89a", 0]]),
    );
    o += `<rect width="100" height="110" fill="${url(u("sky"))}"/>`;
    o += `<circle cx="86" cy="40" r="46" fill="${url(u("sun"))}"/>`;
    o += clouds(5, 22, 6, "#fbe0d0", 0.35, 1.4);
    o += ridge(31, 50, 22, "#7e8cb2", { rim: "#e8e4f0", bottom: 112 }) + ``;
    o += mist(u("ma"), 44, 22, "#f6dcd0", 0.5);
    o += ridge(44, 60, 20, "#566486", { rim: "#d8d4e4", bottom: 112 });
    o += mist(u("mb"), 58, 24, "#d8dcee", 0.55);
    o += ridge(52, 74, 14, "#2c3a4a", { rim: "#b8c0cc", bottom: 112 });
    o += pines(8, 90, 26, 8, 20, "#142018", "#4a6a5a");
    o += mist(u("mc"), 70, 36, "#c8d0dc", 0.4);
    // cloak mass behind and around the shoulders
    o += PS("M10 112L16 80C19 66 30 58 40 55L54 55C66 58 78 66 82 80L90 112Z", url(u("cloak")), "#0a120e", 0.5);
    o += P("M66 58C78 64 84 76 86 90L90 112L78 112C80 92 76 72 62 58Z", "#e8c8a0", 'opacity=".22"');
    o += strands(3, [24, 70], [64, 62], [20, 108], [72, 108], 14, 4, "#0a120e", 0.45, 0.6, 3) + strands(4, [30, 66], [70, 66], [28, 100], [78, 100], 8, 3, "#8aa070", 0.3, 0.35, 3);
    // leather jerkin in the opening of the cloak, cloak panels in front
    o += PS("M35 62C40 57 53 57 58 62L53 86L46.5 92L40 86Z", url(u("jerk")), "#1a0e06", 0.4);
    o += st("M43 59L46.5 66L50 59M46.5 66L46.5 90", "#e0c490", 0.35, 0.8) + st("M38 66C42 72 52 72 56 66", "#1a0e06", 0.4, 0.6);
    o += PS("M12 112L16 82C19 68 30 60 40 57L43.6 57L44 72C40 84 37 98 36 112Z", url(u("cloak")), "#0a120e", 0.5);
    o += PS("M88 112L82 82C79 68 68 60 56 57L50.4 57L49 72C53 84 56 98 57 112Z", url(u("cloak")), "#0a120e", 0.5);
    o += strands(3, [16, 70], [42, 62], [18, 108], [38, 108], 10, 3, "#0a120e", 0.45, 0.6, 2) + strands(4, [54, 64], [80, 72], [56, 108], [84, 108], 10, 3, "#0a120e", 0.45, 0.6, 2) + strands(6, [58, 66], [80, 74], [60, 100], [82, 100], 6, 3, "#9ab078", 0.3, 0.4, 2);
    o += st("M42 58C38 70 34 90 33 108", "#9ab078", 0.35, 0.35);
    // hood (back) then head
    const HX = 46, HY = 38, HS = 1.7;
    const hoodOut = "M-8.4 9.5C-11 -1 -9 -12 0 -14C9 -12 11 -1 8.4 9.5C5 6.6 -5 6.6 -8.4 9.5Z";
    o += G(PS(hoodOut, url(u("hood")), "#0a120e", 0.3), at(HX, HY, HS));
    o += G(P("M-6 -2C-7 3 -6 8 -3 11L-8 12C-9 6 -8 1 -6 -2Z", url(u("hair")), 'opacity=".95"') + P("M6 -2C7 3 6 8 3 11L8 12C9 6 8 1 6 -2Z", "#1a1010"), at(HX, HY, HS));
    o += G(head(u, "h", { skin: sk, d: 0.3, brow: "#1e1410", bw: 0.8, mouth: "grim", eye: "#5a6a70", neck: 2, old: 0.55, lid: 0.18 }), at(HX, HY, HS));
    // stubble and under-hood shadow
    const rs = rng(9);
    let stub = "";
    for (let i = 0; i < 150; i++) {
      const x = -3.9 + rs() * 7.8, y = 1.2 + rs() * 5;
      if (Math.abs(x) < 1.7 && y > 3.1 && y < 4.5) continue;
      if (x * x / 16 + (y - 1) * (y - 1) / 28 > 1) continue;
      stub += `M${f(x)} ${f(y)}l0.1 0.14`;
    }
    o += G(P("M-4.4 0.8C-3 4 -2 4.4 -1.2 3.4C-0.4 3 0.6 3 1.2 3.4C2 4.4 3 4 4.4 0.8C4.6 3.4 3.4 6 0 6.6C-3.4 6 -4.6 3.4 -4.4 0.8Z", "#2a1a14", 'opacity=".38"') + st(stub, "#1e1410", 0.2, 0.55) + P("M-5 -7.2C-2 -9.2 2 -9.2 5 -7.2L5 -2.2C2 -3.4 -2 -3.4 -5 -2.2Z", "#0a120e", 'opacity=".55"'), at(HX, HY, HS));
    // hair locks and hood rim over the face
    o += G(P("M-5 -5C-5.4 -8 -2.4 -9.4 0 -9.4C2.4 -9.4 5.4 -8 5 -5C3.6 -6.4 1 -7 -0.4 -6.4C-2 -6.6 -3.6 -5.8 -5 -5Z", url(u("hair"))) + P("M-4.8 -4C-5.6 0 -5.2 4 -4.2 6.6C-4.6 3 -4.6 0 -4.2 -3Z", "#1a1010"), at(HX, HY, HS));
    o += G(`<path fill-rule="evenodd" d="${hoodOut}M-5.3 -3.6C-5.4 -8 -2.2 -9.6 0 -9.6C2.2 -9.6 5.4 -8 5.3 -3.6C5.4 1 4.8 5 3.2 7.2C1.6 8.6 -1.6 8.6 -3.2 7.2C-4.8 5 -5.4 1 -5.3 -3.6Z" fill="${url(u("hood"))}" stroke="#0a120e" stroke-width=".3"/>` + st("M-5.3 -3.6C-5.4 -8 -2.2 -9.6 0 -9.6C2.2 -9.6 5.4 -8 5.3 -3.6", "#8aa070", 0.35, 0.5) + st("M-7 -8C-6 -11 -3 -12.4 0 -12.6", "#c8e0a0", 0.4, 0.4), at(HX, HY, HS));
    // clasp
    o += st("M43.6 63Q46.5 66 50.4 63", "#cfd6e0", 0.5, 0.9) + PS("M43.6 68L47 65.4L50.4 68L48.8 72L45.4 72Z", "#cfd6e0", "#3a4250", 0.35) + P("M47 66.6L48 68.6L47 70.4L46 68.6Z", "#4a8a6a") + st("M44 68.4L46.2 66.4", "#fff", 0.3);
    // sword: grip, guard and blade rising to the right
    o += `<path d="M66.2 70L69.4 69L76.6 15.5L73.8 15L66 66Z" fill="${url(u("blade"))}" stroke="#1c2230" stroke-width=".4"/>`;
    o += st("M68 66L74.8 17.5", "#fff", 0.35, 0.9) + st("M69.6 62L74.6 22", "#5a667c", 0.3, 0.6) + P("M73.8 15L76.6 15.5L75.4 24L73.9 24Z", "#fff", 'opacity=".5"');
    o += PS("M59 71.4C62 69.4 70 68.4 76 70.6L75.6 73.4C70 72 62 72.6 59.4 74.4Z", "#6a707e", "#1c2230", 0.4) + st("M60.2 72C64 70.4 70 70 75 71.4", "#f4f4ff", 0.3, 0.8) + C(59.4, 73, 1, "#9aa0b0", 'stroke="#1c2230" stroke-width=".3"') + C(75.8, 72, 1, "#9aa0b0", 'stroke="#1c2230" stroke-width=".3"');
    o += PS("M66.4 73.6L70.8 74.4L71.8 88L67.6 87.6Z", "#4a2a18", "#1a0c06", 0.35) + st("M66.8 76L71 77M67 79.4L71.4 80.4M67.2 82.8L71.6 83.8", "#c8944a", 0.3, 0.7) + C(69.8, 90, 2, "#9aa0b0", 'stroke="#1c2230" stroke-width=".35"') + P("M69 89L70.4 88.6L70 90Z", "#fff");
    // arm and hand
    o += PS("M82 62C86 70 84 80 76 86L68 80C74 76 74 70 70 64Z", url(u("cloak")), "#0a120e", 0.45) + st("M80 68C80 74 78 80 74 84", "#aac088", 0.3, 0.35);
    o += G(fist(u, "fist", sk, 4, 1.25), at(69.4, 78, 1));
    o += PS("M64.4 74L74.8 75.6L74.4 79.6L64 78Z", "#3a2a18", "#1a0c06", 0.3);
    o += embers(33, 14, "#ffe4b0", 20, 80);
    return finish(o, { vig: 1 });
  },
  // GANDALF: the grey pilgrim, hat, beard and a staff whose crystal wakes
  gandalf: () => {
    const u = ids("gandalf");
    const sk = ["#f8dcc2", "#dba98a", "#7c4a4a"];
    let o = defs(
      lin(u("sky"), [[0, "#1e2c58"], [0.5, "#6a6a98"], [0.85, "#e8a888"], [1, "#ffd8a8"]]),
      lin(u("cloak"), [[0, "#b4bac8"], [0.45, "#6e7686"], [1, "#2a2e3c"]], 0, 0, 1, 0.8),
      lin(u("hat"), [[0, "#c8ced8"], [0.5, "#7a8294"], [1, "#2e3242"]], 0, 0, 1, 1),
      lin(u("beard"), [[0, "#ffffff"], [0.4, "#d4d8e0"], [1, "#7a8294"]], 0, 0, 0.6, 1),
      lin(u("staff"), [[0, "#a87a48"], [0.5, "#5a3a1e"], [1, "#24140a"]], 0, 0, 1, 0),
      lin(u("gem"), [[0, "#ffffff"], [0.5, "#b8e4ff"], [1, "#4a8ae0"]], 0, 0, 1, 1),
      rad(u("cg"), [[0, "#ffffff", 1], [0.2, "#cfeaff", 0.7], [0.5, "#8ac4ff", 0.25], [1, "#8ac4ff", 0]]),
    );
    o += `<rect width="100" height="110" fill="${url(u("sky"))}"/>` + stars(4, 26, 34);
    o += clouds(7, 26, 5, "#f0b8a0", 0.3, 1.4);
    o += ridge(61, 52, 24, "#6c6c98", { rim: "#f4e4e8", bottom: 112 }) + mist(u("m1"), 46, 20, "#f0c8c0", 0.45);
    o += ridge(63, 66, 18, "#454a72", { rim: "#c8d0f0", bottom: 112 }) + mist(u("m2"), 62, 26, "#c8d0ee", 0.5);
    o += ridge(65, 80, 12, "#232944", { rim: "#8a98c0", bottom: 112 });
    // staff light behind everything else
    o += `<circle cx="73" cy="26" r="40" fill="${url(u("cg"))}" opacity=".75"/>`;
    // staff
    o += `<path d="M71.4 112C71.8 90 72.4 60 72 34C71.8 30 73 28 73.6 24L75.8 24C75.6 30 76.8 34 76.6 40C76.4 62 77 90 77.6 112Z" fill="${url(u("staff"))}" stroke="#14090a" stroke-width=".4"/>`;
    o += st("M72.4 40C72.6 64 72.2 90 72.4 110", "#e0b070", 0.3, 0.6) + st("M74 34C75.6 40 74.6 48 76 56", "#14090a", 0.3, 0.6);
    o += P("M73 30C68 28 66 20 70 17C69 21 71 24 74 25Z", "#7a4a26", 'stroke="#14090a" stroke-width=".3"') + P("M76 30C81 28 83 20 79 17C80 21 78 24 75 25Z", "#7a4a26", 'stroke="#14090a" stroke-width=".3"');
    o += `<path d="M74.8 14.4L79 20L74.8 27L70.6 20Z" fill="${url(u("gem"))}" stroke="#3a6ab0" stroke-width=".4"/>` + P("M74.8 14.4L79 20L74.8 20Z", "#fff", 'opacity=".7"') + st("M70.6 20H79M74.8 14.4V27", "#fff", 0.2, 0.6);
    o += `<circle cx="74.8" cy="20.5" r="9" fill="${url(u("cg"))}"/>` + rays(74.8, 20.5, 8, "#e8f6ff", 0.22, 26, 0.2);
    o += P("M74.8 11L75.6 19.6L84 20.5L75.6 21.4L74.8 30L74 21.4L65.6 20.5L74 19.6Z", "#fff", 'opacity=".85"');
    // cloak and tunic
    o += PS("M12 112L18 80C21 67 31 60 40 58L52 58C64 60 73 68 78 80L86 112Z", url(u("cloak")), "#14182a", 0.5);
    o += strands(3, [24, 70], [66, 64], [20, 108], [78, 108], 14, 4, "#1a1e30", 0.45, 0.55, 3) + strands(4, [30, 66], [64, 64], [30, 100], [70, 100], 8, 3, "#e8ecf8", 0.3, 0.35, 3);
    o += P("M62 62C72 68 78 78 80 90L86 112L76 112C76 94 70 78 58 62Z", "#c8e0ff", 'opacity=".25"');
    o += PS("M36 60C40 56 50 56 54 60L52 76L38 76Z", "#aab0bc", "#14182a", 0.35);
    // head
    const HX = 44, HY = 43, HS = 1.55;
    o += G(head(u, "h", { skin: sk, d: 0.28, brow: "#e8eaf0", bw: 1.4, mouth: "calm", eye: "#4a96e8", neck: 2, old: 0.9, rosy: 0.08, lid: 0.12 }), at(HX, HY, HS));
    // nose bulb, bright eyes and bushy brows
    o += G(E(0.5, 2.0, 1.5, 1.3, "#e8b090", 'opacity=".55"') + E(-0.2, 1.4, 0.7, 0.5, "#fff", 'opacity=".25"') + C(-2.1 + 0.4, -1.1, 0.12, "#fff") + st("M-4.7 -2.6Q-2.8 -4.5 -0.2 -2.8M0.8 -2.8Q3 -4.6 5 -2.4", "#d8dce6", 1.5, 0.95) + st("M-4.4 -3.2Q-2.6 -4.8 -0.4 -3.2M1 -3.2Q3 -4.8 4.8 -3", "#ffffff", 0.7, 0.9) + strands(2, [-4.6, -3], [4.8, -3], [-5, -4.6], [5.2, -4.4], 8, 0.5, "#fff", 0.2, 0.8, 0.4), at(HX, HY, HS));
    // beard and moustache
    const bd = "M36.6 44C31 54 29 70 31 82C32 88 35 92 38 94C38 88 40 84 42 82C43 88 44 92 45.6 96C47.4 92 49 88 50 82C52 85 54 88 55 93C58 88 59 82 59 76C61 64 58 54 52.4 44C50 49 39 49 36.6 44Z";
    o += PS(bd, url(u("beard")), "#4a5064", 0.45);
    o += strands(4, [37, 48], [52, 48], [34, 86], [57, 84], 24, 4, "#9aa2b4", 0.3, 0.55, 2) + strands(5, [38, 50], [52, 50], [40, 92], [54, 90], 18, 3, "#ffffff", 0.3, 0.8, 2) + strands(6, [40, 52], [52, 52], [44, 94], [50, 92], 10, 2, "#6a7288", 0.25, 0.5, 1.5);
    o += P("M52.4 44C58 54 61 64 59 76C58 82 56 88 55 93C57 82 56 60 50 48Z", "#2a3048", 'opacity=".28"');
    o += PS("M44.8 48.6C42 47 38 47.4 36.4 50.4C35.8 53 38.4 53.6 40.6 52.6C42.6 51.6 43.8 50.4 44.8 50.4C46 50.4 47.2 51.6 49 52.6C51.4 53.6 53.6 53 52.6 50.4C51 47.4 47.4 47 44.8 48.6Z", url(u("beard")), "#4a5064", 0.35) + strands(7, [37, 50], [51, 50], [37, 52], [52, 52], 8, 0.8, "#8a92a6", 0.2, 0.6, 0.5);
    // hat: wide brim and a long bent cone
    o += G(
      PS("M-11.5 -4.2C-8 -7.6 8 -7.6 11.6 -4.4C9 -1.4 -9 -1.4 -11.5 -4.2Z", url(u("hat")), "#14182a", 0.35) +
        PS("M-7.4 -5.6C-7 -13 -3 -19 3 -22.4C7 -24.6 11.4 -24.2 13.4 -20.4C9.6 -21.4 6.6 -17.6 5.4 -13C4.4 -9.4 4.8 -7.4 6.6 -5.8C2 -7.6 -3 -7.4 -7.4 -5.6Z", url(u("hat")), "#14182a", 0.35) +
        st("M-5.8 -6.6C-5.8 -12.6 -2.6 -18 1.6 -21", "#fff", 0.4, 0.45) +
        st("M-9 -4.4C-3 -2.6 4 -2.6 9.6 -4.4", "#14182a", 0.5, 0.7) + st("M-6.8 -7C-2 -8 3 -8 6.4 -7", "#2a2e40", 0.7, 0.6) +
        P("M-11.5 -4.2C-8 -3 -6 -2.6 -4 -2.2L-5 -3.2Z", "#14182a", 'opacity=".5"') + st("M-10 -5.6C-6 -7 -2 -7.4 2 -7.2", "#e8ecf8", 0.3, 0.55),
      at(HX, HY, HS),
    );
    o += G(P("M-4.6 -2.2L-3.8 -4.8L-3 -2.2Z", "#14182a", 'opacity=".5"'), at(HX, HY, HS));
    // wide sleeve and the hand on the staff
    o += PS("M64 64C72 66 79 72 82 84C78 88 70 88 66 84C68 78 66 72 60 68Z", url(u("cloak")), "#14182a", 0.45) + st("M68 70C74 74 78 80 80 84M64 70C68 76 70 80 70 85", "#14182a", 0.4, 0.6) + st("M70 69C75 72 78 76 80 80", "#e8f4ff", 0.35, 0.5);
    o += PS("M66 82C69 86 77 86 81 84L81.6 87.4C77 90 69 90 65.6 86Z", "#dfe2ea", "#14182a", 0.3);
    o += G(fist(u, "fist", sk, 0, 1.2), at(74.6, 76.4, 1));
    // cool rim light from the crystal on the right edges
    o += st("M53 46C58 54 61 64 59 76", "#bfe4ff", 0.5, 0.6) + st("M58 60C70 66 78 76 80 84", "#bfe4ff", 0.4, 0.4);
    o += embers(41, 16, "#cfeaff", 6, 60);
    return finish(o, { vig: 1 });
  },
  // SARUMAN: the White Wizard on the pinnacle of Orthanc, a palantir burning in his hand, the fires of Isengard below
  saruman: () => {
    const u = ids("saruman");
    const sk = ["#f4d4c0", "#cf9a8c", "#4a2434"];
    let o = defs(
      lin(u("sky"), [[0, "#0a0408"], [0.5, "#3a1018"], [1, "#b83a14"]]),
      lin(u("rock"), [[0, "#1a1418"], [0.5, "#0a080c"], [1, "#2a1010"]], 0, 0, 1, 0),
      lin(u("robe"), [[0, "#fff4ee"], [0.4, "#d2cad2"], [1, "#6a5a70"]], 0, 0, 1, 0.9),
      lin(u("hair"), [[0, "#ffffff"], [0.5, "#d8d4dc"], [1, "#8a8296"]], 0, 0, 1, 1),
      lin(u("staff"), [[0, "#f2ece0"], [1, "#8a8070"]], 0, 0, 1, 0),
      rad(u("pal"), [[0, "#fff2b0", 1], [0.25, "#ff9a30", 0.85], [0.6, "#e02a10", 0.5], [1, "#e02a10", 0]]),
      rad(u("ball"), [[0, "#ffe070"], [0.4, "#ff7a22"], [0.8, "#b01808"], [1, "#400808"]], 0.45, 0.45, 0.6),
      rad(u("under"), [[0, "#ff6a28", 0.7], [1, "#ff6a28", 0]], 0.5, 1, 0.9),
      lin(u("hh"), [[0, sk[0]], [0.5, sk[1]], [1, sk[2]]], 0, 0, 1, 1),
    );
    o += `<rect width="100" height="110" fill="${url(u("sky"))}"/>`;
    // lightning and ash clouds
    o += st("M68 0L63 14L69 17L60 34", "#ffd0a8", 0.5, 0.55) + clouds(9, 12, 8, "#1a0a10", 0.7, 1.6) + clouds(10, 40, 4, "#ff7a30", 0.18, 1.5);
    // Orthanc: four black horned pillars, glassy edges
    const pil = (x, w, top, a) => P(`M${x - w} 112L${x - w * 0.8} ${top + 10}L${x - w * 0.5} ${top}L${x - w * 0.2} ${top + 8}L${x} ${top - 4}L${x + w * 0.3} ${top + 9}L${x + w * 0.6} ${top + 2}L${x + w} 112Z`, url(u("rock")), `opacity="${a}"`) + st(`M${x - w * 0.5} ${top}L${x - w * 0.8} ${top + 12}L${x - w * 0.9} 100`, "#ff9060", 0.4, a * 0.5);
    o += pil(10, 12, 16, 1) + pil(90, 12, 24, 1) + pil(28, 6, 34, 0.7) + pil(74, 6, 42, 0.7);
    o += `<circle cx="50" cy="112" r="64" fill="${url(u("under"))}"/>` + mist(u("m1"), 78, 32, "#ff7a30", 0.35);
    // fires below
    for (let i = 0; i < 9; i++) o += flame(3 + i * 12, 112, 12 + (i % 3) * 5, "#e03a10", "#ffc050");
    o += embers(5, 30, "#ffb050", 30, 108);
    // white staff
    o += `<path d="M18.6 112L21.6 112L21 30L19.2 30Z" fill="${url(u("staff"))}" stroke="#3a2a30" stroke-width=".3"/>` + st("M19.6 108L19.8 34", "#fff", 0.3, 0.8);
    o += PS("M20.2 31C14 30 13 22 18 19C17 23 19 26 20.4 26ZM20.6 31C27 30 28 22 23 19C24 23 22 26 20.6 26Z", "#e8e0d4", "#3a2a30", 0.3) + P("M20.4 19L21.4 22L20.4 25.4L19.4 22Z", "#ffb050");
    // long white hair behind the shoulders, then the robe (silvery white, lit orange from below) and the high collar
    const HX = 47, HY = 37, HS = 1.6;
    o += G(PS("M-5 -3C-9 -10 9 -10 5 -3C9.4 3 10.6 12 9.6 21L-9.6 21C-10.6 12 -9.4 3 -5 -3Z", url(u("hair")), "#6a6276", 0.3) + strands(6, [-5, -6], [5, -6], [-9, 20], [9, 20], 16, 2, "#8a8296", 0.22, 0.6, 1.5) + strands(7, [-4, -5], [5, -5], [-8, 20], [10, 20], 8, 2, "#fff", 0.25, 0.8, 1.5), at(HX, HY, HS));
    o += PS(torsoD(47, 50, 34, 114, 14, 9), url(u("robe")), "#2a1a2a", 0.5);
    o += P(torsoD(47, 50, 34, 114, 14, 9), url(u("under")), 'opacity=".65"');
    o += strands(3, [22, 74], [72, 70], [18, 110], [82, 110], 16, 4, "#5a4658", 0.4, 0.5, 3) + strands(4, [30, 66], [66, 66], [26, 106], [76, 106], 10, 3, "#ffffff", 0.3, 0.5, 3);
    o += st("M38 54C42 62 52 62 56 54", "#2a1a2a", 0.5, 0.7) + st("M40 56C44 62 51 62 55 56", "#ffffff", 0.3, 0.6);
    o += G(
      PS("M-4 6C-8 5 -11 1 -13 -7L-9.5 -10.5L-6 -5L-4 -1Z", url(u("robe")), "#2a1a2a", 0.3) + P("M-6 -5L-4 -1L-4 6C-3 2 -3 -2 -6 -5Z", "#6a5a74", 'opacity=".75"') + st("M-13 -7L-9.5 -10.5L-6 -5M-11 -3C-9 1 -7 3 -4 4", "#fff", 0.35, 0.8) +
        PS("M4 6C8 5 11 1 13 -7L9.5 -10.5L6 -5L4 -1Z", "#cfc6d2", "#2a1a2a", 0.3) + P("M6 -5L4 -1L4 6C3 2 3 -2 6 -5Z", "#4a3a56", 'opacity=".8"') + st("M13 -7L9.5 -10.5L6 -5", "#fff", 0.3, 0.6) +
        PS("M-12 6C-6 10 6 10 12 6L13 2C6 6 -6 6 -13 2Z", url(u("robe")), "#2a1a2a", 0.3) + st("M-11 5.4C-5 9 5 9 11 5.4", "#fff", 0.3, 0.7),
      at(HX, HY + 6, HS),
    );
    o += G(head(u, "h", { skin: sk, d: -0.18, brow: "#b8b4c0", bw: 0.8, mouth: "grim", eye: "#2a3a44", neck: 2.4, old: 0.55, lid: 0.28 }), at(HX, HY, HS));
    o += G(P("M-5 -3.4H5V0Q0 -2 -5 0Z", "#14080c", 'opacity=".3"') + P("M-4.6 0.8C-3 4 0 5.4 3 4C4 3.2 4.6 1.8 4.6 0.8L4.6 6C3 7.6 -3 7.6 -4.6 6Z", "#ff6a28", 'opacity=".22"'), at(HX, HY, HS));
    // brows slanted, high brow, short pointed beard + moustache
    o += G(st("M-4.4 -2.2Q-2.6 -3.5 -0.6 -2.4M0.8 -2.4Q2.8 -3.5 4.6 -2.2", "#e8e4ee", 0.95, 0.95) + P("M-5 -3.5C-5.6 -8 -2 -9.6 0 -9.6C2 -9.6 5.6 -8 5 -3.5C3.4 -5.6 -3.4 -5.6 -5 -3.5Z", url(u("hair"))) + strands(2, [-4.8, -4.4], [4.8, -4.4], [-5.8, -1.5], [5.8, -1.5], 9, 1.2, "#8a8296", 0.2, 0.7, 0.4), at(HX, HY, HS));
    o += G(PS("M-4.2 1.4C-4.8 5 -3 8 0 12.6C3 8 4.8 5 4.2 1.4C2.8 3.6 1.6 4.4 0 4.2C-1.6 4.4 -2.8 3.6 -4.2 1.4Z", url(u("hair")), "#6a6276", 0.25) + strands(3, [-4, 3], [4, 3], [-1, 11], [1, 11], 8, 1.4, "#8a8296", 0.2, 0.7, 0.5) + P("M0 3.2C-2 2.6 -4 3 -4.6 4.2C-3 4.8 -1.6 4.4 0 3.9C1.6 4.4 3 4.8 4.6 4.2C4 3 2 2.6 0 3.2Z", "#e8e4ee", 'stroke="#6a6276" stroke-width=".2"'), at(HX, HY, HS));
    // palantir cradled in a long-fingered hand rising from a wide bell sleeve, red light on his face
    o += `<circle cx="63" cy="74" r="26" fill="${url(u("pal"))}" opacity=".75"/>`;
    o += limb([62, 58], [81, 68], [62.6, 88], 17, 9, url(u("robe")), "#2a1a2a", 0.45) + st("M66 62C76 68 76 80 66 88M62 64C70 70 70 80 63 86", "#5a4658", 0.45, 0.55) + st("M64 60C74 62 80 68 78 76", "#fff", 0.35, 0.6);
    o += `<circle cx="62.6" cy="74" r="8.6" fill="${url(u("ball"))}" stroke="#2a0806" stroke-width=".4"/>`;
    o += st("M56.8 75C58.4 70 62.6 69 65.6 71C68 72.6 68.2 76 65.6 77", "#fff2b0", 0.5, 0.7) + st("M59.6 78C62.6 81 66.6 79 67.6 76", "#ffd070", 0.4, 0.5) + E(60, 70, 2.2, 1.2, "#fff", 'opacity=".55" transform="rotate(-30 60 70)"');
    o += PS("M55.6 86C55.6 82 58.8 80.6 62.6 80.6C66.4 80.6 69.6 82 69.6 86C69.6 89.4 66.6 91 62.6 91C58.6 91 55.6 89.4 55.6 86Z", url(u("hh")), sk[2], 0.3);
    for (const [S1, C1, T1, w] of [[56, [51.4, 82], [53.4, 70.6], 2.9], [58.6, [54.6, 80], [56.4, 68.6], 3], [66.6, [70.8, 80], [68.8, 68.6], 3], [69, [74, 82], [72, 71.4], 2.6]]) {
      o += limb([S1, 85], C1, T1, w, w * 0.55, url(u("hh")), sk[2], 0.28) + st(`M${f1((S1 + T1[0]) / 2 + 0.2)} ${f1((85 + T1[1]) / 2)}h1`, sk[2], 0.22, 0.7) + E(T1[0], T1[1] + 0.4, 0.8, 0.55, "#f0c8b8", 'opacity=".8"');
    }
    o += limb([59.4, 88], [57, 82], [61, 76], 3.4, 1.9, url(u("hh")), sk[2], 0.28) + E(61.2, 76, 0.9, 0.6, "#f0c8b8", 'opacity=".8"') + st("M58 86C59 85 61 84 62 84", sk[2], 0.22, 0.6);
    // hot rim light on the left of the figure
    o += st("M31 72C26 80 22 92 20 108", "#ff9a50", 0.5, 0.5);
    return finish(o, { vig: 1 });
  },
  // GALADRIEL: the Lady of Lothlorien in starlight under the golden mallorn, the star-phial in her hand
  galadriel: () => {
    const u = ids("galadriel");
    const sk = ["#fff6ec", "#f3d8c4", "#b0808c"];
    let o = defs(
      lin(u("sky"), [[0, "#0a1236"], [0.5, "#2a3a78"], [1, "#8a8ec0"]]),
      lin(u("gown"), [[0, "#ffffff"], [0.5, "#e4e8f6"], [1, "#9aa4cc"]], 0, 0, 1, 1),
      lin(u("hair"), [[0, "#fff6c0"], [0.5, "#f2d684"], [1, "#b88a3a"]], 0, 0, 1, 1),
      lin(u("trunk"), [[0, "#d8d4d0"], [0.5, "#8a8896"], [1, "#3a3a4c"]], 0, 0, 1, 0),
      rad(u("ph"), [[0, "#ffffff", 1], [0.2, "#e4f4ff", 0.8], [0.55, "#9ad0ff", 0.3], [1, "#9ad0ff", 0]]),
      rad(u("gl"), [[0, "#ffe9a0", 0.55], [1, "#ffe9a0", 0]]),
    );
    o += `<rect width="100" height="110" fill="${url(u("sky"))}"/>` + stars(11, 60, 70);
    o += `<circle cx="50" cy="50" r="55" fill="${url(u("gl"))}"/>`;
    // mallorn trees: silver trunks, golden crowns
    const tree = (x, w, y0, sc, a) => {
      let t = `<path d="M${x - w} 112C${x - w * 0.8} 80 ${x - w * 0.5} 50 ${x - w * 0.3} ${y0}L${x + w * 0.3} ${y0}C${x + w * 0.5} 50 ${x + w * 0.9} 80 ${x + w} 112Z" fill="${url(u("trunk"))}" opacity="${a}" stroke="#2a2a3c" stroke-width=".3"/>`;
      t += st(`M${x - w * 0.5} 108C${x - w * 0.4} 80 ${x - w * 0.2} 50 ${x - w * 0.1} ${y0 + 4}`, "#fff", 0.35, a * 0.5);
      const r = rng(Math.round(x));
      for (let i = 0; i < 26; i++) {
        const cx = x + (r() - 0.5) * 34 * sc, cy = y0 - 4 + (r() - 0.5) * 22 * sc;
        t += E(cx, cy, 3 + r() * 5 * sc, 1.2 + r() * 2 * sc, r() > 0.4 ? "#f4cf5a" : "#ffe9a0", `opacity="${f((0.35 + r() * 0.5) * a)}" transform="rotate(${f(r() * 60 - 30)} ${f(cx)} ${f(cy)})"`);
      }
      return t;
    };
    o += tree(14, 5, 26, 1, 0.9) + tree(88, 6, 22, 1.1, 0.9) + mist(u("m1"), 44, 30, "#c8d0f4", 0.35) + tree(70, 2.5, 44, 0.6, 0.55) + tree(30, 2.5, 46, 0.6, 0.55);
    o += mist(u("m2"), 60, 36, "#dfe4ff", 0.4);
    // hair behind
    const HX = 46, HY = 33, HS = 1.55;
    o += G(PS("M-5 -4C-7 -11 7 -11 5 -4C9.6 2 11 14 10 27C6 30 -6 30 -10 27C-11 14 -9.6 2 -5 -4Z", url(u("hair")), "#8a6a2c", 0.3) + strands(3, [-4, -8], [4, -8], [-10, 28], [10, 28], 18, 3, "#b88a3a", 0.22, 0.6, 2) + strands(4, [-3, -8], [5, -8], [-9, 28], [11, 28], 10, 3, "#fffbd8", 0.25, 0.8, 2), at(HX, HY, HS));
    // head
    o += G(head(u, "h", { skin: sk, d: 0.15, brow: "#c8a458", bw: 0.4, mouth: "calm", eye: "#7a96c8", neck: 6, rosy: 0.12, lid: 0.12 }), at(HX, HY, HS));
    o += G(P("M-1.6 3.9Q0 4.5 1.6 3.9Q0 3.6 -1.6 3.9Z", "#d0707a", 'opacity=".5"') + st("M-1.8 3.7Q-0.5 3.5 0 3.8Q0.5 3.5 1.8 3.7", "#a04a5a", 0.3, 0.8), at(HX + 0.2, HY, HS));
    // gown: long sleeves, silver embroidered collar
    o += PS("M16 112C18 90 24 70 34 58C38 52 42 50 46 50C50 50 54 52 58 58C68 70 76 90 80 112Z", url(u("gown")), "#4a5278", 0.5);
    o += strands(5, [30, 64], [64, 64], [22, 110], [76, 110], 18, 3, "#6a74a0", 0.35, 0.45, 3) + strands(6, [34, 62], [60, 62], [30, 106], [68, 106], 10, 3, "#fff", 0.3, 0.6, 3);
    o += PS("M38 54C42 62 50 62 54 54L58 58C52 68 40 68 34 58Z", "#d4daf2", "#6a74a0", 0.35) + st("M38 58C42 64 50 64 54 58", "#fff", 0.3, 0.8);
    for (let i = 0; i < 7; i++) o += C(38.4 + i * 2.5, 60.4 + Math.sin(i / 6 * Math.PI) * 3.6, 0.45, "#e8f0ff", 'stroke="#6a74a0" stroke-width=".2"');
    // hair parted, falling in front of the shoulders, circlet with a star
    o += G(PS("M-4.9 -2C-5.6 -8.4 -1 -9.6 0.2 -9.6C1.4 -9.6 5.8 -8.4 4.9 -2C4.4 -5 2.6 -6.4 0.2 -6.8C-2.4 -6.4 -4.2 -5 -4.9 -2Z", url(u("hair")), "#8a6a2c", 0.25) + strands(7, [-4.6, -3.2], [-0.2, -6.4], [-5.2, -1], [-0.6, -6.8], 7, 0.8, "#fffbd8", 0.2, 0.8, 0.3) + strands(8, [0.6, -6.4], [4.6, -3.2], [0.6, -6.8], [5.2, -1], 7, 0.8, "#b88a3a", 0.2, 0.6, 0.3), at(HX, HY, HS));
    o += G(PS("M-5.3 -2.6C-6.2 4 -7.4 14 -7 26C-5.4 28 -3.8 27 -3.2 24C-3.6 14 -3.4 6 -4.2 1Z", url(u("hair")), "#8a6a2c", 0.25) + PS("M5.3 -2.6C6.4 4 7.8 14 7.6 26C6 28 4.4 27 3.8 24C4 14 3.6 6 4.4 1Z", url(u("hair")), "#8a6a2c", 0.25) + strands(9, [-5, 0], [-4, 0], [-6.4, 25], [-4, 25], 5, 1, "#fffbd8", 0.2, 0.8, 0.3) + strands(10, [4.4, 0], [5.4, 0], [4.4, 25], [7, 25], 5, 1, "#b88a3a", 0.2, 0.6, 0.3), at(HX, HY, HS));
    o += G(st("M-4.8 -5.2C-2 -6.6 2.4 -6.6 5 -5.2", "#e8eeff", 0.4, 0.95) + P("M0.1 -8.4L0.7 -6.6L2.4 -6.6L1 -5.6L1.6 -4L0.1 -5L-1.4 -4L-0.8 -5.6L-2.2 -6.6L-0.5 -6.6Z", "#fff", 'stroke="#9ab0e8" stroke-width=".2"'), at(HX, HY, HS));
    // arm raised, the phial in an open hand
    o += PS("M60 64C68 66 74 70 76 78C72 82 66 80 62 76Z", url(u("gown")), "#4a5278", 0.4) + st("M62 66C68 70 72 74 74 78", "#6a74a0", 0.4, 0.6);
    o += PS("M58 70C58 86 68 98 84 102C85 92 82 84 78 76Z", url(u("gown")), "#4a5278", 0.4) + st("M64 80C68 88 74 94 82 98M70 76C72 84 76 90 82 94", "#6a74a0", 0.4, 0.6) + st("M60 72C60 84 66 92 74 98", "#fff", 0.3, 0.6);
    o += PS("M70 70C72 66 76 64 80 66L83 69L80 74C78 76 72 76 70 74Z", sk[1], sk[2], 0.3);
    o += [[71, 69, -50], [74, 66.6, -28], [77.6, 66, -6], [80.6, 67.6, 18]].map(([x, y, a]) => `<path d="M0 6C-1.4 3 -1.3 0.6 -0.6 -1.6C0.4 -2.4 1.6 -1.6 1.7 0.4C1.8 3 1.2 5 0.9 6Z" fill="${sk[1]}" stroke="${sk[2]}" stroke-width=".25" transform="translate(${x} ${y + 3}) rotate(${a})"/>`).join("");
    o += `<circle cx="76" cy="62" r="19" fill="${url(u("ph"))}"/>` + rays(76, 62, 10, "#e8f6ff", 0.2, 26, 0.18);
    o += `<path d="M76 54C79 56 79 62 77 66C76.4 67.4 75.6 67.4 75 66C73 62 73 56 76 54Z" fill="#f4fbff" stroke="#8ac0f0" stroke-width=".4"/>` + P("M76 51.5L77.2 54L76 55L74.8 54Z", "#cdd8e8", 'stroke="#6a7a98" stroke-width=".3"') + C(76, 61, 2.4, "#fff");
    o += P("M76 50L76.8 61L88 62L76.8 63L76 75L75.2 63L64 62L75.2 61Z", "#fff", 'opacity=".9"');
    o += embers(19, 40, "#fff6c8", 4, 100).replace(/r="[^"]+"/g, 'r="0.35"') + C(10, 70, 0.7, "#fff", 'opacity=".8"');
    return finish(o, { vig: 0.9 });
  },
  // FRODO and SAM: two hobbits on a Shire road in the late-afternoon sun
  "frodo-sam": () => {
    const u = ids("frodo-sam");
    const skF = ["#ffe6cc", "#e8b48c", "#8a5448"], skS = ["#ffdcb4", "#e29a72", "#8a4638"];
    let o = defs(
      lin(u("sky"), [[0, "#7aa8d8"], [0.55, "#f4d8a0"], [1, "#ffe8b0"]]),
      lin(u("hill"), [[0, "#9ac45a"], [1, "#4a8a3a"]]),
      lin(u("hill2"), [[0, "#6aa048"], [1, "#2a5a2c"]]),
      lin(u("cloakF"), [[0, "#9ab29a"], [0.5, "#566e5e"], [1, "#26382e"]], 0, 0, 1, 1),
      lin(u("vestS"), [[0, "#b8a050"], [0.5, "#7a6a30"], [1, "#3a3018"]], 0, 0, 1, 1),
      lin(u("jacS"), [[0, "#a87a4a"], [1, "#4a2e1a"]], 0, 0, 1, 1),
      lin(u("road"), [[0, "#e8c88a"], [1, "#8a6a3a"]]),
      rad(u("sun"), [[0, "#fff6c0", 0.95], [0.4, "#ffe08a", 0.4], [1, "#ffe08a", 0]]),
      rad(u("ring"), [[0, "#fff4b0", 1], [0.4, "#ffc84a", 0.6], [1, "#ffc84a", 0]]),
    );
    o += `<rect width="100" height="110" fill="${url(u("sky"))}"/>` + `<circle cx="14" cy="26" r="56" fill="${url(u("sun"))}"/>` + clouds(3, 14, 4, "#fff8e0", 0.5, 1.2);
    o += ridge(71, 46, 8, "#a0b8a0", { bottom: 112 }) + mist(u("m0"), 42, 18, "#fff0c8", 0.4);
    o += `<path d="M0 50C20 38 46 40 62 50C78 44 92 44 100 48L100 112L0 112Z" fill="${url(u("hill"))}"/>` + `<path d="M0 62C24 52 50 56 70 66C84 58 94 58 100 62L100 112L0 112Z" fill="${url(u("hill2"))}"/>`;
    // hobbit-hole door in the hill, a tree, a fence
    o += E(16, 52, 9, 3, "#2a5a2c", 'opacity=".6"') + C(16, 51, 5, "#3a7a44") + C(16, 51, 3.5, "#2a8a50", 'stroke="#7a4a1a" stroke-width="1.4"') + st("M12.5 51H19.5M16 47.5V54.5", "#4a2a10", 0.35, 0.7) + C(17.6, 51.4, 0.6, "#f0d060");
    o += P("M76 56C74 40 70 34 74 26C80 22 92 26 94 34C98 42 92 52 86 56Z", "#3a7a2c") + P("M78 54C78 42 74 36 78 30C84 26 92 30 92 36C94 42 90 50 86 54Z", "#6aa83a", 'opacity=".7"') + P("M82 58L84 40L86 58Z", "#4a2e1a");
    o += st("M0 58L30 56M0 62L30 60", "#c8a060", 0.7, 0.8) + [4, 12, 20, 28].map((x) => R(x, 52, 1.2, 10, "#c8a060")).join("");
    o += `<path d="M30 112C40 96 46 84 56 70C60 66 68 66 72 68C62 80 66 98 74 112Z" fill="${url(u("road"))}" opacity=".9"/>`;
    o += rays(14, 26, 10, "#fff6c0", 0.1, 150, 0.3) + mist(u("m1"), 64, 20, "#f4e8b8", 0.3);
    const HT = (x, y, s) => `${at(x, y, s)} scale(1.16 0.95)`;
    // SAM (right, behind): pack with a bedroll and a frying pan, straps over his shoulders
    o += PS("M66 62C64 46 74 40 86 42C98 44 101 58 98 70L96 84L68 84Z", "#7a5230", "#241408", 0.5) + PS("M63 49C66 40 90 38 100 46L100 52C90 46 72 48 64 53Z", "#b0a478", "#241408", 0.4) + st("M68 47C78 43 92 43 99 48", "#fff", 0.3, 0.5) + st("M74 52V76M86 50V76", "#241408", 0.4, 0.5);
    o += G(E(0, 0, 7.4, 6.2, "#2a2420", 'stroke="#0a0806" stroke-width=".5"') + E(0, 0, 5.8, 4.8, "#3a342e") + st("M-5 -2C-3 -4 1 -4.4 4 -3", "#b8b0a0", 0.5, 0.8) + PS("M6.6 -1L16 -3.4L16.4 -1.2L7 1.4Z", "#1a1612", "#0a0806", 0.3) + C(15.6, -2.4, 0.5, "#8a8478"), at(92, 72, 1, 40));
    const SX = 72, SY = 51, SS = 1.55;
    o += PS(torsoD(73, 60, 22, 114, 10), url(u("jacS")), "#241408", 0.5);
    o += st("M53 76C54 90 55 100 56 112M93 76C92 90 92 100 91 112", "#1a0e06", 0.5, 0.5) + st("M58 70C59 82 59 92 59 104", "#e8c898", 0.4, 0.3);
    o += PS("M63 62L73 82L83 62L80 60L73 70L66 60Z", url(u("vestS")), "#241408", 0.4) + P("M66 62L73 80L80 62L73 72Z", "#f0e8cc") + [74, 80, 86, 92].map((y, i) => C(73, y, 0.7, "#e8c870", 'stroke="#5a4a18" stroke-width=".25"')).join("");
    o += G(head(u, "hs", { skin: skS, d: -0.15, brow: "#7a4a24", bw: 0.6, mouth: "smile", eye: "#6a4a2a", neck: 2, rosy: 0.25, lid: 0.12, bt: 0.1 }), HT(SX, SY, SS));
    o += G(curls(7, "#9a6a38", "#e8b878", 15), HT(SX, SY, SS));
    // shirt collar and jacket lapels over the neck foot, shoulder straps and a gripping hand
    o += PS("M63 60C68 66 78 66 83 60L87 62C81 72 65 72 59 62Z", "#f4ecd0", "#8a7a50", 0.35) + PS("M59 61L69 66L66 78L56 68Z", url(u("jacS")), "#241408", 0.4) + PS("M87 61L77 66L80 78L90 68Z", url(u("jacS")), "#241408", 0.4);
    o += PS("M58 64L64 62L65 90L58 90Z", "#4a2c18", "#1a0c06", 0.3) + PS("M82 62L88 64L89 90L82 90Z", "#4a2c18", "#1a0c06", 0.3) + C(61, 80, 0.9, "#d8b050") + C(85, 80, 0.9, "#d8b050");
    // FRODO (left, in front): elven-grey cloak, curly dark hair, the Ring on its chain
    const FX = 34, FY = 45, FS = 1.62;
    o += PS(torsoD(34, 56, 23, 114, 11), url(u("cloakF")), "#14201a", 0.5);
    o += strands(2, [14, 74], [52, 70], [12, 108], [58, 108], 12, 3, "#14201a", 0.4, 0.55, 2.5) + strands(4, [18, 72], [50, 70], [16, 100], [54, 100], 6, 2, "#d0e8d0", 0.3, 0.4, 2.5) + st("M12 72C11 86 10 98 9 110M56 72C57 86 58 98 59 110", "#0e1a14", 0.5, 0.5);
    o += PS("M24 57C29 62 39 62 44 57L40 70L34 80L28 70Z", "#f0e8d4", "#6a5a40", 0.35) + st("M30 70L34 78M38 70L34 78", "#8a7a58", 0.3, 0.6);
    o += G(head(u, "hf", { skin: skF, d: 0.2, brow: "#2a1810", bw: 0.65, mouth: "soft", eye: "#5a7ab0", neck: 2, lid: 0.1, rosy: 0.08, bt: -0.35 }), HT(FX, FY, FS));
    o += G(curls(5, "#34201a", "#9a7a62", 16), HT(FX, FY, FS));
    o += PS("M20 57L30 60.6L26 70L16 63Z", url(u("cloakF")), "#14201a", 0.4) + PS("M48 57L38 60.6L42 70L52 63Z", url(u("cloakF")), "#14201a", 0.4) + st("M21 59L28 62M47 59L40 62", "#d0e8d0", 0.3, 0.5);
    o += st("M25.6 58C27 66 32 72 34.4 73M43 58C41.6 66 37 72 34.6 73", "#e8c860", 0.4, 0.95) + `<circle cx="34.5" cy="74" r="6.2" fill="${url(u("ring"))}"/>` + `<circle cx="34.5" cy="74" r="1.8" fill="none" stroke="#ffd860" stroke-width="1"/>` + st("M33.4 73.2Q34.5 72.5 35.6 73", "#fff", 0.3, 0.9);
    o += PS("M45 66C49 62 55 65 55 69C51 72 47 71 45 66Z", "#b8d0b8", "#2a4a3a", 0.3) + st("M45.6 66.6L53.4 68.4", "#2a4a3a", 0.25);
    // grass tufts and flowers in front
    o += strands(13, [0, 104], [30, 104], [-3, 92], [32, 90], 24, 3, "#3a7a2c", 0.5, 0.9, 2) + strands(14, [70, 104], [100, 104], [68, 92], [103, 90], 24, 3, "#4a8a34", 0.5, 0.9, 2);
    for (const [x, y, c] of [[6, 94, "#fff"], [12, 98, "#ffe060"], [92, 94, "#fff"], [88, 98, "#ff9ab0"], [96, 100, "#ffe060"]]) o += C(x, y, 0.9, c) + C(x, y, 0.35, "#e0a030");
    o += embers(31, 22, "#fff4b0", 10, 80);
    return finish(o, { vig: 0.8 });
  },
  // MERRY and PIPPIN: two hobbits in borrowed armour of Rohan and Gondor, a pipe and a sword far too big
  "merry-pippin": () => {
    const u = ids("merry-pippin");
    const skM = ["#ffe4c4", "#e8b088", "#8a5042"], skP = ["#ffdcc0", "#e0a080", "#80443c"];
    let o = defs(
      lin(u("sky"), [[0, "#4a6aa8"], [0.5, "#e8a888"], [1, "#ffdc9a"]]),
      lin(u("field"), [[0, "#c8c85a"], [0.5, "#7a9a3a"], [1, "#2a5a24"]]),
      lin(u("mailM"), [[0, "#d8d8e0"], [0.5, "#7a7e90"], [1, "#2a2e3c"]], 0, 0, 1, 1),
      lin(u("cloak"), [[0, "#6a9a4a"], [1, "#24421e"]], 0, 0, 1, 1),
      lin(u("tab"), [[0, "#3a3a4c"], [0.5, "#1c1c28"], [1, "#0a0a12"]], 0, 0, 1, 1),
      lin(u("steel"), [[0, "#ffffff"], [0.4, "#c0c8d8"], [1, "#5a6278"]], 0, 0, 1, 0),
      lin(u("helmP"), [[0, "#ffffff"], [0.4, "#c8ccd8"], [1, "#5a6074"]], 0, 0, 1, 1),
      lin(u("helmM"), [[0, "#c8c4b8"], [0.5, "#7a7468"], [1, "#2a2820"]], 0, 0, 1, 1),
      rad(u("sun"), [[0, "#fff0b0", 0.95], [0.4, "#ffc870", 0.4], [1, "#ffc870", 0]]),
      `<pattern id="${u("ring")}" width="2" height="1.8" patternUnits="userSpaceOnUse"><path d="M0 0.9Q1 -0.2 2 0.9M0 1.8Q1 0.7 2 1.8" fill="none" stroke="#000" stroke-width=".25" opacity=".45"/></pattern>`,
    );
    o += `<rect width="100" height="110" fill="${url(u("sky"))}"/>` + `<circle cx="10" cy="46" r="52" fill="${url(u("sun"))}"/>` + clouds(6, 20, 5, "#fde0c8", 0.5, 1.3) + clouds(8, 34, 4, "#ffb890", 0.3, 1.5);
    // far white mountains and a pale city on a spur
    o += ridge(81, 52, 18, "#aab4d0", { rim: "#fff", bottom: 112 }) + `<path d="M62 52L66 40L70 52Z M68 52L72 36L77 52Z M74 52L77 42L80 52Z" fill="#e8e4f0" opacity=".85"/>` + mist(u("m0"), 48, 16, "#ffe0c0", 0.5);
    o += `<path d="M0 60C20 50 40 56 60 52C80 48 92 54 100 52L100 112L0 112Z" fill="${url(u("field"))}"/>`;
    o += strands(2, [0, 64], [100, 62], [-2, 56], [102, 54], 46, 2, "#e8e070", 0.3, 0.5, 2);
    // MERRY (left): Rohan cap-helm, mail, green cloak, pipe
    o += PS(torsoD(33, 57, 25, 114, 13, 10), url(u("cloak")), "#10240e", 0.5) + strands(3, [10, 72], [50, 66], [8, 108], [56, 108], 8, 3, "#10240e", 0.4, 0.5, 2);
    o += PS(torsoD(33, 59, 21, 114, 11, 9), url(u("mailM")), "#14161e", 0.5) + P(torsoD(33, 59, 21, 114, 11, 9), url(u("ring"))) + st("M13 76C14 90 14 100 14 112M53 76C52 90 52 100 53 112", "#14161e", 0.5, 0.5) + PS("M13 96C27 102 41 102 54 96L54.6 104C41 110 27 110 12.6 104Z", "#6a4a2a", "#241408", 0.4) + PS("M30.6 99.6H36.4V105.6H30.6Z", "#d8b050", "#5a4010", 0.3);
    const MX = 33, MY = 50, MS = 1.55, ST = `${at(MX, MY, MS)} scale(1.16 0.95)`;
    o += G(head(u, "hm", { skin: skM, d: 0.25, brow: "#8a6a38", bw: 0.5, eye: "#6a8a60", neck: 2, rosy: 0.2, lid: 0.12, mouth: "soft", bt: 0.2 }), ST);
    o += G(curls(11, "#b8904a", "#f0d090", 10, 5.8, 3.6), ST);
    o += PS("M19 61C26 67 40 67 47 61L50 65C41 73 25 73 16 65Z", "#9a9eae", "#1a1c26", 0.4) + st("M21 62.5C27 68 39 68 45 62.5", "#fff", 0.35, 0.7) + `<path d="M20 64C27 70 39 70 46 64" stroke="#000" stroke-width="2" opacity=".14" fill="none" stroke-dasharray=".4 .5"/>` + PS("M44 66C48 62 54 64 54 68C50 70 46 70 44 66Z", "#c8d8a8", "#2a4a1e", 0.3);
    o += G(
      PS("M-6 -2.8C-6.4 -8.8 -3 -11 0 -11.2C3 -11 6.4 -8.8 6 -2.8C3 -4.4 -3 -4.4 -6 -2.8Z", url(u("helmM")), "#14120c", 0.3) + PS("M-6.2 -2.6C-3 -4.4 3 -4.4 6.2 -2.6L6 -4.4C3 -6 -3 -6 -6 -4.4Z", "#9a948a", "#14120c", 0.25) + st("M-5 -4.6C-3 -5.6 3 -5.6 5 -4.6", "#fff", 0.3, 0.5) + [-4, -2, 0, 2, 4].map((x) => C(x, -4.2, 0.28, "#d8c070")).join("") + st("M-3.6 -9.6C-3.8 -8 -3.9 -6.6 -3.9 -6", "#fff", 0.35, 0.5) + PS("M-5.6 -2.4L-5.2 2.6L-3.8 2.4L-4.2 -2.6Z", "#7a7468", "#14120c", 0.25) + P("M0 -11.2C-1 -14 -2.6 -15 -4 -16C-2 -15 -0.6 -13.4 0.4 -11.2Z", "#e8d8a0") + P("M0 -11.2C1.6 -13.6 3 -14.4 5 -14.4C3.4 -13.6 2.4 -12.4 1.4 -11Z", "#c8b878") + strands(2, [-0.4, -11], [0.8, -11], [-4, -15], [5, -14], 8, 1, "#fff0b8", 0.2, 0.8, 0.3),
      ST,
    );
    // the pipe: bowl, stem and curls of smoke
    o += st("M38.6 58.2L44.6 61", "#4a2a14", 1, 1) + PS("M44 59.6C45.4 58.4 48 59 48.4 61C48.2 63 45.2 63.6 44 62.4Z", "#6a3a1c", "#241008", 0.3) + C(46.2, 59.4, 0.9, "#ff8a30") + C(46.2, 59.2, 0.4, "#ffe070");
    o += st("M46.4 57.4C44 53 49 51 47 47C45 43 50 42 49 38C48 36 50 33 51 32", "#fff", 1.1, 0.35) + st("M46.4 57.4C44 53 49 51 47 47C45 43 50 42 49 38", "#fff", 0.5, 0.5);
    o += limb([49, 63], [58, 72], [55, 86], 11, 9, url(u("mailM")), "#14161e", 0.45) + limb([55, 86], [54, 72], [46, 66.4], 9, 6, url(u("mailM")), "#14161e", 0.45) + st("M52 70C55 76 55 82 54 86", "#fff", 0.3, 0.4) + PS("M42.6 64.6L48.4 63.4L49.6 68.2L44 69.6Z", "#4a2c18", "#140a06", 0.3);
    o += G(hand(u, "fm", skM, -58, 0.9, 1.3), at(42.2, 63.6, 1));
    // PIPPIN (right): Gondor tabard with the white tree, winged helm too big
    o += PS(torsoD(76, 55, 20, 114, 11, 9), url(u("tab")), "#000", 0.5) + st("M57 74C58 90 58 100 58 112M95 74C94 90 94 100 94 112", "#44445a", 0.5, 0.6) + st("M60 70C60 80 60 90 60 100", "#6a6a84", 0.35, 0.4);
    o += st("M76 106V92M76 96L71 91M76 98L82 92M76 93L73 88M76 93L79 88", "#f4f0ff", 0.8, 0.95) + [[71, 90], [73, 87], [76, 86], [79, 87], [82, 91], [76, 90]].map(([x, y]) => C(x, y, 1.1, "#fff")).join("") + C(76, 83.6, 0.5, "#fff");
    const PX = 76, PY = 46, PSC = 1.5, ST2 = `${at(PX, PY, PSC)} scale(1.16 0.95)`;
    o += G(head(u, "hp", { skin: skP, d: -0.2, brow: "#4a2a18", bw: 0.5, mouth: "open", eye: "#5a8a6a", neck: 2, rosy: 0.12, lid: 0.1, gaze: 0.5 }), ST2);
    o += G(curls(12, "#4a2e1c", "#a07a54", 8, 6, 3.2), ST2);
    o += PS("M64 56C70 63 82 63 88 56L91 60C83 70 69 70 61 60Z", "#aab0c0", "#2a2e3c", 0.4) + P("M64 56C70 63 82 63 88 56L91 60C83 70 69 70 61 60Z", url(u("ring"))) + st("M66 58C71 64 81 64 86 58", "#fff", 0.35, 0.7);
    o += G(
      PS("M-6.8 -1.6C-7.4 -9.4 -3.4 -12.4 0 -12.8C3.4 -12.4 7.4 -9.4 6.8 -1.6C4 -2.8 -4 -2.8 -6.8 -1.6Z", url(u("helmP")), "#2a2e3c", 0.3) + st("M-5.4 -10C-5.8 -7 -5.8 -4.6 -5.6 -3", "#fff", 0.45, 0.7) + PS("M-0.8 -12.8L0.8 -12.8L1 -2.8L-1 -2.8Z", "#8a90a4", "#2a2e3c", 0.2) + PS("M6.6 -4C9.6 -6 11.6 -9 11.4 -13C9.4 -11.4 7.4 -10.6 5.6 -9.4Z", "#f4f4ff", "#2a2e3c", 0.3) + PS("M-6.6 -4C-9.6 -6 -11.6 -9 -11.4 -13C-9.4 -11.4 -7.4 -10.6 -5.6 -9.4Z", "#d0d4e4", "#2a2e3c", 0.3) + st("M7 -5.6C9.4 -7.4 10.6 -9.6 10.6 -11.6M-7 -5.6C-9.4 -7.4 -10.6 -9.6 -10.6 -11.6", "#8a90a4", 0.3, 0.7) + PS("M-6.6 -1.8L-6.2 2.8L-4.6 2.4L-5 -2.4Z", "#aab0c0", "#2a2e3c", 0.25) + PS("M6.6 -1.8L6.2 2.8L4.6 2.4L5 -2.4Z", "#8a90a4", "#2a2e3c", 0.25),
      ST2,
    );
    // the oversized sword, held in both hands at the right
    o += `<path d="M82.2 70L86 70L91.4 20L89.4 17Z" fill="${url(u("steel"))}" stroke="#1c2230" stroke-width=".4"/>` + st("M84 68L89.6 22", "#fff", 0.35, 0.9) + st("M85.2 64L90 26", "#6a7288", 0.25, 0.6);
    o += PS("M77 71.4C80 69.8 88 69.4 92 71.4L91.6 74.2C88 72.8 80 73 77.4 75Z", "#7a8094", "#1c2230", 0.4) + C(77.4, 73.2, 1, "#9aa0b4", 'stroke="#1c2230" stroke-width=".3"') + C(92, 72.6, 1, "#9aa0b4", 'stroke="#1c2230" stroke-width=".3"');
    o += PS("M82.6 74L86.6 74L87 90L83 90Z", "#4a2a18", "#1a0c06", 0.3) + st("M83 77L87 78M83 80L87 81M83 83L87 84", "#c8944a", 0.3, 0.7) + C(85, 91.4, 1.8, "#9aa0b4", 'stroke="#1c2230" stroke-width=".35"');
    o += limb([89, 58], [97, 68], [92, 84], 11, 9, url(u("tab")), "#000", 0.45) + limb([92, 84], [88, 82], [85.4, 80], 9, 7, url(u("tab")), "#000", 0.45) + st("M90 62C95 68 95 76 91 82", "#6a6a84", 0.35, 0.5) + PS("M82.6 77L89.2 77.6L88.6 83.6L82.2 83Z", "#aab0c0", "#2a2e3c", 0.3);
    o += G(fist(u, "fp1", skP, 90, 0.95), at(84.6, 78.6, 1)) + G(fist(u, "fp2", skP, 90, 0.9), at(84.8, 84.6, 1));
    // grass and flowers in front, a few seeds blowing
    o += strands(13, [0, 106], [46, 106], [-2, 94], [48, 92], 22, 3, "#4a7a26", 0.5, 0.9, 2.5) + strands(14, [54, 106], [100, 106], [52, 94], [103, 92], 22, 3, "#6a9a30", 0.5, 0.9, 2.5) + strands(15, [0, 108], [100, 108], [0, 98], [100, 98], 24, 2, "#e8e070", 0.35, 0.6, 3);
    for (const [x, y, c] of [[8, 96, "#fff"], [46, 100, "#ffe060"], [58, 97, "#fff"], [96, 98, "#ff9ab0"]]) o += C(x, y, 0.9, c) + C(x, y, 0.35, "#e0a030");
    o += embers(27, 22, "#fff4b0", 10, 80);
    return finish(o, { vig: 0.85 });
  },
  // EOWYN: a shieldmaiden of Rohan at dawn, hair and banner streaming in the wind
  eowyn: () => {
    const u = ids("eowyn");
    const sk = ["#fff0de", "#f0cba8", "#9a6a62"];
    let o = defs(
      lin(u("sky"), [[0, "#4a5a98"], [0.4, "#e89a88"], [0.75, "#ffd6a0"], [1, "#fff0c0"]]),
      lin(u("hill"), [[0, "#c8c864"], [0.5, "#7a9a40"], [1, "#2c5a2a"]]),
      lin(u("mail"), [[0, "#f6f0e8"], [0.4, "#9498a8"], [1, "#2e3244"]], 0, 0, 1, 1),
      lin(u("tun"), [[0, "#7ab05a"], [0.5, "#3e7a3c"], [1, "#16361e"]], 0, 0, 1, 1),
      lin(u("hair"), [[0, "#fff2a8"], [0.5, "#f0cc6a"], [1, "#a8782a"]], 0, 0, 1, 1),
      lin(u("cloak"), [[0, "#fff8e8"], [0.5, "#d8d0c0"], [1, "#7a7060"]], 0, 0, 1, 1),
      lin(u("blade"), [[0, "#ffffff"], [0.3, "#c8d0e0"], [0.6, "#7a869c"], [1, "#e8eef8"]], 0, 0, 1, 0),
      lin(u("wood"), [[0, "#b8844a"], [0.5, "#7a4a22"], [1, "#3a2210"]], 0, 0, 1, 1),
      lin(u("ban"), [[0, "#4a8a3a"], [1, "#1c4a24"]], 0, 0, 1, 1),
      rad(u("sun"), [[0, "#fff4c0", 1], [0.3, "#ffd890", 0.55], [1, "#ffd890", 0]]),
      `<pattern id="${u("ring")}" width="2" height="1.8" patternUnits="userSpaceOnUse"><path d="M0 0.9Q1 -0.2 2 0.9M0 1.8Q1 0.7 2 1.8" fill="none" stroke="#000" stroke-width=".25" opacity=".4"/></pattern>`,
    );
    const horse = (c) => `<path d="M-8 -1C-8.4 -4 -4 -4.8 0 -4.4C2 -4.3 3.2 -6 4.6 -8.6L5.2 -10.8L6.2 -9.8C8 -9.6 10 -8.4 11.6 -6.4L11.2 -5.4L8.6 -5.6C7.6 -4.4 6.6 -2.4 5.4 -0.8C5 0.4 4.4 1 3.6 1.6L5.2 5.8L3.8 6.2L1.8 2.6L-1 2.6L-3.4 6.6L-4.6 6.2L-3 1.8C-5 2.8 -6.6 3.2 -8 3.6L-10.4 5.8L-11 4.8L-8.6 1.8ZM-8 -1C-11 -3 -13 -1 -14 1C-12 0 -10 0 -8.4 1.4Z" fill="${c}"/>`;
    o += `<rect width="100" height="110" fill="${url(u("sky"))}"/>` + `<circle cx="22" cy="56" r="58" fill="${url(u("sun"))}"/>` + rays(22, 56, 14, "#fff0c0", 0.1, 140, 0.3) + clouds(4, 22, 5, "#ffd0c0", 0.45, 1.5) + clouds(9, 36, 4, "#ffa890", 0.3, 1.6);
    o += ridge(91, 52, 16, "#b0a8c8", { rim: "#fff4e0", bottom: 112 }) + mist(u("m0"), 48, 16, "#ffe4c0", 0.55);
    o += `<path d="M0 62C24 52 46 58 66 52C84 48 94 52 100 50L100 112L0 112Z" fill="${url(u("hill"))}"/>`;
    o += strands(2, [0, 66], [100, 62], [6, 56], [100, 52], 70, 2, "#fff0a0", 0.3, 0.45, 3) + st("M8 70Q30 66 56 72M40 80Q64 74 94 78", "#fff0a0", 0.3, 0.4);
    // banner on a pole
    o += `<path d="M10 112V13" stroke="#5a3a1e" stroke-width="1.2" stroke-linecap="round"/>` + C(10, 12.6, 1.3, "#d8b050") + `<path d="M11 17C20 13 28 21 38 17C36 24 40 30 38 37C28 41 20 33 11 38Z" fill="${url(u("ban"))}" stroke="#10301a" stroke-width=".4"/>` + G(horse("#f4f0dc"), at(24.5, 28.6, 0.8, -4)) + st("M12 20C20 16 28 24 36 20", "#9ad07a", 0.35, 0.5);
    // cloak billowing to the right
    o += PS("M58 62C74 56 92 60 99 72C100 86 98 100 100 112L50 112C58 100 60 80 56 66Z", url(u("cloak")), "#4a4030", 0.5) + strands(3, [62, 66], [94, 70], [58, 108], [98, 108], 10, 5, "#4a4030", 0.4, 0.5, 3) + strands(5, [60, 64], [90, 66], [58, 100], [96, 100], 6, 4, "#ffffff", 0.3, 0.6, 3) + P("M99 72C100 86 98 100 100 112L94 112C94 98 96 84 94 70Z", "#2c5a2c", 'opacity=".55"');
    // hair behind (blown to the right)
    const HX = 46, HY = 41, HS = 1.6;
    o += G(PS("M-4.8 -4C-6 -11 4 -13 9 -10C15 -7 20 -3 25 3C21 3.4 18 4 15 7C18.6 8.4 21 10 23 13C17 12.6 12 11.6 8.6 9.6C6.6 4 4.6 0 3.4 0Z", url(u("hair")), "#8a6020", 0.3) + strands(6, [-1, -10], [5, -9], [20, 2], [22, 12], 22, 3, "#a8782a", 0.25, 0.6, 2.5) + strands(7, [0, -10], [6, -9], [19, 3], [24, 12], 12, 3, "#fffad0", 0.25, 0.75, 2.5), at(HX, HY, HS));
    // body: green tunic and mail
    o += PS(torsoD(49, 52, 26, 114, 12, 10), url(u("mail")), "#14161e", 0.5) + P(torsoD(49, 52, 26, 114, 12, 10), url(u("ring")));
    o += PS("M30 96C42 102 58 102 73 96L74 112L26 112Z", url(u("tun")), "#0e2a14", 0.4) + st("M33 104C44 108 58 108 70 104", "#e8d078", 0.5, 0.8) + PS("M28 94C42 100 58 100 73 94L73.4 98C58 104 42 104 28 98Z", "#6a4a2a", "#241408", 0.4) + PS("M46 96L53 96.6L52.8 101L45.8 100.4Z", "#d8b050", "#5a4010", 0.3);
    o += G(head(u, "h", { skin: sk, d: -0.2, brow: "#9a7a3a", bw: 0.6, mouth: "calm", eye: "#5a7a98", neck: 3, lid: 0.2, rosy: 0.1, bt: 0.5, lash: 1, lips: "#b8505a" }), at(HX, HY, HS));
    o += G(PS("M-4.9 -2.4C-5.6 -8.6 -1 -10 1.2 -9.8C3.6 -9.8 6 -8.6 5 -2.4C4.4 -5 2.6 -6.6 0.4 -7C-2 -6.6 -4.2 -5 -4.9 -2.4Z", url(u("hair")), "#8a6020", 0.25) + strands(8, [-4.6, -3.4], [4.6, -3.4], [-1, -7], [6, -3], 9, 1, "#fffad0", 0.2, 0.75, 0.4) + PS("M4.6 -3.4C8 -3 12 -1 16 4C12 3 9 3.4 6 5C6.2 2 5.6 -1 4.6 -3.4Z", url(u("hair")), "#8a6020", 0.25) + strands(9, [4.6, -2], [5.4, 3], [14, 3.6], [8, 4.6], 5, 1, "#fffad0", 0.2, 0.7, 0.3), at(HX, HY, HS));
    o += PS("M38 52.5C44 59 56 59 62 52.5L66 57C58 68 42 68 34 57Z", "#4a8a44", "#0e2a14", 0.4) + st("M40 55C46 62 54 62 60 55", "#e8d078", 0.5, 0.9) + st("M36 58.4C44 66 56 66 64 58.4", "#0e2a14", 0.3, 0.5);
    // sword arm: mail sleeve and bracer, fist on the grip, blade to the upper right
    o += PS("M60 62C68 62 74 68 76 78C72 82 66 80 63 76Z", url(u("mail")), "#14161e", 0.4) + P("M60 62C68 62 74 68 76 78C72 82 66 80 63 76Z", url(u("ring")));
    o += G(
      `<path d="M-1.8 0L1.8 0L1.5 -44L0 -50L-1.5 -44Z" fill="${url(u("blade"))}" stroke="#1c2230" stroke-width=".4"/>` + st("M-0.3 -2L0 -46", "#fff", 0.3, 0.9) + st("M0.8 -4L0.7 -40", "#6a7288", 0.25, 0.6) +
        PS("M-7 1.4C-4 -0.6 4 -0.6 7 1.4L6.6 3.4C4 2 -4 2 -6.6 3.4Z", "#caa24a", "#5a4010", 0.35) + st("M-6 1.6C-3 0.2 3 0.2 6 1.6", "#fff6c0", 0.3, 0.8) +
        PS("M-1.3 3.2L1.3 3.2L1.4 10L-1.4 10Z", "#4a2a18", "#1a0c06", 0.3) + st("M-1.3 5L1.3 5.6M-1.3 7L1.3 7.6", "#c8944a", 0.25, 0.7) + C(0, 11.2, 1.5, "#caa24a", 'stroke="#5a4010" stroke-width=".3"'),
      at(70.5, 70, 1, 22),
    );
    o += G(fist(u, "fs", sk, 22, 1.0), at(69.5, 75, 1));
    o += PS("M64 70L72 73L70.6 78L63 75Z", "#6a4a2a", "#241408", 0.3) + st("M64.4 71.6L71.6 74.4", "#e0b070", 0.3, 0.7);
    // round shield on the other arm, lower left
    o += `<circle cx="24" cy="86" r="19" fill="${url(u("wood"))}" stroke="#241408" stroke-width=".6"/><circle cx="24" cy="86" r="16.6" fill="${url(u("ban"))}"/><circle cx="24" cy="86" r="16.6" fill="none" stroke="#d8c070" stroke-width="1"/><circle cx="24" cy="86" r="12" fill="none" stroke="#d8c070" stroke-width=".4" opacity=".7"/>`;
    o += G(horse("#f4f0dc"), at(24.4, 87, 1.0, 0)) + `<circle cx="24" cy="86" r="3" fill="#caa24a" stroke="#5a4010" stroke-width=".4"/>` + st("M10 76C14 68 24 66 32 70", "#fff", 0.5, 0.55);
    for (let i = 0; i < 12; i++) o += C(24 + 17.8 * Math.cos(i * Math.PI / 6), 86 + 17.8 * Math.sin(i * Math.PI / 6), 0.45, "#d8b050");
    o += embers(17, 20, "#fff4b8", 10, 90);
    return finish(o, { vig: 0.9 });
  },
  // DWARVES: three of the Lonely Mountain at the forge, hammer, axe and pick
  dwarves: () => {
    const u = ids("dwarves");
    let o = defs(
      lin(u("bg"), [[0, "#0a0608"], [0.4, "#4a2010"], [1, "#8a3a12"]]),
      rad(u("fur"), [[0, "#fff0a0", 1], [0.2, "#ffb040", 0.9], [0.55, "#e0481a", 0.45], [1, "#e0481a", 0]]),
      lin(u("stone"), [[0, "#242028"], [0.5, "#3a3238"], [1, "#16121a"]], 0, 0, 1, 0),
      lin(u("haft"), [[0, "#b8844a"], [0.5, "#6a3e1e"], [1, "#2a160a"]], 0, 0, 1, 0),
      lin(u("iron"), [[0, "#f2ece0"], [0.35, "#9a9aa8"], [1, "#2a2c3a"]], 0, 0, 1, 1),
    );
    o += `<rect width="100" height="110" fill="${url(u("bg"))}"/>`;
    // forge hall: massive pillars, a furnace mouth glowing behind the group, chains
    o += R(0, 0, 14, 110, url(u("stone"))) + R(86, 0, 14, 110, url(u("stone"))) + st("M3 0V108M91 0V108", "#7a6a5a", 0.4, 0.3);
    o += `<path d="M28 100V60C28 40 38 30 50 30C62 30 72 40 72 60V100Z" fill="#12080a"/>`;
    o += `<circle cx="50" cy="58" r="46" fill="${url(u("fur"))}" opacity=".9"/>` + `<path d="M34 100V64C34 48 41 40 50 40C59 40 66 48 66 64V100Z" fill="${url(u("fur"))}" opacity=".95"/>`;
    o += st("M20 0C22 10 20 20 22 30M78 0C76 10 78 20 76 30", "#4a4448", 0.8, 0.7) + [8, 16, 24].map((y) => `<ellipse cx="${y % 16 ? 22 : 21}" cy="${y}" rx="1.4" ry="2.2" fill="none" stroke="#5a5458" stroke-width=".6"/>`).join("");
    o += mist(u("m1"), 50, 40, "#ff8a3a", 0.18);
    // tools behind the group: warhammer (centre), axe (left), pick (right)
    o += `<path d="M62 100V28" stroke="${url(u("haft"))}" stroke-width="2.4"/>` + PS("M52 16L72 16L74 22L72 28L52 28L50 22Z", url(u("iron")), "#0a0a10", 0.45) + st("M53 18H71", "#fff", 0.4, 0.8) + R(60.4, 28, 3.2, 3, "#5a5a6a");
    o += PS("M71 12L76 12L76 28L71 28Z", "#3a3a48", "#0a0a10", 0.3);
    // dwarves: the old grey-beard (hood, centre), the black-beard (iron helm, left), the red-beard (red hood, right)
    o += dwarf(u, "c", { x: 50, y: 40, s: 1.15, skin: ["#f8d8c0", "#d9a088", "#74403c"], beard: ["#ffffff", "#c8ccd4", "#6a7080"], style: "long", gear: "hood", gc: ["#6a8ac8", "#2c3e7a", "#0e1636"], tunic: ["#6a7a98", "#2e3a58", "#10162a"], eye: "#4a7ab0", rosy: 0.08, seed: 3, d: 0.1 });
    o += dwarf(u, "l", { x: 24, y: 55, s: 1.5, skin: ["#f0c8a0", "#c88a62", "#6a3a30"], beard: ["#5a5260", "#241e28", "#08060c"], style: "forked", gear: "helm", gc: ["#fff0d0", "#8a8a98", "#1c1e2a"], tunic: ["#8a5a38", "#4a2c1a", "#1a0e08"], eye: "#3a3028", rosy: 0.15, seed: 9, d: 0.3 });
    o += dwarf(u, "r", { x: 77, y: 54, s: 1.5, skin: ["#ffd0b0", "#e0906a", "#8a3a34"], beard: ["#ffd070", "#c86a1a", "#5a1e0c"], style: "braided", gear: "hood", gc: ["#d86a3a", "#8a2c1a", "#3a0e0a"], tunic: ["#7a8a6a", "#3e4a34", "#141c10"], eye: "#4a6a4a", rosy: 0.25, seed: 17, d: -0.3, mouth: "smile" });
    // axe on the left, pick on the right, gripped in gauntlets
    o += `<path d="M5.4 104V30" stroke="${url(u("haft"))}" stroke-width="2.2"/>` + PS("M5.4 22C12 18 20 20 23 28C20 34 12 36 5.4 34Z", url(u("iron")), "#0a0a10", 0.4) + st("M7.4 24C12 21 18 22 21 28", "#fff", 0.4, 0.9) + P("M5.4 22L1.4 27L5.4 32Z", "#6a6a7a", 'stroke="#0a0a10" stroke-width=".3"');
    o += `<path d="M95.6 104V30" stroke="${url(u("haft"))}" stroke-width="2.2"/>` + PS("M82 26C88 22 94 24 95.6 28C97 24 103 22 108 26C104 26 99 28 98 32L93 32C92 29 88 27 82 26Z", url(u("iron")), "#0a0a10", 0.4) + st("M84 26.4C88 24 92 25 94.6 28", "#fff", 0.4, 0.9);
    // sparks and forge-glow dust
    o += embers(51, 16, "#ffc860", 8, 100) + embers(52, 8, "#fff0b0", 20, 90);
    return finish(o, { vig: 1 });
  },
  // TREEBEARD: the oldest Ent, bark face, mossy beard of twigs, in the green gloom of Fangorn
  treebeard: () => {
    const u = ids("treebeard");
    let o = defs(
      lin(u("bg"), [[0, "#1c3a22"], [0.5, "#17301c"], [1, "#0a160c"]]),
      lin(u("bark"), [[0, "#b0a272"], [0.35, "#7a6a46"], [0.7, "#463822"], [1, "#1c140a"]], 0, 0, 1, 0.3),
      lin(u("bark2"), [[0, "#8a7a50"], [1, "#2a2010"]], 0, 0, 1, 1),
      lin(u("moss"), [[0, "#a8d060"], [0.5, "#5a9a34"], [1, "#2a5a24"]], 0, 0, 0.6, 1),
      lin(u("beard"), [[0, "#98b868"], [0.4, "#587a38"], [1, "#2a3a1a"]], 0, 0, 0.6, 1),
      rad(u("light"), [[0, "#fff4a0", 0.8], [0.4, "#e8e070", 0.3], [1, "#e8e070", 0]]),
      rad(u("eye"), [[0, "#fff0a0"], [0.35, "#e8a020"], [0.8, "#7a4a10"], [1, "#2a1408"]]),
    );
    o += `<rect width="100" height="110" fill="${url(u("bg"))}"/>` + `<circle cx="22" cy="0" r="62" fill="${url(u("light"))}"/>` + rays(22, -4, 8, "#fff4b0", 0.1, 150, 0.3);
    // far trees in mist
    for (const [x, w, a] of [[8, 7, 0.6], [92, 8, 0.6], [30, 4, 0.35], [72, 4, 0.35]]) o += `<path d="M${x - w} 112C${x - w * 0.5} 70 ${x - w * 0.4} 30 ${x - w * 0.3} 0L${x + w * 0.3} 0C${x + w * 0.4} 30 ${x + w * 0.5} 70 ${x + w} 112Z" fill="${url(u("bark2"))}" opacity="${a}"/>`;
    o += mist(u("m1"), 20, 44, "#b8d890", 0.28);
    // crown of branches with leaves
    const tips = [], branches = [];
    const crown = [[40, 22, -2.1, 17], [48, 18, -1.6, 18], [58, 20, -1.2, 17], [34, 30, -2.7, 16], [68, 30, -0.4, 15]];
    crown.forEach(([x, y, a, l], i) => {
      const tt = twigTree(20 + i, x, y, a, l, 3, "#5a4428", 2.4);
      branches.push(tt.svg);
      tips.push(...tt.tips);
    });
    o += branches.join("");
    o += leafCloud(5, tips, 4, 4.4, ["#2f6a2a", "#4a8a34", "#7ab048", "#b8d868", "#e8f08a"]);
    // arms: branches reaching out, twig fingers
    o += limb([36, 62], [10, 80], [4, 46], 13, 3.4, url(u("bark")));
    o += limb([64, 62], [90, 80], [96, 46], 13, 3.4, url(u("bark")));
    const fl = twigTree(41, 4, 46, -2.3, 9, 2, "#5a4428", 2.2), fr = twigTree(43, 96, 46, -0.85, 9, 2, "#5a4428", 2.2);
    o += fl.svg + fr.svg + leafCloud(8, fl.tips, 3, 2.8, ["#4a8a34", "#7ab048", "#b8d868"]) + leafCloud(9, fr.tips, 3, 2.8, ["#4a8a34", "#7ab048", "#b8d868"]);
    // shoulders and trunk
    o += PS("M24 112C28 92 29 72 32 54L70 54C72 72 72 92 78 112Z", url(u("bark")), "#140e06", 0.5);
    o += P("M28 56C32 50 41 52 42 60C38 66 28 64 28 56Z", url(u("moss"))) + P("M72 56C68 50 59 52 58 60C62 66 72 64 72 56Z", url(u("moss"))) + strands(6, [30, 58], [42, 58], [30, 66], [42, 66], 6, 1, "#a8d060", 0.25, 0.7, 0.5) + strands(7, [58, 58], [70, 58], [58, 66], [70, 66], 6, 1, "#a8d060", 0.25, 0.7, 0.5);
    // head: a great trunk with a face
    o += PS("M30 24C30 12 70 12 70 24C73 38 72 52 68 62C63 70 37 70 32 62C28 52 27 38 30 24Z", url(u("bark")), "#140e06", 0.55);
    // bark ridges and lit left side
    const rb = rng(3);
    let ridge = "", hi = "";
    for (let i = 0; i < 22; i++) {
      const x = 31 + i * 1.8 + rb() * 0.8, y0 = 16 + rb() * 6, y1 = 56 + rb() * 10;
      ridge += `M${f(x)} ${f(y0)}C${f(x + rb() * 2 - 1)} ${f(y0 + 14)} ${f(x + rb() * 2 - 1)} ${f(y1 - 12)} ${f(x + rb() * 2 - 1)} ${f(y1)}`;
      if (i < 9) hi += `M${f(x - 0.5)} ${f(y0 + 2)}C${f(x - 1)} ${f(y0 + 14)} ${f(x - 1)} ${f(y1 - 14)} ${f(x - 0.6)} ${f(y1 - 4)}`;
    }
    o += st(ridge, "#1a120a", 0.45, 0.55) + st(hi, "#e8dca0", 0.4, 0.4);
    // moss on the crown and brow
    o += P("M31 24C32 14 68 14 69 24C62 20 56 24 50 22C44 24 38 20 31 24Z", url(u("moss"))) + P("M66 30C70 28 72 34 70 40C68 36 66 34 66 30Z", url(u("moss")), 'opacity=".9"');
    // brow ridge, deep eyes with amber light, a great nose
    o += PS("M31.5 36C38 29 46 30 50 35C54 30 62 29 68.5 36C66.5 41 60 38 55 41C52 43 48 43 45 41C40 38 33.5 41 31.5 36Z", "#4a3a22", "#140e06", 0.45) + st("M33 35C39 31 46 32 49 36M67 35C61 31 54 32 51 36", "#d8c88a", 0.45, 0.6);
    for (const [ex, sx] of [[41.4, -1], [58.6, 1]]) {
      o += E(ex, 42, 5, 3.3, "#0c0804", 'opacity=".85"') + `<ellipse cx="${ex}" cy="42" rx="3.1" ry="2.6" fill="${url(u("eye"))}"/>` + E(ex, 42, 0.75, 1.9, "#1a0c04") + C(ex - 0.9, 41, 0.6, "#fff") + `<path d="M${ex - 3.6} 41.6C${ex - 1.6} 39 ${ex + 1.6} 39 ${ex + 3.6} 41.6" fill="none" stroke="#2a1c0c" stroke-width="1.1"/>` + st(`M${ex - 3.4} 44.2Q${ex} 45.6 ${ex + 3.4} 44.2`, "#2a1c0c", 0.45, 0.7) + st(`M${ex + sx * 3.8} 40.6L${ex + sx * 5.6} 39.2`, "#2a1c0c", 0.4, 0.6);
    }
    o += `<path d="M46.4 40C45 47 44 52 46.6 56C48.6 57.4 51.4 57.4 53.4 56C56 52 55 47 53.6 40Z" fill="${url(u("bark2"))}" stroke="#140e06" stroke-width=".4"/>` + st("M48 42C47.4 48 47.6 52 48.6 55", "#e8dca0", 0.4, 0.5) + E(48.4, 56, 0.9, 0.55, "#1a0c06") + E(51.6, 56, 0.9, 0.55, "#1a0c06") + st("M52.6 43C53.4 48 53.2 52 52.4 55", "#140e06", 0.4, 0.5);
    // knots, a sprouting twig and lids
    o += `<ellipse cx="36.4" cy="50" rx="1.8" ry="3" fill="none" stroke="#140e06" stroke-width=".5" opacity=".7"/><ellipse cx="36.4" cy="50" rx="0.7" ry="1.4" fill="#140e06" opacity=".6"/><ellipse cx="64" cy="31" rx="1.4" ry="2" fill="none" stroke="#140e06" stroke-width=".4" opacity=".6"/>`;
    for (const [ex, sx] of [[41.4, -1], [58.6, 1]]) o += P(`M${ex - 4.4} 41.4C${ex - 2} 37.8 ${ex + 2} 37.8 ${ex + 4.4} 41.4C${ex + 2} 40.2 ${ex - 2} 40.2 ${ex - 4.4} 41.4Z`, "#5a4628", 'stroke="#140e06" stroke-width=".35"');
    // beard and moustache of moss and twigs
    o += P("M33 56C27 68 28 88 36 102C40 96 45 102 50 106C55 102 60 96 64 102C72 88 73 68 67 56C60 62 40 62 33 56Z", url(u("beard")), 'stroke="#1a2a10" stroke-width=".5"');
    o += strands(2, [33, 58], [67, 58], [32, 96], [68, 96], 36, 3, "#d8f090", 0.3, 0.55, 3) + strands(3, [34, 60], [66, 60], [38, 104], [62, 104], 30, 3, "#1a2a10", 0.4, 0.6, 3) + strands(4, [36, 62], [64, 62], [40, 100], [60, 100], 16, 2, "#6a4a22", 0.5, 0.8, 2);
    o += PS("M50 56C44 54 38 55 34 59C38 63 44 62 50 60C56 62 62 63 66 59C62 55 56 54 50 56Z", url(u("beard")), "#1a2a10", 0.4) + st("M50 61C46 64 42 65 38 64M50 61C54 64 58 65 62 64", "#140e06", 0.4, 0.6);
    // hanging leaves / twigs in the beard
    const bt = [];
    for (const [x, y] of [[38, 90], [46, 100], [56, 98], [62, 90], [33, 78], [67, 78]]) bt.push([x, y, 1.57 + (x - 50) * 0.01]);
    o += st("M38 80L38 90M46 90L46 100M56 88L56 98M62 80L62 90M33 70L33 78M67 70L67 78", "#3a2a14", 0.6, 0.9) + leafCloud(11, bt, 3, 3, ["#4a8a34", "#7ab048", "#b8d868"]);
    // moss and ferns at the foot, light motes
    o += strands(15, [0, 108], [100, 108], [-2, 94], [102, 92], 50, 3, "#3a7a2c", 0.5, 0.8, 3) + strands(16, [0, 110], [100, 110], [0, 100], [100, 100], 36, 2, "#a8d060", 0.35, 0.6, 3);
    o += embers(19, 26, "#fff4a0", 6, 90);
    return finish(o, { vig: 1 });
  },
  // QUICKBEAM: the swift young Ent, slender and rowan-like, a smooth silvery-red bark body, berries and bright leaves, light dancing
  quickbeam: () => {
    const u = ids("quickbeam");
    const bk = ["#e2cdb8", "#b08c76", "#5a3c30"];
    let o = defs(
      lin(u("bg"), [[0, "#86c8ec"], [0.4, "#dff0b8"], [1, "#8ac060"]]),
      lin(u("bark"), [[0, "#e4d4c0"], [0.3, "#b09882"], [0.65, "#7a5a48"], [1, "#32241c"]], 0, 0, 1, 0.4),
      lin(u("arm"), [[0, "#d8c4ae"], [0.5, "#9a7a64"], [1, "#4a342a"]], 0, 0, 0, 1),
      rad(u("sun"), [[0, "#fffbd0", 1], [0.35, "#fff0a0", 0.5], [1, "#fff0a0", 0]]),
    );
    o += `<rect width="100" height="110" fill="${url(u("bg"))}"/>` + `<circle cx="82" cy="6" r="62" fill="${url(u("sun"))}"/>` + rays(82, 2, 9, "#fffbd0", 0.16, 140, 0.3) + clouds(3, 14, 4, "#ffffff", 0.5, 1.2);
    // meadow slopes and slim birches at the edge of the wood
    o += `<path d="M0 66C20 56 44 62 64 56C80 52 92 56 100 54L100 112L0 112Z" fill="#9ac860"/>` + `<path d="M0 78C26 68 52 76 76 68C88 64 96 68 100 66L100 112L0 112Z" fill="#6aa844"/>`;
    for (const [x, h] of [[8, 50], [92, 44], [22, 40], [78, 38]]) o += `<path d="M${x} 66V${66 - h}" stroke="#f4f0e8" stroke-width="1.2" opacity=".6"/>` + leafCloud(x, [[x, 66 - h, -1.57], [x - 3, 66 - h + 6, -2.4], [x + 3, 66 - h + 6, -0.7]], 4, 3, ["#7ab84a", "#a8d860", "#d8f090"]);
    o += mist(u("m1"), 56, 20, "#fffbe0", 0.35);
    // long branch-arms growing from the shoulders, sweeping out and up into twiggy fingers
    const arm = (sx) => {
      const S = [48 + sx * 13, 62], H = [48 + sx * 35, 22 + (sx < 0 ? 3 : 0)];
      const t = limb(S, [48 + sx * 33, 54], H, 7.5, 2, url(u("arm")), "#2a1a14", 0.4) + st(`M${S[0] + sx * 1} ${S[1] - 2}C${S[0] + sx * 14} ${S[1] - 8} ${H[0] + sx * 2} ${H[1] + 14} ${H[0]} ${H[1] + 3}`, "#f0e4d4", 0.45, 0.35);
      const tw = twigTree(60 + sx, H[0], H[1], sx < 0 ? -2.0 : -1.14, 7, 2, "#8a6a58", 1.8), tw2 = twigTree(66 + sx, H[0] - sx * 0.5, H[1] + 10, sx < 0 ? -2.9 : -0.24, 5, 1, "#8a6a58", 1.5), tw3 = twigTree(72 + sx, H[0] + sx * 3, H[1] + 22, sx < 0 ? -2.6 : -0.54, 4.5, 1, "#8a6a58", 1.4);
      return t + tw.svg + tw2.svg + tw3.svg + leafCloud(7 + sx, [...tw.tips, ...tw2.tips, ...tw3.tips], 2, 4.2, ["#4aa23a", "#8ad04a", "#c8f070"]) + P(`M${S[0] + sx * 2} ${S[1] - 2}C${S[0] + sx * 8} ${S[1] - 5} ${S[0] + sx * 12} ${S[1]} ${S[0] + sx * 9} ${S[1] + 4}C${S[0] + sx * 5} ${S[1] + 6} ${S[0]} ${S[1] + 2} ${S[0] + sx * 2} ${S[1] - 2}Z`, "#6aa83a", 'opacity=".9"');
    };
    o += arm(-1) + arm(1);
    // a tapering torso of silvery-brown bark: vertical grain, lenticels, mossy shoulders, a mantle of leaves and berries
    o += PS("M42 49C39 51 32 53 31 59C32 70 40 80 41 92C41 100 39 108 37 114L59 114C57 108 55 100 55 92C56 80 64 70 65 59C64 53 57 51 54 49Z", url(u("bark")), "#2a1a14", 0.5);
    o += strands(81, [36, 58], [60, 58], [40, 112], [56, 112], 16, 3, "#2a1a14", 0.3, 0.5, 2) + strands(82, [36, 60], [50, 60], [41, 108], [48, 108], 7, 2, "#f0e4d4", 0.35, 0.45, 1.5) + st("M37 66C38 80 42 90 41 108", "#fff", 0.6, 0.3);
    const rr = rng(77);
    let lent = "";
    for (let i = 0; i < 24; i++) {
      const y = 70 + rr() * 40, x = 40 + rr() * 17;
      lent += `M${f1(x)} ${f1(y)}h${f1(0.8 + rr() * 1.2)}`;
    }
    o += st(lent, "#2a1a14", 0.35, 0.55);
    o += P("M31 58C33 53 40 52 44 55C42 60 34 62 31 58Z", "#5a9a34") + P("M65 58C63 53 56 52 52 55C54 60 62 62 65 58Z", "#4a8a2c") + strands(8, [32, 55], [44, 55], [33, 60], [43, 60], 5, 1, "#b8e070", 0.25, 0.7, 0.5) + strands(9, [52, 55], [64, 55], [53, 60], [63, 60], 5, 1, "#b8e070", 0.25, 0.7, 0.5);
    const mant = [], mant2 = [];
    for (let i = 0; i < 12; i++) {
      const t = i / 11, x = 33 + t * 30, y = 57 + Math.sin(t * Math.PI) * 11;
      mant.push([x, y - 1, 1.2 + (t - 0.5) * 1.2, 5.4 + (i % 3)]);
      mant2.push([x + 0.8, y + 0.4, 1.5 + (t - 0.5) * 1.2, 4.4]);
    }
    o += leafSet(mant, "#3a9a3a", 1, "#1a5a1a") + leafSet(mant2, "#8ad04a") + leafSet(mant.filter((_, i) => i % 2).map(([x, y, a, l]) => [x, y + 2, a, l * 0.6]), "#d8f58a");
    let mb = "";
    const dt = (x, y, r) => `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0`;
    for (const [x, y] of [[38, 66], [43, 69], [48, 70], [54, 69], [59, 66], [46, 72], [51, 72]]) mb += dt(x, y, 1) + dt(x + 1.6, y + 1.2, 0.85);
    o += `<path d="${mb}" fill="#e8281a" stroke="#7a0a0a" stroke-width=".15"/>`;
    // the head: a bark face with a lively smile, leaf eyebrows, pointed ears
    const HX = 48, HY = 39, HS = 1.4, HT = `${at(HX, HY, HS)} scale(0.94 1.06)`;
    o += G(head(u, "h", { skin: bk, d: -0.1, brow: "#5a3a22", bw: 0.8, mouth: "smile", eye: "#4ac040", neck: 3, lid: 0.1, rosy: 0.12, bt: -0.15, lips: "#a85a50" }), HT);
    // bark grain over the face, a leaf beard, mossy temples
    o += G(st("M-4 -5C-4.6 0 -4.4 3 -3.6 5.2M3.6 -5.4C4.4 -1 4.4 3 3.2 5.4M-1 -6.4C-1.4 -5 -1.4 -4.4 -1.2 -3.8M1.4 -6.4C1.6 -5.2 1.4 -4.4 1.2 -3.8", "#6a4036", 0.2, 0.4) + st("M-3.4 -4.2h0.8M2.4 -4.6h0.8M-3.8 1h0.9M3.2 0.2h0.9M-2.6 5h0.8", "#6a4036", 0.3, 0.6), HT);
    const bl = [], tl = [];
    for (let i = 0; i < 7; i++) bl.push([-2.6 + i * 0.9, 5.6, 1.57 + (i - 3) * 0.22, 4.2 + (i % 3) * 0.8]);
    for (let i = 0; i < 6; i++) tl.push([(i % 2 ? 1 : -1) * 4.2, -1 + i * 0.5, i % 2 ? -0.5 : -2.6, 3]);
    o += G(leafSet(bl, "#3a9a3a", 1, "#1a5a1a") + leafSet(bl.map(([x, y, a, l]) => [x + 0.5, y + 0.4, a + 0.1, l * 0.75]), "#8ad04a") + leafSet(tl, "#6ac048"), HT);
    // pointed leaf-ears
    o += G(PS("M4.4 -1.6C6 -3.6 7.6 -6 8.6 -8C8.6 -5 7.6 -1 5.4 2Z", "#8ad04a", "#2a6a1a", 0.25) + PS("M-4.4 -1.6C-6 -3.6 -7.6 -6 -8.6 -8C-8.6 -5 -7.6 -1 -5.4 2Z", "#8ad04a", "#2a6a1a", 0.25), HT);
    // the crown: rowan branches with leaves and bright berries
    const crown = [[44, 27, -2.2, 14], [48, 23, -1.65, 15], [52, 27, -1.1, 14], [41, 31, -2.8, 12], [56, 31, -0.5, 12]];
    const tips = [], br = [];
    crown.forEach(([x, y, a, l], i) => {
      const tt = twigTree(70 + i, x, y, a, l, 3, "#a8786a", 1.8);
      br.push(tt.svg);
      tips.push(...tt.tips);
    });
    o += br.join("") + leafCloud(14, tips, 2, 5.6, ["#3a9a3a", "#6ac048", "#a8e060", "#d8f58a"]);
    const rb = rng(31);
    let b1 = "", b2 = "";
    const dot = (x, y, r) => `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0`;
    for (const [x, y] of tips.filter((_, i) => i % 2 === 0)) for (let k = 0; k < 3; k++) {
      const d2 = dot(x + (rb() - 0.5) * 3.4, y + (rb() - 0.5) * 3.4 + 1, 0.85 + rb() * 0.3);
      if (rb() > 0.3) b1 += d2; else b2 += d2;
    }
    o += `<path d="${b1}" fill="#e8281a" stroke="#7a0a0a" stroke-width=".15"/><path d="${b2}" fill="#ff6a2a" stroke="#7a0a0a" stroke-width=".15"/>`;
    // leaves in the wind, light motes, grass
    const rl = rng(41), drift = [];
    for (let i = 0; i < 10; i++) drift.push([6 + rl() * 88, 10 + rl() * 80, rl() * 6.28, 1.6 + rl() * 1.6]);
    o += leafSet(drift, "#8ad04a", 0.8) + leafSet(drift.filter((_, i) => i % 3 === 0).map(([x, y, a, l]) => [x + 2, y + 1, a, l]), "#e8281a", 0.7);
    o += strands(19, [0, 108], [100, 108], [-2, 94], [102, 92], 40, 3, "#4a9a30", 0.5, 0.8, 3) + strands(20, [0, 110], [100, 110], [0, 100], [100, 100], 30, 2, "#c8f070", 0.35, 0.6, 3);
    o += embers(23, 30, "#ffffff", 5, 90);
    return finish(o, { vig: 0.7 });
  },
};

// every scene shares round caps and joins (set once on a group instead of on each stroke)
for (const k of Object.keys(SCENES)) {
  const fn = SCENES[k];
  SCENES[k] = () => `<g stroke-linecap="round" stroke-linejoin="round">${fn()}</g>`;
}
