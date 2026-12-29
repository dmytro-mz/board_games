// The heroes drawn in code: lit silhouette busts on coloured enamel, original drawings. They stand in wherever the
// painted picture of a hero is not there (art.js `hasPicture`).
/* Triss: a big curly mane — outline scalloped into curls, auburn light caught on the curls */
const TRISS_HAIR = (() => {
  const P = [[-15, 19], [-19, 13], [-20, 6], [-21, -1], [-20.4, -8], [-18.6, -14.6], [-15, -20.4], [-9.6, -25], [-3, -27.4], [4, -27], [10.6, -24.4], [15.6, -19.6], [19, -13.6], [20.6, -6.4], [21.2, 1], [20.6, 8], [19.4, 14], [16, 19.4]];
  let d = `M${P[0][0]} ${P[0][1]}`;
  for (let i = 1; i < P.length; i++) { const [x0, y0] = P[i - 1], [x1, y1] = P[i], mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - 6, l = Math.hypot(mx, my) || 1; d += `Q${(mx + (mx / l) * 3.4).toFixed(2)} ${(my + 6 + (my / l) * 3.4).toFixed(2)} ${x1} ${y1}`; }
  d += 'L11 16 8 6 0 4-8 6-11 16Z';
  return `<path d="${d}" fill="S"/>`;
})();
const TRISS_CURLS = (() => {
  let s = ''; const C = [[-18, 12, 3.2, 200], [-19.6, 3, 3.4, 190], [-19.6, -6, 3.2, 200], [-17, -14, 3.4, 215], [-12.4, -21, 3.2, 235], [-6, -25.4, 3.4, 255], [1, -26.4, 3.2, 275], [8, -24.6, 3.4, 295], [13.6, -20, 3.2, 315], [17.6, -13, 3.4, 330], [19.4, -5, 3.2, 345], [20, 3, 3.4, 350], [18.6, 11, 3.2, 355], [-14.6, -2, 2.6, 180], [14.6, -2, 2.6, 0], [-13.4, 8, 2.6, 190], [13.6, 8, 2.6, 350]];
  for (const [x, y, r, a] of C) { const a0 = (a - 70) * Math.PI / 180, a1 = (a + 70) * Math.PI / 180; s += `<path d="M${(x + Math.cos(a0) * r).toFixed(2)} ${(y + Math.sin(a0) * r).toFixed(2)}A${r} ${r} 0 0 1 ${(x + Math.cos(a1) * r).toFixed(2)} ${(y + Math.sin(a1) * r).toFixed(2)}" stroke="#ff9a5a" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".8"/>`; }
  return s;
})();
const BUST = {
  // each: { body: path (silhouette, viewBox -32..32, shoulders at the bottom), extra: strokes drawn in silhouette colour, glow: [x,y,colour] }
  geralt: {
    body: 'M-31 34C-30 22-24 15-16 12-21 10-22 5-18 3L-11 6C-10 3-9.6-1-9.4-4-10.6-9-10.8-15-9.2-18.4-7-22.6-3.4-24 0-24S7-22.6 9.2-18.4C10.8-15 10.6-9 9.4-4 9.6-1 10 3 11 6L18 3C22 5 21 10 16 12 24 15 30 22 31 34Z',
    extra: '<path d="M10 9 24-23M14.5 11 29-19" stroke="S" stroke-width="2.4" stroke-linecap="round"/><path d="M19.6-10.6l7.4 3.2M23.6-7.4l7.4 3.2" stroke="S" stroke-width="2.4" stroke-linecap="round"/><circle cx="25" cy="-25" r="2.2" fill="S"/><circle cx="30" cy="-21" r="2.2" fill="S"/>',
    hair: '<path d="M-9.2-18.4C-12-13-12-2-12.6 8-11 6-9.6 2-9.2-3ZM9.2-18.4C12-13 12-2 12.6 8 11 6 9.6 2 9.2-3Z" fill="#e8eef4" opacity=".75"/><path d="M-7.6-19.6C-4-22.6 4-22.6 7.6-19.6" stroke="#e8eef4" stroke-width="1.6" fill="none" opacity=".7"/>',
    medal: [0, 20], light: '#e8eef4',
  },
  triss: {
    body: 'M-25 34C-24 25-19 19-12 16.4L-9 9.4C-9 6-8.6 2-8.4-2-9.6-6-9.8-12-8.4-16-6.4-20.4-3.2-21.6 0-21.6S6.4-20.4 8.4-16C9.8-12 9.6-6 8.4-2 8.6 2 9 6 9 9.4L12 16.4C19 19 24 25 25 34Z',
    extra: TRISS_HAIR + '<path d="M-14 20C-17 16-19 12-20 8L-22.4 8.6C-21.6 13-19 18-15.6 22.6Z" fill="S"/><path d="M-20.4 8.6-21.6 4.4M-21.2 8.4-23.4 5.2M-21.8 8.6-24.4 6.6" stroke="S" stroke-width="1.2" stroke-linecap="round"/>',
    hair: TRISS_CURLS,
    smallOnly: '<g opacity=".85">' + TRISS_CURLS + '</g>',
    glow: [-22.6, 1.6, '#9fe0ff'], light: '#ffb88a', under: '#7ad0ff',
  },
  dandelion: {
    body: 'M-31 34C-32 24-28 16-20 13-24 9-22 4-16 5L-9 9C-9.6 5-9.8 1-9-3-10.4-8-10.2-13-8.4-15.6L8.4-15.6C10.2-13 10.4-8 9-3 9.8 1 9.6 5 9 9L16 5C22 4 24 9 20 13 28 16 32 24 31 34Z M-1.6 6.4 0 12 1.6 6.4Z',
    extra: '<path d="M-15-13.6C-15-21-6-25.4 4-25.2 14-25 19-21 17.6-16.4 16.8-13.6 10-12.4 0-12.4S-15-11-15-13.6Z" fill="S"/><path d="M12-22C18-28 26-31 31-30 26-28 20-25 14-19.6Z" fill="S"/><path d="M-16 14-27-14M-27-14-31-15.6" stroke="S" stroke-width="2.6" stroke-linecap="round"/><path d="M-26-11-29.6-10M-24.6-7.6-28.4-6.6" stroke="S" stroke-width="1.3" stroke-linecap="round"/>',
    hair: '<path d="M12.6-21.6C18-26.4 24-29 29.6-29.6" stroke="#f0e0ff" stroke-width="1" fill="none" opacity=".85"/><path d="M-14-15.6C-8-20 6-21 16.4-17.6" stroke="#f0e0ff" stroke-width="1.2" fill="none" opacity=".6"/>',
    light: '#f0e0ff',
  },
  yarpen: {
    body: 'M-34 34C-34 21-27 13-17 10.4-14 8.6-11.6 8-9.6 8-10 5-10.6 2-10.8-2-11.4-6-11.4-10-10.6-12.6L10.6-12.6C11.4-10 11.4-6 10.8-2 10.6 2 10 5 9.6 8 11.6 8 14 8.6 17 10.4 27 13 34 21 34 34Z',
    extra: '<path d="M-12.6-11.2C-12.6-21.4-6.4-26.6 0-26.6S12.6-21.4 12.6-11.2Z" fill="S"/><path d="M-14.4-11.6H14.4V-8H-14.4Z" fill="S"/><path d="M-1.6-8H1.6V2H-1.6Z" fill="S"/>'
      + '<path d="M-11-3C-16 6-15 15-10 21L-8.6 30-5.4 30-5 23C-2 25 2 25 5 23L5.4 30 8.6 30 10 21C15 15 16 6 11-3 6 2-6 2-11-3Z" fill="S"/>'
      + '<path d="M-20 14-26-28" stroke="S" stroke-width="2.6" stroke-linecap="round"/><path d="M-25.4-25C-33-29-37-21-34-11-31.6-15-28.6-16.6-24.2-16Z" fill="S"/><path d="M-25-24.6-19.6-26-19.6-18.6-24.2-17.6Z" fill="S"/>',
    hair: '<path d="M-11-3C-16 6-15 15-10 21L-8.6 30" stroke="#ffb070" stroke-width="1.3" fill="none" opacity=".85"/><path d="M-9 3C-12 10-10 16-7 21M9 3C12 10 10 16 7 21M-3 6C-3 12-2 17-1 22M3 6C3 12 2 17 1 22" stroke="#ffb070" stroke-width="1.1" fill="none" opacity=".75"/>'
      + '<path d="M-34-12C-36-19-32-26-26-26" stroke="#e8eef4" stroke-width="1.2" fill="none" opacity=".9"/><path d="M-9-21C-6-24.6 4-25 8-21" stroke="#e8eef4" stroke-width="1.2" fill="none" opacity=".75"/>'
      + '<path d="M-12.8-9.8H12.8" stroke="#ffe4a1" stroke-width=".6" stroke-dasharray="1 3" opacity=".9"/>',
    always: '<rect x="-10.4" y="16.4" width="5.4" height="2.2" rx=".9" fill="#f0c860"/><rect x="5" y="16.4" width="5.4" height="2.2" rx=".9" fill="#f0c860"/><rect x="-9.4" y="20" width="5" height="1.8" rx=".8" fill="#c8a040"/><rect x="4.4" y="20" width="5" height="1.8" rx=".8" fill="#c8a040"/>',
    light: '#ffd48a',
  },
};

