// Card 1: Manta Ray. Seen from below, gliding up through sunlit water over a reef: the pale underside shows the wide
// terminal mouth between the cephalic fins and five gill slits on each side.
export const art = (K) => {
  const id = (n) => K.uid(n);
  const sea = id("se"), beam = id("bm"), belly = id("bl"), edge = id("ed"), clip = id("cp"), rock = id("rk"), fin = id("fn"), halo = id("ha"), shd = id("sd");

  // right half of the ray, front to rear; the left half mirrors it
  const P = [[0, -22.5], [26, -17], [44, 8], [18, 14], [3.5, 26]];
  const C = [[7, -23.5, 17, -22.5], [34, -11, 41, -2], [36, 6, 26, 7.5], [11, 19, 7, 22]];
  const f = (n) => +n.toFixed(1);
  let d = `M0 -22.5`;
  C.forEach((c, i) => { d += `C${c[0]} ${c[1]} ${c[2]} ${c[3]} ${P[i + 1][0]} ${P[i + 1][1]}`; });
  d += `L0 27L-3.5 26`;
  for (let i = C.length - 1; i >= 0; i--) { const c = C[i]; d += `C${-c[2]} ${c[3]} ${-c[0]} ${c[1]} ${-P[i][0]} ${P[i][1]}`; }
  d += "Z";

  const slits = (s) => [0, 1, 2, 3, 4].map((i) => {
    const y = -8 + i * 3.7, x = 6.4 + i * 1.1;
    return `M${s * x} ${f(y)}q${s * 3.8} ${f(-0.6 + i * 0.5)} ${s * (6.6 - i * 0.6)} ${f(2.6 + i * 0.3)}`;
  }).join("");
  const ribs = [-1, 1].map((s) => [0, 1, 2, 3].map((i) => `M${s * 5} ${-12 + i * 5}Q${s * (18 + i * 4)} ${-16 + i * 5} ${s * (30 + i * 3)} ${-8 + i * 7 - i * 1.5}`).join("")).join("");
  const spots = [[-4, 12, 1.5], [3, 14, 1.2], [-8, 9, 1], [9, 10, 1.3], [0, 17, 1.4], [-11, 14, 1], [12, 14, .9], [-2, 8, .9], [5, 6.5, .8], [-6, 19, .8], [6, 19, .9]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("");

  // schooling fish (tiny, far)
  const fish = (x, y, k, a) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><path d="M-4 0C-2 -2 2 -2 4 0C2 2 -2 2 -4 0ZM-4 0L-7 -2.4V2.4Z" fill="#cfe8f6"/></g>`;
  const kelp = (x, y, h, c, w = 2.6) => `<path d="M${x} ${y}C${x - 7} ${y - h * 0.3} ${x + 7} ${y - h * 0.6} ${x - 1} ${y - h}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  const frond = (x, y, a, h, c) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0C-3 -${h * 0.5} -2 -${h * 0.8} 0 -${h}C2 -${h * 0.8} 3 -${h * 0.5} 0 0Z" fill="${c}"/></g>`;

  return (`<defs>
<linearGradient id="${sea}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bff1f4"/><stop offset=".12" stop-color="#5cc7e0"/><stop offset=".4" stop-color="#2380bb"/><stop offset=".7" stop-color="#14508c"/><stop offset="1" stop-color="#0a2850"/></linearGradient>
<linearGradient id="${beam}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
<radialGradient id="${belly}" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="#e9ecf2"/><stop offset="1" stop-color="#9fb0d2"/></radialGradient>
<linearGradient id="${fin}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8dff0"/><stop offset="1" stop-color="#6d80b0"/></linearGradient>
<radialGradient id="${halo}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#eaffff" stop-opacity=".55"/><stop offset="1" stop-color="#eaffff" stop-opacity="0"/></radialGradient>
<linearGradient id="${rock}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5f9e"/><stop offset="1" stop-color="#1b2150"/></linearGradient>
<linearGradient id="${shd}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06193a" stop-opacity="0"/><stop offset=".3" stop-color="#06193a" stop-opacity=".45"/><stop offset="1" stop-color="#06193a" stop-opacity=".6"/></linearGradient>
<clipPath id="${clip}"><path d="${d}"/></clipPath>
</defs>
<rect width="100" height="170" fill="url(#${sea})"/>
<!-- light from the surface -->
<g fill="url(#${beam})"><path d="M-6 0H14L52 130H20Z" opacity=".7"/><path d="M26 0H38L70 120H44Z" opacity=".5"/><path d="M56 0H66L98 110H76Z" opacity=".55"/></g>
<ellipse cx="46" cy="55" rx="46" ry="42" fill="url(#${halo})"/>
<g fill="none" stroke="#fff" stroke-linecap="round" opacity=".5"><path d="M0 6q8 -3 16 0t16 0t16 0t16 0t16 0t16 0" stroke-width="1.2"/><path d="M-6 13q8 -3 16 0t16 0t16 0t16 0t16 0t16 0" stroke-width=".8" opacity=".7"/><path d="M4 22q8 -2 14 0t14 0t14 0t14 0" stroke-width=".6" opacity=".5"/></g>
${fish(86, 40, 1, 20)}${fish(80, 46, 0.8, 14)}${fish(90, 50, 0.9, 24)}${fish(10, 90, 0.9, -10)}${fish(16, 94, 0.7, -5)}
<g fill="#fff"><circle cx="12" cy="34" r="1.6" opacity=".35"/><circle cx="15" cy="28" r="1" opacity=".4"/><circle cx="9" cy="42" r="1.1" opacity=".3"/><circle cx="70" cy="86" r="1.2" opacity=".3"/><circle cx="73" cy="78" r="1.8" opacity=".3"/><circle cx="68" cy="70" r=".9" opacity=".35"/></g>
<!-- reef -->
<path d="M0 84C6 78 14 76 18 82C21 88 24 96 30 104L0 112Z" fill="url(#${rock})"/>
<path d="M0 92C8 86 14 90 18 98C20 102 22 106 26 110H0Z" fill="#2a3170"/>
<path d="M0 84C5 79 12 77 17 82" stroke="#9aa8e8" stroke-width="1" fill="none" opacity=".6"/>
${kelp(5, 112, 44, "#2c9a78", 3)}${kelp(13, 114, 30, "#3fb386", 2.4)}${kelp(26, 116, 24, "#2c9a78", 2)}
${kelp(66, 118, 30, "#3fb386", 2.4)}${kelp(72, 118, 40, "#2c9a78", 3)}
<g>${frond(54, 128, -30, 20, "#f08a5a")}${frond(70, 126, 14, 22, "#f6a65a")}${frond(58, 126, 0, 16, "#e46a6a")}</g>
<path d="M46 170V128C50 118 58 114 68 116C78 116 84 122 84 132V170Z" fill="url(#${rock})"/><path d="M52 124C58 119 66 118 72 120" stroke="#9aa8e8" stroke-width="1" fill="none" opacity=".5"/>
<g stroke-linecap="round" fill="none"><path d="M60 126C58 112 54 104 50 96M58 112C60 104 62 98 61 90M64 124C68 110 70 104 76 96M70 112C74 106 80 104 82 98M54 106C52 102 52 98 50 94" stroke="#f0b03c" stroke-width="3.6"/>
<path d="M60 126C58 112 54 104 50 96M58 112C60 104 62 98 61 90M64 124C68 110 70 104 76 96M70 112C74 106 80 104 82 98" stroke="#ffe08a" stroke-width="1.2" opacity=".8"/></g>
<g fill="#ffe9a6"><circle cx="50" cy="94" r="1.8"/><circle cx="61" cy="89" r="1.8"/><circle cx="76" cy="95" r="1.8"/><circle cx="82" cy="97" r="1.6"/></g>
<!-- the ray -->
<g transform="translate(37 59) rotate(-24) scale(.85)">
<path d="M-1.7 25C-1 40 3 52 1.2 66" stroke="#7d8db8" stroke-width="2.8" fill="none" stroke-linecap="round"/>
<path d="M-.7 28C0 42 3.4 52 1.4 65" stroke="#dfe6f4" stroke-width="1" fill="none" stroke-linecap="round" opacity=".8"/>
<path d="M-8 -22C-10 -28 -13 -31 -18 -32C-15 -29 -14 -25 -13.5 -21.5Z" fill="url(#${fin})"/>
<path d="M8 -22C10 -28 13 -31 18 -32C15 -29 14 -25 13.5 -21.5Z" fill="url(#${fin})"/>
<path d="${d}" fill="url(#${belly})"/>
<g clip-path="url(#${clip})">
<path d="${d}" fill="none" stroke="#4d62a0" stroke-width="9" opacity=".55"/>
<path d="${d}" fill="none" stroke="#2a3a78" stroke-width="3" opacity=".5"/>
<path d="M-46 8C-34 6 -26 8 -14 17L0 28L14 17C26 8 34 6 46 8V30H-46Z" fill="#8d9fcb" opacity=".35"/>
<path d="${ribs}" stroke="#7e92c4" stroke-width=".7" fill="none" opacity=".5"/>
<ellipse cx="0" cy="-2" rx="9" ry="19" fill="#fffdf4" opacity=".6"/>
<g fill="#4a5784" opacity=".7">${spots}</g>
</g>
<path d="${slits(1)}${slits(-1)}" stroke="#3a4678" stroke-width=".95" fill="none" stroke-linecap="round"/>
<path d="M-6.6 -21.6Q0 -24 6.6 -21.6Q6.2 -18 0 -17.2Q-6.2 -18 -6.6 -21.6Z" fill="#363e72"/>
<path d="M-5.6 -17.8Q0 -16 5.6 -17.8" stroke="#aebbe4" stroke-width=".7" fill="none"/>
<path d="M-5.6 -19.6Q0 -21 5.6 -19.6" stroke="#5a69a0" stroke-width=".6" fill="none"/>
<circle cx="-2.6" cy="-23" r=".6" fill="#38406e"/><circle cx="2.6" cy="-23" r=".6" fill="#38406e"/>
<path d="M0 -22.5C7 -23.5 17 -22.5 26 -17C34 -11 41 -2 44 8" stroke="#fff" stroke-width="1.2" fill="none" opacity=".7"/>
<path d="M0 -22.5C-7 -23.5 -17 -22.5 -26 -17" stroke="#fff" stroke-width="1.2" fill="none" opacity=".8"/>
</g>
<!-- foreground weed and haze -->
<rect y="84" width="100" height="86" fill="url(#${shd})"/>
${kelp(2, 170, 90, "#1f7a62", 3.4)}${kelp(10, 170, 70, "#2c9a78", 2.8)}${kelp(82, 170, 80, "#1f7a62", 3.2)}
`).replace(/<!--.*?-->|\n/g, "");
};
