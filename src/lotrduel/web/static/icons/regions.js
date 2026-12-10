// The seven region banners (32 x 32): ids i-r-lindon ... i-r-mordor. A cloth hanging from a gilded rod, with a
// swallow-tail bottom, a thin gold edge and a fabric sheen, and the region's crest in cream (or gold) with a soft shadow.

const CLOTH = "M5.2 3.4H26.8V29.8L16 25.2 5.2 29.8Z";
const EDGE = "M6.5 4.8H25.5V27.8L16 23.6 6.5 27.8Z";
const EDGE2 = "M7.4 5.6H24.6V26.4L16 22.7 7.4 26.4Z";

// c: field colour; crest(fill): the emblem drawn with one fill (called twice: shadow, then lit); extra: detail on top.
const banner = (c, crest, paint = "url(#rg-cream)", extra = "") =>
  `<path d="${CLOTH}" fill="#140b05" stroke="#140b05" stroke-width="1.9" stroke-linejoin="round"/>` +
  `<path d="${CLOTH}" fill="${c}"/><path d="${CLOTH}" fill="url(#rg-fold)"/><path d="${CLOTH}" fill="url(#rg-shade)"/>` +
  `<path d="${EDGE}" fill="none" stroke="url(#rg-gold)" stroke-width="1.05" stroke-linejoin="round"/>` +
  `<path d="${EDGE2}" fill="none" stroke="#fff4d6" stroke-opacity=".35" stroke-width=".45" stroke-linejoin="round"/>` +
  `<rect x="3.2" y="1.5" width="25.6" height="2.3" rx="1.1" fill="url(#rg-rod)" stroke="#140b05" stroke-width=".8"/>` +
  `<circle cx="3.1" cy="2.65" r="1.3" fill="url(#rg-gold)" stroke="#140b05" stroke-width=".7"/><circle cx="28.9" cy="2.65" r="1.3" fill="url(#rg-gold)" stroke="#140b05" stroke-width=".7"/>` +
  `<g opacity=".6" transform="translate(.5 .75)">${crest("#0a0503")}</g>${crest(paint)}${extra}`;

// Lindon: a swan-ship under sail on the waves.
const lindon = (f) =>
  `<path d="M16.2 5.8c3.2 3 5.2 7.2 5.6 12.2h-5.6z" fill="${f}"/><path d="M15 8.2c-2.4 2.6-3.8 6-4.1 9.8H15z" fill="${f}"/>` +
  `<path d="M6.6 19.2c5.8 1.4 11.8 1.4 15.4 0 1.4-.6 2.2-2 2-3.8-.2-1.6.2-3 1.4-3.6l1.4.6-1.2.4c-.6.8-.4 1.8-.2 3 .4 2.6-.6 5-3.4 6.4-4.2 1.6-9.6 1.4-13.4-.4z" fill="${f}"/>` +
  `<path d="M6.8 24.4q2.3-1.5 4.6 0t4.6 0 4.6 0 4.6 0" fill="none" stroke="${f}" stroke-width="1.25" stroke-linecap="round"/>`;
// Arnor: a winged helm under a star.
const wing = (f) => `<path d="M11.2 15.2C8.2 14.8 6.2 12.6 5.8 9.4l1.8.9C7 8.5 7 6.8 7.6 5.2l1.5 2.1c0-1.3.4-2.6 1.2-3.5.4 3.4 1.6 5.8 3.2 7.2z" fill="${f}"/>`;
const arnor = (f) =>
  `${wing(f)}<g transform="matrix(-1 0 0 1 32 0)">${wing(f)}</g>` +
  `<path d="M16 8.8c-3 0-4.9 2.4-4.9 5.8v5.8l2.7 2.2h4.4l2.7-2.2v-5.8c0-3.4-1.9-5.8-4.9-5.8z" fill="${f}"/>` +
  `<path d="M16 3.4l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z" fill="${f}"/>`;
const arnorDetail = `<path d="M12.6 14.6h6.8M16 14.6v6.8" stroke="#1d1a1c" stroke-width="1.4" stroke-linecap="round"/><path d="M12 12.6c.6-2 2-3.2 3.6-3.4" fill="none" stroke="#fffbe0" stroke-width=".7" stroke-linecap="round" opacity=".8"/>`;
// Rhovanion: a broad serrated leaf.
const rhovanion = (f) =>
  `<path d="M16 5c4.8 2.8 6.9 6.8 6.3 10.9-.4 3-2.7 4.9-5.4 5.5v3.2h-1.8v-3.2c-2.7-.6-5-2.5-5.4-5.5C9.1 11.8 11.2 7.8 16 5z" fill="${f}"/>`;
