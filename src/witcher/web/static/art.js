/* The pictures of the game, drawn in code (all art is original): the map overlay, hero portraits, tokens, dice, cards.
   Generated once from the design mock-up scripts; every function returns SVG/HTML strings. */
const MAP_URL = new URL("map.avif", import.meta.url).href;
/* ---- lib.js ---- */
/* Original vector art for the Witcher Adventure Game mockup. Nothing here is copied from any published artwork. */
const rng = (seed) => { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const C = { red: '#c8404f', blue: '#3f93d8', purple: '#8a5bd0', gold: '#d6b25e', ink: '#0b0f15', bone: '#e9dfc7' };

/* ---------- icons (32x32 box) ---------- */
const I = {
  sword: (c = 'currentColor') => `<g fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M26 5l-1 6-13 13-4-4L21 7z" fill="${c}" fill-opacity=".18"/><path d="M8 19l5 5M9 23l-4 4"/></g>`,
  shield: (c = 'currentColor') => `<g stroke="${c}" stroke-width="2.2" stroke-linejoin="round" fill="none"><path d="M16 3l10 4v8c0 6-4.500 10-10 14C10.500 25 6 21 6 15V7z"/><path d="M16 3v26M6 13h20" stroke-width="1.400" opacity=".7"/><path d="M16 3l10 4v6H16z M6 13h10v2c0 6-4 10-0 0z" fill="${c}" fill-opacity=".30" stroke="none"/></g>`,
  dodge: (c = 'currentColor') => `<g stroke="${c}" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="M16 3l10 4v8c0 6-4.500 10-10 14C10.500 25 6 21 6 15V7z"/><path d="M10 16h11M17 11l5 5-5 5"/></g>`,
  ritual: (c = 'currentColor') => `<g stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M2.500 16C7 9.500 11.500 7 16 7s9 2.500 13.500 9c-4.500 6.500-9 9-13.500 9S7 22.500 2.500 16z"/><circle cx="16" cy="16" r="4.200" fill="${c}" fill-opacity=".25"/><path d="M16 2v3M7 5l1.500 2.500M25 5l-1.500 2.500" opacity=".8"/></g>`,
  sign: (c = 'currentColor') => `<g stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M16 4l11.500 21H4.500z"/><path d="M16 11v8M11 22h10" opacity=".9"/><circle cx="16" cy="19.500" r="1.800" fill="${c}"/><path d="M9 28h14" opacity=".6"/></g>`,
  skull: (c = 'currentColor') => `<g fill="${c}"><path d="M16 3C9.500 3 5 7.500 5 13.500c0 3.500 1.600 5.800 3.500 7.200V25c0 1 .8 2 2 2h11c1.200 0 2-1 2-2v-4.300c1.900-1.400 3.500-3.700 3.500-7.200C27 7.500 22.500 3 16 3z"/><g fill="#0b0f15"><circle cx="11.500" cy="14.500" r="3"/><circle cx="20.500" cy="14.500" r="3"/><path d="M16 17.500l-2 4h4z"/></g><g stroke="#0b0f15" stroke-width="1.200"><path d="M12.500 25v-3M16 25v-3M19.500 25v-3"/></g></g>`,
  heart: (c = 'currentColor') => `<path fill="${c}" d="M16 28C5 20 3 14.500 3 10.500 3 6.500 6 4 9.500 4c2.700 0 5 1.500 6.500 4C17.500 5.500 19.800 4 22.500 4 26 4 29 6.500 29 10.500c0 4-2 9.500-13 17.500z"/>`,
  coin: (c = '#d6b25e') => `<g><circle cx="16" cy="16" r="13" fill="${c}"/><circle cx="16" cy="16" r="13" fill="none" stroke="#7a5c1c" stroke-width="1.500"/><circle cx="16" cy="16" r="9.500" fill="none" stroke="#7a5c1c" stroke-width="1" opacity=".8"/><path d="M10.500 20l1-7 3 3 1.500-5 1.500 5 3-3 1 7z" fill="#7a5c1c"/></g>`,
  lens: (c = 'currentColor') => `<g fill="none" stroke="${c}" stroke-width="2.600" stroke-linecap="round"><circle cx="14" cy="14" r="7.500"/><path d="M19.500 19.500L27 27"/><path d="M10 11.500a5 5 0 013-2" stroke-width="1.600" opacity=".8"/></g>`,
  marker: (c = 'currentColor') => `<g fill="${c}"><path d="M16 2l3 11 11 3-11 3-3 11-3-11L2 16l11-3z"/><circle cx="16" cy="16" r="2.200" fill="#0b0f15" opacity=".5"/></g>`,
  monster: (c = 'currentColor') => `<g fill="${c}"><path d="M3 5l8 4 5-2 5 2 8-4-2 11-4 3-3 2 1 5-5-3-5 3 1-5-3-2-4-3z"/><g fill="#0b0f15"><path d="M9.500 13l4 1.500-2.500 2z"/><path d="M22.500 13l-4 1.500 2.500 2z"/></g></g>`,
  vp: (c = 'currentColor') => `<g fill="${c}"><path d="M16 3l3.600 8 8.400.8-6.400 5.700 1.900 8.500L16 21.700 8.500 26l1.900-8.500L4 11.800l8.400-.8z"/></g>`,
  hour: (c = 'currentColor') => `<g stroke="${c}" stroke-width="2.200" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h14M9 28h14M10 4c0 7 12 7 12 12S10 21 10 28M22 4c0 7-12 7-12 12s12 5 12 12"/></g>`,
  scroll: (c = 'currentColor') => `<g stroke="${c}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5h15a3 3 0 013 3v17H12a3 3 0 01-3-3z"/><path d="M9 5a3 3 0 00-3 3v2h3M12 25a3 3 0 01-6 0M14 11h9M14 15h9M14 19h6"/></g>`,
  crown: (c = 'currentColor') => `<g fill="${c}"><path d="M4 24L2 9l7 6 7-10 7 10 7-6-2 15z"/><rect x="4" y="25" width="24" height="3" rx="1"/></g>`,
  book: (c = 'currentColor') => `<g stroke="${c}" stroke-width="2" fill="none" stroke-linejoin="round"><path d="M5 6c4-1.500 8-1.500 11 1 3-2.500 7-2.500 11-1v19c-4-1.500-8-1.500-11 1-3-2.500-7-2.500-11-1z"/><path d="M16 7v19"/></g>`,
  trade: (c = 'currentColor') => `<g stroke="${c}" stroke-width="2.200" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11h20M20 6l5 5-5 5M27 21H7M12 16l-5 5 5 5"/></g>`,
  moon: (c = 'currentColor') => `<path fill="${c}" d="M24 20A11 11 0 0112 5a11 11 0 1012 15z"/>`,
  flag: (c = 'currentColor') => `<g stroke="${c}" stroke-width="2" fill="none" stroke-linecap="round"><path d="M7 28V4"/><path d="M7 5h17l-4 6 4 6H7" fill="${c}" fill-opacity=".25"/></g>`,
  check: (c = 'currentColor') => `<path d="M6 17l6 6 14-14" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
  boot: (c = 'currentColor') => `<g stroke="${c}" stroke-width="2.200" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4l11 24H5z"/><circle cx="16" cy="20" r="1.800" fill="${c}"/></g>`,
  flask: (c = 'currentColor') => `<g stroke="${c}" stroke-width="2.200" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4h8M13 4v8L6 25a2.500 2.500 0 002.200 3.500h15.600A2.500 2.500 0 0026 25l-7-13V4"/><path d="M9.500 20h13" fill="${c}"/></g>`,
  flame: (c = 'currentColor') => `<path fill="${c}" d="M16 2c2 5 8 8 8 15a8 8 0 01-16 0c0-3 1.500-5 3-6.500.3 2 1.200 3 2.500 3.500C13 10.500 14 6 16 2z"/>`,
  lute: (c = 'currentColor') => `<g stroke="${c}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="13" cy="21" rx="7.500" ry="6.500"/><circle cx="13" cy="21" r="2" fill="${c}"/><path d="M18.500 16L28 5M26 4l3 3"/></g>`,
  axe: (c = 'currentColor') => `<g stroke="${c}" stroke-width="2.200" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M9 29L22 6"/><path d="M15 9c-2-3-1-6 3-7 5 1 9 4 11 8-4 1-8 0-10-2l-2 3z" fill="${c}" fill-opacity=".3"/></g>`,
  wolf: (c = 'currentColor') => `<g fill="${c}"><path d="M4 4l7 5h10l7-5-1 10-4 4 1 4-5 5h-6l-5-5 1-4-4-4z"/><g fill="#0b0f15"><path d="M10 14l4 2-1.500 2.500z"/><path d="M22 14l-4 2 1.500 2.500z"/><path d="M14.500 24h3l-1.500 2z"/></g></g>`,
};
const ico = (name, size = 20, color) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 32 32">${I[name](color)}</svg>`;

/* lead disc: kinds r b p | rb rp bp | any | both:rp */
const leadDisc = (kind, r = 14) => {
  const col = { r: C.red, b: C.blue, p: C.purple };
  const id = 'ld' + Math.random().toString(36).slice(2, 7);
  const g = (cols) => {
    if (cols.length === 1) return `<circle r="${r}" fill="${col[cols[0]]}"/>`;
    if (cols.length === 2) return `<clipPath id="${id}"><circle r="${r}"/></clipPath><g clip-path="url(#${id})"><rect x="${-r}" y="${-r}" width="${r}" height="${2 * r}" fill="${col[cols[0]]}"/><rect x="0" y="${-r}" width="${r}" height="${2 * r}" fill="${col[cols[1]]}"/></g>`;
    const w = (a0, a1, c) => { const x = (a) => (r * 1.5 * Math.cos(a * Math.PI / 180)).toFixed(2), y = (a) => (r * 1.5 * Math.sin(a * Math.PI / 180)).toFixed(2); return `<path d="M0 0L${x(a0)} ${y(a0)}L${x((a0 + a1) / 2)} ${y((a0 + a1) / 2)}L${x(a1)} ${y(a1)}z" fill="${c}"/>`; };
    return `<clipPath id="${id}"><circle r="${r}"/></clipPath><g clip-path="url(#${id})">${w(-90, 30, col.r)}${w(30, 150, col.b)}${w(150, 270, col.p)}</g>`;
  };
  return `<g>${g(kind.split(''))}<circle r="${r}" fill="none" stroke="#0b0f15" stroke-opacity=".55" stroke-width="2"/><circle r="${r - 2}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1"/><g transform="translate(${-r * 0.62} ${-r * 0.62}) scale(${r * 1.24 / 32})" color="#fff" opacity=".95">${I.lens('#fff')}</g></g>`;
};

/* ---------- map ---------- */
const LOC = {
  Novigrad: { x: 415, y: 520, reg: 'red', lead: 'any' },
  Oxenfurt: { x: 675, y: 570, reg: 'red', lead: 'bp' },
  Wyzima: { x: 960, y: 832, reg: 'red', lead: 'bp' },
  Tretogor: { x: 890, y: 470, reg: 'gray', lead: 'any' },
  'Kaer Morhen': { x: 1750, y: 282, reg: 'gray', lead: 'rb' },
  'Ard Carraigh': { x: 1620, y: 562, reg: 'gray', lead: 'rp' },
  Shaerrawedd: { x: 1230, y: 480, reg: 'purple', lead: 'b' },
  Ellander: { x: 1235, y: 815, reg: 'purple', lead: '', heal: 1 },
  'Dol Blathanna': { x: 1775, y: 820, reg: 'purple', lead: 'bp' },
  Vengerberg: { x: 1520, y: 950, reg: 'green', lead: 'p' },
  Rivia: { x: 1500, y: 1130, reg: 'green', lead: 'r' },
  Mahakam: { x: 1205, y: 1135, reg: 'green', lead: 'r' },
  'Duén Canell': { x: 470, y: 838, reg: 'blue', lead: 'rb', heal: 1 },
  Brokilon: { x: 750, y: 938, reg: 'blue', lead: '' },
  Cintra: { x: 460, y: 1130, reg: 'yellow', lead: 'r+p' },
  Jaruga: { x: 710, y: 1195, reg: 'yellow', lead: '' },
  Maribor: { x: 940, y: 1090, reg: 'yellow', lead: 'p' },
};
const REG = { red: '#c4574a', gray: '#8f99a6', purple: '#8a62c4', blue: '#4d8fd1', yellow: '#cfa845', green: '#5e9d5c' };
const J = { J1: [1115, 605], J2: [1115, 935], X: [1430, 740] };
const ROUTES = [
  ['Novigrad', 'Oxenfurt'], ['Oxenfurt', 'Wyzima', [[600, 700], [760, 790]]], ['Oxenfurt', 'J1', [[760, 560]]], ['Tretogor', 'J1', [[960, 560], [900, 620]]], ['Ellander', 'J1', [[1000, 900], [900, 760]]],
  ['Tretogor', 'Ard Carraigh', [[1050, 330], [1300, 250], [1500, 380]]], ['Ard Carraigh', 'Kaer Morhen', [[1700, 520], [1790, 400]]], ['Ard Carraigh', 'Shaerrawedd', [[1450, 600], [1350, 510]]],
  ['Shaerrawedd', 'X', [[1330, 560], [1400, 620]]], ['Vengerberg', 'X', [[1400, 850], [1380, 760]]], ['Ellander', 'X', [[1330, 800], [1380, 730]]], ['Dol Blathanna', 'X', [[1650, 780], [1520, 700]]],
  ['Vengerberg', 'Rivia', [[1650, 1010], [1660, 1100]]], ['Rivia', 'Mahakam'], ['Mahakam', 'J2', [[1130, 1060]]], ['Wyzima', 'J2', [[1030, 880]]], ['Maribor', 'J2', [[1000, 1040]]],
  ['Wyzima', 'Brokilon', [[880, 880], [790, 900]]], ['Brokilon', 'Duén Canell', [[660, 905], [580, 870]]], ['Cintra', 'Jaruga'], ['Jaruga', 'Maribor', [[830, 1170]]],
  ['Novigrad', 'Duén Canell', [[250, 600], [230, 760]], 2], ['Duén Canell', 'Cintra', [[320, 960], [340, 1080]], 1],
];
const pt = (n) => (LOC[n] ? [LOC[n].x, LOC[n].y + 28] : J[n]);
const routePath = (a, b, via = []) => { const P = [pt(a), ...via, pt(b)]; let d = `M${P[0][0]} ${P[0][1]}`; for (let i = 1; i < P.length; i++) { const [x0, y0] = P[i - 1], [x1, y1] = P[i]; const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; const nx = -(y1 - y0), ny = x1 - x0; const k = 0.10; d += ` Q${mx + nx * k} ${my + ny * k} ${x1} ${y1}`; } return d; };

function terrain(R) {
  let s = '';
  const mount = (x, y, sc, snow) => { const w = 70 * sc, h = 78 * sc; const j = R() * 0.3; return `<g transform="translate(${x} ${y})"><path d="M${-w / 2} 0L${-w * 0.08} ${-h}L${w * 0.12} ${-h * (0.82 + j)}L${w / 2} 0z" fill="#46515f"/><path d="M${-w / 2} 0L${-w * 0.08} ${-h}L${w * 0.08} 0z" fill="#6d7b8c"/><path d="M${-w * 0.08} ${-h}L${w * 0.12} ${-h * 0.82}L${w * 0.2} ${-h * 0.62}L${w * 0.02} ${-h * 0.7}L${-w * 0.06} ${-h * 0.58}L${-w * 0.2} ${-h * 0.68}z" fill="${snow ? '#e6eef3' : '#8e9cab'}" opacity=".92"/><path d="M${-w / 2} 0L${w / 2} 0" stroke="#0b0f15" stroke-opacity=".25" stroke-width="3"/></g>`; };
  const pine = (x, y, sc, hue) => `<g transform="translate(${x} ${y}) scale(${sc})"><path d="M0 -34L11 -10H-11z" fill="${hue}"/><path d="M0 -24L13 2H-13z" fill="${hue}" /><path d="M0 -34L11 -10H0z M0 -24L13 2H0z" fill="#fff" opacity=".09"/><rect x="-2" y="2" width="4" height="6" fill="#2a1d14"/></g>`;
  const blobs = [
    ['m', 1750, 200, 340, 210], ['m', 1500, 330, 300, 140], ['m', 1050, 230, 380, 100], ['m', 560, 240, 190, 90], ['m', 1195, 1090, 210, 170], ['m', 1460, 790, 170, 90], ['m', 1900, 700, 80, 250], ['m', 1330, 160, 160, 60], ['m', 880, 1230, 120, 50],
    ['f', 745, 930, 190, 150], ['f', 1150, 560, 200, 120], ['f', 1560, 1160, 190, 90], ['f', 860, 1180, 140, 100], ['f', 1650, 930, 120, 70], ['f', 590, 760, 110, 80], ['f', 1000, 700, 90, 70],
  ];
  const placed = [];
  const free = (x, y, r) => { for (const n in LOC) { const L = LOC[n]; if (Math.hypot(x - L.x, y - (L.y + 10)) < r + 70) return false; } return true; };
  for (const [t, cx, cy, rx, ry] of blobs) {
    const n = t === 'm' ? Math.round(rx * ry / 3200) : Math.round(rx * ry / 650);
    for (let i = 0; i < n; i++) { const a = R() * 6.283, d = Math.sqrt(R()); const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d; if (!free(x, y, t === 'm' ? 36 : 20)) continue; if (x < 330 || x > 1960 || y < 90 || y > 1280) continue; placed.push({ t, x, y, sc: t === 'm' ? 0.7 + R() * 0.9 : 0.6 + R() * 0.55, z: y, snow: y < 380 && R() < 0.9 }); }
  }
  const plains = [[560,650,190,190],[520,1000,170,170],[950,760,220,110],[1780,860,170,110],[1000,1000,170,100],[1640,1000,150,70],[1900,1180,60,60],[700,420,170,100],[1100,380,120,60]];
  for (const [cx, cy, rx, ry] of plains) for (let i = 0; i < Math.round(rx * ry / 1700); i++) { const a = R() * 6.283, d = Math.sqrt(R()); const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d; if (!free(x, y, 16) || x < 340 || x > 1950 || y < 100 || y > 1270) continue; placed.push({ t: R() < 0.6 ? 'o' : 'h', x, y, sc: 0.7 + R() * 0.7, z: y }); }
  placed.sort((a, b) => a.z - b.z);
  const hues = ['#1c4630', '#1f4f35', '#18402b', '#245a3c'];
  const oak = (x, y, sc) => `<g transform="translate(${x} ${y}) scale(${sc})"><ellipse cx="2" cy="2" rx="11" ry="4" fill="#000" opacity=".25"/><rect x="-1.500" y="-6" width="3" height="8" fill="#3b2a1b"/><circle cx="0" cy="-14" r="11" fill="#3f7a3c"/><circle cx="-4" cy="-17" r="7" fill="#5a9a4c" opacity=".8"/></g>`; const hill = (x, y, sc) => `<g transform="translate(${x} ${y}) scale(${sc})"><path d="M-34 0C-24 -22 -8 -26 2 -22S28 -18 36 0z" fill="#8b8a45"/><path d="M-34 0C-24 -22 -8 -26 2 -22C-8 -14 -18 -6 -22 0z" fill="#b0ae60" opacity=".7"/></g>`;
  for (const p of placed) s += p.t === 'o' ? oak(p.x, p.y, p.sc) : p.t === 'h' ? hill(p.x, p.y, p.sc) : p.t === 'm' ? mount(p.x, p.y, p.sc, p.snow) : pine(p.x, p.y, p.sc, hues[Math.floor(R() * hues.length)]);
  return s;
}

function town(name, L, R, big) {
  const x = L.x, y = L.y + 90; let s = '';
  const house = (dx, dy, w, h, c) => `<g transform="translate(${x + dx} ${y + dy})"><rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" fill="${c}"/><path d="M${-w / 2 - 3} ${-h}L0 ${-h - w * 0.55}L${w / 2 + 3} ${-h}z" fill="#7b3d2e"/><path d="M0 ${-h - w * 0.55}L${w / 2 + 3} ${-h}H0z" fill="#000" opacity=".22"/><rect x="${-w * 0.12}" y="${-h * 0.5}" width="${w * 0.24}" height="${h * 0.5}" fill="#2b1d14"/></g>`;
  const tower = (dx, dy, w, h) => `<g transform="translate(${x + dx} ${y + dy})"><rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" fill="#9a8f7a"/><rect x="0" y="${-h}" width="${w / 2}" height="${h}" fill="#000" opacity=".2"/><path d="M${-w / 2 - 3} ${-h}L0 ${-h - w * 1.1}L${w / 2 + 3} ${-h}z" fill="#6b3a35"/><rect x="${-w * 0.12}" y="${-h * 0.7}" width="${w * 0.24}" height="${w * 0.4}" fill="#1b1410"/></g>`;
  const wall = (w, h) => `<path d="M${x - w} ${y}h${2 * w}v${-h}h${-10}v5h${-10}v-5h${-10}v5h${-10}v-5h${-w * 2 + 50}v-5z" fill="#8c826e" opacity=".0"/>`;
  const sets = { big: [[-70, 0, 26, 22, '#c9bda5'], [-38, 8, 22, 18, '#b9ad94'], [34, 6, 28, 24, '#c9bda5'], [66, -2, 22, 18, '#b0a58d'], [0, 14, 30, 20, '#d1c6ae']], mid: [[-44, 4, 24, 20, '#c9bda5'], [-8, 10, 22, 17, '#b9ad94'], [30, 6, 26, 21, '#c9bda5'], [58, 0, 20, 16, '#b0a58d']], small: [[-30, 6, 22, 18, '#c9bda5'], [4, 10, 20, 16, '#b9ad94'], [34, 4, 22, 18, '#c9bda5']] };
  const k = { Novigrad: 'big', Oxenfurt: 'big', Wyzima: 'big', Tretogor: 'big', 'Kaer Morhen': 'mid', 'Ard Carraigh': 'mid', Vengerberg: 'big', Maribor: 'mid', Cintra: 'mid', Rivia: 'small', Mahakam: 'mid', Shaerrawedd: 'small', 'Dol Blathanna': 'mid', Ellander: 'small', Brokilon: 'small', Jaruga: 'small', 'Duén Canell': 'mid' }[name] || 'small';
  s += `<ellipse cx="${x}" cy="${y + 6}" rx="${k === 'big' ? 100 : 76}" ry="20" fill="#000" opacity=".28"/>`;
  for (const [dx, dy, w, h, c] of sets[k]) s += house(dx, dy, w, h, c);
  if (k !== 'small') s += tower(k === 'big' ? 0 : -8, -4, 16, 46);
  if (name === 'Kaer Morhen' || name === 'Ard Carraigh' || name === 'Tretogor') s += tower(-60, -6, 14, 40) + tower(64, -4, 14, 38);
  return s;
}

function lootSlots(L, state) {
  /* four discs above banner, with hero tokens occupying slots */
  const gap = 56, r = 21, y = L.y - 6; let s = '';
  s += `<rect x="${L.x - gap * 2 + 6}" y="${y - r - 10}" width="${gap * 4 - 12}" height="${r * 2 + 20}" rx="${r + 10}" fill="#0b0f15" opacity=".78" stroke="#caa860" stroke-opacity=".7" stroke-width="2.500"/>`;
  for (let i = 0; i < 4; i++) {
    const cx = L.x + (i - 1.5) * gap; s += `<g transform="translate(${cx} ${y})">`;
    if (!L.lead) s += `<circle r="${r}" fill="none" stroke="#9aa5b3" stroke-opacity=".55" stroke-width="3" stroke-dasharray="3 5"/>`;
    else if (L.lead === 'any') s += leadDisc('rbp', r);
    else if (L.lead === 'r+p') s += `<g transform="translate(-9 0)">${leadDisc('p', r * 0.68)}</g><g transform="translate(9 0)">${leadDisc('r', r * 0.68)}</g>`;
    else s += leadDisc(L.lead, r);
    s += '</g>';
  }
  return s;
}

function banner(name, L) {
  const w = Math.max(160, name.length * 17 + 78), h = 40, x = L.x - w / 2, y = L.y + 22, col = REG[L.reg];
  const sym = { red: 'M0 -9l9 9-9 9-9-9z', gray: 'M0 -9L9 7H-9z', purple: 'M-8 -8H8L0 0 8 8H-8L0 0z', blue: 'M0 -9L9 7H-9z M0 -3L4 4H-4z', yellow: 'M0 9L9 -7H-9z', green: 'M0 9L9 -7H-9z M0 3L4 -4H-4z' }[L.reg];
  return `<g><path d="M${x - 20} ${y + 6}l20 0 0 28 -20 0 10 -14z" fill="${col}" opacity=".75"/><path d="M${x + w + 20} ${y + 6}l-20 0 0 28 20 0 -10 -14z" fill="${col}" opacity=".75"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${col}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="url(#bnShade)"/><rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" rx="3" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.500"/>
  <g transform="translate(${x + 20} ${y + 20})" fill="#0b0f15" opacity=".55"><path d="${sym}"/></g><g transform="translate(${x + w - 20} ${y + 20})" fill="#0b0f15" opacity=".55"><path d="${sym}"/></g>
  <text x="${L.x}" y="${y + 27}" text-anchor="middle" class="locname" fill="#10141b" style="font-size:22px">${name}</text>
  ${L.heal ? `<g transform="translate(${L.x - 14} ${y + 46}) scale(.9)">${I.heart('#e04a55')}</g>` : ''}</g>`;
}


const smooth = (P) => { const n = P.length; let d = `M${P[0][0]} ${P[0][1]}`; for (let i = 0; i < n; i++) { const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n]; d += ` C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`; } return d + 'z'; };
const LAND = smooth([[430,175],[520,118],[640,95],[760,125],[860,82],[980,108],[1100,70],[1220,100],[1340,58],[1470,90],[1590,48],[1720,78],[1850,100],[1935,170],[1962,290],[1932,400],[1968,520],[1938,640],[1976,760],[1948,880],[1974,1000],[1936,1110],[1905,1210],[1810,1272],[1690,1300],[1560,1282],[1450,1312],[1320,1288],[1200,1312],[1070,1284],[950,1306],[830,1288],[720,1312],[600,1284],[520,1308],[440,1272],[372,1215],[412,1158],[352,1108],[300,1060],[338,985],[300,905],[342,835],[290,765],[306,682],[352,600],[322,520],[356,440],[330,360],[372,282],[404,222]]);
const ISLES = [[[120,330],[190,290],[245,330],[215,390],[140,380]],[[1790,1330],[1850,1310],[1900,1340],[1840,1370]]].map(smooth);
function mapSVG(o = {}) {
  const R = rng(7);
  const { heroes = [], reach = [], showRoutes = true } = o;
  let s = `<svg class="map" viewBox="-120 0 2120 1333" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
<defs>
 <radialGradient id="sea" cx="35%" cy="55%" r="90%"><stop offset="0" stop-color="#14465a"/><stop offset=".55" stop-color="#0d2e40"/><stop offset="1" stop-color="#071622"/></radialGradient>
 <linearGradient id="bnShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".30"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
 <filter id="rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="4" seed="9"/><feDisplacementMap in="SourceGraphic" scale="34"/></filter>
 <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="2" result="n"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0"/></filter>
 <filter id="blur40"><feGaussianBlur stdDeviation="46"/></filter><filter id="blur14"><feGaussianBlur stdDeviation="14"/></filter><filter id="blur5"><feGaussianBlur stdDeviation="5"/></filter>
 <pattern id="waves" width="90" height="40" patternUnits="userSpaceOnUse"><path d="M0 22c15-10 30-10 45 0s30 10 45 0" fill="none" stroke="#7fc6d8" stroke-opacity=".09" stroke-width="2"/></pattern>
 <clipPath id="land"><path id="landShape" filter="url(#rough)" d="${LAND}"/></clipPath>
 <linearGradient id="vig" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
</defs>
<rect x="-400" y="-100" width="2600" height="1550" fill="url(#sea)"/><rect x="-400" y="-100" width="2600" height="1550" fill="url(#waves)"/>
<g>
 <path d="${LAND}" filter="url(#rough)" fill="none" stroke="#8fd3df" stroke-opacity=".13" stroke-width="64"/>
 <path d="${LAND}" filter="url(#rough)" fill="none" stroke="#8fd3df" stroke-opacity=".16" stroke-width="30"/>
 <path d="${LAND}" filter="url(#rough)" fill="#6a5a3b"/>
</g>
<g clip-path="url(#land)">
 <rect width="2000" height="1333" fill="#3c4a2d"/>
 <g filter="url(#blur40)" opacity=".95">
  <ellipse cx="1750" cy="200" rx="340" ry="200" fill="#cfd9e0"/><ellipse cx="1500" cy="320" rx="260" ry="130" fill="#7d8a98"/><ellipse cx="1050" cy="230" rx="360" ry="110" fill="#66727f"/><ellipse cx="620" cy="280" rx="180" ry="110" fill="#5a6672"/>
  <ellipse cx="1200" cy="1100" rx="200" ry="160" fill="#6c685f"/><ellipse cx="1900" cy="650" rx="90" ry="260" fill="#7d8a98"/><ellipse cx="1470" cy="780" rx="170" ry="100" fill="#6e7480"/>
  <ellipse cx="760" cy="930" rx="220" ry="170" fill="#1c4a30"/><ellipse cx="1160" cy="570" rx="230" ry="140" fill="#245c3a"/><ellipse cx="1560" cy="1170" rx="220" ry="100" fill="#1f5236"/><ellipse cx="870" cy="1190" rx="170" ry="110" fill="#2e5d3a"/>
  <ellipse cx="560" cy="640" rx="200" ry="200" fill="#6f7a3b"/><ellipse cx="520" cy="1000" rx="170" ry="170" fill="#78793e"/><ellipse cx="950" cy="760" rx="220" ry="120" fill="#7b8140"/><ellipse cx="1780" cy="860" rx="170" ry="120" fill="#4f7a43"/><ellipse cx="1000" cy="1000" rx="160" ry="110" fill="#8d7a43"/><ellipse cx="1640" cy="1000" rx="150" ry="80" fill="#8a6f3d"/>
 </g>
 <g opacity=".5"><rect width="2000" height="1333" filter="url(#grain)"/></g>
 <!-- rivers -->
 <g fill="none" stroke="#5fb4cf" stroke-linecap="round" opacity=".9"><path d="M960 760C930 700 880 690 840 640S790 560 745 540 700 490 672 505" stroke-width="9"/><path d="M1520 420C1480 480 1400 520 1360 600S1300 700 1230 740" stroke-width="7"/><path d="M1200 1020C1150 1000 1100 1040 1040 1010S960 1060 930 1050" stroke-width="7"/><path d="M700 780C650 830 620 870 600 905S560 980 530 1010" stroke-width="7"/><path d="M1610 1000C1600 1080 1580 1120 1540 1160" stroke-width="6"/></g>
 <g fill="#5fb4cf" opacity=".9"><ellipse cx="880" cy="660" rx="70" ry="38"/><ellipse cx="1330" cy="600" rx="46" ry="22"/></g><g fill="none" stroke="#bfe9f2" stroke-opacity=".5" stroke-width="2"><ellipse cx="880" cy="660" rx="70" ry="38"/></g>
 <g>${terrain(R)}</g>
</g>
<path d="${LAND}" filter="url(#rough)" fill="none" stroke="#2b2616" stroke-opacity=".55" stroke-width="5"/>`;
  if (showRoutes) {
    let road = '';
    for (const [a, b, via, cost] of ROUTES) road += `<path d="${routePath(a, b, via || [])}" ${cost ? 'stroke-dasharray="3 14" stroke="#7fd0e6"' : 'stroke-dasharray="14 9" stroke="#e8c56a"'} fill="none" stroke-width="${cost ? 6 : 5.500}" stroke-linecap="round"/>`;
    s += `<g filter="url(#blur5)" opacity=".7">${road.replace(/stroke="#e8c56a"/g, 'stroke="#000"').replace(/stroke="#7fd0e6"/g, 'stroke="#000"')}</g><g>${road}</g>`;
    for (const [pos, n] of [[[270, 690], 2], [[292, 1040], 1]]) { s += `<g transform="translate(${pos[0]} ${pos[1]})"><circle r="21" fill="#0b0f15" opacity=".8"/>${Array.from({ length: n }, (_, i) => `<g transform="translate(${(i - (n - 1) / 2) * 24 - 12} -12) scale(.75)">${I.coin()}</g>`).join('')}</g>`; }
    for (const [n, p] of Object.entries(J)) s += `<circle cx="${p[0]}" cy="${p[1]}" r="9" fill="#e8c56a" stroke="#0b0f15" stroke-width="3"/>`;
  }
  for (const [n, L] of Object.entries(LOC)) s += `<g class="loc${reach.includes(n) ? ' reach' : ''}" data-n="${n}">${town(n, L, R)}${lootSlots(L)}${banner(n, L)}</g>`;
  for (const h of heroes) { const L = LOC[h.at]; const gap = 56; const cx = L.x + (h.slot - 1.5) * gap, cy = L.y - 6; s += `<g transform="translate(${cx} ${cy})">${pawn(h.id, 21, h.active)}</g>`; }
  for (const n of reach) { const L = LOC[n]; s += `<g><ellipse cx="${L.x}" cy="${L.y + 50}" rx="150" ry="78" fill="none" stroke="#ffe08a" stroke-width="5" stroke-dasharray="10 8" opacity=".95"><animate attributeName="stroke-dashoffset" from="0" to="-36" dur="2s" repeatCount="indefinite"/></ellipse><ellipse cx="${L.x}" cy="${L.y + 50}" rx="150" ry="78" fill="#ffe08a" opacity=".10"/></g>`; }
  const ship = (x, y, sc, rot) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${sc})" opacity=".9"><path d="M-34 0C-20 14 20 14 34 0z" fill="#3a2a1c"/><path d="M0 -4V-54" stroke="#2a1d12" stroke-width="3"/><path d="M-2 -52C-26 -44 -28 -14 -2 -8z" fill="#e8dfc7"/><path d="M2 -48C22 -42 24 -18 2 -12z" fill="#d4c9ad"/></g>`;
  s += ship(150, 520, 1.1, -4) + ship(200, 940, 0.9, 5) + ship(110, 740, 0.8, -8) + ship(1010, 1318, .8, 3);
  s += `<g fill="#9fd4e2" opacity=".3" class="seanm"><text x="60" y="430" transform="rotate(-82 60 430)">THE GREAT SEA</text></g>`;
  s += ISLES.map((d) => `<path d="${d}" fill="#4b5a35" stroke="#8fd3df" stroke-opacity=".3" stroke-width="10" paint-order="stroke"/>`).join('');
  s += `<rect x="-300" width="2400" height="1333" fill="url(#vig)"/></svg>`;
  return s;
}

