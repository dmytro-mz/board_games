// Card 33: Butterfly (Spirit) - a large yellow-and-blue swallowtail over lavender, blue petals swirling in a bright sky.
const f = (n) => Math.round(n * 10) / 10;

export const art = (K) => {
  const c1 = K.uid("bk"), bg = K.uid("bb"), fw = K.uid("bf"), hw = K.uid("bh"), hill = K.uid("bg"), eye = K.uid("be"), cl = K.uid("bc"), body = K.uid("bd");
  // the left half of the butterfly; the right half is its mirror image about x = 40
  const FORE = "M38 50 C33 36 21 22 8 24 C1 35 3 53 16 59 C23 62 31 59 38 55Z";
  const HIND = "M38 55 C32 58 25 58 20 63 C14 69 15 76 20 80 C21 84 19 89 22 94 C25 95 28 91 30 86 C33 81 36 77 38 73Z";
  const veins = (list) => list.map(([x1, y1, x2, y2]) => `<path d="M${x1} ${y1} Q${f((x1 + x2) / 2 + (y2 - y1) * 0.06)} ${f((y1 + y2) / 2 - (x2 - x1) * 0.06)} ${x2} ${y2}" fill="none" stroke="#10163a" stroke-width=".4" opacity=".7"/>`).join("");
  const half = `
<path d="${HIND}" fill="url(#${hw})" stroke="#10163a" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M37 56 C31 59 25 60 21 64 C16 69 17 75 21 78 C23 79 24 78 24 76 C22 73 22 69 26 66 C30 63 34 62 37 61Z" fill="#10163a"/>
<g fill="#4aa0ee"><path d="M19.4 69 q-1 3 1 5.6 q2 -1.4 1.6 -4Z"/><path d="M24 63.4 q-2.4 1.4 -2.6 4 q2.6 .8 3.8 -1.4Z"/><path d="M29.4 61.4 q-2.6 .2 -3.4 2.2 q2.4 1.4 4.4 -.2Z"/></g>
<g fill="#f6d440"><circle cx="17.4" cy="65.6" r=".6"/><circle cx="21" cy="62" r=".6"/><circle cx="26" cy="59.8" r=".6"/><circle cx="21.6" cy="81.6" r=".6"/></g>
<circle cx="27" cy="76" r="3.5" fill="#10163a"/><circle cx="27" cy="76" r="2.7" fill="#ff8a2a"/><circle cx="27" cy="76" r="1.8" fill="#2a6ad8"/><circle cx="26.5" cy="75.5" r=".5" fill="#fff" opacity=".8"/>
<path d="M21 86 L23 91" stroke="#10163a" stroke-width=".8" opacity=".7"/>
${veins([[37, 56, 24, 66], [37, 59, 21, 74], [37, 63, 23, 82], [37, 67, 26, 89], [37, 71, 30, 91]])}
<path d="${FORE}" fill="url(#${fw})" stroke="#10163a" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M38 50 C34 40 28 32 20 28 C16 30 14 34 15 38 C20 44 26 50 32 54 L38 54Z" fill="#f8da48"/>
<g clip-path="url(#${c1})"><path d="${FORE}" fill="none" stroke="#10163a" stroke-width="5"/><path d="M8 24 C1 35 3 53 16 59" fill="none" stroke="#2a5ed6" stroke-width="1.2" opacity=".0"/><path d="M12 29 C7 38 8 49 15 54 C20 57 27 56 33 54" fill="none" stroke="#9ad4ff" stroke-width=".9" stroke-dasharray="1.6 1.8"/><path d="M14 32 C11 39 12 47 17 51 C22 54 27 54 31 52" fill="none" stroke="#10163a" stroke-width=".8"/></g>
${veins([[37, 50, 11, 27], [37, 51, 15, 33], [37, 52, 17, 40], [37, 53, 20, 47], [37, 54, 27, 53]])}
<path d="M28 30 C32 36 35 42 37 48" fill="none" stroke="#bfe6ff" stroke-width=".6" opacity=".8"/>`;
  const petal = (x, y, r, a, c) => `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(a)}) scale(${r})" d="M0 -2 C1.6 -1.4 1.6 1 0 2 C-1.6 1 -1.6 -1.4 0 -2Z" fill="${c}"/>`;
  const swirl = Array.from({ length: 26 }, (_, i) => {
    const t = i / 25, ang = -1.2 + t * 4.6, rad = 6 + t * 40;
    const x = 48 + Math.cos(ang) * rad * 0.9 - t * 8, y = 24 + Math.sin(ang) * rad * 0.4 - t * 6 + (i % 4) * 2;
    return petal(Math.min(Math.max(x, 5), 74), Math.max(y, 20), 1.5 + (i % 3) * 0.7, i * 47, ["#4a96ec", "#8ec6f8", "#a8d4fa", "#c8e4fc"][i % 4]);
  }).join("");
  const lav = (x, y, h, lean) => {
    let s = `<path d="M${x} ${y} C${x + lean * 0.3} ${y - h * 0.5} ${x + lean * 0.7} ${y - h * 0.8} ${x + lean} ${y - h}" stroke="#6a8a4a" stroke-width=".9" fill="none"/>`;
    for (let i = 0; i < 9; i++) {
      const t = 0.3 + i * 0.08, px = x + lean * (t * t * 0.7 + t * 0.3), py = y - h * t;
      s += `<ellipse cx="${f(px + (i % 2 ? 1.1 : -1.1))}" cy="${f(py)}" rx="1.5" ry="2.2" fill="${i % 2 ? "#8a64c8" : "#a888e4"}" transform="rotate(${i % 2 ? 20 : -20} ${f(px)} ${f(py)})"/>`;
    }
    return s;
  };
  const daisies = [[48, 112], [58, 118], [66, 108], [30, 122]].map(([x, y]) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-2.4" rx="1.1" ry="2.2" fill="#fff" transform="rotate(${a})"/>`).join("")}<circle r="1.1" fill="#f6c42a"/></g>`).join("");
  return `<defs>
<linearGradient id="${bg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6cc0ee"/><stop offset=".55" stop-color="#b8e2f4"/><stop offset="1" stop-color="#e6f2e4"/></linearGradient>
<linearGradient id="${fw}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a5ed6"/><stop offset=".6" stop-color="#3f8cee"/><stop offset="1" stop-color="#7cc4f8"/></linearGradient>
<linearGradient id="${hw}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffec7a"/><stop offset=".6" stop-color="#f8d03a"/><stop offset="1" stop-color="#e8a824"/></linearGradient>
<linearGradient id="${hill}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d0e090"/><stop offset=".45" stop-color="#8ab04a"/><stop offset="1" stop-color="#1c2a1a"/></linearGradient>
<radialGradient id="${cl}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="${body}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1a2050"/><stop offset=".5" stop-color="#3a4a90"/><stop offset="1" stop-color="#10143a"/></linearGradient>
<clipPath id="${c1}"><path d="${FORE}"/></clipPath>
</defs>
<rect width="100" height="170" fill="url(#${bg})"/>
<g fill="#fff"><ellipse cx="14" cy="30" rx="22" ry="10" opacity=".7"/><ellipse cx="6" cy="60" rx="18" ry="20" opacity=".55"/><ellipse cx="70" cy="62" rx="22" ry="12" opacity=".6"/><ellipse cx="46" cy="20" rx="16" ry="5" opacity=".5"/></g>
<ellipse cx="40" cy="60" rx="42" ry="36" fill="url(#${cl})"/>
${swirl}
<path d="M0 98 C20 86 42 100 62 92 C78 86 90 92 100 90 V120 H0Z" fill="#d8e6a0" opacity=".9"/>
<path d="M0 104 C24 96 50 110 100 98 V170 H0Z" fill="url(#${hill})"/>
${lav(10, 126, 52, -6)}${lav(18, 128, 40, 4)}${lav(26, 130, 32, -4)}${lav(66, 128, 34, 5)}${lav(72, 126, 44, -3)}
<g transform="translate(41 62) scale(.88) rotate(-10) translate(-40 -62)">
<g>${half}</g>
<g transform="translate(80 0) scale(-1 1)">${half}</g>
<path d="M38.6 46 C37.6 56 38 68 39.2 80 C39.6 82 40.4 82 40.8 80 C42 68 42.4 56 41.4 46 C41 44 39 44 38.6 46Z" fill="url(#${body})"/>
<ellipse cx="40" cy="44.6" rx="2.2" ry="2.6" fill="#1a2050"/>
<path d="M40 51 V78" stroke="#8aa0e0" stroke-width=".5" opacity=".6" stroke-dasharray="1.4 1.6"/>
<path d="M39 42.6 C37 36 33 31 28 29 M41 42.6 C43 36 47 31 52 29" fill="none" stroke="#10163a" stroke-width=".7" stroke-linecap="round"/><circle cx="28" cy="29" r=".9" fill="#10163a"/><circle cx="52" cy="29" r=".9" fill="#10163a"/>
</g>
${daisies}
<path d="M0 138 C30 130 60 144 100 134 V170 H0Z" fill="#1c2c20" opacity=".7"/>
<g stroke="#4a7a30" stroke-width="1.2" stroke-linecap="round" fill="none"><path d="M6 170 C7 160 4 152 8 146 M18 170 C17 160 20 154 16 148 M80 170 C80 160 84 154 82 146 M90 170 C89 162 92 156 90 150"/></g>`;
};
