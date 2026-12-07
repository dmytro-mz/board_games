// Card 6: Flamingo
// Two flamingos wading in a dusk lagoon: the big one stands tall on a warm pink-violet sky, the other feeds behind it.

// Catmull-Rom spline through [x, y, width] points, drawn as a smooth filled ribbon.
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
function ribbon(pts, n = 6) {
  n = Math.max(2, Math.round(n / 2));
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const s = [];
  for (let i = 1; i < P.length - 2; i++) for (let j = 0; j < n; j++) s.push([0, 1, 2].map((k) => cr(P[i - 1][k], P[i][k], P[i + 1][k], P[i + 2][k], j / n)));
  s.push(pts[pts.length - 1].slice());
  const L = [], R = [];
  s.forEach((p, i) => {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, w = p[2] / 2;
    L.push([p[0] - (dy / d) * w, p[1] + (dx / d) * w]);
    R.push([p[0] + (dy / d) * w, p[1] - (dx / d) * w]);
  });
  const ring = L.concat(R.reverse());
  const f = (q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let d = `M${f(mid(ring[ring.length - 1], ring[0]))}`;
  for (let i = 0; i < ring.length; i++) d += `Q${f(ring[i])} ${f(mid(ring[i], ring[(i + 1) % ring.length]))}`;
  return d + "Z";
}
const line = (pts) => "M" + pts.map((p) => `${p[0]} ${p[1]}`).join("L");

export const art = (K) => {
  const u = K.uid;
  const sky = u("fsk"), wat = u("fwa"), bod = u("fbo"), halo = u("fha"), neck = u("fne"), leg = u("fle"), bank = u("fba"), fade = u("ffa");

  const defs = `<defs>
<linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="50" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#5d44ae"/><stop offset=".4" stop-color="#c45fae"/><stop offset=".78" stop-color="#ff9a8c"/><stop offset="1" stop-color="#ffd59c"/></linearGradient>
<linearGradient id="${wat}" x1="0" y1="47" x2="0" y2="170" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f7a9b4"/><stop offset=".12" stop-color="#b98ad2"/><stop offset=".33" stop-color="#5f6fd2"/><stop offset=".6" stop-color="#2c3f9e"/><stop offset="1" stop-color="#171d58"/></linearGradient>
<radialGradient id="${halo}" cx="63" cy="31" r="30" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff0c4" stop-opacity=".85"/><stop offset=".45" stop-color="#ffd0b0" stop-opacity=".32"/><stop offset="1" stop-color="#ffb0b8" stop-opacity="0"/></radialGradient>
<linearGradient id="${bod}" x1="0" y1="44" x2="0" y2="70" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffc9c6"/><stop offset=".45" stop-color="#fb93a8"/><stop offset="1" stop-color="#d95c80"/></linearGradient>
<linearGradient id="${neck}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e86f90"/><stop offset=".55" stop-color="#ff9fb0"/><stop offset="1" stop-color="#ffd0c8"/></linearGradient>
<linearGradient id="${leg}" x1="0" y1="66" x2="0" y2="98" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f27c98"/><stop offset=".7" stop-color="#d9628a"/><stop offset="1" stop-color="#8a58b8"/></linearGradient>
<linearGradient id="${bank}" x1="0" y1="118" x2="0" y2="170" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#5a2a62"/><stop offset="1" stop-color="#1e1038"/></linearGradient>
<linearGradient id="${fade}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#150c34" stop-opacity="0"/><stop offset="1" stop-color="#150c34" stop-opacity=".55"/></linearGradient>
</defs>`;

  // ---- sky and sun
  let s = defs + `<rect width="100" height="170" fill="url(#${sky})"/>`;
  s += `<circle cx="63" cy="31" r="30" fill="url(#${halo})"/>`;
  s += `<g fill="#ffb9b0" opacity=".5"><ellipse cx="20" cy="37" rx="19" ry="1.5"/><ellipse cx="48" cy="41" rx="24" ry="1.2"/><ellipse cx="84" cy="35" rx="14" ry="1.3"/></g>`;
  s += `<g fill="#8b5cc0" opacity=".45"><ellipse cx="22" cy="24" rx="18" ry="1.6"/><ellipse cx="70" cy="21" rx="16" ry="1.2"/><ellipse cx="38" cy="28" rx="10" ry="1"/></g>`;
  s += `<circle cx="63" cy="31" r="7.6" fill="#fff2cf"/><circle cx="61" cy="29.4" r="5.4" fill="#fffbe8" opacity=".7"/>`;
  // far shore
  s += `<path d="M0 46 C8 43 14 45 22 44 C32 41 40 45 52 44 C64 43 72 45 100 44 V50 H0Z" fill="#6a4aa6" opacity=".75"/>`;
  s += `<path d="M0 47 H100 V52 H0Z" fill="#8a5cb8" opacity=".6"/>`;
  // ---- lagoon
  s += `<rect y="47" width="100" height="123" fill="url(#${wat})"/>`;
  // sun reflection
  const refl = [[49, 9, .7], [52, 8, .6], [55, 10, .55], [59, 7, .5], [63, 11, .42], [68, 8, .36], [74, 10, .3], [81, 7, .22]];
  s += refl.map(([y, w, o], i) => `<ellipse cx="${63 + (i % 2 ? 2 : -2)}" cy="${y}" rx="${w}" ry=".9" fill="#fff0c8" opacity="${o}"/>`).join("");
  // ripples texture
  let rip = "";
  for (let i = 0; i < 46; i++) {
    const a = Math.sin(i * 12.9 + 1.7) * 43758.5, b = Math.sin(i * 7.3 + 4.1) * 24634.6;
    const x = (a - Math.floor(a)) * 92 + 2, y = 52 + (b - Math.floor(b)) * 52;
    rip += `M${x.toFixed(1)} ${y.toFixed(1)}h${(3 + (i % 4) * 2.2).toFixed(1)}`;
  }
  s += `<path d="${rip}" stroke="#d9c4ff" stroke-width=".5" opacity=".38" fill="none"/>`;

  // distant flock
  const tiny = (x, y, k, fl = 1) => `<g transform="translate(${x} ${y}) scale(${k * fl} ${k})" fill="#f9a6c0" stroke="#f9a6c0" stroke-linecap="round"><path d="M-4 0 Q0 -3 5 -1 Q1 2 -4 0Z" stroke="none"/><path d="M-3 -1 Q-6 -4 -4 -7 Q-3 -9 -5 -9.5" fill="none" stroke-width="1"/><path d="M-1 1 V7 M1 1 V6" fill="none" stroke-width=".55" stroke="#e77da0"/></g>`;
  s += `<g opacity=".8">${tiny(8, 55, .8)}${tiny(14, 54, .7, -1)}${tiny(22, 56, .75)}${tiny(73, 55, .7, -1)}${tiny(78, 56, .65)}</g>`;
  s += `<path d="M4 58 H26 M70 58 H80" stroke="#e8c4ff" stroke-width=".5" opacity=".5"/>`;

  // ---- second flamingo, feeding behind (faces right)
  {
    const nk = ribbon([[17, 70, 3.2], [22, 69, 2.9], [26, 73, 2.5], [25, 80, 2.4], [27, 86, 2.5]]);
    s += `<g opacity=".92" transform="translate(4 3) scale(.94)">`;
    s += `<path d="M14 82 V93 M17 82 V92" stroke="#d6709c" stroke-width="1" stroke-linecap="round" fill="none"/>`;
    s += `<path d="M4 69 C8 63 18 62 22 68 C24 74 19 82 11 82 C5 80 2 74 4 69Z" fill="#f7a0bd"/>`;
    s += `<path d="M5 73 C1 73 -2 75 -4 78 C1 79 5 78 8 76Z" fill="#3a2a58"/>`;
    s += `<path d="${nk}" fill="#f7a0bd"/>`;
    s += `<path d="M7 68 C11 66 17 66 21 70 C17 74 11 76 6 74Z" fill="#fbb4cc"/><path d="M8 70 q2 2 4 0 M12 70 q2 2 4 0 M9 72.6 q2 2 4 0 M13 72.4 q2 2 4 0" stroke="#e873a0" stroke-width=".45" fill="none"/>`;
    s += `<path d="M5 69 C9 64 17 63 20 67" stroke="#ffd7d0" stroke-width=".9" fill="none" stroke-linecap="round"/>`;
    s += `<ellipse cx="27.6" cy="87.4" rx="2.6" ry="1.9" fill="#fbb2c8" transform="rotate(25 27.6 87.4)"/>`;
    s += `<path d="M28.6 86.6 C31.6 86.6 32.8 88.6 32.8 91.4 L30.6 90 C30 88.8 29.4 88.6 28 88.6Z" fill="#33263f"/>`;
    s += `<ellipse cx="22" cy="95" rx="9" ry="1.6" fill="#f0d8ff" opacity=".4"/><ellipse cx="29" cy="92" rx="6" ry="1.1" fill="#fff" opacity=".35"/>`;
    s += `</g>`;
  }

  // ---- main flamingo, facing left
  const body = "M29.5 57 C28.6 50.5 33.6 46 41.5 45.8 C50.5 45.4 60.5 49 71.5 56.6 C62.5 61.5 52.5 67.8 42 68 C34 68 30 63.6 29.5 57Z";
  // legs: the standing one and the folded one
  s += `<path d="M44 66 L50.5 78 L41 74" stroke="#bd5686" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  s += `<path d="M39.6 66 C39.4 74 38.6 82 38.4 90.5" stroke="url(#${leg})" stroke-width="1.9" stroke-linecap="round" fill="none"/>`;
  s += `<path d="M39 66 C38.8 74 38 82 37.8 90" stroke="#ffb3c4" stroke-width=".55" stroke-linecap="round" fill="none" opacity=".8"/>`;
  s += `<circle cx="38.6" cy="82.3" r="1.5" fill="#c9618e"/>`;
  s += `<path d="M38.4 90.5 L33 96.4 L37.4 95 L38.4 97.4 L40 95 L44.6 96.2Z" fill="#a85a9e" opacity=".8"/>`;
  // water over the feet and ripples
  s += `<ellipse cx="38.6" cy="95.4" rx="9" ry="2" fill="#4f5cc0" opacity=".5"/>`;
  s += `<ellipse cx="38.6" cy="94.8" rx="11" ry="2.4" fill="none" stroke="#f6e6ff" stroke-width=".6" opacity=".7"/><ellipse cx="38.6" cy="95.2" rx="17" ry="3.8" fill="none" stroke="#f6e6ff" stroke-width=".4" opacity=".4"/>`;
  // reflection of the bird
  s += `<ellipse cx="46" cy="104" rx="22" ry="3.6" fill="#f98fb0" opacity=".16"/>`;

  // neck: a long S
  const nkp = [[33.5, 56, 6], [27.4, 52.4, 4.6], [24.4, 45, 3.8], [27.4, 38.4, 3.3], [32, 33.4, 3.1], [30.6, 28, 2.9], [26.6, 24.6, 3]];
  const nkd = ribbon(nkp, 7);
  s += `<path d="${nkd}" fill="#d95f86" transform="translate(.9 .5)" opacity=".8"/>`;
  s += `<path d="${nkd}" fill="url(#${neck})"/>`;
  s += `<path d="M25.6 46 C25.6 42 28.2 39.6 30.6 37.2 C33 35 33.6 32.6 31.6 29" stroke="#ffe6dc" stroke-width=".8" fill="none" stroke-linecap="round" opacity=".7"/>`;
  s += `<path d="M28 52.4 C25.6 49.4 25 46 25.6 43" stroke="#c94f7c" stroke-width=".7" fill="none" stroke-linecap="round" opacity=".5"/>`;
  // body
  s += `<path d="${body}" fill="url(#${bod})"/>`;
  const cl = u("fc");
  s += `<clipPath id="${cl}"><path d="${body}"/></clipPath><g clip-path="url(#${cl})">`;
  s += `<path d="M30 60 C36 66 44 67 54 64 L54 72 L28 72Z" fill="#cc4f78" opacity=".35"/>`;
  s += `<path d="M30 52 C30 47 36 45.6 42 45.6 C48 45.6 52 47 56 49" stroke="#fff2e4" stroke-width="1.4" fill="none" opacity=".8" stroke-linecap="round"/>`;
  // folded wing: coverts, scalloped, then the red-and-black flight feathers
  s += `<path d="M36 50.5 C45 47.6 58 50.5 72 57 C62 60.5 51 63 43 61.4 C37 59 34.6 54.6 36 50.5Z" fill="#ffb1bd"/>`;
  let sc = "";
  for (let r = 0; r < 4; r++) for (let c = 0; c < 8 - r; c++) { const x = 37 + c * 4 + r * 1.2 + (r % 2) * 1.8, y = 51.4 + r * 2.7 + c * 0.55; sc += `M${x.toFixed(1)} ${y.toFixed(1)}q1.8 2.6 3.6 0`; }
  s += `<path d="${sc}" stroke="#f0668c" stroke-width=".55" fill="none" opacity=".75"/>`;
  s += `<path d="M44 61.6 C52 63 62 59.6 72 57 C64 62.6 54 66 44 66Z" fill="#e8476f"/>`;
  s += `<path d="M52 64.6 C60 62.8 67 60 73.5 56.6 C69 60.4 62 65 54 66.4Z" fill="#2d2145"/>`;
  s += `<path d="M56 62.6 L52 66 M60 61.4 L57 65.4 M64 59.8 L61.6 63.6 M68 58.4 L66.4 61.6" stroke="#6a4a8a" stroke-width=".5"/>`;
  s += `</g>`;
  s += `<path d="M30.6 52 C32 47.6 36.6 46 42 45.8 C49 45.6 56 47.6 62 50.5" stroke="#fff0e0" stroke-width=".8" fill="none" opacity=".75" stroke-linecap="round"/>`;
  // head and bill
  s += `<ellipse cx="25.6" cy="23.8" rx="3.7" ry="3" fill="#ffa7b5"/><ellipse cx="25.6" cy="22.8" rx="2.9" ry="1.5" fill="#ffd9d2" opacity=".6"/>`;
  s += `<path d="M23.4 21.6 C20.2 20.8 17.2 22.4 16.6 26.2 C16.4 28.4 17.2 30 18.8 31.2 L19.8 29.6 C19.4 27.6 20.6 26.4 23 25.6 C24.6 25 25.4 23.6 24.6 22.4Z" fill="#fff0e2"/>`;
  s += `<path d="M19.2 25 C17.6 25.6 16.8 27.4 17.2 29.4 C17.5 30.6 18.2 31.4 18.9 31.6 L19.8 29.6 C19.5 28 20 26.6 21.3 25.6Z" fill="#2c2038"/>`;
  s += `<path d="M18.9 31.6 C17.4 30.6 16.4 28.8 16.6 26.2" stroke="#2c2038" stroke-width="1" fill="none" stroke-linecap="round"/>`;
  s += `<circle cx="24.6" cy="22.6" r="1.1" fill="#fff0a8"/><circle cx="24.4" cy="22.6" r=".55" fill="#1e1230"/>`;
  s += `<path d="M24 20.6 C25.6 20 27.6 20.6 28.4 22" stroke="#ffd4d0" stroke-width=".6" fill="none" opacity=".8"/>`;

  // sparkles and a few birds in flight
  s += `<g fill="#fff" opacity=".8">${[[12,66,.7],[44,58,.6],[60,74,.8],[70,64,.6],[52,88,.7],[24,100,.6],[66,96,.8],[74,82,.5]].map(([x,y,r])=>`<path d="M${x-r*2.4} ${y}H${x+r*2.4}M${x} ${y-r}V${y+r}" stroke="#fff" stroke-width=".5" opacity=".9"/><circle cx="${x}" cy="${y}" r="${r*.6}"/>`).join("")}</g>`;
  s += `<g stroke="#5a2f86" stroke-width=".8" fill="none" stroke-linecap="round" opacity=".7"><path d="M44 33 q2.4 -2.4 5 0 q2.4 -2.4 5 0"/><path d="M54 25 q2 -2 4 0 q2 -2 4 0" transform="translate(-2 4)"/><path d="M70 40 q1.6 -1.6 3.4 0 q1.6 -1.6 3.4 0"/></g>`;
  // ---- foreground: dark bank, reeds, cattails
  s += `<path d="M0 120 C14 114 30 126 48 120 S86 112 100 120 V170 H0Z" fill="url(#${bank})"/>`;
  s += `<path d="M0 134 C16 130 30 142 52 134 S84 130 100 136 V170 H0Z" fill="#2c1648" opacity=".85"/>`;
  s += `<g fill="#a23f66" opacity=".8"><path d="M4 140 q8 -8 14 -2 q-6 7 -14 2Z"/><path d="M60 138 q8 -8 16 -2 q-8 8 -16 2Z"/><path d="M34 148 q6 -7 13 -2 q-5 7 -13 2Z"/></g>`;
  s += `<g fill="#7a3470" opacity=".8"><path d="M18 150 q7 -7 14 -1 q-7 6 -14 1Z"/><path d="M78 148 q6 -7 14 -2 q-7 7 -14 2Z"/></g>`;
  s += `<rect y="104" width="100" height="66" fill="url(#${fade})"/>`;
  const reed = (x, h, lean, c) => `<path d="M${x} 150 C${x + lean * 0.3} ${150 - h * 0.5} ${x + lean * 0.7} ${150 - h * 0.8} ${x + lean} ${150 - h}" stroke="${c}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`;
  s += `<g>${reed(6, 62, -2, "#3b2a78")}${reed(10, 50, 5, "#2c2268")}${reed(14, 70, 3, "#4a3490")}${reed(18, 38, 8, "#2c2268")}${reed(3, 40, 3, "#4a3490")}</g>`;
  s += `<path d="M7 112 V100" stroke="#4a2440" stroke-width="2.8" stroke-linecap="round"/><path d="M7 110 V102" stroke="#a5566a" stroke-width=".8" stroke-linecap="round"/>`;
  s += `<path d="M14 118 V108" stroke="#4a2440" stroke-width="2.6" stroke-linecap="round"/>`;
  s += `<g>${reed(76, 44, 3, "#2c2268")}${reed(80, 56, -3, "#3b2a78")}${reed(72, 34, 5, "#4a3490")}</g>`;
  s += `<path d="M0 154 q6 -16 8 -22 q1 12 5 22Z M26 156 q3 -12 8 -18 q-1 11 2 18Z M60 156 q4 -12 10 -16 q-2 10 0 16Z M86 156 q2 -14 8 -20 q0 12 4 20Z" fill="#21114a"/>`;
  return s.replace(/\d+\.\d{3,}/g, (m) => (+m).toFixed(1)).replace(/(\d)\.0+(?!\d)/g, "$1").replace(/>\s+</g, "><");
};