/* hero emblem tokens */
const HERO = { geralt: { name: 'Geralt', col: '#c8404f', ico: 'wolf', dark: '#3a1015' }, triss: { name: 'Triss', col: '#3f93d8', ico: 'flame', dark: '#0f2740' }, dandelion: { name: 'Dandelion', col: '#8a5bd0', ico: 'lute', dark: '#26143f' }, yarpen: { name: 'Yarpen', col: '#d9a93a', ico: 'axe', dark: '#3a2a08' } };
function pawn(id, r = 21, active) {
  const h = HERO[id];
  return `<g>${active ? `<circle r="${r + 9}" fill="${h.col}" opacity=".35"><animate attributeName="r" values="${r + 6};${r + 12};${r + 6}" dur="2.400s" repeatCount="indefinite"/></circle>` : ''}<circle r="${r + 3}" fill="#0b0f15"/><circle r="${r}" fill="${h.dark}" stroke="${h.col}" stroke-width="3.500"/><circle r="${r - 4}" fill="none" stroke="#fff" stroke-opacity=".18"/><g transform="translate(${-r * 0.66} ${-r * 0.66}) scale(${r * 1.32 / 32})" color="${h.col}">${I[h.ico]('#f1ead8')}</g></g>`;
}

/* card scene art: seeded landscapes */
function scene(seed, kind = 'forest', w = 300, h = 170) {
  const R = rng(seed);
  const pal = { forest: ['#1b2a3a', '#2d4a52', '#16301f'], dusk: ['#3a2236', '#a4503c', '#1d1824'], snow: ['#2a3a4c', '#9fb4c4', '#34465a'], night: ['#0a1020', '#27365a', '#101828'], blood: ['#2a0f14', '#7d2a2e', '#150a0c'], sea: ['#12303f', '#3b7a91', '#0b1c27'], gold: ['#35270f', '#c99a3e', '#1a1307'], arcane: ['#140f2e', '#5a3ea8', '#0c0a1c'] }[kind];
  let s = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="sk${seed}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[0]}"/><stop offset="1" stop-color="${pal[1]}"/></linearGradient><radialGradient id="gl${seed}" cx="${30 + R() * 40}%" cy="${25 + R() * 20}%" r="55%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#sk${seed})"/><rect width="${w}" height="${h}" fill="url(#gl${seed})"/>`;
  if (kind === 'night' || kind === 'arcane') for (let i = 0; i < 26; i++) s += `<circle cx="${R() * w}" cy="${R() * h * 0.55}" r="${R() * 1.2 + .3}" fill="#fff" opacity="${.3 + R() * .6}"/>`;
  s += `<circle cx="${w * (0.2 + R() * 0.6)}" cy="${h * (0.2 + R() * 0.2)}" r="${h * 0.09}" fill="${kind === 'dusk' ? '#ffd9a0' : '#e8eef5'}" opacity=".9"/>`;
  for (let L = 0; L < 3; L++) { let d = `M0 ${h}`; const base = h * (0.5 + L * 0.15); let x = 0; while (x <= w + 20) { d += `L${x} ${base - R() * h * (0.28 - L * 0.06) - Math.sin(x / 40 + L) * 6}`; x += 18 + R() * 24; } d += `L${w} ${h}z`; s += `<path d="${d}" fill="${L === 2 ? pal[2] : pal[0]}" opacity="${.45 + L * .25}"/>`; }
  for (let i = 0; i < 16; i++) { const x = R() * w, y = h * (0.72 + R() * 0.28), sc = .6 + R() * 1.1; s += `<g transform="translate(${x} ${y}) scale(${sc})"><path d="M0 -26L8 -8H-8z M0 -18L10 2H-10z" fill="#050a0a" opacity=".88"/></g>`; }
  return s + '</svg>';
}
/* Painted-map crop used as illustration backdrop (lobby, cards, monsters). */
const ART_SPOTS = [[1750, 190], [920, 715], [675, 480], [1205, 1030], [1230, 395], [470, 760], [1775, 735], [415, 440], [750, 880], [1520, 860], [1640, 1150], [1000, 260]];
function mapArt(ux, uy, z = 0.6, extra = '') {
  if (ux === undefined || uy === undefined || typeof ux === 'number' && uy < 0) { const s = ART_SPOTS[Math.abs(ux | 0) % ART_SPOTS.length]; ux = s[0]; uy = s[1]; }
  return `<div style="position:absolute;inset:0;overflow:hidden;${extra}"><img src="${MAP_URL}" alt="" style="position:absolute;left:50%;top:50%;max-width:none;width:${3180 * z}px;height:${2070 * z}px;transform:translate(${-(ux + 120) * 1.5 * z}px,${-uy * 1.5 * z}px)"></div>`;
}

/* ---- map2.js ---- */
/* Overlay layer for the map: rivers, trails, illustrated landmarks, bronze slot plates, ribbon banners, hero medallions. */
const BR = { hi: '#f4d49a', lt: '#d8a468', md: '#a8703a', dk: '#5c3a1c', ink: '#2a190b' };
const mdefs = () => `<defs>
<linearGradient id="bronze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${BR.hi}"/><stop offset=".35" stop-color="${BR.lt}"/><stop offset=".62" stop-color="${BR.md}"/><stop offset="1" stop-color="${BR.dk}"/></linearGradient>
<linearGradient id="bronzeR" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${BR.hi}"/><stop offset=".5" stop-color="${BR.md}"/><stop offset="1" stop-color="${BR.dk}"/></linearGradient>
<linearGradient id="plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1410"/><stop offset="1" stop-color="#0a0806"/></linearGradient>
<linearGradient id="bnShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".45" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
<radialGradient id="gloss" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity=".0"/></radialGradient>
<filter id="blur5"><feGaussianBlur stdDeviation="5"/></filter><filter id="blur2"><feGaussianBlur stdDeviation="2.200"/></filter>
<filter id="emb" x="-5%" y="-20%" width="110%" height="150%"><feOffset dy="1.400" in="SourceAlpha" result="o"/><feComponentTransfer in="o" result="w"><feFuncA type="linear" slope=".7"/></feComponentTransfer><feFlood flood-color="#fff" flood-opacity=".5"/><feComposite in2="o" operator="in" result="hl"/><feMerge><feMergeNode in="hl"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>`;
const shade = (hex, f) => { const c = hex.replace('#', ''); const n = [0, 2, 4].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * f)))); return `rgb(${n})`; };
/* ---- primitives ---- */
const iso = (x, y, w, d, h, wall, roof, rh = 0.9, lit = 1) => { const wl = shade(wall, 1.05), wr = shade(wall, 0.66), rl = shade(roof, 1.08), rr = shade(roof, 0.7); const A = [x, y - h - (h ? 0 : 0) - rh * h]; return `<g><polygon points="${x - w},${y} ${x},${y + d} ${x},${y + d - h} ${x - w},${y - h}" fill="${wl}"/><polygon points="${x},${y + d} ${x + w},${y} ${x + w},${y - h} ${x},${y + d - h}" fill="${wr}"/><polygon points="${x - w - 2},${y - h + 1} ${x},${y + d - h + 3} ${x},${y - h - rh * h - d * 0.2}" fill="${rl}"/><polygon points="${x},${y + d - h + 3} ${x + w + 2},${y - h + 1} ${x},${y - h - rh * h - d * 0.2}" fill="${rr}"/><polygon points="${x - w - 2},${y - h + 1} ${x},${y - d - h} ${x + w + 2},${y - h + 1} ${x},${y - h - rh * h - d * 0.2}" fill="${shade(roof, 0.9)}" opacity=".55"/>${lit ? `<rect x="${x - w * 0.65}" y="${y - h * 0.65}" width="${w * 0.25}" height="${h * 0.32}" fill="#ffd27a" opacity=".9"/><rect x="${x + w * 0.35}" y="${y - h * 0.6}" width="${w * 0.22}" height="${h * 0.3}" fill="#ffd27a" opacity=".6"/>` : ''}</g>`; };
const tower = (x, y, r, h, wall, roof, cone = 2.4) => `<g><rect x="${x - r}" y="${y - h}" width="${r * 2}" height="${h}" fill="${shade(wall, 0.72)}"/><rect x="${x - r}" y="${y - h}" width="${r * 1.1}" height="${h}" fill="${shade(wall, 1.1)}"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.45}" fill="${shade(wall, 0.72)}"/><polygon points="${x - r * 1.22},${y - h + 1} ${x},${y - h - r * cone} ${x + r * 1.22},${y - h + 1}" fill="${shade(roof, 0.75)}"/><polygon points="${x - r * 1.22},${y - h + 1} ${x},${y - h - r * cone} ${x + r * 0.1},${y - h + 1}" fill="${shade(roof, 1.12)}"/><rect x="${x - r * 0.18}" y="${y - h * 0.62}" width="${r * 0.36}" height="${r * 0.7}" fill="#ffd27a" opacity=".85"/></g>`;
const dome = (x, y, r, col = '#f1ebdc', cap = '#4aa7b0') => `<g><rect x="${x - r}" y="${y - r * 0.9}" width="${r * 2}" height="${r * 0.9}" fill="${shade(col, 0.82)}"/><rect x="${x - r}" y="${y - r * 0.9}" width="${r}" height="${r * 0.9}" fill="${col}"/><path d="M${x - r * 1.05} ${y - r * 0.9}A${r * 1.05} ${r * 1.1} 0 0 1 ${x + r * 1.05} ${y - r * 0.9}z" fill="${cap}"/><path d="M${x - r * 1.05} ${y - r * 0.9}A${r * 1.05} ${r * 1.1} 0 0 1 ${x} ${y - r * 2}L${x} ${y - r * 0.9}z" fill="#fff" opacity=".28"/><path d="M${x} ${y - r * 2}v${-r * 0.6}" stroke="#d6b25e" stroke-width="2"/><rect x="${x - r * 0.28}" y="${y - r * 0.6}" width="${r * 0.56}" height="${r * 0.6}" rx="${r * 0.28}" fill="#2a3a46"/></g>`;
const wallseg = (x1, y1, x2, y2, h, col = '#a59a84') => `<g><polygon points="${x1},${y1} ${x2},${y2} ${x2},${y2 - h} ${x1},${y1 - h}" fill="${shade(col, 0.85)}"/><polygon points="${x1},${y1 - h} ${x2},${y2 - h} ${x2},${y2 - h - 4} ${x1},${y1 - h - 4}" fill="${shade(col, 1.2)}"/>${Array.from({ length: Math.round(Math.hypot(x2 - x1, y2 - y1) / 11) }, (_, i) => { const t = (i + 0.5) / Math.round(Math.hypot(x2 - x1, y2 - y1) / 11); return `<rect x="${x1 + (x2 - x1) * t - 2.5}" y="${y1 + (y2 - y1) * t - h - 9}" width="5" height="6" fill="${shade(col, 1.0)}"/>`; }).join('')}</g>`;
const pine = (x, y, s = 1, c = '#1d5230') => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="3" cy="2" rx="9" ry="3" fill="#000" opacity=".3"/><polygon points="0,-30 9,-9 -9,-9" fill="${c}"/><polygon points="0,-22 11,0 -11,0" fill="${c}"/><polygon points="0,-30 9,-9 0,-9 0,-22 11,0 0,0" fill="#fff" opacity=".1"/></g>`;
const oak = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="4" cy="3" rx="13" ry="4" fill="#000" opacity=".3"/><rect x="-2" y="-9" width="4" height="10" fill="#4a3220"/><circle cx="0" cy="-17" r="13" fill="#3d7a36"/><circle cx="-5" cy="-21" r="8" fill="#63a24c"/><circle cx="6" cy="-15" r="7" fill="#2f6a30"/></g>`;
const ship = (x, y, s = 1, r = 0, sail = '#ece3cc') => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><ellipse cx="0" cy="8" rx="38" ry="6" fill="#fff" opacity=".18"/><path d="M-34 0C-22 12 22 12 34 0L28 -3H-28z" fill="#4a3322"/><path d="M-34 0L34 0" stroke="#d6b25e" stroke-width="2"/><path d="M0 -3V-56" stroke="#2a1d12" stroke-width="3"/><path d="M-2 -54C-28 -46 -30 -14 -2 -8z" fill="${sail}"/><path d="M3 -50C24 -44 26 -18 3 -11z" fill="${shade(sail, 0.82)}"/><path d="M0 -56l10 3-10 3z" fill="#b8323f"/></g>`;
const tent = (x, y, w, col) => `<g><polygon points="${x - w},${y} ${x},${y - w * 0.9} ${x + w},${y}" fill="${col}"/><polygon points="${x - w * 0.5},${y} ${x},${y - w * 0.9} ${x + w * 0.5},${y}" fill="#fff" opacity=".7"/><polygon points="${x},${y - w * 0.9} ${x + w},${y} ${x},${y}" fill="#000" opacity=".2"/></g>`;
const field = (x, y, w, h, c1, c2) => `<g opacity=".8"><polygon points="${x},${y} ${x + w},${y - h * 0.3} ${x + w + 10},${y + h * 0.5} ${x + 10},${y + h * 0.8}" fill="${c1}"/><path d="M${x + 4} ${y + 6}L${x + w + 6} ${y - h * 0.22}M${x + 7} ${y + 14}L${x + w + 9} ${y + h * 0.1}M${x + 9} ${y + 22}L${x + w + 11} ${y + h * 0.3}" stroke="${c2}" stroke-width="2" opacity=".7"/></g>`;
const WALLS = ['#d8cdb4', '#cbbf9f', '#bfb391', '#dcd2bb'], ROOFS = ['#a84a35', '#8e3a30', '#5d6877', '#9a6a3a', '#6e4a3a'];
const rngTown = (n) => rng(n.length * 977 + n.charCodeAt(0));
function landmark(name, L) {
  const X = L.x, Y = L.y + 150, R = rngTown(name); let s = '';
  const shadow = (rx) => `<ellipse cx="${X}" cy="${Y + 6}" rx="${rx}" ry="${rx * 0.2}" fill="#000" opacity=".34"/>`;
  const H = (dx, dy, w = 15, d = 8, h = 15, wall, roof) => iso(X + dx, Y + dy, w, d, h, wall || WALLS[(R() * 4) | 0], roof || ROOFS[(R() * 5) | 0], 0.9, R() < .6);
  const city = (n, spread, rows = 2) => { let a = []; for (let i = 0; i < n; i++) { const r = i % rows; a.push([(i / (n - 1) - 0.5) * spread * 2 + (R() - 0.5) * 10, r * 13 - 6 + (R() - 0.5) * 6]); } return a.sort((a, b) => a[1] - b[1]).map(([dx, dy]) => H(dx, dy, 13 + R() * 6, 7, 12 + R() * 8)).join(''); };
  switch (name) {
    case 'Novigrad': s += shadow(120) + field(X - 150, Y + 2, 60, 30, '#9d8c4a', '#6c5f2d') + `<path d="M${X + 62} ${Y + 10}l60 22" stroke="#6a4a2a" stroke-width="7"/><path d="M${X + 62} ${Y + 16}l60 22" stroke="#8b6b42" stroke-width="3"/>` + city(7, 78, 2) + tower(X - 38, Y - 14, 8, 34, '#cfc3a8', '#8e3a30') + tower(X + 44, Y - 12, 9, 40, '#cfc3a8', '#5d6877', 2.2) + H(0, -22, 22, 10, 22, '#e3d9c1', '#a84a35') + ship(X + 100, Y + 40, 0.5, -4) + ship(X + 70, Y + 52, 0.42, 4, '#d9cfae'); break;
    case 'Oxenfurt': s += shadow(100) + field(X - 120, Y + 4, 50, 26, '#a89a52', '#7a6c34') + city(6, 62, 2) + tower(X, Y - 18, 9, 64, '#d6cdb6', '#7c3a2e', 2.8) + `<circle cx="${X}" cy="${Y - 60}" r="5" fill="#f1e8c8" stroke="#3a2a1a"/>` + H(-48, -10, 16, 9, 18, '#e3d9c1', '#5d6877') + H(50, -8, 16, 9, 16, '#e3d9c1', '#5d6877'); break;
    case 'Wyzima': s += shadow(116) + field(X + 50, Y + 8, 60, 28, '#a89a52', '#7a6c34') + city(8, 80, 2) + iso(X, Y - 20, 30, 14, 30, '#cfc3a8', '#7c3a2e', .5, 0) + tower(X - 38, Y - 18, 9, 52, '#cfc3a8', '#2f6a78') + tower(X + 38, Y - 18, 9, 52, '#cfc3a8', '#2f6a78') + tower(X, Y - 36, 10, 64, '#d6cdb6', '#a84a35', 2.6) + `<path d="M${X} ${Y - 108}v-14" stroke="#2a1d12" stroke-width="2"/><path d="M${X} ${Y - 122}l16 4-16 4z" fill="#b8323f"/>`; break;
    case 'Tretogor': s += shadow(128) + city(9, 90, 3) + iso(X, Y - 16, 36, 16, 26, '#e0d6bd', '#b08a3a', .35, 0) + tower(X - 46, Y - 14, 10, 54, '#d6cdb6', '#c9a24a', 3) + tower(X + 46, Y - 14, 10, 54, '#d6cdb6', '#c9a24a', 3) + tower(X, Y - 30, 12, 76, '#e0d6bd', '#c9a24a', 3) + `<path d="M${X} ${Y - 126}v-16" stroke="#2a1d12" stroke-width="2"/><path d="M${X} ${Y - 142}l15 4-15 4z" fill="#b8323f"/>`; break;
    case 'Kaer Morhen': s += shadow(110) + `<polygon points="${X - 100},${Y + 10} ${X - 50},${Y - 36} ${X + 20},${Y - 28} ${X + 100},${Y + 10}" fill="#6a717b"/><polygon points="${X - 50},${Y - 36} ${X + 20},${Y - 28} ${X + 100},${Y + 10} ${X + 30},${Y + 6}" fill="#4a515b"/>` + wallseg(X - 70, Y - 4, X + 66, Y - 4, 24, '#a9a59c') + iso(X, Y - 24, 28, 14, 30, '#b9b5ab', '#e8f0f5', .8, 0) + tower(X - 70, Y - 4, 10, 54, '#a9a59c', '#e8f0f5', 2) + tower(X + 66, Y - 4, 10, 48, '#a9a59c', '#e8f0f5', 2) + tower(X - 22, Y - 20, 9, 66, '#b9b5ab', '#e8f0f5', 2.4) + pine(X + 94, Y + 12, 1.2, '#1d4a34') + pine(X - 96, Y + 12, 1.1, '#1d4a34'); break;
    case 'Ard Carraigh': s += shadow(110) + wallseg(X - 80, Y - 6, X + 80, Y - 6, 22, '#9fa4ad') + iso(X, Y - 20, 30, 15, 30, '#aeb3bb', '#5a6a82', .9, 0) + tower(X - 80, Y - 6, 11, 50, '#9fa4ad', '#4a5a74') + tower(X + 80, Y - 6, 11, 50, '#9fa4ad', '#4a5a74') + tower(X - 30, Y - 18, 9, 62, '#aeb3bb', '#4a5a74') + tower(X + 30, Y - 18, 9, 62, '#aeb3bb', '#4a5a74') + `<path d="M${X} ${Y - 54}v-14" stroke="#2a1d12" stroke-width="2"/><path d="M${X} ${Y - 68}l14 4-14 4z" fill="#3f93d8"/>`; break;
    case 'Shaerrawedd': s += shadow(100) + [-72, -40, -8, 24, 56].map((d, i) => `<g><rect x="${X + d - 5}" y="${Y - 36 + (i % 2) * 8}" width="10" height="${40 - (i % 2) * 8}" fill="#cfc9bb"/><rect x="${X + d - 5}" y="${Y - 36 + (i % 2) * 8}" width="5" height="${40 - (i % 2) * 8}" fill="#e7e2d4"/><rect x="${X + d - 7}" y="${Y - 40 + (i % 2) * 8}" width="14" height="5" fill="#e7e2d4"/></g>`).join('') + `<path d="M${X - 40} ${Y - 28}q16 -22 32 0M${X - 8} ${Y - 28}q16 -22 32 0" stroke="#cfc9bb" stroke-width="6" fill="none"/>` + `<ellipse cx="${X + 24}" cy="${Y + 10}" rx="12" ry="4" fill="#cfc9bb"/>` + H(-80, 8, 12, 6, 10) + H(78, 8, 12, 6, 10); break;
    case 'Ellander': s += shadow(86) + city(4, 40, 2) + `<g><rect x="${X - 4}" y="${Y - 44}" width="8" height="40" fill="#d8d2c2"/><circle cx="${X}" cy="${Y - 50}" r="7" fill="#d8d2c2"/><path d="M${X - 14} ${Y - 40}q14 -14 28 0" stroke="#d8d2c2" stroke-width="4" fill="none"/></g>` + oak(X - 78, Y + 6, 0.9) + oak(X + 78, Y + 8, 0.8); break;
    case 'Dol Blathanna': s += shadow(110) + dome(X - 56, Y, 15) + dome(X, Y - 8, 20, '#f6f1e2', '#3d9aa8') + dome(X + 56, Y, 15) + `<path d="M${X - 90} ${Y + 6}q20 -34 40 0M${X + 50} ${Y + 6}q20 -34 40 0" stroke="#e7e2d4" stroke-width="5" fill="none"/>` + oak(X - 100, Y + 8, 0.9) + oak(X + 100, Y + 8, 0.9) + `<path d="M${X + 24} ${Y - 40}c6 14 -6 28 0 52" stroke="#9fd8ea" stroke-width="5" fill="none" opacity=".9"/>`; break;
    case 'Vengerberg': s += shadow(120) + wallseg(X - 82, Y - 2, X + 82, Y - 2, 22, '#aab2b8') + city(7, 64, 2) + tower(X - 64, Y - 12, 12, 58, '#aab2b8', '#2f7f86', 2.8) + tower(X, Y - 26, 14, 76, '#b8c0c6', '#2f7f86', 2.8) + tower(X + 64, Y - 12, 12, 58, '#aab2b8', '#2f7f86', 2.8) + `<path d="M${X} ${Y - 118}v-12" stroke="#2a1d12" stroke-width="2"/><path d="M${X} ${Y - 130}l14 4-14 4z" fill="#d6b25e"/>`; break;
    case 'Rivia': s += shadow(100) + field(X - 120, Y, 56, 28, '#b09a45', '#7c6a2c') + city(5, 52, 2) + tent(X - 36, Y + 20, 14, '#b8323f') + tent(X - 8, Y + 24, 13, '#3f93d8') + tent(X + 22, Y + 20, 14, '#d6b25e') + `<g><ellipse cx="${X + 78}" cy="${Y + 6}" rx="16" ry="9" fill="#c9a24a"/><ellipse cx="${X + 78}" cy="${Y - 2}" rx="12" ry="7" fill="#e0bf63"/></g>`; break;
    case 'Mahakam': s += shadow(106) + `<polygon points="${X - 90},${Y + 6} ${X - 30},${Y - 60} ${X + 10},${Y - 36} ${X + 70},${Y - 70} ${X + 100},${Y + 6}" fill="#5f5a54"/><polygon points="${X - 30},${Y - 60} ${X + 10},${Y - 36} ${X + 20},${Y + 6} ${X - 30},${Y + 6}" fill="#7a746b"/><path d="M${X - 30} ${Y + 6}v-28a22 22 0 0 1 44 0v28z" fill="#17120e"/><path d="M${X - 30} ${Y - 22}a22 22 0 0 1 44 0" stroke="#d8a468" stroke-width="4" fill="none"/>` + H(46, 4, 14, 7, 13, '#bfb391', '#6e4a3a') + `<rect x="${X + 76}" y="${Y - 42}" width="8" height="30" fill="#6a625a"/><circle cx="${X + 80}" cy="${Y - 50}" r="6" fill="#bbb" opacity=".5"/><circle cx="${X + 84}" cy="${Y - 62}" r="8" fill="#bbb" opacity=".35"/><rect x="${X - 66}" y="${Y - 6}" width="18" height="10" fill="#5a4a38"/><circle cx="${X - 62}" cy="${Y + 5}" r="3" fill="#222"/><circle cx="${X - 52}" cy="${Y + 5}" r="3" fill="#222"/>`; break;
    case 'Duén Canell': s += shadow(100) + `<g transform="translate(${X} ${Y + 8}) scale(2.6)">${oak(0, 0, 1)}</g>` + H(-70, 6, 11, 6, 10, '#bfb391', '#6e4a3a') + H(72, 8, 11, 6, 10, '#bfb391', '#6e4a3a') + pine(X - 96, Y + 10, 1.1) + pine(X + 98, Y + 12, 1.1); break;
    case 'Brokilon': s += shadow(90) + `<g transform="translate(${X} ${Y + 10}) scale(2.9)">${oak(0, 0, 1)}</g>` + [[-70, 4], [-52, 12], [60, 6], [78, 12], [-30, 14], [34, 16]].map(([dx, dy], i) => pine(X + dx, Y + dy, 1 + (i % 3) * 0.12, '#17432a')).join('') + [[-20, -40], [14, -70], [32, -30], [-40, -20]].map(([dx, dy]) => `<circle cx="${X + dx}" cy="${Y + dy}" r="3" fill="#b8ff9a" opacity=".9"/><circle cx="${X + dx}" cy="${Y + dy}" r="9" fill="#b8ff9a" opacity=".25"/>`).join(''); break;
    case 'Cintra': s += shadow(110) + city(6, 58, 2) + iso(X + 6, Y - 22, 28, 13, 30, '#dcd2bb', '#b8323f', .6, 0) + tower(X - 40, Y - 16, 10, 56, '#d6cdb6', '#b8323f', 2.6) + tower(X + 50, Y - 14, 9, 48, '#d6cdb6', '#b8323f', 2.6) + ship(X - 98, Y + 34, 0.5, 4) + ship(X + 102, Y + 40, 0.45, -5, '#d9cfae'); break;
    case 'Jaruga': s += shadow(90) + H(-48, 4, 14, 7, 13) + H(46, 6, 14, 7, 14) + `<g><rect x="${X - 18}" y="${Y - 30}" width="34" height="32" fill="#c9bda5"/><rect x="${X}" y="${Y - 30}" width="16" height="32" fill="#000" opacity=".2"/><polygon points="${X - 22},${Y - 30} ${X},${Y - 52} ${X + 20},${Y - 30}" fill="#8e3a30"/><circle cx="${X + 26}" cy="${Y - 8}" r="17" fill="none" stroke="#6e4a2a" stroke-width="4"/><path d="M${X + 26} ${Y - 25}v34M${X + 9} ${Y - 8}h34M${X + 14} ${Y - 20}l24 24M${X + 38} ${Y - 20}l-24 24" stroke="#6e4a2a" stroke-width="3"/></g>`; break;
    case 'Maribor': s += shadow(104) + wallseg(X - 72, Y - 2, X + 72, Y - 2, 18, '#c9c1ae') + city(6, 54, 2) + dome(X - 38, Y - 4, 14, '#efe6d0', '#b8323f') + dome(X + 10, Y - 12, 17, '#f4ecd8', '#b8323f') + tower(X + 58, Y - 6, 9, 46, '#d6cdb6', '#b8323f', 2.4); break;
  }
  return `<g class="lm" transform="translate(${X} ${Y}) scale(1.14) translate(${-X} ${-Y})">${s}</g>`;
}
/* ---- slot plates ---- */
function bezel(r, inner) { return `<g><circle r="${r + 6}" fill="#0b0705" opacity=".6" transform="translate(0 2.500)"/><circle r="${r + 5}" fill="url(#bronze)"/><circle r="${r + 5}" fill="none" stroke="${BR.ink}" stroke-opacity=".7" stroke-width="1.500"/><circle r="${r + 2.500}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1"/><circle r="${r}" fill="#0b0705"/>${inner}<circle r="${r}" fill="url(#gloss)" opacity=".5"/></g>`; }
function slots(L, tokens = []) {
  const gap = 58, r = 19, y = L.y - 6; let s = `<g><rect x="${L.x - gap * 2 + 4}" y="${y - r - 14}" width="${gap * 4 - 8}" height="${r * 2 + 28}" rx="${r + 14}" fill="#000" opacity=".5" transform="translate(0 5)" filter="url(#blur5)"/><rect x="${L.x - gap * 2 + 4}" y="${y - r - 14}" width="${gap * 4 - 8}" height="${r * 2 + 28}" rx="${r + 14}" fill="url(#bronze)"/><rect x="${L.x - gap * 2 + 9}" y="${y - r - 9}" width="${gap * 4 - 18}" height="${r * 2 + 18}" rx="${r + 9}" fill="url(#plate)"/><rect x="${L.x - gap * 2 + 9}" y="${y - r - 9}" width="${gap * 4 - 18}" height="${r * 2 + 18}" rx="${r + 9}" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="2"/>`;
  for (let i = 0; i < 4; i++) {
    const cx = L.x + (i - 1.5) * gap; let inner;
    if (!L.lead) inner = `<circle r="${r - 1}" fill="#1c1812"/><circle r="${r - 5}" fill="none" stroke="#9a917c" stroke-opacity=".45" stroke-width="2" stroke-dasharray="3 6"/>`;
    else if (L.lead === 'any') inner = leadDisc('rbp', r - 1);
    else if (L.lead === 'r+p') inner = `<g transform="translate(-8 0)">${leadDisc('p', r * 0.64)}</g><g transform="translate(8 0)">${leadDisc('r', r * 0.64)}</g>`;
    else inner = leadDisc(L.lead, r - 1);
    s += `<g transform="translate(${cx} ${y})">${bezel(r, inner)}</g>`;
  }
  return s + '</g>';
}
function ribbon(name, L) {
  const w = Math.max(158, name.length * 16 + 70), h = 38, x = L.x - w / 2, y = L.y + 30, col = REG[L.reg], dk = shade(col, 0.62), lt = shade(col, 1.22);
  const sym = { red: 'M0 -8l8 8-8 8-8-8z', gray: 'M0 -8L8 7H-8z', purple: 'M-7 -7H7L0 0 7 7H-7L0 0z', blue: 'M0 -8L8 7H-8z M0 -3L3.500 4H-3.500z', yellow: 'M0 8L8 -7H-8z', green: 'M0 8L8 -7H-8z M0 3L3.500 -4H-3.500z' }[L.reg];
  return `<g><g transform="translate(0 3)" opacity=".5" filter="url(#blur2)"><rect x="${x - 14}" y="${y + 4}" width="${w + 28}" height="${h}" fill="#000"/></g>
  <path d="M${x - 24} ${y + 6}h30v${h}h-30l10 -${h / 2}z" fill="${dk}"/><path d="M${x + w + 24} ${y + 6}h-30v${h}h30l-10 -${h / 2}z" fill="${dk}"/>
  <path d="M${x + 6} ${y + h + 6}l-10 0 10 -6z" fill="#000" opacity=".5"/><path d="M${x + w - 6} ${y + h + 6}l10 0 -10 -6z" fill="#000" opacity=".5"/>
  <rect x="${x - 2}" y="${y}" width="${w + 4}" height="${h}" rx="3" fill="${col}"/><rect x="${x - 2}" y="${y}" width="${w + 4}" height="${h}" rx="3" fill="url(#bnShade)"/>
  <rect x="${x + 2}" y="${y + 3}" width="${w - 4}" height="${h - 6}" rx="2" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.500"/><rect x="${x - 2}" y="${y}" width="${w + 4}" height="${h}" rx="3" fill="none" stroke="${BR.ink}" stroke-opacity=".55" stroke-width="1.500"/>
  <g transform="translate(${x + 20} ${y + h / 2})" fill="${BR.ink}" opacity=".6"><path d="${sym}"/></g><g transform="translate(${x + w - 20} ${y + h / 2})" fill="${BR.ink}" opacity=".6"><path d="${sym}"/></g>
  <text x="${L.x}" y="${y + 26}" text-anchor="middle" class="locname" style="font-size:21px" fill="#150f0a" filter="url(#emb)">${name}</text>
  ${L.heal ? `<g transform="translate(${L.x} ${y + h + 18})"><circle r="15" fill="#0b0705" opacity=".6"/><g transform="translate(-12 -12) scale(.75)">${I.heart('#f05866')}</g><circle r="15" fill="none" stroke="url(#bronze)" stroke-width="3"/></g>` : ''}</g>`;
}
const RIVERS = [['M1520 400C1470 470 1400 520 1360 600S1320 690 1240 735S1130 800 1070 850S1010 905 980 940', 11], ['M960 770C930 700 880 690 840 640S790 560 745 540S700 490 672 505', 9], ['M1200 1020C1150 1000 1100 1040 1040 1010S960 1060 930 1050', 7], ['M705 800C650 840 625 880 600 905S560 980 520 1020', 8], ['M1620 1010C1612 1080 1590 1120 1550 1170S1540 1260 1520 1300', 8], ['M1000 330C960 390 900 400 880 470S880 560 880 640', 7]];

function pois() {
  const g = (x, y, s, inner) => `<g transform="translate(${x} ${y}) scale(${s})">${inner}</g>`;
  const glow = (r, c) => `<circle r="${r}" fill="${c}" opacity=".35" filter="url(#blur5)"/>`;
  let s = '';
  s += g(338, 1008, 1.1, `<ellipse cx="4" cy="4" rx="20" ry="6" fill="#000" opacity=".35"/><path d="M-9 0L-6 -56H6L9 0z" fill="#e9e1cd"/><path d="M-8 -14H8M-7 -28H7M-6 -42H6" stroke="#b8323f" stroke-width="7"/><rect x="-8" y="-66" width="16" height="10" fill="#2a2a30"/><polygon points="-10,-66 0,-78 10,-66" fill="#8e3a30"/><circle cy="-61" r="3.500" fill="#ffe08a"/>${glow(30, '#ffe08a').replace('<circle', '<circle cy="-61"')}<path d="M0 -61L120 -90V-32z" fill="#ffe9a8" opacity=".12"/>`);
  s += g(612, 330, 1, `<ellipse cx="4" cy="4" rx="26" ry="7" fill="#000" opacity=".35"/><path d="M-16 0V-34l8 -10 6 6 6 -14 8 12 6 -4V0z" fill="#8c8678"/><path d="M-16 0V-34l8 -10v44z" fill="#a8a291"/><rect x="-6" y="-24" width="7" height="12" fill="#1a1612"/><path d="M-28 0l10 -10 8 10z" fill="#6f6a5d"/>`);
  s += g(1340, 330, 1, `<ellipse cx="0" cy="14" rx="62" ry="16" fill="#000" opacity=".28"/>` + [0, 1, 2, 3, 4, 5].map((i) => { const a = i / 6 * 6.283; const x = Math.cos(a) * 46, y = Math.sin(a) * 11; return `<g transform="translate(${x} ${y + 8})"><path d="M-6 6l2 -26 6 -3 4 4 1 25z" fill="#9a9484"/><path d="M-6 6l2 -26 3 -1 -1 27z" fill="#b9b3a2"/></g>`; }).join('') + `<circle cy="10" r="4" fill="#9fe0ff" opacity=".6"/>${glow(22, '#9fe0ff').replace('<circle', '<circle cy="10"')}`);
  s += g(1812, 1075, 1, `<ellipse cx="0" cy="12" rx="70" ry="14" fill="#000" opacity=".28"/>` + [-40, -22, -4, 14, 32].map((x, i) => `<path d="M${x} 6C${x - 14} -28 ${x + 12} -34 ${x + 6} 6" fill="none" stroke="#e6dfc9" stroke-width="5" stroke-linecap="round" opacity=".95" transform="translate(0 ${i % 2 * 2})"/>`).join('') + `<path d="M-56 4h104" stroke="#cfc7ae" stroke-width="5" stroke-linecap="round"/><g transform="translate(-72 -2)"><path d="M0 8C-4 -8 20 -12 30 -2l14 4v8L26 14C12 18 4 16 0 8z" fill="#efe8d2"/><circle cx="14" cy="0" r="4" fill="#15110b"/></g>`);
  s += g(1040, 1252, 1, `<ellipse cx="0" cy="10" rx="50" ry="10" fill="#000" opacity=".3"/><g transform="translate(-26 4)">${tent(0, 0, 18, '#b8323f')}</g><g transform="translate(24 6)">${tent(0, 0, 16, '#3f7fb0')}</g>${glow(26, '#ff9a3c').replace('<circle', '<circle cy="2"')}<path d="M-5 6l5 -16 5 16z" fill="#ff8a2c"/><path d="M-2 6l2 -9 2 9z" fill="#ffe08a"/>`);
  s += g(1508, 1322, 1.1, `<ellipse cx="2" cy="8" rx="50" ry="8" fill="#fff" opacity=".16"/><path d="M-36 -2C-22 12 22 12 34 -4L20 -10 8 -2-14 -10z" fill="#3a2a1c"/><path d="M-10 -8L-14 -58M10 -4L18 -44" stroke="#2a1d12" stroke-width="3"/><path d="M-14 -58l-16 14 14 4z" fill="#d9cfae" opacity=".8"/>`);
  s += g(1562, 740, 1, `<ellipse cx="3" cy="4" rx="14" ry="4" fill="#000" opacity=".35"/><path d="M-6 0L-4 -64L0 -72L4 -64L6 0z" fill="#8f98a3"/><path d="M-6 0L-4 -64L0 -72V0z" fill="#b8c2cc"/><path d="M0 -30v-12M-3 -36h6" stroke="#9fe0ff" stroke-width="2" opacity=".9"/>${glow(14, '#9fe0ff').replace('<circle', '<circle cy="-36"')}`);
  s += g(566, 770, 1, `<ellipse cx="4" cy="3" rx="22" ry="6" fill="#000" opacity=".3"/><path d="M-12 0L-8 -34H8L12 0z" fill="#d9cdb0"/><path d="M0 -34l-22 -12 4 -6 18 10 18 -10 4 6z" fill="#7a5a3a" opacity="0"/><g transform="translate(0 -36)"><path d="M0 0L-26 -14M0 0L26 14M0 0L14 -26M0 0L-14 26" stroke="#8a6a46" stroke-width="3.500"/><path d="M0 0L-26 -14L-30 -8z M0 0L26 14L30 8z M0 0L14 -26L8 -30z M0 0L-14 26L-8 30z" fill="#efe6cf" opacity=".9"/></g>`);
  return s;
}
/* route courses (map units = board image pixels): endpoints sit just inside a plate or ribbon edge */
const RT = [
  ['Novigrad', 'Oxenfurt', [[520, 514], [552, 520], [570, 538], [556, 556], [572, 576]]],
  ['Oxenfurt', 'Wyzima', [[780, 590], [805, 604], [798, 628], [760, 644], [736, 674], [737, 722], [768, 768], [794, 800], [818, 826], [856, 822]]],
  ['Oxenfurt', 'J1', [[782, 560], [816, 570], [852, 588], [905, 582], [985, 574], [1062, 584], [1115, 605]]],
  ['Tretogor', 'J1', [[995, 470], [1022, 486], [1030, 530], [1074, 556], [1104, 578], [1115, 605]]],
  ['Ellander', 'J1', [[1115, 605], [1135, 650], [1150, 700], [1150, 752], [1132, 790], [1130, 810]]],
  ['Tretogor', 'Ard Carraigh', [[935, 440], [962, 420], [1012, 404], [1062, 378], [1112, 342], [1160, 306], [1225, 284], [1300, 280], [1370, 294], [1412, 318], [1442, 348], [1462, 405], [1492, 432], [1506, 492], [1532, 512], [1560, 530]]],
  ['Ard Carraigh', 'Kaer Morhen', [[1726, 560], [1765, 548], [1768, 515], [1736, 490], [1725, 445], [1742, 400], [1772, 352]]],
  ['Ard Carraigh', 'Shaerrawedd', [[1336, 474], [1372, 462], [1395, 478], [1406, 512], [1432, 556], [1470, 576], [1514, 566]]],
  ['Shaerrawedd', 'X', [[1336, 498], [1356, 516], [1357, 556], [1380, 590], [1405, 610], [1416, 662], [1426, 706], [1430, 740]]],
  ['Vengerberg', 'X', [[1430, 740], [1422, 800], [1410, 860], [1396, 904], [1394, 938], [1414, 950]]],
  ['Ellander', 'X', [[1340, 806], [1364, 794], [1374, 768], [1398, 746], [1430, 740]]],
  ['Dol Blathanna', 'X', [[1430, 740], [1470, 716], [1540, 702], [1600, 712], [1630, 758], [1670, 808]]],
  ['Vengerberg', 'Rivia', [[1626, 950], [1680, 978], [1740, 1010], [1775, 1052], [1778, 1095], [1752, 1142], [1712, 1185], [1660, 1212], [1625, 1196], [1612, 1152], [1602, 1134]]],
  ['Rivia', 'Mahakam', [[1310, 1135], [1340, 1150], [1370, 1140], [1396, 1130]]],
  ['Mahakam', 'J2', [[1115, 935], [1104, 976], [1088, 1030], [1082, 1080], [1100, 1124]]],
  ['Wyzima', 'J2', [[1066, 830], [1094, 856], [1108, 896], [1115, 935]]],
  ['Maribor', 'J2', [[1115, 935], [1084, 946], [1050, 972], [1036, 1012], [1038, 1060], [1046, 1090]]],
  ['Wyzima', 'Brokilon', [[858, 878], [828, 882], [818, 900], [836, 916]]],
  ['Brokilon', 'Duén Canell', [[576, 840], [610, 852], [628, 874], [624, 905], [616, 922], [646, 935]]],
  ['Cintra', 'Jaruga', [[566, 1130], [590, 1150], [602, 1172], [606, 1192]]],
  ['Jaruga', 'Maribor', [[816, 1192], [848, 1182], [846, 1156], [812, 1140], [806, 1118], [836, 1090]]],
  ['Novigrad', 'Duén Canell', [[310, 514], [265, 532], [225, 532], [195, 552], [172, 600], [165, 670], [195, 706], [232, 740], [278, 760], [296, 800], [312, 832], [366, 838]]],
  ['Duén Canell', 'Cintra', [[370, 858], [330, 872], [292, 890], [280, 925], [284, 1000], [296, 1058], [318, 1100], [354, 1128]]],
];
const COINS = [[184, 574], [166, 630], [290, 1032]]; /* Novigrad-Duén Canell costs 2 gold, Duén Canell-Cintra 1 */
function smoothPath(P) { let d = `M${P[0][0]} ${P[0][1]}`; for (let i = 0; i < P.length - 1; i++) { const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2; const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]; d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`; } return d; }
function mapOverlay(o = {}) {
  const { heroes = [], reach = [], sel, lines = true } = o; const R = rng(3);
  let s = `<svg class="ovl" viewBox="-120 0 2120 1380" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${mdefs()}`;
  if (0) s += RIVERS.map(([d, w]) => `<path d="${d}" fill="none" stroke="#06202e" stroke-opacity=".55" stroke-width="${w + 6}" stroke-linecap="round" filter="url(#blur2)"/><path d="${d}" fill="none" stroke="#2f8ea6" stroke-width="${w + 1}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#7fd0e2" stroke-width="${w * 0.55}" stroke-linecap="round" opacity=".85"/><path d="${d}" fill="none" stroke="#e6fbff" stroke-width="${w * 0.15}" stroke-linecap="round" opacity=".7" stroke-dasharray="22 40"/>`).join('');
  if (lines) {
    let under = '', road = '';
    for (const [, , P] of RT) { const d = smoothPath(P); under += `<path d="${d}" stroke="#000" stroke-opacity=".5" stroke-width="16" fill="none" stroke-linejoin="round" stroke-dasharray="20 6" stroke-dashoffset="2" filter="url(#blur2)"/><path d="${d}" stroke="#170e03" stroke-width="12.5" fill="none" stroke-dasharray="19.5 6.5" stroke-dashoffset="1.75"/>`; road += `<path d="${d}" stroke="#f7c92e" stroke-width="8" fill="none" stroke-dasharray="16 10"/><path d="${d}" stroke="#fff6b8" stroke-opacity=".75" stroke-width="2" fill="none" stroke-dasharray="16 10" transform="translate(-.8 -1.6)"/>`; }
    s += under + road;
    for (const [x, y] of COINS) s += `<g transform="translate(${x - 31} ${y - 31}) scale(.62)">${B4.coin()}</g>`;
  }
  const order = Object.entries(LOC).sort((a, b) => a[1].y - b[1].y);
  for (const [n, L] of order) s += `<g class="loc" data-n="${n}">${slots(L)}${ribbon(n, L)}</g>`;
  const byLoc = {}; for (const h of heroes) (byLoc[h.at] = byLoc[h.at] || []).push(h);
  /* one hero stands centred; more stand side by side (three or four get smaller medallions) */
  for (const [at, hs] of Object.entries(byLoc)) { const L = LOC[at], n = hs.length, gap = n > 2 ? 110 : 112;
    hs.map((h, i) => [h, (i - (n - 1) / 2) * gap, 0]).sort((a, b) => a[2] - b[2]).forEach(([h, dx, dy]) => { s += B4.standee(h.id, L.x + dx, L.y - 34 + dy, h.active, n > 2 ? 31 : 34); }); }
  /* travel targets: the clickable area is the whole place, the town picture above, its lead row and the name plate below */
  for (const n of reach) { const L = LOC[n], hw = Math.max(118, Math.max(158, n.length * 16 + 70) / 2 + 30), on = n === sel, x = L.x - hw, y = L.y - 175, w = hw * 2, h = 255;
    s += `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="64" fill="#ffe08a" opacity="${on ? 0.22 : 0.12}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="64" fill="none" stroke="#ffe9a8" stroke-width="${on ? 7 : 5}" ${on ? '' : 'stroke-dasharray="11 9"'}/></g>`; }
  return s + '</svg>';
}
function pawn2__mapb(id, r = 19, active) { const h = HERO[id]; return `<g>${active ? `<circle r="${r + 14}" fill="${h.col}" opacity=".4" filter="url(#blur5)"/>` : ''}<circle r="${r + 6}" fill="#0b0705" opacity=".6" transform="translate(0 3)"/><circle r="${r + 5}" fill="url(#bronze)"/><circle r="${r + 1}" fill="${h.dark}" stroke="${h.col}" stroke-width="2.500"/><g transform="translate(${-r * .68} ${-r * .68}) scale(${r * 1.36 / 32})">${I[h.ico]('#f4ecd6')}</g><circle r="${r + 1}" fill="url(#gloss)" opacity=".6"/></g>`; }
function mapHTML(o) { return `<div class="mapstack"><img class="terr" src="${MAP_URL}" alt="">${mapOverlay(o)}</div>`; }
function initMap() {}

