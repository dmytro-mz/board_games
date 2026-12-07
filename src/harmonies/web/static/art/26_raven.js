// Card 26: Raven
// A big glossy raven on a fence post above a golden field and a red barn, a second one flying under a stormy sky.
export const art = (K) => {
  const u = K.uid;
  const sk = u("rs"), glow = u("rg"), cl1 = u("rc1"), cl2 = u("rc2"), fld = u("rf"), pst = u("rp"), blk = u("rb"), shn = u("rsh"), brn = u("rbn"), rof = u("rrf"), path = u("rpa"), wing = u("rw");
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const blades = (n, y0, ySpread, hMin, hMax, lean, x0, x1, w = 0.6) => {
    let d = "";
    for (let i = 0; i < n; i++) {
      const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * ySpread, h = hMin + rnd() * (hMax - hMin), l = (rnd() - 0.5) * lean;
      d += `M${(x - w).toFixed(1)} ${y.toFixed(1)} Q${(x + l * 0.2).toFixed(1)} ${(y - h * 0.6).toFixed(1)} ${(x + l).toFixed(1)} ${(y - h).toFixed(1)} Q${(x + l * 0.2 + w * 0.6).toFixed(1)} ${(y - h * 0.55).toFixed(1)} ${(x + w).toFixed(1)} ${y.toFixed(1)} Z `;
    }
    return d;
  };
  const wingFly = `<path d="M-1 -1 C-7 -4 -15 -4.4 -24 0.6 L-20.4 3 L-24 5.4 L-18.6 6.2 L-20.6 9 L-14 8.2 L-14.4 10.6 C-9 8.2 -5 8.6 -1 10.4 Z" fill="url(#${wing})"/>
    <path d="M-1 -1 C-7 -4 -15 -4.4 -24 0.6" fill="none" stroke="#9aa0f0" stroke-width=".5" opacity=".7"/>
    <path d="M-6 2 L-17 5.6 M-6 5 L-14 8.4" stroke="#0b0b14" stroke-width=".5" opacity=".6"/>`;
  const scallops = (pts, c = "#8d93f2", o = 0.4) => pts.map(([x, y]) => `<path d="M${x - 2} ${y} Q${x} ${y + 2.4} ${x + 2} ${y}" fill="none" stroke="${c}" stroke-width=".55" opacity="${o}"/>`).join("");
  return `
<defs>
  <linearGradient id="${sk}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d3050"/><stop offset=".3" stop-color="#5f5a7c"/><stop offset=".52" stop-color="#b08a8e"/><stop offset=".66" stop-color="#f0b45a"/><stop offset="1" stop-color="#e8a23c"/></linearGradient>
  <radialGradient id="${glow}" cx=".62" cy=".42" r=".5"><stop offset="0" stop-color="#ffe9a0" stop-opacity=".85"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient>
  <linearGradient id="${cl1}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#25283f"/><stop offset="1" stop-color="#4c4a6c"/></linearGradient>
  <linearGradient id="${cl2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b6384"/><stop offset="1" stop-color="#c79298"/></linearGradient>
  <linearGradient id="${fld}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1b83e"/><stop offset=".5" stop-color="#d98d22"/><stop offset="1" stop-color="#6a3a14"/></linearGradient>
  <linearGradient id="${path}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd978"/><stop offset="1" stop-color="#b3641c"/></linearGradient>
  <linearGradient id="${pst}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b98a58"/><stop offset=".5" stop-color="#8a5c34"/><stop offset="1" stop-color="#4c2e18"/></linearGradient>
  <linearGradient id="${blk}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34377c"/><stop offset=".3" stop-color="#16172f"/><stop offset="1" stop-color="#06060c"/></linearGradient>
  <linearGradient id="${shn}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8e8cff" stop-opacity=".0"/><stop offset=".4" stop-color="#8e8cff" stop-opacity=".5"/><stop offset="1" stop-color="#8e8cff" stop-opacity="0"/></linearGradient>
  <linearGradient id="${brn}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e0553a"/><stop offset="1" stop-color="#a02a2a"/></linearGradient>
  <linearGradient id="${rof}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c94a46"/><stop offset="1" stop-color="#8d2630"/></linearGradient>
  <linearGradient id="${wing}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3e88"/><stop offset="1" stop-color="#14142a"/></linearGradient>
</defs>
<rect width="100" height="170" fill="url(#${sk})"/>
<rect width="100" height="110" fill="url(#${glow})"/>
<!-- storm clouds -->
<path d="M-4 -2 H104 V22 C92 30 80 20 66 28 C54 36 44 26 30 32 C16 38 6 28 -4 30 Z" fill="url(#${cl1})"/>
<path d="M-4 30 C8 22 20 28 32 26 C46 24 52 34 66 30 C78 26 88 34 104 28 V40 C90 46 80 38 66 44 C52 50 40 40 28 46 C16 50 6 42 -4 46 Z" fill="url(#${cl2})" opacity=".85"/>
<path d="M0 52 C14 46 26 50 38 48 C52 46 62 54 78 50 C88 48 96 52 104 50 V60 C90 62 80 58 66 62 C52 66 36 58 24 62 C12 66 6 60 0 62 Z" fill="#c78d90" opacity=".6"/>
<path d="M6 26 C16 22 28 24 36 22 M44 34 C54 30 64 33 74 30 M10 44 C22 41 34 44 44 42" fill="none" stroke="#a79ac4" stroke-width=".9" opacity=".5"/>
<!-- lightning -->
<path d="M62 6 L56 20 L61 19.6 L54 34 L58 33 L50 47" fill="none" stroke="#fff3c0" stroke-width="3.6" stroke-linejoin="round" opacity=".22"/>
<path d="M62 6 L56 20 L61 19.6 L54 34 L58 33 L50 47" fill="none" stroke="#fffbe2" stroke-width="1.1" stroke-linejoin="round"/>
<path d="M56 20 L47 28 L50 28.4 L44 36" fill="none" stroke="#fff3c0" stroke-width=".7" opacity=".8"/>
<path d="M26 4 L22 16 L26 15 L20 28" fill="none" stroke="#fff0b8" stroke-width=".7" opacity=".6"/>
<!-- second raven in the storm -->
<g transform="translate(19 38) scale(.72) rotate(-10)">
  <g>${wingFly}</g>
  <g transform="scale(-1 1)">${wingFly}</g>
  <path d="M-3 10 L-7.4 20 Q-3 22.6 0 21 Q3 22.6 7.4 20 L3 10 Z" fill="#14142a"/>
  <ellipse cx="0" cy="4.6" rx="3.6" ry="7.6" fill="url(#${blk})"/>
  <circle cx="0" cy="-4" r="2.5" fill="#17172e"/>
  <path d="M-1.2 -3 L0 0 L1.2 -3 Z" fill="#0b0b14"/>
  <path d="M-3 3 Q-1 2 0 5 M3 3 Q1 2 0 5" stroke="#7c82e8" stroke-width=".5" fill="none" opacity=".6"/>
</g>
<!-- far land -->
<path d="M0 74 C14 70 30 72 44 71 C60 70 72 72 100 70 V120 H0 Z" fill="#c58a3a"/>
<g transform="translate(10 73)"><path d="M-7 4 V-4 L-3 -8 H3 L7 -4 V4 Z" fill="#6b3a30"/><path d="M-7.6 -3.6 L-3 -8.6 H3 L7.6 -3.6" fill="none" stroke="#3a2420" stroke-width="1"/></g>
<!-- barn and silo -->
<g transform="translate(60 80)">
  <rect x="9" y="-22" width="8" height="26" fill="#6a68b4"/><path d="M8 -22 L13 -29 L18 -22 Z" fill="#3d3b86"/>
  <path d="M10 -22 V4" stroke="#8f8dd6" stroke-width="1" opacity=".7"/>
  <path d="M-14 4 V-12 L-8 -21 H6 L12 -12 V4 Z" fill="url(#${brn})"/>
  <path d="M-14 -12 L-8 -21 H6 L12 -12 L8 -9 L0 -13 L-10 -9 Z" fill="url(#${rof})"/>
  <path d="M-14 -12 L-8 -21 H6 L12 -12" fill="none" stroke="#f3e2c4" stroke-width="1.1"/>
  <rect x="-3.6" y="-18" width="4" height="5.6" fill="#f8d9b0"/><rect x="-2.6" y="-17" width="2" height="4" fill="#3a2430"/>
  <path d="M-8 4 V-6 H6 V4 M-8 -6 L6 4 M6 -6 L-8 4" stroke="#f3e2c4" stroke-width="1.1" fill="none"/>
  <path d="M-14 4 H12" stroke="#5a1a22" stroke-width="1"/>
</g>
<!-- the field with its rows and path -->
<path d="M0 86 C20 80 44 84 70 80 C84 78 94 82 100 80 V170 H0 Z" fill="url(#${fld})"/>
<path d="M0 92 C24 86 50 92 100 86 M0 98 C26 92 52 100 100 92 M0 106 C30 98 56 108 100 98 M0 116 C34 106 60 120 100 106" fill="none" stroke="#f7cf62" stroke-width="1.4" opacity=".45"/>
<path d="M0 94 C24 90 50 96 100 90 M0 102 C28 96 54 104 100 96 M0 111 C32 104 58 114 100 102" fill="none" stroke="#9e5a18" stroke-width="1.1" opacity=".4"/>
<path d="M44 86 C48 90 58 94 62 100 C66 108 52 112 48 118 C44 126 62 134 70 170 L40 170 C46 138 28 126 38 114 C44 106 36 98 42 92 Z" fill="url(#${path})" opacity=".92"/>
<path d="M44 86 C48 90 58 94 62 100 C66 108 52 112 48 118" fill="none" stroke="#fff0b0" stroke-width=".8" opacity=".55"/>
<!-- fence on the left and right -->
<g stroke="#4c2e18" stroke-linecap="round" fill="none"><path d="M-2 98 L30 92 M-2 108 L30 100" stroke-width="2.4"/></g>
<path d="M-2 97 L30 91" stroke="#c89a62" stroke-width=".8" opacity=".7"/>
<g>
  <path d="M10 118 L10 96 L14.4 95 L14.4 119 Z" fill="url(#${pst})"/>
  <path d="M18 120 L18 98 L22.4 97.4 L22.4 121 Z" fill="url(#${pst})"/>
  <path d="M66 120 L66.4 98 L70.6 99 L70.4 121 Z" fill="url(#${pst})"/>
  <path d="M72 124 L72 102 L76 103 L76 124 Z" fill="url(#${pst})"/>
  <path d="M60 106 L78 108 M60 114 L78 116" stroke="#5a381e" stroke-width="2.2" stroke-linecap="round"/>
</g>
<!-- the post -->
<path d="M29.4 130 L29.2 88.6 L34 87 L39.6 88.2 L39.8 130 Z" fill="url(#${pst})"/>
<path d="M29.2 88.6 L34 87 L39.6 88.2 L39.2 90 L34 89 L29.4 90.2 Z" fill="#d6aa72"/>
<path d="M31 92 L31.2 126 M36.6 90.4 L36.8 128 M33.6 100 L33.8 106 M35 112 L35.2 120" stroke="#3a2210" stroke-width=".6" opacity=".6"/>
<path d="M29.6 90 L29.6 128" stroke="#f1cf98" stroke-width=".7" opacity=".7"/>
<!-- RAVEN: tail, body, wing, legs, head -->
<path d="M28 74 C22 84 16 92 11.4 99 C14 101.6 19 100.6 23 97 C28 92 33 86 36 80 Z" fill="#12122a"/>
<path d="M14 98.6 L22 90 M18.6 99.8 L27 90.4" stroke="#5c60c4" stroke-width=".5" opacity=".5"/>
<path d="M42 44 C37 50 31 60 27.4 71 C25.4 77 26 82 30.4 84.6 L43 85 C49 81 55 71 57.6 59 C58.4 52.4 55.4 47.6 52 45 Z" fill="url(#${blk})"/>
<path d="M57.4 58 C56 70 49 80 43 85" fill="none" stroke="#8a90ff" stroke-width=".8" opacity=".55"/>
<path d="M49.6 52 L52 56 L50 56 L52.6 60 L50.6 60 L53 64 L50.6 63 L52 67 C54 62 55.6 56 53.4 52 Z" fill="#14142e"/>
<path d="M44.6 52 C37.6 56 31 65 27.6 77 C25 85 20.4 91 15.6 98.6 C24.4 94.4 33.6 88.4 39.6 80 C45.4 72 48.2 62 44.6 52 Z" fill="#0f1022"/>
<path d="M44.6 52 C37.6 56 31 65 27.6 77" fill="none" stroke="#9aa0ff" stroke-width=".9" opacity=".7"/>
<path d="M43 56 C38 62 33 70 30 80" fill="none" stroke="url(#${shn})" stroke-width="6" opacity=".6"/>
${scallops([[40, 58], [43.6, 60], [37, 63], [40.6, 65], [34.6, 68.4], [38.4, 70.6], [32, 74], [35.8, 76.4], [29.6, 80]])}
<path d="M22 90 L26.6 82 M26 92 L31 84 M30 91.4 L34.6 84.4 M18 94 L22.4 87.6" stroke="#0a0a16" stroke-width=".8" opacity=".7"/>
<path d="M17 97.6 L21 92 M21 96 L25.6 90.6" stroke="#7c82f0" stroke-width=".5" opacity=".5"/>
<path d="M40.6 76 C47 74 52 78 50 83 C47 87 42 87 39.6 84 C38.2 81 38.6 78 40.6 76 Z" fill="#171736"/>
<path d="M42.4 82.6 L40.6 87 M45 83.4 L44 88" stroke="#0f0f20" stroke-width="1.8" stroke-linecap="round"/>
<path d="M40 86 L38 88.8 L44.8 88.6 L48.4 87.6 M40.2 86.6 L36.8 87.6 M44.4 88.8 L46.4 91 M40 88.4 L38 90.8" stroke="#2a2a3a" stroke-width="1.7" stroke-linecap="round" fill="none"/>
<path d="M40.6 44.4 C40.4 38 46 34.4 52 35.4 C56.6 36.2 58.8 40 58.4 44 C58 48.4 54.8 52 50.6 52 C45.6 52 40.8 49.4 40.6 44.4 Z" fill="url(#${blk})"/>
<path d="M44 40 C46.6 37 51 36.6 54 38" fill="none" stroke="#a2a8ff" stroke-width=".9" opacity=".8"/>
<path d="M45 50 L47 54 L48.4 51 L50.6 55 L51.6 51.4 C48.4 52 46 51.4 45 50 Z" fill="#14142e"/>
<path d="M54 40.6 C59 39 64.4 41.4 67.4 48.4 C64.4 46.6 61.4 46.2 58.4 46.6 L54.4 47.6 Z" fill="#14141f"/>
<path d="M54.6 47.4 C59 47 63 47.4 66.6 49.2 C63.4 51.4 58.4 51 54.2 49.6 Z" fill="#0d0d16"/>
<path d="M56 41.2 C60 40.4 64 42 66.4 46.4" fill="none" stroke="#7d83e0" stroke-width=".8" opacity=".75"/>
<path d="M54.4 41.6 L56.4 42 M54.2 43.6 L56.2 44 M54.4 45.4 L56.2 45.4" stroke="#0a0a12" stroke-width=".9" stroke-linecap="round"/>
<circle cx="51.4" cy="41.8" r="2" fill="#2a2c58"/>
<circle cx="51.4" cy="41.8" r="1.35" fill="#06060c"/>
<circle cx="51.9" cy="41.2" r=".5" fill="#fff"/>
<path d="M47 37.6 C49.6 36 52.6 36 54.6 37.4" fill="none" stroke="#06060c" stroke-width=".9"/>
<path d="M57.4 58 C56 70 49 80 43 85" fill="none" stroke="#ffc060" stroke-width=".7" opacity=".45"/>
<!-- foreground grass -->
<path d="${blades(70, 138, 30, 8, 22, 6, -4, 104, 0.7)}" fill="#4a2410" opacity=".9"/>
<path d="${blades(26, 128, 14, 8, 20, 6, -4, 30, 0.7)}" fill="#a63a24" opacity=".8"/>
<path d="${blades(30, 128, 14, 8, 20, 6, 50, 82, 0.7)}" fill="#c05a2a" opacity=".75"/>
`;
};
