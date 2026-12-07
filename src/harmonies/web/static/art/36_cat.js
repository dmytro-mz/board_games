// Card 36: Cat. A midnight-blue cat stretched along a brick wall at night, a lit window below, leafy teal trees behind.
// The picture of the card, 100 x 170 units; `K` is the kit (art/kit.js).
export const art = (K) => {
  const g = (n) => K.uid(n);
  const sky = g("cs"), wall = g("cw"), body = g("cb"), glow = g("cg"), leafA = g("cl"), leafB = g("cm"), shade = g("cd"), moon = g("cn"), win = g("cy");
  const rnd = (i) => { const a = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return a - Math.floor(a); };

  // bricks: a few lighter / darker ones on top of the base
  let bricks = "";
  const cols = ["#8c3f46", "#a44a48", "#74323e", "#9a4444", "#6a2c3c"];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (rnd(r * 9 + c) < 0.45) continue;
      const x = c * 11.6 - (r % 2 ? 5.8 : 0) + 0.5;
      bricks += `<rect x="${x.toFixed(1)}" y="${(74 + r * 7 + 0.5).toFixed(1)}" width="10.6" height="6" fill="${cols[(r * 3 + c) % 5]}" opacity="${(0.5 + rnd(r + c * 7) * 0.4).toFixed(2)}"/>`;
    }
  }
  let mortar = "";
  for (let r = 0; r < 14; r++) mortar += `M0 ${73.5 + r * 7}H80`;
  for (let r = 0; r < 14; r++) for (let c = 0; c < 9; c++) mortar += `M${(c * 11.6 - (r % 2 ? 5.8 : 0)).toFixed(1)} ${73.5 + r * 7}v7`;

  // teal leaf fan behind the cat
  const leaf = (x, y, len, w, rot, fill) => `<path transform="translate(${x} ${y}) rotate(${rot})" d="M0 0C${w} ${-len * 0.3} ${w * 0.9} ${-len * 0.8} 0 ${-len}C${-w * 0.9} ${-len * 0.8} ${-w} ${-len * 0.3} 0 0Z" fill="${fill}"/>`;
  const leafVein = (x, y, len, rot) => `<path transform="translate(${x} ${y}) rotate(${rot})" d="M0 -2V${-len * 0.9}" stroke="#bff0e6" stroke-width=".5" opacity=".35"/>`;

  return `
<defs>
  <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1238"/><stop offset=".55" stop-color="#1d2a66"/><stop offset="1" stop-color="#2c4f8a"/></linearGradient>
  <linearGradient id="${wall}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a4a4a"/><stop offset=".35" stop-color="#7a3440"/><stop offset="1" stop-color="#3a1a34"/></linearGradient>
  <linearGradient id="${body}" x1="0" y1="0" x2=".15" y2="1"><stop offset="0" stop-color="#4a58c8"/><stop offset=".4" stop-color="#2b2f8c"/><stop offset="1" stop-color="#131650"/></linearGradient>
  <radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe27a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
  <linearGradient id="${leafA}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#1c7f94"/><stop offset="1" stop-color="#4cc3bd"/></linearGradient>
  <linearGradient id="${leafB}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#16506e"/><stop offset="1" stop-color="#2a93a6"/></linearGradient>
  <linearGradient id="${shade}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0c2a" stop-opacity="0"/><stop offset="1" stop-color="#0a0c2a" stop-opacity=".75"/></linearGradient>
  <radialGradient id="${moon}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#9fb6ff" stop-opacity=".5"/><stop offset="1" stop-color="#9fb6ff" stop-opacity="0"/></radialGradient>
  <linearGradient id="${win}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a0"/><stop offset="1" stop-color="#f2b327"/></linearGradient>
</defs>
<rect width="100" height="170" fill="url(#${sky})"/>
<circle cx="52" cy="42" r="34" fill="url(#${moon})"/>
<g fill="#fff" opacity=".8"><circle cx="8" cy="22" r=".6"/><circle cx="36" cy="20" r=".5"/><circle cx="60" cy="19" r=".7"/><circle cx="74" cy="26" r=".5"/><circle cx="22" cy="28" r=".4"/></g>
<g fill="#3a4a8c" opacity=".7"><path d="M4 31q10-3 20 0q-6 2-20 0zM30 24q14-3 26 0q-8 2.4-26 0z"/></g>

<!-- distant hill, tree and little house -->
<path d="M0 62C10 52 22 50 34 55C44 52 56 56 66 62V80H0Z" fill="#1a2f66"/>
<path d="M-2 56C6 44 14 42 22 48C14 52 12 60 14 70L-2 70Z" fill="#0f1c48"/>
<g><path d="M12 53h14v-9h-14z" fill="#2a3470"/><path d="M10 45L19 36L28 45Z" fill="#c24a3a"/><path d="M10 45L19 36L28 45" fill="none" stroke="#f08a6a" stroke-width=".6" opacity=".6"/><rect x="16" y="46" width="4.5" height="4.5" fill="#ffd978"/><rect x="16" y="46" width="4.5" height="4.5" fill="none" stroke="#7a3a22" stroke-width=".5"/><circle cx="18.2" cy="48.2" r="6" fill="url(#${glow})" opacity=".6"/></g>
<g fill="#0c1a45"><circle cx="34" cy="50" r="7"/><circle cx="8" cy="48" r="8"/><circle cx="2" cy="56" r="7"/></g>
<g fill="#e05a42" opacity=".85"><circle cx="35" cy="47" r="1.4"/><circle cx="32" cy="52" r="1.1"/><circle cx="37" cy="52" r="1"/></g>

<!-- big leafy trees behind -->
${leaf(46, 62, 52, 12, -22, `url(#${leafB})`)}
${leaf(60, 64, 56, 15, 14, `url(#${leafA})`)}
${leaf(72, 66, 46, 12, 36, `url(#${leafB})`)}
${leaf(40, 64, 38, 10, -48, `url(#${leafA})`)}
${leaf(54, 62, 40, 9, -4, `url(#${leafB})`)}
${leafVein(60, 64, 56, 14)}${leafVein(46, 62, 52, -22)}${leafVein(72, 66, 46, 36)}${leafVein(40, 64, 38, -48)}
<path d="M0 20C14 16 18 28 14 40C8 34 4 30 0 30Z" fill="#14507a" opacity=".8"/>
<path d="M78 14C70 22 72 34 76 44" stroke="#5fd0c6" stroke-width=".8" fill="none" opacity=".4"/>

<!-- the wall -->
<rect y="70" width="100" height="100" fill="url(#${wall})"/>
${bricks}
<path d="${mortar}" stroke="#2a1430" stroke-width=".7" opacity=".6" fill="none"/>
<path d="M0 70H80V75H0Z" fill="#b25a52"/>
<path d="M0 70H80" stroke="#f0a590" stroke-width=".9" opacity=".7"/>
<path d="M0 75H80" stroke="#2a1430" stroke-width=".8" opacity=".7"/>
<path d="M0 71.2H80" stroke="#6a2a3c" stroke-width=".6" opacity=".6"/>

<!-- glowing window, lit from inside -->
<circle cx="32" cy="96" r="34" fill="url(#${glow})"/>
<g>
  <rect x="9" y="82" width="46" height="30" fill="#2a1228"/>
  <rect x="11" y="84" width="20.5" height="26" fill="url(#${win})"/>
  <rect x="33.5" y="84" width="20.5" height="26" fill="url(#${win})"/>
  <path d="M21.2 84V110M43.8 84V110M11 97H31.5M33.5 97H54" stroke="#7a3a1a" stroke-width="1.2"/>
  <path d="M13 86L19 86L13 96ZM36 86L42 86L36 96Z" fill="#fff" opacity=".28"/>
  <rect x="7" y="110" width="50" height="4" fill="#b25a52"/><path d="M7 110H57" stroke="#f0a590" stroke-width=".7" opacity=".7"/>
</g>
<!-- wooden roof truss at the left -->


<!-- the cat: far legs, tail, body, near legs, head -->
<!-- tail: a long S, hooked at the tip -->
<path d="M70 38C77 40 79 33 77.6 27C76.4 22 73 19.6 73 16C73 13.4 75.8 13 76.6 15.2C76.4 17.2 78.6 20 79.6 25C81 33 79 44 70 47Z" fill="url(#${body})"/>
<path d="M73.2 15C73.6 13.2 75.8 13.2 76.4 15" stroke="#cfe0ff" stroke-width=".7" fill="none" opacity=".9"/>
<path d="M77 17C78.2 19.6 79.4 22 79.8 25" stroke="#9db4ff" stroke-width=".6" fill="none" opacity=".8"/>
<path d="M73 17C74.4 22 77 24 77.6 29" stroke="#0c0e3c" stroke-width=".6" fill="none" opacity=".4"/>
<!-- far hind leg, stepping forward -->
<path d="M52 56L58 56L58.6 63L60.4 66.6C61 68 60.4 69 59.6 70.5H46.4C46 69 47.6 68 49.6 67.6L51.4 66Z" fill="#14165a"/>
<path d="M46.4 70.2H59.6" stroke="#6a80d8" stroke-width=".5" opacity=".7"/>
<!-- body -->
<path d="M30 60C36 58 42 50 48 44C54 37 60 31.5 66 31C72 31 75.5 36 75 44C74.5 50 72.8 54 72 59C71.6 61.5 73 63 73 64.6C72.8 66.6 71.8 68 71.6 70.5H62.4C61.6 69.2 62.6 67.9 64.6 67.5C66.2 66.9 67.6 66 67.8 64.2C67.8 61.6 63.4 59 59 56.4C55 57.4 50.6 61 47 63C43 65 38 66 33 67Z" fill="url(#${body})"/>
<!-- belly shade, thigh and fur lights -->
<path d="M33 67C38 66 43 65 47 63C50.6 61 55 57.4 59 56.4L59 62L57 70H33Z" fill="#0c0e3c" opacity=".5"/>
<path d="M42 56C48 50 54 42 62 37C60 44 54 52 44 60Z" fill="#6a7af0" opacity=".3"/>
<path d="M63 33C70 32 74.4 37 74 45C73.4 51 71.4 55 69 59C65 59 61.6 58 59.4 56.2C57.2 50 58.6 40 63 33Z" fill="#5666dc" opacity=".42"/>
<path d="M63 33C58.6 40 57.2 50 59.4 56.2" stroke="#0c0e3c" stroke-width=".9" fill="none" opacity=".55"/>
<path d="M62 35C58.4 41 57.6 49 59 54" stroke="#9db4ff" stroke-width=".5" fill="none" opacity=".7"/>
<path d="M59.4 56.2C63.4 59 67.2 61 68.4 64M69.6 59.4C70.6 61.4 70.8 63 70.6 64.6" stroke="#0c0e3c" stroke-width=".8" fill="none" opacity=".5"/>
<ellipse cx="59.8" cy="56" rx="1.6" ry="1.2" fill="#8aa4f0" opacity=".45"/>
<!-- rim light along back and the back of the hind leg -->
<path d="M30 59.6C36 58 42 50 48 44C54 37 60 31.8 66 31.4C71 31.6 75 36 75 44C74.5 50 72.8 54 72 59C71.6 61.5 73 63 73 64.6C72.8 66.6 71.8 68 71.6 70" stroke="#cfe0ff" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".95"/>
<g stroke="#8a9cff" stroke-width=".45" stroke-linecap="round" fill="none" opacity=".5"><path d="M38 60l3-2M45 55l3-2.4M52 49l3-2.6M58 43l3-2.4M66 37l1.4 2.4M70 47l-1.4 2.6M50 58l2.4-1.6M42 62l2.4-1.4"/></g>
<ellipse cx="45" cy="71.4" rx="32" ry="1.6" fill="#0a0c2a" opacity=".5"/>
<!-- near hind paw -->
<path d="M62.6 69.6H71.4M64.6 67.8L64.2 70.4M66.4 67.2L66.4 70.4M68.2 66.8L68.6 70.4" stroke="#0a0c30" stroke-width=".4" opacity=".7"/>
<path d="M63 68.6C64.6 67.6 66.4 67.2 67.8 66.4" stroke="#9db4ff" stroke-width=".6" fill="none" opacity=".85"/>
<!-- near forelimb stretched ahead -->
<path d="M31 62C35 66 36 69 32 70.6H10C5 70.6 4.5 66.4 9.5 66.4H16C22 66.4 26 64 28 61Z" fill="#20267c"/>
<path d="M10 70.6C5 70.6 4.5 66.4 9.5 66.4" stroke="#b5ccff" stroke-width=".7" fill="none" opacity=".9"/>
<path d="M9 68.5H12M12.6 67.2V70M16 67V70" stroke="#0e103c" stroke-width=".4" opacity=".7"/>
<path d="M14 66C20 66 26 64 30 61" stroke="#8aa4f0" stroke-width=".6" fill="none" opacity=".6"/>
<!-- head -->
<g transform="translate(21 68) scale(1.16) translate(-21 -68)">
<path d="M12 65C11 62 13 58.5 17 57L17.4 49.5L22 54.6C24 54 26 54 28 54.8L30.4 48.4L32 57C33.5 60 33 64 29.5 66.5C24 68 16 68 12 65Z" fill="url(#${body})"/>
<path d="M17.8 51.5L21.2 55.2L18.4 56Z" fill="#7a3a6a" opacity=".85"/>
<path d="M30 51.2L30.8 56L28 55Z" fill="#7a3a6a" opacity=".85"/>
<path d="M12.2 64.6C11 62 13 58.6 17 57L17.4 49.7L21.8 54.4" stroke="#d6e4ff" stroke-width=".9" fill="none" stroke-linecap="round"/>
<path d="M22.6 54.2C24.6 53.8 26.6 54 28.2 54.8L30.4 48.6L31.9 56.6" stroke="#9db4ff" stroke-width=".7" fill="none" stroke-linecap="round" opacity=".9"/>
<!-- face -->
<path d="M13 64.4C13.4 61.4 15 59.6 17 59C16.4 61 16.8 63.5 19 65C17 66 14.6 65.8 13 64.4Z" fill="#3c46b6" opacity=".7"/>
<path d="M17.6 59.6C19.4 58.4 22 58.6 23.4 60.2C21.8 61.6 19.2 61.6 17.6 59.6Z" fill="#e8f27a"/>
<path d="M20.5 58.8C20.9 59.6 20.9 60.6 20.5 61.4C20.1 60.6 20.1 59.6 20.5 58.8Z" fill="#0a0c30"/>
<path d="M17.6 59.6C19.4 58.4 22 58.6 23.4 60.2" stroke="#fff6b0" stroke-width=".4" fill="none"/>
<path d="M25 59.8C26.4 59.4 28 59.9 28.8 60.9C27.4 61.8 25.8 61.4 25 59.8Z" fill="#c7e86a" opacity=".85"/>
<path d="M12.2 64.6L13.6 63.6L14.8 64.8Z" fill="#e48aa8"/>
<path d="M13 65.6C14 66.6 15.4 66.6 16.4 66" stroke="#0a0c30" stroke-width=".4" fill="none"/>
<g stroke="#d6e4ff" stroke-width=".3" opacity=".8" fill="none"><path d="M15 64.2C10 63 7 63.4 5.5 64.4M15.4 65C11 65.4 8 66.6 7 68M16 63.6C12 61.6 9 61 7 61.4"/></g>
<path d="M25 57.6C28 57 30 59 31 61.6" stroke="#0e1244" stroke-width=".6" fill="none" opacity=".6"/>
</g>

<!-- bottom: darkness and foliage in the foreground -->
<rect y="70" width="100" height="100" fill="url(#${shade})"/>
<path d="M0 118C10 112 22 116 30 126C34 140 30 156 22 170H0Z" fill="#0a1236"/>
<path d="M0 126C8 124 16 130 16 140" stroke="#2f6aa0" stroke-width=".8" fill="none" opacity=".6"/>
<path d="M62 124C70 118 82 120 90 130C94 142 90 156 84 170H58C64 156 66 140 62 124Z" fill="#0e1a4a"/>
${leaf(88, 130, 34, 8, -20, "#14507a")}${leaf(72, 140, 28, 7, 10, "#0f3a66")}
`;
};
