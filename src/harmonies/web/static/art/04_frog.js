// Card 4: Frog. A green frog kicking across a lily pond, seen from above: bulging eyes, webbed hind feet in mid-kick,
// four-fingered hands, among lily pads and lotus flowers.
export const art = (K) => {
  const id = (n) => K.uid(n);
  const pond = id("pd"), body = id("bd"), glow = id("gl"), shade = id("sh"), padg = id("pg"), pet = id("pt");

  const f1 = (n) => +n.toFixed(1);
  // lily pad: ellipse with a notch
  const pad = (cx, cy, rx, ry, rot, c1, c2) => {
    const t1 = 0.1 * Math.PI * 2, t2 = 0.9 * Math.PI * 2;
    const p = (t) => `${f1(rx * Math.cos(t))} ${f1(ry * Math.sin(t))}`;
    const veins = [0.3, 0.5, 0.7].map((t) => `M0 0L${p(t * Math.PI * 2)}`).join("");
    return `<g transform="translate(${cx} ${cy}) rotate(${rot})"><path d="M0 0L${p(t1)}A${rx} ${ry} 0 1 1 ${p(t2)}Z" fill="${c1}"/><path d="M0 0L${p(t1 + 0.25)}A${rx * 0.86} ${ry * 0.86} 0 1 1 ${p(t2 - 0.2)}Z" fill="${c2}" opacity=".55" transform="translate(-${f1(rx * 0.06)} -${f1(ry * 0.08)})"/><path d="${veins}" stroke="#1d5a2c" stroke-width=".5" opacity=".35" fill="none"/></g>`;
  };
  const lotus = (x, y, k, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})">${[-60, -30, 30, 60].map((a) => `<path d="M0 0C-3 -3 -3.4 -8 0 -11C3.4 -8 3 -3 0 0Z" fill="#f2a0c0" transform="rotate(${a + 180})"/>`).join("")}${[-48, -16, 16, 48].map((a) => `<path d="M0 0C-3.4 -3 -4 -9 0 -13C4 -9 3.4 -3 0 0Z" fill="url(#${pet})" transform="rotate(${a})"/>`).join("")}<path d="M0 0C-2.4 -3 -2.4 -7 0 -10C2.4 -7 2.4 -3 0 0Z" fill="#ffd8e6"/><circle r="1.8" fill="#f7d44a"/></g>`;
  const cattail = (x, y, h, lean) => `<path d="M${x} ${y}C${x + lean * 0.3} ${y - h * 0.5} ${x + lean * 0.8} ${y - h * 0.8} ${x + lean} ${y - h}" stroke="#2c6a38" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M${x + lean} ${y - h + 1}v-9" stroke="#6a3f22" stroke-width="3.2" stroke-linecap="round"/><path d="M${x + lean} ${y - h - 10}v-4" stroke="#6a3f22" stroke-width=".8"/>`;

  // ---- the frog, head up; the left half mirrors the right
  const tube = (pts, ws, c, extra = 0) => pts.slice(1).map((q, i) => `<path d="M${pts[i][0]} ${pts[i][1]}L${q[0]} ${q[1]}" stroke="${c}" stroke-width="${f1(ws[i] + extra)}" stroke-linecap="round" fill="none"/>`).join("");
  const hindPts = [[5.5, 5], [16, 10], [11, 26]], hindW = [6.6, 4.8];
  const tips = [[5.5, 40], [9.2, 43.5], [13, 44], [16.8, 42.4], [20, 38.4]];
  const ank = [11, 26];
  const web = (() => { let d = `M${ank[0]} ${ank[1]}L${tips[0].join(" ")}`; for (let i = 0; i < tips.length - 1; i++) { const m = [(tips[i][0] + tips[i + 1][0]) / 2, (tips[i][1] + tips[i + 1][1]) / 2]; d += `Q${f1(m[0] + (ank[0] - m[0]) * 0.2)} ${f1(m[1] + (ank[1] - m[1]) * 0.2)} ${tips[i + 1].join(" ")}`; } return d + "Z"; })();
  const handTips = [[12.6, -15], [15.4, -16], [18.2, -14.8], [20.4, -12]], wr = [15.5, -9.5];
  const leg = (s) => `<g transform="scale(${s} 1)">
${tube(hindPts, hindW, "#2c6a22", 1.4)}
<path d="${web}" fill="#b9e27a" stroke="#2c6a22" stroke-width=".7" stroke-linejoin="round"/>
<path d="${tips.map((t) => `M${ank[0]} ${ank[1]}L${t[0]} ${t[1]}`).join("")}" stroke="#4a9a2a" stroke-width="1.5" stroke-linecap="round" fill="none"/>
<g fill="#e4f6a0">${tips.map((t) => `<circle cx="${t[0]}" cy="${t[1]}" r="1.25"/>`).join("")}</g>
${tube(hindPts, hindW, "#76bf30")}
<path d="M9.4 6.6L7.6 10.6M12.6 8.2L11 12.4M15.6 9.6L14.4 14M12.4 14L8.6 14.6M12 18.6L8.6 19.4M11.4 23L8 23.6" stroke="#3a8226" stroke-width="1.1" stroke-linecap="round" opacity=".85"/>
<path d="M6.4 3.4L15.4 7.8L10.6 23.6" stroke="#cdf08a" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".7"/>
${tube([[7.5, -4.5], [15, -1], wr], [3.8, 3.2], "#2c6a22", 1.3)}
<path d="${handTips.map((t) => `M${wr[0]} ${wr[1]}L${t[0]} ${t[1]}`).join("")}" stroke="#2c6a22" stroke-width="2.4" stroke-linecap="round"/>
<path d="${handTips.map((t) => `M${wr[0]} ${wr[1]}L${t[0]} ${t[1]}`).join("")}" stroke="#7cc532" stroke-width="1.2" stroke-linecap="round"/>
${tube([[7.5, -4.5], [15, -1], wr], [3.8, 3.2], "#7fc934")}
<g fill="#d6f08a">${handTips.map((t) => `<circle cx="${t[0]}" cy="${t[1]}" r="1.2"/>`).join("")}</g>
<path d="M8.2 -4.2L14.6 -1.4" stroke="#cdf08a" stroke-width=".8" stroke-linecap="round" opacity=".7"/>
</g>`;
  const bodyD = "M0 -17.6C4 -17.6 8 -14.6 9 -10C9.6 -7 10.6 -4 10 0C9.4 4 8.6 7 8 10C7 12.6 3 13.6 0 13.6C-3 13.6 -7 12.6 -8 10C-8.6 7 -9.4 4 -10 0C-10.6 -4 -9.6 -7 -9 -10C-8 -14.6 -4 -17.6 0 -17.6Z";
  const spots = [[-4, -1, 2.4, 1.6, -20], [4.4, 0.4, 2.8, 1.8, 15], [-1, 5.4, 3, 1.7, 5], [5, 7, 1.8, 1.2, 30], [-5, 8, 2, 1.2, -25], [0, -5.4, 2.2, 1.3, 0], [-6.4, -5, 1.4, 1, -30], [6.4, -4.6, 1.4, 1, 30]].map(([x, y, rx, ry, r]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${x} ${y})"/>`).join("");
  const eye = (s) => `<g transform="translate(${s * 6.2} -10.4)"><circle r="3.9" fill="#4f9f2a"/><circle r="3.9" fill="none" stroke="#2c6a22" stroke-width=".7"/><circle r="2.8" fill="#e9b827"/><ellipse rx="2" ry="1.1" fill="#101a0c"/><circle cx="${s * -0.9}" cy="-1.1" r=".75" fill="#fff"/><path d="M-3.6 -1.4C-2 -3.8 2 -3.8 3.6 -1.4" stroke="#b8e870" stroke-width=".6" fill="none" opacity=".8"/></g>`;

  return (`<defs>
<linearGradient id="${pond}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f9a96"/><stop offset=".35" stop-color="#17697f"/><stop offset=".7" stop-color="#0e3f6a"/><stop offset="1" stop-color="#072445"/></linearGradient>
<radialGradient id="${body}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#b6e857"/><stop offset=".55" stop-color="#6fbb2c"/><stop offset="1" stop-color="#3c8a28"/></radialGradient>
<radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#9ff0e0" stop-opacity=".5"/><stop offset="1" stop-color="#9ff0e0" stop-opacity="0"/></radialGradient>
<linearGradient id="${shade}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#031a30" stop-opacity="0"/><stop offset="1" stop-color="#031a30" stop-opacity=".6"/></linearGradient>
<linearGradient id="${pet}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#f7b5cc"/><stop offset="1" stop-color="#fff0f5"/></linearGradient>
</defs>
<rect width="100" height="170" fill="url(#${pond})"/>
<ellipse cx="40" cy="62" rx="44" ry="40" fill="url(#${glow})"/>
<!-- light caustics -->
<g fill="none" stroke="#bff6ea" stroke-linecap="round" opacity=".28"><path d="M6 60q6 -3 12 0t12 0M52 76q6 -3 12 0t12 0M10 90q8 -3 16 0t16 0M44 100q6 -3 12 0t12 0" stroke-width=".9"/></g>
<!-- pads: crowd at the top and the left, a clear pool in the middle -->
${pad(12, 24, 12, 7, -8, "#7fc84a", "#b6e870")}
${pad(34, 20, 10, 6, 12, "#5fb04a", "#9ed86a")}
${pad(58, 26, 11, 6.4, -20, "#86cf4c", "#bde876")}
${pad(76, 34, 9, 5.6, 24, "#6bbd4a", "#a6dd6e")}
${pad(8, 46, 9, 5.4, 18, "#5aa84a", "#96d466")}
${pad(24, 38, 8, 4.8, -14, "#8fd24f", "#c4ec7e")}
${pad(70, 50, 7, 4.4, 8, "#7fc84a", "#b6e870")}
${pad(8, 88, 8, 5, -10, "#58a84a", "#92d066")}
${pad(70, 88, 9, 5.4, 16, "#66b84a", "#a0d86a")}
${pad(30, 108, 9, 5.4, -6, "#4a9a48", "#80c05e")}
${lotus(36, 24, 0.72, -6)}${lotus(62, 29, 0.62, 14)}
<g>${cattail(3, 84, 40, 5)}${cattail(9, 92, 34, -2)}${cattail(76, 100, 30, 3)}</g>
<!-- the frog -->
<g transform="translate(38 58) rotate(-10) scale(.98)">
<g opacity=".28" fill="#031a30" transform="translate(3 5)"><path d="${bodyD}"/><path d="M5.5 5L16 10L11 26L8 42L20 40L20 36L15 10Z"/></g>
${leg(1)}${leg(-1)}
<path d="${bodyD}" fill="#2c6a22" transform="scale(1.07 1.04)"/>
<path d="${bodyD}" fill="url(#${body})"/>
<path d="M-6.6 -6.4C-8.6 -1 -8 5 -6.4 11M6.6 -6.4C8.6 -1 8 5 6.4 11" stroke="#d6f59a" stroke-width="1" fill="none" opacity=".75" stroke-linecap="round"/>
<path d="M0 -16V10" stroke="#e0f6a0" stroke-width=".8" opacity=".55"/>
<g fill="#356f26" opacity=".55">${spots}</g>
<ellipse cx="-3.2" cy="-3.4" rx="3.6" ry="6.4" fill="#fff" opacity=".13" transform="rotate(14 -3 -3)"/>
<ellipse cx="-7.8" cy="-5.8" rx="1.8" ry="1.7" fill="#9bd84a" stroke="#4a9a2a" stroke-width=".5"/><ellipse cx="7.8" cy="-5.8" rx="1.8" ry="1.7" fill="#9bd84a" stroke="#4a9a2a" stroke-width=".5"/>
${eye(1)}${eye(-1)}
<g fill="#244d1c"><circle cx="-1.7" cy="-15" r=".55"/><circle cx="1.7" cy="-15" r=".55"/></g>
</g>
<!-- ripples -->
<g fill="none" stroke="#e8fff8" stroke-linecap="round"><path d="M16 50q-6 8 -4 18M64 54q5 8 3 16" stroke-width=".8" opacity=".35"/><path d="M12 86q4 -3 9 -2M52 90q5 -3 10 -1M20 98q8 -2 14 0" stroke-width=".9" opacity=".4"/></g>
<!-- dragonfly -->
<g transform="translate(70 46) rotate(20) scale(.8)"><path d="M-8 0H8" stroke="#2a6ac0" stroke-width="1.2" stroke-linecap="round"/><circle cx="-8.6" cy="0" r="1.3" fill="#e84a4a"/><g fill="#d8f4ff" opacity=".7" stroke="#9fd0e8" stroke-width=".3"><ellipse cx="-3" cy="-4" rx="6" ry="1.5" transform="rotate(-14 -3 -4)"/><ellipse cx="-3" cy="4" rx="6" ry="1.5" transform="rotate(14 -3 4)"/><ellipse cx="2" cy="-3.6" rx="5.6" ry="1.4" transform="rotate(-8 2 -3.6)"/><ellipse cx="2" cy="3.6" rx="5.6" ry="1.4" transform="rotate(8 2 3.6)"/></g></g>
<rect y="84" width="100" height="86" fill="url(#${shade})"/>
<!-- foreground pond weed -->
<g stroke-linecap="round" fill="none"><path d="M96 170C92 150 96 136 90 120M88 170C86 156 82 146 84 132" stroke="#17564a" stroke-width="3"/><path d="M4 170C8 154 4 140 10 126M14 170C14 158 20 150 18 138" stroke="#17564a" stroke-width="3"/></g>
`).replace(/<!--.*?-->|\n/g, "");
};
