// Card 7: Gecko
// A green day gecko on a sun-warmed plaster wall beside an arched doorway, with bougainvillea shadows and stone steps.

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

export const art = (K) => {
  const u = K.uid;
  const wall = u("gw"), stone = u("gs"), skin = u("gk"), beam = u("gb"), arch = u("ga"), shade = u("gh"), body = u("gbd"), eyeG = u("ge");

  // ---------- the gecko
  const spine = [[63.8, 32.4, 2.2], [62, 36.4, 7], [59, 41.6, 11.2], [55.6, 47.6, 8.6], [52, 53, 9.4], [47.2, 61, 11], [42.4, 69, 10.6], [38.2, 76, 8.8], [32, 81.4, 7.2], [24, 84.4, 6], [16, 86.4, 5.2], [10.8, 90.6, 4.4], [11.4, 96, 3.6], [16.8, 98.2, 3], [21.6, 95.2, 2.4], [21.4, 91, 1.6], [17.8, 90.4, .8]];
  const bodyP = ribbon(spine, 7);
  const samp = spl(spine, 7);
  const limbs = [
    [[54.4, 56, 5.8], [60.6, 58.6, 3.8], [64, 54.6, 2.6], [65, 52.4, 2.4]],
    [[46.2, 56.4, 5.8], [40, 53.6, 3.8], [41, 48.4, 2.6], [42, 46.8, 2.4]],
    [[46.4, 70.2, 6.4], [54.4, 72.6, 4.2], [57.6, 67.6, 2.8], [58.6, 65.4, 2.4]],
    [[36.4, 72.4, 6.4], [28.6, 72, 4.2], [26.6, 66.4, 2.8], [26.8, 64.2, 2.4]],
  ];
  const limb = (pts) => ribbon(pts, 6);
  const hands = [[65.2, 52, 50], [42.2, 46.4, 6], [58.8, 65, 62], [26.8, 63.8, -12]];
  const hand = ([x, y, a]) => {
    let t = "", p = "";
    [-56, -28, 0, 28, 56].forEach((d) => {
      const r = ((a + d) * Math.PI) / 180, L = d === 0 ? 7 : d % 56 === 0 ? 5.4 : 6.4;
      const ex = x + Math.sin(r) * L, ey = y - Math.cos(r) * L;
      t += `M${x} ${y}L${ex.toFixed(1)} ${ey.toFixed(1)}`;
      p += `M${ex.toFixed(1)} ${ey.toFixed(1)}h.01`;
    });
    return `<path d="${t}" stroke-width="1.15" stroke-linecap="round" fill="none" stroke="currentColor"/><path d="${p}" stroke-width="2.5" stroke-linecap="round" stroke="#d2f27c"/>`;
  };
  const limbsP = limbs.map(limb).join("");
  const handsP = hands.map(hand).join("");
  const shapeId = u("gsh");

  let defs = `<defs>
<linearGradient id="${wall}" x1="0" y1="0" x2="100" y2="150" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffe7a8"/><stop offset=".45" stop-color="#ffc79a"/><stop offset=".8" stop-color="#f09aa4"/><stop offset="1" stop-color="#b37ab8"/></linearGradient>
<linearGradient id="${stone}" x1="0" y1="84" x2="0" y2="170" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#8d6cc0"/><stop offset=".3" stop-color="#5a478e"/><stop offset="1" stop-color="#241c52"/></linearGradient>
<linearGradient id="${beam}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c4" stop-opacity=".8"/><stop offset="1" stop-color="#fff6c4" stop-opacity="0"/></linearGradient>
<linearGradient id="${arch}" x1="0" y1="22" x2="0" y2="62" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#6a4cb8"/><stop offset="1" stop-color="#2a2a78"/></linearGradient>
<linearGradient id="${shade}" x1="0" y1="96" x2="0" y2="170" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#1c1245" stop-opacity="0"/><stop offset="1" stop-color="#1c1245" stop-opacity=".6"/></linearGradient>
<linearGradient id="${body}" x1="66" y1="36" x2="14" y2="92" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#b6f06a"/><stop offset=".35" stop-color="#4fc457"/><stop offset=".75" stop-color="#25905a"/><stop offset="1" stop-color="#1a6a56"/></linearGradient>
<radialGradient id="${eyeG}" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff2a0"/><stop offset=".6" stop-color="#ffc83a"/><stop offset="1" stop-color="#d9731c"/></radialGradient>
<g id="${shapeId}"><path d="${bodyP}"/><path d="${limbsP}"/></g>
</defs>`;
  let s = defs;

  // ---------- wall
  s += `<rect width="100" height="170" fill="url(#${wall})"/>`;
  // plaster mottling and cracks
  s += `<g fill="#fff3d0" opacity=".28"><ellipse cx="30" cy="34" rx="22" ry="10"/><ellipse cx="66" cy="70" rx="14" ry="22"/></g><g fill="#c8688c" opacity=".16"><ellipse cx="14" cy="76" rx="16" ry="9"/><ellipse cx="72" cy="44" rx="12" ry="8"/></g>`;
  s += `<path d="M70 52 l-4 6 l3 4 l-3 6 M33 28 l3 4 l-2 4" stroke="#b86a78" stroke-width=".5" fill="none" opacity=".45"/>`;
  let dots = "";
  for (let i = 0; i < 80; i++) { const a = Math.sin(i * 17.3) * 9999, b = Math.sin(i * 5.7 + 2) * 7777; dots += `M${((a - Math.floor(a)) * 94 + 3).toFixed(1)} ${((b - Math.floor(b)) * 70 + 20).toFixed(1)}h.01`; }
  s += `<path d="${dots}" stroke="#a45a6a" stroke-width=".9" stroke-linecap="round" opacity=".28"/>`;
  // sun beams across the wall
  s += `<path d="M44 0 L70 0 L30 120 L0 120 Z" fill="url(#${beam})" opacity=".55"/><path d="M76 0 L90 0 L62 90 L50 90 Z" fill="url(#${beam})" opacity=".4"/>`;
  // roof edge
  s += `<path d="M0 0 H100 V13 C90 17 80 12 70 16 C58 20 48 13 36 17 C24 20 12 14 0 17Z" fill="#c8482c"/><path d="M0 4 H100 M0 9 H100" stroke="#8a2a2a" stroke-width=".8" opacity=".5"/><path d="M0 13 C12 17 24 13 36 17 C48 13 58 20 70 16 C80 12 90 17 100 13 V19 H0Z" fill="#7a2f4a" opacity=".3"/>`;
  // doorway with a rounded arch
  s += `<path d="M3 64 V38 C3 25 12 20 18 20 C25 20 33 25 33 38 V64Z" fill="#fff0cc"/>`;
  s += `<path d="M6.4 64 V38.6 C6.4 28 13 23.4 18 23.4 C23 23.4 29.6 28 29.6 38.6 V64Z" fill="url(#${arch})"/>`;
  s += `<path d="M18 23.6 V64 M6.4 44 H29.6" stroke="#a48ae0" stroke-width=".7" opacity=".6"/>`;
  s += `<path d="M7.6 36 C8 29 12 26 16 25" stroke="#c8b4f8" stroke-width=".9" fill="none" opacity=".7" stroke-linecap="round"/>`;
  s += `<circle cx="22" cy="46" r="1.1" fill="#ffd36a"/>`;
  s += `<path d="M3 64 V38 C3 25 12 20 18 20" stroke="#fffaf0" stroke-width="1" fill="none" opacity=".8"/>`;
  // steps below the door
  s += `<path d="M2 64 H36 V68 H2Z" fill="#fff0cc"/><path d="M0 68 H38 V73 H0Z" fill="#f6b6bc"/><path d="M0 73 H40 V79 H0Z" fill="#fff0cc"/><path d="M0 79 H42 V85 H0Z" fill="#e79bb0"/>`;
  s += `<path d="M2 68 H36 M0 73 H38 M0 79 H40 M0 85 H42" stroke="#b05a7e" stroke-width=".5" opacity=".5"/>`;
  s += `<path d="M2 64 H36" stroke="#fff" stroke-width=".7" opacity=".8"/>`;
  // dappled shadows of leaves
  s += `<g fill="#8a4a9a" opacity=".16"><ellipse cx="74" cy="60" rx="5" ry="2.4" transform="rotate(-30 74 60)"/><ellipse cx="66" cy="50" rx="4.4" ry="2" transform="rotate(20 66 50)"/><ellipse cx="46" cy="30" rx="4" ry="1.8" transform="rotate(-20 46 30)"/><ellipse cx="54" cy="26" rx="5" ry="2" transform="rotate(30 54 26)"/><ellipse cx="38" cy="90" rx="5" ry="2" transform="rotate(-10 38 90)"/></g>`;
  // bougainvillea
  const bract = (x, y, r, c) => `<g transform="translate(${x} ${y}) rotate(${(x * 13 + y * 7) % 360})"><path d="M0 0 L${r} -${r * 0.4} L${r * 0.7} ${r * 0.7}Z M0 0 L-${r * 0.5} -${r} L${r * 0.5} -${r * 0.8}Z M0 0 L-${r} ${r * 0.3} L-${r * 0.3} ${r}Z" fill="${c}"/></g>`;
  s += `<path d="M82 24 C74 24 68 28 62 26 C56 24 54 22 50 22" stroke="#6a3a2a" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
  s += `<g fill="#3f9a4a"><ellipse cx="70" cy="27" rx="3.6" ry="1.8" transform="rotate(-20 70 27)"/><ellipse cx="60" cy="27.6" rx="3.6" ry="1.8" transform="rotate(25 60 27.6)"/><ellipse cx="55" cy="21.4" rx="3.4" ry="1.7" transform="rotate(-30 55 21.4)"/><ellipse cx="74" cy="22" rx="3.4" ry="1.7" transform="rotate(30 74 22)"/><ellipse cx="66" cy="22" rx="3.2" ry="1.6" transform="rotate(-10 66 22)"/></g>`;
  s += [[72, 29, 3.6, "#e8409a"], [66, 30, 3, "#ff6aaa"], [58, 24, 3.4, "#e8409a"], [63, 24, 3, "#ff80b8"], [52, 25, 3, "#ff6aaa"], [76, 25, 3.2, "#ff80b8"], [69, 24.6, 2.6, "#e8409a"], [60, 30, 2.8, "#ff6aaa"]].map(([x, y, r, c]) => bract(x, y, r, c)).join("");
  s += `<g fill="#fff2b0"><circle cx="72" cy="29" r=".7"/><circle cx="58" cy="24" r=".7"/><circle cx="66" cy="30" r=".7"/></g>`;

  // ---------- stone base and the pot
  s += `<path d="M0 86 H100 V170 H0Z" fill="url(#${stone})"/>`;
  s += `<path d="M0 86 H100" stroke="#ffe4c0" stroke-width="1.2" opacity=".8"/><path d="M0 87.4 H100" stroke="#cfa8e8" stroke-width=".7" opacity=".6"/>`;
  let jn = "";
  [[96, 0], [108, 1], [120, 0], [132, 1], [146, 0]].forEach(([y, o]) => { jn += `M0 ${y}H100`; for (let x = (o ? 12 : 26); x < 100; x += 28) jn += `M${x} ${y - 12}V${y}`; });
  jn += "M14 86V96M40 86V96M68 86V96M92 86V96";
  s += `<path d="${jn}" stroke="#2c2060" stroke-width=".9" opacity=".6" fill="none"/>`;
  s += `<path d="M8 90 H34 M46 91 H64 M72 90 H90" stroke="#b69ae0" stroke-width=".6" opacity=".45"/>`;
  // terracotta pot with a succulent
  s += `<path d="M64 80 H78 L76 88 H66Z" fill="#c8583a"/><path d="M63 79 H79 V81.6 H63Z" fill="#e0724a"/><path d="M66 82 L67 88" stroke="#fff" stroke-width=".6" opacity=".3"/>`;
  s += `<g fill="#58b878"><path d="M70.6 79 C66 76 64 72 65.6 69 C69 71 70.6 74 70.6 79Z"/><path d="M71 79 C75 76 78 72 76.6 68 C73 70 71 74 71 79Z"/><path d="M70.8 79 C70 74 70 70 71 67 C72.4 70 72.4 74 70.8 79Z" fill="#7ad090"/></g>`;
  s += `<circle cx="71" cy="66.6" r="1.1" fill="#ff7a6a"/>`;
  // lower dark shade over the stone
  s += `<rect y="96" width="100" height="74" fill="url(#${shade})"/>`;

  // ---------- the gecko: shadow, body, details
  s += `<use href="#${shapeId}" transform="translate(1.8 2.2)" fill="#7a2f6a" opacity=".33"/>`;
  s += `<use href="#${shapeId}" fill="url(#${body})"/>`;
  s += `<g color="#46b957">${handsP}</g>`;
  // belly-side light along the left flank and a dark back stripe
  s += `<path d="${ribbon(spine.slice(2, 10).map(([x, y, w]) => [x + 0.1, y, w * 0.34]), 6)}" fill="#1f7a48" opacity=".45"/>`;
  s += `<path d="${ribbon(spine.slice(2, 9).map(([x, y, w], i, a) => [x + w * 0.2, y - w * 0.12, w * 0.12]), 6)}" fill="#d8ff94" opacity=".55"/>`;
  // red-orange spots along the back, bands on the tail
  let spots = "", bands = "";
  [26, 32, 38, 44, 50, 56, 62].forEach((i, k) => { const p = samp[i]; spots += `<ellipse cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" rx="${(1.5 - k * 0.1).toFixed(1)}" ry="${(1.1 - k * 0.07).toFixed(1)}" fill="#f0553a" transform="rotate(-62 ${p[0].toFixed(1)} ${p[1].toFixed(1)})"/>`; });
  for (let i = 74; i < samp.length - 16; i += 5) { const p = samp[i], q = samp[i + 1], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / d, ny = (q[0] - p[0]) / d, w = p[2] * 0.5; bands += `M${(p[0] - nx * w).toFixed(1)} ${(p[1] - ny * w).toFixed(1)}L${(p[0] + nx * w).toFixed(1)} ${(p[1] + ny * w).toFixed(1)}`; }
  s += spots;
  s += `<path d="${bands}" stroke="#14684a" stroke-width="1" opacity=".6" fill="none" stroke-linecap="round"/>`;
  let sc = "";
  for (let i = 16; i < 64; i += 2) { const p = samp[i], j = (i * 37) % 7 - 3; sc += `M${(p[0] + j * 0.5).toFixed(1)} ${(p[1] + (j % 3) * 0.6).toFixed(1)}h.01`; }
  s += `<path d="${sc}" stroke="#e8ffb0" stroke-width=".8" stroke-linecap="round" opacity=".55"/>`;
  // snout tint and the eye stripe
  s += `<path d="${ribbon([[63.8, 32.4, 2.2], [62, 36.4, 7], [60.2, 39.6, 9.4]], 5)}" fill="#34c0b0" opacity=".7"/>`;
  s += `<path d="M62 45 L57 50.4 M62.4 40.4 L63.4 37.4" stroke="#e8553a" stroke-width=".7" stroke-linecap="round" opacity=".8"/>`;
  s += `<path d="M64.6 34.4 C63.8 36.6 62.4 38 62 40.4" stroke="#0f5a4a" stroke-width=".5" fill="none" opacity=".7"/>`;
  s += `<path d="M60.8 33.8h.01M63.2 34.8h.01" stroke="#14584a" stroke-width=".8" stroke-linecap="round"/>`;
  // eyes
  const eye = (x, y) => `<circle cx="${x}" cy="${y}" r="2.5" fill="#2f9a50"/><circle cx="${x}" cy="${y}" r="1.95" fill="url(#${eyeG})"/><ellipse cx="${x}" cy="${y}" rx=".5" ry="1.5" fill="#1a1020" transform="rotate(35 ${x} ${y})"/><circle cx="${x - 0.7}" cy="${y - 0.8}" r=".5" fill="#fff"/>`;
  s += eye(61.6, 43.6) + eye(55.4, 40.4);
  // rim light on the sunward edge
  s += `<path d="M57 36.6 C58.8 34.4 61.4 33.4 62.8 33.6" stroke="#eaffc0" stroke-width=".7" fill="none" stroke-linecap="round" opacity=".8"/>`;
  s += `<path d="M49 57 C46.4 62 44.4 66 41.6 72" stroke="#d6ff9a" stroke-width=".8" fill="none" stroke-linecap="round" opacity=".5"/>`;

  // foreground leaves at the bottom corners
  s += `<g fill="#1a5a58" opacity=".9"><path d="M0 170 C4 150 12 140 24 138 C18 148 14 160 14 170Z"/><path d="M100 170 C96 154 88 146 76 144 C82 154 86 162 86 170Z"/></g><g fill="#2f8a6a" opacity=".8"><path d="M0 170 C3 156 8 150 14 146 C11 156 10 164 10 170Z"/><path d="M100 170 C97 160 92 154 86 152 C90 160 90 166 90 170Z"/></g>`;
  return s.replace(/\d+\.\d{3,}/g, (m) => (+m).toFixed(1)).replace(/(\d)\.0+(?!\d)/g, "$1").replace(/>\s+</g, "><");
};
