// Every icon of the game as an original SVG <symbol> on a 24 x 24 grid, in one hidden <svg> (installIcons), so a card is
// only a handful of <use>s. They follow the game's iconography (what each symbol shows, its colour) in our own drawing:
// resources are minted discs with the material on them; the coin, the laurel and the shield are tokens; scientific,
// chaining and Progress glyphs are one-colour silhouettes (`currentColor`, holes cut with even-odd).

const ST = 'stroke-linecap="round" stroke-linejoin="round"';
const f2 = (v) => +v.toFixed(2);
const line = (d, w = 1.8, c = "currentColor") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${ST}/>`;
const solid = (d, c = "currentColor") => `<path d="${d}" fill="${c}" fill-rule="evenodd"/>`;
const hole = (cx, cy, r) => `M${f2(cx - r)} ${f2(cy)}a${r} ${r} 0 1 0 ${f2(2 * r)} 0a${r} ${r} 0 1 0 ${f2(-2 * r)} 0z`;
const polar = (cx, cy, r, deg) => [f2(cx + r * Math.cos((deg * Math.PI) / 180)), f2(cy + r * Math.sin((deg * Math.PI) / 180))];

// ------------------------------------------------------------------ paint for the icons (gradients live in the sprite)
const lin = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="wdi-${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;
const rad = (id, stops, cx = 0.38, cy = 0.32) => `<radialGradient id="wdi-${id}" cx="${cx}" cy="${cy}" r=".75">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</radialGradient>`;
const DISC = {
  c: ["#f2a374", "#cf5e2c", "#8c2c0e", "#5a1a06"],
  w: ["#a2bf6a", "#5f8a35", "#2f5218", "#1d3610"],
  s: ["#d3d8dd", "#9aa2ab", "#5b626b", "#30353b"],
  g: ["#a6e2fa", "#3aa4d8", "#165f92", "#0b3656"],
  p: ["#fbe3a6", "#ddb064", "#a5742c", "#5e3f12"],
  coin: ["#fff2a6", "#f4c53e", "#c18714", "#6e4806"],
  shield: ["#f08a6a", "#c63a22", "#7e1a0c", "#3a0904"],
  laurel: ["#7fc07a", "#3a8a44", "#1f5a2a", "#0d2a14"],
};
export const ICON_DEFS = Object.entries(DISC)
  .map(([k, [hi, mid, lo, rim]]) => rad(`${k}-face`, [[0, hi], [0.55, mid], [1, lo]]) + lin(`${k}-rim`, [[0, hi], [0.5, lo], [1, rim]]))
  .join("") +
  lin("bark", [[0, "#a7713a"], [1, "#5e3714"]]) +
  lin("glass", [[0, "#f4fcff"], [1, "#bfe9fb"]], 1, 0) +
  lin("gold", [[0, "#fff0b0"], [0.5, "#e8b53c"], [1, "#a8720e"]], 1, 1);

/** A minted disc: bevelled rim, a face lit from the top left, a gleam, then the picture. */
const disc = (k, body) =>
  `<circle cx="12" cy="12" r="11.5" fill="url(#wdi-${k}-rim)"/><circle cx="12" cy="12" r="11.5" fill="none" stroke="#000" stroke-opacity=".45" stroke-width=".7"/>` +
  `<circle cx="12" cy="12" r="9.9" fill="url(#wdi-${k}-face)"/><path d="M4.3 10A8 8 0 0 1 14.5 4.4" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width=".9" stroke-linecap="round"/>${body}`;

// ------------------------------------------------------------------ resources
const log = (x, y) =>
  `<path d="M${x} ${y - 3}L${x + 5.8} ${y - 4.3}A2.5 3 0 0 1 ${x + 5.8} ${y + 1.7}L${x} ${y + 3}z" fill="url(#wdi-bark)" stroke="#3a2008" stroke-width=".6"/>` +
  `<path d="M${x + 1.2} ${y - 2.2}L${x + 5.2} ${y - 3.1}" stroke="#c99256" stroke-width=".5" opacity=".8"/>` +
  `<ellipse cx="${x}" cy="${y}" rx="2.5" ry="3" fill="#efc583" stroke="#3a2008" stroke-width=".65"/>` +
  `<ellipse cx="${x}" cy="${y}" rx="1.45" ry="1.8" fill="none" stroke="#b07a3a" stroke-width=".5"/><circle cx="${x}" cy="${y}" r=".45" fill="#8a5a26"/>`;
const brick = (x, y) =>
  `<path d="M${x} ${y}l1.8-1.6h6.4l-1.8 1.6z" fill="#fdd6b6" stroke="#5a1a06" stroke-width=".5" stroke-linejoin="round"/>` +
  `<path d="M${x + 6.4} ${y}l1.8-1.6v3.2l-1.8 1.6z" fill="#b8562c" stroke="#5a1a06" stroke-width=".5" stroke-linejoin="round"/>` +
  `<rect x="${x}" y="${y}" width="6.4" height="3.2" fill="#ef9a68" stroke="#5a1a06" stroke-width=".5"/>`;

export const RESOURCE = {
  c: disc("c", brick(4.6, 15.2) + brick(11.4, 15.2) + brick(8, 10.6)),
  w: disc("w", log(9.4, 9.5) + log(6.7, 15.3) + log(12.3, 15.3)),
  s: disc(
    "s",
    `<g stroke="#262a30" stroke-width=".55" stroke-linejoin="round"><path d="M4.6 17.8l1.2-4.6 3.6-1.4 3.2 1.6.4 4.6-3.4 1.3z" fill="#aeb6bf"/><path d="M5.8 13.2l3.6-1.4 3.2 1.6-3.5 1.3z" fill="#eef1f4"/><path d="M9.1 14.7l3.5-1.3.4 4.6-3.4 1.3z" fill="#7d858f"/>` +
      `<path d="M12.6 18.6l.6-5.2 3.4-1.2 3.1 1.9-.3 4.5-3.4 1.1z" fill="#aeb6bf"/><path d="M13.2 13.4l3.4-1.2 3.1 1.9-3.3 1.2z" fill="#eef1f4"/><path d="M16.4 15.3l3.3-1.2-.3 4.5-3.4 1.1z" fill="#7d858f"/>` +
      `<path d="M8.6 11.6l1.6-4.4 3.2-.9 2.6 2.2-.6 3.6-3.6 1.1z" fill="#c3c9d0"/><path d="M10.2 7.2l3.2-.9 2.6 2.2-3.2 1z" fill="#f6f8fa"/><path d="M12.8 9.5l3.2-1-.6 3.6-3.6 1.1z" fill="#8a929b"/></g>`,
  ),
  g: disc(
    "g",
    `<path d="M10.3 4.6h3.4v.9h-.5v3.6c2.4.8 4 2.9 4 5.4 0 3.2-2.4 5.3-5.2 5.3s-5.2-2.1-5.2-5.3c0-2.5 1.6-4.6 4-5.4V5.5h-.5z" fill="url(#wdi-glass)" stroke="#0a3a5a" stroke-width=".7" stroke-linejoin="round"/>` +
      `<path d="M7.3 14.2h9.4c0 2.8-2.1 4.7-4.7 4.7s-4.7-1.9-4.7-4.7z" fill="#4fb6e6"/><path d="M8.6 12.6c.3-1.3 1.2-2.3 2.3-2.8" fill="none" stroke="#fff" stroke-width=".8" ${ST}/><circle cx="14.2" cy="16.4" r=".7" fill="#e6f8ff"/><circle cx="12.4" cy="17.5" r=".45" fill="#e6f8ff"/>`,
  ),
  p: disc(
    "p",
    `<path d="M7.2 7.6h9.6v9.4H7.2z" fill="#fff6dc" stroke="#5e3f12" stroke-width=".6"/><path d="M9 10.3h6M9 12.3h6M9 14.3h4.2" stroke="#a5742c" stroke-width=".6" stroke-linecap="round"/>` +
      `<rect x="5.6" y="5.3" width="12.8" height="2.8" rx="1.4" fill="#eed29a" stroke="#5e3f12" stroke-width=".6"/><rect x="5.6" y="16.4" width="12.8" height="2.8" rx="1.4" fill="#eed29a" stroke="#5e3f12" stroke-width=".6"/>` +
      `<circle cx="5.9" cy="6.7" r=".7" fill="#a5742c"/><circle cx="18.1" cy="17.8" r=".7" fill="#a5742c"/>`,
  ),
};

// ------------------------------------------------------------------ scientific symbols
export const SCIENCE = {
  globe:
    `<g fill="none" stroke="currentColor" ${ST}><circle cx="12" cy="10.2" r="7.2" stroke-width="1.5"/><ellipse cx="12" cy="10.2" rx="2.6" ry="7.2" stroke-width="1.1"/>` +
    `<ellipse cx="12" cy="10.2" rx="7.6" ry="2.4" transform="rotate(-24 12 10.2)" stroke-width="2.3"/><path d="M12 17.4v2.3" stroke-width="1.8"/></g>` +
    `<circle cx="12" cy="10.2" r="1.5" fill="currentColor"/>${solid("M7.5 22c.4-1.6 2.2-2.4 4.5-2.4s4.1.8 4.5 2.4z")}`,
  wheel: (() => {
    const spokes = Array.from({ length: 8 }, (_, i) => {
      const [x1, y1] = polar(12, 12, 2.4, i * 45 + 22.5);
      const [x2, y2] = polar(12, 12, 6.9, i * 45 + 22.5);
      return `M${x1} ${y1}L${x2} ${y2}`;
    }).join("");
    return `<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="6.8" fill="none" stroke="currentColor" stroke-width=".7"/>${line(spokes, 1.4)}${solid(hole(12, 12, 2.6) + hole(12, 12, 0.9))}`;
  })(),
  sundial: (() => {
    const hours = [200, 225, 250, 270, 290, 315, 340].map((a) => {
      const [x, y] = polar(12, 16.2, 7.4, a);
      const [x0, y0] = polar(12, 16.2, 5.6, a);
      return `M${x0} ${y0}L${x} ${y}`;
    });
    return `<path d="M3.2 16.2a8.8 8.8 0 0 1 17.6 0z" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>${line(hours.join(""), 1)}${solid("M12 16.2V4.8l4.8 11.4z")}${solid("M4.4 17h15.2v1.8H4.4zM7 19.4h10l1 2.4H6z")}`;
  })(),
  mortar:
    `<path d="M4 11.2h16c0 4.6-3.4 8-8 8s-8-3.4-8-8z" fill="currentColor" fill-opacity=".25" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>` +
    `${solid("M3.2 10.2h17.6v1.8H3.2zM9 18.6h6l.8 2.9H8.2z")}${line("M12.4 11.4L18.6 4", 2.6)}<circle cx="19" cy="3.6" r="1.8" fill="currentColor"/>`,
  square:
    `${line("M12 3.6L4.2 20.6M12 3.6l7.8 17M6.6 15.4h10.8", 1.9)}${line("M12 4.6v8", 0.8)}${solid("M12 12.4c1 0 1.6.7 1.6 1.5L12 17l-1.6-3.1c0-.8.6-1.5 1.6-1.5z")}` +
    `<circle cx="12" cy="3.6" r="1.6" fill="currentColor"/>${solid("M2.6 20h3.4v1.8H2.6zM18 20h3.4v1.8H18z")}`,
  quill:
    `${solid("M5.6 15.4h8.8l.8 5.2c.1.7-.4 1.3-1.1 1.3H5.9c-.7 0-1.2-.6-1.1-1.3zM7.6 13.4h4.8v2H7.6z")}` +
    `<path d="M10.4 14.4C11.8 9 15.6 4.6 21.2 2.6c-.9 5.6-4.4 9.6-9.6 12.4z" fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>` +
    `${line("M10.2 15.2L19.6 4.4M13.2 8.6l1.6 1.4M15.4 6.4l1.5 1.4M17.4 4.5l1.3 1.2", 1)}`,
  law:
    `${line("M12 3.8v15.4M4.6 6.6h14.8", 1.8)}<circle cx="12" cy="3.4" r="1.4" fill="currentColor"/>${solid("M7.6 20.2h8.8l.6 1.8H7z")}` +
    `${line("M4.6 6.6l-2.4 6.6M4.6 6.6l2.4 6.6M19.4 6.6l-2.4 6.6M19.4 6.6l2.4 6.6", 0.9)}` +
    `${solid("M1.4 13.2h6.4a3.2 2.4 0 0 1-6.4 0zM16.2 13.2h6.4a3.2 2.4 0 0 1-6.4 0z")}`,
};

// ------------------------------------------------------------------ chaining symbols (silhouettes)
const gearPath = (teeth = 9, ro = 10.4, ri = 7.9) => {
  const pts = [];
  const step = 360 / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step - 90;
    for (const [da, r] of [[-step * 0.5, ri], [-step * 0.22, ri], [-step * 0.14, ro], [step * 0.14, ro], [step * 0.22, ri]]) pts.push(polar(12, 12, r, a + da));
  }
  return `M${pts.map((p) => p.join(" ")).join("L")}z${hole(12, 12, 3)}`;
};
const sunPath = () => {
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = i * 30;
    const tip = polar(12, 12, i % 2 ? 9.2 : 11, a);
    const l = polar(12, 12, 6.2, a - 9);
    const r = polar(12, 12, 6.2, a + 9);
    return `M${l.join(" ")}L${tip.join(" ")}L${r.join(" ")}z`;
  }).join("");
  return rays;
};

export const CHAIN = {
  horseshoe: solid(`M4.8 20.8V11.6a7.2 7.2 0 0 1 14.4 0v9.2h-3.8v-9.2a3.4 3.4 0 0 0-6.8 0v9.2z${hole(6.6, 18.2, 0.7)}${hole(6.6, 14.4, 0.7)}${hole(7.6, 9.4, 0.7)}${hole(17.4, 18.2, 0.7)}${hole(17.4, 14.4, 0.7)}${hole(16.4, 9.4, 0.7)}`) + solid("M3.8 20.4h3.6v1.6H3.8zM16.6 20.4h3.6v1.6h-3.6z"),
  sword: `<g transform="rotate(42 12 12)">${solid("M12 1.2l1.7 2.6v10.6h-3.4V3.8zM11.7 4.4h.6v9.4h-.6z")}${solid("M7 14.4h10l-.6 1.8H7.6zM10.9 16.2h2.2v4h-2.2z")}<circle cx="12" cy="21.4" r="1.5" fill="currentColor"/></g>`,
  tower: solid("M6.4 21.4V9.2H5.2V4.2h2.9v2h1.9v-2h4v2h1.9v-2h2.9v5h-1.2v12.2zM10.1 21.4v-3.6a1.9 1.9 0 0 1 3.8 0v3.6zM11.3 11h1.4v3.2h-1.4z") + solid("M5.2 9.2h13.6v1.2H5.2z"),
  book: solid("M11.4 6.4C9 4.8 5.8 4.4 2.8 5.4v13c3-1 6.2-.6 8.6 1zM12.6 6.4c2.4-1.6 5.6-2 8.6-1v13c-3-1-6.2-.6-8.6 1zM4.8 8.6c1.7-.4 3.4-.2 4.8.4v.9c-1.4-.6-3.1-.8-4.8-.4zM4.8 11.4c1.7-.4 3.4-.2 4.8.4v.9c-1.4-.6-3.1-.8-4.8-.4zM14.4 9c1.4-.6 3.1-.8 4.8-.4v.9c-1.7-.4-3.4-.2-4.8.4zM14.4 11.8c1.4-.6 3.1-.8 4.8-.4v.9c-1.7-.4-3.4-.2-4.8.4z") + solid("M1.6 19.4c3.4-1 7-.6 10.4 1.4 3.4-2 7-2.4 10.4-1.4V21c-3.4-.9-7-.5-10.4 1.4C8.6 20.5 5 20.1 1.6 21z"),
  gear: solid(gearPath()),
  mask: solid("M4.2 4.4c4.6 1.6 11 1.6 15.6 0 1.2 8.4-1.6 15.8-7.8 16.8C5.8 20.2 3 12.8 4.2 4.4zM6.6 10.6c1.4-1.8 3.4-1.8 4.6 0-1.4 1-3.2 1-4.6 0zM12.8 10.6c1.2-1.8 3.2-1.8 4.6 0-1.4 1-3.2 1-4.6 0zM8.2 14.6c2.4 2.6 5.2 2.6 7.6 0-.6 2.8-2 4-3.8 4s-3.2-1.2-3.8-4z"),
  moon: solid("M15.2 2.6a9.6 9.6 0 1 0 6.4 15.8A7.6 7.6 0 0 1 15.2 2.6z"),
  drop: solid("M12 2.2C8.4 7.4 5.2 11.2 5.2 15a6.8 6.8 0 0 0 13.6 0c0-3.8-3.2-7.6-6.8-12.8zM8.3 14.6c0 2 1.1 3.6 2.9 4.2l-.4 1.1c-2.3-.8-3.7-2.9-3.7-5.3z"),
  vase: solid("M9.4 2.6h5.2v1.4h-.9v2.3c3.2 1.4 4.9 4.2 4.9 7.4 0 3.2-1.9 5.7-4.4 6.9v1.4H9.8v-1.4c-2.5-1.2-4.4-3.7-4.4-6.9 0-3.2 1.7-6 4.9-7.4V4h-.9zM6.6 12.4h10.8v1.1H6.6zM7 15h10v.7H7z") + line("M10.2 6.2C6.4 5.4 5.4 8.2 6.8 10.4M13.8 6.2c3.8-.8 4.8 2 3.4 4.2", 1.3),
  barrel: solid("M7 3.2h10c2.7 4.8 2.7 12.8 0 17.6H7c-2.7-4.8-2.7-12.8 0-17.6zM5.9 6.6h12.2v1.1H5.9zM5.9 16.3h12.2v1.1H5.9zM9.2 8.6h.7v6.8h-.7zM14.1 8.6h.7v6.8h-.7z") + `<circle cx="12" cy="12" r="1.1" fill="currentColor"/>`,
  target: solid(`${hole(10.6, 13.4, 8.4)}${hole(10.6, 13.4, 6.2)}${hole(10.6, 13.4, 4)}${hole(10.6, 13.4, 1.8)}`) + line("M10.6 13.4L20.6 3.4", 1.4) + solid("M21.6 2.4l-.4 3.6-1.2-1.2-1.2-1.2zM19.4 2.2l1.2 1.2-2.4.6zM21.8 4.6l-1.2-1.2-.6 2.4z"),
  helmet: solid("M4.6 21V12.2C4.6 6.8 7.8 4 12 4s7.4 2.8 7.4 8.2V21h-5.8v-7.6h3v-2.1H7.4v2.1h3V21z") + solid("M5.6 6.4C6.8 1.6 17.2 1.6 18.4 6.4 15.6 4.4 8.4 4.4 5.6 6.4z"),
  harp: line("M7 19C3.8 14.8 4.4 7.8 7.6 4.6c.6-.6 1.6-.2 1.3.8M17 19c3.2-4.2 2.6-11.2-.6-14.4-.6-.6-1.6-.2-1.3.8", 1.9) + line("M6 7.6h12", 1.6) + line("M10 7.6v11M12 7.6v11M14 7.6v11", 0.9) + solid("M5.6 18.4h12.8l-1.3 3.2H6.9z"),
  lamp: solid("M2.8 14c0-2.6 3.2-3.6 7.2-3.6h4.2c2.2 0 4-.6 6.4-2.2l-1 3.2c-1 2.8-3.6 4.8-7.6 4.8H8c-3.2 0-5.2-1-5.2-2.2zM7.8 16.4h5.4l1.1 2.4H6.7zM8.6 10.6c.4-1.4 1.6-2 2.8-2s2.4.6 2.8 2z") + line("M3.6 13c-2.4-.4-2.4-3.6 0-3.4", 1.2) + solid("M20.2 8.4c-1.6-1.8-.8-4.2.8-5.8.2 2 1.6 3 .9 4.8-.3.8-1 1.2-1.7 1z"),
  pillar: solid("M5.4 3.4h13.2v1.8H5.4zM6.6 5.2h10.8c1.8 0 2.7 1 2.7 2.2s-.9 2.1-2 2.1c-.9 0-1.5-.6-1.5-1.4H7.4c0 .8-.6 1.4-1.5 1.4-1.1 0-2-.9-2-2.1s.9-2.2 2.7-2.2zM8.2 9.6h7.6v9.6H8.2zM9.9 10.4h.7v8h-.7zM11.65 10.4h.7v8h-.7zM13.4 10.4h.7v8h-.7zM6.8 19.4h10.4v1.4H6.8zM5.6 21h12.8v1.6H5.6z"),
  sun: solid(sunPath() + hole(12, 12, 5)),
  portico: solid("M2.2 8.6L12 3.2l9.8 5.4zM7.6 7.6L12 5.2l4.4 2.4zM2.8 9.4h18.4v1.8H2.8zM4.2 11.8h2.2v7H4.2zM8.4 11.8h2.2v7H8.4zM13.4 11.8h2.2v7h-2.2zM17.6 11.8h2.2v7h-2.2zM2.6 19.2h18.8v1.4H2.6zM1.4 21h21.2v1.6H1.4z"),
};

// ------------------------------------------------------------------ Progress token glyphs (light on the green disc)
const wheat = () => {
  const ear = (x0, y0, x1, y1) => {
    const out = [];
    for (let i = 0; i < 4; i++) {
      const t = i / 4;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      const ang = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
      for (const s of [-1, 1]) out.push(`<ellipse cx="${f2(x + s * 0.9)}" cy="${f2(y)}" rx=".85" ry="1.7" transform="rotate(${f2(ang + 90 + s * 28)} ${f2(x + s * 0.9)} ${f2(y)})" fill="currentColor"/>`);
    }
    out.push(`<ellipse cx="${f2(x1)}" cy="${f2(y1 - 0.6)}" rx=".8" ry="1.6" transform="rotate(${f2((Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI + 90)} ${f2(x1)} ${f2(y1 - 0.6)})" fill="currentColor"/>`);
    return out.join("");
  };
  return line("M12 22V12.6M12 15.6C10.4 13.4 8.6 11.6 6.6 10.6M12 15.6c1.6-2.2 3.4-4 5.4-5", 1.2) + ear(12, 11.6, 12, 3) + ear(6.8, 10.2, 4.6, 3.6) + ear(17.2, 10.2, 19.4, 3.6) + solid("M9.8 16.4h4.4v1.6H9.8z");
};
const owl = () => solid(`M6 5.2l2.6 2.4c2.2-.8 4.6-.8 6.8 0L18 5.2v6.6c1 2.2.6 6.6-6 9.4-6.6-2.8-7-7.2-6-9.4z${hole(9.5, 11.4, 2.3)}${hole(14.5, 11.4, 2.3)}M11.2 13.6h1.6L12 15.6z`) + `<circle cx="9.6" cy="11.5" r="1.1" fill="currentColor"/><circle cx="14.4" cy="11.5" r="1.1" fill="currentColor"/>` + line("M9 17.4l3 1.4 3-1.4", 0.8, "#1d5a2e");

export const TOKEN = {
  agriculture: wheat(),
  architecture: solid("M3 21.6V10.4h1.6V8.8h14.8v1.6H21v11.2h-5.6v-6.2a3.4 3.4 0 0 0-6.8 0v6.2zM10.8 8.8l.4-2.2h1.6l.4 2.2z") + line("M4.6 12.6h3.2M16.2 12.6h3.2M4.6 16.4h3.2M16.2 16.4h3.2", 0.8, "#1d5a2e") + solid("M2 7.2L12 2.4l10 4.8z"),
  economy: solid(`M2.6 19.4c0-1 2-1.8 4.6-1.8s4.6.8 4.6 1.8v1c0 1-2 1.8-4.6 1.8s-4.6-.8-4.6-1.8zM2.6 16.4c0-1 2-1.8 4.6-1.8s4.6.8 4.6 1.8v1.4c0 .3-2 1-4.6 1s-4.6-.7-4.6-1zM2.6 13.4c0-1 2-1.8 4.6-1.8s4.6.8 4.6 1.8v1.4c0 .3-2 1-4.6 1s-4.6-.7-4.6-1z${hole(16.4, 8, 5)}${hole(16.4, 8, 3.6)}`) + `<circle cx="16.4" cy="8" r="2.4" fill="currentColor"/>` + line("M15 15.6c0 3-1.6 4.6-3.6 5", 1.4) + solid("M11.2 18.4l-.8 3 3 .2z"),
  law: SCIENCE.law,
  masonry: solid("M2.6 4.4h8.8v3.6H2.6zM12.6 4.4h8.8v3.6h-8.8zM2.6 9.2h4.2v3.6H2.6zM8 9.2h8v3.6H8zM17.2 9.2h4.2v3.6h-4.2zM2.6 14h8.8v3.6H2.6zM12.6 14h8.8v3.6h-8.8zM2.6 18.8h4.2v2.8H2.6zM8 18.8h8v2.8H8zM17.2 18.8h4.2v2.8h-4.2z"),
  mathematics: `<circle cx="12" cy="3.8" r="2" fill="currentColor"/>${line("M11.2 5.4L5.4 21.2M12.8 5.4l5.8 15.8", 2)}${line("M6.6 16.6q5.4 3 10.8 0", 1.1)}${solid("M5 20.8l.4 2-1.4-1.2zM19 20.8l-.4 2 1.4-1.2z")}`,
  philosophy: owl(),
  strategy: line("M3.4 21.4L17.6 3.6M20.6 21.4L6.4 3.6", 1.3) + solid("M17.2 2.2l2.6-.6-.8 2.6zM6.8 2.2l-2.6-.6.8 2.6z") + `<g transform="translate(4.4 5.6) scale(.64)">${solid("M4.6 21V12.2C4.6 6.8 7.8 4 12 4s7.4 2.8 7.4 8.2V21h-5.8v-7.6h3v-2.1H7.4v2.1h3V21z")}${solid("M5.6 6.4C6.8 1.6 17.2 1.6 18.4 6.4 15.6 4.4 8.4 4.4 5.6 6.4z")}</g>`,
  theology: solid("M6.6 12.4h10.8V14h-1.6v5.6h1.6v1.8H6.6v-1.8h1.6V14H6.6zM10 14.6h.9v4.4H10zM13.1 14.6h.9v4.4h-.9z") + solid("M12 11.4C8.4 10 8.8 6.6 10.4 4.2c.3 1.8 1.4 2.2 1.7 1 .3-1.2.4-2 .2-3 3.6 2.2 4 6.8-.3 9.2z"),
  urbanism: solid("M1.8 21.6V13l4-3.6 4 3.6v8.6zM4.6 15.6h2.4v2.4H4.6zM10.4 21.6V7.4l3.2-3 3.2 3v14.2zM12.5 9.4h2.2v2.2h-2.2zM12.5 13.6h2.2v2.2h-2.2zM17.4 21.6v-6.4a2.4 2.4 0 0 1 4.8 0v6.4zM11.6 21.6v-3h4v3z"),
};

// ------------------------------------------------------------------ tokens and small pictograms
const laurel = () => {
  const leaves = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const a = 118 + i * 24.5;
      const deg = side < 0 ? a : 180 - a;
      const [x, y] = polar(12, 12, 9.1, deg);
      leaves.push(`<ellipse cx="${x}" cy="${y}" rx="1.75" ry=".78" transform="rotate(${f2(deg + 90 + side * 34)} ${x} ${y})" fill="${i % 2 ? "#d6efc2" : "#ace09a"}"/>`);
    }
  }
  return leaves.join("");
};

