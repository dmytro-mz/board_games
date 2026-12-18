// The twelve Wonder paintings: our own SVG scenes of the historical monuments (nothing of the published artwork is
// copied). Each is drawn on a 156 x 100 canvas, the Wonder card's shape; the cost column covers the left 16 %, the
// effect column the right 20 % and the name the bottom 18 %, so the monument stands in x 28–122, y 4–80. The gradients
// are installed once in the icon sprite (WONDER_DEFS) and shared by every copy of a painting.

const f2 = (v) => +v.toFixed(2);
const stops = (list) => list.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ""}/>`).join("");
const lin = (id, list, x2 = 0, y2 = 1, x1 = 0, y1 = 0) => `<linearGradient id="wdp-${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`;
const rad = (id, list, cx = 0.5, cy = 0.5, r = 0.5) => `<radialGradient id="wdp-${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(list)}</radialGradient>`;
const u = (id) => `url(#wdp-${id})`;

/** A small seeded generator, so a painting's scattered details (stars, crowd, windows) are the same every time. */
const rng = (seed) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

export const WONDER_DEFS = [
  // shared
  rad("glow", [[0, "#fff8d8", 0.95], [0.35, "#ffe08a", 0.45], [1, "#ffb040", 0]]),
  rad("fire", [[0, "#fff4c0", 1], [0.25, "#ffb43c", 0.8], [1, "#ff6a10", 0]]),
  rad("vignette", [[0.55, "#000", 0], [1, "#000", 0.42]], 0.5, 0.45, 0.75),
  lin("marble", [[0, "#fffaf0"], [0.45, "#efe5d0"], [1, "#a89a80"]], 1, 0),
  lin("marble-cool", [[0, "#eef2fa"], [0.5, "#c4cde0"], [1, "#6a7594"]], 1, 0),
  lin("bronze", [[0, "#f6c58a"], [0.4, "#c97b3c"], [1, "#6a3412"]], 1, 0),
  lin("gold", [[0, "#fff1b0"], [0.4, "#e7b544"], [1, "#8a5a10"]], 1, 0),
  lin("beam", [[0, "#fffbe0", 0.75], [1, "#fffbe0", 0]], 1, 0),
  lin("beam-l", [[0, "#fffbe0", 0.75], [1, "#fffbe0", 0]], 0, 0, 1, 0),
  // Pyramids
  lin("pyr-sky", [[0, "#f6dc8e"], [0.5, "#f8cf7c"], [1, "#f2a95c"]]),
  lin("pyr-lit", [[0, "#ffe4a0"], [1, "#e7ad5a"]]),
  lin("pyr-shade", [[0, "#c88a44"], [1, "#9a5e26"]]),
  lin("pyr-sand", [[0, "#f0c27a"], [1, "#c98a3e"]]),
  lin("pyr-nile", [[0, "#6fb6c0"], [1, "#2c6e82"]]),
  // Great Library
  lin("lib-wall", [[0, "#7a3a18"], [0.45, "#c0682e"], [1, "#f4b768"]]),
  lin("lib-floor", [[0, "#d58a44"], [1, "#6a3014"]]),
  lin("lib-col", [[0, "#ffe2b0"], [0.5, "#e09a56"], [1, "#7a3a16"]], 1, 0),
  // Hanging Gardens
  lin("hg-sky", [[0, "#9fd4ec"], [0.6, "#d8eee6"], [1, "#f6ecc6"]]),
  lin("hg-brick", [[0, "#e8c98c"], [1, "#b48a4e"]]),
  lin("hg-green", [[0, "#7cc25a"], [1, "#2e6a2a"]]),
  // Temple of Artemis
  lin("art-sky", [[0, "#070d24"], [0.55, "#1a2c5a"], [1, "#4a5a86"]]),
  rad("art-inner", [[0, "#ffcf7a"], [0.5, "#d0782e"], [1, "#3a2234"]], 0.5, 0.75, 0.7),
  // Mausoleum
  lin("mau-sky", [[0, "#5fb0c6"], [0.6, "#b8dfdc"], [1, "#f0e8cc"]]),
  lin("mau-ground", [[0, "#b9cf94"], [1, "#6f9358"]]),
  // Great Lighthouse
  lin("lh-sky", [[0, "#151c2e"], [0.5, "#2f3c58"], [1, "#7a6a62"]]),
  lin("lh-sea", [[0, "#2e5878"], [1, "#0b1a2a"]]),
  lin("lh-stone", [[0, "#f2ead6"], [0.5, "#c9bfa6"], [1, "#6a6252"]], 1, 0),
  // Colossus
  lin("col-sky", [[0, "#7cc4e2"], [0.65, "#cdeaf0"], [1, "#f6efd6"]]),
  lin("col-sea", [[0, "#4aa2c4"], [1, "#165074"]]),
  // Statue of Zeus
  lin("zeus-bg", [[0, "#140d22"], [0.6, "#3a2752"], [1, "#24182e"]]),
  rad("zeus-light", [[0, "#c9a8f0", 0.55], [1, "#c9a8f0", 0]], 0.5, 0.1, 0.7),
  lin("zeus-ivory", [[0, "#fff6e2"], [0.5, "#ecd6ac"], [1, "#9a7a4a"]], 1, 0),
  // Sphinx
  lin("sph-sky", [[0, "#3c1434"], [0.35, "#9a2a32"], [0.7, "#ec7a3a"], [1, "#fbd27a"]]),
  lin("sph-stone", [[0, "#8a4a2a"], [1, "#3a1810"]]),
  lin("sph-sand", [[0, "#a85a2a"], [1, "#4a1e10"]]),
  // Circus Maximus
  lin("cir-sky", [[0, "#f8e4b8"], [1, "#efb47c"]]),
  lin("cir-stand", [[0, "#f2d6aa"], [1, "#b88a56"]]),
  lin("cir-sand", [[0, "#efcf96"], [1, "#d09a5a"]]),
  // Piraeus
  lin("pir-sky", [[0, "#8ccbee"], [1, "#eef4ec"]]),
  lin("pir-sea", [[0, "#3c94c8"], [1, "#134c7c"]]),
  lin("pir-hill", [[0, "#c9b884"], [1, "#8a7a4a"]]),
  // Appian Way
  lin("app-sky", [[0, "#a9d8f0"], [0.7, "#e6f2e8"], [1, "#f8f0cc"]]),
  lin("app-road", [[0, "#c6bca8"], [1, "#7a705e"]]),
].join("");

// ------------------------------------------------------------------ pieces used by several paintings
const vignette = `<rect width="156" height="100" fill="${u("vignette")}"/>`;

function cypress(x, base, h, dark = "#1f4a2a", lit = "#3d7a3e") {
  const w = h * 0.15;
  const outline = `M${x} ${base - h}C${f2(x + w)} ${f2(base - h * 0.72)} ${f2(x + w * 1.15)} ${f2(base - h * 0.25)} ${f2(x + w * 0.45)} ${base}H${f2(x - w * 0.45)}C${f2(x - w * 1.15)} ${f2(base - h * 0.25)} ${f2(x - w)} ${f2(base - h * 0.72)} ${x} ${base - h}z`;
  const litSide = `M${x} ${base - h}C${f2(x - w)} ${f2(base - h * 0.72)} ${f2(x - w * 1.15)} ${f2(base - h * 0.25)} ${f2(x - w * 0.45)} ${base}H${f2(x - w * 0.05)}C${f2(x - w * 0.5)} ${f2(base - h * 0.4)} ${f2(x - w * 0.4)} ${f2(base - h * 0.75)} ${x} ${base - h}z`;
  return `<path d="${outline}" fill="${dark}"/><path d="${litSide}" fill="${lit}"/>`;
}

