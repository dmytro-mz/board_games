// The Race emblems (32 x 32): ids i-elves, i-ents, i-hobbits, i-humans, i-dwarves, i-wizards, i-eagle.
// As on the green cards: a carved ivory object, soft shading (light from the top left), a thin dark brown outline.

const OUT = "#3e2410"; // the outline
const SH = "#a98a5c"; // interior lines and shade
const IV = `fill="url(#rc-iv)" stroke="${OUT}" stroke-width="1.15" stroke-linejoin="round"`;
const LN = (w = 0.75, c = SH) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const HI = `fill="none" stroke="#fffdf6" stroke-width=".9" stroke-linecap="round" opacity=".9"`;

export const RACE = {
  // Elves: the phial of light, a round-bellied glass bottle with a stopper and a star shining inside
  elves:
    `<circle cx="16" cy="2.9" r="1.5" ${IV}/><path d="M13.6 8.4V5.6Q13.6 4.3 16 4.3T18.4 5.6V8.4z" ${IV}/><path d="M14.3 9.6H17.7V11.8C23 12.8 26 16.4 26 20.6 26 25.8 21.6 29.6 16 29.6S6 25.8 6 20.6C6 16.4 9 12.8 14.3 11.8z" ${IV}/><rect x="12.6" y="8.2" width="6.8" height="2" rx="1" ${IV}/>` +
    `<path d="M16 20.8m-7.4 0a7.4 7.4 0 1 0 14.8 0a7.4 7.4 0 1 0 -14.8 0" fill="url(#rc-glow)"/><path d="M16 14.4L17.1 19.7 22.4 20.8 17.1 21.9 16 27.2 14.9 21.9 9.6 20.8 14.9 19.7z" fill="#fffef4" stroke="#c4a25a" stroke-width=".5" stroke-linejoin="round"/>` +
    `<path d="M8.4 18.6Q9.2 15.2 12.6 13.6" ${HI}/><path d="M24.2 23.8Q22.6 27.8 17.6 28.6" ${LN(0.8)}/><path d="M15 10.4V12" ${LN(0.6)}/>`,
  // Ents: a maple leaf with veins, one side of the midrib in shade
  ents:
    `<path d="M16 1.8L17.9 6 20.3 4.9 19.9 10.4 23.2 7.1 24 9.3 27.4 8.6 26.3 12.4 29.8 13.4 26.4 16.4 27.6 18.6 22.2 19.4 22.6 22.2 17.4 20.6 16.8 23.4 17.2 29.8H14.8L15.2 23.4 14.6 20.6 9.4 22.2 9.8 19.4 4.4 18.6 5.6 16.4 2.2 13.4 5.7 12.4 4.6 8.6 8 9.3 8.8 7.1 12.1 10.4 11.7 4.9 14.1 6z" ${IV}/>` +
    `<path d="M16 3.6L17.9 6 20.3 4.9 19.9 10.4 23.2 7.1 24 9.3 27.4 8.6 26.3 12.4 29.8 13.4 26.4 16.4 27.6 18.6 22.2 19.4 22.6 22.2 17.4 20.6 16.8 23.4 16 23.4z" fill="${SH}" opacity=".28"/>` +
    `<path d="M16 4.6V29.4M16 21.6L9.4 14.2M16 21.6L22.6 14.2M16 21.6L11.6 20.4M16 21.6L20.4 20.4M16 13.2L12.8 9.6M16 13.2L19.2 9.6M12.4 17.4L8.6 17.2M19.6 17.4L23.4 17.2" ${LN(0.8)}/><path d="M7.4 11.4L9.4 14.2" ${HI}/>`,
  // Hobbits: a long curved pipe, the bowl smouldering, a curl of smoke
  hobbits:
    `<path d="M3.2 3.4C7.4 4.6 11.8 9.4 14.2 15.4 15.6 18.9 17.2 22.6 19.6 24.4" fill="none" stroke="${OUT}" stroke-width="3.5" stroke-linecap="round"/><path d="M3.2 3.4C7.4 4.6 11.8 9.4 14.2 15.4 15.6 18.9 17.2 22.6 19.6 24.4" fill="none" stroke="url(#rc-iv)" stroke-width="1.9" stroke-linecap="round"/><path d="M4.4 3.6C8 5.4 11.4 9.4 13.4 14" ${HI} stroke-width=".55"/>` +
    `<path d="M19.6 14.8H28.4L27.8 23.6C27.4 27.4 25.6 29.4 22.8 29.4 20.2 29.4 18.8 27.2 18.8 24.4 18.8 20.4 19 17.6 19.6 14.8z" ${IV}/><ellipse cx="24" cy="14.8" rx="4.4" ry="1.6" fill="#5a3416" stroke="${OUT}" stroke-width="1"/><ellipse cx="24" cy="15" rx="2.6" ry=".8" fill="#ff9a3a" opacity=".85"/><path d="M20.6 17.6Q20.2 22.6 22.4 27.2" ${HI}/><path d="M27 18.4Q26.8 24.4 24.4 27.6" ${LN(0.8)}/>` +
    `<path d="M24.2 12.6C22.4 11 25.6 9.6 24 7.8S25.4 4.8 26.8 3.6" fill="none" stroke="${OUT}" stroke-width="2.1" stroke-linecap="round" opacity=".5"/><path d="M24.2 12.6C22.4 11 25.6 9.6 24 7.8S25.4 4.8 26.8 3.6" fill="none" stroke="#e8eef4" stroke-width="1.1" stroke-linecap="round"/>`,
  // Humans: a war horn, the flared bell open at the left, two bands, the mouthpiece up at the right, a strap
  humans:
    `<path d="M2.6 10.6C2.6 19.4 8.4 27.6 16.6 27.6 23.2 27.6 27.6 20.6 28.4 6.2L25.6 6C24.8 16.2 21.8 22 16.8 22 12.6 22 10.6 17.6 13.6 12.4z" ${IV}/><path d="M3.4 16C4.6 22.8 9.6 27 16.6 27 21.8 27 25.6 22.6 27.2 14.2 25.4 20.4 21.6 24.6 16.6 24.6 10.6 24.6 6.4 21.6 3.4 16z" fill="${SH}" opacity=".35"/><path d="M4.4 15.8Q6.4 24.6 15 26.4" ${HI}/>` +
    `<path d="M3.6 18.6L12.6 16.6M24.6 23.6L22 18.4M27.9 12.4L25.2 12.2" fill="none" stroke="${OUT}" stroke-width="2.6"/><path d="M3.8 18.6L12.4 16.7M24.4 23.4L22.1 18.6M27.7 12.4L25.4 12.2" fill="none" stroke="#e2bf6e" stroke-width="1.3"/>` +
    `<ellipse cx="8.1" cy="11.5" rx="5.6" ry="3" transform="rotate(10 8.1 11.5)" ${IV}/><ellipse cx="8.2" cy="11.7" rx="3.9" ry="1.8" transform="rotate(10 8.2 11.7)" fill="#5a3618"/><path d="M5 10.3Q7.6 9.4 10.6 10.2" ${HI} stroke-width=".6"/>` +
    `<path d="M25.2 6.2L24.6 3.4H29.4L28.8 6.4z" ${IV}/><ellipse cx="27" cy="3.4" rx="2.4" ry=".9" ${IV}/>`,

  // Dwarves: a warhammer, a heavy head with a carved rune, a bound grip and a pommel
  dwarves:
    `<g transform="translate(-.6 .9) rotate(38 16 16)"><path d="M14.5 13.4H17.5V27.8H14.5z" ${IV}/><path d="M17.5 14V27.6" ${LN(0.9)}/><rect x="13.3" y="27.6" width="5.4" height="2.8" rx="1.3" ${IV}/><path d="M14.5 19.6H17.5M14.5 21.6H17.5M14.5 23.6H17.5M14.5 25.6H17.5" ${LN(0.8, "#8a6a40")}/><rect x="13.5" y="12.4" width="5" height="2.4" rx=".8" ${IV}/>` +
    `<path d="M6.6 2.8H25.4L26.8 4.4V11.4L25.4 13H6.6L5.2 11.4V4.4z" ${IV}/><path d="M6.6 2.8H10V13H6.6L5.2 11.4V4.4zM22 2.8H25.4L26.8 4.4V11.4L25.4 13H22z" fill="${SH}" opacity=".4"/><path d="M10 3V12.8M22 3V12.8" ${LN(0.9)}/>` +
    `<path d="M13.6 4.8L16 7.6 18.4 4.8M16 7.6V11.4M13.8 9.6H18.2" fill="none" stroke="#5a3a1a" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/><path d="M11 4.2H21" ${HI}/></g>`,

  // Wizards: a crystal ball on a small stand, a swirl of mist inside and a glassy highlight
  wizards:
    `<path d="M10.2 28.8L11.8 23.6H20.2L21.8 28.8z" ${IV}/><path d="M9 28.4H23Q23.6 28.4 23.6 29.2V29.6H8.4V29.2Q8.4 28.4 9 28.4z" ${IV}/><circle cx="16" cy="13.6" r="11" fill="url(#rc-orb)" stroke="${OUT}" stroke-width="1.15"/>` +
    `<path d="M9.4 17.2C11.6 20.6 17.8 20.6 19.6 16.8 21 13.6 17.6 11 15.2 12.8 13.4 14.2 15 16.6 17 15.6" ${LN(0.9, "#a9b9c8")} opacity=".6"/><ellipse cx="11.6" cy="8.8" rx="3.6" ry="2.2" transform="rotate(-35 11.6 8.8)" fill="#fff" opacity=".9"/><circle cx="21.4" cy="19.6" r=".9" fill="#fff" opacity=".8"/><path d="M8.8 22Q16 26.2 23.2 22" ${LN(0.8)}/>`,
  // Eagle: a great eagle displayed, wings swept up with long flight feathers, a fanned tail, the head in profile
  eagle:
    `<path d="M17.8 11.2C20.2 7.4 24.4 4 29.8 2.4L26.8 6.6 31 7.4 27.6 11 30.8 13 26.8 14.8 28.6 17.8 23.4 18.4 22.6 20.6 18.6 19.6z" ${IV}/><path d="M14.2 11.2C11.8 7.4 7.6 4 2.2 2.4L5.2 6.6 1 7.4 4.4 11 1.2 13 5.2 14.8 3.4 17.8 8.6 18.4 9.4 20.6 13.4 19.6z" ${IV}/>` +
    `<path d="M18.4 14Q22.4 10.4 26.8 6.6M18.6 16.6Q23 13.6 27.6 11M18.8 18.6Q23.2 16.4 26.8 14.8M13.6 14Q9.6 10.4 5.2 6.6M13.4 16.6Q9 13.6 4.4 11M13.2 18.6Q8.8 16.4 5.2 14.8" ${LN(0.75)}/><path d="M12.4 11.2C10.4 8.4 7.6 6 4.4 4.4" ${HI}/>` +
    `<path d="M13.6 23.4L11 30.2 13.4 29.4 14.6 30.8 16 29.6 17.4 30.8 18.6 29.4 21 30.2 18.4 23.4z" ${IV}/><path d="M14.4 25.6L13.4 29.2M16 25.8V29.4M17.6 25.6L18.6 29.2" ${LN(0.7)}/>` +
    `<path d="M16 8.4C18.8 8.4 19.8 10.8 19.6 13.6 19.4 17.6 19 21.6 18 24.2 17.4 25.8 14.6 25.8 14 24.2 13 21.6 12.6 17.6 12.4 13.6 12.2 10.8 13.2 8.4 16 8.4z" ${IV}/><path d="M14.4 14.4Q16 15.6 17.6 14.4M14.4 17.2Q16 18.4 17.6 17.2M14.6 20Q16 21.2 17.4 20" ${LN(0.7)}/>` +
    `<path d="M18.6 10.6C18.8 7 18.4 4.4 15.6 3.4 13.8 2.8 12.4 3.6 11.4 4.8L11.2 8.4C11.8 9.8 12.8 10.8 14.6 11.4z" ${IV}/><path d="M11.8 4.6C9.6 4.2 7.8 5.4 7.4 7.4 7.3 8.2 7.6 9 8.2 9.4 8.3 8.6 8.8 8 9.6 8.1L11.6 8.8z" fill="url(#rc-beak)" stroke="${OUT}" stroke-width=".9" stroke-linejoin="round"/><path d="M11.4 5.4L15.2 5.9" ${LN(1, OUT)}/><circle cx="13.6" cy="6.9" r=".75" fill="${OUT}"/><path d="M16.6 8.4Q17.4 6.6 16.8 4.8" ${LN(0.6)}/>`,

};

// Extra <defs> this module needs; ids must be page-unique and start with `rc-`.
export const DEFS =
  `<linearGradient id="rc-iv" gradientUnits="userSpaceOnUse" x1="5" y1="3" x2="26" y2="29"><stop offset="0" stop-color="#fffbef"/><stop offset=".45" stop-color="#f1e3c2"/><stop offset="1" stop-color="#c7a874"/></linearGradient>` +
  `<radialGradient id="rc-orb" cx=".38" cy=".34" r=".72"><stop offset="0" stop-color="#fffdf6"/><stop offset=".55" stop-color="#ece0c4"/><stop offset=".9" stop-color="#c6a979"/><stop offset="1" stop-color="#e2cfa6"/></radialGradient>` +
  `<radialGradient id="rc-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbe2"/><stop offset=".5" stop-color="#fff6c8" stop-opacity=".7"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></radialGradient>` +
  `<linearGradient id="rc-beak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6d27a"/><stop offset="1" stop-color="#c8862a"/></linearGradient>`;
