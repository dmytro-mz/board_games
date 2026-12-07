// Card 15: Parrot — a blue-and-gold macaw perched on a mossy branch in a rainforest, a waterfall and a pool behind.
const lg = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const rnd = (s) => { const a = Math.sin(s * 127.1 + 311.7) * 43758.5453; return a - Math.floor(a); };
// a broad tropical leaf: base at (x,y), pointing at angle a (deg, 0 = up), length len, half width w
const leaf = (x, y, a, len, w, c1, c2, rib = "#e6ffc0") =>
  `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0C${w} ${-len * 0.25} ${w * 1.1} ${-len * 0.7} 0 ${-len}C${-w * 1.1} ${-len * 0.7} ${-w} ${-len * 0.25} 0 0Z" fill="${c1}"/><path d="M0 0C${-w} ${-len * 0.25} ${-w * 1.1} ${-len * 0.7} 0 ${-len}C-1 ${-len * 0.6} -1 ${-len * 0.3} 0 0Z" fill="${c2}" opacity=".55"/><path d="M0 0Q1 ${-len * 0.5} 0 ${-len}" stroke="${rib}" stroke-width=".7" fill="none" opacity=".8"/><path d="${Array.from({ length: 6 }, (_, i) => { const f = (i + 1) / 7; return `M0 ${-len * f}l${w * 0.8} ${-len * 0.08}M0 ${-len * f}l${-w * 0.8} ${-len * 0.08}`; }).join("")}" stroke="${rib}" stroke-width=".35" fill="none" opacity=".5"/></g>`;
// palm frond with leaflets
const frond = (x, y, a, len, c, c2) => {
  let d = "";
  for (let i = 1; i < 11; i++) {
    const f = i / 11, px = f * len, py = -Math.sin(f * 2.4) * len * 0.12, l = len * 0.3 * Math.sin(f * 3.0 + 0.3);
    d += `M${px.toFixed(1)} ${py.toFixed(1)}l${(l * 0.5).toFixed(1)} ${(-l).toFixed(1)}M${px.toFixed(1)} ${py.toFixed(1)}l${(l * 0.5).toFixed(1)} ${l.toFixed(1)}`;
  }
  return `<g transform="translate(${x} ${y}) rotate(${a})"><path d="${d}" stroke="${c}" stroke-width="2" stroke-linecap="round" fill="none"/><path d="${d}" stroke="${c2}" stroke-width=".6" stroke-linecap="round" fill="none" opacity=".8"/><path d="M0 0Q${len * 0.5} ${-len * 0.1} ${len} ${-len * 0.12 + 4}" stroke="#2a6a30" stroke-width="1.2" fill="none"/></g>`;
};

const trim = (s) => s.replace(/(\d)\.(\d)\d+/g, "$1.$2").replace(/(\d)\.0(?!\d)/g, "$1");