function palm(x, base, h, lean, trunk = "#5a3a1e", leaf = ["#2c5a24", "#3f7a30"]) {
  const tx = x + lean;
  const ty = base - h;
  const fronds = [-170, -140, -110, -75, -45, -15, 12].map((deg, i) => {
    const a = (deg * Math.PI) / 180;
    const len = h * (0.55 + (i % 2) * 0.12);
    const ex = tx + Math.cos(a) * len;
    const ey = ty + Math.sin(a) * len + len * 0.45;
    const mx = tx + Math.cos(a) * len * 0.5;
    const my = ty + Math.sin(a) * len * 0.5 - len * 0.12;
    const nx = -Math.sin(a) * len * 0.12;
    const ny = Math.cos(a) * len * 0.12;
    return `<path d="M${f2(tx)} ${f2(ty)}Q${f2(mx + nx)} ${f2(my + ny)} ${f2(ex)} ${f2(ey)}Q${f2(mx - nx)} ${f2(my - ny)} ${f2(tx)} ${f2(ty)}z" fill="${leaf[i % 2]}"/>`;
  });
  return `<path d="M${x} ${base}Q${f2(x + lean * 0.1)} ${f2(base - h * 0.55)} ${f2(tx)} ${f2(ty)}" fill="none" stroke="${trunk}" stroke-width="${f2(h * 0.07)}" stroke-linecap="round"/>${fronds.join("")}`;
}

function ship(x, y, s, sail = "#f3e8cc", hull = "#4a2c16", furled = false) {
  const p = (dx, dy) => `${f2(x + dx * s)} ${f2(y + dy * s)}`;
  const w = (v) => f2(v * s);
  const X = (dx) => f2(x + dx * s);
  const mast = `<path d="M${p(0, -1)}V${f2(y - 27 * s)}" stroke="${hull}" stroke-width="${w(1)}" stroke-linecap="round"/><path d="M${p(-9.5, -24.6)}Q${p(0, -25.6)} ${p(9.5, -24.6)}" fill="none" stroke="${hull}" stroke-width="${w(0.8)}" stroke-linecap="round"/>` +
    `<path d="M${p(0, -26)}L${p(-13, -2.6)}M${p(0, -26)}L${p(13.6, -4)}" stroke="${hull}" stroke-width="${w(0.3)}" opacity=".7"/>`;
  const canvas = furled
    ? `<rect x="${f2(x - 9.5 * s)}" y="${f2(y - 25.6 * s)}" width="${w(19)}" height="${w(2.2)}" rx="${w(1.1)}" fill="${sail}"/>`
    : `<path d="M${p(-8.6, -24)}H${X(8.6)}Q${p(11, -16.5)} ${p(8.6, -8.6)}H${X(-8.6)}Q${p(-6.4, -16.5)} ${p(-8.6, -24)}z" fill="${sail}" stroke="#5a4a32" stroke-width="${w(0.35)}"/>` +
      `<path d="M${p(1.6, -24)}Q${p(4, -16.5)} ${p(1.6, -8.6)}H${X(8.6)}Q${p(11, -16.5)} ${p(8.6, -24)}z" fill="#000" opacity=".13"/>` +
      `<path d="M${p(-3.4, -24)}Q${p(-1.4, -16.5)} ${p(-3.4, -8.6)}M${p(3.6, -24)}Q${p(5.8, -16.5)} ${p(3.6, -8.6)}" fill="none" stroke="#a8402a" stroke-width="${w(1.3)}" opacity=".8"/>`;
  const oars = Array.from({ length: 6 }, (_, i) => `M${p(-8 + i * 3.2, 1.6)}l${w(-1.4)} ${w(4)}`).join("");
  const body =
    `<path d="M${p(-14.5, -3.4)}Q${p(-12.6, 4.4)} ${p(-4, 4.6)}H${X(8)}Q${p(13.2, 3.8)} ${p(15.4, -4.4)}Q${p(17.6, -7.4)} ${p(15.2, -8.6)}Q${p(16.4, -6.4)} ${p(14, -4.6)}Q${p(10.4, -1)} ${p(4, -1)}H${X(-9)}Q${p(-12.4, -1.2)} ${p(-14.5, -3.4)}z" fill="${hull}"/>` +
    `<path d="M${p(-12.4, 0.6)}Q${p(-11, 1.6)} ${p(-4, 1.8)}H${X(9)}Q${p(12, 1.4)} ${p(13.4, -0.8)}" fill="none" stroke="#e0bc7a" stroke-width="${w(0.7)}" opacity=".85"/>` +
    `<circle cx="${f2(x - 11.6 * s)}" cy="${f2(y - 1 * s)}" r="${w(0.7)}" fill="#f4e6c4"/>`;
  return `${mast}${canvas}<path d="${oars}" stroke="${hull}" stroke-width="${w(0.55)}"/>${body}`;
}

const bird = (x, y, s = 1, c = "#3a3a3a") => `<path d="M${x} ${y}q${f2(1.6 * s)} ${f2(-1.4 * s)} ${f2(3 * s)} 0q${f2(1.4 * s)} ${f2(-1.4 * s)} ${f2(3 * s)} 0" fill="none" stroke="${c}" stroke-width="${f2(0.55 * s)}" stroke-linecap="round"/>`;

function waves(y0, rows, color, amp, seed, width = 156) {
  const r = rng(seed);
  let out = "";
  for (let i = 0; i < rows; i++) {
    const y = y0 + i * (3 + i * 0.6);
    const len = 8 + i * 3;
    let d = "";
    for (let x = -r() * len; x < width; x += len * (1.2 + r())) d += `M${f2(x)} ${f2(y)}q${f2(len / 2)} ${f2(-amp * (1 + i * 0.3))} ${f2(len)} 0`;
    out += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f2(0.5 + i * 0.12)}" stroke-linecap="round" opacity="${f2(0.35 + i * 0.07)}"/>`;
  }
  return out;
}

/** A row of columns; `fill` a horizontal gradient, so every shaft is lit from the left. */
function columns(x0, x1, n, top, bottom, w, fill = u("marble"), cap = "#f4ecd8") {
  let out = "";
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / (n - 1) - w / 2;
    out += `<rect x="${f2(x)}" y="${top}" width="${w}" height="${bottom - top}" fill="${fill}"/><rect x="${f2(x - w * 0.22)}" y="${top - 1.4}" width="${f2(w * 1.44)}" height="1.6" fill="${cap}"/><rect x="${f2(x - w * 0.15)}" y="${bottom - 1}" width="${f2(w * 1.3)}" height="1.2" fill="${cap}" opacity=".85"/>`;
  }
  return out;
}

