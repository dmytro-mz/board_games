// All the art of the game, drawn here in SVG (nothing is copied from the published game):
//   - terrain textures as <pattern>s that run on across neighbouring tiles
//   - the five animals as silhouettes on coloured discs (wildlife tokens and tile icons)
//   - the pine cone (Nature Tokens, keystone marks), the tile back and a few small marks
// `installDefs()` puts one hidden <svg> with all of it into the page; everything else just references it by id.

export const TERRAIN_COLOR = { mountain: "#7d8798", forest: "#2c6a3a", prairie: "#f1c22f", wetland: "#a6c83b", river: "#2f7fc0" };
export const ANIMAL_COLOR = { bear: "#6f4c3a", elk: "#c9a35b", salmon: "#e65c7b", hawk: "#5fabe4", fox: "#f28b2d" };
export const ANIMAL_DARK = { bear: "#3f291f", elk: "#8d6d2e", salmon: "#a8304f", hawk: "#2f77b4", fox: "#b5560f" };
const CREAM = "#fff6df";
const INK = "#2a1d14";

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Positions that make a shape of radius `r` at (x, y) wrap around a square pattern of side `size`.
function wrapped(x, y, r, size) {
  const xs = [x];
  const ys = [y];
  if (x < r) xs.push(x + size);
  if (x > size - r) xs.push(x - size);
  if (y < r) ys.push(y + size);
  if (y > size - r) ys.push(y - size);
  return xs.flatMap((px) => ys.map((py) => [px, py]));
}

const f1 = (n) => Math.round(n * 10) / 10;

// ------------------------------------------------------------------ terrain patterns
function forest() {
  const S = 200;
  const r = rng(11);
  const greens = ["#1f5a33", "#2a7040", "#348049", "#256339", "#2c6a3a"];
  let out = `<rect width="${S}" height="${S}" fill="#2a6638"/>`;
  for (let i = 0; i < 9; i++) {
    const [x, y] = [r() * S, r() * S];
    out += wrapped(x, y, 40, S).map(([px, py]) => `<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="${f1(26 + r() * 20)}" ry="${f1(20 + r() * 16)}" fill="${r() < 0.5 ? "#1c5230" : "#3a8650"}" opacity="0.22"/>`).join("");
  }
  const trees = [];
  for (let i = 0; i < 74; i++) trees.push([r() * S, r() * S, 7 + r() * 7, Math.floor(r() * greens.length)]);
  trees.sort((a, b) => a[1] - b[1]);
  for (const [x, y, rad, c] of trees) {
    for (const [px, py] of wrapped(x, y, rad + 2, S)) {
      out += `<circle cx="${f1(px + 1.5)}" cy="${f1(py + 2.2)}" r="${f1(rad)}" fill="#143d22" opacity="0.35"/>`;
      out += `<circle cx="${f1(px)}" cy="${f1(py)}" r="${f1(rad)}" fill="${greens[c]}"/>`;
      out += `<circle cx="${f1(px - rad * 0.3)}" cy="${f1(py - rad * 0.35)}" r="${f1(rad * 0.5)}" fill="#6db77a" opacity="0.42"/>`;
    }
  }
  return pattern("forest", S, out);
}

function prairie() {
  const S = 200;
  const r = rng(23);
  let out = `<rect width="${S}" height="${S}" fill="#f0c02d"/>`;
  for (let i = 0; i < 12; i++) {
    const [x, y] = [r() * S, r() * S];
    out += wrapped(x, y, 50, S).map(([px, py]) => `<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="${f1(30 + r() * 26)}" ry="${f1(14 + r() * 12)}" fill="${r() < 0.5 ? "#f8d655" : "#dca21a"}" opacity="0.3" transform="rotate(${f1(r() * 40 - 20)} ${f1(px)} ${f1(py)})"/>`).join("");
  }
  const cols = ["#d89a17", "#f9de6c", "#e8b227", "#c98a10", "#fbe58a"];
  for (let i = 0; i < 190; i++) {
    const x = r() * S;
    const y = r() * S;
    const h = 6 + r() * 9;
    const lean = (r() - 0.5) * 7;
    const col = cols[Math.floor(r() * cols.length)];
    for (const [px, py] of wrapped(x, y, 12, S)) {
      out += `<path d="M${f1(px)} ${f1(py)} q${f1(lean * 0.4)} ${f1(-h * 0.6)} ${f1(lean)} ${f1(-h)}" stroke="${col}" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.8"/>`;
    }
  }
  return pattern("prairie", S, out);
}

