// Card 21: Bat — a greater mouse-eared bat flying through a shaft of light in a cave, seen from below.
// 100 x 170 units; `K` is the kit (art/kit.js).
const rnd = (s) => { const a = Math.sin(s * 127.1 + 311.7) * 43758.5453; return a - Math.floor(a); };

export const art = (K) => {
  const u = K.uid;
  const cave = u("cv"), mouth = u("mo"), beam = u("bm"), mem = u("me"), fur = u("fu"), floor = u("fl"), rock = u("rk"), clip = u("cl"), mclip = u("mc"), ear = u("ea"), pool = u("po"), amb = u("am");

  const defs = `<defs>
<linearGradient id="${cave}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2358"/><stop offset=".55" stop-color="#1c1840"/><stop offset="1" stop-color="#2e2142"/></linearGradient>
<linearGradient id="${mouth}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fa8e8"/><stop offset=".6" stop-color="#bfe0f4"/><stop offset="1" stop-color="#ffe3b0"/></linearGradient>
<linearGradient id="${beam}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a" stop-opacity=".7"/><stop offset=".6" stop-color="#ffc54a" stop-opacity=".3"/><stop offset="1" stop-color="#ffb030" stop-opacity=".1"/></linearGradient>
<linearGradient id="${mem}" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#43344f"/><stop offset=".55" stop-color="#6d4f66"/><stop offset="1" stop-color="#9a6a70"/></linearGradient>
<linearGradient id="${amb}" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ffd870" stop-opacity=".1"/><stop offset="1" stop-color="#ffb24a" stop-opacity=".55"/></linearGradient>
<linearGradient id="${fur}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8d7a74"/><stop offset=".5" stop-color="#5b4a52"/><stop offset="1" stop-color="#2f2638"/></linearGradient>
<linearGradient id="${ear}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6a5260"/><stop offset="1" stop-color="#2e2438"/></linearGradient>
<linearGradient id="${floor}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c58a3c"/><stop offset=".4" stop-color="#7a4a2e"/><stop offset="1" stop-color="#2d1d30"/></linearGradient>
<linearGradient id="${rock}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b9ac4"/><stop offset=".4" stop-color="#245a86"/><stop offset="1" stop-color="#122448"/></linearGradient>
<radialGradient id="${pool}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9a0" stop-opacity=".9"/><stop offset="1" stop-color="#ffc54a" stop-opacity="0"/></radialGradient>
<clipPath id="${clip}"><rect width="100" height="170"/></clipPath>
<clipPath id="${mclip}"><path d="M-8 50 C-8 16 8 0 26 0 C42 0 52 16 50 40 C48 56 40 62 28 62 C10 62 -8 60 -8 50Z"/></clipPath>
</defs>`;

  // tiny distant bat silhouette
  const tiny = (x, y, s, r, c) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" fill="${c}"><path d="M0 -2 C-3 -6 -9 -8 -14 -4 C-11 -3 -9 -1 -8 2 C-6 0 -4 0 -2.4 2.6 C-1.4 1 -.6 1 0 2.4 C.6 1 1.4 1 2.4 2.6 C4 0 6 0 8 2 C9 -1 11 -3 14 -4 C9 -8 3 -6 0 -2Z"/><path d="M-1 -2 l-1 -3 l2 1.6 l2 -1.6 l-1 3 l.6 5 h-2.4Z"/></g>`;

  // the cave: dark rock, a bright mouth with an autumn tree and misty blue beyond
  const back = `<rect width="100" height="170" fill="url(#${cave})"/>
<path d="M0 0 L100 0 L100 22 C88 14 74 18 66 8 C60 20 54 40 50 56 C44 40 40 22 36 10 C30 22 20 36 14 52 C8 40 4 24 0 16Z" fill="#171235" opacity=".55"/>
<g clip-path="url(#${mclip})"><rect x="-10" y="-2" width="70" height="70" fill="url(#${mouth})"/>
<path d="M-10 36 L8 22 L20 30 L34 16 L50 32 L60 28 V62 H-10Z" fill="#7fa8d8" opacity=".8"/>
<path d="M-10 44 C6 36 18 42 30 38 S50 40 60 42 V62 H-10Z" fill="#b9d7ee" opacity=".9"/>
<path d="M2 62 L3 38 M8 62 L8 46" stroke="#7a4a2a" stroke-width="2.4"/>
<circle cx="4" cy="30" r="11" fill="#f08a2a"/><circle cx="-3" cy="36" r="8" fill="#e06a22"/><circle cx="12" cy="36" r="8" fill="#ffb040"/><circle cx="6" cy="24" r="6" fill="#ffc860"/>
<g fill="#fff" opacity=".85"><ellipse cx="34" cy="14" rx="9" ry="2"/><ellipse cx="22" cy="22" rx="6" ry="1.4"/></g></g>
<path d="M-8 50 C-8 16 8 0 26 0 C42 0 52 16 50 40 C48 56 40 62 28 62 C10 62 -8 60 -8 50Z" fill="none" stroke="#6f9ad0" stroke-width="1.6" opacity=".7"/>
<path d="M26 0 C42 0 52 16 50 40" fill="none" stroke="#ffd884" stroke-width="1.2" opacity=".8"/>
${tiny(20, 28, 0.55, -8, "#3a4a8a")}${tiny(31, 19, 0.4, 10, "#3a4a8a")}${tiny(10, 44, 0.42, -14, "#31407c")}`;

  const lightBeam = `<path d="M54 0 L84 0 L38 112 L2 112Z" fill="url(#${beam})"/>
<path d="M64 0 L72 0 L28 112 L20 112Z" fill="#fff4b8" opacity=".14"/>
<g fill="#fff3b0">${Array.from({ length: 22 }, (_, i) => { const t = rnd(i * 4.3), x = 66 - t * 44 + (rnd(i * 7.1) - 0.5) * 10, y = t * 100; return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.3 + rnd(i * 3.3) * 0.6).toFixed(2)}" opacity=".75"/>`; }).join("")}</g>`;

  const stal = `<g><path d="M44 0 L52 0 L49 12 Z M54 0 L66 0 L60 30 Z M68 0 L80 0 L75 18 Z M84 0 L100 0 L94 14Z" fill="#241c46"/>
