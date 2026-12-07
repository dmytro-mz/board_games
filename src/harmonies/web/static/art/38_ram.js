// Card 38: Ram. A white woolly mountain ram with big curled golden horns, seen from the front on a rocky ledge among snowy peaks.
export const art = (K) => {
  const g = (n) => K.uid(n);
  const sky = g("rs"), hornG = g("rh"), wool = g("rw"), face = g("rf"), rockT = g("rt"), rockF = g("rr"), peakA = g("ra"), peakB = g("rb"), mist = g("rm"), valley = g("rv");
  const rnd = (i) => { const a = Math.sin(i * 91.17 + 2.3) * 43758.5453; return a - Math.floor(a); };
  const f = (n) => String(+n.toFixed(1));

  // a spiral horn as a tube: centre, start/end radius, turns, start angle (deg), direction, widths
  const horn = (cx, cy, R0, R1, turns, st, dir, w0, w1) => {
    const N = 24, P = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, th = ((st + dir * turns * 360 * t) * Math.PI) / 180, r = R0 + (R1 - R0) * t;
      P.push([cx + r * Math.cos(th), cy + r * Math.sin(th), w0 + (w1 - w0) * Math.pow(t, 0.8)]);
    }
    const side = (sgn) => P.map((p, i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      return [p[0] - dy * p[2] * 0.5 * sgn, p[1] + dx * p[2] * 0.5 * sgn];
    });
    const o = side(1), n = side(-1), hi = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; return [p[0] + dy * p[2] * 0.22 * dir, p[1] - dx * p[2] * 0.22 * dir]; });
    const pts = (L) => L.map((p) => `${f(p[0])} ${f(p[1])}`).join("L");
    const body = `M${pts(o)}L${pts(n.slice().reverse())}Z`;
    let rings = "";
    for (let i = 3; i < N - 1; i += 2) rings += `M${f(o[i][0])} ${f(o[i][1])}L${f(n[i][0])} ${f(n[i][1])}`;
    return `<path d="${body}" fill="url(#${hornG})"/><path d="${rings}" stroke="#6a3a14" stroke-width=".55" opacity=".7" fill="none"/><path d="M${pts(hi.slice(1, N - 3))}" stroke="#ffe9a0" stroke-width=".8" fill="none" opacity=".75" stroke-linecap="round"/><path d="M${pts(o.slice(0, N - 2))}" stroke="#7a3f12" stroke-width=".5" fill="none" opacity=".6"/>`;
  };

  // fleece: layered S-curved tufts that hang over each other, wider towards the chest
  const tuft = (x, y, w, h, sk, fill) => `<path d="M${f(x - w)} ${f(y)}C${f(x - w * 1.05)} ${f(y + h * 0.45)} ${f(x - w * 0.3)} ${f(y + h * 0.78)} ${f(x + sk)} ${f(y + h)}C${f(x + w * 0.2)} ${f(y + h * 0.6)} ${f(x + w * 1.05)} ${f(y + h * 0.42)} ${f(x + w)} ${f(y)}Z" fill="${fill}"/>`;
  const shade = ["#8fa7d0", "#a3b8da", "#b5c8e4"], lite = ["#e9f0fa", "#f6f9fe", "#ffffff"];
  let fleece = "", lines = "";
  const rows = [[73, 17.5], [67.5, 18], [62, 16.5], [56.5, 14], [51, 11]];
  rows.forEach(([y, hw], r) => {
    const n = Math.round((hw * 2) / 6.2) + 1;
    for (let i = 0; i < n; i++) {
      const x = 40 - hw + (i * hw * 2) / (n - 1) + (r % 2 ? 1.5 : -0.6) + (rnd(r * 9 + i) - 0.5) * 1.1;
      const w = 4.6 + rnd(r + i * 3) * 0.8, h = 9 + rnd(i * 7 + r) * 1.8 + (r === 0 ? 2.2 * rnd(i + 4) : 0), sk = (rnd(i + r * 5) - 0.5) * 1.6 + (x - 40) * 0.05;
      fleece += tuft(x + 0.5, y + 0.9, w, h, sk + 0.3, shade[(r + i) % 3]) + tuft(x, y, w, h * 0.96, sk, lite[(r + i * 2) % 3]);
      if (i % 2 === r % 2) lines += `M${f(x + w * 0.2)} ${f(y + h * 0.5)}Q${f(x + w * 0.1 + sk * 0.4)} ${f(y + h * 0.75)} ${f(x + sk * 0.9)} ${f(y + h * 0.92)}`;
    }
  });
  const leg = (cx, c1, c2) => `<g transform="translate(${cx} 0)"><path d="M-2.6 80H2.6L2.8 86L2 88L1.8 92L2.8 95.6H-2.8L-1.8 92L-2 88L-2.8 86Z" fill="${c1}"/><path d="M-2 88H2L1.8 92H-1.8Z" fill="${c2}"/><path d="M-1.9 91.4H1.9L2.9 95.6H-2.9Z" fill="#2c2634"/><path d="M-2.6 80L-2.6 86L-1.8 88" stroke="#fff" stroke-width=".5" fill="none" opacity=".8"/><path d="M-2.2 94.6H2.2" stroke="#7a6f86" stroke-width=".4"/></g>`;
  const blob = (x, y, r, fill) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}"/>`;
  // mountain facets
  const facet = (pts, c, o = 1) => `<path d="M${pts.map((p) => p.join(" ")).join("L")}Z" fill="${c}" opacity="${o}"/>`;

  return `
<defs>
  <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dbe6f4"/><stop offset=".3" stop-color="#9fbde2"/><stop offset="1" stop-color="#6f96c8"/></linearGradient>
  <linearGradient id="${hornG}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd978"/><stop offset=".5" stop-color="#d9962e"/><stop offset="1" stop-color="#8f5418"/></linearGradient>
  <linearGradient id="${face}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1ece2"/><stop offset=".6" stop-color="#cdc3b4"/><stop offset="1" stop-color="#8c8077"/></linearGradient>
  <linearGradient id="${wool}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b9cbe6"/></linearGradient>
  <linearGradient id="${rockT}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9db6dc"/><stop offset="1" stop-color="#4a6a9e"/></linearGradient>
  <linearGradient id="${rockF}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34528a"/><stop offset="1" stop-color="#0f1e42"/></linearGradient>
  <linearGradient id="${peakA}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#bcd1ec"/><stop offset="1" stop-color="#7f9fcc"/></linearGradient>
  <linearGradient id="${peakB}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a5c0e4"/><stop offset="1" stop-color="#6089bf"/></linearGradient>
  <linearGradient id="${mist}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eaf3fb" stop-opacity="0"/><stop offset=".6" stop-color="#cfe1f4" stop-opacity=".7"/><stop offset="1" stop-color="#bcd6f0" stop-opacity=".6"/></linearGradient>
  <linearGradient id="${valley}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a7b890"/><stop offset="1" stop-color="#5f7a62"/></linearGradient>
</defs>
<rect width="100" height="170" fill="url(#${sky})"/>
<g fill="#fff" opacity=".7"><path d="M10 34q10-4 22 0q-10 3-22 0zM60 22q10-3 20 0q-8 3-20 0z"/></g>

<!-- far peaks -->
<path d="M-6 80L22 20L52 80Z" fill="url(#${peakA})"/>
${facet([[22, 20], [52, 80], [34, 80], [26, 52]], "#9fb8dc", 0.8)}
${facet([[22, 20], [14, 44], [18, 50], [26, 38]], "#ffffff", 0.9)}
${facet([[22, 20], [30, 36], [24, 40]], "#f2f8ff")}
<path d="M30 80L64 24L100 80Z" fill="url(#${peakB})"/>
${facet([[64, 24], [100, 80], [78, 80], [70, 48]], "#7da0d0", 0.7)}
${facet([[64, 24], [56, 44], [62, 48], [66, 40], [72, 46], [70, 36]], "#ffffff", 0.95)}
${facet([[84, 46], [108, 80], [70, 80]], "#b3cbe8", 0.9)}
<path d="M22 20L24 40M64 24L66 44" stroke="#fff" stroke-width=".8" opacity=".6"/>
<path d="M6 62q6-3 12 0M70 62q8-4 14 0" stroke="#fff" stroke-width=".8" fill="none" opacity=".7"/>
<g fill="#fff" opacity=".8"><circle cx="12" cy="30" r=".5"/><circle cx="80" cy="30" r=".5"/><circle cx="48" cy="20" r=".4"/><circle cx="90" cy="60" r=".5"/><circle cx="4" cy="56" r=".5"/></g>
<!-- olive valley at the left, mist -->
<path d="M0 74C8 70 16 72 22 78L0 96Z" fill="url(#${valley})"/>
<rect y="66" width="100" height="30" fill="url(#${mist})"/>
<ellipse cx="10" cy="84" rx="18" ry="4" fill="#e4effb" opacity=".6"/><ellipse cx="82" cy="86" rx="18" ry="4" fill="#e4effb" opacity=".55"/>

<!-- rocky ledge: lit and shaded facets, snow on the shelves -->
<path d="M-4 96L12 91H70L90 95V170H-4Z" fill="url(#${rockF})"/>
<path d="M4 94L18 90H66L84 94L76 101H10Z" fill="url(#${rockT})"/>
${facet([[-4, 100], [22, 102], [16, 130], [-4, 140]], "#3d5d96")}
${facet([[22, 102], [46, 104], [40, 138], [16, 130]], "#6b8cc4")}
${facet([[46, 104], [70, 101], [76, 128], [40, 138]], "#33508a")}
${facet([[70, 101], [90, 96], [90, 134], [76, 128]], "#5578b2")}
${facet([[-4, 140], [16, 130], [40, 138], [30, 170], [-4, 170]], "#28437c")}
${facet([[40, 138], [76, 128], [90, 134], [90, 170], [62, 170]], "#3a5a96")}
${facet([[30, 170], [40, 138], [62, 170]], "#1d3262")}
<g fill="#f2f8ff"><path d="M24 101.5L44 103.4L40 107L32 106L26 105Z"/><path d="M48 103L68 101L64 106L56 107Z"/><path d="M18 131L30 129.6L28 134Z"/><path d="M52 133.6L70 129.4L66 135Z"/><path d="M72 100L88 97L88 103L80 104Z"/><path d="M-3 101L10 101.6L6 106L-3 108Z"/></g>
<path d="M22 102L16 130L-4 140M46 104L40 138L16 130M70 101L76 128L40 138M40 138L30 170M40 138L62 170M76 128L90 134" stroke="#a9c4ec" stroke-width=".6" fill="none" opacity=".6"/>
<path d="M4 94L18 90H66L84 94" stroke="#eaf3ff" stroke-width="1" fill="none" opacity=".85"/>
<path d="M10 101H76" stroke="#1a2c58" stroke-width=".7" opacity=".45"/>
<path d="M14 98l10-3M52 97l12-2" stroke="#fff" stroke-width=".8" opacity=".6"/>
<rect y="150" width="100" height="20" fill="#cfe1f4" opacity=".16"/>

<!-- ram: hind legs behind, forelegs in front -->
${leg(28.6, "#a7b4cb", "#8f9db6")}${leg(51.4, "#a7b4cb", "#8f9db6")}${leg(36.8, "#e2e9f4", "#c2cad8")}${leg(43.2, "#e2e9f4", "#c2cad8")}
<ellipse cx="40" cy="96" rx="23" ry="2" fill="#0f1e42" opacity=".5"/>

<!-- fleece: a shaded belly, then the hanging tufts from the bottom up -->
<path d="M32 49C23 54 20 66 22 76C24 84 31 88 40 87C49 88 56 84 58 76C60 66 57 54 48 49Z" fill="#9fb4d8"/>
<g>${fleece}</g>
<path d="${lines}" stroke="#8aa2cc" stroke-width=".45" fill="none" opacity=".55" stroke-linecap="round"/>
<path d="M28 62C24 70 25 78 29 84M52 62C56 70 55 78 51 84" stroke="#7f98c6" stroke-width="1.1" fill="none" opacity=".45" stroke-linecap="round"/>
<path d="M22 66C22 60 27 55 33 52" stroke="#fff" stroke-width="1.2" fill="none" opacity=".9" stroke-linecap="round"/>
<g>${blob(33, 52, 4.6, "#fff")}${blob(47, 52, 4.6, "#fff")}${blob(40, 55, 5.4, "#f6f9fd")}${blob(29, 57.5, 3.8, "#f1f6fc")}${blob(51, 57.5, 3.8, "#f1f6fc")}</g>

<!-- ears -->
<path d="M33 40.6C28 38.6 24 40.4 22.6 43.6C26 46.2 31 45.6 33.6 43.6Z" fill="#cdc3b4"/><path d="M32.6 41C29 40 26.6 41.4 25.6 43C28 44 30.6 43.6 32.6 42.6Z" fill="#e4b7ac"/>
<path d="M47 40.6C52 38.6 56 40.4 57.4 43.6C54 46.2 49 45.6 46.4 43.6Z" fill="#cdc3b4"/><path d="M47.4 41C51 40 53.4 41.4 54.4 43C52 44 49.4 43.6 47.4 42.6Z" fill="#e4b7ac"/>
<!-- horns -->
${horn(58, 45, 13.5, 6.2, 1.0, -158, 1, 7.4, 1.2)}
${horn(22, 45, 13.5, 6.2, 1.0, -22, -1, 7.4, 1.2)}
<!-- head -->
<path d="M32.4 37C32 30.6 48 30.6 47.6 37C49 42 47 48 45.4 51.4C44 55.6 36 55.6 34.6 51.4C33 48 31 42 32.4 37Z" fill="url(#${face})"/>
<path d="M33.2 32C36 29 44 29 46.8 32C47.4 35 45 37 40 36C35 37 32.6 35 33.2 32Z" fill="#fff"/>
<path d="M35.4 50.4C35.8 56.4 44.2 56.4 44.6 50.4C43.4 48 36.6 48 35.4 50.4Z" fill="#74686a"/>
<path d="M37 52.2l.3 1M43 52.2l-.3 1" stroke="#1d171e" stroke-width="1" stroke-linecap="round"/>
<path d="M37.4 55C38.8 55.8 41.2 55.8 42.6 55" stroke="#2d2428" stroke-width=".45" fill="none"/>
<path d="M38.6 37.4C39.2 41 39.2 46 38.6 49M41.4 37.4C40.8 41 40.8 46 41.4 49" stroke="#fff" stroke-width=".7" fill="none" opacity=".65"/>
<path d="M36 39.8C36.4 44 35.6 48 35.4 50M44 39.8C43.6 44 44.4 48 44.6 50" stroke="#9b8e7e" stroke-width=".6" fill="none" opacity=".55"/>
<g><path d="M33.4 40.2C35 38 37.6 38 39 40.2C37.6 42.4 35 42.4 33.4 40.2Z" fill="#f6c244" stroke="#4a3a2a" stroke-width=".4"/><path d="M41 40.2C42.4 38 45 38 46.6 40.2C45 42.4 42.4 42.4 41 40.2Z" fill="#f6c244" stroke="#4a3a2a" stroke-width=".4"/>
<rect x="34.4" y="39.6" width="3.6" height="1.2" rx=".6" fill="#1b141c"/><rect x="42" y="39.6" width="3.6" height="1.2" rx=".6" fill="#1b141c"/>
<circle cx="35.2" cy="39.4" r=".4" fill="#fff"/><circle cx="42.8" cy="39.4" r=".4" fill="#fff"/></g>
<path d="M33 38C34.6 36.6 37.4 36.6 38.8 38M41.2 38C42.6 36.6 45.4 36.6 47 38" stroke="#6a5a4a" stroke-width=".5" fill="none"/>
<path d="M33 37C32 42 33.6 47 35 50" stroke="#fff" stroke-width=".6" fill="none" opacity=".7"/>
<!-- snow flakes and the hazy foreground rim -->
<g fill="#fff" opacity=".85"><circle cx="6" cy="40" r=".6"/><circle cx="74" cy="50" r=".6"/><circle cx="68" cy="68" r=".5"/><circle cx="10" cy="64" r=".5"/><circle cx="76" cy="38" r=".5"/></g>
`;
};
