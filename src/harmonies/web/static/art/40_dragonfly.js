// Card 40: Dragonfly. A large iridescent teal dragonfly with four veined wings hovers over a pond, reeds and lily pads, lush yellow-green foliage.
export const art = (K) => {
  const g = (n) => K.uid(n);
  const bg = g("ds"), water = g("dw"), wingG = g("dg"), thor = g("dt"), abd = g("da"), eye = g("de"), sunG = g("du"), leafG = g("dl"), deep = g("dd");
  const rnd = (i) => { const a = Math.sin(i * 57.31 + 8.2) * 43758.5453; return a - Math.floor(a); };
  const f = (n) => String(+n.toFixed(1));
  const PX = 44, PY = 54; // the thorax

  // a wing in local coordinates (root at 0,0 pointing along +x), then rotated
  const wing = (ang, len, wid, fore) => {
    const k = len / 30, w = wid;
    const top = fore ? [[6, -3.4], [20, -4.6], [30, -1.8]] : [[5, -3.2], [18, -4.6], [27, -3.2]];
    const outline = fore
      ? `M0 0C6 -3.2 20 -4.6 30 -1.6C31.4 0 30 1.8 26 2.6C18 4.2 8 3.4 0 0Z`
      : `M0 0C5 -3 18 -4.6 27 -3C30.4 -1 30 2.4 26 5.2C18 8.2 8 6.4 0 1Z`;
    let veins = "";
    const top0 = fore ? -3.6 : -3.6, bot0 = fore ? 3.2 : 6.2;
    for (let x = 3; x < 28; x += 2.3) {
      const t = x / 30, yTop = (fore ? -4.4 : -4.6) * Math.sin(Math.min(1, t * 1.15) * 1.7) * 0.95, yBot = (fore ? 2.8 : 6.4) * Math.sin(Math.min(1, t * 1.05) * 1.6) * (1 - t * 0.35);
      veins += `M${f(x)} ${f(yTop + 0.3)}L${f(x + 0.4)} ${f(yBot - 0.3)}`;
    }
    const longV = fore ? `M2 0C10 -1.2 20 -1.2 28 -.8M2 .6C10 1.2 18 1.2 25 1.6M2 -.4C8 -2.6 18 -3.2 27 -1.6` : `M2 .4C10 .4 20 -1 26 -1.6M2 1C10 2.6 18 3 25 3.4M2 -.4C8 -2.6 16 -3.4 25 -2.8M3 1.4C10 4.4 16 5.6 22 5.4`;
    return `<g transform="translate(${PX} ${PY}) rotate(${ang}) scale(${f(k)} ${f(w)})">
      <path d="${outline}" fill="url(#${wingG})" fill-opacity=".62"/>
      <path d="${veins}" stroke="#0e6a78" stroke-width=".22" opacity=".6" fill="none" vector-effect="non-scaling-stroke" style="stroke-width:.45px"/>
      <path d="${longV}" stroke="#0e6a78" stroke-width=".4" opacity=".75" fill="none" vector-effect="non-scaling-stroke" style="stroke-width:.6px"/>
      <path d="${fore ? "M0 0C6 -3.2 20 -4.6 30 -1.6" : "M0 0C5 -3 18 -4.6 27 -3"}" stroke="#0a4a58" stroke-width=".9" fill="none" vector-effect="non-scaling-stroke" style="stroke-width:1.1px"/>
      <path d="${fore ? "M24 -3.8L27.4 -2.6L27 -1.4L23.6 -2.4Z" : "M22 -3.9L25.6 -3.2L25.2 -1.8L21.6 -2.6Z"}" fill="#6a3a14"/>
      <path d="${fore ? "M4 -1.6C10 -3.4 18 -3.8 26 -2.4" : "M4 -1.6C10 -3.2 17 -3.8 24 -3.4"}" stroke="#fff" stroke-width=".5" fill="none" opacity=".8" vector-effect="non-scaling-stroke" style="stroke-width:.9px"/>
    </g>`;
  };

  // abdomen: segments along the axis (pointing up-left)
  const AX = Math.cos((-115 * Math.PI) / 180), AY = Math.sin((-115 * Math.PI) / 180);
  let abdomen = "";
  {
    const NX = -AY, NY = AX, L = [], R = [], seg = [];
    const hw = (t) => 2.5 - t * 0.9 - Math.sin(t * Math.PI) * 0.0 + (t < 0.12 ? 0.5 : 0) - (t > 0.5 && t < 0.9 ? 0.3 : 0) + (t > 0.9 ? 0.2 : 0);
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, d = 4 + t * 32, w = hw(t), cx = PX + AX * d, cy = PY + AY * d;
      L.push([cx + NX * w, cy + NY * w]); R.push([cx - NX * w, cy - NY * w]);
    }
    const pts = (A) => A.map((p) => `${f(p[0])} ${f(p[1])}`).join("L");
    abdomen += `<path d="M${pts(L)}L${pts(R.slice().reverse())}Z" fill="url(#${abd})"/>`;
    for (let i = 1; i < 11; i++) {
      const t = i / 11, d = 4 + t * 32, w = hw(t), cx = PX + AX * d, cy = PY + AY * d;
      seg.push(`M${f(cx + NX * w)} ${f(cy + NY * w)}L${f(cx - NX * w)} ${f(cy - NY * w)}`);
      abdomen += `<ellipse cx="${f(cx - AX * 1.6)}" cy="${f(cy - AY * 1.6)}" rx="${f(w * 0.55)}" ry="1" transform="rotate(-25 ${f(cx - AX * 1.6)} ${f(cy - AY * 1.6)})" fill="#e8f46a" opacity=".7"/>`;
    }
    abdomen += `<path d="${seg.join("")}" stroke="#06394a" stroke-width=".55" opacity=".75"/>`;
    abdomen += `<path d="M${pts(L.slice(2, 22).map((p) => [p[0] - NX * 0.9, p[1] - NY * 0.9]))}" stroke="#aaf2e0" stroke-width=".6" fill="none" opacity=".7" stroke-linecap="round"/>`;
  }
  const tipX = PX + AX * 36, tipY = PY + AY * 36;

  // background blades
  const blade = (x, y, ang, len, w, c, o = 1) => `<path transform="translate(${x} ${y}) rotate(${ang})" d="M0 0C${w} ${-len * 0.3} ${w * 0.8} ${-len * 0.75} 0 ${-len}C${-w * 0.8} ${-len * 0.75} ${-w} ${-len * 0.3} 0 0Z" fill="${c}" opacity="${o}"/>`;
  const bokeh = Array.from({ length: 16 }, (_, i) => `<circle cx="${f(rnd(i) * 96 + 2)}" cy="${f(rnd(i + 30) * 66 + 4)}" r="${f(1.2 + rnd(i + 11) * 2.6)}" fill="${i % 3 ? "#fffbb0" : "#d8f27a"}" opacity="${f(0.18 + rnd(i + 5) * 0.22)}"/>`).join("");
  let ripples = "";
  for (let i = 0; i < 7; i++) ripples += `<ellipse cx="${f(8 + rnd(i + 2) * 70)}" cy="${f(90 + rnd(i + 8) * 70)}" rx="${f(5 + rnd(i) * 9)}" ry="${f(1 + rnd(i + 4) * 1.4)}" fill="none" stroke="#8fd6d8" stroke-width=".5" opacity=".45"/>`;
  const pad = (x, y, r, c1, c2) => `<g transform="translate(${x} ${y})"><ellipse rx="${r}" ry="${r * 0.36}" fill="${c1}"/><ellipse cy="-.4" rx="${r * 0.85}" ry="${r * 0.28}" fill="${c2}"/><path d="M0 0L${r} -${r * 0.12}L${r} ${r * 0.1}Z" fill="#0e3a40" opacity=".8"/><path d="M-${r * 0.6} -${r * 0.1}Q0 -${r * 0.3} ${r * 0.5} -${r * 0.2}" stroke="#d6f27a" stroke-width=".5" fill="none" opacity=".7"/></g>`;
  const reed = (x, y, h, lean, c = "#5a7a2a", head = true) => `<path d="M${x} ${y}Q${x + lean * 0.4} ${y - h * 0.6} ${x + lean} ${y - h}" stroke="${c}" stroke-width="1.1" fill="none" stroke-linecap="round"/>${head ? `<path d="M${f(x + lean * 0.96)} ${y - h + 0.5}l${lean * 0.1} ${-7}" stroke="#6a3a1c" stroke-width="2.2" stroke-linecap="round"/>` : ""}`;

  return `
<defs>
  <linearGradient id="${bg}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f06a"/><stop offset=".45" stop-color="#b5d63a"/><stop offset="1" stop-color="#3f8a2a"/></linearGradient>
  <linearGradient id="${water}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f7f96"/><stop offset=".4" stop-color="#14527a"/><stop offset="1" stop-color="#0a2447"/></linearGradient>
  <linearGradient id="${wingG}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7fe6d0"/><stop offset=".6" stop-color="#d6fbf0"/><stop offset="1" stop-color="#a8d8f4"/></linearGradient>
  <linearGradient id="${thor}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#37d0a8"/><stop offset=".5" stop-color="#14869a"/><stop offset="1" stop-color="#0a4668"/></linearGradient>
  <radialGradient id="${eye}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#8ef0e6"/><stop offset=".5" stop-color="#1a9ab4"/><stop offset="1" stop-color="#0a4670"/></radialGradient>
  <radialGradient id="${sunG}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbb8" stop-opacity=".9"/><stop offset="1" stop-color="#fffbb8" stop-opacity="0"/></radialGradient>
  <linearGradient id="${leafG}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#4a9a2a"/><stop offset="1" stop-color="#d4ea50"/></linearGradient>
  <linearGradient id="${deep}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a2447" stop-opacity="0"/><stop offset="1" stop-color="#06142e" stop-opacity=".8"/></linearGradient>
  <linearGradient id="${abd}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22c2a8"/><stop offset=".6" stop-color="#0f8aa0"/><stop offset="1" stop-color="#0a5a7e"/></linearGradient>
</defs>
<rect width="100" height="170" fill="url(#${bg})"/>
<circle cx="30" cy="14" r="42" fill="url(#${sunG})"/>
<!-- lush foliage: big blades from the top -->
${blade(-6, 62, 20, 74, 12, "#9cc92e", 0.8)}${blade(10, 54, 6, 66, 10, "#cfe448", 0.75)}${blade(34, 50, -8, 60, 11, "#7fb82a", 0.7)}
${blade(70, 54, -16, 64, 12, "#5f9e2a", 0.85)}${blade(88, 60, -28, 70, 12, "#3f8a2e")}${blade(52, 44, 12, 50, 9, "#e4ee62", 0.7)}
<g stroke="#f4fb8a" stroke-width=".7" opacity=".55" fill="none"><path d="M-6 62L4 -10M10 54L14 -10M34 50L28 -8M70 54L62 -8M88 60L62 -6"/></g>
<path d="M60 0C70 10 84 14 100 12V30C88 26 76 22 66 14Z" fill="#2e7a2a"/><path d="M0 0H30C24 8 12 14 0 12Z" fill="#c8de3c" opacity=".8"/>
<path d="M0 30C14 36 22 46 24 62L0 54Z" fill="#6fa82a" opacity=".6"/>
${bokeh}

<!-- pond -->
<path d="M0 82C14 78 30 80 46 82C64 78 84 80 100 82V170H0Z" fill="url(#${water})"/>
<path d="M0 82C14 78 30 80 46 82C64 78 84 80 100 82" stroke="#bfeee0" stroke-width=".8" fill="none" opacity=".7"/>
<path d="M2 86C14 84 22 90 30 100C20 96 10 94 2 96Z" fill="#c8de3c" opacity=".35"/>
<path d="M62 86C74 84 90 86 98 92C86 94 70 94 62 90Z" fill="#c8de3c" opacity=".3"/>
${ripples}
<!-- mirrored dragonfly colour in the water -->
<ellipse cx="44" cy="108" rx="26" ry="5" fill="#2ac0b0" opacity=".16"/>
${pad(20, 100, 11, "#3f9a3a", "#6cc040")}${pad(62, 94, 9, "#357f3a", "#5fb040")}${pad(36, 120, 12, "#2f7a38", "#58a83e")}${pad(74, 126, 10, "#2a6a38", "#4a9a3a")}
<g><g fill="#ffd9e8"><circle cx="24" cy="97" r="1.4"/><circle cx="26" cy="98.4" r="1.4"/><circle cx="22.4" cy="98.6" r="1.4"/></g><circle cx="24" cy="98" r=".8" fill="#f6d04a"/></g>
${reed(8, 100, 50, -3)}${reed(13, 102, 40, 2)}${reed(86, 98, 54, 3)}${reed(91, 102, 42, -2)}${reed(80, 100, 34, 2, "#4f6e28", false)}
<path d="M4 100C20 92 40 90 60 96" stroke="#4a2a18" stroke-width="3" stroke-linecap="round" fill="none" opacity=".0"/>
<rect y="100" width="100" height="70" fill="url(#${deep})"/>

<!-- the dragonfly: far wings, body, near wings -->
${wing(-45, 30, 1.1, false)}
${wing(175, 29, 1.1, false)}
<!-- body -->
${abdomen}
<path d="M${f(tipX)} ${f(tipY)}l${f(AX * 3 + 0.6)} ${f(AY * 3)}M${f(tipX)} ${f(tipY)}l${f(AX * 3 - 0.8)} ${f(AY * 3 + 0.2)}" stroke="#0a4a58" stroke-width=".7" stroke-linecap="round"/>
<path d="M${f(PX + AX * 7)} ${f(PY + AY * 7)}L${f(PX + AX * 35)} ${f(PY + AY * 35)}" stroke="#fff" stroke-width=".5" opacity=".5" stroke-linecap="round" transform="translate(-.6 .2)"/>
<ellipse cx="${PX}" cy="${PY}" rx="5.2" ry="7.2" transform="rotate(-25 ${PX} ${PY})" fill="url(#${thor})"/>
<path d="M${PX - 2.6} ${PY - 3}C${PX - 1} ${PY - 5} ${PX + 1} ${PY - 5.6} ${PX + 2.8} ${PY - 4.6}M${PX - 3.2} ${PY}C${PX - 1} ${PY - 1.8} ${PX + 1.4} ${PY - 2.4} ${PX + 3.6} ${PY - 1.6}M${PX - 2.8} ${PY + 3}C${PX - 1} ${PY + 1.4} ${PX + 1} ${PY + 0.8} ${PX + 3} ${PY + 1.4}" stroke="#e8f46a" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".85"/>
<ellipse cx="${PX - 1.6}" cy="${PY - 2.6}" rx="1.4" ry="2.6" transform="rotate(-25 ${PX} ${PY})" fill="#fff" opacity=".35"/>
<!-- legs tucked under -->
<g stroke="#0a3a48" stroke-width=".7" stroke-linecap="round" fill="none"><path d="M${PX + 2} ${PY + 4}l3.4 2.6l1.6 -2.2M${PX + 3.6} ${PY + 2}l4 1.8l1.2 -2.4M${PX + 1} ${PY + 5.4}l2.4 3.4l1.8 -1.4"/></g>
<!-- head -->
<ellipse cx="${PX + 5.4}" cy="${PY + 8.8}" rx="2.7" ry="2.3" transform="rotate(30 ${PX + 5.4} ${PY + 8.8})" fill="#0f5a78"/>
<circle cx="${PX + 3.4}" cy="${PY + 9.4}" r="3.1" fill="url(#${eye})"/><circle cx="${PX + 7.6}" cy="${PY + 7.6}" r="3.1" fill="url(#${eye})"/>
<circle cx="${PX + 2.6}" cy="${PY + 8.6}" r=".9" fill="#fff" opacity=".8"/><circle cx="${PX + 6.8}" cy="${PY + 6.8}" r=".9" fill="#fff" opacity=".8"/>
<path d="M${PX + 2} ${PY + 7.4}C${PX + 3.4} ${PY + 6.4} ${PX + 5} ${PY + 5.4} ${PX + 6.4} ${PY + 4.8}" stroke="#0a3a48" stroke-width=".5" fill="none" opacity=".0"/>
<path d="M${PX + 3.4} ${PY + 6.4}l-.4 -1.8M${PX + 7} ${PY + 4.8}l.6 -1.6" stroke="#0a3a48" stroke-width=".4"/>
<!-- near wings -->
${wing(0, 31, 1.15, true)}
${wing(130, 30, 1.15, true)}
<!-- sparkle -->
<g fill="#fff" opacity=".9"><circle cx="72" cy="50" r=".6"/><circle cx="20" cy="70" r=".5"/><circle cx="64" cy="70" r=".5"/><path d="M34 40l.5 1.4 1.4.5-1.4.5-.5 1.4-.5-1.4-1.4-.5 1.4-.5z"/></g>
`;
};
