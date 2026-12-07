// Card 34: Deer (Spirit) - a luminous blue-teal stag on a stone path in a misty forest of tall pale trunks.
const f = (n) => Math.round(n * 10) / 10;

export const art = (K) => {
  const bg = K.uid("db"), body = K.uid("dd"), glow = K.uid("dg"), clip = K.uid("dc"), floor = K.uid("df"), mist = K.uid("dm"), belly = K.uid("dl");
  // pale trunks: [x, width, base colour, light colour]
  const trunks = (list, y1) => list.map(([x, w, c, l]) =>
    `<rect x="${x}" y="0" width="${w}" height="${y1}" fill="${c}"/><rect x="${x}" y="0" width="${f(w * 0.34)}" height="${y1}" fill="${l}"/><rect x="${f(x + w * 0.76)}" y="0" width="${f(w * 0.24)}" height="${y1}" fill="#fff" opacity=".18"/>`).join("");
  const far = trunks([[2, 7, "#d8c6ee", "#f4eafc"], [14, 5, "#e6d8f4", "#fbf4ff"], [30, 9, "#dccaf0", "#f6ecfc"], [48, 6, "#e8dcf6", "#fff"], [62, 10, "#d4c0ec", "#f2e6fb"], [78, 8, "#e0d0f2", "#f8f0ff"]], 106);
  const near = trunks([[0, 6, "#b8a0dc", "#e2d2f6"], [68, 7, "#b4a0d8", "#e0d4f4"], [20, 4, "#c8b4e6", "#eadcf8"]], 106);
  const maze = `<g fill="none" stroke="#fff" stroke-width="1.1" opacity=".8" stroke-linejoin="round"><path d="M4 8 H12 V16 H20 V6 H28 V20 H36"/><path d="M52 6 H60 V14 H68 V6"/><path d="M42 18 V8 H48"/><path d="M62 22 H74 V12"/></g><g fill="#fff" opacity=".35"><rect x="13" y="9" width="6" height="6"/><rect x="29" y="7" width="6" height="12"/><rect x="61" y="7" width="6" height="6"/></g>`;
  const leaf = (x, y, len, a, c, w = 3) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0 C${-w} ${-len * 0.35} ${-w * 0.8} ${-len * 0.75} 0 ${-len} C${w * 0.8} ${-len * 0.75} ${w} ${-len * 0.35} 0 0Z" fill="${c}"/>`;
  const cols = ["#2a62d8", "#3d86ee", "#1fa8c8", "#6a7af0", "#14439c"];
  const plants = Array.from({ length: 34 }, (_, i) => {
    const x = (i * 29 + 7) % 98 + 1, y = 108 + ((i * 17) % 40), len = 14 + ((i * 11) % 14);
    return leaf(x, y, len, ((i * 37) % 70) - 35, cols[i % 5], 2.2 + (i % 3) * 0.7);
  }).join("");
  const sideLeaves = [[6, 100, 26, -24], [12, 102, 20, 12], [74, 100, 24, 22], [68, 102, 18, -12], [3, 98, 18, 6], [78, 98, 18, -6]]
    .map(([x, y, l, a], i) => leaf(x, y, l, a, ["#3d86ee", "#1fa8c8", "#5aa0f6"][i % 3], 3.4)).join("");
  const sparkles = [[44, 28, 1.3], [52, 44, 1], [16, 62, 1.1], [60, 52, 0.9], [26, 82, 0.8], [66, 78, 1]]
    .map(([x, y, r]) => `<path transform="translate(${x} ${y})" d="M0 ${-r * 2} L${r * 0.4} ${-r * 0.4} L${r * 2} 0 L${r * 0.4} ${r * 0.4} L0 ${r * 2} L${-r * 0.4} ${r * 0.4} L${-r * 2} 0 L${-r * 0.4} ${-r * 0.4}Z" fill="#fff" opacity=".9"/>`).join("");

  const bodyPath = "M13 47 C13 44 16 40 20 38 L24 36 C28 40 33 50 40 57 C48 58 56 58 62 59 C67 60 69 66 67 72 C66 77 62 80 57 80 C50 81 42 81 37 78 C33 75 31 72 30 69 C26 64 23 56 21 49 C19 49 17 49.5 15 49.5 C13.5 49.5 12.5 48.5 13 47Z";
  const nearFore = "M29 68 C28 75 31 80 31 85 C31 89 30.4 92 30 95 L29 96.6 L33.6 96.6 L33.6 94.5 C33.6 91 34 88 34.4 85 C35 80 38 74 38 69Z";
  const farFore = "M40 72 C40 78 42 82 42 86 C42 90 41.6 92 41.2 95 L40.4 96.6 L44.8 96.6 L44.6 94.5 C44.6 91 45 88 45.4 85 C46 80 48 76 48 72Z";
  const nearHind = "M57 70 C55 77 58 82 60 85 L59 94 L58 96.6 L63 96.6 L63 94 C63 91 64 88 64.4 84 C66 78 67 72 66 66Z";
  const farHind = "M49 74 C49 80 52 84 53 87 L52 95 L51 96.6 L56 96.6 L56 93 C56 90 57 87 57 84 C58 80 58 76 57 72Z";
  const antler = (dx, c, w, o) => `<g transform="translate(${dx} 0)" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"><path d="M23 37 C20 32 22 27 27 22 C28 21 29 20 30 19"/><path d="M22 34.5 C20 33 18 31 16.4 29"/><path d="M22.2 30.6 C20.4 28 19 25.6 18.4 23"/><path d="M24.4 26.4 C23 23 22.4 21 22.6 19.6"/><path d="M28.4 21.2 C30.4 20.6 32.2 20.4 34 20.6"/><path d="M27 23.6 C28 24.6 30 25.4 32 25.4"/></g>`;
  return `<defs>
<linearGradient id="${bg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9a4e6"/><stop offset=".5" stop-color="#e8d6f4"/><stop offset=".85" stop-color="#d6e0f4"/><stop offset="1" stop-color="#b8c8ee"/></linearGradient>
<linearGradient id="${body}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fe4e6"/><stop offset=".45" stop-color="#3fb4e0"/><stop offset="1" stop-color="#2468c8"/></linearGradient>
<linearGradient id="${belly}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8fbff" stop-opacity="0"/><stop offset="1" stop-color="#e8fbff" stop-opacity=".95"/></linearGradient>
<radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#bff6ff" stop-opacity=".95"/><stop offset=".55" stop-color="#9ee0ff" stop-opacity=".4"/><stop offset="1" stop-color="#9ee0ff" stop-opacity="0"/></radialGradient>
<linearGradient id="${floor}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8e4f8"/><stop offset="1" stop-color="#a8a8d8"/></linearGradient>
<linearGradient id="${mist}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".75"/></linearGradient>
<clipPath id="${clip}"><path d="${bodyPath}"/><path d="${nearFore}"/><path d="${nearHind}"/></clipPath>
</defs>
<rect width="100" height="170" fill="url(#${bg})"/>
${far}${maze}
<rect y="30" width="100" height="70" fill="url(#${mist})"/>
${near}
<path d="M0 70 C20 62 40 74 100 64 V100 H0Z" fill="#fff" opacity=".28"/>
<ellipse cx="40" cy="62" rx="42" ry="44" fill="url(#${glow})"/>
<path d="M-4 104 L12 90 H66 L84 104Z" fill="url(#${floor})"/>
<path d="M-2 108 L10 96 H68 L82 108Z" fill="#cfcbec"/><path d="M-6 114 L8 102 H70 L86 114Z" fill="#b6b2e0"/>
<g stroke="#fff" stroke-width=".6" opacity=".7"><path d="M12 90 H66 M10 96 H68 M8 102 H70"/></g>
<ellipse cx="42" cy="96.4" rx="30" ry="2.6" fill="#3a3a8a" opacity=".35"/>
<g>
<path d="${farFore}" fill="#2a74c8"/><path d="${farHind}" fill="#2a74c8"/>
<path d="M40.4 96.6 H44.8 V95 H41Z M51 96.6 H56 V95 H51.4Z" fill="#14306a"/>
${antler(5, "#8ad8f4", 1.3, 0.7)}
<path d="M20 38 C26 32 34 31 38.6 33.6 C34 38 28 41 22.6 40.6Z" fill="#2f8ad4"/>
<g fill="url(#${body})"><path d="${bodyPath}"/><path d="${nearFore}"/><path d="${nearHind}"/></g>
<g clip-path="url(#${clip})">
<rect x="10" y="66" width="62" height="32" fill="url(#${belly})" opacity=".7"/>
<path d="M21 49 C23 57 27 65 32 71 C36 75 40 77 46 78 C40 72 34 66 30 58 C27 54 25 50 23.6 47Z" fill="#dff8ff" opacity=".6"/>
<path d="M24 36 C28 40 33 50 40 57 C48 58 56 58 62 59 C67 60 69 66 67 72" fill="none" stroke="#1850b8" stroke-width="3.4" opacity=".55"/>
<path d="M24 36 C28 40 33 50 40 57 C48 58 56 58 62 59 C66 60 68 64 68 68" fill="none" stroke="#e8ffff" stroke-width=".9" opacity=".9" transform="translate(-.4 -1)"/>
<path d="M58 62 C66 62 68 70 64 78 C62 70 60 66 58 62Z" fill="#e8fbff" opacity=".85"/>
<g fill="#e8ffff" opacity=".85"><circle cx="46" cy="62" r=".9"/><circle cx="52" cy="63" r=".9"/><circle cx="41" cy="60" r=".8"/><circle cx="49" cy="68" r=".8"/><circle cx="56" cy="68" r=".8"/><circle cx="44" cy="68" r=".7"/></g>
<path d="M56 64 C62 66 64 72 62 78" fill="none" stroke="#e8ffff" stroke-width=".8" opacity=".7"/>
<path d="M28 88 H36 V97 H28Z M58 90 H68 V97 H58Z" fill="#164a9c" opacity=".35"/>
</g>
<path d="M29.4 95 H33.8 L33.6 96.6 H29Z M58.4 95 H63 L63 96.6 H58Z" fill="#14306a"/>
<path d="M30 69 C31 71 33 73 37 75" fill="none" stroke="#e8ffff" stroke-width=".7" opacity=".8"/>
<path d="M20 38 C26 31 33 30 39 33 C33 37 28 40 23 40.4Z" fill="#3fa0e0"/>
<path d="M22.4 38.8 C27 34.6 32 33.6 35.6 34.4 C32 37 28 39 23.6 39.4Z" fill="#a8ecf6" opacity=".85"/>
<path d="M13.6 47.4 C14 44 16.6 41 20.4 39.2" fill="none" stroke="#f0ffff" stroke-width=".8" opacity=".85"/>
<ellipse cx="14.2" cy="47.6" rx="1.5" ry="1.1" fill="#1c2a5a"/>
<path d="M15 49.4 C17 49.6 19 49.4 21 48.6" stroke="#1c2a5a" stroke-width=".5" fill="none" opacity=".7"/>
<ellipse cx="19.6" cy="42.2" rx="1.5" ry="1.15" fill="#0e1a44"/><circle cx="19.2" cy="41.8" r=".45" fill="#fff"/>
<path d="M17.4 40.6 Q19.6 39.4 21.8 41" stroke="#1c4a9a" stroke-width=".5" fill="none"/>
<path d="M62.6 59.6 C64.6 57.6 66 58 66.6 60" fill="#e8fbff"/>
${antler(0, "#e8ffff", 1.9, 1)}
<path d="M23 37 C20 32 22 27 27 22" fill="none" stroke="#6ad0ee" stroke-width=".6" opacity=".8"/>
</g>
${sparkles}
<path d="M0 100 C24 96 46 106 100 98 V170 H0Z" fill="#101a5e"/>
<path d="M0 118 C30 112 60 122 100 114 V170 H0Z" fill="#0a1244"/>
${plants}${sideLeaves}
<path d="M0 104 C30 100 50 108 100 102" fill="none" stroke="#c8d8ff" stroke-width=".8" opacity=".5"/>
<g fill="#cfe4ff" opacity=".85"><circle cx="10" cy="124" r="1.3"/><circle cx="86" cy="120" r="1.1"/><circle cx="30" cy="150" r="1"/></g>`;
};