const rhovDetail = `<path d="M16 8v13.4M16 12.2l-2.8-2M16 12.2l2.8-2M16 15.4l-3.6-2.2M16 15.4l3.6-2.2M16 18.4l-3-1.6M16 18.4l3-1.6" stroke="#4f7a22" stroke-width=".8" stroke-linecap="round" fill="none"/>`;
// Enedwaith: a sea-serpent rearing out of the waves.
const SERP = `translate(16 13.4) scale(.9) translate(-16 -14)`;
const enedwaith = (f) => {
  const sea = f === "url(#rg-cream)" ? "url(#rg-sea)" : f;
  return (
    `<g transform="${SERP}"><path d="M9.6 20C7.6 15.8 8.6 10.2 13.4 8c1.6-.7 3.2-1 4.6-.8l2-1.6c1.6-.6 3.4-.2 4.8 1l.8 1.4-3 .6 2 1c-1.6 1-3.6 1-5 .6-3 0-5.8 1-7.2 3.8-1 2-.8 4 .2 6z" fill="${f}"/>` +
    `<path d="M9 18.4 6.8 16.8l1.6-1.2-1.6-2.6 2-.4-.6-2.8 2.2.4.2-2.8 2 1.2 1-2.8 1.4 1.8 1.4-2.2 1 2-2.4.8-2.6 1.2-2 2.2-.8 2.8.2 3.2z" fill="${f}"/>` +
    `<path d="M16.4 20.6c.6-4 5.2-4.4 6.2 0h-1.8c-.6-2-2.2-2-2.6 0z" fill="${f}"/><path d="M22.6 20.4c.4-2 1.6-3.4 3.4-3.6-.6 1.2-.6 2.4-.2 3.6z" fill="${f}"/></g>` +
    `<path d="M7.6 20.4q2.1-1.6 4.2 0t4.2 0 4.2 0 4.2 0" fill="none" stroke="${sea}" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M10.2 22.6q1.5-1.1 2.9 0t2.9 0 2.9 0 2.9 0" fill="none" stroke="${sea}" stroke-width="1.1" stroke-linecap="round"/>`
  );
};
const enedDetail = `<g transform="${SERP}"><circle cx="21.6" cy="7" r=".7" fill="#4a0e34"/><path d="M21.8 8.9l2.4-.4M11.6 16.6c-.8-2.6-.2-5.6 2-7.4" fill="none" stroke="#b08a9c" stroke-width=".6" stroke-linecap="round"/></g>`;
// Rohan: a horse rearing, mane and tail streaming.
const HORSE = `translate(16 4.8) scale(.76) translate(-15.2 -2.9)`;
const rohan = (f) =>
  `<g transform="${HORSE}"><path d="M19.9 5.3l-.5-2.7 1.4 1.9.9-1.7.1 2.2c1.3.7 2.5 2 3.4 3.5.4.8 0 1.6-.7 1.6l-1.7.1c-.8.4-1.3 1.1-1.3 1.9 0 .6.2 1 .5 1.2l2.4-2.1c.6-.4 1.3 0 1.3.7l.5 2.5-1.1.5-.5-2.2-2 1.9c-.2.5-.1 1 .2 1.3l1.4.7v2.6l-1.1.1-.1-1.9-2.2-.6c-1.4 1.7-3.2 2.9-5 3.3.1 1.4.7 2.6 1.5 3.5l.7 2.6-1.7.2-.5-2.1c-.8-.8-1.5-1.3-2.1-1.7l-.4 1.7.4 2.1h-1.6l-.3-3.5c-1.3-.5-2.1-1.6-2.2-3-.2-1.5.5-2.9 1.7-3.6 2.2-1.2 4-2.7 5.1-4.5-.3-2.6 1-5.4 3.5-6.5z" fill="${f}"/>` +
  `<path d="M19.8 5.4c-2.8-.6-5.2.8-6.2 3.4l1.6-.4c-1.4 1.4-2 3.2-1.6 5l1.4-1.2c-.4 1-.2 2 .2 2.6l1.4-2.2c-.4-2.6.8-5.6 3.2-7.2z" fill="${f}"/>` +
  `<path d="M10.8 16.4c-3.8-1-6.2 1.2-6.4 5 .8-1 1.8-1.6 2.8-1.6-1 1.6-1.2 3.6-.6 5.4.8-2.6 2-4.4 3.6-5.4z" fill="${f}"/></g>`;
