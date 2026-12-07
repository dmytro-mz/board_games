// Card 31: Panther - a black big cat prowling in a golden trunk forest with pink mist; a second one dozes on a branch.
const f = (n) => Math.round(n * 10) / 10;

export const art = (K) => {
  const bg = K.uid("pb"), tr = K.uid("pt"), tr2 = K.uid("pu"), fur = K.uid("pf"), mist = K.uid("pm"), gr = K.uid("pg"), glow = K.uid("pl");
  // vertical trunks: [x, width, top, colour pair, inner panel]
  const far = [[2, 9, "#fbe29a", "#f4c866"], [14, 6, "#f9d98a", "#efb857"], [27, 11, "#fde8ac", "#f2c262"], [66, 8, "#fbe29a", "#f0bd5c"], [77, 9, "#f9d98a", "#eab050"]]
    .map(([x, w, a, b]) => `<rect x="${x}" y="0" width="${w}" height="108" fill="${b}"/><rect x="${x}" y="0" width="${w * 0.38}" height="108" fill="${a}"/><path d="M${x + w * 0.62} 0 V108" stroke="#c98630" stroke-width=".5" opacity=".5"/>`).join("");
  const panels = [[3, 18, 14], [16, 40, 10], [28, 12, 16], [29, 52, 14], [67, 24, 12], [68, 60, 10], [78, 34, 14]]
    .map(([x, y, h]) => `<rect x="${x}" y="${y}" width="5" height="${h}" fill="#fff3c4" opacity=".55"/><path d="M${x} ${y + h / 2} h5" stroke="#d99a3c" stroke-width=".5" opacity=".7"/>`).join("");
  const swirls = `<g fill="none" stroke="#ffe9a0" stroke-width=".9" opacity=".75" stroke-linecap="round"><path d="M44 12 C34 22 38 34 48 36 C58 34 60 24 52 18"/><path d="M47 40 C38 48 40 62 52 64"/><path d="M60 34 C68 46 62 60 54 60"/><path d="M42 20 C46 28 56 28 58 20" stroke-width=".6"/></g>`;
  const flowers = [[10, 25, 1], [19, 30, 0.7], [70, 24, 0.9], [60, 13, 0.6]].map(([x, y, k]) =>
    `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0 C-2 -6 -7 -9 -9 -8 C-8 -3 -5 0 0 0Z M0 0 C4 -7 9 -8 11 -6 C9 -2 5 1 0 0Z M0 0 C-4 3 -7 8 -4 11 C0 9 1 4 0 0Z M0 0 C4 4 9 5 10 9 C5 10 1 6 0 0Z" fill="#ff9ec4"/><path d="M0 0 C-1 -4 -4 -6 -6 -6" stroke="#fff0f4" stroke-width=".6" fill="none"/><circle r="1" fill="#ffe27a"/></g>`).join("");
  const wheat = Array.from({ length: 11 }, (_, i) => {
    const x = i < 6 ? 3 + i * 4 : 62 + (i - 6) * 5, h = 20 + (i * 5) % 12, b = 170, t = b - h;
    return `<path d="M${x} ${b} Q${x + 1} ${b - h * 0.6} ${x + (i % 2 ? 3 : -1)} ${t}" stroke="#4d6a20" stroke-width="1" fill="none"/><ellipse cx="${x + (i % 2 ? 3 : -1)}" cy="${t - 2}" rx="1.4" ry="3.6" fill="#e6b53a" transform="rotate(${i % 2 ? 12 : -8} ${x} ${t})"/>`;
  }).join("");
  const L = "#141846", D = "#090b20", RIM = "#8a7cf0";
  const seg = (pts, w, c) => `<path d="M${pts.map((q) => q.join(" ")).join(" L")}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const paw = (x, y, rx, c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${f(rx * 0.5)}" fill="${c}"/>`;
  const cat = `<g>
<path d="M17 65 C9 62 3 68 4 77 C5 85 12 88 17 83 C20 80 18 76 15 77" fill="none" stroke="${D}" stroke-width="3" stroke-linecap="round"/>
<path d="M17 65 C9 62 3 68 4 77 C5 85 12 88 17 83 C20 80 18 76 15 77" fill="none" stroke="${RIM}" stroke-width=".6" opacity=".8" transform="translate(-.7 -.9)"/>
${seg([[30, 70], [36, 80], [34, 90], [36, 95]], 5.4, D)}${paw(38, 97, 3.4, D)}
${seg([[50, 72], [48, 86], [49, 95]], 4.6, D)}${paw(51, 97, 3.4, D)}
${seg([[24, 68], [29, 79]], 8.6, L)}${seg([[29, 79], [20, 88], [17, 95]], 3.8, L)}${paw(16.4, 97, 3.8, L)}
<path d="M16 66 C16 60 24 58 30 61 C36 64 40 66 44 64 C48 60 54 58 58 61 C62 62 64 68 62 74 C60 80 54 82 48 82 C40 82 32 80 26 78 C20 76 15 72 16 66Z" fill="url(#${fur})"/>
${seg([[56, 70], [55, 82], [63, 85]], 5, "#171b50")}${paw(65.6, 87, 3.2, "#171b50")}
<path d="M54 60 C60 59 66 63 70 68 L72 79 C66 80 62 78 60 74Z" fill="#12153a"/>
<path d="M16 62 C20 58 26 59 30 61 C35 64 40 66 44 64 C47 61 51 58 55 58.4 C58 59 61 61 62.6 64" fill="none" stroke="${RIM}" stroke-width=".9" stroke-linecap="round" opacity=".95"/>
<path d="M17 61 C21 57 27 58 31 60.6 C36 63 40 65 44 63 C47 60 51 57 55 57.4" fill="none" stroke="#5a50c8" stroke-width="1.8" stroke-linecap="round" opacity=".35"/>
<path d="M53 62 C57 64 58 70 56 75" fill="none" stroke="#6a5ee0" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>
<path d="M17 70 C20 64 25 64 27 70" fill="none" stroke="#6a5ee0" stroke-width="1.3" stroke-linecap="round" opacity=".5"/>
<path d="M62 74 C60 79 56 81 52 81.6" fill="none" stroke="#6a5ee0" stroke-width=".7" opacity=".5"/>
<path d="M54.4 71 C54 78 54 83 55 85 M16 92 L18 96 M32 82 L35 90" stroke="${RIM}" stroke-width=".6" opacity=".6" stroke-linecap="round" fill="none"/>
<g transform="translate(70 74.6) scale(.64) rotate(8)">
<path d="M-6 -5 C-7 -11 -3 -13 0 -9Z" fill="#12153a"/><path d="M-5 -5 C-5.4 -9.4 -3 -10.6 -1 -8Z" fill="#6a3a78" opacity=".8"/>
<path d="M2 -9 C5 -13 9 -11 8 -5Z" fill="#12153a"/><path d="M3 -8 C5 -10.6 7.4 -9.4 7 -6Z" fill="#6a3a78" opacity=".8"/>
<path d="M-8 -1 C-8 -8 -2 -10 4 -9 C10 -8 12 -2 11 3 C11 8 6 11 0 10 C-6 9 -8 5 -8 -1Z" fill="url(#${fur})"/>
<path d="M-6.4 -6 C-2 -9.6 4 -9.6 9.4 -6" fill="none" stroke="${RIM}" stroke-width="1" opacity=".9"/>
<path d="M-4.6 -1.6 Q-2.6 -3.8 -.2 -1.8 Q-2.4 .6 -4.6 -1.6Z" fill="#ffd23a"/><path d="M3.4 -1.8 Q5.8 -4 8 -1.6 Q5.6 .6 3.4 -1.8Z" fill="#ffd23a"/>
<ellipse cx="-2.4" cy="-1.8" rx=".5" ry="1.1" fill="#150a20"/><ellipse cx="5.8" cy="-1.8" rx=".5" ry="1.1" fill="#150a20"/>
<path d="M1.4 3.6 Q3.4 2.6 5.4 3.6 Q4.4 5.4 3.4 5.6 Q2.4 5.4 1.4 3.6Z" fill="#5a3a5a"/>
<path d="M3.4 5.6 V7.4 M3.4 7.4 Q1 9 -.6 7.6 M3.4 7.4 Q6 9 7.6 7.4" stroke="#3a2a4a" stroke-width=".6" fill="none"/>
<g stroke="#c8d0ff" stroke-width=".4" opacity=".7"><path d="M7 6 L15 5 M7 7 L15 8.4 M-1 6 L-9 5.4"/></g>
</g></g>`;
  const cat2 = `<g>
<path d="M30 41 L80 39 L80 45.6 L30 46.4Z" fill="#a85c26"/><path d="M30 41 L80 39" stroke="#ffd68a" stroke-width=".8" opacity=".85"/><path d="M38 46.2 l-2 4 M70 44.6 l1.4 4" stroke="#7a4018" stroke-width="1.6" stroke-linecap="round"/>
<path d="M70 36 C77 38 78 48 74 55 C72 59 75 61 77 58.4" fill="none" stroke="${D}" stroke-width="2.8" stroke-linecap="round"/>
<path d="M70 35 C76 37 77 47 73 54" fill="none" stroke="${RIM}" stroke-width=".6" opacity=".8" stroke-linecap="round"/>
<path d="M42 40.6 C40 32 48 28 58 28.6 C68 29 73 33 72 39 C71 42 64 42 56 42 L44 42Z" fill="url(#${fur})"/>
<path d="M44 33 C50 28.6 60 28 68 30.4" fill="none" stroke="${RIM}" stroke-width=".9" stroke-linecap="round" opacity=".95"/>
<ellipse cx="66" cy="38.8" rx="4.4" ry="3" fill="#1c2060"/><path d="M62 42 C64 44 67 44 69 42" stroke="${RIM}" stroke-width=".5" fill="none" opacity=".6"/>
<g transform="translate(37 37)">
<ellipse cx="0" cy="5.6" rx="5.6" ry="2.2" fill="${D}"/><ellipse cx="-2.6" cy="5.8" rx="3" ry="2.1" fill="#12153a"/><ellipse cx="3.4" cy="5.8" rx="3" ry="2.1" fill="#12153a"/>
<path d="M-6.6 -4 C-7.4 -10 -3.4 -11.6 -1.4 -7.4Z" fill="#12153a"/><path d="M-5.8 -4.6 C-6 -8.6 -3.8 -9.6 -2.4 -7Z" fill="#7a4a88"/>
<path d="M1.4 -7.4 C3.6 -11.6 7.8 -10 6.6 -4Z" fill="#12153a"/><path d="M2.6 -7 C4 -9.6 6 -8.6 5.8 -4.6Z" fill="#7a4a88"/>
<ellipse cx="0" cy="0" rx="7.4" ry="6.2" fill="url(#${fur})"/>
<path d="M-6 -4.4 C-2 -7.4 2 -7.4 6 -4.4" fill="none" stroke="${RIM}" stroke-width=".9" opacity=".95"/>
<path d="M-4.6 -.4 Q-2.8 -2.4 -.8 -.8 Q-2.6 .8 -4.6 -.4Z" fill="#ffd23a"/><path d="M.8 -.8 Q2.8 -2.4 4.6 -.4 Q2.6 .8 .8 -.8Z" fill="#ffd23a"/>
<ellipse cx="-2.7" cy="-.7" rx=".4" ry=".9" fill="#150a20"/><ellipse cx="2.7" cy="-.7" rx=".4" ry=".9" fill="#150a20"/>
<path d="M-1 2.4 Q0 1.6 1 2.4 Q0 3.6 -1 2.4Z" fill="#6a4a6a"/>
</g></g>`;
  return `<defs>
<linearGradient id="${bg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7cf6a"/><stop offset=".6" stop-color="#eaa94a"/><stop offset="1" stop-color="#c8742e"/></linearGradient>
<linearGradient id="${tr}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9a5224"/><stop offset=".45" stop-color="#c8742e"/><stop offset="1" stop-color="#6a3418"/></linearGradient>
<linearGradient id="${tr2}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e09a42"/><stop offset="1" stop-color="#a85c26"/></linearGradient>
<linearGradient id="${fur}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3070"/><stop offset=".4" stop-color="#171a46"/><stop offset="1" stop-color="#0a0c24"/></linearGradient>
<linearGradient id="${mist}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd2dc" stop-opacity="0"/><stop offset=".5" stop-color="#ffc0d4" stop-opacity=".85"/><stop offset="1" stop-color="#d890b8"/></linearGradient>
<linearGradient id="${gr}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8a8c4"/><stop offset=".35" stop-color="#b86a98"/><stop offset=".7" stop-color="#4a3a5a"/><stop offset="1" stop-color="#1f2a2a"/></linearGradient>
<radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c8" stop-opacity=".85"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></radialGradient>
</defs>
<rect width="100" height="170" fill="url(#${bg})"/>
<ellipse cx="34" cy="60" rx="40" ry="46" fill="url(#${glow})"/>
${far}${panels}
<path d="M0 54 C20 48 40 58 100 50 V64 C60 70 30 62 0 68Z" fill="#fff0d0" opacity=".28"/>
<path d="M40 0 H62 V104 H38 C40 80 42 60 40 0Z" fill="url(#${tr})"/>
<path d="M40 0 H46 C45 40 46 70 44 104 H38 C40 80 42 60 40 0Z" fill="#ecaa58" opacity=".75"/>
<path d="M56 0 H62 V104 H56Z" fill="#4a2410" opacity=".5"/>
${swirls}
<path d="M58 40 C66 40 72 38 80 38 L80 42 C72 44 66 45 58 46Z" fill="#a85c26"/>
<path d="M58 40 C66 40 72 38 80 38" stroke="#ffd68a" stroke-width=".8" fill="none" opacity=".8"/>
${flowers}
${cat2}
<path d="M0 82 C14 74 30 86 50 78 C70 70 86 82 100 76 V110 H0Z" fill="url(#${mist})"/>
<path d="M0 94 C20 88 36 100 60 92 C80 86 92 94 100 90 V170 H0Z" fill="url(#${gr})"/>
<path d="M0 98 C24 94 38 102 62 97 C84 92 94 100 100 98" fill="none" stroke="#ffe0ec" stroke-width="1.2" opacity=".7"/>
<ellipse cx="42" cy="99" rx="34" ry="3" fill="#2a1a3a" opacity=".45"/>
${cat}
<path d="M0 104 C26 98 44 112 70 104 C86 100 94 106 100 104 V122 C60 128 30 116 0 124Z" fill="#ffc8d8" opacity=".35"/>
<g fill="#ff9ec4" opacity=".9"><circle cx="8" cy="112" r="1.6"/><circle cx="14" cy="118" r="1.2"/><circle cx="70" cy="114" r="1.5"/><circle cx="76" cy="110" r="1.1"/></g>
${wheat}`;
};