function wetland() {
  const S = 220;
  const r = rng(37);
  let out = `<rect width="${S}" height="${S}" fill="#a2c539"/>`;
  for (let i = 0; i < 14; i++) {
    const [x, y] = [r() * S, r() * S];
    out += wrapped(x, y, 50, S).map(([px, py]) => `<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="${f1(26 + r() * 28)}" ry="${f1(18 + r() * 16)}" fill="${r() < 0.5 ? "#bcd85a" : "#86ab2b"}" opacity="0.4"/>`).join("");
  }
  for (let i = 0; i < 9; i++) {
    const x = r() * S;
    const y = r() * S;
    const rx = 17 + r() * 17;
    const ry = 9 + r() * 10;
    const rot = f1(r() * 50 - 25);
    for (const [px, py] of wrapped(x, y, rx + 4, S)) {
      out += `<ellipse cx="${f1(px)}" cy="${f1(py + 1.5)}" rx="${f1(rx + 3)}" ry="${f1(ry + 3)}" fill="#7da22a" opacity="0.8" transform="rotate(${rot} ${f1(px)} ${f1(py)})"/>`;
      out += `<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="#2f9298" transform="rotate(${rot} ${f1(px)} ${f1(py)})"/>`;
      out += `<ellipse cx="${f1(px - rx * 0.15)}" cy="${f1(py - ry * 0.2)}" rx="${f1(rx * 0.62)}" ry="${f1(ry * 0.55)}" fill="#6dbfbd" opacity="0.7" transform="rotate(${rot} ${f1(px)} ${f1(py)})"/>`;
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = r() * S;
    const y = r() * S;
    const h = 5 + r() * 7;
    for (const [px, py] of wrapped(x, y, 8, S)) out += `<path d="M${f1(px)} ${f1(py)} l${f1((r() - 0.5) * 3)} ${f1(-h)}" stroke="${r() < 0.5 ? "#5f7f1a" : "#d6e87a"}" stroke-width="1.4" stroke-linecap="round" opacity="0.8"/>`;
  }
  return pattern("wetland", S, out);
}

function river() {
  const S = 200;
  const r = rng(53);
  let out = `<rect width="${S}" height="${S}" fill="#2c7cbd"/>`;
  for (let i = 0; i < 14; i++) {
    const [x, y] = [r() * S, r() * S];
    out += wrapped(x, y, 50, S).map(([px, py]) => `<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="${f1(30 + r() * 30)}" ry="${f1(14 + r() * 12)}" fill="${r() < 0.5 ? "#4a98d6" : "#1d68a8"}" opacity="0.35"/>`).join("");
  }
  for (let i = 0; i < 70; i++) {
    const x = r() * S;
    const y = r() * S;
    const w = 10 + r() * 12;
    for (const [px, py] of wrapped(x, y, w + 2, S)) out += `<path d="M${f1(px)} ${f1(py)} q${f1(w * 0.25)} -4 ${f1(w * 0.5)} 0 t${f1(w * 0.5)} 0" stroke="#d6ecfb" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="${f1(0.28 + r() * 0.3)}"/>`;
  }
  for (let i = 0; i < 4; i++) {
    const x = 20 + r() * 160;
    const y = 20 + r() * 160;
    const w = 9 + r() * 10;
    const pts = Array.from({ length: 7 }, (_, k) => {
      const a = (k / 7) * Math.PI * 2;
      const rad = w * (0.75 + r() * 0.5);
      return `${f1(x + Math.cos(a) * rad * 1.3)},${f1(y + Math.sin(a) * rad * 0.8)}`;
    }).join(" ");
    out += `<polygon points="${pts}" fill="none" stroke="#e9f4fc" stroke-width="3" opacity="0.5" stroke-linejoin="round"/>`;
    out += `<polygon points="${pts}" fill="#707a80" stroke="#575f64" stroke-width="1.2" stroke-linejoin="round"/>`;
    out += `<ellipse cx="${f1(x - w * 0.3)}" cy="${f1(y - w * 0.25)}" rx="${f1(w * 0.55)}" ry="${f1(w * 0.28)}" fill="#a7b1b6" opacity="0.8"/>`;
  }
  return pattern("river", S, out);
}

function mountain() {
  const S = 220;
  const r = rng(71);
  let out = `<rect width="${S}" height="${S}" fill="#6f7888"/>`;
  for (let i = 0; i < 60; i++) {
    const x = r() * S;
    const y = r() * S;
    for (const [px, py] of wrapped(x, y, 14, S)) out += `<path d="M${f1(px)} ${f1(py)} l${f1(5 + r() * 9)} ${f1(-3 - r() * 5)}" stroke="#58616f" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>`;
  }
  const peaks = [];
  for (let i = 0; i < 9; i++) peaks.push([r() * S, 40 + r() * (S - 40), 38 + r() * 46]);
  peaks.sort((a, b) => a[1] - b[1]);
  for (const [x, y, h] of peaks) {
    const w = h * 0.62;
    for (const [px, py] of wrapped(x, y, h, S)) {
      const ax = px + (r() - 0.5) * 6;
      const ay = py - h;
      out += `<polygon points="${f1(px - w)},${f1(py)} ${f1(ax)},${f1(ay)} ${f1(px)},${f1(py)}" fill="#97a3b6"/>`;
      out += `<polygon points="${f1(px)},${f1(py)} ${f1(ax)},${f1(ay)} ${f1(px + w)},${f1(py)}" fill="#5a6477"/>`;
      const cap = h * 0.52;
      const cl = (px - w) + (w * (1 - cap / h)) * 1;
      out += `<polygon points="${f1(ax)},${f1(ay)} ${f1(ax - w * 0.52)},${f1(ay + cap)} ${f1(ax - w * 0.2)},${f1(ay + cap * 0.7)} ${f1(ax)},${f1(ay + cap * 0.92)} ${f1(ax + w * 0.18)},${f1(ay + cap * 0.62)} ${f1(ax + w * 0.5)},${f1(ay + cap)}" fill="#f4f8fc" opacity="0.96"/>`;
      out += `<polygon points="${f1(ax)},${f1(ay)} ${f1(ax + w * 0.5)},${f1(ay + cap)} ${f1(ax + w * 0.18)},${f1(ay + cap * 0.62)} ${f1(ax)},${f1(ay + cap * 0.92)}" fill="#c3d2e4" opacity="0.9"/>`;
      void cl;
    }
  }
  return pattern("mountain", S, out);
}

function pattern(name, size, inner) {
  return `<pattern id="pat-${name}" width="${size}" height="${size}" patternUnits="userSpaceOnUse">${inner}</pattern>`;
}

// ------------------------------------------------------------------ animals
// Silhouettes in a -50..50 box, facing left, cream on the token colour.
const ANIMAL_ART = {
  bear: `<g fill="${CREAM}" stroke="${CREAM}" stroke-linejoin="round" stroke-linecap="round">
      <path stroke-width="2" d="M-48 10 C-48 5 -44 1 -39 -2 C-37 -8 -34 -12 -30 -13 C-26 -14 -22 -13 -19 -17 C-15 -24 -10 -31 0 -31 C10 -31 18 -24 26 -20 C36 -17 42 -9 43 2 C44 9 42 15 41 19 L42 33 C42 38 39 40 35 40 L27 40 C23 40 21 38 21 34 L21 23 C15 25 -1 25 -8 23 L-8 33 C-8 38 -11 40 -15 40 L-25 40 C-29 40 -31 37 -30 33 L-28 22 C-30 19 -32 17 -36 16 C-41 16 -45 15 -47 13 C-48 12 -48 11 -48 10 Z"/>
      <circle cx="-27" cy="-14" r="5" stroke="none"/>
    </g>
    <path d="M-19 -17 C-15 -24 -10 -31 0 -31" fill="none" stroke="${INK}" stroke-opacity="0.12" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="-27" cy="-14" r="2.3" fill="${INK}" fill-opacity="0.2"/>
    <circle cx="-36" cy="-3" r="2.1" fill="${INK}"/><ellipse cx="-47" cy="9" rx="2.9" ry="2.5" fill="${INK}"/>
    <path d="M-45 14 Q-39 17 -33 13" stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round" opacity="0.5"/>`,
  elk: `<g transform="translate(3 8) scale(0.94)"><g fill="${CREAM}" stroke="${CREAM}" stroke-linecap="round" stroke-linejoin="round">
      <g fill="none" stroke-width="5.2">
        <path d="M-10 14 L-12 28 L-10 41"/><path d="M-1 16 L-2 28 L0 41"/><path d="M20 16 L23 28 L21 41"/><path d="M29 12 L33 27 L32 41"/>
      </g>
      <ellipse cx="9" cy="4" rx="26" ry="14" stroke="none"/>
      <path d="M33 -6 C39 -10 42 -4 40 3 C38 4 34 4 32 0 Z" stroke-width="1.5"/>
      <path stroke-width="2" d="M-21 -29 C-14 -22 -9 -12 -2 -8 L-9 16 C-20 10 -28 0 -29 -13 Z"/>
      <path stroke-width="1.6" d="M-20 -33 C-29 -34 -37 -28 -44 -19 C-46 -16 -45 -12 -42 -12 C-38 -11 -33 -13 -28 -15 C-22 -17 -17 -23 -20 -33 Z"/>
      <path stroke-width="1.4" d="M-19 -30 C-15 -37 -9 -39 -5 -36 C-8 -32 -13 -28 -18 -25 Z"/>
      <g fill="none" stroke-width="3.4">
        <path d="M-25 -33 C-32 -43 -24 -53 -8 -53"/>
        <path d="M-29 -42 L-39 -47"/><path d="M-25 -48 L-31 -56"/><path d="M-17 -52 L-19 -60"/><path d="M-11 -53 L-4 -58"/>
      </g>
    </g>
    <circle cx="-31" cy="-24" r="2" fill="${INK}"/><ellipse cx="-43.5" cy="-15" rx="2.3" ry="1.9" fill="${INK}"/>
    <path d="M-17 -29 C-14 -33 -10 -35 -7 -34" stroke="${INK}" stroke-opacity="0.2" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`,
  salmon: `<g fill="${CREAM}">
      <path d="M-42 1 C-30 -14 -7 -18 12 -10 C20 -7 26 -3 31 -10 L43 -19 C39 -8 39 9 43 19 L31 10 C26 3 20 7 12 10 C-7 18 -30 14 -42 1 Z"/>
      <path d="M-6 -14 L2 -26 L16 -11 Z"/><path d="M-4 12 L6 24 L14 11 Z" opacity="0.9"/>
    </g>
    <circle cx="-31" cy="-3" r="2.6" fill="${INK}"/><path d="M-22 -9 Q-17 0 -22 9" stroke="${INK}" stroke-width="1.8" fill="none" opacity="0.55" stroke-linecap="round"/>
    <g fill="${INK}" opacity="0.4"><circle cx="-6" cy="-5" r="1.6"/><circle cx="4" cy="-8" r="1.6"/><circle cx="2" cy="3" r="1.5"/><circle cx="14" cy="-3" r="1.5"/><circle cx="-12" cy="3" r="1.4"/></g>`,
  hawk: `<g fill="${CREAM}" stroke="${CREAM}" stroke-linejoin="round" stroke-linecap="round">
      <path stroke-width="1.6" d="M-5 -9 C-14 -24 -32 -30 -49 -22 L-43 -17 L-49 -13 L-41 -10 L-46 -4 L-37 -3 L-40 4 L-30 3 L-30 9 L-20 8 L-15 12 C-10 12 -6 8 -5 3 Z"/>
      <path stroke-width="1.6" d="M5 -9 C14 -24 32 -30 49 -22 L43 -17 L49 -13 L41 -10 L46 -4 L37 -3 L40 4 L30 3 L30 9 L20 8 L15 12 C10 12 6 8 5 3 Z"/>
      <path stroke-width="1.6" d="M-7 14 L7 14 L13 40 L7 36 L3 43 L0 37 L-3 43 L-7 36 L-13 40 Z"/>
      <ellipse cx="0" cy="3" rx="8.5" ry="19" stroke="none"/>
      <circle cx="-1.5" cy="-18" r="7" stroke="none"/>
      <path d="M-7 -20 C-12 -20 -15 -17 -14 -13 C-12 -15 -9 -15 -7 -15 Z" stroke-width="1"/>
    </g>
    <g fill="none" stroke="${INK}" stroke-opacity="0.22" stroke-width="1.5" stroke-linecap="round">
      <path d="M-10 -8 L-36 -17 M-10 -3 L-37 -8 M-11 3 L-33 0 M-12 8 L-26 7"/>
      <path d="M10 -8 L36 -17 M10 -3 L37 -8 M11 3 L33 0 M12 8 L26 7"/>
      <path d="M-9 24 L9 24 M-10 31 L10 31 M-11 37 L11 37" stroke-opacity="0.3"/>
      <path d="M-3 -4 Q0 -1 3 -4 M-4 3 Q0 6 4 3 M-4 10 Q0 13 4 10" stroke-opacity="0.18"/>
    </g>
    <path d="M-7.5 -20 C-12 -20 -14.5 -17.5 -14 -14.5 C-12.5 -15 -10 -15.5 -8 -16 Z" fill="${INK}" opacity="0.85"/>
    <circle cx="-3.6" cy="-19.5" r="1.6" fill="${INK}"/><path d="M-7 -23 L0.5 -21.5" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" opacity="0.5"/>`,
  fox: `<g fill="${CREAM}" stroke="${CREAM}" stroke-linecap="round" stroke-linejoin="round">
      <path d="M-6 11 L-9 36 M4 13 L3 36 M17 13 L19 36 M26 9 L31 36" stroke-width="5.8" fill="none"/>
      <ellipse cx="7" cy="3" rx="23" ry="12.5" stroke="none"/>
      <path d="M25 -3 C35 -9 46 -5 54 5 C56 8 54 11 50 11 C42 11 34 8 25 7 Z" stroke-width="2"/>
      <path d="M-43 3 L-30 -7 L-26 -11 L-24 -26 L-14 -12 L-9 -26 L-3 -7 L-8 8 L-26 9 Z" stroke-width="2"/>
    </g><path d="M47 10.5 C51 11 55 9 54 5 C52 7 49 9 47 10.5 Z" fill="${INK}" opacity="0.25"/><circle cx="-22" cy="-3" r="1.8" fill="${INK}"/><ellipse cx="-43.5" cy="2.5" rx="2.6" ry="2.1" fill="${INK}"/>`,
};

const CONE = (fill, ink) => `<g>
  <ellipse cx="0" cy="3" rx="13.5" ry="22" fill="${fill}"/>
  <g fill="none" stroke="${ink}" stroke-width="1.7" stroke-linecap="round" opacity="0.75">
    <path d="M-10 -8 Q0 -2 10 -8 M-12 0 Q0 7 12 0 M-12 8 Q0 15 12 8 M-9 16 Q0 22 9 16"/>
    <path d="M-5 -16 L-2 24 M5 -16 L2 24 M-10 -9 L-6 22 M10 -9 L6 22 M0 -19 L0 25"/>
  </g>
  <path d="M-3 -22 L0 -31 L3 -22 Z" fill="${fill}"/>
</g>`;

const discDefs = () =>
  Object.entries(ANIMAL_COLOR)
    .map(
      ([a, c]) => `
  <radialGradient id="g-${a}" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity="0.38"/><stop offset="0.45" stop-color="${c}"/><stop offset="1" stop-color="${ANIMAL_DARK[a]}"/></radialGradient>
  <symbol id="an-${a}" viewBox="-50 -50 100 100" overflow="visible">${ANIMAL_ART[a]}</symbol>
  <symbol id="tok-${a}" viewBox="-50 -50 100 100" overflow="visible">
    <circle r="48" fill="${ANIMAL_DARK[a]}" opacity="0.55" cy="3"/>
    <circle r="47" fill="url(#g-${a})" stroke="${CREAM}" stroke-opacity="0.85" stroke-width="3.2"/>
    <circle r="40.5" fill="none" stroke="#000" stroke-opacity="0.12" stroke-width="1.5"/>
    <g transform="scale(0.78) translate(0 2)">${ANIMAL_ART[a]}</g>
  </symbol>
  <symbol id="ic-${a}" viewBox="-50 -50 100 100" overflow="visible">
    <circle r="46" fill="${c}" fill-opacity="0.94" stroke="${CREAM}" stroke-opacity="0.75" stroke-width="3.4"/>
    <g transform="scale(0.78) translate(0 2)">${ANIMAL_ART[a]}</g>
  </symbol>`,
    )
    .join("");

const recolor = (animal, color) => ANIMAL_ART[animal].replaceAll(CREAM, color);

// The marks printed on a tile ("this animal fits here"): pale chips with the animal in its own colour, so they are never
// mistaken for a placed token (a solid coloured disc with a cream animal).
const markDefs = () =>
  Object.entries(ANIMAL_COLOR)
    .map(
      ([a, c]) => `
  <symbol id="op-${a}" viewBox="-50 -50 100 100" overflow="visible">
    <circle r="46" fill="${CREAM}" fill-opacity="0.9"/>
    <circle r="43.5" fill="none" stroke="${c}" stroke-width="6"/>
    <g transform="scale(0.72) translate(0 2)">${recolor(a, ANIMAL_DARK[a])}</g>
  </symbol>`,
    )
    .join("");

function extras() {
  return `
  <linearGradient id="g-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0.05"/></linearGradient>
  <radialGradient id="g-nature" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="#8bc08a"/><stop offset="0.5" stop-color="#3f8a56"/><stop offset="1" stop-color="#1f5a36"/></radialGradient>
  <symbol id="cone" viewBox="-20 -34 40 68" overflow="visible">${CONE("#9b6a3c", "#4a2c14")}</symbol>
  <symbol id="cone-white" viewBox="-20 -34 40 68" overflow="visible">${CONE("#fffaf0", "#b9ab8d")}</symbol>
  <symbol id="nature" viewBox="-50 -50 100 100" overflow="visible">
    <circle r="48" fill="#123d24" opacity="0.55" cy="3"/>
    <circle r="47" fill="url(#g-nature)" stroke="#e7f3d9" stroke-opacity="0.85" stroke-width="3.2"/>
    <circle r="40.5" fill="none" stroke="#000" stroke-opacity="0.15" stroke-width="1.5"/>
    <g transform="translate(0 2) scale(1.1) rotate(18)">${CONE("#b98350", "#4a2c14")}</g>
  </symbol>
  <symbol id="back" viewBox="-100 -100 200 200" overflow="visible">
    <polygon points="0,-100 86.6,-50 86.6,50 0,100 -86.6,50 -86.6,-50" fill="#21503c"/>
    <polygon points="0,-90 78,-45 78,45 0,90 -78,45 -78,-45" fill="#2d6a4d" stroke="#8ec5a0" stroke-opacity="0.5" stroke-width="2"/>
    <path d="M-70 40 L-36 -6 L-16 20 L10 -22 L38 18 L52 4 L70 40 Z" fill="#1f4b38"/>
    <path d="M0 -50 L-20 -12 L-9 -12 L-26 14 L-12 14 L-30 42 L30 42 L12 14 L26 14 L9 -12 L20 -12 Z" fill="#a8d5b3"/>
    <rect x="-4" y="42" width="8" height="12" fill="#a8d5b3"/>
  </symbol>`;
}

export function installDefs() {
  if (document.getElementById("cascadia-defs")) return;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("id", "cascadia-defs");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  svg.innerHTML = `<defs>${mountain()}${forest()}${prairie()}${wetland()}${river()}${discDefs()}${markDefs()}${extras()}</defs>`;
  document.body.prepend(svg);
}

export { CREAM, INK };
