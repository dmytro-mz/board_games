// Card 16: Warthog — a warthog (tusks, face warts, mane, upright tufted tail) in an autumn forest clearing, a fence and a treehouse behind.
const lg = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const rnd = (s) => { const a = Math.sin(s * 127.1 + 311.7) * 43758.5453; return a - Math.floor(a); };
const ticks = (x0, y0, w, h, n, seed, len = 3, lean = 0.6) => {
  let d = "";
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd(seed + i) * w, y = y0 + rnd(seed * 3 + i * 1.7) * h, l = len * (0.6 + rnd(i + seed * 7) * 0.8);
    d += `M${x.toFixed(1)} ${y.toFixed(1)}q${lean} ${(l * 0.5).toFixed(1)} ${lean * 1.6} ${l.toFixed(1)}`;
  }
  return d;
};
const mane = (x0, x1, yf, n, seed, k = 1) => {
  let d = "";
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), x = x0 + (x1 - x0) * t, y = yf(x), len = (9 - t * 4.6 + rnd(i + seed) * 2.6) * k;
    d += `M${x.toFixed(1)} ${(y + 2.5).toFixed(1)}L${(x + 3.4 + rnd(i) * 1.2).toFixed(1)} ${(y - len).toFixed(1)}L${(x + 4.2).toFixed(1)} ${(y + 2.5).toFixed(1)}Z`;
  }
  return d;
};
const trunk = (x, w, c1, c2, o = 1) => `<rect x="${x}" y="0" width="${w}" height="118" fill="${c1}" opacity="${o}"/><rect x="${x + w * 0.62}" y="0" width="${w * 0.38}" height="118" fill="${c2}" opacity="${0.6 * o}"/>`;

const trim = (s) => s.replace(/(\d)\.(\d)\d+/g, "$1.$2").replace(/(\d)\.0(?!\d)/g, "$1");

