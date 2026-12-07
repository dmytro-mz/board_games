// Card 32: Lion (Nature's Spirit) - an iconic blue-maned lion in front of a golden sun, over rainbow hills.
const f = (n) => Math.round(n * 10) / 10;

// Mane tufts are one unit shape (pointing up, 1 long) placed with <use>, flipped now and then so the tips lean both ways.
const ring = (id, n, off, len, fill, o = 1) =>
  Array.from({ length: n }, (_, i) => {
    const a = off + (360 / n) * i;
    const L = len + (Math.sin(i * 2.3) * 0.5 + 0.5) * 3 + (Math.abs(((a + 540) % 360) - 180) < 55 ? 5 : 0);
    return `<use href="#${id}" transform="rotate(${f(a)}) scale(${i % 2 ? "" : "-"}${f(L)} ${f(L)})"/>`;
  }).join("");

export const art = (K) => {
  const T = K.uid("lt"), RY = K.uid("lx"), bg = K.uid("lb"), sun = K.uid("ls"), face = K.uid("lf"), mane = K.uid("lm"), man2 = K.uid("lq"), cheek = K.uid("lc");
  const bands = [
    ["#7c4db8", "#a46ad8"], ["#3b6fd6", "#6a9af0"], ["#1ea3a2", "#58d0c0"], ["#86c448", "#c4e060"],
    ["#f7cf3c", "#ffe880"], ["#f28c32", "#ffb458"], ["#e0447c", "#ff7aa4"], ["#4a3fb0", "#7a6ae0"],
  ];
  const edge = (i, y) => { const s = i % 2 ? -1 : 1, A = 9 + (i % 3) * 3; return `M-2 ${f(y + 3 * s)}C${22 + i * 3} ${f(y - A * s)} ${50 - i * 2} ${f(y + A * 0.9 * s)} 102 ${f(y - 6 * s)}`; };
  const hillBands = bands.map(([c, l], i) => {
    const y = 88 + i * 9;
    const e = edge(i, y);
    return `<path d="${e}L102 ${y - 8}C60 ${y + 4} 30 ${y - 14} -2 ${y - 6}Z" fill="#14104a" opacity=".16"/>`
      + `<path d="${e}V170H-2Z" fill="${c}"/>`
      + `<path d="${e}" fill="none" stroke="${l}" stroke-width="1.8" opacity=".85"/>`
      + `<path d="${edge(i, y + 5)}" fill="none" stroke="#fff" stroke-width=".5" opacity=".35" stroke-dasharray="3 2.4"/>`;
  }).join("");
  const bl = ["", "", ""];
  for (let i = 0; i < 26; i++) {
    const x = 2 + i * 3.9, h = 10 + ((i * 7) % 9), y = 150 + (i % 3) * 3, d = i % 2 ? 1 : -1;
    bl[i % 3] += `M${f(x)} ${y}Q${f(x + d * 2)} ${f(y - h * 0.6)} ${f(x + d * 3.5)} ${f(y - h)}Q${f(x + 1.5)} ${f(y - h * 0.5)} ${f(x + 2.4)} ${y}Z`;
  }
  const blades = `<path d="${bl[0]}" fill="#ff9a2e"/><path d="${bl[1]}" fill="#ffc34a"/><path d="${bl[2]}" fill="#e8641e"/>`;
  const rays = Array.from({ length: 18 }, (_, i) => `<use href="#${RY}" transform="translate(40 4) rotate(${i * 20} 0 48)"/>`).join("");
  const dust = Array.from({ length: 14 }, (_, i) => {
    const a = Math.sin(i * 12.9) * 4375.5, b = Math.sin(i * 4.1) * 2463.6;
    return `<circle cx="${f((a - Math.floor(a)) * 70 + 4)}" cy="${f((b - Math.floor(b)) * 70 + 20)}" r="${0.4 + (i % 3) * 0.3}" fill="#fff8d0" opacity=".7"/>`;
  }).join("");
  return `<defs>
<linearGradient id="${bg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6d04a"/><stop offset=".5" stop-color="#f2c23c"/><stop offset="1" stop-color="#e0a22e"/></linearGradient>
<radialGradient id="${sun}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff3b4"/><stop offset=".6" stop-color="#ffd650"/><stop offset=".86" stop-color="#ffb23a"/><stop offset="1" stop-color="#f08a2a"/></radialGradient>
<radialGradient id="${face}" cx=".5" cy=".38" r=".7"><stop offset="0" stop-color="#ffd35a"/><stop offset=".65" stop-color="#f6ad34"/><stop offset="1" stop-color="#d9791f"/></radialGradient>
<radialGradient id="${mane}" cx=".5" cy=".5" r=".5"><stop offset=".3" stop-color="#2a5ed0"/><stop offset="1" stop-color="#162a82"/></radialGradient>
<radialGradient id="${man2}" cx=".5" cy=".5" r=".5"><stop offset=".35" stop-color="#5ea6f4"/><stop offset="1" stop-color="#2a68dc"/></radialGradient>
<radialGradient id="${cheek}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff0c0"/><stop offset="1" stop-color="#f6c670"/></radialGradient>
<path id="${T}" d="M-.2 0L-.19 -.4C-.2 -.62 -.07 -.86 .05 -1C.16 -.86 .22 -.62 .19 -.4L.2 0Z"/>
<path id="${RY}" d="M-1.4 -2.6L0 -12L1.4 -2.6Z"/>
</defs>
<rect width="100" height="170" fill="url(#${bg})"/>
<path d="M0 30 C25 22 60 40 100 26 V0 H0Z" fill="#fff2a8" opacity=".35"/>
${dust}
<circle cx="40" cy="52" r="47" fill="#fff0a0" opacity=".28"/>
<circle cx="40" cy="52" r="43" fill="url(#${sun})"/>
<circle cx="40" cy="52" r="43" fill="none" stroke="#fff6c8" stroke-width=".8" opacity=".6"/>
<circle cx="40" cy="52" r="39" fill="none" stroke="#e8801e" stroke-width=".6" opacity=".5" stroke-dasharray="1.2 2.2"/>
<g opacity=".45" fill="#ffe36a">${rays}</g>
<g transform="translate(6 70)"><path d="M1 24 C2 14 0 8 1 0" stroke="#7a4a1e" stroke-width="1.2" fill="none"/><circle cx="1" cy="-2" r="3.6" fill="#ff9a2e"/><circle cx="0" cy="-3" r="1.4" fill="#ffd270"/></g>
<g transform="translate(14 74) scale(.7)"><path d="M1 24 C2 14 0 8 1 0" stroke="#7a4a1e" stroke-width="1.4" fill="none"/><circle cx="1" cy="-2" r="3.6" fill="#ff9a2e"/></g>
<g transform="translate(40 52) scale(1.05)">
<g fill="url(#${mane})">${ring(T, 22, 4, 32)}</g>
<g fill="#2f6fe0">${ring(T, 22, 15, 28)}</g>
<ellipse cx="0" cy="22" rx="14" ry="9" fill="#1e3ea8"/>
<g fill="url(#${man2})">${ring(T, 20, 8, 21)}</g>
<g transform="translate(-15 -15)"><circle r="6.2" fill="#d9791f"/><circle r="6.2" fill="none" stroke="#fff0a0" stroke-width=".7" opacity=".7"/><ellipse cx=".5" cy=".5" rx="3.5" ry="3.8" fill="#f09ab0"/><ellipse cx=".8" cy="1.4" rx="2" ry="2.4" fill="#b8506e"/></g>
<g transform="translate(15 -15)"><circle r="6.2" fill="#d9791f"/><circle r="6.2" fill="none" stroke="#fff0a0" stroke-width=".7" opacity=".7"/><ellipse cx="-.5" cy=".5" rx="3.5" ry="3.8" fill="#f09ab0"/><ellipse cx="-.8" cy="1.4" rx="2" ry="2.4" fill="#b8506e"/></g>
<path d="M-20 4 L-24 8 L-19 9 L-23 14 L-17 14 L-19 20 L-12 17 C-6 24 6 24 12 17 L19 20 L17 14 L23 14 L19 9 L24 8 L20 4 C21 -6 14 -19 0 -19 C-14 -19 -21 -6 -20 4Z" fill="url(#${face})"/>
<path d="M0 -19 C-12 -19 -20 -8 -19 3 C-15 -6 -8 -13 0 -14 C8 -13 15 -6 19 3 C20 -8 12 -19 0 -19Z" fill="#c8661a" opacity=".3"/>
<path d="M-2.4 -13 C-3 -8 -2.6 -3 -3.4 3 L3.4 3 C2.6 -3 3 -8 2.4 -13Z" fill="#ffe488" opacity=".7"/>
<g fill="#9a4a14" opacity=".7"><path d="M-3 -17 l1 4 l1.4 -3Z M3 -17 l-1 4 l-1.4 -3Z M0 -18 l1 5 l-2 0Z"/></g>
<path d="M-16 -3 C-12 -9 -8 -9 -4 -6" stroke="#8a3e12" stroke-width="1.5" fill="none" stroke-linecap="round"/>
<path d="M16 -3 C12 -9 8 -9 4 -6" stroke="#8a3e12" stroke-width="1.5" fill="none" stroke-linecap="round"/>
<g><path d="M-12.4 -2 Q-8 -7.4 -3.4 -3.2 Q-8 0.6 -12.4 -2Z" fill="#fff3d0"/><ellipse cx="-7.8" cy="-3.4" rx="2.6" ry="2.3" fill="#e58a14"/><ellipse cx="-7.8" cy="-3.4" rx="1.2" ry="1.6" fill="#2a1408"/><circle cx="-8.6" cy="-4.2" r=".6" fill="#fff"/><path d="M-12.6 -2 Q-8 -7.8 -3.2 -3.2" stroke="#4a1e0a" stroke-width="1" fill="none"/></g>
<g><path d="M12.4 -2 Q8 -7.4 3.4 -3.2 Q8 0.6 12.4 -2Z" fill="#fff3d0"/><ellipse cx="7.8" cy="-3.4" rx="2.6" ry="2.3" fill="#e58a14"/><ellipse cx="7.8" cy="-3.4" rx="1.2" ry="1.6" fill="#2a1408"/><circle cx="7" cy="-4.2" r=".6" fill="#fff"/><path d="M12.6 -2 Q8 -7.8 3.2 -3.2" stroke="#4a1e0a" stroke-width="1" fill="none"/></g>
<ellipse cx="-4.6" cy="9.6" rx="5.8" ry="5" fill="url(#${cheek})"/><ellipse cx="4.6" cy="9.6" rx="5.8" ry="5" fill="url(#${cheek})"/>
<path d="M-4.6 1.4 Q0 -.4 4.6 1.4 Q4 6.4 0 8.6 Q-4 6.4 -4.6 1.4Z" fill="#8a3a2a"/>
<path d="M-3 2.2 Q0 1 3 2.2" stroke="#e8a090" stroke-width=".8" fill="none" opacity=".8"/>
<path d="M0 8.6 V12.6 M0 12.6 C-2 15.6 -6 15.6 -8 13.2 M0 12.6 C2 15.6 6 15.6 8 13.2" stroke="#6a2a1a" stroke-width="1.1" fill="none" stroke-linecap="round"/>
<path d="M-4 15.4 Q0 19.6 4 15.4 Q0 17 -4 15.4Z" fill="#e8a070"/>
<ellipse cx="0" cy="17" rx="4.6" ry="2.6" fill="#fff0c8" opacity=".9"/>
<g fill="#7a3a1e" opacity=".6"><circle cx="-7.4" cy="8.4" r=".5"/><circle cx="-5.6" cy="9.8" r=".5"/><circle cx="-8.2" cy="10.6" r=".5"/><circle cx="7.4" cy="8.4" r=".5"/><circle cx="5.6" cy="9.8" r=".5"/><circle cx="8.2" cy="10.6" r=".5"/></g>
<g stroke="#fff" stroke-width=".35" opacity=".75" fill="none"><path d="M-9 10 Q-17 8 -24 10 M-9 11.4 Q-17 12 -23 15 M9 10 Q17 8 24 10 M9 11.4 Q17 12 23 15"/></g>
</g>
<path d="M0 76 C14 68 26 74 40 70 C58 74 84 66 100 74 V96 H0Z" fill="#5a2a9a" opacity=".0"/>
${hillBands}
<path d="M0 134 C30 124 60 140 100 128 V170 H0Z" fill="#23288c"/>
<path d="M0 148 C30 140 60 152 100 144 V170 H0Z" fill="#171c6a"/>
${blades}
<path d="M0 104 C20 96 44 112 100 100" fill="none" stroke="#fff" stroke-width=".7" opacity=".35"/>
`;
};
