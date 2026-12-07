// Card 29: Raccoon
// A raccoon sitting up with a berry in its hands, ringed tail beside it, in a red-gold meadow with striped hills
// and berry branches; a second raccoon wanders in the distance.
export const art = (K) => {
  const u = K.uid;
  const sk = u("cs"), gl = u("cg"), h1 = u("ch1"), h2 = u("ch2"), h3 = u("ch3"), mdw = u("cm"), fur = u("cf"), furL = u("cfl"), tailC = u("ct"), hdG = u("chd"), belly = u("cb");
  let seed = 23;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const f = (n) => n.toFixed(1);
  const blades = (n, y0, ySpread, hMin, hMax, lean, x0, x1, w = 0.6) => {
    let d = "";
    for (let i = 0; i < n; i++) {
      const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * ySpread, h = hMin + rnd() * (hMax - hMin), l = (rnd() - 0.5) * lean;
      d += `M${f(x - w)} ${f(y)} Q${f(x + l * 0.2)} ${f(y - h * 0.6)} ${f(x + l)} ${f(y - h)} Q${f(x + l * 0.2 + w * 0.6)} ${f(y - h * 0.55)} ${f(x + w)} ${f(y)} Z `;
    }
    return d;
  };
  // ringed tail along a cubic centreline
  const bez = (P, t) => {
    const m = 1 - t;
    const x = m * m * m * P[0][0] + 3 * m * m * t * P[1][0] + 3 * m * t * t * P[2][0] + t * t * t * P[3][0];
    const y = m * m * m * P[0][1] + 3 * m * m * t * P[1][1] + 3 * m * t * t * P[2][1] + t * t * t * P[3][1];
    const dx = 3 * m * m * (P[1][0] - P[0][0]) + 6 * m * t * (P[2][0] - P[1][0]) + 3 * t * t * (P[3][0] - P[2][0]);
    const dy = 3 * m * m * (P[1][1] - P[0][1]) + 6 * m * t * (P[2][1] - P[1][1]) + 3 * t * t * (P[3][1] - P[2][1]);
    const l = Math.hypot(dx, dy) || 1;
    return [x, y, -dy / l, dx / l];
  };
  const tail = (P, w0, w1, id, rings) => {
    const L = [], R = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, [x, y, nx, ny] = bez(P, t);
      const w = (w0 + (w1 - w0) * t) * (1 + 0.16 * Math.sin(t * Math.PI)) * (t > 0.88 ? 1 - (t - 0.88) * 3.2 : 1);
      L.push([x + nx * w, y + ny * w]); R.push([x - nx * w, y - ny * w]);
    }
    const poly = L.concat(R.reverse()).map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join(" ") + " Z";
    let bands = "";
    rings.forEach(([t, th]) => { const [x, y, nx, ny] = bez(P, t); const w = w0 + 6; bands += `<path d="M${f(x + nx * w)} ${f(y + ny * w)} L${f(x - nx * w)} ${f(y - ny * w)}" stroke="#2c2a2c" stroke-width="${th}"/>`; });
    const [tx, ty, tnx, tny] = bez(P, 0.96);
    return `<clipPath id="${id}"><path d="${poly}"/></clipPath>
<path d="${poly}" fill="#a39d96"/>
<g clip-path="url(#${id})">
  <path d="${poly}" fill="url(#${tailC})"/>${bands}
  <circle cx="${f(tx)}" cy="${f(ty)}" r="${f(w1 * 1.6)}" fill="#252325"/>
  <path d="M${f(P[0][0])} ${f(P[0][1] - w0)} C${f(P[1][0])} ${f(P[1][1] - w0)} ${f(P[2][0] - 4)} ${f(P[2][1])} ${f(P[3][0] - 3)} ${f(P[3][1])}" fill="none" stroke="#e9e0d4" stroke-width="1.4" opacity=".55"/>
</g>`;
  };
  const hairs = (poly, n) => "";
  // small raccoon walking left, seen from the side (the one in the distance)
  const small = (t) => `<g transform="${t}">
  <path d="M-12 -2 C-20 -3 -24 -9 -22 -16 C-20 -12 -16 -8 -10 -6 Z" fill="#8a847f"/>
  <path d="M-21 -13 L-19 -11 M-19 -8 L-16 -7 M-22 -16 L-19.6 -14.4" stroke="#2a282a" stroke-width="1.6"/>
  <ellipse cx="-2" cy="-5" rx="11.4" ry="5.6" fill="#8d8a90"/>
  <path d="M-10 -9 Q-2 -11.2 8 -8" fill="none" stroke="#d9d4cc" stroke-width=".7" opacity=".7"/>
  <path d="M-6 -2 L-6.4 3.6 M-1 -2 L-1.2 3.8 M5 -2.4 L5.4 3.6 M9 -3 L9.4 3.4" stroke="#4a4448" stroke-width="3.2" stroke-linecap="round"/><path d="M-7.4 4.4 H-4.6 M-2.4 4.6 H.4 M4 4.4 H6.8 M8 4.2 H10.8" stroke="#1f1a1e" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M7 -9 C9 -11.6 14 -11.6 15.6 -8.6 L21 -6.4 L15.4 -3.4 C11 -2.6 7 -4.8 7 -9 Z" fill="#bdb8b0"/>
  <path d="M9.4 -8.2 C11.6 -9.6 14.4 -9.2 15 -7.2 C12.6 -5.4 10 -5.6 9.4 -8.2 Z" fill="#26242a"/>
  <path d="M17.4 -6.6 L21.2 -6.4 L18.4 -4.8 Z" fill="#fff" opacity=".4"/>
  <circle cx="21" cy="-6.2" r="1" fill="#17151a"/>
  <path d="M8.6 -10.4 L9 -13.8 L12 -11.4 Z" fill="#6c686e"/>
  <circle cx="13" cy="-7.8" r=".5" fill="#fff"/>
</g>`;
  // berries and blossoms
  const berry = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#7d1634"/><circle cx="${f(x - r * 0.3)}" cy="${f(y - r * 0.3)}" r="${f(r * 0.45)}" fill="#e45a76" opacity=".8"/><circle cx="${f(x - r * 0.4)}" cy="${f(y - r * 0.45)}" r="${f(r * 0.18)}" fill="#fff" opacity=".9"/>`;
  const blossom = (x, y, r) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="${-r}" rx="${f(r * 0.62)}" ry="${f(r * 0.8)}" fill="#f2559a" transform="rotate(${a})"/>`).join("")}<circle r="${f(r * 0.42)}" fill="#ffd36a"/></g>`;
  return `
<defs>
  <linearGradient id="${sk}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7a9c4"/><stop offset=".3" stop-color="#fac2c8"/><stop offset=".5" stop-color="#fde0c4"/></linearGradient>
  <radialGradient id="${gl}" cx=".4" cy=".42" r=".6"><stop offset="0" stop-color="#fff2d4" stop-opacity=".9"/><stop offset="1" stop-color="#fff2d4" stop-opacity="0"/></radialGradient>
  <linearGradient id="${h1}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f7c46a"/><stop offset="1" stop-color="#f08e52"/></linearGradient>
  <linearGradient id="${h2}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e8693e"/><stop offset="1" stop-color="#c8345c"/></linearGradient>
  <linearGradient id="${h3}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b22a56"/><stop offset="1" stop-color="#7a2060"/></linearGradient>
  <linearGradient id="${mdw}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3c24a"/><stop offset=".3" stop-color="#8aa84a"/><stop offset=".65" stop-color="#2f7a58"/><stop offset="1" stop-color="#143a3a"/></linearGradient>
  <linearGradient id="${fur}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b9b8c0"/><stop offset=".5" stop-color="#8d8c96"/><stop offset="1" stop-color="#5f5e6c"/></linearGradient>
  <linearGradient id="${furL}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d7d5dc"/><stop offset="1" stop-color="#9e9ca8"/></linearGradient>
  <linearGradient id="${tailC}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9c4bc"/><stop offset=".5" stop-color="#a39d96"/><stop offset="1" stop-color="#6e6a68"/></linearGradient>
  <radialGradient id="${hdG}" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#bcbbc4"/><stop offset="1" stop-color="#85848f"/></radialGradient>
  <linearGradient id="${belly}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8e3da"/><stop offset="1" stop-color="#b9b3ab"/></linearGradient>
</defs>
<rect width="100" height="170" fill="url(#${sk})"/>
<rect width="100" height="110" fill="url(#${gl})"/>
<g fill="#fff" opacity=".6"><path d="M4 26 C6 20 14 20 17 24 C21 20 29 22 29 27 C24 30 10 30 4 26 Z"/><path d="M48 18 C50 13 58 13 61 17 C65 14 72 16 72 21 C66 24 52 24 48 18 Z" opacity=".8"/></g>
<!-- far lilac ridge and a pink spire -->
<path d="M0 52 C10 44 22 46 32 50 C40 42 52 44 60 50 C72 46 86 48 100 52 V70 H0 Z" fill="#d9a8d0" opacity=".75"/>
<path d="M12 50 V36 C12 32 16 32 16 36 V50 Z M18 50 V40 C18 37 22 37 22 40 V50 Z" fill="#e8bcd6" opacity=".7"/>
<!-- striped hills -->
<path d="M0 58 C16 52 36 52 56 60 C72 66 88 62 100 56 V90 H0 Z" fill="url(#${h1})"/>
<path d="M0 62 C16 56 36 56 56 64 C72 70 88 66 100 60 M0 66 C16 60 36 60 56 68 C72 74 88 70 100 64" fill="none" stroke="#ffe39a" stroke-width="1.4" opacity=".6"/>
<path d="M0 70 C20 62 44 64 68 72 C82 76 92 74 100 70 V100 H0 Z" fill="url(#${h2})"/>
<path d="M0 74 C20 66 44 68 68 76 C82 80 92 78 100 74 M0 78 C20 70 44 72 68 80 C82 84 92 82 100 78 M0 82 C20 74 44 76 68 84 C82 88 92 86 100 82" fill="none" stroke="#f9a050" stroke-width="1.5" opacity=".55"/>
<path d="M0 84 C22 78 46 80 70 86 C84 90 94 88 100 84 V110 H0 Z" fill="url(#${h3})"/>
<path d="M0 88 C22 82 46 84 70 90 C84 94 94 92 100 88 M0 93 C22 87 46 89 70 95 C84 99 94 97 100 93" fill="none" stroke="#e4507c" stroke-width="1.4" opacity=".5"/>
<!-- meadow -->
<path d="M0 90 C20 86 44 90 70 88 C86 87 96 89 100 88 V170 H0 Z" fill="url(#${mdw})"/>
<path d="${blades(60, 96, 10, 5, 11, 4, -2, 102, 0.5)}" fill="#f2d65c" opacity=".7"/>
<g fill="#ffe68a" opacity=".9"><circle cx="14" cy="104" r="1"/><circle cx="26" cy="112" r="1.2"/><circle cx="62" cy="108" r="1"/><circle cx="72" cy="100" r="1.1"/><circle cx="52" cy="115" r="1"/><circle cx="8" cy="120" r="1.2"/></g>
<!-- the far raccoon -->
${small("translate(67 95.6) scale(-.74 .74)")}
<ellipse cx="36" cy="98" rx="26" ry="3.4" fill="#1b3a2c" opacity=".5"/>
<!-- tail -->
${tail([[26, 92], [14, 99.6], [6, 88], [12, 72]], 6.2, 4.8, u("cc"), [[0.14, 2.6], [0.3, 3], [0.46, 3], [0.62, 3.2], [0.78, 3.2], [0.9, 3.4]])}
<!-- the raccoon, sitting hunched -->
<path d="M26 72 C27 62 36 53 44 56.4 C49 58.6 50 68 49 78 C48.6 86 47 92 44 95.4 L24 96 C19.4 90 20 78 26 72 Z" fill="url(#${fur})"/>
<path d="M22 84 C20.6 76 25 64 33 58.4 C38 55 43 55.4 46 58.4" fill="none" stroke="#ffd9b0" stroke-width="1.1" stroke-linecap="round" opacity=".85"/>
<path d="M26 70 l-2.4 1.6 M29 64 l-2.4 1.6 M33 60 l-2.2 1.8 M38 57.6 l-1.8 2 M24 78 l-2.4 1.2 M42 56.8 l-1.4 2" fill="none" stroke="#e1dfe6" stroke-width=".8" stroke-linecap="round" opacity=".8"/>
<path d="M27 66 C32 61 40 60 45 62 M25 76 C30 70 38 68 44 69" fill="none" stroke="#5d5c68" stroke-width=".8" stroke-linecap="round" opacity=".55"/>
<path d="M42 66 C48 66 50 74 49.4 82 C48.4 90 45 94 40 94.6 C38 88 38 76 42 66 Z" fill="url(#${belly})"/>
<ellipse cx="31.6" cy="86.4" rx="10.2" ry="9" fill="#8f8e99"/>
<path d="M23 84 C24 78 31 76 36 80" fill="none" stroke="#d6d4dc" stroke-width=".9" opacity=".7"/>
<path d="M36 82 C40 86 40 92 36 95" fill="none" stroke="#6c6b76" stroke-width=".8" opacity=".6"/>
<path d="M34 97.4 C36 94.4 42 93.4 49 94.8 C53 95.6 53.2 98.8 50 99.4 L36 99.8 C34 99.6 33.4 98.6 34 97.4 Z" fill="#2f2a2e"/>
<path d="M46 95.2 l4.2 .6 M47.6 96.4 l4.4 .8 M47.4 97.8 l4.2 1" stroke="#7a6a72" stroke-width=".5"/>
<path d="M44 99.6 C46 97.6 52 97.4 56 98.2 C58 98.8 57.6 100.2 55 100.4 L45 100.6 Z" fill="#3a3438"/>
<!-- head -->
<g transform="translate(11.6 3.6) rotate(7 38 49)">
  <path d="M28.6 50 L24.2 53.6 L28.8 54.4 L25.6 58 L30.8 56.6 Z" fill="#cfcdd4"/>
  <path d="M47.4 50 L51.8 53.6 L47.2 54.4 L50.4 58 L45.2 56.6 Z" fill="#cfcdd4"/>
  <circle cx="30.6" cy="40.8" r="3.8" fill="#4a484f"/><circle cx="45.4" cy="40.8" r="3.8" fill="#4a484f"/>
  <circle cx="30.6" cy="41.2" r="2.4" fill="#7e5a62"/><circle cx="45.4" cy="41.2" r="2.4" fill="#7e5a62"/>
  <path d="M27.4 40 C28 37.4 31 36.4 33.4 38 M48.6 40 C48 37.4 45 36.4 42.6 38" fill="none" stroke="#f1ece4" stroke-width="1"/>
  <path d="M28 50 C26.6 44 31 40 38 40 C45 40 49.4 44 48 50 C47 54.6 43 57.6 38 57.6 C33 57.6 29 54.6 28 50 Z" fill="url(#${hdG})"/>
  <path d="M38 40.2 L36.8 46 L39.2 46 Z" fill="#35343c"/>
  <path d="M32 41.4 C34.4 40.4 36.4 40.4 38 40.6" fill="none" stroke="#ece8f0" stroke-width=".8" opacity=".7"/>
  <ellipse cx="33" cy="45.6" rx="3.6" ry="1.5" fill="#f4efe8" transform="rotate(-8 33 45.6)"/>
  <ellipse cx="43" cy="45.6" rx="3.6" ry="1.5" fill="#f4efe8" transform="rotate(8 43 45.6)"/>
  <path d="M28.6 47.4 C31 45.6 34.6 47 38 47.6 C41.4 47 45 45.6 47.4 47.4 C48 50.6 45.4 53 42 53 C40 53 39 51.4 38 51.4 C37 51.4 36 53 34 53 C30.6 53 28 50.6 28.6 47.4 Z" fill="#1d1b20"/>
  <ellipse cx="33.4" cy="49" rx="1.55" ry="1.5" fill="#3a2a22"/><ellipse cx="42.6" cy="49" rx="1.55" ry="1.5" fill="#3a2a22"/>
  <circle cx="33.9" cy="48.4" r=".6" fill="#fff"/><circle cx="43.1" cy="48.4" r=".6" fill="#fff"/>
  <path d="M34 52.4 C33.4 56 35.6 59 38 59.4 C40.4 59 42.6 56 42 52.4 C40.4 51 35.6 51 34 52.4 Z" fill="#f6f1e8"/>
  <path d="M38 52.4 V57 M36 56 C37 57.6 39 57.6 40 56" fill="none" stroke="#4a4048" stroke-width=".6"/>
  <ellipse cx="38" cy="52.6" rx="2.2" ry="1.5" fill="#15121a"/>
  <circle cx="37.4" cy="52.2" r=".45" fill="#8a88a0"/>
  <path d="M29 44 C30 41 33 40 36 40.2" fill="none" stroke="#fff6e4" stroke-width=".7" opacity=".7"/>
</g>

<!-- arms, hands and the berry -->
<path d="M43 63.4 C42.6 70 45 74 49.6 72.2 L49.6 68.6 C47 69 46.4 66 46.6 63.4 Z" fill="#86858f"/>
<path d="M54.6 64 C58 66 58.4 71 54.4 72.4 L51.6 70 C53.6 69 53.6 67 52.6 65.4 Z" fill="#6e6d78"/>
<circle cx="53.2" cy="64.6" r="4.2" fill="#7d1634"/>
<circle cx="51.6" cy="63" r="1.8" fill="#e45a76" opacity=".85"/><circle cx="51" cy="62.4" r=".65" fill="#fff"/>
<path d="M53.4 60.6 C54 59.4 55.4 59 56.6 59.6 C55.6 60.6 54.6 60.8 53.4 60.6 Z" fill="#4aa04a"/>
<ellipse cx="49.8" cy="67.6" rx="4.2" ry="2.5" fill="#3a2f33" transform="rotate(-30 49.8 67.6)"/>
<ellipse cx="57" cy="66.2" rx="3.6" ry="2.4" fill="#33292d" transform="rotate(30 57 66.2)"/>
<path d="M46.4 65.6 l-1.2 -1.6 M48.6 64.4 l-.8 -1.9 M51 63.6 l-.2 -1.9 M52.6 63 l.8 -1.6" stroke="#3a2f33" stroke-width="1.15" stroke-linecap="round"/>
<path d="M58.4 63 l1.2 -1.4 M59.6 65 l1.8 -.8 M59.4 67.2 l1.8 .4" stroke="#33292d" stroke-width="1.1" stroke-linecap="round"/>
<path d="M47 67.4 Q49 66 50.6 67.6 M55.4 65.4 Q57 64.6 58 66" fill="none" stroke="#8a7a82" stroke-width=".5" opacity=".8"/>
<!-- rim light -->
<path d="M49.4 72 C49.4 80 48 88 45 94" fill="none" stroke="#ffd2a0" stroke-width=".8" opacity=".75"/>
<!-- foreground -->
<path d="${blades(70, 118, 30, 8, 24, 6, -3, 104, 0.8)}" fill="#0f3a34" opacity=".9"/>
<path d="${blades(36, 100, 8, 6, 14, 5, -2, 22, 0.6)}" fill="#e0b84a" opacity=".9"/>
<g fill="none" stroke="#4a2030" stroke-linecap="round">
  <path d="M-2 132 C6 120 12 108 22 100" stroke-width="1.6"/>
  <path d="M8 118 C14 118 18 114 22 112 M14 108 C18 106 22 108 26 106" stroke-width="1"/>
</g>
${berry(20, 100.4, 3.2)}${berry(25.6, 106, 2.8)}${berry(15.4, 112, 3)}${berry(23, 113.4, 2.6)}${berry(9, 122, 3.4)}${berry(16, 124, 2.8)}${berry(4, 130, 3)}
<path d="M18 98 C20 96 23 96.4 24 98 C22 99 19.6 99 18 98 Z M22 104.6 C24 103 27 103.4 27.8 105 C25.6 106.4 23 106.2 22 104.6 Z" fill="#3f9a4a"/>
<g fill="none" stroke="#5a2a3a" stroke-linecap="round">
  <path d="M104 40 C92 44 84 52 80 62 C78 68 76 72 74 76" stroke-width="1.5"/>
  <path d="M84 52 C80 48 76 48 72 50 M78 66 C74 62 70 62 66 64 M92 46 C90 40 86 38 82 38" stroke-width=".9"/>
</g>
${blossom(72, 49.6, 3.2)}${blossom(66, 64, 2.8)}${blossom(81, 38, 3)}${blossom(86, 56, 2.6)}${blossom(75, 74, 2.6)}
<circle cx="78" cy="58" r="1.6" fill="#f68ab6"/><circle cx="68" cy="74" r="1.5" fill="#f68ab6"/><circle cx="90" cy="46" r="1.5" fill="#f68ab6"/>
`;
};
