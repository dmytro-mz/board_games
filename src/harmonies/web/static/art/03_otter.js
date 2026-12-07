// Card 3: Otter. A river otter floating on its back down a winding river between green banks, seen from above.
export const art = (K) => {
  const id = (n) => K.uid(n);
  const riv = id("rv"), bank = id("bn"), fur = id("fu"), belly = id("be"), shade = id("sh"), glow = id("gl");

  const fan = (x, y, rot, k, c1, c2, n = 7) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})">${Array.from({ length: n }, (_, i) => { const a = -62 + (124 / (n - 1)) * i; const l = 34 - Math.abs(i - (n - 1) / 2) * 3.2; return `<g transform="rotate(${a.toFixed(0)})"><path d="M0 0C-4 -${(l * 0.35).toFixed(0)} -3.6 -${(l * 0.75).toFixed(0)} 0 -${l.toFixed(0)}C3.6 -${(l * 0.75).toFixed(0)} 4 -${(l * 0.35).toFixed(0)} 0 0Z" fill="${i % 2 ? c1 : c2}"/><path d="M0 -3V-${(l - 4).toFixed(0)}" stroke="#d6f2b0" stroke-width=".5" opacity=".5"/></g>`; }).join("")}</g>`;
  const leaf = (x, y, r, c) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0C2 -3 6 -3.4 9 0C6 3.4 2 3 0 0Z" fill="${c}"/><path d="M0 0H8" stroke="#fff3c0" stroke-width=".4" opacity=".7"/></g>`;
  const furLines = (() => { let d = ""; for (let i = 0; i < 17; i++) { const x = -15 + i * 2.1; d += `M${x.toFixed(1)} -9.2l1.4 .9M${(x + 0.6).toFixed(1)} 9.4l1.4 -.9`; } return d; })();
  const whisk = (s) => [[-2.4, 3.8, -8.5, 2], [-2.6, 4.6, -9, 5], [-2.4, 5.2, -7.6, 8]].map(([x0, y0, x1, y1]) => `M${s * -x0} ${y0}L${s * x1} ${y1}`).join("");

  return (`<defs>
<linearGradient id="${bank}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7dc96a"/><stop offset=".5" stop-color="#4aa65a"/><stop offset="1" stop-color="#2d7f4c"/></linearGradient>
<linearGradient id="${riv}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b8fd4"/><stop offset=".5" stop-color="#2a68b8"/><stop offset="1" stop-color="#1a4694"/></linearGradient>
<linearGradient id="${fur}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b3a22"/><stop offset=".5" stop-color="#7d5233"/><stop offset="1" stop-color="#5b3a22"/></linearGradient>
<radialGradient id="${belly}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#d9b88a"/><stop offset=".7" stop-color="#b58557"/><stop offset="1" stop-color="#8a5f3a" stop-opacity="0"/></radialGradient>
<linearGradient id="${shade}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#062a2a" stop-opacity="0"/><stop offset="1" stop-color="#062a2a" stop-opacity=".6"/></linearGradient>
<radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#bfeaff" stop-opacity=".7"/><stop offset="1" stop-color="#bfeaff" stop-opacity="0"/></radialGradient>
</defs>
<rect width="100" height="170" fill="url(#${bank})"/>
<!-- far bank texture -->
<g fill="#2f8a50" opacity=".5"><ellipse cx="14" cy="10" rx="14" ry="6"/><ellipse cx="60" cy="6" rx="12" ry="5"/><ellipse cx="8" cy="108" rx="10" ry="12"/></g>
<g fill="#a8dc7a" opacity=".5"><ellipse cx="20" cy="16" rx="8" ry="2.4"/><ellipse cx="6" cy="40" rx="5" ry="1.8"/><ellipse cx="12" cy="130" rx="6" ry="2"/></g>
<!-- the river -->
<path d="M30 -2C46 6 60 14 68 32S74 66 72 82S76 114 80 172H30C38 124 26 98 18 78S12 42 2 32L-6 30V-2Z" fill="#6cc064"/>
<path d="M36 -2C50 8 62 18 70 34S74 66 72 82S77 114 82 172H38C44 124 30 98 22 78S14 44 4 34L-6 32V-2Z" fill="#2d78c8"/>
<path d="M34 -2C48 8 60 18 68 34S72 66 70 82S74 114 78 172H40C46 124 32 98 24 78S16 44 6 34L-6 32V-2Z" fill="url(#${riv})"/>
<path d="M34 -2C48 8 60 18 68 34S72 66 70 82S74 114 78 172" fill="none" stroke="#9fe2d8" stroke-width="3.2" opacity=".55"/>
<path d="M-6 34L6 34C16 44 24 78 24 78C32 98 46 124 40 172" fill="none" stroke="#9fe2d8" stroke-width="3.2" opacity=".5"/>
<ellipse cx="46" cy="58" rx="30" ry="22" fill="url(#${glow})"/>
<!-- current lines and ripples -->
<g fill="none" stroke="#cfeeff" stroke-linecap="round" opacity=".45"><path d="M44 8q8 8 12 14M54 26q6 8 8 16M58 70q2 8 6 14M50 94q4 8 6 18M30 90q3 6 6 12M26 62q-4 -6 -6 -12M42 130q4 8 6 18" stroke-width=".9"/></g>
<!-- driftwood and leaves -->
<g stroke="#6a4426" stroke-linecap="round" fill="none"><path d="M54 30l5 6M57 33l4 -3" stroke-width="2.2"/><path d="M30 96l4 7M32 99l-3 -1.5" stroke-width="2"/></g>
${leaf(62, 52, 20, "#f29a2e")}${leaf(26, 100, -30, "#e8742c")}${leaf(52, 104, 40, "#f6b73a")}${leaf(66, 76, -10, "#f29a2e")}${leaf(34, 40, 60, "#e8742c")}
<!-- ripples around the otter -->
<g fill="none" stroke="#e8f8ff" opacity=".6"><ellipse cx="45" cy="57" rx="30" ry="17" transform="rotate(38 45 57)" stroke-width=".8"/><ellipse cx="45" cy="57" rx="35" ry="21" transform="rotate(38 45 57)" stroke-width=".5" opacity=".6"/></g>
<!-- the otter, belly up; local x runs from head (-) to tail (+) -->
<g transform="translate(39 56) rotate(52) scale(1.03)">
<path d="M-22 -9C-12 -12 8 -12 16 -8L34 -6C42 -4 50 0 58 8L60 11C50 5 42 4 34 5L18 8C8 12 -12 12 -22 9Z" fill="#000" opacity=".16" transform="translate(2.4 4)"/>
<g transform="translate(19 0) scale(.74 1) translate(-19 0)"><path d="M19 -5.4C24 -4.6 30 -4.4 35 -3.4C43 -1.8 51 1.4 58 7C60 8.6 59.4 10 57.8 9.6C50 6 43 4.6 35 4.6C29 4.6 24 6 19 6.6Z" fill="url(#${fur})"/>
<path d="M22 -4.4C30 -4 40 -2.4 56 6.6" stroke="#a97a50" stroke-width=".7" fill="none" opacity=".6"/></g>
<!-- hind legs and webbed feet -->
<g transform="translate(18 -7.5) rotate(-24)"><ellipse cx="3" cy="0" rx="6.4" ry="3.8" fill="#6b4529"/></g>
<g transform="translate(18 7.5) rotate(24)"><ellipse cx="3" cy="0" rx="6.4" ry="3.8" fill="#6b4529"/></g>
<g transform="translate(24 -11) rotate(-42)"><path d="M0 0L13 -6.8Q16.4 0 13 6.8Z" fill="#46291a"/><path d="M0 0L12.6 -4.4M0 0L14 -1.4M0 0L14 1.4M0 0L12.6 4.4" stroke="#8a6040" stroke-width=".5" fill="none"/><ellipse cx="9.6" cy="0" rx="2" ry="1.6" fill="#2a170c" opacity=".7"/></g>
<g transform="translate(24 11) rotate(42)"><path d="M0 0L13 -6.8Q16.4 0 13 6.8Z" fill="#46291a"/><path d="M0 0L12.6 -4.4M0 0L14 -1.4M0 0L14 1.4M0 0L12.6 4.4" stroke="#8a6040" stroke-width=".5" fill="none"/><ellipse cx="9.6" cy="0" rx="2" ry="1.6" fill="#2a170c" opacity=".7"/></g>
<!-- body -->
<path d="M-19 -6.5C-14 -9.6 -6 -10.6 2 -10.2C10 -10 15 -8.6 20 -6C23 -4 23 4 20 6C15 8.6 10 10 2 10.4C-6 10.6 -14 9.6 -19 6.6Z" fill="url(#${fur})"/>
<path d="M-18 -4C-10 -7 6 -7.6 16 -5C19 -3 19 3 16 5C6 7.6 -10 7 -18 4Z" fill="url(#${belly})"/>
<ellipse cx="-12" cy="0" rx="7.4" ry="5" fill="#ecd7b0" opacity=".85"/>
<path d="${furLines}" stroke="#3a2412" stroke-width=".55" fill="none" opacity=".55" stroke-linecap="round"/>
<path d="M-19 -6.5C-14 -9.6 -6 -10.6 2 -10.2C10 -10 15 -8.6 20 -6" stroke="#d9a878" stroke-width=".9" fill="none" opacity=".7"/>
<!-- fore paws on the chest -->
<path d="M-14 -8L-9 -3.4M-14 8L-9 3.4" stroke="#6b4529" stroke-width="3.6" stroke-linecap="round"/>
<g fill="#5e3c22"><ellipse cx="-8" cy="-2.2" rx="3.2" ry="2.3"/><ellipse cx="-8" cy="2.2" rx="3.2" ry="2.3"/></g>
<g fill="#2a170c"><circle cx="-5.2" cy="-3.2" r=".55"/><circle cx="-5" cy="-1.7" r=".55"/><circle cx="-5.2" cy="3.2" r=".55"/><circle cx="-5" cy="1.7" r=".55"/></g>
<!-- head: face looks up at us, forehead toward the head end -->
<g transform="translate(-26 0) rotate(-90)">
<ellipse cx="-8.6" cy="-6.4" rx="2.9" ry="2.7" fill="#5a3820"/><ellipse cx="8.6" cy="-6.4" rx="2.9" ry="2.7" fill="#5a3820"/>
<ellipse cx="-8.6" cy="-6.2" rx="1.5" ry="1.4" fill="#c99a76"/><ellipse cx="8.6" cy="-6.2" rx="1.5" ry="1.4" fill="#c99a76"/>
<path d="M-11 -2C-11 -8 -5.6 -10.4 0 -10.4C5.6 -10.4 11 -8 11 -2C11 4 8 9 0 10.4C-8 9 -11 4 -11 -2Z" fill="#6b4529"/>
<path d="M-9.4 -6C-6 -9.4 6 -9.4 9.4 -6" stroke="#c89a70" stroke-width=".9" fill="none" opacity=".7"/>
<path d="M-8.4 1.4C-8.4 -1 -4 -1.6 0 -1.6C4 -1.6 8.4 -1 8.4 1.4C8.4 6.4 4.6 9.2 0 9.2C-4.6 9.2 -8.4 6.4 -8.4 1.4Z" fill="#f0dcb6"/>
<path d="M-2.4 -.4C-2.4 -1.8 2.4 -1.8 2.4 -.4C2.4 1.2 1 2.2 0 2.2C-1 2.2 -2.4 1.2 -2.4 -.4Z" fill="#2a1a12"/>
<path d="M0 2.2V4.4M-2.8 5C-1.6 6.2 -.6 5.8 0 4.4C.6 5.8 1.6 6.2 2.8 5" stroke="#4a3020" stroke-width=".55" fill="none" stroke-linecap="round"/>
<ellipse cx="0" cy="-.4" rx=".9" ry=".4" fill="#fff" opacity=".5"/>
<g fill="#160e0a"><circle cx="-4.6" cy="-3.2" r="1.25"/><circle cx="4.6" cy="-3.2" r="1.25"/></g>
<g fill="#fff"><circle cx="-5" cy="-3.6" r=".4"/><circle cx="4.2" cy="-3.6" r=".4"/></g>
<path d="${whisk(1)}${whisk(-1)}" stroke="#fff7e6" stroke-width=".35" fill="none" opacity=".9"/>
</g>
</g>
<rect y="84" width="100" height="86" fill="url(#${shade})"/>
<!-- foreground foliage -->
${fan(4, 128, 18, 1.15, "#1f6a3e", "#2d8a50")}
${fan(22, 168, -8, 1.1, "#185a36", "#27804a")}
${fan(96, 14, 205, 1.1, "#2a7d4a", "#4aa65a")}
${fan(0, 104, 38, .8, "#2a7d4a", "#3f9a56", 5)}
<g fill="#3f9a56"><path d="M60 170C62 156 58 146 54 140C62 146 66 156 66 170Z"/><path d="M70 170C74 150 70 138 74 130C78 140 78 156 76 170Z"/></g>
`).replace(/<!--.*?-->|\n/g, "");
};
