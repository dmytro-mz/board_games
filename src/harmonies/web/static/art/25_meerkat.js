// Card 25: Meerkat
// A sentinel on its hind legs in dry golden grass, a second one behind it, rust-coloured ridges and a hazy sky.
export const art = (K) => {
  const u = K.uid;
  const sk = u("ms"), mt1 = u("mm1"), mt2 = u("mm2"), fur = u("mf"), furD = u("mfd"), gr = u("mg"), gd = u("mgd"), clip = u("mc"), hz = u("mh"), sun = u("msn"), ground = u("mgr"), face = u("mfc");
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // a bunch of grass blades as one path
  const blades = (n, y0, ySpread, hMin, hMax, lean, x0 = -4, x1 = 104, w = 0.5) => {
    let d = "";
    for (let i = 0; i < n; i++) {
      const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * ySpread, h = hMin + rnd() * (hMax - hMin), l = (rnd() - 0.5) * lean;
      d += `M${(x - w).toFixed(1)} ${y.toFixed(1)} Q${(x + l * 0.2 - w * 0.5).toFixed(1)} ${(y - h * 0.6).toFixed(1)} ${(x + l).toFixed(1)} ${(y - h).toFixed(1)} Q${(x + l * 0.2 + w * 0.5).toFixed(1)} ${(y - h * 0.55).toFixed(1)} ${(x + w).toFixed(1)} ${y.toFixed(1)} Z `;
    }
    return d;
  };
  const heads = (n, y0, ySpread, hMin, hMax, c) => {
    let s = "";
    for (let i = 0; i < n; i++) {
      const x = -2 + rnd() * 104, y = y0 + rnd() * ySpread, h = hMin + rnd() * (hMax - hMin), l = (rnd() - 0.5) * 5;
      s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} Q${(x + l * 0.3).toFixed(1)} ${(y - h * 0.55).toFixed(1)} ${(x + l).toFixed(1)} ${(y - h).toFixed(1)}" fill="none" stroke="${c}" stroke-width=".9" stroke-linecap="round"/>`
        + `<path d="M${(x + l).toFixed(1)} ${(y - h).toFixed(1)} c-1.3 -1.6 -1.1 -4 0 -5.6 c1.3 1.6 1.3 4 0 5.6 Z M${(x + l).toFixed(1)} ${(y - h + 1).toFixed(1)} c1.8 -1.2 3 -3 3 -5 c-1.8 1 -3 2.8 -3 5 Z" fill="${c}"/>`;
    }
    return s;
  };
  // one meerkat, feet at (40,95) of its own box, facing right
  const meerkat = (t, flip = false, calm = false) => `
<g transform="${t}">
  <path d="M36 89 C28 91 22 94.4 13 95.6 C13.4 97.2 15.4 97.8 17 97.6 C24 98 31 95.8 37 93.6 Z" fill="#c4975f"/>
  <path d="M13 95.6 C13.4 97.2 15.4 97.8 17 97.6 L19 96.8 C17.6 96.6 15 96.4 13 95.6 Z" fill="#3a2a20"/>
  <path d="M30 91.4 Q34 90 36 89.6" fill="none" stroke="#6c4a2c" stroke-width=".7"/>
  <!-- far arm -->
  <path d="M42 55 C44 58 46 62 47.4 66 L45.8 67 C44 63 42 60 40.6 57.6 Z" fill="#a5784a"/>
  <!-- far leg -->
  <path d="M42 90 C43 93 44 95 46 95.4 L54 95.6 C55.4 95.8 55.4 97.4 53.6 97.6 L43 97.6 C41 97.4 40 95 39.4 92 Z" fill="#a5784a"/>
  <!-- torso -->
  <path d="M35.6 47 C33.4 54 32 62 32.2 72 C31.6 80 32.6 87 36 92 L46.4 92 C48.4 88 47.6 82 46.6 76 C46 68 45 58 43.2 49 Z" fill="url(#${fur})"/>
  <g clip-path="url(#${clip})">
    <path d="M30 56 Q36 59 44 56.4 M30 61 Q36 64.4 45 61.2 M30 66.4 Q36 70 46 66.8 M30 72 Q36 75.6 47 72.4 M30 78 Q36 81.4 48 78.2 M30 84 Q36 87 48 84" fill="none" stroke="#6b4a2c" stroke-width="2.1" stroke-linecap="round" opacity=".78"/>
    <path d="M42.4 52 C44.4 58 46 68 45.4 80 L52 80 L52 50 Z" fill="#f1dcb2"/>
    <path d="M44 66 C47 69 48 76 46 82 C44 80 43 74 43.6 68 Z" fill="#5d4a44" opacity=".9"/>
    <path d="M45.4 67 C46.8 70 47 75 45.8 79" fill="none" stroke="#8a7468" stroke-width=".6"/>
    <path d="M30 60 C33 58 35 66 35 76 L30 90 Z" fill="#fff0c0" opacity=".28"/>
  </g>
  <path d="M35.6 47 C33.4 54 32 62 32.2 72 C31.6 80 32.6 87 36 92" fill="none" stroke="#ffe6a0" stroke-width=".9" opacity=".9"/>
  <!-- haunch and leg -->
  <path d="M33 82 C33 90 36 94 41.4 94 C46 94 48 90 47.2 85 C46.6 81 44 79 40.6 79.6 C36 79.6 33 80 33 82 Z" fill="#c4975f"/>
  <path d="M34.4 83.4 C37 81 41 81 44 83" fill="none" stroke="#e6c17f" stroke-width=".8" opacity=".8"/>
  <path d="M41 92 C42 94 42.4 95.4 43 96 L53.6 96.4 C55.6 96.4 55.4 98.4 53.4 98.4 L42.4 98.4 C40 98.2 38.6 96 38.4 93.6 Z" fill="#b88650"/>
  <path d="M53.4 98.2 L55.8 98.6 M52.6 98.4 L54.6 99.4 M51.6 98.4 L52.8 99.6" stroke="#2f2218" stroke-width=".8" stroke-linecap="round"/>
  <!-- near arm folded on the chest -->
  <path d="M40 53.6 C42.8 56 45.4 61 46.6 66.4 C46.8 68.4 45 69.4 43.6 68.4 C42 64.6 39.6 60.6 38 58 C37.6 55.6 38.6 54 40 53.6 Z" fill="#c9a06a"/>
  <path d="M44.4 67.6 L45.8 70.4 M45.6 67.2 L47.6 69.6 M43.4 68.2 L43.8 71" stroke="#2f2218" stroke-width=".8" stroke-linecap="round"/>
  <path d="M40.4 54.4 C43 57 45 61 46 65" fill="none" stroke="#f3dca4" stroke-width=".6" opacity=".8"/>
  <!-- neck and head -->
  <path d="M36 47 C36.4 44 38.6 42.6 41.4 43 C44.4 43.4 45.8 46 45.4 49.4 C44.6 52.6 40 53 37.4 51 Z" fill="#e7cd9a"/>
  <path d="M34.6 43.4 C34 38.6 38 35.6 42.4 36.6 C45.6 37.4 48 40.6 50.6 45 L52.4 46.6 C53 47.6 52.2 48.8 50.8 48.8 L47.8 49 C45.2 51.4 40.4 51.6 38 49.4 C35.8 47.6 34.8 45.6 34.6 43.4 Z" fill="url(#${face})"/>
  <path d="M34.6 43.4 C34 38.6 38 35.6 42.4 36.6 C44 37 45.4 38 46.6 39.4 C43 38.8 39.6 40 37.4 42.8 C36.4 44 35.4 44.2 34.6 43.4 Z" fill="#a98558"/>
  <path d="M43.6 41.4 C46.2 39.8 49.4 41.4 49.2 44.2 C48.6 46.4 45.6 47 43.8 45.4 C42.6 44.4 42.6 42.4 43.6 41.4 Z" fill="#2a1d16"/>
  <ellipse cx="46" cy="43.4" rx="1.5" ry="1.6" fill="#0d0907"/>
  <circle cx="46.5" cy="42.8" r=".5" fill="#fff"/>
  <ellipse cx="38.6" cy="42" rx="1.8" ry="2.6" fill="#3a2a20" transform="rotate(-12 38.6 42)"/>
  <path d="M50.4 44.6 C51.6 44.8 52.6 45.8 52.2 47 C51.4 47.8 50 47.6 49.6 46.6 Z" fill="#17110e"/>
  <path d="M50.4 48.4 C48.6 49 46.8 49 45.4 48.4" fill="none" stroke="#6a4a3a" stroke-width=".5"/>
  <path d="M47.6 46.4 L52.6 45.6 M47.6 47.2 L52.8 47.4" stroke="#fff1cc" stroke-width=".3" opacity=".8"/>
  <path d="M38.4 48.4 C40.6 50.6 44.4 50.6 47 49" fill="none" stroke="#fff3cf" stroke-width=".7" opacity=".7"/>
</g>`;
  return `
<defs>
  <linearGradient id="${sk}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e2a6"/><stop offset=".45" stop-color="#fbeec6"/><stop offset=".72" stop-color="#f6d79a"/><stop offset="1" stop-color="#e4aa52"/></linearGradient>
  <radialGradient id="${sun}" cx=".2" cy=".05" r=".8"><stop offset="0" stop-color="#fffbe0" stop-opacity=".95"/><stop offset="1" stop-color="#fffbe0" stop-opacity="0"/></radialGradient>
  <linearGradient id="${mt1}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cf8a58"/><stop offset="1" stop-color="#e9b479"/></linearGradient>
  <linearGradient id="${mt2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9613a"/><stop offset="1" stop-color="#dc9a58"/></linearGradient>
  <linearGradient id="${hz}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe9b8" stop-opacity="0"/><stop offset="1" stop-color="#fbe9b8" stop-opacity=".75"/></linearGradient>
  <linearGradient id="${fur}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a97b4a"/><stop offset=".5" stop-color="#d1a96f"/><stop offset="1" stop-color="#e9cf9c"/></linearGradient>
  <linearGradient id="${face}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9b983"/><stop offset="1" stop-color="#f5e3b9"/></linearGradient>
  <linearGradient id="${ground}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2a83c"/><stop offset=".5" stop-color="#c58a2a"/><stop offset="1" stop-color="#5a3a1e"/></linearGradient>
  <linearGradient id="${gr}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1cb62"/><stop offset="1" stop-color="#c88a24"/></linearGradient>
  <linearGradient id="${gd}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d79a2e"/><stop offset="1" stop-color="#7a4c1c"/></linearGradient>
  <clipPath id="${clip}"><path d="M35.6 47 C33.4 54 32 62 32.2 72 C31.6 80 32.6 87 36 92 L46.4 92 C48.4 88 47.6 82 46.6 76 C46 68 45 58 43.2 49 Z"/></clipPath>
</defs>
<rect width="100" height="170" fill="url(#${sk})"/>
<rect width="100" height="100" fill="url(#${sun})"/>
<!-- clouds -->
<g fill="#fffaf0" opacity=".85">
  <path d="M6 24 C4 18 12 15 17 18 C19 12 30 12 32 18 C38 16 42 22 38 26 C30 28 12 28 6 24 Z"/>
  <path d="M46 14 C46 10 52 9 55 11 C57 7 65 8 66 12 C71 12 72 17 68 18 C62 19.6 50 19.6 46 14 Z" opacity=".8"/>
  <path d="M50 36 C52 32 60 32 62 35 C66 34 70 37 67 40 C62 41 53 41 50 36 Z" opacity=".7"/>
</g>
<path d="M8 22 C14 20 24 21 30 23" fill="none" stroke="#fff" stroke-width="1.2" opacity=".6"/>
<!-- far ridges -->
<path d="M0 62 L10 55 L22 52 L36 57 L48 51 L60 54 L74 49 L88 54 L100 52 V100 H0 Z" fill="url(#${mt1})"/>
<path d="M2 60 L12 56 M16 58 L24 53 M30 62 L38 58 M46 56 L52 52 M62 58 L72 51 M80 56 L88 55" stroke="#fff0c8" stroke-width=".9" opacity=".5"/>
<path d="M0 66 L8 62 L20 58 L32 64 L44 60 L58 57 L70 62 L82 56 L100 60 V100 H0 Z" fill="url(#${mt2})"/>
<path d="M6 66 L14 61 M28 66 L36 62 M50 62 L58 59 M66 63 L74 60 M86 62 L94 59" stroke="#f4cb90" stroke-width="1" opacity=".5"/>
<rect y="46" width="100" height="40" fill="url(#${hz})"/>
<!-- the savannah -->
<path d="M0 70 C20 66 40 68 60 66 C80 64 90 66 100 65 V170 H0 Z" fill="url(#${ground})"/>
<path d="${blades(90, 72, 12, 6, 13, 5)}" fill="#f2cf6a" opacity=".75"/>
<path d="M0 86 C18 80 34 84 52 80 C72 76 88 80 100 77 V120 H0 Z" fill="#f0c556" opacity=".35"/>
<!-- second meerkat, further back -->
<g opacity=".95">${meerkat("translate(66 83) scale(-.8 .8) translate(-40 -95)", true)}</g>
<path d="${blades(80, 86, 10, 8, 15, 5)}" fill="#e9b94a" opacity=".95"/>
<!-- sandy mound -->
<path d="M6 100 C14 94 32 91 52 93 C66 94 74 97 80 101 L80 110 L0 110 Z" fill="#a8723a"/>
<path d="M10 99 C20 94.6 36 93.4 52 94.4 C64 95.4 70 97 76 100" fill="none" stroke="#f0cf86" stroke-width=".9" opacity=".7"/>
<path d="M24 98 L30 99 M44 98 L51 97.6 M58 99 L64 100" stroke="#6b4420" stroke-width=".8" opacity=".6"/>
<ellipse cx="42" cy="98.4" rx="19" ry="2.6" fill="#40260f" opacity=".45"/>
${meerkat("translate(37 100) scale(1.12) translate(-40 -95)", false)}
<!-- foreground grass -->
<path d="${blades(110, 112, 22, 10, 20, 8, -4, 104, .8)}" fill="url(#${gd})"/>
${heads(7, 108, 8, 16, 24, "#e7b542")}
<path d="${blades(36, 104, 10, 12, 24, 8, -4, 104, .7)}" fill="#f3cf68" opacity=".95"/>
<path d="${blades(16, 150, 20, 26, 46, 10, -2, 22, 1.5)}" fill="#5c3614" opacity=".9"/>
<path d="${blades(14, 150, 20, 24, 40, 10, 54, 82, 1.4)}" fill="#6a4018" opacity=".85"/>
`;
};
