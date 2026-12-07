// Card 17: Koala — a koala (and her joey) sitting in the fork of a pale eucalyptus, silvery gum leaves, sunlit hill below.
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
// narrow eucalyptus leaves hanging from (x,y): n leaves, as one stroked path
const gum = (x, y, n, seed, len = 12) => {
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = (rnd(seed + i) - 0.5) * 1.5 + Math.PI / 2 + (rnd(seed * 2 + i) - 0.5) * 0.6, l = len * (0.7 + rnd(i * 3 + seed) * 0.6);
    const px = x + (rnd(seed + i * 5) - 0.5) * 14, py = y + rnd(seed + i * 7) * 4;
    const ex = px + Math.cos(a) * l, ey = py + Math.sin(a) * l;
    d += `M${px.toFixed(1)} ${py.toFixed(1)}Q${((px + ex) / 2 + Math.sin(a) * 2.4).toFixed(1)} ${((py + ey) / 2 - Math.cos(a) * 2.4).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  }
  return d;
};
const leaves = (d, c, w = 1.3) => `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;

const trim = (s) => s.replace(/(\d)\.(\d)\d+/g, "$1.$2").replace(/(\d)\.0(?!\d)/g, "$1");

export const art = (K) => {
  const sky = K.uid("sk"), bark = K.uid("bk"), fur = K.uid("fu"), furd = K.uid("fd"), hill = K.uid("hl"), glow = K.uid("gl"), nose = K.uid("ns"), chest = K.uid("ch"), bd = K.uid("bd"), ear = K.uid("er"), hd = K.uid("hd"), sh = K.uid("sh");
  const BODY = "M25 72C23 57 31 49 42 49C53 49 59 57 58 72C59 86 56 98 42 99C28 99 26 86 25 72Z";
  const HEAD = "M42 22C54 22 59 30 59 38C59 47 52 53 42 53C32 53 25 47 25 38C25 30 30 22 42 22Z";
  const defs = `<defs>${lg(sky, "#f2e8c0", "#d6ecd0")}<linearGradient id="${bark}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f0cdb4"/><stop offset=".55" stop-color="#cf9c88"/><stop offset="1" stop-color="#8a6470"/></linearGradient>${lg(hill, "#9fe068", "#2f8a3a")}
    <linearGradient id="${fur}" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#b3b7c0"/><stop offset=".6" stop-color="#8a8f9c"/><stop offset="1" stop-color="#666b78"/></linearGradient>
    <linearGradient id="${furd}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f94a0"/><stop offset="1" stop-color="#555a68"/></linearGradient>
    <radialGradient id="${chest}" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#f6f2ea"/><stop offset="1" stop-color="#cfd0d2"/></radialGradient>
    <radialGradient id="${nose}" cx=".35" cy=".25" r=".8"><stop offset="0" stop-color="#4a4a52"/><stop offset=".4" stop-color="#1a1a20"/><stop offset="1" stop-color="#0a0a0e"/></radialGradient>
    <radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff8d8" stop-opacity=".9"/><stop offset="1" stop-color="#fff8d8" stop-opacity="0"/></radialGradient>
    <radialGradient id="${ear}" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#fbf8f0"/><stop offset="1" stop-color="#cfd2d6"/></radialGradient>
    <linearGradient id="${sh}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c2410" stop-opacity="0"/><stop offset=".3" stop-color="#0c2410" stop-opacity=".3"/><stop offset="1" stop-color="#0a1c0e" stop-opacity=".5"/></linearGradient><clipPath id="${bd}"><path d="${BODY}"/></clipPath><clipPath id="${hd}"><path d="${HEAD}"/></clipPath></defs>`;

  let s = `<rect width="100" height="170" fill="url(#${sky})"/><circle cx="62" cy="38" r="40" fill="url(#${glow})"/>`;
  // distant gum trunks, pale and hazy, and blue forest
  s += `<g opacity=".55"><rect x="62" y="0" width="5" height="120" fill="#d9c8c0"/><rect x="82" y="0" width="7" height="120" fill="#c9bcba"/><rect x="4" y="0" width="4" height="120" fill="#d6c8c0"/><rect x="72" y="0" width="3" height="120" fill="#e8dcd0"/></g>`;
  s += `<path d="M0 82C20 72 40 80 60 72S90 72 100 76V130H0Z" fill="#a6cfc0" opacity=".7"/>`;
  s += `<path d="M30 0L46 0L28 100L2 100Z M70 0L82 0L70 100L48 100Z" fill="#fff8d0" opacity=".25"/>`;
  // rolling hill
  s += `<path d="M0 108C20 96 50 100 76 92C88 88 96 90 100 92V170H0Z" fill="url(#${hill})"/><path d="M0 108C20 96 50 100 76 92" stroke="#e8ff9a" stroke-width="1.4" fill="none" opacity=".6"/>`;
  s += `<path d="M0 126C24 116 54 124 100 114V170H0Z" fill="#3f9a42" opacity=".6"/>`;
  // eucalyptus trunk (diagonal) with peeling streaks
  s += `<path d="M10 170C20 120 30 60 40 0L66 0C60 60 52 120 46 170Z" fill="url(#${bark})"/><path d="M66 0C60 60 52 120 46 170L40 170C46 120 54 60 58 0Z" fill="#5a3a48" opacity=".35"/>`;
  s += `<path d="M14 150C22 110 30 70 38 30M30 160C36 120 42 80 48 40" stroke="#a88478" stroke-width="1" fill="none" opacity=".6"/>
    <path d="M24 128C28 112 31 96 34 80L36 80C34 98 31 114 28 130Z M44 70C46 54 48 40 50 24L52 24C50 42 48 56 46 72Z M36 40C38 30 39 20 40 12L42 12C41 22 40 32 38 42Z" fill="#c9a698"/>
    <path d="M28 150C32 130 36 110 38 90M42 120C44 100 48 80 50 60" stroke="#fff4e8" stroke-width="1.2" fill="none" opacity=".6"/>
    <path d="M18 136C22 134 26 134 28 136M36 100c3 -1 5 -1 7 1M44 52c2 -1 4 -1 6 0" stroke="#6a5048" stroke-width="1" fill="none" opacity=".6"/>`;
  // fork branch to the right (joey sits on it) and a high branch
  s += `<path d="M40 104C52 98 64 90 80 80L82 86C66 98 54 108 44 112Z" fill="url(#${bark})"/><path d="M40 104C52 98 64 90 80 80" stroke="#fff0e0" stroke-width="1" fill="none" opacity=".7"/><path d="M48 112C58 108 70 100 82 92" stroke="#8a6a60" stroke-width=".8" fill="none" opacity=".5"/>`;
  s += `<path d="M44 20C56 14 66 10 80 10L80 16C66 18 56 22 46 28Z" fill="url(#${bark})"/>`;
  // gum leaves hanging
  s += `${leaves(gum(60, 14, 10, 3, 14), "#7fb2a0")}${leaves(gum(70, 12, 8, 9, 13), "#a3cdb4")}${leaves(gum(76, 18, 6, 14, 11), "#6a9e90")}`;
  s += `${leaves(gum(12, 6, 8, 21, 14), "#6a9e90")}${leaves(gum(24, 4, 7, 27, 12), "#8fbfa6")}${leaves(gum(6, 20, 5, 33, 10), "#a3cdb4")}`;
  s += `${leaves(gum(76, 84, 6, 40, 10), "#7fb2a0")}${leaves(gum(70, 88, 4, 44, 9), "#9fcaae")}`;

  // side branch the left hand grips
  s += `<path d="M44 70L0 53L0 60.6L44 79Z" fill="url(#${bark})"/><path d="M44 70L0 53" stroke="#fff0e0" stroke-width="1" fill="none" opacity=".75"/><path d="M0 60.6L44 79" stroke="#6a4a50" stroke-width=".8" fill="none" opacity=".5"/>`;
  // ---- joey on the fork branch
  s += `<g transform="translate(71 82) scale(.82)"><ellipse cx="0" cy="3" rx="6" ry="6.4" fill="url(#${fur})"/><ellipse cx="0" cy="4" rx="3.2" ry="4" fill="#efece4"/><circle cx="-4.6" cy="-6.6" r="3.4" fill="#8a8f9c"/><circle cx="-4.6" cy="-6.6" r="2" fill="url(#${ear})"/><circle cx="4.6" cy="-6.6" r="3.4" fill="#8a8f9c"/><circle cx="4.6" cy="-6.6" r="2" fill="url(#${ear})"/>
    <ellipse cx="0" cy="-3.4" rx="6" ry="5.2" fill="url(#${fur})"/><ellipse cx="0" cy="-1.6" rx="1.9" ry="2.4" fill="url(#${nose})"/><circle cx="-3" cy="-4.2" r=".7" fill="#14141a"/><circle cx="3" cy="-4.2" r=".7" fill="#14141a"/><path d="M-5.6 3C-8 5 -8 8 -5 8.4M5.6 3C8 5 8 8 5 8.4" stroke="#6a6f7c" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`;

  // ---- the koala
  // legs on the fork
  s += `<ellipse cx="30" cy="92" rx="10" ry="9" fill="url(#${furd})"/><ellipse cx="55" cy="92" rx="10" ry="9" fill="url(#${furd})"/>`;
  s += `<path d="M22 99C20 103 26 106 31 105C34 104 35 100 32 98Z" fill="#6a6f7c"/><path d="M62 99C64 103 58 106 53 105C50 104 49 100 52 98Z" fill="#6a6f7c"/><path d="M23 104l-1.4 2.2M26 105.4l-.8 2.4M29 105.6l-.2 2.4M61 104l1.4 2.2M58 105.4l.8 2.4M55 105.6l.2 2.4" stroke="#e8e0cc" stroke-width="1" stroke-linecap="round"/>`;
  // body
  s += `<path d="${BODY}" fill="url(#${fur})"/>`;
  s += `<g clip-path="url(#${bd})"><ellipse cx="42" cy="70" rx="10.5" ry="15" fill="url(#${chest})" opacity=".92"/>
    <path d="${ticks(24, 50, 36, 50, 41, 6, 3.4, 0.5)}" stroke="#454a58" stroke-width=".5" fill="none" opacity=".4" stroke-linecap="round"/>
    <path d="${ticks(24, 50, 36, 50, 27, 15, 3, 0.5)}" stroke="#e6e8ee" stroke-width=".5" fill="none" opacity=".55" stroke-linecap="round"/>
    <path d="M27 76C26 62 32 52 40 50" stroke="#f4f6fb" stroke-width="1.6" fill="none" opacity=".7"/>
    <path d="M38 62l1.5 2.5M44 66l-1.5 2.5M40 72l1.5 2.5M45 76l-1.5 2.5M39 80l1.5 2.5" stroke="#b9b8b4" stroke-width=".5" opacity=".8" stroke-linecap="round"/></g>`;
  // left arm: bent, hand gripping the side branch with four fingers
  s += `<path d="M32 52C24 52 19 58 17 66L15.6 74C15.4 79 22 80 24 76L28 67C30 63 33 61 35 60Z" fill="url(#${furd})"/>
    <path d="M17.5 78C12 75 10 68 11.4 62L18 60.6C19 66 22 71 25 74Z" fill="url(#${furd})"/><path d="M31 53C24 54 20 59 18.6 66" stroke="#dfe3ec" stroke-width="1" fill="none" opacity=".7"/>
    <ellipse cx="14.6" cy="60.6" rx="5.2" ry="3.8" fill="#6a6f7c"/>
    <path d="M10.6 62.2C9.8 64.6 10.4 67 11.8 68.4M13.6 63.6C13 66 13.6 68.4 15 69.6M16.8 63.4C16.4 65.8 17 68 18.4 69.2M19.4 62C19.4 64 20 65.8 21 66.8" stroke="#555a68" stroke-width="2.1" stroke-linecap="round" fill="none"/>
    <path d="M10.6 62.2C9.8 64.6 10.4 67 11.8 68.4M13.6 63.6C13 66 13.6 68.4 15 69.6M16.8 63.4C16.4 65.8 17 68 18.4 69.2M19.4 62C19.4 64 20 65.8 21 66.8" stroke="#8c91a0" stroke-width=".7" stroke-linecap="round" fill="none"/>
    <path d="M11.8 68.4l-.6 1.6M15 69.6l-.4 1.8M18.4 69.2l0 1.8M21 66.8l.4 1.6" stroke="#efe6d2" stroke-width=".9" stroke-linecap="round"/>`;
  // right arm: bent, hand holding a twig at the belly
  s += `<path d="M52 52C60 52 66 58 67 66L66.4 74C65.6 79 60 79 59 75L57 67C56 63 54 61 52 60Z" fill="url(#${furd})"/>
    <path d="M65 76C62 81 56 83 51 82L50 76.6C54 76 58 73.4 60 70.6Z" fill="url(#${furd})"/><path d="M54 53C61 55 65 60 65.6 67" stroke="#dfe3ec" stroke-width=".9" fill="none" opacity=".6"/>
    <ellipse cx="49.6" cy="79.6" rx="4.6" ry="3.6" fill="#6a6f7c"/>
    <path d="M45.6 81C44 82.8 43.4 85 44.4 86.6M48.4 82.4C47 84.4 47 86.6 48 88M51.4 82.8C50.4 84.8 50.6 86.8 51.8 88M54 81.8C53.4 83.4 53.8 85 54.8 86" stroke="#555a68" stroke-width="2" stroke-linecap="round" fill="none"/>
    <path d="M44.4 86.6l.2 1.6M48 88l.4 1.6M51.8 88l.6 1.6M54.8 86l.8 1.4" stroke="#efe6d2" stroke-width=".9" stroke-linecap="round"/>`;
  s += `<path d="M30 92C40 86 50 86 60 84" stroke="#4a6a4a" stroke-width="1" fill="none"/>${leaves(gum(58, 85, 4, 55, 8), "#8fbfa6")}`;
  // ears (big, round, fluffy)
  const earG = (x) => `<circle cx="${x}" cy="30" r="9.4" fill="#7e838f"/><circle cx="${x}" cy="30.4" r="7" fill="url(#${ear})"/><path d="M${x - 5} 33q2 -2 3 -6M${x - 1} 36q1 -3 1 -8M${x + 3} 33q-1 -3 -1 -6M${x + 5} 31q0 -2 -1 -4" stroke="#9a9ca6" stroke-width=".5" fill="none" opacity=".7"/><path d="M${x - 8} 26C${x - 6} 21 ${x + 2} 20 ${x + 6} 22" stroke="#dfe3ec" stroke-width="1.2" fill="none" opacity=".8"/>`;
  s += earG(24) + earG(60);
  // head
  s += `<path d="${HEAD}" fill="url(#${fur})"/>`;
  s += `<g clip-path="url(#${hd})"><path d="${ticks(24, 22, 36, 32, 27, 31, 3, 0.4)}" stroke="#454a58" stroke-width=".5" fill="none" opacity=".4" stroke-linecap="round"/><path d="${ticks(24, 22, 36, 14, 11, 41, 2.6, 0.3)}" stroke="#eef0f6" stroke-width=".5" fill="none" opacity=".6" stroke-linecap="round"/>
    <path d="M27 36C27 29 32 24 40 23" stroke="#f4f6fb" stroke-width="1.6" fill="none" opacity=".75"/>
    <ellipse cx="42" cy="48" rx="13" ry="7" fill="#d6d6d8" opacity=".85"/><path d="M33 51C38 55 46 55 51 51" stroke="#f8f6f0" stroke-width="2" fill="none" opacity=".8"/></g>`;
  // face
  s += `<ellipse cx="34" cy="37" rx="3" ry="2.2" fill="#6a6f7c" opacity=".5"/><ellipse cx="50" cy="37" rx="3" ry="2.2" fill="#6a6f7c" opacity=".5"/>`;
  s += `<circle cx="33.4" cy="36.6" r="1.7" fill="#16161a"/><circle cx="50.6" cy="36.6" r="1.7" fill="#16161a"/><circle cx="32.9" cy="36" r=".55" fill="#fff"/><circle cx="50.1" cy="36" r=".55" fill="#fff"/>`;
  s += `<path d="M36 40C36 36 38.6 35 42 35C45.4 35 48 36 48 40C48 46 45 49.4 42 49.4C39 49.4 36 46 36 40Z" fill="url(#${nose})"/><ellipse cx="39.4" cy="38.2" rx="2.2" ry="1.2" fill="#8a8a96" opacity=".75" transform="rotate(-20 39.4 38.2)"/>`;
  s += `<path d="M42 49.4V52M42 52C40.4 53.6 38.4 53.4 37.4 52.4M42 52C43.6 53.6 45.6 53.4 46.6 52.4" stroke="#33333c" stroke-width=".8" fill="none" stroke-linecap="round"/>`;

  // ---- foreground: ferns and light
  s += `<g stroke-linecap="round" fill="none">${Array.from({ length: 22 }, (_, i) => { const x = i * 4.7 + 1, h = 8 + rnd(i + 3) * 12; return `<path d="M${x} 130q${(rnd(i) - 0.5) * 6} ${-h * 0.6} ${(rnd(i + 1) - 0.5) * 9} ${-h}" stroke="${["#1f6a30", "#3f9a3a", "#7fc04a"][i % 3]}" stroke-width="1.3"/>`; }).join("")}</g>`;
  s += `<path d="M0 100C8 96 16 98 20 106C12 106 6 108 0 112Z" fill="#2a7a3a" opacity=".85"/>`;
  s += `<rect y="94" width="100" height="76" fill="url(#${sh})"/>`;
  return trim(defs + s);
};