// ------------------------------------------------------------------ the paintings
function pyramids() {
  const courses = (ax, ay, bx, cx, by, n, color) => {
    let d = "";
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const y = ay + (by - ay) * t;
      d += `M${f2(ax + (bx - ax) * t)} ${f2(y)}L${f2(ax + (cx - ax) * t)} ${f2(y)}`;
    }
    return `<path d="${d}" stroke="${color}" stroke-width=".35" opacity=".45"/>`;
  };
  const pyr = (ax, ay, l, m, r, by, shadeOp = 1) =>
    `<path d="M${ax} ${ay}L${l} ${by}H${m}z" fill="${u("pyr-lit")}"/><path d="M${ax} ${ay}L${m} ${by}H${r}z" fill="${u("pyr-shade")}" opacity="${shadeOp}"/>${courses(ax, ay, l, m, by, 14, "#a8743a")}${courses(ax, ay, m, r, by, 14, "#5a3410")}`;
  return (
    `<rect width="156" height="100" fill="${u("pyr-sky")}"/><circle cx="118" cy="20" r="34" fill="${u("glow")}"/><circle cx="118" cy="20" r="7" fill="#fffbe6"/>` +
    `<path d="M0 64Q24 57 52 61T110 58T156 61V76H0z" fill="#ecb66c" opacity=".75"/>` +
    `<g opacity=".7">${pyr(36, 44, 18, 40, 54, 64)}</g>` +
    `<g opacity=".92">${pyr(120, 34, 96, 126, 148, 70)}</g>` +
    pyr(72, 10, 28, 86, 124, 72) +
    `<path d="M72 10l-2.2 3.4h3.2z" fill="#fff8d8"/>` +
    `<path d="M0 70Q50 64 156 71V100H0z" fill="${u("pyr-sand")}"/>` +
    `<path d="M0 82Q60 76 156 81V92Q80 88 0 95z" fill="${u("pyr-nile")}"/><path d="M14 86h14M40 84h20M76 83h12M100 85h18M58 89h16" stroke="#e9fbff" stroke-width=".7" opacity=".55" stroke-linecap="round"/>` +
    `<g><path d="M86 81.5Q96 86.5 110 81Q97 83.6 86 81.5z" fill="#3a2414"/><path d="M98 82.6V62" stroke="#3a2414" stroke-width=".8"/><path d="M90 66L108 56L104 80.5L91 80.5z" fill="#f6ead0"/><path d="M98.2 61.6L104 80.5H98.2z" fill="#d8c49c"/><path d="M89 67.5L109 55" stroke="#3a2414" stroke-width=".7"/></g>` +
    palm(30, 84, 40, 10) +
    palm(40, 88, 28, -6, "#4a2e16", ["#24501e", "#356c2a"]) +
    vignette
  );
}

function greatLibrary() {
  const vx = 78;
  const vy = 46;
  const shelves = [];
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 4; i++) {
      const x0 = vx + side * (12 + i * 9);
      const scale = 1 + i * 0.45;
      const top = vy - 14 * scale;
      const h = 22 * scale;
      shelves.push(`<rect x="${f2(side < 0 ? x0 - 6 * scale : x0)}" y="${f2(top)}" width="${f2(6 * scale)}" height="${f2(h)}" fill="#5a2a10" opacity=".85"/>`);
      for (let row = 0; row < 4; row++) {
        for (let k = 0; k < 3; k++) {
          const cx = (side < 0 ? x0 - 6 * scale : x0) + (k + 0.5) * 2 * scale;
          const cy = top + (row + 0.6) * (h / 4.2);
          shelves.push(`<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(0.8 * scale)}" fill="${(row + k + i) % 3 ? "#f2dcaa" : "#e3b870"}"/>`);
        }
      }
    }
  }
  const cols = [];
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 4; i++) {
      const s = 1 + i * 0.75;
      const x = vx + side * (20 + i * 14 * (1 + i * 0.25));
      const w = 3.2 * s;
      cols.push(`<rect x="${f2(x - w / 2)}" y="${f2(vy - 26 * s)}" width="${f2(w)}" height="${f2(60 * s)}" fill="${u("lib-col")}"/><rect x="${f2(x - w * 0.8)}" y="${f2(vy - 26 * s)}" width="${f2(w * 1.6)}" height="${f2(1.6 * s)}" fill="#ffe2b0"/>`);
    }
  }
  const tiles = Array.from({ length: 9 }, (_, i) => `M${vx} ${vy + 6}L${f2(vx + (i - 4) * 32)} 100`).join("");
  const lines = Array.from({ length: 5 }, (_, i) => {
    const y = vy + 8 + i * i * 2.4 + i * 2;
    return `M0 ${f2(y)}H156`;
  }).join("");
  return (
    `<rect width="156" height="100" fill="${u("lib-wall")}"/>` +
    `<path d="M${vx - 10} ${vy + 6}V${vy - 24}H${vx + 10}V${vy + 6}z" fill="#ffd690" opacity=".55"/>` +
    `<path d="M${vx - 6} ${vy - 24}a6 6 0 0 1 12 0z" fill="#ffe6b0" opacity=".7"/>` +
    shelves.join("") +
    `<path d="M0 ${vy + 6}H156V100H0z" fill="${u("lib-floor")}"/><path d="${tiles}${lines}" stroke="#4a1e08" stroke-width=".5" opacity=".35"/>` +
    `<path d="M${vx - 8} 0L${vx - 22} 100H${vx + 4}L${vx + 6} 0z" fill="#fff1c8" opacity=".14"/><path d="M${vx + 2} 0L${vx + 10} 100H${vx + 28}L${vx + 14} 0z" fill="#fff1c8" opacity=".1"/>` +
    cols.join("") +
    `<g><rect x="66" y="64" width="24" height="2.4" fill="#4a2410"/><path d="M68 66.4v9M88 66.4v9" stroke="#4a2410" stroke-width="1.4"/><path d="M69 63.4h9l-1-1.4h-7z" fill="#fff0cc"/>` +
    `<path d="M80 63.8c0-4 1.6-6.6 3.4-6.6s3.4 2.6 3.4 6.6v12h-6.8z" fill="#3a1a0c"/><circle cx="83.4" cy="54.6" r="2.2" fill="#3a1a0c"/><path d="M80.4 60l-3.6 3.6" stroke="#3a1a0c" stroke-width="1.4" stroke-linecap="round"/></g>` +
    `<circle cx="${vx}" cy="${vy - 10}" r="22" fill="${u("glow")}" opacity=".5"/>` +
    vignette
  );
}