const AGAIN = line("M19.4 10.2A7.6 7.6 0 0 0 5.6 7.6M4.6 13.8a7.6 7.6 0 0 0 13.8 2.6", 2.2) + solid("M3 3.6l.6 6.4 5.8-2.8zM21 20.4l-.6-6.4-5.8 2.8z");
const CARDS = `<g stroke="#000" stroke-opacity=".55" stroke-width="1"><rect x="3" y="5" width="12" height="16" rx="2" fill="#7a5a30" transform="rotate(-10 9 13)"/><rect x="9" y="3" width="12" height="16" rx="2" fill="#a07d44" transform="rotate(8 15 11)"/></g><path d="M12.6 7.4h6.2M12.4 10h6.2" stroke="#f6e7c4" stroke-width=".9" transform="rotate(8 15 11)"/>`;

export const MISC = {
  coin: disc("coin", `<circle cx="12" cy="12" r="7.6" fill="none" stroke="#9a6a0c" stroke-width=".7" stroke-dasharray=".6 .9"/>`),
  shield: disc("shield", [45, -45].map((a) => `<g transform="rotate(${a} 12 12)">${solid("M11.1 2.6l.9-1 .9 1v11.4h-1.8z", "#fbf1da")}${solid("M8.4 14h7.2v1.5H8.4zM11.2 15.5h1.6v3.4h-1.6z", "#f0c04a")}<circle cx="12" cy="19.7" r="1.1" fill="#f0c04a"/></g>`).join("") + `<circle cx="12" cy="12" r="10.7" fill="none" stroke="#f3cf72" stroke-width=".9"/>`),
  cross: `<circle cx="12" cy="12" r="10.6" fill="#c8301f" stroke="#fff" stroke-width="1.6"/><path d="M7.6 7.6l8.8 8.8M16.4 7.6l-8.8 8.8" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`,
  laurel: disc("laurel", `${laurel()}<circle cx="12" cy="12" r="7.8" fill="#f4faec" stroke="#123a1a" stroke-width=".5"/>`),
  cardcol: `<rect x="4.6" y="2.2" width="14.8" height="19.6" rx="2.2" fill="currentColor" stroke="#000" stroke-opacity=".6" stroke-width="1"/><rect x="4.6" y="2.2" width="14.8" height="5.4" rx="2.2" fill="#fff" fill-opacity=".28"/><rect x="6.4" y="9" width="11.2" height="10.8" rx="1" fill="#000" fill-opacity=".18"/>`,
  wonder:
    `<path d="M1.8 20.6L11 4.2l3.6 16.4z" fill="url(#wdi-gold)" stroke="#5a3a06" stroke-width=".8" stroke-linejoin="round"/><path d="M11 4.2l11.2 16.4h-7.6z" fill="#a8720e" stroke="#5a3a06" stroke-width=".8" stroke-linejoin="round"/>` +
    `<path d="M5.6 13.8h7.2M3.8 17.2h9.9M15.4 13.8l2.6 0M16.9 17.2h3.4" stroke="#6e4806" stroke-width=".5" opacity=".7"/><path d="M11 4.2l-.9 1.6 1.3.3z" fill="#fff6c8"/>`,
  again: AGAIN,
  // the same three as minted discs, so every effect on a Wonder is a token of one size
  "fx-again": disc("g", `<g color="#fff" transform="translate(5 5) scale(.58)">${AGAIN}</g>`),
  "fx-law": disc("p", `<g color="#4a2e08" transform="translate(5.2 5.2) scale(.57)">${TOKEN.law}</g>`),
  "fx-cards": disc("s", `<g transform="translate(5.2 5.4) scale(.57)">${CARDS}</g>`),
  trash: `<g fill="none" stroke="currentColor" stroke-width="1.7" ${ST}><path d="M5 7h14l-1.200 13.500H6.200zM3.500 7h17M9.500 7V4h5v3M10 11v6M14 11v6"/></g>`,
  cards: CARDS,
  eye: `<g fill="none" stroke="currentColor" stroke-width="1.700" ${ST}><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></g>`,
  crown: solid("M2.6 18.6L1.6 7.4l5.4 4.6L12 3.6l5 8.4 5.4-4.6-1 11.2zM3 19.8h18v2.2H3z") + `<circle cx="12" cy="15.4" r="1.4" fill="#0006"/><circle cx="7" cy="16" r="1" fill="#0006"/><circle cx="17" cy="16" r="1" fill="#0006"/>`,
  quest: `<path d="M5 3.500h14v11L12 20.500l-7-6z" fill="none" stroke="currentColor" stroke-width="1.700" ${ST}/>`,
};