/* ---- portraits.js ---- */
/* Hero portrait medallions: lit silhouette busts on coloured enamel in a beaded bronze bezel. Original drawings. */
/* Triss: a big curly mane — outline scalloped into curls, auburn light caught on the curls */
const TRISS_HAIR = (() => {
  const P = [[-15, 19], [-19, 13], [-20, 6], [-21, -1], [-20.4, -8], [-18.6, -14.6], [-15, -20.4], [-9.6, -25], [-3, -27.4], [4, -27], [10.6, -24.4], [15.6, -19.6], [19, -13.6], [20.6, -6.4], [21.2, 1], [20.6, 8], [19.4, 14], [16, 19.4]];
  let d = `M${P[0][0]} ${P[0][1]}`;
  for (let i = 1; i < P.length; i++) { const [x0, y0] = P[i - 1], [x1, y1] = P[i], mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - 6, l = Math.hypot(mx, my) || 1; d += `Q${(mx + (mx / l) * 3.4).toFixed(2)} ${(my + 6 + (my / l) * 3.4).toFixed(2)} ${x1} ${y1}`; }
  d += 'L11 16 8 6 0 4-8 6-11 16Z';
  return `<path d="${d}" fill="S"/>`;
})();
const TRISS_CURLS = (() => {
  let s = ''; const C = [[-18, 12, 3.2, 200], [-19.6, 3, 3.4, 190], [-19.6, -6, 3.2, 200], [-17, -14, 3.4, 215], [-12.4, -21, 3.2, 235], [-6, -25.4, 3.4, 255], [1, -26.4, 3.2, 275], [8, -24.6, 3.4, 295], [13.6, -20, 3.2, 315], [17.6, -13, 3.4, 330], [19.4, -5, 3.2, 345], [20, 3, 3.4, 350], [18.6, 11, 3.2, 355], [-14.6, -2, 2.6, 180], [14.6, -2, 2.6, 0], [-13.4, 8, 2.6, 190], [13.6, 8, 2.6, 350]];
  for (const [x, y, r, a] of C) { const a0 = (a - 70) * Math.PI / 180, a1 = (a + 70) * Math.PI / 180; s += `<path d="M${(x + Math.cos(a0) * r).toFixed(2)} ${(y + Math.sin(a0) * r).toFixed(2)}A${r} ${r} 0 0 1 ${(x + Math.cos(a1) * r).toFixed(2)} ${(y + Math.sin(a1) * r).toFixed(2)}" stroke="#ff9a5a" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".8"/>`; }
  return s;
})();
const BUST = {
  // each: { body: path (silhouette, viewBox -32..32, shoulders at the bottom), extra: strokes drawn in silhouette colour, glow: [x,y,colour] }
  geralt: {
    body: 'M-31 34C-30 22-24 15-16 12-21 10-22 5-18 3L-11 6C-10 3-9.6-1-9.4-4-10.6-9-10.8-15-9.2-18.4-7-22.6-3.4-24 0-24S7-22.6 9.2-18.4C10.8-15 10.6-9 9.4-4 9.6-1 10 3 11 6L18 3C22 5 21 10 16 12 24 15 30 22 31 34Z',
    extra: '<path d="M10 9 24-23M14.5 11 29-19" stroke="S" stroke-width="2.4" stroke-linecap="round"/><path d="M19.6-10.6l7.4 3.2M23.6-7.4l7.4 3.2" stroke="S" stroke-width="2.4" stroke-linecap="round"/><circle cx="25" cy="-25" r="2.2" fill="S"/><circle cx="30" cy="-21" r="2.2" fill="S"/>',
    hair: '<path d="M-9.2-18.4C-12-13-12-2-12.6 8-11 6-9.6 2-9.2-3ZM9.2-18.4C12-13 12-2 12.6 8 11 6 9.6 2 9.2-3Z" fill="#e8eef4" opacity=".75"/><path d="M-7.6-19.6C-4-22.6 4-22.6 7.6-19.6" stroke="#e8eef4" stroke-width="1.6" fill="none" opacity=".7"/>',
    medal: [0, 20], light: '#e8eef4',
  },
  triss: {
    body: 'M-25 34C-24 25-19 19-12 16.4L-9 9.4C-9 6-8.6 2-8.4-2-9.6-6-9.8-12-8.4-16-6.4-20.4-3.2-21.6 0-21.6S6.4-20.4 8.4-16C9.8-12 9.6-6 8.4-2 8.6 2 9 6 9 9.4L12 16.4C19 19 24 25 25 34Z',
    extra: TRISS_HAIR + '<path d="M-14 20C-17 16-19 12-20 8L-22.4 8.6C-21.6 13-19 18-15.6 22.6Z" fill="S"/><path d="M-20.4 8.6-21.6 4.4M-21.2 8.4-23.4 5.2M-21.8 8.6-24.4 6.6" stroke="S" stroke-width="1.2" stroke-linecap="round"/>',
    hair: TRISS_CURLS,
    smallOnly: '<g opacity=".85">' + TRISS_CURLS + '</g>',
    glow: [-22.6, 1.6, '#9fe0ff'], light: '#ffb88a', under: '#7ad0ff',
  },
  dandelion: {
    body: 'M-31 34C-32 24-28 16-20 13-24 9-22 4-16 5L-9 9C-9.6 5-9.8 1-9-3-10.4-8-10.2-13-8.4-15.6L8.4-15.6C10.2-13 10.4-8 9-3 9.8 1 9.6 5 9 9L16 5C22 4 24 9 20 13 28 16 32 24 31 34Z M-1.6 6.4 0 12 1.6 6.4Z',
    extra: '<path d="M-15-13.6C-15-21-6-25.4 4-25.2 14-25 19-21 17.6-16.4 16.8-13.6 10-12.4 0-12.4S-15-11-15-13.6Z" fill="S"/><path d="M12-22C18-28 26-31 31-30 26-28 20-25 14-19.6Z" fill="S"/><path d="M-16 14-27-14M-27-14-31-15.6" stroke="S" stroke-width="2.6" stroke-linecap="round"/><path d="M-26-11-29.6-10M-24.6-7.6-28.4-6.6" stroke="S" stroke-width="1.3" stroke-linecap="round"/>',
    hair: '<path d="M12.6-21.6C18-26.4 24-29 29.6-29.6" stroke="#f0e0ff" stroke-width="1" fill="none" opacity=".85"/><path d="M-14-15.6C-8-20 6-21 16.4-17.6" stroke="#f0e0ff" stroke-width="1.2" fill="none" opacity=".6"/>',
    light: '#f0e0ff',
  },
  yarpen: {
    body: 'M-34 34C-34 21-27 13-17 10.4-14 8.6-11.6 8-9.6 8-10 5-10.6 2-10.8-2-11.4-6-11.4-10-10.6-12.6L10.6-12.6C11.4-10 11.4-6 10.8-2 10.6 2 10 5 9.6 8 11.6 8 14 8.6 17 10.4 27 13 34 21 34 34Z',
    extra: '<path d="M-12.6-11.2C-12.6-21.4-6.4-26.6 0-26.6S12.6-21.4 12.6-11.2Z" fill="S"/><path d="M-14.4-11.6H14.4V-8H-14.4Z" fill="S"/><path d="M-1.6-8H1.6V2H-1.6Z" fill="S"/>'
      + '<path d="M-11-3C-16 6-15 15-10 21L-8.6 30-5.4 30-5 23C-2 25 2 25 5 23L5.4 30 8.6 30 10 21C15 15 16 6 11-3 6 2-6 2-11-3Z" fill="S"/>'
      + '<path d="M-20 14-26-28" stroke="S" stroke-width="2.6" stroke-linecap="round"/><path d="M-25.4-25C-33-29-37-21-34-11-31.6-15-28.6-16.6-24.2-16Z" fill="S"/><path d="M-25-24.6-19.6-26-19.6-18.6-24.2-17.6Z" fill="S"/>',
    hair: '<path d="M-11-3C-16 6-15 15-10 21L-8.6 30" stroke="#ffb070" stroke-width="1.3" fill="none" opacity=".85"/><path d="M-9 3C-12 10-10 16-7 21M9 3C12 10 10 16 7 21M-3 6C-3 12-2 17-1 22M3 6C3 12 2 17 1 22" stroke="#ffb070" stroke-width="1.1" fill="none" opacity=".75"/>'
      + '<path d="M-34-12C-36-19-32-26-26-26" stroke="#e8eef4" stroke-width="1.2" fill="none" opacity=".9"/><path d="M-9-21C-6-24.6 4-25 8-21" stroke="#e8eef4" stroke-width="1.2" fill="none" opacity=".75"/>'
      + '<path d="M-12.8-9.8H12.8" stroke="#ffe4a1" stroke-width=".6" stroke-dasharray="1 3" opacity=".9"/>',
    always: '<rect x="-10.4" y="16.4" width="5.4" height="2.2" rx=".9" fill="#f0c860"/><rect x="5" y="16.4" width="5.4" height="2.2" rx=".9" fill="#f0c860"/><rect x="-9.4" y="20" width="5" height="1.8" rx=".8" fill="#c8a040"/><rect x="4.4" y="20" width="5" height="1.8" rx=".8" fill="#c8a040"/>',
    light: '#ffd48a',
  },
};
let _pid = 0;
function pawn2(id, r = 19, active) {
  const h = HERO[id], B = BUST[id], k = 'p' + (++_pid), s = r / 26, small = r < 16;
  const sil = `url(#${k}s)`, ext = B.extra.replace(/"S"/g, `"${sil}"`), extRim = B.extra.replace(/"S"/g, `"${B.light}"`);
  const beads = small ? '' : Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return `<circle cx="${(Math.cos(a) * (r + 3.6)).toFixed(2)}" cy="${(Math.sin(a) * (r + 3.6)).toFixed(2)}" r="${(0.95 * s + 0.35).toFixed(2)}" fill="url(#${k}b)"/>`; }).join('');
  return `<g><defs>
  <radialGradient id="${k}e" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="${h.col}"/><stop offset=".55" stop-color="${h.dark}"/><stop offset="1" stop-color="#050406"/></radialGradient>
  <radialGradient id="${k}h" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${B.light}" stop-opacity=".55"/><stop offset="1" stop-color="${B.light}" stop-opacity="0"/></radialGradient>
  <linearGradient id="${k}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe3b0"/><stop offset=".5" stop-color="#b07a3c"/><stop offset="1" stop-color="#4a2c12"/></linearGradient>
  <clipPath id="${k}c"><circle r="${r}"/></clipPath><clipPath id="${k}f"><path d="${B.body}"/></clipPath><linearGradient id="${k}s" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#4a413c"/><stop offset=".45" stop-color="#1c1714"/><stop offset="1" stop-color="#060505"/></linearGradient><filter id="${k}g" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="4"/></filter><filter id="${k}g2" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="2"/></filter></defs>
  
  <circle r="${r + 6.5}" fill="#000" opacity=".55" transform="translate(0 ${2.5 * s + 1})"/>
  <circle r="${r + 5.6}" fill="url(#${k}b)"/><circle r="${r + 5.6}" fill="none" stroke="#2a190b" stroke-width="${0.8 + s * 0.5}"/>${beads}
  <circle r="${r + 1.6}" fill="#1a0f06"/><circle r="${r + 0.8}" fill="none" stroke="#f3d79c" stroke-opacity=".55" stroke-width=".7"/>
  <circle r="${r}" fill="url(#${k}e)"/>
  <g clip-path="url(#${k}c)"><g transform="scale(${s}) translate(0 5) scale(.8)">
    <ellipse cx="-2" cy="-8" rx="22" ry="20" fill="url(#${k}h)"/>
    ${small ? '' : `<path d="M-40 40 40-40" stroke="${h.col}" stroke-opacity=".12" stroke-width="10"/>`}
    <g transform="translate(-1.3 -1.3)" opacity=".85"><path d="${B.body}" fill="${B.light}"/>${extRim}</g>
    <path d="${B.body}" fill="${sil}"/>${ext}<g clip-path="url(#${k}f)"><ellipse cx="-5" cy="-10" rx="7" ry="10" fill="${B.light}" opacity=".16"/><ellipse cx="-16" cy="22" rx="12" ry="8" fill="${B.light}" opacity=".08"/></g>
    ${small ? '' : B.hair}${B.smallOnly && small ? B.smallOnly : ''}${B.always || ''}${B.under ? `<ellipse cx="-20" cy="10" rx="14" ry="16" fill="${B.under}" opacity=".22" filter="url(#${k}g)"/>` : ''}
    ${B.medal ? `<circle cx="${B.medal[0]}" cy="${B.medal[1]}" r="2.6" fill="#c9ced6"/><circle cx="${B.medal[0] - 0.8}" cy="${B.medal[1] - 0.8}" r="1" fill="#fff"/>` : ''}
    ${B.glow ? `<circle cx="${B.glow[0]}" cy="${B.glow[1]}" r="7" fill="${B.glow[2]}" opacity=".5" filter="url(#${k}g2)"/><circle cx="${B.glow[0]}" cy="${B.glow[1]}" r="2.6" fill="#fff"/>` : ''}
  </g></g>
  <circle r="${r}" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="${1 + s}"/>
  <path d="M${-r * 0.72} ${-r * 0.5}A${r * 0.86} ${r * 0.86} 0 0 1 ${r * 0.3} ${-r * 0.82}" stroke="#fff" stroke-opacity=".28" stroke-width="${1.4 * s + 0.4}" fill="none" stroke-linecap="round"/>
  ${active ? `<circle r="${r + 8.2}" fill="none" stroke="${h.col}" stroke-width="${1.2 + s}" opacity=".95"/><circle r="${r + 8.2}" fill="none" stroke="${B.light}" stroke-width="${0.5 * s + 0.3}" opacity=".8"/>` : ''}
  </g>`;
}
pawn = pawn2;

