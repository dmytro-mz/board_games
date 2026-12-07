// Card 2: Fish. A salmon leaping at the foot of a waterfall between a dark cliff and a sunlit one; the pool below goes
// down into blue water. The fish is built along a curved spine so its bend stays believable.
export const art = (K) => {
  const id = (n) => K.uid(n);
  const wallL = id("wl"), wallR = id("wr"), fall = id("fa"), pool = id("po"), mist = id("mi"), back = id("bk"), tailg = id("tl"), sun = id("su"), shd = id("sd");

  // ---- the spine of the fish: head (u = 0) to tail root (u = 1)
  const Pt = [26, 28, 38, 27, 52, 44, 59, 76].map((v, i) => (i % 2 ? 56 + (v - 56) * 1.1 : 46 + (v - 46) * 1.1));
  const spine = (u) => {
    const v = 1 - u;
    const x = v ** 3 * Pt[0] + 3 * v * v * u * Pt[2] + 3 * v * u * u * Pt[4] + u ** 3 * Pt[6];
    const y = v ** 3 * Pt[1] + 3 * v * v * u * Pt[3] + 3 * v * u * u * Pt[5] + u ** 3 * Pt[7];
    const dx = 3 * v * v * (Pt[2] - Pt[0]) + 6 * v * u * (Pt[4] - Pt[2]) + 3 * u * u * (Pt[6] - Pt[4]);
    const dy = 3 * v * v * (Pt[3] - Pt[1]) + 6 * v * u * (Pt[5] - Pt[3]) + 3 * u * u * (Pt[7] - Pt[5]);
    const l = Math.hypot(dx, dy);
    return { x, y, tx: dx / l, ty: dy / l, nx: dy / l, ny: -dx / l }; // n = dorsal side
  };
  const prof = [[0, 0], [0.015, 1.5], [0.05, 3.2], [0.14, 5.2], [0.3, 7.4], [0.48, 6.6], [0.68, 4.4], [0.8, 2.6], [0.9, 1.7], [1, 1.5]];
  const width = (u) => {
    for (let i = 1; i < prof.length; i++) if (u <= prof[i][0]) { const [a, b] = [prof[i - 1], prof[i]]; const t = (u - a[0]) / (b[0] - a[0]); return 1.1 * (a[1] + (b[1] - a[1]) * (t * t * (3 - 2 * t) * 0.6 + t * 0.4)); }
    return 1.65;
  };
  const at = (u, f, wd = 0.82, wv = 1.12) => { // f in -1 (belly) .. 1 (back)
    const s = spine(u), w = width(u) * (f > 0 ? wd : wv);
    return [s.x + s.nx * f * w, s.y + s.ny * f * w];
  };
  const N = 26, us = Array.from({ length: N + 1 }, (_, i) => (i / N) ** 0.9);
  const fmt = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  const poly = (a, b, u0 = 0, u1 = 1) => {
    const arr = us.filter((u) => u >= u0 && u <= u1);
    return `M${fmt(at(arr[0], a))}` + arr.slice(1).map((u) => `L${fmt(at(u, a))}`).join("") + arr.slice().reverse().map((u) => `L${fmt(at(u, b))}`).join("") + "Z";
  };
  const line = (f, u0, u1, n = 16) => `M${fmt(at(u0, f))}` + Array.from({ length: n }, (_, i) => `L${fmt(at(u0 + ((i + 1) / n) * (u1 - u0), f))}`).join("");

  // fins, in the frame of the spine
  const fp = (u, f, pts) => { const s = spine(u), b = at(u, f); return "M" + pts.map(([a, c]) => fmt([b[0] + s.tx * a + s.nx * c, b[1] + s.ty * a + s.ny * c])).join("L") + "Z"; };
  const fq = (u, f, m, qs) => { const s = spine(u), b = at(u, f); const e = (a, c) => fmt([b[0] + s.tx * a + s.nx * c, b[1] + s.ty * a + s.ny * c]); return `M${e(...m)}` + qs.map((q) => `Q${e(q[0], q[1])} ${e(q[2], q[3])}`).join("") + "Z"; };
  const tail = (() => { const s = spine(1); const e = (a, c) => fmt([s.x + s.tx * a + s.nx * c, s.y + s.ty * a + s.ny * c]); return `M${e(-4, 1.8)}C${e(0, 3.4)} ${e(4, 7)} ${e(11, 10.5)}C${e(8.6, 6)} ${e(7, 2)} ${e(7.4, 0)}C${e(7, -2) } ${e(8.6, -6)} ${e(11, -10.5)}C${e(4, -7)} ${e(0, -3.4)} ${e(-4, -1.8)}Z`; })();
  const tailRays = (() => { const s = spine(1); const e = (a, c) => fmt([s.x + s.tx * a + s.nx * c, s.y + s.ty * a + s.ny * c]); return [-8, -5, -2.4, 0, 2.4, 5, 8].map((c) => `M${e(-1, c * 0.2)}L${e(c === 0 ? 7.4 : 10.5 - Math.abs(c) * 0.15, c * 1.25)}`).join(""); })();
  const spots = [[0.2, 0.55], [0.26, 0.4], [0.3, 0.68], [0.35, 0.5], [0.4, 0.62], [0.44, 0.38], [0.48, 0.58], [0.53, 0.45], [0.58, 0.55], [0.63, 0.4], [0.68, 0.5], [0.24, 0.25], [0.37, 0.27], [0.5, 0.3], [0.6, 0.25], [0.75, 0.35], [0.3, 0.9], [0.45, 0.85], [0.56, 0.82]].map(([u, f]) => { const p = at(u, f); return `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r=".55"/>`; }).join("");
  const eye = at(0.07, 0.3), tip = at(0, 0), mouthEnd = at(0.075, -0.3);
  const gill = `M${fmt(at(0.13, 0.9))}C${fmt(at(0.185, 0.55))} ${fmt(at(0.195, -0.4))} ${fmt(at(0.15, -0.95))}`;
  const gill2 = `M${fmt(at(0.115, 0.85))}C${fmt(at(0.16, 0.5))} ${fmt(at(0.165, -0.4))} ${fmt(at(0.13, -0.9))}`;

  // droplets
  const drop = (x, y, r, o = 0.9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${o}"/>`;
  const frond = (x, y, a, l, c) => { let d = `M0 0C-1 -${l * 0.5} 0 -${l * 0.9} 1 -${l}`; for (let i = 0; i < 7; i++) { const t = (i + 1) / 8, yy = (-l * t).toFixed(0), w = ((1 - t) * 6 + 1.2).toFixed(0); d += `M0 ${yy}l${-w} -3M0 ${yy}l${w} -3`; } return `<path transform="translate(${x} ${y}) rotate(${a})" d="${d}" stroke="${c}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`; };

  return (`<defs>
<linearGradient id="${wallL}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b4f9a"/><stop offset=".6" stop-color="#3b2d6e"/><stop offset="1" stop-color="#241d52"/></linearGradient>
<linearGradient id="${wallR}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1b455"/><stop offset=".55" stop-color="#d07a3a"/><stop offset="1" stop-color="#8f4a38"/></linearGradient>
<linearGradient id="${fall}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3feff"/><stop offset=".7" stop-color="#bfeaf2"/><stop offset="1" stop-color="#8fd6e6"/></linearGradient>
<linearGradient id="${pool}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fd8d4"/><stop offset=".12" stop-color="#2a9fb4"/><stop offset=".45" stop-color="#16688f"/><stop offset="1" stop-color="#0a2a5a"/></linearGradient>
<radialGradient id="${mist}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="${back}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8f4fb"/><stop offset="1" stop-color="#9db8d6"/></linearGradient>
<linearGradient id="${tailg}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b86b0"/><stop offset="1" stop-color="#3a4f84"/></linearGradient>
<radialGradient id="${sun}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff5c0" stop-opacity=".9"/><stop offset="1" stop-color="#fff5c0" stop-opacity="0"/></radialGradient>
<linearGradient id="${shd}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#041a3a" stop-opacity="0"/><stop offset="1" stop-color="#041a3a" stop-opacity=".55"/></linearGradient>
</defs>
<rect width="100" height="170" fill="#f6e2ac"/>
<!-- cliffs -->
<path d="M0 0H36L34 22L38 40L32 60L36 90H0Z" fill="url(#${wallL})"/>
<path d="M0 0H18L20 20L12 38L18 58L8 78L0 82Z" fill="#8c6ec0" opacity=".55"/>
<path d="M36 0L34 22L38 40L32 60L36 90" stroke="#b9a3ea" stroke-width="1.2" fill="none" opacity=".6"/>
<path d="M66 0H100V92H70L72 66L66 46L70 24Z" fill="url(#${wallR})"/>
<path d="M66 0L70 24L66 46L72 66L70 92" stroke="#ffe3a0" stroke-width="1.4" fill="none" opacity=".7"/>
<path d="M78 8L88 20L82 34L92 44M74 52L86 60L80 74" stroke="#a45a30" stroke-width="1" fill="none" opacity=".5"/>
<!-- the fall -->
<path d="M36 0H66L69 12L62 20L70 92H34L38 40L34 22Z" fill="#dff8fb"/>
<path d="M36 6H66L68 62L66 92H36Z" fill="url(#${fall})"/>
<g stroke-linecap="round" fill="none"><path d="M41 6V80M47 6V84M53 4V86M59 6V82M64 8V78" stroke="#fff" stroke-width="1.6" opacity=".85"/><path d="M44 10V84M50 8V80M56 10V84M62 6V80" stroke="#7cc8de" stroke-width="1.2" opacity=".6"/></g>
<path d="M36 0H66V10C56 14 46 14 36 10Z" fill="#fff" opacity=".7"/>
<circle cx="88" cy="22" r="14" fill="url(#${sun})"/>
<!-- pool -->
<path d="M0 86H100V170H0Z" fill="url(#${pool})"/>
<path d="M0 88C14 85 26 90 38 87S60 85 70 87S90 89 100 86" stroke="#eafffa" stroke-width="1" fill="none" opacity=".7"/>
<g fill="none" stroke="#d8fbf5" stroke-linecap="round" opacity=".5"><path d="M4 94q8 -2 16 0t16 0M60 96q8 -2 16 0t14 0M30 102q10 -2 20 0t18 0" stroke-width=".9"/></g>
<!-- foam and mist at the foot -->
<ellipse cx="52" cy="86" rx="24" ry="8" fill="url(#${mist})"/>
<g fill="#fff"><ellipse cx="42" cy="86" rx="7" ry="2.4" opacity=".95"/><ellipse cx="54" cy="87.5" rx="8" ry="2.6" opacity=".95"/><ellipse cx="64" cy="86" rx="5" ry="2" opacity=".9"/><ellipse cx="34" cy="88" rx="4" ry="1.5" opacity=".8"/></g>
<!-- the fish -->
<path d="${tail}" fill="url(#${tailg})"/>
<path d="${tailRays}" stroke="#25346a" stroke-width=".5" fill="none" opacity=".6"/>
<path d="${fq(0.62, 0.7, [-3, 0], [[-1, 6, 4.4, 7.4], [5.2, 4, 3.6, 0]])}" fill="#4d6aa6"/>
<path d="${fq(0.8, 0.8, [-1.6, 0], [[0, 3.4, 3.2, 2.4], [3, 1.2, 2.8, 0]])}" fill="#2f4a86"/>
<path d="${fq(0.7, -0.75, [-3, 0], [[-1, -5, 3.5, -6], [5.6, -3.4, 3.4, 0]])}" fill="#b6c8e2"/>
<path d="${fq(0.46, -0.85, [-2, 0], [[0, -4.6, 3.6, -5.6], [4.4, -3, 3, 0]])}" fill="#c5d4ea"/>
<path d="${poly(1, -1)}" fill="#7f9ec8"/>
<path d="${poly(0.2, -1)}" fill="url(#${back})"/>
<path d="${poly(-0.1, -1)}" fill="#fff" opacity=".55"/>
<path d="${poly(1, 0.2)}" fill="#385a96" opacity=".95"/>
<path d="${poly(1, 0.55)}" fill="#1f356e" opacity=".8"/>
<path d="${poly(0.28, -0.1, 0.12, 0.92)}" fill="#e7a7b4" opacity=".35"/>
<path d="${line(0.12, 0.16, 0.9, 20)}" stroke="#f4fbff" stroke-width=".55" fill="none" opacity=".75"/>
<path d="${line(0.97, 0.05, 0.96, 20)}" stroke="#a9c4ec" stroke-width=".7" fill="none" opacity=".9"/>
<g fill="#16264f" opacity=".85">${spots}</g>
<path d="${gill}" stroke="#f8fdff" stroke-width=".9" fill="none" opacity=".95"/>
<path d="${gill2}" stroke="#4a6aa0" stroke-width=".6" fill="none" opacity=".7"/>
<path d="${fq(0.2, -0.55, [0, 0], [[3.4, -1.4, 8.6, -5.6], [5.8, -6.8, 1.6, -4.4]])}" fill="#d8e4f4" stroke="#8aa4cc" stroke-width=".4"/>
<path d="${fq(0.34, 1, [-2.4, 0], [[-.6, 7.2, 4.8, 8], [5.8, 4.4, 5.6, 0]])}" fill="#3e5c9c"/>
<path d="M${fmt(tip)}L${fmt(mouthEnd)}" stroke="#16264f" stroke-width=".7" stroke-linecap="round"/>
<circle cx="${eye[0].toFixed(1)}" cy="${eye[1].toFixed(1)}" r="1.9" fill="#e9eef8"/>
<circle cx="${eye[0].toFixed(1)}" cy="${eye[1].toFixed(1)}" r="1.45" fill="#0d1430"/>
<circle cx="${(eye[0] - 0.5).toFixed(1)}" cy="${(eye[1] - 0.5).toFixed(1)}" r=".5" fill="#fff"/>
<path d="${line(1, 0.012, 0.28, 8)}" stroke="#fff" stroke-width=".6" fill="none" opacity=".6"/>
<!-- spray -->
${drop(60, 70, 1.4)}${drop(66, 64, 1)}${drop(55, 80, 1.1)}${drop(70, 76, 1.2, 0.7)}${drop(63, 82, 1.5)}${drop(47, 60, .9, .6)}${drop(24, 40, 1, .7)}${drop(21, 46, .7, .6)}${drop(72, 58, .8, .7)}
<!-- underwater, below the pattern line -->
<rect y="84" width="100" height="86" fill="url(#${shd})"/>
<g fill="#fff" opacity=".35"><circle cx="40" cy="104" r="1.6"/><circle cx="44" cy="98" r="1"/><circle cx="58" cy="108" r="1.3"/><circle cx="66" cy="100" r="1"/><circle cx="48" cy="116" r="1"/></g>
<g fill="#0b2d5c" opacity=".6"><path d="M60 118C66 114 72 116 74 119C72 122 66 122 60 118ZM74 119l4 -2.4v4.8Z"/><path d="M50 128C54 125 58 126 60 128C58 131 54 131 50 128ZM60 128l3 -1.8v3.6Z"/></g>
<path d="M0 100C6 96 14 98 18 106C22 114 20 124 24 134L0 140Z" fill="#1b2556"/>
<path d="M0 100C6 96 14 98 18 106" stroke="#6b84d0" stroke-width="1" fill="none" opacity=".6"/>
<g>${frond(8, 140, 14, 30, "#3fa86a")}${frond(16, 148, -10, 24, "#2f8a58")}${frond(78, 118, 18, 26, "#3fa86a")}${frond(68, 122, -12, 18, "#2f8a58")}</g>
<g>${frond(3, 90, 22, 20, "#58c078")}${frond(10, 90, 44, 15, "#3fa86a")}${frond(14, 91, 66, 12, "#7ad090")}</g>
`).replace(/<!--.*?-->|\n/g, "");
};
