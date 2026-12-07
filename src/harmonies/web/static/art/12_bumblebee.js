// Card 12: Bumblebee — a buff-tailed bumblebee on a big ox-eye daisy, in a flowering meadow with a yellow rape field behind.
const lg = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const rnd = (s) => { const a = Math.sin(s * 127.1 + 311.7) * 43758.5453; return a - Math.floor(a); };

// all petals of a daisy as one path (centre cx,cy, radius r, n petals, squash ry factor), two quadratic curves each
function petals(cx, cy, r, n, rot = 0, sq = 1, w = 0.17) {
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const P = (t, s) => `${(cx + (ca * t - sa * s) * r).toFixed(1)} ${(cy + (sa * t + ca * s) * r * sq).toFixed(1)}`;
    d += `M${P(0.16, 0)}Q${P(0.7, -w * 2.2)} ${P(1, 0)}Q${P(0.7, w * 2.2)} ${P(0.16, 0)}`;
  }
  return d;
}
// small daisy: a dashed thick ring reads as radiating petals
const smallDaisy = (x, y, r, rot, sq, id) => {
  const rr = r * 0.66, c = 2 * Math.PI * rr, dash = (c / 9) * 0.62, gap = c / 9 - dash;
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(1 ${sq})"><circle r="${rr.toFixed(1)}" fill="none" stroke="#fffdf2" stroke-width="${(r * 0.78).toFixed(1)}" stroke-dasharray="${dash.toFixed(1)} ${gap.toFixed(1)}"/><circle r="${(r * 0.26).toFixed(1)}" fill="url(#${id})"/></g>`;
};

const trim = (s) => s.replace(/(\d)\.(\d)\d+/g, "$1.$2").replace(/(\d)\.0(?!\d)/g, "$1");