/* ---- chrome.js ---- */
/* Ornate board chrome: bronze frame with the VP track, war-track plaque, decks, support ribbons, obstacle arches. */
function medallion(r, inner, ring = 'url(#bronze)') { return `<g><circle r="${r + 3.200}" fill="#0b0705" opacity=".55" transform="translate(0 1.800)"/><circle r="${r + 2.600}" fill="${ring}"/><circle r="${r + 2.600}" fill="none" stroke="#2a190b" stroke-opacity=".7"/><circle r="${r}" fill="#120d09"/>${inner}</g>`; }
function boardFrame(marks, W = 966, H = 644) {
  const T = 8, S = 30; let s = `<svg class="frame" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${mdefs()}
  <defs><linearGradient id="fr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b2614"/><stop offset=".5" stop-color="#26170c"/><stop offset="1" stop-color="#150d07"/></linearGradient><pattern id="leather" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".6" fill="#fff" opacity=".05"/><circle cx="4" cy="4" r=".6" fill="#000" opacity=".25"/></pattern></defs>
  <path fill-rule="evenodd" fill="url(#fr)" d="M0 0H${W}V${H}H0z M${S} ${T}H${W - S}V${H - S}H${S}z"/><path fill-rule="evenodd" fill="url(#leather)" d="M0 0H${W}V${H}H0z M${S} ${T}H${W - S}V${H - S}H${S}z"/>
  <rect x="${S - 1}" y="${T - 1}" width="${W - 2 * S + 2}" height="${H - S - T + 2}" fill="none" stroke="url(#bronze)" stroke-width="3"/><rect x="${S - 3}" y="${T - 3}" width="${W - 2 * S + 6}" height="${H - S - T + 6}" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="2"/>
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" fill="none" stroke="url(#bronze)" stroke-width="2"/>`;
  const pos = (n) => { if (n <= 20) return [15, 20 + n * (H - S - 20 - 8) / 20]; if (n <= 60) return [S + 4 + (n - 21) * ((W - 2 * S - 8) / 39), H - 15]; return [W - 15, (H - S - 8) - (n - 61) * ((H - S - 28) / 19)]; };
  for (let n = 0; n <= 80; n++) { const [x, y] = pos(n); const five = n % 5 === 0; s += `<g transform="translate(${x} ${y})">${medallion(8.600, `<text y="3.400" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="${n > 9 ? 8.800 : 9.600}" fill="${five ? '#ffe9a8' : '#b9a88a'}">${n}</text>`, five ? 'url(#bronze)' : 'url(#bronzeR)')}</g>`; }
  const seen = {};
  /* a hero's score = a glossy disc in the hero's colour on that space, the number on it; shared scores stack with an offset */
  for (const [id, v] of marks) { const [x, y] = pos(v); const k = seen[v] = (seen[v] || 0) + 1; const off = (k - 1) * 5; s += `<g transform="translate(${x + off} ${y - off})">${vpDisc(id, v, 12.8)}</g>`; }
  return s + '</svg>';
}
function warPlaque(active = 1) {
  const cx = 60, cy = 56, R = 38, kinds = ['fate', 'bronze', 'fate', 'silver', 'fate'];
  const pts = kinds.map((_, i) => [cx + R * Math.cos((-90 + i * 72) * Math.PI / 180), cy + R * Math.sin((-90 + i * 72) * Math.PI / 180)]);
  const outer = [0, 1, 2, 3, 4].map((i) => [cx + 58 * Math.cos((-90 + i * 72) * Math.PI / 180), cy + 58 * Math.sin((-90 + i * 72) * Math.PI / 180)]);
  let s = `<svg width="120" height="116" viewBox="0 0 120 116">${mdefs()}<polygon points="${outer.map((p) => p.join(',')).join(' ')}" fill="url(#bronze)"/><polygon points="${outer.map((p) => [cx + (p[0] - cx) * .9, cy + (p[1] - cy) * .9].join(',')).join(' ')}" fill="#0b121c"/><polygon points="${outer.map((p) => [cx + (p[0] - cx) * .9, cy + (p[1] - cy) * .9].join(',')).join(' ')}" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="2"/>`;
  pts.forEach((p, i) => s += `<path d="M${cx} ${cy}L${p[0]} ${p[1]}" stroke="#a8703a" stroke-width="2" opacity=".7"/>`);
  s += `<circle cx="${cx}" cy="${cy}" r="14" fill="#101a28" stroke="#c9a15a" stroke-width="2"/><g transform="translate(${cx - 9} ${cy - 9}) scale(.56)">${I.flame('#f4d98a')}</g>`;
  pts.forEach((p, i) => { const k = kinds[i], act = i === active; s += `<g transform="translate(${p[0]} ${p[1]})">${act ? `<circle r="17" fill="#ffe08a" opacity=".35" filter="url(#blur5)"/>` : ''}<circle r="13.500" fill="#0b0705" opacity=".6" transform="translate(0 2)"/><circle r="13" fill="${act ? '#ffe08a' : 'url(#bronze)'}"/><circle r="10" fill="${k === 'fate' ? '#17161d' : k === 'bronze' ? '#b87a46' : '#b9c6d3'}" stroke="${k === 'fate' ? '#8e8a99' : '#fff8'}" stroke-width="1.400"/><g transform="translate(-7.500 -7.500) scale(.47)">${k === 'fate' ? I.skull('#e3deef') : I.wolf('#1b2430')}</g>${act ? '' : ''}</g>`; });
  return s + '</svg>';
}
function deckBox(kind, n, label) {
  const fate = kind === 'ff';
  return `<div class="dkw"><div class="dkb ${kind}"><div class="dkf"><svg width="46" height="46" viewBox="-30 -30 60 60">${mdefs()}<g>${medallion(21, `<g transform="translate(-14 -14) scale(.88)">${fate ? I.skull('#e8e3f3') : I.crown('#f0c860')}</g>`)}</g></svg></div><span class="dkn">${n}</span></div><div class="dkl">${label}</div></div>`;
}
const SUPPORT = [['Combat', '#e0455a', 'r', 'geralt'], ['Magic', '#3f9bf0', 'b', 'triss'], ['Diplomacy', '#9a63e6', 'p', 'dandelion'], ['Gold', '#e0b246', null, null]];
function supportRibbons() { return SUPPORT.map(([n, c, k, h]) => `<div class="rb" style="--c:${c}"><span class="rbd"><svg width="26" height="26" viewBox="-15 -15 30 30">${mdefs()}${k ? `<g transform="translate(0 0)">${medallion(10, leadDisc(k, 9))}</g>` : `<g>${medallion(10, `<g transform="translate(-9 -9) scale(.56)">${I.coin()}</g>`)}</g>`}</svg></span><span class="rbh">${h ? `<svg width="22" height="22" viewBox="-24 -24 48 48">${pawn2(h, 17)}</svg>` : ''}</span></div>`).join(''); }
function zonesHTML() {
  const Z = [['gray', [['bronze', 0]], 0], ['purple', [['bronze', 0], ['silver', 0]], 0], ['red', [['bronze', 0]], 1], ['blue', [], 1], ['yellow', [['silver', 1]], 0], ['green', [['gold', 0]], 0]];
  const tok = (k, up) => `<div class="mt ${k}${up ? ' up' : ''}"><svg width="${up ? 22 : 24}" height="${up ? 22 : 24}" viewBox="0 0 32 32">${up ? I.monster('#1d2630') : I.wolf('#2b1d10')}</svg></div>`;
  return Z.map(([r, ms, f]) => `<div class="zone" style="--zc:${REG[r]}"><div class="zmed"><svg width="34" height="34" viewBox="-20 -20 40 40">${mdefs()}${medallion(11, `<g transform="translate(-9 -9) scale(.56)">${I.skull('#efe9f8')}</g>`)}</svg></div><div class="zbody">${ms.length ? `<div class="mstack">${ms.map(([k, u]) => tok(k, u)).join('')}</div>` : ''}${f ? `<div class="fate"><svg width="20" height="20" viewBox="0 0 32 32">${I.skull('#e3deef')}</svg></div>` : ''}</div></div>`).join('');
}

function vpDisc(id, v, r = 11) {
  const h = HERO[id], k = 'vd' + id;
  return `<defs><radialGradient id="${k}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".18" stop-color="${h.col}"/><stop offset="1" stop-color="${h.dark}"/></radialGradient></defs>
  <circle r="${r + .6}" fill="#000" opacity=".6" transform="translate(.9 1.8)"/><circle r="${r}" fill="url(#${k})" stroke="#0e0804" stroke-width="1.4"/><circle r="${r - 2.6}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".8"/>
  ${v == null ? '' : `<text y="${r * .33}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="${v > 9 ? r * .86 : r * .96}" fill="#fff" stroke="#000" stroke-width=".5" paint-order="stroke">${v}</text>`}`;
}

