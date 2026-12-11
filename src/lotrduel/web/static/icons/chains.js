// The 17 chaining symbols: CHAIN (square banner, 32 x 32, ids i-ch-*) and tab() (the same banner hanging longer, 32 x 44,
// ids i-tab-*). Like the printed chaining banners: a white pictogram on a dark saturated fabric banner with a gold and a
// light inner border, chamfered at the bottom, and a hem with notched (coved) corners. The banner plates are defined once
// per colour in DEFS (ch-p-* square, ch-t-* tab) and each pictogram once (ch-g-<key>, inside its square symbol), so the
// tab and the soft shadow are only <use>s of it.

// Per colour: fabric light / mid / dark, the light inner line, the pictogram's shade and the dark detail colour.
const KIND = {
  red: ["#c93a29", "#931f14", "#6a0f09", "#ffd39a", "#f2d3cb", "#5e0d07"],
  green: ["#2a9450", "#15652f", "#0b4220", "#a6e6a2", "#d0ead4", "#0a3a1b"],
  blue: ["#3d80f0", "#1c4bb6", "#11307e", "#a8cdff", "#cfdcf5", "#0d2766"],
  yellow: ["#f2b43a", "#c97a0e", "#8c4d05", "#fff1b4", "#f6e2b6", "#6e3f04"],
};
export const PLATE = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [k, [v[0], v[1]]]));

// The banner outline: straight sides from y0, coved notches above the hem (bottom at 30.8 + dy).
const shape = (y0, dy) =>
  `M2 ${y0}H30V${25 + dy}A2.2 2.2 0 0 0 27.8 ${27.2 + dy}H30V${30.9 + dy}H2V${27.2 + dy}H4.2A2.2 2.2 0 0 0 2 ${25 + dy}Z`;
const plate = (id, k, y0, dy, i = 0) => {
  const [, , , light] = KIND[k];
  const d = shape(y0, dy);
  return (
    `<g id="${id}"><path d="${d}" fill="url(#ch-fab-${k})" stroke="#160a04" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="url(#ch-tw)"/><path d="${d}" fill="url(#ch-bev)"/>` +
    `<path d="M2 ${27.2 + dy}H30v.8H2z" fill="#000" opacity=".3"/><path d="M2.4 ${28.4 + dy}H29.6" stroke="#fff" stroke-opacity=".2" stroke-width=".45"/>` +
    `<path d="M${4.3 - i} ${y0}V${21.3 + dy}L${7.6 - i} ${24.6 + dy}H${24.4 + i}L${27.7 + i} ${21.3 + dy}V${y0}" fill="none" stroke="url(#ch-gold)" stroke-width="1"/>` +
    `<path d="M${5.5 - i} ${y0}V${20.8 + dy}L${8.1 - i} ${23.4 + dy}H${23.9 + i}L${26.5 + i} ${20.8 + dy}V${y0}" fill="none" stroke="${light}" stroke-opacity=".85" stroke-width=".65"/></g>`
  );
};
export const DEFS =
  Object.entries(KIND)
    .map(
      ([k, [a, b, c, , tint]]) =>
        `<linearGradient id="ch-fab-${k}" x1="0" y1="0" x2=".55" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>` +
        `<linearGradient id="ch-wt-${k}" gradientUnits="userSpaceOnUse" x1="8" y1="3" x2="24" y2="21"><stop offset=".3" stop-color="#fff"/><stop offset="1" stop-color="${tint}"/></linearGradient>`,
    )
    .join("") +
  `<pattern id="ch-tw" width="1.1" height="1.1" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 .3H1.1" stroke="#000" stroke-opacity=".17" stroke-width=".45"/><path d="M0 .85H1.1" stroke="#fff" stroke-opacity=".07" stroke-width=".25"/></pattern>` +
  `<linearGradient id="ch-bev" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".13" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient>` +
  `<linearGradient id="ch-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe796"/><stop offset=".6" stop-color="#e2ad3c"/><stop offset="1" stop-color="#a8701a"/></linearGradient>` +
  Object.keys(KIND)
    .map((k) => plate(`ch-p-${k}`, k, 1, 0) + plate(`ch-t-${k}`, k, -3, 12, 0.7))
    .join("");

