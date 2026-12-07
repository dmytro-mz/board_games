// Card 10: Squirrel
// A red squirrel sitting on a mossy stump in a golden autumn birch wood, nibbling an acorn; birdhouses on the trunks.

const cr = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
function spl(pts, n) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const s = [];
  for (let i = 1; i < P.length - 2; i++) for (let j = 0; j < n; j++) s.push([0, 1, 2].map((k) => cr(P[i - 1][k], P[i][k], P[i + 1][k], P[i + 2][k], j / n)));
  s.push(pts[pts.length - 1].slice());
  return s;
}
const f1 = (q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
// a smooth filled ribbon through [x, y, width] points; off shifts the centre line sideways (fraction of the width)
function ribbon(pts, n = 3, off = 0, wf = 1) {
  const s = spl(pts, n), L = [], R = [];
  s.forEach((p, i) => {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, w = (p[2] * wf) / 2, cx = p[0] - (dy / d) * p[2] * off, cy = p[1] + (dx / d) * p[2] * off;
    L.push([cx - (dy / d) * w, cy + (dx / d) * w]);
    R.push([cx + (dy / d) * w, cy - (dx / d) * w]);
  });
  const ring = L.concat(R.reverse());
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let d = `M${f1(mid(ring[ring.length - 1], ring[0]))}`;
  for (let i = 0; i < ring.length; i++) d += `Q${f1(ring[i])} ${f1(mid(ring[i], ring[(i + 1) % ring.length]))}`;
  return d + "Z";
}
const rnd = (i, k = 1) => { const a = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return a - Math.floor(a); };
const leaf = (x, y, r, rot, c) => `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${r})" d="M0 -3Q3.4 0 0 3.4Q-3.4 0 0 -3Z" fill="${c}"/>`;
const maple = (x, y, r, rot, c) => `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${r})" d="M0-4L1-2L3-3L2.4-.6L4.4 0L2.2 1.6L2.8 3L.6 2.6L0 4.6L-.6 2.6L-2.8 3L-2.2 1.6L-4.4 0L-2.4-.6L-3-3L-1-2Z" fill="${c}"/>`;

export const art = (K) => {
  const u = K.uid;
  const bg = u("qbg"), glow = u("qgl"), tail = u("qta"), body = u("qbo"), stump = u("qst"), top = u("qto"), shade = u("qsh"), tc = u("qtc"), bark = u("qba");

  let s = `<defs>
<linearGradient id="${bg}" x1="0" y1="0" x2="0" y2="110" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f08a3a"/><stop offset=".4" stop-color="#ffc062"/><stop offset="1" stop-color="#ffe4a0"/></linearGradient>
<radialGradient id="${glow}" cx="46" cy="62" r="44" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff2c0" stop-opacity=".85"/><stop offset="1" stop-color="#ffd890" stop-opacity="0"/></radialGradient>
<linearGradient id="${tail}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ee8434"/><stop offset=".55" stop-color="#d05a24"/><stop offset="1" stop-color="#9a3a1c"/></linearGradient>
<linearGradient id="${body}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f28c3c"/><stop offset=".5" stop-color="#d4602a"/><stop offset="1" stop-color="#a8401e"/></linearGradient>
<linearGradient id="${stump}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a30"/><stop offset=".5" stop-color="#6a4020"/><stop offset="1" stop-color="#3a2210"/></linearGradient>
<radialGradient id="${top}" cx="44" cy="96" r="40" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f6d49a"/><stop offset=".7" stop-color="#d9a468"/><stop offset="1" stop-color="#a8703a"/></radialGradient>
<linearGradient id="${shade}" x1="0" y1="96" x2="0" y2="170" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3a1a0a" stop-opacity="0"/><stop offset="1" stop-color="#3a1a0a" stop-opacity=".65"/></linearGradient>
<linearGradient id="${tc}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff6e6"/><stop offset="1" stop-color="#ead8bc"/></linearGradient>
<linearGradient id="${bark}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff8ea"/><stop offset=".6" stop-color="#f1dcc0"/><stop offset="1" stop-color="#c8a07a"/></linearGradient>
</defs>`;

  // ---- wood behind
  s += `<rect width="100" height="170" fill="url(#${bg})"/><circle cx="46" cy="62" r="46" fill="url(#${glow})"/>`;
  s += `<path d="M30 0H48L36 100H18ZM62 0H76L58 100H48Z" fill="#fff6d0" opacity=".24"/>`;
  s += `<path d="M38 0h5v104h-5ZM58 0h4v104h-4Z" fill="#fff4dc" opacity=".5"/>`;
  const trunk = (x, w, seed) => {
    let m = "";
    for (let i = 0; i < 6; i++) { const y = 10 + i * 17 + rnd(i + seed, 2) * 6, l = w * (0.35 + rnd(i + seed, 3) * 0.5); m += `M${(x + rnd(i + seed, 4) * (w - l)).toFixed(1)} ${y.toFixed(1)}h${l.toFixed(1)}`; }
    return `<rect x="${x}" width="${w}" height="108" fill="url(#${bark})"/><path d="${m}" stroke="#4a3426" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>`;
  };
  s += trunk(3, 8, 1) + trunk(70, 9, 5);
  // autumn crowns and leaves
  s += `<g opacity=".95"><ellipse cx="18" cy="14" rx="26" ry="11" fill="#e8501e"/><ellipse cx="58" cy="10" rx="30" ry="10" fill="#f08a1e"/><ellipse cx="84" cy="22" rx="18" ry="11" fill="#d83a1c"/><ellipse cx="38" cy="22" rx="18" ry="8" fill="#ffb22e"/><ellipse cx="6" cy="32" rx="12" ry="8" fill="#f06a1e"/></g>`;
  let cl = "";
  for (let i = 0; i < 9; i++) cl += leaf((rnd(i, 1) * 96 + 2).toFixed(0), (5 + rnd(i, 2) * 26).toFixed(0), (1.3 + rnd(i, 3) * 0.8).toFixed(1), (rnd(i, 4) * 360) | 0, ["#ffd04a", "#ff7a2a", "#e03a1a", "#ffb02a"][i % 4]);
  s += `<g opacity=".9">${cl}</g>`;
  // birdhouses
  const house = (x, y, k, rot) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})"><rect x="-5.4" y="-9" width="10.8" height="12.6" fill="#e0a85a"/><rect x="2.6" y="-9" width="2.8" height="12.6" fill="#b87a38"/><path d="M-7.4-8.4L0-15L7.4-8.4Z" fill="#a8502a"/><circle cx="-.4" cy="-2.8" r="2.1" fill="#3a2214"/></g>`;
  s += house(16, 50, 1, -3) + house(73, 34, .85, 4);
  s += maple(60, 56, 1.4, 20, "#e8402a") + maple(26, 76, 1.2, -30, "#ffb02a") + maple(66, 90, 1.1, 50, "#ff7a2a") + leaf(12, 66, 1.2, 40, "#ffcc3a");

  // ---- stump
  s += `<path d="M10 98C8 108 10 116 14 124H76C80 116 82 108 78 98Z" fill="url(#${stump})"/>`;
  let bk = "";
  for (let i = 0; i < 8; i++) { const x = 15 + i * 8; bk += `M${x} 101C${x + 1} 108 ${x - 1} 114 ${x + 1} 122`; }
  s += `<path d="${bk}" stroke="#2a1608" stroke-width=".7" fill="none" opacity=".5"/>`;
  s += `<ellipse cx="44" cy="97" rx="35" ry="7.6" fill="url(#${top})" stroke="#6a4020"/>`;
  s += `<g fill="none" stroke="#a8703a" stroke-width=".5" opacity=".7"><ellipse cx="44" cy="97" rx="26" ry="5.6"/><ellipse cx="44" cy="97" rx="17" ry="3.6"/><ellipse cx="44" cy="97" rx="8" ry="1.8"/></g>`;
  s += `<path d="M9 100C11 96 16 93 22 92.4C18 94 15 96 14 100C12 102 10 103 9 100ZM70 92.6C75 93.6 79 96 79.6 99.6C77 99 75 97 72 96Z" fill="#5f8f2c"/><path d="M12 100C12 106 12 110 13 114M76 100C77 106 77 108 76 112" stroke="#6a9a30" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>`;

  // ---- squirrel: drawn at one size, then enlarged about the stump
  s += `<ellipse cx="44" cy="96.6" rx="30" ry="4.4" fill="#3a1a0a" opacity=".4"/>`;
  s += `<g transform="translate(43 96.5) scale(1.2) translate(-47 -96.5)">`;
  // the tail: one slim S-shaped plume
  const tp = [[52, 91, 9], [60, 88, 13.4], [66, 79, 16], [64, 67, 16], [57.6, 57.4, 14.4], [54.4, 47, 12], [56, 38, 8.4], [53.4, 31.6, 2.6]];
  s += `<path d="${ribbon(tp, 3)}" fill="url(#${tail})" stroke="#f6aa5a" stroke-width=".8"/>`;
  s += `<path d="${ribbon(tp, 3, -0.2, 0.22)}" fill="#ffc47c" opacity=".55"/><path d="${ribbon(tp, 3, 0.22, 0.3)}" fill="#7a2a14" opacity=".32"/>`;
  s += `<path d="${ribbon(tp, 3, 0.02, 0.1)}" fill="#a8401e" opacity=".5"/>`;
  s += `<path d="M53.4 31.6C55.6 34 57.4 36.4 57.8 40M52.6 32.4C53.4 35 53.8 37 53.6 39.4" stroke="#ffd7a0" stroke-width=".7" fill="none" stroke-linecap="round"/>`;
  // torso, rounded haunch and the long hind foot
  s += `<path d="${ribbon([[50.4, 91, 18], [48.4, 81, 18.6], [44, 71, 15.6], [39.6, 63, 11.6]], 3)}" fill="url(#${body})"/>`;
  s += `<ellipse cx="48.4" cy="86" rx="10.4" ry="9.6" fill="#bd4a22" transform="rotate(-18 48.4 86)"/><path d="M41 82C43 75.6 50.6 75 54.6 80" stroke="#f6965a" stroke-width="1" fill="none" stroke-linecap="round" opacity=".8"/>`;
  s += `<path d="M46 92C42 95 37 95 33 94.4C31.6 93 32 91.4 34 90.8C38 90.4 43 89.6 46 87Z" fill="#c8602a"/><path d="M29.4 94.8C28.8 93.4 29.4 92 31 91.8L35.6 92.4L35.4 95Z" fill="#b0501f"/><path d="M29.6 93.4h-1.4M29.8 94.6h-1.2" stroke="#2a1608" stroke-width=".5" stroke-linecap="round"/>`;
  // cream chest
  s += `<path d="${ribbon([[35.6, 60, 5.6], [36.4, 68, 8], [38.6, 76, 9], [40.6, 84, 7.4], [41.4, 90, 5]], 3)}" fill="url(#${tc})"/>`;
  // ears with long tufts, then the head
  s += `<path d="M30 47.4C29.4 42.4 30.2 39.4 32 36.4C33.4 40.4 34.2 44 34 48Z" fill="#a8441e"/><path d="M32 36.4C31.6 35 31 34.2 30 33.6M32.4 36.6C32.6 35.2 33.2 34.4 34.2 33.8" stroke="#4a2410" stroke-width=".6" fill="none" stroke-linecap="round"/>`;
  s += `<path d="M36 47.4C35 41 36 36.6 38.6 33C40.4 37.4 41.4 42.6 41 48.4Z" fill="#c8561f"/><path d="M37.2 46.4C36.8 42 37.4 38.6 38.6 35.6C39.4 39.4 39.8 43 39.6 46.8Z" fill="#6a2c14"/><path d="M38.6 33.4C38.2 31.6 37.6 30.8 36.6 30.2M39 33.6C39.6 32 40.2 31.2 41.2 30.6M38.2 34C37.2 33 36 32.6 35 32.8" stroke="#4a2410" stroke-width=".7" fill="none" stroke-linecap="round"/>`;
  s += `<ellipse cx="33.6" cy="52.6" rx="9" ry="7.8" fill="url(#${body})"/>`;
  s += `<path d="M26.2 54C28 51.6 31 52 32 55C33 59 29 60.8 26.4 58.6ZM26.6 58.4C29.6 60.8 33.4 60 35.6 57.8C34.4 61.4 29 62.4 26.4 59.8Z" fill="#fff0da"/>`;
  s += `<ellipse cx="25.4" cy="54.8" rx="2" ry="1.6" fill="#2a1410"/><circle cx="25" cy="54.2" r=".5" fill="#a89088"/><path d="M26 56.6C26.6 58.4 28.2 59.2 30 58.8" stroke="#6a3a28" stroke-width=".5" fill="none" stroke-linecap="round"/>`;
  s += `<path d="M26.6 56C23.4 55.4 21 54 19.2 52.6M26.6 56.8C23.4 57.2 21 57.4 19 57.2" stroke="#fff4e4" stroke-width=".3" fill="none"/>`;
  s += `<circle cx="31" cy="50.6" r="2.3" fill="#150a08"/><circle cx="30.4" cy="49.8" r=".8" fill="#fff"/><path d="M28.6 49C29.6 47.8 31.8 47.8 33 49" stroke="#fff0da" stroke-width=".6" fill="none" opacity=".8"/>`;
  // small forelegs and the acorn
  s += `<path d="${ribbon([[38, 64, 4.4], [33.6, 68.4, 3.4], [30, 67.8, 2.8]], 3)}" fill="#cf5a26"/><path d="${ribbon([[40.8, 65.4, 3.8], [36.4, 70.8, 3], [31.8, 70, 2.4]], 3)}" fill="#b0451e"/>`;
  s += `<ellipse cx="27.4" cy="67.4" rx="3.7" ry="4.6" fill="#d9a548" transform="rotate(30 27.4 67.4)"/><ellipse cx="26.6" cy="66.4" rx="1.2" ry="2.4" fill="#f6d17a" opacity=".7" transform="rotate(30 26.6 66.4)"/>`;
  s += `<path d="M23.4 64.4C24.6 61.6 29.6 61.6 31.6 64.6C30 66 25.4 66.4 23.4 64.4Z" fill="#7a4a24"/><path d="M27.4 61.8V60.2" stroke="#4a2810" stroke-width=".8" stroke-linecap="round"/><path d="M28 68.6l-1.2 1.4M29.6 67.4l-1 1.6" stroke="#2a1410" stroke-width=".6" stroke-linecap="round"/>`;
  s += `<path d="M26.4 48C28 44.6 31 43.4 34 44M56 83C58 76 59 70 59 66" stroke="#ffd7a0" stroke-width=".7" fill="none" opacity=".6" stroke-linecap="round"/>`;
  s += `</g>`;

  // ---- foreground
  s += `<rect y="100" width="100" height="70" fill="url(#${shade})"/>`;
  s += `<path d="M0 124C16 118 34 126 54 122S88 118 100 124V170H0Z" fill="#6a3416"/><path d="M0 138C20 132 40 140 64 134S90 132 100 138V170H0Z" fill="#4a2410"/>`;
  let fl = "";
  for (let i = 0; i < 7; i++) fl += maple((rnd(i, 7) * 96 + 2).toFixed(0), (116 + rnd(i, 8) * 30).toFixed(0), (1.6 + rnd(i, 9) * 1.3).toFixed(1), (rnd(i, 10) * 360) | 0, ["#e03a1a", "#ff8a1e", "#ffc02a", "#c8281a"][i % 4]);
  s += fl;
  s += `<ellipse cx="14" cy="112" rx="2.4" ry="3" fill="#c88a38"/><path d="M11.8 110.6C12.6 108.6 15.8 108.6 16.4 110.8Z" fill="#6a4020"/>`;
  s += `<path d="M2 170C4 150 10 136 20 130C16 142 14 156 16 170ZM98 170C96 152 90 142 80 138C84 148 86 160 84 170Z" fill="#3a5a1a" opacity=".85"/>`;
  return s.replace(/\d+\.\d{3,}/g, (m) => (+m).toFixed(1)).replace(/(\d)\.0+(?!\d)/g, "$1").replace(/>\s+</g, "><");
};