let _bid = 0;
/** The bust of a hero, 52 units across around 0 0, over a ground that goes on beyond them; the caller cuts it to shape. `h`: the
 * hero's colours (art.js `HERO`); `small`: drawn so small that the fine strokes would only blur. */
export function bust(id, h, small = false) {
  const B = BUST[id], k = 'b' + (++_bid);
  const sil = `url(#${k}s)`, ext = B.extra.replace(/"S"/g, `"${sil}"`), extRim = B.extra.replace(/"S"/g, `"${B.light}"`);
  return `<defs>
  <radialGradient id="${k}e" gradientUnits="userSpaceOnUse" cx="-6" cy="-11" r="44"><stop offset="0" stop-color="${h.col}"/><stop offset=".55" stop-color="${h.dark}"/><stop offset="1" stop-color="#050406"/></radialGradient>
  <radialGradient id="${k}h" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${B.light}" stop-opacity=".55"/><stop offset="1" stop-color="${B.light}" stop-opacity="0"/></radialGradient>
  <clipPath id="${k}f"><path d="${B.body}"/></clipPath><linearGradient id="${k}s" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#4a413c"/><stop offset=".45" stop-color="#1c1714"/><stop offset="1" stop-color="#060505"/></linearGradient>
  <filter id="${k}g" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="4"/></filter><filter id="${k}g2" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="2"/></filter></defs>
  <rect x="-60" y="-60" width="120" height="120" fill="url(#${k}e)"/><g transform="translate(0 5) scale(.8)">
    <ellipse cx="-2" cy="-8" rx="22" ry="20" fill="url(#${k}h)"/>
    ${small ? '' : `<path d="M-60 60 60-60" stroke="${h.col}" stroke-opacity=".12" stroke-width="10"/>`}
    <g transform="translate(-1.3 -1.3)" opacity=".85"><path d="${B.body}" fill="${B.light}"/>${extRim}</g>
    <path d="${B.body}" fill="${sil}"/>${ext}<g clip-path="url(#${k}f)"><ellipse cx="-5" cy="-10" rx="7" ry="10" fill="${B.light}" opacity=".16"/><ellipse cx="-16" cy="22" rx="12" ry="8" fill="${B.light}" opacity=".08"/></g>
    ${small ? '' : B.hair}${B.smallOnly && small ? B.smallOnly : ''}${B.always || ''}${B.under ? `<ellipse cx="-20" cy="10" rx="14" ry="16" fill="${B.under}" opacity=".22" filter="url(#${k}g)"/>` : ''}
    ${B.medal ? `<circle cx="${B.medal[0]}" cy="${B.medal[1]}" r="2.6" fill="#c9ced6"/><circle cx="${B.medal[0] - 0.8}" cy="${B.medal[1] - 0.8}" r="1" fill="#fff"/>` : ''}
    ${B.glow ? `<circle cx="${B.glow[0]}" cy="${B.glow[1]}" r="7" fill="${B.glow[2]}" opacity=".5" filter="url(#${k}g2)"/><circle cx="${B.glow[0]}" cy="${B.glow[1]}" r="2.6" fill="#fff"/>` : ''}
  </g>`;
}
