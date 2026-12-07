// Card 22: Fennec Fox — a sand-coloured fennec with enormous ears at golden hour in a sandstone canyon, den behind it.
// 100 x 170 units; `K` is the kit (art/kit.js).
const rnd = (s) => { const a = Math.sin(s * 127.1 + 311.7) * 43758.5453; return a - Math.floor(a); };

export const art = (K) => {
  const u = K.uid;
  const sky = u("sk"), glow = u("gl"), mesa = u("ms"), rockg = u("rg"), gnd = u("gd"), coat = u("ct"), earG = u("ea"), clip = u("cl"), mclip = u("mc"), cave = u("cv"), hz = u("hz"), tailg = u("tg");

  const defs = `<defs>
<linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc45a"/><stop offset=".5" stop-color="#ffdc94"/><stop offset="1" stop-color="#ffefc8"/></linearGradient>
<radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbe0"/><stop offset=".3" stop-color="#fff0b0" stop-opacity=".7"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient>
<linearGradient id="${mesa}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f8b25a"/><stop offset="1" stop-color="#e68a3c"/></linearGradient>
<linearGradient id="${rockg}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f0924a"/><stop offset=".5" stop-color="#c8582a"/><stop offset="1" stop-color="#7c2e22"/></linearGradient>
<linearGradient id="${gnd}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e48b3e"/><stop offset=".35" stop-color="#b85a2a"/><stop offset="1" stop-color="#4a2a30"/></linearGradient>
<linearGradient id="${coat}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0cf96"/><stop offset=".55" stop-color="#e2b274"/><stop offset="1" stop-color="#f6e6c4"/></linearGradient>
<linearGradient id="${earG}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#f6dca8"/><stop offset="1" stop-color="#d89c5c"/></linearGradient>
<linearGradient id="${tailg}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8c288"/><stop offset=".7" stop-color="#d2a066"/><stop offset="1" stop-color="#3a2824"/></linearGradient>
<radialGradient id="${cave}" cx=".5" cy=".6" r=".6"><stop offset="0" stop-color="#1c1018"/><stop offset="1" stop-color="#3a1c20"/></radialGradient>
<linearGradient id="${hz}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe0a0" stop-opacity="0"/><stop offset="1" stop-color="#ffe0a0" stop-opacity=".55"/></linearGradient>
<clipPath id="${clip}"><rect width="100" height="170"/></clipPath>
<clipPath id="${mclip}"><path d="M40 82 L40 58 L46 46 L56 40 L64 30 L74 34 L82 44 L88 56 L90 82Z"/></clipPath>
</defs>`;

  // slanted sandstone strata
  let strata = "";
  for (let i = 0; i < 12; i++) { const y = 26 + i * 6.4; strata += `M30 ${y + 20} L100 ${y - 6}`; }

  const back = `<rect width="100" height="170" fill="url(#${sky})"/>
<circle cx="24" cy="26" r="30" fill="url(#${glow})"/>
<g fill="#fff6dc" opacity=".8"><ellipse cx="14" cy="42" rx="14" ry="1.8"/><ellipse cx="56" cy="22" rx="10" ry="1.4"/></g>
<path d="M-2 66 C10 56 22 52 34 48 C44 44 52 42 60 40 L60 84 H-2Z" fill="url(#${mesa})"/>
<path d="M-2 76 C12 66 28 60 44 54 M-2 84 C14 74 30 68 48 62 M-2 68 C10 60 20 56 32 51 M4 62 C14 56 24 52 34 48" stroke="#d27a30" stroke-width=".9" fill="none" opacity=".7"/>
<path d="M-2 60 C12 52 28 48 40 44" stroke="#fff0c0" stroke-width="1.3" fill="none" opacity=".8"/>
<path d="M40 82 L40 58 L46 46 L56 40 L64 30 L74 34 L82 44 L88 56 L90 82Z" fill="url(#${rockg})"/>
<g clip-path="url(#${mclip})"><path d="${strata}" stroke="#ffbe6a" stroke-width="1.3" opacity=".55" fill="none"/><path d="${strata}" stroke="#6a2a20" stroke-width=".6" opacity=".5" fill="none" transform="translate(0 1.8)"/>
<path d="M64 30 L74 34 L82 44 L88 56 L90 82 L76 82 L74 52 L68 40Z" fill="#6a2a2a" opacity=".5"/>
<path d="M46 46 L56 40 L64 30 L60 50 L54 58 L46 62Z" fill="#ffc070" opacity=".5"/></g>
<path d="M64 30 L74 34" stroke="#ffe6a0" stroke-width="1.2" opacity=".9"/>
<path d="M50 80 C50 68 54 62 62 62 C70 62 74 68 74 80Z" fill="url(#${cave})"/>
<path d="M50 80 C50 68 54 62 62 62 C70 62 74 68 74 80" stroke="#ffc878" stroke-width="1.2" fill="none" opacity=".8"/>
<path d="M54 80 C54 72 57 68 62 68" stroke="#6a3a38" stroke-width="1.2" fill="none" opacity=".6"/>
<path d="M30 58 L36 54 L40 58 L40 66 L30 66Z" fill="#d46a2c" opacity=".0"/>
<rect y="40" width="100" height="44" fill="url(#${hz})"/>`;

  // ground with rocks and dry grass
  let tufts = "";
  for (let i = 0; i < 12; i++) { const x = 2 + rnd(i * 3.1) * 92, y = 98 + rnd(i * 5.3) * 22; tufts += `M${x.toFixed(1)} ${y.toFixed(1)}l-1.4 -5 M${x.toFixed(1)} ${y.toFixed(1)}l.4 -6.4 M${x.toFixed(1)} ${y.toFixed(1)}l2 -4.6`; }
  const ground = `<path d="M-2 86 C14 82 30 86 48 83 S80 82 102 85 V170 H-2Z" fill="url(#${gnd})"/>
<path d="M-2 92 C16 90 34 94 54 92 S86 90 102 92" stroke="#ffc070" stroke-width=".9" fill="none" opacity=".6"/>
<path d="M0 100 C20 98 40 102 70 99 S92 100 100 101" stroke="#5a2a2a" stroke-width=".8" fill="none" opacity=".4"/>
<ellipse cx="42" cy="97" rx="28" ry="3.2" fill="#4a2024" opacity=".4"/>
<path d="${tufts}" stroke="#e8b04a" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".85"/>
<path d="M70 94 C74 90 82 90 86 94 C86 97 70 97 70 94Z" fill="#8a4a38"/><path d="M71 92.4 C74 90.6 80 90.6 84 92.4" stroke="#ffc078" stroke-width=".7" fill="none"/>
<path d="M6 94 C8 91 14 91 16 94Z" fill="#8a4a38"/>`;

  // the fennec: faces left, head lifted, ears huge
  const furDash = (x0, y0, x1, y1, n, seed) => { let d = ""; for (let i = 0; i < n; i++) { const x = x0 + rnd(seed + i * 1.9) * (x1 - x0), y = y0 + rnd(seed + i * 3.1) * (y1 - y0); d += `M${x.toFixed(1)} ${y.toFixed(1)}q1 1.2 .6 2.6`; } return d; };

  const FL = "M27 78 C28.6 84 28.6 90 28 94 L26.4 96.4 L32 96.4 C31.4 94 31.4 90 32 84 L32.6 77Z";
  const HL = "M55 74 C61 73 65 77 64 83 C63.4 86 64 90 64.2 93.4 L66 96.4 L59.6 96.4 C59.8 94.6 59.6 92.4 58.6 90.6 C56.6 88 53.6 84 53.4 79Z";
  const fox = `<g transform="translate(44 96) scale(1.12) translate(-44 -96)">
<path d="${FL}" fill="#c89a62" transform="translate(7 -.4)"/>
<g transform="translate(-4 0)"><path d="${HL}" fill="#c89a62" transform="translate(-7 .3)"/>
<path d="M63 73 C70 73.4 76 79 77.6 87 C78.4 91 76.4 94.4 73 94 C71.6 92 71 88 69.4 85 C67.4 81 65 78 62.4 77Z" fill="url(#${tailg})"/>
<path d="M72.6 87.4 C74.6 88.4 77 88 78 87 C78.4 91 76.4 94.4 73 94 C72.6 91.8 72.8 89.6 72.6 87.4Z" fill="#2a1c1a"/>
<path d="${furDash(64, 74, 77, 90, 14, 4)}" stroke="#b07840" stroke-width=".4" fill="none" opacity=".6"/></g>
<path d="M25.4 66 C27 69 31 70.4 38 70.8 C44 71 50 70 56 71 C60 72 61.6 76 60.2 80.4 C58 83.4 53 83.6 49 83.2 C44 83.8 40 84.8 34 84.2 C30 83.6 27 81 25.4 77 C24 73 24.4 69 25.4 66Z" fill="url(#${coat})"/>
<path d="M27 70 C34 71.6 42 71 48 70.8 C54 70.6 58 71.4 60 73" stroke="#fff5da" stroke-width="1" fill="none" opacity=".8"/>
<path d="M30 78 C34 82 40 83.4 48 83 C54 83 58 82 62 80" stroke="#c89460" stroke-width=".7" fill="none" opacity=".5"/>
<path d="${furDash(28, 70, 58, 82, 30, 11)}" stroke="#b9854c" stroke-width=".4" fill="none" opacity=".55"/>
<path d="${furDash(26, 74, 40, 84, 10, 31)}" stroke="#fff8e6" stroke-width=".4" fill="none" opacity=".8"/>
<g transform="translate(-4 0)"><path d="${HL}" fill="url(#${coat})"/>
<path d="M56 74 C61 73.4 64.6 77 63.8 82" stroke="#fff3d0" stroke-width=".8" fill="none" opacity=".8"/>
<path d="M57 80 C58 84 60 86 62 88 M54 79 C55 83 57.4 87 59.4 90" stroke="#c89460" stroke-width=".5" fill="none" opacity=".5"/>
<path d="M60.2 95 l-.6 1.4 M62.4 95.2 l-.2 1.4 M64.4 95 l.4 1.4" stroke="#3a2a24" stroke-width=".4" opacity=".6"/></g>
<path d="${FL}" fill="url(#${coat})"/>
<path d="M28.6 80 C29.6 86 29.6 90 29 94" stroke="#fff6e0" stroke-width=".7" fill="none" opacity=".8"/>
<path d="M27.6 95 l-.6 1.4 M29.6 95.2 l0 1.4 M31.2 95 l.5 1.4" stroke="#3a2a24" stroke-width=".4" opacity=".6"/>
<g transform="translate(25 66.5) rotate(9)">
<path d="M3 -6.6 C3.6 -14 6.6 -21 12.2 -26.4 C12.6 -19.4 12 -12 9.4 -5.6Z" fill="#c99560"/>
<path d="M5.6 -8 C6.2 -14 8 -19 11 -23 C11.2 -18 10.6 -12.6 8.8 -7.6Z" fill="#e08c84"/>
<path d="M4.4 -5 C1 -8.4 -3.6 -8.4 -6.6 -5.6 C-8.2 -4.2 -10 -3 -11.8 -1.8 C-12.8 -1.2 -12.8 .6 -12 1.4 C-10.6 2.6 -8 3.2 -5.4 3.6 C-4 5 -3 6 -1 6.6 C1 7.2 3 6.6 4.8 5.4Z" fill="#e6b97c"/>
<path d="M-12 1.4 C-10.6 2.6 -8 3.2 -5.4 3.6 C-4 5 -3 6 -1 6.6 C-2.4 4.4 -4 2 -6.4 .6 C-8.4 .8 -10.4 .8 -12 -.2Z" fill="#fbefd4"/>
<path d="M-6 3.4 C-3.6 4.6 -1.6 6.6 -.4 8.8 L-2 8.4 L-.8 10.4 L1.6 8.4 L2.8 10.2 L4 7 C4.8 5.4 4.6 4 4.4 3 C2 3.6 -2 3.2 -6 3.4Z" fill="#fff6e2"/>
<path d="M-3 -7.6 C-1 -8 1.6 -7.6 3.6 -6.4 C2 -6 .4 -5.6 -1.6 -5Z" fill="#f4d79e" opacity=".8"/>
<path d="M-12.4 -.4 C-12.6 .8 -11.8 1.6 -11 1.2 C-10.4 .8 -10.6 -.8 -11.4 -1.2Z" fill="#17100f"/>
<path d="M-10.6 -.2 C-9 -.6 -7.4 -1.2 -6.6 -2.2" stroke="#3a2420" stroke-width=".6" fill="none"/>
<path d="M-11 1.6 C-9.4 2.4 -7.6 3 -5.8 3.4" stroke="#4a2c26" stroke-width=".5" fill="none"/>
<ellipse cx="-4.6" cy="-2.4" rx="2.7" ry="2.3" fill="#fbf0d4" opacity=".9"/>
<ellipse cx="-4.4" cy="-2.3" rx="2.2" ry="1.9" fill="#150d0c"/>
<circle cx="-5" cy="-3" r=".7" fill="#fff"/>
<path d="M-7.4 -2.6 C-6 -4.4 -3.4 -4.8 -1.6 -3.4" stroke="#3a2820" stroke-width=".6" fill="none"/>
<path d="M-2.4 -6.4 C-4 -14 -1 -21 3.6 -28 C6 -20 7.4 -13 6 -6.2Z" fill="url(#${earG})"/>
<path d="M-.8 -7 C-1.8 -13.4 .2 -19.4 3.4 -24.4 C5 -18.4 5.6 -12.6 4.8 -7Z" fill="#ee9a92"/>
<path d="M-.8 -7 C-1.8 -13.4 .2 -19.4 3.4 -24.4 C5 -18.4 5.6 -12.6 4.8 -7Z" fill="none" stroke="#fff8e8" stroke-width=".9" opacity=".85"/>
<path d="M.6 -8 C.2 -13 1.4 -17.6 2.8 -21 M2.4 -8 C2.6 -13 3 -17 3.6 -20" stroke="#d68478" stroke-width=".4" fill="none" opacity=".7"/>
<path d="M-2.4 -6.4 C-4 -14 -1 -21 3.6 -28" stroke="#fff3d0" stroke-width=".8" fill="none" opacity=".85"/>
<path d="M3.6 -28 C6 -20 7.4 -13 6 -6.2" stroke="#8a5a38" stroke-width=".5" fill="none" opacity=".6"/>
<path d="M-10 -2.6 C-8.6 -3.4 -7.4 -3.8 -6.4 -5.6" stroke="#fff3d0" stroke-width=".6" fill="none" opacity=".7"/>
</g>
</g>`;

  const fg = `<path d="M-2 120 C10 112 26 116 34 124 C26 124 14 128 6 136 L-2 140Z" fill="#2a1a30"/>
<path d="M2 118 C10 114 20 114 28 120" stroke="#e08a4a" stroke-width=".9" fill="none" opacity=".6"/>
<path d="M60 128 C74 118 92 120 102 126 V170 H56Z" fill="#2a1a30" opacity=".85"/>
<path d="M64 126 C74 120 86 120 96 124" stroke="#d87a40" stroke-width=".9" fill="none" opacity=".6"/>
<path d="M-2 150 C28 142 62 152 102 146 V170 H-2Z" fill="#1c1228" opacity=".6"/>
<g stroke="#f2b24a" stroke-width="1" stroke-linecap="round" fill="none" opacity=".9"><path d="M8 110 l-1 -7 M10 110 l1 -8 M12 110 l3 -6 M66 108 l-2 -6 M68 108 l1 -7 M70 108 l3 -5"/></g>
<g fill="#ffe9a0" opacity=".7">${Array.from({ length: 14 }, (_, i) => `<circle cx="${(rnd(i * 2.3) * 90 + 4).toFixed(1)}" cy="${(rnd(i * 5.1) * 60 + 20).toFixed(1)}" r="${(0.3 + rnd(i * 7.9) * 0.4).toFixed(2)}"/>`).join("")}</g>`;

  return `${defs}<g clip-path="url(#${clip})">${back}${ground}${fox}${fg}</g>`;
};
