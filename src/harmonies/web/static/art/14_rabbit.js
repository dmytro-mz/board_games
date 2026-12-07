// Card 14: Rabbit — an alert wild rabbit sitting in a clover and daisy meadow, apple trees and an orange cottage behind.
const lg = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const rnd = (s) => { const a = Math.sin(s * 127.1 + 311.7) * 43758.5453; return a - Math.floor(a); };
const dots = (pts, r) => pts.map(([x, y, k]) => { const q = (r * k).toFixed(1); return `M${x.toFixed(1)} ${y.toFixed(1)}m${-q} 0a${q} ${q} 0 1 0 ${2 * q} 0a${q} ${q} 0 1 0 ${-2 * q} 0`; }).join("");
const ticks = (x0, y0, w, h, n, seed, len = 3, lean = 0.6) => {
  let d = "";
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd(seed + i) * w, y = y0 + rnd(seed * 3 + i * 1.7) * h, l = len * (0.6 + rnd(i + seed * 7) * 0.8);
    d += `M${x.toFixed(1)} ${y.toFixed(1)}q${lean} ${(l * 0.5).toFixed(1)} ${lean * 1.6} ${l.toFixed(1)}`;
  }
  return d;
};

const trim = (s) => s.replace(/(\d)\.(\d)\d+/g, "$1.$2").replace(/(\d)\.0(?!\d)/g, "$1");

