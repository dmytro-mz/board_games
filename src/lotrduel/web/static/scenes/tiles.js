// Paintings: the seven Landmark tiles. Each entry is `"<tile id>": () => svgFragment` on a 100 x 74 canvas (see ./kit.js).
// The framed tile has its title plate over the top ~30% and the effect icons over the bottom ~20%: the subject lives in the middle band.
import * as K from "./kit.js";
const { rng, f, ids, lin, rad, defs, P, PS, C, E, R, L, G, sky, glow, stars, clouds, mist, ridge, flame, embers, finish } = K;

const H = 74;
const pts = (a) => a.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("");
const stroke = (d, c, w = 0.4, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`;
// short brush strokes scattered in a box (texture / hatching)
function hatch(seed, n, x, y, w, h, col, o = 0.25, sw = 0.3, len = 3, ang = -0.6) {
  const r = rng(seed);
  let d = "";
  for (let i = 0; i < n; i++) {
    const px = x + r() * w, py = y + r() * h, l = len * (0.5 + r());
    d += `M${f(px)} ${f(py)}l${f(Math.cos(ang) * l)} ${f(Math.sin(ang) * l)}`;
  }
  return stroke(d, col, sw, o);
}
// arched window with its centre at x
const arch = (x, y, w, h, c, extra = "") => P(`M${f(x - w / 2)} ${f(y + h)}V${f(y + w / 2)}Q${f(x - w / 2)} ${f(y)} ${f(x)} ${f(y)}Q${f(x + w / 2)} ${f(y)} ${f(x + w / 2)} ${f(y + w / 2)}V${f(y + h)}Z`, c, extra);
// a row of merlons on a flat line
function merl(x0, x1, y, w, h, fill, gap = w) {
  let d = "";
  for (let x = x0; x < x1; x += w + gap) d += `M${f(x)} ${f(y)}h${w}v${-h}h${-w}z`;
  return P(d, fill);
}
const star4 = (x, y, s, c, o = 1) => P(`M${f(x)} ${f(y - s)}L${f(x + s * 0.18)} ${f(y - s * 0.18)}L${f(x + s)} ${f(y)}L${f(x + s * 0.18)} ${f(y + s * 0.18)}L${f(x)} ${f(y + s)}L${f(x - s * 0.18)} ${f(y + s * 0.18)}L${f(x - s)} ${f(y)}L${f(x - s * 0.18)} ${f(y - s * 0.18)}Z`, c, `opacity="${o}"`);
// light streaks on water
function streaks(seed, n, x0, x1, y0, y1, col, o = 0.5, wmin = 1, wmax = 6, sw = 0.35) {
  const r = rng(seed);
  let d = "";
  for (let i = 0; i < n; i++) {
    const w = wmin + r() * (wmax - wmin), x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0);
    d += `M${f(x - w / 2)} ${f(y)}h${f(w)}`;
  }
  return stroke(d, col, sw, o);
}
// tiny wind-torn banner on a pole
function banner(x, y, len, col, dark, flagW = 5, flagH = 3, dir = 1) {
  return `${L(x, y, x, y - len, "#2a2018", 0.35)}<g transform="translate(${f(x)} ${f(y - len)})${dir < 0 ? " scale(-1 1)" : ""}">${PS(`M0 0C${f(flagW * 0.3)} ${f(-0.5)} ${f(flagW * 0.6)} ${f(0.6)} ${f(flagW)} ${f(0.1)}L${f(flagW * 0.8)} ${f(flagH * 0.5)}L${f(flagW)} ${f(flagH)}C${f(flagW * 0.6)} ${f(flagH + 0.5)} ${f(flagW * 0.3)} ${f(flagH - 0.4)} 0 ${f(flagH)}Z`, col, dark, 0.2)}</g>`;
}

export const TILES = {};

// ======================================================================================================== GREY HAVENS
TILES["grey-havens"] = () => {
  const u = ids("tgh");
  const d = defs(
    lin(u("sky"), [[0, "#5a72b0"], [0.28, "#a99ac4"], [0.52, "#f2b98e"], [0.78, "#ffe0a2"], [1, "#fff0c8"]]),
    lin(u("sea"), [[0, "#ffe2a6"], [0.14, "#efc09a"], [0.45, "#8f88b6"], [1, "#26356a"]]),
    lin(u("wl"), [[0, "#8f97c2"], [0.5, "#e9e6ee"], [1, "#fff0c4"]], 0, 0, 1, 0),
    lin(u("wl2"), [[0, "#7f88b6"], [0.55, "#d9d8e8"], [1, "#fbe6b8"]], 0, 0, 1, 0),
    lin(u("rf"), [[0, "#4a5f96"], [1, "#a8bce4"]], 0, 0, 1, 0),
    lin(u("hill"), [[0, "#7480ac"], [1, "#b5aacb"]]),
    lin(u("rock"), [[0, "#1f2345"], [1, "#0d1030"]]),
    lin(u("sail"), [[0, "#d7d5e6"], [0.5, "#fffbea"], [1, "#ffe4a0"]], 0, 0, 1, 0),
    rad(u("sun"), [[0, "#fffbe4", 1], [0.2, "#ffeab0", 0.85], [0.55, "#ffc27c", 0.3], [1, "#ffc27c", 0]]),
  );
  let s = `<rect width="100" height="${H}" fill="url(#${u("sky")})"/>`;
  // sun and sky glow
  s += `<circle cx="64" cy="37" r="40" fill="url(#${u("sun")})"/>`;
  s += C(64, 37, 3.4, "#fffdf0") + C(64, 37, 5.5, "#fff5c8", 'opacity=".5"');
  // long cloud streaks catching the light
  s += E(30, 17, 24, 1.1, "#f6c7a8", 'opacity=".55"') + E(36, 20, 18, 0.8, "#ffe0b0", 'opacity=".5"') + E(80, 24, 20, 1.2, "#f2b6a4", 'opacity=".5"') + E(78, 26.5, 14, 0.7, "#ffe6b8", 'opacity=".55"') + E(52, 12, 22, 0.9, "#c8a0c4", 'opacity=".5"') + E(90, 14, 12, 0.8, "#e8b0b4", 'opacity=".45"');
  s += stroke("M8 29H40M54 31H98M62 23H90", "#fff2cc", 0.4, 0.4);
  // far shores
  s += ridge(11, 41, 5, "#a79cc6", { bottom: 46, n: 5 }) + ridge(23, 43, 3, "#8f88b4", { bottom: 46, n: 5 }).replace("<path", '<path opacity=".9"');
  s += mist(u("m1"), 38, 9, "#ffe6c0", 0.55);
  // sea
  s += `<rect y="45" width="100" height="${H - 45}" fill="url(#${u("sea")})"/>`;
  // sun road on the water
  s += `<path d="M58 45H70L80 74H44Z" fill="#fff0c0" opacity=".28"/><path d="M61 45H67L72 74H52Z" fill="#fffbe0" opacity=".35"/>`;
  s += streaks(3, 26, 44, 84, 46, 70, "#fff6d8", 0.75, 2, 9, 0.32) + streaks(5, 22, 0, 100, 47, 73, "#b9b0dc", 0.4, 3, 10, 0.3);
  // the white city climbing the left headland
  s += `<path d="M0 17C6 18 12 24 18 31C26 38 34 41 46 45.5L46 50L0 50Z" fill="url(#${u("hill")})"/>`;
  s += stroke("M0 17C6 18 12 24 18 31C26 38 34 41 46 45.5", "#f6dcc0", 0.5, 0.7);
  const wall = (x, yb, w, h, id = "wl") => R(x - w / 2, yb - h, w, h, `url(#${u(id)})`) + R(x - w / 2 - 0.4, yb - h, w + 0.8, 0.8, "#fff2cc", 0, 'opacity=".85"') + R(x - w / 2, yb - 0.8, w, 0.8, "#6c78a8", 0, 'opacity=".3"');
  const tower = (x, yb, w, h, rh, id = "wl") => {
    let t = wall(x, yb, w, h, id);
    t += P(`M${f(x - w * 0.62)} ${f(yb - h)}Q${f(x - w * 0.2)} ${f(yb - h - rh * 0.55)} ${f(x)} ${f(yb - h - rh)}Q${f(x + w * 0.2)} ${f(yb - h - rh * 0.55)} ${f(x + w * 0.62)} ${f(yb - h)}Z`, `url(#${u("rf")})`);
    t += stroke(`M${f(x)} ${f(yb - h - rh)}Q${f(x + w * 0.2)} ${f(yb - h - rh * 0.55)} ${f(x + w * 0.62)} ${f(yb - h)}`, "#e3eeff", 0.35, 0.9);
    t += L(x, yb - h - rh, x, yb - h - rh - 1.6, "#f0dc9a", 0.25) + C(x, yb - h - rh - 1.7, 0.35, "#fff2b0");
    for (let y = yb - h + 2.3; y < yb - 3; y += 4.2) t += arch(x, y, w * 0.26, 2.4, "#ffd272");
    return t;
  };
  const house = (x, yb, w, h, roof = "#6076a8") => wall(x, yb, w, h, "wl2") + P(`M${f(x - w * 0.6)} ${f(yb - h)}L${f(x - w * 0.1)} ${f(yb - h - w * 0.36)}L${f(x + w * 0.6)} ${f(yb - h)}Z`, roof) + stroke(`M${f(x - w * 0.1)} ${f(yb - h - w * 0.36)}L${f(x + w * 0.6)} ${f(yb - h)}`, "#d8e4ff", 0.3, 0.8) + arch(x + w * 0.1, yb - h * 0.7, 1.4, 2, "#ffcf6c");
  // back row (high), then tiers coming down toward the water
  s += tower(6, 33, 4.6, 17, 7) + tower(14.5, 35, 4, 12, 5.5, "wl2");
  s += house(2, 30, 6, 5) + house(10, 34, 5, 5) + house(20, 37.5, 5.5, 5, "#566ca0") + house(26, 41, 5, 4.5);
  s += tower(22, 40, 3.6, 9, 4.5) + tower(32, 43, 3.2, 7, 4, "wl2");
  // terrace walls following the hill
  s += `<path d="M0 36C8 37 16 41 24 44.5L24 46L0 46Z" fill="url(#${u("wl2")})" opacity=".95"/>` + stroke("M0 36C8 37 16 41 24 44.5", "#fff0c8", 0.4, 0.8);
  s += house(8, 43, 6, 5.5, "#4f66a0") + house(16.5, 45, 5, 4.5) + house(29, 46, 5.5, 4, "#566ca0");
  // the great tower of the havens, tall and slender, on the point
  s += tower(40.5, 46, 5.4, 22, 9);
  s += tower(47, 47, 3.4, 11, 5, "wl2");
  // viaduct of arches across the inlet
  s += R(50, 41.5, 20, 4.8, `url(#${u("wl2")})`) + R(50, 41.2, 20, 0.8, "#fff2cc");
  for (let i = 0; i < 5; i++) s += P(`M${f(51 + i * 3.9)} 47.5V44.8Q${f(52.9 + i * 3.9)} 42.4 ${f(54.8 + i * 3.9)} 44.8V47.5Z`, "#4c5a92");
  s += stroke("M50 41.5H70", "#fff8dc", 0.3, 0.8) + hatch(2, 8, 50, 41.5, 20, 4, "#fff6d0", 0.35, 0.25, 1.4, 0);
  s += tower(70.5, 45.5, 3.4, 8, 4.5, "wl") + arch(70.5, 40.5, 1.1, 1.6, "#ffd272");
  // mist at the foot of the town + warm bloom
  s += mist(u("m2"), 43, 6, "#ffe9c8", 0.55);
  s += `<circle cx="42" cy="38" r="9" fill="#ffd282" opacity=".1"/>`;
  // reflections of town in the water
  s += `<path d="M2 46.2H46L47 48.5H0Z" fill="#a39acb" opacity=".5"/>` + `<path d="M36 46.5H46L44 54H38Z" fill="#fff0c8" opacity=".14"/>`;
  s += streaks(8, 12, 4, 48, 47.4, 53, "#ffe9b8", 0.5, 1.5, 5, 0.3);
  // the swan-prowed ship, setting out toward the light
  const ship = (x, y, k) => {
    let g = E(0, 2.8, 15, 1.1, "#2a2e66", 'opacity=".5"') + stroke("M-12 3.6H14M-9 4.4H10", "#ffe0a0", 0.3, 0.6);
    // sails and mast
    g += L(-1.5, -0.5, -1.5, -19, "#5a3d28", 0.55) + L(-1.5, -17.6, 9.5, -2.2, "#6a4a30", 0.3);
    g += `<path d="M-1.2 -17.6C3 -14 7.2 -9 9.2 -2.6L-1.2 -2.6Z" fill="url(#${u("sail")})" stroke="#c9b690" stroke-width=".25"/>`;
    g += stroke("M1.8 -15C3.3 -11 4.6 -7 4.8 -3", "#c9b6a0", 0.25, 0.55) + stroke("M4.4 -13C6.2 -10 7.5 -6 7.9 -3", "#d9c8a8", 0.25, 0.5);
    g += `<path d="M-1.8 -15.5C-5 -12 -7 -8 -7.6 -3.2L-1.8 -3.2Z" fill="#d6d3e6" stroke="#b8b0c6" stroke-width=".25"/>`;
    g += P("M-1.5 -19L4 -18.3L-1.5 -17.4Z", "#f2a24c");
    // hull and swan neck
    g += `<path d="M-13.5 -3.6C-12.6 -1.5 -11.5 1.6 -8 3.2C-1 4.6 7 4.2 11.6 1.6C14.2 0.2 15.4 -1.8 15.4 -4.8C16.8 -7 17 -9.8 15.9 -12.2C16.9 -12.5 17.9 -11.9 18.2 -10.9C18.7 -9.4 17.8 -8 16.7 -7.2C17.2 -4.6 17 -2 15.2 0.2C11.5 4.4 2 5.4 -6 4.2C-11 3.2 -13.4 0.4 -13.5 -3.6Z" fill="#f7f1e2" stroke="#c9bda8" stroke-width=".3"/>`;
    g += P("M15.9 -12.2C16.6 -14.2 18.8 -14.6 19.9 -13C20.4 -12.2 20.2 -11.2 19.4 -10.8L22.4 -10.2L19.4 -9.5C18.7 -8.6 17.2 -8.5 16.7 -9.6C16.3 -10.5 16 -11.4 15.9 -12.2Z", "#fffdf4");
    g += P("M18.8 -10L22.4 -10.2L19.4 -9.4Z", "#f0a040") + C(18.5, -12, 0.35, "#2a2030");
    g += P("M-13.5 -3.6C-12.6 -1.5 -11.5 1.6 -8 3.2C-1 4.6 7 4.2 11.6 1.6C8 3 -4 3 -9 0.2Z", "#9a95b8", 'opacity=".6"');
    g += stroke("M-12 -2.4H14.5", "#d2a05a", 0.45, 0.8) + hatch(5, 6, -11, -3, 24, 5, "#b8aec8", 0.4, 0.22, 3, 0);
    // wings of the swan, carved
    g += stroke("M12.2 -3.2C13.6 -5.4 14 -8 14 -9.6", "#d8cdb6", 0.3, 0.8);
    g += C(8, -1.4, 0.4, "#ffcc66") + C(3, -1.4, 0.4, "#ffcc66") + C(-3, -1.2, 0.4, "#ffcc66");
    return G(g, `translate(${x} ${y}) scale(${k})`);
  };
  s += ship(73, 54.6, 0.82);
  // gulls
  s += stroke("M24 22q1.2-1.6 2.4 0q1.2-1.6 2.4 0M30 27q1-1.3 2 0q1-1.3 2 0M88 18q1-1.4 2 0q1-1.4 2 0", "#5a5a88", 0.3, 0.8);
  // foreground: dark rocky shore with a mooring post and reeds, a jetty to the left
  s += `<path d="M0 58C6 56 14 58 20 62C26 66 30 70 34 74H0Z" fill="url(#${u("rock")})"/>` + stroke("M0 58C6 56 14 58 20 62C26 66 30 70 34 74", "#f6b88c", 0.5, 0.5);
  s += `<path d="M100 61C94 60 88 62 83 66C79 69 78 72 77 74H100Z" fill="url(#${u("rock")})"/>` + stroke("M100 61C94 60 88 62 83 66", "#f6b88c", 0.45, 0.5);
  s += `<path d="M10 56.5H42V57.6H10Z" fill="#2b2548"/>` + [12, 20, 28, 36, 41].map((x) => R(x - 0.4, 56.4, 0.8, 5.2, "#1d1a3a")).join("") + stroke("M10 56.4H42", "#e6b88a", 0.4, 0.6);
  s += L(26, 56.4, 26, 50.6, "#1d1a3a", 0.6) + `<circle cx="26" cy="49.8" r="1.5" fill="#ffd27a"/>` + glow(u("lam"), 26, 49.8, 6, "#ffd27a", 0.5);
  s += stroke("M80 68C80.5 62 82 58 84 54M83 68C83 62 85 57 88 55M86 69C86.5 64 88 61 91 58M77 70C77 65 78 61 80 58", "#14173a", 0.5, 0.95);
  s += stroke("M8 68C9 63 11 60 14 58M12 70C12.5 65 15 62 18 61", "#14173a", 0.5, 0.95);
  s += mist(u("m3"), 56, 8, "#ffe0b0", 0.22);
  return finish(d + s, { h: H, bottom: 0.7 });
};

// ======================================================================================================== HELM'S DEEP
TILES["helms-deep"] = () => {
  const u = ids("thd");
  const d = defs(
    lin(u("sky"), [[0, "#070b1a"], [0.45, "#1d2a52"], [0.8, "#4a5f8e"], [1, "#8ea0c2"]]),
    lin(u("wall"), [[0, "#2a3454"], [0.55, "#47506e"], [1, "#6a6a78"]]),
    lin(u("wallL"), [[0, "#7a5a44"], [1, "#4a4458"]], 0, 0, 1, 0),
    lin(u("tower"), [[0, "#262e4c"], [0.5, "#4c536e"], [1, "#74707a"]], 0, 0, 1, 0),
    lin(u("rock"), [[0, "#3a4264"], [1, "#12162c"]]),
    lin(u("slope"), [[0, "#232a48"], [1, "#0b0e1e"]]),
    rad(u("tg"), [[0, "#ffd080", 0.95], [0.3, "#ff9a3a", 0.45], [1, "#ff6a1a", 0]]),
    rad(u("fl"), [[0, "#f4f8ff", 0.95], [0.35, "#b8cdf6", 0.4], [1, "#8ea8e0", 0]]),
  );
  let s = `<rect width="100" height="${H}" fill="url(#${u("sky")})"/>`;
  s += stars(12, 14, 20).replace(/opacity="/g, 'opacity=".5" data-o="');
  // lightning flash behind the peaks and storm clouds
  s += `<circle cx="34" cy="22" r="26" fill="url(#${u("fl")})"/>`;
  s += E(20, 12, 34, 5, "#0e1428", 'opacity=".7"') + E(66, 9, 40, 5, "#10172e", 'opacity=".7"') + E(48, 20, 30, 2.4, "#4a5c88", 'opacity=".5"') + E(80, 21, 20, 1.8, "#5f74a2", 'opacity=".5"');
  s += `<path d="M34 6L31 15L35.4 17.4L30.6 29L33.8 31L28 40" fill="none" stroke="#f4f8ff" stroke-width=".7" stroke-linejoin="round" opacity=".95"/><path d="M34 6L31 15L35.4 17.4L30.6 29L33.8 31L28 40" fill="none" stroke="#a8c2ff" stroke-width="1.8" opacity=".35"/>`;
  // far white mountains, snow-capped
  s += ridge(31, 28, 17, "#3a4a78", { rim: "#c2d2f4", bottom: 52, n: 7, rough: 0.6 });
  s += hatch(3, 24, 0, 24, 100, 24, "#dbe6ff", 0.2, 0.28, 3, -1.2);
  s += mist(u("m1"), 34, 14, "#8ea6d8", 0.42);
  s += ridge(44, 38, 12, "#242e54", { rim: "#7f93c4", bottom: 56, n: 7, rough: 0.6 });
  s += mist(u("m2"), 42, 12, "#6f87bd", 0.3);
  // the Hornburg: rock spur, keep and tower on the right
  s += `<path d="M58 60C62 54 63 46 66 41C70 37 76 36 84 35L100 33V66L58 66Z" fill="url(#${u("rock")})"/>`;
  s += stroke("M58 60C62 54 63 46 66 41C70 37 76 36 84 35", "#e8a266", 0.6, 0.7);
  s += hatch(9, 18, 60, 36, 40, 26, "#6a74a4", 0.3, 0.3, 3, -0.9);
  // outer curtain of the burg
  s += R(62, 40, 22, 8, `url(#${u("tower")})`) + merl(62, 84, 40, 1.8, 1.8, "#4c536e", 1.2) + R(62, 40, 22, 0.7, "#ffc888", 0, 'opacity=".5"');
  // the keep behind, with a steep roof
  s += R(66, 27, 11, 14, `url(#${u("tower")})`) + P("M64.6 27L71.5 19.5L78.4 27Z", "#1e2640") + stroke("M71.5 19.5L78.4 27", "#b9c8ee", 0.35, 0.7) + R(65.2, 27, 12.6, 1, "#555d7e");
  s += arch(69, 31, 1.6, 3, "#ff9c3c") + arch(74, 31, 1.6, 3, "#ffb04c");
  // the great Hornburg tower: tapering, with a projecting parapet
  s += `<path d="M80 49L81.5 29H92.5L94 49Z" fill="url(#${u("tower")})"/>` + R(79.5, 25.5, 15, 3.8, "#4c5272") + merl(79.8, 94.5, 25.5, 1.7, 1.8, "#4c5272", 1.2) + R(79.5, 28.2, 15, 1, "#2a3050");
  s += stroke("M93 29L94 49", "#ffc888", 0.5, 0.65) + stroke("M81.5 29L80 49", "#12162c", 0.5, 0.6);
  s += hatch(5, 14, 81, 30, 12, 18, "#1a2040", 0.35, 0.28, 2, 1.4) + arch(87.4, 33, 2.2, 5, "#ffb04c") + arch(87.4, 41, 1.8, 4, "#ff9c3c");
  s += glow(u("g1"), 87.4, 36, 9, "#ff9a3a", 0.5);
  // torch on the tower and the Rohan banner
  s += R(94.4, 22, 0.5, 4, "#2a1d12") + flame(94.7, 22.4, 3.2) + glow(u("g2"), 94.7, 21, 6, "#ffb050", 0.6);
  s += banner(79.8, 25.5, 11, "#2d6a40", "#12281a", 7, 4.3, -1) + `<path d="M74.2 16.6q1-1.2 2.2-.6q.8-1 1.4-.2l-.8.8q.6.8-.4 1.2l-.7-.5l-.8 1.1z" fill="#f0ead0"/>`;
  // the long Deeping Wall: running from the left foreground to the burg, rising along the slope
  const yt = (x) => 46.5 - 6.4 * (x / 62), yb = (x) => 63 - 14 * (x / 62);
  s += `<path d="M0 ${yt(0)}L62 ${yt(62)}L62 ${yb(62)}L0 ${yb(0)}Z" fill="url(#${u("wall")})"/>`;
  // warm torch wash on the wall face + courses of stone
  s += `<path d="M0 ${yt(0)}L62 ${yt(62)}L62 ${yb(62)}L0 ${yb(0)}Z" fill="url(#${u("tg")})" opacity="0"/>`;
  for (const tx of [12, 31, 50]) s += `<circle cx="${tx}" cy="${f(yt(tx) + 4.5)}" r="18" fill="url(#${u("tg")})" opacity=".8"/>`;
  for (let i = 1; i < 5; i++) s += stroke(`M0 ${f(yt(0) + i * 3.2)}L62 ${f(yt(62) + i * 1.8)}`, "#12162c", 0.25, 0.5);
  s += hatch(21, 40, 0, 40, 62, 22, "#0e1226", 0.3, 0.25, 2.5, 0.2) + hatch(22, 22, 0, 40, 62, 18, "#a8a0a4", 0.2, 0.25, 2, -0.1);
  // parapet along the top
  let top = "";
  for (let x = 0; x < 62; x += 3.7) top += `M${f(x)} ${f(yt(x))}v-2.1h2.2v2.1z`;
  s += P(top, "#4a526e") + stroke(`M0 ${yt(0)}L62 ${yt(62)}`, "#ffc888", 0.55, 0.75) + `<path d="M0 ${f(yt(0) - 0.4)}L62 ${f(yt(62) - 0.4)}" stroke="#12162c" stroke-width=".5" opacity=".5"/>`;
  // buttresses
  for (const bx of [8, 21, 40, 55]) s += `<path d="M${bx} ${f(yb(bx) + 0.5)}L${bx + 1} ${f(yt(bx + 1) + 2)}L${bx + 3.2} ${f(yt(bx + 1) + 2)}L${bx + 4.4} ${f(yb(bx) + 0.5)}Z" fill="#1b2140" opacity=".6"/>`;
  // the culvert, glowing with fire (where the wall will be breached)
  s += `<path d="M27 ${f(yb(27))}V${f(yb(27) - 4)}Q31.5 ${f(yb(27) - 9.4)} 36 ${f(yb(27) - 4)}V${f(yb(27))}Z" fill="#06070f"/>` + `<path d="M28.6 ${f(yb(27))}V${f(yb(27) - 3.6)}Q31.5 ${f(yb(27) - 7)} 34.4 ${f(yb(27) - 3.6)}V${f(yb(27))}Z" fill="#ff7a22" opacity=".55"/>` + stroke(`M27 ${f(yb(27) - 4)}Q31.5 ${f(yb(27) - 9.4)} 36 ${f(yb(27) - 4)}`, "#7a7c96", 0.5, 0.9);
  // torches on the wall
  for (const tx of [12, 31, 50]) {
    const ty = yt(tx) + 3.2;
    s += R(tx - 0.25, ty, 0.5, 2.4, "#2a1d12") + flame(tx, ty + 0.2, 3.2) + glow(u("t" + tx), tx, ty - 1, 6, "#ffb050", 0.55);
  }
  // wall banners (green, with the white horse)
  s += banner(20, yt(20) - 1.5, 7.5, "#2d6a40", "#12281a", 4.6, 3.1, -1) + banner(41, yt(41) - 1.5, 8, "#2d6a40", "#12281a", 4.6, 3.1, -1) + banner(5, yt(5) - 1.5, 7, "#2d6a40", "#12281a", 4.4, 3, -1);
  // arrow slits glow
  for (const sx of [5, 17, 24, 37, 45, 58]) s += R(sx, f(yt(sx) + 2.2), 0.55, 2, "#ffb04c");
  // defenders along the parapet: tiny helmeted heads and spears
  for (const hx of [3, 9.6, 14.6, 25.6, 35.4, 46, 53.5, 57.5]) {
    const hy = yt(hx);
    s += P(`M${f(hx - 0.9)} ${f(hy)}V${f(hy - 1.6)}Q${f(hx)} ${f(hy - 3.2)} ${f(hx + 0.9)} ${f(hy - 1.6)}V${f(hy)}Z`, "#0e1226") + L(hx + 1.3, hy, hx + 1.9, hy - 6.2, "#1a1e34", 0.25) + P(`M${f(hx + 1.9)} ${f(hy - 6.2)}l-.35 1l.7 0z`, "#e0e6f4");
  }
  // siege ladders and tiny torch-bearing attackers swarming below
  for (const [lx, lh] of [[10, 12], [24, 10], [38, 11], [46, 9], [53, 10]]) {
    const y1 = yb(lx) + 1.5, y0 = yt(lx) + 0.6, dx = -3.2;
    s += L(lx, y1 + 4, lx + dx * 0.2, y0 + 0.2, "#1a1208", 0.55) + L(lx + 1.3, y1 + 4, lx + 1.3 + dx * 0.2, y0 + 0.2, "#1a1208", 0.55);
    for (let k = 0; k < 5; k++) { const yy = y0 + 1.5 + k * ((y1 + 4 - y0) / 5.4); s += L(lx + dx * 0.1 * (1 - k / 5), yy, lx + 1.3 + dx * 0.1 * (1 - k / 5), yy, "#3a2a18", 0.3); }
  }
  // dark slope in the foreground with a host of torches
  s += `<path d="M0 ${f(yb(0))}L62 ${f(yb(62))}L66 66L100 62V74H0Z" fill="url(#${u("slope")})"/>`;
  s += stroke(`M0 ${f(yb(0))}L62 ${f(yb(62))}`, "#6a6a8c", 0.35, 0.5);
  const r = rng(77);
  for (let i = 0; i < 26; i++) {
    const x = 2 + i * 3.8 + r() * 2, y = 63 + r() * 8 - (x / 100) * 7;
    s += P(`M${f(x - 0.8)} ${f(y + 2)}V${f(y - 0.6)}Q${f(x)} ${f(y - 2.2)} ${f(x + 0.8)} ${f(y - 0.6)}V${f(y + 2)}Z`, "#04050c") + L(x + 1.1, y + 1.6, x + 1.8, y - 3.6, "#10142a", 0.3);
    if (i % 3 === 0) s += C(x - 1.2, y - 2.6, 0.55, "#ffd070") + C(x - 1.2, y - 2.6, 1.8, "#ff9a3a", 'opacity=".28"');
  }
  // rain
  let rain = "";
  const rr = rng(5);
  for (let i = 0; i < 52; i++) { const x = rr() * 110, y = rr() * H; rain += `M${f(x)} ${f(y)}l-1.6 4.4`; }
  s += stroke(rain, "#bcd0f4", 0.2, 0.3);
  s += mist(u("m3"), 56, 8, "#6a86c0", 0.28);
  return finish(d + s, { h: H, bottom: 0.7 });
};

// ======================================================================================================== ISENGARD
TILES.isengard = () => {
  const u = ids("tis");
  const ox = 72, rcx = 56;
  const d = defs(
    lin(u("sky"), [[0, "#10151a"], [0.4, "#34413f"], [0.72, "#7a5a40"], [1, "#e08a38"]]),
    lin(u("orth"), [[0, "#05060a"], [0.5, "#161922"], [1, "#363846"]], 0, 0, 1, 0),
    lin(u("orthF"), [[0, "#040509"], [1, "#0c0e16"]], 0, 0, 1, 0),
    lin(u("glowT"), [[0, "#ff8a2a", 0], [0.55, "#ff8a2a", 0], [1, "#ff7a1c", 0.75]]),
    lin(u("ground"), [[0, "#3a2c24"], [1, "#0e0b0b"]]),
    lin(u("ring"), [[0, "#6a6068"], [1, "#1a1820"]]),
    rad(u("pf"), [[0, "#0c0b0c", 0.9], [0.6, "#1c1614", 0.6], [1, "#2a1e18", 0]]),
    rad(u("pu"), [[0, "#a04a1c", 0.55], [1, "#a04a1c", 0]]),
    rad(u("fire"), [[0, "#ffd080", 0.95], [0.35, "#ff7a1c", 0.5], [1, "#ff4a10", 0]]),
    rad(u("pal"), [[0, "#f4fff0", 1], [0.3, "#bfe8c0", 0.5], [1, "#8ad8a0", 0]]),
  );
  let s = `<rect width="100" height="${H}" fill="url(#${u("sky")})"/>`;
  s += `<circle cx="50" cy="48" r="46" fill="url(#${u("fire")})" opacity=".55"/>`;
  s += E(18, 24, 22, 2.4, "#0b0c0e", 'opacity=".6"') + E(82, 20, 24, 3, "#0b0c0e", 'opacity=".6"') + E(62, 31, 26, 1.5, "#a8683c", 'opacity=".35"') + E(24, 36, 20, 1.2, "#c8803c", 'opacity=".3"');
  s += ridge(14, 38, 16, "#364448", { rim: "#e8b078", bottom: 54, n: 7, rough: 0.58 });
  s += hatch(7, 18, 0, 32, 100, 20, "#d8c8a8", 0.14, 0.26, 3, -1);
  s += mist(u("m1"), 40, 12, "#b8805c", 0.42);
  s += ridge(41, 45, 8, "#1f2a2e", { rim: "#d89058", bottom: 56, n: 7, rough: 0.55 });
  s += `<rect y="50" width="100" height="24" fill="url(#${u("ground")})"/>`;
  // the Ring of Isengard
  s += `<ellipse cx="${rcx}" cy="56" rx="50" ry="10.5" fill="url(#${u("ring")})"/><ellipse cx="${rcx}" cy="55.2" rx="45" ry="8.6" fill="#2a2420"/><ellipse cx="${rcx}" cy="55.8" rx="42" ry="7.2" fill="#3a2c24"/>`;
  s += `<path d="M${rcx - 50} 56C${rcx - 42} 45 ${rcx + 42} 45 ${rcx + 50} 56" fill="none" stroke="#e8a468" stroke-width=".7" opacity=".75"/>` + hatch(11, 24, rcx - 48, 56, 96, 9, "#0a0a0c", 0.3, 0.3, 2.5, 0);
  s += merl(8, 98, 47.6, 1.3, 1, "#1a1418", 2.4).replace("<path", '<path opacity=".5"');
  // forge pits inside the ring, glowing
  s += `<ellipse cx="${rcx}" cy="57" rx="40" ry="5.6" fill="url(#${u("fire")})" opacity=".4"/>`;
  for (const [fx, fy, sc] of [[24, 56, 1.5], [38, 58, 1.1], [58, 59, 1], [88, 55.6, 1.5], [48, 57, 0.8]]) {
    s += `<circle cx="${fx}" cy="${fy - 1}" r="${f(7 * sc)}" fill="url(#${u("fire")})"/>` + E(fx, fy, 3.4 * sc, 0.9 * sc, "#120c0a") + flame(fx - 0.2, fy, 4 * sc) + flame(fx + 1.2, fy + 0.1, 2.6 * sc, "#ff5a14", "#ffc040");
  }
  // chimneys and wind-blown smoke columns (soft puffs, lit from below)
  const chim = (x, y, h) => R(x - 1.1, y - h, 2.2, h, "#0d0c10") + R(x - 1.5, y - h - 0.5, 3, 0.9, "#1f1c22") + `<ellipse cx="${x}" cy="${f(y - h - 0.2)}" rx="1.3" ry=".4" fill="#ff7a1c" opacity=".9"/>`;
  s += chim(12, 53.5, 8) + chim(44, 55, 5) + chim(80, 54, 6) + chim(31, 54, 4.5);
  const sm = rng(66);
  for (const [cx, cy, k] of [[12, 45, 1.1], [44, 49, 0.8], [80, 47, 0.9], [31, 49, 0.8]]) {
    s += `<circle cx="${cx}" cy="${cy + 2}" r="${f(4 * k)}" fill="url(#${u("pu")})"/>`;
    for (let i = 0; i < 6; i++) { const t = i / 5; s += `<circle cx="${f(cx + t * 14 * k + (sm() - 0.5) * 2)}" cy="${f(cy - t * 14 * k)}" r="${f((2.2 + t * 4.6) * k)}" fill="url(#${u("pf")})"/>`; }
  }
  // ORTHANC: black faceted tower with four horns, rim-lit by the forges below
  s += `<g transform="translate(0 9.5) scale(1 .83)">`;
  const body = `M${ox - 9} 55L${ox - 5.6} 33L${ox - 4.2} 17L${ox + 4.2} 17L${ox + 5.6} 33L${ox + 9} 55Z`;
  s += `<path d="${body}" fill="url(#${u("orth")})"/>`;
  s += `<path d="M${ox - 9} 55L${ox - 5.6} 33L${ox - 4.2} 17L${ox - 0.6} 17L${ox - 1.4} 55Z" fill="url(#${u("orthF")})"/>`;
  s += `<path d="M${ox + 3.6} 55L${ox + 2.8} 17L${ox + 4.2} 17L${ox + 5.6} 33L${ox + 9} 55Z" fill="#3c3e50" opacity=".4"/>`;
  s += `<path d="${body}" fill="url(#${u("glowT")})"/>`;
  s += stroke(`M${ox + 9} 55L${ox + 5.6} 33L${ox + 4.2} 17`, "#ffa860", 0.6, 0.9) + stroke(`M${ox - 9} 55L${ox - 5.6} 33L${ox - 4.2} 17`, "#7a4a38", 0.4, 0.4);
  for (let i = 0; i < 10; i++) { const y = 21 + i * 3.4, w = 4.3 + ((y - 17) / 38) * 4.5; s += stroke(`M${f(ox - w)} ${f(y)}Q${ox} ${f(y + 0.9)} ${f(ox + w)} ${f(y)}`, "#000", 0.35, 0.55) + stroke(`M${f(ox + 1)} ${f(y + 0.6)}L${f(ox + w)} ${f(y)}`, "#5a5a70", 0.2, 0.35); }
  for (const wy of [30, 38, 45]) s += R(ox - 0.35, wy, 0.7, 2.6, "#ff9a3a", 0, 'opacity=".8"');
  s += `<path d="M${ox - 6.4} 17.8L${ox - 5.6} 14.6L${ox + 5.6} 14.6L${ox + 6.4} 17.8Z" fill="#090a10"/>` + stroke(`M${ox - 6.4} 17.8L${ox + 6.4} 17.8`, "#ffb070", 0.35, 0.55);
  s += `<path d="M${ox - 5.6} 14.8L${ox - 7.4} 3.4L${ox - 3.6} 12.6Z" fill="#0b0c12"/><path d="M${ox - 3} 14.8L${ox - 2.4} 0.4L${ox - 0.6} 14.8Z" fill="#0b0c12"/><path d="M${ox + 0.6} 14.8L${ox + 2.4} -0.6L${ox + 3.1} 14.8Z" fill="#14161e"/><path d="M${ox + 3.8} 14.8L${ox + 4.6} 12.6L${ox + 7.6} 2.6Z" fill="#14161e"/>`;
  s += stroke(`M${ox + 7.6} 2.6L${ox + 3.8} 14.8M${ox + 2.4} -0.6L${ox + 3.1} 14.8`, "#ffa860", 0.35, 0.7);
  s += `<circle cx="${ox}" cy="15.6" r="7" fill="url(#${u("pal")})" opacity=".8"/>` + arch(ox, 15.2, 1.6, 2.4, "#f6fff0") + C(ox, 16.4, 0.8, "#fff");
  s += `</g>`;
  s += embers(14, 26, "#ffb050", 12, 58);
  // felled trees: stumps and logs in the foreground
  const r = rng(31);
  for (let i = 0; i < 9; i++) {
    const x = 3 + i * 11.5 + r() * 4, y = 62 + r() * 8, k = 0.8 + r() * 0.8;
    s += E(x, y + 0.6 * k, 3.2 * k, 1 * k, "#060506") + `<path d="M${f(x - 2.8 * k)} ${f(y + 0.4 * k)}L${f(x - 2.2 * k)} ${f(y - 3 * k)}Q${f(x)} ${f(y - 4.2 * k)} ${f(x + 2.2 * k)} ${f(y - 3 * k)}L${f(x + 2.8 * k)} ${f(y + 0.4 * k)}Z" fill="#1e1612"/>` + E(x, y - 3.1 * k, 2.2 * k, 0.8 * k, "#8a5a38") + E(x, y - 3.1 * k, 1.3 * k, 0.45 * k, "#c08a54", 'opacity=".7"') + stroke(`M${f(x + 2.2 * k)} ${f(y - 3 * k)}L${f(x + 2.7 * k)} ${f(y + 0.2)}`, "#ff9a50", 0.35, 0.7);
  }
  s += `<path d="M0 66C14 64 24 68 40 70C52 71 60 70 72 70C86 69 94 66 100 66V74H0Z" fill="#0a0809"/>` + stroke("M0 66C14 64 24 68 40 70", "#c87a42", 0.4, 0.5);
  s += `<path d="M58 69.4L82 66.4L82.4 68.6L58.4 71.8Z" fill="#150f0c"/>` + stroke("M58 69.4L82 66.4", "#ffa05a", 0.4, 0.7);
  s += L(10, 71, 10, 55, "#1a120c", 0.8) + L(10, 55.5, 14.4, 55.5, "#1a120c", 0.6) + R(13.6, 55.4, 1.6, 2.6, "#d8e8c0") + glow(u("lan"), 14.4, 56.8, 8, "#e8ffc8", 0.65) + stroke("M13.6 55.4h1.6", "#1a120c", 0.4);
  s += mist(u("m3"), 50, 10, "#d89258", 0.2);
  return finish(d + s, { h: H, bottom: 0.7 });
};

// ======================================================================================================== MINAS TIRITH
TILES["minas-tirith-tile"] = () => {
  const u = ids("tmt");
  const d = defs(
    lin(u("sky"), [[0, "#4a82c6"], [0.5, "#9fc8e8"], [0.85, "#f3e8cc"], [1, "#f9e6b8"]]),
    lin(u("wl"), [[0, "#a7b2d0"], [0.5, "#eeedf0"], [1, "#fff3d2"]], 0, 0, 1, 0),
    lin(u("wl2"), [[0, "#8e9ac0"], [0.55, "#d6d8e6"], [1, "#fbe9c0"]], 0, 0, 1, 0),
    lin(u("mtn"), [[0, "#4f5f88"], [0.6, "#7a88ac"], [1, "#b4bcd2"]], 0, 0, 1, 0),
    lin(u("fld"), [[0, "#a9bd72"], [0.4, "#6f9448"], [1, "#2f5a30"]]),
    lin(u("rock"), [[0, "#6f6c78"], [0.6, "#a8a0a0"], [1, "#e0cfb0"]], 0, 0, 1, 0),
    lin(u("road"), [[0, "#e8d9b0"], [1, "#a8906a"]]),
    rad(u("sun"), [[0, "#fffbe0", 0.95], [0.3, "#ffe9a8", 0.45], [1, "#ffe9a8", 0]]),
  );
  let s = `<rect width="100" height="${H}" fill="url(#${u("sky")})"/>`;
  s += `<circle cx="92" cy="14" r="34" fill="url(#${u("sun")})"/>` + C(92, 14, 3, "#fffdf0", 'opacity=".9"');
  s += clouds(3, 14, 6, "#fff", 0.6, 1.1) + clouds(8, 26, 4, "#eef4ff", 0.5, 0.8) + E(22, 22, 14, 1.4, "#fff", 'opacity=".55"');
  // Mount Mindolluin behind the city (light from the right)
  s += `<path d="M0 42L10 33L22 27L31 18L38 9L45 13L52 7L60 17L74 25L88 31L100 36V56H0Z" fill="url(#${u("mtn")})"/>`;
  s += `<path d="M38 9L52 7L60 17L56 24L50 21L47 30L40 24L36 17Z" fill="#fff" opacity=".78"/><path d="M38 9L45 13L40 24L36 17Z" fill="#c4d2ee" opacity=".7"/><path d="M52 7L60 17L56 24L50 21L47 30L45 13Z" fill="#fffdf0" opacity=".85"/>`;
  s += `<path d="M31 18L38 9L36 17L30 26Z" fill="#fff" opacity=".6"/><path d="M60 17L74 25L66 24L58 30Z" fill="#fff" opacity=".5"/>`;
  s += hatch(4, 22, 0, 20, 100, 30, "#26305a", 0.25, 0.3, 4, 1.1) + hatch(5, 14, 40, 18, 55, 28, "#dfe9ff", 0.2, 0.28, 3.5, 1.2);
  s += mist(u("m1"), 38, 14, "#cfe0f2", 0.5);
  // the plain of the Pelennor
  s += `<path d="M0 52C20 49 50 51 100 50V74H0Z" fill="url(#${u("fld")})"/>`;
  s += E(16, 60, 26, 3, "#bcd078", 'opacity=".35"') + E(88, 62, 24, 3.4, "#9ab864", 'opacity=".3"');
  // field strips and farms
  const fr = rng(17);
  for (let i = 0; i < 14; i++) { const x = fr() * 100, y = 54 + fr() * 18, w = 5 + fr() * 8; s += P(`M${f(x)} ${f(y)}h${f(w)}l${f(w * 0.3)} 1.8h${f(-w)}z`, fr() > 0.5 ? "#c3cf7c" : "#5f8a3c", 'opacity=".35"'); }
  // the great spur of rock and the city: seven tiers
  const cx0 = 62;
  s += `<path d="M${cx0 - 36} 56L${cx0 - 26} 46L${cx0 - 14} 40L${cx0 + 4} 33L${cx0 + 16} 31L${cx0 + 30} 38L${cx0 + 40} 50L${cx0 + 40} 58Z" fill="#8e8aa0"/>`;
  s += hatch(1, 20, cx0 - 30, 36, 70, 20, "#3a3a58", 0.25, 0.3, 3, -1);
  s += `<path d="M${cx0 + 16} 30L${cx0 + 21} 36L${cx0 + 38} 52L${cx0 + 38} 58L${cx0 + 10} 58Z" fill="url(#${u("rock")})"/>` + stroke(`M${cx0 + 16} 30L${cx0 + 21} 36L${cx0 + 38} 52`, "#fff4d0", 0.5, 0.8);
  const tiers = 7, step = 4.6;
  const roofCols = ["#6e84b6", "#5c7098", "#8a9cc4", "#c8a67a", "#7a8cb8"];
  for (let i = tiers - 1; i >= 0; i--) {
    const yb = 57 - i * step, hw = 33 - i * 3.9, cx = cx0 + 2 + i * 1.1 - 0, r = rng(40 + i);
    // buildings on the terrace behind this wall
    let b = "";
    const n = 3 + Math.round(hw / 3.2);
    for (let k = 0; k < n; k++) {
      const x = cx - hw + 1.5 + (k / (n - 1)) * (2 * hw - 3) + (r() - 0.5) * 1.2, w = 2 + r() * 2.2, h = 2.2 + r() * 3.2, edge = yb - 4.2 + 2.2 * Math.sin(Math.PI * (x - (cx - hw)) / (2 * hw));
      const tw = r() > 0.8;
      if (tw) b += R(x - 0.9, edge - h - 3.4, 1.8, h + 3.4, `url(#${u("wl")})`) + P(`M${f(x - 1.3)} ${f(edge - h - 3.4)}L${f(x)} ${f(edge - h - 6.2)}L${f(x + 1.3)} ${f(edge - h - 3.4)}Z`, roofCols[k % 5]);
      else b += R(x - w / 2, edge - h, w, h + 0.5, `url(#${u(r() > 0.5 ? "wl" : "wl2")})`) + P(`M${f(x - w / 2 - 0.3)} ${f(edge - h)}L${f(x - w * 0.1)} ${f(edge - h - w * 0.42)}L${f(x + w / 2 + 0.3)} ${f(edge - h)}Z`, roofCols[(k + i) % 5]);
      if (r() > 0.4) b += R(x - 0.2, edge - h * 0.6, 0.5, 0.9, "#ffd78a");
    }
    s += b;
    // the curved wall of the tier (the ring bulges toward us)
    s += `<path d="M${f(cx - hw)} ${f(yb - 4.4)}Q${f(cx)} ${f(yb - 1.4)} ${f(cx + hw)} ${f(yb - 4.4)}L${f(cx + hw)} ${f(yb - 0.6)}Q${f(cx)} ${f(yb + 2.8)} ${f(cx - hw)} ${f(yb - 0.6)}Z" fill="url(#${u("wl")})"/>`;
    s += `<path d="M${f(cx - hw)} ${f(yb - 0.6)}Q${f(cx)} ${f(yb + 2.8)} ${f(cx + hw)} ${f(yb - 0.6)}L${f(cx + hw)} ${f(yb + 1.6)}Q${f(cx)} ${f(yb + 5)} ${f(cx - hw)} ${f(yb + 1.6)}Z" fill="#2a3264" opacity=".32"/>`;
    s += stroke(`M${f(cx - hw)} ${f(yb - 4.4)}Q${f(cx)} ${f(yb - 1.4)} ${f(cx + hw)} ${f(yb - 4.4)}`, "#fffbe8", 0.5, 0.9) + stroke(`M${f(cx - hw)} ${f(yb - 0.5)}Q${f(cx)} ${f(yb + 2.9)} ${f(cx + hw)} ${f(yb - 0.5)}`, "#6a74a0", 0.5, 0.55);
    // battlement hints and buttress shadows
    let m = "";
    for (let k = 0; k < Math.floor(hw / 2.2); k++) { const x = cx - hw + 1 + k * 4.4, ee = yb - 4.4 + 1.5 * Math.sin(Math.PI * (x - (cx - hw)) / (2 * hw)); m += `M${f(x)} ${f(ee)}h1.5v-0.9h-1.5z`; }
    s += P(m, "#f4f0ea");
    for (let k = 1; k < 5; k++) { const x = cx - hw + (k / 5) * 2 * hw; s += stroke(`M${f(x)} ${f(yb - 3.4 + 1.2 * Math.sin(Math.PI * k / 5))}v${f(3.2)}`, "#7a86b2", 0.45, 0.4); }
    // the shadowed left half of the wall, since the light comes from the right
    s += `<path d="M${f(cx - hw)} ${f(yb - 4.4)}Q${f(cx - hw * 0.5)} ${f(yb - 2.4)} ${f(cx - hw * 0.1)} ${f(yb - 2.2)}L${f(cx - hw * 0.1)} ${f(yb + 1.6)}Q${f(cx - hw * 0.5)} ${f(yb + 2.2)} ${f(cx - hw)} ${f(yb - 0.6)}Z" fill="#6c78a8" opacity=".25"/>`;
  }
  // the great gate
  s += `<path d="M${cx0 - 3.6} 56.4V53.6Q${cx0 - 3.6} 49.6 ${cx0 - 0.4} 49.6Q${cx0 + 2.8} 49.6 ${cx0 + 2.8} 53.6V57Q${cx0 - 0.4} 59.4 ${cx0 - 3.6} 56.4Z" fill="#2a2030"/><path d="M${cx0 - 2.4} 56.4V54Q${cx0 - 2.4} 51 ${cx0 - 0.4} 51Q${cx0 + 1.6} 51 ${cx0 + 1.6} 54V57.4Z" fill="#ffc870" opacity=".75"/>`;
  // the White Tower of Ecthelion on the top tier, its silver-white spire and banner
  const tx = cx0 + 8, ty = 57 - 6 * step - 3;
  s += `<path d="M${tx - 3} ${ty + 4.4}L${tx - 2.4} ${ty - 12}L${tx + 2.4} ${ty - 12}L${tx + 3} ${ty + 4.4}Z" fill="url(#${u("wl")})"/>` + R(tx - 3.4, ty - 12.6, 6.8, 1.4, "#fff6dc") + `<path d="M${tx - 2.2} ${ty - 12.6}L${tx} ${ty - 18.4}L${tx + 2.2} ${ty - 12.6}Z" fill="#fffaf0"/>`;
  s += stroke(`M${tx + 2.4} ${ty - 12}L${tx + 3} ${ty + 4.4}`, "#fffbe8", 0.45, 0.85) + arch(tx, ty - 9, 1.4, 2.4, "#ffd272") + arch(tx, ty - 3.6, 1.4, 2.4, "#ffd272") + arch(tx, ty + 0.2, 1.4, 2.4, "#ffd272");
  s += L(tx, ty - 18.4, tx, ty - 22, "#e8dcc0", 0.3) + banner(tx, ty - 18, 4, "#f4f0e4", "#6a6a80", 4.6, 2.6, -1);
  s += `<path d="M${tx - 0.2} ${ty - 21.2}l-4 .4l0 1.7l4 .5z" fill="#fffdf6" opacity="0"/>`;
  // road winding from the gate across the plain
  s += `<path d="M${cx0 - 2} 58.6C${cx0 - 10} 61 ${cx0 + 6} 63 ${cx0 - 6} 66C${cx0 - 14} 68 ${cx0 - 4} 71 ${cx0 - 12} 74H${cx0 + 12}C${cx0 + 4} 71 ${cx0 + 16} 68 ${cx0 + 6} 66C${cx0 + 14} 63 ${cx0 + 2} 61 ${cx0 + 1} 58.6Z" fill="url(#${u("road")})"/>`;
  s += stroke(`M${cx0 + 1} 58.6C${cx0 + 2} 61 ${cx0 + 14} 63 ${cx0 + 6} 66C${cx0 + 16} 68 ${cx0 + 4} 71 ${cx0 + 12} 74`, "#fff4cc", 0.4, 0.7);
  // riders of Gondor on the road
  for (let i = 0; i < 6; i++) { const y = 61.6 + i * 1.5 + (i % 2) * 0.3, x = cx0 - 1 + Math.sin(i * 1.4) * 4.2 - i * 0.3; s += E(x, y, 0.9, 0.55, "#1c1a2c") + C(x + 0.35, y - 0.9, 0.3, "#20202e") + L(x + 0.3, y - 0.4, x + 0.5, y - 2.2, "#c8d0e0", 0.18); }
  s += banner(cx0 + 4, 63.4, 3.4, "#f0ecdc", "#6a6a80", 2.2, 1.3, -1);
  // foreground: dark trees and grass bank framing the scene
  s += `<path d="M0 60C8 58 14 60 20 64C26 67 30 71 34 74H0Z" fill="#14231c"/>` + `<path d="M100 63C94 62 90 64 86 68C84 70 83 72 82 74H100Z" fill="#14231c"/>`;
  s += stroke("M0 60C8 58 14 60 20 64C26 67 30 71 34 74", "#c8d88a", 0.5, 0.5);
  const tr = (x, y, h) => P(`M${x} ${y - h}C${x + h * 0.12} ${y - h * 0.65} ${x + h * 0.2} ${y - h * 0.3} ${x} ${y}C${x - h * 0.2} ${y - h * 0.3} ${x - h * 0.12} ${y - h * 0.65} ${x} ${y - h}Z`, "#0e1d18") + stroke(`M${x + h * 0.1} ${y - h * 0.8}C${x + h * 0.15} ${y - h * 0.5} ${x + h * 0.15} ${y - h * 0.3} ${x + 0.4} ${y}`, "#b8d078", 0.3, 0.5);
  s += tr(7, 66, 22) + tr(13.5, 68, 16) + tr(3, 70, 14) + tr(92, 70, 18) + tr(97, 71, 13);
  s += mist(u("m2"), 51, 8, "#e8f0e0", 0.3);
  return finish(d + s, { h: H, bottom: 0.65 });
};

// ======================================================================================================== EREBOR
TILES.erebor = () => {
  const u = ids("ter");
  const cx = 64;
  const d = defs(
    lin(u("sky"), [[0, "#050818"], [0.5, "#121e48"], [0.85, "#2a3c6e"], [1, "#4a5a8a"]]),
    lin(u("mtn"), [[0, "#3a456f"], [0.5, "#222b52"], [1, "#12183a"]], 0, 0, 1, 0.3),
    lin(u("spur"), [[0, "#161c3c"], [1, "#070a1c"]]),
    lin(u("face"), [[0, "#2a2f54"], [1, "#141830"]]),
    lin(u("riv"), [[0, "#ffd070", 0.9], [0.35, "#6a7aa8", 0.9], [1, "#1c2a58"]]),
    lin(u("gnd"), [[0, "#232a4c"], [1, "#0b0e22"]]),
    rad(u("gate"), [[0, "#fff0a8", 1], [0.25, "#ffc050", 0.75], [0.6, "#e0801c", 0.3], [1, "#e0801c", 0]]),
    rad(u("moon"), [[0, "#f4f8ff", 0.95], [0.3, "#c8d8ff", 0.4], [1, "#9ab0f0", 0]]),
    lin(u("smk"), [[0, "#b8a888", 0.5], [1, "#6a6a88", 0]]),
  );
  let s = `<rect width="100" height="${H}" fill="url(#${u("sky")})"/>`;
  s += stars(9, 90, 40) + star4(78, 6, 1.4, "#fff", 0.8) + star4(10, 22, 1, "#cfe0ff", 0.6);
  s += `<circle cx="14" cy="14" r="22" fill="url(#${u("moon")})"/>` + C(14, 14, 3.2, "#fbfdff") + C(15.2, 13.4, 2.7, "#dbe6ff", 'opacity=".55"');
  s += E(30, 30, 30, 1.6, "#34447a", 'opacity=".45"') + E(86, 34, 24, 1.4, "#3a4a80", 'opacity=".4"');
  // far peaks of the Iron Hills
  s += ridge(60, 38, 9, "#1c2750", { rim: "#6a82c0", bottom: 56, n: 6, rough: 0.55 });
  // the Lonely Mountain: a single great peak
  s += `<path d="M${cx - 46} 56L${cx - 36} 46L${cx - 26} 40L${cx - 18} 28L${cx - 10} 20L${cx - 5} 10L${cx - 2} 4L${cx + 3} 7L${cx + 7} 16L${cx + 14} 22L${cx + 22} 31L${cx + 32} 40L${cx + 42} 48L${cx + 46} 56Z" fill="url(#${u("mtn")})"/>`;
  s += `<path d="M${cx - 2} 4L${cx + 3} 7L${cx + 7} 16L${cx + 14} 22L${cx + 22} 31L${cx + 32} 40L${cx + 42} 48L${cx + 46} 56L${cx + 8} 56L${cx + 2} 30Z" fill="#0a0e26" opacity=".55"/>`;
  s += stroke(`M${cx - 46} 56L${cx - 36} 46L${cx - 26} 40L${cx - 18} 28L${cx - 10} 20L${cx - 5} 10L${cx - 2} 4`, "#9fb4e8", 0.5, 0.5);
  s += `<path d="M${cx - 46} 56L${cx - 36} 46L${cx - 26} 40L${cx - 18} 28L${cx - 10} 20L${cx - 5} 10L${cx - 2} 4L${cx - 3} 30L${cx - 16} 56Z" fill="#5a6cb0" opacity=".32"/>`;
  s += `<path d="M${cx - 5} 10L${cx - 2} 4L${cx + 1} 5.4L${cx - 1} 11L${cx - 3.4} 14Z" fill="#f2f6ff" opacity=".45"/><path d="M${cx - 10} 20L${cx - 5} 10L${cx - 3.4} 14L${cx - 7} 22Z" fill="#c8d8f6" opacity=".3"/>`;
  s += hatch(3, 26, cx - 40, 14, 60, 36, "#8ea6e0", 0.2, 0.3, 4, 1.15) + hatch(4, 22, cx - 10, 8, 50, 44, "#02030c", 0.35, 0.3, 4, 1.1);
  // forward spurs, flanking the valley before the Gate
  s += `<path d="M${cx - 26} 56L${cx - 17} 44L${cx - 10} 38L${cx - 6} 32L${cx - 5} 56Z" fill="url(#${u("spur")})"/>` + stroke(`M${cx - 26} 56L${cx - 17} 44L${cx - 10} 38L${cx - 6} 32`, "#7a92cc", 0.55, 0.7);
  s += `<path d="M${cx + 26} 56L${cx + 17} 44L${cx + 10} 38L${cx + 6.4} 32L${cx + 5.4} 56Z" fill="#050716"/>` + stroke(`M${cx + 6.4} 32L${cx + 10} 38L${cx + 17} 44`, "#ff9c40", 0.45, 0.6);
  // the carved face and the Front Gate
  s += `<path d="M${cx - 6} 56V33L${cx - 3} 29H${cx + 3.4}L${cx + 6.4} 33V56Z" fill="url(#${u("face")})"/>`;
  s += `<circle cx="${cx}" cy="48" r="17" fill="url(#${u("gate")})"/>`;
  s += `<path d="M${cx - 4.2} 56V41Q${cx - 4.2} 34.4 ${cx} 34.4Q${cx + 4.2} 34.4 ${cx + 4.2} 41V56Z" fill="#06060e"/>` + `<path d="M${cx - 3.2} 56V41.4Q${cx - 3.2} 36 ${cx} 36Q${cx + 3.2} 36 ${cx + 3.2} 41.4V56Z" fill="url(#${u("gate")})"/>`;
  s += `<path d="M${cx - 4.2} 56V41Q${cx - 4.2} 34.4 ${cx} 34.4Q${cx + 4.2} 34.4 ${cx + 4.2} 41V56" fill="none" stroke="#b8a070" stroke-width=".7"/>` + stroke(`M${cx - 6} 33H${cx + 6.4}M${cx - 5.6} 36H${cx + 5.8}`, "#7a7aa0", 0.4, 0.6);
  // carved dwarven doorposts and a rune lintel with a lit window
  s += R(cx - 5.4, 30, 0.9, 26, "#3a3e66") + R(cx + 4.6, 30, 0.9, 26, "#2a2e50") + arch(cx, 31.2, 1.4, 2.2, "#ffc060");
  // steps down from the Gate
  for (let i = 0; i < 6; i++) s += R(cx - 6 - i * 1.4, 54 + i * 0.9, 12 + i * 2.8, 1, i % 2 ? "#4a4a6a" : "#6a6a88", 0, 'opacity=".9"') + R(cx - 6 - i * 1.4, 54 + i * 0.9, 12 + i * 2.8, 0.25, "#ffd88a", 0, 'opacity=".5"');
  // faint smoke from the Gate ascending the slope
  s += `<g opacity=".8"><ellipse cx="${cx - 7}" cy="29" rx="2" ry="3" fill="url(#${u("smk")})"/><ellipse cx="${cx - 10}" cy="23" rx="3" ry="4" fill="url(#${u("smk")})"/><ellipse cx="${cx - 15}" cy="16" rx="4" ry="5" fill="url(#${u("smk")})"/></g>`;
  // the ground of Dale and the River Running
  s += `<path d="M0 52C20 50 40 53 ${cx} 54.6C${cx + 20} 53 80 51 100 52V74H0Z" fill="url(#${u("gnd")})"/>`;
  s += `<path d="M${cx - 5} 55C${cx - 3} 58 ${cx - 14} 60 ${cx - 12} 64C${cx - 10} 68 ${cx - 22} 70 ${cx - 24} 74H${cx + 8}C${cx + 12} 70 ${cx + 0} 68 ${cx + 6} 64C${cx + 10} 60 ${cx + 4} 58 ${cx + 5} 55Z" fill="url(#${u("riv")})"/>`;
  s += streaks(4, 18, cx - 16, cx + 6, 57, 73, "#ffe8a0", 0.8, 1, 4, 0.3) + streaks(8, 10, cx - 20, cx + 4, 58, 73, "#cfd8ff", 0.5, 1, 3, 0.25);
  // ruins of Dale, rim-lit by the glow of the Gate: broken towers and arches
  const tow = (x, y, w, h, c = "#14183a", cut = 1) => P(`M${f(x - w / 2)} ${f(y)}V${f(y - h)}L${f(x - w * 0.2)} ${f(y - h - cut)}L${f(x + w * 0.1)} ${f(y - h + 0.4)}L${f(x + w / 2)} ${f(y - h - cut * 0.4)}V${f(y)}Z`, c);
  s += tow(cx - 30, 58, 5, 11) + tow(cx - 22, 59, 4, 6, "#171c40") + tow(cx + 20, 58.6, 5, 9) + tow(cx + 30, 58, 4.4, 14) + tow(cx + 36, 59.6, 3.4, 7);
  s += stroke(`M${cx + 22.5} 58.6V50M${cx + 27.8} 58V44M${cx - 24.5} 58V47`, "#e89a4c", 0.4, 0.55);
  s += `<path d="M${cx - 38} 62V56Q${cx - 34} 51 ${cx - 30} 56V62Z" fill="#0c102c"/>` + `<path d="M${cx + 10} 62V58.6Q${cx + 13} 55 ${cx + 16} 58.6V62Z" fill="#0b0e26" opacity="0"/>`;
  s += `<path d="M0 62C10 60 20 61 28 64C34 66 40 70 44 74H0Z" fill="#070914"/><path d="M100 62C92 61 86 63 80 66C76 69 74 72 72 74H100Z" fill="#070914"/>`;
  s += stroke("M0 62C10 60 20 61 28 64C34 66 40 70 44 74", "#6a82c0", 0.4, 0.5) + stroke("M100 62C92 61 86 63 80 66", "#ffb060", 0.4, 0.5);
  // broken columns in the near ground
  s += `<path d="M86 69L86.6 63L89 62.2L89.4 69Z" fill="#0b0e22"/><path d="M12 70L12.5 65L14.8 64.4L15.2 70Z" fill="#0b0e22"/>`;
  // glints of gold and a raven
  s += star4(cx - 12, 60, 1.6, "#fff0b0", 0.95) + star4(cx - 4, 64, 1.1, "#fff4c8", 0.9) + star4(cx - 16, 68, 1.3, "#ffe090", 0.9) + star4(cx + 2, 70, 1, "#fff0b0", 0.9) + star4(cx + 8, 53, 1.4, "#fff0a8", 0.9);
  s += P("M30 20q2-2.2 4-.4q2-1.8 4 .2q-2 .6-4 1.4q-2-.6-4-1.2z", "#04050e");
  s += mist(u("m1"), 50, 8, "#6a7ab8", 0.3);
  return finish(d + s, { h: H, bottom: 0.7 });
};

// ======================================================================================================== BREE
TILES.bree = () => {
  const u = ids("tbr");
  const d = defs(
    lin(u("sky"), [[0, "#141c46"], [0.45, "#34488a"], [0.8, "#8a7aa8"], [1, "#e0a888"]]),
    lin(u("hill"), [[0, "#33527a"], [1, "#1d3050"]]),
    lin(u("hill2"), [[0, "#2c4a56"], [1, "#16282e"]]),
    lin(u("wall"), [[0, "#c8b896"], [1, "#e6d4a8"]]),
    lin(u("wallS"), [[0, "#7a6a5a"], [1, "#a8947a"]]),
    lin(u("roof"), [[0, "#3a2a2c"], [0.6, "#62403a"], [1, "#8a5a46"]], 0, 0, 1, 1),
    lin(u("road"), [[0, "#6a5a58"], [1, "#2a2230"]]),
    rad(u("win"), [[0, "#ffe9a0", 0.9], [0.4, "#ffb04c", 0.4], [1, "#ff9a3a", 0]]),
  );
  let s = `<rect width="100" height="${H}" fill="url(#${u("sky")})"/>`;
  s += stars(21, 44, 28) + E(24, 34, 28, 1.3, "#e8b09c", 'opacity=".4"') + E(80, 30, 22, 1.1, "#d8a0a0", 'opacity=".4"') + E(52, 24, 30, 1.2, "#6a78b4", 'opacity=".45"');
  // far land and Bree-hill with its ring of hedges, houses glowing on the slope
  s += ridge(6, 40, 6, "#3c4a7c", { bottom: 56, n: 6 });
  s += `<path d="M0 50C8 40 20 26 40 22C60 20 78 28 100 44V60H0Z" fill="url(#${u("hill")})"/>`;
  s += stroke("M0 50C8 40 20 26 40 22C60 20 78 28 100 44", "#e0a890", 0.6, 0.45);
  s += `<path d="M4 50C16 42 30 36 44 35C62 34 82 40 100 50" fill="none" stroke="#19302a" stroke-width="1.6" opacity=".7"/>`;
  s += `<path d="M10 42C22 33 34 29 48 28.5C64 28 80 33 96 42" fill="none" stroke="#16281f" stroke-width="1.1" opacity=".6"/>`;
  // houses on the hill: dark bodies, lit windows
  const hr = rng(13);
  for (let i = 0; i < 12; i++) {
    const x = 8 + hr() * 86, y = 36 + hr() * 10 - Math.abs(x - 46) * 0.12, w = 3 + hr() * 2.4;
    s += R(x - w / 2, y - 2.2, w, 2.6, "#1c2744") + P(`M${f(x - w / 2 - 0.3)} ${f(y - 2.2)}L${f(x)} ${f(y - 4.2)}L${f(x + w / 2 + 0.3)} ${f(y - 2.2)}Z`, "#2a2034") + R(x - 0.5, y - 1.5, 0.9, 0.9, "#ffc96a") + `<circle cx="${f(x)}" cy="${f(y - 1)}" r="1.9" fill="url(#${u("win")})" opacity=".6"/>`;
  }
  // trees on the hill crown
  const tr = rng(24);
  for (let i = 0; i < 9; i++) { const x = 28 + tr() * 36, y = 22 + tr() * 4; s += E(x, y, 2.4 + tr(), 2 + tr(), "#0e1e24") + E(x - 0.6, y - 0.6, 1.4, 1, "#2a4850", 'opacity=".6"'); }
  s += mist(u("m1"), 40, 12, "#7a88c8", 0.3);
  // the ground, a little road and a hedge
  s += `<path d="M0 54C30 50 70 50 100 53V74H0Z" fill="url(#${u("hill2")})"/>`;
  s += `<path d="M30 74C34 66 44 62 56 60C70 58 82 56 100 58V74Z" fill="url(#${u("road")})"/><path d="M30 74C34 66 44 62 56 60" fill="none" stroke="#e0b078" stroke-width=".5" opacity=".6"/>`;
  s += streaks(4, 10, 40, 90, 62, 73, "#c8a070", 0.35, 2, 8, 0.3);
  // THE INN: timber-framed, tall gable and a long wing, roofs catching warm light
  const ix = 62;
  // long wing to the right
  s += `<path d="M${ix + 14} 54V43.6L${ix + 34} 43.6V54Z" fill="url(#${u("wall")})"/>` + `<path d="M${ix + 12} 44L${ix + 24} 33.4L${ix + 36} 44Z" fill="url(#${u("roof")})"/>` + stroke(`M${ix + 24} 33.4L${ix + 36} 44`, "#c8905a", 0.5, 0.8);
  // main block
  s += `<path d="M${ix - 14} 56V40L${ix + 14} 40V56Z" fill="url(#${u("wall")})"/>` + `<path d="M${ix - 14} 56V40L${ix - 4} 40V56Z" fill="#6a5a5a" opacity=".28"/>`;
  s += `<path d="M${ix - 17} 41L${ix} 22.4L${ix + 17} 41Z" fill="url(#${u("roof")})"/>` + `<path d="M${ix - 17} 41L${ix} 22.4L${ix - 1.5} 41Z" fill="#241a22" opacity=".45"/>`;
  s += stroke(`M${ix} 22.4L${ix + 17} 41`, "#d8a066", 0.6, 0.85) + stroke(`M${ix - 17} 41L${ix} 22.4`, "#7a5a6a", 0.4, 0.5) + hatch(2, 20, ix - 14, 25, 28, 15, "#1a1018", 0.3, 0.3, 3, -0.8);
  s += R(ix - 14.6, 40.4, 29.2, 1, "#3a2a24");
  // timber frame: posts, beam and braces
  const tim = "#3a261c";
  s += stroke(`M${ix - 13.6} 41V56M${ix - 6} 41V56M${ix + 6} 41V56M${ix + 13.6} 41V56M${ix - 14} 48H${ix + 14}M${ix - 13.6} 41L${ix - 6} 48M${ix + 13.6} 41L${ix + 6} 48M${ix - 6} 56L${ix - 13.6} 48.6M${ix + 6} 56L${ix + 13.6} 48.6`, tim, 0.7, 0.95);
  // gable window and door
  s += arch(ix, 30, 3, 5.4, "#ffc86a") + glow(u("g0"), ix, 33, 9, "#ffb04c", 0.55) + stroke(`M${ix} 30V35.4M${ix - 1.5} 33H${ix + 1.5}`, tim, 0.35, 0.9);
  for (const wx of [ix - 10, ix + 10]) for (const wy of [42.2, 50]) s += R(wx - 1.7, wy, 3.4, 3.4, "#ffc86a") + R(wx - 1.7, wy, 3.4, 3.4, "none", 0, 'stroke="#3a261c" stroke-width=".4"') + stroke(`M${wx} ${wy}V${wy + 3.4}M${wx - 1.7} ${wy + 1.7}H${wx + 1.7}`, tim, 0.3, 0.9) + `<circle cx="${wx}" cy="${wy + 1.7}" r="4.6" fill="url(#${u("win")})"/>`;
  s += `<path d="M${ix - 2.6} 56V51.4Q${ix - 2.6} 48 ${ix} 48Q${ix + 2.6} 48 ${ix + 2.6} 51.4V56Z" fill="#ff9c3c"/>` + `<path d="M${ix - 2.6} 56V51.4Q${ix - 2.6} 48 ${ix} 48Q${ix + 2.6} 48 ${ix + 2.6} 51.4V56Z" fill="none" stroke="${tim}" stroke-width=".6"/>` + `<path d="M${ix - 5} 56H${ix + 5}L${ix + 10} 61H${ix - 10}Z" fill="#ffb050" opacity=".38"/>`;
  // wing windows and its timber
  s += stroke(`M${ix + 19} 44V54M${ix + 26} 44V54M${ix + 33} 44V54M${ix + 14} 49H${ix + 34}`, tim, 0.6, 0.9);
  for (const wx of [ix + 22.5, ix + 29.5]) s += R(wx - 1.5, 45.6, 3, 3, "#ffc86a") + `<circle cx="${wx}" cy="47" r="4" fill="url(#${u("win")})" opacity=".8"/>` + R(wx - 1.5, 50, 3, 3, "#3a2a40", 0, 'opacity=".8"');
  // chimneys with a thread of smoke
  s += R(ix + 8, 23, 3, 10, "#4a3430") + R(ix + 7.6, 22.2, 3.8, 1.2, "#2a1c20") + R(ix + 28, 33, 2.8, 7, "#4a3430") + R(ix + 27.6, 32.4, 3.6, 1, "#2a1c20");
  s += stroke(`M${ix + 9.5} 22C${ix + 7} 18 ${ix + 12} 15 ${ix + 9.5} 10`, "#aab4d6", 1.2, 0.18) + stroke(`M${ix + 29.4} 32C${ix + 27} 28 ${ix + 32} 25 ${ix + 29.6} 21`, "#aab4d6", 1, 0.16);
  // the hanging sign of the pony, on a bracket
  s += L(ix - 14, 44, ix - 14, 47, "#2a1c14", 0.4);
  s += L(ix - 17.6, 43.4, ix - 22, 43.4, "#2a1c14", 0.5) + L(ix - 17.6, 43.4, ix - 14.2, 46.4, "#2a1c14", 0.3);
  s += L(ix - 20.4, 43.6, ix - 20.4, 45, "#2a1c14", 0.3) + L(ix - 18.6, 43.6, ix - 18.6, 45, "#2a1c14", 0.3);
  s += R(ix - 22.4, 45, 5, 4.2, "#4a2a1e", 0.4, 'stroke="#c8a060" stroke-width=".3"') + `<path d="M${ix - 21.6} 48.2q.5-1.4 1.2-1.6l.4-1l.7.3l.5-.6l.5 .6q.6.3.5 1l-.5 .2l-.2 1.2h-.4l-.2-1.1h-.9l-.2 1.1h-.4z" fill="#f2ead0"/>`;
  // lantern on a post at the door
  s += L(ix - 17.4, 56.6, ix - 17.4, 50, "#2a1c14", 0.6) + R(ix - 18.4, 47.8, 2, 2.6, "#ffe090") + P(`M${ix - 18.8} 47.8L${ix - 17.4} 46.6L${ix - 16} 47.8Z`, "#2a1c14") + glow(u("lan"), ix - 17.4, 49, 8, "#ffc060", 0.75);
  // a hedge and a fence along the road, a few hawthorn dots
  const hg = rng(50);
  s += `<path d="M0 60C8 56 16 56 24 58C32 56 40 57 46 58V66H0Z" fill="#10241e"/>`;
  for (let i = 0; i < 18; i++) s += C(1 + hg() * 44, 57 + hg() * 6, 0.9 + hg() * 1.4, hg() > 0.5 ? "#1c3a2c" : "#0b1a16", 'opacity=".9"');
  s += stroke("M0 59C8 56 16 56 24 58C32 56 40 57 46 58", "#4a7a58", 0.4, 0.5);
  for (let i = 0; i < 5; i++) s += C(6 + i * 8 + hg() * 3, 59 + hg() * 3, 0.3, "#ffe8e0", 'opacity=".8"');
  s += `<path d="M70 62H100V64H70Z" fill="#150f14" opacity=".9"/>` + [72, 78, 84, 90, 96].map((x) => R(x - 0.5, 59, 1, 8, "#150f14")).join("");
  s += stroke("M70 61.5H100", "#c08850", 0.35, 0.5) + `<path d="M0 66C14 64 26 68 38 74H0Z" fill="#070d10"/>` + `<path d="M100 66C92 66 86 68 82 74H100Z" fill="#070d10"/>`;
  s += mist(u("m2"), 54, 8, "#8a98d0", 0.2);
  return finish(d + s, { h: H, bottom: 0.7 });
};

// ======================================================================================================== BARAD-DUR
TILES["barad-dur"] = () => {
  const u = ids("tbd");
  const cx = 66;
  const d = defs(
    lin(u("sky"), [[0, "#0e0408"], [0.35, "#3a0a10"], [0.7, "#a02416"], [1, "#ff8a28"]]),
    lin(u("rock"), [[0, "#1a1114"], [1, "#050304"]], 0, 0, 1, 0),
    lin(u("tow"), [[0, "#07060a"], [0.6, "#150e12"], [1, "#3a1a16"]], 0, 0, 1, 0),
    lin(u("lava"), [[0, "#ffe070"], [0.4, "#ff7a1c"], [1, "#b01808"]]),
    lin(u("gnd"), [[0, "#33100f"], [1, "#070405"]]),
    rad(u("eye"), [[0, "#fff4b0", 1], [0.25, "#ffb020", 0.85], [0.6, "#ff4a10", 0.35], [1, "#ff2a08", 0]]),
    rad(u("fire"), [[0, "#ffc060", 0.9], [0.4, "#ff5a14", 0.4], [1, "#ff3a0a", 0]]),
  );
  let s = `<rect width="100" height="${H}" fill="url(#${u("sky")})"/>`;
  // swirling red storm around the Eye
  s += `<circle cx="${cx}" cy="22" r="42" fill="url(#${u("eye")})" opacity=".7"/>`;
  const cr = rng(6);
  for (let i = 0; i < 9; i++) { const a = i * 0.7, rr = 16 + cr() * 24, x = cx + Math.cos(a) * rr * 1.6, y = 22 + Math.sin(a) * rr * 0.55; s += E(x, y, 12 + cr() * 8, 1.6 + cr() * 1.2, i % 2 ? "#1a0509" : "#5a100e", 'opacity=".55"'); }
  s += stroke("M0 20C20 14 40 12 60 8M30 34C50 30 80 30 100 26M0 36C14 32 26 34 38 30", "#e04a1c", 0.5, 0.4);
  // lightning
  s += `<path d="M12 6L9 14L13 15.6L8 26L11 27.6L6 36" fill="none" stroke="#ffd8b0" stroke-width=".5" opacity=".9"/><path d="M12 6L9 14L13 15.6L8 26L11 27.6L6 36" fill="none" stroke="#ff8a40" stroke-width="1.6" opacity=".3"/>`;
  // distant ash mountains of Mordor
  s += ridge(70, 42, 9, "#2a0c10", { rim: "#ff7a30", bottom: 58, n: 7, rough: 0.6 });
  s += mist(u("m1"), 38, 14, "#ff6a28", 0.35);
  s += ridge(33, 49, 7, "#17080b", { rim: "#ff5a1c", bottom: 60, n: 7, rough: 0.55 });
  // the basalt crag
  const crag = `M${cx - 36} 66L${cx - 26} 58L${cx - 21} 52L${cx - 16} 47L${cx - 11} 46L${cx - 9} 41L${cx + 9} 41L${cx + 12} 46L${cx + 17} 48L${cx + 22} 54L${cx + 28} 60L${cx + 38} 66Z`;
  s += `<path d="${crag}" fill="url(#${u("rock")})"/>`;
  s += stroke(`M${cx - 36} 66L${cx - 26} 58L${cx - 21} 52L${cx - 16} 47L${cx - 11} 46`, "#8a3a22", 0.45, 0.5) + stroke(`M${cx + 12} 46L${cx + 17} 48L${cx + 22} 54L${cx + 28} 60L${cx + 38} 66`, "#ff7a30", 0.6, 0.85);
  // columnar basalt strokes
  let col = "";
  for (let i = 0; i < 20; i++) { const x = cx - 30 + i * 3.2; col += `M${f(x)} ${f(66 - Math.abs(i - 9.5) * 1.3 + 3)}L${f(x + 0.6)} ${f(48 + Math.abs(i - 9.5) * 1.8)}`; }
  s += stroke(col, "#3a2018", 0.35, 0.55);
  // THE TOWER: stacked tiers, buttresses, spikes, tiny red windows
  const T = (pts, fill) => P(pts, fill);
  s += T(`M${cx - 15} 46L${cx - 13} 38L${cx - 11} 38L${cx - 10} 32L${cx + 10} 32L${cx + 11} 38L${cx + 13} 38L${cx + 15} 46Z`, `url(#${u("tow")})`);
  s += T(`M${cx - 9} 33L${cx - 7} 26L${cx - 5.4} 26L${cx - 5 } 22L${cx + 5} 22L${cx + 5.4} 26L${cx + 7} 26L${cx + 9} 33Z`, `url(#${u("tow")})`);
  // flanking towers and the great gatehouse
  s += `<path d="M${cx - 19} 50L${cx - 18} 38L${cx - 17} 33L${cx - 15.6} 38L${cx - 15} 50Z" fill="#0b070a"/><path d="M${cx + 15} 50L${cx + 15.6} 36L${cx + 17} 29L${cx + 18.2} 36L${cx + 19.4} 50Z" fill="#150c10"/>`;
  s += `<path d="M${cx - 8} 46V41Q${cx - 8} 36 ${cx} 36Q${cx + 8} 36 ${cx + 8} 41V46Z" fill="#0a0406"/><path d="M${cx - 6} 46V41.6Q${cx - 6} 38.4 ${cx} 38.4Q${cx + 6} 38.4 ${cx + 6} 41.6V46Z" fill="#ff5a18" opacity=".85"/><path d="M${cx - 4} 46V42Q${cx - 4} 40 ${cx} 40Q${cx + 4} 40 ${cx + 4} 42V46Z" fill="#ffc060"/>`;
  // tiers: ledges and spikes
  let sp = "";
  const sr = rng(77);
  for (let i = 0; i < 16; i++) { const side = i % 2 ? 1 : -1, y = 24 + i * 1.8, x = cx + side * (5.2 + (y - 22) * 0.55), l = 1.6 + sr() * 3; sp += `M${f(x)} ${f(y)}l${f(side * l)} ${f(-l * 1.4)}l${f(side * -0.5)} ${f(l * 1.2)}z`; }
  s += P(sp, "#080508");
  s += stroke(`M${cx + 5} 22L${cx + 5.4} 26L${cx + 7} 26L${cx + 9} 33L${cx + 10} 32L${cx + 11} 38L${cx + 13} 38L${cx + 15} 46`, "#ff6a28", 0.55, 0.85);
  s += stroke(`M${cx - 5} 22L${cx - 5.4} 26L${cx - 7} 26L${cx - 9} 33`, "#7a2a18", 0.35, 0.5);
  for (const [wx, wy] of [[-3, 24.5], [0, 29], [3, 24.5], [-6, 35], [6, 35], [-2.6, 34], [2.6, 34]]) s += R(cx + wx - 0.3, wy, 0.6, 1.8, "#ff6a24");
  // the crown: two curved horns holding the Eye
  s += `<path d="M${cx - 5} 22C${cx - 7.6} 18 ${cx - 9} 14 ${cx - 8} 8C${cx - 6.6} 13 ${cx - 5.4} 16 ${cx - 3} 20Z" fill="#06040a"/><path d="M${cx + 5} 22C${cx + 7.6} 18 ${cx + 9} 14 ${cx + 8} 8C${cx + 6.6} 13 ${cx + 5.4} 16 ${cx + 3} 20Z" fill="#0e080c"/><path d="M${cx - 3} 22L${cx - 1.6} 15L${cx - 0.4} 22Z" fill="#06040a"/><path d="M${cx + 0.4} 22L${cx + 1.6} 14L${cx + 3} 22Z" fill="#0b070b"/>`;
  s += stroke(`M${cx + 8} 8C${cx + 9} 14 ${cx + 7.6} 18 ${cx + 5} 22`, "#ff7a2c", 0.45, 0.8);
  // THE EYE: fire-rimmed almond with a black vertical slit
  s += `<ellipse cx="${cx}" cy="15.4" rx="12" ry="8" fill="url(#${u("eye")})"/>`;
  s += `<path d="M${cx - 6.4} 15.4C${cx - 3} 10.2 ${cx + 3} 10.2 ${cx + 6.4} 15.4C${cx + 3} 20.6 ${cx - 3} 20.6 ${cx - 6.4} 15.4Z" fill="#ff7a14"/><path d="M${cx - 5} 15.4C${cx - 2.4} 11.8 ${cx + 2.4} 11.8 ${cx + 5} 15.4C${cx + 2.4} 19 ${cx - 2.4} 19 ${cx - 5} 15.4Z" fill="#ffc83c"/><path d="M${cx - 1.2} 12.2C${cx - 0.2} 10.8 ${cx + 0.2} 10.8 ${cx + 1.2} 12.2C${cx + 1.6} 14 ${cx + 1.6} 17 ${cx + 1.2} 18.6C${cx + 0.2} 20 ${cx - 0.2} 20 ${cx - 1.2} 18.6C${cx - 1.6} 17 ${cx - 1.6} 14 ${cx - 1.2} 12.2Z" fill="#150404"/>`;
  s += flame(cx - 5, 11.6, 4, "#ff5a14", "#ffb040") + flame(cx + 4.6, 11, 4.6, "#ff5a14", "#ffb040") + flame(cx - 1.6, 10, 3.6, "#ff7a1c", "#ffd45a") + flame(cx + 1.4, 9.6, 3, "#ff7a1c", "#ffd45a");
  s += C(cx - 0.2, 13, 0.5, "#fff6c8", 'opacity=".8"');
  // glow at the gate
  s += `<circle cx="${cx}" cy="44" r="14" fill="url(#${u("fire")})" opacity=".6"/>`;
  // lava rivers cutting the plain into the foreground
  s += `<path d="M0 60C12 58 24 61 34 66C42 70 48 72 50 74H0Z" fill="url(#${u("gnd")})"/><path d="M100 58C90 58 82 62 76 66C70 69 66 72 64 74H100Z" fill="url(#${u("gnd")})"/>`;
  s += `<path d="M${cx - 2} 62C${cx - 8} 64 ${cx - 14} 66 ${cx - 20} 68C${cx - 28} 70 ${cx - 32} 72 ${cx - 34} 74H${cx - 26}C${cx - 24} 72 ${cx - 20} 71 ${cx - 12} 69C${cx - 6} 67.4 ${cx} 65.6 ${cx + 2} 62Z" fill="url(#${u("lava")})"/>`;
  s += `<path d="M${cx + 2} 62C${cx + 8} 64 ${cx + 16} 66 ${cx + 22} 68C${cx + 28} 70 ${cx + 30} 72 ${cx + 32} 74H${cx + 24}C${cx + 22} 72 ${cx + 18} 71 ${cx + 12} 69Z" fill="url(#${u("lava")})" opacity=".9"/>`;
  s += `<ellipse cx="${cx - 18}" cy="69" rx="20" ry="4.4" fill="url(#${u("fire")})" opacity=".6"/>`;
  s += stroke("M5 63L10 62.6L14 64M20 66L24 65.4M84 62L90 61M92 65L96 64.4", "#ff7a2a", 0.5, 0.8);
  // the lone orc legion marching toward the Gate on the dark plain, rank on rank
  const orc = (x, y, k, spear = true) => {
    let g = `<path d="M${f(x - 0.7 * k)} ${f(y)}L${f(x - 0.5 * k)} ${f(y - 2.2 * k)}L${f(x - 0.9 * k)} ${f(y - 3 * k)}Q${f(x)} ${f(y - 3.6 * k)} ${f(x + 0.9 * k)} ${f(y - 3 * k)}L${f(x + 0.5 * k)} ${f(y - 2.2 * k)}L${f(x + 0.7 * k)} ${f(y)}Z" fill="#050204"/>`;
    g += C(x, y - 3.9 * k, 0.65 * k, "#050204") + `<path d="M${f(x - 0.6 * k)} ${f(y - 4.1 * k)}l-.5 -.8l.9 .3z M${f(x + 0.6 * k)} ${f(y - 4.1 * k)}l.5 -.8l-.9 .3z" fill="#050204"/>`;
    if (spear) g += L(x + 1.1 * k, y, x + 1.3 * k, y - 8 * k, "#0a0506", 0.22 * k) + P(`M${f(x + 1.3 * k)} ${f(y - 8 * k)}l-.35 .9l.7 0z`, "#d0a090");
    return g + stroke(`M${f(x + 0.6 * k)} ${f(y - 2.8 * k)}L${f(x + 0.6 * k)} ${f(y)}`, "#ff6a28", 0.18 * k, 0.8);
  };
  const lr = rng(88);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 12 - row; i++) s += orc(56 + i * 3.6 + row * 1.5 + (lr() - 0.5) * 0.8, 56.4 + row * 2.6, 0.78 + row * 0.12, lr() > 0.15);
  s += L(60, 57, 60, 44, "#0a0506", 0.3) + `<path d="M60 44.4l6 .6l-1.4 2l1.4 2l-6 .6z" fill="#7a1610"/><ellipse cx="62.6" cy="47" rx="1.3" ry=".7" fill="#ffb020"/>`;
  s += embers(23, 24, "#ffa040", 22, 62);
  s += mist(u("m2"), 54, 8, "#ff6a28", 0.14);
  return finish(d + s, { h: H, bottom: 0.7 });
};