// Pictogram helpers. Inside a pictogram, P = white shape (fill inherited), S = white stroke, O = white shape with a dark
// outline (to part touching pieces), L = dark detail line, K = dark detail shape. Rotations are around the glyph centre.
const P = (d) => `<path d="${d}"/>`;
const S = (d, w) => `<path d="${d}" fill="none" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const O = (d, w = 0.9) => `<path d="${d}" stroke="currentColor" stroke-width="${w}" stroke-linejoin="round" paint-order="stroke"/>`;
const L = (d, w = 1) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const K = (d) => `<path d="${d}" fill="currentColor"/>`;
const rot = (a, body, cx = 16, cy = 12, sc = 1) => `<g transform="rotate(${a} ${cx} ${cy})${sc === 1 ? "" : ` translate(${cx} ${cy}) scale(${sc}) translate(${-cx} ${-cy})`}">${body}</g>`;

const paint = (k) => `fill="url(#ch-wt-${k})" stroke="url(#ch-wt-${k})" stroke-width="0" color="${KIND[k][5]}"`;
const shadow = (key) => `<use href="#ch-g-${key}" transform="translate(.5 .8)" fill="#000" stroke="#000" stroke-width="0" color="#000" opacity=".42"/>`;
const banner = (k, key, body) => `<use href="#ch-p-${k}"/>${shadow(key)}<g ${paint(k)}><g id="ch-g-${key}"><g transform="translate(0 1.5)">${body}</g></g></g>`;

const GLYPH = {
  // red: war gear
  bow: [
    "red",
    rot(
      -45,
      P("M16.6 .8Q28.4 12 16.6 23.2L15.4 23.2Q24.4 12 15.4 .8Z") +
        S("M16 1.2V22.8", 0.8) +
        S("M6.4 12H24", 1.4) +
        P("M28.6 12L23.6 9.2 24.6 12 23.6 14.8Z") +
        P("M10 12L7.6 8.8H4.6L6.6 12 4.6 15.2H7.6Z") +
        L("M20.4 10.4H22.6M20.4 13.6H22.6", 0.8) +
        L("M7 12H9.6", 0.6),
    ),
  ],
  helmet: [
    "red",
    P("M16 4.6C20.8 4.6 24.4 8 24.4 12.8V18.4C24.4 19.8 23.4 20.8 22 21.2L19.4 21.8C18.6 19.8 17.6 18.4 17 17.6H15C14.4 18.4 13.4 19.8 12.6 21.8L10 21.2C8.6 20.8 7.6 19.8 7.6 18.4V12.8C7.6 8 11.2 4.6 16 4.6Z") +
      O("M12.8 5.8C12.6 3.2 14 1.8 16 1.8S19.4 3.2 19.2 5.8C17.4 5.2 14.6 5.2 12.8 5.8Z", 0.8) +
      L("M14.8 4.8L14.6 3.2M17.2 4.8L17.4 3.2", 0.7) +
      K("M9.2 12.2H22.8L22.4 14.4H17.2V18.4H14.8V14.4H9.6Z") +
      L("M16 6.8V10.8", 0.8) +
      L("M9.8 17.4L11.6 18.2M22.2 17.4L20.4 18.2", 0.8),
  ],
  sword: [
    "red",
    rot(
      45,
      P("M16 -1.2L18.4 2.4V15.8H13.6V2.4Z") +
        L("M16 2.2V14.2", 0.9) +
        P("M9.8 15.8H22.2A1.3 1.3 0 0 1 22.2 18.4H9.8A1.3 1.3 0 0 1 9.8 15.8Z") +
        P("M14.7 18.2H17.3V22.4H14.7Z") +
        L("M14.7 19.6H17.3M14.7 21H17.3", 0.6) +
        P("M16 22A1.8 1.8 0 1 1 15.99 22Z") +
        L("M11 17.1H21", 0.6),
    ),
  ],
  armor: [
    "red",
    P("M9.6 7C11.8 8.4 13.8 9 16 9S20.2 8.4 22.4 7L23 10.6 21.8 15.8C21.6 16.8 20.8 17.4 19.8 17.4H12.2C11.2 17.4 10.4 16.8 10.2 15.8L9 10.6Z") +
      O("M11 4.2C12.6 5.6 14.2 6.2 16 6.2S19.4 5.6 21 4.2L22 6.2C20 7.8 18 8.6 16 8.6S12 7.8 10 6.2Z", 0.9) +
      O("M6 13C5.2 9.4 6.8 6.4 10.6 5.8 12.4 6.6 13.2 8.4 12.6 10.4 10.2 10.6 8 11.4 6 13Z", 0.9) +
      O("M26 13C26.8 9.4 25.2 6.4 21.4 5.8 19.6 6.6 18.8 8.4 19.4 10.4 21.8 10.6 24 11.4 26 13Z", 0.9) +
      O("M10.2 17.6H21.8V19.4H10.2Z", 0.8) +
      O("M10.4 19.4H15.2L14.8 22.4H10.9ZM16.8 19.4H21.6L21.1 22.4H17.2Z", 0.8) +
      K("M14.9 17.8H17.1V19.2H14.9Z") +
      L("M16 9.6V16.4", 0.8) +
      L("M12.4 12.2C13.8 13.4 15 13.4 16 12.6 17 13.4 18.2 13.4 19.6 12.2", 0.8) +
      L("M7.2 9.8C8.4 8.8 10 8.4 11.6 8.6M24.8 9.8C23.6 8.8 22 8.4 20.4 8.6", 0.7) +
      L("M11.2 20.9H14.8M17.2 20.9H20.8", 0.6),
  ],
  axe: [
    "red",
    rot(
      -40,
      P("M15 3.2H17V24.4A1 1 0 0 1 15 24.4Z") +
        P("M17.4 4.4C19.6 4.2 21.4 2.8 22.4 1C24.8 4 24.8 9.8 22.4 12.8C21.4 11 19.6 9.6 17.4 9.4Z") +
        P("M14.6 4.4C12.4 4.2 10.6 2.8 9.6 1C7.2 4 7.2 9.8 9.6 12.8C10.6 11 12.4 9.6 14.6 9.4Z") +
        P("M14.2 3.4H17.8V10.4H14.2Z") +
        L("M21.4 3.6C22.6 5.8 22.6 8.2 21.4 10.4M10.6 3.6C9.4 5.8 9.4 8.2 10.6 10.4", 0.7) +
        L("M15 18.4H17M15 20H17M15 21.6H17", 0.6),
      16,
      12.4,
      0.88,
    ),
  ],
  // green: the Free Peoples' crafts
  anvil: [
    "green",
    rot(
      0,
    P("M4.8 5H25.8V8.6C24 8.6 22.4 9.4 21.4 11L20.6 12.6H12.2L11.6 11.2C10.6 9.4 9 8.6 7.4 8C6 7.4 5.2 6.4 4.8 5Z") +
      P("M11.6 12.4H21.2L23.2 15.4H9.6Z") +
      P("M10.6 16.2H21.8V18.6L23.6 21.4H8.8L10.6 18.6Z") +
      L("M9.4 6.9H25.2", 0.8) +
      K("M22.4 5.5H24.2V6.5H22.4Z") +
      L("M12 17.4H20.4", 0.7),
      16,
      12,
      0.88,
    ),
  ],
  harp: [
    "green",
    rot(
      0,
    P("M9.8 4.8C6.8 9 7 14.8 11.2 19.6H13.6C10.4 15 10.2 9.4 12.4 5.6Z") +
      S("M11 5C14.4 7.8 18.6 7.4 23 2.8", 2.2) +
      S("M11 5C9.8 2.4 7.2 2.8 7.6 4.8", 1.4) +
      S("M23 2.8C23.6 9.6 20.4 15.4 13.6 19.4", 1.5) +
      S("M14.2 7.6V17.8M16.6 7.8V16.2M19 7.2V14M21.2 5.4V11", 0.75) +
      P("M9.6 19.2H17.6V20.6H9.6ZM8.2 20.6H19V22H8.2Z"),
      16,
      12,
      0.95,
    ),
  ],
  horseshoe: [
    "green",
    rot(
      0,
    P("M8.2 20.6C6.6 17.8 6.2 14.8 6.2 12.2C6.2 6.4 10.6 2.8 16 2.8S25.8 6.4 25.8 12.2C25.8 14.8 25.4 17.8 23.8 20.6H19.8C21 17.8 21.2 15.2 21.2 12.8C21.2 9.4 19 7.6 16 7.6S10.8 9.4 10.8 12.8C10.8 15.2 11 17.8 12.2 20.6Z") +
      L("M8.7 16.4V16.5M8.5 11.6V11.7M10.6 7.4V7.5M23.3 16.4V16.5M23.5 11.6V11.7M21.4 7.4V7.5M16 5.2V5.3", 1.5) +
      L("M8.6 19.6H11.4M20.6 19.6H23.4", 0.7),
      16,
      12,
      0.95,
    ),
  ],
  cookpot: [
    "green",
    rot(
      0,
    P("M7.4 11.6H24.6V15.4C24.6 19 21.6 21.4 16 21.4S7.4 19 7.4 15.4Z") +
      P("M6.2 10.2H25.8V12.2H6.2Z") +
      P("M8.6 10C9.2 7.4 12.2 6 16 6S22.8 7.4 23.4 10Z") +
      P("M16 3.6A1.4 1.4 0 1 1 15.99 3.6Z") +
      S("M7.4 13.4H5.4V15.6H7.6M24.6 13.4H26.6V15.6H24.4", 1.2) +
      S("M9.4 7.2C7.8 6 9.8 4.6 9 3.2C8.6 2.4 9.4 1.6 10.6 1.8", 1.2) +
      S("M12.6 5.6C11.4 4.6 13.2 3.6 12.6 2.4", 1) +
      L("M6.8 12.2H25.2", 0.8) +
      L("M9.4 16.2C10.6 15.2 11.8 17.2 13.2 16.2S15.6 15.2 16.8 16.2 19.4 17.2 20.6 16.2 22.2 15.4 22.8 16", 0.9),
      16,
      12,
      0.9,
    ),
  ],
  scroll: [
    "green",
    rot(
      -12,
      P("M8.6 5.4H22.8C22 8 23.2 10.4 22.4 13 21.8 15 22.6 16.4 22.4 17.6H9C9.6 15.4 8.4 13.4 9 11 9.6 8.6 8.2 7.4 8.6 5.4Z") +
        O("M6.4 3H22.6A2.4 2.4 0 0 1 22.6 7.8H6.4A2.4 2.4 0 0 1 6.4 3Z", 0.8) +
        O("M9.4 15.6H25.6A2.4 2.4 0 0 1 25.6 20.4H9.4A2.4 2.4 0 0 1 9.4 15.6Z", 0.8) +
        L("M22.6 4.4A1 1 0 1 1 21.6 5.4", 0.8) +
        L("M9.4 17A1 1 0 1 0 10.4 18", 0.8) +
        L("M11.4 10H19.8M11.4 12.4H19.8M11.4 14.6H17", 0.9),
      16,
      12,
      0.84,
    ),
  ],
  acorn: [
    "green",
    rot(
      32,
      P("M10.2 11.4C10.2 17 12.6 21.4 16 22.4C19.4 21.4 21.8 17 21.8 11.4Z") +
        O("M8.6 11.6C8.4 7.4 11.6 4.8 16 4.8S23.6 7.4 23.4 11.6C21 12.8 11 12.8 8.6 11.6Z", 0.8) +
        S("M16 5C16 3.2 16.8 2 18.2 1.4", 1.6) +
        L("M11.2 8.6L13.4 10.8M13.4 6.8L16.4 9.8M16.6 6L19.2 8.6M19.6 6.8L21.4 8.6M11.2 10.4L14.6 7M14.6 10.6L18.6 6.6M18 10.8L21.4 7.4", 0.6) +
        L("M19.6 13.8C19.4 17 18.2 19.4 16.6 20.6", 0.9),
      16,
      12.4,
      0.95,
    ),
  ],
  // blue: the Fellowship's journey
  fish: [
    "blue",
    rot(
      -30,
      P("M4.6 12C7.6 7.4 13 5.8 18 8C19.6 8.8 21 9.8 22.4 11L26.8 7.6 25.2 12 26.8 16.4 22.4 13C21 14.2 19.6 15.2 18 16C13 18.2 7.6 16.6 4.6 12Z") +
        P("M11 7.6C12.6 5 15.6 4.2 18.4 4.8L17 7.8Z") +
        P("M13 16.4L15.4 19C16.4 18.6 17 17.6 17 16.4Z") +
        L("M10.2 8.8C11.4 10.6 11.4 13.4 10.2 15.2", 1) +
        K("M7.8 10.2A1 1 0 1 1 7.79 10.2Z") +
        L("M13.6 10.6C14.4 11.6 14.4 12.6 13.6 13.6M16.4 10.2C17.2 11.4 17.2 12.6 16.4 13.8M21.4 11.2C21.8 11.8 21.8 12.4 21.4 13", 0.7),
      15.4,
      12.6,
      0.9,
    ),
  ],
  unicorn: [
    "blue",
    rot(
      0,
    P("M9 21.8C8.4 17.6 9.2 13.8 11.4 10.8C12.2 9.6 12.6 8.2 12.4 6.6L14.2 7.8 15.6 4.2 17.4 7.6C21 8.2 24 10.8 25.6 14.6C26.2 16 25.6 17.6 24 17.8C22.4 18 21.2 17.2 20.2 16.6C18.8 16.4 18 17.4 18.2 19L18.8 21.8Z") +
      L("M13.4 9C11 11.6 10.2 15.2 10.6 21.4", 1) +
      L("M11.6 11.6L9.8 12M10.8 14.2L9 14.8M10.4 16.8L8.6 17.6M10.4 19.2L8.8 20", 0.7) +
      K("M18.4 10.8C19.2 10.2 20.2 10.6 20.4 11.6 19.4 12 18.6 11.8 18.4 10.8Z") +
      K("M23.8 15.8A.75 .75 0 1 1 23.79 15.8Z") +
      L("M17.8 17.6C18.2 15 19.6 13.6 21.6 13.4", 0.8) +
      L("M15.2 7.6L15.8 5.8", 0.6),
      16,
      12,
      0.95,
    ),
  ],
  // 'mug': the printed card list shows a rucksack for this link (Gollum - Cave -> Gollum - River), so a rucksack is drawn
  mug: [
    "blue",
    rot(
      0,
    P("M8 10.6C8 6.8 11 4.6 15 4.6S22 6.8 22 10.6V19.4C22 20.6 21 21.6 19.6 21.6H10.4C9 21.6 8 20.6 8 19.4Z") +
      S("M12.8 5C12.8 2.2 17.2 2.2 17.2 5", 1.4) +
      O("M22.2 10.2H24.6C25.6 10.2 26.2 11 26.2 12V19C26.2 20 25.6 20.6 24.6 20.6H22.2Z", 0.9) +
      L("M8.4 11.2C11 13.6 19 13.6 21.6 11.2", 1.1) +
      L("M15 12.8V17.2", 1.1) +
      L("M13.8 16.4H16.2V18.6H13.8Z", 0.8) +
      L("M10.6 19.2H19.4M23 15.4H25.4", 0.7),
      16,
      12,
      0.9,
    ),
  ],
  campfire: [
    "blue",
    rot(
      0,
    P("M16 1.8C17 5.4 21.6 7.4 21.6 12.6C21.6 15.8 19.2 18 16 18S10.4 15.8 10.4 12.6C10.4 10.2 11.6 8.6 12.8 7.4C13 9 13.6 10 14.6 10.4C14.2 7.4 14.8 4.6 16 1.8Z") +
      P("M9.8 17.6C7.6 16 7.2 13.2 8.4 10.6C8.8 12.4 9.8 13.6 10.8 14Z") +
      P("M22.2 17.6C24.4 15.8 24.8 12.8 23.4 10C23.2 12 22.4 13.4 21.4 14Z") +
      K("M16 9.4C17.4 11.4 18.6 12.6 18.6 14.6C18.6 16 17.4 17 16 17S13.4 16 13.4 14.6C13.4 13.4 14 12.6 14.8 12C15 12.8 15.4 13.2 16 13.4C15.8 12.2 15.6 11 16 9.4Z") +
      O("M5.8 20C5.8 18.6 7 17.6 8.4 17.6S11 18.6 11 20 10 21.8 8.4 21.8 5.8 21.2 5.8 20Z") +
      O("M21 20C21 18.6 22.2 17.6 23.6 17.6S26.2 18.6 26.2 20 25.2 21.8 23.6 21.8 21 21.2 21 20Z") +
      O("M9.4 20.4C9.4 18.8 10.8 17.8 12.4 17.8S15.2 18.8 15.2 20.4 14 22.2 12.4 22.2 9.4 21.8 9.4 20.4Z") +
      O("M16.8 20.4C16.8 18.8 18.2 17.8 19.6 17.8S22.6 18.8 22.6 20.4 21.4 22.2 19.6 22.2 16.8 21.8 16.8 20.4Z") +
      O("M13.2 20.6C13.2 19 14.6 18 16 18S18.8 19 18.8 20.6 17.6 22.4 16 22.4 13.2 22 13.2 20.6Z"),
      16,
      12,
      0.92,
    ),
  ],
  bedroll: [
    "blue",
    rot(
      -25,
      P("M8 6.6H21V17.4H8C6.6 17.4 5.6 15 5.6 12S6.6 6.6 8 6.6Z") +
        L("M10.8 6.4C10.2 9 10.2 15 10.8 17.6M15.4 6.4C14.8 9 14.8 15 15.4 17.6", 1.6) +
        O("M21 6.6C23.4 6.6 25.4 9 25.4 12S23.4 17.4 21 17.4 16.6 15 16.6 12 18.6 6.6 21 6.6Z", 0.9) +
        L("M21.2 12.2C21.2 11.4 22.2 11.4 22.2 12.2 22.2 13.4 20.4 13.6 20 12.2 19.6 10.4 21.6 9.6 23 10.6 24.4 11.8 24 14.8 21.6 15.4 19.4 15.8 18 14 18.2 11.6", 0.8),
      16,
      12,
      0.92,
    ),
  ],
  // yellow: treasure
  chest: [
    "yellow",
    rot(
      0,
    P("M6.4 9.8C6.4 6 10.6 3.6 16 3.6S25.6 6 25.6 9.8Z") +
      P("M6.4 10.8H25.6V20.8H6.4Z") +
      L("M10.6 4.8V20.8M21.4 4.8V20.8", 1.3) +
      O("M13.4 8.8H18.6V14.6L16 16.4 13.4 14.6Z", 1) +
      K("M16 10.2A1.1 1.1 0 1 1 15.99 10.2ZM15.4 11.6H16.6L17 14H15Z"),
      16,
      12,
      0.9,
    ),
  ],
};

export const CHAIN = Object.fromEntries(Object.entries(GLYPH).map(([key, [k, body]]) => [key, banner(k, key, body)]));

// The chaining symbol as a hanging banner (viewBox 32 x 44): the same pictogram on a longer banner that runs off the top.
// Used top-right of a card's header (what it gives) and under its band at the left (what makes it free).
export const tab = (sym) => {
  const key = /id="ch-g-(\w+)"/.exec(sym)[1];
  const k = /#ch-p-(\w+)"/.exec(sym)[1];
  return `<use href="#ch-t-${k}"/><g transform="translate(-1.6 9.65) scale(1.1)">${shadow(key)}<use href="#ch-g-${key}" ${paint(k)}/></g>`;
};
