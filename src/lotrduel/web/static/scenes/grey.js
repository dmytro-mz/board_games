// Paintings: grey ("Skill" cards). Each entry is `"<card id>": () => svgFragment` on a 100 x 110 canvas (see ./kit.js).
import * as K from "./kit.js";

const { rng, f, ids, lin, rad, defs, P, PS, C, E, R, L, G, at, finish, glow, mist, rays, embers, flame } = K;

export const SCENES = {};

// ---- private helpers ---------------------------------------------------------------------------------------
const stroke = (d, c, w = 0.4, o = 1, extra = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}" ${extra}/>`;
const blur = (inner, id = "k-blur2") => `<g filter="url(#${id})">${inner}</g>`;
// Short brush strokes scattered in a box (hatching / texture).
function hatch(seed, x, y, w, h, n, len, ang, col, o = 0.3, sw = 0.25) {
  const r = rng(seed);
  let out = "";
  const dx = Math.cos((ang * Math.PI) / 180) * len, dy = Math.sin((ang * Math.PI) / 180) * len;
  for (let i = 0; i < n; i++) {
    const px = x + r() * w, py = y + r() * h, k = 0.5 + r();
    out += `M${f(px)} ${f(py)}l${f(dx * k)} ${f(dy * k)}`;
  }
  return stroke(out, col, sw, o);
}
// Horizontal glints on water.
function dashes(seed, y0, y1, n, col, o = 0.2, x0 = 0, x1 = 100, wmax = 6) {
  const r = rng(seed);
  let out = "";
  for (let i = 0; i < n; i++) {
    const t = r(), y = y0 + (y1 - y0) * t * t, w = (0.8 + r() * wmax) * (0.35 + t), x = x0 + r() * (x1 - x0);
    out += `M${f(x)} ${f(y)}h${f(w)}`;
  }
  return stroke(out, col, 0.3, o);
}
// Reed / grass blades, rooted at y, filled slivers leaning in the same direction.
function reeds(seed, x0, x1, y, n, hmin, hmax, col, lean = 0, tipc) {
  const r = rng(seed);
  let out = "", tips = "";
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), h = hmin + r() * (hmax - hmin), l = lean + (r() - 0.5) * 7, w = 0.5 + r() * 0.5;
    out += `M${f(x - w)} ${f(y)}Q${f(x + l * 0.2)} ${f(y - h * 0.6)} ${f(x + l)} ${f(y - h)}Q${f(x + l * 0.3 + w)} ${f(y - h * 0.55)} ${f(x + w)} ${f(y)}Z`;
    if (tipc && r() > 0.7) tips += `M${f(x + l * 0.9)} ${f(y - h * 0.95)}l${f(l * 0.1)} ${f(-1.4)}`;
  }
  return P(out, col) + (tipc ? stroke(tips, tipc, 0.5, 0.8) : "");
}
// Sparks flying out of a point.
function sparks(seed, cx, cy, n, spread, col = "#ffd36a", hot = "#fff4c8", up = 0.6) {
  const r = rng(seed);
  let tr = "", dots = "";
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * Math.PI * 1.6, d = spread * (0.25 + r() * 0.85);
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * up + d * d * 0.012;
    tr += `M${f(cx + Math.cos(a) * d * 0.55)} ${f(cy + Math.sin(a) * d * 0.55 * up)}L${f(x)} ${f(y)}`;
    dots += C(x, y, 0.2 + r() * 0.35, r() > 0.6 ? hot : col);
  }
  return stroke(tr, col, 0.3, 0.75) + dots;
}
// Twisted bare tree (strokes): trunk from (x,y), initial angle (deg from up), recursive forks.
function twisted(seed, x, y, len, ang, depth, w, col, hi) {
  const r = rng(seed);
  let out = "", rim = "";
  const go = (x, y, a, l, w, d) => {
    const rad_ = (a * Math.PI) / 180;
    const bend = (r() - 0.5) * 24;
    const mx = x + Math.sin(((a + bend) * Math.PI) / 180) * l * 0.5, my = y - Math.cos(((a + bend) * Math.PI) / 180) * l * 0.5;
    const ex = x + Math.sin(rad_ + (bend * Math.PI) / 360) * l, ey = y - Math.cos(rad_ + (bend * Math.PI) / 360) * l;
    out += `<path d="M${f(x)} ${f(y)}Q${f(mx)} ${f(my)} ${f(ex)} ${f(ey)}" fill="none" stroke="${col}" stroke-width="${f(w)}" stroke-linecap="round"/>`;
    if (hi && w > 0.7) rim += `<path d="M${f(x - w * 0.3)} ${f(y)}Q${f(mx - w * 0.3)} ${f(my)} ${f(ex - w * 0.2)} ${f(ey)}" fill="none" stroke="${hi}" stroke-width="${f(w * 0.22)}" stroke-linecap="round" opacity="0.55"/>`;
    if (d <= 0) return;
    const n = d > 2 ? 2 : r() > 0.35 ? 2 : 3;
    for (let i = 0; i < n; i++) go(ex, ey, a + (i - (n - 1) / 2) * (30 + r() * 26) + (r() - 0.5) * 16, l * (0.62 + r() * 0.2), w * 0.66, d - 1);
  };
  go(x, y, ang, len, w, depth);
  return out + rim;
}
// A small cloaked traveller seen from behind / side (base at y, total height h).
function wanderer(x, y, h, cloak, hood, skin = "#d9b48c", flip = 1, staff = true, lite = "#ffffff") {
  const s = h / 10;
  return G(
    (staff ? L(2.6, -0.2, 3.6, -9.4, "#2a2418", 0.35) : "") +
      P("M-1.6 0.3L-1.5 -1.8L-0.2 -1.8L-0.1 0.3ZM0.5 0.3L0.6 -1.8L1.8 -1.8L1.7 0.3Z", "#241c16") +
      P("M-2.5 -0.2C-3 -3 -2.7 -5.6 -1.4 -7.4L1.5 -7.4C2.9 -5.6 3.1 -3 2.5 -0.2C1 0.2 -1 0.2 -2.5 -0.2Z", cloak) +
      P("M1.1 -7.4C2.6 -5.6 3 -3 2.5 -0.2L1.2 -0.1C1.6 -3 1.5 -5.2 0.6 -7.4Z", "#000", 'opacity=".3"') +
      stroke("M-1 -6.6C-1.4 -4 -1.5 -2 -1.6 -0.4M0.6 -6C0.8 -4 0.8 -2 0.9 -0.3", "#000", 0.25, 0.3) +
      C(0, -8.4, 1.3, skin) +
      P("M-1.9 -8.2C-2.2 -10.3 2.2 -10.5 2 -8C1.5 -8.9 0.7 -9.2 0 -9.1C-0.9 -9.1 -1.6 -8.8 -1.9 -8.2Z", hood) +
      stroke("M-1.8 -8.6C-1.4 -10 0.4 -10.3 1.6 -9.6", lite, 0.25, 0.5),
    `translate(${f(x)} ${f(y)}) scale(${f(s * flip)} ${f(s)})`,
  );
}
// Upright dwarf head, 3/4 view looking left, centred at (0,0), ~11 wide. Light comes from the left.
function dwarfHead(skin, hair, lit) {
  return (
    P("M-5.2 0.4C-5.6 -3.4 -3.4 -6 0.2 -6C3.8 -6 5.6 -3.2 5.2 0.6C4.8 3.6 2.6 5 0 5.2C-2.6 5 -4.8 3.6 -5.2 0.4Z", skin) +
    P("M1.8 -5.8C4.6 -5.2 6 -2.8 5.2 0.6C4.8 3.4 3 4.9 0.6 5.2C3 3 3.4 -2 1.8 -5.8Z", "#3a1408", 'opacity=".4"') +
    P("M-5.6 0.4C-5.9 -1.2 -5.4 -2.4 -4.6 -3.4C-4.2 -0.5 -4 1.8 -3.4 3.2C-4.5 2.8 -5.4 1.8 -5.6 0.4Z", lit, 'opacity=".55"') +
    // brow, eye sockets, nose
    P("M-4.6 -2.4C-3.4 -3.3 -1.8 -3.3 -0.6 -2.4C-1.6 -2.2 -3.4 -2.1 -4.6 -2.4Z", hair) +
    P("M0.9 -2.5C2.2 -3.4 3.8 -3.3 4.8 -2.4C3.6 -2.1 2.2 -2.1 0.9 -2.5Z", hair) +
    E(-2.7, -1.5, 0.8, 0.45, "#1a0c06", 'opacity=".85"') +
    E(2.8, -1.5, 0.8, 0.45, "#1a0c06", 'opacity=".85"') +
    C(-2.9, -1.6, 0.18, "#fff", 'opacity=".8"') +
    P("M-0.4 -1.6C-1.3 0.6 -2.2 1.3 -1.4 2C-0.6 2.5 0.6 2.5 1.3 2C1.6 1.4 0.6 0.4 0.4 -1.6Z", "#c98a60", 'opacity=".9"') +
    stroke("M-1.4 2C-0.7 2.5 0.6 2.5 1.3 2", "#6a2e18", 0.25, 0.8) +
    // moustache
    P("M-4.2 3C-2.6 2.2 -0.8 2.7 0 3.2C0.8 2.7 2.6 2.2 4.2 3C3 4.4 1 4.2 0 3.9C-1 4.2 -3 4.4 -4.2 3Z", hair)
  );
}

// A roaring hearth fire: many overlapping tongues between x0..x1 rising from y, back to front.
function blaze(seed, x0, x1, y, hmax) {
  const r = rng(seed);
  let out = "";
  const cols = [["#a8240c", "#e0561a"], ["#e0561a", "#ff9a2a"], ["#ff8a22", "#ffd45a"], ["#ffb63a", "#fff2b0"]];
  cols.forEach(([a, b], k) => {
    const n = 5 - k;
    for (let i = 0; i < n * 2; i++) {
      const x = x0 + (x1 - x0) * (0.08 + 0.84 * r()), h = hmax * (0.35 + 0.65 * r()) * (1 - k * 0.2);
      out += flame(x, y, h, a, b);
    }
  });
  return out;
}

// =======================================================================================================
// Dead Marshes (two views)
// =======================================================================================================
function faceUnder(x, y, s, a, rot = 0) {
  return G(
    E(0, 0, 3, 4, "#a9bfa4", `opacity="${a}"`) +
      E(-1.1, -0.8, 0.75, 0.55, "#0a1210", `opacity="${a + 0.3}"`) +
      E(1.1, -0.8, 0.75, 0.55, "#0a1210", `opacity="${a + 0.3}"`) +
      P("M-0.3 0.2L0.3 0.2L0 1.4Z", "#0a1210", `opacity="${a * 0.9}"`) +
      E(0, 2.4, 0.9, 0.35, "#0a1210", `opacity="${a + 0.2}"`) +
      stroke("M-3 -1.8C-4 1 -3 3.5 -1.5 4.5M3 -1.8C4 1 3 3.5 1.5 4.5", "#0a1210", 0.5, a * 0.8),
    `translate(${x} ${y}) rotate(${rot}) scale(${s})`,
  );
}
function lamp(u, x, y, r, a = 1) {
  return (
    C(x, y, r * 3.2, `url(#${u("lamp")})`, `opacity="${a * 0.8}"`) +
    E(x, y, r * 0.9, r * 1.4, "#f2ffe6", `opacity="${a}"`) +
    // reflection streak
    P(`M${x - r * 0.7} ${y + r * 4}L${x + r * 0.7} ${y + r * 4}L${x + r * 0.2} ${y + r * 10}L${x - r * 0.2} ${y + r * 10}Z`, "#b5e8a0", `opacity="${a * 0.22}"`)
  );
}

