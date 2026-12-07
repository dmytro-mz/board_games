// Card 8: Shrew
// A shrew snuffling along the edge of a golden wheat field, a windmill with lattice sails on the hill behind.

const cr = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
function spl(pts, n = 6) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const s = [];
  for (let i = 1; i < P.length - 2; i++) for (let j = 0; j < n; j++) s.push([0, 1, 2].map((k) => cr(P[i - 1][k], P[i][k], P[i + 1][k], P[i + 2][k], j / n)));
  s.push(pts[pts.length - 1].slice());
  return s;
}
const f1 = (q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
function ribbon(pts, n = 6) {
  n = Math.max(2, Math.round(n / 2));
  const s = spl(pts, n), L = [], R = [];
  s.forEach((p, i) => {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, w = p[2] / 2;
    L.push([p[0] - (dy / d) * w, p[1] + (dx / d) * w]);
    R.push([p[0] + (dy / d) * w, p[1] - (dx / d) * w]);
  });
  const ring = L.concat(R.reverse());
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let d = `M${f1(mid(ring[ring.length - 1], ring[0]))}`;
  for (let i = 0; i < ring.length; i++) d += `Q${f1(ring[i])} ${f1(mid(ring[i], ring[(i + 1) % ring.length]))}`;
  return d + "Z";
}
const rnd = (i, k = 1) => { const a = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return a - Math.floor(a); };

// a stalk of wheat: curved stem, an ear of round grains and thin awns
function wheat(x, y, h, lean, c = "#e9b232", stem = "#c8932a") {
  const tx = x + lean, ty = y - h;
  const stemP = `M${x} ${y} C${x + lean * 0.1} ${y - h * 0.5} ${x + lean * 0.7} ${y - h * 0.75} ${tx} ${ty}`;
  let grains = "", awns = "";
  const ang = Math.atan2(lean * 0.5, -h * 0.3);
  for (let k = 0; k < 7; k++) {
    const t = k / 6, ex = tx + Math.sin(ang) * (-k * 1.9) * 0.4 + lean * 0.1 * t, ey = ty - 4.6 + k * 1.9;
    grains += `M${(ex - 0.8).toFixed(1)} ${ey.toFixed(1)}h.01M${(ex + 0.8).toFixed(1)} ${(ey - 0.5).toFixed(1)}h.01`;
    awns += `M${(ex - 0.8).toFixed(1)} ${ey.toFixed(1)}l-1.6 -4.4M${(ex + 0.8).toFixed(1)} ${(ey - 0.5).toFixed(1)}l1.6 -4.6`;
  }
  return `<path d="${stemP}" stroke="${stem}" stroke-width=".8" fill="none" stroke-linecap="round"/><path d="${awns}" stroke="#f6d980" stroke-width=".28" opacity=".8" fill="none"/><path d="${grains}" stroke="${c}" stroke-width="1.9" stroke-linecap="round"/>`;
}

export const art = (K) => {
  const u = K.uid;
  const sky = u("ssk"), glow = u("sgl"), h1 = u("sh1"), h2 = u("sh2"), earth = u("sea"), fur = u("sfu"), belly = u("sbe"), shade = u("ssh"), bc = u("sbc");

  let s = `<defs>
<linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="66" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffd35c"/><stop offset=".55" stop-color="#ffe9a0"/><stop offset="1" stop-color="#fff4cc"/></linearGradient>
<radialGradient id="${glow}" cx="22" cy="38" r="38" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fffbe0" stop-opacity=".95"/><stop offset=".5" stop-color="#fff0b0" stop-opacity=".4"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient>
<linearGradient id="${h1}" x1="0" y1="56" x2="0" y2="90" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f2cf6a"/><stop offset="1" stop-color="#d9a73c"/></linearGradient>
<linearGradient id="${h2}" x1="0" y1="66" x2="0" y2="100" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#e3a638"/><stop offset="1" stop-color="#a8701f"/></linearGradient>
<linearGradient id="${earth}" x1="0" y1="84" x2="0" y2="170" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#b57a2c"/><stop offset=".25" stop-color="#8a5320"/><stop offset="1" stop-color="#3a2410"/></linearGradient>
<linearGradient id="${fur}" x1="0" y1="63" x2="0" y2="88" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#a68a6a"/><stop offset=".3" stop-color="#7a6048"/><stop offset=".6" stop-color="#8a7258"/><stop offset=".82" stop-color="#cdbb9c"/><stop offset="1" stop-color="#e4d6b8"/></linearGradient>
<linearGradient id="${shade}" x1="0" y1="100" x2="0" y2="170" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#2a1608" stop-opacity="0"/><stop offset="1" stop-color="#2a1608" stop-opacity=".65"/></linearGradient>
</defs>`;

  // ---- sky
  s += `<rect width="100" height="170" fill="url(#${sky})"/><rect width="100" height="70" fill="url(#${glow})"/>`;
  s += `<circle cx="20" cy="34" r="9" fill="#fffdf0" opacity=".95"/><circle cx="20" cy="34" r="13" fill="#fff8d0" opacity=".4"/>`;
  s += `<g fill="#fff9e0" opacity=".85"><ellipse cx="62" cy="24" rx="14" ry="2.2"/><ellipse cx="68" cy="27" rx="10" ry="1.6"/><ellipse cx="38" cy="50" rx="16" ry="1.8"/><ellipse cx="14" cy="55" rx="10" ry="1.4"/></g>`;
  s += `<g fill="#ffc94a" opacity=".5"><ellipse cx="46" cy="22" rx="10" ry="1.2"/><ellipse cx="80" cy="46" rx="12" ry="1.3"/></g>`;
  s += `<g stroke="#fff6c8" stroke-width=".5" opacity=".6"><path d="M20 12 V22 M5 20 L11 26 M35 20 L29 26 M3 34 H8 M32 34 H37"/></g>`;

  // ---- distant hill with the mill
  s += `<path d="M0 66 C14 58 30 60 46 63 C60 60 78 56 100 62 V100 H0Z" fill="url(#${h1})"/>`;
  // furrows of the far field
  let fur1 = "";
  for (let i = 0; i < 14; i++) { const x = -10 + i * 9; fur1 += `M${x} 100 L${(x * 0.5 + 25).toFixed(1)} 64`; }
  s += `<path d="${fur1}" stroke="#c18a2a" stroke-width=".5" opacity=".4" fill="none"/>`;
  s += `<path d="M0 66 C14 58 30 60 46 63 C60 60 78 56 100 62" stroke="#fff0b0" stroke-width=".9" fill="none" opacity=".8"/>`;
  s += ``;
  // windmill
  s += `<path d="M46 67 L49.4 46 H58.6 L62 67Z" fill="#f4e0b0"/><path d="M54 46 H58.6 L62 67 H54Z" fill="#d9b672"/>`;
  s += `<path d="M47.4 57 H60.6" stroke="#b88a4a" stroke-width=".6" opacity=".7"/><path d="M52 67 V61 Q54 58.4 56 61 V67Z" fill="#8a4a2a"/><rect x="52.6" y="50.4" width="2.8" height="3.4" rx="1.4" fill="#7a4a30"/>`;
  s += `<path d="M48.4 46.4 C50 38 58 38 59.6 46.4Z" fill="#9a4f2c"/><path d="M54 40 C56 40 58.6 42 59.4 46.4 H54Z" fill="#7a3a22"/><path d="M48 46.4 H60" stroke="#6a3a22" stroke-width="1.1"/>`;
  [24, 114, 204, 294].forEach((a) => {
    s += `<g transform="translate(54 41.4) rotate(${a})"><rect x=".7" y="-21.4" width="5.6" height="15.4" fill="#f9e6ae" opacity=".92" stroke="#7a4a22" stroke-width=".55"/><path d="M.7 -16.2 H6.3 M.7 -11 H6.3 M3.5 -21.4 V-6" stroke="#8a5a2a" stroke-width=".35"/><path d="M0 2 V-22" stroke="#7a4a22" stroke-width="1.3" stroke-linecap="round"/></g>`;
  });
  s += `<circle cx="54" cy="41.4" r="1.7" fill="#6a3a22"/><circle cx="53.6" cy="41" r=".6" fill="#e0a070"/>`;

  // ---- middle field
  s += `<path d="M0 76 C20 68 44 70 62 73 C78 70 90 70 100 72 V110 H0Z" fill="url(#${h2})"/>`;
  let fur2 = "";
  for (let i = 0; i < 16; i++) { const x = -20 + i * 9; fur2 += `M${x} 110 L${(x * 0.45 + 30).toFixed(1)} 72`; }
  s += `<path d="${fur2}" stroke="#7a4a14" stroke-width=".6" opacity=".35" fill="none"/>`;
  s += `<path d="M0 76 C20 68 44 70 62 73 C78 70 90 70 100 72" stroke="#fde28a" stroke-width=".8" fill="none" opacity=".7"/>`;
  // distant wheat tops along the ridge
  let tops = "";
  for (let i = 0; i < 40; i++) { const x = 1 + i * 2.5, y = 73 + Math.sin(i * 0.35) * 1.8; tops += `M${x.toFixed(1)} ${y.toFixed(1)}v-3.2`; }
  s += `<path d="${tops}" stroke="#f0c04a" stroke-width=".7" opacity=".7"/>`;

  // ---- the path of soil the shrew runs along
  s += `<path d="M0 86 C16 82 30 86 48 84 C66 82 84 85 100 82 V170 H0Z" fill="url(#${earth})"/>`;
  s += `<path d="M0 86 C16 82 30 86 48 84 C66 82 84 85 100 82" stroke="#e8c070" stroke-width=".9" fill="none" opacity=".7"/>`;
  let pebbles = "";
  for (let i = 0; i < 36; i++) pebbles += `M${(rnd(i, 3) * 94 + 3).toFixed(1)} ${(88 + rnd(i, 5) * 40).toFixed(1)}h${(0.5 + rnd(i, 7) * 1.4).toFixed(1)}`;
  s += `<path d="${pebbles}" stroke="#d9a860" stroke-width="1" stroke-linecap="round" opacity=".5"/>`;
  s += `<g fill="#d9a050"><ellipse cx="8" cy="98" rx="3" ry="1.5"/><ellipse cx="40" cy="104" rx="2.2" ry="1.2"/></g>`;
  // seeds on the ground
  s += `<g fill="#f0c04a" stroke="#a87820" stroke-width=".3"><ellipse cx="70" cy="90" rx="1.3" ry=".7" transform="rotate(-20 70 90)"/><ellipse cx="73" cy="91.2" rx="1.3" ry=".7" transform="rotate(30 73 91.2)"/><ellipse cx="22" cy="93" rx="1.2" ry=".6"/></g>`;

  // ---- the shrew (faces right)
  s += `<g transform="translate(-2.4 0)">`;
  s += `<ellipse cx="40" cy="91.6" rx="31" ry="3.2" fill="#2a1608" opacity=".4"/><ellipse cx="40" cy="91.4" rx="21" ry="1.8" fill="#1c0d04" opacity=".35"/>`;
  const tail = ribbon([[20, 81.6, 2.8], [13.6, 82.6, 2], [8.4, 79.4, 1.5], [5.4, 74, 1.1], [5.4, 68.4, .6]], 6);
  s += `<path d="${tail}" fill="#b8948a"/><path d="M14 81.4 C9.6 80.4 6.6 77 5.8 73" stroke="#e0bcb0" stroke-width=".4" fill="none" opacity=".7"/>`;
  const leg = (d, c) => `<path d="${d}" fill="${c}"/>`;
  const foot = (x, y, c = "#e3aa9e") => `<path d="M${x - 3.2} ${y} q3.4 -2.2 7.4 0 q-3.6 1.6 -7.4 0Z" fill="${c}"/><path d="M${x + 4.3} ${y - .2}h.01M${x + 3.2} ${y + .5}h.01M${x + 1.8} ${y + .8}h.01" stroke="#fff4ec" stroke-width=".65" stroke-linecap="round"/>`;
  // far legs
  s += leg("M56 82 C56.6 86 57.4 88.6 58 90.8 L62 90.6 C61 88 60.4 85 60.4 82Z", "#6a5240") + foot(59.6, 91, "#c89488");
  s += leg("M30 80 C31.4 85 32 88 32.4 90.8 L36 90.6 C35.4 87 36 84 38 80Z", "#5a4436") + foot(34, 91, "#c89488");
  // body
  const bodyP = "M19.4 81 C17.6 71.6 25.6 65 36.6 64.6 C46.6 64.2 53.4 66.6 57.6 71 C62.6 73.4 69 75.2 79 77.2 C80.6 77.8 80.4 79 79 79.2 C70.6 79.8 64 80.8 59.4 84 C54.2 87.6 47 88 39 88 C29 88 21 87 19.4 81Z";
  s += `<clipPath id="${bc}"><path d="${bodyP}"/></clipPath><path d="${bodyP}" fill="url(#${fur})"/>`;
  s += `<g clip-path="url(#${bc})">`;
  let fs = "", ls = "";
  for (let i = 0; i < 120; i++) { const x = 14 + rnd(i, 1) * 50, y = 64 + rnd(i, 2) * 14; const t = rnd(i, 4) * 2.6 + 1.2; const seg = `M${x.toFixed(1)} ${y.toFixed(1)}l${t.toFixed(1)} ${(-0.5 - rnd(i, 6) * 0.9).toFixed(1)}`; if (rnd(i, 9) > 0.5) ls += seg; else fs += seg; }
  s += `<path d="${fs}" stroke="#2e2018" stroke-width=".4" opacity=".45"/><path d="${ls}" stroke="#d2b48e" stroke-width=".35" opacity=".5"/>`;
  s += `<path d="M18 71 C28 64.6 44 63.4 56 68.6" stroke="#f0cf9c" stroke-width="2" fill="none" opacity=".4" stroke-linecap="round"/>`;
  s += `<path d="M14 86 C30 90 52 90 70 82 V92 H12Z" fill="#2a1a14" opacity=".25"/>`;
  s += `</g>`;
  s += `<path d="M17 73 C24 67.4 36 65 46 65.2 C53 65.4 57 67.6 60 70.4" stroke="#ffe8b8" stroke-width=".75" fill="none" opacity=".8" stroke-linecap="round"/>`;
  s += `<path d="M60 82.6 C66 80 72 78.6 78 78.2" stroke="#6a4e3e" stroke-width=".5" fill="none" opacity=".6"/>`;
  // nose, whiskers, eye, ear
  s += `<ellipse cx="79.2" cy="77.9" rx="1.7" ry="1.5" fill="#d2807e"/><circle cx="79.6" cy="77.4" r=".55" fill="#fff0e8" opacity=".85"/>`;
  s += `<path transform="translate(1.6 -.4)" d="M76 77.4 C77.6 74.6 79 73.4 80.6 72.8 M76.6 78.4 C78 77.4 79.6 77.2 81 77.4 M76 79.2 C77.4 80.6 78.6 81.6 80 82.4 M74.6 76.6 C75.6 74.4 76.4 73 77.4 71.8" stroke="#fff6e0" stroke-width=".3" fill="none" opacity=".9"/>`;
  s += `<circle cx="64" cy="74.4" r=".8" fill="#120a08"/><circle cx="63.8" cy="74.1" r=".28" fill="#fff"/>`;
  s += `<ellipse cx="55.8" cy="68.8" rx="1.8" ry="1.7" fill="#5e4a3a"/><ellipse cx="55.9" cy="69" rx="1" ry="1" fill="#d79a8c"/><path d="M54.2 68 q1.8 -1.8 3.2 -.2" stroke="#d2b48e" stroke-width=".45" fill="none"/>`;
  // near legs
  s += leg("M45.6 80 C46 85 46.4 88 47 90.8 L51.4 90.6 C51 87.6 52.4 84 54 80Z", "#7a604e") + foot(49.4, 91.2);
  s += `<path d="M46.4 83 C47 87 47.2 89 47.4 90.4" stroke="#a88870" stroke-width=".5" fill="none" opacity=".7"/>`;
  s += `<path d="M20.6 79 C20 71.4 29 70 34 74.6 C37.4 78.4 36.4 84.4 33.4 87.2 C32.2 88.6 31.8 89.6 32 90.8 L26.4 90.6 C26.2 88.4 26.6 87.4 25.4 85.6 C22.4 84.4 20.8 82 20.6 79Z" fill="#6c5441"/>`;
  s += `<path d="M22.6 74.6 C25 71 30.6 71 33.4 74.8" stroke="#d2b48e" stroke-width=".8" fill="none" opacity=".7" stroke-linecap="round"/><path d="M23 80 C24 84 26 86 28 86.6" stroke="#3a281c" stroke-width=".7" fill="none" opacity=".5"/>` + foot(29.4, 91.2);
  s += `</g>`;

  // ---- foreground wheat
  let fg = "";
  [[4, 132, 78, 5], [10, 140, 50, -3], [16, 146, 56, 4], [22, 156, 42, -4], [30, 160, 34, 3]].forEach(([x, y, h, l], i) => { fg += wheat(x, y, h, l, i % 2 ? "#f0bf3c" : "#e0a52c", "#b9831f"); });
  [[78, 152, 46, -4], [70, 160, 36, 3], [84, 150, 64, -6]].forEach(([x, y, h, l], i) => { fg += wheat(x, y, h, l, i % 2 ? "#f0bf3c" : "#e0a52c", "#b9831f"); });
  s += `<rect y="96" width="100" height="74" fill="url(#${shade})"/>`;
  s += fg;
  // blades of grass in front of the feet
  s += `<path d="M12 90 q1 -6 -1 -9 M13 90 q3 -4 5 -6 M44 90 q-1 -5 1 -7 M45 90 q2 -3 4 -4 M64 89 q0 -5 -2 -7 M66 89 q2 -3 4 -4 M34 90 q-1 -4 -3 -5" stroke="#9a8a2a" stroke-width=".7" fill="none" stroke-linecap="round" opacity=".85"/>`;
  return s.replace(/\d+\.\d{3,}/g, (m) => (+m).toFixed(1)).replace(/(\d)\.0+(?!\d)/g, "$1").replace(/>\s+</g, "><");
};
