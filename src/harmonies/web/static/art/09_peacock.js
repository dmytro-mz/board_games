// Card 9: Peacock
// A peacock in full display on a garden terrace at dusk; a domed pavilion and a lotus pond behind and in front of him.

const cr = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
function spl(pts, n = 6) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const s = [];
  for (let i = 1; i < P.length - 2; i++) for (let j = 0; j < n; j++) s.push([0, 1, 2].map((k) => cr(P[i - 1][k], P[i][k], P[i + 1][k], P[i + 2][k], j / n)));
  s.push(pts[pts.length - 1].slice());
  return s;
}
const f1 = (q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
function ribbon(pts, n = 4) {
  n = Math.max(2, Math.round(n / 2));
  const s = spl(pts, n), L = [], R = [];
  s.forEach((p, i) => {
    const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, w = p[2] / 2;
    L.push([p[0] - (dy / d) * w, p[1] + (dx / d) * w]);
    R.push([p[0] + (dy / d) * w, p[1] - (dx / d) * w]);
  });
  const ring = L.concat(R.reverse());
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let d = `M${f1(mid(ring[ring.length - 1], ring[0]))}`;
  for (let i = 0; i < ring.length; i++) d += `Q${f1(ring[i])} ${f1(mid(ring[i], ring[(i + 1) % ring.length]))}`;
  return d + "Z";
}

export const art = (K) => {
  const u = K.uid;
  const sky = u("psk"), glow = u("pgl"), feat = u("pfe"), backing = u("pba"), bod = u("pbo"), ter = u("pte"), pond = u("ppo"), col = u("pco"), dome = u("pdo"), shade = u("psh"), neck = u("pne");

  let s = `<defs>
<linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="80" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3d8f9a"/><stop offset=".45" stop-color="#9a8fcc"/><stop offset=".85" stop-color="#ffa8b4"/><stop offset="1" stop-color="#ffd0b0"/></linearGradient>
<radialGradient id="${glow}" cx="40" cy="62" r="46" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff0c8" stop-opacity=".85"/><stop offset=".5" stop-color="#ffb8c0" stop-opacity=".35"/><stop offset="1" stop-color="#ffb8c0" stop-opacity="0"/></radialGradient>
<linearGradient id="${feat}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#1f5a46"/><stop offset=".35" stop-color="#3f8a48"/><stop offset=".72" stop-color="#8cae3a"/><stop offset="1" stop-color="#d4a834"/></linearGradient>
<radialGradient id="${backing}" cx="40" cy="76" r="40" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#173f3a"/><stop offset=".6" stop-color="#2a6a44"/><stop offset="1" stop-color="#6a9a3a"/></radialGradient>
<linearGradient id="${bod}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0f2f8e"/><stop offset=".35" stop-color="#2a74e0"/><stop offset=".6" stop-color="#2fb6d2"/><stop offset="1" stop-color="#0f3a96"/></linearGradient>
<linearGradient id="${neck}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1238a8"/><stop offset=".45" stop-color="#2d8ae8"/><stop offset=".7" stop-color="#3ccad0"/><stop offset="1" stop-color="#1448b0"/></linearGradient>
<linearGradient id="${ter}" x1="0" y1="94" x2="0" y2="116" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#d6b0cc"/><stop offset="1" stop-color="#6a5a9c"/></linearGradient>
<linearGradient id="${pond}" x1="0" y1="108" x2="0" y2="170" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4a5ac0"/><stop offset=".4" stop-color="#26308a"/><stop offset="1" stop-color="#0e1244"/></linearGradient>
<linearGradient id="${col}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a3f98"/><stop offset=".55" stop-color="#6a64b4"/><stop offset="1" stop-color="#f2a0b8"/></linearGradient>
<linearGradient id="${dome}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f89aaa"/><stop offset=".6" stop-color="#ffc4b8"/><stop offset="1" stop-color="#e0809c"/></linearGradient>
<linearGradient id="${shade}" x1="0" y1="100" x2="0" y2="170" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#0a0a30" stop-opacity="0"/><stop offset="1" stop-color="#0a0a30" stop-opacity=".55"/></linearGradient>
</defs>`;

  // ---- sky, pavilion, garden
  s += `<rect width="100" height="170" fill="url(#${sky})"/><circle cx="40" cy="62" r="46" fill="url(#${glow})"/>`;
  s += `<g fill="#fff" opacity=".75"><circle cx="9" cy="24" r=".6"/><circle cx="72" cy="22" r=".5"/><circle cx="18" cy="38" r=".4"/><circle cx="64" cy="34" r=".5"/><circle cx="50" cy="20" r=".4"/></g>`;
  s += `<g fill="#fff4f0" opacity=".45"><ellipse cx="14" cy="46" rx="14" ry="1.4"/><ellipse cx="68" cy="42" rx="12" ry="1.2"/></g>`;
  // far hills and trees
  s += `<path d="M0 74 C8 66 18 64 26 70 C34 64 44 66 50 72 C58 64 70 64 78 70 C86 66 94 68 100 72 V100 H0Z" fill="#5d5aa4" opacity=".8"/>`;
  s += `<path d="M0 80 C10 74 20 76 30 79 C46 73 60 76 72 79 C84 75 92 77 100 80 V100 H0Z" fill="#4a4a96"/>`;
  s += `<g fill="#2d3a82"><circle cx="8" cy="72" r="6"/><circle cx="14" cy="70" r="5"/><circle cx="74" cy="70" r="6"/><circle cx="68" cy="72" r="4.4"/></g>`;
  // pavilion: dome, columns, arches
  s += `<path d="M26 56 H54 V60 H26Z" fill="#5a4aa6"/>`;
  s += `<path d="M28 56 C28 38 34 26 40 24 C46 26 52 38 52 56Z" fill="url(#${dome})"/>`;
  s += `<path d="M40 24 C34 26 28 38 28 56 H31 C32 42 36 30 40 24Z" fill="#fff0e0" opacity=".45"/>`;
  s += `<path d="M40 24 V19.4 M38.4 21 H41.6" stroke="#ffd36a" stroke-width=".9" stroke-linecap="round"/><circle cx="40" cy="19" r="1.2" fill="#ffd36a"/>`;
  s += `<path d="M30 48 Q40 44 50 48" stroke="#c8607c" stroke-width=".6" fill="none" opacity=".6"/>`;
  [[4, 8], [70, 8]].forEach(([x, w]) => { s += `<rect x="${x}" y="46" width="${w}" height="40" fill="url(#${col})"/><rect x="${x - 1}" y="44" width="${w + 2}" height="3" fill="#7a6ac0"/>`; });
  s += `<path d="M12 50 C16 40 24 40 28 50 V86 H12Z" fill="#2e2c78" opacity=".55"/><path d="M52 50 C56 40 64 40 68 50 V86 H52Z" fill="#2e2c78" opacity=".55"/>`;
  s += `<rect x="25" y="52" width="3" height="34" fill="url(#${col})"/><rect x="52" y="52" width="3" height="34" fill="url(#${col})"/>`;

  // ---- terrace and pond
  s += `<path d="M0 94 H100 V118 H0Z" fill="url(#${ter})"/>`;
  s += `<path d="M0 94 H100" stroke="#ffeaf0" stroke-width=".9" opacity=".8"/>`;
  s += `<path d="M0 104 H100 M20 94 V104 M52 94 V104 M80 94 V104 M10 104 V118 M40 104 V118 M70 104 V118" stroke="#6a5a9c" stroke-width=".6" opacity=".5"/>`;
  s += `<path d="M0 118 C20 114 40 120 60 116 S90 114 100 118 V170 H0Z" fill="url(#${pond})"/>`;
  s += `<path d="M0 118 C20 114 40 120 60 116 S90 114 100 118" stroke="#d6c4f4" stroke-width=".7" fill="none" opacity=".6"/>`;
  s += `<path d="M10 130 h12 M36 126 h10 M60 134 h14 M26 142 h10 M70 124 h8" stroke="#a6b4ff" stroke-width=".5" opacity=".4"/>`;

  // ---- the fan of tail feathers
  const cx = 40, cy = 76, rxF = 35, ryF = 40;
  const blades = (n, a0, a1, scale, wd, off) => {
    let kk = 1, d = "", stems = "", e1 = "", e2 = "", e3 = "", e4 = "", e5 = "";
    for (let i = 0; i < n; i++) {
      const th = ((a0 + (a1 - a0) * (i / (n - 1))) * Math.PI) / 180;
      const wob = 1 + 0.04 * Math.sin(i * 2.3 + off);
      const tx = cx + rxF * scale * wob * Math.cos(th), ty = cy + ryF * scale * wob * Math.sin(th);
      const L = Math.hypot(tx - cx, ty - cy), dx = (tx - cx) / L, dy = (ty - cy) / L, nx = -dy, ny = dx;
      const bx = cx + dx * L * 0.14, by = cy + dy * L * 0.14, Lb = L * 0.86;
      const P = (t, w) => `${(bx + dx * Lb * t + nx * w).toFixed(1)} ${(by + dy * Lb * t + ny * w).toFixed(1)}`;
      d += `M${P(0, 0)}C${P(0.35, wd)} ${P(0.8, wd * 1.18)} ${P(1, 0)}C${P(0.8, -wd * 1.18)} ${P(0.35, -wd)} ${P(0, 0)}Z`;
      stems += `M${P(0, 0)}L${P(0.9, 0)}`;
      const ex = tx - dx * 3.5 * scale * 1.1, ey = ty - dy * 3.5 * scale * 1.1, ang = (Math.atan2(dy, dx) * 180) / Math.PI;
      const arc = (a, b) => `M${(ex - dx * (a - b)).toFixed(1)} ${(ey - dy * (a - b)).toFixed(1)}L${(ex + dx * (a - b)).toFixed(1)} ${(ey + dy * (a - b)).toFixed(1)}`;
      const k = scale > 0.8 ? 1 : 0.86;
      e1 += arc(3.9 * k, 2.9 * k); e2 += arc(3.2 * k, 2.3 * k); e3 += arc(2.4 * k, 1.7 * k); e4 += arc(1.5 * k, 1.0 * k);
      kk = k;
      e5 += `M${(ex - dx * 0.4 + nx * 0.5).toFixed(1)} ${(ey - dy * 0.4 + ny * 0.5).toFixed(1)}h.01`;
    }
    return { d, stems, e1, e2, e3, e4, e5 };
  };
  const outer = blades(21, -192, 12, 1, 3.7, 0.4);
  const inner = blades(19, -186, 6, 0.68, 3.3, 2.1);
  const ocelli = (r, k) => `<g stroke-linecap="round" fill="none"><path d="${r.e1}" stroke="#b8862a" stroke-width="${5.8 * k}"/><path d="${r.e2}" stroke="#1f9a8a" stroke-width="${4.6 * k}"/><path d="${r.e3}" stroke="#2a56c0" stroke-width="${3.4 * k}"/><path d="${r.e4}" stroke="#1a1c68" stroke-width="${2 * k}"/></g><path d="${r.e5}" stroke="#9ae8ff" stroke-width=".7" stroke-linecap="round" opacity=".9"/>`;
  // backing so the sky never shows between the feathers
  s += `<path d="M${cx - rxF * 0.97} ${cy + 6} C${cx - rxF * 1.04} ${cy - ryF * 0.85} ${cx - 10} ${cy - ryF * 1.02} ${cx} ${cy - ryF * 1.02} C${cx + 10} ${cy - ryF * 1.02} ${cx + rxF * 1.04} ${cy - ryF * 0.85} ${cx + rxF * 0.97} ${cy + 6}Z" fill="url(#${backing})"/>`;
  s += `<path d="${outer.d}" fill="url(#${feat})" stroke="#173f2e" stroke-width=".4" stroke-opacity=".6"/>`;
  s += `<path d="${outer.stems}" stroke="#f0d890" stroke-width=".35" opacity=".6" fill="none"/>`;
  s += ocelli(outer, 1);
  s += `<path d="${inner.d}" fill="url(#${feat})" stroke="#173f2e" stroke-width=".4" stroke-opacity=".6"/>`;
  s += `<path d="${inner.stems}" stroke="#f0d890" stroke-width=".35" opacity=".6" fill="none"/>`;
  s += ocelli(inner, 0.86);
  // glow behind the bird, shimmer
  s += ``;
  s += ``;

  // ---- legs
  s += `<path d="M37 92 L36 99 M43 92 L44 99" stroke="#b4a8b4" stroke-width="1.6" stroke-linecap="round"/><path d="M36 99 L31.6 102 M36 99 L36 103 M36 99 L40 102 M44 99 L40.6 102 M44 99 L44 103 M44 99 L48.4 102" stroke="#b4a8b4" stroke-width="1" stroke-linecap="round"/>`;
  // ---- body
  s += `<path d="M27 82 C27 70 33 65.6 40 65.6 C47 65.6 53 70 53 82 C53 92 48 96 40 96 C32 96 27 92 27 82Z" fill="url(#${bod})"/>`;
  // wings: bronze and cream barring
  s += `<path d="M26.4 80 C26 88 30 94 35 95 C33 88 30 82 30.4 74Z" fill="#c8923a"/><path d="M53.6 80 C54 88 50 94 45 95 C47 88 50 82 49.6 74Z" fill="#c8923a"/>`;
  s += `<path d="M27 82 l4 -1 M27.6 85 l4 -1 M28.8 88 l4 -.8 M53 82 l-4 -1 M52.4 85 l-4 -1 M51.2 88 l-4 -.8" stroke="#2a1a3a" stroke-width=".8" stroke-linecap="round" opacity=".8"/>`;
  let scal = "";
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5 - (r % 2); c++) scal += `M${(32.4 + c * 3.4 + (r % 2) * 1.7).toFixed(1)} ${(72 + r * 4.4).toFixed(1)}q1.7 2.2 3.4 0`;
  s += `<path d="${scal}" stroke="#8cf0f0" stroke-width=".45" fill="none" opacity=".55"/>`;
  s += `<path d="M31 74 C34 68 42 66 48 70" stroke="#aef4ff" stroke-width=".8" fill="none" opacity=".6" stroke-linecap="round"/>`;
  // ---- neck and head
  const nk = ribbon([[40.6, 74, 17], [39.8, 66, 11.4], [40.8, 59, 8], [43, 53, 6.2]], 5);
  s += `<path d="${nk}" fill="url(#${neck})"/>`;
  let ns = "";
  for (let i = 0; i < 4; i++) for (let c = 0; c < 3; c++) ns += `M${(37.8 + c * 2.4 + (i % 2) * 1.2).toFixed(1)} ${(60 + i * 3.4).toFixed(1)}q1.2 1.6 2.4 0`;
  s += `<path d="${ns}" stroke="#8cf0f0" stroke-width=".4" fill="none" opacity=".5"/>`;
  s += `<path d="M37.2 71 C36.8 63 38 57 40.6 52.6" stroke="#9ef0ff" stroke-width=".8" fill="none" opacity=".55" stroke-linecap="round"/>`;
  s += `<path d="M41.6 53 C41 46 45 42.2 48 45.6 C49.6 48.6 48 53.2 45 54Z" fill="#1a54c8"/><ellipse cx="44.8" cy="48.4" rx="3.6" ry="4" fill="#2a76e2"/><path d="M42 46.6 C43 44.6 45.4 44 47 45" stroke="#8cf0ff" stroke-width=".6" fill="none" opacity=".7"/>`;
  s += `<path d="M47.4 48.6 C49.6 49.4 50.6 50.8 51 52.4 C49.6 52 48.2 51.4 47.2 50.6Z" fill="#a8905a"/><path d="M47.4 49.6 L50.6 51.8" stroke="#6a5030" stroke-width=".4"/>`;
  s += `<path d="M43.6 47.4 C45.4 46.2 47.2 46.8 47.8 48.2 C46.4 47.6 45 47.8 43.8 48.6Z" fill="#fff"/><path d="M43.4 50.4 C45 51.4 46.4 51.2 47.2 50.4 C46 52 44.2 52 43.4 50.4Z" fill="#fff" opacity=".9"/>`;
  s += `<circle cx="45.2" cy="49.2" r=".85" fill="#14102a"/><circle cx="44.9" cy="48.9" r=".28" fill="#fff"/>`;
  // crest
  s += `<path d="M43.6 45.8 C42 42 41 40 40.4 37.6 M44.6 45.4 C44 41.6 44 39.6 44 36.8 M45.6 45.8 C46.4 42.6 47.4 40.6 48 38.4 M42.8 46.4 C40.6 44 38.8 42.4 37.4 41" stroke="#1a3a9a" stroke-width=".45" fill="none" stroke-linecap="round"/>`;
  s += `<g fill="#35c4c4"><ellipse cx="40.2" cy="37" rx="1" ry="1.3"/><ellipse cx="44" cy="36.2" rx="1" ry="1.3"/><ellipse cx="48.2" cy="37.8" rx="1" ry="1.3"/><ellipse cx="37" cy="40.6" rx="1" ry="1.2"/></g>`;
  // rim light from the pink glow
  s += `<path d="M26.6 80 C26.4 74 29 69 33 67.4" stroke="#ffd0d8" stroke-width=".8" fill="none" opacity=".7" stroke-linecap="round"/>`;

  // ---- foreground: lotus, leaves, reeds
  s += `<rect y="100" width="100" height="70" fill="url(#${shade})"/>`;
  const lotus = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse rx="9" ry="2.6" fill="#2f8a7a"/><ellipse rx="9" ry="2.6" fill="none" stroke="#7ad0b4" stroke-width=".5" opacity=".7"/><path d="M0 0 L9 -.6 M0 0 L-8 -1 M0 0 L3 2.4" stroke="#1c5a5a" stroke-width=".4" opacity=".6"/></g>`;
  const bloom = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0 C-5 -2 -6 -8 -1 -11 C0 -7 0 -3 0 0Z M0 0 C5 -2 6 -8 1 -11 C0 -7 0 -3 0 0Z M0 0 C-3 -3 -9 -5 -10 -9 C-5 -9 -2 -5 0 0Z M0 0 C3 -3 9 -5 10 -9 C5 -9 2 -5 0 0Z M0 0 C-1 -4 0 -9 0 -13 C1 -9 1 -4 0 0Z" fill="#ff9ac8"/><path d="M0 0 C-1 -4 0 -9 0 -13 C1 -9 1 -4 0 0Z" fill="#ffd6ea"/><circle cx="0" cy="-3" r="1.4" fill="#ffd45a"/></g>`;
  s += lotus(16, 130, 1.2) + lotus(66, 138, 1.3) + lotus(44, 150, 1.1) + bloom(16, 129, .9) + bloom(66, 137, 1);
  s += `<g stroke="#10206a" stroke-width="1" stroke-linecap="round" fill="none" opacity=".9"><path d="M4 150 C6 132 5 120 2 108 M8 154 C12 138 14 126 12 116 M92 150 C90 134 92 124 96 112 M86 154 C84 140 86 130 82 120"/></g>`;
  s += `<g fill="#1b2a7a"><path d="M2 108 q3 -5 4 -10 q1 6 -2 11Z"/><path d="M96 112 q-3 -6 -3 -11 q4 5 3 11Z"/></g>`;
  return s.replace(/\d+\.\d{3,}/g, (m) => (+m).toFixed(1)).replace(/(\d)\.0+(?!\d)/g, "$1").replace(/>\s+</g, "><");
};