SCENES["dead-marshes-1"] = () => {
  const u = ids("dm1");
  const sky = defs(
    lin(u("sky"), [[0, "#0a110f"], [0.45, "#2e3d35"], [1, "#8a9b82"]]),
    lin(u("wat"), [[0, "#7a8f82"], [0.1, "#33463f"], [0.35, "#121d1b"], [1, "#030706"]]),
    rad(u("moon"), [[0, "#f0f6da", 0.95], [0.18, "#d5e2bd", 0.5], [1, "#9db08e", 0]]),
    rad(u("lamp"), [[0, "#f4ffe0", 0.9], [0.3, "#b5e8a0", 0.35], [1, "#6bc080", 0]]),
    lin(u("path"), [[0, "#47452f"], [0.5, "#2c2c1f"], [1, "#12130d"]], 0, 0, 0.3, 1),
    lin(u("fog"), [[0, "#b8c9b0", 0], [0.5, "#b8c9b0", 0.5], [1, "#b8c9b0", 0]]),
  );
  let o = sky + `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  // cold moon behind torn cloud
  o += C(66, 20, 24, `url(#${u("moon")})`) + C(66, 20, 5.2, "#eef4d6", 'opacity=".92"') + C(64.6, 18.8, 4, "#fbfff0", 'opacity=".6"');
  for (const [cx, cy, rx, ry, o2] of [[56, 22, 18, 2.2, 0.8], [78, 18, 15, 1.6, 0.7], [62, 28, 24, 2.4, 0.7], [20, 30, 22, 3, 0.55], [86, 30, 18, 2.4, 0.6], [46, 12, 16, 2, 0.55]]) o += E(cx, cy, rx, ry, "#18211d", `opacity="${o2}"`);
  o += hatch(3, 0, 6, 100, 36, 36, 9, 6, "#c3d1b6", 0.1, 0.5);
  // far dead hills and a distant leaning tree line
  o += K.ridge(11, 47, 5, "#2b3a33", { rim: "#7f917c", bottom: 54 });
  o += twisted(4, 12, 51, 7, -8, 3, 0.7, "#1e2a25", "#7d8f7a") + twisted(7, 90, 51, 8, 10, 3, 0.7, "#1e2a25", "#7d8f7a");
  o += mist(u("m1"), 40, 14, "#a9bba1", 0.55);
  // the black pools
  o += `<rect y="50" width="100" height="60" fill="url(#${u("wat")})"/>`;
  o += dashes(5, 51, 100, 60, "#a7baa0", 0.22) + dashes(6, 56, 100, 26, "#e4efd4", 0.15);
  o += E(66, 55, 14, 1.8, "#d9e6c4", 'opacity=".28"') + P("M63 53L69 53L68 60L64 60Z", "#d9e6c4", 'opacity=".12"');
  // islets of dead grass
  o += P("M-2 66C10 62 22 64 34 67C26 70 10 71 -2 70Z", "#1a241d") + P("M70 71C82 67 94 68 104 71L104 76C92 75 80 74 70 71Z", "#1a241d");
  o += reeds(21, 0, 34, 68, 24, 3, 7, "#2a3a2d", 1, "#8aa07c") + reeds(22, 72, 100, 73, 24, 3, 7, "#2a3a2d", -1, "#8aa07c");
  // faces beneath the surface
  o += faceUnder(21, 78, 1.25, 0.2, -12) + faceUnder(79, 86, 1.1, 0.16, 14) + faceUnder(52, 84, 0.95, 0.12, 4);
  o += `<g opacity=".7">${dashes(9, 74, 90, 20, "#0b1311", 0.5, 8, 92, 8)}</g>`;
  // causeway
  o += P("M-8 112C14 96 34 84 50 72C60 64 70 58 82 54L88 54C78 59 69 66 61 74C47 86 34 98 22 114Z", `url(#${u("path")})`);
  o += stroke("M-6 110C14 95 34 83 50 71C60 63 70 57 82 53.5", "#8a8a66", 0.5, 0.55) + stroke("M26 112C38 98 52 86 62 75C70 67 78 60 88 54.5", "#0a0c07", 0.7, 0.8);
  o += hatch(31, 8, 58, 80, 52, 70, 2.2, -32, "#7d7a58", 0.22, 0.3) + hatch(32, 8, 58, 80, 52, 40, 2, -30, "#070806", 0.4, 0.4);
  for (const [px, py, pr] of [[44, 82, 1.4], [30, 93, 2], [58, 71, 0.9], [70, 62, 0.7], [18, 103, 2.2]]) o += E(px, py, pr * 1.3, pr * 0.7, "#5b5a3f", 'opacity=".7"') + E(px - pr * 0.2, py - pr * 0.2, pr, pr * 0.4, "#9a9972", 'opacity=".4"');
  // corpse-candles
  o += lamp(u, 36, 62, 0.9, 0.9) + lamp(u, 83, 68, 1.1) + lamp(u, 12, 76, 1.3, 0.9) + lamp(u, 92, 80, 0.8, 0.8) + lamp(u, 58, 78, 0.8, 0.7) + lamp(u, 70, 59, 0.5, 0.8);
  // the three travellers on the causeway (Sam, Frodo, Gollum-guided Sam last)
  o += E(62, 63.4, 8, 1.1, "#05080a", 'opacity=".5"');
  o += wanderer(64, 62, 6.6, "#4b4f3e", "#3d4132", "#c7a98a", 1, true, "#b5c9a8");
  o += wanderer(55, 69, 8.4, "#3f4a3a", "#323a2b", "#c7a98a", 1, true, "#b5c9a8");
  o += wanderer(45, 77, 10.5, "#59523a", "#3b3524", "#c7a98a", 1, true, "#b5c9a8");
  o += C(52, 62.6, 1.2, `url(#${u("lamp")})`, 'opacity=".6"');
  o += mist(u("m2"), 54, 14, "#b6c9ae", 0.38) + mist(u("m3"), 78, 18, "#a3b79d", 0.22);
  // foreground framing: tall reeds and a drowned snag
  o += twisted(40, 96, 112, 21, -12, 4, 2.6, "#0b100d", "#6d806a");
  o += reeds(50, -2, 20, 112, 54, 20, 42, "#080d0a", 5, "#51654e") + reeds(51, 82, 102, 112, 38, 16, 40, "#080d0a", -5, "#51654e");
  o += reeds(52, 0, 100, 112, 40, 4, 10, "#060a08", 0);
  return finish(o, { vig: 1, grain: 1, bottom: 0.7 });
};

SCENES["dead-marshes-2"] = () => {
  const u = ids("dm2");
  const d = defs(
    lin(u("sky"), [[0, "#101a17"], [0.55, "#415147"], [1, "#9fb09a"]]),
    lin(u("wat"), [[0, "#8da094"], [0.08, "#3e5149"], [0.4, "#16221f"], [1, "#050909"]]),
    rad(u("moon"), [[0, "#f3f8e2", 1], [0.2, "#cbdcb2", 0.45], [1, "#9fb48c", 0]]),
    rad(u("lamp"), [[0, "#f8ffe8", 0.95], [0.25, "#bdf0a6", 0.4], [1, "#6bc080", 0]]),
    rad(u("glo"), [[0, "#c64a22", 0.55], [1, "#c64a22", 0]]),
    lin(u("skin"), [[0, "#d1dec2"], [1, "#6f8a78"]], 0, 0, 1, 1),
    `<clipPath id="${u("pool")}"><path d="M-4 70C14 62 40 60 60 62C82 64 98 68 104 72L104 112L-4 112Z"/></clipPath>`,
  );
  let o = d + `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  // a low sullen glow of Mordor far off on the right, big moon on the left
  o += E(96, 46, 26, 9, `url(#${u("glo")})`) + C(24, 22, 28, `url(#${u("moon")})`) + C(24, 22, 6.5, "#f0f6dc", 'opacity=".95"') + C(22.4, 20.6, 5, "#fff", 'opacity=".5"');
  for (const [cx, cy, rx, ry, o2] of [[40, 20, 20, 2, 0.8], [12, 28, 16, 2.4, 0.75], [60, 34, 26, 2.6, 0.7], [90, 24, 18, 2, 0.7]]) o += E(cx, cy, rx, ry, "#1a241f", `opacity="${o2}"`);
  o += hatch(8, 0, 4, 100, 40, 36, 10, -3, "#bfd0b3", 0.1, 0.5);
  o += K.ridge(23, 46, 4, "#2f3e37", { rim: "#8a9d86", bottom: 56, n: 6 });
  o += K.ridge(24, 52, 3, "#1c2823", { bottom: 60, n: 6 });
  o += mist(u("m1"), 46, 14, "#a9bba1", 0.55);
  // causeway hobbits far away, stringing across the mere
  o += `<rect y="54" width="100" height="56" fill="url(#${u("wat")})"/>`;
  o += P("M28 60C44 58.5 66 58.5 92 60.5L92 62C66 60.5 44 60.2 28 62Z", "#232618") + stroke("M28 60C44 58.5 66 58.5 92 60.5", "#8a8a66", 0.3, 0.6);
  o += wanderer(64, 60, 3.5, "#4b4f3e", "#3d4132", "#c7a98a", 1, true, "#b5c9a8") + wanderer(58, 60, 3.9, "#3f4a3a", "#323a2b", "#c7a98a", 1, true, "#b5c9a8") + wanderer(51, 60, 4.2, "#59523a", "#3b3524", "#c7a98a", 1, true, "#b5c9a8");
  o += lamp(u, 72, 60, 0.7, 0.9) + lamp(u, 36, 57, 0.6, 0.8);
  o += dashes(41, 56, 106, 70, "#a7baa0", 0.2) + dashes(42, 58, 100, 24, "#e4efd4", 0.14);
  o += P("M20 54C30 52 40 53 50 54L50 56C40 55 30 55 20 56Z", "#1d2a22", 'opacity=".9"') + reeds(7, 20, 50, 56, 10, 2, 5, "#233128", -1);
  // the big drowned face in the foreground pool
  o += `<g clip-path="url(#${u("pool")})">`;
  o += E(52, 84, 46, 22, "#0c1513", 'opacity=".55"');
  o += G(
    P("M-12 -2C-13 -14 -6 -21 1 -21C9 -21 14 -13 12 -2C11 7 6 15 0 17C-7 15 -12 8 -12 -2Z", `url(#${u("skin")})`, 'opacity=".5"') +
      P("M-12 -4C-13 -14 -6 -21 1 -21C-3 -14 -4 -6 -3 6C-6 6 -11 3 -12 -4Z", "#e8f2dc", 'opacity=".18"') +
      E(-5.5, -5, 3.6, 2.2, "#04090a", 'opacity=".92"') + E(5.5, -5, 3.6, 2.2, "#04090a", 'opacity=".92"') +
      C(-5.9, -5.4, 0.7, "#cde5bf", 'opacity=".55"') + C(5.1, -5.4, 0.7, "#cde5bf", 'opacity=".55"') +
      P("M-2 -2C-3 3 -4.6 5 -2.6 6.4C-1 7.2 1.2 7.2 2.6 6.4C4.4 5 3 3 2 -2Z", "#04090a", 'opacity=".55"') +
      P("M-4.6 11.4C-2 10.6 2 10.6 4.6 11.4C2 12.6 -2 12.6 -4.6 11.4Z", "#04090a", 'opacity=".8"') +
      stroke("M-10 -8.6C-7 -10.4 -3 -10 -1.4 -8.8M10 -8.6C7 -10.4 3 -10 1.4 -8.8", "#04090a", 0.6, 0.5) +
      stroke("M-8 12C-5 20 -1 24 4 22C-1 26 -6 22 -8 12Z", "#6f8a78", 0.5, 0.4) +
      // wisps of weed hair
      stroke("M-11 -10C-17 -6 -18 6 -22 12M-9 -16C-15 -16 -21 -10 -27 -12M10 -17C16 -14 20 -6 18 4C18 10 22 14 26 16", "#0c1511", 1.1, 0.7),
    "translate(46 84) rotate(-8)",
  );
  o += hatch(55, 4, 70, 92, 38, 60, 6, 0, "#a7baa0", 0.18, 0.3);
  o += `</g>`;
  // ripple rings above the face
  o += `<ellipse cx="46" cy="76" rx="22" ry="4" fill="none" stroke="#c9dcbc" stroke-width=".3" opacity=".3"/><ellipse cx="46" cy="76" rx="30" ry="6" fill="none" stroke="#c9dcbc" stroke-width=".25" opacity=".2"/>`;
  // lights in the water
  o += lamp(u, 84, 74, 1.4) + lamp(u, 12, 88, 1.1, 0.9) + lamp(u, 76, 90, 0.8, 0.7) + lamp(u, 30, 70, 0.6, 0.7);
  o += mist(u("m2"), 56, 14, "#b6c9ae", 0.35) + mist(u("m3"), 90, 12, "#9db39a", 0.2);
  // framing: a dead tree on the right, long grass on the left
  o += twisted(70, 92, 76, 32, -14, 4, 2.4, "#090f0c", "#6d806a") + twisted(71, 6, 80, 22, 12, 3, 1.6, "#090f0c", "#6d806a");
  o += reeds(60, -2, 26, 112, 40, 18, 40, "#070b09", 4, "#4c624a") + reeds(61, 78, 102, 112, 40, 18, 42, "#070b09", -4, "#4c624a") + reeds(62, 0, 100, 112, 40, 3, 9, "#050807", 0);
  return finish(o, { vig: 1, grain: 1, bottom: 0.7 });
};

SCENES["dwarf-smith-1"] = () => {
  const u = ids("ds1");
  const d = defs(
    lin(u("wall"), [[0, "#150e0c"], [0.5, "#2a1a14"], [1, "#0c0807"]], 0, 0, 1, 0),
    rad(u("fg"), [[0, "#fff1b0", 1], [0.2, "#ffb43a", 0.9], [0.55, "#e0541a", 0.6], [1, "#7a1c08", 0]]),
    rad(u("room"), [[0, "#ff9a3a", 0.55], [0.5, "#c8481a", 0.25], [1, "#c8481a", 0]]),
    lin(u("iron"), [[0, "#8d9098"], [0.4, "#4b4e57"], [1, "#16171c"]], 0, 0, 0, 1),
    lin(u("skin"), [[0, "#e6a070"], [0.6, "#b8683f"], [1, "#6a2e1a"]], 0, 0, 1, 0),
    lin(u("leather"), [[0, "#7a4a28"], [1, "#2a160c"]], 0, 0, 1, 1),
    lin(u("bar"), [[0, "#fff0a0"], [0.5, "#ffa030"], [1, "#d8441a"]], 0, 0, 1, 0),
    lin(u("beard"), [[0, "#d98a46"], [0.55, "#8a4a22"], [1, "#3c1c0c"]], 0, 0, 1, 1),
  );
  let o = d + `<rect width="100" height="110" fill="url(#${u("wall")})"/>`;
  // stone blocks on the back wall
  let blocks = "";
  const r = rng(5);
  for (let row = 0; row < 8; row++) for (let c = 0; c < 6; c++) {
    const x = c * 19 - (row % 2) * 9 + r() * 2, y = row * 14;
    blocks += `M${f(x)} ${y}h18v13h-18z`;
  }
  o += stroke(blocks, "#000", 0.35, 0.5) + hatch(4, 0, 0, 100, 100, 60, 4, -20, "#a76a3a", 0.08, 0.4);
  o += E(34, 58, 62, 54, `url(#${u("room")})`);
  // furnace with a glowing mouth, hood and chimney
  o += P("M0 26L40 26L46 22L46 8L38 8L38 18L0 18Z", "#241915") + P("M-2 24L42 24L40 94L-2 94Z", "#3b2a22") + stroke("M2 38h36M2 52h34M2 66h36M2 80h34M14 24v14M26 38v14M10 52v14M30 66v14M18 80v14", "#0d0705", 0.5, 0.7);
  o += P("M4 94L4 52C4 36 14 30 22 30C30 30 38 36 38 52L38 94Z", "#150b08") + P("M7 94L7 54C7 40 15 34 22 34C29 34 35 40 35 54L35 94Z", `url(#${u("fg")})`);
  o += `<clipPath id="${u("mouth")}"><path d="M7 94L7 54C7 40 15 34 22 34C29 34 35 40 35 54L35 94Z"/></clipPath><g clip-path="url(#${u("mouth")})">${E(21, 90, 14, 8, "#fff2b0", 'opacity=".8"')}${blaze(5, 8, 34, 94, 36)}${E(21, 94, 12, 5, "#ffe9a0", 'opacity=".7"')}</g>` + blur(E(21, 70, 12, 22, "#ff9a2a", 'opacity=".25"'), "k-blur5");
  o += stroke("M4 52C4 36 14 30 22 30C30 30 38 36 38 52", "#6a4a38", 0.6, 0.9) + P("M0 94L46 94L46 98L0 98Z", "#2a1a12");
  // forged things hung on the wall (rack of weapons, right side)
  o += R(80, 30, 24, 2.4, "#3a2316") + R(80, 54, 24, 2.4, "#3a2316") + R(84, 28, 2, 32, "#2a180e") + R(98, 28, 2, 32, "#2a180e");
  for (const [x, ang] of [[88, -4], [92, 3], [96, -2]]) o += `<g transform="translate(${x} 32) rotate(${ang})">${P("M-0.7 0L0.7 0L0.5 24L0 26L-0.5 24Z", "#9aa0aa")}${L(-0.15, 1, -0.15, 22, "#fff", 0.2, 'opacity=".6"')}${R(-2.4, -1.4, 4.8, 1.2, "#6a4a2a")}${R(-0.5, -4.4, 1, 3, "#3a2012")}</g>`;
  o += `<g transform="translate(84 54) rotate(10)">${L(0, 0, 0, -22, "#4a2d18", 1.1)}${P("M-1 -22C-6 -26 -7 -19 -1 -15Z", `url(#${u("iron")})`)}${stroke("M-1 -21C-5 -23 -5.6 -19 -1 -16.5", "#cfd4dc", 0.3, 0.8)}</g>`;
  o += E(94, 60, 14, 22, "#000", 'opacity=".35"');
  // bellows
  o += P("M-2 98C6 92 18 90 26 94L24 104L-2 106Z", "#4b2f1c") + P("M-2 98C6 92 18 90 26 94C20 95 8 97 -2 101Z", "#7a4a2a") + stroke("M2 99L2 105M8 96L8 104M14 95L14 103M20 95L20 103", "#1c0e06", 0.4, 0.8) + stroke("M24 97L36 100", "#9a9ca4", 1.5);
  // floor
  o += P("M0 92L100 92L100 110L0 110Z", "#120b09") + E(36, 94, 40, 4, "#ff8a2a", 'opacity=".25"');
  o += stroke("M0 98H100M0 104H100", "#000", 0.4, 0.5);
  // stump and anvil (hot bar on it)
  o += P("M35 96C34 88 36 82 38 80L66 80C68 82 70 88 69 96Z", "#4a2d1a") + P("M35 96C34 88 36 82 38 80L46 80C45 86 45 91 46 96Z", "#7a4a2a", 'opacity=".5"') + stroke("M42 82L41 95M52 82L52 96M60 82L61 95", "#1a0d06", 0.4, 0.7);
  o += P("M26 70C32 70 40 71 46 71L66 71C70 71 72 72 72 74C72 77 68 77 62 77C56 78 56 80 56 82L60 86L60 90L44 90L44 86L48 82C48 79 46 78 44 77C38 77 30 76 26 70Z", `url(#${u("iron")})`);
  o += stroke("M27 70.3C36 71.4 44 71.2 52 71.2L70 71.4", "#e6eaf2", 0.5, 0.85) + stroke("M48 82L45 86M60 82L60 88", "#c8cdd6", 0.3, 0.6);
  o += P("M26 70C32 70 38 71 46 71L46 72.6C38 72.4 32 72 27 71Z", "#ffd070", 'opacity=".5"') + hatch(2, 28, 71, 40, 18, 22, 2, 90, "#000", 0.35, 0.3);
  o += P("M36 70L58 70L58 66L36 66Z", `url(#${u("bar")})`) + P("M30 69L38 69L38 66.4L31 66.8Z", `url(#${u("bar")})`) + E(46, 66.5, 18, 2.6, "#ffb040", 'opacity=".5"');
  // the smith: apron, body
  o += E(58, 94, 22, 2.4, "#000", 'opacity=".55"');
  o += P("M60 52C58 60 58 72 60 94L84 94C86 74 86 60 84 52Z", "#2b1b14");
  // torso (shirt/leather)
  o += P("M55 52C56 46 62 44 70 44C78 44 86 46 88 54C90 64 88 76 86 88L58 88C57 76 56 62 55 52Z", `url(#${u("leather")})`);
  o += P("M55 52C56 46 62 44 66 44C62 52 62 66 63 88L58 88C57 76 56 62 55 52Z", "#ff9a3a", 'opacity=".35"') + P("M80 46C86 48 89 52 88 56C89 66 88 78 86 88L80 88C83 74 83 58 80 46Z", "#000", 'opacity=".4"');
  o += P("M58 66L86 66L87 71L58 71Z", "#1a0d06") + R(68, 65.4, 6, 6.6, "#b8903a", 0.8) + stroke("M70 67H72", "#fff0b0", 0.4, 0.8);
  o += stroke("M63 56C63 66 62 76 63 88M72 52C72 62 71 74 72 86M80 54C80 64 80 76 79 88", "#000", 0.4, 0.45);
  o += hatch(14, 56, 50, 30, 36, 24, 4, 70, "#ffb060", 0.18, 0.3);
  // left arm (screen-left) down, holding tongs
  o += P("M56 50C52 54 52 62 54 66L50 70L56 72C58 68 62 62 62 54Z", `url(#${u("skin")})`) + P("M54 62C52 64 52 68 54 70L50 70C50 66 52 62 54 62Z", "#fff0a0", 'opacity=".4"');
  o += stroke("M52 70C48 70 42 68.4 38 66.6M52 71.5C47 72 42 70.5 38 68", "#6e7078", 1, 1) + stroke("M52 70C48 70 42 68.4 38 66.6", "#e6eaf2", 0.3, 0.8);
  // head with beard
  o += P("M62 34C62 24 76 24 78 34L78 46L62 46Z", "#150b08", 'opacity=".5"');
  o += P("M60 38C58 50 60 60 68 66C76 60 80 50 78 38Z", `url(#${u("beard")})`) + stroke("M64 44C63 52 65 58 68 62M68 44C68 52 69 58 69 64M72 44C73 52 73 58 71 62", "#2a1006", 0.35, 0.7) + stroke("M65 46C64 52 65 57 67 60", "#ffc070", 0.3, 0.6);
  o += P("M66 63L68 69L70 63L68 64Z", "#8a8a8a") + C(68, 69.4, 1, "#b8903a");
  o += G(dwarfHead(`url(#${u("skin")})`, "#4a2210", "#ffc880"), "translate(68.5 39)");
  o += P("M61.4 36C61.4 27 75 26 76.2 34L76 35C72 33 66 33 61.6 36.6Z", "#3b3d46") + stroke("M61.8 34C63 29 70 28 75 32", "#d6dae4", 0.4, 0.8) + stroke("M62 36C66 33.4 71 33.4 76 35", "#101216", 0.5, 0.8);
  o += stroke("M62 33C58 36 57 42 59 46M76 33C80 38 80 42 78 46", "#7a3a14", 1.2, 0.9);
  // right arm raised with hammer
  o += P("M84 50C90 50 92 42 90 34C92 30 86 24 80 22L78 25C84 28 86 34 84 40C82 44 80 48 82 54Z", `url(#${u("skin")})`) + P("M84 50C90 50 92 42 90 34C90 44 88 50 83 53Z", "#000", 'opacity=".3"');
  o += P("M76 22C76 20 82 19 84 22L83 28L77 27Z", `url(#${u("skin")})`) + stroke("M80 23L82 27", "#5a2a14", 0.3, 0.7);
  o += `<g transform="translate(80 23) rotate(-22)">${R(-1, -16, 2, 23, "#6a4222", 0.8)}${L(-0.5, -14, -0.5, 6, "#d79a5a", 0.3, 'opacity=".7"')}${P("M-6 -21L7 -21L8 -14L-7 -14Z", `url(#${u("iron")})`)}${stroke("M-5.6 -20.5L6 -20.5", "#f0f3f8", 0.4, 0.9)}${P("M-6 -21L-7 -14L-4 -14L-4 -21Z", "#ffb050", 'opacity=".5"')}</g>`;
  // sparks and glow
  o += blur(E(46, 66, 16, 4, "#ffcf60", 'opacity=".55"'), "k-blur2") + sparks(9, 46, 66, 26, 30) + sparks(12, 50, 66, 10, 12, "#fff0b0", "#ffffff");
  o += embers(6, 18, "#ffb050", 6, 70);
  o += mist(u("sm"), 6, 26, "#8a5a40", 0.18);
  return finish(o, { vig: 1, grain: 1, bottom: 0.8 });
};

SCENES["dwarf-smith-2"] = () => {
  const u = ids("ds2");
  const d = defs(
    lin(u("wall"), [[0, "#0f1117"], [0.5, "#22201f"], [1, "#0a0807"]], 0, 0, 1, 1),
    rad(u("fg"), [[0, "#fff1b0", 1], [0.2, "#ffb43a", 0.9], [0.55, "#e0541a", 0.6], [1, "#7a1c08", 0]]),
    rad(u("room"), [[0, "#ff9a3a", 0.5], [0.55, "#c8481a", 0.2], [1, "#c8481a", 0]]),
    rad(u("hit"), [[0, "#ffffff", 1], [0.2, "#ffe48a", 0.8], [0.6, "#ff8a2a", 0.25], [1, "#ff8a2a", 0]]),
    lin(u("iron"), [[0, "#8d9098"], [0.4, "#4b4e57"], [1, "#16171c"]], 0, 0, 0, 1),
    lin(u("skin"), [[0, "#e6a070"], [0.6, "#b8683f"], [1, "#5a2616"]], 1, 0, 0, 0),
    lin(u("blade"), [[0, "#ffffff"], [0.25, "#ffe27a"], [0.6, "#ff8a20"], [1, "#c8381a"]], 0, 0, 1, 0),
    lin(u("beard"), [[0, "#7a4a2a"], [0.5, "#bd7a3a"], [1, "#4a2610"]], 0, 0, 1, 1),
    lin(u("win"), [[0, "#9ec4ff", 0.7], [1, "#9ec4ff", 0]], 0, 0, 1, 1),
  );
  let o = d + `<rect width="100" height="110" fill="url(#${u("wall")})"/>`;
  // timber beams and stone
  o += R(0, 0, 100, 6, "#241912") + R(0, 6, 100, 1, "#000", 0, 'opacity=".5"') + P("M0 6L14 38L0 38Z", "#1c140f");
  const r = rng(8);
  let blocks = "";
  for (let row = 0; row < 6; row++) for (let c = 0; c < 7; c++) blocks += `M${f(c * 16 - (row % 2) * 8 + r() * 2)} ${8 + row * 12}h15v11h-15z`;
  o += stroke(blocks, "#000", 0.35, 0.5) + hatch(3, 0, 8, 100, 80, 50, 4, -20, "#6a8aa8", 0.07, 0.4);
  // cold window light from the upper left, hot forge from the right
  o += P("M6 12L26 12L26 36L6 36Z", "#2a3850") + P("M8 14L24 14L24 34L8 34Z", "#7da4d8") + P("M8 14L24 14L24 22L8 26Z", "#bcd6f6", 'opacity=".7"') + stroke("M16 14V34M8 24H24", "#1c140f", 1.2) + P("M8 36L56 100L30 100L6 38Z", `url(#${u("win")})`, 'opacity=".3"');
  o += E(78, 52, 56, 56, `url(#${u("room")})`);
  // weapons hung on the left wall (axes, shield)
  o += R(2, 46, 30, 2.4, "#3a2316") + `<g transform="translate(10 49) rotate(2)">${L(0, 0, 0, 30, "#4a2d18", 1)}${P("M0 3C-6 -1 -8 8 0 12Z", `url(#${u("iron")})`)}${stroke("M-0.4 4C-5 2 -6.4 8 -0.4 10.6", "#d6dae4", 0.3, 0.8)}</g>`;
  o += C(24, 66, 9, "#5a3820") + C(24, 66, 7.6, "#7a4a28") + C(24, 66, 2.4, "#aab0ba") + stroke("M17 66H31M24 59V73", "#2a180e", 0.5, 0.8) + stroke("M18 62C21 58 27 58 30 62", "#e0a870", 0.35, 0.6) + C(24, 66, 9, "none", 'stroke="#2a1c12" stroke-width=".8"');
  // forge: big glowing hearth on the right with hood
  o += P("M56 14L100 14L100 32L84 36L66 36Z", "#2a1d17") + P("M50 36L100 36L100 98L50 98Z", "#3a2a22") + stroke("M52 50h46M52 64h48M52 78h46M52 92h48M64 36v14M80 50v14M62 64v14M84 78v14", "#0d0705", 0.5, 0.7);
  o += P("M60 98L60 58C60 46 70 42 80 42C90 42 100 46 100 58L100 98Z", "#120907") + P("M64 98L64 60C64 50 72 46 80 46C90 46 100 50 100 60L100 98Z", `url(#${u("fg")})`);
  o += `<clipPath id="${u("mouth")}"><path d="M64 98L64 60C64 50 72 46 80 46C90 46 100 50 100 60L100 98Z"/></clipPath><g clip-path="url(#${u("mouth")})">${E(82, 94, 18, 10, "#fff2b0", 'opacity=".8"')}${blaze(6, 65, 100, 98, 44)}${E(82, 98, 16, 6, "#ffe9a0", 'opacity=".7"')}</g>` + blur(E(82, 76, 14, 24, "#ff9a2a", 'opacity=".25"'), "k-blur5");
  o += stroke("M60 58C60 46 70 42 80 42C90 42 100 46 100 58", "#7a5a46", 0.6, 0.9);
  // floor + quench trough
  o += P("M0 92L100 92L100 110L0 110Z", "#0e0908") + E(70, 95, 44, 4, "#ff8a2a", 'opacity=".22"') + stroke("M0 98H100M0 104H100", "#000", 0.4, 0.5);
  // anvil, centre-left, with the glowing blade across it
  o += P("M34 98C34 90 36 84 38 82L68 82C70 84 72 90 71 98Z", "#4a2d1a") + P("M34 98C34 90 36 84 38 82L46 82C45 88 45 93 46 98Z", "#7a4a2a", 'opacity=".45"');
  o += P("M26 72C32 72 40 73 46 73L68 73C72 73 74 74 74 76C74 79 70 79 64 79C58 80 58 82 58 84L62 88L62 92L46 92L46 88L50 84C50 81 48 80 46 79C40 79 32 78 26 72Z", `url(#${u("iron")})`);
  o += stroke("M27 72.3C36 73.4 44 73.2 52 73.2L72 73.4", "#e6eaf2", 0.5, 0.85) + hatch(2, 28, 73, 44, 18, 22, 2, 90, "#000", 0.35, 0.3);
  // blade: long glowing sword across the anvil, tip to the left
  o += E(52, 71, 34, 4.5, "#ff9a30", 'opacity=".28"');
  o += P("M10 74.2L52 71.4L82 70.8L82 72.2L52 73.1L12 75.4Z", `url(#${u("blade")})`) + stroke("M12 74.4L82 71", "#fff6d0", 0.35, 0.95);
  o += P("M76 69.6L86 69.4L86 73L76 73.2Z", "#b8903a") + P("M86 68L88 68L88 74.6L86 74.6Z", "#6a4a22");
  // dwarf (profile facing right), left side, bending to the work
  o += E(30, 96, 22, 2.4, "#000", 'opacity=".55"');
  o += P("M24 56C22 64 22 76 24 96L46 96C48 78 46 66 44 56Z", "#241812");
  o += P("M16 56C18 48 26 44 34 46C42 48 50 52 52 60C54 70 52 82 50 90L22 90C20 78 16 66 16 56Z", "#4a3a2e");
  o += P("M16 56C18 48 24 45 28 45C22 52 22 70 24 90L22 90C20 78 16 66 16 56Z", "#9ab4de", 'opacity=".35"') + P("M44 50C50 54 53 58 52 62C54 72 52 82 50 90L44 90C47 76 46 62 44 50Z", "#000", 'opacity=".4"');
  o += stroke("M26 52C26 62 24 76 25 90M36 50C37 62 36 76 36 90", "#000", 0.4, 0.4);
  o += P("M22 70L50 70L51 76L22 76Z", "#150b06") + R(32, 69.6, 6, 7, "#b8903a", 0.8);
  o += hatch(14, 16, 48, 36, 40, 24, 4, 70, "#8aa8d8", 0.16, 0.3);
  // head, profile to the right
  o += P("M20 34C20 24 34 24 36 34L36 44L20 44Z", "#150b08", 'opacity=".5"');
  o += P("M22 40C22 54 26 62 36 66C44 62 48 54 46 40Z", `url(#${u("beard")})`) + stroke("M28 44C28 52 30 58 33 62M33 44C33 52 34 58 36 63M38 44C40 52 40 58 38 62", "#2a1006", 0.35, 0.7) + stroke("M44 42C46 48 44 54 41 58", "#ffc070", 0.3, 0.6);
  o += G(
    P("M-5 0.4C-5.4 -3.4 -3.2 -6 0.2 -6C3.8 -6 5.8 -3.2 5.6 0.6C5.4 3 3 5 -0.4 5.2C-3 5 -4.8 3.6 -5 0.4Z", `url(#${u("skin")})`) +
      P("M-5.4 0.4C-5.6 -1.4 -4.6 -2.6 -3.6 -3.2L-3.4 3C-4.4 2.6 -5.2 1.8 -5.4 0.4Z", "#7da4d8", 'opacity=".45"') +
      P("M3.2 -2.8C4.8 -3.6 6.4 -3 7 -1.8C5.8 0.4 5.6 1.8 6.2 2.4C5 3 3.6 2.4 3.4 1Z", "#d68a5a") +
      P("M0.2 -2.4C1.2 -3.4 3 -3.4 4.2 -2.6C3 -2 1.6 -2 0.2 -2.4Z", "#4a2210") + E(2.4, -1.4, 0.85, 0.42, "#120804") + C(2.8, -1.5, 0.2, "#fff", 'opacity=".8"') +
      P("M0.6 3C2.4 2.4 5 2.6 6.4 3.4C5 4.6 2.4 4.4 0.6 3Z", "#4a2210"),
    "translate(33 38)",
  );
  o += P("M22 36C22 27 36 26 37 35L37 36C33 34 27 34 22 37Z", "#3b3d46") + stroke("M22.6 35C24 29 31 28 36 32", "#d6dae4", 0.4, 0.7) + stroke("M23 37C27 34.4 32 34.4 37 36", "#101216", 0.5, 0.8) + stroke("M22 34C18 38 17 44 19 48", "#7a3a14", 1.2, 0.9);
  // arms: left hand with tongs on the blade, right arm raising the hammer
  o += P("M44 50C50 54 56 62 58 70L63 71.5L62 76L56 74C50 72 44 66 40 60Z", `url(#${u("skin")})`) + P("M44 50C48 54 52 60 54 66C50 62 46 58 44 50Z", "#fff0a0", 'opacity=".25"');
  o += stroke("M60 72L74 71.4M60 74.4L74 72.6", "#6e7078", 1, 1) + stroke("M60 72L74 71.4", "#e6eaf2", 0.3, 0.8);
  o += P("M38 48C44 40 52 34 58 30L62 34C58 40 52 46 48 54Z", `url(#${u("skin")})`) + P("M38 48C44 40 52 34 58 30C52 38 46 44 42 52Z", "#fff0a0", 'opacity=".25"');
  o += P("M56 28C58 26 63 27 64 30L63 35L58 35Z", `url(#${u("skin")})`) + stroke("M60 30L62 34", "#5a2a14", 0.3, 0.7);
  o += `<g transform="translate(61 30) rotate(-30)">${R(-1, -20, 2, 27, "#6a4222", 0.8)}${L(-0.5, -18, -0.5, 6, "#d79a5a", 0.3, 'opacity=".7"')}${P("M-6 -25L7 -25L8 -18L-7 -18Z", `url(#${u("iron")})`)}${stroke("M-5.6 -24.5L6 -24.5", "#f0f3f8", 0.4, 0.9)}${P("M5 -25L8 -18L5 -18Z", "#ffb050", 'opacity=".5"')}</g>`;
  // sparks
  o += C(62, 71, 10, `url(#${u("hit")})`) + sparks(21, 62, 70, 28, 26) + sparks(22, 64, 70, 12, 10, "#fff0b0", "#fff");
  o += embers(16, 24, "#ffb050", 10, 76);
  o += mist(u("sm"), 6, 26, "#7a6a60", 0.14);
  return finish(o, { vig: 1, grain: 1, bottom: 0.8 });
};

// =======================================================================================================
// Archives of Minas Tirith
// =======================================================================================================
const lerp = (a, b, t) => a + (b - a) * t;
const f1 = (n) => Math.round(n * 10) / 10;
const quad = (a, b, c, d) => `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}L${f1(c[0])} ${f1(c[1])}L${f1(d[0])} ${f1(d[1])}Z`;
// A bay of shelves between two vertical edges A and B ({x, t, b}); rows of books or pigeonholes of scrolls.
function bay(seed, A, B, rows, pal, scrollRows = []) {
  const r = rng(seed);
  const pt = (t, v) => {
    const top = lerp(A.t, B.t, t), bot = lerp(A.b, B.b, t);
    return [lerp(A.x, B.x, t), top + (bot - top) * v];
  };
  let out = P(quad(pt(0, 0), pt(1, 0), pt(1, 1), pt(0, 1)), "#1a0f09");
  for (let i = 0; i < rows; i++) {
    const v0 = i / rows, v1 = (i + 1) / rows - 0.05 / rows * 2;
    if (scrollRows.includes(i)) {
      const n = 9;
      let cub = "", tan = "", tan2 = "", core = "", shine = "";
      const sc = (B.x - A.x) / n;
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n;
        cub += quad(pt(t0 + 0.006, v0 + 0.01), pt(t1 - 0.006, v0 + 0.01), pt(t1 - 0.006, v1), pt(t0 + 0.006, v1));
        for (let j = 0; j < 3; j++) {
          const [cx, cy0] = pt(t0 + (t1 - t0) * (0.25 + 0.25 * j), lerp(v0, v1, 0.5 + (j % 2) * 0.12));
          const rr = Math.abs(sc) * 0.13 + 0.15;
          const el = (x, y, rx, ry) => `M${f(x - rx)} ${f(y)}a${f(rx)} ${f(ry)} 0 1 0 ${f(rx * 2)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-rx * 2)} 0Z`;
          if (r() > 0.5) tan += el(cx, cy0, rr * 0.85, rr); else tan2 += el(cx, cy0, rr * 0.85, rr);
          core += el(cx, cy0, rr * 0.4, rr * 0.5);
          shine += `M${f(cx - rr * 0.8)} ${f(cy0 - rr * 0.4)}q${f(rr * 0.3)} ${f(-rr * 0.7)} ${f(rr * 0.8)} ${f(-rr * 0.6)}`;
        }
      }
      out += P(cub, "#0f0805") + P(tan, "#d9b98a") + P(tan2, "#c19e6c") + P(core, "#6a4326") + stroke(shine, "#f6e2b4", 0.2, 0.6);
    } else {
      let t = 0.01;
      const byCol = {};
      let hi = "", gold = "";
      const seg = (a, b) => `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}`;
      while (t < 0.98) {
        const w = 0.025 + r() * 0.045, hgt = 0.62 + r() * 0.36, col = pal[Math.floor(r() * pal.length)];
        const vt = v1 - (v1 - v0) * hgt;
        byCol[col] = (byCol[col] || "") + quad(pt(t, vt), pt(t + w, vt), pt(t + w, v1), pt(t, v1));
        hi += seg(pt(t, vt), pt(t, v1));
        if (r() > 0.55) gold += seg(pt(t, lerp(vt, v1, 0.3)), pt(t + w, lerp(vt, v1, 0.3)));
        t += w + 0.004;
      }
      for (const [col, d] of Object.entries(byCol)) out += P(d, col);
      out += `<path d="${hi}" stroke="#fff" stroke-width=".25" opacity=".22" fill="none"/>`;
      if (gold) out += `<path d="${gold}" stroke="#d8b05a" stroke-width=".3" opacity=".7" fill="none"/>`;
    }
    out += P(quad(pt(0, v1), pt(1, v1), pt(1, v1 + (1 / rows) * 0.1), pt(0, v1 + (1 / rows) * 0.1)), "#4a2d18");
    out += `<path d="M${f(pt(0, v1)[0])} ${f(pt(0, v1)[1])}L${f(pt(1, v1)[0])} ${f(pt(1, v1)[1])}" stroke="#c28a4a" stroke-width=".3" opacity=".6"/>`;
  }
  return out;
}
const BOOKS = ["#6a1f1a", "#2e4a3a", "#3c2a5a", "#7a4a1e", "#1f3a5c", "#5a2a2a", "#8a6a2a", "#3a2a1c", "#a0452a", "#244a4c"];

// A flame for a candle: tiny and warm, with a halo.
function candle(u, x, y, h = 3.2, lit = 1) {
  return (
    C(x, y - h - 1.5, 6, `url(#${u("cg")})`, `opacity="${0.9 * lit}"`) +
    R(x - 0.7, y - h, 1.4, h, "#efe0b4") + R(x - 0.7, y - h, 0.5, h, "#fff8dc", 0, 'opacity=".7"') + E(x, y, 1.3, 0.4, "#b08a4a") +
    flame(x, y - h, 2.6, "#ff9a2a", "#fff0a0")
  );
}

SCENES["archives-1"] = () => {
  const u = ids("ar1");
  const d = defs(
    rad(u("cg"), [[0, "#ffd890", 0.8], [0.3, "#ff9a3a", 0.3], [1, "#ff9a3a", 0]]),
    rad(u("win"), [[0, "#fff6d0", 1], [0.35, "#ffd88a", 0.7], [1, "#ffb050", 0]]),
    lin(u("ceil"), [[0, "#0b0604"], [1, "#4a2a14"]]),
    lin(u("floor"), [[0, "#6a4a2a"], [0.5, "#3a2412"], [1, "#150c07"]]),
    lin(u("beam"), [[0, "#ffe9b0", 0.55], [1, "#ffe9b0", 0]], 0, 0, 0, 1),
    rad(u("amb"), [[0, "#ffb060", 0.5], [0.6, "#ff8a30", 0.15], [1, "#ff8a30", 0]]),
    rad(u("dk"), [[0.35, "#000", 0], [1, "#000", 0.7]]),
  );
  let o = d + `<rect width="100" height="110" fill="#120a06"/>`;
  const Z = [1, 1.5, 2.2, 3.2, 4.6];
  const fx = (z) => ({ x: 50 - 50 / z, t: 46 - 54 / z, b: 46 + 58 / z });
  const gx = (z) => ({ x: 50 + 50 / z, t: 46 - 54 / z, b: 46 + 58 / z });
  // ceiling & floor
  o += P("M0 -8L100 -8L61 35L39 35Z", `url(#${u("ceil")})`) + P("M0 104L100 104L61 58.6L39 58.6Z", `url(#${u("floor")})`);
  // floor flagstones
  let fl = "";
  for (let k = 0; k < 14; k++) { const t = k / 13, x = lerp(-30, 130, t), xf = lerp(39, 61, t); fl += `M${f(x)} 118L${f(xf)} 58.6`; }
  for (let k = 0; k < 9; k++) { const y = 58.6 + 50 * Math.pow(k / 8, 1.9); fl += `M0 ${f(y)}H100`; }
  o += stroke(fl, "#000", 0.35, 0.5);
  // far wall + great window
  o += P("M39 34L61 34L61 58.6L39 58.6Z", "#2a170c") + C(50, 44, 26, `url(#${u("win")})`, 'opacity=".95"');
  o += P("M44.5 56L44.5 41C44.5 35 55.5 35 55.5 41L55.5 56Z", "#fff0c4") + stroke("M50 36V56M44.5 44H55.5M44.5 50H55.5", "#3a2210", 0.5, 0.9) + stroke("M44.5 56L44.5 41C44.5 35 55.5 35 55.5 41L55.5 56", "#5a3a1c", 0.9, 1);
  // light beams falling to the floor
  o += P("M45 52L55 52L84 110L22 110Z", `url(#${u("beam")})`, 'opacity=".45"') + P("M47 52L50 52L56 110L40 110Z", `url(#${u("beam")})`, 'opacity=".35"');
  // shelves
  for (let k = 0; k < 4; k++) {
    const rows = k < 2 ? 6 : 5;
    const sr = [1, 4].filter((q) => q < rows);
    o += bay(10 + k, fx(Z[k]), fx(Z[k + 1]), rows, BOOKS, k % 2 ? [1, 3] : sr);
    o += bay(20 + k, gx(Z[k]), gx(Z[k + 1]), rows, BOOKS, k % 2 ? sr : [1, 3]);
    // darkness grows with distance
    o += P(quad([fx(Z[k]).x, fx(Z[k]).t], [fx(Z[k + 1]).x, fx(Z[k + 1]).t], [fx(Z[k + 1]).x, fx(Z[k + 1]).b], [fx(Z[k]).x, fx(Z[k]).b]), "#2a1408", `opacity="${f(0.08 * k)}"`);
    o += P(quad([gx(Z[k]).x, gx(Z[k]).t], [gx(Z[k + 1]).x, gx(Z[k + 1]).t], [gx(Z[k + 1]).x, gx(Z[k + 1]).b], [gx(Z[k]).x, gx(Z[k]).b]), "#2a1408", `opacity="${f(0.08 * k)}"`);
    // pilaster at the near end of the bay
    const a = fx(Z[k]), b = gx(Z[k]), wd = 2.6 / Z[k];
    o += P(quad([a.x, a.t], [a.x + wd, a.t], [a.x + wd, a.b], [a.x, a.b]), "#3a2514") + P(quad([b.x - wd, b.t], [b.x, b.t], [b.x, b.b], [b.x - wd, b.b]), "#3a2514");
    // arch across the hall
    o += stroke(`M${f(a.x + wd)} ${f(a.t + 4 / Z[k])}Q50 ${f(a.t - 12 / Z[k])} ${f(b.x - wd)} ${f(a.t + 4 / Z[k])}`, "#6a4424", 2.2 / Z[k], 0.95);
  }
  o += P(quad([0, -8], [50 - 50 / 4.6, 34], [50 - 50 / 4.6, 58.6], [0, 104]), "#000", 'opacity=".12"');
  // hanging lamps
  for (const [lx, ly, s] of [[50, 14, 1], [50, 28, 0.6]]) o += L(lx, ly - 20, lx, ly, "#2a1a0c", 0.4) + C(lx, ly + 1, 7 * s, `url(#${u("cg")})`) + P(`M${lx - 2 * s} ${ly}L${lx + 2 * s} ${ly}L${lx + 1.2 * s} ${ly + 3 * s}L${lx - 1.2 * s} ${ly + 3 * s}Z`, "#b8903a") + flame(lx, ly, 3 * s, "#ff9a2a", "#fff0a0");
  // the scribe, seen from the front behind a long table
  o += E(50, 74, 30, 5, "#000", 'opacity=".35"');
  o += P("M43 77C42 68 44 62 50 62C56 62 58 68 57 77Z", "#5a2a22") + P("M50 62C56 62 58 68 57 77L54 77C55 70 54 66 50 62Z", "#000", 'opacity=".35"') + P("M44 63C46 61 54 61 56 63", "#8a4a38");
  o += C(50, 58, 3, "#c79a76") + P("M47 57C47 52 53 52 53 57C53 60 51 62 50 64C49 62 47 60 47 57Z", "#f2ecdc") + P("M46.4 56C47 52 53 52 53.6 56C52 54 48 54 46.4 56Z", "#ddd") + P("M47.4 56.4h2v.6h-2zM50.6 56.4h2v.6h-2z", "#2a1a0c", 'opacity=".7"');
  o += P("M45 66C43 70 44 76 47 77L50 74Z", "#7a3a2a") + P("M55 66C57 70 56 76 53 77L50 74Z", "#7a3a2a");
  // table top & front
  o += P("M20 84L80 84L70 74L30 74Z", "#6a4222") + P("M20 84L80 84L80 90L20 90Z", "#3a2212") + P("M20 84L80 84", "#e8b878", 'stroke-width=".4"') + P("M30 74L70 74", "#f2c88a", 'stroke-width=".3" opacity=".5"');
  o += stroke("M24 87H76", "#000", 0.3, 0.4) + E(50, 78, 22, 3.4, `url(#${u("amb")})`);
  // open tome, scroll, quills and candles on the table
  o += P("M40 80L49.6 80L49.2 75.6L41 75.6Z", "#f0dcae") + P("M50.4 80L60 80L59 75.6L50.8 75.6Z", "#f8e8bc") + stroke("M50 75.6L50 80", "#5a3a1a", 0.4, 0.8) + stroke("M42 77H48M42 78.4H47M52 77H58M52 78.4H57", "#6a4a2a", 0.25, 0.6);
  o += P("M28 80L38 80L38.6 78L28.6 78Z", "#d9b98a") + E(28.3, 79, 0.9, 1.1, "#c49a68") + E(28.3, 79, 0.4, 0.5, "#6a4326") + stroke("M38 79.5Q40 78 41 79", "#8a2a1a", 0.4, 0.7);
  o += candle(u, 35, 76, 3, 1) + candle(u, 64, 77, 3.6, 1) + candle(u, 70, 82, 2.4, 0.9);
  o += P("M66 82L71 80L72 81L67 83Z", "#4a3a2a") + L(66.5, 82.6, 61, 79.5, "#efe6cf", 0.4);
  // foreground: ladder and stacked tomes
  o += P("M-2 112L8 50L11 50L2 112Z", "#150c07") + P("M12 112L20 52L23 52L16 112Z", "#150c07") + stroke("M5 80L18 80M3 92L16 92M6 68L20 68M8 56L21 56", "#150c07", 1.4, 1) + stroke("M8 50L11 50", "#c28a4a", 0.4, 0.5);
  o += P("M78 100L100 100L100 112L78 112Z", "#150b07") + P("M80 100L98 100L98 95L82 95Z", "#5a1f1a") + P("M82 95L96 95L96 90.5L84 90.5Z", "#2e4a3a") + P("M80 100L98 100L98 98.6L80 98.6Z", "#d8b05a", 'opacity=".6"') + stroke("M82 95L96 95", "#e8a878", 0.3, 0.5) + stroke("M84 90.5L96 90.5", "#a8d8b8", 0.3, 0.4);
  o += E(50, 66, 60, 40, `url(#${u("amb")})`, 'opacity=".4"');
  // motes
  const rr = rng(77);
  for (let i = 0; i < 40; i++) o += C(30 + rr() * 40, 38 + rr() * 52, 0.18 + rr() * 0.3, "#ffe7a8", `opacity="${f(0.3 + rr() * 0.6)}"`);
  o += E(50, 55, 80, 80, `url(#${u("dk")})`, 'opacity=".6"');
  return finish(o, { vig: 1, grain: 1, bottom: 0.6 });
};

function scribeBust(u, flip) {
  // an old scribe seen in profile to the right at origin = chest centre; ~ 40 units tall including head.
  return G(
    // robe and sleeve
    P("M-14 40C-14 20 -10 8 -2 6C4 5 10 8 12 14C16 24 16 34 14 40Z", `url(#${u("robe")})`) +
      P("M-14 40C-14 20 -10 8 -2 6C-8 16 -8 28 -6 40Z", "#ffb878", 'opacity=".22"') + P("M8 10C14 16 16 26 14 40L9 40C11 30 11 20 8 10Z", "#000", 'opacity=".35"') +
      stroke("M-8 14C-6 24 -6 32 -5 40M2 10C4 22 4 32 4 40", "#1a0a06", 0.35, 0.5) +
      P("M-3 5L5 5L4 10C2 12 -1 12 -3 10Z", "#e8dcc0") + // collar
      // neck + head
      P("M-1 -2L4 -2L4.6 6L-1 6Z", "#a87a58") +
      P("M-2 -14C0 -17 6 -16 7.6 -11C8.6 -8 8.2 -4.4 7 -2.4C5.6 -0.4 3 0.6 0.6 0.2C-1.6 -0.4 -3 -2.4 -3.2 -5.4C-3.4 -9 -3.2 -12 -2 -14Z", `url(#${u("skin")})`) +
      // hooked nose, brow, eye
      P("M7.6 -8.2C9.4 -7.6 10 -5.4 8.6 -4.4C8 -4 7.4 -4.2 7.2 -4.6Z", "#c08a62") + P("M3.4 -9.8C5 -10.6 6.8 -10.2 7.6 -9.2C6 -9 4.6 -9 3.4 -9.8Z", "#d8d2c0") + E(5.6, -8.2, 0.7, 0.4, "#1a0c06") + C(5.9, -8.3, 0.18, "#fff") +
      stroke("M3 -6C3.6 -4.8 4.4 -4.4 5.4 -4.6", "#7a4a30", 0.25, 0.6) +
      // skullcap, hair, long beard
      P("M-3.4 -9C-3.6 -15 1 -18 5 -16.6C7.4 -15.6 8 -13 7.6 -11.4C5 -13.4 1 -13.6 -3 -9Z", "#6a2a22") + stroke("M-3 -10C0 -15 4 -16 7 -13", "#c06a58", 0.4, 0.7) +
      P("M-3.2 -9C-4.8 -6 -4.4 -1 -3.6 1C-2.6 -1 -2.4 -5 -2.4 -8Z", "#e8e4d8") +
      P("M2 -3C5 -3 7.6 -3.4 8 -1C7.4 6 6 14 2 20C-2 16 -3 8 -2.6 -2C-1.4 -3 0.6 -3.6 2 -3Z", "#f4f0e4") +
      P("M-2.6 -2C-3 8 -2 16 2 20C-1 10 0 2 1 -3Z", "#aaa498", 'opacity=".5"') + stroke("M3 0C3.6 6 3 12 1.5 17M5.4 -1C6 4 5 10 3.5 14", "#bdb6a4", 0.25, 0.6) +
      P("M3.4 -3.4C5 -4.2 6.6 -3.8 7.4 -3.2C5.8 -2.6 4.4 -2.6 3.4 -3.4Z", "#f4f0e4"),
    flip ? "scale(-1 1)" : "",
  );
}

SCENES["archives-2"] = () => {
  const u = ids("ar2");
  const d = defs(
    rad(u("cg"), [[0, "#ffd890", 0.8], [0.3, "#ff9a3a", 0.3], [1, "#ff9a3a", 0]]),
    lin(u("robe"), [[0, "#7a2e24"], [0.6, "#4a1a16"], [1, "#230d0b"]], 0, 0, 1, 1),
    lin(u("skin"), [[0, "#f0c49a"], [1, "#a87050"]], 0, 0, 1, 1),
    lin(u("beam"), [[0, "#fff0c4", 0.75], [1, "#ffd88a", 0]], 0, 0, 1, 1),
    rad(u("win"), [[0, "#fff6d8", 1], [0.4, "#ffd88a", 0.55], [1, "#ffb050", 0]]),
    lin(u("scr"), [[0, "#f6e6bc"], [1, "#c8a470"]], 0, 0, 1, 0),
    rad(u("dk"), [[0.3, "#000", 0], [1, "#000", 0.7]]),
  );
  let o = d + `<rect width="100" height="110" fill="#150b07"/>`;
  // flat, tall shelves stretching across the whole back wall, with a gallery rail
  for (let k = 0; k < 4; k++) o += bay(40 + k, { x: k * 25, t: 0, b: 98 }, { x: k * 25 + 24.4, t: 0, b: 98 }, 7, BOOKS, k === 1 ? [1, 3, 5] : k === 3 ? [2, 4] : []);
  o += stroke("M25 0V98M50 0V98M75 0V98", "#3a2210", 1.8, 1) + stroke("M0 24H100", "#5a3818", 1.6, 1) + stroke("M0 24.8H100", "#d8a060", 0.3, 0.6);
  // tall arched window on the right with beams
  o += P("M64 70L64 20C64 4 92 4 92 20L92 70Z", "#2a170c") + C(78, 36, 40, `url(#${u("win")})`, 'opacity=".9"');
  o += P("M67 70L67 21C67 8 89 8 89 21L89 70Z", "#fff0c4") + stroke("M78 8V70M67 30H89M67 46H89M67 58H89", "#3a2210", 0.8, 1) + stroke("M67 70L67 21C67 8 89 8 89 21L89 70", "#5a3a1c", 1.4, 1);
  o += P("M67 66L89 66L60 110L8 110Z", `url(#${u("beam")})`, 'opacity=".38"') + P("M72 66L80 66L42 110L26 110Z", `url(#${u("beam")})`, 'opacity=".3"');
  // the scribe, standing behind a sloped lectern
  o += G(scribeBust(u, false), "translate(37 46) scale(1.12)");
  o += P("M4 84L60 84L55 75L10 75Z", "#6a4222") + P("M4 84L60 84L60 110L4 110Z", "#3a2212") + stroke("M4 84L60 84", "#f2c88a", 0.5, 0.7) + stroke("M12 75L55 75", "#f2c88a", 0.4, 0.5) + stroke("M6 90H58M6 98H58", "#000", 0.3, 0.4);
  // the page, with a tail that unrolls over the edge and curls
  o += P("M16 76L50 76L51.4 84C47 85 45 88 46 92C47 97 42 101 36 100C32 99 28 101 25 98C22 95 26 90 28 88L28 84.4L15 84Z", `url(#${u("scr")})`);
  o += stroke("M20 78.6H46M20 81.4H47M30 86.6H44M30 89.4H42", "#5a3a1a", 0.32, 0.55) + stroke("M16 76L15 84", "#fff6d8", 0.3, 0.5) + stroke("M46 92C47 97 42 101 36 100", "#8a6a3a", 0.4, 0.5) + P("M44 79.5l3.2 0.6l-0.4 1.6l-3 -0.5Z", "#9a2a1a");
  o += E(16, 80, 1.2, 4.4, "#c8a470") + E(16, 80, 0.6, 2.4, "#6a4326");
  // his hands
  o += P("M37 68C41 66 47 66 49 69L48 75L39 75Z", `url(#${u("skin")})`) + P("M29 70C33 68 38 68 40 70L39 75L30 75Z", `url(#${u("skin")})`) + stroke("M39 72L47 72M31 73L38 73", "#7a4a30", 0.3, 0.5);
  o += candle(u, 9, 75, 6, 1) + P("M5.5 76L12.5 76L12 77.4L6 77.4Z", "#b8903a") + candle(u, 56, 75, 4, 0.8);
  o += P("M52 77L58 74L59 75L53 78.4Z", "#4a3a2a") + L(52.4, 77.6, 47, 74.4, "#efe6cf", 0.4);
  // foreground tomes, bottom right
  o += P("M64 96L100 96L100 112L64 112Z", "#140a06") + P("M66 96L98 96L98 90L68 90Z", "#7a1f1a") + P("M68 90L96 90L96 84.6L69 84.6Z", "#1f3a5c") + P("M66 96L98 96L98 94.4L66 94.4Z", "#d8b05a", 'opacity=".7"') + stroke("M68 90L96 90", "#f0a888", 0.3, 0.5) + stroke("M70 84.6L94 84.6", "#a8c8f0", 0.3, 0.4);
  o += E(14, 76, 24, 16, `url(#${u("cg")})`, 'opacity=".6"');
  const rr = rng(78);
  for (let i = 0; i < 46; i++) o += C(20 + rr() * 70, 12 + rr() * 76, 0.18 + rr() * 0.3, "#ffe7a8", `opacity="${f(0.3 + rr() * 0.6)}"`);
  o += E(50, 55, 80, 80, `url(#${u("dk")})`, 'opacity=".55"');
  return finish(o, { vig: 1, grain: 1, bottom: 0.7 });
};

// =======================================================================================================
// Prince Imrahil (two views)
// =======================================================================================================
const knightDefs = (u, lightx = 0) => defs(
  lin(u("steel"), [[0, "#f3f6fb"], [0.35, "#aeb8c8"], [0.7, "#5e6a82"], [1, "#2c3448"]], lightx, 0, 1 - lightx, 1),
  lin(u("blue"), [[0, "#3f66b8"], [0.5, "#27427e"], [1, "#101d44"]], 0, 0, 1, 1),
  lin(u("cloak"), [[0, "#3a5fb0"], [0.5, "#1f3770"], [1, "#0c1636"]], 0, 0, 1, 1),
  lin(u("skin"), [[0, "#f0c8a0"], [0.6, "#c38c64"], [1, "#7a4a30"]], 0, 0, 1, 1),
  lin(u("blade"), [[0, "#ffffff"], [0.5, "#c8d0de"], [1, "#6a7488"]], 0, 0, 1, 0),
);
// Head of Imrahil in 3/4 view looking right, at the origin (face ~ 11 units tall), with the swan-wing helm.
function imrahilHead(u, tilt = 0) {
  return G(
    // far wing
    P("M-1 -9C-8 -16 -14 -20 -22 -19C-17 -16 -14 -13 -12 -10C-17 -11 -20 -9 -23 -5C-17 -5 -13 -4 -9 -3Z", "#6a7488") +
      // neck and hair under the helm
      P("M-2.6 4L3 4L3.6 10L-3.4 10Z", "#a87454") + P("M-5.8 -3C-6.8 1 -6 5 -4 7C-4 3 -3.4 0 -3 -3Z", "#2a1a14") +
      // face
      P("M-4.4 -3C-4.4 -8 -0.6 -9.6 2.6 -9C5.6 -8.4 6.4 -5.4 6 -2.4C5.8 -0.4 5.2 1.4 4.2 2.8C2.8 5.2 0.4 6.4 -1.6 5.8C-3.4 5 -4.4 2 -4.4 -3Z", `url(#${u("skin")})`) +
      P("M3.8 -8.6C6 -8 6.8 -5 6.2 -2.4C5.8 -0.2 5.2 1.6 4.2 2.8C5.6 -0.6 5.4 -4.6 3.8 -8.6Z", "#4a2a1a", 'opacity=".35"') +
      // nose, eyes, brow, mouth
      P("M5.2 -3.4C6.6 -2.4 7.4 -1.4 6.4 -0.4C5.8 0 5 -0.2 4.6 -0.8Z", "#d9a47c") +
      P("M-1.2 -4.6C0.4 -5.6 2.4 -5.6 3.8 -4.8C2.4 -4.4 0.6 -4.3 -1.2 -4.6Z", "#1c120d") + E(1.6, -3.7, 0.75, 0.4, "#1a1a22") + C(1.9, -3.8, 0.16, "#fff", 'opacity=".8"') +
      stroke("M0.4 0.8C1.8 1.4 3.4 1.2 4.2 0.6", "#6a3a2a", 0.3, 0.8) +
      // short dark beard
      P("M-4.4 -1C-4.6 3 -3 6 -0.4 6.8C2.4 6.8 4.2 4.8 5 2.4C3.2 3 1.6 2.4 0.4 1.4C-1 2.4 -2.8 2.6 -4.4 -1Z", "#2a1a14") +
      // dome
      P("M-6.4 -4C-7 -11 -3.6 -14.6 0.8 -14.6C5.4 -14.6 7 -11 6.4 -7C4 -9 0 -9.2 -3.6 -7.4C-5 -6.6 -5.8 -5.4 -6.4 -4Z", `url(#${u("steel")})`) +
      stroke("M-5.8 -6C-6.2 -11 -3 -14 0.8 -14", "#fff", 0.45, 0.75) + stroke("M-6.2 -4.4C-3 -7.6 2 -9 6.4 -7.2", "#1a2234", 0.45, 0.8) +
      // nose guard
      P("M3 -9.2L4 -9.2L4.4 -4L3.4 -4Z", "#aeb8c8") +
      // near wing (swept back and up)
      P("M-3 -11C-10 -21 -18 -26 -27 -24C-22 -21 -19 -18 -17 -14C-22 -15 -26 -12 -29 -8C-22 -8 -17 -7 -12 -5C-9 -6 -6 -8 -3 -9Z", `url(#${u("steel")})`) +
      stroke("M-3 -11C-10 -20 -17 -24 -26 -23M-5 -9.6C-11 -15 -17 -17 -24 -15.4M-6 -8C-12 -11 -18 -11 -26 -8.8", "#2c3448", 0.3, 0.7) +
      stroke("M-3.4 -11.4C-10 -21 -17 -25 -26 -23.8", "#fff", 0.35, 0.8),
    tilt ? `rotate(${tilt})` : "",
  );
}
function swan(x, y, s, col = "#e6ecf6") {
  const neck = "M3 -1C6.4 -2 7 -6 4.6 -8C3 -9.4 3.6 -11 5.4 -10.6";
  return G(
    stroke(neck, "#3a4a70", 2.4, 1) + stroke(neck, col, 1.5, 1) +
      PS("M-7.4 3.4C-8.6 -1.4 -3.4 -4 1 -3.2C4 -2.6 5 0 4 2.6C2 4.8 -3 5.2 -7.4 3.4Z", col, "#3a4a70", 0.5) +
      PS("M-6 0C-3.4 -4.4 1 -5.4 3 -3.4C0 -3.2 -2 -1.4 -5 1.4Z", "#fff", "#8a96ac", 0.3) +
      stroke("M-3 0C-1 -1 1 -1 2.4 -0.4M-4.4 1.6C-2 0.8 0 0.8 2 1.4", "#8a96ac", 0.25, 0.8) +
      C(5.6, -10.6, 1, col) + P("M6.4 -10.9L9 -10.2L6.5 -9.8Z", "#e8a030") + C(5.8, -10.9, 0.22, "#1a1a22"),
    `translate(${x} ${y}) scale(${s})`,
  );
}
// Full figure (design height 100, feet at 0, facing right). pose "plant": hands on the pommel of a planted sword; "raise": sword held aloft.
function imrahilFigure(u, pose) {
  const raise = pose === "raise";
  let o = "";
  // cloak
  o += raise
    ? P("M-8 -80C-22 -76 -38 -62 -52 -34C-46 -36 -42 -33 -38 -26C-34 -30 -30 -26 -28 -20C-22 -26 -16 -20 -12 -16C-10 -34 -6 -56 0 -76Z", `url(#${u("cloak")})`) + stroke("M-10 -74C-20 -62 -30 -48 -38 -32M-6 -70C-12 -56 -20 -42 -28 -28M-3 -66C-6 -52 -10 -40 -14 -26", "#0a1230", 0.45, 0.55) + stroke("M-9 -78C-22 -74 -36 -62 -50 -35", "#8aa8f0", 0.35, 0.6)
    : P("M-8 -80C-18 -72 -30 -48 -36 -8C-30 -12 -25 -6 -20 -2C-17 -8 -12 -4 -9 -2C-9 -26 -6 -56 0 -76Z", `url(#${u("cloak")})`) + stroke("M-9 -74C-16 -58 -24 -38 -30 -14M-6 -68C-10 -52 -15 -34 -18 -12", "#0a1230", 0.45, 0.55) + stroke("M-9 -78C-18 -70 -28 -48 -35 -10", "#8aa8f0", 0.35, 0.6);
  // legs
  const legs = raise
    ? P("M-4 -44L-14 -44L-24 -22L-30 -3L-22 -1L-18 -4L-8 -24Z", `url(#${u("steel")})`) + P("M2 -44L12 -44L12 -26L18 -8L16 -2L6 -2L4 -10L0 -26Z", `url(#${u("steel")})`) + P("M-30 -3L-22 -1L-20 2L-32 3Z", "#241810") + P("M6 -2L16 -2L22 1L6 2Z", "#241810") + stroke("M12 -44L12 -26L18 -8", "#fff", 0.4, 0.6) + stroke("M-24 -22L-30 -3", "#fff", 0.4, 0.5) + C(13, -25, 2.2, "#c0cadc") + C(-24, -22, 2, "#c0cadc")
    : P("M-10 -44L-2 -44L-3 -4L-11 -4Z", `url(#${u("steel")})`) + P("M2 -44L10 -44L11 -4L3 -4Z", `url(#${u("steel")})`) + P("M-12 -4L-3 -4L-1 0L-14 1Z", "#241810") + P("M2 -4L11 -4L15 0L2 1Z", "#241810") + stroke("M3.4 -42L3.6 -6M-9.4 -42L-9.6 -6", "#fff", 0.4, 0.55) + C(7, -24, 2.2, "#c0cadc") + C(-6.5, -24, 2.2, "#c0cadc") + P("M2 -44L10 -44L11 -4L8 -4L8 -44Z", "#000", 'opacity=".2"');
  o += legs;
  // mail skirt + surcoat
  const sw = raise ? 3 : 0;
  o += P(`M-12 -45C-13 -55 -12 -66 -12 -78L12 -78C13 -66 13 -55 13 -45L${15 + sw} -39C6 -37 -6 -37 -${15} -39Z`, `url(#${u("blue")})`);
  o += P("M-13 -41L14 -41L15 -38C6 -36 -6 -36 -15 -38Z", "#aeb8c8") + stroke("M-14 -40C-4 -38.6 6 -38.6 15 -40", "#fff", 0.35, 0.7);
  o += P("M5 -78L12 -78C13 -66 13 -55 13 -45L15 -39C10 -38 6 -37.6 3 -38C5 -52 6 -66 5 -78Z", "#000", 'opacity=".3"') + P("M-12 -78C-13 -66 -12 -56 -13 -45L-8 -45C-9 -56 -9 -68 -8 -78Z", "#7aa0e8", 'opacity=".22"');
  o += stroke("M-6 -66C-6 -56 -7 -48 -8 -41M2 -66C2 -56 2 -48 2 -40M8 -62C9 -54 9 -48 10 -41", "#0a1230", 0.4, 0.5);
  o += P("M-13 -57L13 -57L13.4 -53.4L-13 -53.4Z", "#2a180e") + R(-2.2, -57.6, 4.4, 5, "#d8a838", 0.8) + stroke("M-1 -56.6L1.4 -56.6", "#fff4c0", 0.3, 0.8);
  o += swan(0.4, -69, 0.8);
  // gorget + pauldrons
  o += P("M-8 -80C-5 -84 5 -84 8 -80L9 -77L-9 -77Z", `url(#${u("steel")})`);
  // arms
  if (raise) {
    // left arm on hip, right arm up with the sword
    o += P("M-12 -78C-20 -72 -20 -60 -14 -56L-10 -58C-14 -62 -14 -70 -8 -76Z", `url(#${u("steel")})`) + P("M-14 -56C-12 -54 -8 -54 -6 -56L-8 -59L-13 -58Z", "#8a96ac");
    o += P("M9 -78C16 -78 22 -86 24 -96L29 -95C28 -84 22 -74 13 -72Z", `url(#${u("steel")})`) + stroke("M12 -77C18 -78 23 -86 25 -95", "#fff", 0.4, 0.7) + stroke("M12 -73C18 -74 24 -82 28 -94", "#1a2234", 0.4, 0.6);
    o += P("M22 -97C22 -100 28 -101 30 -97L30 -92L23 -92Z", "#9aa4b8") + P("M23 -99C25 -101 28 -100 28 -98", "#e6ecf6", 'opacity=".7"');
    // sword upward leaning right
    o += `<g transform="translate(26 -98) rotate(24)">${P("M-1.6 0L1.6 0L1.2 -42L0 -46L-1.2 -42Z", `url(#${u("blade")})`)}${L(0, -2, 0, -40, "#fff", 0.35)}${R(-6.5, -0.8, 13, 2.2, "#d8a838", 1)}${R(-1, 1.2, 2, 6, "#3a2412")}${C(0, 8.4, 1.8, "#d8a838")}</g>`;
  } else {
    o += P("M-10 -78C-16 -74 -17 -66 -14 -60C-12 -56 -7 -54 -2 -53L-2 -57C-8 -58 -11 -62 -10 -68Z", `url(#${u("steel")})`) + P("M9 -78C15 -74 17 -68 13 -61C10 -57 6 -55 4 -53L2 -57C7 -60 9 -64 8 -70Z", `url(#${u("steel")})`);
    o += stroke("M-11 -76C-15 -72 -15 -66 -13 -62", "#fff", 0.4, 0.7) + stroke("M12 -74C14 -70 13 -64 10 -60", "#fff", 0.4, 0.6);
    o += P("M-4 -56C-4 -59 4 -60 6 -57L7 -53L-3 -52Z", "#9aa4b8") + P("M-3 -58C0 -59.6 4 -59 5 -57.4", "#e6ecf6", 'opacity=".7"');
    // planted sword
    o += P("M0.6 -50.6L4.6 -50.6L3.8 -0.4L2.6 3L1.4 -0.4Z", `url(#${u("blade")})`) + L(2.6, -49, 2.6, -2, "#fff", 0.35) + R(-5.4, -55.6, 15.6, 2.4, "#d8a838", 1) + R(1.6, -62.6, 2, 7, "#3a2412") + C(2.6, -64, 2.2, "#d8a838") + stroke("M-5 -55H10", "#fff4c0", 0.3, 0.7);
    o += P("M-5 -57C-3 -59 1 -59 2 -57L2 -54L-4 -54Z", "#aab4c6") + P("M2.4 -57.4C4 -59 8 -59 9 -57L8 -54L2.4 -54Z", "#aab4c6");
  }
  // pauldrons
  o += P("M-16 -80C-16 -86 -8 -86 -6 -80L-8 -74C-12 -72 -17 -74 -16 -80Z", `url(#${u("steel")})`) + P("M16 -80C16 -86 8 -86 6 -80L8 -74C12 -72 17 -74 16 -80Z", `url(#${u("steel")})`) + stroke("M-14.6 -83C-12 -85 -9 -85 -7 -82M14.6 -83C12 -85 9 -85 7 -82", "#fff", 0.4, 0.9);
  o += G(imrahilHead(u, raise ? -6 : 0), `translate(${raise ? 3 : 1} -90)`);
  return o;
}

SCENES["imrahil-1"] = () => {
  const u = ids("im1");
  const d = defs(
    lin(u("sky"), [[0, "#251c4a"], [0.35, "#8a3a5a"], [0.7, "#e87a4a"], [1, "#ffc878"]]),
    rad(u("sun"), [[0, "#fff4c0", 1], [0.2, "#ffd488", 0.6], [1, "#ff9a4a", 0]]),
    lin(u("stone"), [[0, "#d6c8b8"], [0.5, "#8a7a74"], [1, "#2a2230"]], 0, 0, 1, 1),
    lin(u("white"), [[0, "#fff0d8"], [0.5, "#d8b8a0"], [1, "#6a5a7a"]], 1, 0, 0, 1),
    lin(u("par"), [[0, "#9a8478"], [0.4, "#5a4a52"], [1, "#1a1420"]], 0, 0, 0.4, 1),
    rad(u("fire"), [[0, "#ff7a2a", 0.6], [1, "#ff4a1a", 0]]),
    knightDefs(u, 0).replace(/^<defs>|<\/defs>$/g, ""),
  );
  let o = `<defs>${d.replace(/^<defs>|<\/defs>$/g, "")}</defs>`.replace("</defs><defs>", "");
  o = o + `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  o += C(14, 56, 40, `url(#${u("sun")})`) + C(14, 56, 6, "#fff6d0") + rays(14, 56, 14, "#ffd890", 0.07, 120, 0.4);
  o += K.clouds(5, 24, 6, "#5a2a4a", 0.55, 1.4) + K.clouds(6, 40, 5, "#ffb070", 0.35, 1.2) + hatch(2, 0, 4, 100, 50, 30, 10, 4, "#ffd8a0", 0.1, 0.5);
  // Mindolluin behind the city
  o += K.ridge(31, 36, 14, "#4a3858", { rim: "#ffc89a", bottom: 70, n: 6 });
 
  o += mist(u("m1"), 38, 20, "#ffb88a", 0.35);
  // the White City on its tiers (left of centre)
  const tier = (x0, x1, y, h, col, k) => P(`M${x0} ${y + h}L${x0} ${y}L${x1} ${y}L${x1} ${y + h}Z`, col) + stroke(`M${x0} ${y}H${x1}`, "#fff0d8", 0.5, 0.8);
  o += P("M0 74L0 50C12 46 30 40 50 40L70 42L70 76Z", `url(#${u("white")})`);
  o += tier(2, 66, 56, 22, "#c8b0a0") + tier(6, 56, 48, 10, "#d6c0b0") + tier(14, 48, 42, 8, "#e0cab8");
  // Tower of Ecthelion
  o += P("M24 46L24 8L26 6L30 6L32 8L32 46Z", `url(#${u("white")})`) + P("M23 8L28 -2L33 8Z", "#f0dcc8") + P("M28 -2L33 8L28 8Z", "#8a7088", 'opacity=".5"') + stroke("M24 12H32M24 22H32M24 32H32", "#6a5a6a", 0.3, 0.5) + P("M26.6 14h2.8v5h-2.8z", "#3a2a40");
  for (const [x, y, w, h] of [[8, 44, 7, 14], [16, 38, 6, 10], [38, 38, 8, 8], [48, 42, 8, 10], [58, 48, 6, 10]]) o += P(`M${x} ${y + h}L${x} ${y}L${x + w / 2} ${y - 3}L${x + w} ${y}L${x + w} ${y + h}Z`, "#e6d0bc") + P(`M${x + w * 0.6} ${y + h}L${x + w * 0.6} ${y - 1}L${x + w} ${y}L${x + w} ${y + h}Z`, "#7a6478", 'opacity=".45"') + R(x + w / 2 - 0.6, y + 2, 1.2, 3, "#3a2a40");
  o += hatch(7, 0, 42, 70, 36, 40, 3, 90, "#6a5a7a", 0.3, 0.3) + mist(u("m2"), 56, 16, "#ffa878", 0.4);
  // far plain with burning fires and smoke
  o += P("M0 78L100 78L100 92L0 92Z", "#3a2230") + E(80, 80, 26, 4, `url(#${u("fire")})`);
  for (const [x, y, hh] of [[70, 80, 5], [84, 79, 6], [94, 81, 4], [60, 82, 3]]) o += flame(x, y, hh, "#ff6a1a", "#ffd45a") + P(`M${x - 1} ${y - hh}C${x - 6} ${y - hh - 8} ${x + 6} ${y - hh - 14} ${x + 1} ${y - hh - 24}C${x + 8} ${y - hh - 14} ${x + 2} ${y - hh - 8} ${x + 3} ${y - hh}Z`, "#2a1c2e", 'opacity=".5"');
  // the knight, behind the parapet
  o += `<g transform="translate(66 96) scale(0.82)">${imrahilFigure(u, "plant")}</g>`;
  o += E(66, 80, 22, 24, "#ff9a4a", 'opacity=".07"');
  // parapet with merlons in front
  o += P("M0 84L100 84L100 112L0 112Z", `url(#${u("par")})`) + stroke("M0 92H100M0 100H100", "#0c0810", 0.45, 0.7) + stroke("M12 84V92M30 92V100M48 84V92M66 92V100M84 84V92", "#0c0810", 0.4, 0.7);
  for (const x of [-4, 28, 60, 90]) o += P(`M${x} 84L${x} 74L${x + 18} 74L${x + 18} 84Z`, `url(#${u("par")})`) + stroke(`M${x} 74H${x + 18}`, "#ffd8b0", 0.5, 0.8) + stroke(`M${x} 74V84`, "#ffc898", 0.3, 0.6) + P(`M${x + 12} 74L${x + 18} 74L${x + 18} 84L${x + 12} 84Z`, "#000", 'opacity=".3"');
  o += hatch(33, 0, 84, 100, 28, 60, 3, -10, "#e0b890", 0.14, 0.3);
  o += P("M-2 84L-2 74L6 74L6 84Z", "#3a2a30") + mist(u("m3"), 70, 12, "#ffa878", 0.22);
  const rr = rng(31);
  for (let i = 0; i < 18; i++) o += C(rr() * 100, 50 + rr() * 40, 0.2 + rr() * 0.3, "#ffc878", `opacity="${f(0.3 + rr() * 0.6)}"`);
  // distant birds
  o += stroke("M44 16q2 -2 4 0q2 -2 4 0M52 24q1.5 -1.5 3 0q1.5 -1.5 3 0M36 22q1.5 -1.5 3 0", "#2a1830", 0.4, 0.8);
  return finish(o, { vig: 1, grain: 1, bottom: 0.7 });
};

SCENES["imrahil-2"] = () => {
  const u = ids("im2");
  const d = defs(
    lin(u("sky"), [[0, "#2c3a74"], [0.4, "#8a6a9a"], [0.7, "#f2a888"], [1, "#ffe0a0"]]),
    rad(u("sun"), [[0, "#fffbe0", 1], [0.2, "#ffe8a0", 0.6], [1, "#ffc870", 0]]),
    lin(u("grass"), [[0, "#6a7a3a"], [0.5, "#3a4a24"], [1, "#141a0c"]]),
    lin(u("flag"), [[0, "#4a72c8"], [0.6, "#27427e"], [1, "#101d44"]], 0, 0, 1, 1),
    knightDefs(u, 1).replace(/^<defs>|<\/defs>$/g, ""),
  );
  let o = `<defs>${d.replace(/^<defs>|<\/defs>$/g, "")}</defs>` + `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  o += C(78, 50, 40, `url(#${u("sun")})`) + C(78, 50, 7, "#fffbe4") + rays(78, 50, 12, "#fff0b8", 0.09, 140, 0.4);
  o += K.clouds(11, 22, 6, "#6a4a7a", 0.5, 1.3) + K.clouds(12, 36, 5, "#ffd8a8", 0.4, 1.2) + hatch(4, 0, 6, 100, 44, 30, 10, -3, "#fff0d0", 0.1, 0.5);
  o += K.ridge(41, 54, 8, "#6a5a8a", { rim: "#ffd8c0", bottom: 70, n: 6 }) + mist(u("m1"), 52, 14, "#ffd0b0", 0.45) + K.ridge(42, 62, 5, "#4a4466", { bottom: 76, n: 6 });
  // charging riders on the plain, tiny
  const rd = rng(9);
  for (let i = 0; i < 14; i++) {
    const x = 50 + rd() * 50, y = 64 + rd() * 6, s = 0.7 + rd() * 0.4;
    o += `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">${P("M-3 0L3 0L2.4 -2.4L4.6 -4L3.4 -4.4L1 -3L-2.6 -3L-3.4 -1Z", "#2a2236")}${L(0, -3, 0, -9, "#2a2236", 0.5)}${P("M0 -9L-0.9 -12L0.9 -12Z", "#fff0c0")}${L(1, -6, 7, -14, "#2a2236", 0.35)}</g>`;
  }
  o += P("M0 70L100 70L100 112L0 112Z", `url(#${u("grass")})`) + mist(u("m2"), 66, 12, "#e8b890", 0.4);
  // dust and smoke in the distance
  o += E(70, 66, 30, 3, "#e8b890", 'opacity=".35"') + E(88, 62, 14, 2, "#e8b890", 'opacity=".3"');
  // banner of Dol Amroth on a tall pole, behind him
  o += L(90, 12, 90, 92, "#2a1c10", 1.2) + L(89.6, 12, 89.6, 92, "#c8a050", 0.3) + C(90, 11, 1.2, "#d8a838");
  o += P("M89.4 16C80 13 72 19 62 16C65 25 61 32 63 40C73 43 80 37 89.4 41Z", `url(#${u("flag")})`) + stroke("M88 21C80 18 72 24 64 21M88 36C80 34 72 38 64 36", "#0a1230", 0.4, 0.5) + stroke("M89.4 16C80 13 72 19 62 16", "#9ab8f8", 0.4, 0.7);
  o += swan(75, 31, 1.5, "#f0f4fc");
  // Imrahil, striding with the sword raised
  o += E(42, 102, 24, 2.6, "#0a0c06", 'opacity=".6"');
  o += `<g transform="translate(42 104) scale(0.7)">${imrahilFigure(u, "raise")}</g>`;
  o += E(52, 54, 18, 28, "#ffe0a0", 'opacity=".07"');
  // rim glow on the figure side facing the sun
  o += stroke("M60 58C66 72 70 84 66 96", "#fff0c0", 0.5, 0.4);
  // grass framing and dust
  o += reeds(61, -2, 100, 112, 70, 4, 12, "#0e1408", 0, "#8a9a50") + reeds(62, 0, 34, 112, 18, 8, 18, "#0a1006", 3) + reeds(63, 70, 100, 112, 18, 8, 18, "#0a1006", -3);
  const rr = rng(32);
  for (let i = 0; i < 30; i++) o += C(rr() * 100, 20 + rr() * 80, 0.2 + rr() * 0.35, "#ffe8b0", `opacity="${f(0.25 + rr() * 0.5)}"`);
  return finish(o, { vig: 1, grain: 1, bottom: 0.6 });
};

// =======================================================================================================
// The Nazgûl (two views)
// =======================================================================================================
// A pale mail glove, open hand, pointing right; origin at the wrist. ~ 10 units long.
function gauntlet(u, s = 1, rot = 0) {
  return G(
    P("M-2.4 -2.2L0.4 -2.6L0.4 2.6L-2.4 2.2Z", `url(#${u("mail")})`) +
      P("M0 -2.6C1.6 -3.4 3 -3.2 3.4 -2.2C4.6 -3.2 6 -3.6 6.6 -2.8C7 -2 6 -0.8 5 0C6.6 -0.2 8 -1 8.8 -0.2C9 0.6 7.6 1.4 6 1.8C7 2 8 2.6 7.8 3.2C7.2 3.8 5.6 3.6 4.2 3.2C3 3.6 1.4 3.4 0 2.6Z", `url(#${u("mail")})`) +
      hatch(4, 0, -3, 8, 6, 14, 0.8, 70, "#4a4668", 0.5, 0.2) +
      stroke("M0.4 -2.8C2 -3.6 4 -3.6 6.2 -3M3.4 -2C5 -2.2 7 -1.6 8.8 -0.6", "#fff", 0.3, 0.7),
    `rotate(${rot}) scale(${s})`,
  );
}
const nazDefs = (u) => defs(
  lin(u("robe"), [[0, "#3a3050"], [0.35, "#171226"], [1, "#050409"]], 0, 0, 1, 0.6),
  lin(u("mail"), [[0, "#f2f0ff"], [0.5, "#a8a4c8"], [1, "#5a5678"]], 0, 0, 1, 1),
  lin(u("steel"), [[0, "#e8e6ff"], [0.5, "#8c88b0"], [1, "#3a3656"]], 0, 0, 0, 1),
  rad(u("moon"), [[0, "#f4f2ff", 1], [0.16, "#d4d0f4", 0.55], [0.5, "#8a82c8", 0.18], [1, "#6a62b0", 0]]),
  rad(u("eye"), [[0, "#ff5a3a", 1], [0.4, "#ff2a1a", 0.6], [1, "#ff2a1a", 0]]),
);

// A rearing black horse facing left; origin at the hind hooves, ~ 85 units high. Red eyes, flared nostrils, flying mane.
function rearingHorse(u) {
  const body = `url(#${u("hcol")})`;
  const leg = (d, w, w2) => stroke(d, "#0a0812", w, 1) + stroke(d, "#0a0812", w2, 1) + stroke(d, "#8a86c0", 0.45, 0.7, 'transform="translate(-1.5 0)"');
  let o = "";
  // tail
  o += P("M22 -46C30 -44 38 -34 36 -22C35 -14 32 -10 30 -4C30 -14 28 -22 24 -30C22 -34 20 -40 20 -44Z", "#0e0b18") + stroke("M24 -42C32 -36 34 -24 32 -12", "#6a62a0", 0.4, 0.5);
  // hind legs
  o += leg("M16 -38C22 -30 24 -22 20 -14C18 -8 14 -4 12 0", 7, 4.5) + leg("M10 -34C10 -26 4 -22 2 -14C0 -8 -2 -4 -4 -1", 6, 4) + P("M8 0L16 0L18 -3L10 -4Z", "#07060d") + P("M-8 -1L0 -1L2 -4L-6 -4Z", "#07060d");
  // body
  o += P("M23 -46C26 -34 17 -24 6 -26C-3 -28 -9 -35 -11 -43C-13 -52 -8 -58 -2 -60C6 -60 15 -58 21 -54C24 -52 24 -49 23 -46Z", body);
  o += P("M23 -46C26 -34 17 -24 6 -26C12 -30 18 -36 17 -48C20 -52 22 -50 23 -46Z", "#000", 'opacity=".45"');
  o += stroke("M-9 -56C-4 -62 8 -62 20 -54", "#c8c4ff", 0.7, 0.85) + stroke("M-12 -46C-12 -36 -6 -28 4 -26", "#8a86c0", 0.4, 0.4);
  // neck, arching up
  o += P("M-9 -48C-17 -58 -19 -70 -17 -80L-5 -84C-4 -72 0 -64 6 -58Z", body) + P("M-9 -48C-17 -58 -19 -70 -17 -80L-14 -80C-14 -70 -12 -60 -6 -50Z", "#9a96d0", 'opacity=".3"');
  o += stroke("M-16 -80C-16 -70 -12 -58 -7 -50", "#c8c4ff", 0.45, 0.55);
  // mane, streaming back in the wind
  o += P("M-6 -84C0 -84 8 -76 10 -66C12 -70 18 -68 20 -62C14 -62 10 -56 8 -54C2 -58 -2 -64 -6 -70C-8 -74 -9 -80 -6 -84Z", "#0a0812") + stroke("M-4 -82C4 -80 10 -72 14 -64M-2 -76C4 -72 8 -66 12 -58", "#6a62a0", 0.35, 0.55);
  // foreleg pair, folded
  o += leg("M-10 -40C-18 -44 -26 -46 -30 -40C-32 -36 -30 -32 -30 -28", 6.5, 4) + leg("M-5 -36C-10 -42 -14 -48 -22 -48C-26 -46 -26 -42 -26 -38", 6, 3.8);
  o += P("M-34 -29L-27 -28L-27 -24L-35 -25Z", "#07060d") + P("M-30 -38L-23 -37L-23 -33L-31 -34Z", "#07060d");
  // head with the long face, down and forward
  o += P("M-15 -82C-22 -84 -30 -78 -36 -70C-39 -66 -40 -62 -38 -60C-35 -58 -32 -60 -30 -62C-26 -63 -21 -63 -16 -70C-12 -74 -12 -79 -15 -82Z", body) + stroke("M-16 -83C-24 -84 -32 -76 -38 -68", "#d8d4ff", 0.5, 0.75);
  o += P("M-22 -79L-23 -88L-17.4 -81.4Z", "#0a0812") + P("M-18 -81.6L-17.4 -89L-13.6 -83Z", "#0a0812") + stroke("M-23 -88L-17.4 -81.4", "#c8c4ff", 0.3, 0.7);
  o += C(-26, -73, 3.2, `url(#${u("eye")})`) + E(-25.8, -72.8, 1.1, 0.6, "#ff6a4a", 'transform="rotate(-30 -26 -73)"') + C(-26.2, -73, 0.35, "#ffe8d0");
  o += E(-38.4, -61, 1.4, 0.8, "#7a1a1a", 'opacity=".9"') + stroke("M-36 -62C-33 -64 -30 -64 -28 -65", "#000", 0.4, 0.8) + stroke("M-38 -60C-35 -58 -32 -60 -30 -62", "#c8c4ff", 0.3, 0.5);
  o += stroke("M-34 -62L-30 -56", "#3a3050", 0.3, 0.8) + C(-40, -58, 4, `url(#${u("eye")})`, 'opacity=".12"');
  // bridle
  o += stroke("M-30 -64L-18 -72M-23 -68L-22 -76", "#2a2438", 0.35, 0.9);
  return o;
}

SCENES["nazgul-1"] = () => {
  const u = ids("nz1");
  const d = defs(
    lin(u("sky"), [[0, "#06040e"], [0.45, "#1c1436"], [0.8, "#4a3a82"], [1, "#6a5aa8"]]),
    lin(u("hcol"), [[0, "#4a4468"], [0.45, "#1c1832"], [1, "#07050f"]], 0, 0, 1, 1),
    lin(u("gr"), [[0, "#241c3a"], [0.4, "#100c1e"], [1, "#030208"]]),
    nazDefs(u).replace(/^<defs>|<\/defs>$/g, ""),
  );
  let o = d + `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  o += stars2(3, 40, 56);
  // enormous cold moon, framing the rider
  o += C(50, 38, 40, `url(#${u("moon")})`) + C(50, 38, 17.5, "#e6e4fa") + C(50, 38, 17.5, "#b8b4e4", 'opacity=".35"');
  for (const [cx, cy, r, c] of [[44, 32, 4, "#c0bce8"], [58, 43, 5, "#bab6e2"], [53, 31, 2.5, "#cfcbee"], [42, 45, 3, "#c4c0ea"], [59, 31, 2, "#c8c4ec"]]) o += C(cx, cy, r, c, 'opacity=".55"');
  o += C(46, 32, 13, "#fff", 'opacity=".14"');
  // torn clouds crossing the moon
  for (const [cx, cy, rx, ry, a] of [[26, 48, 22, 2.2, 0.85], [66, 52, 24, 2.6, 0.9], [44, 22, 16, 1.4, 0.55], [78, 36, 14, 1.8, 0.6], [14, 36, 12, 1.6, 0.5]]) o += E(cx, cy, rx, ry, "#110c22", `opacity="${a}"`) + E(cx - 1, cy - ry * 0.7, rx * 0.8, ry * 0.4, "#6a5aa8", 'opacity=".18"');
  o += hatch(5, 0, 6, 100, 50, 30, 10, -4, "#a8a0e0", 0.07, 0.5);
  // dark crags and a ruined tower on the skyline
  o += K.ridge(51, 62, 10, "#150f26", { rim: "#6a5aa8", bottom: 80, n: 6 }) + mist(u("m1"), 58, 14, "#7a6ab8", 0.35) + K.ridge(52, 70, 5, "#0b0816", { bottom: 86, n: 6 });
  o += P("M80 60L80 34L82 31L84 34L84 60Z", "#0c0916") + P("M78 36L82 28L86 36Z", "#0c0916") + P("M81 40h2v4h-2z", "#8a7ae0", 'opacity=".5"') + stroke("M80 34L80 60", "#6a5aa8", 0.35, 0.6);
  // ground
  o += P("M0 76C20 72 40 74 60 72C80 70 92 72 100 74L100 112L0 112Z", `url(#${u("gr")})`) + hatch(9, 0, 74, 100, 38, 60, 5, -8, "#6a5aa8", 0.14, 0.3) + hatch(10, 0, 80, 100, 30, 40, 3, 0, "#000", 0.4, 0.4);
  o += mist(u("m2"), 78, 16, "#6a5aa8", 0.3);
  // the black horse rearing, the Nazgul in the saddle
  o += E(52, 98, 26, 2.6, "#000", 'opacity=".6"');
  o += `<g transform="translate(56 101) scale(0.68)">${rearingHorse(u)}`;
  // rider (in horse space): billowing robe, hood, raised blade
  o += `<g transform="translate(11 3)">`;
  o += P("M-2 -54C-8 -62 -12 -72 -8 -84C-4 -92 4 -94 8 -88C14 -86 20 -80 26 -70C34 -62 42 -52 52 -46C44 -46 38 -42 34 -38C34 -32 30 -30 26 -26C24 -34 22 -38 16 -42C10 -44 4 -48 -2 -54Z", `url(#${u("robe")})`);
  o += P("M26 -70C34 -62 42 -52 52 -46C44 -46 38 -42 34 -38C34 -32 30 -30 26 -26C28 -38 28 -52 24 -64Z", "#000", 'opacity=".4"');
  o += stroke("M-4 -60C-6 -70 -4 -80 0 -88M4 -56C8 -66 12 -74 18 -78M12 -52C20 -58 28 -56 40 -48", "#000", 0.5, 0.6) + stroke("M-6 -82C-6 -70 -4 -62 0 -56", "#b8b4f0", 0.5, 0.6);
  o += stroke("M26 -26C28 -32 34 -34 34 -38M22 -34C24 -36 28 -36 28 -42", "#1a1430", 0.7, 0.9);
  // tattered streamers
  o += P("M52 -46L66 -44L56 -42L70 -38L54 -38L62 -34L48 -36Z", "#0a0814", 'opacity=".85"');
  // hooded head with the empty dark inside
  o += P("M-4 -88C-4 -100 4 -104 8 -100C12 -96 12 -90 9 -86C8 -82 4 -80 -2 -82Z", `url(#${u("robe")})`) + P("M-2 -90C-2 -98 4 -100 7 -97C9 -94 8 -90 6 -88C4 -86 0 -86 -2 -90Z", "#000") + stroke("M-4 -90C-4 -100 4 -104 8 -100", "#d0ccff", 0.5, 0.9) + C(1.6, -92, 4.4, "#7a6ad0", 'opacity=".07"');
  // arm with the blade aloft
  o += P("M6 -78C12 -80 16 -88 18 -96L22 -95C20 -86 16 -78 10 -72Z", `url(#${u("robe")})`) + stroke("M7 -79C12 -82 16 -88 19 -96", "#a8a4e0", 0.4, 0.6);
  o += G(gauntlet(u, 0.8, -70), "translate(20 -96)");
  o += `<g transform="translate(20 -96) rotate(28)">${P("M-0.9 4L0.9 4L0.7 -42L0 -46L-0.7 -42Z", `url(#${u("steel")})`)}${L(-0.2, 2, -0.2, -40, "#fff", 0.3)}${R(-4.6, 3.6, 9.2, 1.4, "#3a3656", 0.6)}${R(-0.8, 5, 1.6, 4, "#1a1626")}${C(0, 9.6, 1.2, "#6a6490")}</g>`;
  // the reins hand
  o += G(gauntlet(u, 0.7, 150), "translate(-6 -58)");
  o += `</g></g>`;
  o += mist(u("m3"), 90, 18, "#5a4a98", 0.28);
  o += reeds(61, 0, 100, 112, 50, 3, 9, "#04030a", 0) + twisted(30, 8, 100, 20, 6, 3, 1.6, "#04030a", "#6a5aa8") + twisted(31, 94, 100, 18, -6, 3, 1.4, "#04030a", "#6a5aa8");
  return finish(o, { vig: 1, grain: 1, bottom: 0.7 });
};
function stars2(seed, n, h) {
  const r = rng(seed);
  let o = "";
  for (let i = 0; i < n; i++) o += C(r() * 100, r() * h, 0.2 + r() * 0.4, "#d8d4ff", `opacity="${f(0.3 + r() * 0.6)}"`);
  return o;
}

SCENES["nazgul-2"] = () => {
  const u = ids("nz2");
  const d = defs(
    lin(u("sky"), [[0, "#07050f"], [0.5, "#1c1636"], [0.85, "#3c3068"], [1, "#6a5aa0"]]),
    lin(u("gr"), [[0, "#2c2444"], [0.5, "#120e20"], [1, "#030208"]]),
    lin(u("road"), [[0, "#8a82b0"], [0.5, "#4a4268"], [1, "#16122a"]], 0, 0, 0, 1),
    rad(u("glow"), [[0, "#8aa8a0", 0.35], [1, "#8aa8a0", 0]]),
    nazDefs(u).replace(/^<defs>|<\/defs>$/g, ""),
  );
  let o = d + `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  o += stars2(8, 50, 54);
  o += C(78, 22, 30, `url(#${u("moon")})`) + C(78, 22, 8, "#ece9ff") + C(75.6, 20, 2, "#b8b4e4", 'opacity=".5"') + C(80, 25, 2.6, "#c0bce8", 'opacity=".4"');
  for (const [cx, cy, rx, ry, a] of [[60, 28, 22, 1.8, 0.8], [90, 34, 14, 1.6, 0.7], [30, 18, 18, 1.4, 0.55]]) o += E(cx, cy, rx, ry, "#110c22", `opacity="${a}"`);
  o += hatch(5, 0, 6, 100, 50, 24, 10, 3, "#a8a0e0", 0.07, 0.5);
  // far: pale glow in a valley, black mountains
  o += E(22, 62, 28, 8, `url(#${u("glow")})`);
  o += K.ridge(61, 62, 11, "#1a1430", { rim: "#7a6ab8", bottom: 78, n: 6 }) + mist(u("m1"), 58, 14, "#6a5ab0", 0.4) + K.ridge(62, 68, 6, "#0e0a1c", { bottom: 84, n: 6 });
  // the wasteland and its road
  o += P("M0 70H100V112H0Z", `url(#${u("gr")})`);
  o += P("M2 112C16 100 30 94 36 88C42 82 36 78 30 76C24 74 22 72 26 70.6L33 70.6C38 72 44 76 42 80C40 84 34 88 30 92C36 90 46 92 58 100C64 104 70 108 74 112Z", `url(#${u("road")})`);
  o += stroke("M2 112C16 100 30 94 36 88C42 82 36 78 30 76", "#d8d2ff", 0.35, 0.5) + stroke("M74 112C70 108 64 104 58 100C46 92 36 90 30 92", "#050409", 0.8, 0.7);
  o += hatch(70, 0, 72, 100, 40, 70, 5, -10, "#8a82c0", 0.13, 0.3) + hatch(71, 0, 80, 100, 32, 50, 4, 0, "#000", 0.4, 0.4);
  // frozen puddles
  o += E(80, 92, 8, 1.4, "#8a82c0", 'opacity=".4"') + E(14, 86, 6, 1, "#8a82c0", 'opacity=".35"');
  o += mist(u("m2"), 72, 16, "#6a5ab0", 0.3);
  // dead trees
  o += twisted(40, 8, 84, 22, 8, 4, 1.8, "#05040a", "#8a82c0") + twisted(41, 92, 84, 26, -10, 4, 2, "#05040a", "#8a82c0") + twisted(42, 68, 76, 10, 6, 3, 0.9, "#0a0816", "#8a82c0");
  // THE RINGWRAITH: standing tall in the wind, sword down in his left hand, the right hand opened
  o += E(56, 97, 20, 2.6, "#000", 'opacity=".65"');
  o += C(56, 40, 24, "#9a8ae8", 'opacity=".06"');
  // trailing cloth blown to the right
  o += P("M60 52C72 54 82 60 94 70C86 70 80 74 74 76C80 80 84 86 92 92C82 90 74 90 68 92C70 96 66 98 60 98Z", "#0a0814", 'opacity=".95"') + stroke("M64 56C72 62 82 66 90 70M66 70C74 74 82 82 90 90", "#1a1430", 0.5, 0.8) + stroke("M62 53C72 55 82 61 93 69", "#8a86c8", 0.4, 0.5);
  // main robe
  o += P("M56 20C48 20 44 28 45 36C40 40 36 46 36 56C34 70 30 84 26 96L34 94L38 98L44 95L50 99L56 96L62 99L68 95L74 98L78 94C74 84 74 70 72 58C72 46 68 40 66 36C68 28 64 20 56 20Z", `url(#${u("robe")})`);
  o += P("M66 36C68 40 72 46 72 58C74 70 74 84 78 94L74 98L68 95L62 99C66 84 66 62 64 44Z", "#000", 'opacity=".5"');
  o += P("M45 36C40 40 36 46 36 56C34 70 30 84 26 96L30 95C34 84 38 70 40 56C41 48 44 42 48 38Z", "#8a86d0", 'opacity=".28"');
  // folds
  o += stroke("M44 60C44 74 42 86 40 96M52 50C52 68 52 84 52 98M60 52C61 68 62 84 62 98M68 58C69 72 70 84 72 94", "#000", 0.55, 0.55) + stroke("M47 50C46 64 46 80 44 94M56 56C56 70 57 86 57 96", "#8a86d0", 0.3, 0.25);
  o += stroke("M36 56C34 70 30 84 26 96", "#c8c4ff", 0.5, 0.7);
  // hood and the dark within
  o += P("M56 16C47 16 43 24 44 34C45 41 50 45 56 45C62 45 66 41 67 34C68 24 65 16 56 16Z", `url(#${u("robe")})`);
  o += P("M56 22C50 22 49 28 50 34C51 40 54 43 57 43C60 43 63 40 63 34C64 28 62 22 56 22Z", "#010103");
  o += stroke("M44 34C43 24 47 17 56 16", "#d4d0ff", 0.6, 0.9) + stroke("M50 22C52 20 58 20 61 23", "#7a72b8", 0.3, 0.6) + C(56, 33, 6, "#8a7ae0", 'opacity=".06"');
  o += P("M44 36C48 40 52 42 56 42", "none") + stroke("M47 41C51 44 58 45 64 41", "#000", 0.7, 0.6);
  // shoulders hint a pauldron cowl
  o += stroke("M46 46C52 50 60 50 66 46", "#000", 0.7, 0.7) + stroke("M45 45C51 49 61 49 67 45", "#a8a4e0", 0.25, 0.5);
  // left arm (screen left) holds the sword point-down at the road
  o += P("M42 48C38 54 36 62 38 70L42 70C42 62 44 54 46 50Z", "#0c0916") + stroke("M42 48C38 54 36 62 38 70", "#a8a4e0", 0.35, 0.5);
  o += G(gauntlet(u, 0.95, 90), "translate(40 74)");
  o += `<g transform="translate(40 74) rotate(180)">${P("M-1 -1L1 -1L0.8 -26L0 -29L-0.8 -26Z", "#000")}${P("M-1 -1L-0.3 -1L-0.3 -26L0 -29L-0.8 -26Z", "#000")}</g>`;
  o += P("M39.6 70L39.6 22L40.8 22L40.8 70Z", "none") + `<g transform="translate(40 74)">${P("M-1.2 2L1.2 2L0.8 22L0 25L-0.8 22Z", `url(#${u("steel")})`)}${L(-0.2, 3, -0.2, 21, "#fff", 0.3)}</g>`;
  // the long blade: point-down sword, hilt held at hand (crossguard above)
  o += `<g transform="translate(40 66)">${R(-4, -0.6, 8, 1.4, "#3a3656", 0.6)}${R(-0.7, -5, 1.4, 4.6, "#1a1626")}${C(0, -5.6, 1.1, "#6a6490")}${P("M-1.1 0.8L1.1 0.8L0.8 28L0 31L-0.8 28Z", `url(#${u("steel")})`)}${L(-0.15, 2, -0.15, 27, "#fff", 0.3, 'opacity=".9"')}</g>`;
  // right arm (screen right) reaching out, glove open
  o += P("M66 46C72 48 78 52 82 56L80 59C76 56 72 54 66 52Z", "#0c0916") + stroke("M66 46C72 48 78 52 82 56", "#a8a4e0", 0.35, 0.5);
  o += G(gauntlet(u, 1.15, 40), "translate(81 57.4)");
  o += C(86, 62, 6, "#c8c4ff", 'opacity=".1"');
  o += mist(u("m3"), 90, 14, "#5a4a98", 0.3);
  o += reeds(61, 0, 100, 112, 50, 3, 9, "#04030a", 0, "#6a62a0");
  // ravens
  o += stroke("M18 30q2.4 -2.4 4.8 0q2.4 -2.4 4.8 0M30 24q2 -2 4 0q2 -2 4 0M10 42q1.8 -1.8 3.6 0q1.8 -1.8 3.6 0", "#0a0816", 0.6, 0.9);
  return finish(o, { vig: 1, grain: 1, bottom: 0.7 });
};

// =======================================================================================================
// Spiders of Mirkwood
// =======================================================================================================
// An orb web: spokes plus sagging spirals; centre (cx, cy), radius r.
function web(cx, cy, r, seed, col = "#cfe8a0", o = 0.55) {
  const rr = rng(seed);
  const n = 11, ang = [];
  for (let i = 0; i < n; i++) ang.push((i / n) * Math.PI * 2 + (rr() - 0.5) * 0.3);
  let sp = "", sg = "", dew = "";
  ang.forEach((a) => (sp += `M${f(cx)} ${f(cy)}L${f(cx + Math.cos(a) * r)} ${f(cy + Math.sin(a) * r * 0.9)}`));
  for (let k = 1; k <= 8; k++) {
    const rad_ = (r * k) / 8.5;
    for (let i = 0; i < n; i++) {
      const a1 = ang[i], a2 = ang[(i + 1) % n] + (i === n - 1 ? Math.PI * 2 : 0);
      const x1 = cx + Math.cos(a1) * rad_, y1 = cy + Math.sin(a1) * rad_ * 0.9, x2 = cx + Math.cos(a2) * rad_, y2 = cy + Math.sin(a2) * rad_ * 0.9;
      const am = (a1 + a2) / 2, sag = 0.88 + 0.02 * rr();
      sg += `M${f(x1)} ${f(y1)}Q${f(cx + Math.cos(am) * rad_ * sag)} ${f(cy + Math.sin(am) * rad_ * sag * 0.9 + 0.6)} ${f(x2)} ${f(y2)}`;
      if (rr() > 0.82) dew += C(x1, y1, 0.3, "#fff", 'opacity=".8"');
    }
  }
  return stroke(sp, col, 0.28, o) + stroke(sg, col, 0.2, o * 0.8) + dew;
}
function spiderLegs(sgn, cx, cy, sc = 1) {
  let o = "";
  const legs = [[10, -22, 26, -4], [16, -16, 34, 14], [17, -6, 36, 28], [14, 2, 28, 36]];
  legs.forEach(([kx, ky, tx, ty], i) => {
    const sx = cx + sgn * 3.4, sy = cy - 1 + i * 1.7;
    const k = [cx + sgn * kx * sc, cy + ky * sc], t = [cx + sgn * tx * sc, cy + ty * sc];
    const d1 = `M${f(sx)} ${f(sy)}Q${f(sx + sgn * 5)} ${f(k[1] - 3)} ${f(k[0])} ${f(k[1])}`;
    const d2 = `M${f(k[0])} ${f(k[1])}Q${f((k[0] + t[0]) / 2 + sgn * 4)} ${f((k[1] + t[1]) / 2 - 2)} ${f(t[0])} ${f(t[1])}`;
    o += stroke(d1, "#0a0c06", 2.6 * sc) + stroke(d2, "#0a0c06", 1.4 * sc);
    o += stroke(d1, "#98a63a", 0.3, 0.5, `transform="translate(0 -0.6)"`) + stroke(d2, "#98a63a", 0.25, 0.45, `transform="translate(0 -0.4)"`);
    // bristles
    let br = "";
    for (let j = 1; j < 7; j++) {
      const tt = j / 7, bx = k[0] + (t[0] - k[0]) * tt, by = k[1] + (t[1] - k[1]) * tt - Math.sin(tt * Math.PI) * 2;
      br += `M${f(bx)} ${f(by)}l${f(sgn * 1.6)} ${f(-1.4)}M${f(bx)} ${f(by)}l${f(sgn * 1.2)} ${f(1.6)}`;
    }
    o += stroke(br, "#0a0c06", 0.3, 0.9) + C(k[0], k[1], 1.5 * sc, "#0a0c06");
  });
  return o;
}
SCENES.spiders = () => {
  const u = ids("sp");
  const d = defs(
    lin(u("bg"), [[0, "#060a05"], [0.5, "#1c2a12"], [1, "#2d3d17"]]),
    rad(u("eye"), [[0, "#fffbb0", 1], [0.3, "#e8ff50", 0.7], [1, "#a8d020", 0]]),
    rad(u("lite"), [[0, "#d0e860", 0.4], [0.5, "#8aa830", 0.15], [1, "#8aa830", 0]]),
    lin(u("abd"), [[0, "#2a2a16"], [0.5, "#0f1008"], [1, "#030402"]], 0, 0, 1, 1),
    lin(u("cocoon"), [[0, "#f0f0dc"], [0.6, "#a8aa8c"], [1, "#4a4e3a"]], 0, 0, 1, 0),
  );
  let o = d + `<rect width="100" height="110" fill="url(#${u("bg")})"/>`;
  o += E(50, 48, 56, 44, `url(#${u("lite")})`);
  // distant trunks in the murk, shafts of sickly light
  for (const [x, w] of [[14, 4], [30, 3], [66, 3.4], [84, 4.6], [48, 2]]) o += P(`M${x - w} 112L${x - w * 0.6} 0L${x + w * 0.6} 0L${x + w} 112Z`, "#0e150a", 'opacity=".75"');
  o += P("M38 0L50 0L72 110L30 110Z", "#c8e060", 'opacity=".06"') + mist(u("m1"), 30, 40, "#a8c050", 0.2);
  o += web(18, 24, 24, 3, "#d8e8b0", 0.5) + web(86, 30, 22, 5, "#d8e8b0", 0.5);
  // big twisted trees framing
  o += twisted(1, 6, 112, 40, 6, 5, 4.4, "#050702", "#98a63a") + twisted(2, 98, 112, 42, -6, 5, 4.2, "#050702", "#98a63a") + twisted(3, 36, 4, 14, 190, 3, 1.6, "#050702", "#98a63a");
  // cocoons hanging from the left tree
  const cocoon = (x, y, w, h, rot) => G(
    L(0, -y + 0, 0, -0, "#cfd8b0", 0.3) + PS(`M0 ${-h / 2}C${w} ${-h / 2} ${w * 1.1} ${h / 2} 0 ${h / 2}C${-w * 1.1} ${h / 2} ${-w} ${-h / 2} 0 ${-h / 2}Z`, `url(#${u("cocoon")})`, "#2a2c1c", 0.4) +
      stroke(`M${-w * 0.9} ${-h * 0.2}Q0 ${-h * 0.05} ${w * 0.9} ${-h * 0.3}M${-w} ${h * 0.05}Q0 ${h * 0.2} ${w} ${h * 0.0}M${-w * 0.9} ${h * 0.3}Q0 ${h * 0.4} ${w * 0.9} ${h * 0.2}M${-w * 0.4} ${-h * 0.45}L${w * 0.3} ${h * 0.45}`, "#4a4e3a", 0.3, 0.7) + stroke(`M${-w * 0.5} ${-h * 0.4}Q${-w * 0.9} 0 ${-w * 0.5} ${h * 0.4}`, "#fff", 0.3, 0.6),
    `translate(${x} ${y}) rotate(${rot})`,
  );
  o += L(24, 30, 24, 56, "#cfd8b0", 0.3, 'opacity=".7"') + L(36, 24, 36, 50, "#cfd8b0", 0.3, 'opacity=".7"');
  o += cocoon(24, 70, 5, 28, 3) + cocoon(36, 62, 4, 22, -4);
  o += P("M22 82L26 82L26.6 87L21.6 87Z", "#3a2a1a") + P("M21 87L27 87L27.4 89.6L20.6 89.6Z", "#1a120a");
  // the great spider on a silk line
  o += L(56, 0, 56, 32, "#cfd8b0", 0.35, 'opacity=".8"');
  o += E(56, 50, 24, 26, `url(#${u("eye")})`, 'opacity=".06"');
  o += spiderLegs(-1, 56, 46) + spiderLegs(1, 56, 46);
  // abdomen
  o += P("M56 14C68 14 72 30 68 42C64 50 60 52 56 52C52 52 48 50 44 42C40 30 44 14 56 14Z", `url(#${u("abd")})`) + P("M56 14C68 14 72 30 68 42C66 46 63 49 60 51C66 40 66 26 56 14Z", "#000", 'opacity=".4"');
  o += stroke("M50 22C54 18 58 18 62 22M48 30C54 26 60 26 66 30M48 38C54 34 60 34 66 38", "#b8c040", 0.5, 0.5) + P("M56 20L59 26L56 32L53 26Z", "#b8a030", 'opacity=".6"') + hatch(40, 44, 14, 24, 38, 40, 2.4, 80, "#98a63a", 0.35, 0.3);
  o += stroke("M46 26C44 34 46 42 50 48", "#c8d060", 0.5, 0.6);
  // thorax / head, with its cluster of eyes and fangs
  o += P("M49 44C49 38 63 38 63 44C64 50 61 54 56 55C51 54 48 50 49 44Z", "#0c0e06") + P("M49 44C49 38 56 38 56 40C52 42 51 48 52 53C50 51 48 48 49 44Z", "#98a63a", 'opacity=".3"');
  o += hatch(41, 49, 40, 14, 14, 24, 1.8, 90, "#98a63a", 0.4, 0.3);
  for (const [x, y, r] of [[53, 44, 1.5], [59, 44, 1.5], [54.6, 41.8, 1], [57.4, 41.8, 1], [51.4, 42.8, 0.6], [60.6, 42.8, 0.6], [52, 46, 0.5], [60, 46, 0.5]]) o += C(x, y, r * 2.6, `url(#${u("eye")})`, 'opacity=".55"') + C(x, y, r, "#e8ff50") + C(x - r * 0.2, y - r * 0.2, r * 0.4, "#fffff0");
  o += P("M52.6 50C51 52 51 56 53 58C53.4 55 54 52 54.6 50Z", "#d8d0a0") + P("M59.4 50C61 52 61 56 59 58C58.6 55 58 52 57.4 50Z", "#d8d0a0") + stroke("M52.6 50C51 52 51 56 53 58", "#fff8d8", 0.3, 0.8) + P("M54.4 51L57.6 51L56 54Z", "#241408");
  o += stroke("M49 48C45 48 44 52 46 56M63 48C67 48 68 52 66 56", "#0c0e06", 1.6, 1) + stroke("M49 48C45 48 44 52 46 56", "#98a63a", 0.25, 0.5);
  // foreground webs, drifting spores and glows
  o += web(92, 6, 18, 8, "#e8f4c0", 0.6) + mist(u("m2"), 76, 22, "#a8c050", 0.28);
  o += reeds(9, 0, 100, 112, 50, 3, 10, "#030502", 0) + P("M40 112C42 104 50 102 56 104C62 102 70 104 72 112Z", "#050702");
  const rr = rng(66);
  for (let i = 0; i < 40; i++) o += C(rr() * 100, rr() * 100, 0.18 + rr() * 0.35, "#d8f070", `opacity="${f(0.25 + rr() * 0.55)}"`);
  return finish(o, { vig: 1.1, grain: 1, bottom: 0.7 });
};

// =======================================================================================================
// A great oliphaunt on a sunlit southern plain
// =======================================================================================================
function tinyWarrior(x, y, s, cloak, spear = true, flip = 1) {
  return G(
    (spear ? L(3, 1, 3, -16, "#3a2412", 0.6) + P("M3 -16L2.2 -19L3.8 -19Z", "#fff0c0") : "") +
      P("M-2 0L2 0L1.8 -7L-1.8 -7Z", cloak) + P("M-2 0L-1 0L-1 -7L-1.8 -7Z", "#000", 'opacity=".3"') + C(0, -8.8, 1.7, "#a05a3a") + P("M-1.9 -9C-1.6 -11.4 1.6 -11.4 1.9 -9Z", "#c8a038") +
      stroke("M-1 0L-1 2.4M1 0L1 2.4", "#2a1608", 0.8, 1),
    `translate(${x} ${y}) scale(${s * flip} ${s})`,
  );
}
SCENES.oliphaunt = () => {
  const u = ids("ol");
  const d = defs(
    lin(u("sky"), [[0, "#e8a860"], [0.45, "#f7cf86"], [1, "#fff0c8"]]),
    rad(u("sun"), [[0, "#ffffff", 1], [0.25, "#fff2b0", 0.7], [1, "#ffd070", 0]]),
    lin(u("hide"), [[0, "#b9a290"], [0.45, "#85705e"], [1, "#43362e"]], 0.1, 0, 0.7, 1),
    lin(u("hideb"), [[0, "#8a7664"], [1, "#2a2018"]], 0, 0, 1, 1),
    lin(u("ground"), [[0, "#d9a34a"], [0.5, "#b8782e"], [1, "#6a3c16"]]),
    lin(u("ivory"), [[0, "#fffbe8"], [0.5, "#e8d8b0"], [1, "#a89870"]], 0, 0, 1, 0),
    lin(u("wood"), [[0, "#9a5a28"], [1, "#4a2610"]], 0, 0, 0, 1),
    lin(u("cloth"), [[0, "#d84a2a"], [1, "#7a1a12"]], 0, 0, 1, 1),
  );
  let o = d + `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  o += C(82, 22, 34, `url(#${u("sun")})`) + C(82, 22, 7, "#fffdf0") + rays(82, 22, 14, "#fff0b0", 0.12, 150, 0.4);
  o += K.clouds(14, 18, 5, "#fff0cf", 0.5, 1.2) + K.clouds(15, 34, 4, "#ffd89a", 0.4, 1.1);
  o += K.ridge(71, 50, 6, "#c8884a", { rim: "#ffe0a0", bottom: 66, n: 6 }) + mist(u("m1"), 44, 14, "#fff0c0", 0.45) + K.ridge(72, 56, 4, "#a8683a", { rim: "#f2c488", bottom: 70, n: 6 }) + mist(u("m2"), 56, 12, "#f6d8a0", 0.35);
  // a flat-topped acacia on the horizon
  o += P("M80 66L81 56L82 66Z", "#5a3a1c") + E(81, 54, 11, 2.4, "#6a6a2a") + E(78, 52.8, 7, 1.4, "#8a8a38", 'opacity=".8"');
  o += P("M0 62C30 58 70 60 100 58L100 112L0 112Z", `url(#${u("ground")})`) + hatch(7, 0, 62, 100, 50, 80, 4, -6, "#ffe0a0", 0.15, 0.3) + hatch(8, 0, 70, 100, 42, 60, 3, 0, "#4a2408", 0.28, 0.35);
  // small footmen marching with it
  o += tinyWarrior(14, 80, 0.5, "#a02a1a") + tinyWarrior(24, 84, 0.58, "#2a4a8a") + tinyWarrior(10, 90, 0.7, "#c8982a") + tinyWarrior(92, 74, 0.4, "#a02a1a", true, -1) + tinyWarrior(86, 78, 0.46, "#2a4a8a", true, -1);
  o += `<g transform="translate(9 16.4) scale(0.82)">`;
  // cast shadow
  o += E(54, 92, 36, 3.2, "#3a1c08", 'opacity=".55"');
  // far legs
  o += P("M60 78L68 78L67 91L59 91Z", "#4a3a2e") + P("M38 78L46 78L46 91L38 91Z", "#4a3a2e");
  // body
  o += P("M26 48C30 36 46 32 62 32C80 32 92 44 92 60C92 70 90 78 86 84L84 91L74 91L72 84C66 86 60 84 56 82L56 91L46 91L45 84C40 82 36 78 33 72C30 64 28 56 26 48Z", `url(#${u("hide")})`);
  // shade on the belly/rump and the sunlit back
  o += P("M92 60C92 70 90 78 86 84L84 91L74 91L72 84C76 82 86 76 88 66C89 60 88 54 84 48C90 50 92 54 92 60Z", "#2a1c14", 'opacity=".45"');
  o += P("M26 48C30 36 46 32 62 32C74 32 84 38 88 46C80 40 68 38 56 40C44 42 34 46 30 54Z", "#ffe8b0", 'opacity=".4"');
  o += stroke("M28 46C32 36 46 32 62 32C74 32 84 38 89 46", "#fff4d0", 0.7, 0.8);
  // wrinkles
  let wr = "";
  const rw = rng(12);
  for (let i = 0; i < 24; i++) { const x = 34 + rw() * 54, y = 40 + rw() * 40; wr += `M${f(x)} ${f(y)}q${f(2 + rw() * 3)} ${f(-1 + rw() * 3)} ${f(4 + rw() * 4)} ${f(rw() * 2)}`; }
  o += stroke(wr, "#2a1c14", 0.35, 0.45) + hatch(13, 30, 40, 60, 44, 40, 2.6, 80, "#ffe8b0", 0.18, 0.25);
  // legs, near ones
  o += P("M56 80L72 82L72 91L56 91Z", `url(#${u("hide")})`) + P("M64 80L72 82L72 91L66 91Z", "#2a1c14", 'opacity=".4"') + P("M44 80L58 80L57 91L45 91Z", `url(#${u("hide")})`) + P("M74 78L87 80L85 91L75 91Z", `url(#${u("hideb")})`);
  for (const [x, w] of [[56, 16], [45, 12], [75, 10]]) o += P(`M${x} 90L${x + w} 90L${x + w + 0.6} 92.6L${x - 0.6} 92.6Z`, "#241810") + R(x + 2, 89.4, 2.4, 2, "#e8d8b8") + R(x + w - 4.4, 89.4, 2.4, 2, "#e8d8b8");
  // the head with ear and tusks
  o += P("M36 42C30 34 18 36 14 46C12 54 14 62 18 68C22 72 30 72 34 68C38 62 38 52 36 42Z", `url(#${u("hide")})`) + P("M14 46C12 54 14 62 18 68C20 60 20 52 24 46C20 42 16 42 14 46Z", "#ffe8b0", 'opacity=".25"');
  o += P("M38 40C48 38 58 44 56 56C54 64 46 66 42 60C42 52 40 46 38 40Z", "#7a6652") + P("M38 40C48 38 58 44 56 56C54 50 48 44 38 40Z", "#c8b098", 'opacity=".6"') + stroke("M42 44C48 44 52 50 52 58", "#2a1c14", 0.4, 0.5) + stroke("M44 46C48 47 51 52 51 56", "#ffe8b0", 0.3, 0.4);
  // trunk
  o += stroke("M17 62C12 70 10 80 12 88C13 92 18 92 20 88", "#43362e", 7.5, 1) + stroke("M17 62C12 70 10 80 12 88C13 92 18 92 20 88", `url(#${u("hide")})`, 5.8, 1) + stroke("M16 66C12 74 10 82 12 88", "#ffe8b0", 0.5, 0.45) + stroke("M14 68q3 1 5 0M13 74q3 1 5 0M12.4 80q3 1 5 0", "#2a1c14", 0.35, 0.6);
  // eye
  o += E(24, 54, 1.6, 1, "#1a0e08") + C(24.4, 53.8, 0.35, "#fff", 'opacity=".9"') + stroke("M21 51C23 49.6 26 50 27 52", "#2a1c14", 0.5, 0.8);
  // tusks: long, curving up and forward
  o += P("M26 62C20 66 12 70 8 64C7 60 9 56 13 54C11 58 12 62 16 62C20 62 24 60 28 58Z", `url(#${u("ivory")})`) + stroke("M26 62C20 66 12 70 8 64", "#fff", 0.35, 0.8) + stroke("M13 54C11 58 12 62 16 62", "#8a7a50", 0.35, 0.6);
  o += P("M30 64C26 70 24 76 28 80C30 76 30 70 32 66Z", `url(#${u("ivory")})`);
  // the big ear
  o += P("M38 42C46 36 56 40 56 50C56 58 50 66 44 68C40 62 38 52 38 42Z", "#7a6652", 'opacity="0"');
  // war-howdah: belts, platform and a banded tower
  o += stroke("M52 33C54 50 56 66 58 82M72 34C76 50 78 64 78 78", "#5a2a14", 2.4, 1) + stroke("M52 33C54 50 56 66 58 82M72 34C76 50 78 64 78 78", "#d8a838", 0.5, 0.9);
  o += P("M46 34L84 34L82 30L48 30Z", `url(#${u("wood")})`) + stroke("M46 34H84", "#ffd88a", 0.5, 0.8);
  o += P("M48 30L50 14L80 14L82 30Z", `url(#${u("wood")})`) + P("M64 14L80 14L82 30L64 30Z", "#000", 'opacity=".25"') + stroke("M49.6 20H80.4M48.6 26H81.4", "#d8a838", 0.8, 0.9) + stroke("M56 14V30M64 14V30M72 14V30", "#2a1408", 0.4, 0.6);
  o += P("M44 14C52 6 60 4 66 4C72 4 80 6 86 14Z", `url(#${u("cloth")})`) + stroke("M44 14C52 6 60 4 66 4C72 4 80 6 86 14", "#ffb090", 0.5, 0.7) + stroke("M52 12C54 8 58 6 60 6M70 6C74 7 78 10 80 12", "#3a0a06", 0.4, 0.6) + P("M64 3L66 0L68 3Z", "#d8a838");
  // warriors in the tower, with spears and a banner
  o += tinyWarrior(57, 14, 0.7, "#2a4a8a") + tinyWarrior(70, 14, 0.7, "#c8982a");
  o += L(76, 14, 76, 0, "#3a2412", 0.6) + P("M76 1C84 0 89 3 94 1C92 5 92 8 94 10C89 11 84 8 76 10Z", `url(#${u("cloth")})`) + C(85, 5.4, 1.6, "#e8c048");
  // cloth caparison on the flank
  o += P("M60 38C72 36 84 42 86 54L84 66C80 60 70 56 58 58Z", `url(#${u("cloth")})`, 'opacity=".95"') + stroke("M60 38C72 36 84 42 86 54", "#ffb090", 0.4, 0.6) + stroke("M62 44C70 44 78 48 82 56M60 50C68 50 76 54 80 62", "#d8a838", 0.5, 0.8) + P("M58 58C70 56 80 60 84 66L82 70C76 66 68 64 58 64Z", "#d8a838", 'opacity=".9"');
  o += `</g>`;
  // dust & foreground
  o += E(40, 93, 30, 3, "#e8b870", 'opacity=".4"') + E(80, 93, 14, 2, "#e8b870", 'opacity=".35"') + mist(u("m3"), 86, 10, "#ffe0a0", 0.3);
  o += reeds(31, 0, 100, 112, 60, 3, 9, "#5a3410", 0, "#ffe0a0") + reeds(32, 0, 22, 112, 12, 8, 18, "#3a2008", 2);
  const rr = rng(91);
  for (let i = 0; i < 24; i++) o += C(rr() * 100, 60 + rr() * 50, 0.2 + rr() * 0.3, "#fff0c0", `opacity="${f(0.3 + rr() * 0.5)}"`);
  return finish(o, { vig: 0.65, grain: 1, bottom: 0.4 });
};

// =======================================================================================================
// The Lothlórien cloak
// =======================================================================================================
function mallornLeaf(x, y, s, rot, col1, col2) {
  return G(
    PS("M0 0C3 -2 7 -3 12 0C7 3 3 2 0 0Z", col1, "#7a5a10", 0.25) + P("M0 0C3 -2 7 -3 12 0C8 -1 4 -1.2 0 0Z", col2, 'opacity=".6"') + stroke("M0 0L11 0M3 0L5 -1.6M3 0L5 1.6M6 0L8 -1.4M6 0L8 1.4", "#8a6a1a", 0.2, 0.6),
    `translate(${f(x)} ${f(y)}) rotate(${rot}) scale(${s})`,
  );
}
SCENES["lothlorien-cloak"] = () => {
  const u = ids("lc");
  const d = defs(
    lin(u("bg"), [[0, "#1a2a14"], [0.5, "#3e5a24"], [1, "#6a7a30"]], 0, 0, 1, 1),
    rad(u("sun"), [[0, "#fff6c0", 0.9], [0.4, "#ffe08a", 0.35], [1, "#ffe08a", 0]]),
    lin(u("cl"), [[0, "#9ab48c"], [0.35, "#6a8a62"], [0.75, "#3e5a42"], [1, "#1e3024"]], 0, 0, 1, 1),
    lin(u("bark"), [[0, "#d8d0bc"], [0.4, "#a09a86"], [1, "#4a4636"]], 0, 0, 0, 1),
    lin(u("silver"), [[0, "#ffffff"], [0.4, "#d0d8e4"], [1, "#7a8498"]], 0, 0, 1, 1),
    rad(u("gem"), [[0, "#e8ffe0"], [0.5, "#8ad0a0"], [1, "#2a7a5a"]], 0.4, 0.35, 0.7),
  );
  let o = d + `<rect width="100" height="110" fill="url(#${u("bg")})"/>`;
  o += C(78, 14, 50, `url(#${u("sun")})`) + rays(78, 8, 14, "#fff0b0", 0.12, 160, 0.4);
  // blurred bokeh of golden canopy
  const rb = rng(3);
  for (let i = 0; i < 26; i++) o += C(rb() * 100, rb() * 90, 2 + rb() * 6, rb() > 0.4 ? "#f6d870" : "#9ab850", `opacity="${f(0.08 + rb() * 0.16)}"`);
  // far trunks (silver-grey mallorn boles)
  for (const [x, w] of [[8, 7], [92, 8], [24, 3.5], [78, 3]]) o += P(`M${x - w} 112L${x - w * 0.7} 0L${x + w * 0.7} 0L${x + w} 112Z`, `url(#${u("bark")})`, 'opacity=".55"') + P(`M${x + w * 0.2} 112L${x + w * 0.1} 0L${x + w * 0.7} 0L${x + w} 112Z`, "#1a2a14", 'opacity=".35"');
  o += K.clouds(2, 0, 0, "#fff", 0);
  o += mist(u("m1"), 20, 40, "#f6e8a0", 0.18);
  // golden leaf clusters at the top and sides
  const rl = rng(5);
  const cluster = (cx, cy, n, spread, rot0) => { let q = ""; for (let i = 0; i < n; i++) q += mallornLeaf(cx + (rl() - 0.5) * spread, cy + (rl() - 0.5) * spread * 0.7, 0.9 + rl() * 0.7, rot0 + (rl() - 0.5) * 120, rl() > 0.5 ? "#f2c94a" : "#e8a830", "#fff0a0"); return q; };
  // the bough
  o += P("M-4 20C16 24 36 18 60 16C76 15 90 12 104 8L104 18C90 22 76 24 60 26C38 28 16 32 -4 30Z", `url(#${u("bark")})`) + stroke("M-4 21C16 25 36 19 60 17C76 16 90 13 104 9", "#fff", 0.6, 0.55) + stroke("M-4 29C16 31 38 27 60 25C76 23 90 21 104 17", "#1a1a10", 0.6, 0.6) + hatch(9, 0, 14, 100, 14, 30, 5, -8, "#4a4636", 0.4, 0.35);
  o += P("M80 14C84 6 88 2 94 0L96 2C92 6 88 10 86 16Z", `url(#${u("bark")})`) + P("M20 24C16 32 12 38 8 40L10 42C16 40 20 34 24 26Z", `url(#${u("bark")})`);
  o += cluster(86, 4, 10, 22, -40) + cluster(12, 36, 8, 18, 90) + cluster(96, 40, 6, 12, 150) + cluster(44, 12, 6, 24, 20);
  // the cloak, draped over the bough and hanging: hood bunched at the top
  o += P("M36 19C40 15 60 15 64 19C66 30 70 40 73 50C77 66 81 80 86 92C74 96 62 91 50 95C38 91 26 96 14 92C19 80 23 66 27 50C30 40 34 30 36 19Z", `url(#${u("cl")})`);
  o += P("M36 19C40 15 60 15 64 19C66 26 66 30 66 34L34 34C34 30 34 26 36 19Z", "#3e5a42", 'opacity=".5"');
  // folds: dark valleys and lit ridges
  let vf = "", lf = "";
  const rf = rng(21);
  for (let i = 0; i < 9; i++) { const x0 = 35 + i * 3.8 + rf() * 1.5, x1 = 17 + i * 8.4 + rf() * 2; vf += `M${f(x0)} 34C${f((x0 + x1) / 2 + (rf() - 0.5) * 3)} 50 ${f(x1)} 70 ${f(x1 + (rf() - 0.5) * 3)} ${f(90 + rf() * 4)}`; lf += `M${f(x0 + 1.4)} 36C${f((x0 + x1) / 2 + 1.4)} 52 ${f(x1 + 1.4)} 72 ${f(x1 + 1.6)} ${f(88 + rf() * 4)}`; }
  o += stroke(vf, "#0e1e12", 1.2, 0.5) + stroke(lf, "#c8e0b0", 0.5, 0.5) + hatch(33, 26, 30, 50, 62, 60, 5, 84, "#0e1e12", 0.3, 0.35) + hatch(34, 26, 30, 50, 62, 50, 4, 84, "#d8f0c0", 0.18, 0.3);
  o += P("M14 92C26 96 38 91 50 95C62 91 74 96 86 92L86 95C74 99 62 94 50 98C38 94 26 99 14 95Z", "#1a2a1c") + stroke("M14 92C26 96 38 91 50 95C62 91 74 96 86 92", "#a0c090", 0.4, 0.6);
  // the open front: a dark lining between the two falling flaps
  o += P("M50 44C49 58 47 74 41 94C46 92 54 92 59 94C53 74 51 58 50 44Z", "#142418", 'opacity=".75"') + stroke("M50 44C49 58 47 74 41 94M50 44C51 58 53 74 59 94", "#c8e0b0", 0.5, 0.55) + P("M50 50C50 62 50 76 50 92C52 76 52 62 50 50Z", "#5a7a60", 'opacity=".4"');
  // the cloak's cowl falling at the neck, overlaid with folds
  o += P("M37 26C42 21 58 21 63 26C60 35 56 41 50 43C44 41 40 35 37 26Z", "#82a276") + P("M37 26C42 21 58 21 63 26C56 25 44 25 37 26Z", "#bcd8a8", 'opacity=".6"') + stroke("M38 30C42 36 46 40 50 42M62 30C58 36 54 40 50 42", "#1e3024", 0.5, 0.55);
  // the leaf-shaped silver brooch
  o += blur(C(50, 46, 9, "#fff6c0", 'opacity=".5"'), "k-blur2");
  o += G(
    PS("M0 -9C6 -8 11 -2 10 3C9 9 3 13 -2 12C-8 10 -10 4 -8 -2C-6 -6 -3 -9 0 -9Z", `url(#${u("silver")})`, "#4a5468", 0.5) +
      P("M0 -9C6 -8 11 -2 10 3C9 6 6 9 3 10C8 4 8 -3 0 -9Z", "#7a8498", 'opacity=".4"') +
      stroke("M-4 10C-1 4 2 -2 3 -7M-3 6C-6 4 -8 1 -8 -1M-1 2C2 1 5 2 7 4M0 -2C-3 -3 -5 -5 -6 -7M1 -5C3 -5 5 -4 6 -2", "#4a5468", 0.45, 0.8) +
      stroke("M-6 -5C-4 -8 0 -9 3 -8", "#fff", 0.5, 0.95) +
      C(0, 4, 2.4, `url(#${u("gem")})`, 'stroke="#4a5468" stroke-width=".4"') + C(-0.6, 3.2, 0.7, "#fff", 'opacity=".9"') +
      P("M-6 10C-8 13 -9 15 -8 17C-5 15 -3 13 -2 11Z", `url(#${u("silver")})`, 'stroke="#4a5468" stroke-width=".3"') + stroke("M-8 17C-6 14 -3 12 -2 11", "#fff", 0.3, 0.7),
    "translate(50 46) rotate(-18) scale(0.82)",
  );
  // a pin stretching the cloth; light flare
  o += C(46, 41, 1.2, "#fff", 'opacity=".95"') + stroke("M46 38V44M43 41H49", "#fff", 0.3, 0.8);
  // falling leaves and motes, foreground leaf sprays
  o += cluster(4, 78, 6, 10, 30) + cluster(98, 80, 6, 10, 160) + cluster(60, 106, 4, 40, 10);
  const rr = rng(45);
  for (let i = 0; i < 40; i++) o += C(rr() * 100, rr() * 100, 0.2 + rr() * 0.4, "#fff0b0", `opacity="${f(0.3 + rr() * 0.6)}"`);
  for (let i = 0; i < 4; i++) o += mallornLeaf(8 + rr() * 84, 40 + rr() * 50, 0.8, rr() * 360, "#f2c94a", "#fff0a0");
  return finish(o, { vig: 0.8, grain: 1, bottom: 0.4 });
};

// =======================================================================================================
// Captains of the West: a council of war on a hilltop at dusk
// =======================================================================================================
// A plain 3/4 face looking right, origin at the face centre (face ~ 11 units tall). Variants of hair, beard and helm.
function headR(u, { hair = "#2a1a12", beard = null, helm = null, long = false, hat = false, brow = "#1c120d" } = {}) {
  let o = "";
  if (long) o += P("M-5 -8C-8 -4 -8 6 -6 12C-4 8 -3 2 -3 -4Z", hair);
  o += P("M-2.6 4L3 4L3.6 10L-3.4 10Z", "#a87454");
  o += P("M-4.4 -3C-4.4 -8 -0.6 -9.6 2.6 -9C5.6 -8.4 6.4 -5.4 6 -2.4C5.8 -0.4 5.2 1.4 4.2 2.8C2.8 5.2 0.4 6.4 -1.6 5.8C-3.4 5 -4.4 2 -4.4 -3Z", `url(#${u("skin")})`);
  o += P("M3.8 -8.6C6 -8 6.8 -5 6.2 -2.4C5.8 -0.2 5.2 1.6 4.2 2.8C5.6 -0.6 5.4 -4.6 3.8 -8.6Z", "#4a2a1a", 'opacity=".35"');
  o += P("M5.2 -3.4C6.6 -2.4 7.4 -1.4 6.4 -0.4C5.8 0 5 -0.2 4.6 -0.8Z", "#d9a47c") + P(`M-1.2 -4.8C0.4 -5.8 2.4 -5.8 3.8 -5C2.4 -4.6 0.6 -4.4 -1.2 -4.8Z`, brow) + E(1.6, -3.7, 0.75, 0.4, "#1a1a22") + stroke("M0.4 0.8C1.8 1.4 3.4 1.2 4.2 0.6", "#6a3a2a", 0.3, 0.8);
  if (beard) o += P("M-4.4 -1C-4.6 3 -3 7 -0.4 9C2.4 8 4.2 5 5 2.4C3.2 3 1.6 2.4 0.4 1.4C-1 2.4 -2.8 2.6 -4.4 -1Z", beard) + (long ? P("M-3 5C-2 11 0 15 2 17C3 12 3 8 2 4Z", beard) : "");
  if (hat) o += P("M-7 -7L9 -7L7 -9C5 -16 2 -22 -2 -30C-4 -22 -6 -14 -7 -7Z", "#9aa0a8") + stroke("M-6 -8C-4 -14 -2 -24 -2 -30", "#fff", 0.4, 0.7) + stroke("M-7 -7H9", "#5a6068", 0.7, 0.9);
  else if (helm === "horse") o += P("M-6.4 -4C-7 -11 -3.6 -14.6 0.8 -14.6C5.4 -14.6 7 -11 6.4 -7C4 -9 0 -9.2 -3.6 -7.4Z", "#8a7a52") + stroke("M-5.8 -6C-6.2 -11 -3 -14 0.8 -14", "#fff0b0", 0.45, 0.8) + stroke("M-6 -5C-3 -8 2 -9 6 -7.4", "#3a2a14", 0.5, 0.8) + P("M-2 -14C-6 -20 -14 -20 -20 -12C-16 -14 -12 -12 -10 -8C-14 -8 -17 -4 -19 2C-13 0 -9 -2 -6 -4Z", "#d8c488") + stroke("M-3 -13C-8 -17 -14 -17 -19 -11M-8 -9C-12 -10 -15 -7 -17 -3", "#7a6a3a", 0.3, 0.7);
  else o += P("M-5.4 -4C-6.4 -10 -3 -13.6 1.4 -13.2C5.4 -12.6 7 -10 6.4 -6.4C4.4 -9 1 -9.4 -2 -8C-1 -6 -3 -4 -5.4 -4Z", hair) + (long ? stroke("M-5 -9C-9 -6 -9 2 -7 8", hair, 1.8, 1) : "") + stroke("M-4 -10C-1 -13 3 -12.4 5 -10", "#fff", 0.25, 0.25);
  return o;
}
function commander(u, o) {
  const { cloak, tunic = "#3a2c22", mail = true, arm = "table", head, flip = false, accent = "#d8a838", staff = false } = o;
  let s = "";
  // cloak, falling behind
  s += P("M-7 -82C-14 -66 -16 -30 -20 -2C-12 -5 0 -4 8 -2C6 -30 4 -60 3 -80Z", cloak) + P("M-7 -82C-14 -66 -16 -30 -20 -2C-17 -4 -14 -3 -11 -2C-9 -30 -6 -60 -3 -82Z", "#fff", 'opacity=".12"') + stroke("M-8 -76C-12 -56 -14 -34 -16 -8M-4 -70C-6 -50 -8 -30 -9 -6", "#000", 0.5, 0.5);
  // legs
  s += P("M-6 -44L-0.4 -44L-1 -4L-6.6 -4Z", "#1c1510") + P("M1 -44L7 -44L8 -4L2 -4Z", "#2a1f16") + P("M-8 -4L-0.6 -4L0 1L-9 1Z", "#0e0a08") + P("M1.6 -4L9 -4L12 1L1.6 1Z", "#0e0a08") + stroke("M3 -42L3.6 -8", "#a08a6a", 0.3, 0.35);
  // tunic & mail
  s += P("M-9 -80C-11 -70 -11 -56 -10 -44L10 -44C11 -56 11 -70 9 -80Z", tunic) + P("M-10 -44L10 -44L11 -40C4 -38 -4 -38 -11 -40Z", mail ? "#8a92a2" : tunic) + P("M4 -80L9 -80C11 -70 11 -56 10 -44L6 -44C7 -58 6 -70 4 -80Z", "#000", 'opacity=".3"') + P("M-9 -80C-11 -70 -11 -56 -10 -44L-7 -44C-8 -58 -8 -70 -7 -80Z", "#ffcf8a", 'opacity=".25"');
  s += R(-10.4, -56, 21, 2.6, "#1a100a") + R(-1.6, -56.4, 3.2, 3.4, accent, 0.6) + stroke("M-4 -76C-2 -70 0 -66 0 -60", "#000", 0.35, 0.4);
  if (mail) s += P("M-10 -80C-10 -86 -4 -86 -3 -80L-5 -76C-8 -76 -10 -78 -10 -80Z", "#9aa4b4") + P("M10 -80C10 -86 4 -86 3 -80L5 -76C8 -76 10 -78 10 -80Z", "#8a94a4") + stroke("M-9 -83C-7 -85 -5 -85 -4 -83", "#fff", 0.4, 0.8);
  // hair/head
  s += G(head, "translate(0.6 -90)");
  // arms
  const sleeve = mail ? "#8a92a2" : tunic;
  if (arm === "point") s += P("M4 -78C10 -76 14 -70 20 -64L18 -61C12 -64 8 -68 3 -72Z", sleeve) + P("M18 -65C21 -66 26 -64 28 -61L26 -59C23 -60 21 -60 18 -61Z", "#c8946a") + stroke("M27 -60L33 -57", "#c8946a", 1, 1);
  else if (arm === "table") s += P("M4 -78C10 -74 12 -66 14 -56L18 -50L16 -47L11 -52C8 -60 6 -68 2 -72Z", sleeve) + P("M15 -52C17 -51 20 -48 21 -46L18 -45C16 -46 14 -48 14 -50Z", "#c8946a");
  else if (arm === "hilt") s += P("M4 -78C10 -74 12 -64 10 -54L6 -48L4 -50C8 -58 6 -66 2 -72Z", sleeve) + P("M3 -52C5 -53 8 -50 8 -47L5 -46Z", "#c8946a") + R(2, -48, 2.4, 12, "#3a2412") + `<g transform="translate(3.2 -36) rotate(24)">${P("M-0.8 0L0.8 0L0.5 34L0 36Z", "#c8d0dc")}${R(-4.6, -1.6, 9.2, 1.6, accent, 0.5)}</g>`;
  else if (arm === "staff") s += P("M4 -78C10 -74 14 -66 14 -58L11 -56C10 -64 8 -68 2 -72Z", sleeve) + P("M11 -62C13 -63 16 -60 15.4 -57L12 -56Z", "#d8b48a");
  if (staff) s += L(13.2, -100, 13.2, 0, "#cfc2a0", 1.4) + L(12.8, -100, 12.8, 0, "#fff", 0.35, 'opacity=".6"') + C(13.2, -102, 1.6, "#fff6d0") + C(13.2, -102, 6, "#fff0b0", 'opacity=".25"');
  return G(s, flip ? "scale(-1 1)" : "");
}
function bannerFlag(x, y, w, h, fill, seed = 1) {
  return P(`M${x} ${y}C${x + w * 0.3} ${y - 2} ${x + w * 0.7} ${y + 3} ${x + w} ${y}L${x + w - 2} ${y + h * 0.5}L${x + w} ${y + h}C${x + w * 0.7} ${y + h + 3} ${x + w * 0.3} ${y + h - 2} ${x} ${y + h}Z`, fill) + stroke(`M${x} ${y}C${x + w * 0.3} ${y - 2} ${x + w * 0.7} ${y + 3} ${x + w} ${y}`, "#fff", 0.35, 0.5);
}

SCENES["captains-of-the-west"] = () => {
  const u = ids("cw");
  const d = defs(
    lin(u("sky"), [[0, "#161436"], [0.35, "#5a2c68"], [0.7, "#d8604a"], [1, "#ffb464"]]),
    rad(u("sun"), [[0, "#fff2b8", 1], [0.2, "#ffc878", 0.6], [1, "#ff8a3a", 0]]),
    rad(u("lamp"), [[0, "#ffe8a0", 0.9], [0.3, "#ffb050", 0.4], [1, "#ff8a30", 0]]),
    lin(u("hill"), [[0, "#4a3a2e"], [0.5, "#2a2020"], [1, "#0c0808"]]),
    lin(u("skin"), [[0, "#f0c8a0"], [0.6, "#c38c64"], [1, "#7a4a30"]], 0, 0, 1, 1),
    knightDefs(u, 0).replace(/^<defs>|<\/defs>$/g, ""),
    lin(u("map"), [[0, "#f6e6bc"], [1, "#c8a470"]], 0, 0, 1, 1),
  );
  let o = `<defs>${d.replace(/^<defs>|<\/defs>$/g, "")}</defs>` + `<rect width="100" height="110" fill="url(#${u("sky")})"/>`;
  o += C(86, 64, 38, `url(#${u("sun")})`) + C(86, 64, 6, "#fff6d0") + rays(86, 64, 12, "#ffd890", 0.07, 120, 0.4);
  o += K.clouds(21, 20, 6, "#2a1a48", 0.6, 1.5) + K.clouds(22, 40, 5, "#9a3a5a", 0.5, 1.3) + K.clouds(23, 52, 4, "#ffa070", 0.5, 1.1) + hatch(3, 0, 4, 100, 56, 30, 10, 3, "#ffc8a0", 0.1, 0.5);
  // far valley, dark mountains, the glow of Mordor at left, fires of the army
  o += E(6, 60, 30, 8, "#c8281a", 'opacity=".3"');
  o += K.ridge(81, 58, 7, "#4a2a52", { rim: "#ffb890", bottom: 70, n: 6 }) + mist(u("m1"), 56, 14, "#ffa070", 0.4) + K.ridge(82, 64, 4, "#2e1c3a", { bottom: 76, n: 6 });
  const rf = rng(14);
  for (let i = 0; i < 16; i++) { const x = 4 + rf() * 92, y = 64 + rf() * 8; o += C(x, y, 0.5 + rf() * 0.4, "#ffb040", `opacity=".9"`) + C(x, y, 2, "#ff8a2a", 'opacity=".2"'); }
  // the hilltop
  o += P("M0 74C20 68 42 70 60 70C80 70 94 72 100 70L100 112L0 112Z", `url(#${u("hill")})`) + hatch(5, 0, 72, 100, 40, 60, 4, -8, "#ffb87a", 0.14, 0.3) + hatch(6, 0, 80, 100, 32, 40, 3, 0, "#000", 0.4, 0.4);
  // standards behind the council
  o += L(40, 6, 40, 78, "#2a1c10", 1) + C(40, 5, 1.2, "#d8a838") + bannerFlag(40.5, 8, 22, 18, "#17131c") + `<g transform="translate(51 17)">${stroke("M0 6V-4M0 0L-4 -3M0 0L4 -3M0 3L-3 1M0 3L3 1M0 -4L-2 -6M0 -4L2 -6", "#f0f0f0", 0.5, 0.95)}${C(-5.5, -4, 0.7, "#fff")}${C(5.5, -4, 0.7, "#fff")}${C(0, 7, 0.7, "#fff")}</g>`;
  o += L(60, 10, 60, 78, "#2a1c10", 1) + C(60, 9, 1.2, "#d8a838") + bannerFlag(60.5, 12, 22, 17, "#2a5a2c") + `<g transform="translate(70 21) scale(0.5)">${P("M-6 5C-6 0 -3 -4 1 -5C3 -7 5 -7 7 -5L9 -1C6 -2 4 -1 4 1C5 3 5 6 4 8L2 8L2 3C0 2 -2 3 -3 5L-3 8L-5 8Z", "#f0f0e0")}</g>`;
  // the table: a flat stone with the map, lamp lit
  o += E(50, 100, 34, 3, "#000", 'opacity=".5"');
  // figures
  const feet = 100, sc = 0.6;
  const figs = [
    [15, "point", { cloak: "#cfc8c0", tunic: "#e8e2d8", mail: false, arm: "staff", staff: true, head: headR(u, { hair: "#e8e4dc", beard: "#efece4", long: true, helm: null }), accent: "#aab" }],
    [31, null, { cloak: "#1f2a2a", tunic: "#2e3a34", arm: "point", head: headR(u, { hair: "#1c1410", beard: "#2a1e18", long: true }), accent: "#c8c8d0" }],
    [69, null, { cloak: "#2a5a30", tunic: "#6a2a1e", arm: "table", flip: true, head: headR(u, { hair: "#d8c488", beard: "#c8b070", helm: "horse" }), accent: "#e8c048" }],
    [85, null, { cloak: "#27427e", tunic: "#2e4a8a", arm: "hilt", flip: true, head: imrahilHead(u, 0), accent: "#d8a838" }],
  ];
  // table first (behind hands) then figures
  o += P("M30 76L70 76L74 82L26 82Z", "#4a3a2a") + P("M26 82L74 82L74 100L26 100Z", "#241a14") + stroke("M26 82H74", "#ffcf8a", 0.4, 0.6);
  // the map spread on it
  o += P("M33 77.4L67 77.4L71 81L29 81Z", `url(#${u("map")})`) + stroke("M36 79C42 78 48 80 54 79M52 78.4C58 78 62 80 66 79.4", "#6a4a2a", 0.3, 0.6) + P("M58 79.4C60 78.4 63 78.4 64 79.4C62 80.4 60 80.4 58 79.4Z", "#8a2a1a", 'opacity=".6"') + stroke("M40 80C44 79 46 79.4 48 80", "#3a6a8a", 0.4, 0.6);
  o += C(50, 72, 14, `url(#${u("lamp")})`) + R(48.4, 72, 3.2, 4.4, "#3a2412") + P("M47.6 72L52.4 72L51.4 68.6L48.6 68.6Z", "#b8903a") + P("M48.4 68.6L51.6 68.6L51 65.4L49 65.4Z", "#ffe2a0") + flame(50, 72, 3.4, "#ff9a2a", "#fff0a0");
  for (const [x, , opts] of figs) o += `<g transform="translate(${x} ${feet}) scale(${sc})">${commander(u, opts)}</g>`;
  o += E(50, 76, 40, 12, `url(#${u("lamp")})`, 'opacity=".28"');
  // foreground rocks and grass
  o += P("M-4 112L-4 96C4 92 12 94 16 100L20 112Z", "#0a0606") + P("M84 112C86 100 94 94 104 96L104 112Z", "#0a0606") + stroke("M-2 96C4 93 12 95 16 100", "#ffb890", 0.4, 0.5) + reeds(33, 0, 100, 112, 50, 3, 8, "#090505", 0);
  const rr = rng(25);
  for (let i = 0; i < 24; i++) o += C(rr() * 100, 40 + rr() * 60, 0.2 + rr() * 0.3, "#ffc878", `opacity="${f(0.25 + rr() * 0.5)}"`);
  return finish(o, { vig: 1, grain: 1, bottom: 0.7 });
};

// =======================================================================================================
// Ambush: rangers in leaf-green cloaks, bows drawn
// =======================================================================================================
function ranger(u, kind) {
  // origin = the ground under the figure; facing right
  let o = "";
  if (kind === "bow") {
    // kneeling archer, drawing to the cheek
    o += P("M-16 0C-18 -14 -14 -30 -6 -42C0 -48 8 -48 12 -42C14 -32 10 -14 6 0Z", `url(#${u("cloak")})`);
    o += P("M-6 -42C0 -48 8 -48 12 -42C14 -32 10 -14 6 0L0 0C4 -14 6 -30 4 -42Z", "#000", 'opacity=".35"') + hatch(77, -16, -46, 28, 46, 40, 3, 70, "#8ac060", 0.3, 0.3) + hatch(78, -16, -46, 28, 46, 40, 3, 70, "#0a1a0a", 0.35, 0.3);
    // leaf patches on cloak
    const rl = rng(8);
    for (let i = 0; i < 14; i++) o += P(`M${f(-14 + rl() * 24)} ${f(-8 - rl() * 34)}c1.4 -1 3 -1 4 0c-1 1.4 -2.6 1.4 -4 0z`, rl() > 0.5 ? "#7aa850" : "#3e6a30", 'opacity=".6"');
    // kneeling legs
    o += P("M-4 -14C2 -16 10 -14 14 -10L16 -2L10 -1L8 -8L-2 -8Z", "#2c3a22") + P("M10 -1L18 -2L20 1L10 1Z", "#1a1208") + stroke("M-10 -3C-16 -2 -22 -1 -26 0", "#2c3a22", 5, 1);
    // hood + face in profile
    o += P("M-4 -52C-6 -60 2 -64 8 -60C12 -58 14 -52 12 -46C10 -44 6 -43 2 -44C-1 -46 -4 -48 -4 -52Z", `url(#${u("cloak")})`) + P("M4 -54C6 -55 10 -54 11 -52L12 -49C10 -48 9 -46 8 -45C6 -45 4 -46 3 -48Z", `url(#${u("skin")})`) + E(9, -52, 0.9, 0.45, "#0a0a0a") + P("M11 -52L13.4 -50L11.6 -49.4Z", "#d0a074") + stroke("M-2 -60C2 -64 8 -62 11 -58", "#c8f090", 0.4, 0.6);
    o += P("M-4 -52C0 -56 4 -56 6 -54L5 -52C2 -52 0 -52 -4 -50Z", "#1a2a14", 'opacity=".7"');
    // bow arm (extended) and draw arm
    o += P("M4 -44C12 -46 22 -47 34 -47L34 -44C22 -43 12 -41 4 -40Z", `url(#${u("cloak")})`) + stroke("M6 -45.4C16 -46.6 26 -47 34 -47", "#c8f090", 0.3, 0.6) + P("M33 -49C36 -49.4 37.6 -47 36 -44.6L33 -44.4Z", "#c8946a");
    o += P("M4 -44C-4 -44 -8 -40 -8 -34L-4 -34C-4 -38 0 -40 6 -41Z", `url(#${u("cloak")})`) + P("M6 -45C8 -45.4 10 -44.6 10 -43L7 -42Z", "#c8946a");
    // bow: limbs curving toward the target, string drawn to the cheek
    o += stroke("M33 -76C46 -66 46 -28 33 -17", "#3a2410", 1.6, 1) + stroke("M33 -76C46 -66 46 -28 33 -17", "#c88a4a", 0.4, 0.8) + stroke("M33 -76L9.6 -45.4L33 -17", "#f0e8c8", 0.25, 0.95);
    o += L(9.6, -45.4, 60, -45.8, "#6a4a22", 0.45) + P("M60 -45.8L56 -47.4L56 -44.2Z", "#c8d0dc") + P("M12 -45.4L8 -47.6L10 -45.4L8 -43.2Z", "#a0d070");
  } else if (kind === "point") {
    // standing ranger half behind a trunk, raising one hand to point
    o += P("M-9 0C-11 -16 -9 -34 -4 -48C0 -54 8 -54 10 -46C12 -34 10 -14 8 0Z", `url(#${u("cloak")})`) + P("M2 -50C6 -52 10 -48 10 -42C10 -26 9 -12 8 0L2 0C4 -14 4 -34 2 -50Z", "#000", 'opacity=".35"');
    o += P("M-4 -52C-6 -60 2 -64 7 -60C10 -57 11 -52 9 -47C7 -46 4 -46 2 -47C-1 -48 -4 -49 -4 -52Z", `url(#${u("cloak")})`) + P("M3 -54C5 -55 8 -54 9 -52L9.6 -49C8 -48 7 -47 6 -47C4 -47 3 -48 2.6 -50Z", `url(#${u("skin")})`) + E(7, -52, 0.8, 0.4, "#0a0a0a") + stroke("M-2 -60C2 -63 7 -61 9 -57", "#c8f090", 0.4, 0.6);
    o += P("M6 -44C12 -50 18 -58 24 -66L27 -64C21 -56 16 -48 10 -41Z", `url(#${u("cloak")})`) + P("M24 -67C26 -68 28 -66 27 -64L24 -63Z", "#c8946a") + stroke("M27 -66L33 -71", "#c8946a", 1.2, 1) + stroke("M12 -50C16 -56 20 -62 25 -67", "#c8f090", 0.3, 0.5);
    o += stroke("M-8 -30C-10 -20 -10 -10 -9 -2M-3 -34C-4 -22 -3 -10 -2 -2", "#000", 0.5, 0.4) + P("M-10 -52L-12 -20L-6 -2L-4 -44Z", "#2a2a1a", 'opacity="0"');
    o += P("M-9 -36L-17 -66L-14 -66L-5 -38Z", "#3a2410", 'opacity=".9"') + stroke("M-17 -66C-24 -50 -20 -24 -12 -12", "#3a2410", 1.2, 1);
  } else {
    // a hooded head and eyes in the ferns, bow tip raised
    o += P("M-9 0C-9 -8 -6 -14 -2 -17C2 -20 8 -20 9 -14C10 -8 9 -4 9 0Z", `url(#${u("cloak")})`) + P("M-4 -15C-4 -20 2 -22 6 -19C9 -17 9 -13 7 -11C4 -10 0 -10 -2 -11C-3 -12 -4 -13 -4 -15Z", `url(#${u("cloak")})`) + P("M0 -16C2 -17 6 -16 7 -14L7.4 -12.6C5 -11.4 2 -11.6 0 -12.6Z", `url(#${u("skin")})`) + E(4.6, -14.6, 0.7, 0.35, "#0a0a0a") + stroke("M-2 -19C2 -22 7 -20 9 -16", "#c8f090", 0.35, 0.6);
  }
  return o;
}
SCENES.ambush = () => {
  const u = ids("am");
  const d = defs(
    lin(u("bg"), [[0, "#0a1a0c"], [0.45, "#1f3d1a"], [1, "#5a7a2a"]]),
    rad(u("sun"), [[0, "#f4ffb0", 0.9], [0.4, "#c0e070", 0.35], [1, "#c0e070", 0]]),
    lin(u("cloak"), [[0, "#6a9a46"], [0.5, "#375a2a"], [1, "#16260f"]], 0, 0, 1, 1),
    lin(u("skin"), [[0, "#e8bc90"], [1, "#9a6a46"]], 0, 0, 1, 1),
    lin(u("beam"), [[0, "#f0ffb0", 0.55], [1, "#f0ffb0", 0]], 0, 0, 1, 1),
    lin(u("trunk"), [[0, "#4a4030"], [0.4, "#2a2418"], [1, "#0a0806"]], 0, 0, 1, 0),
  );
  let o = d + `<rect width="100" height="110" fill="url(#${u("bg")})"/>`;
  o += C(72, 0, 48, `url(#${u("sun")})`);
  // distant trunks and the sunlit forest path with the enemy
  for (const [x, w] of [[46, 2], [58, 1.6], [68, 2.4], [82, 2], [94, 3], [36, 1.6]]) o += P(`M${x - w} 70L${x - w * 0.7} 0L${x + w * 0.7} 0L${x + w} 70Z`, "#1a2a14", 'opacity=".8"');
  o += mist(u("m1"), 30, 40, "#a8d060", 0.25);
  o += P("M52 66C62 62 78 62 100 64L100 80C80 76 62 78 48 80Z", "#9ab050", 'opacity=".5"') + mist(u("m2"), 60, 14, "#e8f0a0", 0.3);
  // orcs creeping along the path: small dark figures with crude helms, spears and a torch
  const orc = (x, y, s) => G(P("M-2.2 0L2.2 0L2 -6L3 -9L0 -10.6L-3 -9L-2 -6Z", "#0c1008") + P("M-2.2 -10.4L-3.4 -12.6L-1 -11.4Z", "#0c1008") + P("M2.2 -10.4L3.4 -12.6L1 -11.4Z", "#0c1008") + C(0, -9.6, 1.9, "#12180c") + L(4, 0, 4.6, -14, "#12180c", 0.5) + P("M4.6 -14L3.8 -16.4L5.4 -16.4Z", "#c8d0a0") + E(1, -9.6, 0.5, 0.3, "#ff6a2a") + P("M-2.2 0L-1.6 0L-1.4 -6L-2 -6Z", "#9ab050", 'opacity=".35"'), `translate(${x} ${y}) scale(${s})`);
  o += orc(60, 68, 0.9) + orc(68, 70, 1) + orc(76, 69, 0.9) + orc(86, 72, 1.1) + orc(54, 66, 0.8);
  o += C(87, 60, 1.6, "#ff9a2a", 'opacity=".9"') + C(87, 60, 5, "#ff9a2a", 'opacity=".22"');
  // mid forest: ferns and a mossy fallen log with the hidden ranger
  o += P("M0 78C20 72 40 74 60 72C80 70 92 72 100 70L100 112L0 112Z", "#14260f") + hatch(5, 0, 74, 100, 38, 70, 4, -10, "#9ac060", 0.16, 0.3) + hatch(6, 0, 78, 100, 34, 50, 3, 0, "#000", 0.4, 0.4);
  // light shafts
  o += P("M62 0L74 0L48 100L20 100Z", `url(#${u("beam")})`, 'opacity=".4"') + P("M80 0L88 0L72 92L58 92Z", `url(#${u("beam")})`, 'opacity=".3"') + P("M44 0L50 0L28 92L16 92Z", `url(#${u("beam")})`, 'opacity=".25"');
  o += `<g transform="translate(78 94) scale(0.72)">${ranger(u, "point")}</g>`;
  // the great trunk on the left that hides the archers, and the one at right
  o += P("M-4 112L-4 0L14 0C16 30 14 70 22 112Z", `url(#${u("trunk")})`) + P("M-4 112L-4 0L3 0C5 30 4 70 8 112Z", "#8aa060", 'opacity=".12"') + hatch(9, -2, 0, 20, 112, 50, 8, 86, "#000", 0.4, 0.4) + hatch(10, -2, 0, 20, 112, 30, 6, 86, "#a8c070", 0.2, 0.3) + stroke("M13 4C15 30 13 70 21 108", "#c0e090", 0.5, 0.4);
  o += P("M92 0L104 0L104 112L90 112C94 70 90 30 92 0Z", `url(#${u("trunk")})`) + hatch(11, 90, 0, 14, 112, 40, 8, 86, "#000", 0.4, 0.4) + stroke("M91 4C94 30 90 70 90 108", "#c0e090", 0.4, 0.35);
  // the kneeling archer in the foreground
  o += E(30, 94, 28, 3, "#050a04", 'opacity=".55"');
  o += `<g transform="translate(26 95) scale(0.98)">${ranger(u, "bow")}</g>`;
  // a third ranger, almost invisible in the ferns
  o += `<g transform="translate(52 88)">${ranger(u, "peek")}</g>`;
  // ferns / leaves in front, hanging branches at the top
  const fern = (x, y, s, rot) => G(stroke("M0 0C0 -6 2 -12 6 -16M0 0C-2 -6 -6 -10 -12 -12M0 0C4 -4 10 -6 16 -4M0 0C-4 -2 -10 -2 -14 0M0 0C2 -8 2 -14 0 -20", "#0e1e0a", 2.2, 1) + stroke("M0 0C0 -6 2 -12 6 -16M0 0C-2 -6 -6 -10 -12 -12M0 0C4 -4 10 -6 16 -4M0 0C-4 -2 -10 -2 -14 0M0 0C2 -8 2 -14 0 -20", "#6a9a3a", 0.5, 0.8), `translate(${x} ${y}) rotate(${rot}) scale(${s})`);
  o += fern(6, 106, 1.4, -8) + fern(48, 108, 1.2, 6) + fern(70, 106, 1.1, -4) + fern(95, 104, 1.2, 10) + fern(20, 108, 1.1, 8);
  o += reeds(40, 0, 100, 112, 60, 4, 11, "#08140a", 0, "#8ac060");
  o += P("M10 -2C20 6 40 12 60 8C76 5 88 10 100 6L100 -2Z", "#060e06") + stroke("M30 0C34 8 28 14 32 20M64 0C66 6 62 10 64 14", "#0a160a", 0.8, 0.9);
  // hanging leaves
  const rl = rng(52);
  for (let i = 0; i < 18; i++) o += P(`M${f(rl() * 100)} ${f(rl() * 24)}c2 -1 4 0 5 2c-2 1.4 -4 1.4 -5 -2z`, rl() > 0.5 ? "#2a4a1c" : "#587a2c", `opacity="${f(0.5 + rl() * 0.4)}"`);
  const rr = rng(53);
  for (let i = 0; i < 40; i++) o += C(rr() * 100, rr() * 90, 0.2 + rr() * 0.35, "#f4ffb0", `opacity="${f(0.25 + rr() * 0.55)}"`);
  return finish(o, { vig: 1, grain: 1, bottom: 0.7 });
};