function hangingGardens() {
  const r = rng(7);
  const tiers = [
    [26, 130, 72, 84],
    [36, 120, 58, 72],
    [46, 110, 44, 58],
    [57, 99, 31, 44],
    [67, 89, 20, 31],
  ];
  let body = "";
  for (const [x0, x1, top, bot] of tiers) {
    body += `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${bot - top}" fill="${u("hg-brick")}"/><rect x="${x0}" y="${top}" width="${x1 - x0}" height="1.4" fill="#f6e2b0"/>`;
    const n = Math.round((x1 - x0) / 9);
    for (let i = 0; i < n; i++) {
      const ax = x0 + 3 + (i * (x1 - x0 - 6)) / n;
      const aw = Math.min(5, (x1 - x0 - 6) / n - 2);
      body += `<path d="M${f2(ax)} ${bot}V${f2(top + (bot - top) * 0.55)}a${f2(aw / 2)} ${f2(aw / 2)} 0 0 1 ${f2(aw)} 0V${bot}z" fill="#4a3418" opacity=".8"/>`;
    }
    let drape = `M${x0 - 1} ${top + 0.5}`;
    for (let x = x0; x <= x1 + 1; x += 2.2) drape += `L${f2(x)} ${f2(top + 1.5 + r() * (bot - top) * 0.55)}L${f2(x + 1.1)} ${f2(top + 1.5)}`;
    drape += `L${x1 + 1} ${top - 1}H${x0 - 1}z`;
    body += `<path d="${drape}" fill="#3f8a34" opacity=".9"/>`;
    for (let x = x0 + 2; x < x1; x += 4 + r() * 5) {
      const rr = 2 + r() * 2.4;
      body += `<circle cx="${f2(x)}" cy="${f2(top - rr * 0.5)}" r="${f2(rr)}" fill="${r() < 0.5 ? "#4f9a3a" : "#2f6e2c"}"/><circle cx="${f2(x - rr * 0.35)}" cy="${f2(top - rr * 0.8)}" r="${f2(rr * 0.45)}" fill="#8ccc62" opacity=".8"/>`;
    }
  }
  return (
    `<rect width="156" height="100" fill="${u("hg-sky")}"/><circle cx="40" cy="16" r="26" fill="${u("glow")}" opacity=".7"/>` +
    `<path d="M0 66Q30 58 60 64T156 60V80H0z" fill="#b8c8a0" opacity=".7"/><g fill="#d8cfae" opacity=".7"><rect x="8" y="56" width="10" height="10"/><rect x="132" y="54" width="14" height="12"/><path d="M128 54l9-6 9 6z"/></g>` +
    body +
    palm(78, 22, 14, 2, "#5a3a1e", ["#2e6a2a", "#4c9a3a"]) +
    `<path d="M77 31q-1 6 0 13t-.6 14 .6 14 0 12" fill="none" stroke="#e8f8ff" stroke-width="2.2" opacity=".85"/><path d="M78.4 31q-1 6 0 13t-.6 14 .6 14 0 12" fill="none" stroke="#8fd0ee" stroke-width=".8"/>` +
    `<path d="M0 84H156V100H0z" fill="#5a8a3a"/><ellipse cx="78" cy="86" rx="16" ry="2.6" fill="#9fdcf2" opacity=".8"/>` +
    palm(30, 90, 34, 6) +
    palm(126, 90, 30, -6) +
    bird(108, 18, 1.2) +
    bird(116, 24, 0.9) +
    vignette
  );
}

function templeOfArtemis() {
  const r = rng(11);
  const stars = Array.from({ length: 40 }, () => `<circle cx="${f2(r() * 156)}" cy="${f2(r() * 40)}" r="${f2(0.25 + r() * 0.5)}" fill="#fff" opacity="${f2(0.35 + r() * 0.6)}"/>`).join("");
  return (
    `<rect width="156" height="100" fill="${u("art-sky")}"/>${stars}` +
    `<circle cx="114" cy="16" r="22" fill="${u("glow")}" opacity=".35"/><path d="M110 8a8.4 8.4 0 1 0 10.6 12.6A6.8 6.8 0 0 1 110 8z" fill="#fbf4d4"/>` +
    `<path d="M0 62Q30 52 62 58T156 54V80H0z" fill="#16224a"/>` +
    `<rect x="32" y="38" width="92" height="32" fill="${u("art-inner")}"/>` +
    columns(36, 120, 8, 39, 70, 5, u("marble-cool"), "#dfe6f4") +
    `<path d="M28 33H128V38.6H28z" fill="#c9d1e6"/><path d="M28 36H128" stroke="#8a96b8" stroke-width=".6"/>` +
    `<path d="M26 33L78 18L130 33z" fill="#aab6d2"/><path d="M33 31.6L78 19.8L123 31.6z" fill="#8894b6"/><path d="M58 28h40l-3-2.2H61z" fill="#d6ddee" opacity=".7"/>` +
    `<path d="M24 70H132V74H24zM20 74H136V78H20z" fill="#7d88aa"/><path d="M24 70H132" stroke="#c6cde2" stroke-width=".7"/>` +
    `<circle cx="40" cy="66" r="9" fill="${u("fire")}" opacity=".8"/><circle cx="116" cy="66" r="9" fill="${u("fire")}" opacity=".8"/>` +
    `<path d="M0 78Q60 74 156 79V100H0z" fill="#0b1228"/>` +
    `<g fill="#10162e"><rect x="96" y="66" width="16" height="16"/><rect x="94" y="64" width="20" height="2.6"/>` +
    `<path d="M100.6 64L103.6 46L107.4 46L110 64z"/><circle cx="105.4" cy="42.6" r="2.6"/><path d="M103.6 47.4L96.6 44.6M105.6 47L99.8 45.4" stroke="#10162e" stroke-width="1.4" stroke-linecap="round"/>` +
    `<path d="M96.4 36Q91.6 45 96.4 54" fill="none" stroke="#10162e" stroke-width="1"/><path d="M96.4 36L99.6 45L96.4 54" fill="none" stroke="#10162e" stroke-width=".4"/>` +
    `<path d="M114 82l1.4-8 -1.6-5 2-4.6h8.6l2.4-5.2 2.4 1.2-1.6 4.4 1 1.2-2.6 3.6.6 8.4h-1.6l-1-6.4h-6.4l-1.4 6.4z"/><path d="M126 59.6l-1.6-3.4M126.6 58.4l2-3.2M127.6 57l2.6-.4" stroke="#10162e" stroke-width=".7" fill="none"/></g>` +
    `<path d="M103.6 46.4l3.6 0" stroke="#6a7aa6" stroke-width=".4"/>` +
    vignette
  );
}

