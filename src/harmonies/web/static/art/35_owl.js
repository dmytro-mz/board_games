// Card 35: Owl (Spirit) - a grey-green owl, wings spread, seen from the front, gripping a trunk in a dark leafy night forest.
const f = (n) => Math.round(n * 10) / 10;

export const art = (K) => {
  const bg = K.uid("ob"), fe = K.uid("of"), fe2 = K.uid("og"), moon = K.uid("om"), chest = K.uid("oc"), trunk = K.uid("ot"), disc = K.uid("od"), ground = K.uid("oh"), eye = K.uid("oe");
  const F = K.uid("oF"), R = K.uid("oR"), LF = K.uid("oL"), W = K.uid("oW");
  // pieces are drawn once as unit shapes and placed with <use>: a feather points up, 1 long, .18 wide
  const fth = (a, len, fill, ox, oy, sw = 0.5, stroke = "#eef4dc", id = F) =>
    `<use href="#${id}" transform="translate(${ox} ${oy}) rotate(${f(a)}) scale(${f(len)})" fill="${fill}" stroke="${stroke}" stroke-width="${f(sw / len * 100) / 100}"/>`;
  const wing = () => {
    const sx = 33, sy = 56;
    let s = "";
    for (let i = 0; i < 9; i++) s += fth(-24 - i * 9.6, 22 + Math.sin(((i + 1.6) / 10.6) * 3.14) * 12, `url(#${fe})`, sx, sy);
    for (let i = 0; i < 8; i++) s += fth(-30 - i * 10.6, 14 + Math.sin(((i + 1.4) / 9.6) * 3.14) * 6, `url(#${fe2})`, sx, sy, 0.45, "#f4f8e8");
    for (let i = 0; i < 8; i++) s += fth(-34 - i * 10.8, 9 + Math.sin(((i + 1) / 9) * 3.14) * 3, "#c6dc6c", sx, sy, 0.4, "#f6fae8", R);
    for (let i = 0; i < 6; i++) s += fth(-42 - i * 12, 5.4, "#eaf2b8", sx, sy, 0.35, "#fff", R);
    return s;
  };
  const leaf = (x, y, len, a, c) => `<use href="#${LF}" transform="translate(${x} ${y}) rotate(${a}) scale(${len})" fill="${c}"/>`;
  const dark = ["#142e34", "#1c3e3e", "#245046", "#2e6050", "#1a4a58", "#34705a"];
  const mass = (list) => list.map(([x, y, l, a], i) => leaf(x, y, l, a, dark[i % 6])).join("");
  const left = mass([[4, 100, 30, -20], [10, 104, 34, 10], [16, 100, 26, 34], [3, 82, 24, -50], [8, 90, 28, -30], [20, 106, 24, 50], [2, 66, 22, -70], [12, 78, 20, 20], [18, 92, 22, 55], [24, 100, 20, 70]]);
  const right = mass([[78, 100, 30, 20], [70, 104, 34, -10], [64, 100, 26, -34], [79, 82, 24, 50], [72, 90, 28, 30], [60, 106, 24, -50], [78, 66, 22, 70], [68, 78, 20, -20], [62, 92, 22, -55], [56, 100, 20, -70]]);
  const accents = [[7, 88, 12, -35, "#a85a6a"], [14, 96, 9, 20, "#d08a5a"], [72, 86, 12, 38, "#a85a6a"], [66, 94, 9, -22, "#e0a070"], [10, 72, 8, -60, "#c86a7a"], [74, 72, 8, 62, "#c86a7a"]]
    .map(([x, y, l, a, c]) => leaf(x, y, l, a, c)).join("");
  const front = [[6, 130, 30, -20], [14, 140, 26, 14], [24, 136, 22, 40], [66, 134, 28, 24], [76, 128, 30, -14], [58, 140, 22, -36]]
    .map(([x, y, l, a], i) => leaf(x, y, l, a, ["#2a6a54", "#1e5446", "#3a7a5a", "#245a4c"][i % 4])).join("");
  // chest: streaks on the upper rows, overlapping scallops lower down
  let ch = "";
  for (let y = 52; y < 84; y += 4.4) {
    const hw = 14.4 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 66) / 21, 2))) - 2.4;
    if (hw < 3) continue;
    const upper = y < 60, off = Math.round((y - 52) / 4.4) % 2 ? 2.7 : 0;
    for (let x = 40 - hw + off; x <= 40 + hw - 0.5; x += 5.4) {
      ch += upper ? `M${f(x)} ${f(y - 1.5)}l.4 3.2` : `M${f(x - 2.4)} ${f(y)}q2.4 3 4.8 0`;
    }
  }
  const stars = [[8, 22], [20, 14], [34, 26], [52, 18], [66, 34], [12, 42], [72, 20], [58, 44]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${0.5 + (i % 3) * 0.3}"/>`).join("");
  const foot = (x, d) => `<g stroke-linecap="round" fill="none"><path d="M${x - 2.6 * d} 82 l-.8 4.2 M${x} 82.4 v4.6 M${x + 2.6 * d} 82 l.8 4.2" stroke="#f2c050" stroke-width="1.9"/><path d="M${x - 3.4 * d} 86.2 q-.6 2 .6 3.4 M${x} 87 q-.4 2.2 .6 3.6 M${x + 3.4 * d} 86.2 q.6 2 -.6 3.4" stroke="#241a10" stroke-width="1.1"/></g>`;
  return `<defs>
<linearGradient id="${bg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c8a92"/><stop offset=".45" stop-color="#4c5e66"/><stop offset="1" stop-color="#14262a"/></linearGradient>
<linearGradient id="${fe}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#7a9a48"/><stop offset=".6" stop-color="#48683c"/><stop offset=".85" stop-color="#2a4034"/><stop offset="1" stop-color="#1c2c28"/></linearGradient>
<linearGradient id="${fe2}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#b0cc58"/><stop offset=".7" stop-color="#88aa48"/><stop offset="1" stop-color="#5a7c3c"/></linearGradient>
<radialGradient id="${moon}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f4f8ea" stop-opacity=".95"/><stop offset=".5" stop-color="#d8e6d0" stop-opacity=".5"/><stop offset="1" stop-color="#c8d8d0" stop-opacity="0"/></radialGradient>
<radialGradient id="${chest}" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#fbfbee"/><stop offset=".7" stop-color="#e2e8cc"/><stop offset="1" stop-color="#a8bc90"/></radialGradient>
<radialGradient id="${disc}" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="#fffff4"/><stop offset=".8" stop-color="#eaf0d4"/><stop offset="1" stop-color="#b8c8a0"/></radialGradient>
<radialGradient id="${eye}" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ffe45a"/><stop offset=".7" stop-color="#f4a620"/><stop offset="1" stop-color="#c8700e"/></radialGradient>
<linearGradient id="${trunk}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a2e2a"/><stop offset=".4" stop-color="#6a5648"/><stop offset="1" stop-color="#2a2020"/></linearGradient>
<linearGradient id="${ground}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e4a3a"/><stop offset="1" stop-color="#0a1a1a"/></linearGradient>
<path id="${F}" d="M0 0C-.18 -.3 -.17 -.82 0 -1C.17 -.82 .18 -.3 0 0Z" stroke-linejoin="round"/>
<path id="${R}" d="M0 0C-.4 -.3 -.38 -.8 0 -1C.38 -.8 .4 -.3 0 0Z" stroke-linejoin="round"/>
<path id="${LF}" d="M0 0C-.14 -.35 -.12 -.75 0 -1C.12 -.75 .14 -.35 0 0Z"/>
<g id="${W}">${wing()}</g>
</defs>
<rect width="100" height="170" fill="url(#${bg})"/>
<g fill="#fff" opacity=".8">${stars}</g>
<g fill="#fff" opacity=".16"><ellipse cx="22" cy="30" rx="16" ry="3.2"/><ellipse cx="66" cy="44" rx="14" ry="3"/><ellipse cx="50" cy="22" rx="12" ry="2.4"/></g>
<circle cx="40" cy="48" r="40" fill="url(#${moon})"/>
<path d="M0 74 C14 64 22 58 30 62 L30 110 H0Z M80 70 C68 62 60 58 54 64 L54 110 H80Z" fill="#1a3a3a" opacity=".5"/>
${left}${right}${accents}
<path d="M31 83 L49 83 L50 170 H30Z" fill="url(#${trunk})"/>
<path d="M30.4 83.4 C34 81.6 46 81.6 49.6 83.4 L49.6 85.4 C46 86.4 34 86.4 30.4 85.4Z" fill="#8a7664"/>
<path d="M35 88 V112 M40 92 V132 M45 86 V122 M37 122 V150" stroke="#14100e" stroke-width=".7" opacity=".6"/>
<path d="M32.4 90 L31.6 170" stroke="#9a8672" stroke-width=".7" opacity=".5"/>
<use href="#${W}"/>
<use href="#${W}" transform="translate(80 0) scale(-1 1)"/>
<path d="M25 56 C19 69 26 86 40 88 C54 86 61 69 55 56 C53 46 47 41 40 41 C33 41 27 46 25 56Z" fill="url(#${chest})"/>
<path d="M25.4 58 C20.6 70 27 84 40 87.4 C53 84 59.4 70 54.6 58" fill="none" stroke="#9ab088" stroke-width=".9" opacity=".7"/>
<path d="${ch}" fill="none" stroke="#6a8a58" stroke-width=".8" stroke-linecap="round" opacity=".85"/>
<g stroke="#eef4dc" stroke-width=".5" stroke-linejoin="round"><path d="M27.6 54 C22 61 22 72 27 83 C31 78 32.4 68 31.6 58Z" fill="url(#${fe2})"/><path d="M52.4 54 C58 61 58 72 53 83 C49 78 47.6 68 48.4 58Z" fill="url(#${fe2})"/></g>
<g fill="none" stroke="#3a5a30" stroke-width=".5" opacity=".7"><path d="M24.6 62 L30 65.6 M24 68.6 L29.6 71.4 M25.2 75 L29.6 77.4 M55.4 62 L50 65.6 M56 68.6 L50.4 71.4 M54.8 75 L50.4 77.4"/></g>
<g stroke="#eef4dc" stroke-width=".4"><path d="M25.6 81 L26.6 86 L29.4 82Z M54.4 81 L53.4 86 L50.6 82Z" fill="#2a4034"/></g>
<ellipse cx="35.4" cy="81.4" rx="3.8" ry="4.6" fill="#f2f0dc"/><ellipse cx="44.6" cy="81.4" rx="3.8" ry="4.6" fill="#f2f0dc"/>
<path d="M33 79 l2 3 M36 78 l1 4 M43 78 l-1 4 M47 79 l-2 3" stroke="#a8bc90" stroke-width=".4" fill="none"/>
${foot(35.4, 1)}${foot(44.6, -1)}
<path d="M29.4 31 L27.6 24 L35 29Z M50.6 31 L52.4 24 L45 29Z" fill="#7a946a" stroke="#eef4dc" stroke-width=".5" stroke-linejoin="round"/>
<ellipse cx="40" cy="39.6" rx="12.6" ry="11.6" fill="#7e9a6c" stroke="#eef4dc" stroke-width=".6"/>
<path d="M40 31 C36 30 30 32 29.4 38 C29 45 34 50 40 50.6 C46 50 51 45 50.6 38 C50 32 44 30 40 31Z" fill="url(#${disc})"/>
<path d="M40 33 V38.6" stroke="#8aa476" stroke-width=".7" opacity=".7"/>
<path d="M33 31.4 C34 34 37 35.6 40 35 C43 35.6 46 34 47 31.4" fill="none" stroke="#6a8a5a" stroke-width=".9"/>
<path d="M31 41 C30 43 31 46 33 47.6 M49 41 C50 43 49 46 47 47.6 M36 47.6 C38 49.4 42 49.4 44 47.6" stroke="#a8bc94" stroke-width=".4" opacity=".8" fill="none"/>
<circle cx="35.2" cy="39.2" r="5" fill="url(#${eye})" stroke="#6a4a1a" stroke-width=".6"/><circle cx="44.8" cy="39.2" r="5" fill="url(#${eye})" stroke="#6a4a1a" stroke-width=".6"/>
<circle cx="35.2" cy="39.4" r="2.6" fill="#120c08"/><circle cx="44.8" cy="39.4" r="2.6" fill="#120c08"/>
<g fill="#fff"><circle cx="34" cy="38" r="1"/><circle cx="43.6" cy="38" r="1"/><circle cx="36.4" cy="40.8" r=".4" opacity=".7"/><circle cx="46" cy="40.8" r=".4" opacity=".7"/></g>
<path d="M30.4 35.6 Q35.2 31.6 39.8 35 M49.6 35.6 Q44.8 31.6 40.2 35" fill="none" stroke="#3a4a30" stroke-width="1" stroke-linecap="round"/>
<path d="M37.8 42.6 C38.6 41.8 41.4 41.8 42.2 42.6 L40 47Z" fill="#d89a2a" stroke="#8a5a14" stroke-width=".4" stroke-linejoin="round"/>
<path d="M0 106 C24 100 46 110 100 102 V170 H0Z" fill="url(#${ground})"/>
<path d="M0 124 C34 116 62 128 100 120 V170 H0Z" fill="#0c1e1c"/>
${front}
<g fill="#e0a8b0" opacity=".85"><circle cx="12" cy="116" r="1.2"/><circle cx="70" cy="114" r="1.1"/><circle cx="22" cy="150" r="1"/></g>`;
};