export const symbols = () => {
  const out = [`<defs>${ICON_DEFS}</defs>`];
  const add = (id, body) => out.push(`<symbol id="wd-${id}" viewBox="0 0 24 24">${body}</symbol>`);
  for (const [k, v] of Object.entries(RESOURCE)) add(`res-${k}`, v);
  for (const [k, v] of Object.entries(SCIENCE)) add(`sci-${k}`, v);
  for (const [k, v] of Object.entries(CHAIN)) add(`chain-${k}`, v);
  for (const [k, v] of Object.entries(TOKEN)) add(`tok-${k}`, v);
  for (const [k, v] of Object.entries(MISC)) add(k, v);
  return out.join("");
};

let installed = false;
/** Puts the sprite (and any extra paint, such as the gradients of the Wonder paintings) once at the top of the body. */
export function installIcons(extraDefs = "") {
  if (installed) return;
  installed = true;
  const holder = document.createElement("div");
  holder.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">${symbols()}<defs>${extraDefs}</defs></svg>`;
  document.body.prepend(holder.firstChild);
}

/** `<svg class="ic …"><use href="#wd-name"/></svg>` as a string, for innerHTML-free building: see `ic` in art.js. */
export const NS = "http://www.w3.org/2000/svg";
export function ic(name, cls = "") {
  const el = document.createElementNS(NS, "svg");
  el.setAttribute("class", `ic ic-${name.replace(/[^a-z]/g, "")} ${cls}`.trim());
  el.setAttribute("viewBox", "0 0 24 24");
  el.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(NS, "use");
  use.setAttribute("href", `#wd-${name}`);
  el.append(use);
  return el;
}