const rohanDetail = `<g transform="${HORSE}"><circle cx="22.3" cy="6.9" r=".65" fill="#163e24"/><path d="M24.5 9.2h.1M16.8 7.2c-1 1.2-1.6 2.8-1.6 4.4M18.4 7.6c-.8 1.2-1.2 2.6-1.2 4" fill="none" stroke="#2c5e3a" stroke-width=".7" stroke-linecap="round"/></g>`;
// Gondor: the white tree, its roots, and an arc of stars above.
const branches = (f) =>
  `<path d="M16 11.8c-1.4-2.2-3.4-2.6-4.8-1.2M16 14c-2-2.6-5.2-2.8-6.6-.4M16 16.6c-2.4-2.2-5.4-1.8-6.4.8" fill="none" stroke="${f}" stroke-width="1.15" stroke-linecap="round"/>` +
  `<path d="M10.1 11a.9.9 0 1 0 1.8 0 .9.9 0 1 0-1.8 0M8.4 13.9a.9.9 0 1 0 1.8 0 .9.9 0 1 0-1.8 0M8.6 17.6a.9.9 0 1 0 1.8 0 .9.9 0 1 0-1.8 0" fill="${f}"/>`;
const gondor = (f) =>
  `${branches(f)}<g transform="matrix(-1 0 0 1 32 0)">${branches(f)}</g><path d="M15.2 22.8l.1-12c.2-.8 1.2-.8 1.4 0l.1 12c.8.8 1.8 1.4 3 1.8h-3l-.8-.6-.8.6h-3c1.2-.4 2.2-1 3-1.8z" fill="${f}"/>` +
  `<path d="M16 7.6c.9.9 1.2 2 .9 3.2h-1.8c-.3-1.2 0-2.3.9-3.2z" fill="${f}"/>` +
  `<path d="${[[8.5, 9.3], [11.9, 6.7], [16, 5.6], [20.1, 6.7], [23.5, 9.3]].map(([x, y]) => `M${x} ${y - 1.2}l.4.8.8.4-.8.4-.4.8-.4-.8-.8-.4.8-.4z`).join("")}" fill="${f}"/>`;
// Mordor: the burning eye in a ring of flame.
const RAYS = (() => {
  let d = "";
  for (let i = 0; i < 24; i++) {
    const r = i % 2 ? 6.4 : 9.6;
    const a = (Math.PI * i) / 12 - Math.PI / 2;
    d += `${i ? "L" : "M"}${(16 + r * Math.cos(a)).toFixed(1)} ${(14.6 + r * Math.sin(a)).toFixed(1)}`;
  }
  return `${d}Z`;
})();
const mordor = (f) => `<path d="${RAYS}" fill="${f}" stroke-linejoin="round"/>`;
const mordorDetail =
  `<circle cx="16" cy="14.6" r="5.6" fill="#1a0604" stroke="#5c1408" stroke-width=".6"/>` +
  `<path d="M10.8 14.6q5.2-4.6 10.4 0-5.2 4.6-10.4 0z" fill="url(#rg-eye)"/><ellipse cx="16" cy="14.6" rx=".9" ry="3" fill="#140302"/>`;

export const REGION = {
  lindon: banner("#1d7f96", lindon),
  arnor: banner("#25252c", arnor, "url(#rg-gold)", arnorDetail),
  rhovanion: banner("#6b952c", rhovanion, "url(#rg-cream)", rhovDetail),
  enedwaith: banner("#8e1f66", enedwaith, "url(#rg-cream)", enedDetail),
  rohan: banner("#1d6a3c", rohan, "url(#rg-cream)", rohanDetail),
  gondor: banner("#18397a", gondor),
  mordor: banner("#7c1510", mordor, "url(#rg-gold)", mordorDetail),
};

// Extra <defs> this module needs; ids must be page-unique and start with `rg-`.
export const DEFS =
  `<linearGradient id="rg-fold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".4"/><stop offset=".2" stop-color="#fff" stop-opacity=".14"/><stop offset=".4" stop-color="#000" stop-opacity=".1"/><stop offset=".58" stop-color="#fff" stop-opacity=".17"/><stop offset=".8" stop-color="#000" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>` +
  `<linearGradient id="rg-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".65" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>` +
  `<linearGradient id="rg-gold" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#fff3b4"/><stop offset=".45" stop-color="#e8b648"/><stop offset="1" stop-color="#a26a1c"/></linearGradient>` +
  `<linearGradient id="rg-rod" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7dc8a"/><stop offset="1" stop-color="#7a4f16"/></linearGradient>` +
  `<linearGradient id="rg-cream" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#fffef6"/><stop offset=".6" stop-color="#f4ead0"/><stop offset="1" stop-color="#d4c39a"/></linearGradient>` +
  `<linearGradient id="rg-sea" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#d4ecfc"/><stop offset="1" stop-color="#7cb4e0"/></linearGradient>` +
  `<radialGradient id="rg-eye" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="#fff3a0"/><stop offset=".45" stop-color="#ffa22a"/><stop offset="1" stop-color="#c22a0c"/></radialGradient>`;
