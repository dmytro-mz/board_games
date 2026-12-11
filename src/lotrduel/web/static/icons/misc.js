// Pieces and effects (32 x 32): coin, ring, unit, fort, move, cross, turn, tile, mask_x, volcano, frodo, nazgul, ...
// and the Unit standee `stand` (32 x 40). Gradients are the `ms-` ones in DEFS.

// A coin's rough, hand-struck edge: a circle with small irregular bumps.
const ROUGH = (() => {
  const jit = [0.5, -0.2, 0.3, -0.5, 0.6, 0, -0.4, 0.4, -0.1, 0.5, -0.5, 0.2];
  let d = "";
  for (let i = 0; i < 36; i++) {
    const r = 14.6 + (i % 2 ? -0.55 : 0.25) + jit[i % jit.length] * 0.45;
    const a = (Math.PI * i) / 18;
    d += `${i ? "L" : "M"}${(16 + r * Math.cos(a)).toFixed(1)} ${(16 + r * Math.sin(a)).toFixed(1)}`;
  }
  return `${d}Z`;
})();
const COIN =
  `<path d="${ROUGH}" fill="url(#ms-rim)" stroke="#3a2006" stroke-width="1.3" stroke-linejoin="round"/>` +
  `<circle cx="16" cy="16" r="10.6" fill="url(#ms-face)"/>` +
  `<path d="M8.5 23.5A10.6 10.6 0 0 1 23.5 8.5" fill="none" stroke="#8a5410" stroke-width="1.3" opacity=".8"/>` +
  `<path d="M23.5 8.5A10.6 10.6 0 0 1 8.5 23.5" fill="none" stroke="#fff6c4" stroke-width="1" opacity=".75"/>` +
  `<path d="M6.2 10.6c1.6-3.4 4.4-5.4 7.6-6" fill="none" stroke="#fffbe2" stroke-width="1.2" stroke-linecap="round" opacity=".85"/>` +
  `<ellipse cx="13" cy="11.4" rx="5" ry="2.6" transform="rotate(-30 13 11.4)" fill="#fff" opacity=".22"/>`;
// A brushed red X with a dark edge.
const redX = (a, b, w = 1) =>
  `<path d="M${a} ${a}Q16 15 ${b} ${b}M${b} ${a}Q16.6 16.4 ${a} ${b}" fill="none" stroke="#2a0604" stroke-width="${(5 * w).toFixed(1)}" stroke-linecap="round"/>` +
  `<path d="M${a} ${a}Q16 15 ${b} ${b}M${b} ${a}Q16.6 16.4 ${a} ${b}" fill="none" stroke="url(#ms-red)" stroke-width="${(3 * w).toFixed(1)}" stroke-linecap="round"/>` +
  `<path d="M${a + 0.6} ${a - 0.2}Q15.6 14 ${b - 2} ${b - 2.6}" fill="none" stroke="#ffb4a4" stroke-width="${(0.7 * w).toFixed(1)}" stroke-linecap="round" opacity=".7"/>`;
// The Unit's standee in the card headers: a raised hand, index finger up (the number goes over the palm).
const HAND = "M5.4 38.4V20.2c0-3.4 1.8-6 4.6-6.6 1.6-.4 3 .2 3.8 1.2.8-.6 1.8-.8 2.8-.6l3-12.4c.3-.9 1.3-.9 1.6 0 1.6 4.4 3.2 9.6 3.8 14 1 .8 1.6 2 1.6 3.4v19.2z";
const handBody = (fill, shade = true) =>
  `<path d="${HAND}" fill="#1a1410" stroke="#1a1410" stroke-width="2.6" stroke-linejoin="round"/><path d="${HAND}" fill="${fill}"/>` +
  (shade
    ? `<path d="M17.4 13.4l2.8-11.2M6.8 37V20.4c0-2.4 1.2-4.6 3.2-5.2" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>` +
      `<path d="M13.8 14.8c.6.6 1 1.6 1 2.6M16.6 14.2c1.4 1 2 2.6 2 4.2M22 9.6l-1.6 4.2" fill="none" stroke="#7b8796" stroke-width=".9" stroke-linecap="round"/>` +
      `<path d="M25.3 20v17.2" fill="none" stroke="#6c7889" stroke-width="1.6" stroke-linecap="round" opacity=".55"/><path d="M8.6 30.6l2.4-1.4 1.2.8M19.6 33.4l2-1.6" fill="none" stroke="#97a2b2" stroke-width=".6" stroke-linecap="round"/>`
    : "");