export const art = (K) => {
  const sky = K.uid("sk"), rape = K.uid("rp"), hill = K.uid("hl"), disc = K.uid("dc"), pet = K.uid("pt"), fur = K.uid("fu"),
    furb = K.uid("fb"), wing = K.uid("wg"), grd = K.uid("gr"), sm = K.uid("sd"), clipA = K.uid("ca"), clipT = K.uid("ct"), dep = K.uid("dp");
  const defs = `<defs>${lg(sky, "#8ccbea", "#fbf1c2")}${lg(rape, "#f7dc4a", "#d9b92a")}${lg(hill, "#c7d45a", "#7fa73e")}
    <radialGradient id="${disc}" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#ffe56a"/><stop offset=".6" stop-color="#f0b92a"/><stop offset="1" stop-color="#b9781a"/></radialGradient>
    <radialGradient id="${sm}" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ffe35a"/><stop offset="1" stop-color="#e3a920"/></radialGradient>
    ${lg(pet, "#ffffff", "#dfeaf0", 0.2, 1)}${lg(fur, "#ffd84a", "#d08a10")}${lg(furb, "#2a2220", "#0f0c0c")}
    <linearGradient id="${wing}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#e8f4ff" stop-opacity=".75"/><stop offset="1" stop-color="#ffffff" stop-opacity=".35"/></linearGradient>
    <linearGradient id="${grd}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f8f2c" stop-opacity="0"/><stop offset=".25" stop-color="#3f7f26" stop-opacity=".85"/><stop offset="1" stop-color="#14301a"/></linearGradient>${lg(dep, "#f7e9a8", "#f7e9a8")}
    <clipPath id="${clipA}"><path d="M43 50C45 41 60 38 68 47C73 54 67 65 56 66C47 66.5 42 61 43 50Z"/></clipPath>
    <clipPath id="${clipT}"><circle cx="38" cy="52" r="11.5"/></clipPath></defs>`;

  // ---- backdrop
  let s = `<rect width="100" height="170" fill="url(#${sky})"/>`;
  s += `<ellipse cx="22" cy="26" rx="20" ry="4" fill="#fff" opacity=".5"/><ellipse cx="60" cy="33" rx="16" ry="3" fill="#fff" opacity=".4"/>`;
  s += `<path d="M0 44C14 38 30 40 46 43S76 40 100 42V70H0Z" fill="#b8d6a0" opacity=".85"/>`;               // far green hills
  s += `<path d="M10 46c3-7 9-7 12-1c3-6 9-5 11 1M60 43c3-6 8-6 10-1" fill="#8fbf78" opacity=".8"/>`;     // far treetops
  s += `<path d="M0 54C20 44 40 52 62 47S90 46 100 49V90H0Z" fill="url(#${rape})"/>`;                 // rape field
  s += `<path d="M0 62C24 52 44 60 70 53S92 55 100 56M0 70C28 60 54 68 100 61" stroke="#c99f1c" stroke-width="1" fill="none" opacity=".45"/>`;
  s += `<path d="M0 74C22 66 48 72 72 66S92 66 100 68V100H0Z" fill="url(#${hill})"/>`;
  s += `<path d="M0 44C14 38 30 40 46 43S76 40 100 42V54H0Z" fill="#fff7d0" opacity=".28"/>`;            // haze at horizon
  // meadow of small daisies, far to near
  for (let i = 0; i < 18; i++) {
    const x = 4 + rnd(i + 3) * 92, y = 70 + rnd(i * 2.3) * 28, r = 2.2 + (y - 68) * 0.1;
    if (x > 18 && x < 62 && y < 90 && y > 58) continue;
    s += `<path d="M${x} ${y} L${x + (rnd(i) - 0.5) * 3} ${y + 12}" stroke="#4f8a2c" stroke-width="0.9"/>${smallDaisy(x, y, r, rnd(i + 9) * 3, 0.7, sm)}`;
  }
  s += `<g fill="#fff" opacity=".7"><circle cx="70" cy="34" r=".8"/><circle cx="12" cy="40" r=".6"/><circle cx="58" cy="20" r=".7"/><circle cx="32" cy="26" r=".5"/></g><path d="M70 34l2 -3M12 40l-1.5 -2.4" stroke="#fff" stroke-width=".3" opacity=".7"/>`;
  // big meadow stems, wheat and leaves behind the daisy
  s += `<g fill="none" stroke="#6f9a30" stroke-width="1.3" stroke-linecap="round" opacity=".9"><path d="M72 100C71 86 73 74 71 62M66 100C67 88 64 80 66 70M8 100C9 90 8 80 11 72"/></g>`;
  s += `<g fill="#d8b040"><ellipse cx="71" cy="60" rx="1.3" ry="4"/><ellipse cx="66" cy="67" rx="1.2" ry="3.4"/><ellipse cx="11" cy="69" rx="1.3" ry="3.6"/></g>`;

  // ---- the big daisy: stem, leaves
  s += `<path d="M40 70C42 82 36 92 38 102C38 112 40 130 38 170" stroke="#3f7a2a" stroke-width="3.2" fill="none"/><path d="M40 70C42 82 36 92 38 102" stroke="#8fc44a" stroke-width="0.8" fill="none" opacity=".7"/>`;
  s += `<path d="M38 100C26 92 14 94 6 100C16 104 28 104 38 100Z" fill="#2f7a3a"/><path d="M38 100C26 97 14 98 7 100" stroke="#8fd070" stroke-width=".7" fill="none"/>`;
  s += `<path d="M39 94C50 84 62 84 72 90C62 98 50 98 39 94Z" fill="#3c8a3c"/><path d="M39 94C50 90 62 88 71 90" stroke="#a7dc78" stroke-width=".7" fill="none"/>`;
  // petals: shadow layer, white layer, shading, tilted head
  s += `<g transform="translate(40 61) rotate(-12) scale(1 .8)">
    <path d="${petals(0, 0, 30, 18, 0, 1, 0.15)}" fill="url(#${pet})" stroke="#b9ccd2" stroke-width=".3"/>
    <path d="${petals(0, 0, 30, 18, 0.17, 1, 0.1)}" fill="#fff" opacity=".6"/>
    <ellipse cx="0" cy="0" rx="12" ry="12" fill="#c98a12" opacity=".55"/>
    <ellipse cx="0" cy="-0.5" rx="10.5" ry="10.2" fill="url(#${disc})"/>
    <g fill="#a86a14" opacity=".65">${Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, rr = 2 + (i % 5) * 1.6; return `<circle cx="${(Math.cos(a) * rr).toFixed(1)}" cy="${(Math.sin(a) * rr).toFixed(1)}" r=".7"/>`; }).join("")}</g>
    <g fill="#fff3a0" opacity=".7">${Array.from({ length: 6 }, (_, i) => { const a = i * 2.4 + 1, rr = 1 + (i % 4) * 2.2; return `<circle cx="${(Math.cos(a) * rr - 2).toFixed(1)}" cy="${(Math.sin(a) * rr - 2).toFixed(1)}" r=".55"/>`; }).join("")}</g></g>`;

  // ---- the bee (faces left), landed on the disc
  // far wings
  s += `<path d="M42 47C46 33 60 24 70 24C70 35 58 45 44 50Z" fill="url(#${wing})" stroke="#9fb4c2" stroke-width=".5" opacity=".55"/>`;
  // hind legs behind body
  s += `<g stroke="#1a1414" stroke-width="1.9" stroke-linecap="round" fill="none"><path d="M46 62L51 67L49 71"/><path d="M41 63L44 69L42 72"/></g>`;
  s += `<ellipse cx="50.5" cy="66" rx="3" ry="2.1" fill="#f4a92a" transform="rotate(30 50.5 66)"/>`;
  // abdomen
  s += `<path d="M43 50C45 41 60 38 68 47C73 54 67 65 56 66C47 66.5 42 61 43 50Z" fill="url(#${fur})"/>
    <g clip-path="url(#${clipA})"><path d="M49 36C53 46 53 58 48 72L58 72C62 60 62 46 57 36Z" fill="url(#${furb})"/>
    <path d="M60 36C64 46 64 58 59 72L80 72L80 36Z" fill="#f3e6c4"/><path d="M59 42C62 50 62 60 58 68" stroke="#fff" stroke-width="1.4" fill="none" opacity=".55"/>
    <path d="M43 44H64" stroke="#fff3a0" stroke-width="1.6" opacity=".5"/>
    <path d="M42 66C52 70 64 68 72 56" stroke="#000" stroke-width="3" fill="none" opacity=".18"/>
    <path d="M45 44C50 40 58 39 64 42" stroke="#fff5b8" stroke-width="1.1" fill="none" opacity=".8"/></g>
    <path d="M43 50C45 41 60 38 68 47C73 54 67 65 56 66C47 66.5 42 61 43 50Z" fill="none" stroke="#7a5a1a" stroke-width=".5" opacity=".7"/><g stroke="#ffe888" stroke-width=".45" stroke-linecap="round" opacity=".8"><path d="M66 46l1.6 -1.4M69 50l1.8 -.6M70 55l1.8 .4M68 60l1.6 1M62 65l1 1.6M55 66.4l.4 1.6M48 65l-.4 1.6"/></g>`;
  // thorax
  s += `<circle cx="38" cy="52" r="11.5" fill="url(#${fur})"/>
    <g clip-path="url(#${clipT})"><path d="M36 38C41 48 41 58 36 68L47 68L47 38Z" fill="url(#${furb})"/>
    <path d="M27 40C30 48 30 56 27 66L24 66L24 40Z" fill="#ffe25e"/>
    <path d="M26 46C32 40 42 40 48 46" stroke="#fff6bc" stroke-width="1.6" fill="none" opacity=".8"/>
    <path d="M28 62C34 68 44 66 48 58" stroke="#6a3a08" stroke-width="3" fill="none" opacity=".3"/></g>
    <g stroke="#fff0a0" stroke-width=".5" opacity=".7" fill="none" stroke-linecap="round"><path d="M30 44l2 2M33 41l1 2.4M29 50l2 .4M44 42l-1 2M40 40l0 2.4"/></g>`;
  // near wing
  s += `<path d="M38 44C42 30 58 20 72 20C73 32 60 44 42 49Z" fill="url(#${wing})" stroke="#8aa4b8" stroke-width=".6"/>
    <path d="M40 45C48 34 58 27 71 22M44 46C52 40 60 35 70 28M48 47C54 43 62 40 70 34" stroke="#8aa4b8" stroke-width=".35" fill="none" opacity=".8"/>
    <path d="M40 47C50 38 62 34 72 34C70 42 58 48 43 51Z" fill="#fff" opacity=".35" stroke="#8aa4b8" stroke-width=".4"/>
    <path d="M42 44C50 32 60 24 71 21" stroke="#fff" stroke-width="1" fill="none" opacity=".85"/>`;
  // head
  s += `<path d="M30 52C24 49 19 52 19 58C19 65 25 68 31 64C33 60 33 55 30 52Z" fill="url(#${furb})"/>
    <path d="M22 52C25 50 29 51 30 53" stroke="#6a5a50" stroke-width="1" fill="none" opacity=".8"/>
    <ellipse cx="25.6" cy="56.5" rx="3.6" ry="5" fill="#241c1c" transform="rotate(-12 25.6 56.5)"/>
    <ellipse cx="24.8" cy="55" rx="1.3" ry="2" fill="#8a7a78" opacity=".8" transform="rotate(-12 25 55)"/>
    <circle cx="24.4" cy="54.2" r=".7" fill="#fff"/>
    <path d="M22 62C20 64 19 67 20.5 70" stroke="#c07a2a" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M24 63C22.5 66 22 70 24 73" stroke="#6a4a2a" stroke-width="1" fill="none" stroke-linecap="round"/>
    <path d="M26 50C24 44 20 41 14 41" stroke="#1a1414" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M28 51C28 45 25 41 21 38" stroke="#1a1414" stroke-width="1.1" fill="none" stroke-linecap="round"/>
    <circle cx="14" cy="41" r="1.3" fill="#1a1414"/><circle cx="21" cy="38" r="1.3" fill="#1a1414"/>`;
  // front legs
  s += `<g stroke="#1a1414" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M33 62L29 67L31 71"/><path d="M36 63L35 69L38 72"/></g>
    <g fill="#241c1c"><circle cx="31" cy="71.4" r="1.1"/><circle cx="38" cy="72.4" r="1.1"/><circle cx="42" cy="72.4" r="1.1"/><circle cx="49" cy="71.4" r="1.1"/></g>`;
  s = s;

  // ---- near plants frame the picture (right and left), foreground grass
  s += `<path d="M0 100C3 96 8 93 14 96C10 98 6 102 0 106Z" fill="#2b6a30"/><path d="M0 84C6 80 12 82 15 88C9 88 4 90 0 94Z" fill="#3b8a3a" opacity=".85"/>`;
  s += `<path d="M78 100C72 92 64 90 56 92C64 100 70 102 78 100Z" fill="#2b6a30" opacity=".8"/>`;
  s += `<rect y="86" width="100" height="84" fill="url(#${grd})"/>`;
  s += `<g stroke="#2a5f26" stroke-width="1.3" stroke-linecap="round" fill="none">${Array.from({ length: 14 }, (_, i) => { const x = i * 4.7 + 1; const h = 8 + rnd(i + 5) * 12; return `<path d="M${x} 112q${(rnd(i) - 0.5) * 6} ${-h / 2} ${(rnd(i + 1) - 0.5) * 8} ${-h}"/>`; }).join("")}</g>`;
  s += `<g stroke="#8fc44a" stroke-width=".7" stroke-linecap="round" fill="none" opacity=".7">${Array.from({ length: 7 }, (_, i) => { const x = i * 14 + 3; return `<path d="M${x} 108q2 -7 ${(rnd(i + 4) - 0.5) * 6} -12"/>`; }).join("")}</g>`;
  return trim(defs + s);
};