<path d="M60 30 L66 0 L63 0Z M75 18 L80 0 L77.5 0Z M49 12 L52 0 L50.6 0Z" fill="#e9b45a" opacity=".85"/></g>`;

  const floorSvg = `<path d="M-2 98 C12 92 30 96 48 93 S86 92 102 96 V170 H-2Z" fill="url(#${floor})"/>
<ellipse cx="28" cy="100" rx="26" ry="5" fill="url(#${pool})"/>
<path d="M0 104 C20 100 40 106 60 102 S88 102 100 104" stroke="#f0b050" stroke-width=".8" fill="none" opacity=".5"/>
<path d="M-2 112 C6 100 22 98 34 104 C44 108 44 118 38 124 L-2 128Z" fill="url(#${rock})"/>
<path d="M4 108 C12 102 22 102 30 106" stroke="#a6dcf4" stroke-width="1" fill="none" opacity=".8"/>
<path d="M54 102 C62 94 78 94 88 100 C98 106 100 114 100 120 L48 120 C46 112 48 106 54 102Z" fill="url(#${rock})" opacity=".95"/>
<path d="M58 100 C66 95 76 95 84 99" stroke="#a6dcf4" stroke-width="1" fill="none" opacity=".7"/>
<path d="M38 106 C40 98 48 94 55 97 C60 100 60 105 58 108 Z" fill="#2a6aa0"/>
<path d="M42 99 C46 95 51 94 55 97" stroke="#bfe6f8" stroke-width=".8" fill="none" opacity=".8"/><path d="M46 98 L50 108 M52 97 L56 107" stroke="#1a4478" stroke-width=".8" opacity=".6"/>
<path d="M-2 140 C18 128 40 136 60 132 S90 130 102 134 V170 H-2Z" fill="#1a1230" opacity=".7"/>
<path d="M74 122 L82 106 L90 122Z M12 126 L18 114 L24 126Z" fill="#183a64" opacity=".8"/><path d="M82 106 L90 122 L84 122Z" fill="#3a82b4" opacity=".7"/>`;

  // left wing, coordinates relative to the bat's chest centre
  const W = "M-4 -3 C-10 -9 -17 -12 -24 -12 C-29 -12.6 -34 -11 -37 -8 Q-31.5 -1.6 -36 6 Q-31 10 -28 17 Q-21 15.4 -15 21 Q-10 15.6 -5 15 L-4.5 9Z";
  const wing = (fill, extra) => `<path d="${W}" fill="${fill}"/>${extra || ""}`;
  const bones = `<path d="M-4 -3 C-10 -9 -17 -12 -24 -12 C-29 -12.6 -34 -11 -37 -8" stroke="#2b2133" stroke-width="1.7" fill="none" stroke-linecap="round"/>
