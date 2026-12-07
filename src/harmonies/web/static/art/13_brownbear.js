// Card 13: Brown Bear — a big brown bear sitting upright in a misty birch and pine forest clearing, sunbeams and golden grass.
const lg = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const rnd = (s) => { const a = Math.sin(s * 127.1 + 311.7) * 43758.5453; return a - Math.floor(a); };
// short fur ticks scattered in a box, as one path
const ticks = (x0, y0, w, h, n, seed, len = 3.2, lean = 0.8) => {
  let d = "";
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd(seed + i) * w, y = y0 + rnd(seed * 3 + i * 1.7) * h, l = len * (0.6 + rnd(i + seed * 7) * 0.8);
    d += `M${x.toFixed(1)} ${y.toFixed(1)}q${lean} ${(l * 0.5).toFixed(1)} ${(lean * 0.4).toFixed(1)} ${l.toFixed(1)}`;
  }
  return d;
};

const trim = (s) => s.replace(/(\d)\.(\d)\d+/g, "$1.$2").replace(/(\d)\.0(?!\d)/g, "$1");

// rows of overlapping fur tufts (pointed, leaning, irregular), as one path
const tufts = (x0, x1, y0, rows, step, size = 3, seed = 1) => {
  let d = "";
  for (let r = 0; r < rows; r++) {
    for (let x = x0 + (r % 2) * step * 0.5; x < x1; x += step) {
      if (rnd(x * 7 + r * 3 + seed) < 0.25) continue;
      const k = size * (0.7 + rnd(x + r + seed) * 0.6), xx = x + (rnd(x * 3 + r + seed) - 0.5) * step * 0.6, y = y0 + r * size * 1.5 + (rnd(x + r * 5 + seed) - 0.5) * 1.6, lean = (rnd(x * 5 + r + seed) - 0.5) * 2.2;
      d += `M${(xx - k * 0.7).toFixed(1)} ${y.toFixed(1)}Q${(xx - k * 0.2 + lean * 0.4).toFixed(1)} ${(y + k * 1.1).toFixed(1)} ${(xx + lean).toFixed(1)} ${(y + k * 2).toFixed(1)}Q${(xx + k * 0.4 + lean * 0.4).toFixed(1)} ${(y + k * 1.1).toFixed(1)} ${(xx + k * 0.7).toFixed(1)} ${y.toFixed(1)}Z`;
    }
  }
  return d;
};

