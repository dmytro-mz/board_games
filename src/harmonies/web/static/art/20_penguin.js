// Card 20: Penguin — Adelie penguins on an ice floe: two standing, one sliding on its belly.
// 100 x 170 units; `K` is the kit (art/kit.js).
const rnd = (s) => { const a = Math.sin(s * 127.1 + 311.7) * 43758.5453; return a - Math.floor(a); };

export const art = (K) => {
  const u = K.uid;
  const sky = u("sk"), sea = u("se"), ice = u("ic"), wall = u("wa"), blk = u("bk"), wht = u("wh"), berg = u("bg"), glow = u("gl"), clip = u("cl"), shade = u("sh"), haze = u("hz");

  const defs = `<defs>
<linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc2ea"/><stop offset=".6" stop-color="#cfeaf8"/><stop offset="1" stop-color="#f1f9fd"/></linearGradient>
<linearGradient id="${sea}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2aa2dc"/><stop offset=".45" stop-color="#1676c4"/><stop offset="1" stop-color="#0a2f78"/></linearGradient>
<linearGradient id="${ice}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6eefb"/><stop offset=".5" stop-color="#bfd0ec"/><stop offset="1" stop-color="#8aa4d6"/></linearGradient>
<linearGradient id="${wall}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfeaf8"/><stop offset=".4" stop-color="#78c4ea"/><stop offset="1" stop-color="#1c6fb8" stop-opacity=".2"/></linearGradient>
<linearGradient id="${blk}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2f4560"/><stop offset=".3" stop-color="#18222f"/><stop offset="1" stop-color="#0a0e16"/></linearGradient>
<linearGradient id="${wht}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#bcd8ec"/><stop offset=".45" stop-color="#ffffff"/><stop offset="1" stop-color="#f4fbff"/></linearGradient>
<linearGradient id="${berg}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c3e2f4"/></linearGradient>
<radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbe6"/><stop offset=".4" stop-color="#fff6cc" stop-opacity=".55"/><stop offset="1" stop-color="#fff6cc" stop-opacity="0"/></radialGradient>
<linearGradient id="${shade}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a3a84" stop-opacity="0"/><stop offset="1" stop-color="#06205a" stop-opacity=".55"/></linearGradient>
<linearGradient id="${haze}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6f4fb" stop-opacity=".0"/><stop offset="1" stop-color="#e6f4fb" stop-opacity=".7"/></linearGradient>
<clipPath id="${clip}"><rect width="100" height="170"/></clipPath>
</defs>`;

  // a standing Adelie penguin in profile (faces right); feet at the origin of a 40-unit-high body
  const standing = (x, y, s, flip, seed) => `<g transform="translate(${x} ${y}) scale(${(flip ? -0.86 : 0.86) * s} ${s}) translate(0 -39)">
<ellipse cx="-3" cy="39.6" rx="16" ry="3.2" fill="#4a5fae" opacity=".55"/><ellipse cx="0" cy="39.4" rx="9" ry="1.8" fill="#2e3f8c" opacity=".45"/>
<path d="M-5.5 36 C-8.6 38 -11 40.4 -12.4 42 L-4 40Z" fill="#0f1520"/>
<path d="M-3.6 38.6 C-3.8 40.4 -1 41 3.4 40.8 C7.4 40.6 9.4 40 9 38.6Z" fill="#e7a99d"/>
<path d="M2.2 38.8 l.8 2.2 M5 38.8 l.8 2.2" stroke="#b97468" stroke-width=".4"/>
<path d="M3.5 0.6 C7 0.6 9.2 3 9.2 6 L9.8 7.2 C9.4 8.6 9.2 10 9.6 12 C11.2 16 11.6 21 10.8 26 C10.2 31 8.6 35 6.8 38.8 L-5.4 38.8 C-8 35 -9.2 30 -9.2 24 C-9.2 18 -7.2 12 -3.2 9.6 C-3.4 5 -1.2 0.6 3.5 0.6Z" fill="url(#${blk})"/>
<path d="M9.6 11.2 C11.2 16 11.6 21 10.8 26 C10.2 31 8.6 35 6.8 38.8 L-1.4 38.8 C-2.6 33 -3 27 -2.2 21 C-1.2 16 3 12.6 9.6 11.2Z" fill="url(#${wht})"/>
<path d="M9.8 11.6 C11.2 16 11.6 21 10.8 26 C10.2 31 8.6 35 6.8 38.6" stroke="#4f86cc" stroke-width=".9" fill="none" opacity=".95"/>
<path d="M9.4 11.4 C5 12.4 1.2 14.6 -0.4 18.2 C4 14.8 7 13.6 9.8 12.8Z" fill="#c9deec" opacity=".7"/>
<path d="M-4 9.4 C-7.4 12 -9 18 -9 24 C-9 30 -8 35 -5.4 38.8" stroke="#8fc7ee" stroke-width=".9" fill="none" opacity=".8"/>
<path d="M2.2 0.8 C5 0.2 8 1.4 9 4.2" stroke="#7aa6d0" stroke-width=".6" fill="none" opacity=".7"/>
<path d="M0.8 12.8 C-1.4 15 -3.4 20.4 -5.4 27 C-6.2 29.4 -5.4 30.6 -4.2 30 C-1.2 27.8 1.8 22 2.8 16.6 C3.2 14.4 2.4 13 0.8 12.8Z" fill="#101823"/>
<path d="M1 13 C-1.2 15.2 -3.2 20.6 -5.6 27.2 C-6.2 29.2 -5.6 30 -4.8 29.8" stroke="#f1f8fd" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".9"/>
<path d="M2 13.4 C1.8 17 1 21 -0.8 25" stroke="#3b5878" stroke-width=".6" fill="none" opacity=".8"/>
<path d="M9.4 4.6 C11.2 4.4 12.8 5.2 13.8 6.8 C12.6 8 10.8 8.2 9.6 7.8Z" fill="#241c1a"/>
<path d="M9.6 5 C11 4.8 12.2 5.2 13 6" stroke="#8a6a62" stroke-width=".4" fill="none"/>
<circle cx="6" cy="4.4" r="1.45" fill="#f8fbfd"/><circle cx="6.3" cy="4.5" r=".78" fill="#05080d"/><circle cx="6.1" cy="4.1" r=".25" fill="#fff"/>
<path d="M${(-8 + rnd(seed) * 2).toFixed(1)} 14 l.5 3 M-7 20 l.4 3.4 M-6.4 26 l.3 3.2" stroke="#4a6a8c" stroke-width=".4" opacity=".6"/>
</g>`;

  // a penguin tobogganing on its belly towards the right
  const slider = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
<ellipse cx="-4" cy="7.4" rx="23" ry="3" fill="#4a5fae" opacity=".55"/>
<path d="M-22 5 C-26 3.4 -30 2.4 -34 3 C-30 4.6 -27 6.4 -24 8Z" fill="#fff" opacity=".85"/>
<path d="M-27 -1 l-3 -2.4 M-25 -3 l-1.6 -3 M-31 3 l-4 -.6 M-29 6.4 l-3 1.4" stroke="#fff" stroke-width="1" stroke-linecap="round"/>
<path d="M-17 1 C-20 0 -22 -1.6 -23.6 -3.4 L-23 2.6 C-21 5 -19 5.6 -16 5Z" fill="#0f1520"/>
<path d="M-18 4.2 C-20.6 4.4 -23 6.6 -24.4 8.6 C-21 8.6 -18.4 7.6 -16.4 6Z" fill="#e7a99d"/>
<path d="M17.4 -2.6 C16 -6.6 12 -7.4 8.6 -6 C2 -8 -8 -8 -14 -4.2 C-17 -2.4 -18.4 1 -18 4.6 C-14 6.6 -4 7.4 6 7 C12 6.8 18 4.6 19.4 0.8Z" fill="url(#${blk})"/>
<path d="M9 -6.2 C12 -7.4 16 -6.6 17.4 -2.6" stroke="#9cc4e6" stroke-width=".6" fill="none" opacity=".8"/>
<path d="M-17.6 3.4 C-10 6 2 6.6 12 6 C16 5.6 18.4 4.2 19.4 1 C17 4.4 12 5 6 4.8 C-4 4.8 -12 3.6 -17.6 1.4Z" fill="url(#${wht})"/>
<path d="M-16.4 4.6 C-8 7 4 7.4 13 6.4 L12 7.6 C0 8.4 -12 7.6 -17 5.6Z" fill="#fff"/>
<path d="M-12 -3.8 C-4 -2.2 4 -2.4 9 -4.4" stroke="#43628a" stroke-width=".6" fill="none" opacity=".6"/>
<path d="M4 1 C-1 5 -8 9.6 -15 11.4 C-17 11.8 -17.4 10.6 -15.6 9.4 C-9 6 -3 1.4 0 -2.4Z" fill="#101823"/>
<path d="M3 1.4 C-2 5.4 -8 9.6 -15.4 11.4" stroke="#f1f8fd" stroke-width=".8" fill="none" stroke-linecap="round" opacity=".9"/>
<path d="M17 -1.4 C18 -2 20.4 -1.4 22.6 0.4 C21 1.6 18.6 2.2 17.2 1.8Z" fill="#241c1a"/>
<circle cx="14.4" cy="-2.6" r="1.5" fill="#f8fbfd"/><circle cx="14.8" cy="-2.5" r=".78" fill="#05080d"/>
</g>`;

  // distant bergs: faceted, lit from the upper right
  const bergs = `<g>
<path d="M-4 46 L2 34 L9 38 L16 24 L24 30 L28 20 L40 40 L44 46Z" fill="url(#${berg})"/>
<path d="M28 20 L40 40 L44 46 L32 46 L30 34Z" fill="#a9d6f0"/>
<path d="M16 24 L24 30 L26 46 L18 46 L19 34Z" fill="#cde9f7"/>
<path d="M2 34 L9 38 L10 46 L-2 46Z" fill="#b7dcf2"/>
<path d="M36 46 L44 36 L50 40 L60 28 L68 34 L76 22 L86 38 L96 34 L104 46Z" fill="url(#${berg})"/>
<path d="M76 22 L86 38 L96 34 L104 46 L82 46 L80 34Z" fill="#a9d6f0"/>
<path d="M60 28 L68 34 L70 46 L62 46 L63 38Z" fill="#cde9f7"/>
<path d="M44 36 L50 40 L52 46 L38 46Z" fill="#b7dcf2"/>
<path d="M-4 46 H104 V50 H-4Z" fill="#a7d5ee"/>
</g>`;

  // water texture: bright streaks
  let waves = "";
  for (let i = 0; i < 16; i++) {
    const x = rnd(i * 2.3) * 96, y = 50 + rnd(i * 4.1) * 50, l = 6 + rnd(i * 7.3) * 12;
    waves += `M${x.toFixed(1)} ${y.toFixed(1)}q${(l / 2).toFixed(1)} -1.6 ${l.toFixed(1)} 0`;
  }

  const water = `<rect y="46" width="100" height="124" fill="url(#${sea})"/>
<path d="${waves}" stroke="#bfe9ff" stroke-width=".8" fill="none" opacity=".5" stroke-linecap="round"/>
<path d="M0 54 C20 52 40 56 62 53 S90 54 100 55 V60 C80 62 60 59 40 61 S10 60 0 61Z" fill="#46b6ea" opacity=".6"/>`;

  // second, farther floe with a pale rim
  const farFloe = `<path d="M34 60 C46 57 66 57 84 58 C90 60 94 61 98 62 C84 66 62 66 44 65 C38 64 34 62 34 60Z" fill="url(#${ice})"/>
<path d="M36 64 C50 66 70 66 96 63 V66 C70 69 50 68 36 66Z" fill="#7ac4ec"/>
<path d="M62 54 C66 50 70 49 74 53" stroke="#7a94b0" stroke-width=".9" fill="none" opacity="0"/>`;

  // main floe: bright top, blue ice wall, a few stepped chips
  const floe = `<path d="M-2 108 C20 107 40 106 62 102 C72 100 80 94 86 84 L86 92 C80 102 70 108 58 111 C40 114 18 114 -2 116Z" fill="url(#${wall})"/>
<path d="M-2 66 C14 57 36 56 58 61 C72 64 84 70 91 78 L89 84 C80 74 70 68 58 66 C36 61 14 62 -2 71Z" fill="#0a3f8c" opacity=".85"/>
<path d="M-2 70 C14 62 36 61 58 66 C70 69 82 74 88 80 C82 88 74 94 64 98 C48 103 28 103 -2 105Z" fill="url(#${ice})"/>
<path d="M-2 72 C14 64 36 63 58 68" stroke="#fff" stroke-width="1.6" fill="none"/><path d="M0 84 C14 78 30 78 44 82 C54 85 62 89 70 90 C60 94 46 92 34 90 C22 88 10 88 0 92Z" fill="#fff" opacity=".6"/>
<path d="M6 96 C20 92 34 90 48 92 C40 96 22 98 6 99Z" fill="#cfe6f4" opacity=".7"/>
<path d="M50 74 C60 74 72 78 80 82 C72 82 62 80 52 77Z" fill="#f0f5ff" opacity=".55"/>
<path d="M-2 82 C6 80 14 78 20 76 M30 100 C40 99 52 98 60 96" stroke="#a6cfe8" stroke-width=".9" fill="none" opacity=".8"/>
<path d="M62 98 C70 96 78 90 84 84" stroke="#fff" stroke-width="1.6" fill="none" opacity=".9"/>
<path d="M22 107 l2 3 h3 l2 2 M44 105 l-1 4 h-3 M8 108 l2 4" stroke="#fff" stroke-width="1" fill="none" opacity=".5"/>
<path d="M-2 112 C12 110 28 112 44 109 S74 106 88 98 V170 H-2Z" fill="url(#${shade})"/>`;

  // slide groove
  const groove = `<path d="M82 74 C74 76 66 80 56 84 C48 88 40 92 28 96" stroke="#bcdcee" stroke-width="3.2" fill="none" opacity=".45" stroke-linecap="round"/>`;

  const sun = `<circle cx="66" cy="22" r="26" fill="url(#${glow})"/>`;
  const cloud = `<g fill="#fff" opacity=".8"><ellipse cx="22" cy="14" rx="20" ry="2.4"/><ellipse cx="58" cy="30" rx="14" ry="1.8"/><ellipse cx="80" cy="12" rx="16" ry="2"/></g>`;

  const fg = `<path d="M-2 130 C20 124 40 132 62 126 S90 124 102 128 V170 H-2Z" fill="#0b3a8a" opacity=".55"/>
<path d="M-2 148 C24 142 50 150 74 144 S94 144 102 146 V170 H-2Z" fill="#082a70" opacity=".6"/>
<path d="M4 128 q8 -2 14 0 M44 136 q9 -2 16 0 M70 128 q6 -1.6 12 0" stroke="#3d9ae0" stroke-width=".8" fill="none" opacity=".6"/>
<g fill="#fff" opacity=".9">${Array.from({ length: 12 }, (_, i) => `<circle cx="${(rnd(i * 3.3) * 80 + 4).toFixed(1)}" cy="${(rnd(i * 6.1) * 38 + 12).toFixed(1)}" r="${(0.3 + rnd(i * 2.7) * 0.5).toFixed(2)}" opacity=".7"/>`).join("")}</g>`;

  return `${defs}<g clip-path="url(#${clip})"><rect width="100" height="170" fill="url(#${sky})"/>${sun}${cloud}${bergs}<rect y="40" width="100" height="10" fill="url(#${haze})"/>${water}${farFloe}${floe}${groove}${standing(61, 89, 1.12, true, 3)}${standing(15, 99, 1.22, false, 7)}${slider(44, 101, 0.82)}${fg}</g>`;
};
