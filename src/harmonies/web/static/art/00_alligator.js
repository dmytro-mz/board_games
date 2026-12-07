// Card 0: Alligator. A big American alligator lying on a mud bank in an autumn swamp, side view, facing right.
const bez = (p, t) => {
  const u = 1 - t;
  const x = u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6];
  const y = u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7];
  const dx = 3 * u * u * (p[2] - p[0]) + 6 * u * t * (p[4] - p[2]) + 3 * t * t * (p[6] - p[4]);
  const dy = 3 * u * u * (p[3] - p[1]) + 6 * u * t * (p[5] - p[3]) + 3 * t * t * (p[7] - p[5]);
  return [x, y, (Math.atan2(dy, dx) * 180) / Math.PI];
};

export const art = (K) => {
  const id = (n) => K.uid(n);
  const sky = id("sk"), wat = id("wa"), body = id("bo"), bank = id("bk"), clip = id("cl"), crown = id("cr"), belly = id("be"), glow = id("gl"), shade = id("sh");

  // ---- trees of the far shore
  const circ = (list, f) => `<path d="${list.map(([x, y, r]) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0`).join("")}" fill="${f}"/>`;
  const tree = (x, y, h, c1, c2, c3, k = 1) => {
    const r = 7 * k;
    const blobs = [[0, -h, r * 1.3], [-r * 0.95, -h + r * 0.5, r], [r * 0.95, -h + r * 0.6, r * 0.95], [-r * 0.1, -h - r * 1, r * 0.9]];
    const sh = (f, dx, dy, m) => blobs.map(([bx, by, br]) => [bx + br * dx, by + br * dy, br * m]);
    return `<path d="M${x} ${y} C${x + 0.4} ${y - h * 0.5} ${x - 0.6} ${y - h * 0.8} ${x} ${y - h}" stroke="#6a3a22" stroke-width="${1.6 * k}" fill="none" stroke-linecap="round"/>` +
      `<g transform="translate(${x} ${y})">${circ(blobs, c1)}${circ(sh(0, -0.22, -0.25, 0.78), c2)}</g>`;
  };

  // ---- scutes along the back
  const back = [[3, 74, 12, 73.5, 20, 69, 28, 64], [28, 64, 32, 61.4, 38, 59.2, 44, 59.4], [44, 59.4, 50, 59.4, 54, 58.4, 58, 56.8]];
  let scutes = "";
  let scl = "";
  back.forEach((seg, si) => {
    const n = si === 0 ? 11 : 6;
    for (let i = 0; i < n; i++) {
      const [x, y, a] = bez(seg, (i + 0.5) / n);
      const r = (a * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r);
      const w = 1.3 + (si === 0 ? (i / n) * 0.9 : 1.2), t = w * 1.15;
      scutes += `M${(x - w * c).toFixed(1)} ${(y - w * sn).toFixed(1)}L${(x + t * sn).toFixed(1)} ${(y - t * c).toFixed(1)}L${(x + w * c).toFixed(1)} ${(y + w * sn).toFixed(1)}Z`;
    }
  });
  let plates = "";
  [[3.5, 74.5, 12, 74, 20, 71, 28, 67], [28, 67, 32, 64.4, 38, 62.4, 44, 62.8], [44, 62.8, 50, 62.8, 54, 61.8, 58, 60.4]].forEach((seg, si) => {
    const n = si === 0 ? 10 : 5;
    for (let i = 0; i < n; i++) {
      const [x, y, a] = bez(seg, (i + 0.5) / n);
      const r = (a * Math.PI) / 180;
      plates += `M${(x - Math.cos(r)).toFixed(1)} ${(y - Math.sin(r)).toFixed(1)}l${(2 * Math.cos(r)).toFixed(1)} ${(2 * Math.sin(r)).toFixed(1)}`;
    }
  });
  // cross bands on tail and flank, belly scale rows
  let bands = "";
  for (let i = 0; i < 9; i++) bands += `M${8 + i * 5.3} 56q2 12 -1.5 24`;
  let bellyRows = "";
  for (let i = 0; i < 12; i++) bellyRows += `M${20 + i * 3.3} 76q-.5 -3.4 1.3 -5.6`;

  const bodyPath = "M3 74 C12 73.5 20 69 28 64 C32 61.4 38 59.2 44 59.4 C50 59.4 54 58.4 58 56.8 C60 55 62 53.2 64.5 53.6 C67 54.4 68 56.6 71 57.2 C73 57.5 74.2 55.8 76 56.3 C77.8 56.8 78.2 59.4 76.8 61 L76.2 62.4 C72 65 66 65 60.5 66.4 C57 68 54.5 71.5 52 74.2 C46 77 36 77 30 75.4 C22 76.4 12 76.4 3 74 Z";

  const leg = (pts, w, c, foot, fc) => {
    const d = `M${pts[0]} ${pts[1]} L${pts[2]} ${pts[3]} L${pts[4]} ${pts[5]}`;
    const [fx, fy] = [pts[4], pts[5]];
    return `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<g stroke="${fc}" stroke-width="${(w * 0.28).toFixed(1)}" stroke-linecap="round" fill="none">${[[4.6, -1.8], [5.4, -0.2], [5.4, 1.4], [4.2, 2.8]].map(([dx, dy]) => `<path d="M${fx} ${fy} L${fx + dx * foot} ${fy + dy * foot}"/>`).join("")}</g>`;
  };

  // ---- teeth
  let teeth = "";
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const x = 75.5 - t * 15;
    const y = 60.8 + Math.sin(t * 2.4) * 2.6 + t * 0.9;
    teeth += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} l.45 1.5 l.45 -1.5 z" fill="#fbf6e2"/>`;
  }

  // reeds in the foreground
  const blade = (x, y, h, lean, c, w = 1.8) => `<path d="M${x} ${y} C${x + lean * 0.2} ${y - h * 0.5} ${x + lean * 0.7} ${y - h * 0.8} ${x + lean} ${y - h} C${x + lean * 0.7 + w} ${y - h * 0.8} ${x + w} ${y - h * 0.4} ${x + w * 1.2} ${y} Z" fill="${c}"/>`;
  const leaves = (x, y, k, rot, c1, c2) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})">${[-55, -22, 10, 40].map((a, i) => `<path transform="rotate(${a})" d="M0 0C-5 -10 -4 -22 0 -32C4 -22 5 -10 0 0Z" fill="${i % 2 ? c1 : c2}"/>`).join("")}</g>`;

  return (`<defs>
<linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7d58a"/><stop offset=".6" stop-color="#fbe9b4"/><stop offset="1" stop-color="#f4f0cf"/></linearGradient>
<linearGradient id="${wat}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#53b9a2"/><stop offset=".16" stop-color="#1f8a86"/><stop offset=".42" stop-color="#0f5f6c"/><stop offset="1" stop-color="#062a35"/></linearGradient>
<linearGradient id="${body}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8aa845"/><stop offset=".35" stop-color="#5d8236"/><stop offset=".72" stop-color="#3f6232"/><stop offset="1" stop-color="#2a4529"/></linearGradient>
<linearGradient id="${belly}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d7d98a" stop-opacity="0"/><stop offset="1" stop-color="#e5e39a" stop-opacity=".95"/></linearGradient>
<linearGradient id="${bank}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b7a3c"/><stop offset=".4" stop-color="#5a5a30"/><stop offset="1" stop-color="#26352b"/></linearGradient>
<radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff2b0" stop-opacity=".9"/><stop offset="1" stop-color="#fff2b0" stop-opacity="0"/></radialGradient>
<linearGradient id="${shade}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#021c26" stop-opacity="0"/><stop offset="1" stop-color="#021c26" stop-opacity=".55"/></linearGradient>
<clipPath id="${clip}"><path d="${bodyPath}"/></clipPath>
</defs>
<rect width="100" height="170" fill="url(#${sky})"/>
<circle cx="22" cy="18" r="26" fill="url(#${glow})"/>
<path d="M0 40 C14 30 24 36 36 31 C50 26 62 34 76 30 C88 28 94 32 100 30 V52 H0Z" fill="#f0c98a" opacity=".75"/>
${tree(10, 50, 30, "#e0922e", "#f2bd3a", "#ffe58a", 1.15)}
${tree(30, 49, 22, "#d4642a", "#ec8a2f", "#ffc65a", 1)}
${tree(55, 49, 33, "#e9a52f", "#f6cf48", "#fff09a", 1.05)}
${tree(72, 50, 19, "#c2502a", "#e0742c", "#f6a64a", 0.95)}
${tree(90, 49, 28, "#e8b030", "#f7d850", "#fff3a8", 1)}
<path d="M0 49 C20 46 30 51 50 48 S80 47 100 49 V54 H0Z" fill="#6d6a2e"/>
<path d="M0 50 H100 V170 H0Z" fill="url(#${wat})"/>
<g opacity=".45">
<path d="M6 52 v7 M10 52 v5 M20 52 v8 M36 52 v6 M60 52 v8 M64 52 v5 M82 52 v7 M92 52 v6" stroke="#f0a43a" stroke-width="2.4" stroke-linecap="round"/>
<path d="M2 56 q6 -2 12 0 t12 0 M40 58 q8 -2.5 14 0 t14 0 M70 56 q6 -2 12 0 t12 0" stroke="#ffe9a0" stroke-width=".9" fill="none"/>
</g>
<path d="M0 50 C20 49 40 51 60 50 S90 49 100 50" stroke="#c8e6b0" stroke-width=".8" fill="none" opacity=".6"/>
<!-- far lily pads and a small turtle-back -->
<g fill="#6fbf4a" opacity=".85"><ellipse cx="42" cy="68" rx="5.5" ry="1.7"/><ellipse cx="14" cy="63" rx="4.5" ry="1.4"/><ellipse cx="46" cy="64" rx="3.6" ry="1.1"/></g>
<circle cx="44" cy="66.6" r="1.5" fill="#ffd0e0"/><circle cx="16.5" cy="61.8" r="1.2" fill="#ffd0e0"/>
<!-- mud bank -->
<path d="M0 82 C8 77 18 79.5 30 79.4 C44 79 56 80.4 66 79.6 C74 79 78 82 82 86 V100 H0Z" fill="url(#${bank})"/>

<g stroke="#4b6a2a" stroke-width="1.1" stroke-linecap="round" fill="none"><path d="M10 80 l-1 -5 M10 80 l2 -4 M70 80 l-1 -6 M70 80 l3 -4 M74 82 l1 -5"/></g>
<g transform="translate(77 65) scale(1.14) translate(-77 -65)">
<!-- legs on the far side -->
${leg([58, 71, 57, 77, 63, 80.6], 3.6, "#30502b", 1, "#30502b")}
${leg([36, 71, 37, 77, 42, 80.8], 4.4, "#30502b", 1.1, "#30502b")}
<!-- the body -->
<path d="${bodyPath}" fill="url(#${body})"/>
<g clip-path="url(#${clip})">
<path d="${bands}" stroke="#223a1c" stroke-width="1.4" fill="none" opacity=".28"/>
<rect x="0" y="66" width="82" height="14" fill="url(#${belly})"/>
<path d="M3 74 C12 73.5 20 69 28 64 C32 61.4 38 59.2 44 59.4 C50 59.4 54 58.4 58 56.8 C60 55 62 53.2 64.5 53.6 C67 54.4 68 56.6 71 57.2 C73 57.5 74.2 55.8 76 56.3" stroke="#d6e87c" stroke-width="1.5" fill="none" opacity=".75"/>
<path d="M30 75.4 C36 77 46 77 52 74.2 C54.5 71.5 57 68 60.5 66.4 C66 65 72 65 76.2 62.4" stroke="#f6f0b8" stroke-width="1.6" fill="none" opacity=".8"/>
</g>
<path d="${plates}" stroke="#34522a" stroke-width="1.5" stroke-linecap="round" opacity=".85" fill="none"/><path d="${scutes}" fill="#2d4a22"/>
<!-- head details -->
<g transform="translate(0 1.6)">
<path d="M77 60.4 C73 62.6 67 62.6 62 63.8 C60.5 64.2 59.4 64.4 58.4 65" stroke="#1d2b17" stroke-width="1" fill="none" stroke-linecap="round"/>
${teeth}
<path d="M61 62 C62 60 62.5 58 62 56.5" stroke="#243f24" stroke-width=".9" fill="none" opacity=".6"/>
<path d="M60 53 C60.4 56.5 59.6 60 58.4 62.5" stroke="#243f24" stroke-width="1" fill="none" opacity=".4"/>
<ellipse cx="63.2" cy="52.6" rx="3.1" ry="2.2" fill="#6a8a38"/>
<ellipse cx="63.2" cy="52.6" rx="3.1" ry="2.2" fill="none" stroke="#2d4a22" stroke-width=".7"/>
<ellipse cx="63.4" cy="52.8" rx="2.2" ry="1.6" fill="#e9bf2a"/>
<ellipse cx="63.5" cy="52.8" rx=".55" ry="1.5" fill="#1b1608"/>
<circle cx="62.7" cy="52.1" r=".5" fill="#fff8d0"/>
<ellipse cx="75.7" cy="55.4" rx="1.1" ry=".6" fill="#14200f"/>
<path d="M68 56.4 q3 0.3 6.6 0" stroke="#d6e87c" stroke-width=".6" fill="none" opacity=".6"/>
<path d="M64 56.5 q1.4 2.4 0.4 5" stroke="#243f24" stroke-width=".6" fill="none" opacity=".5"/>
</g>
<!-- near legs -->
${leg([50, 70, 46, 76.6, 53.5, 80.6], 4.4, "#4e7234", 1.15, "#4e7234")}
<path d="M49.5 68.5 C46.4 71.5 45.2 74 45.8 76" stroke="#b6cf6a" stroke-width="1" fill="none" opacity=".6" stroke-linecap="round"/>
${leg([27, 68, 21.5, 76.6, 29, 80.8], 6.2, "#4a6e33", 1.3, "#4a6e33")}
<path d="M26 66 C22.6 69.6 20.4 73.4 20.6 76" stroke="#b6cf6a" stroke-width="1.2" fill="none" opacity=".6" stroke-linecap="round"/>
</g>
<!-- sparkle -->

<path d="M6 90q8 -2 16 0t16 0M52 94q8 -2 16 0t12 0" stroke="#c8f0dc" stroke-width=".9" fill="none" opacity=".38"/>
<!-- the young one: eyes in the water -->
<g><path d="M60 96 q5 -2.6 12 0 q-6 2 -12 0Z" fill="#244a30"/><circle cx="63" cy="94.6" r="1.2" fill="#e6bd2a"/><circle cx="68" cy="94.6" r="1.2" fill="#e6bd2a"/><path d="M63 93.8 v1.6 M68 93.8 v1.6" stroke="#111" stroke-width=".5"/></g>
<rect x="0" y="86" width="100" height="84" fill="url(#${shade})"/>
<!-- foreground foliage -->
${leaves(6, 128, 1.15, 12, "#e8962c", "#f7c64a")}
${leaves(20, 150, 1.1, -18, "#c55a26", "#ee8d34")}
${leaves(2, 108, 0.8, 30, "#f0a838", "#fbd65a")}
${leaves(90, 140, 1.2, -20, "#f2b13a", "#c8641f")}
${blade(70, 170, 70, 6, "#d9a02a", 2.4)}${blade(76, 170, 56, -5, "#e8b84a", 2)}${blade(84, 170, 64, -7, "#b8801e", 2.4)}
${blade(14, 170, 50, 8, "#6b8a2a", 2)}${blade(24, 170, 40, -6, "#8aa534", 1.8)}
`).replace(/<!--.*?-->|\n/g, "");
};
