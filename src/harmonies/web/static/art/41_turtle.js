// Card 41: Turtle. A tortoise with a patterned domed shell rests on a rock in clear water; pale blue-teal rocky pillars behind, mirrored in the water.
export const art = (K) => {
  const g = (n) => K.uid(n);
  const sky = g("ts"), mtA = g("ta"), mtB = g("tb"), water = g("tw"), shellG = g("tg"), clip = g("tc"), skin = g("tk"), rockT = g("tr"), rockS = g("tq"), shine = g("th"), deep = g("td");
  const rnd = (i) => { const a = Math.sin(i * 61.7 + 3.3) * 43758.5453; return a - Math.floor(a); };
  const f = (n) => String(+n.toFixed(1));

  // rounded-top rocky pillars (the same markup is mirrored in the water)
  const pillar = (x, w, top, base, fill, hi) => `<path d="M${x - w} ${base}V${top + w * 0.9}C${x - w} ${top + w * 0.2} ${x - w * 0.4} ${top} ${x} ${top}C${x + w * 0.4} ${top} ${x + w} ${top + w * 0.2} ${x + w} ${top + w * 0.9}V${base}Z" fill="${fill}"/><path d="M${x - w * 0.55} ${base}V${top + w * 0.8}M${x} ${base}V${top + 3}M${x + w * 0.5} ${base}V${top + w * 0.8}" stroke="${hi}" stroke-width=".9" opacity=".5" fill="none"/>`;
  const range = `
    ${pillar(14, 12, 28, 76, `url(#${mtA})`, "#e8f8ff")}
    ${pillar(72, 14, 36, 76, `url(#${mtA})`, "#e8f8ff")}
    ${pillar(46, 11, 22, 76, `url(#${mtB})`, "#d4f0fa")}
    ${pillar(90, 9, 44, 76, `url(#${mtB})`, "#d4f0fa")}
    <path d="M0 76V58C8 52 14 58 20 60C30 54 34 58 42 62C54 56 62 60 70 64C80 60 90 58 100 62V76Z" fill="#7fb6d6" opacity=".7"/>`;

  // the shell
  const hex = (cx, cy, w, h) => `${f(cx - w / 2)} ${f(cy)}L${f(cx - w / 4)} ${f(cy - h / 2)}L${f(cx + w / 4)} ${f(cy - h / 2)}L${f(cx + w / 2)} ${f(cy)}L${f(cx + w / 4)} ${f(cy + h / 2)}L${f(cx - w / 4)} ${f(cy + h / 2)}Z`;
  const fills = ["", "", ""]; let outline = "", rings = "";
  for (let k = -3; k <= 3; k++) {
    for (let j = -2; j <= 2; j++) {
      const w = 11.4 - Math.abs(k) * 0.6, cx = 41 + k * 8.1, cy = 52 + j * 9.4 + (k % 2 ? 4.7 : 0);
      if (cy < 33 || cy > 70) continue;
      const hue = rnd(k * 7 + j + 20);
      const col = hue < 0.33 ? "#b59a4a" : hue < 0.66 ? "#9a8a44" : "#c4a85a";
      const d = `M${hex(cx, cy, w, 9)}`;
      fills[hue < 0.33 ? 0 : hue < 0.66 ? 1 : 2] += d; outline += d;
      if (Math.abs(k) < 3) rings += `M${hex(cx, cy, w * 0.62, 5.2)}`;
    }
  }
  let margin = "";
  for (let i = 0; i < 11; i++) margin += `M${f(15 + i * 4.7)} 65.5L${f(15.6 + i * 4.7)} 70`;
  // scales on skin
  const scales = (x, y, n, dx, dy, w) => Array.from({ length: n }, (_, i) => `M${f(x + i * dx - w)} ${f(y + i * dy)}q${w} ${f(w * 0.9)} ${w * 2} 0`).join("");

  // ripples around the rock
  let ripples = "";
  [[56, 96, 18], [56, 96, 28], [56, 96, 40], [20, 112, 12], [20, 112, 20], [76, 124, 10], [76, 124, 18]].forEach(([x, y, r], i) => {
    ripples += `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${f(r * 0.24)}" fill="none" stroke="${i < 3 ? "#c8f2f2" : "#9ad8e2"}" stroke-width=".6" opacity="${i < 3 ? 0.5 : 0.4}"/>`;
  });

  return `
<defs>
  <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6efc4"/><stop offset=".5" stop-color="#d4eadc"/><stop offset="1" stop-color="#a8d8e6"/></linearGradient>
  <linearGradient id="${mtA}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#bfe6f6"/><stop offset="1" stop-color="#7fc0de"/></linearGradient>
  <linearGradient id="${mtB}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9fd4ec"/><stop offset="1" stop-color="#5f9ec8"/></linearGradient>
  <linearGradient id="${water}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd0dc"/><stop offset=".35" stop-color="#2f96b4"/><stop offset="1" stop-color="#0d4f6e"/></linearGradient>
  <radialGradient id="${shellG}" cx=".38" cy=".25" r=".85"><stop offset="0" stop-color="#e6cf78"/><stop offset=".55" stop-color="#a8923e"/><stop offset="1" stop-color="#5a4a20"/></radialGradient>
  <clipPath id="${clip}"><path d="M15 66C15 50 24 38 41 38C58 38 67 50 67 66Z"/></clipPath>
  <linearGradient id="${skin}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8a860"/><stop offset="1" stop-color="#6e6234"/></linearGradient>
  <linearGradient id="${rockT}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9ec4cc"/><stop offset="1" stop-color="#5e8ea0"/></linearGradient>
  <linearGradient id="${rockS}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a6a82"/><stop offset="1" stop-color="#143a52"/></linearGradient>
  <radialGradient id="${shine}" cx=".35" cy=".25" r=".5"><stop offset="0" stop-color="#fff8c8" stop-opacity=".7"/><stop offset="1" stop-color="#fff8c8" stop-opacity="0"/></radialGradient>
  <linearGradient id="${deep}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06304a" stop-opacity="0"/><stop offset="1" stop-color="#041c34" stop-opacity=".7"/></linearGradient>
</defs>
<rect width="100" height="170" fill="url(#${sky})"/>
<g fill="#fff" opacity=".7"><ellipse cx="30" cy="20" rx="16" ry="3"/><ellipse cx="74" cy="26" rx="12" ry="2.6"/></g>
${range}
<rect y="70" width="100" height="10" fill="#d4f0f0" opacity=".35"/>

<!-- water with mirrored pillars -->
<rect y="76" width="100" height="94" fill="url(#${water})"/>
<g opacity=".38" transform="translate(0 152) scale(1 -1)" clip-path="inset(0)">${range}</g>
<rect y="76" width="100" height="94" fill="url(#${water})" opacity=".55"/>
<path d="M0 76H100" stroke="#e8fbff" stroke-width=".8" opacity=".8"/>
${ripples}
<g stroke="#e8fbff" stroke-width=".5" opacity=".4" fill="none"><path d="M4 92q6-2 12 0M80 104q6-2 12 0M30 130q8-2 16 0M60 140q8-2 16 0"/></g>

<!-- the rock -->
<path d="M4 84C6 80 14 78 24 79H62C70 78 76 80 78 84C80 90 74 96 70 100C62 106 24 106 12 100C6 96 2 90 4 84Z" fill="url(#${rockS})"/>
<path d="M4 84C6 79 14 77 24 77.6H62C70 77 76 79 78 83C74 86 60 88 40 88C22 88 8 87 4 84Z" fill="url(#${rockT})"/>
<path d="M6 83C12 80 22 79.4 30 79.6M48 79.4C58 79 68 79.6 74 82" stroke="#e4fafc" stroke-width="1" fill="none" opacity=".8" stroke-linecap="round"/>
<path d="M18 92L26 100M44 90L40 104M64 92L58 102" stroke="#0b2a40" stroke-width="1.2" opacity=".5"/>
<path d="M6 92C20 96 50 96 76 92" stroke="#7fd0dc" stroke-width="1" fill="none" opacity=".5"/>
<ellipse cx="42" cy="108" rx="40" ry="3" fill="#06304a" opacity=".25"/>

<!-- turtle: hind leg, tail, shell, front leg, neck and head -->
<path d="M72 74C74 72 72 70 70 70L66 70" stroke="#7a6c3a" stroke-width="2.4" stroke-linecap="round" fill="none"/>
<path d="M55 64H67C69 68 69 74 67 78.6C66 80 56 80 54 78.6C52 74 52 68 55 64Z" fill="url(#${skin})"/>
<path d="${scales(55, 68, 4, 3.2, 2.8, 1.6)}" stroke="#3a3216" stroke-width=".5" fill="none" opacity=".7"/>
<path d="M55.4 78.6l-.6 1.6M58 79l-.2 1.8M60.6 79.2l.2 1.8M63.4 79l.6 1.8M66 78.4l1 1.4" stroke="#efe6c0" stroke-width="1.1" stroke-linecap="round"/>
<path d="M15 66C15 50 24 38 41 38C58 38 67 50 67 66Z" fill="url(#${shellG})"/>
<g clip-path="url(#${clip})"><path d="${fills[0]}" fill="#b59a4a"/><path d="${fills[1]}" fill="#9a8a44"/><path d="${fills[2]}" fill="#c4a85a"/><path d="${outline}" fill="none" stroke="#3a3416" stroke-width=".9" stroke-linejoin="round"/><path d="${rings}" fill="none" stroke="#e6d38a" stroke-width=".45" opacity=".55"/>
  <path d="M12 62C20 58 28 56 41 56C54 56 62 58 70 62V72H12Z" fill="#2a2410" opacity=".28"/>
  <ellipse cx="32" cy="44" rx="14" ry="8" fill="url(#${shine})"/>
</g>
<path d="M15 66C15 50 24 38 41 38C58 38 67 50 67 66" stroke="#fff3b0" stroke-width=".8" fill="none" opacity=".55"/>
<path d="M13.6 65.2C13.6 63.8 15 63 16.5 63.4H66.4C68 63 69.4 63.8 69.4 65.2V68C69.4 70 67.6 70.6 66 70.4H17C15.4 70.6 13.6 70 13.6 68Z" fill="#6a5a28"/>
<path d="M13.6 65.2C13.6 63.8 15 63 16.5 63.4H66.4C68 63 69.4 63.8 69.4 65.2" stroke="#d8c470" stroke-width=".7" fill="none" opacity=".8"/>
<path d="${margin}" stroke="#2a2410" stroke-width=".7" opacity=".8"/>
<path d="M14 69.6H69" stroke="#2a2410" stroke-width=".8" opacity=".5"/>
<!-- front leg -->
<path d="M22 66H35C36 70 36.4 75 35 79C34 81 24 81 22.4 79C20.6 75 20.6 70 22 66Z" fill="url(#${skin})"/>
<path d="${scales(22.6, 69, 4, 3, 2.6, 1.7)}" stroke="#3a3216" stroke-width=".5" fill="none" opacity=".7"/>
<path d="M22.6 79l-.8 1.6M25 79.6l-.4 1.8M27.6 79.8l0 1.8M30.2 79.6l.4 1.8M32.8 79.2l.8 1.7" stroke="#efe6c0" stroke-width="1.1" stroke-linecap="round"/>
<!-- neck and head -->
<path d="M20 59C14 56 8 57 5.4 60.6C3.8 63 4.4 66.4 7 68C10 70 16 70.2 21 69Z" fill="url(#${skin})"/>
<path d="M18 61C22 60 24 62 24 65L21 69C18 66 18 64 18 61Z" fill="#8a7c44" opacity=".8"/>
<path d="M17.4 62.4q2.6 1 5 0M17.6 65q2.6 1 5 0" stroke="#3a3216" stroke-width=".5" fill="none" opacity=".6"/>
<path d="M5.6 62.4C4.4 63.6 4.6 65.6 6.4 66.6C8.4 67.6 11 67.4 12.4 66.6" stroke="#2a2410" stroke-width=".6" fill="none"/>
<path d="M6 60.6C9 58.2 14 58 18 59.6" stroke="#f0e4a0" stroke-width=".8" fill="none" opacity=".8" stroke-linecap="round"/>
<circle cx="10.6" cy="61.8" r="1.5" fill="#1a140c"/><circle cx="10.2" cy="61.3" r=".5" fill="#fff"/>
<path d="M8.6 60.2C9.8 59.4 11.8 59.6 12.6 60.6" stroke="#4a3e1c" stroke-width=".5" fill="none"/>
<path d="M5.6 62.2l.7.2" stroke="#2a2410" stroke-width=".7" stroke-linecap="round"/>
<path d="M7.8 63.8q1.4 1 3 .6M13 63q1.4 1.4 3.6 1M12 59.6q1.2 1 2.8.8" stroke="#3a3216" stroke-width=".4" fill="none" opacity=".6"/>
<!-- glints -->
<g fill="#fff" opacity=".8"><circle cx="84" cy="84" r=".6"/><circle cx="12" cy="76" r=".5"/><circle cx="88" cy="116" r=".6"/></g>
<rect y="100" width="100" height="70" fill="url(#${deep})"/>
<path d="M0 138C10 132 20 136 26 148L0 160Z" fill="#0a3a54" opacity=".7"/><path d="M100 132C90 128 82 134 78 146L100 158Z" fill="#0a3a54" opacity=".7"/>
`;
};