function mausoleum() {
  const steps = Array.from({ length: 7 }, (_, i) => `<rect x="${44 + i * 4.6}" y="${f2(28 - (i + 1) * 2.3)}" width="${f2(68 - i * 9.2)}" height="2.4" fill="${i % 2 ? "#e2d6bc" : "#f0e6d0"}"/><rect x="${f2(44 + i * 4.6 + 68 - i * 9.2 - 6)}" y="${f2(28 - (i + 1) * 2.3)}" width="6" height="2.4" fill="#b8aa8c"/>`).join("");
  const courses = Array.from({ length: 6 }, (_, i) => `M44 ${50 + i * 5}H112`).join("");
  return (
    `<rect width="156" height="100" fill="${u("mau-sky")}"/><g fill="#fff" opacity=".55"><ellipse cx="40" cy="14" rx="16" ry="4"/><ellipse cx="52" cy="11" rx="10" ry="4"/><ellipse cx="122" cy="20" rx="14" ry="3.4"/></g>` +
    `<path d="M0 62Q36 50 72 58T156 52V80H0z" fill="#86ac9c" opacity=".65"/>` +
    `<path d="M112 46L122 50V78L112 78z" fill="#a89c84"/><rect x="44" y="46" width="68" height="32" fill="${u("marble")}"/><path d="${courses}" stroke="#a89a80" stroke-width=".4" opacity=".6"/>` +
    `<rect x="46" y="30" width="64" height="16" fill="#5f6e74"/>` +
    columns(47.5, 108.5, 9, 30.4, 46, 3.4) +
    `<path d="M112 30L120 33V50L112 46z" fill="#8a7e68"/>` +
    `<rect x="42" y="26.4" width="72" height="3.6" fill="#f4ecd8"/><path d="M42 29.4H114" stroke="#a89a80" stroke-width=".5"/>` +
    steps +
    `<g fill="#5a3a1a"><rect x="72" y="7" width="12" height="2.4"/><path d="M73 7l1-5h1.4l.6 2.6 1-2.6h1.6l.4 2.8.8-2.8h1.6l-.6 5z"/><circle cx="74.6" cy="9.4" r="1.2"/><circle cx="81.4" cy="9.4" r="1.2"/></g>` +
    `<g fill="#f6efe0"><circle cx="46" cy="44" r="1.4"/><circle cx="110" cy="44" r="1.4"/><path d="M44.6 46v-2h2.8v2zM108.6 46v-2h2.8v2z"/></g>` +
    `<path d="M62 78H94L100 86H56z" fill="#e6dcc4"/><path d="M60.5 80H95.5M59 82H97M57.5 84H98.5" stroke="#a89a80" stroke-width=".5"/>` +
    `<path d="M0 80Q60 76 156 80V100H0z" fill="${u("mau-ground")}"/>` +
    cypress(34, 82, 42) +
    cypress(26, 84, 30) +
    cypress(124, 82, 40) +
    cypress(132, 84, 28) +
    bird(92, 12, 1) +
    bird(100, 16, 0.8) +
    vignette
  );
}

function greatLighthouse() {
  const windows = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) windows.push(`<rect x="${67 + i * 7.6}" y="${52 + row * 6.6}" width="1.6" height="3" fill="#2a2a32"/>`);
  return (
    `<rect width="156" height="100" fill="${u("lh-sky")}"/>` +
    `<g fill="#0d1220" opacity=".55"><ellipse cx="30" cy="14" rx="30" ry="9"/><ellipse cx="130" cy="10" rx="34" ry="10"/><ellipse cx="70" cy="6" rx="26" ry="7"/></g><g fill="#3a4866" opacity=".5"><ellipse cx="44" cy="22" rx="22" ry="5"/><ellipse cx="120" cy="26" rx="20" ry="5"/></g>` +
    `<path d="M88 16L156 -6V40z" fill="${u("beam")}"/><path d="M76 16L0 4V30z" fill="${u("beam-l")}" opacity=".5"/>` +
    `<circle cx="82" cy="16" r="26" fill="${u("fire")}" opacity=".75"/>` +
    `<path d="M46 80Q56 64 70 68H96Q110 64 120 80z" fill="#2a2a30"/>` +
    `<path d="M62 72L65 46H99L102 72z" fill="${u("lh-stone")}"/>${windows.join("")}<rect x="62" y="44.4" width="40" height="2.4" fill="#f4ecd8"/>` +
    `<path d="M68 44.4L70 28H94L96 44.4z" fill="${u("lh-stone")}"/><rect x="67" y="26.6" width="30" height="2" fill="#f4ecd8"/><rect x="80.4" y="32" width="3.2" height="6" rx="1.6" fill="#2a2a32"/>` +
    `<path d="M74 26.6L75 18H89L90 26.6z" fill="${u("lh-stone")}"/>` +
    `<path d="M75.6 18c0-3 2.6-4.6 6.4-4.6s6.4 1.6 6.4 4.6z" fill="#f2a43a"/><path d="M79 15.6c0-3 1.6-5 3-7 .6 2 2.6 3.4 2 6-.4 1.4-1.4 2-2.6 2s-2.4-.2-2.4-1z" fill="#fff4c0"/>` +
    `<path d="M80.6 8.4h2.8l-.6-4.2h-1.6z" fill="#c8a24a"/>` +
    `<path d="M0 72Q40 66 80 72T156 70V100H0z" fill="${u("lh-sea")}"/>` +
    waves(74, 6, "#cfe2f2", 1.2, 5) +
    `<path d="M46 79q4-4 8 0M110 79q4-4 8 0" stroke="#e6f2fa" stroke-width="1.2" fill="none" opacity=".7"/>` +
    `<g transform="rotate(-9 40 82)">${ship(40, 82, 0.95, "#b84a2a", "#2a1a10")}</g>` +
    `<g opacity=".6">${ship(128, 72, 0.45, "#d8c8a8", "#1a1410")}</g>` +
    vignette
  );
}

function colossus() {
  const rays = Array.from({ length: 7 }, (_, i) => {
    const a = ((-160 + i * 23.3) * Math.PI) / 180;
    return `M${f2(78 + Math.cos(a) * 2.6)} ${f2(23.8 + Math.sin(a) * 2.6)}L${f2(78 + Math.cos(a) * 4.6)} ${f2(23.8 + Math.sin(a) * 4.6)}`;
  }).join("");
  const glints = Array.from({ length: 14 }, (_, i) => `M${12 + ((i * 37) % 132)} ${70 + ((i * 13) % 16)}h${3 + (i % 3) * 2}`).join("");
  return (
    `<rect width="156" height="100" fill="${u("col-sky")}"/><circle cx="104" cy="12" r="22" fill="${u("glow")}" opacity=".6"/>` +
    `<path d="M0 58L18 44L34 52L52 40L70 54H156V66H0z" fill="#8aa6b6" opacity=".8"/><path d="M96 58L116 46L134 54L156 44V66H96z" fill="#7b98aa" opacity=".8"/>` +
    `<path d="M0 64H156V100H0z" fill="${u("col-sea")}"/><path d="${glints}" stroke="#eaf8ff" stroke-width=".6" opacity=".7" stroke-linecap="round"/>` +
    `<path d="M0 64H44L52 70H0z" fill="#e6d8b8"/><rect x="8" y="56" width="6" height="8" fill="#d8c8a2"/><path d="M156 64H112L104 70H156z" fill="#e6d8b8"/><rect x="142" y="54" width="7" height="10" fill="#d8c8a2"/>` +
    `<path d="M64 80H92L89.6 66H66.4z" fill="${u("marble")}"/><rect x="63" y="64.6" width="30" height="2" fill="#f6efe0"/>` +
    `<g transform="translate(78 65) scale(1.18) translate(-78 -58.6)">` +
    `<g fill="${u("bronze")}"><path d="M73.4 58.6L75 43.6H81L82.6 58.6H79.6L78 46.8L76.6 58.6z"/><path d="M74.6 44C74 36 74.6 31 76 28.8H80C81.4 31 82 36 81.4 44z"/><circle cx="78" cy="25.4" r="2.6"/>` +
    `<path d="M76.4 29.4C71.6 32.4 70.6 40 72.2 48.4L74.4 47.8C73.4 40 74 35 77 31z"/></g>` +
    `<path d="M80.2 29.8L86 21.6L87.6 13" fill="none" stroke="${u("bronze")}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M80.2 29.8L86 21.6L87.6 13" fill="none" stroke="#c97b3c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M76.2 30.6L72.8 38.6L73.2 43.6" fill="none" stroke="#a85e2a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${rays}" stroke="#e0944e" stroke-width=".9" stroke-linecap="round"/><path d="M75.6 30.4C75 36 75 40 75.6 44M74 46.4L75 58" stroke="#ffd9a6" stroke-width=".5" opacity=".7" fill="none"/>` +
    `<rect x="86.6" y="10" width="2.2" height="3.4" fill="#7a4a1a"/><circle cx="87.6" cy="8" r="8" fill="${u("fire")}" opacity=".7"/><path d="M86.4 10c-.8-1.6 0-3.4 1.2-4.6.2 1.4 1.4 2 1 3.6-.2.8-1.4 1.6-2.2 1z" fill="#fff3c0"/>` +
    `</g>` +
    ship(40, 82, 0.9, "#f4ead0", "#5a3a1e") +
    `<g opacity=".85">${ship(116, 76, 0.6, "#e8d8b8", "#4a2c16")}</g>` +
    bird(48, 18, 1.1) +
    bird(56, 24, 0.8) +
    bird(110, 30, 0.9) +
    bird(120, 26, 0.7) +
    vignette
  );
}