// The tower slab of a Fortress (tintable through currentColor); x 6..26.
const TOWER = "M5.4 10.6V3.4h3.8v2.4h2.2V3.4h3.4v2.4h2.4V3.4h3.4v2.4h2.2V3.4h3.8v7.2l-1.6 1.4v17.2H7V12z";
// "Another turn": a steel arrow running clockwise round a circle, its head on the tangent.
const TURN = (() => {
  const cx = 15.4, cy = 16.8, r = 8.8, f = (v) => v.toFixed(2);
  const pt = (deg, rr = r) => [cx + rr * Math.cos((deg * Math.PI) / 180), cy + rr * Math.sin((deg * Math.PI) / 180)];
  const [sx, sy] = pt(-10), [ex, ey] = pt(268);
  const arc = `M${f(sx)} ${f(sy)}A${r} ${r} 0 1 1 ${f(ex)} ${f(ey)}`;
  const t = (268 * Math.PI) / 180, dx = -Math.sin(t), dy = Math.cos(t), nx = Math.cos(t), ny = Math.sin(t);
  const tip = [ex + dx * 7.2, ey + dy * 7.2], b1 = [ex + nx * 5.4 - dx * 0.8, ey + ny * 5.4 - dy * 0.8], b2 = [ex - nx * 5.4 - dx * 0.8, ey - ny * 5.4 - dy * 0.8];
  const head = `M${f(tip[0])} ${f(tip[1])}L${f(b1[0])} ${f(b1[1])}L${f(ex + dx * 1.2)} ${f(ey + dy * 1.2)}L${f(b2[0])} ${f(b2[1])}Z`;
  return (
    `<path d="${arc}" fill="none" stroke="#151a22" stroke-width="5.8"/><path d="${head}" fill="url(#ms-steel)" stroke="#151a22" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="${arc}" fill="none" stroke="url(#ms-steel)" stroke-width="3.4"/>` +
    `<path d="M8.4 12.6a8.6 8.6 0 0 1 5.2-4.4" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".85"/>`
  );
})();