export const art = (K) => {
  const sky = K.uid("sk"), fur = K.uid("fu"), haunch = K.uid("hn"), meadow = K.uid("md"), tree = K.uid("tr"), wall = K.uid("wl"),
    sh = K.uid("sh"), cl = K.uid("cl"), cc = K.uid("cc"), ear = K.uid("er"), head = K.uid("hd");
  const BODY = "M24 92C23 82 28 72 35 66C45 56 62 60 68 74C72 84 70 96 58 100L30 100C26 99 24 96 24 92Z";
  const defs = `<defs><linearGradient id="${sh}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0e2410" stop-opacity="0"/><stop offset=".25" stop-color="#0e2410" stop-opacity=".3"/><stop offset="1" stop-color="#0a1a0c" stop-opacity=".45"/></linearGradient>${lg(sky, "#cfe8b8", "#fff4cf")}${lg(meadow, "#a9cf5c", "#3c6e2a")}${lg(wall, "#f2a458", "#d0743a", 1, 0)}
    <radialGradient id="${tree}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#9ed46a"/><stop offset="1" stop-color="#4f9a46"/></radialGradient>
    <linearGradient id="${fur}" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#c49a66"/><stop offset=".55" stop-color="#9a6e44"/><stop offset="1" stop-color="#6a4a2c"/></linearGradient>
    <radialGradient id="${haunch}" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#cfa56e"/><stop offset=".6" stop-color="#97693f"/><stop offset="1" stop-color="#5f4026"/></radialGradient>
    <linearGradient id="${ear}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b78a58"/><stop offset="1" stop-color="#7a5232"/></linearGradient>
    <linearGradient id="${head}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#d0a674"/><stop offset="1" stop-color="#97693f"/></linearGradient>
    <clipPath id="${cl}"><path d="${BODY}"/></clipPath>
    <clipPath id="${cc}"><ellipse cx="53" cy="86" rx="17" ry="15.5"/></clipPath></defs>`;

  let s = `<rect width="100" height="170" fill="url(#${sky})"/>`;
  s += `<ellipse cx="70" cy="22" rx="22" ry="5" fill="#fff" opacity=".55"/><ellipse cx="22" cy="14" rx="16" ry="3.5" fill="#fff" opacity=".4"/>`;
  // far hills + haze + far trees
  s += `<path d="M0 54C16 44 34 50 52 45S84 42 100 48V80H0Z" fill="#b7d98c"/><path d="M0 62C20 54 44 62 66 55S92 54 100 58V90H0Z" fill="#9ccb6a"/>`;
  s += `<g fill="#7fb85a" opacity=".85"><circle cx="86" cy="46" r="7"/><circle cx="92" cy="49" r="6"/><circle cx="8" cy="52" r="6"/></g><rect x="85" y="50" width="2" height="6" fill="#7a5a3a"/>`;
  // orange cottage
  s += `<g transform="translate(60 61)"><rect x="-10" y="-9" width="20" height="14" fill="url(#${wall})"/><path d="M-13 -8L0 -20L13 -8Z" fill="#8a3a28"/><path d="M-13 -8L0 -20" stroke="#c0654a" stroke-width=".8"/><rect x="-3" y="-3" width="5" height="8" fill="#6a3a22"/><rect x="4" y="-6" width="4" height="4" fill="#ffe9a8"/><rect x="-8" y="-6" width="4" height="4" fill="#ffe9a8"/><rect x="5" y="-19" width="3" height="7" fill="#a85a40"/></g>`;
  s += `<path d="M0 64C20 58 44 66 68 60S94 60 100 62V90H0Z" fill="#fff4cf" opacity=".25"/>`;
  // apple trees (left big, right small)
  s += `<rect x="12" y="38" width="4" height="30" fill="#6a4a30"/><path d="M14 56L8 48M14 52l7 -7" stroke="#6a4a30" stroke-width="1.6"/>
    <ellipse cx="13" cy="30" rx="16" ry="14" fill="url(#${tree})"/><ellipse cx="22" cy="38" rx="9" ry="8" fill="#7cbc58"/><ellipse cx="3" cy="38" rx="8" ry="7" fill="#5aa54c"/>
    <path d="M5 24q4 -5 10 -3M14 20q4 -3 8 0" stroke="#d8f0a8" stroke-width="1" fill="none" opacity=".7"/>
    <g fill="#e2432e"><circle cx="6" cy="32" r="1.9"/><circle cx="18" cy="26" r="1.9"/><circle cx="22" cy="38" r="1.9"/><circle cx="10" cy="40" r="1.9"/><circle cx="14" cy="34" r="1.9"/></g><g fill="#fff" opacity=".7"><circle cx="5.4" cy="31.4" r=".5"/><circle cx="17.4" cy="25.4" r=".5"/><circle cx="21.4" cy="37.4" r=".5"/></g>`;
  s += `<rect x="80" y="40" width="2.6" height="22" fill="#6a4a30"/><ellipse cx="81" cy="34" rx="10" ry="10" fill="url(#${tree})"/><g fill="#e2432e"><circle cx="77" cy="36" r="1.5"/><circle cx="85" cy="32" r="1.5"/></g>`;
  // meadow with white flowers (bands, small to large)
  s += `<path d="M0 68C20 64 46 70 70 66S92 66 100 68V170H0Z" fill="url(#${meadow})"/>`;
  const far = Array.from({ length: 20 }, (_, i) => [3 + rnd(i + 1) * 94, 70 + rnd(i * 2.1) * 12, 0.7 + rnd(i) * 0.3]);
  s += `<path d="${dots(far, 1.5)}" fill="#fffdf4"/><path d="${dots(far.slice(0, 8), 0.6)}" fill="#f2d24a"/>`;
  // mid grass band
  s += `<path d="M0 82C16 78 40 84 60 80S88 80 100 82V170H0Z" fill="#8fc04c" opacity=".9"/>`;
  const mid = Array.from({ length: 12 }, (_, i) => [4 + rnd(i + 40) * 92, 84 + rnd(i * 1.7) * 16, 1 + rnd(i + 9) * 0.5]);
  s += `<path d="${dots(mid, 1.9)}" fill="#fffdf4"/><path d="${dots(mid, 0.7)}" fill="#f2c33a"/>`;
  // ground shadow
  s += `<ellipse cx="46" cy="100" rx="30" ry="4.4" fill="#1f3a14" opacity=".5"/>`;

  // ---- the rabbit (sits in profile, faces left)
  // back ear first
  s += `<g transform="translate(-1 -5)">`;
  s += `<path d="M33 58C35 44 41 34 47 30C49 38 45 50 38 59Z" fill="url(#${ear})"/><path d="M36 56C38 46 42 38 46 33C47 40 44 48 39 57Z" fill="#d9a08a"/><path d="M47 30C49 38 45 50 38 59" stroke="#2a1c14" stroke-width="1.1" fill="none" opacity=".75"/>`;
  s += `</g>`;
  // tail, hind foot, body
  s += `<circle cx="70" cy="85" r="5.2" fill="#f6f1e6"/><path d="M66 82q2 -3 5 -2M67 88q3 2 6 0" stroke="#c9bfae" stroke-width=".7" fill="none"/><circle cx="68.6" cy="83" r="1.8" fill="#fff"/>`;
  s += `<path d="${BODY}" fill="url(#${fur})"/>`;
  s += `<g clip-path="url(#${cl})"><path d="M24 84C26 92 30 98 34 100L24 100Z" fill="#efe1c6"/><path d="M26 74C28 70 32 68 36 68L36 84C30 86 26 84 26 74Z" fill="#e3c8a0" opacity=".75"/>
    <path d="${ticks(26, 58, 44, 28, 32, 5, 3.4)}" stroke="#2c1c10" stroke-width=".5" fill="none" opacity=".45" stroke-linecap="round"/>
    <path d="M34 62C46 55 62 60 68 74" stroke="#f0d09a" stroke-width="1.6" fill="none" opacity=".7"/></g>`;
  // haunch
  s += `<ellipse cx="53" cy="86" rx="17" ry="15.5" fill="url(#${haunch})"/>`;
  s += `<g clip-path="url(#${cc})"><path d="${ticks(36, 72, 34, 28, 27, 12, 3.2)}" stroke="#2c1c10" stroke-width=".5" fill="none" opacity=".4" stroke-linecap="round"/><path d="${ticks(38, 72, 22, 14, 12, 18, 2.8)}" stroke="#f0cf96" stroke-width=".5" fill="none" opacity=".6" stroke-linecap="round"/>
    <path d="M38 78C42 72 50 70 58 72" stroke="#f6dca8" stroke-width="1.4" fill="none" opacity=".7"/><path d="M46 100C42 92 44 84 52 80" stroke="#2c1c10" stroke-width="2" fill="none" opacity=".25"/></g>`;
  s += `<path d="M42 100C40 96 42 93 48 93L38 94C32 94 28 97 28 100Z" fill="#8a5e38"/><path d="M28 100C28 96 33 94 40 95L58 96C60 98 58 100 54 100Z" fill="#a67a4c"/><path d="M30 99.6C34 98.4 40 98.4 46 99" stroke="#e8d2a8" stroke-width=".7" fill="none"/>`;
  // foreleg
  s += `<path d="M27 76C24 85 25 93 25 100L32 100C32 93 32 85 34 77Z" fill="#cdb08a"/><ellipse cx="30" cy="75" rx="8.5" ry="7" fill="#d9bf98"/><path d="M24 74C26 69 32 68 37 70" stroke="#f0e0c0" stroke-width=".8" fill="none" opacity=".8"/><path d="M26 72l1 2M29 70l.6 2.4M32 71l-.2 2.2M28 76l.4 2" stroke="#9a7a52" stroke-width=".45" stroke-linecap="round"/><path d="M26 76C25 86 26 94 27 99" stroke="#f0e0c0" stroke-width=".8" fill="none"/><path d="M33 78C32 86 32 93 32 99" stroke="#8a6a46" stroke-width=".7" fill="none" opacity=".7"/><path d="M22.4 100C22.4 98 25 97 28 97.6C31 97.6 33.4 98.6 33.4 100.4C30 101.4 26 101.4 22.4 100Z" fill="#e6d2b0"/><path d="M25 100l-.3 1M27.4 100.2l-.2 1M29.8 100.2l.1 1" stroke="#8a6a46" stroke-width=".4"/>`;
  // head
  s += `<g transform="translate(-1 -5)">`;
  s += `<path d="M30 56C38 56 41 62 40 68C39 73 34 75 28 75C22 75 17 72 16 68C16 62 22 56 30 56Z" fill="url(#${head})"/>`;
  s += `<path d="M30 56C38 56 41 62 40 68" stroke="#f0d09a" stroke-width="1" fill="none" opacity=".7"/>`;
  s += `<path d="${ticks(24, 57, 16, 16, 10, 33, 2.4)}" stroke="#2c1c10" stroke-width=".45" fill="none" opacity=".4" stroke-linecap="round"/>`;
  s += `<path d="M16 68C16 65 20 64 24 65C26 68 26 73 22 74C18 74 16 71 16 68Z" fill="#efe2c8"/><path d="M23 73C27 76 33 75 36 71C32 76 27 77 23 73Z" fill="#efe2c8"/>`;
  s += `<circle cx="24.8" cy="62" r="3.4" fill="#f1e4c8"/><ellipse cx="25" cy="62" rx="2.4" ry="2.7" fill="#1e1209"/><ellipse cx="25.3" cy="62.4" rx="1.4" ry="1.7" fill="#4a2a14"/><circle cx="24.2" cy="61" r=".8" fill="#fff"/>`;
  s += `<path d="M16.4 66.4C16 65.4 17 64.6 18.2 64.8C19.4 65 19.8 66 19 66.8C18.2 67.4 16.8 67.4 16.4 66.4Z" fill="#d9788a"/><path d="M18.6 67.4V69.4M18.6 69.4C19.6 70.4 21 70.4 22 69.6M18.6 69.4C17.8 70.4 16.6 70.4 15.8 69.8" stroke="#6a4630" stroke-width=".6" fill="none" stroke-linecap="round"/>`;
  s += `<g stroke="#f6efe0" stroke-width=".35" fill="none" opacity=".9"><path d="M19 68C14 66 10 65 6 66M19 69C14 69 10 70 6 72M19.4 67.4C15 64 11 62 8 61"/></g>`;
  // front ear
  s += `<path d="M27 58C22 46 22 33 28 25C34 30 36 46 34 59Z" fill="url(#${ear})"/><path d="M28 56C25 46 25 37 28 29C32 34 33 46 32 56Z" fill="#e2a894"/><path d="M28 29C32 34 33 46 32 56" stroke="#c88a78" stroke-width=".6" fill="none"/><path d="M28 25C34 30 36 46 34 59" stroke="#2a1c14" stroke-width="1.2" fill="none" opacity=".8"/><path d="M27 58C22 46 22 33 28 25" stroke="#e8c898" stroke-width=".8" fill="none" opacity=".8"/>`;

  s += `</g>`;
  // ---- foreground blades, clover and pink flowers
  s += `<g stroke-linecap="round" fill="none">${Array.from({ length: 20 }, (_, i) => { const x = i * 5 + 1, h = 6 + rnd(i + 3) * 10; const c = ["#2f6a22", "#4f8a2c", "#7fb040"][i % 3]; return `<path d="M${x} 112q${(rnd(i) - 0.5) * 6} ${-h * 0.6} ${(rnd(i + 1) - 0.5) * 9} ${-h}" stroke="${c}" stroke-width="${1.2 + (i % 2) * 0.5}"/>`; }).join("")}</g>`;
  s += `<g>${[[10, 100], [78, 98], [90, 108]].map(([x, y]) => `<path d="M${x} ${y}V${y + 16}" stroke="#3a7a2a" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="3.2" fill="#f5a0c0"/><circle cx="${x}" cy="${y}" r="1.2" fill="#f6d34a"/><circle cx="${x - 1}" cy="${y - 1}" r="1" fill="#ffd0e0" opacity=".7"/>`).join("")}</g>`;
  s += `<rect y="98" width="100" height="72" fill="url(#${sh})"/>`;
  return trim(defs + s);
};
