// The five Skills as round medallions (32 x 32): ids i-ruse, i-strength, i-courage, i-knowledge, i-leadership.
// The finish of the cards: dark outer ring, glossy gold rim (light from the top left), a saturated disc with a soft
// radial gradient, a big white glyph with a soft shadow and a grey-blue shade towards the bottom right.

// A medallion: `disc` names the disc gradient (sk-<disc>), `sil` is the glyph's silhouette (shapes without a fill: drawn
// once as a shadow, once in white), `det` the interior lines and parts drawn on top.
export const medal = (disc, sil, det = "") =>
  `<circle cx="16" cy="16" r="15.8" fill="#1c0e05"/><circle cx="16" cy="16" r="15" fill="url(#sk-rim)"/><path d="M3.3 13.4A12.9 12.9 0 0 1 13.4 3.3" fill="none" stroke="#fffbe0" stroke-width=".8" stroke-linecap="round" opacity=".9"/><circle cx="16" cy="16" r="13.35" fill="#4e2406"/><circle cx="16" cy="16" r="12.85" fill="url(#sk-${disc})"/><path d="M4.4 13A11.8 11.8 0 0 1 27.6 13C21 10.4 11 10.4 4.4 13z" fill="url(#sk-spec)"/><g clip-path="url(#sk-clip)"><g transform="matrix(1.09 0 0 1.09 -1.44 -1.44)"><g fill="#000" opacity=".42" transform="translate(.45 .7)">${sil}</g><g fill="url(#sk-gl)">${sil}</g>${det}</g></g>`;

const LINE = `fill="none" stroke="#8394ad" stroke-width=".7" stroke-linecap="round" stroke-linejoin="round"`;