function statueOfZeus() {
  return (
    `<rect width="156" height="100" fill="${u("zeus-bg")}"/><rect width="156" height="100" fill="${u("zeus-light")}"/>` +
    `<g fill="#1c1428"><rect x="22" y="0" width="12" height="84"/><rect x="122" y="0" width="12" height="84"/></g><g fill="#4a3866" opacity=".7"><rect x="22" y="0" width="2.4" height="84"/><rect x="122" y="0" width="2.4" height="84"/></g>` +
    `<path d="M116 2L104 22H112L100 42L124 16H114L124 2z" fill="#fff8c8"/><path d="M116 2L104 22H112L100 42L124 16H114L124 2z" fill="none" stroke="#c9a8f0" stroke-width="2" opacity=".4"/>` +
    `<path d="M54 80V33Q54 18 78 16Q102 18 102 33V80z" fill="#24160a"/><path d="M57 80V34.6Q57 21 78 19Q99 21 99 34.6V80z" fill="${u("gold")}" opacity=".5"/><path d="M60.5 80V36Q60.5 24.6 78 22.6Q95.5 24.6 95.5 36V80z" fill="#3a2614" opacity=".75"/>` +
    `<path d="M70 17l8-7 8 7z" fill="${u("gold")}"/><circle cx="78" cy="13.6" r="1.2" fill="#fff1b0"/>` +
    `<path d="M57 52H67V56H57zM89 52H99V56H89z" fill="${u("gold")}"/><path d="M58 56v24M98 56v24" stroke="#8a5a10" stroke-width="2"/>` +
    `<path d="M68.6 50Q66.6 47.6 70.6 46.4H85.4Q89.4 47.6 87.4 50L91.6 62.4H64.4z" fill="${u("gold")}"/><path d="M70 52Q76 56 86 52M68 57Q78 61 89 57" fill="none" stroke="#7a4a0c" stroke-width=".7" opacity=".7"/>` +
    `<path d="M65.6 62.4H90.4L88.4 74.4H67.6z" fill="#c9952e"/><path d="M71 63V74M78 63V74M85 63V74" stroke="#7a4a0c" stroke-width=".6" opacity=".6"/>` +
    `<ellipse cx="71.6" cy="75" rx="3" ry="1.4" fill="#ecd6ac"/><ellipse cx="84.4" cy="75" rx="3" ry="1.4" fill="#ecd6ac"/><rect x="63" y="76" width="30" height="4" fill="#7a5a20"/>` +
    `<path d="M71 37.2Q70 44 72.2 50.4H83.8Q86 44 85 37.2Q78 34.4 71 37.2z" fill="${u("zeus-ivory")}"/><path d="M75 42.6q3 1.4 6 0M75.4 46q2.6 1 5.2 0" fill="none" stroke="#9a7a4a" stroke-width=".5"/>` +
    `<path d="M80 36.6Q86.4 35.4 86.4 38.6L88.4 50.4H82.6Q84 43.6 80 36.6z" fill="${u("gold")}"/>` +
    `<path d="M71.8 38.4L67.6 45.6L62.6 45.4" fill="none" stroke="#ecd6ac" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<g fill="#f2c64e"><path d="M62.4 44.6l-1-5.4 1.6-2.2 1.6 2.2-1 5.4z"/><path d="M62.4 39.6l-4-3.6 3.4 1zM62.8 39.6l4-3.6-3.4 1z"/><circle cx="62.6" cy="36.2" r="1"/></g>` +
    `<path d="M84.6 38.4L90 35.4L93 31" fill="none" stroke="#ecd6ac" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M93.6 10V79" stroke="#e8b53c" stroke-width="1.4"/><path d="M93.6 10.4l-3-2.2 1.6 3.2zM93.6 10.4l3-2.2-1.6 3.2z" fill="#e8b53c"/><circle cx="93.6" cy="9.4" r="1.2" fill="#e8b53c"/>` +
    `<circle cx="78" cy="30" r="3.8" fill="${u("zeus-ivory")}"/><path d="M73.8 30Q73.6 24.4 78 24.2Q82.4 24.4 82.2 30Q81 26.8 78 26.8Q75 26.8 73.8 30z" fill="#a8741e"/>` +
    `<path d="M74.4 31Q74.8 38.6 78 39Q81.2 38.6 81.6 31Q80.4 33.8 78 33.8Q75.6 33.8 74.4 31z" fill="#c08a2a"/><path d="M73.8 27.4Q78 23 82.2 27.4" fill="none" stroke="#5aa040" stroke-width="1.2"/><path d="M76.4 30.4h1M79 30.4h1" stroke="#5a3a10" stroke-width=".6"/>` +
`<path d="M0 80H156V100H0z" fill="#120c1c"/><ellipse cx="78" cy="84" rx="30" ry="3" fill="#e8b53c" opacity=".18"/>` +
    `<g><path d="M40 80l4-12M48 80l-4-12M44 80V68" stroke="#6a4a20" stroke-width="1.2"/><path d="M38 66h12l-2 3h-8z" fill="#8a6a2a"/><circle cx="44" cy="60" r="14" fill="${u("fire")}" opacity=".85"/><path d="M41 66c-1-3 .6-6 3-8 .2 2.6 3.4 3.6 2.4 6.6-.4 1.2-1.4 1.8-2.6 1.8s-2.4-.4-2.8-.4z" fill="#fff3c0"/></g>` +
    `<g><path d="M108 80l4-12M116 80l-4-12M112 80V68" stroke="#6a4a20" stroke-width="1.2"/><path d="M106 66h12l-2 3h-8z" fill="#8a6a2a"/><circle cx="112" cy="60" r="14" fill="${u("fire")}" opacity=".85"/><path d="M109 66c-1-3 .6-6 3-8 .2 2.6 3.4 3.6 2.4 6.6-.4 1.2-1.4 1.8-2.6 1.8s-2.4-.4-2.8-.4z" fill="#fff3c0"/></g>` +
    vignette
  );
}

