// Card 19: Kingfisher — a common kingfisher on a bare, frosty branch above a half-frozen stream.
// 100 x 170 units; `K` is the kit (art/kit.js).
const rnd = (s) => { const a = Math.sin(s * 127.1 + 311.7) * 43758.5453; return a - Math.floor(a); };

export const art = (K) => {
  const u = K.uid;
  const sky = u("sk"), wat = u("wt"), trk = u("tk"), trf = u("tf"), orn = u("or"), wng = u("wg"), hed = u("hd"), brn = u("bn"), glow = u("gl"), clip = u("cl"), hz = u("hz"), dk = u("dk");

  const defs = `<defs>
<linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fc4e4"/><stop offset=".5" stop-color="#cfe8f2"/><stop offset="1" stop-color="#eaf6f6"/></linearGradient>
<linearGradient id="${wat}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fc0e8"/><stop offset=".3" stop-color="#2c88cf"/><stop offset="1" stop-color="#0f3e86"/></linearGradient>
<linearGradient id="${trk}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f1e9a0"/><stop offset=".3" stop-color="#8cbcc4"/><stop offset="1" stop-color="#2f6f92"/></linearGradient>
<linearGradient id="${trf}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d4e7ee"/><stop offset="1" stop-color="#9dc3d6"/></linearGradient>
<linearGradient id="${orn}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb860"/><stop offset=".5" stop-color="#ee8430"/><stop offset="1" stop-color="#c8501c"/></linearGradient>
<linearGradient id="${wng}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#28a7b8"/><stop offset=".5" stop-color="#1676ac"/><stop offset="1" stop-color="#0d4786"/></linearGradient>
<linearGradient id="${hed}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2ab0b6"/><stop offset="1" stop-color="#16789c"/></linearGradient>
<linearGradient id="${brn}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b98050"/><stop offset=".5" stop-color="#8a5a3a"/><stop offset="1" stop-color="#4f3a38"/></linearGradient>
<linearGradient id="${dk}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a4a68"/><stop offset="1" stop-color="#0f1c38"/></linearGradient>
<radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbe0"/><stop offset=".45" stop-color="#fff2b8" stop-opacity=".5"/><stop offset="1" stop-color="#fff2b8" stop-opacity="0"/></radialGradient>
<linearGradient id="${hz}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e4f2f4" stop-opacity="0"/><stop offset="1" stop-color="#e4f2f4" stop-opacity=".75"/></linearGradient>
<clipPath id="${clip}"><rect width="100" height="170"/></clipPath>
</defs>`;

  const bark = (x, w, y0, y1, fill, seed, op = 1) => {
    let m = "";
    for (let i = 0; i < 9; i++) { const yy = y0 + 6 + rnd(seed + i) * (y1 - y0 - 10), xx = x - w * 0.4 + rnd(seed * 2 + i) * w * 0.7; m += `M${xx.toFixed(1)} ${yy.toFixed(1)}l${(rnd(seed + i * 3) * 0.6 - 0.3).toFixed(1)} ${(3 + rnd(seed + i * 5) * 5).toFixed(1)}`; }
    return `<g opacity="${op}"><path d="M${x - w / 2} ${y1} L${x - w / 2 + 0.4} ${y0} L${x + w / 2 - 0.4} ${y0} L${x + w / 2} ${y1}Z" fill="${fill}"/><path d="${m}" stroke="#1d4a66" stroke-width=".6" fill="none" opacity=".5" stroke-linecap="round"/></g>`;
  };

  const back = `<rect width="100" height="170" fill="url(#${sky})"/>
<circle cx="56" cy="34" r="34" fill="url(#${glow})"/>
${bark(16, 3.4, -2, 84, `url(#${trf})`, 3, 0.7)}${bark(44, 3, -2, 84, `url(#${trf})`, 5, 0.7)}${bark(70, 3.6, -2, 84, `url(#${trf})`, 8, 0.7)}${bark(90, 3, -2, 84, `url(#${trf})`, 9, 0.7)}
<rect y="30" width="100" height="56" fill="url(#${hz})"/>
${bark(8, 6.4, -2, 90, `url(#${trk})`, 12)}${bark(31, 5, -2, 86, `url(#${trk})`, 14)}${bark(58, 6, -2, 86, `url(#${trk})`, 17)}${bark(78, 5.4, -2, 86, `url(#${trk})`, 19)}
<path d="M0 78 C20 74 40 80 60 76 S90 76 100 78 V90 H0Z" fill="#cfe6ee" opacity=".85"/>`;

  // water with frozen shelves
  let ripples = "";
  for (let i = 0; i < 14; i++) { const x = rnd(i * 3.7) * 90, y = 86 + rnd(i * 5.9) * 70, l = 6 + rnd(i * 8.1) * 14; ripples += `M${x.toFixed(1)} ${y.toFixed(1)}q${(l / 2).toFixed(1)} -1.4 ${l.toFixed(1)} 0`; }
  const water = `<rect y="80" width="100" height="90" fill="url(#${wat})"/>
<path d="${ripples}" stroke="#d6f2ff" stroke-width=".8" fill="none" opacity=".55" stroke-linecap="round"/>
<path d="M0 80 H100 V86 C80 88 60 84 40 87 S12 87 0 85Z" fill="#cfe9f4" opacity=".8"/>
<path d="M62 94 C70 91 84 92 90 96 C84 99 70 99 62 96Z" fill="#e8f6fc" opacity=".8"/>
<path d="M8 100 C16 98 28 99 32 102 C26 104 14 104 8 102Z" fill="#e8f6fc" opacity=".6"/>
<path d="M34 88 C37 87 41 87 44 88 L43 100 C40 101 37 101 35 100Z" fill="#ffa860" opacity=".28"/><path d="M33 94 h12 M34 98 h9" stroke="#2c88cf" stroke-width=".8" opacity=".6"/>
<ellipse cx="42" cy="84" rx="9" ry="1.6" fill="#fff" opacity=".4"/>
<ellipse cx="42" cy="84" rx="15" ry="2.6" fill="none" stroke="#fff" stroke-width=".5" opacity=".35"/>`;

  // the branch: gnarled, frosted on top, twigs and buds
  const branch = `<path d="M-2 79 C10 76 22 73 34 72 C46 71 58 68 70 62 C74 60 78 56 82 52 L82 56 C78 60 74 64 70 67 C58 73 46 76 34 77 C22 78 10 81 -2 84Z" fill="url(#${brn})"/>
<path d="M30 74 C27 79 25 83 21 87 C24 86.4 27 84 30 81 C32 79 34 77 36 74Z" fill="#7a4e36"/>
<path d="M60 68 C63 73 64 78 63 83 L65 83 C67 78 67 73 66 66Z" fill="#7a4e36"/>
<path d="M56 69 C58 62 59 56 58 50 M70 63 C73 58 76 55 79 50 M12 79 C9 74 5 71 1 66 M22 76 C21 70 22 65 25 61" stroke="#7d5236" stroke-width="1.3" fill="none" stroke-linecap="round"/>
<path d="M58 50 C60 47 61 44 61 41 M58 54 C61 52 64 50 66 47 M79 50 C80 47 81 44 82 41 M76 54 C73 52 71 51 69 51 M3 68 C5 66 6 64 6 62 M25 61 C27 59 28 57 28 54 M23 66 C21 64 18 63 16 63" stroke="#7d5236" stroke-width=".8" fill="none" stroke-linecap="round"/>
<path d="M-2 79 C10 76 22 73 34 72 C46 71 58 68 70 62 C74 60 78 56 82 52" stroke="#fff" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".9"/>
<path d="M6 77.4 C14 75.6 22 73.6 30 72.6 M44 71 C52 70 60 67.6 68 63.4" stroke="#f6fbff" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".85"/>
<path d="M8 82 l5 -.6 M20 80 l7 -1 M40 77 l6 -1 M52 75 l7 -2 M30 80 l4 -.4" stroke="#3a2a2c" stroke-width=".5" opacity=".55" stroke-linecap="round"/>
<g stroke="#f6fbff" stroke-width=".9" stroke-linecap="round" fill="none" opacity=".9"><path d="M58 50 l1.6 -.6 M74 55 l1.6 -.6 M2 66 l1.6 -.6 M25 61 l1.4 -.4"/></g>
<g fill="#6a4630"><ellipse cx="61" cy="40.6" rx=".9" ry="1.5"/><ellipse cx="82" cy="40.6" rx=".9" ry="1.5"/><ellipse cx="28" cy="53.4" rx=".9" ry="1.4"/><ellipse cx="66" cy="46.6" rx=".8" ry="1.2"/><ellipse cx="6" cy="61.4" rx=".8" ry="1.3"/></g>`;

  // the bird, perched on the branch at (0,0), looking left and down
  const bird = `<g transform="translate(40 71.6) scale(1.18)">
<path d="M5 -3 C8 2 10.6 8 11.4 13 L8 12 L5.6 14 L3.4 6 Z" fill="#1d6fa0"/>
<path d="M2 -30 C7 -27 11 -20 11.2 -12 C11.4 -6 10 -2 7.6 0 L-4 0 C-8 -3 -9.4 -9 -9 -15 C-8.6 -18 -7 -21 -5 -22.4Z" fill="url(#${orn})"/>
<path d="M-4.6 -6 C-1 -2 3 -1 8 0 L-4 0 C-7 -2.4 -8.4 -4 -9 -8 C-7.6 -7 -6 -6.4 -4.6 -6Z" fill="#b8481a" opacity=".6"/>
<path d="M-9 -15 C-8.6 -12 -7.4 -8 -5 -4" stroke="#ffd8a0" stroke-width=".7" fill="none" opacity=".8"/>
<path d="M-6.4 -17 C-5 -14 -4 -10 -3 -6 M-8 -13 C-6.4 -10 -5.4 -7 -4.4 -4" stroke="#c4561e" stroke-width=".5" fill="none" opacity=".55"/>
<path d="M1.4 -30 C9 -26.4 13.6 -18 13.4 -9 C13.2 -4 11 -0.6 8.4 0.8 C5.4 -1 3 -5 1.6 -10 C0 -16 -0.6 -24 1.4 -30Z" fill="url(#${wng})"/>
<path d="M4 -24 C8 -19 10 -13 10 -7 M2.4 -20 C5.4 -15 7 -10 7.4 -4" stroke="#0a3c78" stroke-width=".7" fill="none" opacity=".7"/>
<g fill="#7fe2ee" opacity=".85"><circle cx="4.6" cy="-24" r=".6"/><circle cx="6.4" cy="-21" r=".6"/><circle cx="3.8" cy="-19" r=".6"/><circle cx="7.6" cy="-17" r=".6"/><circle cx="5.2" cy="-15.4" r=".6"/><circle cx="8.6" cy="-13" r=".6"/><circle cx="6.4" cy="-11" r=".6"/></g>
<path d="M9.4 -15 C12 -12 13 -8 12.4 -4 C11.4 -3 10 -2 8.8 -1.4Z" fill="#41d4ee"/>
<path d="M11 -9 C13 -7 13.4 -4 12.4 -1.4" stroke="#c6f6ff" stroke-width=".6" fill="none" opacity=".8"/>
<path d="M-9.6 -28 C-8.6 -33.4 -3.4 -35.4 0.8 -33.2 C4.4 -31.2 5.6 -27 4.4 -23.6 C2.4 -20.6 -3 -19.8 -6.6 -21.4 C-9.2 -22.8 -10.6 -25.6 -9.6 -28Z" fill="url(#${hed})"/>
<path d="M-8 -33 C-5 -35.4 0 -35 2.6 -32.4 C-1 -33.6 -5 -33.4 -8 -32Z" fill="#70e0dc" opacity=".7"/>
<path d="M-5.4 -34.2 l1 1.6 M-2.6 -35 l1 1.8 M0 -34.4 l.8 1.8" stroke="#a6f0ea" stroke-width=".5" opacity=".8"/>
<path d="M-1.4 -28.6 C1.6 -29 4.2 -27.6 4.6 -24.4 C3 -21.6 -0.4 -21 -2.6 -22.2 C-1.2 -23.6 -1.2 -26.4 -1.4 -28.6Z" fill="#f08a34"/>
<path d="M-2.6 -22.2 C-0.4 -21 3 -21.6 4.6 -24.4 C4 -21.4 1.4 -19.6 -2 -20.2Z" fill="#f7f1dc"/>
<path d="M2.4 -26 C4.6 -26.6 6 -24.8 5.6 -22.4 C4.2 -22 3 -22.6 2.4 -24Z" fill="#fbf8ec"/>
<path d="M-8.6 -23.4 C-6 -22.2 -3 -22 -0.6 -22.6 L-1.8 -21.2 C-4.6 -20.6 -7.8 -21.4 -9.4 -22.4Z" fill="#17848f"/>
<path d="M-8 -22 C-6 -21.4 -4 -21.4 -2.6 -21.6 L-3.6 -19 C-5.6 -19.4 -7.2 -20.2 -8.4 -21Z" fill="#f4f0dc"/>
<path d="M-10 -26.6 C-12.4 -27 -19 -26 -27.6 -22.2 C-28.4 -21.8 -28.6 -21.2 -28 -20.8 C-20 -21.2 -14 -22.6 -9.4 -24.6Z" fill="#17161c"/>
<path d="M-9.8 -24.4 C-14 -22.8 -19 -21.4 -27.6 -20.9 C-20 -20.4 -14 -20.6 -9.2 -22.4Z" fill="#c8602a"/>
<path d="M-10 -26.5 C-14 -26.4 -20 -25.4 -27 -22.4" stroke="#6a6a78" stroke-width=".5" fill="none" opacity=".8"/>
<path d="M-9.4 -28.4 C-6.6 -28.6 -3.8 -28 -2.4 -26.6" stroke="#0e4a5e" stroke-width="1.5" fill="none" stroke-linecap="round" opacity=".7"/>
<circle cx="-5.8" cy="-27.2" r="1.7" fill="#15110f"/><circle cx="-6.4" cy="-27.8" r=".55" fill="#fff"/>
<path d="M-0.4 -2 L-1 3 M-1 3 l-1.8 .6 M-1 3 l.8 .8 M3.4 -1.6 L3.4 3 M3.4 3 l-1.6 .8 M3.4 3 l1.4 .6" stroke="#d63a2c" stroke-width="1" fill="none" stroke-linecap="round"/>
</g>`;

  const fg = `<path d="M-2 120 C6 100 14 96 24 98 L22 106 C14 110 10 118 8 126 C16 124 24 128 30 134 L30 170 H-2Z" fill="url(#${dk})"/>
<path d="M2 112 C6 104 12 100 18 100 M4 128 C10 124 18 126 24 132" stroke="#6f9ac8" stroke-width=".6" fill="none" opacity=".7"/>
<path d="M6 124 l3 -3 M10 118 l2 -4 M14 113 l1 -4" stroke="#bfe0f4" stroke-width="1" stroke-linecap="round" opacity=".7"/>
<path d="M74 170 C74 150 78 134 82 120 L100 118 V170Z" fill="#0f2a58" opacity=".6"/>
<path d="M0 150 C30 142 62 152 100 146 V170 H0Z" fill="#082a68" opacity=".45"/>
<g fill="#fff">${Array.from({ length: 16 }, (_, i) => `<circle cx="${(rnd(i * 2.9) * 92 + 3).toFixed(1)}" cy="${(rnd(i * 4.7) * 70 + 8).toFixed(1)}" r="${(0.3 + rnd(i * 9.1) * 0.5).toFixed(2)}" opacity=".7"/>`).join("")}</g>`;

  return `${defs}<g clip-path="url(#${clip})">${back}${water}${bird}${branch}${fg}</g>`;
};
