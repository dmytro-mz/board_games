// Card 24: Falcon
// A peregrine on a cliff ledge above a sea of cloud, a second one soaring in the light shafts.
export const art = (K) => {
  const u = K.uid;
  const sk = u("fs"), rk = u("fr"), rkt = u("frt"), ba = u("fb"), wg = u("fw"), cr = u("fc"), cd = u("fcd"), sf = u("fsf"), tl = u("ftl"), tw = u("ftw"), far = u("ffa"), hz = u("fhz"), hd = u("fhd"), bk = u("fbk");
  const cloud = (x, y, s, fill, o = 1) =>
    `<g transform="translate(${x} ${y}) scale(${s})" opacity="${o}"><path d="M-30 6 C-34 -2 -26 -8 -19 -5 C-18 -14 -6 -17 0 -10 C5 -18 18 -15 19 -6 C28 -9 36 -2 31 6 C26 9 -24 9 -30 6 Z" fill="${fill}"/></g>`;
  const barsTail = [88, 93, 98].map((y, i) => `<path d="M${36 - i * 1.6} ${y} Q${39.4 - i} ${y + 2.8} ${43.4 - i * 1.4} ${y - 0.6}" fill="none" stroke="#2b3345" stroke-width="1.5"/>`).join("");
  const chest = [[56.4, 56], [58, 59], [55, 60.5], [57.4, 63], [59, 66], [54.4, 64.6], [56.4, 67.4], [58.6, 70], [54, 69.5], [56, 72.4], [57.8, 75], [53.6, 74.4], [55.8, 77.5], [57, 80.4], [53, 79.6], [55, 83]]
    .map(([x, y]) => `<path d="M${x - 1.2} ${y} Q${x} ${y + 1.6} ${x + 1.2} ${y}" fill="none" stroke="#4a4f5e" stroke-width=".8" stroke-linecap="round"/>`).join("");
  const wingBars = [60, 65, 70, 75, 80, 85].map((y, i) => `<path d="M${40.4 - i * 0.55} ${y + 1} Q${44.5 - i * 0.2} ${y - 1.4 + i * 0.3} ${50.4 - i * 0.55} ${y - 0.6}" fill="none" stroke="#1f2638" stroke-width=".85" opacity=".75"/>`).join("");
  const scallops = [[43, 58], [47, 58.6], [41.6, 63.4], [45.6, 64], [49.4, 63.2], [41, 69], [45, 69.6], [48.8, 68.8], [40.6, 75], [44.4, 75.6], [48, 74.6]]
    .map(([x, y]) => `<path d="M${x - 2} ${y} Q${x} ${y + 3} ${x + 2} ${y}" fill="none" stroke="#a9b6cc" stroke-width=".55" opacity=".6"/>`).join("");
  return `
<defs>
  <linearGradient id="${sk}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1cf72"/><stop offset=".3" stop-color="#f5e2ac"/><stop offset=".58" stop-color="#d4d8df"/><stop offset="1" stop-color="#6d7388"/></linearGradient>
  <linearGradient id="${sf}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6cc" stop-opacity=".75"/><stop offset="1" stop-color="#fff6cc" stop-opacity="0"/></linearGradient>
  <linearGradient id="${far}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d3d6df"/><stop offset=".5" stop-color="#8e95a8"/><stop offset="1" stop-color="#6c7389"/></linearGradient>
  <linearGradient id="${hz}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef0f4" stop-opacity="0"/><stop offset="1" stop-color="#eef0f4" stop-opacity=".9"/></linearGradient>
  <linearGradient id="${rk}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4b5266"/><stop offset=".5" stop-color="#2a3042"/><stop offset="1" stop-color="#171b29"/></linearGradient>
  <linearGradient id="${rkt}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8c91a2"/><stop offset="1" stop-color="#3a4054"/></linearGradient>
  <linearGradient id="${cr}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf4"/><stop offset=".6" stop-color="#e5e6ec"/><stop offset="1" stop-color="#a4abbb"/></linearGradient>
  <linearGradient id="${cd}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9b4"/><stop offset="1" stop-color="#b9bfd0"/></linearGradient>
  <linearGradient id="${ba}" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#f3e6cc"/><stop offset=".55" stop-color="#d8c9ac"/><stop offset="1" stop-color="#9d9484"/></linearGradient>
  <linearGradient id="${wg}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8795b0"/><stop offset=".45" stop-color="#56627e"/><stop offset="1" stop-color="#2c3447"/></linearGradient>
  <linearGradient id="${tl}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#66718b"/><stop offset="1" stop-color="#363f56"/></linearGradient>
  <radialGradient id="${hd}" cx=".62" cy=".3" r=".8"><stop offset="0" stop-color="#4a5470"/><stop offset="1" stop-color="#1a2032"/></radialGradient>
  <linearGradient id="${tw}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3d4560"/><stop offset="1" stop-color="#1c2236"/></linearGradient>
  <radialGradient id="${bk}" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#fff3c4" stop-opacity=".9"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></radialGradient>
</defs>
<rect width="100" height="170" fill="url(#${sk})"/>
<circle cx="30" cy="8" r="34" fill="url(#${bk})" opacity=".8"/>
<!-- light shafts -->
<path d="M8 0 L28 0 L36 118 L-20 118 Z" fill="url(#${sf})" opacity=".55"/>
<path d="M36 0 L50 0 L66 118 L20 118 Z" fill="url(#${sf})" opacity=".4"/>
<path d="M62 0 L72 0 L100 112 L68 112 Z" fill="url(#${sf})" opacity=".32"/>
<!-- distant bluff -->
<path d="M58 104 L57 66 C58 50 63 40 70 36 C74 30 82 30 86 38 L88 104 Z" fill="url(#${far})"/>
<path d="M64 46 C68 40 74 38 80 40 M60 62 C68 58 78 58 86 62 M58 78 C68 74 78 76 88 80" fill="none" stroke="#c9ccd8" stroke-width="1" opacity=".5"/>
<path d="M63 44 C66 38 73 34 77 34" fill="none" stroke="#fff3c8" stroke-width="1.2" opacity=".7"/>
<path d="M56 104 L56 64 C57 50 63 40 70 36 L66 70 L62 104 Z" fill="#fff6d6" opacity=".18"/>
<!-- soaring falcon -->
<g transform="translate(22 38) scale(.66) rotate(8)">
  <g><path d="M-2 -2 C-9 -7 -21 -9 -34 -3 C-30 -1.4 -29 -0.4 -27 0.6 C-24 1 -22 2.4 -20 3.4 C-12 2 -6 3.4 -2 6.6 Z" fill="#aab4c9"/>
  <path d="M-2 -2 C-9 -7 -21 -9 -34 -3" fill="none" stroke="#fff4cf" stroke-width=".8" opacity=".9"/>
  <path d="M-34 -3 C-30 -1.4 -29 -0.4 -27 0.6 C-24 1 -22 2.4 -20 3.4 L-20 -2 Z" fill="#3a4360"/>
  <path d="M-8 -3 Q-9 1 -10 4 M-14 -4.6 Q-15 -0.4 -16 3 M-20 -5.4 Q-21 -1 -22 2.4" fill="none" stroke="#5c6680" stroke-width=".7"/></g>
  <g transform="scale(-1 1)"><path d="M-2 -2 C-9 -7 -21 -9 -34 -3 C-30 -1.4 -29 -0.4 -27 0.6 C-24 1 -22 2.4 -20 3.4 C-12 2 -6 3.4 -2 6.6 Z" fill="#aab4c9"/>
  <path d="M-2 -2 C-9 -7 -21 -9 -34 -3" fill="none" stroke="#fff4cf" stroke-width=".8" opacity=".9"/>
  <path d="M-34 -3 C-30 -1.4 -29 -0.4 -27 0.6 C-24 1 -22 2.4 -20 3.4 L-20 -2 Z" fill="#3a4360"/>
  <path d="M-8 -3 Q-9 1 -10 4 M-14 -4.6 Q-15 -0.4 -16 3 M-20 -5.4 Q-21 -1 -22 2.4" fill="none" stroke="#5c6680" stroke-width=".7"/></g>
  <path d="M-2.8 8 L-4 19 Q0 21 4 19 L2.8 8 Z" fill="#6b7692"/>
  <path d="M-3.4 12.4 H3.4 M-3.8 15.6 H3.8" stroke="#2b3347" stroke-width=".7"/>
  <path d="M-4 19 Q0 21 4 19 L3.8 17.6 Q0 19.4 -3.8 17.6 Z" fill="#efe8d6"/>
  <ellipse cx="0" cy="1.6" rx="3.2" ry="7.6" fill="#e9e1cf"/>
  <path d="M-2 -2 Q0 0 2 -2 M-2.4 1 Q0 3 2.4 1 M-2 4 Q0 6 2 4" fill="none" stroke="#6c6f7a" stroke-width=".6"/>
  <circle cx="0" cy="-6" r="2.5" fill="#262e44"/>
  <path d="M-1.3 -4.8 Q0 -3 1.3 -4.8 L1 -3.6 Q0 -2.6 -1 -3.6 Z" fill="#efe8d6"/>
</g>
<!-- cloud sea, far to near -->
${cloud(24, 84, 1.35, "#eef0f5", 0.9)}${cloud(74, 82, 1.2, "#e6e8f0", 0.9)}
${cloud(44, 92, 1.5, "#fbfbf8")}${cloud(86, 96, 1.4, "#dfe2ea")}
<path d="M0 78 C12 70 24 74 30 80 C20 82 8 82 0 86 Z" fill="#c9ced9" opacity=".7"/>
<rect y="70" width="100" height="40" fill="url(#${hz})" opacity=".5"/>
${cloud(12, 100, 1.7, "#f7f8fa")}${cloud(70, 104, 1.8, "#cdd2de")}
<path d="M8 33 C14 30 22 30 27 33 C22 34 14 35 8 33 Z" fill="#fff" opacity=".7"/>
<path d="M38 12 C46 9 56 10 62 13 C54 14.6 44 15 38 12 Z" fill="#fff" opacity=".6"/>
<!-- rock ledge -->
<path d="M0 92 C10 88 22 90.4 34 91 L66 89.6 C74 89 79 92.4 82 98 L100 106 V170 H0 Z" fill="url(#${rk})"/>
<path d="M18 92 C28 89.6 40 90.4 52 90 C62 89.8 68 90.4 74 92.4 L70 94.6 C60 93.4 50 93.8 38 94.6 C30 95 24 95.2 16 96 Z" fill="url(#${rkt})"/>
<path d="M18 92 C28 89.6 40 90.4 52 90 C62 89.8 68 90.4 74 92.4" fill="none" stroke="#ffe7a8" stroke-width=".9" opacity=".85"/>
<path d="M0 74 L5 68 L10 74 L13 84 L11 92 L16 98 L15 106 L0 114 Z" fill="#141826"/>
<path d="M5 68 L10 74 L13 84 L11 92 L16 98" fill="none" stroke="#ffe0a0" stroke-width=".8" opacity=".6"/>
<path d="M0 82 L7 86 L8 96 M0 96 L9 100" fill="none" stroke="#3a4156" stroke-width=".7"/>
<path d="M24 100 L34 112 M52 98 L48 114 M66 98 L72 110 M34 112 L30 130 M48 114 L56 130" stroke="#0f121c" stroke-width="1.1" fill="none" opacity=".7"/>
<path d="M20 98 C30 97 40 97.6 52 97.4" fill="none" stroke="#8f95a8" stroke-width=".8" opacity=".5"/>
<g transform="translate(48 92) scale(1.15 1.1) translate(-48 -92)">
<!-- tail -->
<path d="M37.4 76 L29.6 104 Q34.6 108 41.4 104.4 L45 80 Z" fill="url(#${tl})"/>
${barsTail}
<path d="M30 103.2 Q34.6 107 41 103.6 L41.6 102 Q35 105 30.6 101.2 Z" fill="#e9e1cf"/>
<!-- body -->
<path d="M47.5 44 C42 50 38 60 36.4 72 C35.6 80 36.6 86 40.6 90.6 L55.6 90.6 C58.6 84.6 60.4 77 60.4 68.6 C61 61 58.6 54.6 56.6 50 Z" fill="url(#${ba})"/>
${chest}
<path d="M60.2 64 C60.6 74 58.8 83 55.4 90.2" fill="none" stroke="#fff7dd" stroke-width="1" opacity=".75"/>
<!-- thigh feathering -->
<path d="M50 80 C56 78 60 82 58.4 89 C56 92 50 91.4 48.4 88 C47.4 85 48 82 50 80 Z" fill="#e9dcc0"/>
<path d="M50 83.6 Q53 85.6 56.4 83.6 M49.6 86.6 Q53 88.8 57 86.6" fill="none" stroke="#6f6a63" stroke-width=".7"/>
<!-- folded wing -->
<path d="M46.2 49.6 C41 55 38 67 37 80 L35.6 98 C37.6 99.6 40.2 97.8 41.8 94.2 C41.6 97.4 43.4 99 45.4 96.6 L46 90 C50 82 53.2 72 53 62.6 C52.8 56 50.4 51.6 46.2 49.6 Z" fill="url(#${wg})"/>
${wingBars}${scallops}
<path d="M46.2 49.6 C50.4 51.6 52.8 56 53 62.6 C53.2 72 50 82 46 90" fill="none" stroke="#e1e8f4" stroke-width=".9" opacity=".7"/>
<path d="M38 84 L37 96 M40.4 86 L39.6 97 M43 88 L42.4 96" fill="none" stroke="#c8d2e6" stroke-width=".4" opacity=".4"/>
<!-- legs and feet -->
<path d="M51.4 88.6 L51 91.2 M55.2 88.6 L55.6 91.2" stroke="#e6b83a" stroke-width="2" stroke-linecap="round"/>
<path d="M49.4 91.6 Q51 90.4 52.6 91.4 L56.6 91 M52.2 91 L56.2 92.6 M54.2 91.4 Q57 90.6 59 92" fill="none" stroke="#e8bb3c" stroke-width="1.5" stroke-linecap="round"/>
<path d="M59 92 Q60.6 92.4 60.8 94 M56.6 91 Q58 91.6 58.2 93.2 M56.2 92.6 Q57 93.4 56.8 95 M49.4 91.6 Q48.2 92.4 48.4 94" fill="none" stroke="#1c2030" stroke-width=".9" stroke-linecap="round"/>
<!-- head -->
<path d="M47.4 44.4 C46.6 38.4 50 34.2 55 34.2 C59.4 34.2 62 37.8 61.2 42 C60.8 45.6 59.2 49 56.4 50.6 C53 51.2 49.4 48.8 47.4 44.4 Z" fill="url(#${hd})"/>
<path d="M54.6 43 C57.2 41 60.6 41.6 61 43.6 C60.8 47 58.8 50.2 56.4 50.6 C54.6 50.4 53.6 46.6 54.6 43 Z" fill="#f5efdf"/>
<path d="M54.2 43.4 C55.6 44.4 55.8 47.4 54.8 51.2 C53.2 50.6 52.6 49 52.8 47 C52.8 45.4 53.4 44 54.2 43.4 Z" fill="#1d2335"/>
<path d="M47.4 46 C49.6 48.4 52 50.8 54.8 51.4 L52 55.4 C49.4 53 47 49.6 46.4 46.6 Z" fill="#6a7592"/>
<ellipse cx="56.4" cy="39.4" rx="2.1" ry="1.9" fill="#e9bd36"/>
<circle cx="56.6" cy="39.4" r="1.35" fill="#0d101a"/>
<circle cx="57" cy="38.9" r=".45" fill="#fff"/>
<path d="M54 37.2 Q56.4 35.8 59.4 37.4" fill="none" stroke="#11151f" stroke-width=".9" stroke-linecap="round"/>
<path d="M59.2 40.6 C62.6 40.6 64.8 43 64.2 47.6 C63.2 45.6 61.4 44.4 59.2 44.4 Z" fill="#cfd2d6"/>
<path d="M59 40.2 C60.4 40 61.6 40.6 62 41.8 L59.2 43.4 Z" fill="#e9bd36"/>
<path d="M62 42.2 C63.8 43.2 64.4 45.4 64.2 47.6 C63.4 46 62.6 45 61.6 44.4" fill="#121622"/>
<path d="M48.6 40 C49.6 36.4 52.6 34.8 55.4 34.8" fill="none" stroke="#8fa0c4" stroke-width=".8" opacity=".7"/>
<!-- rim light on breast -->
<path d="M56.8 50.4 C59.4 55 61.4 62 60.4 70" fill="none" stroke="#fff4c8" stroke-width=".8" opacity=".8"/>
</g>
<!-- foreground mist and shade -->
<path d="M0 120 C20 112 40 122 60 114 C80 108 90 116 100 112 V170 H0 Z" fill="#8f96aa" opacity=".28"/>
<path d="M-6 110 C8 104 22 112 30 106 C26 114 12 118 -6 118 Z" fill="#dfe3ec" opacity=".5"/>
`;
};