/* ---- ui.js ---- */
const sv = (name, s = 16, c) => ico(name, s, c);
const regionTag = (reg) => ({ gray: '▲', purple: '⧖', red: '◆', blue: '⏶', yellow: '▼', green: '▽' }[reg]);
function zoneHTML() {
  const Z = [['gray', 'Gray', [['bronze', 0]], 0], ['purple', 'Purple', [['bronze', 0], ['silver', 0]], 0], ['red', 'Red', [['bronze', 0]], 1], ['blue', 'Blue', [], 1], ['yellow', 'Yellow', [['silver', 1]], 0], ['green', 'Green', [['gold', 0]], 0]];
  return Z.map(([r, n, ms, f]) => `<div class="zone" style="--zc:${REG[r]}"><div class="rg">${n}</div><div class="tag" style="font-size:9px;color:#10141b">${regionTag(r)}</div><div style="display:flex;gap:6px;align-items:flex-end;justify-content:center;width:100%">${ms.length ? `<div class="mstack">${ms.map(([k, up]) => `<div class="mt ${k}${up ? ' up' : ''}">${up ? '<span class="cin" style="font-size:8px;color:#1b2430;text-align:center;line-height:1">Fleder</span>' : sv('wolf', 18, '#1b2430')}</div>`).join('')}</div>` : '<div class="empty">clear</div>'}${f ? `<div class="fate">${sv('skull', 16, '#d9d4e6')}</div>` : ''}</div></div>`).join('');
}
function pentagon(active = 1) {
  const cx = 39, cy = 39, R = 30; const pts = [0, 1, 2, 3, 4].map((i) => [cx + R * Math.cos((-90 + i * 72) * Math.PI / 180), cy + R * Math.sin((-90 + i * 72) * Math.PI / 180)]);
  const kinds = ['fate', 'bronze', 'fate', 'silver', 'fate'];
  let s = `<svg class="pent" viewBox="0 0 78 78"><polygon points="${pts.map((p) => p.join(',')).join(' ')}" fill="#0a0f16" stroke="#6b5a34" stroke-width="2"/>`;
  pts.forEach((p, i) => { const k = kinds[i]; const act = i === active; s += `<g transform="translate(${p[0]} ${p[1]})">${act ? '<circle r="11.500" fill="none" stroke="#ffe08a" stroke-width="2"/>' : ''}<circle r="9" fill="${k === 'fate' ? '#17161d' : k === 'bronze' ? '#a8683a' : '#a9b6c4'}" stroke="${k === 'fate' ? '#8e8a99' : '#fff5'}" stroke-width="1.500"/><g transform="translate(-6 -6) scale(.375)">${k === 'fate' ? I.skull('#d9d4e6') : I.wolf('#1b2430')}</g></g>`; });
  return s + `<circle cx="${cx}" cy="${cy}" r="6" fill="#d6b25e" opacity=".9"/></svg>`;
}
function vpTrack(marks) {
  let t = '<div class="rail"></div>'; for (let i = 0; i <= 80; i += 5) t += `<div class="tick" style="left:${i / 80 * 100}%"></div><div class="tl" style="left:${i / 80 * 100}%">${i}</div>`;
  for (const [id, v, off] of marks) t += `<div class="mk" style="left:${v / 80 * 100}%;margin-left:${off || 0}px">${`<svg width="22" height="22" viewBox="-24 -24 48 48">${pawn(id, 19)}</svg>`}</div>`;
  return t;
}
const supportChart = () => [['Combat', C.red, 'geralt'], ['Magic', C.blue, 'triss'], ['Diplomacy', C.purple, 'dandelion'], ['Gold', '#b98d33', null]].map(([n, c, h]) => `<div class="sup" style="background:linear-gradient(90deg,${c},${c}bb)"><span>${n}</span><span style="flex:1"></span>${h ? `<svg width="16" height="16" viewBox="-24 -24 48 48">${pawn(h, 19)}</svg>` : ''}</div>`).join('');

/* ---- ui2.js ---- */
/* cards, dice, tokens for the extra screens */
const glyph = (k, c = '#1b140c', s = 30) => {
  const one = { sword: I.sword, shield: I.shield, dodge: I.dodge, ritual: I.ritual, sign: I.sign }[k];
  if (one) return `<svg width="${s}" height="${s}" viewBox="0 0 32 32">${one(c)}</svg>`;
  if (k === 'dsword') return `<svg width="${s}" height="${s}" viewBox="0 0 32 32"><g transform="translate(-5 0) scale(.85)">${I.sword(c)}</g><g transform="translate(9 3) scale(.85)">${I.sword(c)}</g></svg>`;
  if (k === 'dshield') return `<svg width="${s}" height="${s}" viewBox="0 0 32 32"><g transform="translate(-1.6 5.4) scale(.68)">${I.shield(c)}</g><g transform="translate(11.8 3.2) scale(.68)">${I.shield(c)}</g></svg>`;
  if (k === 'dodgeshield') return `<svg width="${s}" height="${s}" viewBox="0 0 32 32"><g transform="translate(-2 -2) scale(.9)">${I.dodge(c)}</g><g transform="translate(15.5 14.5) scale(.55)"><path d="M6 4.5H26V14C26 21.5 21.5 26.5 16 29.5 10.5 26.5 6 21.5 6 14Z" fill="#00000099" stroke="#00000099" stroke-width="5"/>${I.shield(c)}</g></svg>`;
  return '';
};
function die__uib(face, hero, s = 66, rolled = true) {
  const pal = hero ? { triss: ['#2b6fb2', '#0e2c4d', '#9fd0ff'], geralt: ['#b8323f', '#4a0f17', '#ffb3ba'], dandelion: ['#7a4bc0', '#26123f', '#d3b8ff'], yarpen: ['#d9a93a', '#4a3208', '#ffe4a1'] }[hero] : ['#e9e0c8', '#a79c80', '#1b140c'];
  const col = hero ? pal[2] : pal[2];
  return `<div class="die" style="width:${s}px;height:${s}px;--a:${pal[0]};--b:${pal[1]}"><div class="dif" style="${hero ? `background:linear-gradient(145deg,${pal[0]},${pal[1]});box-shadow:inset 0 0 0 2px #0008,inset 0 3px 0 #fff4,0 10px 18px #000a,0 0 22px ${pal[0]}66` : `background:linear-gradient(145deg,#f4ecd6,#bdb08e);box-shadow:inset 0 0 0 2px #0006,inset 0 3px 0 #fff9,0 10px 18px #000a`}">${face === 'blank' ? '' : glyph(face, col, s * 0.6)}${hero ? '' : ''}</div></div>`;
}
const stat = (k, n, c) => `<span class="stat" style="--c:${c || '#d8c9a4'}">${glyph(k, '#2a1d0e', 22)}<b>${n}</b></span>`;
function creature(shape) {
  if (shape === 'wolf') return `<svg class="crt" viewBox="0 0 200 112"><path d="M30 92c4-18 14-30 30-34l16-18 6 12c14-6 34-6 48 2l12-10 4 14 18 6-14 8c4 8 2 18-4 26l-14 0 2-14c-12 4-34 4-46 0l2 14H70l-4-10c-10 4-20 6-30 4z" fill="#06080d" opacity=".94"/><path d="M158 56l22-10-8 18z" fill="#06080d"/><circle cx="150" cy="52" r="2.600" fill="#ffb347"/></svg>`;
  if (shape === 'antler') return `<svg class="crt" viewBox="0 0 200 112"><path d="M86 112l6-52-14-16 10-6 8 10 8-26 8 26 8-10 10 6-14 16 6 52z" fill="#06080d" opacity=".94"/><path d="M92 40C78 34 70 22 62 8M62 8l-10 6M62 8l4 12M108 40c14-6 22-18 30-32M138 8l10 6M138 8l-4 12M92 36c-8-6-12-14-14-24M108 36c8-6 12-14 14-24" stroke="#06080d" stroke-width="3.500" fill="none" stroke-linecap="round" opacity=".94"/><circle cx="96" cy="46" r="2.600" fill="#9dff8a"/><circle cx="104" cy="46" r="2.600" fill="#9dff8a"/></svg>`;
  return `<svg class="crt" viewBox="0 0 200 112"><path d="M100 30c-8 0-12 8-12 14-18-8-44-8-76 8 16 0 28 6 36 14-12 0-22 6-28 14 20-6 40-2 56 6 4 10 8 20 24 20s20-10 24-20c16-8 36-12 56-6-6-8-16-14-28-14 8-8 20-14 36-14-32-16-58-16-76-8 0-6-4-14-12-14z" fill="#06080d" opacity=".92"/><circle cx="92" cy="46" r="2.600" fill="#ff6a4a"/><circle cx="108" cy="46" r="2.600" fill="#ff6a4a"/></svg>`;
}
function monsterBig__uib(name, kind, sword, shield, art, text, shape = 'bat') {
  const g = { bronze: ['#f0bd86', '#a8683a', '#5a3216'], silver: ['#f6fafd', '#aab7c4', '#566474'], gold: ['#fff3b0', '#e0b13a', '#7a5410'] }[kind];
  return `<div class="mtok" style="--g1:${g[0]};--g2:${g[1]};--g3:${g[2]}"><div class="mtn">${name}</div><div class="mta" style="position:relative">${mapArt(art, -1, 0.7, 'filter:brightness(.55) saturate(.8)')}${creature(shape)}</div><div class="msw">${glyph('sword', '#2a1d0e', 34)}<b>${sword}</b></div><div class="msh">${glyph('shield', '#2a1d0e', 34)}<b>${shield}</b></div><div class="mtx">${text}</div></div>`;
}
function cardQuest__uib(o) { return `<div class="card q" style="--rc:${o.rc}"><div class="crb"><span>${o.type}</span></div><div class="cvp">${o.vp}</div><div class="cti">${o.title}</div><div class="cfl">${o.flav}</div><div class="cmq"><h5>Main quest</h5><div class="cloc">${I.flag ? `<svg width="14" height="14" viewBox="0 0 32 32">${I.flag('#3a2a14')}</svg>` : ''}${o.loc} <span class="cres">${o.res}</span></div><p>${o.main}</p></div><div class="csq"><h5>Side quests</h5>${o.sides.map((s, i) => `<p><b>${i + 1}.</b> ${s}</p>`).join('')}</div><div class="csp"><h5>Support quest</h5><p>${o.sup}</p></div><div class="ccn"><h5>Consequences</h5><p>${o.cons}</p></div><div class="cft"><div>${o.v[0]}</div><div>${o.v[1]}</div><div>${o.v[2]}</div></div></div>`; }
function cardInv__uib(o) { return `<div class="card i ${o.setback ? 'sb' : ''}" style="--rc:${o.rc}"><div class="crb"><span>${o.setback ? 'Setback' : 'Investigation'}</span></div><div class="cti">${o.title}</div><div class="cart" style="position:relative">${mapArt(o.seed, -1, 0.55)}</div><div class="cfl">${o.flav}</div><div class="cbd">${o.body}</div>${o.trait ? `<div class="ctrait">${o.trait}</div>` : ''}</div>`; }
function cardFoul__uib(o) { return `<div class="card f"><div class="crb"><span>Foul fate</span></div><div class="cmed"><svg width="34" height="34" viewBox="-20 -20 40 40">${medallion(11, `<g transform="translate(-9 -9) scale(.56)">${I.skull('#efe9f8')}</g>`)}</svg></div><div class="cti">${o.title}</div><div class="cart" style="position:relative">${mapArt(o.seed, -1, 0.55)}</div><div class="cfl">${o.flav}</div><div class="cbd">${o.body}</div></div>`; }
function cardGood__uib(o) { return `<div class="card g"><div class="crb"><span>Good fortune</span></div><div class="cmed"><svg width="34" height="34" viewBox="-20 -20 40 40">${medallion(11, `<g transform="translate(-9 -9) scale(.56)">${I.crown('#f0c860')}</g>`)}</svg></div><div class="cti">${o.title}</div><div class="cart" style="position:relative">${mapArt(o.seed, -1, 0.55)}</div><div class="cfl">${o.flav}</div><div class="cbd">${o.body}</div></div>`; }
function cardDev__uib(o) { return `<div class="card d" style="--rc:${o.rc}"><div class="crb"><span>${o.hero}</span></div><div class="cti" style="font-size:16px">${o.title}</div><div class="cty">${o.type}</div><div class="cbd" style="margin-top:8px">${o.body}</div><div class="cmk">${Array.from({ length: 3 }, (_, i) => `<span class="mrk${i < (o.m || 0) ? '' : ' e'}"></span>`).join('')}</div></div>`; }

/* ---- icons3.js ---- */
/* Icon set v3: original drawings in the visual language of the printed game (ink glyphs, glossy tokens). 32x32 viewBox. */
(() => {
  const SH = 'M6 4.5H26V14C26 21.5 21.5 26.5 16 29.5 10.5 26.5 6 21.5 6 14Z';
  const HEART = 'M16 27.5C6.5 21 3.5 15.5 3.5 11 3.5 7.2 6.3 4.6 9.7 4.6c2.6 0 4.9 1.5 6.3 3.7 1.4-2.2 3.7-3.7 6.3-3.7 3.4 0 6.2 2.6 6.2 6.4 0 4.5-3 10-12.5 16.5Z';
  Object.assign(I, {
    sword: (c = '#1d150e') => `<g fill="${c}" transform="rotate(45 16 16)"><path d="M16 1.2 18.1 5V19.8H13.9V5Z"/><path d="M8.6 19.9c1.6 1.3 13.2 1.3 14.8 0 1-.6 1.8-.2 1.5 1-.4 1.6-3 2.3-8.9 2.3s-8.5-.7-8.9-2.3c-.3-1.2.5-1.6 1.5-1Z"/><rect x="14.9" y="23" width="2.2" height="4.8" rx=".6"/><circle cx="16" cy="29.4" r="1.9"/></g>`,
    shield: (c = '#1d150e', f = 'none') => `<g><path d="${SH}" fill="${f}"/><path d="M6.4 5H16V16H6.4Z M16 16H25.6C24.7 22.2 20.8 26.6 16 29.2Z" fill="${c}"/><path d="${SH}" fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/></g>`,
    wound: (c = '#1d150e') => `<g fill="none" stroke="${c}" stroke-linejoin="round"><path d="${HEART}" stroke-width="2.6"/><path d="M11 12.5l3 2.5-2 2.5 3 3" stroke-width="1.5" stroke-linecap="round"/></g>`,
    severe: (c = '#1d150e', f = '#f3ead6') => `<g><path d="${HEART}" fill="${c}" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/><path d="M14.5 8.5l2.5 4-3 3 3.5 3.5-2 4" fill="none" stroke="${f}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></g>`,
    skull: (c = '#1d150e') => `<path fill="${c}" fill-rule="evenodd" d="M16 2.8C9.4 2.8 4.8 7.4 4.8 13.6c0 3.4 1.5 5.8 3.6 7.3v3.6c0 1.2.9 2.1 2.1 2.1h.9v2.2h2.1v-2.2h1.4v2.2h2.2v-2.2h1.4v2.2h2.1v-2.2h.9c1.2 0 2.1-.9 2.1-2.1v-3.6c2.1-1.5 3.6-3.9 3.6-7.3C27.2 7.4 22.6 2.8 16 2.8ZM8.6 14.6c0 1.8 1.3 3 3.1 3 1.7 0 3.3-1.2 3.3-3.1 0-1.8-1.2-3.2-3-3.2s-3.4 1.3-3.4 3.3ZM17 14.5c0 1.9 1.6 3.1 3.3 3.1 1.8 0 3.1-1.2 3.1-3 0-2-1.6-3.3-3.4-3.3s-3 1.4-3 3.2ZM16 18.3l-1.6 3h3.2Z"/>`,
    pouch: (c = '#1d150e', f = '#f3ead6') => `<g><path fill="${c}" d="M11.2 9.6 8.6 4.8l3.6 1.6L16 3.6l3.8 2.8 3.6-1.6-2.6 4.8Z"/><path fill="${c}" d="M11 11.4C6.8 14.6 4.6 19.6 5.8 23.8 7 28 11 29.2 16 29.2s9-1.2 10.2-5.4c1.2-4.2-1-9.2-5.2-12.4Z"/><path d="M10.6 10.6c3.4-1 7.4-1 10.8 0" stroke="${c}" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M10.6 10.6c3.4-1 7.4-1 10.8 0" stroke="${f}" stroke-width=".9" stroke-linecap="round" fill="none" stroke-dasharray="1.4 1.4"/><circle cx="16" cy="21" r="4.2" fill="none" stroke="${f}" stroke-width="1.5"/><path d="M14.6 19.4h2.8M14.6 22.6h2.8" stroke="${f}" stroke-width="1.2"/></g>`,
    wolfhead: (c = '#1d150e') => `<path fill="${c}" d="M5 6l6.5 4.6c1.4-.6 3-.9 4.5-.9s3.1.3 4.5.9L27 6l-1.6 8.4c.9 1.4 1.4 3 1.4 4.6L22 24.6 16 29l-6-4.4-4.8-5.6c0-1.6.5-3.2 1.4-4.6Zm5.2 10.2 3.4 1.6-.4-2.6Zm11.6 0-3 -1-.4 2.6Z"/>`,
    goto: () => `<g><circle cx="16" cy="16" r="14.5" fill="#1b130d"/><circle cx="16" cy="16" r="14.5" fill="url(#gotoG)"/><circle cx="16" cy="16" r="13.2" fill="none" stroke="#6b5a44" stroke-width="1.4"/><circle cx="16" cy="16" r="9.2" fill="none" stroke="#3a2c20" stroke-width="1.2"/><path d="M14.6 8.5h2.8v8.3h3.4L16 23.6l-4.8-6.8h3.4Z" fill="#d2582c"/><path d="M14.6 8.5h1.2v8.3h-2.2Z" fill="#f08a4c"/><defs><radialGradient id="gotoG" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#5a4634"/><stop offset="1" stop-color="#120c08" stop-opacity="0"/></radialGradient></defs></g>`,
  });
  const LC = { r: ['#ff8a8a', '#d0273a', '#5c0c16'], b: ['#9ad4ff', '#2b7cc9', '#0c2c52'], p: ['#cfa8ff', '#7440b8', '#241045'], g: ['#fff0a8', '#d69a26', '#5a3608'] };
  /* lead token: glossy coloured disc with a silver magnifier */
  I.lead = (k) => { const c = LC[k]; return `<g><defs><radialGradient id="ld${k}" cx=".34" cy=".3" r=".85"><stop offset="0" stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient></defs><circle cx="16" cy="16" r="14.5" fill="url(#ld${k})"/><circle cx="16" cy="16" r="14.5" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="1"/><path d="M19.4 19.6l6 6" stroke="#2a2420" stroke-width="3.6" stroke-linecap="round"/><path d="M19.4 19.6l6 6" stroke="#8a7a66" stroke-width="1.4" stroke-linecap="round"/><circle cx="14" cy="14" r="6.6" fill="#e9f2f6" fill-opacity=".55" stroke="#d6dde2" stroke-width="2.4"/><circle cx="14" cy="14" r="6.6" fill="none" stroke="#5a6068" stroke-width=".8"/><path d="M10.6 12.4a4 4 0 0 1 3.4-2.8" stroke="#fff" stroke-width="1.4" stroke-linecap="round" fill="none"/><ellipse cx="11.5" cy="8.6" rx="5" ry="2.6" fill="#fff" opacity=".22"/></g>`; };
  /* proof tokens: combat = crossed sheathed swords, magic = tome, diplomacy = sealed purse */
  const scab = (rot) => `<g transform="rotate(${rot} 16 16)"><path d="M13.2 9.6h5.6l.5 17.2c0 1.8-1.4 2.8-3.3 2.8s-3.3-1-3.3-2.8Z" fill="url(#pfR)" stroke="#3a0608" stroke-width=".6"/><path d="M14 9.6h1.4l.2 19.6c-1-.3-1.6-1.1-1.6-2.4Z" fill="#fff" opacity=".22"/><rect x="13.6" y="12.6" width="4.8" height="1.6" fill="#b8892e"/><rect x="13.6" y="22" width="4.8" height="1.4" fill="#b8892e"/><path d="M13.6 27h4.8l-.4 1.6c-.6 1-3.4 1-4 0Z" fill="#c9a043"/><rect x="11" y="8" width="10" height="1.8" rx=".9" fill="#3a3430"/><rect x="15" y="3.4" width="2" height="4.8" fill="#4a3a2a"/><circle cx="16" cy="2.8" r="1.4" fill="#3a3430"/></g>`;
  I.proofR = () => `<g><defs><linearGradient id="pfR" x1="0" x2="1"><stop offset="0" stop-color="#ff7a6a"/><stop offset=".45" stop-color="#c0202c"/><stop offset="1" stop-color="#5a0810"/></linearGradient></defs>${scab(-32)}${scab(32)}</g>`;
  I.proofB = () => `<g><defs><linearGradient id="pfB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7cc4ff"/><stop offset=".5" stop-color="#2468b8"/><stop offset="1" stop-color="#0c2a54"/></linearGradient></defs><path d="M8 6.2 21.6 3.4 25 25.6 11.4 28.6Z" fill="#efe6cc"/><path d="M8 6.2 21.6 3.4l.8 1.2L9.2 7.6Z" fill="#cbbf9c"/><path d="M6.6 7.2 20.2 4.2 23.6 26.4 10 29.4Z" fill="url(#pfB)" stroke="#081a36" stroke-width=".9"/><path d="M6.6 7.2 8.4 6.8l3.4 22.2-1.8.4Z" fill="#081a36" opacity=".55"/><path d="M15.4 11.6l2.8-.6 2 5.2-3.2 4.6-3-4.2Z" fill="none" stroke="#e8c86a" stroke-width="1.2"/><circle cx="16.8" cy="15.6" r="1.1" fill="#e8c86a"/><path d="M20.4 4.6l2.2-.5.5 3-2.2.5ZM23 23.6l2.2-.5.4 2.8-2.2.5Z" fill="#d8b04a"/><path d="M21.2 14.4l3.2-.6.4 2.4-3.2.6Z" fill="#c9a043"/></g>`;
  I.proofP = () => `<g><defs><radialGradient id="pfP" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="#b88ae8"/><stop offset=".5" stop-color="#5a2a90"/><stop offset="1" stop-color="#1e0a36"/></radialGradient></defs><path d="M11.6 10.4 9 4.6l3.8 1.8L16 3.4l3.2 3 3.8-1.8-2.6 5.8Z" fill="#4a2278"/><path d="M11.2 11.2C6.6 14.4 4.6 19.4 5.8 23.8 7 28 11 29.4 16 29.4s9-1.4 10.2-5.6c1.2-4.4-.8-9.4-5.4-12.6Z" fill="url(#pfP)"/><path d="M10.6 10.6c3.4-1.1 7.4-1.1 10.8 0" stroke="#d8b04a" stroke-width="2" stroke-linecap="round" fill="none"/><circle cx="16" cy="21" r="4.4" fill="#a8202c"/><circle cx="16" cy="21" r="4.4" fill="none" stroke="#5a0810" stroke-width=".8"/><path d="M14.2 21h3.6M16 19.2v3.6" stroke="#ffb0a0" stroke-width="1"/><ellipse cx="11.4" cy="16.6" rx="2.2" ry="3.6" fill="#fff" opacity=".18" transform="rotate(25 11.4 16.6)"/></g>`;
  I.proof = (c) => (c === C.red || c === 'r' ? I.proofR() : c === C.blue || c === 'b' ? I.proofB() : I.proofP());
  /* inline icon for text: ik('sword'), ik('lead','b') ... */
  window.ik = (k, a, s = 15) => { const body = k === 'lead' ? I.lead(a) : k === 'proof' ? I.proof(a) : k === 'shield' ? I.shield('#1d150e', '#f6efdc') : I[k](); return `<svg class="ik" width="${s}" height="${s}" viewBox="0 0 32 32">${body}</svg>`; };
  /* paper grain as a CSS variable */
  const grain = `<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .32  0 0 0 0 .24  0 0 0 0 .14  0 0 0 .55 0'/></filter><rect width='220' height='220' filter='url(%23n)'/></svg>`;
  const blot = `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='400'><filter id='b'><feTurbulence type='fractalNoise' baseFrequency='.012' numOctaves='4' seed='7'/><feColorMatrix values='0 0 0 0 .42  0 0 0 0 .3  0 0 0 0 .16  0 0 0 1.4 -.62'/></filter><rect width='400' height='400' filter='url(%23b)'/></svg>`;
  document.documentElement.style.setProperty('--grain', `url("data:image/svg+xml;utf8,${grain.replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E')}")`);
  document.documentElement.style.setProperty('--blot', `url("data:image/svg+xml;utf8,${blot.replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E')}")`);
})();
/* proof tokens v6, after the printed pieces (own drawing): die-cut cardboard shapes with a coloured edge.
   combat = two crossed longswords on a blood-red cut, magic = a glowing blue spellbook, diplomacy = a gold chess king on a dark purple tile.
   Drawn in 100 units, scaled into the 32-unit icon box. */