export const MISC = {
  coin: COIN,
  ring:
    `<g transform="rotate(16 16 16)"><path d="M16 2.6a9.4 13.4 0 1 0 .01 0zM17.3 6.8a5.4 9.6 0 1 1-.01 0z" fill="url(#ms-ring)" fill-rule="evenodd" stroke="#3d1c04" stroke-width="1.2"/>` +
    `<path d="M17.3 6.8a5.4 9.6 0 1 1-.01 0z" fill="#1a0c02" fill-opacity=".45"/><path d="M17.3 6.8a5.4 9.6 0 0 1 0 19.2 3.2 9.6 0 0 0 0-19.2z" fill="url(#ms-band)"/>` +
    `<path d="M9.4 8.4c-2.4 4.4-2.4 11.6.2 16" fill="none" stroke="#fffbe0" stroke-width="1.7" stroke-linecap="round"/><path d="M20.4 8.6c1.2 1.6 1.8 3.8 1.9 6" fill="none" stroke="#fff4b8" stroke-width=".9" stroke-linecap="round"/>` +
    `<path d="M13.2 27.4c2.4 1.2 5.2.6 7-1.4" fill="none" stroke="#8a420a" stroke-width="1" stroke-linecap="round" opacity=".7"/><circle cx="12" cy="5.6" r="1.1" fill="#fff"/></g>`,
  unit:
    `<g transform="translate(5.6 .3) scale(.83)" stroke-linejoin="round"><path d="M17.6 5h2.6v30.5h-2.6zM18.9.3c1.5 2.2 2 3.9 1.6 5.9h-3.2c-.4-2-.1-3.7 1.6-5.9z" fill="currentColor" stroke="#16100b" stroke-width="1.5"/>` +
    `<path d="M2 34.3V25c0-6 2.4-9 5-10.2-1.2-1.1-1.8-2.4-1.8-4 0-2.5 2-4.2 4.8-4.2s4.8 1.7 4.8 4.2c0 1.6-.6 2.9-1.8 4 2.6 1.2 5 4.2 5 10.2v9.3q0 1.2-1.2 1.2H3.2Q2 35.5 2 34.3z" fill="currentColor" stroke="#16100b" stroke-width="1.6"/>` +
    `<path d="M2 34.3V25c0-6 2.4-9 5-10.2-1.2-1.1-1.8-2.4-1.8-4 0-2.5 2-4.2 4.8-4.2s4.8 1.7 4.8 4.2c0 1.6-.6 2.9-1.8 4 2.6 1.2 5 4.2 5 10.2v9.3q0 1.2-1.2 1.2H3.2Q2 35.5 2 34.3z" fill="url(#ms-tint)"/>` +
    `<path d="M4.2 20.6h11.6v6.8c0 4-3.2 6.2-5.8 7.2-2.6-1-5.8-3.2-5.8-7.2z" fill="#1c1a24" fill-opacity=".72" stroke="#16100b" stroke-width=".8"/>` +
    `<path d="M5.4 21.8h9.2v5.6c0 3-2.4 4.8-4.6 5.8-2.2-1-4.6-2.8-4.6-5.8z" fill="none" stroke="url(#ms-gold)" stroke-width=".9"/>` +
    `<path d="M10 23.4l1.1 2.8 2.9 1.1-2.9 1.1-1.1 2.8-1.1-2.8-2.9-1.1 2.9-1.1z" fill="url(#ms-gold)"/>` +
    `<path d="M3.6 31.6V25c0-4.4 1.6-7.4 4.2-8.8M7.4 9.4c.6-1.2 1.6-1.6 2.6-1.6" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".55"/></g>`,
  fort:
    `<path d="${TOWER}" fill="currentColor" stroke="#16100b" stroke-width="1.6" stroke-linejoin="round"/><path d="${TOWER}" fill="url(#ms-tint)"/>` +
    `<path d="M7.2 12.2h17.6M8.4 16.6h15.2M8.4 21h15.2M8.4 25.4h4.2M19.4 25.4h4.2M12 12.2v4.4M20 12.2v4.4M16 16.6V21M11 21v4.4M21 21v4.4" stroke="#000" stroke-opacity=".28" stroke-width=".6"/>` +
    `<path d="M5.4 10.6h21.2" stroke="#16100b" stroke-width=".9"/>` +
    `<path d="M12.6 29.2v-4.4a3.4 3.4 0 0 1 6.8 0v4.4z" fill="#1a120c" stroke="#16100b" stroke-width=".8"/><path d="M15.2 13.4h1.6v5h-1.6z" fill="#1a120c"/>` +
    `<path d="M6.6 9.6V4.6M9.2 7.2V6.4M6.6 4.6h1.6" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".6"/>`,
  move:
    `<path d="M30.8 16 18.6 6.4l2.4 7.2h-8.4L7.8 9.4H3.4L7.6 16l-4.2 6.6h4.4l4.8-4.2h8.4l-2.4 7.2z" fill="url(#ms-steel)" stroke="#151a22" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<path d="M30.8 16 18.6 6.4l2.4 7.2zM12.6 13.6 7.8 9.4H3.4L7.6 16z" fill="#fff" opacity=".5"/><path d="M30.8 16l-9.8 2.4-2.4 7.2zM7.6 16l4.8 2.4-4.6 4.2H3.4z" fill="#1d2633" opacity=".3"/>` +
    `<path d="M7.6 16h23.2" stroke="#fff" stroke-width=".9" opacity=".85"/>`,
  chev: `<path d="M22.8 5.6 8.2 16l14.6 10.4-3-10.4z" fill="url(#ms-chev)" stroke="#0c1016" stroke-width="1.4" stroke-linejoin="round"/><path d="M21.2 8.4 10.6 16" stroke="#a8b6c8" stroke-width=".8" stroke-linecap="round" opacity=".7"/>`,
  cross: redX(7, 25, 1.25),
  turn: TURN,
  tile:
    `<rect x="3.4" y="4.4" width="25.2" height="23.2" rx="2.4" fill="url(#ms-parch)" stroke="#2a1a0c" stroke-width="1.4"/>` +
    `<rect x="5.4" y="6.4" width="21.2" height="19.2" rx="1.2" fill="none" stroke="#8a6630" stroke-width=".7" opacity=".8"/>` +
    `<path d="M11.4 24V14.4l-1-1v-4h2.2v1.6h1.6V9.4h3.6v1.6h1.6V9.4h2.2v4l-1 1V24z" fill="url(#ms-stone)" stroke="#2a2420" stroke-width="1" stroke-linejoin="round"/>` +
    `<path d="M14.6 24v-2.6a1.4 1.4 0 0 1 2.8 0V24z" fill="#2a2420"/><path d="M8.4 24h15.2" stroke="#6a4c22" stroke-width=".9" stroke-linecap="round"/>`,
  mask_x: COIN + redX(9.4, 22.6),
  volcano:
    `<path d="M12 4.6c-2.4-.4-3.8 1.4-3 3.2-1.8.4-2 2.6-.4 3.2h15.2c1.6-.8 1.2-3-.6-3.2.6-2-1.2-3.4-3.2-2.8-1-1.8-3.6-2-5 -.4-.8-.4-2-.4-3 0z" fill="url(#ms-smoke)" stroke="#120806" stroke-width=".9"/>` +
    `<path d="M14 10.6c.2-1.6 1.2-2.6 2-4 .6 1.4 1.8 2.4 2 4z" fill="url(#ms-lava)"/>` +
    `<path d="M1.6 28.8 10.4 13l2-1.4h7.2l2 1.4 8.8 15.8z" fill="url(#ms-rock)" stroke="#120806" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<ellipse cx="16" cy="11.8" rx="3.8" ry="1" fill="#ffd24a" stroke="#7a1a06" stroke-width=".5"/>` +
    `<path d="M13.6 12.4c-.4 2.8-2.4 4.4-2.6 7.4-.1 2 .8 3.6.4 6.2l1.4-.2c.2-2.4-.6-4.2-.2-6 .4-2.6 2.2-4.2 2.4-7.2zM18.2 12.4c.6 2.2 2.4 3.4 2.8 6.4.4 2.4-.6 4.2 0 6.8l1.2-.4c-.4-2.4.6-4.6 0-6.8-.6-2.6-2-3.8-2.6-6z" fill="url(#ms-lava)"/>` +
    `<path d="M10.4 13 2.6 27.8" stroke="#8a6a58" stroke-width=".8" opacity=".6"/>`,
  frodo:
    `<circle cx="16" cy="16" r="15" fill="#1a1006"/><circle cx="16" cy="16" r="14" fill="url(#ms-rim)"/><circle cx="16" cy="16" r="11.6" fill="url(#ms-shire)" stroke="#5a3a0e" stroke-width=".8"/>` +
    `<path d="M7.4 25.4c.6-4.8 3.2-7.6 6-8.4h5.2c2.8.8 5.4 3.6 6 8.4-2.2 1.8-5 2.6-8.6 2.6s-6.4-.8-8.6-2.6z" fill="#4d5e3a" stroke="#1d2414" stroke-width=".8"/>` +
    `<path d="M12.6 17.6 16 21l3.4-3.4" fill="none" stroke="#2a3420" stroke-width=".8"/><circle cx="16" cy="21.6" r="1.1" fill="url(#ms-gold)" stroke="#2a1a06" stroke-width=".4"/>` +
    `<ellipse cx="16" cy="13" rx="3.8" ry="4.4" fill="#f1cfa4" stroke="#3a2412" stroke-width=".8"/>` +
    `<path d="M11.8 13.2c-1-3 .2-6 2.4-6.6.8-.8 2.4-1 3.6-.4 2.4.2 3.6 2.4 3.2 5-.2 1.2-.6 1.8-1 2.2l-.2-2.4c-.8-.8-1.6-.6-2.4-1.2-1 .8-2.4.8-3.6.6-.8.6-1.2 1.6-1.4 2.8z" fill="#5a3416" stroke="#2a160a" stroke-width=".6"/>` +
    `<path d="M14.4 14.4h.1M17.6 14.4h.1" stroke="#2a160a" stroke-width="1" stroke-linecap="round"/><path d="M8.4 9.4a9.6 9.6 0 0 1 8-5" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".35"/>`,
  nazgul:
    `<circle cx="16" cy="16" r="15" fill="#120806"/><circle cx="16" cy="16" r="14" fill="url(#ms-iron)"/><circle cx="16" cy="16" r="11.6" fill="url(#ms-dread)" stroke="#2a0a06" stroke-width=".8"/>` +
    `<path d="M16 4.8l1.2 2.4 1.6-1.8.6 2.6 2-1.2c.8 2.6 1 5.4.6 7.8 2.6 1.8 3.6 5.6 3.2 10.4-2.4 2-5.6 2.8-9.2 2.8s-6.8-.8-9.2-2.8c-.4-4.8.6-8.6 3.2-10.4-.4-2.4-.2-5.2.6-7.8l2 1.2.6-2.6 1.6 1.8z" fill="url(#ms-hood)" stroke="#000" stroke-width=".8" stroke-linejoin="round"/>` +
    `<path d="M16 9.4c-2.4 0-3.8 2-3.8 4.6 0 2 .8 3.6 1.8 4.4h4c1-.8 1.8-2.4 1.8-4.4 0-2.6-1.4-4.6-3.8-4.6z" fill="#050306"/>` +
    `<path d="M13.6 14.2l1.8.5M18.4 14.2l-1.8.5" stroke="#ff5a2a" stroke-width="1.1" stroke-linecap="round"/><path d="M12.8 19.6c-.6 2.4-.6 5 0 7.6M19.2 19.6c.6 2.4.6 5 0 7.6M16 19.6v8" stroke="#000" stroke-width=".7" fill="none" opacity=".6"/>`,
  fistx: `<g transform="translate(5.2 2.2) scale(.68)">${handBody("url(#ms-grey)", false)}<path d="M18 14.2V9.2c0-2.6.8-5.4 2.4-7.4M6.8 37V21.4c0-2.4 1-4.2 2.8-5" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".6"/></g><g transform="translate(-1.4 1.6)">${redX(10.6, 24.4, .9)}</g>`,
};

