// Card 11: Hedgehog
// A hedgehog trundling over the leaf litter of a mossy wood at golden hour: stone wall, tall trunks, mushrooms, ferns.

const rnd = (i, k = 1) => { const a = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return a - Math.floor(a); };
const rad = (d) => (d * Math.PI) / 180;
// a leaf as path data: tip to tip along `rot`, bulging by `w` each side
const lf = (x, y, l, w, rot) => {
  const c = Math.cos(rad(rot)), n = Math.sin(rad(rot)), P = (a, b) => `${(x + a * c - b * n).toFixed(1)} ${(y + a * n + b * c).toFixed(1)}`;
  return `M${P(-l, 0)}Q${P(0, -w * 2)} ${P(l, 0)}Q${P(0, w * 2)} ${P(-l, 0)}Z`;
};

export const art = (K) => {
  const u = K.uid;
  const sky = u("hsk"), glow = u("hgl"), wall = u("hwa"), ground = u("hgr"), dome = u("hdo"), face = u("hfa"), shade = u("hsh"), trunk = u("htr"), belly = u("hbe");

  let s = `<defs>
<linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#e4e88a"/><stop offset=".5" stop-color="#c4d47a"/><stop offset="1" stop-color="#8fae5c"/></linearGradient>
<radialGradient id="${glow}" cx="40" cy="80" r="46" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff2a0" stop-opacity=".8"/><stop offset=".6" stop-color="#e8d070" stop-opacity=".25"/><stop offset="1" stop-color="#e8d070" stop-opacity="0"/></radialGradient>
<linearGradient id="${wall}" x1="0" y1="50" x2="0" y2="78" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#a8b090"/><stop offset="1" stop-color="#5a6a4a"/></linearGradient>
<linearGradient id="${ground}" x1="0" y1="76" x2="0" y2="170" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#a8a43a"/><stop offset=".25" stop-color="#7a8a2e"/><stop offset=".6" stop-color="#4a5a22"/><stop offset="1" stop-color="#1c2810"/></linearGradient>
<radialGradient id="${dome}" cx="30" cy="68" r="34" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#7a5a3a"/><stop offset=".6" stop-color="#4a3424"/><stop offset="1" stop-color="#2a1c14"/></radialGradient>
<linearGradient id="${face}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8a47c"/><stop offset=".55" stop-color="#e2c8a0"/><stop offset="1" stop-color="#f0e0c0"/></linearGradient>
<linearGradient id="${belly}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a4a32"/><stop offset="1" stop-color="#4a3222"/></linearGradient>
<linearGradient id="${shade}" x1="0" y1="100" x2="0" y2="170" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#101a08" stop-opacity="0"/><stop offset="1" stop-color="#101a08" stop-opacity=".6"/></linearGradient>
<linearGradient id="${trunk}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f0e6c0"/><stop offset=".5" stop-color="#cfc194"/><stop offset="1" stop-color="#7a7048"/></linearGradient>
</defs>`;

  // ---- wood behind
  s += `<rect width="100" height="170" fill="url(#${sky})"/>`;
  s += `<g><ellipse cx="14" cy="8" rx="28" ry="14" fill="#b2c24a"/><ellipse cx="62" cy="6" rx="36" ry="12" fill="#d8d45a"/><ellipse cx="90" cy="22" rx="16" ry="12" fill="#a8bc4a"/><ellipse cx="38" cy="22" rx="20" ry="8" fill="#e8dc6a" opacity=".8"/></g>`;
  const lc = ["#f4ee80", "#c8d850", "#e8c84a", "#9ab83a"], lvs = ["", "", "", ""];
  for (let i = 0; i < 10; i++) lvs[i % 4] += lf(rnd(i, 1) * 98 + 1, 2 + rnd(i, 2) * 32, 2.4 + rnd(i, 3) * 1.8, 1.3 + rnd(i, 5) * 0.5, rnd(i, 4) * 180);
  s += `<g opacity=".92">${lvs.map((d, i) => `<path d="${d}" fill="${lc[i]}"/>`).join("")}</g>`;
  const tr = (x, w, o) => `<rect x="${x}" y="0" width="${w}" height="84" fill="url(#${trunk})" opacity="${o}"/><path d="M${x + w * 0.3} 0 V84" stroke="#fff6d0" stroke-width=".5" opacity="${o * 0.6}"/>`;
  s += tr(20, 6, .55) + tr(46, 5, .5) + tr(62, 7, .6) + tr(8, 7, .85) + tr(78, 8, .85);
  s += `<g stroke="#5a5030" stroke-width="1" stroke-linecap="round" opacity=".6"><path d="M9 12 h3.4 M10 30 h4 M9.4 52 h3.4 M80 18 h4.4 M79.4 40 h4 M81 62 h3.4"/></g>`;
  s += `<path d="M10 0 L34 0 L16 90 L0 90Z" fill="#fffbd0" opacity=".2"/><path d="M42 0 L60 0 L40 90 L26 90Z" fill="#fffbd0" opacity=".16"/>`;
  s += `<rect width="100" height="100" fill="url(#${glow})"/>`;
  // stone wall
  s += `<rect y="52" width="100" height="26" fill="url(#${wall})"/>`;
  let st = "";
  [[58, 0], [65, 1], [72, 0]].forEach(([y, o]) => { st += `M0 ${y}H100`; for (let x = o ? 8 : 18; x < 100; x += 19 + (y % 5)) st += `M${x} ${y - (y === 58 ? 6 : 7)}V${y}`; });
  st += "M12 52V58M32 52V58M54 52V58M74 52V58M92 52V58";
  s += `<path d="${st}" stroke="#3a4a30" stroke-width=".8" opacity=".6" fill="none"/>`;
  s += `<path d="M0 52 H100" stroke="#d6dcb0" stroke-width="1" opacity=".8"/>`;
  s += `<g fill="#6a9a30" opacity=".85"><path d="M0 52 q6 4 12 0 q-4 7 -12 6Z"/><path d="M40 52 q6 3 12 0 q-4 6 -10 5Z"/><path d="M84 52 q6 4 14 0 q-5 8 -14 6Z"/></g>`;
  s += `<g fill="#f4e8a0" opacity=".35"><ellipse cx="26" cy="62" rx="8" ry="2.4"/><ellipse cx="62" cy="68" rx="9" ry="2.2"/></g>`;

  // ---- forest floor
  s += `<path d="M0 78 C20 74 40 79 60 76 S88 74 100 77 V170 H0Z" fill="url(#${ground})"/>`;
  s += `<ellipse cx="40" cy="92" rx="48" ry="12" fill="#d8d060" opacity=".38"/>`;
  const leafC = ["#e0b030", "#c86a22", "#a8442a", "#d8c040", "#8a5a22"], lit = ["", "", "", "", ""];
  for (let i = 0; i < 12; i++) lit[i % 5] += lf(rnd(i, 11) * 98 + 1, 80 + rnd(i, 12) * 44, 2.4 + rnd(i, 13) * 2.8, 0.9 + rnd(i, 15) * 0.5, rnd(i, 14) * 180);
  s += `<g opacity=".92">${lit.map((d, i) => `<path d="${d}" fill="${leafC[i]}"/>`).join("")}</g>`;
  // stump on the right
  s += `<path d="M62 100 C63 90 72 86 80 88 L84 104 C76 108 68 106 62 100Z" fill="#6a4a2a"/><ellipse cx="72" cy="88" rx="10" ry="3.4" fill="#d8b070"/><ellipse cx="72" cy="88" rx="6" ry="2" fill="none" stroke="#a8803a" stroke-width=".4"/><path d="M63 98 C66 92 69 90 73 90" stroke="#6a9a30" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/>`;

  // ---- hedgehog (faces right)
  s += `<g transform="translate(-4.4 0)">`;
  s += `<ellipse cx="38" cy="95" rx="32" ry="4" fill="#1c2808" opacity=".5"/><ellipse cx="38" cy="94.6" rx="22" ry="2.2" fill="#0e1404" opacity=".4"/>`;
  const cx = 34, cy = 77, rx = 24, ry = 20;
  const pos = (th, rho) => [cx + rx * rho * Math.cos(rad(th)), cy + ry * rho * Math.sin(rad(th))];
  // far legs
  s += `<path d="M52 88 C53 92 54 94 54.6 95.6 L58 95.4 C57.6 93 58 90 59 88Z" fill="#8a6a50"/><path d="M26 88 C26.6 92 27 94 27.2 95.6 L31 95.4 C30.6 93 31 90 32 88Z" fill="#7a5c44"/>`;
  // dome base
  const a0 = 160, a1 = 340;
  s += `<path d="M10 78 C10 62 22 54 36 54 C50 54 60 62 60 72 C60 84 54 92 40 94 C26 95 10 92 10 78Z" fill="url(#${dome})"/>`;
  // spines in rows from the inside out
  // flank spines: short, lying backwards over the lower body
  {
    let A = "", B = "";
    for (let i = 0; i < 46; i++) {
      const x = 12 + rnd(i, 21) * 46, y = 64 + rnd(i, 22) * 28;
      if (((x - cx) / 25) ** 2 + ((y - cy) / 19) ** 2 > 0.95) continue;
      const phi = rad(188 + (rnd(i, 23) - 0.3) * 30), ll = 5.4 + rnd(i, 24) * 1.6, dx = Math.cos(phi), dy = Math.sin(phi), px = -dy * 1.3, py = dx * 1.3;
      A += `M${(x + px).toFixed(1)} ${(y + py).toFixed(1)}L${(x + dx * ll).toFixed(1)} ${(y + dy * ll).toFixed(1)}L${(x - px).toFixed(1)} ${(y - py).toFixed(1)}Z`;
      B += `M${(x + dx * ll * 0.3).toFixed(1)} ${(y + dy * ll * 0.3).toFixed(1)}l${(dx * ll * 0.3).toFixed(1)} ${(dy * ll * 0.3).toFixed(1)}`;
    }
    s += `<path d="${A}" fill="#3a2a1c" stroke="#3a2a1c" stroke-width=".3"/><path d="${B}" stroke="#cdb482" stroke-width=".9" fill="none"/>`;
  }
  const rows = [[0.36, 6.4], [0.62, 6.8], [0.82, 7.2], [1, 7.6]];
  rows.forEach(([rho, L], r) => {
    let A = "", B = "", C = "";
    const step = 8.2 - r * 0.5;
    for (let th = a0 + (r % 2) * 3; th <= a1 + (r < 3 ? 14 : 0); th += step) {
      const t = th + (rnd(th * 3 + r, r) - 0.5) * 2.4;
      const [x, y] = pos(t, rho);
      const sweep = 22 + 24 * Math.max(0, (t - 270) / 70);
      const phi = rad(t - sweep + (rnd(th, r + 5) - 0.5) * 12), ll = L * (0.85 + rnd(th, r + 9) * 0.3);
      const dx = Math.cos(phi), dy = Math.sin(phi), px = -dy * 1.5, py = dx * 1.5;
      A += `M${(x + px).toFixed(1)} ${(y + py).toFixed(1)}L${(x + dx * ll).toFixed(1)} ${(y + dy * ll).toFixed(1)}L${(x - px).toFixed(1)} ${(y - py).toFixed(1)}Z`;
      B += `M${(x + dx * ll * 0.3).toFixed(1)} ${(y + dy * ll * 0.3).toFixed(1)}l${(dx * ll * 0.3).toFixed(1)} ${(dy * ll * 0.3).toFixed(1)}`;
      if (t > 215 && t < 305 && rnd(th, r + 3) > 0.4) C += `M${(x + dx * ll * 0.78).toFixed(1)} ${(y + dy * ll * 0.78).toFixed(1)}l${(dx * ll * 0.2).toFixed(1)} ${(dy * ll * 0.2).toFixed(1)}`;
    }
    const dark = ["#2a1c14", "#34241a", "#40301f", "#4a3624"][r];
    s += `<path d="${A}" fill="${dark}" stroke="${dark}" stroke-width=".3" stroke-linejoin="round"/><path d="${B}" stroke="${r % 2 ? "#ead6a4" : "#d8be88"}" stroke-width="1.1" fill="none"/>`;
    if (r > 1) s += `<path d="${C}" stroke="#fff2c0" stroke-width=".9" fill="none" opacity=".9" stroke-linecap="round"/>`;
  });
  // face
  s += `<g transform="translate(-7.2 -11) scale(1.1)">`;
  const faceP = "M54 74 C60 72 66 77 71 82.4 C74.4 83.6 77 85 78.4 86.4 C78.8 88 77.6 89.6 75.6 90 C72 91.4 66 92.6 60 92.8 C55 92.6 52.6 90 52.6 86Z";
  s += `<path d="${faceP}" fill="url(#${face})"/>`;
  s += `<path d="M56 74.4 C61 73 66 76.6 70.4 81.4 C66 78.6 61 77.4 57 78.4Z" fill="#7a5638"/>`;
  s += `<ellipse cx="77.4" cy="86.6" rx="2.2" ry="1.9" fill="#1a1210"/><ellipse cx="76.8" cy="85.8" rx=".8" ry=".5" fill="#9a8a80"/>`;
  s += `<path d="M71 83 C66 80 64 80 62 82" stroke="#6a4a30" stroke-width=".7" fill="none" opacity=".6"/>`;
  s += `<circle cx="65" cy="82.6" r="1.7" fill="#120c0a"/><circle cx="64.4" cy="82" r=".6" fill="#fff"/><path d="M62.4 80.8 C64 79.6 66 79.8 67 81" stroke="#4a3220" stroke-width=".6" fill="none" opacity=".7"/>`;
  s += `<path d="M74 87.6 C72 88.4 70 88.4 68 88 M74.4 88.6 C73 90 71 90.6 69 90.6" stroke="#fff6e0" stroke-width=".3" fill="none" opacity=".8"/>`;
  s += `<ellipse cx="58.6" cy="76.8" rx="2.6" ry="3" fill="#8a6246"/><ellipse cx="58.8" cy="77.2" rx="1.5" ry="1.9" fill="#d8a08a"/>`;
  s += `</g>`;
  // near legs
  s += `<path d="M48 88 C49 92 49.6 94 50 96 L54.6 95.8 C54 93 54.4 90 55.4 88Z" fill="#a8825e"/><path d="M50 96.2 h4.8" stroke="#3a281c" stroke-width="1.1" stroke-linecap="round"/><path d="M55 96.2 h.01M53.8 96.8h.01M52.4 97h.01" stroke="#f0dcc0" stroke-width=".7" stroke-linecap="round"/>`;
  s += `<path d="M20 88 C20.6 92 21 94 21.4 96 L26.4 95.8 C25.8 93 26.2 90 27.4 88Z" fill="#9a7452"/><path d="M21.4 96.2 h5" stroke="#3a281c" stroke-width="1.1" stroke-linecap="round"/><path d="M27 96.2 h.01M25.6 96.8h.01" stroke="#f0dcc0" stroke-width=".7" stroke-linecap="round"/>`;
  s += `</g>`;

  // ---- foreground
  s += `<rect y="100" width="100" height="70" fill="url(#${shade})"/>`;
  const mush = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-2 0 C-2.6 -5 -2 -8 -1.4 -9 H1.6 C2.2 -8 2.6 -5 2.2 0Z" fill="#f2e6c8"/><path d="M-10 -8.6 C-10 -17 -4 -21 .4 -21 C5 -21 10.4 -17 10.4 -8.6 C6 -7 -6 -7 -10 -8.6Z" fill="#d83a28"/><path d="M-10 -8.6 C-6 -7 6 -7 10.4 -8.6 C6 -6.4 -6 -6.4 -10 -8.6Z" fill="#8a2018"/><g fill="#fff4e0"><circle cx="-4.4" cy="-15" r="1.7"/><circle cx="2.4" cy="-17.6" r="1.4"/><circle cx="6" cy="-12" r="1.5"/><circle cx="-.6" cy="-11.6" r="1"/></g><path d="M-6 -18 C-3 -20 0 -20.6 3 -20.4" stroke="#ff9a7a" stroke-width=".8" fill="none" opacity=".8" stroke-linecap="round"/></g>`;
  s += mush(66, 124, 1.05) + mush(79, 134, .8);
  s += `<g fill="#8ab04a"><path d="M2 170 C0 140 6 120 20 108 C16 126 14 148 18 170Z"/><path d="M0 170 C4 150 14 134 28 124 C22 140 20 156 24 170Z" fill="#5a8a30"/></g>`;
  s += `<path d="M6 130 C14 120 22 118 28 120 M10 140 C18 130 26 128 32 130 M8 120 C14 112 20 110 24 112" stroke="#a8d060" stroke-width=".6" fill="none" opacity=".7"/>`;
  s += `<g stroke="#2a3a10" stroke-width="1" stroke-linecap="round" fill="none" opacity=".9"><path d="M40 170 C42 150 38 140 36 130 M46 170 C50 156 54 146 58 138 M88 170 C86 152 90 140 94 128 M94 170 C92 154 96 146 98 138"/></g>`;
  s += `<path d="M30 112 q6 -5 12 -1 q-6 5 -12 1Z" fill="#c86a22" opacity=".9"/><path d="M48 124 q6 -5 12 -1 q-6 5 -12 1Z" fill="#e0b030" opacity=".9"/>`;
  return s.replace(/\d+\.\d{3,}/g, (m) => (+m).toFixed(1)).replace(/(\d)\.0+(?!\d)/g, "$1").replace(/>\s+</g, "><");
};
