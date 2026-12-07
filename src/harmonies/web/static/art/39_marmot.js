// Card 39: Marmot. A chunky brown marmot sitting up on a boulder in a green alpine meadow, pale mountains and small marmots behind.
export const art = (K) => {
  const g = (n) => K.uid(n);
  const sky = g("ms"), fur = g("mf"), belly = g("mb"), meadow = g("mm"), hillA = g("mh"), rockG = g("mr"), mtn = g("mt"), haze = g("mz"), head = g("md");
  const rnd = (i) => { const a = Math.sin(i * 43.17 + 5.9) * 43758.5453; return a - Math.floor(a); };
  const f = (n) => String(+n.toFixed(1));

  // small marmot far away, sitting up
  const tiny = (x, y, k, c = "#7a5636") => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-4 0C-5 -6 -3 -11 0 -11C3 -11 5 -6 4 0Z" fill="${c}"/><circle cx="0" cy="-13" r="3.2" fill="${c}"/><circle cx="-2.4" cy="-15.4" r="1" fill="${c}"/><circle cx="2.4" cy="-15.4" r="1" fill="${c}"/><ellipse cx="0" cy="-5.5" rx="1.8" ry="3.6" fill="#d9b88a"/><path d="M-3 -9L3 -9" stroke="#fff" stroke-width=".5" opacity=".4"/></g>`;

  // meadow flowers
  const fcol = ["#ffffff", "#ffe36a", "#ff9ec0", "#fff2c0", "#c9b6ff"];
  let flowers = "";
  for (let i = 0; i < 46; i++) {
    const y = 66 + rnd(i) * 70, x = 3 + rnd(i + 50) * 94, r = 0.6 + (y - 60) * 0.012;
    if (x > 18 && x < 62 && y > 50 && y < 96) continue;
    flowers += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fcol[i % 5]}" opacity=".9"/>`;
  }
  let blades = "";
  for (let i = 0; i < 26; i++) {
    const x = rnd(i + 7) * 100, y = 96 + rnd(i + 20) * 60;
    blades += `M${f(x)} ${f(y)}l-1.2 -4.4M${f(x)} ${f(y)}l.6 -5M${f(x)} ${f(y)}l2 -3.8`;
  }

  // fur strokes
  let fuz = "";
  for (let i = 0; i < 34; i++) {
    const t = rnd(i + 3), y = 54 + t * 34, half = 8 + Math.sin(Math.min(1, t * 1.15) * 1.6) * 11;
    const side = i % 2 ? 1 : -1, x = 40 + side * (half - 1 - rnd(i + 9) * 6);
    fuz += `M${f(x)} ${f(y)}l${f(side * 1.2)} ${f(2.4 + rnd(i) * 1.4)}`;
  }

  return `
<defs>
  <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c7d6dc"/><stop offset=".5" stop-color="#e6ecdf"/><stop offset="1" stop-color="#f2f0cc"/></linearGradient>
  <linearGradient id="${fur}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a6a3c"/><stop offset=".5" stop-color="#7a4f2e"/><stop offset="1" stop-color="#4f3020"/></linearGradient>
  <linearGradient id="${head}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a34"/><stop offset="1" stop-color="#6a4426"/></linearGradient>
  <radialGradient id="${belly}" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#f2cf94"/><stop offset="1" stop-color="#c8955a"/></radialGradient>
  <linearGradient id="${meadow}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c5d54a"/><stop offset=".4" stop-color="#7fb23a"/><stop offset="1" stop-color="#2f6a2e"/></linearGradient>
  <linearGradient id="${hillA}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9b88a"/><stop offset="1" stop-color="#d4d98c"/></linearGradient>
  <linearGradient id="${rockG}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6f8a62"/><stop offset=".5" stop-color="#3f5a46"/><stop offset="1" stop-color="#22342f"/></linearGradient>
  <linearGradient id="${mtn}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e8eee0"/><stop offset="1" stop-color="#b8c8b8"/></linearGradient>
  <linearGradient id="${haze}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef0d0" stop-opacity="0"/><stop offset="1" stop-color="#eef0d0" stop-opacity=".75"/></linearGradient>
</defs>
<rect width="100" height="170" fill="url(#${sky})"/>
<g fill="#fff" opacity=".85"><ellipse cx="20" cy="26" rx="16" ry="3.6"/><ellipse cx="30" cy="23" rx="10" ry="4"/><ellipse cx="66" cy="32" rx="14" ry="3"/><ellipse cx="62" cy="29.6" rx="8" ry="3.4"/></g>

<!-- pale mountains -->
<path d="M-6 66L12 36L26 52L40 57L58 28L70 46L78 38L100 66Z" fill="url(#${mtn})"/>
<path d="M58 28L70 46L62 52L56 42L48 54L44 48Z" fill="#a9bba9" opacity=".7"/>
<path d="M12 36L26 52L18 58L8 48Z" fill="#a9bba9" opacity=".6"/>
<path d="M78 38L100 66L86 66L80 52Z" fill="#a9bba9" opacity=".55"/>
<path d="M58 28L62 36L55 38ZM12 36L15 42L9 43ZM78 38L81 44L75 44Z" fill="#fff"/>
<path d="M0 58L24 50L40 60L62 52L100 62V80H0Z" fill="#b9c79a" opacity=".8"/>
<rect y="40" width="100" height="40" fill="url(#${haze})"/>

<!-- meadow -->
<path d="M0 66C16 60 30 62 44 66C60 62 80 62 100 68V170H0Z" fill="url(#${meadow})"/>
<path d="M0 74C20 68 40 74 60 70C76 68 90 72 100 74V90H0Z" fill="#d6e05a" opacity=".35"/>
<!-- distant boulders and little marmots -->
<g><path d="M2 76C4 66 14 64 20 68C24 72 26 76 24 80H2Z" fill="#6a6670"/><path d="M2 76C4 66 14 64 20 68C14 68 8 72 6 78Z" fill="#8c8894"/><path d="M60 74C62 66 72 62 80 66C84 70 82 76 82 80H60Z" fill="#5f5a68"/><path d="M60 74C62 66 72 62 80 66C72 66 66 70 64 76Z" fill="#8c8894"/></g>
${tiny(12, 76, 0.9)}${tiny(70, 72, 0.8, "#6e4c30")}
<path d="M0 82C6 78 12 80 14 86C8 90 2 90 0 90Z" fill="#4a4a54"/>
${flowers}

<!-- foreground rock the marmot sits on -->
<path d="M12 104C12 92 22 88 40 88C58 88 70 92 68 104C70 120 64 140 40 142C16 140 10 120 12 104Z" fill="url(#${rockG})"/>
<path d="M14 98C20 91 30 90 40 90C52 90 62 92 66 98" stroke="#c4e0a8" stroke-width="1.2" fill="none" opacity=".8"/>
<path d="M12 104C14 112 16 124 22 134M68 104C66 114 62 126 56 136" stroke="#1a2a28" stroke-width="1.6" fill="none" opacity=".5"/>
<path d="M18 96C24 94 30 96 34 98" stroke="#8aaa6a" stroke-width="2" fill="none" opacity=".6" stroke-linecap="round"/>
<path d="M0 124C8 118 12 122 12 134L0 150Z" fill="#2a3a30"/><path d="M100 120C92 116 82 120 78 132L100 150Z" fill="#2a3a30"/>
<path d="${blades}" stroke="#4a8a2a" stroke-width=".9" stroke-linecap="round" fill="none" opacity=".9"/>
<rect y="96" width="100" height="74" fill="#12301f" opacity=".18"/>

<!-- the marmot -->
<ellipse cx="40" cy="90" rx="20" ry="2.6" fill="#16281c" opacity=".5"/>
<!-- back leg feet -->
<g><ellipse cx="29.6" cy="89.6" rx="5.6" ry="2.6" fill="#7a4f2e"/><ellipse cx="50.4" cy="89.6" rx="5.6" ry="2.6" fill="#7a4f2e"/>
<path d="M25.6 90.6l-1.4 1.2M28 91.5l-.8 1.6M30.6 91.8l-.2 1.7M33 91.2l.6 1.4M47 91.2l-.6 1.4M49.4 91.8l.2 1.7M52 91.5l.8 1.6M54.4 90.6l1.4 1.2" stroke="#2a1a12" stroke-width=".8" stroke-linecap="round"/></g>
<!-- body -->
<path d="M30 53C24 58 20 70 22 82C24 90 34 91 40 91C46 91 56 90 58 82C60 70 56 58 50 53Z" fill="url(#${fur})"/>
<path d="M33 58C30 66 30 78 34 88C37 90 43 90 46 88C50 78 50 66 47 58C43 56 37 56 33 58Z" fill="url(#${belly})"/>
<path d="M36 62C35 70 36 80 38 87M44 62C45 70 44 80 42 87" stroke="#b8844c" stroke-width=".6" fill="none" opacity=".6"/>
<path d="${fuz}" stroke="#d9a468" stroke-width=".6" stroke-linecap="round" fill="none" opacity=".7"/>
<path d="M30 53C24 58 20 70 22 82" stroke="#ffd79a" stroke-width="1" fill="none" opacity=".8" stroke-linecap="round"/>
<path d="M58 82C60 70 56 58 50 53" stroke="#3a2418" stroke-width="1.2" fill="none" opacity=".4"/>
<!-- arms, paws against the chest -->
<path d="M29 56C24 62 25 72 31 75C35 76 37 72 35 68C33 64 33 60 34 57Z" fill="#8a5a34"/>
<path d="M51 56C56 62 55 72 49 75C45 76 43 72 45 68C47 64 47 60 46 57Z" fill="#8a5a34"/>
<path d="M29.6 57C25 63 26 71 30 74" stroke="#ffd79a" stroke-width=".7" fill="none" opacity=".7"/>
<ellipse cx="33.2" cy="73.4" rx="3.6" ry="2.4" fill="#5e3c22"/><ellipse cx="46.8" cy="73.4" rx="3.6" ry="2.4" fill="#5e3c22"/>
<path d="M31 75.2l-.4 1.6M33 75.8l-.2 1.7M35 75.4l.4 1.5M45 75.4l-.4 1.5M47 75.8l.2 1.7M49 75.2l.4 1.6" stroke="#e8d8c0" stroke-width=".7" stroke-linecap="round"/>
<!-- head -->
<circle cx="31.4" cy="40.6" r="3.4" fill="#6a4426"/><circle cx="31.4" cy="40.8" r="1.9" fill="#d89080"/>
<circle cx="48.6" cy="40.6" r="3.4" fill="#6a4426"/><circle cx="48.6" cy="40.8" r="1.9" fill="#d89080"/>
<path d="M30.5 46C30.5 38 34.5 35.6 40 35.6C45.5 35.6 49.5 38 49.5 46C49.5 52 45 56 40 56C35 56 30.5 52 30.5 46Z" fill="url(#${head})"/>
<path d="M33 37.6C36 35 44 35 47 37.6C44 36.6 36 36.6 33 37.6Z" fill="#c78a50" opacity=".9"/>
<path d="M31.8 42C31 48 33 53 37 55" stroke="#ffd79a" stroke-width=".7" fill="none" opacity=".7"/>
<path d="M34.4 49.6C34.4 46 37 45 40 45C43 45 45.6 46 45.6 49.6C45.6 53.6 43 55.6 40 55.6C37 55.6 34.4 53.6 34.4 49.6Z" fill="#f0dcb2"/>
<path d="M35.4 48.6C35.4 46.8 37.4 46 40 46C42.6 46 44.6 46.8 44.6 48.6C42 47.6 38 47.6 35.4 48.6Z" fill="#fff6dc" opacity=".8"/>
<path d="M38.2 47.2C38.6 46.4 41.4 46.4 41.8 47.2C41.6 48.4 40.6 49 40 49C39.4 49 38.4 48.4 38.2 47.2Z" fill="#2a1a16"/>
<path d="M40 49V51.6M37.6 52C38.6 53 39.6 52.2 40 51.6C40.4 52.2 41.4 53 42.4 52" stroke="#4a2a1c" stroke-width=".55" fill="none" stroke-linecap="round"/>
<path d="M38.6 52L38.4 54.2L40 53.8L41.6 54.2L41.4 52Z" fill="#fff8ea"/>
<path d="M40 52.6V54" stroke="#c8b898" stroke-width=".3"/>
<circle cx="35.4" cy="43.4" r="1.4" fill="#1a110e"/><circle cx="44.6" cy="43.4" r="1.4" fill="#1a110e"/>
<circle cx="35.9" cy="42.9" r=".5" fill="#fff"/><circle cx="45.1" cy="42.9" r=".5" fill="#fff"/>
<path d="M33.6 41.4C34.6 40.6 36 40.6 37 41.2M43 41.2C44 40.6 45.4 40.6 46.4 41.4" stroke="#3a2418" stroke-width=".55" fill="none" stroke-linecap="round"/>
<g stroke="#f4e8c8" stroke-width=".3" opacity=".7" fill="none"><path d="M34 51L30 50.4M34.4 52.2L30.6 53M46 51L50 50.4M45.6 52.2L49.4 53"/></g>
<!-- pink blossoms by the head -->
<g><g fill="#ffd0e4"><circle cx="27" cy="39" r="1.3"/><circle cx="29" cy="37.4" r="1.3"/><circle cx="30.8" cy="39.2" r="1.3"/><circle cx="28.8" cy="41" r="1.3"/><circle cx="26.4" cy="41.4" r="1.1"/></g><circle cx="28.6" cy="39.2" r=".9" fill="#f6c34a"/>
<g fill="#ffc2da"><circle cx="52" cy="38" r="1.2"/><circle cx="54" cy="39.4" r="1.2"/><circle cx="53" cy="41.4" r="1.2"/><circle cx="50.8" cy="40.4" r="1.2"/></g><circle cx="52.6" cy="39.8" r=".8" fill="#f6c34a"/>
</g>
<!-- front grass and a few flowers over the base of the rock -->
<g stroke="#3f7e26" stroke-width="1" stroke-linecap="round" fill="none"><path d="M10 100q2-7 5-9M13 100q0-6 3-9M60 100q2-6 5-8M64 98q1-6 4-8"/></g>
<g fill="#fff"><circle cx="12" cy="92" r="1.1"/><circle cx="64" cy="91" r="1.1"/></g><g fill="#ffe36a"><circle cx="16" cy="91" r=".8"/><circle cx="68" cy="90" r=".8"/></g>
`;
};
