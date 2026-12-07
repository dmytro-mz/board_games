// Card 30: Ladybug - a ladybug on a dandelion clock in a bright meadow.
const f = (n) => Math.round(n * 10) / 10;

export const art = (K) => {
  const bg = K.uid("lb"), back = K.uid("lk"), red = K.uid("lr"), h1 = K.uid("l1"), h2 = K.uid("l2"), h3 = K.uid("l3"), stem = K.uid("ls");
  const cx = 35, cy = 46;
  // the seed head: fine rays, each ending in a small feathery tuft
  let rays = "", tufts = "", seeds = "";
  const N = 58;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + Math.sin(i * 3.1) * 0.04;
    const R = 25 + Math.sin(i * 2.3) * 1.6 + Math.cos(i * 1.1) * 0.8;
    const r0 = 4.5, ex = cx + Math.cos(a) * R, ey = cy + Math.sin(a) * R;
    rays += `M${f(cx + Math.cos(a) * r0)} ${f(cy + Math.sin(a) * r0)}L${f(ex)} ${f(ey)}`;
    for (let k = 0; k < 6; k++) {
      const b = a + (k - 2.5) * 0.46, l = 3.4;
      tufts += `M${f(ex)} ${f(ey)}L${f(ex + Math.cos(b) * l)} ${f(ey + Math.sin(b) * l)}`;
    }
  }
  // a second, shorter layer of rays inside for depth
  let inner = "";
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + 0.05, R = 17 + Math.sin(i * 1.7) * 1.4;
    inner += `M${f(cx + Math.cos(a) * 4)} ${f(cy + Math.sin(a) * 4)}L${f(cx + Math.cos(a) * R)} ${f(cy + Math.sin(a) * R)}`;
    for (let k = 0; k < 4; k++) {
      const b = a + (k - 1.5) * 0.55;
      inner += `M${f(cx + Math.cos(a) * R)} ${f(cy + Math.sin(a) * R)}l${f(Math.cos(b) * 2.6)} ${f(Math.sin(b) * 2.6)}`;
    }
  }
  // a few seeds drifting away
  [[62, 18, 20], [70, 34, -30], [54, 12, 50], [12, 18, -10]].forEach(([x, y, a], i) => {
    seeds += `<g transform="translate(${x} ${y}) rotate(${a}) scale(${0.8 + (i % 2) * 0.3})"><path d="M0 0 V6" stroke="#fff" stroke-width=".45"/><path d="M0 0 l-3 -3 M0 0 l-1.6 -3.6 M0 0 l0 -3.8 M0 0 l1.6 -3.6 M0 0 l3 -3" stroke="#fff" stroke-width=".4" fill="none"/><ellipse cy="7" rx=".7" ry="1.4" fill="#8a6a3a"/></g>`;
  });
  const blades = Array.from({ length: 34 }, (_, i) => {
    const x = 1 + i * 3, h = 12 + ((i * 7) % 13), y = 170, lean = ((i * 5) % 9) - 4;
    const c = ["#2f7a34", "#3f9a3a", "#256a30", "#58b048"][i % 4];
    return `<path d="M${x} ${y} Q${x + lean * 0.4} ${y - h * 0.6} ${x + lean} ${y - h} Q${x + lean * 0.5 + 1.6} ${y - h * 0.5} ${x + 2.4} ${y}Z" fill="${c}"/>`;
  }).join("");
  const ladyBug = `<g transform="translate(60 67) rotate(-32) scale(1.08)">
<g stroke="#1c1010" stroke-width="1" stroke-linecap="round" fill="none"><path d="M-7 -3 L-11.4 -5.4 M-7.8 3 L-12.4 4 M-6.6 9 L-10.6 12.6 M7 -3 L11.4 -5.4 M7.8 3 L12.4 4 M6.6 9 L10.6 12.6"/></g>
<path d="M-2 -11 C-3.4 -15 -6 -16 -8 -16.4 M2 -11 C3.4 -15 6 -16 8 -16.4" fill="none" stroke="#1c1010" stroke-width=".7" stroke-linecap="round"/>
<ellipse cx="0" cy="-10.6" rx="3.4" ry="2.5" fill="#1c1010"/>
<path d="M-8.4 4.6 C-9.4 -5 -5 -9 0 -9 C5 -9 9.4 -5 8.4 4.6 C7.6 12 4 14.6 0 14.8 C-4 14.6 -7.6 12 -8.4 4.6Z" fill="url(#${red})" stroke="#5a0a0a" stroke-width=".7"/>
<path d="M0 -8.6 V14.6" stroke="#2a0808" stroke-width=".8"/>
<g fill="#1c1010"><circle cx="-4.4" cy="-1.4" r="1.9"/><circle cx="4.4" cy="-1.4" r="1.9"/><circle cx="-5" cy="5.6" r="2"/><circle cx="5" cy="5.6" r="2"/><circle cx="-2" cy="10.6" r="1.4"/><circle cx="2" cy="10.6" r="1.4"/><circle cx="0" cy="-5.6" r="1.1"/></g>
<path d="M-6.4 -7.6 C-4 -10.6 4 -10.6 6.4 -7.6 C5 -5.4 2.6 -5 0 -5.2 C-2.6 -5 -5 -5.4 -6.4 -7.6Z" fill="#1c1010"/>
<path d="M-5.6 -8.2 C-5 -9.4 -3.8 -9.8 -3 -9.4 C-3.4 -8.2 -4.4 -7.6 -5.6 -8.2Z M5.6 -8.2 C5 -9.4 3.8 -9.8 3 -9.4 C3.4 -8.2 4.4 -7.6 5.6 -8.2Z" fill="#fff6e0"/>
<path d="M-6.2 -0.6 C-6.6 -4.6 -4.6 -7 -2.6 -7.2" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".75"/>
<path d="M2.4 -7 C4.4 -6.8 5.6 -5.2 6 -3.4" fill="none" stroke="#fff" stroke-width=".6" stroke-linecap="round" opacity=".5"/>
</g>`;
  return `<defs>
<linearGradient id="${bg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cb8aa"/><stop offset=".5" stop-color="#b8dcb0"/><stop offset="1" stop-color="#e0ec9c"/></linearGradient>
<radialGradient id="${back}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#5a9a8a"/><stop offset=".7" stop-color="#6aa896"/><stop offset="1" stop-color="#6aa896" stop-opacity="0"/></radialGradient>
<radialGradient id="${red}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff7a52"/><stop offset=".45" stop-color="#e83a22"/><stop offset="1" stop-color="#9a1410"/></radialGradient>
<linearGradient id="${h1}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8e07a"/><stop offset="1" stop-color="#78bc4a"/></linearGradient>
<linearGradient id="${h2}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#78bc4a"/><stop offset="1" stop-color="#3e9040"/></linearGradient>
<linearGradient id="${h3}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f9a3a"/><stop offset="1" stop-color="#14401e"/></linearGradient>
<linearGradient id="${stem}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a8a3a"/><stop offset=".5" stop-color="#7acc5a"/><stop offset="1" stop-color="#2e7a34"/></linearGradient>
</defs>
<rect width="100" height="170" fill="url(#${bg})"/>
<ellipse cx="${cx}" cy="${cy}" rx="38" ry="36" fill="url(#${back})"/>
<g fill="#fff" opacity=".18"><ellipse cx="70" cy="86" rx="22" ry="9"/><ellipse cx="14" cy="76" rx="16" ry="7"/></g>
<path d="M0 86 C18 74 36 88 58 80 C74 74 90 82 100 78 V120 H0Z" fill="url(#${h1})"/>
<g stroke="#fff" stroke-width=".4" fill="none" opacity=".55"><path d="M0 40 q10 -8 14 4 T30 36 M60 12 q8 -6 12 2"/></g>
<path d="M${cx} ${cy + 4} C${cx - 3} 76 ${cx + 3} 96 ${cx - 2} 120 C${cx - 4} 140 ${cx - 2} 156 ${cx - 3} 170" stroke="url(#${stem})" stroke-width="3.4" fill="none" stroke-linecap="round"/>
<path d="M${cx - 0.6} 80 C${cx - 3} 96 ${cx - 0.6} 112 ${cx - 3} 128" stroke="#d8f4a8" stroke-width=".6" fill="none" opacity=".7"/>
<circle cx="${cx}" cy="${cy}" r="26" fill="#fff" opacity=".1"/>
<circle cx="${cx}" cy="${cy}" r="5.4" fill="#d8caa0"/><circle cx="${cx}" cy="${cy}" r="3.4" fill="#b8a478"/>
<path d="${inner}" stroke="#fff" stroke-width=".42" fill="none" opacity=".75" stroke-linecap="round"/>
<path d="${rays}" stroke="#fff" stroke-width=".5" fill="none" opacity=".95" stroke-linecap="round"/>
<path d="${tufts}" stroke="#fff" stroke-width=".38" fill="none" opacity=".95" stroke-linecap="round"/>
${seeds}
<path d="M0 96 C16 86 34 98 54 92 C74 86 88 94 100 90 V170 H0Z" fill="url(#${h2})"/>
<path d="M0 108 C22 100 44 112 70 104 C84 100 94 104 100 102 V170 H0Z" fill="url(#${h3})"/>
<path d="M22 126 l-9 -6 l4 -1 l-7 -8 l5 1 l-3 -8 l6 6 l2 -6 l3 8 l5 -4 l-2 8 l5 1 l-6 5 l4 5 l-7 -1 l-2 6Z" fill="#3f9a3a" opacity=".9"/>
<path d="M56 130 l8 -7 l-1 5 l8 -4 l-4 6 l6 0 l-7 5 l3 5 l-6 -2 l-3 5Z" fill="#58b048" opacity=".9"/>
<g transform="translate(14 101)"><circle r="3.2" fill="#f8d838"/><circle r="1.4" fill="#e8a820"/></g><g transform="translate(70 104) scale(.8)"><circle r="3.2" fill="#f8d838"/><circle r="1.4" fill="#e8a820"/></g>
<g fill="#fff" opacity=".9"><circle cx="46" cy="106" r="1.6"/><circle cx="8" cy="114" r="1.4"/><circle cx="76" cy="112" r="1.5"/></g>
${blades}
${ladyBug}
`;
};