(() => {
  const D = `<defs>
    <linearGradient id="p6bl" x1="0" x2="1"><stop offset="0" stop-color="#6c747e"/><stop offset=".3" stop-color="#f6f8fa"/><stop offset=".52" stop-color="#b9c1ca"/><stop offset=".56" stop-color="#7d8792"/><stop offset="1" stop-color="#dfe4e9"/></linearGradient>
    <linearGradient id="p6gd" x1="0" x2="1"><stop offset="0" stop-color="#5a3a0c"/><stop offset=".35" stop-color="#ffe9a0"/><stop offset=".6" stop-color="#d9a33a"/><stop offset="1" stop-color="#6a440c"/></linearGradient>
    <linearGradient id="p6gr" x1="0" x2="1"><stop offset="0" stop-color="#2a0c08"/><stop offset=".45" stop-color="#7a2a1a"/><stop offset="1" stop-color="#1e0805"/></linearGradient>
    <radialGradient id="p6rd" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#e2303c"/><stop offset=".7" stop-color="#a0101c"/><stop offset="1" stop-color="#5c0610"/></radialGradient>
    <linearGradient id="p6cv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fd2ff"/><stop offset=".35" stop-color="#2a8ae6"/><stop offset=".8" stop-color="#11469a"/><stop offset="1" stop-color="#0a2a66"/></linearGradient>
    <linearGradient id="p6pg" x1="0" x2="1"><stop offset="0" stop-color="#cdbf98"/><stop offset=".5" stop-color="#fbf3dc"/><stop offset="1" stop-color="#bfae84"/></linearGradient>
    <radialGradient id="p6gl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#e8fbff"/><stop offset=".35" stop-color="#8fe0ff" stop-opacity=".85"/><stop offset="1" stop-color="#3ab0ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="p6pt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2878"/><stop offset="1" stop-color="#170a2c"/></linearGradient>
    <linearGradient id="p6kg" x1="0" x2="1"><stop offset="0" stop-color="#4a2c06"/><stop offset=".22" stop-color="#b8862a"/><stop offset=".42" stop-color="#fff0b0"/><stop offset=".6" stop-color="#e2b04a"/><stop offset="1" stop-color="#5a3808"/></linearGradient>
  </defs>`;
  const W = (x) => `<g transform="scale(.32)">${D}${x}</g>`;
  /* one longsword pointing up, centred on its crossguard; blade, fuller, guard, grip, pommel */
  const sword = (rot, edge) => {
    const parts = `<path d="M-4.2 10V-38L0 -48L4.2 -38V10Z"/><rect x="-15" y="9" width="30" height="5.5" rx="2.75"/><rect x="-3.2" y="14" width="6.4" height="17" rx="2"/><circle cy="35" r="5"/>`;
    if (edge) return `<g transform="translate(50 52) rotate(${rot})" stroke-linejoin="round">${parts}</g>`;
    return `<g transform="translate(50 52) rotate(${rot})">
      <path d="M-4.2 10V-38L0 -48L4.2 -38V10Z" fill="url(#p6bl)" stroke="#2a2e34" stroke-width="1"/><path d="M0 7V-40" stroke="#59626d" stroke-width="1.4"/><path d="M-2.6 6V-37" stroke="#fff" stroke-opacity=".6" stroke-width=".9"/>
      <rect x="-15" y="9" width="30" height="5.5" rx="2.75" fill="url(#p6gd)" stroke="#2a1a04" stroke-width="1"/>
      <rect x="-3.2" y="14" width="6.4" height="17" rx="2" fill="url(#p6gr)" stroke="#140402" stroke-width=".8"/><path d="M-3.2 17.5l6.4 2M-3.2 22l6.4 2M-3.2 26.5l6.4 2" stroke="#000" stroke-opacity=".45" stroke-width="1"/>
      <circle cy="35" r="5" fill="url(#p6gd)" stroke="#2a1a04" stroke-width="1"/><circle cx="-1.5" cy="33.5" r="1.4" fill="#fff8d0" opacity=".8"/></g>`;
  };
  I.proofR = () => W(`<g>
    <g fill="#3a0408" stroke="#3a0408" stroke-width="15">${sword(-38, 1)}${sword(38, 1)}</g>
    <g fill="url(#p6rd)" stroke="url(#p6rd)" stroke-width="10">${sword(-38, 1)}${sword(38, 1)}</g>
    ${sword(-38)}${sword(38)}</g>`);
  /* spellbook: cover with corner fittings and a glowing sigil, page block, a spark at the corner */
  const book = `<path d="M24 16L70 9Q75 8.4 75.6 13L80 80Q80.4 85 75.5 85.8L30 92Q25 92.6 24.4 87.6L20 22Q19.6 17 24 16Z"/>`;
  I.proofB = () => W(`<g>
    <circle cx="73" cy="21" r="19" fill="url(#p6gl)"/>
    <g fill="#07183c" stroke="#07183c" stroke-width="10" stroke-linejoin="round">${book}</g>
    <path d="M30 18.5L74 12L79 80L35 87Z" fill="url(#p6pg)"/><path d="M36 84.5L77.5 78.4M35.5 81.5L77 75.4" stroke="#8a7a58" stroke-width=".8" opacity=".7"/>
    <path d="M23 17L68 10.5Q72 10 72.5 14L76.8 77.5Q77.2 81.5 73 82.2L29.5 88.6Q25.6 89.1 25.2 85.2L20.6 22Q20.3 17.6 23 17Z" fill="url(#p6cv)" stroke="#06163a" stroke-width="1.4"/>
    <path d="M20.6 22L25.2 85.2" stroke="#0a2a66" stroke-width="7" stroke-opacity=".55"/><path d="M27.5 20L31.5 84" stroke="#9fdcff" stroke-opacity=".45" stroke-width="1.2"/>
    <path d="M33 22L64 17.4L68 74L37 78.6Z" fill="none" stroke="#bfe8ff" stroke-opacity=".55" stroke-width="1.4"/>
    <g transform="translate(51 47) rotate(-7)"><circle r="14" fill="#8fe0ff" opacity=".18"/><path d="M0 -12L11 8H-11Z" fill="none" stroke="#dff6ff" stroke-width="2.6" stroke-linejoin="round"/><circle cy="2" r="3.4" fill="#dff6ff"/><path d="M-15 0h5M10 0h5M0 -17v4" stroke="#dff6ff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/></g>
    <path d="M67.5 11.2L72.4 10.6Q74.6 10.6 74.8 13.4L75.2 18.6L71 15Z" fill="url(#p6gd)" stroke="#2a1a04" stroke-width=".8"/><path d="M76.6 72.8L77 79Q77.2 81.6 74.6 82L69.8 82.7L73.6 78.6Z" fill="url(#p6gd)" stroke="#2a1a04" stroke-width=".8"/>
    <path d="M21.2 28.4L20.8 22Q20.6 17.8 23.6 17.2L28.8 16.6L24.8 21Z" fill="url(#p6gd)" stroke="#2a1a04" stroke-width=".8"/><path d="M25 79.2L25.4 85Q25.8 88.6 29 88.2L34.2 87.4L29.4 83.6Z" fill="url(#p6gd)" stroke="#2a1a04" stroke-width=".8"/>
    <path d="M73 9L75 19L85 21L75 23L73 33L71 23L61 21L71 19Z" fill="#f4fdff"/><circle cx="73" cy="21" r="2.6" fill="#fff"/></g>`);
  /* chess king in gold on a dark purple tile: plinth, flared body, collar, head, crown with a cross */
  const king = `<path d="M33 86H67Q69 86 68.4 83.5L66.6 78H33.4L31.6 83.5Q31 86 33 86Z"/><path d="M36 78Q37 70 41.5 62Q44 56 44.5 48H55.5Q56 56 58.5 62Q63 70 64 78Z"/>
    <path d="M38.5 48.5Q38.5 44.5 42 44H58Q61.5 44.5 61.5 48.5Z"/><path d="M42.5 44Q39 40 39.5 34Q40.5 28 50 28Q59.5 28 60.5 34Q61 40 57.5 44Z"/>
    <path d="M40 30L38.5 20L45 24.5L50 17L55 24.5L61.5 20L60 30Z"/><path d="M48.3 17.5V9.5H51.7V17.5ZM46 11.8H54V15H46Z"/>`;
  I.proofP = () => W(`<g>
    <path d="M22 92V24Q22 8 38 8H62Q78 8 78 24V92Z" fill="#0c0518" stroke="#0c0518" stroke-width="7" stroke-linejoin="round"/>
    <path d="M22 92V24Q22 8 38 8H62Q78 8 78 24V92Z" fill="url(#p6pt)" stroke="#8a5ad0" stroke-width="2.4"/>
    <path d="M27 88V25Q27 13 39 13H61Q73 13 73 25V88Z" fill="none" stroke="#c9a0ff" stroke-opacity=".25" stroke-width="1"/>
    <ellipse cx="50" cy="84" rx="20" ry="4" fill="#000" opacity=".55"/>
    <g fill="#1e1004" stroke="#1e1004" stroke-width="4" stroke-linejoin="round">${king}</g>
    <g fill="url(#p6kg)">${king}</g>
    <path d="M47 50Q46.5 60 42.5 68M44 30.5Q43 36 45 42" stroke="#fffbe0" stroke-opacity=".7" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M33.4 78H66.6M38.5 48.5H61.5M40 30H60" stroke="#3a2404" stroke-width="1.4" opacity=".7"/></g>`);
})();

/* ---- cards3.js ---- */
/* Cards v3 + monster tokens v3: layout in the spirit of the printed components, all art and wording original. */
const QT = { combat: ['#b8323a', '#6e1018'], magic: ['#4f8fc8', '#1c3f6a'], diplomacy: ['#8a62c4', '#3c2064'], invest: ['#6a5a44', '#2e2418'], foul: ['#4a4652', '#16141c'], good: ['#d6a93e', '#7a5410'] };
const ribbon3 = (label, t) => `<div class="k3rib" style="--r1:${QT[t][0]};--r2:${QT[t][1]}"><span>${label}</span></div>`;
function cardQuest(o) {
  const t = o.qt || { Combat: 'combat', Magic: 'magic', Diplomacy: 'diplomacy' }[o.type] || 'combat';
  const res = o.proofs ? o.proofs.map((p) => `<svg width="26" height="26" viewBox="0 0 32 32">${I.proof(p)}</svg>`).join('') : o.res || '';
  const bot = (lab, inner, dn) => `<div class="k3bc"><div class="k3bl">${lab}</div><div class="k3bv${dn ? ' k3done' : ''}">${inner}</div></div>`;
  const cost = (c) => (c === 'go' ? `<svg width="30" height="30" viewBox="0 0 32 32">${I.goto()}</svg>` : `<b>${c[0]}</b><svg width="30" height="30" viewBox="0 0 32 32">${c[1] === 'gold' ? `<circle cx="16" cy="16" r="14.5" fill="#3a2a14"/><g transform="translate(5 4) scale(.7)">${I.pouch('#e8c062', '#3a2a14')}</g>` : I.lead(c[1])}</svg>`);
  return `<div class="k3 k3q${o.cls ? ' ' + o.cls : ''}">${ribbon3(o.type, t)}<div class="k3vp"><i></i><b>${o.vp}</b></div>
  <div class="k3hd"><div class="k3ti">${o.title}</div><div class="k3fl">${o.flav}</div></div>
  <div class="k3s k3m${o.mainNo ? ' k3no' : ''}"><h6>Main Quest</h6><div class="k3loc">Location: ${o.loc}<span class="k3pr">${res}</span></div><div class="k3tx">${o.main}</div></div>
  <div class="k3s"><h6>Side Quests</h6><div class="k3tx">${o.sides.map((s, i) => `<div class="k3li${o.done && o.done[i] ? ' k3ok' : ''}${o.ready && o.ready[i] ? ' k3rdy' : ''}"><b>${i + 1}.</b> ${s}</div>`).join('')}</div></div>
  <div class="k3s"><h6>Support Quest</h6><div class="k3tx">${o.sup}</div></div>
  <div class="k3s"><h6>Consequences</h6><div class="k3tx"><i>${o.story || ''}</i> <b>${o.cons}</b></div></div>
  <div class="k3bot">${[['Side Quest 1', 0, 'go'], ['Side Quest 2', 1, [2, 'r']], ['Support', 2, [3, 'p']]].map(([l, i, d]) => bot(l, cost(o.c ? o.c[i] : d), o.done && o.done[i])).join('')}</div>
  <div class="k3tabs">${o.v.map((v) => `<div><span>${v}</span></div>`).join('')}</div></div>`;
}
const medal3 = (inner, c1 = '#3a3430', c2 = '#0c0a08') => `<div class="k3med" style="--m1:${c1};--m2:${c2}"><svg width="30" height="30" viewBox="0 0 32 32">${inner}</svg></div>`;
function cardInv(o) { return `<div class="k3 k3i${o.setback ? ' k3sb' : ''}">${ribbon3(o.setback ? 'Setback' : 'Investigation', o.setback ? 'foul' : o.rc === C.red ? 'combat' : o.rc === C.blue ? 'magic' : 'diplomacy')}<div class="k3hd"><div class="k3ti">${o.title}</div></div><div class="k3art">${mapArt(o.seed, -1, 0.55)}</div><div class="k3fl k3c">${o.flav}</div><div class="k3body">${o.body}</div>${o.trait ? `<div class="k3trait">${o.trait}</div>` : ''}</div>`; }
function cardFoul(o) { return `<div class="k3 k3f">${ribbon3('Foul Fate', 'foul')}<div class="k3hd"><div class="k3ti">${o.title}</div></div>${medal3(I.skull('#e8e2f0', '#1a1620'))}<div class="k3art">${mapArt(o.seed, -1, 0.55)}</div><div class="k3fl k3c">${o.flav}</div><div class="k3body">${o.body}</div></div>`; }
function cardGood(o) { return `<div class="k3 k3g">${ribbon3('Good Fortune', 'good')}<div class="k3hd"><div class="k3ti">${o.title}</div></div>${medal3(I.crown('#f0c860'), '#5a4214', '#1a1206')}<div class="k3art">${mapArt(o.seed, -1, 0.55)}</div><div class="k3fl k3c">${o.flav}</div><div class="k3body">${o.body}</div></div>`; }
function cardDev(o) { const t = { Geralt: 'combat', Triss: 'magic', Dandelion: 'diplomacy', Yarpen: 'good' }[o.hero] || 'invest'; return `<div class="k3 k3d">${ribbon3(o.hero, t)}<div class="k3hd"><div class="k3ti">${o.title}</div><div class="k3ty">${o.type}</div></div><div class="k3art">${mapArt(o.seed || 7, -1, 0.55)}</div><div class="k3body k3big">${o.body}</div><div class="k3mk">${Array.from({ length: 3 }, (_, i) => `<span class="mrk${i < (o.m || 0) ? '' : ' e'}"></span>`).join('')}</div></div>`; }

