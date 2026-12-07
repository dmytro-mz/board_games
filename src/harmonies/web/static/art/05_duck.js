// Card 5: Duck. A mallard drake swimming on a calm lake in the morning light; a wooden barn on the far bank, an egret
// in the shallows, golden reeds in front.
export const art = (K) => {
  const id = (n) => K.uid(n);
  const sky = id("sk"), lake = id("lk"), grey = id("gr"), head = id("hd"), roof = id("rf"), shd = id("sd"), ches = id("ch"), clip = id("cl"), glow = id("gw");

  const bodyD = "M5 52C8 55 12 58 16.5 58.8C28 58 40 52 50 50.4C54 49.6 56 48 56.4 45C56.6 42 56.8 40 57 37L68.4 37C69.4 41.5 74 45 76.4 50C79.4 57 78 66 72 72C70 74 66 75.4 58 75.4L24 75.4C17 75 12 71 11.6 66.6C11.2 63.4 12.6 61.2 14.4 60.6C11 58.4 7.6 55.6 5 52Z";

  const ver = (() => { let d = ""; for (let r = 0; r < 4; r++) { const y = 69 + r * 2; d += `M${22 + (r % 2) * 2} ${y}q1.4 -.8 2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0`; } return d; })();
  const blade = (x, y, h, lean, c, w = 1.6) => `<path d="M${x} ${y}C${x + lean * 0.2} ${y - h * 0.5} ${x + lean * 0.7} ${y - h * 0.8} ${x + lean} ${y - h}C${x + lean * 0.7 + w} ${y - h * 0.8} ${x + w} ${y - h * 0.4} ${x + w * 1.4} ${y}Z" fill="${c}"/>`;
  const tree = (x, y, r, c1, c2) => `<rect x="${x - 0.6}" y="${y - r * 0.4}" width="1.2" height="${r * 0.9}" fill="#5a4a2a"/><circle cx="${x}" cy="${y - r}" r="${r}" fill="${c1}"/><circle cx="${x - r * 0.3}" cy="${y - r * 1.2}" r="${r * 0.6}" fill="${c2}"/>`;

  return (`<defs>
<linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f9dc8a"/><stop offset="1" stop-color="#fff3cf"/></linearGradient>
<linearGradient id="${lake}" gradientUnits="userSpaceOnUse" x1="0" y1="34" x2="0" y2="170"><stop offset="0" stop-color="#c5e8d4"/><stop offset=".1" stop-color="#8fd0d0"/><stop offset=".3" stop-color="#3f9db4"/><stop offset=".6" stop-color="#17688a"/><stop offset="1" stop-color="#0a3556"/></linearGradient>
<linearGradient id="${grey}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f1e8"/><stop offset=".55" stop-color="#e2dfd4"/><stop offset=".85" stop-color="#c4c1b6"/><stop offset="1" stop-color="#8a877d"/></linearGradient>
<linearGradient id="${ches}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9a5234"/><stop offset=".6" stop-color="#7a3a24"/><stop offset="1" stop-color="#4e2217"/></linearGradient>
<radialGradient id="${head}" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#46c07e"/><stop offset=".55" stop-color="#128a58"/><stop offset="1" stop-color="#0a4a46"/></radialGradient>
<linearGradient id="${roof}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e0643a"/><stop offset="1" stop-color="#a8402e"/></linearGradient>
<linearGradient id="${shd}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#03203a" stop-opacity="0"/><stop offset="1" stop-color="#03203a" stop-opacity=".55"/></linearGradient>
<radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c0" stop-opacity=".9"/><stop offset="1" stop-color="#fff6c0" stop-opacity="0"/></radialGradient>
<clipPath id="${clip}"><path d="${bodyD}"/></clipPath>
</defs>
<rect width="100" height="40" fill="url(#${sky})"/>
<circle cx="62" cy="12" r="22" fill="url(#${glow})"/>
<g fill="#fff" opacity=".8"><ellipse cx="14" cy="26" rx="11" ry="2.2"/><ellipse cx="74" cy="20" rx="9" ry="1.8"/></g>
<!-- far bank -->
<path d="M0 30C12 26 24 29 40 27C58 25 74 28 100 26V38H0Z" fill="#b9cf8a"/>
<path d="M0 33C20 30 36 33 54 31C72 29 88 32 100 30V40H0Z" fill="#d6dc84"/>
${tree(8, 31, 3.8, "#6aa05a", "#8cc070")}${tree(54, 31, 3.2, "#5a9450", "#80b868")}${tree(86, 32, 4, "#7aae5e", "#a0cc7a")}
<!-- barn -->
<g transform="translate(32 33) scale(.88)">
<path d="M-18 1L-1 -23L16 1Z" fill="url(#${roof})"/>
<path d="M-1 -23L16 1L8 1L-1 -12Z" fill="#8a3426" opacity=".5"/>
<path d="M-14 1V-6L-1 -17L12 -6V1Z" fill="#c99058"/>
<path d="M-9 1V-5M-5 1V-9M-1 1V-14M3 1V-10M7 1V-5" stroke="#8a5a30" stroke-width=".6"/>
<rect x="-5" y="-6" width="8" height="7" fill="#b8402c"/>
<path d="M-5 -6L3 1M3 -6L-5 1M-1 -6V1" stroke="#f1d9b0" stroke-width=".6"/>
<path d="M-18 1L-1 -23L16 1" stroke="#f4a070" stroke-width=".8" fill="none" opacity=".8"/>
<rect x="-14" y="1" width="26" height="1.2" fill="#6a4a2a" opacity=".5"/>
</g>
<g transform="translate(10 37)"><g stroke="#2a2a30" stroke-width=".5"><path d="M-1 0V6M1 0V6"/></g><path d="M0 -1C3 -3 2 -7 -1 -8C-2 -9 -1.4 -11 0 -11.6" stroke="#fff" stroke-width="1.1" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="-2" rx="3.4" ry="1.8" fill="#fff" transform="rotate(-24 0 -2)"/><path d="M0 -11.6L3.4 -11" stroke="#e8b030" stroke-width=".8"/></g>
<!-- the lake and the barn's reflection -->
<rect y="38" width="100" height="132" fill="url(#${lake})"/>
<path d="M20 38H52L50 52H22Z" fill="#c9684a" opacity=".22"/><path d="M26 38H46V58H26Z" fill="#c99058" opacity=".14"/>
<path d="M0 40C20 38 34 41 52 39S84 40 100 38" stroke="#fff6d0" stroke-width=".8" fill="none" opacity=".6"/>
<g fill="none" stroke="#e8fbf4" stroke-linecap="round" opacity=".35"><path d="M10 44q5 -1.4 10 0t10 0M60 46q5 -1.4 10 0t10 0M24 52q6 -1.6 12 0t12 0M52 56q6 -1.6 12 0t12 0M6 62q6 -1.6 12 0t12 0" stroke-width=".8"/></g>
<!-- the wake -->
<g fill="none" stroke="#f2fff8" stroke-linecap="round"><path d="M64 72C46 71 24 66 2 62M64 74C46 76 24 82 2 86" stroke-width=".9" opacity=".5"/><path d="M60 73C44 72 28 69 12 66M60 74C44 76 28 79 12 82" stroke-width=".5" opacity=".4"/></g>
<!-- the duck -->
<path d="${bodyD}" fill="url(#${grey})"/>
<g clip-path="url(#${clip})">
<path d="${ver}" stroke="#6b6a66" stroke-width=".4" fill="none" opacity=".5"/>
<path d="M2 47H18C19 56 22 62 22 80H2Z" fill="#ecebe0"/>
<path d="M10.6 62.6C13 60.4 16 60.6 18 62C19 66 18.4 70 17 74L12.4 74C10.6 70 10 66 10.6 62.6Z" fill="#26262c"/>
<path d="M5 52C8 55 12 58 16.5 58.8L20 56L14 50Z" fill="#dcdace"/>
<path d="M55 44C59 50 55 56 58.4 62C60.4 66.6 57.4 70 58.4 80H90V44Z" fill="url(#${ches})"/>
<path d="M50 24H80V41C68 44.4 60 44.4 50 41Z" fill="url(#${head})"/>
<path d="M53 40.4C59 43.6 67 43.6 73 40.4V44.4C67 47.4 59 47.4 53 44.4Z" fill="#faf8f0"/>
<path d="M0 70H90V78H0Z" fill="#3a3a30" opacity=".18"/>
<path d="M63 51C68 49 73 50 77 55" stroke="#f0b090" stroke-width="1.3" fill="none" opacity=".5"/>
<path d="M60 56c1.6 -1.2 3.2 -1.2 4 0M63 61c1.6 -1.2 3.2 -1.2 4 0M61 66c1.6 -1.2 3.2 -1.2 4 0M67 57c1.6 -1.2 3.2 -1.2 4 0" stroke="#4e2217" stroke-width=".5" fill="none" opacity=".55"/>
</g>
<path d="M16.5 58.8C28 58 40 52 50 50.4C54 49.6 56 48 56.4 45" stroke="#fff" stroke-width=".9" fill="none" opacity=".7"/>
<!-- folded wing -->
<path d="M56 56C50 52.4 38 54 22 62.4C32 68 46 68.4 54 65C58.4 62.6 58.6 58.6 56 56Z" fill="#9b8671"/>
<path d="M56 56C50 52.4 38 54 22 62.4" stroke="#cdbea6" stroke-width=".9" fill="none" opacity=".9"/>
<path d="M52 56C44 55 34 58 27 62M54 59.6C46 59.6 38 61.6 30 64.4M54 62.6C48 63 42 64 36 66" stroke="#5e4a38" stroke-width=".6" fill="none" opacity=".65"/>
<path d="M32 66.6C38 68 45 68 51 66.4" stroke="#2c4ea8" stroke-width="1.8" fill="none" stroke-linecap="round"/>
<path d="M32 65.2C38 66.6 45 66.6 51 65M32.4 68.2C38 69.6 45 69.6 50.6 68" stroke="#f8f6ee" stroke-width=".75" fill="none"/>
<!-- tail curls -->
<path d="M17.4 59C13.4 56.4 11.4 52.8 12.4 50C13.4 47.6 16.6 47.8 16.8 50.2" stroke="#16161c" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<path d="M20 58.4C17.6 56.2 17 53.6 18.6 52" stroke="#16161c" stroke-width="1.5" fill="none" stroke-linecap="round"/>
<!-- head -->
<g transform="translate(-3.6 0)">
<circle cx="65.4" cy="34" r="6.6" fill="url(#${head})"/>
<path d="M60 31C61.6 28 65 27 68 27.6" stroke="#b8f4cc" stroke-width="1" fill="none" opacity=".85" stroke-linecap="round"/>
<path d="M70.2 31.2C73.6 30.4 77 30.8 78.2 32.4C78.8 33.4 78.4 34.6 77.4 35C74.6 36.2 72 36.2 70 35.4Z" fill="#e9c72a"/>
<path d="M70.8 31.6C74 30.8 76.6 31 77.8 32.2" stroke="#fff3a0" stroke-width=".7" fill="none" opacity=".85"/>
<path d="M70.4 34.4C73.6 35.2 76 34.8 78 33.6" stroke="#8a7410" stroke-width=".55" fill="none"/>
<ellipse cx="77.7" cy="33.4" rx="1" ry="1.4" fill="#3a3210"/>
<circle cx="73.6" cy="32.2" r=".45" fill="#6a5a10"/>
<circle cx="67.4" cy="32.4" r="1.3" fill="#14100a"/><circle cx="67.8" cy="31.9" r=".42" fill="#fff"/>
</g>
<!-- water over the hull, ripples at the waterline -->
<path d="M0 74C12 73.2 22 75 36 74S58 73 70 74C76 74.6 82 74 86 73.4V100H0Z" fill="url(#${lake})"/>
<path d="M2 74.4C14 73.6 24 75.4 38 74.4S58 73.4 72 74.4C77 74.8 82 74.4 85 73.8" stroke="#e8fff6" stroke-width=".9" fill="none" opacity=".75"/>
<g fill="none" stroke="#f2fff8" stroke-linecap="round" opacity=".5"><ellipse cx="40" cy="76" rx="37" ry="3.4" stroke-width=".7"/><ellipse cx="40" cy="77.4" rx="44" ry="5" stroke-width=".5" opacity=".6"/><path d="M68 75.6q5 -1 9 0" stroke-width=".8"/></g>
<g transform="translate(0 111) scale(1 -.5)" opacity=".2"><path d="${bodyD}" fill="#0b3a48"/></g>
<g fill="none" stroke="#bfeee4" stroke-linecap="round" opacity=".4"><path d="M16 84h12M34 87h18M56 85h14M24 91h10M46 93h14" stroke-width=".8"/></g>
<rect y="84" width="100" height="86" fill="url(#${shd})"/>
<!-- reeds in front -->
${blade(2, 170, 52, 6, "#c9a32a", 2)}${blade(8, 170, 62, -4, "#e0bc3a", 2.2)}${blade(15, 170, 44, 7, "#a8862a", 1.8)}${blade(22, 170, 36, -6, "#d8b030", 1.8)}
${blade(60, 170, 48, -5, "#c9a32a", 2)}${blade(68, 170, 66, 5, "#e0bc3a", 2.2)}${blade(74, 170, 52, -6, "#a8862a", 2)}${blade(80, 170, 42, 4, "#d8b030", 1.8)}
<path d="M69 106v-8M13 108v-7" stroke="#6a4426" stroke-width="2.6" stroke-linecap="round"/>
`).replace(/<!--.*?-->|\n/g, "");
};