<path d="M-24 -12 Q-31 -2 -36 6 M-24 -12 Q-25 3 -28 17 M-24 -12 Q-20 6 -15 21 M-24 -12 Q-14 0 -5 15" stroke="#2b2133" stroke-width=".9" fill="none" stroke-linecap="round"/>
<path d="M-24 -12 Q-31 -2 -36 6 M-24 -12 Q-25 3 -28 17" stroke="#d29a8a" stroke-width=".3" fill="none" opacity=".6" transform="translate(.4 .3)"/>
<path d="M-24.4 -12.6 C-25 -15 -24 -17 -22 -17.6 C-23 -16 -22.6 -14.4 -22 -13Z" fill="#2b2133"/>
<path d="M-13 -9 Q-10 -2 -7 5 M-18 -4 Q-14 4 -10 12" stroke="#2b2133" stroke-width=".35" fill="none" opacity=".6"/>
<path d="M-4 -3 C-10 -9 -17 -12 -24 -12 C-29 -12.6 -34 -11 -37 -8" stroke="#ffe08a" stroke-width=".6" fill="none" opacity=".65" transform="translate(0 -.8)"/>`;

  const wingL = `<g transform="translate(40.5 59) rotate(3)">${wing(`url(#${mem})`, bones)}</g>`;
  const wingR = `<g transform="translate(40.5 59) rotate(-5) scale(-0.97 0.97)">${wing(`url(#${mem})`)}<path d="${W}" fill="url(#${amb})"/>${bones}<path d="M-37 -8 Q-31.5 -1.6 -36 6 Q-31 10 -28 17 Q-21 15.4 -15 21 Q-10 15.6 -5 15" stroke="#ffd070" stroke-width=".8" fill="none" opacity=".85"/></g>`;

  // body, head, ears
  let furTick = "";
  for (let i = 0; i < 26; i++) { const x = (rnd(i * 2.1) - 0.5) * 8, y = -3 + rnd(i * 3.7) * 22; furTick += `M${x.toFixed(1)} ${y.toFixed(1)}l${((rnd(i) - 0.5) * 1.4).toFixed(1)} 1.8`; }
  const body = `<g transform="translate(40.5 59)">