// The Unit as in the card headers: a white-steel standee in the shape of a raised hand (the number goes over its palm).
// Own viewBox 32 x 40: drawn through tabIc/standIc in art.js.
export const STAND = handBody("url(#ms-stand)");

// Extra <defs> this module needs (page-unique, `ms-` prefix).
export const DEFS =
  `<linearGradient id="ms-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2a8"/><stop offset=".35" stop-color="#f2c444"/><stop offset=".75" stop-color="#c8861e"/><stop offset="1" stop-color="#8a4f0c"/></linearGradient>` +
  `<radialGradient id="ms-face" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#ffe680"/><stop offset=".6" stop-color="#f0bc3a"/><stop offset="1" stop-color="#d0901e"/></radialGradient>` +
  `<linearGradient id="ms-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1a4"/><stop offset=".5" stop-color="#e8b444"/><stop offset="1" stop-color="#a8681a"/></linearGradient>` +
  `<linearGradient id="ms-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c2"/><stop offset=".3" stop-color="#ffd24a"/><stop offset=".65" stop-color="#e0901c"/><stop offset="1" stop-color="#8a420a"/></linearGradient>` +
  `<linearGradient id="ms-band" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe680"/><stop offset=".5" stop-color="#e0941e"/><stop offset="1" stop-color="#a0560e"/></linearGradient>` +
  `<linearGradient id="ms-red" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff6a52"/><stop offset=".5" stop-color="#e2281a"/><stop offset="1" stop-color="#a8140c"/></linearGradient>` +
  `<linearGradient id="ms-tint" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>` +
  `<linearGradient id="ms-stand" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e4e9f0"/><stop offset="1" stop-color="#a7b2c2"/></linearGradient>` +
  `<linearGradient id="ms-grey" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="#d6dce4"/><stop offset="1" stop-color="#7d8898"/></linearGradient>` +
  `<linearGradient id="ms-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f9fc"/><stop offset=".45" stop-color="#c3cdd9"/><stop offset=".55" stop-color="#9aa8b8"/><stop offset="1" stop-color="#5e6b7c"/></linearGradient>` +
  `<linearGradient id="ms-chev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#55627a"/><stop offset="1" stop-color="#1a2130"/></linearGradient>` +
  `<linearGradient id="ms-parch" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#f6e6bc"/><stop offset="1" stop-color="#c9a466"/></linearGradient>` +
  `<linearGradient id="ms-stone" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f2f4f6"/><stop offset=".6" stop-color="#b8bec8"/><stop offset="1" stop-color="#7c8492"/></linearGradient>` +
  `<linearGradient id="ms-rock" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#6e4a3a"/><stop offset=".5" stop-color="#3e2620"/><stop offset="1" stop-color="#1c0f0c"/></linearGradient>` +
  `<linearGradient id="ms-smoke" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8c7e74"/><stop offset="1" stop-color="#3e332e"/></linearGradient>` +
  `<linearGradient id="ms-lava" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a0"/><stop offset=".35" stop-color="#ffa62a"/><stop offset="1" stop-color="#d0300e"/></linearGradient>` +
  `<radialGradient id="ms-shire" cx=".45" cy=".35" r=".7"><stop offset="0" stop-color="#8fc070"/><stop offset="1" stop-color="#2c5a2a"/></radialGradient>` +
  `<linearGradient id="ms-iron" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d06a4a"/><stop offset=".5" stop-color="#7a1c10"/><stop offset="1" stop-color="#3a0a06"/></linearGradient>` +
  `<radialGradient id="ms-dread" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#8a1a10"/><stop offset=".6" stop-color="#3a0a0c"/><stop offset="1" stop-color="#14060a"/></radialGradient>` +
  `<linearGradient id="ms-hood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a4458"/><stop offset=".5" stop-color="#24202e"/><stop offset="1" stop-color="#0e0c14"/></linearGradient>`;