function sphinx() {
  const stripes = Array.from({ length: 6 }, (_, i) => `M${f2(63.4 + i * 1.6)} ${f2(46 + i * 4)}L${f2(66 + i * 0.6)} ${f2(40 + i * 4)}M${f2(92.6 - i * 1.6)} ${f2(46 + i * 4)}L${f2(90 - i * 0.6)} ${f2(40 + i * 4)}`).join("");
  return (
    `<rect width="156" height="100" fill="${u("sph-sky")}"/><circle cx="78" cy="50" r="40" fill="${u("glow")}" opacity=".7"/><circle cx="78" cy="50" r="15" fill="#fff0b8"/>` +
    `<path d="M104 64L126 36L148 64z" fill="#7a2a2a" opacity=".7"/><path d="M126 36L148 64H132z" fill="#5a1a22" opacity=".7"/><path d="M8 64L26 44L44 64z" fill="#7a2a2a" opacity=".55"/>` +
    `<path d="M0 66Q40 60 78 64T156 62V100H0z" fill="${u("sph-sand")}"/>` +
    `<path d="M30 84V70Q32 64 44 64H112Q124 64 126 70V84z" fill="${u("sph-stone")}"/>` +
    `<path d="M34 84Q34 78 44 78H62V84zM94 84V78H112Q122 78 122 84z" fill="#5a2a18"/>` +
    `<path d="M58 70L62 42C62 28 69 22 78 22S94 28 94 42L98 70z" fill="${u("sph-stone")}"/>` +
    `<path d="${stripes}" stroke="#2a0e08" stroke-width=".8" opacity=".6"/>` +
    `<path d="M69.4 34C69.4 28 86.6 28 86.6 34V50C86.6 56 69.4 56 69.4 50z" fill="#7a3a22"/><path d="M69.4 34C69.4 28 78 28 78 30V56C72 55.6 69.4 54 69.4 50z" fill="#9a4e2c"/>` +
    `<path d="M71.6 40.4q2.2-1.8 4.4 0q-2.2 1.1-4.4 0zM80 40.4q2.2-1.8 4.4 0q-2.2 1.1-4.4 0z" fill="#2a0e08"/><path d="M71 38.6q2.6-1.4 5.4 0M79.6 38.6q2.8-1.4 5.4 0" fill="none" stroke="#2a0e08" stroke-width=".6"/><path d="M77 42v5h2" fill="none" stroke="#3a160c" stroke-width=".7"/><path d="M74.6 50.6h6.8" stroke="#3a160c" stroke-width=".8"/>` +
    `<path d="M76 56h4l-.6 8h-2.8z" fill="#5a2414"/><path d="M76.6 24.6c0-1.4.6-2.4 1.4-2.4s1.4 1 1.4 2.4v3h-2.8z" fill="#c8843a"/>` +
    `<path d="M62 42C62 28 69 22 78 22" fill="none" stroke="#ffb860" stroke-width="1" opacity=".75"/>` +
    `<g stroke="#2a120a" stroke-width="1.1" fill="none" stroke-linecap="round"><path d="M100 84V36M110 84V36M120 84V44M98 44H122M98 58H122M98 72H122M100 44L110 58M110 44L100 58M110 58L120 72M120 58L110 72"/></g>` +
    `<g fill="#1a0a06"><circle cx="105" cy="54.6" r="1.2"/><path d="M104 56h2l.6 2h-3.2z"/><circle cx="115" cy="68.6" r="1.2"/><path d="M114 70h2l.6 2h-3.2z"/></g>` +
    bird(42, 30, 1, "#2a0e12") +
    bird(50, 26, 0.8, "#2a0e12") +
    vignette
  );
}

function circusMaximus() {
  const r = rng(23);
  const crowd = [];
  const tones = ["#8a2a1a", "#f4ead0", "#3a5a8a", "#d8a040", "#5a3a2a", "#e6d4b0"];
  for (let i = 0; i < 260; i++) {
    const x = r() * 156;
    const y = 30 + r() * 12 - x * 0.04;
    crowd.push(`<rect x="${f2(x)}" y="${f2(y)}" width=".9" height="1.2" fill="${tones[Math.floor(r() * tones.length)]}"/>`);
  }
  const arches = Array.from({ length: 26 }, (_, i) => `<path d="M${2 + i * 6} ${f2(50 - i * 0.24)}v-4.4a1.8 1.8 0 0 1 3.6 0v4.4z" fill="#6a4a2a"/>`).join("");
  const chariot = (x, y, s) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="-6" cy="2" rx="10" ry="2.4" fill="#e8c890" opacity=".7"/><path d="M0 -3h4v3H0z" fill="#8a2a1a"/><circle cx="1.6" cy="0.8" r="1.6" fill="none" stroke="#2a1a10" stroke-width=".5"/>` +
    `<path d="M4 -1.6h3" stroke="#2a1a10" stroke-width=".4"/><path d="M6.4 -1.6l1.6-2.6h4l1.2-1.6 1 .6-1 1.6.4 1.6-.8 2.4h-.6l.2-2h-3.4l-.8 2h-.6z" fill="#3a2414"/><path d="M5.6 -.2l2-2.4h4l1.2-1.6 1 .6-1 1.6.4 1.6-.8 2.4h-.6l.2-2h-3.4l-.8 2h-.6z" fill="#5a3a20"/>` +
    `<path d="M2 -3l-.4-2.4" stroke="#2a1a10" stroke-width=".9"/><circle cx="1.6" cy="-6" r=".8" fill="#2a1a10"/></g>`;
  return (
    `<rect width="156" height="100" fill="${u("cir-sky")}"/><circle cx="120" cy="12" r="20" fill="${u("glow")}" opacity=".6"/>` +
    `<path d="M0 30L30 20L50 24L66 16L90 22L118 14L156 20V34H0z" fill="#d6a878" opacity=".6"/><g fill="#e8cfa6" opacity=".8"><rect x="60" y="18" width="14" height="8"/><path d="M58 18l9-4 9 4z"/><rect x="96" y="16" width="10" height="10"/></g>` +
    `<path d="M0 44L156 38V30L0 36z" fill="${u("cir-stand")}"/>` +
    crowd.join("") +
    `<path d="M0 44L156 37.6V52L0 52z" fill="#e8cca0"/>${arches}<path d="M0 44L156 37.6" stroke="#fff3d6" stroke-width=".8"/>` +
    `<path d="M0 52H156V84H0z" fill="${u("cir-sand")}"/>` +
    `<path d="M16 64H140V67H16z" fill="#d8c8a8"/><path d="M16 64H140" stroke="#fff3d6" stroke-width=".6"/><g fill="#efe3c6"><rect x="30" y="58" width="2" height="6"/><rect x="124" y="58" width="2" height="6"/><path d="M48 64v-5h3v5zM104 64v-5h3v5z"/></g>` +
    `<path d="M76.6 64L77.4 28H78.6L79.4 64z" fill="#c9a86e"/><path d="M77.4 28L78 25.6L78.6 28z" fill="#e8c46a"/>` +
    chariot(56, 74, 1.3) +
    chariot(96, 60, 0.9) +
    chariot(118, 76, 1.2) +
    `<path d="M0 84H156V100H0z" fill="#6a4a2e"/>` +
    `<g><path d="M30 4V90M40 10V90" stroke="#4a2e18" stroke-width="1.2"/><path d="M30 6h9l-1.6 10 1.6 10h-9z" fill="#b8301f"/><path d="M40 12h9l-1.6 9 1.6 9h-9z" fill="#c8452a"/><path d="M31.4 10h6M41.4 16h6" stroke="#f0c25a" stroke-width=".8"/></g>` +
    vignette
  );
}

function piraeus() {
  const r = rng(31);
  const houses = [];
  const hill = (x) => 64 - 30 * Math.exp(-(((x - 80) / 34) ** 2));
  for (let row = 0; row < 7; row++) {
    for (let x = 28; x < 130; x += 6 + r() * 4) {
      const y = 64 - row * 4.6 - r() * 1.6;
      if (y < hill(x) + 3) continue;
      const w = 4 + r() * 3;
      const h = 3.4 + r() * 2;
      houses.push(`<rect x="${f2(x)}" y="${f2(y - h)}" width="${f2(w)}" height="${f2(h)}" fill="${r() < 0.75 ? "#f6f0e2" : "#e8d8b8"}"/><rect x="${f2(x + w * 0.7)}" y="${f2(y - h)}" width="${f2(w * 0.3)}" height="${f2(h)}" fill="#c8bca0"/><path d="M${f2(x - 0.4)} ${f2(y - h)}h${f2(w + 0.8)}l-1 -1.4h${f2(-w + 1.2)}z" fill="#c0562e"/><rect x="${f2(x + 1)}" y="${f2(y - h * 0.6)}" width=".9" height="1.3" fill="#5a4a3a"/>`);
    }
  }
  return (
    `<rect width="156" height="100" fill="${u("pir-sky")}"/><g fill="#fff" opacity=".7"><ellipse cx="34" cy="14" rx="16" ry="3.4"/><ellipse cx="124" cy="10" rx="18" ry="4"/></g>` +
    `<path d="M0 50Q20 44 40 48L156 44V66H0z" fill="#9ab4c0" opacity=".7"/>` +
    `<path d="M20 66Q50 30 80 32T140 66z" fill="${u("pir-hill")}"/>` +
    houses.join("") +
    `<g><rect x="70" y="30" width="20" height="5" fill="#f6f0e2"/>${columns(71.5, 88.5, 6, 30.4, 35, 1.1)}<path d="M68.6 30.2L80 25.4L91.4 30.2z" fill="#f2e8d4"/><rect x="68" y="35" width="24" height="1.4" fill="#d8ccb0"/></g>` +
    `<path d="M14 66H142V70H14z" fill="#d8c8a2"/><g fill="#cbb994"><rect x="20" y="58" width="6" height="8"/><rect x="132" y="56" width="6" height="10"/></g>` +
    `<path d="M0 70H156V100H0z" fill="${u("pir-sea")}"/>` +
    waves(74, 5, "#e2f4ff", 0.9, 9) +
    `<g opacity=".9">${ship(46, 78, 0.85, "#f6efe0", "#5a3a1e")}</g>` +
    ship(106, 82, 1.15, "#efe2c4", "#3e2412", true) +
    `<path d="M114 78l12-18M114 78l-2-20" stroke="#3e2412" stroke-width=".4"/>` +
    bird(60, 16, 1) +
    bird(68, 20, 0.8) +
    vignette
  );
}

