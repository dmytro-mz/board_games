// Card 23: Arctic Monkey — a Japanese macaque (snow monkey) soaking in a steaming hot spring below a frozen waterfall.
// 100 x 170 units; `K` is the kit (art/kit.js).
const rnd = (s) => { const a = Math.sin(s * 127.1 + 311.7) * 43758.5453; return a - Math.floor(a); };

export const art = (K) => {
  const u = K.uid;
  const sky = u("sk"), pool = u("po"), ice = u("ic"), fall = u("fa"), fur = u("fu"), face = u("fc"), rockg = u("rk"), clip = u("cl"), mist = u("mi"), glow = u("gl"), wall = u("wl"), ruffg = u("rf");

  const defs = `<defs>
<linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b63b4"/><stop offset=".5" stop-color="#7fb8e6"/><stop offset="1" stop-color="#d4ecf8"/></linearGradient>
<linearGradient id="${pool}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#52c4ee"/><stop offset=".45" stop-color="#1c8ed2"/><stop offset="1" stop-color="#0b4a96"/></linearGradient>
<linearGradient id="${ice}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4fcff"/><stop offset=".5" stop-color="#a8dcf4"/><stop offset="1" stop-color="#4a9ad4"/></linearGradient>
<linearGradient id="${fall}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6f8ff"/><stop offset=".6" stop-color="#8ed2f4"/><stop offset="1" stop-color="#3a9ad8"/></linearGradient>
<linearGradient id="${fur}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2d6c2"/><stop offset=".5" stop-color="#b6a58f"/><stop offset="1" stop-color="#7a7f8c"/></linearGradient>
<linearGradient id="${ruffg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ebe0cc"/><stop offset="1" stop-color="#bfb09a"/></linearGradient>
<radialGradient id="${face}" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#f09a86"/><stop offset=".7" stop-color="#dc6e62"/><stop offset="1" stop-color="#b8505a"/></radialGradient>
<linearGradient id="${rockg}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6a78"/><stop offset=".5" stop-color="#3c4a80"/><stop offset="1" stop-color="#1a2150"/></linearGradient>
<linearGradient id="${wall}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a5c9c"/><stop offset=".5" stop-color="#1c2f6a"/><stop offset="1" stop-color="#0c1440"/></linearGradient>
<linearGradient id="${mist}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8f6ff" stop-opacity="0"/><stop offset="1" stop-color="#e8f6ff" stop-opacity=".7"/></linearGradient>
<radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff8e4" stop-opacity=".9"/><stop offset="1" stop-color="#fff8e4" stop-opacity="0"/></radialGradient>
<clipPath id="${clip}"><rect width="100" height="170"/></clipPath>
</defs>`;

  // spiky fur outline around an ellipse
  const ruff = (cx, cy, rx, ry, n, seed, amp = 0.16, rot = 0) => {
    let d = "";
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 + rot, tip = i % 2 === 1, r = tip ? 1 + amp * (0.6 + rnd(seed + i) * 0.8) : 1 - amp * 0.2;
      const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r;
      d += (i === 0 ? "M" : "L") + x.toFixed(1) + " " + y.toFixed(1);
    }
    return d + "Z";
  };
  const furTicks = (x0, y0, x1, y1, n, seed, len = 2.4, ang = 90) => {
    let d = "";
    for (let i = 0; i < n; i++) {
      const x = x0 + rnd(seed + i * 1.7) * (x1 - x0), y = y0 + rnd(seed + i * 2.9) * (y1 - y0), a = (ang + (rnd(seed + i * 5.3) - 0.5) * 70) * Math.PI / 180, l = len * (0.6 + rnd(seed + i) * 0.8);
      d += `M${x.toFixed(1)} ${y.toFixed(1)}q${(Math.cos(a) * l * 0.5 + 0.3).toFixed(1)} ${(Math.sin(a) * l * 0.5).toFixed(1)} ${(Math.cos(a) * l).toFixed(1)} ${(Math.sin(a) * l).toFixed(1)}`;
    }
    return d;
  };

  // ---- background: mountains, a frozen waterfall in tiers, ice cliffs
  const back = `<rect width="100" height="170" fill="url(#${sky})"/>
<circle cx="64" cy="22" r="18" fill="url(#${glow})"/>
<path d="M-2 46 L12 24 L22 36 L36 16 L52 40 L64 28 L80 44 L100 30 V60 H-2Z" fill="#a4cdee"/>
<path d="M36 16 L52 40 L44 36 L38 30 L33 38 L30 32Z M12 24 L22 36 L16 34 L10 30Z M64 28 L80 44 L72 40 L66 36Z" fill="#fff"/>
<path d="M36 16 L52 40 L46 44 L40 30Z M64 28 L80 44 L70 46Z" fill="#6aa4d8" opacity=".55"/>
<path d="M-2 52 C12 44 26 48 40 44 S70 42 102 50 V74 H-2Z" fill="#cfe9f8"/>
<path d="M-2 50 L6 40 L16 46 L24 36 L34 48 L-2 62Z" fill="url(#${ice})"/>
<path d="M62 46 L72 34 L82 42 L92 32 L102 40 V60 L62 62Z" fill="url(#${ice})"/>
<path d="M18 50 L18 36 L50 38 L50 50Z" fill="none"/>
<path d="M24 52 L28 38 L50 36 L66 38 L70 52 L66 66 L28 66Z" fill="url(#${fall})"/>
<path d="M30 40 L30 64 M36 38 L36 64 M43 36 L43 66 M50 36 L50 66 M57 37 L57 66 M64 40 L64 64" stroke="#fff" stroke-width="1" opacity=".7"/>
<path d="M26 52 C34 48 44 50 52 47 S64 46 70 50 V54 C62 52 54 54 46 54 S32 52 26 56Z" fill="#fff" opacity=".85"/>
<path d="M26 56 l1 5 l1 -4 l1.2 6 l1 -5 l1.2 4 M38 54 l1 6 l1.2 -5 l1 4 M50 54 l1 5 l1 -4 l1.2 6 M60 54 l1 5 l1 -4" stroke="#fff" stroke-width=".9" fill="none" opacity=".8" stroke-linecap="round"/>
<path d="M-2 66 C12 58 28 62 40 60 S62 58 78 62 L102 56 V74 H-2Z" fill="#9ed0f0" opacity=".85"/>
<path d="M-2 70 C8 66 14 66 22 68 M72 66 C84 62 94 62 102 64" stroke="#fff" stroke-width="1.2" fill="none" opacity=".8"/>
<rect y="40" width="100" height="40" fill="url(#${mist})"/>`;

  // ---- pool and steam
  const poolSvg = `<path d="M-2 68 C14 66 24 72 34 70 S60 68 74 72 C86 74 96 70 102 72 V170 H-2Z" fill="url(#${pool})"/>
<path d="M-2 76 C20 72 40 78 62 74 S90 74 102 76" stroke="#bfeaff" stroke-width=".9" fill="none" opacity=".6"/>
<path d="M8 90 q5 -2 10 0 t10 0 M60 88 q6 -2 12 0 t12 0 M14 100 q6 -2 12 0 M70 98 q5 -2 10 0 M40 106 q7 -2 14 0" stroke="#bfeaff" stroke-width=".8" fill="none" opacity=".55" stroke-linecap="round"/>
<ellipse cx="40" cy="91" rx="22" ry="3.4" fill="#0b4a96" opacity=".35"/>`;

  // ---- rocks flank the pool
  const rocks = `<path d="M-2 62 C6 60 14 66 20 74 C24 80 24 90 18 96 C12 100 6 112 -2 118Z" fill="url(#${rockg})"/>
<path d="M-2 62 C6 60 14 66 20 74 C22 77 23 80 23 83" stroke="#f2f8ff" stroke-width="1.6" fill="none" opacity=".9"/>
<path d="M0 64 C6 62 12 68 17 74 C13 72 8 70 0 70Z" fill="#fff" opacity=".9"/>
<path d="M104 60 C94 60 86 66 82 74 C78 80 80 90 86 94 C92 98 98 108 104 114Z" fill="url(#${rockg})"/>
<path d="M104 60 C94 60 86 66 82 74" stroke="#f2f8ff" stroke-width="1.6" fill="none" opacity=".9"/>
<path d="M20 78 l-1 6 l1.6 -4 M17 84 l-.6 5" stroke="#d4eefc" stroke-width="1" stroke-linecap="round" fill="none" opacity=".8"/>`;

  // ---- the monkey
  const mon = `<g transform="translate(40 91) scale(1.2) translate(-40 -91)">
<ellipse cx="40" cy="62" rx="22" ry="8" fill="#9ed8f4" opacity=".0"/>
<path d="M22 72 C22 63 29 61 40 61 C51 61 58 63 58 72 C60 80 60 90 57 98 L23 98 C20 90 20 80 22 72Z" fill="url(#${fur})"/>
<path d="M30 66 C34 63 46 63 50 66 C48 72 46 80 45 86 C40 89 36 89 35 86 C34 80 32 72 30 66Z" fill="#e8dcc6" opacity=".7"/>
<path d="${furTicks(23, 62, 57, 92, 22, 7, 2.8, 100)}" stroke="#5a5666" stroke-width=".45" fill="none" opacity=".5"/>
<path d="${furTicks(24, 64, 56, 88, 16, 19, 2.6, 80)}" stroke="#faf2e4" stroke-width=".5" fill="none" opacity=".75"/>
<path d="M22 72 C21 64 28 61 34 61" stroke="#fff" stroke-width="1.2" fill="none" opacity=".85" stroke-linecap="round"/>
<path d="M24.6 66 C20 72 20 84 25 94 L31 94 C28 86 28 76 31 68Z" fill="#a8977f"/>
<path d="M55.4 66 C60 72 60 84 55 94 L49 94 C52 86 52 76 49 68Z" fill="#9a8b78"/>
<path d="${furTicks(22, 70, 31, 92, 14, 3, 2.4, 100)}" stroke="#faf2e4" stroke-width=".45" fill="none" opacity=".6"/>
<ellipse cx="28" cy="94.4" rx="4.6" ry="2.4" fill="#d89a86"/><path d="M24.6 93 l-.4 -1.6 M27 92.4 l-.2 -1.8 M29.4 92.4 l.2 -1.8 M31.6 93 l.6 -1.4" stroke="#b97866" stroke-width=".8" stroke-linecap="round"/>
<ellipse cx="52" cy="94.4" rx="4.6" ry="2.4" fill="#d89a86"/><path d="M48.4 93 l-.6 -1.4 M50.6 92.4 l-.2 -1.8 M53 92.4 l.2 -1.8 M55.4 93 l.4 -1.6" stroke="#b97866" stroke-width=".8" stroke-linecap="round"/>
<path d="${ruff(40, 55, 13.4, 12.6, 15, 5, 0.17)}" fill="url(#${ruffg})"/>
<path d="${ruff(40, 54, 12, 11.4, 15, 9, 0.14, .2)}" fill="#f4ecdc" opacity=".55"/>
<ellipse cx="28.4" cy="54.4" rx="3.4" ry="3.8" fill="#d8655e"/><ellipse cx="28.8" cy="54.6" rx="2" ry="2.4" fill="#f0968a"/>
<ellipse cx="51.6" cy="54.4" rx="3.4" ry="3.8" fill="#d8655e"/><ellipse cx="51.2" cy="54.6" rx="2" ry="2.4" fill="#f0968a"/>
<path d="M31.6 54 C31.6 47.8 35.4 45.6 40 45.6 C44.6 45.6 48.4 47.8 48.4 54 C48.4 60.4 45.6 65 40 65 C34.4 65 31.6 60.4 31.6 54Z" fill="url(#${face})"/>
<path d="M32.4 51 C34 47.6 37 46.4 40 46.4 C43 46.4 46 47.6 47.6 51 C45 49.4 42.6 49.2 40 49.4 C37.4 49.2 35 49.4 32.4 51Z" fill="#a8454e" opacity=".6"/>
<path d="M33.6 59 C34 56.6 37 56 40 56 C43 56 46 56.6 46.4 59 C46.8 62.6 44 65 40 65 C36 65 33.2 62.6 33.6 59Z" fill="#f0b8a4"/>
<path d="M38.2 57.4 C39.2 56.8 40.8 56.8 41.8 57.4 C42 58.4 41 59 40 59 C39 59 38 58.4 38.2 57.4Z" fill="#c9645e"/>
<circle cx="39.3" cy="58" r=".35" fill="#5a2430"/><circle cx="40.7" cy="58" r=".35" fill="#5a2430"/>
<path d="M40 59 V60.8 M36.4 62.2 C38.2 63.4 41.8 63.4 43.6 62.2" stroke="#7a3038" stroke-width=".6" fill="none" stroke-linecap="round"/>
<path d="M33.4 51.6 C34.4 50.4 36 50.2 37.6 51 L37.8 52.4 L33.6 52.8Z" fill="#7a3a3e"/>
<path d="M42.4 51 C44 50.2 45.6 50.4 46.6 51.6 L46.4 52.8 L42.2 52.4Z" fill="#7a3a3e"/>
<ellipse cx="35.8" cy="54.2" rx="2" ry="1.7" fill="#fbeedb"/><ellipse cx="44.2" cy="54.2" rx="2" ry="1.7" fill="#fbeedb"/>
<circle cx="36" cy="54.2" r="1.35" fill="#6a3a1c"/><circle cx="44" cy="54.2" r="1.35" fill="#6a3a1c"/>
<circle cx="36" cy="54.2" r=".7" fill="#120a0a"/><circle cx="44" cy="54.2" r=".7" fill="#120a0a"/>
<circle cx="35.5" cy="53.6" r=".4" fill="#fff"/><circle cx="43.5" cy="53.6" r=".4" fill="#fff"/>
<path d="M33.6 52.8 C35 51.8 36.8 51.8 37.8 52.6 M42.2 52.6 C43.2 51.8 45 51.8 46.4 52.8" stroke="#3a1a22" stroke-width=".5" fill="none"/>
<path d="M30.2 52 C30.4 45 35 41.2 40 41.2 C45 41.2 49.6 45 49.8 52 C48.4 48.4 45.6 46.6 42 46.2 L40 47.6 L38 46.2 C34.4 46.6 31.6 48.4 30.2 52Z" fill="#8a7d70"/>
<path d="M31 47 l-1.6 -2.4 l3 1.2 M35 43.6 l-1 -2.6 l2.4 1.8 M40 42 l0 -2.8 l1.6 2.6 M45 43.6 l1.2 -2.6 l.6 2.8 M49 47 l1.8 -2.4 l-.4 3" fill="#8a7d70"/>
<path d="M32 49 C34 45.4 37 44 40 44" stroke="#f0e8d8" stroke-width=".7" fill="none" opacity=".7"/>
<path d="M30.4 60 C31 63 33 66 36 67.4 L34 69 L37.6 68.4 L36.6 70.6 L40 69 L43.4 70.6 L42.4 68.4 L46 69 L44 67.4 C47 66 49 63 49.6 60 C47 63.4 44 65.2 40 65.2 C36 65.2 33 63.4 30.4 60Z" fill="#e4d8c2"/>
<path d="${furTicks(29, 56, 36, 66, 8, 33, 2, 110)}" stroke="#faf2e4" stroke-width=".5" fill="none" opacity=".8"/>
<path d="${furTicks(44, 56, 51, 66, 8, 43, 2, 70)}" stroke="#faf2e4" stroke-width=".5" fill="none" opacity=".8"/>
<g fill="#fff" opacity=".95"><ellipse cx="34" cy="43" rx="1.8" ry="1"/><ellipse cx="46" cy="43.6" rx="1.4" ry=".8"/><ellipse cx="26" cy="66" rx="2.4" ry="1"/><ellipse cx="55" cy="68" rx="2" ry=".9"/></g>
</g>`;

  // water over the lower body: ripples, steam
  const waterOver = `<path d="M-2 89 C10 88 24 91 40 90 S68 87 80 89 S96 90 102 89 V106 H-2Z" fill="url(#${pool})" opacity=".9"/>
<path d="M-2 89 C10 88 24 91 40 90 S68 87 80 89 S96 90 102 89" stroke="#d4f4ff" stroke-width=".9" fill="none" opacity=".9"/>
<ellipse cx="40" cy="92" rx="21" ry="3.6" fill="none" stroke="#e4f8ff" stroke-width=".7" opacity=".7"/>
<ellipse cx="40" cy="95.4" rx="28" ry="4.6" fill="none" stroke="#bfeaff" stroke-width=".6" opacity=".5"/>
<ellipse cx="28" cy="94.8" rx="6" ry="1.5" fill="none" stroke="#fff" stroke-width=".5" opacity=".7"/><ellipse cx="52" cy="94.8" rx="6" ry="1.5" fill="none" stroke="#fff" stroke-width=".5" opacity=".7"/>
<g fill="none" stroke="#fff" stroke-linecap="round" opacity=".5"><path d="M20 86 C16 80 24 76 20 70 C17 66 22 62 20 58" stroke-width="1.8"/><path d="M62 84 C58 78 66 74 62 68 C60 64 64 60 62 56" stroke-width="1.8"/><path d="M12 82 C10 78 15 76 13 72" stroke-width="1.2"/><path d="M70 80 C68 76 73 74 71 70" stroke-width="1.2"/></g>`;

  // front wall: dark rock with frozen streaks and icicles
  const front = `<path d="M-2 108 C16 102 34 108 52 105 S86 102 102 106 V170 H-2Z" fill="url(#${wall})"/>
<path d="M-2 108 C16 102 34 108 52 105 S86 102 102 106" stroke="#e4f6ff" stroke-width="1.3" fill="none" opacity=".9"/>
<g stroke-linecap="round" fill="none" opacity=".7"><path d="M6 110 C5 124 7 138 5 156 M14 108 C16 124 13 140 15 158 M26 108 C25 120 27 136 25 150 M60 106 C62 120 59 138 61 156 M72 106 C71 122 73 136 72 152 M88 106 C90 120 87 134 89 148" stroke="#8a5a52" stroke-width="1.6"/><path d="M8 112 C7 124 9 136 7 150 M30 108 C29 120 31 134 29 146 M66 106 C67 118 65 130 66 144 M92 106 C93 118 91 130 92 142" stroke="#8fd0f4" stroke-width=".8"/></g>
<path d="M4 108 l-.6 6 l1.4 -5 M20 106 l.4 7 l1.2 -6 M40 108 l.2 6 M52 106 l-.4 7 l1.2 -6 M80 104 l.4 7 l1 -6" stroke="#f0faff" stroke-width="1.1" stroke-linecap="round" opacity=".9"/>
<path d="M-2 152 C26 146 60 154 102 148 V170 H-2Z" fill="#0a0f30" opacity=".5"/>
<g fill="#cfeaff" opacity=".85">${Array.from({ length: 8 }, (_, i) => { const x = rnd(i * 3.3) * 96 + 2, y = 112 + rnd(i * 5.7) * 50; return `<path d="M${x.toFixed(1)} ${y.toFixed(1)} l1.4 1 l-.4 1.6 l-1.6 -.6Z"/>`; }).join("")}</g>
<g fill="#fff">${Array.from({ length: 12 }, (_, i) => `<circle cx="${(rnd(i * 2.9) * 94 + 3).toFixed(1)}" cy="${(rnd(i * 4.7) * 80 + 4).toFixed(1)}" r="${(0.3 + rnd(i * 9.1) * 0.5).toFixed(2)}" opacity=".75"/>`).join("")}</g>`;

  return (`${defs}<g clip-path="url(#${clip})">${back}${poolSvg}${rocks}${mon}${waterOver}${front}</g>`).replace(/(\d)\.0(?!\d)/g, "$1").replace(/ 0\.(\d)/g, " .$1");
};
