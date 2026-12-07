// Card 27: Alpaca
// An adult and a cria on a stone terrace in the Andean highlands: striped pastel hills, a blue peak and a blue knoll.
export const art = (K) => {
  const u = K.uid;
  const sk = u("as"), sn = u("asn"), pk = u("apk"), h1 = u("ah1"), h2 = u("ah2"), kn = u("akn"), tr = u("atr"), cl = u("acl"), gl = u("agl"), bd = u("abd"), ng = u("ang");
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
  const f = (n) => n.toFixed(1);
  // a woolly mass: smooth ellipse plus a ring of bumps, lit from the upper left
  const wool = (cx, cy, rx, ry, n, r, dark, light, rot = 0) => {
    let s = "";
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rot, j = 0.85 + rnd() * 0.35;
      const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
      const lit = (-Math.cos(a) * 0.6 - Math.sin(a) * 0.8 + 1) / 2;
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * j)}" fill="${mix(dark, light, lit * 0.85)}"/>`;
    }
    return s + `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${mix(dark, light, 0.45)}"/>`;
  };
  const tufts = (cx, cy, rx, ry, n, c, o = 0.4, len = 2.6) => {
    let d = "";
    for (let i = 0; i < n; i++) {
      const x = cx + (rnd() * 2 - 1) * rx * 0.85, y = cy + (rnd() * 2 - 1) * ry * 0.8;
      d += `M${f(x)} ${f(y)} q${f(len * 0.4)} ${f(len * 0.9)} ${f(len * 0.1)} ${f(len * 1.5)} `;
    }
    return `<path d="${d}" fill="none" stroke="${c}" stroke-width=".6" stroke-linecap="round" opacity="${o}"/>`;
  };
  // one alpaca, facing right, hooves on y = 98 around x = 40
  const alpaca = (t, P, fur = 1) => {
    seed = 31;
    return `<g transform="${t}">
  <path d="M25.6 80 L26.4 97" fill="none" stroke="${P.leg2}" stroke-width="3.6" stroke-linecap="round"/>
  <path d="M52.8 80 L53.2 96.6" fill="none" stroke="${P.leg2}" stroke-width="3.6" stroke-linecap="round"/>
  <path d="M29.6 80 L30.6 97.2" fill="none" stroke="${P.leg}" stroke-width="4.1" stroke-linecap="round"/>
  <path d="M49.4 80 L50 97.2" fill="none" stroke="${P.leg}" stroke-width="4.1" stroke-linecap="round"/>
  <path d="M26 96.4 l1.6 1.8 l-2.8 0 Z M31 96.6 l1.6 1.8 l-2.8 0 Z M53.4 96.2 l1.6 1.8 l-2.8 0 Z M50.4 96.6 l1.6 1.8 l-2.8 0 Z" fill="#3a2a22" stroke="#3a2a22" stroke-width="1"/>
  ${wool(26, 91.6, 2.4, 4.6, 9, 1.7, P.legD, P.legL)}${wool(53, 91.4, 2.4, 4.6, 9, 1.7, P.legD, P.legL)}
  ${wool(30.4, 91.8, 2.7, 4.8, 9, 1.8, P.legD, P.legL)}${wool(49.8, 91.8, 2.7, 4.8, 9, 1.8, P.legD, P.legL)}
  ${wool(30, 80, 3, 3.4, 7, 1.7, P.legD, P.legL)}${wool(49.6, 80, 3, 3.4, 7, 1.7, P.legD, P.legL)}
  <path d="M19.4 62 C16.4 62 14.6 64.8 16 68 C17.4 70.6 20.4 70 21.4 67 Z" fill="${P.body1}"/>
  ${wool(37, 72.6, 16.4, 10.2, 22, 3.8, P.body0, P.body1, 0.2)}
  ${wool(48.6, 73, 5.4, 7.6, 10, 3, P.chest0, P.chest1)}
  ${tufts(36, 72, 15, 8, 22, P.fl, 0.45, 3)}
  ${P.patches || ""}
  <path d="M24 62 C32 58.6 42 58.4 50 61" fill="none" stroke="${P.rim}" stroke-width=".9" stroke-linecap="round" opacity=".7"/>
  <path d="M45.4 63 C47 52 50.4 44 53.4 38.4 L58 41 C58.8 49 59 56 57.4 65 C53 67 48 66 45.4 63 Z" fill="${P.neck}"/>
  ${wool(52, 52.4, 4.8, 12, 13, 2.3, P.neckD, P.neckL, 0.1)}
  ${tufts(52, 54, 5, 10, 12, P.nfl, 0.5, 2.8)}
  <path d="M46 58 C47.6 52 50 46 53 41" fill="none" stroke="${P.rimN}" stroke-width=".8" stroke-linecap="round" opacity=".8"/>
  <path d="M52.6 31.4 C51.4 27.4 49.6 24 50.4 20.4 C52.6 22.4 54.4 26 55 31 Z" fill="${P.neckD}"/>
  <path d="M51.4 29 C50.8 26 50.2 23.6 50.6 21.8" fill="none" stroke="${P.ear}" stroke-width=".8" opacity=".8"/>
  <path d="M57 30.4 C57.6 26.4 58.4 23.6 60.4 21 C61 24.6 60.6 28 59.6 31.4 Z" fill="${P.neckD}"/>
  <path d="M58.2 29 C58.6 26.4 59.2 24.4 60 22.8" fill="none" stroke="${P.ear}" stroke-width=".8" opacity=".8"/>
  <path d="M52 38.4 C50.6 33.4 52.6 29.4 57 29.4 C61.4 29.4 63.4 33.4 63.6 36.4 C65.6 37 66.2 39.4 65.2 41.4 C64 43.6 60.4 44.2 57.6 43.2 C55 42.6 53 41 52 38.4 Z" fill="${P.head}"/>
  <path d="M60.4 36 C62.6 35.2 65.2 36.6 65.8 39 C65.8 41.4 63.2 43.4 60.2 43.2 Z" fill="${P.muzzle}"/>
  ${wool(56.6, 31.2, 4.6, 2.6, 8, 2.1, P.neckD, P.neckL)}
  <path d="M53.4 33.4 Q57 32.6 60 33" fill="none" stroke="${P.fl}" stroke-width=".7" opacity=".6"/>
  <ellipse cx="58.6" cy="35.6" rx="1.35" ry="1.6" fill="#1a110c"/>
  <circle cx="59" cy="35" r=".45" fill="#fff"/>
  <path d="M57.6 33.8 q1 -.9 2.4 -.2" fill="none" stroke="#1a110c" stroke-width=".5"/>
  <path d="M64.4 38.4 l1 .7 l-.3 1.2 l-1.2 -.1 Z" fill="#241712"/>
  <path d="M64.4 41.2 C63 41.8 61.6 42 60.6 41.6" fill="none" stroke="#6a4a3c" stroke-width=".5"/>
  <path d="M52.6 38 C54 41 56.6 43 59.4 43.4" fill="none" stroke="${P.rimN}" stroke-width=".6" opacity=".6"/>
</g>`;
  };
  const patchSet = (c) => [[25, 66.4, 3.2], [22.6, 74, 2.6], [33.6, 62.4, 2.2], [41, 80, 2.4]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity=".5"/><circle cx="${x + r * 0.8}" cy="${y + r * 0.3}" r="${r * 0.7}" fill="${c}" opacity=".4"/>`).join("");
  const adult = { patches: patchSet("#a58662"), body0: "#b49872", body1: "#f3e6cb", chest0: "#cdb28e", chest1: "#fcf3de", fl: "#a2825c", rim: "#fff1d0", leg: "#efe2c6", leg2: "#cdb897", legD: "#c3a984", legL: "#fcf4e0", neck: "#f5ead4", neckD: "#bfa98b", neckL: "#fff8ea", nfl: "#a89478", rimN: "#fff6df", head: "#f2e6d0", muzzle: "#cbb08e", ear: "#c9a98b" };
  const baby = { body0: "#b7a78e", body1: "#fbf3e2", chest0: "#cdbfa6", chest1: "#fffaee", fl: "#c9b79a", rim: "#fff3d6", leg: "#e4d6bc", leg2: "#bcab90", legD: "#bcab90", legL: "#fff6e4", neck: "#f7eedc", neckD: "#c4b399", neckL: "#fffdf4", nfl: "#b9a98c", rimN: "#fff", head: "#faf2e2", muzzle: "#d8c3a2", ear: "#d8c3a2" };
  const stripes = (path, cols, dy = 2.2) => cols.map((c, i) => `<path d="${path}" transform="translate(0 ${f(i * dy)})" fill="none" stroke="${c}" stroke-width="${1 + (i % 2) * 0.6}" opacity=".55"/>`).join("");
  let pebbles = "";
  for (let i = 0; i < 16; i++) pebbles += `<ellipse cx="${f(4 + rnd() * 80)}" cy="${f(95 + rnd() * 9)}" rx="${f(0.7 + rnd() * 1.4)}" ry="${f(0.4 + rnd() * 0.7)}" fill="${i % 3 ? "#e0b88a" : "#8a5636"}" opacity=".8"/>`;
  let ichu = "";
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 84 + 2, y = 98 + rnd() * 12, h = 4 + rnd() * 7, l = (rnd() - 0.5) * 5;
    ichu += `M${f(x - .5)} ${f(y)} Q${f(x + l * .3)} ${f(y - h * .6)} ${f(x + l)} ${f(y - h)} Q${f(x + l * .3 + .6)} ${f(y - h * .55)} ${f(x + .5)} ${f(y)} Z `;
  }
  return `
<defs>
  <linearGradient id="${sk}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bba8e8"/><stop offset=".35" stop-color="#e8d6ee"/><stop offset=".6" stop-color="#fbe6d4"/><stop offset="1" stop-color="#f6cf9e"/></linearGradient>
  <linearGradient id="${pk}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7fb0ee"/><stop offset=".6" stop-color="#4a74c8"/><stop offset="1" stop-color="#2f4aa2"/></linearGradient>
  <linearGradient id="${h1}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7dcc0"/><stop offset=".5" stop-color="#f0b8a0"/><stop offset="1" stop-color="#d896a0"/></linearGradient>
  <linearGradient id="${h2}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a9c8f0"/><stop offset=".6" stop-color="#8aa6e0"/><stop offset="1" stop-color="#b4a0dc"/></linearGradient>
  <radialGradient id="${kn}" cx=".35" cy=".25" r=".9"><stop offset="0" stop-color="#6c86d8"/><stop offset=".6" stop-color="#3b4e9e"/><stop offset="1" stop-color="#252f72"/></radialGradient>
  <linearGradient id="${tr}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d49058"/><stop offset=".25" stop-color="#b8683c"/><stop offset=".26" stop-color="#b0704c"/><stop offset=".6" stop-color="#8a5a48"/><stop offset="1" stop-color="#5e4048"/></linearGradient>
  <radialGradient id="${gl}" cx=".3" cy=".1" r=".7"><stop offset="0" stop-color="#fff8de" stop-opacity=".9"/><stop offset="1" stop-color="#fff8de" stop-opacity="0"/></radialGradient>
</defs>
<rect width="100" height="170" fill="url(#${sk})"/>
<rect width="100" height="100" fill="url(#${gl})"/>
<g fill="#fff" opacity=".7">
  <path d="M6 20 C6 15 13 13 17 16 C20 12 28 13 29 18 C34 18 35 23 31 24 C22 26 10 26 6 20 Z"/>
  <path d="M52 12 C53 9 58 8 60 10 C62 7 68 8 69 11 C73 11 74 15 70 16 C64 17.4 54 17.4 52 12 Z" opacity=".8"/>
  <path d="M10 42 C20 38 40 38 50 42 C38 44 20 44 10 42 Z" opacity=".5"/>
</g>
<!-- the blue peak and far ranges -->
<path d="M30 80 L46 56 L56 64 L68 40 L80 54 L90 44 L108 80 Z" fill="#b9b0e4"/>
<path d="M46 56 L56 64 L50 80 Z M68 40 L80 54 L72 80 L62 80 Z" fill="#d4cdf2" opacity=".6"/>
<path d="M58 80 C62 62 66 52 72 46 C76 40 78 38 80 36 L100 80 Z" fill="url(#${pk})"/>
<path d="M72 46 L76 52 L70 50 L66 56 L64 50 Z" fill="#eaf2ff" opacity=".85"/>
<path d="M60 76 C64 64 68 56 72 50 M68 78 C72 66 76 58 80 50" fill="none" stroke="#d9e8ff" stroke-width=".8" opacity=".5"/>
<!-- pastel striped hills -->
<path d="M0 64 C18 50 42 52 66 64 C80 70 92 68 100 62 V110 H0 Z" fill="url(#${h1})"/>
${stripes("M0 70 C18 56 42 58 66 70 C80 76 92 74 100 68", ["#fff1d4", "#f5c48a", "#fbe9c0", "#e79a8c"])}
<path d="M0 84 C14 70 34 70 52 82 C64 90 78 86 100 78 V120 H0 Z" fill="url(#${h2})"/>
${stripes("M0 88 C14 74 34 74 52 86 C64 94 78 90 100 82", ["#e4efff", "#f9d8e6", "#c9d9f6"], 2.6)}
<ellipse cx="9" cy="88" rx="16" ry="12" fill="url(#${kn})"/>
<path d="M0 84 C6 76 16 76 22 82" fill="none" stroke="#a9bdf6" stroke-width=".9" opacity=".7"/>
<path d="M3 90 C9 86 16 88 20 92" fill="none" stroke="#5f77c8" stroke-width=".8" opacity=".6"/>
<rect y="62" width="100" height="40" fill="#fbe6d4" opacity=".16"/>
<!-- the terrace -->
<path d="M-2 94 C14 91 40 91 62 92 C76 92 88 94 102 98 V170 H-2 Z" fill="url(#${tr})"/>
<path d="M-2 94 C14 91 40 91 62 92 C76 92 88 94 102 98 L102 103 C84 100 70 99 52 99.4 C32 100 12 100.6 -2 102 Z" fill="#d89a60"/>
<path d="M-2 102 C12 100.6 32 100 52 99.4 C70 99 84 100 102 103" fill="none" stroke="#f3c488" stroke-width=".9" opacity=".8"/>
<path d="M8 112 L30 108 L56 112 L80 108 M0 124 L26 120 L60 126 L96 120 M12 140 L40 136 L72 142" fill="none" stroke="#5a3030" stroke-width="1.2" opacity=".35"/>
<path d="M14 105 L24 104 M44 106 L58 105 M70 105 L84 106" stroke="#f0b87c" stroke-width=".8" opacity=".5"/>
${pebbles}
<path d="${ichu}" fill="#d9b24c" opacity=".92"/>
<ellipse cx="38" cy="98" rx="30" ry="2.4" fill="#5a2c18" opacity=".35"/>
<!-- the cria and the adult -->
${alpaca("translate(71 98.6) scale(-.44 .44) translate(-40 -98)", baby)}
${alpaca("translate(32 98.4) scale(1) translate(-40 -98)", adult)}
<!-- foreground -->
<path d="M0 170 V138 C4 132 8 130 12 132 C10 140 12 150 16 170 Z" fill="#5e4048" opacity=".6"/>
<path d="M78 98 l1 -9 l1.2 9 M82 99 l1.4 -10 l1 10 M74 99 l.4 -7 l1.2 7" stroke="#e8c458" stroke-width=".8" fill="none" opacity=".8"/>
`;
};
