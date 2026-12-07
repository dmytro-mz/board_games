// Card 18: Wolf — a grey wolf howling in a pale birch forest in winter.
// 100 x 170 units; `K` is the kit (art/kit.js).
const rnd = (s) => { const a = Math.sin(s * 127.1 + 311.7) * 43758.5453; return a - Math.floor(a); };

export const art = (K) => {
  const u = K.uid;
  const sky = u("sk"), snow = u("sn"), fur = u("fu"), belly = u("be"), trunk = u("tr"), dark = u("dk"), glow = u("gl"), haze = u("hz"), clip = u("cl"), tail = u("ta"), ear = u("ea");

  // a birch trunk: slightly tapered, with dark lens-shaped bark marks and a few twigs
  const birch = (x, w, y0, y1, fill, marks, seed, twig) => {
    let m = "", t = "";
    const step = fill[0] === "u" ? 14 : 24, n = Math.round((y1 - y0) / step);
    for (let i = 0; i < n; i++) {
      const yy = y0 + 4 + i * step + rnd(seed + i) * 4, s = rnd(seed * 3 + i);
      const side = s > 0.5 ? 0 : w * 0.25, len = w * (0.35 + rnd(seed + i * 2) * 0.55);
      m += `M${(x - w / 2 + side).toFixed(1)} ${yy.toFixed(1)}q${(len / 2).toFixed(1)} -1.2 ${len.toFixed(1)} 0q${(-len / 2).toFixed(1)} 1.4 ${(-len).toFixed(1)} 0z`;
    }
    if (twig) t = `<path d="M${x} ${y0 + 6} l-${w * 1.2} -9 M${x} ${y0 + 14} l${w * 1.4} -10 M${x - w * 0.4} ${y0 + 2} l-3 -8 M${x + w * 0.3} ${y0 + 4} l2 -7" stroke="${marks}" stroke-width="${Math.max(0.5, w * 0.12)}" fill="none" stroke-linecap="round" opacity=".8"/>`;
    return `<path d="M${x - w / 2} ${y1} L${x - w / 2 + 0.3} ${y0} L${x + w / 2 - 0.3} ${y0} L${x + w / 2} ${y1} Z" fill="${fill}"/><path d="${m}" fill="${marks}" opacity=".85"/>${t}`;
  };

  // short curved fur strokes scattered over a region (one path)
  const furStrokes = (x0, y0, x1, y1, n, seed, len = 2.6, ang = -20) => {
    let d = "";
    for (let i = 0; i < n; i++) {
      const x = x0 + rnd(seed + i * 1.7) * (x1 - x0), y = y0 + rnd(seed + i * 2.9) * (y1 - y0);
      const a = (ang + (rnd(seed + i * 5.3) - 0.5) * 50) * Math.PI / 180, l = len * (0.6 + rnd(seed + i * 0.7) * 0.8);
      d += `M${x.toFixed(1)} ${y.toFixed(1)}q${(Math.cos(a) * l * 0.5 + 0.3).toFixed(1)} ${(Math.sin(a) * l * 0.5 - 0.4).toFixed(1)} ${(Math.cos(a) * l).toFixed(1)} ${(Math.sin(a) * l).toFixed(1)}`;
    }
    return d;
  };

  // a fern frond: a curved stem with paired leaflets (one path)
  const fern = (x, y, len, ang, bend, n = 12) => {
    let d = "";
    const a0 = ang * Math.PI / 180;
    for (let i = 1; i <= n; i++) {
      const t = i / n, a = a0 + bend * t * t, px = x + Math.cos(a0) * len * t + Math.cos(a0 + Math.PI / 2) * bend * len * t * t * 0.5, py = y + Math.sin(a0) * len * t + Math.sin(a0 + Math.PI / 2) * bend * len * t * t * 0.5;
      const l = len * 0.22 * (1 - t * 0.8) + 0.8;
      d += `M${px.toFixed(1)} ${py.toFixed(1)}l${(Math.cos(a - 1.1) * l).toFixed(1)} ${(Math.sin(a - 1.1) * l).toFixed(1)}M${px.toFixed(1)} ${py.toFixed(1)}l${(Math.cos(a + 1.1) * l).toFixed(1)} ${(Math.sin(a + 1.1) * l).toFixed(1)}`;
    }
    return `M${x} ${y}Q${(x + Math.cos(a0) * len * 0.55).toFixed(1)} ${(y + Math.sin(a0) * len * 0.55).toFixed(1)} ${(x + Math.cos(a0) * len + Math.cos(a0 + Math.PI / 2) * bend * len * 0.5).toFixed(1)} ${(y + Math.sin(a0) * len + Math.sin(a0 + Math.PI / 2) * bend * len * 0.5).toFixed(1)}${d}`;
  };

  const defs = `<defs>
<linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fa9bf"/><stop offset=".45" stop-color="#cfdde3"/><stop offset="1" stop-color="#f4efe2"/></linearGradient>
<radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6d6"/><stop offset=".35" stop-color="#fff3cf" stop-opacity=".6"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></radialGradient>
<linearGradient id="${snow}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f9fb"/><stop offset=".5" stop-color="#d5e2ec"/><stop offset="1" stop-color="#8ea7c0"/></linearGradient>
<linearGradient id="${fur}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b4a55"/><stop offset=".35" stop-color="#7b766f"/><stop offset=".75" stop-color="#a39a8c"/><stop offset="1" stop-color="#c9bfae"/></linearGradient>
<linearGradient id="${belly}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d857b"/><stop offset="1" stop-color="#d8cfbd"/></linearGradient>
<linearGradient id="${tail}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b8379"/><stop offset=".7" stop-color="#4f4c55"/><stop offset="1" stop-color="#2b2a33"/></linearGradient>
<linearGradient id="${trunk}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fbfaf4"/><stop offset=".6" stop-color="#e9e8e2"/><stop offset="1" stop-color="#aeb6c4"/></linearGradient>
<linearGradient id="${dark}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a5063"/><stop offset=".5" stop-color="#2c3144"/><stop offset="1" stop-color="#1b1f30"/></linearGradient>
<linearGradient id="${haze}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9f0f2" stop-opacity="0"/><stop offset="1" stop-color="#eef2f0" stop-opacity=".85"/></linearGradient>
<linearGradient id="${ear}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c3b45"/><stop offset="1" stop-color="#6e675f"/></linearGradient>
<clipPath id="${clip}"><rect width="100" height="170"/></clipPath>
</defs>`;

  // ---- backdrop
  const far = [[10, 3.2, 112], [27, 2.6, 110], [41, 3, 108], [58, 2.4, 109], [72, 3.2, 111]]
    .map(([x, w, y], i) => birch(x, w, -2, y, "#b9c8d4", "#8fa3b6", 11 + i, false)).join("");
  const mid = [[19, 4.6], [48, 4], [64, 5.2]]
    .map(([x, w], i) => birch(x, w, -2, 112, `url(#${trunk})`, "#3b4256", 31 + i * 5, false)).join("");
  const back = `<rect width="100" height="170" fill="url(#${sky})"/>
<circle cx="62" cy="40" r="34" fill="url(#${glow})"/>
<g fill="#f6fbff" opacity=".7"><ellipse cx="30" cy="16" rx="22" ry="3"/><ellipse cx="70" cy="9" rx="26" ry="2.6"/></g>
<g opacity=".95">${far}</g>
<path d="M0 98 C14 92 30 96 46 92 S80 90 100 94 V170 H0 Z" fill="#dfe8ee"/>
<g opacity=".9">${mid}</g>
<path d="M0 108 C20 100 38 106 60 101 S90 102 100 106 V170 H0 Z" fill="#eef3f6"/>
<rect y="70" width="100" height="40" fill="url(#${haze})"/>`;

  // ---- ground
  const ground = `<path d="M0 104 C18 98 36 104 56 100 S88 100 100 103 V170 H0 Z" fill="url(#${snow})"/>
<path d="M0 112 C22 106 44 113 64 108 S92 108 100 111" stroke="#fff" stroke-width="1.4" fill="none" opacity=".8"/>
<path d="M4 104 C20 101 40 106 58 103" stroke="#9db4cb" stroke-width="1" fill="none" opacity=".6"/>
<ellipse cx="46" cy="100" rx="34" ry="3.6" fill="#6f87a6" opacity=".4"/>`;

  // ---- the wolf (faces left, head raised, howling)
  const FRONT = "M27.4 66.6 C31 63 37 65 38.4 71 C38.8 77 37.8 83 37.2 88.4 C37 91 37.2 94 37.4 96.2 C37.6 97.6 37.4 98.8 36.4 99 L29.8 99 C28.2 98.8 28.4 97.4 29.6 96.8 C31.2 96.2 32.2 95.4 32.4 93.4 C32.2 88.4 31.2 82 29.2 75Z";
  const HIND = "M57 59 C64 54 72 57 72.6 65 C72.8 71 71 76 70.4 79.4 C70.2 82 71.6 84.6 71.4 86 C70.4 89 69.4 92 69 95 C69.2 97 69.8 98.8 68.8 99 L62 99 C60.6 98.6 60.8 97.4 62 96.8 C63.6 96.2 64.4 95.4 64.4 93.4 C64.4 90 64 87 62.6 84 C60.6 81.4 58.4 78.4 57.2 74.6 C55.6 69.6 54.6 63 57 59Z";
  const farLegs = `<path d="${FRONT}" transform="translate(8 -0.6)" fill="#6a6570"/><path d="${HIND}" transform="translate(-7.5 0.4)" fill="#6a6570"/>`;

  const tailSvg = `<path d="M69.6 57.4 C74.8 57.4 76.6 66 75.8 76 C75 83.4 72.6 89.6 70 90.6 C67.6 89.8 68.4 85 68.6 81 C68.6 75 68.2 69 67.8 64Z" fill="url(#${tail})"/>
<path d="M74.4 62 C75 70 74.2 78 72 85" stroke="#d6dde6" stroke-width=".7" fill="none" opacity=".4" stroke-linecap="round"/>
<path d="M71.6 66 C72.2 72 71.6 78 70.4 84" stroke="#2a2830" stroke-width=".6" fill="none" opacity=".25" stroke-linecap="round"/>`;

  const body = `<path d="M31.4 40.3 C34 44.5 36 47.5 40 49.6 C46 52 54 50.6 61 52.6 C66.5 53.6 70.6 56.4 71.4 61.5 C72 66.6 70.8 71 68.6 74.4 C66 73.4 61.6 72.4 58 71.4 C53 70.6 49 72.4 44 75 C40 77.2 37 78.2 33 77.4 C29 76.6 25.4 73 24 67.6 C22.6 61 22 53 21.6 46 Z" fill="url(#${fur})"/>
<path d="M31.4 40.3 C34 44.5 36 47.5 40 49.6 C46 52 54 50.6 61 52.6 C66.5 53.6 70.6 56.4 71.4 61.5" fill="none" stroke="#e8f1fa" stroke-width="1" opacity=".75"/>
<path d="M36 50 C44 55 52 55 60 54 C64 55 67 57 69 62 C64 59 58 59.4 51 59.6 C44 59.4 39 57 36 50Z" fill="#3e3d48" opacity=".55"/>
<path d="M23 60 C27 66 30 74 38 77 C32 78 26 74 24 67Z" fill="#e4dac6" opacity=".75"/>
<path d="M44 75 C50 72 54 71 58 71.6 L57 74 C52 73.4 48 75 44 77Z" fill="#d6ccb8" opacity=".8"/>
<path d="M34 48 C42 52 54 50 62 52 C68 54 71 58 71.4 62 C68 60 62 58 56 60 C50 62 44 60 40 56 C37 54 35 51 34 48Z" fill="#35343f" opacity=".6"/>
<path d="M33 57 C42 63 56 62 66 62 C64 66.4 58 67 52 67.6 C44 68 38 65 33 57Z" fill="#5b565e" opacity=".4"/>
<path d="M32 60 C42 64 52 64 62 61 M31 66 C40 70 50 70 58 68 M34 52 C42 56 52 55 62 55.6" stroke="#2c2a34" stroke-width=".5" fill="none" opacity=".3" stroke-linecap="round"/>
<path d="M32 61 C42 65 52 65 62 62 M31 67 C40 71 50 71 58 69" stroke="#f1e8d6" stroke-width=".5" fill="none" opacity=".4" stroke-linecap="round"/>
<path d="M38.6 55 C41.4 62 41.4 70 38.4 77 M57.4 56 C54 62 54.4 68 58 72" stroke="#2a2932" stroke-width=".5" fill="none" opacity=".3"/>`;

  const hind = `<path d="${HIND}" fill="url(#${fur})"/>
<path d="M57.6 59 C64 54.6 71.4 57.4 72.2 64.6" fill="none" stroke="#e8f1fa" stroke-width=".8" opacity=".7"/>
<path d="M63.6 80 C65.4 84 66 88 65.4 93.6 L69 95 C69.6 91 70.6 88 71 85 C70 82 70 80 70.4 79Z" fill="#b8ad9a" opacity=".55"/>
<path d="M61 96.6 l-1 -1 M63 98 l0 -1.8" stroke="#3a3943" stroke-width=".4" opacity=".5"/>
<path d="M60 62 C66 62 70 66 70.8 72 M59 68 C63 68 67 71 68 76" stroke="#2c2a34" stroke-width=".5" fill="none" opacity=".3" stroke-linecap="round"/>`;

  const front = `<path d="${FRONT}" fill="url(#${fur})"/>
<path d="M33.4 72 C35.4 78 36 84 36.2 90 L37.6 90 C37.6 84 38.4 78 38.4 71Z" fill="#c6bba7" opacity=".6"/>
<path d="M31 98.6 l.2 -2.4 M33 98.8 l.2 -2.6" stroke="#3a3943" stroke-width=".4" opacity=".55"/>`;

  // head: local coordinates, muzzle towards -x, joint at (0,0); placed at (27,41) and tipped up
  const head = `<g transform="translate(27 41) rotate(52)">
<path d="M-1.4 -4.6 C0.6 -7.6 2.4 -10.6 3.8 -11.4 C4.6 -8.6 4.8 -5.8 3.6 -3.4Z" fill="#555059"/>
<path d="M-4.8 3.6 L-14.6 1.4 L-13.8 7.4 L-5.5 6Z" fill="#4a2228"/>
<g transform="rotate(-15 -5 3.6)"><path d="M-5 3.6 L-14 3 C-15.4 3 -15.8 4.4 -14.8 5 L-8.4 6.6 C-5.6 7.4 -2.4 8.4 1.2 8.2 L3 5 Z" fill="#ddd2bc"/><path d="M-13.4 3.2 l.7 -2.6 l1 2.4" fill="#fff"/><path d="M-9.4 6.4 C-6 7.4 -2 8.6 1.4 8.2" stroke="#a89d88" stroke-width=".6" fill="none"/></g>
<path d="M4 -3 C2.4 -5.6 -0.6 -6.2 -3.4 -5.4 L-6.8 -3.8 C-9.6 -2.6 -12.6 -2.2 -15.2 -1.8 C-16.6 -1.2 -16.8 0.2 -16 0.9 L-14 1.2 C-11.4 1.8 -8.6 2.4 -5.4 3.4 C-3.4 4.6 -2.4 6.4 -0.6 7.4 L4 6.4 Z" fill="#8d867b"/>
<path d="M-15.2 -1.8 C-12.6 -2.2 -9.6 -2.6 -6.8 -3.8 L-3.4 -5.4 C-0.6 -6.2 2.4 -5.6 4 -3 L2.4 -2.6 C-0.4 -4.2 -3.2 -3.6 -6 -2.2 C-9.4 -0.6 -12.4 -0.2 -15 0.4Z" fill="#4d4953"/>
<path d="M-15.2 0.4 C-12.4 -0.2 -9.4 -0.6 -6 -2.2 C-4.6 -1 -4.2 1.2 -5.4 3.4 C-8.6 2.4 -11.4 1.8 -14 1.2 L-16 0.9Z" fill="#e9dfca"/>
<path d="M-5.4 3.4 C-4.2 1.2 -4.6 -1 -6 -2.2 C-3 -1 -1.4 1.4 -1 4.4 C-0.4 6 0.4 6.8 -0.6 7.4 C-2.4 6.4 -3.4 4.6 -5.4 3.4Z" fill="#cfc5b0"/>
<path d="M-16.4 -0.9 C-17.2 -0.4 -16.9 0.8 -16.1 0.9 C-15 0.9 -14.8 -0.4 -15.4 -1Z" fill="#14121a"/>
<path d="M-5.4 3.4 L-14.6 1.4" stroke="#2a1a1e" stroke-width=".7" stroke-linecap="round"/>
<path d="M-13.6 1.3 l.5 2 l.9 -1.7 M-10.4 2.1 l.3 1.5 l.7 -1.3" fill="#fff"/>
<path d="M-8.6 -1.9 C-7.4 -3.1 -5.4 -3 -4.4 -1.6 C-5.8 -1.3 -7.4 -1.1 -8.6 -1.9Z" fill="#1c1410"/>
<path d="M-8 -2 C-7 -2.7 -5.8 -2.6 -5.2 -1.9" stroke="#f0b840" stroke-width=".7" fill="none"/>
<path d="M-9.4 -3.4 C-7.6 -4.6 -5.6 -4.4 -4 -3.2" stroke="#26252e" stroke-width=".8" fill="none" stroke-linecap="round"/>
<path d="M-4.6 -5.2 C-3.6 -8 -2 -10.2 -0.4 -11.2 C1.2 -8.8 2.2 -6.4 2.6 -4.6Z" fill="url(#${ear})"/>
<path d="M-3.4 -5.4 C-2.8 -7.4 -1.6 -9 -0.6 -9.6 C0.2 -8 0.8 -6.6 1 -5.2Z" fill="#d1b0a2" opacity=".65"/>
<path d="M-4.6 -5.2 C-3.6 -8 -2 -10.2 -0.4 -11.2" stroke="#eaf2fb" stroke-width=".6" fill="none" opacity=".8"/>
<path d="M-15.2 -1.8 C-12.6 -2.2 -9.6 -2.6 -6.8 -3.8 L-3.4 -5.4 C-0.6 -6.2 2.4 -5.6 4 -3" stroke="#f2f6fa" stroke-width=".7" fill="none" opacity=".75"/>
<path d="M-1 4 l-2 3.6 l3 -1.6 M1.4 5.6 l-1.6 3.8 l3.2 -1.8 M3.6 5 l-.8 3.6 l2.6 -2" fill="#e8dfcc"/>
</g>`;

  const neckRuff = `<path d="M31 41 C34 44 36 47 40 49.6 C36 52 31 51 27 47 C29 45 31 43 31 41Z" fill="#4e4c58" opacity=".55"/>
<path d="M22.6 45 C21 47.6 20.4 50 20.8 52.4 C19.4 53.6 19.2 56 20.4 57.8 C19.4 59.4 19.8 62 21.6 63.6 C21.2 65.6 22.6 67.6 24.6 67.8 C27.4 66 27.8 60 27.2 54 C26.6 50 25 47 22.6 45Z" fill="#ece3d0"/>
<path d="M22.6 45 C25 47 26.6 50 27.2 54" stroke="#fff" stroke-width=".6" fill="none" opacity=".7"/>`;

  // ---- foreground: dark trunks, ferns, snow, flakes
  const fg = `<path d="M-1 0 L7 0 L9 108 L-1 112 Z" fill="url(#${dark})"/>
<path d="M0 6 L2 6 M1 22 l3 0 M0 40 l4 0 M2 60 l3 0 M1 80 l3 0" stroke="#7d8aa6" stroke-width=".8" opacity=".55"/>
<path d="M92 0 L101 0 L101 112 L91 110 Z" fill="url(#${dark})"/>
<path d="${fern(-2, 138, 36, -62, 0.9, 7)} ${fern(2, 140, 30, -30, 0.5, 6)} ${fern(0, 136, 34, -85, -0.6, 7)}" stroke="#222c47" stroke-width="1.5" stroke-linecap="round" fill="none"/>
<path d="${fern(70, 150, 26, -105, -0.7, 6)} ${fern(66, 152, 24, -75, 0.6, 6)}" stroke="#1e2842" stroke-width="1.4" stroke-linecap="round" fill="none" opacity=".9"/>
<g fill="#fff" opacity=".85">${Array.from({ length: 10 }, (_, i) => `<circle cx="${(rnd(i * 3.1) * 96 + 2).toFixed(1)}" cy="${(rnd(i * 5.7) * 110 + 6).toFixed(1)}" r="${(0.35 + rnd(i * 7.7) * 0.7).toFixed(2)}"/>`).join("")}</g>
<path d="M0 156 C24 148 54 152 100 150 V170 H0Z" fill="#1d2a45" opacity=".35"/>`;

  return (`${defs}<g clip-path="url(#${clip})">${back}${ground}<g transform="translate(48 99) scale(1.12) translate(-48 -99)">${farLegs}${body}${neckRuff}${hind}${tailSvg}${front}${head}</g>${fg}</g>`).replace(/(\d)\.0(?!\d)/g, "$1").replace(/ 0\.(\d)/g, " .$1");
};