/* ---------------- monster tokens ---------------- */
let _mid = 0;
/* Monster art: dark lit silhouettes (rim light top-left, skin texture, glowing eyes) on parchment. */
function monsterArt(shape) {
  const id = 'm' + (++_mid);
  const defs = `<filter id="${id}r" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".11" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="2.6"/></filter>
  <filter id="${id}k" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="4" seed="5" result="t"/><feDiffuseLighting in="t" lighting-color="#fff" surfaceScale="3" result="l"><feDistantLight azimuth="225" elevation="48"/></feDiffuseLighting><feComposite in="l" in2="SourceGraphic" operator="in" result="lc"/><feBlend in="SourceGraphic" in2="lc" mode="multiply"/></filter>
  <filter id="${id}b"><feGaussianBlur stdDeviation="3"/></filter><filter id="${id}g"><feGaussianBlur stdDeviation="1.6"/></filter>
  <linearGradient id="${id}d" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#5a4e44"/><stop offset=".45" stop-color="#241e1a"/><stop offset="1" stop-color="#0c0a08"/></linearGradient>
  <linearGradient id="${id}m" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#6a5e52"/><stop offset=".6" stop-color="#3a322c"/><stop offset="1" stop-color="#1a1512"/></linearGradient>`;
  const lit = (d, fill, mirror) => { const M = 'translate(200 0) scale(-1 1)'; const rim = (t) => `<path d="${d}" fill="#efe4cf" opacity=".55" transform="${t} translate(-1.6 -1.6)"/>`, body = (t) => `<path d="${d}" fill="${fill}" transform="${t}"/>`; return mirror ? rim('') + rim(M) + body('') + body(M) : rim('') + body(''); };
  const eyes = (pts, c = '#ffc060') => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="${c}" opacity=".45" filter="url(#${id}g)"/><circle cx="${x}" cy="${y}" r="1.2" fill="${c}"/>`).join('');
  const shadow = (rx, y = 140) => `<ellipse cx="100" cy="${y}" rx="${rx}" ry="6" fill="#2a2018" opacity=".5" filter="url(#${id}b)"/>`;
  if (shape === 'wolf') {
    const P = 'M53 70C66 66 82 63 100 62 112 61 122 58 130 55 136 52 142 50 148 51L151 39 155 49 158 41 160 52C166 55 172 60 178 64L188 69C191 71 191 75 188 76L177 78 170 79C166 82 160 85 155 87 150 91 146 95 144 101 142 110 141 119 142 126L146 131 135 131C134 122 133 112 131 104 129 112 129 121 129 127L131 131 121 131C120 120 120 110 118 102 106 101 94 101 80 99 80 107 82 115 84 121 85 125 86 128 88 131H77C76 126 74 121 72 116 70 110 68 105 66 101 63 107 62 114 63 120L64 131H54C54 122 52 113 51 105 49 98 47 92 47 86 40 92 32 102 24 112 21 116 15 116 16 111 20 100 28 88 38 78 43 74 48 71 53 70Z';
    return `<svg viewBox="0 0 200 150" class="m3art"><defs>${defs}</defs>${shadow(70, 136)}<g transform="translate(100 134) scale(.82) translate(-100 -134)"><g filter="url(#${id}r)"><g filter="url(#${id}k)">${lit(P, `url(#${id}d)`)}</g></g>${eyes([[168, 61]])}</g></svg>`;
  }
  if (shape === 'antler') {
    const T = [[96, 40, 78, 22, 5], [78, 22, 64, 6, 4], [64, 6, 52, 2, 2.6], [78, 22, 56, 20, 3.4], [56, 20, 40, 12, 2.4], [70, 14, 74, 1, 2.4], [86, 30, 90, 14, 2.6], [56, 20, 48, 30, 2.2], [40, 12, 30, 17, 1.8]];
    const ant = T.map(([x1, y1, x2, y2, w]) => `<path d="M${x1} ${y1}Q${(x1 + x2) / 2 + (x2 > x1 ? -4 : 4)} ${(y1 + y2) / 2} ${x2} ${y2}" stroke="#1a1512" stroke-width="${w}" fill="none" stroke-linecap="round"/><path d="M${x1 - 0.8} ${y1 - 0.8}Q${(x1 + x2) / 2 + (x2 > x1 ? -4 : 4) - 0.8} ${(y1 + y2) / 2 - 0.8} ${x2 - 0.8} ${y2 - 0.8}" stroke="#bfb3a0" stroke-width="${w * 0.35}" fill="none" stroke-linecap="round" opacity=".6"/>`).join('');
    const body = 'M92 56C84 62 80 74 82 90 84 104 88 114 88 126 88 136 86 144 84 148H116C114 144 112 136 112 126 112 114 116 104 118 90 120 74 116 62 108 56Z';
    const arm = 'M92 62C80 70 72 90 68 112L66 130 70 131 72 114C76 96 82 80 94 70Z';
    let roots = ''; for (let i = 0; i < 18; i++) { const x = 88 + (i * 37 % 24); roots += `<path d="M${x} ${60 + (i % 5) * 6}C${x - 3 + (i % 7)} 96 ${x + 3 - (i % 5)} 122 ${x - 2 + (i % 9) * 0.6} 148" stroke="${i % 3 ? '#0c0a08' : '#6a5e50'}" stroke-width="${0.5 + (i % 3) * 0.4}" fill="none" opacity=".8"/>`; }
    let moss = ''; for (let i = 0; i < 10; i++) { const x = 58 + i * 9.4; moss += `<path d="M${x} ${20 + (i % 3) * 6}c-1 6 1 10 0 ${12 + (i % 4) * 4}" stroke="#3a3a28" stroke-width=".9" fill="none" opacity=".65"/>`; }
    const claws = [[-6, 9], [-2, 12], [2, 11], [6, 8]].map(([dx, dy]) => `<path d="M68 130l${dx} ${dy}M132 130l${-dx} ${dy}" stroke="#14110e" stroke-width="1.5" stroke-linecap="round"/>`).join('');
    return `<svg viewBox="0 0 200 150" class="m3art"><defs>${defs}<linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#f2ecde"/><stop offset="1" stop-color="#8a8272"/></linearGradient></defs>${shadow(56, 146)}
    <g filter="url(#${id}r)">${ant}<g transform="translate(200 0) scale(-1 1)">${ant}</g>${moss}<g filter="url(#${id}k)">${lit(arm, `url(#${id}d)`, 1)}${lit(body, `url(#${id}d)`)}</g>${roots}${claws}</g>
    <path d="M91 36C91 29 109 29 109 36L107 52C106 60 103 64 100 64S94 60 93 52Z" fill="url(#${id}s)" stroke="#2a241c" stroke-width=".8"/>
    <path d="M93.5 40.5c1.5-1.6 4-1.4 4.6.4-.4 2-3.4 2.6-4.6-.4ZM106.5 40.5c-1.5-1.6-4-1.4-4.6.4.4 2 3.4 2.6 4.6-.4Z" fill="#0c0a08"/>${eyes([[95.8, 41], [104.2, 41]], '#b8ff8a')}
    <g transform="translate(142 12)" fill="#0e0c0a"><path d="M0 8c3-5 9-7 14-5l5-3-2 5c2 2 2 5 0 7-4 3-12 3-17-4Z"/><path d="M8 11l-2 5M12 11l1 5" stroke="#0e0c0a" stroke-width="1"/></g></svg>`;
  }
  /* fleder: crouching, wings half-spread, horned */
  const wing = 'M82 58C72 46 60 34 48 24 40 16 30 14 18 18Q30 30 10 46Q32 58 18 76Q40 80 38 98Q58 86 79 99Z';
  const body = 'M100 128L90 126C86 132 84 138 86 142L72 143 66 141 60 143 62 138C62 128 66 118 72 110 74 104 76 100 80 96 80 84 80 70 82 58 86 56 88 52 88 48L79 35 90 44C88 34 84 24 81 11 88 22 94 32 96 40L100 40Z';
  const bones = [[18, 18], [10, 46], [18, 76], [38, 98]].map(([x, y]) => `<path d="M48 24L${x} ${y}" stroke="#7a6c5e" stroke-width="1.3" opacity=".7"/><path d="M152 24L${200 - x} ${y}" stroke="#7a6c5e" stroke-width="1.3" opacity=".7"/>`).join('');
  return `<svg viewBox="0 0 200 150" class="m3art"><defs>${defs}</defs>${shadow(64, 142)}
  <g filter="url(#${id}r)"><g filter="url(#${id}k)">${lit(wing, `url(#${id}m)`, 1)}</g>${bones}<g filter="url(#${id}k)">${lit(body, `url(#${id}d)`, 1)}</g>
  <path d="M86 70C92 78 108 78 114 70M84 86C92 92 108 92 116 86M88 100C94 104 106 104 112 100" stroke="#6a5e52" stroke-width="1" fill="none" opacity=".55"/></g>
  ${eyes([[94.5, 52], [105.5, 52]], '#ff9a40')}<path d="M95 58l1.4 3.6 1.2-3M105 58l-1.4 3.6-1.2-3" stroke="#e8dcc6" stroke-width="1" fill="none"/></svg>`;
}
function monsterBig(name, kind, sword, shield, art, text, shape = 'bat') {
  const disc = (inner) => `<div class="m3disc"><svg width="30" height="30" viewBox="0 0 32 32">${inner}</svg></div>`;
  return `<div class="m3 m3${kind}"><div class="m3in"><div class="m3pic">${monsterArt(shape)}</div>
  <svg class="m3ban" viewBox="0 0 220 60"><defs><linearGradient id="bn${name}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9d9b6"/><stop offset=".6" stop-color="#c9b28a"/><stop offset="1" stop-color="#9a8058"/></linearGradient></defs>
  <path d="M8 22 30 14 30 44 8 52 18 37Z" fill="#8a7050" stroke="#3a2a18" stroke-width="1.2"/><path d="M212 22 190 14 190 44 212 52 202 37Z" fill="#8a7050" stroke="#3a2a18" stroke-width="1.2"/>
  <path d="M30 14 40 20V48L30 44ZM190 14 180 20V48L190 44Z" fill="#5a4630"/>
  <path d="M36 6C80 0 140 0 184 6V40C140 34 80 34 36 40Z" fill="url(#bn${name})" stroke="#3a2a18" stroke-width="1.4"/>
  <path d="M40 10C82 5 138 5 180 10" stroke="#fff" stroke-opacity=".35" fill="none"/>
  <text x="110" y="28" text-anchor="middle" class="m3nm">${name}</text></svg>
  <div class="m3l">${disc(I.sword())}<div class="m3n">${sword}</div></div><div class="m3r">${disc(I.shield('#1d150e', '#f6efdc'))}<div class="m3n">${shield}</div></div>
  <div class="m3tx">${text}</div></div></div>`;
}

/* ---- board4.js ---- */
/* Board pieces v4: painted-look skull, crown, wolf medallions, card backs, war track, obstacle zones, sea coins,
   hero standees. All drawings original; 100x100 art boxes unless noted. */
const B4 = (() => {
  const defs = `<defs>
  <radialGradient id="b4bone" cx=".4" cy=".3" r=".78"><stop offset="0" stop-color="#fffaf0"/><stop offset=".45" stop-color="#e6dccb"/><stop offset=".78" stop-color="#a99a84"/><stop offset="1" stop-color="#4f4337"/></radialGradient>
  <radialGradient id="b4sock" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#000"/><stop offset=".7" stop-color="#140d0a"/><stop offset="1" stop-color="#4a3c30"/></radialGradient>
  <linearGradient id="b4tooth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf4e4"/><stop offset="1" stop-color="#b3a58c"/></linearGradient>
  <radialGradient id="b4blood" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d1283a"/><stop offset=".55" stop-color="#8a0c1c"/><stop offset="1" stop-color="#3e0309"/></radialGradient>
  <filter id="b4rough" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
  <filter id="b4tex" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="9" result="n"/><feColorMatrix in="n" values="0 0 0 0 .3  0 0 0 0 .25  0 0 0 0 .2  0 0 0 .5 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
  <filter id="b4soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
  <filter id="b4soft1" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1"/></filter>
  <linearGradient id="b4gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b8"/><stop offset=".35" stop-color="#f0be4a"/><stop offset=".7" stop-color="#b9781c"/><stop offset="1" stop-color="#6a3c08"/></linearGradient>
  <linearGradient id="b4goldH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a4a10"/><stop offset=".3" stop-color="#e9b443"/><stop offset=".55" stop-color="#fff0a8"/><stop offset=".8" stop-color="#c88a26"/><stop offset="1" stop-color="#6a3c08"/></linearGradient>
  <radialGradient id="b4ruby" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ff9aa0"/><stop offset=".4" stop-color="#c0142a"/><stop offset="1" stop-color="#40020a"/></radialGradient>
  <linearGradient id="b4cop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2b07e"/><stop offset=".3" stop-color="#b8643a"/><stop offset=".55" stop-color="#e49a68"/><stop offset=".8" stop-color="#7c3a1c"/><stop offset="1" stop-color="#4a200e"/></linearGradient>
  <filter id="b4ham" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".18" numOctaves="2" seed="3" result="n"/><feDiffuseLighting in="n" surfaceScale="2.2" lighting-color="#fff" result="l"><feDistantLight azimuth="225" elevation="50"/></feDiffuseLighting><feComposite in="l" in2="SourceGraphic" operator="arithmetic" k1="1.25" k2="0" k3="0" k4="0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
  <linearGradient id="b4bz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2b0"/><stop offset=".4" stop-color="#d0904e"/><stop offset=".75" stop-color="#8a4f22"/><stop offset="1" stop-color="#3e1e08"/></linearGradient>
  <linearGradient id="b4ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#c9d6e4"/><stop offset=".75" stop-color="#6f8298"/><stop offset="1" stop-color="#26324a"/></linearGradient>
  <radialGradient id="b4slate" cx=".5" cy=".42" r=".65"><stop offset="0" stop-color="#2f4156"/><stop offset=".7" stop-color="#162131"/><stop offset="1" stop-color="#0a0f18"/></radialGradient>
  <radialGradient id="b4navy" cx=".45" cy=".35" r=".75"><stop offset="0" stop-color="#2a3d5c"/><stop offset="1" stop-color="#0b1424"/></radialGradient>
  <radialGradient id="b4dkdisc" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#2a2629"/><stop offset=".85" stop-color="#0f0d0f"/><stop offset="1" stop-color="#000"/></radialGradient>
  <radialGradient id="b4ltdisc" cx=".5" cy=".38" r=".62"><stop offset="0" stop-color="#d5d5d3"/><stop offset=".8" stop-color="#9a9a98"/><stop offset="1" stop-color="#6e6e6c"/></radialGradient>
  </defs>`;

  /* ---- skull: no jaw, deep angular orbits, broken upper teeth, harsh top-right light, smeared blood ---- */
  const SKULL = 'M50 4C30 4 16 17 15 37C14.5 45 15.5 50 17.5 53.5C19.5 56.5 19.5 59 18.5 62C19 66 22 67 25 66C27 70 31 73 34 74L35 82C37 86 42 88 50 88C58 88 63 86 65 82L66 74C69 73 73 70 75 66C78 67 81 66 81.5 62C80.5 59 80.5 56.5 82.5 53.5C84.5 50 85.5 45 85 37C84 17 70 4 50 4Z';
  const ORB_L = 'M21.5 45C21 38.5 26.5 35 33.5 35.5C40.5 36 45 39.5 44.8 46.5C44.5 53.5 41 58.5 34 58.8C27 59 22 53 21.5 45Z';
  const ORB_R = 'M78.5 45C79 38.5 73.5 35 66.5 35.5C59.5 36 55 39.5 55.2 46.5C55.5 53.5 59 58.5 66 58.8C73 59 78 53 78.5 45Z';
  const TEETH = [[36.5, 3.4, 6.5], [40.2, 3.6, 7.5], [44, 3.8, 8], [48, 3.8, 5], [52.2, 3.8, 8.4], [56.2, 3.6, 7.2], [60, 3.4, 3.5], [63.4, 3, 6]];
  const skull = (blood = true) => `<g>
    <defs><radialGradient id="b5bone" cx=".66" cy=".24" r=".9"><stop offset="0" stop-color="#fffaf0"/><stop offset=".28" stop-color="#e6dac4"/><stop offset=".58" stop-color="#9c8d78"/><stop offset=".82" stop-color="#4e4234"/><stop offset="1" stop-color="#1a140e"/></radialGradient><linearGradient id="b5tooth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8cdb4"/><stop offset="1" stop-color="#7a6a52"/></linearGradient>
    <radialGradient id="b5orb" cx=".5" cy=".4" r=".62"><stop offset="0" stop-color="#000"/><stop offset=".6" stop-color="#050302"/><stop offset=".9" stop-color="#2a2018"/><stop offset="1" stop-color="#5a4c3c"/></radialGradient>
    <filter id="b5grime" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".22" numOctaves="4" seed="11" result="n"/><feColorMatrix in="n" values="0 0 0 0 .18  0 0 0 0 .13  0 0 0 0 .09  0 0 0 1.6 -.55"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs>
    <ellipse cx="50" cy="91" rx="28" ry="4.5" fill="#000" opacity=".5" filter="url(#b4soft)"/>
    <path d="${SKULL}" fill="url(#b5bone)" stroke="#1a130e" stroke-width="1.1"/>
    <path d="${SKULL}" fill="#000" filter="url(#b5grime)" opacity=".6"/>
    <clipPath id="b5sk"><path d="${SKULL}"/></clipPath>
    <g clip-path="url(#b5sk)">
      <linearGradient id="b5side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".75"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
      <rect x="0" y="0" width="100" height="100" fill="url(#b5side)"/>
      <ellipse cx="62" cy="18" rx="16" ry="10" fill="#fffdf6" opacity=".55" filter="url(#b4soft)"/>
      <path d="M34 9C38 12 36 15 40 17C44 19 42 22 46 23C50 24 49 27 53 27" stroke="#3a2c20" stroke-width=".9" fill="none" opacity=".75"/>
      <path d="M16 54C20 55 24 58 26 63M84 54C80 55 76 58 74 63" stroke="#2a1e16" stroke-width="1.6" fill="none" opacity=".6"/>
      <path d="M48 52L50 56L52 52" stroke="#fffaf0" stroke-width="1" fill="none" opacity=".6"/><path d="M58 41C63 37.5 70 36.5 76 38.5" stroke="#fffaf0" stroke-width="1.6" fill="none" opacity=".55" filter="url(#b4soft1)"/>
      <ellipse cx="17" cy="50" rx="7" ry="13" fill="#1a120c" opacity=".55" filter="url(#b4soft)"/><ellipse cx="84" cy="50" rx="5" ry="11" fill="#1a120c" opacity=".35" filter="url(#b4soft)"/>
      <ellipse cx="28" cy="70" rx="7" ry="5" fill="#1a120c" opacity=".6" filter="url(#b4soft)"/><ellipse cx="72" cy="70" rx="7" ry="5" fill="#1a120c" opacity=".45" filter="url(#b4soft)"/>
      <ellipse cx="30" cy="36" rx="14" ry="4" fill="#2a1e16" opacity=".55" filter="url(#b4soft1)"/><ellipse cx="70" cy="36" rx="14" ry="4" fill="#2a1e16" opacity=".4" filter="url(#b4soft1)"/>
      <path d="M66 8L63 16L67 21L62 29" stroke="#1a120c" stroke-width="1.1" fill="none" opacity=".8"/><path d="M63 16L58 18" stroke="#1a120c" stroke-width=".8" fill="none" opacity=".7"/>
      ${blood ? `<g style="mix-blend-mode:multiply">
        <g filter="url(#b4soft1)"><path d="M14 32C16 18 26 8 38 5C40 9 37 12 40 16C38 20 42 23 39 27C37 31 41 34 38 38C34 37 30 39 27 42C24 46 21 52 18 56C15 49 13 40 14 32Z" fill="#8a1a22" opacity=".5"/></g>
        <g filter="url(#b4rough)"><path d="M16 30C19 19 27 11 37 8C40 12 38 17 41 21C38 23 34 23 31 27C27 31 23 35 19 41C17 38 15 35 16 30Z" fill="#7d0816" opacity=".8"/>
        <path d="M26 14C29 11 33 10 36 10C34 13 35 16 32 18C29 17 27 17 26 14Z" fill="#5a020a" opacity=".7"/>
        <path d="M31 26C30 31 32 35 30 41M36 23C36 28 34 32 35 37M43 28C44 34 42 39 44 44M20 42C19 47 21 51 19 57M24 60C23 64 25 67 24 71" stroke="#6a040e" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".85"/>
        <path d="M49 6C53 8 54 12 52 15C50 18 53 21 51 24" stroke="#8a0a18" stroke-width="2.2" fill="none" opacity=".6"/>
        <circle cx="55" cy="21" r="1.3" fill="#6a040e"/><circle cx="22" cy="26" r="3" fill="#3a0206" opacity=".6"/><circle cx="57" cy="12" r="1" fill="#6a040e"/></g></g>` : ''}
    </g>
    <path d="${ORB_L}" fill="url(#b5orb)"/><path d="${ORB_R}" fill="url(#b5orb)"/>
    <path d="M45 44C47 47 47.5 52 46 56M55 44C53 47 52.5 52 54 56" stroke="#2a1e16" stroke-width="1.6" fill="none" opacity=".5"/>
    <path d="M50 57C46.5 61 44 67 45 72C46 74.5 48.5 74 50 71C51.5 74 54 74.5 55 72C56 67 53.5 61 50 57Z" fill="#080504"/><path d="M50 60V71" stroke="#3a2e24" stroke-width="1"/>
    <path d="M34 75Q50 79 66 75L65 80Q50 83 35 80Z" fill="#3a2a1e"/>
    ${TEETH.map(([x, w, h]) => `<path d="M${x} 77.5h${w}v${h - 1.4}q0 1.4-1.4 1.4h-${w - 2.8}q-1.4 0-1.4-1.4z" fill="url(#b5tooth)" stroke="#1a120c" stroke-width=".7"/>`).join('')}
    <path d="M35 77Q50 80.5 66 77" stroke="#1a120c" stroke-width="1.2" fill="none"/>
  </g>`;

  /* ---- gold crown with rubies ---- */
  const crown = () => `<g>
    <ellipse cx="50" cy="80" rx="36" ry="6" fill="#000" opacity=".4" filter="url(#b4soft)"/>
    <path d="M22 54Q50 38 78 54Q50 62 22 54Z" fill="#5a0a14"/><path d="M30 52Q50 44 70 52" stroke="#8a1a26" stroke-width="3" fill="none"/>
    <path d="M18 70L13 34L25 47L32 23L41 45L50 18L59 45L68 23L75 47L87 34L82 70Q50 80 18 70Z" fill="url(#b4gold)" stroke="#5a3408" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M18 70L13 34L25 47L32 23L41 45L50 18L59 45L68 23L75 47L87 34L82 70Q50 80 18 70Z" fill="#000" filter="url(#b4tex)" opacity=".6"/>
    <path d="M15 38L19 64M32 27L30 60M50 22L50 62M68 27L70 60M85 38L81 64" stroke="#fff6c8" stroke-opacity=".45" stroke-width="1.2"/>
    <path d="M17 62Q50 72 83 62L82 73Q50 83 18 73Z" fill="url(#b4goldH)" stroke="#5a3408" stroke-width="1"/>
    <path d="M18 64.5Q50 74.5 82 64.5" stroke="#fff6c8" stroke-opacity=".7" stroke-width=".8" fill="none"/>
    ${[[13, 32], [32, 21], [50, 16], [68, 21], [87, 32]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.8" fill="url(#b4gold)" stroke="#5a3408" stroke-width=".8"/><circle cx="${x - 1.2}" cy="${y - 1.3}" r="1.2" fill="#fff" opacity=".8"/>`).join('')}
    ${[[32, 69.5, 4.2], [50, 73, 5], [68, 69.5, 4.2]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .8}" fill="url(#b4ruby)" stroke="#3a0208" stroke-width=".7"/><ellipse cx="${x - r * .35}" cy="${y - r * .3}" rx="${r * .3}" ry="${r * .2}" fill="#fff" opacity=".85"/>`).join('')}
    ${[[32, 38], [50, 33], [68, 38]].map(([x, y]) => `<path d="M${x} ${y - 4}L${x + 3} ${y}L${x} ${y + 4}L${x - 3} ${y}Z" fill="url(#b4ruby)" stroke="#3a0208" stroke-width=".5"/>`).join('')}
  </g>`;

  /* ---- wolf medallion: cast-metal relief lit by an SVG lighting filter. Wolf head in profile facing left,
     jaws open in a snarl, hollow ear breaking the rim, mane sweeping round in a crescent of blades ---- */
  const W7 = {
    ear: 'M53 23.5C56 16 61 9 67 2C69 10 70.5 18 70 27.5C66 25 59 23.5 53 23.5Z',
    head: 'M12.5 40.5C12 38.5 13 37 15 36.6C20 35.6 26 34.4 31 33C34 32.2 36.5 31 38.5 29.5C42 26.5 47 23.8 53 22.6L54.5 22.3C60 21.5 66 23 70.5 27.5C74 31.5 75 37 73.5 42C72 48 68 54 63 58C59.5 57 55.5 55.6 52 54.5C49 53.2 46.5 52 44 51C40 50.2 36 49.4 32 48.4C29 47.7 26.5 47 24.5 46C22.5 45.2 20.5 45.6 18.5 45.8C16 46 14 45.2 13 43.8C12.4 42.8 12.3 41.6 12.5 40.5Z',
    jaw: 'M44 51.5C38 53.5 31 56 24.5 58.4C22.6 59.1 21.4 60.2 21.6 61.6C25 62.8 30 63 35 62.2C42 61 48.5 58.6 54 55.2C51 53.6 47.5 52.3 44 51.5Z',
    ruff: 'M52 54C57 57 61 61 63 66L58.5 73C56 67 52 62 47.5 58Z',
    mane: ['M66 22C80 27 89 40 88.5 56C88 71 80 82 66 89C61 91.5 56 93 50 94C60 88 68 81 73 72C79 61 79 47 74 37C72 32 69 26 66 22Z',
      'M74 40C80 50 81 62 76 72C71 81 62 87 52 90.5C58 85 64 79 67 72C71 64 73 52 74 40Z',
      'M70 52C73 61 72 70 67 77C62 83 55 87 46 89.5C52 84 58 78 61 72C64 66 67 59 70 52Z',
      'M62 58C65 65 64 72 60 78C57 82 52 85 44 87C50 81 54 76 56 70C58 66 60 62 62 58Z'],
    tufts: '',
    grooves: ['M28 34.2C29 35.8 29.2 37.4 28.6 38.8', 'M32.4 32.8C33.6 34.6 33.8 36.6 33.2 38.4', 'M39 29.6C44 26.6 49 25.6 54 26.4', 'M42 37.2C45.5 36.6 48.5 35.6 51 33.8',
      'M21 42.6C26 43.6 31 44.8 37 46.6', 'M16.8 36.9C17.6 38.3 17.4 39.9 16.4 41.1',
      'M50 37C56 40 61 44 64 50', 'M48 42C53 45 57 49 59 54', 'M56 32C62 35 67 39 70 45', 'M60 25C65 27 69 31 71 36',
      'M70 28C79 36 84 46 84 57', 'M74 40C80 50 81 62 76 72C71 81 62 87 52 90.5', 'M70 52C73 61 72 70 67 77C62 83 55 87 46 89.5', 'M62 58C65 65 64 72 60 78C57 82 52 85 44 87'],
    nose: 'M12.4 40C12.2 38.2 13.4 37 15.2 36.8C16.6 37.6 16.8 39.4 15.8 40.6C14.6 41.2 13.2 41 12.4 40Z',
    eye: 'M40.5 35.2C43.6 33 47 31.6 51 31C49.6 33.6 46 35.4 40.5 35.2Z',
    hollow: 'M57 21C60 15.5 63 11 66 7C67 13 67.6 18.5 67.2 24C64 22.6 60.5 21.6 57 21Z',
    mouth: 'M14 45C24 47 34 49 44 51.3C36 54.2 29 56.8 23 59C19 55 16 50 14 45Z',
    teeth: 'M13.6 44.4L14.4 46.8L15.4 44.8ZM15.8 45.2L16.6 47.4L17.4 45.4ZM19 45.6C19.6 49 20.6 52 21.6 54.6C22.6 51.5 23.2 48.6 23.4 46ZM26 46.8L27.2 49.8L28.6 47.2ZM30.4 47.8L31.6 50.6L33 48.2ZM35 48.8L36 51.2L37.4 49.2Z'
      + 'M23.6 58.6C24 56 24.6 53.4 25.6 51.4C26.4 54 27 56.2 27.4 58ZM21.8 59.6L22.4 57.6L23.2 59.2ZM30 57L31 54.8L32.2 56.4ZM34.6 55.4L35.6 53.2L36.8 54.8Z',
  };
  /* relief filter: the drawing's brightness is its height (white = raised, grey grooves = channels); colour = one flat metal tone */
  const embF = (id, col) => `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
      <feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="hA"/>
      <feGaussianBlur in="hA" stdDeviation=".55" result="bE"/><feGaussianBlur in="hA" stdDeviation="2.2" result="bV"/>
      <feComposite in="bE" in2="bV" operator="arithmetic" k1="0" k2=".62" k3=".5" k4="0" result="b0"/>
      <feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .6 0 0 0 0" result="na"/>
      <feComposite in="b0" in2="na" operator="arithmetic" k1="0" k2="1" k3=".045" k4="0" result="b"/>
      <feDiffuseLighting in="b" surfaceScale="5" diffuseConstant="1.25" lighting-color="#fff" result="d"><feDistantLight azimuth="225" elevation="42"/></feDiffuseLighting>
      <feSpecularLighting in="b" surfaceScale="5" specularConstant=".6" specularExponent="16" lighting-color="#fff" result="s"><feDistantLight azimuth="225" elevation="42"/></feSpecularLighting>
      <feFlood flood-color="${col}" result="c"/>
      <feComposite in="d" in2="c" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="m"/>
      <feComposite in="s" in2="m" operator="arithmetic" k1="0" k2=".7" k3="1" k4="0" result="ms"/>
      <feComposite in="ms" in2="SourceAlpha" operator="in"/></filter>`;
  const W7DEFS = `<filter id="w7sh" x="-10%" y="-10%" width="125%" height="125%"><feDropShadow dx="1.1" dy="1.7" stdDeviation="1.1" flood-color="#000" flood-opacity=".75"/></filter>`;
  /* the relief alone (no disc): base = metal mid tone, eye = glint colour */
  const wolfRelief = (base, eye, tooth = '#e6dccb') => {
    const fid = 'w7e' + base.slice(1);
    return `<defs>${embF(fid, base)}</defs><g filter="url(#w7sh)"><g filter="url(#${fid})">
      <g fill="#fff">${W7.mane.map((d) => `<path d="${d}"/>`).join('')}<path d="${W7.ruff}"/><path d="${W7.ear}"/><path d="${W7.jaw}"/><path d="${W7.head}"/></g>
      <g fill="none" stroke="#6e6e6e" stroke-width=".8" stroke-linecap="round">${W7.grooves.map((d) => `<path d="${d}"/>`).join('')}</g>
      <path d="${W7.hollow}" fill="#9a9a9a"/><path d="${W7.eye}" fill="#3a3a3a"/></g></g>
      <clipPath id="w7clip">${W7.mane.map((d) => `<path d="${d}"/>`).join('')}<path d="${W7.ruff}"/><path d="${W7.ear}"/><path d="${W7.jaw}"/><path d="${W7.head}"/></clipPath>
      <radialGradient id="w7vol" cx=".38" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
      <g clip-path="url(#w7clip)"><rect x="5" y="0" width="90" height="98" fill="url(#w7vol)"/></g>
      <path d="${W7.mouth}" fill="#0a0604" opacity=".93"/>
      <path d="${W7.teeth}" fill="${tooth}" stroke="#2a2018" stroke-width=".3" stroke-linejoin="round"/>
      <path d="${W7.nose}" fill="#0a0604" opacity=".75"/>
      <path d="M42.4 34.7C45 33.3 47.6 32.4 50 32C48.6 33.6 46 34.7 42.4 34.7Z" fill="${eye}"/><circle cx="46.6" cy="33.4" r=".55" fill="#fff"/>`;
  };
  const WOLF = W7.head; /* kept for callers that only need the outline */
  const wolf = (metal = 'bz') => {
    const M = metal === 'bz' ? { rim: '#d49a62', base: '#c88a50', f0: '#6e4220', f1: '#2a1406', eye: '#ffd36a', tooth: '#f0d2a4' } : { rim: '#d2dbe6', base: '#b4c0ce', f0: '#5e6a7c', f1: '#161c28', eye: '#bfe6ff', tooth: '#e8eef5' };
    const k = 'w7' + metal;
    return `<g><defs>${W7DEFS}<radialGradient id="${k}f" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="${M.f0}"/><stop offset="1" stop-color="${M.f1}"/></radialGradient></defs>
      <circle cx="50" cy="52" r="48" fill="#000" opacity=".55" filter="url(#b4soft)"/>
      <defs>${embF(k + 'rim', M.rim)}</defs><g filter="url(#${k}rim)"><path d="M50 3A47 47 0 1 1 49.99 3ZM50 8.5A41.5 41.5 0 1 0 50.01 8.5Z" fill="#fff" fill-rule="evenodd"/></g>
      <circle cx="50" cy="50" r="41.5" fill="url(#${k}f)"/><circle cx="50" cy="50" r="41.5" fill="#fff" filter="url(#b4ham)" opacity=".5" style="mix-blend-mode:multiply"/>
      <circle cx="50" cy="50" r="41.5" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="1.4"/>
      ${wolfRelief(M.base, M.eye, M.tooth)}</g>`;
  };

  /* ---- sun on a shield (war track centre) ---- */
  const sunShield = () => {
    let rays = '';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, b = a + 0.2; const P = (r, aa) => `${(50 + Math.cos(aa) * r).toFixed(1)} ${(48 + Math.sin(aa) * r).toFixed(1)}`; rays += `M${P(14, a - 0.13)}Q${P(21, a + 0.14)} ${P(27, b)}Q${P(20, a + 0.26)} ${P(14, a + 0.13)}Z`; }
    const SH = 'M16 10H84V48C84 70 70 84 50 94C30 84 16 70 16 48Z';
    return `<g><path d="${SH}" fill="#000" opacity=".5" transform="translate(0 3)" filter="url(#b4soft)"/><path d="${SH}" fill="url(#b4navy)"/>
      <clipPath id="b4ssh"><path d="${SH}"/></clipPath><g clip-path="url(#b4ssh)" opacity=".18" stroke="#c9d3e4" stroke-width="1.2"><path d="M10 6L92 96M92 6L8 98"/></g>
      <path d="${SH}" fill="none" stroke="url(#b4gold)" stroke-width="3.2"/><path d="M20 14H80V48C80 67 68 79 50 88C32 79 20 67 20 48Z" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="1"/>
      <path d="${rays}" fill="#d6dbe4" opacity=".95"/><circle cx="50" cy="48" r="9.5" fill="none" stroke="#d6dbe4" stroke-width="3.2"/></g>`;
  };

  /* ---- coin (sea-route cost) ---- */
  const coin = () => `<g><circle cx="51" cy="54" r="46" fill="#000" opacity=".5" filter="url(#b4soft)"/>
    <circle cx="50" cy="50" r="46" fill="url(#b4goldH)" stroke="#4a2a06" stroke-width="2.5"/>
    ${Array.from({ length: 36 }, (_, i) => { const a = i / 36 * 6.283; return `<circle cx="${(50 + Math.cos(a) * 41).toFixed(1)}" cy="${(50 + Math.sin(a) * 41).toFixed(1)}" r="1.6" fill="#6a3c08" opacity=".7"/>`; }).join('')}
    <circle cx="50" cy="50" r="35" fill="url(#b4gold)" stroke="#6a3c08" stroke-width="1.6"/>
    <g transform="translate(18 16) scale(.64)" opacity=".85"><path d="M18 70L13 34L25 47L32 23L41 45L50 18L59 45L68 23L75 47L87 34L82 70Q50 80 18 70Z" fill="#c9861e" stroke="#6a3c08" stroke-width="2.5" stroke-linejoin="round"/><path d="M17 62Q50 72 83 62L82 73Q50 83 18 73Z" fill="#a86a12" stroke="#6a3c08" stroke-width="2"/></g>
    <path d="M22 36A32 32 0 0 1 60 17" stroke="#fffbe0" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/></g>`;

  /* ---- card back: copper frame, damask field, emblem in a disc ---- */
  const damask = (id, bg, ink) => `<pattern id="${id}" width="30" height="40" patternUnits="userSpaceOnUse"><rect width="30" height="40" fill="${bg}"/><g fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round">
    <path d="M15 2C8 7 7 14 12 19C15 22 15 25 12 28C9 31 9 36 15 38M15 2C22 7 23 14 18 19C15 22 15 25 18 28C21 31 21 36 15 38"/>
    <path d="M12 19C5 17 2 22 5 25C7.5 27.5 10 24.5 8.5 23M18 19C25 17 28 22 25 25C22.5 27.5 20 24.5 21.5 23"/>
    <path d="M0 2C4 5 4 10 0 13M30 2C26 5 26 10 30 13M0 38C4 35 4 30 0 27M30 38C26 35 26 30 30 27"/><circle cx="15" cy="10" r="1.4" fill="${ink}"/></g></pattern>`;
  let cbN = 0;
  const cardBack = (kind, w = 54, h = 76, discard = false) => {
    const k = 'cb' + (++cbN), ff = kind === 'ff', r = w * 0.3, cx = w / 2, cy = h / 2, f = Math.max(3, w * 0.075);
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}<defs>${damask(k + 'd', ff ? '#141316' : '#e6e6e4', ff ? '#2c292e' : '#ffffff')}
      <radialGradient id="${k}v" cx=".5" cy=".5" r=".7"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${ff ? .6 : .32}"/></radialGradient></defs>
      <rect width="${w}" height="${h}" rx="2.5" fill="url(#b4cop)"/><rect width="${w}" height="${h}" rx="2.5" fill="#fff" filter="url(#b4ham)" opacity=".55" style="mix-blend-mode:multiply"/>
      <rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="2" fill="none" stroke="#2a1006" stroke-width="1"/>
      <rect x="${f}" y="${f}" width="${w - 2 * f}" height="${h - 2 * f}" fill="url(#${k}d)"/><rect x="${f}" y="${f}" width="${w - 2 * f}" height="${h - 2 * f}" fill="url(#${k}v)"/>
      <rect x="${f}" y="${f}" width="${w - 2 * f}" height="${h - 2 * f}" fill="none" stroke="#2a1006" stroke-width="1"/>
      <circle cx="${cx}" cy="${cy + 1}" r="${r + 1.5}" fill="#000" opacity=".5" filter="url(#b4soft1)"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${ff ? 'url(#b4dkdisc)' : 'url(#b4ltdisc)'}" stroke="${ff ? '#3a3438' : '#8a8a88'}" stroke-width="1"/>
      <g transform="translate(${cx - r * 0.9} ${cy - r * 0.92}) scale(${r * 1.8 / 100})">${ff ? skull() : crown()}</g>
      ${discard ? `<path d="M${w} 0V${h}H0Z" fill="#000" opacity=".86"/><path d="M${w} 0L0 ${h}" stroke="#2a1006" stroke-width="1.2"/>` : ''}</svg>`;
  };

  /* ---- war track: inverted pentagon, five spaces clockwise from the top ---- */
  const warTrack = (at = 1, size = 150) => {
    const c = [100, 92], R = 98, V = [90, 162, 234, 306, 18].map((d) => [c[0] + R * Math.cos(d * Math.PI / 180), c[1] + R * Math.sin(d * Math.PI / 180)]);
    const poly = (k) => V.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k].map((v) => v.toFixed(1)).join(',')).join(' ');
    const edges = [[2, 3], [3, 4], [4, 0], [0, 1], [1, 2]]; /* top, upper right, lower right, lower left, upper left */
    const S = edges.map(([a, b]) => { const mx = (V[a][0] + V[b][0]) / 2, my = (V[a][1] + V[b][1]) / 2; return [c[0] + (mx - c[0]) * 0.64, c[1] + (my - c[1]) * 0.64]; });
    const kinds = ['ff', 'bz', 'ff', 'ag', 'ff'];
    let s = `<svg width="${size}" height="${size * 0.97}" viewBox="-4 2 208 196">${defs}
      <polygon points="${poly(1)}" fill="#000" opacity=".55" transform="translate(0 4)" filter="url(#b4soft)"/>
      <polygon points="${poly(1)}" fill="url(#b4cop)" stroke="#2a1006" stroke-width="1.5" stroke-linejoin="round"/><polygon points="${poly(1)}" fill="#fff" filter="url(#b4ham)" opacity=".5" style="mix-blend-mode:multiply"/>
      <polygon points="${poly(0.92)}" fill="url(#b4slate)" stroke="#1a0a04" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="${poly(0.92)}" fill="#000" filter="url(#b4tex)" opacity=".7"/>
      <ellipse cx="128" cy="70" rx="34" ry="18" fill="#7a0a18" opacity=".22" filter="url(#b4soft)" transform="rotate(-20 128 70)"/>`;
    V.forEach(([x, y]) => { const ix = c[0] + (x - c[0]) * 0.9, iy = c[1] + (y - c[1]) * 0.9; s += `<path d="M${c[0]} ${c[1]}L${ix.toFixed(1)} ${iy.toFixed(1)}" stroke="#1a0a04" stroke-width="4"/><path d="M${c[0]} ${c[1]}L${ix.toFixed(1)} ${iy.toFixed(1)}" stroke="url(#b4cop)" stroke-width="2.2"/>`; });
    V.forEach(([x, y]) => { const px = c[0] + (x - c[0]) * 0.6, py = c[1] + (y - c[1]) * 0.6, a = Math.atan2(y - c[1], x - c[0]) * 180 / Math.PI + 90; s += `<g transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${a.toFixed(1)})"><path d="M-7 -6L7 -6L8 4L0 9L-8 4Z" fill="url(#b4cop)" stroke="#2a1006" stroke-width="1"/><path d="M-3.5 0L0 3L3.5 0" stroke="#2a1006" stroke-width="1.4" fill="none"/></g>`; });
    s += `<g transform="translate(${c[0] - 24} ${c[1] - 25}) scale(.48)">${sunShield()}</g>`;
    S.forEach(([x, y], i) => {
      const k = kinds[i], on = i === at;
      s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${on ? `<circle r="27" fill="#ffd66a" opacity=".55" filter="url(#b4soft)"/><circle r="24" fill="none" stroke="#ffe7a0" stroke-width="2.6"/>` : ''}
        ${k === 'ff' ? `<g transform="translate(-21 -22) scale(.42)">${skull()}</g>` : `<g transform="translate(-21 -21) scale(.42)">${wolf(k)}</g>`}</g>`;
    });
    return s + '</svg>';
  };

  /* ---- region symbols ---- */
  const SYM = { red: 'M0 -8l8 8-8 8-8-8z', gray: 'M0 -8L8 7H-8z', purple: 'M-7 -7H7L0 0 7 7H-7L0 0z', blue: 'M0 -8L8 7H-8z M0 -3L3.500 4H-3.500z', yellow: 'M0 8L8 -7H-8z', green: 'M0 8L8 -7H-8z M0 3L3.500 -4H-3.500z' };

  /* ---- obstacle zone: arched outline + copper star medallion (the foul-fate space) + region ribbon ---- */
  const TIER = { bronze: ['#ffd2a0', '#c27a40', '#6a3412', '#2a1206'], silver: ['#ffffff', '#b9c8d8', '#5c6e84', '#161e2c'], gold: ['#fff6c0', '#e8b23c', '#8a5a10', '#2e1c02'] };
  const TOK = 'M9 82.5V34.5C9 20 18.5 10.5 32 10.5H56C68.5 10.5 76.5 20 76.5 34.5V82.5Z', TIN = 'M13.5 78V35C13.5 23.5 21 15 32.5 15H55.5C66 15 72 23.5 72 35V78Z';
  let tkN = 0;
  /* a monster token filling the zone: tier-metal arch; face down = wolf relief, face up = art + sword/shield */
  const token = (tier, up, dx = 0, dy = 0) => {
    const T = TIER[tier], k = 'tk' + (++tkN);
    let inner;
    if (up) {
      const art = monsterArt(up.shape || 'bat').replace(/<svg viewBox="0 0 200 150" class="m3art">/, '<svg x="0" y="8" width="86" height="64" viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice">');
      const chip = (x, sym, n) => `<g transform="translate(${x} 70)"><rect x="-12" y="-8" width="24" height="15" rx="7.5" fill="#0b0b0d" stroke="${T[1]}" stroke-width="1"/><g transform="translate(-10.5 -6.5) scale(.12)">${F5.SYM[sym]('#f4ecd8')}</g><text x="6" y="4.2" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="11" fill="#f4ecd8">${n}</text></g>`;
      inner = `<clipPath id="${k}c"><path d="${TIN}"/></clipPath><g clip-path="url(#${k}c)"><rect width="86" height="90" fill="#1a1612"/>${art}<rect y="60" width="86" height="30" fill="#000" opacity=".55"/></g>${chip(31, 'sword', up.sw)}${chip(55, 'shield', up.sh)}`;
    } else {
      inner = `<path d="${TIN}" fill="url(#${k}f)"/><path d="${TIN}" fill="#000" filter="url(#b4tex)" opacity=".55"/>
        <g transform="translate(10.5 15) scale(.66)"><defs>${W7DEFS}</defs>${wolfRelief(T[1], '#ffd66a', T[0])}</g>`;
    }
    return `<g transform="translate(${dx} ${dy})"><defs><linearGradient id="${k}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${T[0]}"/><stop offset=".5" stop-color="${T[1]}"/><stop offset="1" stop-color="${T[2]}"/></linearGradient>
      <radialGradient id="${k}f" cx=".45" cy=".35" r=".8"><stop offset="0" stop-color="${T[2]}"/><stop offset="1" stop-color="${T[3]}"/></radialGradient></defs>
      <path d="${TOK}" fill="#000" opacity=".6" transform="translate(1.5 2.5)" filter="url(#b4soft1)"/>
      <path d="${TOK}" fill="url(#${k}r)" stroke="${T[3]}" stroke-width="1"/><path d="${TOK}" fill="#fff" filter="url(#b4ham)" opacity=".45" style="mix-blend-mode:multiply"/>
      ${inner}<path d="${TIN}" fill="none" stroke="${T[3]}" stroke-width="1"/><path d="M11 34C11 22 19 13 31 12.5" stroke="#fff" stroke-opacity=".55" stroke-width="1.2" fill="none"/></g>`;
  };

  /* ---- obstacle zone: arched outline (a monster token fills it) + copper star medallion (the foul-fate space) + region ribbon ---- */
  const zone = (reg, col, fate, stack = []) => {
    const w = 100, h = 90, star = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.283 - Math.PI / 2, r = i % 2 ? 12.5 : 18; return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`; }).join(' ');
    const lt = reg === 'gray' ? '#eef1f4' : col, n = stack.length;
    const toks = stack.map((t, i) => token(t[0], t[1], -(n - 1 - i) * 3.5, -(n - 1 - i) * 3.5)).join('');
    return `<svg class="zsvg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" overflow="visible">${defs}
      <path d="M5 86V34C5 17 16 7 32 7H56C70 7 80 17 80 34V86Z" fill="#05080c" opacity=".55"/>
      <path d="M5 86V34C5 17 16 7 32 7H56C70 7 80 17 80 34V86Z" fill="none" stroke="${lt}" stroke-width="5" opacity=".35" filter="url(#b4soft1)"/>
      <path d="M5 86V34C5 17 16 7 32 7H56C70 7 80 17 80 34V86Z" fill="none" stroke="${lt}" stroke-width="2.4"/>
      ${toks}
      ${n > 1 ? `<g transform="translate(15 76)"><circle r="8" fill="#0b0b0d" stroke="${lt}" stroke-width="1.6"/><text y="4" text-anchor="middle" font-family="Inter" font-weight="700" font-size="11" fill="#fff">${n}</text></g>` : ''}
      <g transform="translate(80 22)">
        <path d="M-7.5 8H7.5V48L0 41L-7.5 48Z" fill="${col}" stroke="#1a1208" stroke-width="1"/>
        <path d="M-5 11H-3V44" stroke="#fff" stroke-opacity=".35" stroke-width="1" fill="none"/><path d="M5 11V45" stroke="#000" stroke-opacity=".35" stroke-width="2" fill="none"/>
        <g transform="translate(0 27) scale(.55)" fill="#1a1208" opacity=".75"><path d="${SYM[reg]}"/></g><path d="M-4 35L0 38L4 35" stroke="#1a1208" stroke-width="1.2" fill="none" opacity=".7"/>
        <polygon points="${star}" fill="#000" opacity=".5" transform="translate(0 2)" filter="url(#b4soft1)"/><polygon points="${star}" fill="url(#b4cop)" stroke="#2a1006" stroke-width="1" stroke-linejoin="round"/>
        <circle r="11.5" fill="#100c0c" stroke="#2a1006" stroke-width="1"/>
        <g transform="translate(-10 -10.3) scale(.2)" opacity="${fate ? 1 : .28}">${skull(fate)}</g>
        ${fate ? `<circle r="11.5" fill="none" stroke="#ff5a66" stroke-width="1.4" opacity=".8"/>` : ''}
      </g></svg>`;
  };

  /* ---- hero standee on the map (map units): big medallion on a hero-coloured pin, name plate ---- */
  const standee = (id, x, y, active, r = 34) => {
    const h = HERO[id], my = -48 - r, pw = Math.max(r < 34 ? 90 : 100, Math.round(h.name.length * (r < 34 ? 11.4 : 15.2) + 16));
    return `<g transform="translate(${x} ${y})">
      <ellipse cx="0" cy="2" rx="20" ry="6" fill="#000" opacity=".7" filter="url(#b4soft)"/>
      <path d="M-11 -24L0 1L11 -24Z" fill="${h.col}" stroke="#120a04" stroke-width="2" stroke-linejoin="round"/>
      <g transform="translate(0 ${my})">${active ? `<circle r="${r + 18}" fill="${h.col}" opacity=".6" filter="url(#b4soft)"/>` : ''}<circle r="${r + 10}" fill="#000" opacity=".55" transform="translate(0 4)" filter="url(#b4soft1)"/><circle r="${r + 9}" fill="${h.col}" stroke="#120a04" stroke-width="2"/><circle r="${r + 7}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.2"/>${pawn2(id, r, false)}</g>
      <g transform="translate(0 -30)"><rect x="${-pw / 2}" y="-15" width="${pw}" height="28" rx="6" fill="#140d06" stroke="${h.col}" stroke-width="3"/><text y="${r < 34 ? 5.5 : 6.5}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="${r < 34 ? 15 : 20}" fill="#fff4dc">${h.name}</text></g>
    </g>`;
  };

  return { defs, skull, crown, wolf, sunShield, coin, cardBack, warTrack, zone, token, standee, SYM };
})();
/* obstacle zones column (HTML): arched zone art + monster tokens stacked inside */
function zonesHTML4() {
  const Z = [['gray', [['bronze', 0]], 0], ['purple', [['bronze', 0], ['silver', 0]], 0], ['red', [['bronze', 0]], 1], ['blue', [], 1], ['yellow', [['silver', { shape: 'wolf', sw: 3, sh: 2 }]], 0], ['green', [['gold', 0]], 0]];
  return Z.map(([r, ms, f]) => `<div class="zone4">${B4.zone(r, REG[r], f, ms)}</div>`).join('');
}
function decksHTML4(ff = 31, gf = 17, ffd = 4, gfd = 2) {
  const pile = (kind, n, disc) => `<div class="pile4">${B4.cardBack(kind, 58, 82, disc)}<span class="dkn4">${n}</span></div>`;
  return `<div class="dk4">${pile('ff', ff)}${pile('ff', ffd, true)}</div><div class="wt4">${B4.warTrack(1, 128)}</div><div class="dk4">${pile('gf', gf)}${pile('gf', gfd, true)}</div>`;
}
/* ---- small tokens (svg strings, s = pixel size) ---- */
const HEART_P = 'M50 86C22 66 10 50 10 34C10 22 19 13 30 13C39 13 46 18 50 25C54 18 61 13 70 13C81 13 90 22 90 34C90 50 78 66 50 86Z';
function tokDisc(c0, c1, ring, inner, s) {
  const k = 'td' + c0.slice(1) + c1.slice(1);
  return `<svg class="tk5" width="${s}" height="${s}" viewBox="0 0 100 100">${B4.defs}<defs><radialGradient id="${k}" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></radialGradient></defs>
    <circle cx="51" cy="54" r="45" fill="#000" opacity=".55" filter="url(#b4soft)"/><circle cx="50" cy="50" r="45" fill="url(#${k})" stroke="${ring}" stroke-width="4"/><circle cx="50" cy="50" r="38" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2"/>${inner}
    <path d="M20 34A33 33 0 0 1 46 15" stroke="#fff" stroke-opacity=".45" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;
}
/* minor wound: red heart; severe wound: dark heart carrying a skull and crossbones */
function woundTok(severe, s = 24) {
  if (!severe) return tokDisc('#ff6a74', '#7a0c18', '#3a0408', `<g transform="translate(14 16) scale(.72)"><path d="${HEART_P}" fill="#ffe6e8" transform="translate(0 3)" opacity=".25"/><path d="${HEART_P}" fill="#e0202e" stroke="#ffd0d4" stroke-width="5"/><path d="M24 30C26 24 31 21 36 21" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/></g>`, s);
  return tokDisc('#9a6ae0', '#2a0f52', '#14062a', `<g transform="translate(14 16) scale(.72)"><path d="${HEART_P}" fill="#3a0a16" stroke="#e8c8ff" stroke-width="5"/>
    <g transform="translate(50 46)"><path d="M-20 -14L20 18M20 -14L-20 18" stroke="#f4eee4" stroke-width="7" stroke-linecap="round"/><circle cx="-21" cy="-15" r="4.5" fill="#f4eee4"/><circle cx="21" cy="-15" r="4.5" fill="#f4eee4"/><circle cx="-21" cy="19" r="4.5" fill="#f4eee4"/><circle cx="21" cy="19" r="4.5" fill="#f4eee4"/>
    <path d="M0 -22C-11 -22 -16 -14 -16 -6C-16 0 -13 4 -9 6V11H9V6C13 4 16 0 16 -6C16 -14 11 -22 0 -22Z" fill="#f4eee4" stroke="#3a0a16" stroke-width="2"/><circle cx="-6" cy="-6" r="4.2" fill="#3a0a16"/><circle cx="6" cy="-6" r="4.2" fill="#3a0a16"/><path d="M0 0L-2.5 4H2.5Z" fill="#3a0a16"/><path d="M-5 8V11M0 8V11M5 8V11" stroke="#3a0a16" stroke-width="1.6"/></g></g>`, s);
}
/* foul fate token: the bloody skull on a black disc (same art as the deck back) */
function fateTok(s = 24) { return tokDisc('#3a3438', '#060506', '#8a7f86', `<g transform="translate(17 15) scale(.66)">${B4.skull()}</g>`, s); }

/* ---- faces5.js ---- */
/* Die faces v5: black tile, thin rune ring in the die's colour, bold symbol. Original drawings, 100x100 boxes. */
const F5 = (() => {
  const K = '#0b0b0d';
  /* symbols take a colour c; details are cut in black */
  const SH = 'M22 13H78V45C78 67 66 81 50 91C34 81 22 67 22 45Z';
  const sword = (c) => `<g transform="rotate(45 50 50)"><path d="M50 4L58.5 16V60H41.5V16Z" fill="${c}"/><path d="M50 14V57" stroke="${K}" stroke-width="3"/>
    <path d="M25 59H75C77 59 78 61 77 63L73 69H27L23 63C22 61 23 59 25 59Z" fill="${c}"/><path d="M30 64H70" stroke="${K}" stroke-width="2"/>
    <rect x="44.5" y="69" width="11" height="15" fill="${c}"/><path d="M44.5 74H55.5M44.5 79H55.5" stroke="${K}" stroke-width="2"/><path d="M50 84L57 90L50 97L43 90Z" fill="${c}"/></g>`;
  const shieldIn = (c) => `<path d="${SH}" fill="${K}" stroke="${c}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M27.5 18.5H50V48H27.5V45Z" fill="${c}"/><path d="M50 48H72.5C71.6 63.5 62.6 75.5 50 84.5Z" fill="${c}"/>
    <path d="M30 22V44M34 22V44" stroke="${K}" stroke-width="1.6" opacity=".7"/>`;
  const shield = (c) => `<g>${shieldIn(c)}</g>`;
  const echo = (c) => `<g transform="translate(-9 5)"><path d="${SH}" fill="${K}" stroke="${c}" stroke-width="5" stroke-linejoin="round"/><path d="M27 22V60M32 22V68M37 22V74" stroke="${c}" stroke-width="2.4" opacity=".85"/></g>`;
  const dodgeIn = (c) => `<path d="${SH}" fill="${K}" stroke="${c}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M45 34H56V26L72 45L56 64V56H45Z" fill="${c}"/><path d="M28 34H40M28 41H40M28 49H40M30 56H40" stroke="${c}" stroke-width="4" stroke-linecap="square"/>`;
  const dodge = (c) => `<g>${dodgeIn(c)}</g>`;
  const ritual = (c) => `<g><path d="M8 50C20 32 34 24 50 24S80 32 92 50C80 68 66 76 50 76S20 68 8 50Z" fill="${K}" stroke="${c}" stroke-width="6.5" stroke-linejoin="round"/>
    <circle cx="50" cy="50" r="17" fill="${c}"/><circle cx="50" cy="50" r="10" fill="${K}"/><circle cx="50" cy="50" r="4.5" fill="${c}"/>
    <path d="M50 10V20M30 15L35 24M70 15L65 24" stroke="${c}" stroke-width="5" stroke-linecap="round"/>
    <path d="M42 76L50 96L58 76Z" fill="${c}"/><path d="M36 74L40 84M64 74L60 84" stroke="${c}" stroke-width="4" stroke-linecap="round"/></g>`;
  const sign = (c) => `<g><path d="M33 92V64L24 46C22 41 27 38 30 42L36 52V20C36 15 43 15 43 20V44V12C43 7 50 7 50 12V44V16C50 11 57 11 57 16V46V24C57 19 64 19 64 24V60C64 72 60 80 58 92Z" fill="${c}"/>
    <path d="M50 38L72 76H28Z" fill="${K}" stroke="${K}" stroke-width="9" stroke-linejoin="round"/><path d="M50 40L70 75H30Z" fill="none" stroke="${c}" stroke-width="6" stroke-linejoin="round"/>
    <path d="M43 24V40M50 18V40M57 26V40" stroke="${K}" stroke-width="1.6" opacity=".6"/></g>`;
  const dsword = (c) => `<g transform="translate(-10 -10) translate(50 50) scale(.8) translate(-50 -50)">${sword(c)}</g><g transform="translate(11 11) translate(50 50) scale(.8) translate(-50 -50)"><g stroke="#0b0b0d" stroke-width="9" stroke-linejoin="round">${sword('#0b0b0d')}</g>${sword(c)}</g>`;
  const dshield = (c) => `<g transform="translate(5 -1)">${echo(c)}${shieldIn(c)}</g>`;
  const dodgeshield = (c) => `<g transform="translate(5 -1)">${echo(c)}${dodgeIn(c)}</g>`;
  const sworddshield = (c) => `<g transform="translate(5 -1)">${echo(c)}${shieldIn(c)}</g><g transform="translate(22 24) scale(.6)"><g stroke="${K}" stroke-width="12" stroke-linejoin="round">${sword(K)}</g>${sword(c)}</g>`;
  const SYM = { sword: (c) => `<g transform="translate(50 50) scale(1.12) translate(-50 -50)">${sword(c)}</g>`, shield, dodge, ritual, sign, dsword, dshield, dodgeshield, sworddshield, blank: () => `<circle cx="50" cy="50" r="31" fill="${K}"/>` };

  /* rune ring frame */
  const rune = (c) => {
    const g = (x, y, r, d) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="${d}" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/></g>`;
    return `<circle cx="50" cy="50" r="41" fill="none" stroke="${c}" stroke-width="2.2"/><circle cx="50" cy="50" r="44.5" fill="none" stroke="${c}" stroke-width=".8" stroke-dasharray="10 5 2 5" opacity=".8"/>
      ${g(11, 11, 0, 'M-3 3C-3-3 3-3 3 1S-1 4-1 1')}${g(89, 11, 90, 'M-3 3C-3-3 3-3 3 1S-1 4-1 1')}${g(89, 89, 180, 'M-3 3C-3-3 3-3 3 1S-1 4-1 1')}${g(11, 89, 270, 'M-3 3C-3-3 3-3 3 1S-1 4-1 1')}
      ${g(50, 4.5, 0, 'M-3 0H3M0-2V2')}${g(50, 95.5, 0, 'M-3 0H3M0-2V2')}${g(4.5, 50, 90, 'M-3 0H3M0-2V2')}${g(95.5, 50, 90, 'M-3 0H3M0-2V2')}
      ${g(22, 8, 20, 'M0 0L2 3')}${g(78, 92, 20, 'M0 0L2 3')}${g(92, 22, 110, 'M0 0L2 3')}${g(8, 78, 110, 'M0 0L2 3')}`;
  };
  const COL = { geralt: '#e0203a', triss: '#1d8fe8', dandelion: '#8a4fe0', yarpen: '#f4c514', battle: '#f2f2f2' };
  /* a die face tile; hero=null for a battle die */
  const face = (k, hero, s = 64) => {
    const c = COL[hero || 'battle'];
    return `<svg class="df5" width="${s}" height="${s}" viewBox="0 0 100 100"><rect x="1" y="1" width="98" height="98" rx="5" fill="${K}"/><rect x="1" y="1" width="98" height="98" rx="5" fill="none" stroke="${c}" stroke-opacity=".5" stroke-width="1.2"/>
      ${rune(c)}<g transform="translate(17 17) scale(.66)">${(SYM[k] || SYM.blank)(c)}</g></svg>`;
  };
  /* bare symbol (for stats in text) */
  const glyph = (k, c, s) => `<svg width="${s}" height="${s}" viewBox="0 0 100 100">${(SYM[k] || SYM.blank)(c)}</svg>`;
  return { face, glyph, SYM, COL };
})();
/* the dice everywhere use the new faces */
function die(face, hero, s = 66) { return `<div class="die5" style="width:${s}px;height:${s}px;filter:drop-shadow(0 8px 12px #000a)">${F5.face(face, hero, s)}</div>`; }

pawn = pawn2;
export { ART_SPOTS, B4, BR, BUST, C, COINS, F5, HEART_P, HERO, I, ISLES, J, LAND, LOC, QT, REG, RIVERS, ROUTES, RT, SUPPORT, TRISS_CURLS, TRISS_HAIR, WALLS, _mid, _pid, banner, bezel, boardFrame, cardDev, cardFoul, cardGood, cardInv, cardQuest, creature, deckBox, decksHTML4, die, dome, fateTok, field, glyph, ico, initMap, iso, landmark, leadDisc, lootSlots, mapArt, mapHTML, mapOverlay, mapSVG, mdefs, medal3, medallion, monsterArt, monsterBig, oak, pawn, pawn2, pentagon, pine, pois, pt, regionTag, ribbon, ribbon3, rng, rngTown, routePath, scene, shade, ship, slots, smooth, smoothPath, stat, supportChart, supportRibbons, sv, tent, terrain, tokDisc, tower, town, vpDisc, vpTrack, wallseg, warPlaque, woundTok, zoneHTML, zonesHTML, zonesHTML4 };