export const art = (K) => {
  const sky = K.uid("sk"), fall = K.uid("fl"), pool = K.uid("pl"), chest = K.uid("ch"), blue = K.uid("bl"), beak = K.uid("bk"), bark = K.uid("br"),
    head = K.uid("hd"), tail = K.uid("tl"), mist = K.uid("ms"), cliff = K.uid("cf"), sh = K.uid("sh"), cw = K.uid("cw");
  const defs = `<defs>${lg(sky, "#3b9a9c", "#bfe8d8")}${lg(fall, "#ffffff", "#bfeaf4")}${lg(pool, "#2a9ac8", "#0a3a6a")}${lg(cliff, "#4a5a48", "#1c2a2a")}
    ${lg(chest, "#ffd84a", "#ee9a1a", 0.3, 1)}${lg(blue, "#4aa8e8", "#1b3f94", 0.2, 1)}${lg(beak, "#4a4a52", "#101014", 1, 0.2)}${lg(bark, "#7a5232", "#3a2616", 0, 1)}
    ${lg(head, "#58b8e0", "#2a74c4", 0.2, 1)}${lg(tail, "#2e6ec8", "#1a3a88", 0.3, 1)}${lg(sh, "#06141a", "#06141a")}
    <radialGradient id="${mist}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <clipPath id="${cw}"><path d="M41 44C52 42 62 54 62 72C62 88 56 98 48 102C50 90 48 78 44 66C42 58 40 50 41 44Z"/></clipPath></defs>`;

  let s = `<rect width="100" height="170" fill="url(#${sky})"/>`;
  // rock wall + waterfall
  s += `<path d="M30 0H84V100H26C30 70 24 40 30 0Z" fill="url(#${cliff})"/>`;
  s += `<path d="M30 20C38 28 36 44 40 60M60 0C56 14 62 30 58 50M74 10C70 30 76 50 72 80" stroke="#6f8a6a" stroke-width="1.2" fill="none" opacity=".6"/>`;
  s += `<path d="M48 0H66L68 96H46Z" fill="url(#${fall})"/>`;
  s += `<g stroke="#9fd8ea" stroke-width=".8" opacity=".8">${[50, 53, 56, 59, 62, 65].map((x, i) => `<path d="M${x} 0L${x + (i % 2 ? 1 : -.5)} 96"/>`).join("")}</g>`;
  s += `<g stroke="#fff" stroke-width="1.1" opacity=".8">${[51.5, 57.5, 63.5].map((x, i) => `<path d="M${x} ${6 + i * 9}v${30 + i * 8}"/>`).join("")}</g>`;
  s += `<ellipse cx="57" cy="96" rx="22" ry="9" fill="url(#${mist})"/><ellipse cx="57" cy="40" rx="16" ry="30" fill="url(#${mist})" opacity=".35"/>`;
  // trunks
  s += `<rect x="4" y="30" width="12" height="76" fill="#3a2a1c"/><rect x="5" y="30" width="3" height="76" fill="#6a4a30" opacity=".7"/><rect x="70" y="28" width="10" height="78" fill="#4a3220"/><rect x="71" y="28" width="2.5" height="78" fill="#8a6038" opacity=".7"/>`;
  s += `<g fill="#2e5a2e" opacity=".9"><ellipse cx="10" cy="66" rx="9" ry="3"/><ellipse cx="75" cy="50" rx="7" ry="2.4"/></g>`;
  // pool
  s += `<rect y="96" width="100" height="74" fill="url(#${pool})"/>`;
  s += `<g stroke="#d6f4ff" stroke-width=".8" fill="none" opacity=".6"><path d="M30 104q6 -3 12 0t12 0t12 0M4 112q6 -3 12 0t12 0M52 118q6 -3 12 0t12 0"/></g>`;
  s += `<ellipse cx="57" cy="97" rx="18" ry="3.4" fill="#fff" opacity=".75"/>`;
  s += `<g fill="#2e9a4a"><ellipse cx="78" cy="108" rx="8" ry="2.6"/><ellipse cx="12" cy="120" rx="7" ry="2.2"/></g><circle cx="80" cy="106" r="1.8" fill="#ffb0c8"/>`;
  // back foliage
  s += leaf(2, 100, -10, 60, 11, "#1f7a4a", "#0e4a30") + leaf(10, 98, 10, 50, 9, "#2a9a5a", "#146a3a") + frond(76, 36, 150, 40, "#2f9a5a", "#9fe0a8") + leaf(100, 40, 28, 40, 9, "#2a8a4a", "#146a3a");

  // ---- branch
  s += `<path d="M2 94C20 91 44 90 78 82L79 88C46 96 22 99 2 100Z" fill="url(#${bark})"/>`;
  s += `<path d="M2 94C20 91 44 90 78 82" stroke="#c89a62" stroke-width="1" fill="none" opacity=".8"/><path d="M14 96q3 -1 6 0M34 94q3 -1 6 0M58 90q3 -1 6 0" stroke="#2a1a0e" stroke-width=".8" fill="none" opacity=".6"/>`;
  s += `<path d="M8 93C12 90 18 91 22 92M46 90C50 88 55 88 60 88" stroke="#7ab04a" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>`;
  s += `<path d="M70 86L82 74" stroke="#4a3220" stroke-width="3" stroke-linecap="round"/>`;

  // ---- the macaw (faces left)
  // tail feathers
  s += `<path d="M46 84C48 96 52 106 55 116L61 115C61 104 57 92 54 82Z" fill="url(#${tail})"/><path d="M52 82C55 94 60 104 66 112L71 108C66 98 60 88 56 80Z" fill="#2a60b8"/><path d="M53 86C56 96 60 104 63 110M48 90C50 98 53 106 55 112" stroke="#8ad0ff" stroke-width=".7" fill="none" opacity=".8"/><path d="M47 106C50 108 54 108 57 106" stroke="#0e2a70" stroke-width=".7" fill="none" opacity=".6"/>`;
  // body (yellow breast / belly)
  s += `<path d="M31 40C25 52 28 70 39 84C46 88 55 82 56 66C57 50 50 38 38 35Z" fill="url(#${chest})"/>`;
  s += `<path d="M30 52C32 50 35 50 37 52M30 60C33 58 36 58 38 60M32 68C35 66 38 66 40 68M36 76C38 75 41 75 43 77" stroke="#e08a14" stroke-width=".7" fill="none" opacity=".65"/><path d="M31 44C28 54 30 64 34 72" stroke="#fff3a8" stroke-width="1.2" fill="none" opacity=".7"/>`;
  // neck feathers + black throat
  s += `<path d="M26 40C24 46 30 50 38 48L40 42C36 40 30 38 26 40Z" fill="#6aa8d8" opacity="0"/>`;
  // folded wing
  s += `<path d="M41 44C52 42 62 54 62 72C62 88 56 98 48 102C50 90 48 78 44 66C42 58 40 50 41 44Z" fill="url(#${blue})"/>
    <g clip-path="url(#${cw})"><path d="M40 46C48 50 52 58 54 66C56 74 56 84 52 92M46 44C54 50 58 60 58 70" stroke="#a8e4ff" stroke-width=".9" fill="none" opacity=".7"/>
    <path d="${[0, 1, 2, 3, 4].map((i) => `M${43 + i * 3} ${58 + i * 3}q4 6 9 3`).join("")}" stroke="#bce8ff" stroke-width=".7" fill="none" opacity=".7"/>
    <path d="M44 76C48 80 56 80 62 74M44 84C48 88 54 88 60 84M46 92C50 95 54 94 58 91" stroke="#0e2a70" stroke-width=".8" fill="none" opacity=".7"/>
    <path d="M62 50C64 66 60 90 48 102L62 102Z" fill="#12307c" opacity=".55"/></g>
    <path d="M41 44C52 42 62 54 62 72" stroke="#c4efff" stroke-width="1" fill="none" opacity=".75"/>`;
  // shoulder/back blue
  s += `<path d="M38 34C46 34 54 40 54 48C50 44 44 42 41 44Z" fill="#2a6ac0"/>`;
  // head
  s += `<circle cx="34" cy="31" r="12" fill="url(#${head})"/>`;
  s += `<path d="M24 26C26 18 36 15 43 21C38 20 32 22 28 27Z" fill="#4aa84a"/><path d="M26 25C29 20 35 18 40 20" stroke="#a8e07a" stroke-width="1" fill="none" opacity=".8"/>`;
  s += `<path d="M38 20C44 22 46 30 44 38C42 32 40 26 38 20Z" fill="#2a74c4" opacity=".7"/>`;
  // white face patch with feather lines
  s += `<path d="M20 30C20 24 26 22 31 24C36 26 37 33 33 38C29 40 22 38 20 30Z" fill="#f6efe6"/><path d="M21 34C25 32 30 32 34 34M22 38C26 36 30 36 33 37M24 28C27 27 31 27 34 29" stroke="#1a1a1e" stroke-width=".5" fill="none" opacity=".75"/>`;
  s += `<path d="M22 40C26 44 32 44 36 40L34 46C28 48 22 46 20 42Z" fill="#14161a"/>`;
  // eye
  s += `<circle cx="29" cy="29.4" r="2.6" fill="#f4e6a0"/><circle cx="29" cy="29.4" r="1.6" fill="#0c0c10"/><circle cx="28.4" cy="28.8" r=".6" fill="#fff"/>`;
  // beak
  s += `<path d="M24 25C14 24 9 31 10 38C11 43 16 45 19 41C19 37 21 35 25 34Z" fill="url(#${beak})"/><path d="M14 27C18 25 22 25 24 26" stroke="#8a8a96" stroke-width=".8" fill="none" opacity=".8"/>
    <path d="M19 41C22 46 28 45 31 40C27 38 22 38 19 41Z" fill="#202026"/><path d="M12 36C14 32 18 30 22 31" stroke="#0a0a0c" stroke-width=".6" fill="none" opacity=".6"/>`;
  // legs and feet gripping the branch
  s += `<path d="M42 82C42 86 42 88 43 90M50 82C50 85 51 88 52 90" stroke="#f0a824" stroke-width="4.4" stroke-linecap="round"/>`;
  s += `<g fill="none" stroke-linecap="round"><path d="M43 88L37 90.6M43 89L47 93.6M51 88L46 92.6M52 90L57 92.6" stroke="#2e2e36" stroke-width="3.2"/><path d="M43 88L37 90.6M43 89L47 93.6M51 88L46 92.6M52 90L57 92.6" stroke="#8a8a96" stroke-width="2"/><path d="M43 88L37 90.6M51 88L46 92.6" stroke="#c0c0cc" stroke-width=".6"/></g><path d="M36.4 91l-1.4 1.2M47.6 94.4l-.8 1.4M45.6 93.4l-1.2 1.2M57.6 93.4l1.4 1" stroke="#101014" stroke-width="1.2" stroke-linecap="round"/>`;
  s += `<path d="M40 93C44 95 48 95 52 93" stroke="#2a1a0e" stroke-width="1" fill="none" opacity=".6"/>`;

  // ---- foreground leaves, flower
  s += leaf(0, 76, -20, 46, 10, "#58c8b8", "#2a8a8a", "#d6fff0") + leaf(2, 70, 40, 34, 8, "#3ba070", "#1a6a4a", "#d6fff0");
  s += `<path d="M2 74C8 64 14 60 22 60" stroke="#e8602a" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M3 73C8 66 14 63 20 63C15 66 10 69 6 76Z" fill="#f08a3a"/><path d="M7 70C11 66 15 65 18 64" stroke="#ffd0a0" stroke-width=".7" fill="none"/><path d="M12 60C14 54 20 52 25 55C21 56 18 58 16 62Z" fill="#ff6a8a"/>`;
  s += leaf(90, 20, -30, 40, 9, "#2a8a4a", "#146a3a") + leaf(80, 16, 20, 36, 8, "#5ab04a", "#2a7a3a");
  s += frond(84, 106, -70, 40, "#2f9a5a", "#9fe0a8") + frond(70, 120, -80, 36, "#238a4e", "#9fe0a8") + leaf(96, 110, -20, 30, 7, "#1f7a4a", "#0e4a30");
  s += `<rect y="98" width="100" height="72" fill="url(#${sh})" opacity=".3"/>`;
  return trim(defs + s);
};
