// Every icon of the game as an original SVG <symbol> on a 24 x 24 grid, in one hidden <svg> (installIcons), so a card is
// only a handful of <use>s. Resources are coloured discs; science, chaining and Progress glyphs are line drawings.

const ST = 'stroke-linecap="round" stroke-linejoin="round"';
const line = (d, w = 1.8, c = "currentColor") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${ST}/>`;
const solid = (d, c = "currentColor") => `<path d="${d}" fill="${c}"/>`;
const disc = (c, body) => `<circle cx="12" cy="12" r="11" fill="${c}" stroke="#0006" stroke-width="1"/><circle cx="12" cy="12" r="9.6" fill="none" stroke="#fff4" stroke-width=".8"/>${body}`;

export const RESOURCE = {
  c: disc("#c4552a", `<g fill="#f6b890" stroke="#6e2a10" stroke-width=".8" ${ST}><path d="M5 15.5h6.2v3.6H5zM12.8 15.5H19v3.6h-6.2zM8.9 10.6h6.2v3.6H8.9z"/></g>`),
  w: disc("#4d7a31", `<g fill="#d3a15f" stroke="#5a3715" stroke-width=".8"><circle cx="8.6" cy="15" r="3.2"/><circle cx="15.4" cy="15" r="3.2"/><circle cx="12" cy="9.4" r="3.2"/></g><g fill="none" stroke="#7c5424" stroke-width=".7"><circle cx="8.6" cy="15" r="1.5"/><circle cx="15.4" cy="15" r="1.5"/><circle cx="12" cy="9.4" r="1.5"/></g>`),
  s: disc("#7b838d", `<path d="M4.5 17.5l2.8-7h9.4l2.8 7zM8.4 10.5l1.8-3h3.6l1.8 3" fill="#dde1e6" stroke="#3a3f47" stroke-width=".9" ${ST}/><path d="M8 14h8" stroke="#3a3f47" stroke-width=".7"/>`),
  g: disc("#2f8fc8", `<path d="M10 5.5h4v4l3.8 7.3a1.8 1.8 0 0 1-1.6 2.7H7.8a1.8 1.8 0 0 1-1.6-2.7L10 9.5z" fill="#dff3ff" stroke="#124d70" stroke-width=".9" ${ST}/><path d="M8.3 15.4h7.4" stroke="#2f8fc8" stroke-width="1.4"/>`),
  p: disc("#c39254", `<path d="M7 6.5h9.5a1.8 1.8 0 0 1 1.8 1.8V17H8.8A1.8 1.8 0 0 1 7 15.2z" fill="#f8e8c2" stroke="#62421a" stroke-width=".9" ${ST}/><path d="M7 6.5a1.8 1.8 0 0 0 0 3.6h2M10 11.5h5M10 14h5" fill="none" stroke="#62421a" stroke-width=".8" ${ST}/>`),
};

export const SCIENCE = {
  globe: `<g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="8"/><ellipse cx="12" cy="12" rx="3.4" ry="8"/><ellipse cx="12" cy="12" rx="8" ry="3"/><path d="M12 2.5v19M4 6l16 12" stroke-width="1"/></g>`,
  wheel: `<g fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/><path d="M12 3.5v6.3M12 14.2v6.3M3.5 12h6.3M14.2 12h6.3M6 6l4.4 4.4M13.6 13.6L18 18M18 6l-4.4 4.4M10.4 13.6L6 18"/></g>`,
  sundial: `<g fill="none" stroke="currentColor" stroke-width="1.6" ${ST}><path d="M3 19h18l-6.5-7.5z"/><path d="M10 19L10 6.5"/><path d="M10 6.5l3.5 4.2"/><path d="M6 19v2h12v-2" stroke-width="1.2"/></g>`,
  mortar: `<g fill="none" stroke="currentColor" stroke-width="1.7" ${ST}><path d="M4.5 11h15a7.5 7.5 0 0 1-15 0z"/><path d="M9 20.5h6"/><path d="M13 9.5l5.5-6.5"/><path d="M17 4.5l2 1.8" /></g>`,
  square: `<g fill="none" stroke="currentColor" stroke-width="1.7" ${ST}><path d="M12 3.5L4 20.5h16z"/><path d="M7.7 15h8.6"/><path d="M12 15v5"/><circle cx="12" cy="9.5" r="1.1" fill="currentColor"/></g>`,
  quill: `<g fill="none" stroke="currentColor" stroke-width="1.6" ${ST}><path d="M20 3.5C11 4 7.5 9 6.5 16l-2 4 4-2c7-1 11.5-5 11.5-14.500z" fill="currentColor" fill-opacity=".25"/><path d="M6.5 17.5L16 8"/><path d="M13 20.5h7"/></g>`,
  law: `<g fill="none" stroke="currentColor" stroke-width="1.6" ${ST}><path d="M12 4v15M7 20h10M5 7.5h14"/><path d="M5 7.5l-2.8 6.5a3 3 0 0 0 5.6 0zM19 7.5l-2.8 6.5a3 3 0 0 0 5.6 0z"/></g>`,
};

export const CHAIN = {
  horseshoe: line("M7 20.5V11a5 5 0 0 1 10 0v9.500", 3.2),
  sword: line("M5.500 18.500L18 6M14.500 5.500h4v4M7 14.500l3.500 3.500M4 21l2.500-2.500", 2),
  tower: solid("M5 20.500V8h3.300v3h2.200V8h3v3h2.200V8H19v12.500zM11 20.500v-4.500h2v4.500", "currentColor"),
  book: `<path d="M3.500 6c3-1.200 6-1 8.500 1 2.500-2 5.500-2.200 8.500-1v13c-3-1.200-6-1-8.500 1-2.500-2-5.500-2.200-8.500-1z" fill="none" stroke="currentColor" stroke-width="1.8" ${ST}/>${line("M12 7v13", 1.6)}`,
  gear: `<circle cx="12" cy="12" r="7.500" fill="none" stroke="currentColor" stroke-width="3.400" stroke-dasharray="3.100 2.370"/><circle cx="12" cy="12" r="5.200" fill="none" stroke="currentColor" stroke-width="1.900"/>`,
  mask: `${line("M4.500 5.500h15v6.500a7.500 7.500 0 0 1-15 0z", 1.9)}<path d="M8 10.500q1.500-1.300 3 0M13 10.500q1.500-1.300 3 0" fill="none" stroke="currentColor" stroke-width="1.600" ${ST}/>${line("M8.500 15.500q3.500 3 7 0", 1.700)}`,
  moon: solid("M16.500 3.500a9 9 0 1 0 4 15.500A8 8 0 0 1 16.500 3.500z"),
  drop: solid("M12 2.500C8.200 8 5.500 11.500 5.500 15.200a6.500 6.500 0 0 0 13 0C18.500 11.500 15.800 8 12 2.500z"),
  vase: solid("M9 3.500h6v2.200c4.200 2 4.200 7.300 0 10.300v3.500H9V16C4.800 13 4.800 7.700 9 5.700z"),
  barrel: `<path d="M7 4h10c2.500 4.500 2.500 11.500 0 16H7C4.500 15.500 4.500 8.500 7 4z" fill="currentColor"/><path d="M5.200 9h13.600M5.200 15h13.600" stroke="#0006" stroke-width="1.300"/>`,
  target: `<g fill="none" stroke="currentColor"><circle cx="12" cy="12" r="9" stroke-width="1.800"/><circle cx="12" cy="12" r="5.200" stroke-width="1.800"/></g><circle cx="12" cy="12" r="2" fill="currentColor"/>`,
  helmet: `${solid("M4.500 16a7.500 7.500 0 0 1 15 0v4.500h-4.200V17h-6.600v3.500H4.500z")}${line("M12 3c3 0 4.500 1.500 4.500 4", 1.800)}`,
  harp: `${line("M6.500 4.500c-.5 9 2 13.500 6 13.500s6.500-4.500 6-13.500", 1.900)}${line("M9.500 5v10M12.500 5v12M15.500 5v10M12 18v3M8.500 21h7", 1.600)}`,
  lamp: `${solid("M3.500 13.500h11.500l4.500-3.500-1.500 6.200a6 6 0 0 1-5.800 4.300H9.200a5.500 5.500 0 0 1-5.700-5.500z")}${line("M18.500 9.500c1.500-1.500 1.500-3.500 0-5", 1.700)}`,
  pillar: `${line("M8.500 4.500h8M9 4.500a3.300 3.300 0 0 0-3.300 3.300M16 4.500a3.300 3.300 0 0 1 3.300 3.300", 1.800)}${line("M9.500 8v11M14.500 8v11M6.500 19.500h11M7 21h10", 1.800)}`,
  sun: `<circle cx="12" cy="12" r="4.300" fill="currentColor"/>${line("M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100", 1.800)}`,
  portico: `${solid("M2.500 9.200L12 3.500l9.500 5.700z")}${line("M5 11v8M9.500 11v8M14.500 11v8M19 11v8M2.500 21h19", 1.900)}`,
};

export const TOKEN = {
  agriculture: `${line("M12 21.500V9", 1.700)}${line("M12 9C9 8.500 8 6.500 8 4c3 0 4 2.300 4 5M12 9c3-.5 4-2.500 4-5-3 0-4 2.300-4 5M12 14c-3-.5-4-2.500-4-5 3 0 4 2.300 4 5M12 14c3-.5 4-2.500 4-5-3 0-4 2.300-4 5", 1.500)}`,
  architecture: `${line("M4 21V11a8 8 0 0 1 16 0v10M8.500 21V12a3.500 3.500 0 0 1 7 0v9", 1.800)}${line("M2.500 21h19", 1.800)}`,
  economy: `${line("M4.500 8.500h12.500l-3-3M19.500 15.500H7l3 3", 1.900)}<circle cx="12" cy="12" r="2.200" fill="currentColor"/>`,
  law: SCIENCE.law,
  masonry: `<g fill="none" stroke="currentColor" stroke-width="1.700" ${ST}><path d="M3 6.500h18v4.500H3zM3 11h8.500v4.500H3zM12.500 11H21v4.500h-8.500zM3 15.500h18V20H3z"/></g>`,
  mathematics: `${line("M4.500 7.500h15M9 7.500c0 6-1 10.500-3.200 13M15.500 7.500c0 6 0 10.500 2.200 13", 2)}`,
  philosophy: `<g fill="none" stroke="currentColor" stroke-width="1.800"><ellipse cx="12" cy="12" rx="4.800" ry="6"/><path d="M12 2.500v19" ${ST}/></g>`,
  strategy: `${line("M5 5l14 14M19 5L5 19", 2)}${line("M3.500 8.500L8.500 3.500M20.500 8.500L15.500 3.500", 2)}`,
  theology: `${line("M12 14.500V22M7.500 18h9", 2)}${line("M12 14.500c-4.200-1-4.200-9 0-9s4.200 8 0 9z", 1.900)}`,
  urbanism: `${line("M3 20.500V11.500l4-3 4 3v9M11 20.500V7.500l5-4 5 4v13M2 20.500h20", 1.700)}`,
};

export const MISC = {
  coin: `<circle cx="12" cy="12" r="11" fill="#f0c33c" stroke="#7a5410" stroke-width="1"/><circle cx="12" cy="12" r="8.800" fill="#ffdf6e" stroke="#c99a1d" stroke-width="1"/>`,
  shield: `<circle cx="12" cy="12" r="11" fill="#b8301f" stroke="#2a0a05" stroke-width="1"/><circle cx="12" cy="12" r="9.200" fill="none" stroke="#f2c97c" stroke-width=".9"/><g stroke="#f6e7c4" stroke-width="1.700" ${ST}><path d="M7 6.500l10 10.500M17 6.500L7 17"/><path d="M5.800 8l2.200-2.200M18.200 8l-2.200-2.200"/></g>`,
  laurel: `<circle cx="12" cy="12" r="11" fill="#2f6b3c" stroke="#0e2a16" stroke-width="1"/><circle cx="12" cy="12" r="8.200" fill="#e9f3e2" stroke="#8fc08f" stroke-width=".8"/><g fill="none" stroke="#2f6b3c" stroke-width="1.100" ${ST}><path d="M5.200 14.500c-1.500-3-1-6 1.200-8.500M18.800 14.500c1.500-3 1-6-1.200-8.500"/></g>`,
  cardcol: `<rect x="5" y="2.500" width="14" height="19" rx="2.200" fill="currentColor" stroke="#0007" stroke-width="1.100"/><rect x="7.200" y="5" width="9.600" height="4.500" rx="1" fill="#fff3"/>`,
  wonder: `<path d="M2.500 20.500L12 4l9.500 16.500z" fill="#e9c363" stroke="#7a5410" stroke-width="1.200" ${ST}/><path d="M12 4v16.500M7 12.500h10" stroke="#7a5410" stroke-width=".9"/>`,
  again: `<g fill="none" stroke="currentColor" stroke-width="2" ${ST}><path d="M19.500 12a7.500 7.500 0 0 1-13 5M4.500 12a7.500 7.500 0 0 1 13-5"/><path d="M17.500 3v4.500H13M6.500 21v-4.500H11"/></g>`,
  trash: `<g fill="none" stroke="currentColor" stroke-width="1.700" ${ST}><path d="M5 7h14l-1.200 13.500H6.200zM3.500 7h17M9.500 7V4h5v3M10 11v6M14 11v6"/></g>`,
  cards: `<g stroke="#0007" stroke-width="1"><rect x="3" y="5" width="12" height="16" rx="2" fill="#7a5a30" transform="rotate(-10 9 13)"/><rect x="9" y="3" width="12" height="16" rx="2" fill="#a07d44" transform="rotate(8 15 11)"/></g>`,
  eye: `<g fill="none" stroke="currentColor" stroke-width="1.700" ${ST}><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></g>`,
  crown: solid("M3 18.500l1.500-10 5 4.500L12 5.500l2.500 7.500 5-4.500 1.500 10z"),
  quest: `<path d="M5 3.500h14v11L12 20.500l-7-6z" fill="none" stroke="currentColor" stroke-width="1.700" ${ST}/>`,
};

export const symbols = () => {
  const out = [];
  const add = (id, body) => out.push(`<symbol id="wd-${id}" viewBox="0 0 24 24">${body}</symbol>`);
  for (const [k, v] of Object.entries(RESOURCE)) add(`res-${k}`, v);
  for (const [k, v] of Object.entries(SCIENCE)) add(`sci-${k}`, v);
  for (const [k, v] of Object.entries(CHAIN)) add(`chain-${k}`, v);
  for (const [k, v] of Object.entries(TOKEN)) add(`tok-${k}`, v);
  for (const [k, v] of Object.entries(MISC)) add(k, v);
  return out.join("");
};

let installed = false;
export function installIcons() {
  if (installed) return;
  installed = true;
  const holder = document.createElement("div");
  holder.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">${symbols()}</svg>`;
  document.body.prepend(holder.firstChild);
}

/** `<svg class="ic …"><use href="#wd-name"/></svg>` as a string, for innerHTML-free building: see `ic` in art.js. */
export const NS = "http://www.w3.org/2000/svg";
export function ic(name, cls = "") {
  const el = document.createElementNS(NS, "svg");
  el.setAttribute("class", `ic ic-${name.replace(/[^a-z]/g, "")} ${cls}`.trim());
  el.setAttribute("viewBox", "0 0 24 24");
  el.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(NS, "use");
  use.setAttribute("href", `#wd-${name}`);
  el.append(use);
  return el;
}