<path d="M-3.6 15 L-5.8 22.8 Q0 26.6 5.8 22.8 L3.6 15 Q0 17 -3.6 15Z" fill="#4e3a58"/>
<path d="M-5 22.4 Q0 25.6 5 22.4" stroke="#ffd070" stroke-width=".5" fill="none" opacity=".6"/>
<path d="M-4.8 -4 C-7.2 3 -6.6 11 -3.6 17 Q0 21 3.6 17 C6.6 11 7.2 3 4.8 -4Z" fill="url(#${fur})"/>
<ellipse cx="0" cy="7.4" rx="3.6" ry="9" fill="#a8928a" opacity=".5"/>
<path d="${furTick}" stroke="#2a2030" stroke-width=".4" fill="none" opacity=".5"/>
<path d="M3.2 -3 C5 3 5 11 3 18" stroke="#ffd884" stroke-width=".6" fill="none" opacity=".7"/>
<path d="M-3 18 L-5.4 23.6 M-3.4 18 L-6.6 22.4 M-3 18 L-4.2 24.6 M3 18 L5.4 23.6 M3.4 18 L6.6 22.4 M3 18 L4.2 24.6" stroke="#2b2133" stroke-width=".7" stroke-linecap="round"/>
<path d="M-3.4 -11.2 C-6.8 -13.4 -8.8 -18.6 -7.6 -25 C-4.6 -22 -1.8 -18.6 -.6 -13.6Z" fill="url(#${ear})"/>
<path d="M3.4 -11.2 C6.8 -13.4 8.8 -18.6 7.6 -25 C4.6 -22 1.8 -18.6 .6 -13.6Z" fill="url(#${ear})"/>
<path d="M-3.6 -12.4 C-6 -14.6 -7 -18.4 -6.6 -22 C-4.4 -19.6 -2.6 -17 -1.6 -14Z" fill="#b8849c" opacity=".75"/>
<path d="M3.6 -12.4 C6 -14.6 7 -18.4 6.6 -22 C4.4 -19.6 2.6 -17 1.6 -14Z" fill="#c8949c" opacity=".85"/>
<path d="M-5.4 -14.4 l2.4 1.4 M-5.8 -17.2 l3 1.6 M-5.8 -20 l3 1.8 M5.4 -14.4 l-2.4 1.4 M5.8 -17.2 l-3 1.6 M5.8 -20 l-3 1.8" stroke="#5a3a52" stroke-width=".35" opacity=".7"/>
<path d="M7.6 -25 C8.8 -18.6 6.8 -13.4 3.4 -11.2" stroke="#ffe08a" stroke-width=".6" fill="none" opacity=".8"/>
<path d="M-4.6 -9 C-4.6 -13.4 4.6 -13.4 4.6 -9 C4.8 -5 2.4 -3 0 -3 C-2.4 -3 -4.8 -5 -4.6 -9Z" fill="#4e3d48"/>
<path d="M-3.6 -12 C-1.6 -13.4 1.6 -13.4 3.6 -12 C1.4 -11 -1.4 -11 -3.6 -12Z" fill="#7a6660" opacity=".8"/>
<ellipse cx="0" cy="-6" rx="2.9" ry="2.5" fill="#b49484"/>
<path d="M-1.4 -8 C-.6 -9 .6 -9 1.4 -8 C1.6 -7 .8 -6.4 0 -6.4 C-.8 -6.4 -1.6 -7 -1.4 -8Z" fill="#27181e"/>
<path d="M-1.8 -5.4 Q0 -4 1.8 -5.4" stroke="#27181e" stroke-width=".5" fill="none"/>
<path d="M-1 -5.1 l.3 1.1 l.5 -1 M1 -5.1 l-.3 1.1 l-.5 -1" fill="#fff" stroke="#fff" stroke-width=".2"/>
<circle cx="-2.5" cy="-9.4" r="1" fill="#0a070c"/><circle cx="2.5" cy="-9.4" r="1" fill="#0a070c"/><circle cx="-2.8" cy="-9.8" r=".32" fill="#fff"/><circle cx="2.2" cy="-9.8" r=".32" fill="#fff"/>
<path d="M-4.2 -7 C-5 -9 -4.4 -11 -3.4 -12 M4.2 -7 C5 -9 4.4 -11 3.4 -12" stroke="#ffe08a" stroke-width=".4" fill="none" opacity=".5"/>
</g>`;

  return `${defs}<g clip-path="url(#${clip})">${back}${stal}${lightBeam}${floorSvg}${wingL}${wingR}${body}<rect y="110" width="100" height="60" fill="#120c26" opacity=".25"/></g>`;
};