function appianWay() {
  const vx = 84;
  const vy = 46;
  const side = (s, n) => {
    let out = "";
    for (let i = n - 1; i >= 0; i--) {
      const t = (i + 1) / n;
      const k = t * t;
      const x = vx + s * (6 + 44 * k);
      const base = vy + 2 + 44 * k;
      out += cypress(f2(x), f2(base), f2(6 + 40 * k));
    }
    return out;
  };
  const joints = Array.from({ length: 8 }, (_, i) => {
    const t = ((i + 1) / 8) ** 2;
    const y = vy + 1 + 54 * t;
    const half = 2 + 30 * t;
    return `M${f2(vx - half)} ${f2(y)}H${f2(vx + half)}`;
  }).join("");
  const arches = Array.from({ length: 9 }, (_, i) => `<path d="M${30 + i * 5} 50v-4a1.6 1.6 0 0 1 3.2 0v4z" fill="#a0b4a8"/>`).join("");
  return (
    `<rect width="156" height="100" fill="${u("app-sky")}"/><circle cx="110" cy="14" r="24" fill="${u("glow")}" opacity=".6"/><g fill="#fff" opacity=".7"><ellipse cx="46" cy="14" rx="18" ry="3.6"/><ellipse cx="58" cy="10" rx="9" ry="3.4"/></g>` +
    `<path d="M0 44L24 36L48 42L72 34L100 42L128 34L156 40V56H0z" fill="#9bb8c6" opacity=".8"/>` +
    `<rect x="28" y="44.4" width="48" height="2" fill="#b8c8bc"/>${arches}` +
    `<path d="M0 52Q40 42 80 48T156 46V100H0z" fill="#8cbc62"/><path d="M0 62Q30 54 70 60T156 56V100H0z" fill="#6aa448"/><path d="M0 76Q40 68 90 74T156 70V100H0z" fill="#4a8a36"/>` +
    `<path d="M${vx - 1} ${vy}H${vx + 1}L${vx + 34} 100H${vx - 34}z" fill="${u("app-road")}"/><path d="${joints}" stroke="#5a5244" stroke-width=".5" opacity=".6"/><path d="M${vx - 1} ${vy}L${vx - 34} 100M${vx + 1} ${vy}L${vx + 34} 100" stroke="#e8dcc0" stroke-width=".8"/>` +
    `<g><rect x="108" y="54" width="14" height="10" fill="#e6dcc6"/><rect x="118" y="54" width="4" height="10" fill="#b8ac94"/><rect x="106.6" y="52.6" width="16.8" height="1.8" fill="#f4ecd8"/><path d="M110 52.6l5-2.4 5 2.4z" fill="#c0562e"/></g>` +
    side(-1, 7) +
    side(1, 7) +
    `<g fill="#3a2a1a"><circle cx="80" cy="70" r="1.2"/><path d="M78.8 71.4h2.4l.6 5h-3.6z"/><path d="M84 76.4h7.6v-3.4H84z" fill="#7a5a30"/><circle cx="85" cy="77" r="1.2" fill="none" stroke="#3a2a1a" stroke-width=".6"/><circle cx="90.4" cy="77" r="1.2" fill="none" stroke="#3a2a1a" stroke-width=".6"/><path d="M91.6 74.4l3-1.4h3l1-1.2 .8.4-.6 1.4.2 3.6h-.6l-.4-2.2h-3l-.6 2.2h-.6z"/></g>` +
    bird(52, 22, 1) +
    bird(60, 26, 0.8) +
    vignette
  );
}

export const WONDER_ART = {
  pyramids,
  great_library: greatLibrary,
  hanging_gardens: hangingGardens,
  temple_of_artemis: templeOfArtemis,
  mausoleum,
  great_lighthouse: greatLighthouse,
  colossus,
  statue_of_zeus: statueOfZeus,
  sphinx,
  circus_maximus: circusMaximus,
  piraeus,
  appian_way: appianWay,
};