export const SKILL = {
  // Ruse: a mask split down the middle, the left half black with a white rim, the right half a white face whose
  // inner edge is a profile (brow, nose, lips, chin); an eye slit and a sly mouth.
  ruse: medal(
    "ruse",
    `<path d="M16 5.6C20.9 5.6 24 9 24 14.2 24 20 20.5 24.9 16.6 26.2L16.2 24.4C15.6 23.6 15.5 22.8 16 22.2L15.1 21.3 15.9 20.4 14.9 19.6 15.7 18.6 13.2 17.9C14 16.4 14.6 15.2 15.1 14.2 15.6 13.2 16 12.2 16 11.2z"/>`,
    `<path d="M16 5.6C11.1 5.6 8 9 8 14.2 8 20 11.5 24.9 16.6 26.2L16.2 24.4C15.6 23.6 15.5 22.8 16 22.2L15.1 21.3 15.9 20.4 14.9 19.6 15.7 18.6 13.2 17.9C14 16.4 14.6 15.2 15.1 14.2 15.6 13.2 16 12.2 16 11.2z" fill="#080a1c"/><path d="M16 5.6C11.1 5.6 8 9 8 14.2 8 20 11.5 24.9 16.6 26.2" fill="none" stroke="#f4f6fb" stroke-width="1.1"/><path d="M17.6 14.4C18.8 13.2 20.8 13 22.3 13.9 21 15.2 19.1 15.4 17.6 14.4z" fill="#080a1c"/><path d="M17.4 12.2Q19.6 11.2 22 12.1" ${LINE} stroke="#9aa8bf"/><path d="M17.4 21.4Q19.6 21.4 21.2 19.6" fill="none" stroke="#080a1c" stroke-width=".9" stroke-linecap="round"/><path d="M22.4 17.2Q21.6 21.6 18.2 24.4" ${LINE} opacity=".6"/>`,
  ),
  // Strength: a raised clenched fist, knuckles up, the thumb folded across, a cuffed wrist
  strength: medal(
    "strength",
    `<rect x="9.1" y="8.8" width="3.7" height="8" rx="1.85"/><rect x="12.5" y="7" width="3.7" height="9" rx="1.85"/><rect x="15.9" y="7.2" width="3.7" height="9" rx="1.85"/><rect x="19.3" y="8.7" width="3.4" height="8" rx="1.7"/><path d="M9.2 13H22.7L22.5 18.8Q21.8 21.6 20.2 21.8H11.8Q9.4 20.8 9.1 17.6z"/><path d="M8.1 17C7.6 14.6 9.6 13.6 11.6 14L17.6 15.1C19.6 15.5 19.7 18 17.8 18.4L11.6 19.1C9.8 19.2 8.4 18.6 8.1 17z"/><rect x="11.6" y="20.4" width="8.8" height="4.4"/><rect x="10.1" y="23.6" width="11.8" height="6" rx=".9"/>`,
    `<path d="M12.7 9.8V14.4M16.05 8.6V14.8M19.45 9.8V15M9.7 12.6Q11 13.3 12.3 12.6M13.1 11.6Q14.4 12.3 15.7 11.6M16.5 11.7Q17.8 12.4 19.1 11.7M19.8 12.5Q21 13.1 22.2 12.5M9.4 15.2C11 14.2 15.4 14.6 17.4 15.3 19 15.9 18.8 17.7 17.2 17.9L12.6 18.3M12 21.6Q16 22.6 20 21.6M10.2 24.1H21.8M13.4 24.6V29M16 24.6V29.4M18.6 24.6V29" ${LINE}/>`,
  ),
  // Courage: a white heart with a flame cut out of its lower right
  courage: medal(
    "courage",
    `<path d="M16 26C9.6 21.6 6.6 17.6 6.6 13.4 6.6 10.2 9 7.8 11.8 7.8 13.6 7.8 15.2 8.8 16 10.4 16.8 8.8 18.4 7.8 20.2 7.8 23 7.8 25.4 10.2 25.4 13.4 25.4 17.6 22.4 21.6 16 26z"/>`,
    `<path d="M15.6 25.9C13.2 23.6 13.2 20.6 15 18.6 15.2 20 15.9 20.6 16.6 20.9 16.4 18.4 17.6 16 20.2 14.6 19.7 16.4 20.4 17.6 21.6 18.4 22.6 17.6 23.2 16.4 23.4 15.2 24.4 16.8 24.6 18.6 24 20.2 22.2 22.6 18.8 24.6 15.6 25.9z" fill="url(#sk-courage)"/><path transform="matrix(1.3 0 0 1.3 -5.8 -7)" d="M17.4 24.4C16.4 23.2 16.4 21.6 17.4 20.8 17.8 21.8 18.6 22.4 19.4 22.4 19.2 20.6 20 19.2 21.2 18.4 21.2 19.6 21.8 20.4 22.4 20.6 22 22.2 20.2 23.6 17.4 24.4z" fill="url(#sk-gl)"/>`,
  ),
  // Knowledge: an open book, slightly tilted, page lines and a ribbon
  knowledge: medal(
    "knowledge",
    `<g transform="rotate(-9 16 16) translate(16.2 16.6) scale(.87) translate(-16 -16)"><path d="M5.6 11C9.6 9 13.4 9.2 16 11.2 18.6 9.2 22.4 9 26.4 11V23.2C22.4 21.4 18.6 21.6 16 23.6 13.4 21.6 9.6 21.4 5.6 23.2z"/><path d="M5.6 22.6V24.4C9.6 22.8 13.4 23 16 25 18.6 23 22.4 22.8 26.4 24.4V22.6z"/></g>`,
    `<g transform="rotate(-9 16 16) translate(16.2 16.6) scale(.87) translate(-16 -16)"><path d="M5.6 23.2C9.6 21.4 13.4 21.6 16 23.6 18.6 21.6 22.4 21.4 26.4 23.2M5.6 23.9C9.6 22.2 13.4 22.4 16 24.4 18.6 22.4 22.4 22.2 26.4 23.9M16 11.2V23.6M8 13.6Q11.4 12.4 14.2 13.8M8 16.2Q11.4 15 14.2 16.4M8 18.8Q11.4 17.6 14.2 19M17.8 13.8Q20.6 12.4 24 13.6M17.8 16.4Q20.6 15 24 16.2M17.8 19Q20.6 17.6 24 18.8" fill="none" stroke="#86a898" stroke-width=".6" stroke-linecap="round"/><path d="M19.6 22.2V28.4L20.7 27.2 21.8 28.4V21.8z" fill="#e9eef5" stroke="#86a898" stroke-width=".5" stroke-linejoin="round"/></g>`,
  ),
  // Leadership: a crown, three points topped with pearls, jewels on the band
  leadership: medal(
    "leadership",
    `<g transform="matrix(.92 0 0 .92 1.28 1.9)"><path d="M8.6 21.4L6.8 11.6 11.6 15.6 16 8.8 20.4 15.6 25.2 11.6 23.4 21.4z"/><rect x="8.2" y="20.6" width="15.6" height="3.8" rx="1"/><circle cx="6.7" cy="10.6" r="1.7"/><circle cx="16" cy="7.6" r="1.9"/><circle cx="25.3" cy="10.6" r="1.7"/><circle cx="11.6" cy="14.4" r="1.1"/><circle cx="20.4" cy="14.4" r="1.1"/></g>`,
    `<g transform="matrix(.92 0 0 .92 1.28 1.9)"><path d="M8.6 21.2H23.4M9.6 19.4L8.4 13.6M22.4 19.4L23.6 13.6M16 11.2V18" ${LINE}/><circle cx="12" cy="22.5" r="1" fill="url(#sk-leadership)"/><path d="M16 21.1L17.2 22.5 16 23.9 14.8 22.5z" fill="url(#sk-leadership)"/><circle cx="20" cy="22.5" r="1" fill="url(#sk-leadership)"/><path d="M16 13.2L17.4 16 16 18.8 14.6 16z" fill="url(#sk-leadership)" opacity=".9"/></g>`,
  ),
};

// The disc of each Skill: a soft radial gradient in user space (so a cut-out drawn in it matches the disc exactly).
const disc = (id, hi, mid, lo) =>
  `<radialGradient id="sk-${id}" gradientUnits="userSpaceOnUse" cx="13.6" cy="11" r="16.5"><stop offset="0" stop-color="${hi}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></radialGradient>`;

// Extra <defs> (gradients, filters) this module needs; ids must be page-unique and start with `sk-`.
export const DEFS =
  `<linearGradient id="sk-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset=".28" stop-color="#f7c948"/><stop offset=".62" stop-color="#e0901a"/><stop offset="1" stop-color="#8c4206"/></linearGradient>` +
  `<linearGradient id="sk-spec" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
  `<linearGradient id="sk-gl" gradientUnits="userSpaceOnUse" x1="9" y1="7" x2="23" y2="26"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#f6f4ef"/><stop offset="1" stop-color="#bfcadb"/></linearGradient>` +
  `<clipPath id="sk-clip"><circle cx="16" cy="16" r="12.85"/></clipPath>` +
  disc("ruse", "#2e3768", "#151a3c", "#05061a") +
  disc("strength", "#5cb2ee", "#2a7cc2", "#0e4880") +
  disc("courage", "#ff7a48", "#de4420", "#921a08") +
  disc("knowledge", "#4fc070", "#219050", "#0a5228") +
  disc("leadership", "#b36acc", "#7e349c", "#3e1256");
