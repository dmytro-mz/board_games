// Card 37: Stork. A white stork with black flight feathers lands on a twig nest on a brick chimney, sunrise rooftops behind.
export const art = (K) => {
  const g = (n) => K.uid(n);
  const sky = g("ss"), sun = g("su"), brick = g("sb"), wingW = g("sw"), wingF = g("sf"), blk = g("sk"), nest = g("sn"), roofA = g("sr"), fog = g("sg"), body = g("so");
  const rnd = (i) => { const a = Math.sin(i * 78.233 + 1.7) * 43758.5453; return a - Math.floor(a); };
  const f1 = (n) => String(+n.toFixed(1));

  // one flight feather: base, angle (deg), length, width
  const feather = (bx, by, ang, len, w, fill) => {
    const a = (ang * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), px = (-s * w) / 2, py = (c * w) / 2;
    const mx = bx + c * len * 0.55, my = by + s * len * 0.55;
    return `<path d="M${f1(bx + px)} ${f1(by + py)}Q${f1(mx + px * 1.35)} ${f1(my + py * 1.35)} ${f1(bx + c * len)} ${f1(by + s * len)}Q${f1(mx - px * 1.35)} ${f1(my - py * 1.35)} ${f1(bx - px)} ${f1(by - py)}Z" fill="${fill}"/>`;
  };
  const fan = (bx, by, angs, lens, w, fill) => angs.map((a, i) => feather(bx + (i - angs.length / 2) * 0.25, by + (i % 2) * 0.4, a, lens[i], w, fill)).join("");

  // clay-tile roof: rows of arcs
  const tiles = (x0, y0, x1, y1, c, o = 0.5) => {
    let d = "";
    for (let y = y0; y < y1; y += 3.2) d += `M${x0} ${f1(y)}H${x1}`;
    return `<path d="${d}" stroke="${c}" stroke-width=".5" opacity="${o}" fill="none"/>`;
  };

  // brick courses on the chimney
  let chim = "";
  for (let r = 0; r < 10; r++) {
    chim += `M26 ${96 + r * 5}H54`;
    for (let c = 0; c < 4; c++) chim += `M${f1(26 + c * 8 + (r % 2 ? 4 : 0))} ${96 + r * 5}v5`;
  }
  let nestTwigs = "";
  for (let i = 0; i < 26; i++) {
    const x = 18 + rnd(i) * 46, y = 77 + rnd(i + 40) * 10, a = (rnd(i + 9) - 0.5) * 2.2, l = 7 + rnd(i + 3) * 10;
    nestTwigs += `M${f1(x)} ${f1(y)}l${f1(Math.cos(a) * l)} ${f1(Math.sin(a) * l * 0.5)}`;
  }
  let leaves = "";
  const lc = ["#e0602a", "#f08a2e", "#c93a24", "#f4b13a", "#a62a22"];
  for (let i = 0; i < 24; i++) {
    const x = 17 + rnd(i + 70) * 48, y = 76 + rnd(i + 20) * 11;
    leaves += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(2.6 + rnd(i) * 1.6)}" ry="1.3" transform="rotate(${f1(rnd(i + 5) * 180)} ${f1(x)} ${f1(y)})" fill="${lc[i % 5]}"/>`;
  }

  return `
<defs>
  <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8cc4ea"/><stop offset=".28" stop-color="#cfe3e6"/><stop offset=".5" stop-color="#ffd98a"/><stop offset="1" stop-color="#ff9a6a"/></linearGradient>
  <radialGradient id="${sun}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c0"/><stop offset=".4" stop-color="#ffe08a" stop-opacity=".6"/><stop offset="1" stop-color="#ffc25a" stop-opacity="0"/></radialGradient>
  <linearGradient id="${brick}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e2553a"/><stop offset=".45" stop-color="#b8402e"/><stop offset="1" stop-color="#7e2a2c"/></linearGradient>
  <linearGradient id="${wingW}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e6d6e6"/><stop offset=".5" stop-color="#fff8f2"/><stop offset="1" stop-color="#ffffff"/></linearGradient>
  <linearGradient id="${wingF}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#bdb0cc"/><stop offset="1" stop-color="#e8e2ee"/></linearGradient>
  <linearGradient id="${blk}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a2a46"/><stop offset="1" stop-color="#0c0c1c"/></linearGradient>
  <radialGradient id="${nest}" cx=".5" cy=".3" r=".7"><stop offset="0" stop-color="#e8883a"/><stop offset="1" stop-color="#8a3a22"/></radialGradient>
  <linearGradient id="${roofA}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6a45a"/><stop offset="1" stop-color="#d3573a"/></linearGradient>
  <linearGradient id="${fog}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd2b0" stop-opacity="0"/><stop offset="1" stop-color="#ffd2b0" stop-opacity=".7"/></linearGradient>
  <linearGradient id="${body}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f6ecf0"/><stop offset="1" stop-color="#cdbfd6"/></linearGradient>
</defs>
<rect width="100" height="170" fill="url(#${sky})"/>
<circle cx="20" cy="46" r="38" fill="url(#${sun})"/>
<g fill="#fff" opacity=".55"><path d="M60 24q10-5 20 0q-8 4-20 0zM8 30q8-3 16 0q-6 3-16 0z"/></g>

<!-- far rooftops in haze -->
<path d="M0 54L22 40L44 54V76H0Z" fill="#f4a36a" opacity=".8"/>
<path d="M44 48L66 34L90 48V76H44Z" fill="#f08a52"/>
${tiles(44, 40, 88, 76, "#b5452d", 0.35)}
<path d="M48 48L66 35L86 48" stroke="#ffd9a0" stroke-width="1.2" fill="none" opacity=".9"/>
<g><rect x="76" y="30" width="7" height="12" fill="#c8482e"/><rect x="75" y="28" width="9" height="3" fill="#e8663a"/><path d="M75 28H84" stroke="#ffd9a0" stroke-width=".6"/></g>
<rect x="0" y="52" width="24" height="26" fill="#ffd9b8" opacity=".9"/>
<rect x="6" y="58" width="6" height="8" fill="#e8957a"/><rect x="6" y="58" width="6" height="8" fill="none" stroke="#a8503a" stroke-width=".6"/>
<path d="M0 56L14 44L26 56Z" fill="#d95a3a"/>
<g><rect x="2" y="36" width="9" height="16" fill="#cf4a30"/><rect x="1" y="33" width="11" height="4" fill="#ee6a3e"/><path d="M1 33H12" stroke="#ffd9a0" stroke-width=".7"/><rect x="4" y="29" width="3" height="4" fill="#9a3a2a"/><rect x="8" y="30" width="2.4" height="3" fill="#9a3a2a"/></g>
<rect y="60" width="100" height="40" fill="url(#${fog})"/>

<!-- mid roof, left slope in front -->
<path d="M0 78L30 70L80 80V100H0Z" fill="url(#${roofA})"/>
${tiles(0, 72, 80, 100, "#8a2a22", 0.4)}
<path d="M0 78L30 70L80 80" stroke="#ffe0a0" stroke-width="1" fill="none" opacity=".8"/>

<!-- chimney -->
<rect x="25" y="90" width="30" height="80" fill="url(#${brick})"/>
<path d="${chim}" stroke="#3a1420" stroke-width=".6" opacity=".55" fill="none"/>
<rect x="24" y="88" width="32" height="6" fill="#d86a4a"/>
<path d="M24 88H56" stroke="#ffd6a0" stroke-width=".9" opacity=".9"/>
<path d="M24 94H56" stroke="#4a1a22" stroke-width=".7" opacity=".6"/>
<path d="M26 96V170" stroke="#ffb27a" stroke-width="1.4" opacity=".6"/>
<path d="M52 96V170" stroke="#3a1428" stroke-width="2" opacity=".35"/>

<!-- the nest of twigs and autumn leaves -->
<path d="M14 82C16 74 28 72 40 72C52 72 64 74 66 82C64 90 52 92 40 92C28 92 16 90 14 82Z" fill="url(#${nest})"/>
<path d="${nestTwigs}" stroke="#5a2a1a" stroke-width=".9" stroke-linecap="round" fill="none"/>
${leaves}
<path d="M16 79C24 72 38 70 48 72C58 72 64 76 66 80" stroke="#ffd48a" stroke-width=".8" fill="none" opacity=".7"/>
<path d="M12 84l-5 -3M13 78l-5 -4M67 78l6 -4M66 85l7 -1M30 91l-3 4M52 91l4 4" stroke="#6a3220" stroke-width="1.1" stroke-linecap="round"/>

<!-- far wing -->
<path d="M34 58C32 48 34 40 40 34C44 36 48 44 50 56Z" fill="url(#${wingF})"/>
${fan(40, 36, [-132, -122, -112, -102, -92, -82], [20, 22, 23, 22, 20, 17], 3.2, "#15162c")}
<!-- body (behind the near wing) -->
<path d="M23 60C25 52 36 49 47 52C57 55 64 62 70 70L60 69C54 73 40 74 32 70C26 67 22 64 23 60Z" fill="url(#${body})"/>
<path d="M60 64L74 72L64 74L58 69Z" fill="#fbf4f4"/>
<path d="M32 70C40 74 54 73 60 69C56 71 42 71 32 67Z" fill="#a898bc" opacity=".6"/>
<!-- neck and head -->
<path d="M23 58C21 52 26 49 26 44C26 40 21 38 20 34L25 33C27 38 31 41 31 45C31 50 28 53 30 58Z" fill="url(#${body})"/>
<path d="M23 58C21 52 26 49 26 44C26 40 21 38 20 34" stroke="#d6c4dc" stroke-width=".7" fill="none" opacity=".8"/>
<path d="M30 58C28 53 31 50 31 45C31 41 27 38 25 33" stroke="#b6a4c4" stroke-width=".6" fill="none" opacity=".7"/>
<ellipse cx="21.5" cy="33.4" rx="4.4" ry="3.4" fill="#fffdfa" transform="rotate(-12 21.5 33.4)"/>
<path d="M18.6 31.8C21 30 24 30 25.6 32" stroke="#e0d4e2" stroke-width=".6" fill="none"/>
<circle cx="20.4" cy="32.6" r=".95" fill="#14101e"/><circle cx="20.1" cy="32.3" r=".3" fill="#fff"/>
<path d="M18 33.4L17 34L18.4 34.6Z" fill="#2a1a26"/>
<path d="M18.2 31.8L1.5 37.6C1 38 1 38.6 1.6 38.8L18.4 36Z" fill="#e8402a"/>
<path d="M18.2 31.8L1.5 37.6L1.6 38.2L18.3 33.4Z" fill="#ff7a52" opacity=".75"/>
<path d="M1.6 38.5L18.4 35.4" stroke="#8a1c1c" stroke-width=".5" opacity=".8"/>
<path d="M11 35.2l-.4-.9M8 36l-.4-.9" stroke="#8a1c1c" stroke-width=".4"/>
<!-- legs -->
<g stroke="#e34430" stroke-linecap="round" fill="none"><path d="M38 70L36 78L34 87" stroke-width="2.2"/><path d="M47 69L50 77L52 86" stroke-width="2.2"/></g>
<g stroke="#ff8a62" stroke-linecap="round" fill="none" opacity=".7"><path d="M37.4 71L35.6 78" stroke-width=".6"/><path d="M47.6 70L50.4 77" stroke-width=".6"/></g>
<g stroke="#e34430" stroke-width="1.3" stroke-linecap="round" fill="none"><path d="M34 87L30 89M34 87L35 90M34 87L38 89M52 86L48 89M52 86L54 90M52 86L57 88"/></g>
<!-- near wing: coverts, secondaries, primaries -->
${fan(52, 46, [-30, -12, 8, 24], [20, 22, 22, 18], 3.6, `url(#${blk})`)}
${fan(56, 40, [-75, -60, -45, -30, -15], [19, 21, 22, 22, 20], 3.4, `url(#${blk})`)}
<path d="M40 52C42 42 48 34 55 30C60 33 64 40 65 48C66 54 66 58 64 62C58 60 50 58 40 52Z" fill="url(#${wingW})"/>
${fan(56, 40, [-100, -90, -82, -74], [19, 20, 20, 19], 3.4, `url(#${blk})`)}
<path d="M42 51C46 42 50 36 55 33C52 40 52 46 54 52Z" fill="#d8c8de" opacity=".6"/>
<path d="M45 50C50 46 56 46 62 48M48 44C53 41 58 41 63 43M52 38C55 36.6 58 36.4 60 37" stroke="#cdbdd8" stroke-width=".5" fill="none" opacity=".8"/>
<path d="M40 52C42 42 48 34 55 30" stroke="#fff" stroke-width="1" fill="none" opacity=".9"/>
<!-- dust of sun on the left side -->
<ellipse cx="22" cy="48" rx="5" ry="10" fill="#fff6d0" opacity=".12"/>
`;
};
