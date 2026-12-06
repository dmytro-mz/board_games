// Our own little animals, drawn flat in about a 60 x 50 box around the origin, facing right. Each is a string of SVG
// markup; `place` (scenes.js) moves, scales and mirrors it into a scene.

const eye = (x, y, r = 2.2, c = "#1c1c1c") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x + r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.35}" fill="#fff"/>`;

export const A = {
  // ---------------------------------------------------------------- water and shore
  crocodile: `
    <path d="M-26 3 C-40 5 -50 3 -58 9 C-48 12 -36 12 -22 9 Z" fill="#5b7f32"/>
    <path d="M-30 4 C-22 -7 -8 -9 4 -7 L26 -6 C32 -6 36 -3 36 0 L36 3 C31 5 24 5 19 4 L-2 7 C-12 9 -22 9 -30 4 Z" fill="#6f9a3a"/>
    <path d="M-20 5 C-8 8 8 7 24 3 L24 6 C8 10 -10 11 -22 8 Z" fill="#d3e29a"/>
    <path d="M-24 -6 l3 -5 l3 5 M-15 -8 l3 -5 l3 5 M-6 -8 l3 -5 l3 5 M3 -8 l3 -5 l3 5" fill="#4a6c25" stroke="#4a6c25" stroke-width="1"/>
    <path d="M22 3 l2 4 l2 -4 l2 4 l2 -4 l2 4" fill="#fff"/>
    <ellipse cx="19" cy="-6" rx="4" ry="3.2" fill="#6f9a3a" stroke="#4a6c25" stroke-width="1"/>${eye(19.5, -6, 2.2, "#222")}<circle cx="19.5" cy="-6" r="2.2" fill="#ffd84a"/><rect x="19" y="-8" width="1.4" height="4" fill="#222"/>
    <circle cx="33" cy="-2" r="1" fill="#2c4416"/>`,
  stingray: `
    <path d="M0 -17 C16 -15 30 -4 32 5 C21 2 12 7 0 18 C-12 7 -21 2 -32 5 C-30 -4 -16 -15 0 -17 Z" fill="#4f78b3"/>
    <path d="M0 -17 C10 -15 22 -8 28 0 C18 -4 8 -6 0 -6 C-8 -6 -18 -4 -28 0 C-22 -8 -10 -15 0 -17 Z" fill="#6f95c9" opacity=".7"/>
    <path d="M0 16 C3 28 -3 38 -10 46" stroke="#3a5a90" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="-14" cy="2" r="2.2" fill="#a9c6ea"/><circle cx="12" cy="4" r="2.6" fill="#a9c6ea"/><circle cx="-4" cy="8" r="1.8" fill="#a9c6ea"/><circle cx="6" cy="-3" r="1.8" fill="#a9c6ea"/>
    ${eye(-6, -9, 2.4)}${eye(6, -9, 2.4)}`,
  hippopotamus: `
    <ellipse cx="-8" cy="4" rx="29" ry="17" fill="#8a7ca4"/>
    <path d="M10 -4 C12 -17 30 -17 35 -7 C41 2 40 14 31 17 L16 17 C9 14 6 5 10 -4 Z" fill="#9b8db6"/>
    <ellipse cx="15" cy="-14" rx="3.4" ry="4.6" fill="#7a6c94"/><ellipse cx="26" cy="-15" rx="3.4" ry="4.6" fill="#7a6c94"/>
    <circle cx="35" cy="-2" r="1.8" fill="#4d4263"/><circle cx="29" cy="-3" r="1.8" fill="#4d4263"/>
    ${eye(21, -7, 2.4)}
    <path d="M13 10 C22 13 32 12 38 9" stroke="#5e5278" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M30 11 l1.5 4 l1.5 -4" fill="#fff"/>
    <path d="M-30 -2 C-24 -12 -12 -14 -4 -12" stroke="#a79ac0" stroke-width="3" fill="none" opacity=".6"/>`,
  otter: `
    <path d="M-34 6 C-40 4 -46 8 -50 4 C-44 12 -36 12 -30 10 Z" fill="#6d4526"/>
    <ellipse cx="-8" cy="4" rx="28" ry="11" fill="#7c5030" transform="rotate(-6 -8 4)"/>
    <ellipse cx="-6" cy="2" rx="21" ry="6.5" fill="#d9b88a" transform="rotate(-6 -6 2)"/>
    <circle cx="22" cy="-3" r="9.5" fill="#8a5a35"/>
    <ellipse cx="29" cy="-1" rx="5.5" ry="4.6" fill="#e6c9a0"/><ellipse cx="33" cy="-3" rx="2.4" ry="1.8" fill="#2c1b10"/>
    ${eye(21, -6, 1.9)}<circle cx="15" cy="-10" r="3" fill="#7c5030"/>
    <path d="M30 0 l9 -2 M30 2 l9 3 M29 -1 l8 -6" stroke="#fff" stroke-width=".9" opacity=".8"/>
    <ellipse cx="6" cy="-8" rx="5" ry="3" fill="#7c5030" transform="rotate(-30 6 -8)"/><ellipse cx="14" cy="-9" rx="4" ry="2.6" fill="#8a5a35" transform="rotate(-20 14 -9)"/>
    <path d="M-20 14 C-10 17 6 17 16 13" stroke="#cbe7ee" stroke-width="2" fill="none" opacity=".7"/>`,
  frog: `
    <ellipse cx="0" cy="14" rx="30" ry="7" fill="#2f8b63"/>
    <path d="M-20 12 C-26 -2 -14 -18 2 -16 C18 -14 26 0 22 12 C14 15 -12 15 -20 12 Z" fill="#79b83d"/>
    <path d="M-14 12 C-10 4 10 4 16 12 C8 15 -8 15 -14 12 Z" fill="#d5e88c"/>
    <circle cx="-9" cy="-16" r="6.4" fill="#79b83d"/><circle cx="9" cy="-16" r="6.4" fill="#79b83d"/>
    <circle cx="-9" cy="-17" r="4.4" fill="#fff6c8"/><circle cx="9" cy="-17" r="4.4" fill="#fff6c8"/>
    <ellipse cx="-9" cy="-17" rx="1.6" ry="3.2" fill="#1c1c1c"/><ellipse cx="9" cy="-17" rx="1.6" ry="3.2" fill="#1c1c1c"/>
    <path d="M-12 -4 C-5 1 5 1 12 -4" stroke="#3d6e1c" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M-22 12 C-30 8 -34 14 -30 18 C-26 18 -22 16 -18 14 Z M22 12 C30 8 34 14 30 18 C26 18 22 16 18 14 Z" fill="#6aa832"/>
    <circle cx="-4" cy="-9" r="1" fill="#3d6e1c"/><circle cx="4" cy="-9" r="1" fill="#3d6e1c"/>`,
  duck: `
    <path d="M-30 -4 C-38 -12 -34 -20 -28 -22 C-28 -14 -24 -8 -20 -6 Z" fill="#5d4a2c"/>
    <path d="M-30 0 C-30 -12 -14 -14 0 -12 C14 -10 22 -4 22 4 C22 12 10 16 -6 16 C-22 16 -30 10 -30 0 Z" fill="#a98a5d"/>
    <path d="M-26 6 C-18 10 4 12 16 8 C12 14 -6 18 -20 14 Z" fill="#f4efe0"/>
    <path d="M-14 -4 C-6 -10 8 -8 12 2 C4 4 -8 4 -14 -4 Z" fill="#7a613b"/><path d="M-10 -2 C-2 -6 6 -5 9 1" stroke="#c9ae7e" stroke-width="1.4" fill="none"/>
    <path d="M12 -6 C12 -20 22 -24 28 -18 C32 -12 28 -6 22 -4 Z" fill="#1f8a58"/><path d="M12 -6 C14 -4 20 -2 24 -4 L22 -2 C16 0 12 -2 12 -6 Z" fill="#f4efe0"/>
    <path d="M26 -16 C32 -17 38 -14 38 -12 C34 -9 30 -10 26 -10 Z" fill="#f5b52c"/>
    ${eye(23, -15, 1.8)}`,
  flamingo: `
    <path d="M-2 10 L-6 46 M4 10 L8 46" stroke="#e86f8a" stroke-width="2.4" stroke-linecap="round"/><path d="M-6 46 l-6 2 M8 46 l6 2" stroke="#e86f8a" stroke-width="2" stroke-linecap="round"/>
    <path d="M-22 4 C-22 -10 -4 -14 10 -10 C22 -6 22 10 8 14 C-6 18 -22 14 -22 4 Z" fill="#f48aa3"/>
    <path d="M-14 -2 C-6 -8 8 -6 14 2 C4 4 -8 4 -14 -2 Z" fill="#ec6a89"/><path d="M-22 4 C-30 6 -34 0 -32 -4 C-26 -2 -22 -2 -22 -2 Z" fill="#f48aa3"/>
    <path d="M10 -8 C20 -14 8 -28 16 -36 C20 -40 26 -38 24 -33" stroke="#f48aa3" stroke-width="5.4" fill="none" stroke-linecap="round"/>
    <circle cx="24" cy="-34" r="4.6" fill="#f48aa3"/><path d="M26 -37 C34 -36 36 -30 33 -28 C31 -31 28 -32 25 -31 Z" fill="#f7ede4"/><path d="M31 -34 C34 -33 35 -30 33 -28 L30 -29 Z" fill="#1c1c1c"/>
    ${eye(23, -35, 1.5)}`,
  lizard: `
    <path d="M-20 6 C-34 6 -40 -6 -32 -12 C-24 -18 -14 -10 -20 -4 C-24 0 -30 -4 -28 -8" stroke="#6fa83a" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M-22 4 C-22 -8 -4 -12 10 -8 C18 -6 24 -2 24 4 C24 10 10 12 -4 12 C-16 12 -22 10 -22 4 Z" fill="#8cc24a"/>
    <path d="M-16 8 C-8 11 8 10 20 6 C14 12 -4 14 -14 11 Z" fill="#e3ec9a"/>
    <path d="M-16 -8 l3 -6 l3 5 l3 -6 l3 6 l3 -6 l3 6" fill="#d8744a"/>
    <path d="M12 -10 C14 -18 24 -18 28 -12 C32 -6 30 2 24 4 L14 4 Z" fill="#9ed15a"/><circle cx="22" cy="-9" r="5" fill="#8cc24a" stroke="#4d7a1f" stroke-width="1.2"/>${eye(23, -9, 2.4, "#222")}<circle cx="23" cy="-9" r="2.4" fill="#ffd84a"/><circle cx="23.4" cy="-9" r="1.2" fill="#222"/>
    <path d="M-8 12 l-3 7 l5 0 M10 12 l3 7 l-5 0" stroke="#6fa83a" stroke-width="3" stroke-linecap="round" fill="none"/>`,
  shrew: `
    <path d="M-26 6 C-34 6 -40 0 -44 4" stroke="#8a7b6e" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M-26 8 C-28 -6 -12 -14 4 -10 C16 -8 22 -2 24 4 L38 8 C30 11 24 11 20 10 C10 14 -14 14 -26 8 Z" fill="#8e7f72"/>
    <path d="M-16 11 C-6 13 8 13 18 10 C10 15 -8 16 -16 11 Z" fill="#cbbfb2"/>
    <ellipse cx="6" cy="-10" rx="5" ry="6" fill="#a4948a" transform="rotate(10 6 -10)"/><ellipse cx="6" cy="-10" rx="2.6" ry="3.6" fill="#d9a4a0" transform="rotate(10 6 -10)"/>
    <circle cx="38" cy="8" r="1.8" fill="#2c1b10"/>${eye(18, -2, 1.8)}
    <path d="M-14 14 l-2 5 M-4 15 l-1 5 M8 15 l1 5 M16 13 l3 4" stroke="#6e5e52" stroke-width="2.2" stroke-linecap="round"/>`,
  peacock: `
    <g transform="translate(-4 8)">${[-70, -50, -30, -10, 10, 30, 50, 70].map((a) => `<g transform="rotate(${a})"><path d="M0 0 C-7 -22 -6 -40 0 -52 C6 -40 7 -22 0 0 Z" fill="#1e9a74" stroke="#12664d" stroke-width="1"/><ellipse cx="0" cy="-42" rx="5.4" ry="7" fill="#3d63b8"/><ellipse cx="0" cy="-42" rx="2.6" ry="4" fill="#7fd0e0"/><circle cx="0" cy="-43" r="1.3" fill="#f0c43a"/></g>`).join("")}</g>
    <path d="M-8 22 C-14 4 -6 -6 4 -8 C12 -10 16 -2 12 8 C12 18 6 24 -8 22 Z" fill="#2767c4"/>
    <path d="M6 -8 C4 -18 8 -28 14 -30" stroke="#2767c4" stroke-width="6" fill="none" stroke-linecap="round"/>
    <circle cx="15" cy="-31" r="4.6" fill="#2d78d6"/><path d="M19 -31 L27 -29 L19 -28 Z" fill="#e9b02a"/>${eye(15.5, -32, 1.4)}
    <path d="M12 -35 l-1 -6 M15 -36 l1 -7 M18 -35 l3 -5" stroke="#2767c4" stroke-width="1.2"/><circle cx="11" cy="-41" r="1.3" fill="#7fd0e0"/><circle cx="16" cy="-43" r="1.3" fill="#7fd0e0"/><circle cx="21" cy="-40" r="1.3" fill="#7fd0e0"/>
    <path d="M-2 22 l-2 12 M6 22 l2 12" stroke="#8a6b3a" stroke-width="2.4" stroke-linecap="round"/>`,
  squirrel: `
    <path d="M-12 22 C-34 24 -40 -6 -26 -22 C-18 -30 -6 -22 -10 -12 C-14 -4 -20 0 -16 10" fill="#c46a2a" stroke="#8f4719" stroke-width="1.5"/>
    <path d="M-30 -14 C-26 -22 -18 -22 -16 -16" stroke="#e8a45a" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M-12 22 C-16 6 -10 -6 4 -8 C16 -8 20 4 14 14 C12 22 4 24 -12 22 Z" fill="#cf7b34"/>
    <path d="M-2 20 C-4 10 0 2 8 2 C12 8 12 16 10 22 Z" fill="#f1d3a2"/>
    <circle cx="8" cy="-14" r="9" fill="#cf7b34"/><ellipse cx="3" cy="-24" rx="3" ry="5" fill="#cf7b34" transform="rotate(-14 3 -24)"/><ellipse cx="13" cy="-24" rx="3" ry="5" fill="#cf7b34" transform="rotate(14 13 -24)"/>
    <ellipse cx="14" cy="-11" rx="4.6" ry="3.6" fill="#f1d3a2"/><circle cx="17" cy="-12" r="1.5" fill="#2c1b10"/>${eye(6, -16, 1.9)}
    <ellipse cx="14" cy="2" rx="5" ry="4" fill="#9a5a24"/><path d="M11 -1 C13 -6 17 -6 18 -1 Z" fill="#c9a23a"/><circle cx="14.5" cy="1" r="3" fill="#a8641f"/>`,
  hedgehog: `
    <path d="M-30 12 C-34 -8 -20 -22 -2 -22 C16 -22 26 -8 24 8 C14 8 -8 4 -30 12 Z" fill="#5f4630"/>
    ${Array.from({ length: 16 }, (_, i) => { const a = (Math.PI * (1.04 + i * 0.075)); const x = -4 + Math.cos(a) * 28, y = 10 + Math.sin(a) * 30; return `<path d="M${(-4 + Math.cos(a) * 20).toFixed(1)} ${(10 + Math.sin(a) * 22).toFixed(1)} L${x.toFixed(1)} ${y.toFixed(1)}" stroke="${i % 2 ? "#8a6a48" : "#3f2d1c"}" stroke-width="3" stroke-linecap="round"/>`; }).join("")}
    <path d="M14 -6 C22 -6 36 4 38 10 C36 14 28 14 22 12 L10 12 Z" fill="#e5c9a0"/><circle cx="38" cy="9" r="2.4" fill="#2c1b10"/>${eye(26, 2, 1.8)}
    <ellipse cx="14" cy="-4" rx="3" ry="4" fill="#d6b88a"/>
    <path d="M-12 14 l-1 6 M4 14 l0 6 M14 13 l2 6" stroke="#d6b88a" stroke-width="3" stroke-linecap="round"/>`,
  bee: `
    <ellipse cx="-4" cy="-14" rx="12" ry="7" fill="#e6f4ff" stroke="#9cc4e0" stroke-width="1" opacity=".85" transform="rotate(-30 -4 -14)"/>
    <ellipse cx="8" cy="-16" rx="12" ry="6.4" fill="#e6f4ff" stroke="#9cc4e0" stroke-width="1" opacity=".85" transform="rotate(14 8 -16)"/>
    <ellipse cx="0" cy="2" rx="20" ry="13" fill="#f6c231"/>
    <path d="M-8 -10 C-4 -4 -4 8 -8 14 L-3 15 C2 8 2 -4 -3 -11 Z M6 -11 C10 -4 10 8 6 14 L11 14 C15 7 15 -4 11 -10 Z" fill="#2a2018"/>
    <circle cx="20" cy="0" r="9" fill="#2a2018"/>${eye(23, -2, 2.4, "#fff")}<circle cx="23.6" cy="-2" r="1.2" fill="#111"/>
    <path d="M24 -8 C28 -16 30 -16 32 -18 M20 -9 C20 -17 22 -20 25 -22" stroke="#2a2018" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M-20 2 L-27 4 L-20 6 Z" fill="#2a2018"/><path d="M-6 13 l-2 6 M4 14 l0 6 M12 12 l3 5" stroke="#2a2018" stroke-width="1.6" stroke-linecap="round"/>`,
  bear: `
    <circle cx="-14" cy="-24" r="6.5" fill="#7a4a28"/><circle cx="14" cy="-24" r="6.5" fill="#7a4a28"/><circle cx="-14" cy="-24" r="3.4" fill="#d9a77a"/><circle cx="14" cy="-24" r="3.4" fill="#d9a77a"/>
    <ellipse cx="0" cy="18" rx="24" ry="22" fill="#8a5630"/><ellipse cx="0" cy="22" rx="14" ry="14" fill="#c99a68"/>
    <ellipse cx="0" cy="-12" rx="21" ry="19" fill="#946032"/>
    <ellipse cx="0" cy="-5" rx="11" ry="8.5" fill="#dcb888"/><ellipse cx="0" cy="-9" rx="4.6" ry="3.2" fill="#2c1b10"/><path d="M0 -6 V-1 M-4 0 C-2 2 2 2 4 0" stroke="#2c1b10" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    ${eye(-8, -17, 2.2)}${eye(8, -17, 2.2)}
    <ellipse cx="-20" cy="26" rx="8" ry="6" fill="#7a4a28"/><ellipse cx="20" cy="26" rx="8" ry="6" fill="#7a4a28"/>`,
  rabbit: `
    <circle cx="-26" cy="8" r="6" fill="#fdfaf2" stroke="#e1d9c6" stroke-width="1"/>
    <path d="M-24 14 C-28 -4 -12 -12 6 -8 C20 -4 26 8 18 16 C10 20 -14 20 -24 14 Z" fill="#b59470"/>
    <path d="M-10 17 C0 20 12 19 18 14 C10 22 -6 22 -10 17 Z" fill="#efe3cf"/>
    <ellipse cx="12" cy="-6" rx="10" ry="9" fill="#bf9d78"/>
    <ellipse cx="9" cy="-26" rx="3.8" ry="13" fill="#bf9d78" transform="rotate(-8 9 -26)"/><ellipse cx="9" cy="-26" rx="1.8" ry="9" fill="#efb6b0" transform="rotate(-8 9 -26)"/>
    <ellipse cx="19" cy="-25" rx="3.8" ry="13" fill="#b08c68" transform="rotate(14 19 -25)"/><ellipse cx="19" cy="-25" rx="1.8" ry="9" fill="#efb6b0" transform="rotate(14 19 -25)"/>
    ${eye(15, -8, 2)}<circle cx="21" cy="-3" r="1.6" fill="#d98a8a"/><ellipse cx="2" cy="19" rx="9" ry="4" fill="#a9855f"/><ellipse cx="17" cy="19" rx="5" ry="3" fill="#b59470"/>`,
  toucan: `
    <path d="M-28 16 C-34 22 -38 26 -42 32" stroke="#1c1c1c" stroke-width="5" stroke-linecap="round"/>
    <path d="M-22 4 C-22 -12 -8 -22 6 -20 C18 -18 20 -4 14 8 C8 20 -8 26 -18 18 C-22 14 -22 8 -22 4 Z" fill="#242424"/>
    <path d="M6 -20 C16 -22 22 -14 20 -4 C14 -2 8 -6 6 -20 Z" fill="#fff7e6"/><path d="M4 -4 C8 4 8 14 2 20 C-4 14 -6 4 -2 -4 Z" fill="#fff7e6"/>
    <path d="M16 -14 C28 -18 46 -14 52 -4 C46 4 34 4 18 -2 Z" fill="#f59a23"/><path d="M16 -14 C28 -18 46 -14 52 -4 C42 -8 28 -10 18 -8 Z" fill="#ffd34a"/><path d="M44 -12 C50 -10 52 -6 52 -4 C48 -2 44 -4 42 -6 Z" fill="#c4361f"/>
    <circle cx="14" cy="-10" r="4.6" fill="#3aa6d6"/>${eye(14, -10, 2.4)}
    <path d="M4 18 C0 24 -6 28 -12 28" stroke="#242424" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M-2 4 l6 -1 M0 9 l7 -1" stroke="#e8433a" stroke-width="1.6" opacity="0"/>
    <path d="M2 22 l2 8 M8 20 l5 7" stroke="#6aa8d0" stroke-width="2.6" stroke-linecap="round"/>`,
  dog: `
    <path d="M-30 20 C-40 12 -38 0 -32 -2" stroke="#c28a4e" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M-26 22 C-34 4 -26 -8 -10 -10 C0 -10 8 -2 8 8 L8 22 Z" fill="#cf9a5c"/>
    <path d="M-8 24 C-12 12 -6 0 4 -4 L14 -4 L14 24 Z" fill="#e8c490"/>
    <ellipse cx="10" cy="-18" rx="14" ry="13" fill="#d8a666"/>
    <path d="M-4 -26 C-12 -24 -14 -10 -8 -6 C-4 -10 -2 -18 -2 -24 Z" fill="#a8703a"/><path d="M22 -24 C30 -22 32 -10 26 -6 C22 -10 20 -18 20 -22 Z" fill="#a8703a"/>
    <ellipse cx="16" cy="-12" rx="11" ry="8.5" fill="#efd3a6"/><ellipse cx="22" cy="-15" rx="4" ry="3" fill="#2c1b10"/><path d="M22 -12 V-8 M16 -8 C19 -5 24 -5 27 -8" stroke="#2c1b10" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    ${eye(10, -21, 2.2)}<path d="M18 -8 C20 -3 22 -3 22 0" stroke="#e86f6f" stroke-width="3" fill="none" stroke-linecap="round"/>
    <rect x="-4" y="22" width="9" height="8" rx="3" fill="#cf9a5c"/><rect x="8" y="22" width="9" height="8" rx="3" fill="#cf9a5c"/>`,
};