export const art = (K) => {
  const sky = K.uid("sk"), skin = K.uid("sn"), skin2 = K.uid("s2"), grass = K.uid("gs"), ray = K.uid("ry"), glow = K.uid("gl"), manec = K.uid("mn"), tusk = K.uid("tu"), body = K.uid("bd"), wood = K.uid("wd"), sh = K.uid("sh");
  const BODY = "M29 66C30 57 38 51 47 51C57 52 66 57 70 64C73 70 72 77 68 81C64 84 58 82 52 83C46 85 40 91 35 87C29 83 27 73 29 66Z";
  const defs = `<defs>${lg(sky, "#ffc46a", "#fff2c6")}${lg(grass, "#e8b840", "#6a4a1a")}${lg(wood, "#d99a50", "#9a5a28", 1, 0)}${lg(tusk, "#fffaf0", "#d9c9a4", 1, 1)}
    <linearGradient id="${skin}" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#8a7a72"/><stop offset=".5" stop-color="#5e524c"/><stop offset="1" stop-color="#352d2b"/></linearGradient>
    <linearGradient id="${skin2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a403c"/><stop offset="1" stop-color="#241e1c"/></linearGradient>
    <linearGradient id="${manec}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8dcc0"/><stop offset="1" stop-color="#8a7e70"/></linearGradient>
    <radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff4c8" stop-opacity=".9"/><stop offset="1" stop-color="#fff4c8" stop-opacity="0"/></radialGradient>
    <linearGradient id="${ray}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b0" stop-opacity=".55"/><stop offset="1" stop-color="#fff0b0" stop-opacity="0"/></linearGradient>
    <linearGradient id="${sh}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1608" stop-opacity="0"/><stop offset=".3" stop-color="#2a1608" stop-opacity=".25"/><stop offset="1" stop-color="#140a04" stop-opacity=".5"/></linearGradient><clipPath id="${body}"><path d="${BODY}"/></clipPath></defs>`;

  let s = `<rect width="100" height="170" fill="url(#${sky})"/><circle cx="40" cy="48" r="38" fill="url(#${glow})"/>`;
  // far trees (blue-teal, hazy) and trunks
  s += trunk(6, 5, "#7f98a0", "#5b7480", 0.75) + trunk(30, 4, "#8aa2a8", "#6a8088", 0.6) + trunk(92, 6, "#7f98a0", "#5b7480", 0.7);
  s += `<path d="M0 84C20 78 40 82 60 78S90 78 100 80V110H0Z" fill="#f2c860" opacity=".6"/>`;
  // treehouse between two trunks
  s += `<g transform="translate(5 -2) scale(.86)"><rect x="52" y="39" width="5" height="76" fill="#5a3a26"/><rect x="76" y="35" width="5" height="80" fill="#4a3020"/><rect x="55" y="32" width="2" height="74" fill="#8a5a38" opacity=".7"/>`;
  s += `<path d="M50 62H84V65H50Z" fill="#6a4228"/><path d="M54 65l-5 8M80 65l5 8" stroke="#6a4228" stroke-width="2"/>
    <rect x="57" y="44" width="20" height="18" fill="url(#${wood})"/><path d="M57 50H77M57 56H77" stroke="#8a4a22" stroke-width=".6" opacity=".7"/>
    <path d="M53 45L67 32L81 45Z" fill="#a8452c"/><path d="M53 45L67 32" stroke="#e2866a" stroke-width="1"/><rect x="60" y="49" width="6" height="7" fill="#ffe08a"/><path d="M63 49V56M60 52.5H66" stroke="#9a5a28" stroke-width=".6"/><rect x="69" y="52" width="5" height="10" fill="#6a3a20"/>
    <path d="M62 65V92M65 65V92" stroke="#c9a468" stroke-width=".9"/><path d="M62 70H65M62 75H65M62 80H65M62 85H65M62 90H65" stroke="#c9a468" stroke-width=".9"/></g>`;
  s += `<path d="M44 0H96V30C84 24 76 34 62 30C50 28 46 22 44 28Z" fill="#f08a2a" opacity=".6"/>`;
  // canopy leaves
  s += `<path d="M0 0H100V14C90 22 82 12 72 18C62 26 54 14 44 18C34 22 26 12 16 18C8 22 4 16 0 20Z" fill="#f4a43a"/><path d="M0 0H100V6C86 14 76 4 62 9C48 14 36 5 22 11C12 14 6 9 0 12Z" fill="#e2602a"/>`;
  s += `<g fill="#f6c448" opacity=".95"><circle cx="8" cy="20" r="3"/><circle cx="26" cy="22" r="3.4"/><circle cx="52" cy="22" r="3"/><circle cx="74" cy="24" r="3.4"/></g>`;
  // rays
  s += `<path d="M20 0L38 0L26 100L-2 100Z" fill="url(#${ray})"/><path d="M42 0L52 0L50 100L28 100Z" fill="url(#${ray})" opacity=".6"/>`;
  // near trunks left (dark with teal)
  s += `<rect x="-2" y="0" width="11" height="116" fill="#4a3426"/><rect x="5" y="0" width="4" height="116" fill="#7a5638" opacity=".8"/><path d="M2 40h5M0 70h6" stroke="#2a1a10" stroke-width="1"/>`;
  s += `<path d="M9 90C13 84 14 78 14 72" stroke="#4a3426" stroke-width="3" fill="none"/>`;
  // ground, path, fence
  s += `<path d="M0 90C20 85 44 90 64 86S90 86 100 88V170H0Z" fill="url(#${grass})"/>`;
  s += `<path d="M0 96C16 92 32 96 52 94" stroke="#fff0a0" stroke-width="1" fill="none" opacity=".5"/>`;
  s += `<g stroke="#6a4228" stroke-linecap="round"><path d="M14 80H98M14 87H98" stroke-width="2.6"/><path d="M14 80H98" stroke="#d9a060" stroke-width=".7" transform="translate(0 -.8)"/>${[16, 34, 52, 70, 88].map((x) => `<path d="M${x} 74V94" stroke-width="3"/><path d="M${x - .6} 74V94" stroke="#c98a50" stroke-width=".8"/>`).join("")}</g>`;
  s += `<path d="M0 100C20 96 40 100 60 98S88 98 100 100V170H0Z" fill="#a8741e" opacity=".5"/>`;
  s += `<ellipse cx="48" cy="100" rx="34" ry="4.6" fill="#2a1608" opacity=".55"/>`;

  // ---- the warthog (faces left): heavy shoulders, sloping back, small rump
  const topY = (x) => (x < 40 ? 56 - (x - 28) * 0.42 : 51 + (x - 40) * 0.4);
  // tail (thin, upright, tuft)
  s += `<path d="M71 62C74 59 75 55 74 50" stroke="#2e2624" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M74 50C72.4 47 72 45 72.4 43M74 50C74 47 74.6 45 75.6 43.4M74 50C75.6 48 76.6 47 77 46.6" stroke="#1c1614" stroke-width="1.2" stroke-linecap="round" fill="none"/>`;
  // far legs: slim, jointed, with knees and small hooves
  const leg = (x, kneeBack, c, hoof = "#14100e") => `<path d="M${x} 80C${x - 1.4} 85 ${x - 0.4 + kneeBack} 89 ${x + 0.4} 92.4C${x} 95 ${x + 0.2} 97 ${x} 99.2L${x + 3.6} 99.2C${x + 3.4} 97 ${x + 3.6} 95 ${x + 3.8} 92.4C${x + 5.4 + kneeBack * 0.4} 89 ${x + 5} 85 ${x + 5.6} 80Z" fill="${c}"/><path d="M${x - 0.4} 98.6h4.6v2.6h-4.6Z" fill="${hoof}"/>`;
  s += leg(44, 0.6, "url(#" + skin2 + ")") + leg(55, -0.8, "url(#" + skin2 + ")");
  s += leg(34, 0.8, "url(#" + skin + ")") + leg(60, -1, "url(#" + skin + ")");
  s += `<path d="M35 86C35 90 35.4 95 35.6 98M61 88C61 91 61.4 95 61.6 98" stroke="#b09a88" stroke-width=".5" fill="none" opacity=".7"/>`;
  // body
  s += `<path d="${BODY}" fill="url(#${skin})"/>`;
  s += `<g clip-path="url(#${body})"><path d="${ticks(26, 52, 52, 38, 56, 4, 3.4)}" stroke="#1c1614" stroke-width=".5" fill="none" opacity=".5" stroke-linecap="round"/>
    <path d="${ticks(28, 52, 40, 14, 30, 14, 2.6)}" stroke="#c8b8a0" stroke-width=".5" fill="none" opacity=".55" stroke-linecap="round"/>
    <path d="M30 63C34 55 42 51 50 52C58 53 65 58 69 64" stroke="#ffd08a" stroke-width="1.8" fill="none" opacity=".75"/>
    <path d="M32 86C42 90 50 84 58 83C64 83 68 81 71 78" stroke="#14100e" stroke-width="3" fill="none" opacity=".35"/>
    <path d="M30 70C30 78 33 84 37 86" stroke="#7a6a62" stroke-width="1.6" fill="none" opacity=".5"/></g>`;
  // hind thigh (smaller rump)
  s += `<path d="M56 68C58 61 66 61 69 68C71 75 68 81 64 83L58 83C55 78 54 73 56 68Z" fill="#6a5e58"/><path d="M58 68C60 63 65 63 68 67" stroke="#e0b078" stroke-width="1" fill="none" opacity=".7"/>`;
  // near legs
  // mane along the whole back, shoulders to rump
  s += `<path d="${mane(32, 68, (x) => topY(x), 24, 3, 0.95)}" fill="#6a5a4c"/>`;
  s += `<path d="${mane(28, 66, (x) => topY(x) + 1, 26, 8, 1.1)}" fill="url(#${manec})"/>`;
  s += `<path d="${mane(28, 58, (x) => topY(x) + 3, 14, 12, 0.7)}" fill="#f4ead2" opacity=".55"/>`;
  // ear
  s += `<path d="M27 58L31 46L38 59Z" fill="#4a403c"/><path d="M29 58L31.4 49.4L35.4 58.6Z" fill="#a8806a"/><path d="M31 46l.6 -2.6M33 48l1.6 -2" stroke="#e8dcc0" stroke-width=".7" stroke-linecap="round"/>`;
  // head (long, flat, wide)
  s += `<path d="M32 56C24 55 17 60 12 67C7 72 6 78 10 81C14 84 21 83 26 80C31 77 35 71 35 63Z" fill="url(#${skin})"/>`;
  s += `<path d="M32 56C24 55 17 60 12 67C8 71 7 75 7 77" stroke="#ffd08a" stroke-width="1.3" fill="none" opacity=".75"/>`;
  s += `<path d="${ticks(14, 58, 20, 22, 14, 33, 2.4)}" stroke="#1c1614" stroke-width=".45" fill="none" opacity=".45" stroke-linecap="round"/>`;
  // snout disc
  s += `<path d="M8 71C5 72 4 79 7 82C10 84 14 82 14 78C14 74 12 71 8 71Z" fill="#2e2624"/><path d="M6 76C5 77 6 80 8 81" stroke="#7a6a62" stroke-width=".7" fill="none"/><ellipse cx="7" cy="77.4" rx="1" ry="1.6" fill="#0a0808"/>`;
  // warts
  s += `<ellipse cx="20" cy="72" rx="3.4" ry="2.5" fill="#7a6860" transform="rotate(-15 20 72)"/><ellipse cx="19.4" cy="71.2" rx="1.6" ry="1" fill="#a89484" opacity=".8"/><ellipse cx="25" cy="74" rx="2.2" ry="1.6" fill="#6e5e58"/><ellipse cx="14" cy="68" rx="2.2" ry="1.6" fill="#76645c"/><ellipse cx="29" cy="68" rx="2" ry="1.6" fill="#6e5e58"/>`;
  // mouth + tusks
  s += `<path d="M10 82C16 84 22 82 26 79" stroke="#14100e" stroke-width="1" fill="none" stroke-linecap="round"/>`;
  s += `<path d="M17 80C12 85 5 82 3 73C2 69 3 66 4 64C6 70 9 74 14 76Z" fill="url(#${tusk})"/><path d="M4 64C3 67 3 70 4.4 74" stroke="#fff" stroke-width=".6" fill="none" opacity=".8"/><path d="M13 82C11 84 8 85 6 84C9 83 11 81 12 80Z" fill="#e8dcc0"/>`;
  // eye
  s += `<ellipse cx="24" cy="63" rx="2.1" ry="1.8" fill="#14100e"/><circle cx="23.4" cy="62.4" r=".6" fill="#fff"/><path d="M21 61C23 59.4 26 59.6 27.4 61" stroke="#1c1614" stroke-width=".9" fill="none"/>`;

  // ---- foreground leaves, mushrooms, falling leaves
  s += `<g fill="#e2602a">${[[18, 20, 20], [86, 38, -30], [62, 12, 40], [30, 40, 10]].map(([x, y, a]) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0C3 -2 5 1 5 4C2 5 0 3 0 0Z"/>`).join("")}</g>`;
  s += `<g fill="#f6c448">${[[40, 30, 60], [72, 14, -20], [92, 26, 30]].map(([x, y, a]) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0C3 -2 5 1 5 4C2 5 0 3 0 0Z"/>`).join("")}</g>`;
  s += `<g stroke-linecap="round" fill="none">${Array.from({ length: 24 }, (_, i) => { const x = i * 4.4 + 1, h = 5 + rnd(i + 3) * 9; return `<path d="M${x} 108q${(rnd(i) - 0.5) * 5} ${-h * 0.6} ${(rnd(i + 1) - 0.5) * 7} ${-h}" stroke="${["#8a5a1e", "#c8902a", "#e8b040"][i % 3]}" stroke-width="1.3"/>`; }).join("")}</g>`;
  s += `<g><path d="M86 100h2v8h-2Z" fill="#f4e8d0"/><path d="M82 100C82 94 92 94 92 100Z" fill="#d84a2a"/><circle cx="86" cy="97.6" r=".7" fill="#fff"/><circle cx="89" cy="98.4" r=".6" fill="#fff"/></g>`;
  s += `<rect y="96" width="100" height="74" fill="url(#${sh})"/>`;
  return trim(defs + s);
};