export const art = (K) => {
  const sky = K.uid("sk"), fur = K.uid("fu"), belly = K.uid("bl"), muz = K.uid("mz"), grass = K.uid("gs"), glow = K.uid("gw"),
    body = K.uid("bd"), headc = K.uid("hd"), rock = K.uid("rk"), earth = K.uid("er"), ray = K.uid("ry"), trunk = K.uid("tk"), armc = K.uid("am");
  const BODY = "M42 43C28 42 16 53 16 73C16 92 26 106 42 106C58 106 68 92 68 73C68 53 56 42 42 43Z";
  const HEAD = "M42 27C54 27 60 34 60 42C60 51 53 58 42 58C31 58 24 51 24 42C24 34 30 27 42 27Z";
  const defs = `<defs>${lg(sky, "#cfa9e0", "#fde2cc")}${lg(earth, "#6a4a2a", "#241a10")}${lg(trunk, "#fbf6ea", "#cdbfd6", 1, 0)}
    <linearGradient id="${fur}" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#a8703c"/><stop offset=".5" stop-color="#7d4b27"/><stop offset="1" stop-color="#4d2c18"/></linearGradient>
    <linearGradient id="${armc}" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#8e5a30"/><stop offset="1" stop-color="#4a2a17"/></linearGradient>
    <radialGradient id="${belly}" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#c58d55"/><stop offset="1" stop-color="#8a5630"/></radialGradient>
    <radialGradient id="${muz}" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="#e2b680"/><stop offset="1" stop-color="#b7834f"/></radialGradient>
    <radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6d6" stop-opacity=".95"/><stop offset="1" stop-color="#fff6d6" stop-opacity="0"/></radialGradient>
    <linearGradient id="${grass}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1d45a"/><stop offset=".5" stop-color="#c5a22e"/><stop offset="1" stop-color="#5a4a1a"/></linearGradient>
    <linearGradient id="${rock}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fa6b8"/><stop offset="1" stop-color="#3b5a76"/></linearGradient>
    <linearGradient id="${ray}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4c8" stop-opacity=".55"/><stop offset="1" stop-color="#fff4c8" stop-opacity="0"/></linearGradient>
    <clipPath id="${body}"><path d="${BODY}"/></clipPath><clipPath id="${headc}"><path d="${HEAD}"/></clipPath></defs>`;

  let s = `<rect width="100" height="170" fill="url(#${sky})"/>`;
  s += `<circle cx="44" cy="42" r="40" fill="url(#${glow})"/>`;
  // faint far trunks (lilac, hazy)
  s += `<g fill="#b9a3d3" opacity=".5"><rect x="4" y="0" width="6" height="100"/><rect x="30" y="0" width="4" height="90"/><rect x="58" y="0" width="5" height="90"/><rect x="82" y="0" width="7" height="100"/></g>`;
  s += `<g fill="#d8c4e6" opacity=".6"><rect x="16" y="0" width="3" height="95"/><rect x="48" y="0" width="3" height="90"/><rect x="72" y="0" width="3" height="95"/></g>`;
  // far pines (teal-blue)
  const pine = (x, y, k, c) => `<path d="M${x} ${y - 38 * k}L${x + 9 * k} ${y - 20 * k}H${x + 4 * k}L${x + 12 * k} ${y - 6 * k}H${x + 5 * k}L${x + 14 * k} ${y + 8 * k}H${x - 14 * k}L${x - 5 * k} ${y - 6 * k}H${x - 12 * k}L${x - 4 * k} ${y - 20 * k}H${x - 9 * k}Z" fill="${c}"/>`;
  s += pine(17, 76, 0.9, "#8a9fc8") + pine(70, 74, 1.0, "#8397c2") + pine(50, 72, 0.7, "#a8b6d6");
  s += `<rect y="62" width="100" height="40" fill="#f6dcc8" opacity=".5"/>`;
  // sun beams
  s += `<path d="M30 0L46 0L28 100L2 100Z" fill="url(#${ray})"/><path d="M52 0L60 0L56 100L34 100Z" fill="url(#${ray})" opacity=".7"/><path d="M68 0L78 0L88 100L64 100Z" fill="url(#${ray})" opacity=".6"/>`;
  // mid birches (cream with dark marks)
  const birch = (x, w) => `<rect x="${x}" y="0" width="${w}" height="104" fill="url(#${trunk})"/><path d="${[10, 24, 31, 47, 58, 70, 83, 94].map((y, i) => `M${x} ${y}h${(w * (0.5 + rnd(x + i) * 0.5)).toFixed(1)}`).join("")}" stroke="#4d4560" stroke-width="1.4"/><rect x="${x + w - 1}" y="0" width="1" height="104" fill="#a898c0" opacity=".7"/>`;
  s += birch(2, 7) + birch(70, 6) + `<g opacity=".8">${birch(62, 3.5)}</g>`;
  // autumn leaves canopy at the top
  s += `<path d="M0 0H100V8C90 14 82 6 72 12C62 18 56 8 44 12C32 16 24 8 14 14C8 16 4 12 0 14Z" fill="#f1c968" opacity=".5"/><path d="M0 0H100V3C86 10 74 2 60 6C46 10 34 3 20 8C12 10 6 6 0 8Z" fill="#f4a25a" opacity=".5"/>`;
  // mossy branch across the top
  s += `<path d="M0 17C20 15 40 19 70 23L74 26C46 25 20 23 0 23Z" fill="#6a4a30"/><path d="M0 17C20 15 40 19 70 23" stroke="#d9c25a" stroke-width="1.6" fill="none" opacity=".9"/><path d="M6 17q2 -3 4 0M20 17.4q2 -3 4 0M36 19q2 -3 4 0M52 21q2 -3 4 0" stroke="#9fc24a" stroke-width="1" fill="none"/>`;
  // teal rocks right
  s += `<path d="M58 100C58 80 66 66 76 62C86 60 94 70 96 84V104Z" fill="url(#${rock})"/><path d="M62 90C64 78 70 70 78 68" stroke="#d7eef4" stroke-width="1.2" fill="none" opacity=".7"/><path d="M70 100C72 88 80 80 90 78" stroke="#1f3a58" stroke-width="1" fill="none" opacity=".5"/>`;
  s += `<path d="M0 92C4 78 12 72 20 74C14 82 12 92 14 104H0Z" fill="#4a6c8a"/>`;
  // golden clearing + earth
  s += `<path d="M0 94C20 88 34 92 50 90S84 86 100 92V170H0Z" fill="url(#${grass})"/>`;
  s += `<path d="M0 98C16 94 30 96 44 95" stroke="#fff2a0" stroke-width="1" fill="none" opacity=".6"/>`;
  s += `<path d="M0 108C24 102 40 106 60 104S90 102 100 106V170H0Z" fill="url(#${earth})"/>`;
  s += `<ellipse cx="42" cy="104" rx="34" ry="5" fill="#2a1a10" opacity=".45"/><path d="M0 112C10 108 18 112 28 109C40 106 52 112 64 108S90 108 100 111V122H0Z" fill="#6f8a34" opacity=".55"/><path d="M6 114l3 -5l2 5M30 116l2 -6l3 6M70 114l2 -6l3 6M88 117l2 -5l3 5" stroke="#b8d060" stroke-width="1.2" fill="none" opacity=".7"/><g fill="#e8a040" opacity=".8"><ellipse cx="14" cy="122" rx="3" ry="1.6"/><ellipse cx="50" cy="126" rx="3" ry="1.6" transform="rotate(20 50 126)"/><ellipse cx="80" cy="121" rx="3" ry="1.6"/></g>`;

  // ---- the bear (sitting, front view): heavy shoulder hump, small ears, long muzzle
  // hind legs
  s += `<ellipse cx="22" cy="94" rx="10" ry="11" fill="#5c3419"/><ellipse cx="62" cy="94" rx="10" ry="11" fill="#5c3419"/>`;
  s += `<path d="M13 100C11 104 17 107 25 106C31 105 31 100 27 99Z" fill="#c79a6a"/><path d="M71 100C73 104 67 107 59 106C53 105 53 100 57 99Z" fill="#c79a6a"/>`;
  // torso with the shoulder hump
  s += `<path d="${BODY}" fill="url(#${fur})"/>`;
  s += `<g clip-path="url(#${body})"><ellipse cx="42" cy="87" rx="13" ry="17" fill="url(#${belly})"/>
    <path d="${tufts(14, 70, 52, 5, 5.4, 2.7, 2)}" fill="#c58a50" opacity=".26"/><path d="${tufts(16, 68, 54, 5, 5.4, 2.7, 7)}" fill="#2c170c" opacity=".2"/>
    <path d="${tufts(28, 56, 72, 3, 5, 2.3, 11)}" fill="#e3b27a" opacity=".35"/>
    <path d="${ticks(16, 48, 52, 52, 40, 4, 3.6, 0.5)}" stroke="#2c170c" stroke-width=".45" fill="none" opacity=".4" stroke-linecap="round"/><path d="${ticks(18, 48, 30, 40, 24, 9, 3.2, 0.5)}" stroke="#e6b678" stroke-width=".45" fill="none" opacity=".5" stroke-linecap="round"/>
    <path d="M17 70C17 58 26 47 38 44.6" stroke="#ffd79a" stroke-width="2" fill="none" opacity=".65"/>
    <ellipse cx="42" cy="52" rx="22" ry="8" fill="#6a3d1e" opacity=".35"/></g>`;
  // heavy forearms with long claws
  const armP = "M25 53C14 57 9 71 12 83C14 91 21 98 30 97C37 96 39 90 36 85C33 78 34 66 32 56Z";
  const arm = (m) => `<g ${m}><path d="${armP}" fill="url(#${armc})"/><path d="${tufts(12, 36, 64, 3, 5.2, 2.4, 5)}" fill="#c58a50" opacity=".3"/><path d="M26 54C16 58 11 70 13 82" stroke="#ffd79a" stroke-width="1.5" fill="none" opacity=".6"/><path d="M33 58C32 68 33 76 36 84" stroke="#2c170c" stroke-width="1.4" fill="none" opacity=".5"/><ellipse cx="29" cy="96" rx="8.2" ry="5.2" fill="#4a2814"/><path d="M23.6 99.6l-1.6 4.6M27.4 101l-.8 4.8M31.4 101l.6 4.8M35 99.8l1.8 4.4" stroke="#f1e2c6" stroke-width="1.5" stroke-linecap="round"/></g>`;
  s += arm("") + arm('transform="translate(84 0) scale(-1 1)"');
  // ears: small, low on the sides of the skull
  s += `<circle cx="29.5" cy="31.5" r="4.6" fill="#5b3318"/><circle cx="54.5" cy="31.5" r="4.6" fill="#5b3318"/><circle cx="30" cy="32.4" r="2.2" fill="#c28b57"/><circle cx="54" cy="32.4" r="2.2" fill="#c28b57"/>`;
  // head: broad skull, cheek ruffs
  s += `<path d="M26 44C21 45 20 51 24 56C23 52 25 48 27 46ZM58 44C63 45 64 51 60 56C61 52 59 48 57 46Z" fill="#7a4825"/>`;
  s += `<path d="${HEAD}" fill="url(#${fur})"/>`;
  s += `<g clip-path="url(#${headc})"><path d="${tufts(25, 59, 30, 3, 4.8, 2.3, 3)}" fill="#c58a50" opacity=".3"/><path d="${tufts(26, 58, 32, 3, 4.8, 2.3, 9)}" fill="#2c170c" opacity=".2"/>
    <path d="M25 40C26 33 32 28 40 27" stroke="#ffe0a8" stroke-width="1.6" fill="none" opacity=".75"/></g>`;
  // long muzzle
  s += `<path d="M32.4 49C32.4 43.6 36.4 41.4 42 41.4C47.6 41.4 51.6 43.6 51.6 49C51.6 56 47.4 61 42 61C36.6 61 32.4 56 32.4 49Z" fill="url(#${muz})"/><path d="M36 44C38 42.4 46 42.4 48 44" stroke="#f0cc9a" stroke-width="1" fill="none" opacity=".7"/>`;
  s += `<path d="M33 35.4C35 34 38 34.4 39.4 36M45 36C46.4 34.4 49 34 51 35.4" stroke="#2c170c" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  s += `<circle cx="35.2" cy="38.6" r="1.7" fill="#20120a"/><circle cx="48.8" cy="38.6" r="1.7" fill="#20120a"/><circle cx="34.7" cy="38" r=".55" fill="#fff"/><circle cx="48.3" cy="38" r=".55" fill="#fff"/>`;
  s += `<path d="M38 46.4C38 44 40 43.4 42 43.4C44 43.4 46 44 46 46.4C46 49 44 50.8 42 50.8C40 50.8 38 49 38 46.4Z" fill="#24150e"/><ellipse cx="40.6" cy="45" rx="1.7" ry=".7" fill="#7a5a48"/>`;
  s += `<path d="M42 50.8V54.4M42 54.4C40 56 37.6 56 36.6 55.2M42 54.4C44 56 46.4 56 47.4 55.2" stroke="#2c170c" stroke-width=".9" fill="none" stroke-linecap="round"/><path d="M39.5 58.4C41 59.2 43 59.2 44.5 58.4" stroke="#8a5a32" stroke-width=".7" fill="none"/>`;

  // ---- foreground: berries, flowers, ferns (frame)
  s += `<path d="M0 104C8 96 18 98 22 106C14 108 6 110 0 112Z" fill="#2f6a3a"/><path d="M0 98C6 92 12 90 18 94" stroke="#7fc060" stroke-width=".8" fill="none"/>`;
  s += `<path d="M100 100C92 94 84 96 78 106C86 108 94 108 100 108Z" fill="#2f6a3a"/>`;
  s += `<g>${[[6, 112, "#e07ab0"], [14, 118, "#f2a0c8"], [88, 114, "#e07ab0"], [76, 118, "#f2a0c8"], [26, 120, "#ffd0e0"]].map(([x, y, c]) => `<path d="M${x} ${y}V${y + 12}" stroke="#3a7a3a" stroke-width="1"/><circle cx="${x}" cy="${y}" r="2.6" fill="${c}"/><circle cx="${x}" cy="${y}" r="1" fill="#f6d34a"/>`).join("")}</g>`;
  s += `<rect y="106" width="100" height="64" fill="#0d1a10" opacity=".35"/>`;
  return trim(defs + s);
};
