// Card 28: Arctic Fox
// A white fox on a snow bank, a frozen waterfall behind it, a rosy dawn over frosted trees and a dark pine framing the left.
export const art = (K) => {
  const u = K.uid;
  const sk = u("xs"), cl = u("xc"), ic = u("xi"), ice = u("xic"), snw = u("xsn"), gnd = u("xg"), rv = u("xr"), pn = u("xp"), gl = u("xgl"), hl = u("xh"), bdy = u("xbd");
  let seed = 9;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
  const f = (n) => n.toFixed(1);
  const wool = (cx, cy, rx, ry, n, r, dark, light, rot = 0) => {
    let s = "";
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rot, j = 0.85 + rnd() * 0.35;
      const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
      const lit = (-Math.cos(a) * 0.5 - Math.sin(a) * 0.9 + 1) / 2;
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * j)}" fill="${mix(dark, light, lit * 0.9)}"/>`;
    }
    return s + `<ellipse cx="${cx}" cy="${cy}" rx="${f(rx)}" ry="${f(ry)}" fill="${mix(dark, light, 0.8)}"/>`;
  };
  const strands = (cx, cy, rx, ry, n, c, o = 0.45, len = 3) => {
    let d = "";
    for (let i = 0; i < n; i++) {
      const x = cx + (rnd() * 2 - 1) * rx, y = cy + (rnd() * 2 - 1) * ry;
      d += `M${f(x)} ${f(y)} q${f(len * 0.5)} ${f(len * 0.5)} ${f(len * 0.2)} ${f(len)} `;
    }
    return `<path d="${d}" fill="none" stroke="${c}" stroke-width=".55" stroke-linecap="round" opacity="${o}"/>`;
  };
  const D = "#a9b0e2", L = "#ffffff";
  let snow = "";
  for (let i = 0; i < 26; i++) snow += `<circle cx="${f(rnd() * 80 + 2)}" cy="${f(rnd() * 100 + 6)}" r="${f(0.35 + rnd() * 0.6)}" fill="#fff" opacity="${f(0.45 + rnd() * 0.4)}"/>`;
  let ickles = "";
  for (let i = 0; i < 12; i++) { const x = 38 + i * 3.7 + rnd() * 1.4, h = 3 + rnd() * 6; ickles += `<path d="M${f(x)} 45 L${f(x + 1.5)} ${f(45 + h)} L${f(x + 3)} 45 Z" fill="#e6f6ff" opacity=".9"/>`; }
  let frost = "";
  for (let i = 0; i < 14; i++) { const x = 4 + i * 6.2 + rnd() * 3, y = 124 + rnd() * 40, h = 8 + rnd() * 14, l = (rnd() - .5) * 8; frost += `M${f(x - .8)} ${f(y)} Q${f(x + l * .2)} ${f(y - h * .6)} ${f(x + l)} ${f(y - h)} Q${f(x + l * .3 + .8)} ${f(y - h * .5)} ${f(x + .8)} ${f(y)} Z `; }
  // fox parts
  const tfs = (list) => list.map(([x, y, a, l, w]) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M${-w} 0 Q${-w * 0.3} ${l * 0.6} 0 ${l} Q${w * 0.3} ${l * 0.6} ${w} 0 Z"/>`).join("");
  const tufts = `<g fill="#f6f7ff" stroke="#c9cdee" stroke-width=".25">${tfs([[26, 86.6, 10, 2.4, 1.3], [32, 86.4, 6, 2.6, 1.3], [38, 87.2, 2, 2.6, 1.3], [44, 88, -4, 2.6, 1.3], [57.2, 80, -20, 3.2, 1.4], [57, 74.6, -26, 3, 1.3], [57.4, 84, -10, 2.8, 1.3], [58.4, 69, 18, 2.8, 1.2], [60.4, 70.6, 14, 2.8, 1.2], [17, 80.6, 70, 3.2, 1.4], [17.6, 84, 56, 3.2, 1.4]])}</g>`;
  const legFar = `<path d="M57 82 L52.6 96.6" fill="none" stroke="#c3c8ec" stroke-width="4.4" stroke-linecap="round"/><ellipse cx="52.2" cy="98" rx="2.4" ry="1.2" fill="#b5bbe2"/><ellipse cx="52.8" cy="98.3" rx="1.3" ry=".7" fill="#4c4a70"/>
  <path d="M28.6 84 L32.4 96.6" fill="none" stroke="#c3c8ec" stroke-width="4.4" stroke-linecap="round"/><ellipse cx="32.8" cy="98" rx="2.4" ry="1.2" fill="#b5bbe2"/><ellipse cx="33.4" cy="98.3" rx="1.3" ry=".7" fill="#4c4a70"/>`;
  // the tail: a chain of fur puffs along a curve, held low behind the rump
  const tail = (() => {
    const P = [[19, 76.4], [9, 73.6], [5.6, 83], [8, 93.4]];
    let c = "", st = "";
    for (let i = 0; i <= 15; i++) {
      const t = i / 15, m = 1 - t;
      const x = m * m * m * P[0][0] + 3 * m * m * t * P[1][0] + 3 * m * t * t * P[2][0] + t * t * t * P[3][0];
      const y = m * m * m * P[0][1] + 3 * m * m * t * P[1][1] + 3 * m * t * t * P[2][1] + t * t * t * P[3][1];
      const r = 2.6 + 5.2 * Math.sin(Math.PI * Math.pow(t, 0.75)) + (t > 0.9 ? -1.2 : 0);
      const lit = 0.55 + 0.4 * (1 - t);
      c += `<circle cx="${f(x - 0.6 * (1 - t))}" cy="${f(y)}" r="${f(Math.max(r, 1.6))}" fill="${mix("#cfd4f2", "#ffffff", Math.min(1, 0.55 + 0.45 * lit * (0.8 + 0.2 * Math.sin(i * 2.1))))}"/>`;
      if (i % 3 === 1) st += `M${f(x + 1)} ${f(y - r * 0.6)} q${f(-r * 0.3)} ${f(r * 0.7)} ${f(r * 0.1)} ${f(r * 1.2)} `;
    }
    return `<g>${c}<path d="${st}" fill="none" stroke="#9aa1d8" stroke-width=".55" stroke-linecap="round" opacity=".7"/><path d="M17.6 74.6 C11 72.6 6.6 78 6.4 84" fill="none" stroke="#ffdbe4" stroke-width=".9" stroke-linecap="round" opacity=".85"/></g>`;
  })();
  return `
<defs>
  <linearGradient id="${sk}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9a6e6"/><stop offset=".22" stop-color="#f1b9cc"/><stop offset=".4" stop-color="#fbd6cc"/><stop offset=".55" stop-color="#d9def4"/></linearGradient>
  <radialGradient id="${gl}" cx=".7" cy=".3" r=".5"><stop offset="0" stop-color="#fff0d0" stop-opacity=".9"/><stop offset="1" stop-color="#fff0d0" stop-opacity="0"/></radialGradient>
  <linearGradient id="${cl}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2d3c92"/><stop offset=".5" stop-color="#4a63c2"/><stop offset="1" stop-color="#6d8ae0"/></linearGradient>
  <linearGradient id="${ic}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4fcff"/><stop offset=".6" stop-color="#bfe4fa"/><stop offset="1" stop-color="#8cc0ee"/></linearGradient>
  <linearGradient id="${ice}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe2fa"/><stop offset="1" stop-color="#6f8fdc"/></linearGradient>
  <linearGradient id="${snw}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cdd6f6"/><stop offset=".5" stop-color="#8f9fe4"/><stop offset="1" stop-color="#4a5cb8"/></linearGradient>
  <linearGradient id="${gnd}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4aa8"/><stop offset=".5" stop-color="#232f84"/><stop offset="1" stop-color="#0f1646"/></linearGradient>
  <linearGradient id="${rv}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fc4f2"/><stop offset="1" stop-color="#5a78d0"/></linearGradient>
  <linearGradient id="${pn}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a3a86"/><stop offset="1" stop-color="#171a52"/></linearGradient>
  <linearGradient id="${bdy}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eceefb"/><stop offset="1" stop-color="#c6cbee"/></linearGradient>
  <linearGradient id="${hl}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9e7f8" stop-opacity="0"/><stop offset="1" stop-color="#e9e7f8" stop-opacity=".7"/></linearGradient>
</defs>
<rect width="100" height="170" fill="url(#${sk})"/>
<rect width="100" height="100" fill="url(#${gl})"/>
<path d="M0 22 C16 14 34 18 52 14 M24 30 C40 26 60 30 80 24" fill="none" stroke="#fff" stroke-width="1.6" opacity=".35"/>
<!-- frosted trees in the distance -->
<g stroke="#f6e8f4" stroke-linecap="round" fill="none" opacity=".85">
  <path d="M44 66 V28 M44 44 L38 34 M44 38 L50 30 M44 52 L50 42 M44 58 L38 48" stroke-width="1.4"/>
  <path d="M62 62 V22 M62 40 L56 30 M62 34 L68 26 M62 48 L68 38" stroke-width="1.2"/>
  <path d="M30 64 V34 M30 46 L25 38 M30 52 L35 44" stroke-width="1.1"/>
  <path d="M74 62 V30 M74 44 L79 36" stroke-width="1"/>
</g>
<g fill="#fff" opacity=".7"><circle cx="38" cy="33" r="1.3"/><circle cx="50" cy="29.6" r="1.3"/><circle cx="56" cy="29" r="1.2"/><circle cx="68" cy="25.4" r="1.2"/><circle cx="25" cy="37.4" r="1"/><circle cx="35" cy="43.4" r="1"/></g>
<path d="M0 66 C14 56 28 58 40 64 C52 58 66 58 80 64 C90 62 96 64 100 66 V90 H0 Z" fill="#c1c9f0"/>
<path d="M0 72 C16 64 34 66 46 72 C60 66 78 68 100 72 V100 H0 Z" fill="#9aabe8"/>
<!-- the frozen waterfall -->
<path d="M34 90 L35 56 C38 48 46 44 56 42 C66 40 76 42 86 46 L88 90 Z" fill="url(#${cl})"/>
<path d="M35 56 C38 48 46 44 56 42 C66 40 76 42 86 46 L86 49 C76 46 66 45 56 47 C46 49 40 52 36 60 Z" fill="#f2f4ff"/>
<path d="M36 58 C39 54 44 51 50 50 C46 53 43 56 42 62 Z" fill="#cfd8f8" opacity=".8"/>
<path d="M54 46 L76 46 L79 90 L52 90 Z" fill="url(#${ic})" opacity=".92"/>
<path d="M58 48 V88 M63 48 V90 M68 47 V90 M73 47 V88" stroke="#7fb4e6" stroke-width=".8" opacity=".6"/>
<path d="M60 50 V76 M66 50 V82 M70 50 V70" stroke="#fff" stroke-width="1.1" opacity=".8"/>
${ickles}
<path d="M36 60 C36 70 38 80 36 90 M84 52 C86 64 84 78 88 90" fill="none" stroke="#7a96ea" stroke-width="1" opacity=".5"/>
<path d="M36 68 L40 72 M84 60 L80 66 M40 80 L44 76" stroke="#8aa2f0" stroke-width=".7" opacity=".6"/>
<!-- snowy pines behind the fox -->
<g fill="url(#${pn})"><path d="M28 86 L33 66 L38 86 Z"/><path d="M30 78 L34 60 L40 78 Z" opacity=".95"/><path d="M80 90 L84 70 L88 90 Z"/></g>
<path d="M30.4 76 L33 66 L34.6 74 M33.4 66 L36.6 76 M82 80 L84 70 L86 80" fill="none" stroke="#e9eeff" stroke-width=".9" opacity=".8"/>
<!-- frozen river -->
<path d="M0 88 C20 84 40 86 60 84 C80 82 92 86 100 84 V108 H0 Z" fill="url(#${rv})"/>
<path d="M6 94 C18 92 30 94 40 92 M52 90 C62 88 74 90 84 88 M12 100 C26 98 40 100 54 98" fill="none" stroke="#f2fbff" stroke-width=".9" opacity=".6"/>
<path d="M16 96 L22 94 L26 98 M60 94 L66 92 L70 96" fill="none" stroke="#e4f2ff" stroke-width=".7" opacity=".7"/>
<rect y="64" width="100" height="40" fill="url(#${hl})" opacity=".45"/>
<!-- the snow bank -->
<path d="M-2 94 C10 90 24 91 40 92.4 C58 93.6 72 92 86 94 C94 95 100 97 104 98 V170 H-2 Z" fill="url(#${snw})"/>
<path d="M-2 94 C10 90 24 91 40 92.4 C58 93.6 72 92 86 94 C94 95 100 97 104 98" fill="none" stroke="#ffd7e0" stroke-width="1" opacity=".85"/>
<path d="M4 104 C16 100 30 101 44 102.4 M52 104 C64 101 78 102 92 104" fill="none" stroke="#e4e8ff" stroke-width=".9" opacity=".5"/>
<ellipse cx="40" cy="98.4" rx="38" ry="2.8" fill="#3b4aa0" opacity=".42"/>
<!-- dark pine at the left -->
<path d="M4.4 98 L4.8 30 L8.2 30 L8.8 98 Z" fill="url(#${pn})"/>
${[[16, 34, 15], [28, 50, 21], [42, 66, 26], [56, 80, 30]].map(([a, b, w]) => `<path d="M5 ${a} L${5 + w} ${b} Q${5 + w * 0.6} ${b - 3} ${5 + w * 0.3} ${b} Q5 ${b - 3.4} ${5 - w * 0.3} ${b} Q${5 - w * 0.6} ${b - 3} ${5 - w} ${b} Z" fill="#2c3086"/><path d="M5 ${a} L${5 + w * 0.5} ${a + (b - a) * 0.52} Q${5 + w * 0.26} ${a + (b - a) * 0.42} 5 ${a + (b - a) * 0.5} Q${5 - w * 0.26} ${a + (b - a) * 0.42} ${5 - w * 0.5} ${a + (b - a) * 0.52} Z" fill="#eef1ff" opacity=".92"/><path d="M${5 + w * 0.5} ${a + (b - a) * 0.52} L${5 + w} ${b}" stroke="#5a6ee0" stroke-width=".8" opacity=".7"/>`).join("")}
<!-- THE FOX -->
<g transform="translate(6 0)">
  ${legFar}
  ${tail}
  <path d="M52.6 68.4 C46 65.6 38 66.6 30 69 C24 70.2 18.6 71.4 16.6 75.4 C14.6 80.4 16.8 85.6 22 86.6 C28 87 34 85 40 85.2 C46 88 52.4 88 55.6 82.4 C57.6 76.4 56.6 71 52.6 68.4 Z" fill="url(#${bdy})"/>
  <path d="M20 86.4 C28 87.4 34 85.4 40 85.6 C46 88.4 52.4 88.4 55.8 82.6 C54 86 48 88.6 40 87.6 C32 87.4 26 88.6 20 86.4 Z" fill="#aeb4e0" opacity=".7"/>
  <path d="M24 70.4 C32 68 42 67.4 51.4 68.4" fill="none" stroke="#ffd9e2" stroke-width="1.1" stroke-linecap="round" opacity=".9"/>
  <path d="M30 74 C36 72.6 42 73 46 75 M24 78 C30 76.4 36 77 40 78.6" fill="none" stroke="#c4c9ec" stroke-width=".7" stroke-linecap="round" opacity=".7"/>
  <path d="M18.4 81 C17 76.6 21 72.4 25.8 73.6 C30 74.8 31.4 80 29.4 84 C27.4 87.4 21 88 18.4 81 Z" fill="#f3f4ff"/>
  <path d="M18.6 79 C19.4 75.6 22.6 73.8 26 74.4" fill="none" stroke="#ffd9e2" stroke-width=".8" opacity=".9"/>
  <path d="M25 80 C27 78.4 29 80 28.4 82.6" fill="none" stroke="#b9bfe6" stroke-width=".6" opacity=".8"/>
  <path d="M22.6 85 C19.4 88.4 18 90.8 17.8 92.4 L21.6 97.4" fill="none" stroke="#f4f5ff" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M20 90.6 C18 91.4 17 92.4 16.6 93.6 M22 92.4 C20.4 93.4 19.6 94.4 19.4 95.6" fill="none" stroke="#b9bfe6" stroke-width=".6" opacity=".8"/>
  <ellipse cx="22.4" cy="98" rx="2.6" ry="1.3" fill="#e9ebfb"/><ellipse cx="23.6" cy="98.3" rx="1.5" ry=".8" fill="#4c4a70"/>
  <path d="M51.4 66 C56 62 60 59.4 63.6 58.6 L65.8 68.6 C60.6 72 57.4 78 56 84 L50 84 Z" fill="url(#${bdy})"/>
  <path d="M50 84 C49 78 50 72 52.4 68.4 L56.4 72 C54.6 76 54.6 80 56 84 Z" fill="#fff"/>
  <path d="M49.4 81 C50.6 86.6 55.6 87 57.4 82 C58.2 78.4 56.6 75.4 54 74.6 Z" fill="#f6f7ff"/>
  <path d="M51 80 L53.4 96.6" fill="none" stroke="#f6f7ff" stroke-width="5" stroke-linecap="round"/>
  <path d="M49.2 88 C48.4 90.4 48.6 92.6 49.8 94.4 M53.8 89 C54.6 91 54.6 93 53.8 94.6" fill="none" stroke="#c3c8ec" stroke-width=".6" opacity=".8"/>
  <ellipse cx="53.8" cy="97.8" rx="2.8" ry="1.3" fill="#eef0fc"/><ellipse cx="54.6" cy="98.2" rx="1.5" ry=".8" fill="#4c4a70"/>
  ${tufts}
  <path d="M55.2 61.8 C55.4 57.6 59 55.4 62.6 55.8 C65.6 56.2 67 58.6 67.4 60.6 C69 62.2 70 64 70.4 65.4 C70.4 67.4 68.4 68.4 66 68.4 C65.2 70 62.6 71.2 60 70.6 C57.2 69.8 55 66 55.2 61.8 Z" fill="#f9faff"/>
  <path d="M59 56.6 C58 53.4 59 51 61 51 C62.6 51.8 63.2 54.4 62.8 57.2 Z" fill="#f4f5ff"/>
  <path d="M63 56.6 C62.8 53.8 64 52 65.6 52.2 C66.8 53.4 66.6 55.8 65.8 58 Z" fill="#c9cdee"/>
  <path d="M59.6 56 C59 53.8 59.6 52.6 60.8 52.6 C61.6 53.6 61.8 55 61.6 56.4 Z" fill="#e6a9bd" opacity=".85"/>
  <path d="M58.6 54 C58.8 52.4 59.6 51.6 60.8 51.6" fill="none" stroke="#fff" stroke-width=".6"/>
  <path d="M64.2 62 C66.6 61.8 69 63.4 70.2 65.2" fill="none" stroke="#dde0f6" stroke-width=".6"/>
  <ellipse cx="70.3" cy="65.3" rx="1.4" ry="1.15" fill="#14122c"/>
  <circle cx="69.9" cy="64.9" r=".4" fill="#8a90c8"/>
  <path d="M69.4 67.2 C67.6 68 65.8 68 64.4 67.4" fill="none" stroke="#7a82c4" stroke-width=".5"/>
  <ellipse cx="64.2" cy="61.8" rx="1.2" ry="1.1" fill="#14122c"/>
  <circle cx="64.6" cy="61.3" r=".45" fill="#fff"/>
  <path d="M62.4 61.8 L66 61.2" fill="none" stroke="#14122c" stroke-width=".35" opacity=".7"/>
  <path d="M58 57.4 C60 56.2 62.6 56.2 64.4 57.2" fill="none" stroke="#ffdbe4" stroke-width=".7" opacity=".9"/>
  <path d="M56 66 C57 69 59 70.6 62 70.4" fill="none" stroke="#c4c9ec" stroke-width=".6" opacity=".8"/>
</g>
<!-- snowfall and frost -->
${snow}
<path d="M-2 170 V120 C4 114 8 108 12 106 C14 116 20 124 24 134 C22 150 14 160 12 170 Z" fill="url(#${pn})"/>
<path d="M-2 120 C4 114 8 108 12 106" fill="none" stroke="#dfe6ff" stroke-width="1" opacity=".7"/>
<path d="M-2 108 C6 100 16 100 22 104 C16 106 8 108 -2 114 Z" fill="#e9eeff" opacity=".9"/>
<path d="${frost}" fill="#5a6fd0" opacity=".7"/>
<path d="M58 126 C70 120 82 124 96 120 V170 H58 Z" fill="#0f1646" opacity=".5"/>
`;
};
