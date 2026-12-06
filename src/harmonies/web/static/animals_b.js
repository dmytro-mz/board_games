// More animals (see animals_a.js): forest, cold, desert, farm, and then the ten Nature's Spirits.

const eye = (x, y, r = 2.2, c = "#1c1c1c") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x + r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.35}" fill="#fff"/>`;

export const B = {
  koala: `
    <path d="M8 -10 C18 -6 22 8 18 22 C14 28 0 28 -6 22 C-8 8 -2 -8 8 -10 Z" fill="#9a9aa6"/>
    <ellipse cx="6" cy="10" rx="8" ry="11" fill="#dcdce2"/>
    <circle cx="-8" cy="-24" r="11" fill="#9a9aa6"/><circle cx="-8" cy="-24" r="6.4" fill="#e4d6dc"/>
    <circle cx="22" cy="-24" r="11" fill="#9a9aa6"/><circle cx="22" cy="-24" r="6.4" fill="#e4d6dc"/>
    <ellipse cx="7" cy="-18" rx="14" ry="12" fill="#a9a9b4"/>
    <ellipse cx="7" cy="-13" rx="5.6" ry="7" fill="#2c2a30"/><ellipse cx="5.4" cy="-16" rx="1.6" ry="1.1" fill="#8a8a96"/>
    ${eye(-1, -21, 2)}${eye(15, -21, 2)}
    <path d="M-10 6 C-18 4 -22 -2 -20 -6 L-14 -4 C-12 0 -8 2 -4 2 Z M24 6 C32 4 36 -2 34 -6 L28 -4 C26 0 22 2 18 2 Z" fill="#8a8a96"/>`,
  wolf: `
    <path d="M-30 12 C-40 10 -46 0 -48 -8 C-42 -6 -34 -2 -28 4 Z" fill="#6f7886"/>
    <path d="M-30 16 C-30 -2 -16 -8 -2 -6 C8 -4 16 -2 18 6 L18 30 L10 30 L8 18 L-8 20 L-10 30 L-18 30 L-20 20 Z" fill="#7d8796"/>
    <path d="M-20 16 C-8 20 6 20 18 14 L18 30 L10 30 L8 20 L-8 22 L-10 30 L-18 30 Z" fill="#aab3bf" opacity=".6"/>
    <path d="M10 -2 C16 -14 22 -22 28 -28 L40 -40 L42 -30 C42 -26 36 -22 34 -14 C32 -4 26 6 18 8 Z" fill="#7d8796"/>
    <path d="M24 -32 C26 -42 34 -46 38 -44 C40 -38 40 -34 40 -34 Z" fill="#7d8796"/><path d="M36 -44 L42 -52 L40 -40 Z" fill="#5f6876"/>
    <path d="M40 -40 C46 -48 52 -50 56 -46 C56 -40 50 -38 44 -36 Z" fill="#a4adba"/><circle cx="55" cy="-47" r="1.6" fill="#1c1c1c"/>
    <path d="M26 -30 l8 -6" stroke="#2c3440" stroke-width="2" stroke-linecap="round"/>
    <path d="M12 6 C20 0 28 -8 30 -20" stroke="#d6dbe4" stroke-width="5" fill="none" stroke-linecap="round" opacity=".55"/>`,
  kingfisher: `
    <path d="M-10 18 L-14 30 M0 18 L2 30" stroke="#e8613a" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M-22 4 C-22 -8 -8 -14 4 -12 C16 -10 20 0 16 10 C12 20 -6 24 -16 18 C-20 14 -22 8 -22 4 Z" fill="#1fa1c9"/>
    <path d="M-30 -2 L-16 4 L-20 14 Z" fill="#157ba0"/>
    <path d="M-8 4 C-2 -4 10 -2 14 8 C12 18 -2 22 -12 16 C-14 12 -12 8 -8 4 Z" fill="#f08a2a"/>
    <path d="M-16 -2 C-10 -10 4 -10 10 -4 C4 -2 -8 0 -16 -2 Z" fill="#35c0e0"/>
    <circle cx="12" cy="-8" r="9" fill="#1fa1c9"/><path d="M8 -4 C10 -2 14 -2 16 -4" stroke="#fff" stroke-width="2.4" fill="none" opacity=".9" stroke-linecap="round"/>
    <path d="M18 -10 L40 -7 L18 -3 Z" fill="#2a2a30"/>${eye(13, -10, 2)}
    <path d="M6 -2 C8 6 14 8 18 4" stroke="#fff" stroke-width="3" fill="none" opacity=".85" stroke-linecap="round"/>`,
  penguin: `
    <path d="M-14 24 C-14 2 -10 -14 0 -16 C10 -14 14 2 14 24 C10 30 -10 30 -14 24 Z" fill="#26323f"/>
    <path d="M-9 24 C-9 6 -6 -8 0 -10 C6 -8 9 6 9 24 C6 28 -6 28 -9 24 Z" fill="#f6f7f2"/>
    <circle cx="0" cy="-22" r="10" fill="#26323f"/><path d="M-9 -20 C-12 -14 -10 -8 -6 -6 L-6 -16 Z M9 -20 C12 -14 10 -8 6 -6 L6 -16 Z" fill="#f4c33a" opacity=".9"/>
    <path d="M2 -22 L14 -19 L2 -16 Z" fill="#f08a2a"/>${eye(-3, -24, 1.8, "#111")}<circle cx="-2.6" cy="-24.4" r="0.7" fill="#fff"/>
    <path d="M-14 -4 C-24 4 -22 18 -16 22 C-12 14 -12 4 -12 -2 Z M14 -4 C22 2 22 14 18 20 C14 12 12 4 12 -2 Z" fill="#1e2832"/>
    <path d="M-10 29 l-6 3 l9 1 Z M10 29 l6 3 l-9 1 Z" fill="#f08a2a"/>`,
  bat: `
    <path d="M0 -4 C-8 -16 -26 -22 -48 -14 C-44 -8 -40 -6 -38 -2 C-34 -6 -28 -4 -26 0 C-22 -4 -16 -2 -14 4 C-10 0 -6 2 0 8 Z" fill="#3b3050"/>
    <path d="M0 -4 C8 -16 26 -22 48 -14 C44 -8 40 -6 38 -2 C34 -6 28 -4 26 0 C22 -4 16 -2 14 4 C10 0 6 2 0 8 Z" fill="#483a60"/>
    <path d="M-40 -12 L-8 0 M-30 -14 L-8 2 M40 -12 L8 0 M30 -14 L8 2" stroke="#6a5a88" stroke-width="1.4" opacity=".7"/>
    <ellipse cx="0" cy="4" rx="7" ry="12" fill="#2f2640"/><circle cx="0" cy="-8" r="7" fill="#3b3050"/>
    <path d="M-6 -12 L-8 -22 L-2 -14 Z M6 -12 L8 -22 L2 -14 Z" fill="#3b3050"/><path d="M-6 -13 L-7 -19 L-3 -14 Z M6 -13 L7 -19 L3 -14 Z" fill="#c98aa0"/>
    <circle cx="-2.6" cy="-8" r="1.5" fill="#ffd84a"/><circle cx="2.6" cy="-8" r="1.5" fill="#ffd84a"/><path d="M-2 -4 l1 3 l1 -3 M1 -4 l1 3 l1 -3" fill="#fff"/>`,
  fennec: `
    <path d="M-26 12 C-38 14 -46 8 -46 -2 C-42 4 -34 6 -28 4 Z" fill="#e0b073"/><path d="M-42 4 C-46 0 -46 -2 -46 -2 C-42 4 -40 6 -38 6 Z" fill="#6a4a30"/>
    <path d="M-26 14 C-28 -2 -14 -8 0 -6 C10 -4 16 0 16 8 L16 28 L8 28 L6 18 L-8 20 L-10 28 L-18 28 L-20 18 Z" fill="#e6b97c"/>
    <path d="M-12 14 C0 18 10 16 16 10 L16 28 L8 28 L6 18 L-8 20 Z" fill="#f6e2c0"/>
    <path d="M6 -2 C10 -10 14 -14 20 -14 C28 -14 32 -6 32 0 C30 8 24 10 16 8 Z" fill="#e6b97c"/>
    <path d="M12 -12 C8 -30 12 -40 18 -42 C20 -34 22 -22 20 -12 Z" fill="#e6b97c"/><path d="M13 -14 C11 -28 13 -36 17 -38 C18 -32 18 -22 17 -14 Z" fill="#e6a8a0"/>
    <path d="M22 -12 C26 -28 32 -38 38 -40 C38 -30 34 -20 30 -10 Z" fill="#e0ae72"/>
    <path d="M24 2 C30 4 34 4 36 2 L34 8 C30 10 26 10 22 8 Z" fill="#f6e2c0"/><circle cx="34" cy="1" r="1.8" fill="#2c1b10"/>${eye(20, -3, 2)}`,
  polarbear: `
    <ellipse cx="-4" cy="6" rx="30" ry="17" fill="#f2f6fa"/>
    <path d="M-30 20 L-30 30 L-20 30 L-18 22 Z M-4 22 L-4 30 L6 30 L8 22 Z M14 20 L14 30 L24 30 L26 20 Z" fill="#e1e8f0"/>
    <path d="M14 -6 C18 -16 32 -18 38 -10 C44 -4 46 4 40 10 L26 12 C18 8 12 2 14 -6 Z" fill="#fbfdff"/>
    <ellipse cx="38" cy="2" rx="7" ry="6" fill="#e6edf5"/><circle cx="44" cy="0" r="3.2" fill="#242a33"/>${eye(30, -4, 1.9)}
    <circle cx="20" cy="-14" r="4" fill="#fbfdff"/><circle cx="20" cy="-14" r="2" fill="#d9a0a8"/>
    <path d="M-30 2 C-22 -10 -6 -12 6 -8" stroke="#cfd9e6" stroke-width="3" fill="none" opacity=".7"/>`,
  eagle: `
    <path d="M0 -6 C-10 -24 -34 -30 -56 -20 C-48 -16 -44 -12 -42 -6 C-38 -10 -32 -10 -28 -6 C-24 -10 -18 -8 -14 -2 C-10 -6 -4 -4 0 2 Z" fill="#6a4a2c"/>
    <path d="M0 -6 C10 -24 34 -30 56 -20 C48 -16 44 -12 42 -6 C38 -10 32 -10 28 -6 C24 -10 18 -8 14 -2 C10 -6 4 -4 0 2 Z" fill="#7a5632"/>
    <path d="M-50 -20 L-8 -4 M-40 -22 L-6 -2 M50 -20 L8 -4 M40 -22 L6 -2" stroke="#4a3320" stroke-width="1.6" opacity=".7"/>
    <path d="M-8 -2 C-10 14 -6 26 0 32 C6 26 10 14 8 -2 C4 -6 -4 -6 -8 -2 Z" fill="#6a4a2c"/><path d="M-5 28 L0 40 L5 28 Z" fill="#fbf7ee"/>
    <circle cx="0" cy="-12" r="9" fill="#fbf7ee"/><path d="M5 -12 C12 -14 16 -10 14 -6 C10 -5 8 -7 5 -8 Z" fill="#f2b92e"/>${eye(-1, -13, 2)}`,
  meerkat: `
    <path d="M-10 24 C-26 26 -34 18 -34 6" stroke="#b58a58" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <path d="M-10 26 C-14 6 -8 -8 0 -10 C8 -8 14 6 10 26 Z" fill="#c9a06a"/>
    <path d="M-6 24 C-8 8 -4 -4 0 -6 C4 -4 8 8 6 24 Z" fill="#e9d2a6"/><path d="M-4 4 l8 0 M-4 12 l8 0" stroke="#8a6a3c" stroke-width="1.6" opacity=".7"/>
    <ellipse cx="0" cy="-18" rx="9" ry="10" fill="#d8b27a"/><path d="M0 -12 C6 -12 12 -12 14 -10 C12 -6 6 -5 0 -5 Z" fill="#e9d2a6"/><circle cx="12.6" cy="-11" r="1.5" fill="#2c1b10"/>
    <ellipse cx="-4" cy="-19" rx="3.6" ry="4.4" fill="#3a2a1c"/><ellipse cx="5" cy="-19" rx="3.6" ry="4.4" fill="#3a2a1c"/>${eye(-4, -19, 1.6, "#fff")}${eye(5, -19, 1.6, "#fff")}
    <circle cx="-8" cy="-24" r="2.6" fill="#a9824f"/><circle cx="8" cy="-24" r="2.6" fill="#a9824f"/>
    <path d="M-8 -2 C-14 4 -12 12 -6 12 M8 -2 C14 4 12 12 6 12" stroke="#c9a06a" stroke-width="3.6" fill="none" stroke-linecap="round"/>
    <path d="M-6 26 l-1 4 l7 0 M6 26 l1 4 l-7 0" stroke="#7a5a34" stroke-width="2.4" stroke-linecap="round" fill="none"/>`,
  crow: `
    <path d="M-30 6 C-40 6 -46 10 -50 18 C-42 16 -36 18 -30 14 Z" fill="#1e2030"/>
    <path d="M-32 6 C-32 -10 -14 -16 0 -12 C14 -8 20 2 14 14 C6 24 -14 24 -26 16 C-30 12 -32 8 -32 6 Z" fill="#262a3c"/>
    <path d="M-20 -2 C-8 -10 6 -8 12 2 C0 6 -12 6 -20 -2 Z" fill="#363c58"/><path d="M-12 0 C-4 -4 4 -3 8 2" stroke="#6a72a0" stroke-width="1.4" fill="none" opacity=".8"/>
    <circle cx="14" cy="-14" r="9" fill="#262a3c"/><path d="M20 -16 L36 -12 L20 -8 Z" fill="#33384e"/><path d="M20 -16 L36 -12 L28 -13 Z" fill="#4a5070"/>${eye(15, -16, 2.2, "#f2f2f2")}<circle cx="15.5" cy="-16" r="1.1" fill="#111"/>
    <path d="M-4 22 L-6 34 M6 22 L8 34" stroke="#555a70" stroke-width="2.2" stroke-linecap="round"/>`,
  llama: `
    <path d="M-30 14 C-34 6 -30 -2 -22 -2 L10 -2 C16 -2 20 2 20 8 L20 26 L14 26 L12 14 L-6 14 L-8 26 L-14 26 L-16 14 Z" fill="#e9d8b8"/>
    <path d="M-30 -4 C-34 -12 -26 -16 -20 -12 C-14 -14 -6 -12 -2 -6 C-12 -2 -24 0 -30 -4 Z" fill="#f3e8d0"/>
    <path d="M10 -4 C12 -20 14 -34 20 -42 L30 -42 C28 -34 28 -20 26 -4 Z" fill="#e9d8b8"/>
    <ellipse cx="26" cy="-46" rx="10" ry="8" fill="#efdfc0"/><ellipse cx="34" cy="-44" rx="6" ry="5" fill="#f6ead2"/><circle cx="38" cy="-44" r="1.4" fill="#4a3a2a"/>
    <path d="M20 -52 C18 -62 22 -66 24 -62 C26 -58 26 -54 24 -50 Z M28 -52 C28 -62 32 -66 34 -62 C34 -58 32 -54 30 -50 Z" fill="#e0cba6"/>
    ${eye(26, -47, 1.8)}
    <path d="M-12 -2 C-12 8 -8 12 0 12" stroke="#cdb48a" stroke-width="2" fill="none" opacity=".7"/>`,
  heron: `
    <path d="M-4 18 L-6 60 M6 18 L8 60" stroke="#8a8f9a" stroke-width="2.4" stroke-linecap="round"/><path d="M-6 60 l-6 2 M8 60 l6 2" stroke="#8a8f9a" stroke-width="2" stroke-linecap="round"/>
    <path d="M-26 8 C-26 -6 -8 -10 6 -8 C18 -6 22 6 14 16 C4 24 -18 22 -24 14 Z" fill="#8fa0b4"/>
    <path d="M-24 12 C-34 18 -40 20 -44 18 C-40 12 -32 8 -26 6 Z" fill="#6f8094"/><path d="M-14 -4 C-4 -10 10 -6 12 4 C2 6 -8 4 -14 -4 Z" fill="#b6c4d4"/>
    <path d="M8 -8 C20 -14 6 -26 16 -34 C20 -38 26 -36 24 -30" stroke="#b6c4d4" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M12 -12 C16 -14 18 -10 16 -6" stroke="#f1f3f6" stroke-width="3" fill="none"/>
    <circle cx="24" cy="-32" r="4.2" fill="#b6c4d4"/><path d="M27 -33 L46 -30 L27 -28 Z" fill="#f0b130"/>${eye(23, -33, 1.5)}
    <path d="M18 -36 C14 -42 8 -44 2 -42" stroke="#2c3442" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  raccoon: `
    <path d="M-30 14 C-44 12 -48 -4 -38 -14 C-30 -22 -20 -16 -22 -6 C-24 2 -26 8 -20 12 Z" fill="#8f949c"/>
    <path d="M-40 -8 C-34 -6 -30 -6 -26 -8 M-42 0 C-34 2 -28 2 -24 0 M-38 8 C-32 10 -28 10 -24 8" stroke="#2a2d34" stroke-width="3.2" fill="none"/>
    <path d="M-22 20 C-24 4 -14 -6 -2 -6 C10 -6 16 4 14 20 C8 26 -14 26 -22 20 Z" fill="#9aa0aa"/><path d="M-10 24 C-12 12 -6 4 0 4 C6 4 10 12 8 24 Z" fill="#dcdfe4"/>
    <ellipse cx="-2" cy="-16" rx="15" ry="13" fill="#9aa0aa"/><path d="M-14 -26 L-18 -34 L-8 -28 Z M10 -26 L14 -34 L4 -28 Z" fill="#7b818c"/>
    <path d="M-17 -18 C-12 -22 -4 -20 -2 -16 C0 -20 8 -22 13 -18 C12 -10 6 -10 2 -12 C-2 -12 -8 -10 -14 -12 Z" fill="#23262d"/>
    <ellipse cx="-2" cy="-8" rx="7.4" ry="5.4" fill="#f1f1f1"/><ellipse cx="-2" cy="-12" rx="3" ry="2.2" fill="#2a2d34"/>${eye(-9, -17, 2, "#f2f2f2")}${eye(6, -17, 2, "#f2f2f2")}
    <path d="M-12 24 l-2 6 M6 24 l2 6" stroke="#4a4e58" stroke-width="3" stroke-linecap="round"/>`,
  ladybug: `
    <path d="M-12 -20 C-16 -28 -22 -30 -26 -28 M12 -20 C16 -28 22 -30 26 -28" stroke="#222" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M-26 14 l-6 6 M26 14 l6 6 M-26 0 l-8 0 M26 0 l8 0" stroke="#222" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="0" cy="-14" r="9" fill="#222"/><circle cx="-4" cy="-17" r="2.4" fill="#fff"/><circle cx="4" cy="-17" r="2.4" fill="#fff"/>
    <path d="M-26 6 C-26 -12 -14 -20 0 -20 C14 -20 26 -12 26 6 C26 24 12 32 0 32 C-12 32 -26 24 -26 6 Z" fill="#e5392b"/>
    <path d="M0 -20 V32" stroke="#222" stroke-width="2.4"/>
    <circle cx="-12" cy="0" r="5" fill="#222"/><circle cx="12" cy="0" r="5" fill="#222"/><circle cx="-12" cy="18" r="4.2" fill="#222"/><circle cx="12" cy="18" r="4.2" fill="#222"/><circle cx="-6" cy="-10" r="3" fill="#222"/><circle cx="6" cy="-10" r="3" fill="#222"/>
    <path d="M-20 -6 C-18 -14 -10 -18 -4 -18" stroke="#fff" stroke-width="2.4" fill="none" opacity=".55" stroke-linecap="round"/>`,
  panther: `
    <path d="M-30 6 C-44 6 -52 -4 -50 -14 C-48 -22 -40 -22 -40 -16 C-40 -10 -36 -4 -28 -2 Z" fill="#232433"/>
    <path d="M-30 4 C-30 -10 -16 -14 -2 -12 C8 -10 16 -6 22 -6 L22 24 L14 24 L12 12 L-4 14 L-8 24 L-16 24 L-18 14 L-26 14 L-30 8 Z" fill="#2b2c3f"/>
    <path d="M-20 -4 C-8 -10 4 -8 14 -2 C4 -2 -10 0 -20 -4 Z" fill="#4a4c6a" opacity=".8"/>
    <path d="M14 -8 C20 -16 30 -18 36 -12 C40 -6 38 2 30 4 C24 6 16 4 14 -8 Z" fill="#2b2c3f"/>
    <path d="M18 -14 L16 -24 L24 -17 Z M30 -16 L34 -25 L36 -13 Z" fill="#2b2c3f"/><path d="M19 -16 L18 -21 L22 -17 Z" fill="#a85a6a"/>
    <path d="M32 -1 C36 0 38 -2 38 -4 C36 -1 34 0 32 -1 Z" fill="#7a5a6a"/><circle cx="37" cy="-5" r="1.7" fill="#d46a7a"/>
    <ellipse cx="25" cy="-8" rx="2.8" ry="2" fill="#ffd84a"/><ellipse cx="33" cy="-9" rx="2.4" ry="1.8" fill="#ffd84a"/><rect x="24.4" y="-9" width="1.2" height="2.2" fill="#111"/><rect x="32.4" y="-10" width="1.2" height="2" fill="#111"/>`,

  // ---------------------------------------------------------------- Nature's Spirits (a little ghostly: they glow)
  lion: `
    <circle cx="0" cy="0" r="34" fill="#f3b23a" opacity=".35"/>
    ${Array.from({ length: 18 }, (_, i) => `<path d="M0 0 L${(Math.cos(i * 0.349) * 34).toFixed(1)} ${(Math.sin(i * 0.349) * 34).toFixed(1)}" stroke="${i % 2 ? "#e8892a" : "#f2b43c"}" stroke-width="9" stroke-linecap="round"/>`).join("")}
    <circle cx="0" cy="0" r="25" fill="#3f6fd0"/><circle cx="0" cy="0" r="25" fill="none" stroke="#8fb4f0" stroke-width="2.4" opacity=".7"/>
    <circle cx="-18" cy="-18" r="6" fill="#f2b43c"/><circle cx="18" cy="-18" r="6" fill="#f2b43c"/><circle cx="-18" cy="-18" r="3" fill="#e98a8a"/><circle cx="18" cy="-18" r="3" fill="#e98a8a"/>
    <ellipse cx="0" cy="6" rx="13" ry="10" fill="#ffd44f"/><path d="M-5 0 L5 0 L0 6 Z" fill="#9c3a2a"/><path d="M0 6 V10 M-6 11 C-3 14 3 14 6 11" stroke="#9c3a2a" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M-14 -8 C-10 -11 -6 -10 -5 -7 M14 -8 C10 -11 6 -10 5 -7" stroke="#1c1c3c" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M-6 8 l-12 -2 M-6 10 l-12 4 M6 8 l12 -2 M6 10 l12 4" stroke="#fff" stroke-width="1" opacity=".8"/>`,
  butterfly: `
    <path d="M0 0 C-10 -30 -40 -34 -44 -12 C-46 6 -24 8 0 0 Z" fill="#35a4e6" stroke="#1b5f9a" stroke-width="1.6"/>
    <path d="M0 0 C10 -30 40 -34 44 -12 C46 6 24 8 0 0 Z" fill="#35a4e6" stroke="#1b5f9a" stroke-width="1.6"/>
    <path d="M0 2 C-24 8 -40 20 -30 34 C-18 38 -4 20 0 2 Z" fill="#2a86d0" stroke="#1b5f9a" stroke-width="1.6"/>
    <path d="M0 2 C24 8 40 20 30 34 C18 38 4 20 0 2 Z" fill="#2a86d0" stroke="#1b5f9a" stroke-width="1.6"/>
    <circle cx="-26" cy="-14" r="8" fill="#f6dc4a"/><circle cx="26" cy="-14" r="8" fill="#f6dc4a"/><circle cx="-26" cy="-14" r="3.6" fill="#1b3f78"/><circle cx="26" cy="-14" r="3.6" fill="#1b3f78"/>
    <circle cx="-24" cy="22" r="4.4" fill="#f6dc4a"/><circle cx="24" cy="22" r="4.4" fill="#f6dc4a"/>
    <path d="M-40 -8 C-36 -24 -20 -28 -10 -22 M40 -8 C36 -24 20 -28 10 -22" stroke="#bfe9ff" stroke-width="2" fill="none" opacity=".8"/>
    <ellipse cx="0" cy="4" rx="3.4" ry="18" fill="#1d2d4a"/><circle cx="0" cy="-16" r="4.4" fill="#1d2d4a"/><path d="M-1 -19 C-6 -30 -10 -32 -14 -30 M1 -19 C6 -30 10 -32 14 -30" stroke="#1d2d4a" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  deer: `
    <ellipse cx="-4" cy="6" rx="26" ry="13" fill="#3aa6e0" opacity=".95"/>
    <path d="M-24 14 L-26 44 L-21 44 L-17 20 Z M-12 18 L-12 44 L-7 44 L-6 20 Z M8 18 L8 44 L13 44 L14 20 Z M18 14 L22 44 L27 44 L24 12 Z" fill="#2a86c0"/>
    <path d="M18 0 C22 -14 26 -22 30 -30 L40 -26 C38 -16 34 -6 30 4 Z" fill="#3aa6e0"/>
    <path d="M28 -34 C32 -42 44 -42 48 -34 C52 -28 50 -22 44 -22 L32 -24 Z" fill="#44b4ec"/><circle cx="46" cy="-30" r="1.8" fill="#12304a"/><circle cx="50" cy="-28" r="1.6" fill="#12304a"/>
    <path d="M34 -42 C32 -52 24 -56 20 -54 M34 -42 C38 -54 44 -60 50 -58 M30 -46 C24 -48 20 -46 18 -42 M38 -48 C44 -50 48 -54 50 -52" stroke="#d8f0ff" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M22 -34 C16 -38 12 -34 14 -30 C18 -30 22 -30 24 -32 Z" fill="#2a86c0"/>
    <circle cx="-14" cy="2" r="2" fill="#bfe9ff" opacity=".8"/><circle cx="-2" cy="-2" r="2" fill="#bfe9ff" opacity=".8"/><circle cx="8" cy="4" r="2" fill="#bfe9ff" opacity=".8"/><circle cx="-8" cy="10" r="2" fill="#bfe9ff" opacity=".8"/>
    <path d="M-28 -2 C-34 -8 -36 -14 -34 -18 C-30 -12 -28 -8 -26 -4 Z" fill="#d8f0ff"/>`,
  owl: `
    <path d="M-8 -6 C-30 -22 -52 -14 -54 8 C-44 4 -36 6 -30 14 C-26 8 -18 8 -12 12 Z" fill="#e8f0d4" stroke="#6f8a3a" stroke-width="1.4"/>
    <path d="M8 -6 C30 -22 52 -14 54 8 C44 4 36 6 30 14 C26 8 18 8 12 12 Z" fill="#e8f0d4" stroke="#6f8a3a" stroke-width="1.4"/>
    <path d="M-40 -2 L-18 4 M-34 6 L-16 10 M40 -2 L18 4 M34 6 L16 10" stroke="#8aa650" stroke-width="2" opacity=".7"/>
    <path d="M-16 -2 C-16 -20 -8 -28 0 -28 C8 -28 16 -20 16 -2 C16 18 8 30 0 30 C-8 30 -16 18 -16 -2 Z" fill="#a8bd62"/>
    <path d="M-10 6 C-10 -2 -4 -4 0 -4 C4 -4 10 -2 10 6 C10 20 4 26 0 26 C-4 26 -10 20 -10 6 Z" fill="#f2f4e6"/>
    <path d="M-8 4 q4 -3 8 0 M0 4 q4 -3 8 0 M-6 12 q3 -3 6 0 M0 12 q3 -3 6 0" stroke="#8aa650" stroke-width="1.4" fill="none"/>
    <path d="M-14 -22 L-16 -34 L-6 -26 Z M14 -22 L16 -34 L6 -26 Z" fill="#6f8a3a"/>
    <circle cx="-7" cy="-16" r="8" fill="#fff"/><circle cx="7" cy="-16" r="8" fill="#fff"/><circle cx="-7" cy="-16" r="4.8" fill="#f2b92e"/><circle cx="7" cy="-16" r="4.8" fill="#f2b92e"/><circle cx="-7" cy="-16" r="2.4" fill="#222"/><circle cx="7" cy="-16" r="2.4" fill="#222"/>
    <path d="M-3 -10 L3 -10 L0 -4 Z" fill="#e8872a"/>`,
  raven: `
    <path d="M0 0 C-12 -20 -34 -24 -52 -12 C-44 -10 -38 -8 -34 -2 C-30 -6 -24 -6 -20 -2 C-16 -6 -10 -4 -6 2 Z" fill="#46528c"/>
    <path d="M0 0 C12 -20 34 -24 52 -12 C44 -10 38 -8 34 -2 C30 -6 24 -6 20 -2 C16 -6 10 -4 6 2 Z" fill="#56639e"/>
    <path d="M-44 -12 L-8 -2 M44 -12 L8 -2" stroke="#5a64a0" stroke-width="1.4" opacity=".7"/>
    <path d="M-10 0 C-12 14 -6 26 0 32 C6 26 12 14 10 0 C6 -6 -6 -6 -10 0 Z" fill="#33407a"/>
    <path d="M-5 28 L0 44 L5 28 Z" fill="#1b2140"/>
    <circle cx="0" cy="-12" r="10" fill="#3d4a88"/><path d="M5 -14 L22 -10 L6 -6 Z" fill="#6a76b8"/>${eye(2, -14, 2.2, "#f2f2f2")}<circle cx="2.4" cy="-14" r="1.1" fill="#111"/>
    <circle cx="0" cy="-12" r="14" fill="none" stroke="#8a96f0" stroke-width="1.6" opacity=".35"/>`,
  stork: `
    <path d="M-4 20 L-6 58 M6 20 L8 58" stroke="#e8433a" stroke-width="2.6" stroke-linecap="round"/><path d="M-6 58 l-6 2 M8 58 l6 2" stroke="#e8433a" stroke-width="2" stroke-linecap="round"/>
    <path d="M-30 -4 C-36 -14 -44 -18 -52 -16 C-46 -8 -42 -4 -38 2 Z" fill="#1f2230"/><path d="M-26 6 C-26 -8 -8 -14 8 -10 C22 -6 24 8 14 18 C2 26 -20 22 -26 6 Z" fill="#fbfbf8"/>
    <path d="M-18 -4 C-8 -14 10 -10 16 0 C6 4 -8 4 -18 -4 Z" fill="#fff" stroke="#e1e4ea" stroke-width="1"/><path d="M-30 4 C-24 -2 -18 -4 -12 -2 C-14 4 -22 8 -30 4 Z" fill="#1f2230"/>
    <path d="M10 -8 C20 -14 14 -28 18 -36" stroke="#fbfbf8" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="19" cy="-38" r="5" fill="#fbfbf8"/>
    <path d="M22 -40 L50 -36 L22 -34 Z" fill="#e8433a"/>${eye(18, -39, 1.6)}
    <path d="M-32 18 C-20 26 6 28 22 20 L26 28 C8 36 -24 36 -38 26 Z" fill="#9c5a2c"/><path d="M-30 22 l8 -6 M-10 28 l6 -8 M10 28 l8 -8" stroke="#6a3a1c" stroke-width="2" stroke-linecap="round"/>`,
  ram: `
    <path d="M-6 -14 C-26 -22 -40 -8 -34 8 C-30 18 -16 18 -14 8 C-14 0 -22 0 -22 6 C-24 -6 -14 -10 -6 -6 Z" fill="#d79a3c" stroke="#8a5a14" stroke-width="1.6"/>
    <path d="M6 -14 C26 -22 40 -8 34 8 C30 18 16 18 14 8 C14 0 22 0 22 6 C24 -6 14 -10 6 -6 Z" fill="#d79a3c" stroke="#8a5a14" stroke-width="1.6"/>
    <path d="M-30 -8 C-26 -12 -22 -12 -18 -10 M30 -8 C26 -12 22 -12 18 -10 M-26 4 C-22 0 -18 0 -16 4 M26 4 C22 0 18 0 16 4" stroke="#8a5a14" stroke-width="1.2" fill="none" opacity=".7"/>
    <path d="M-12 -18 C-12 -26 12 -26 12 -18 C14 -6 12 16 10 32 C6 40 -6 40 -10 32 C-12 16 -14 -6 -12 -18 Z" fill="#f6f4ee"/>
    <path d="M-10 -10 C-6 -4 -6 6 -8 16 M10 -10 C6 -4 6 6 8 16 M-4 6 C-2 12 -2 20 -4 28 M4 6 C2 12 2 20 4 28" stroke="#d4d8e0" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M-5 -8 C-5 -14 5 -14 5 -8 L4 6 C2 10 -2 10 -4 6 Z" fill="#ecdcc4"/><circle cx="-6" cy="-14" r="1.8" fill="#2c1b10"/><circle cx="6" cy="-14" r="1.8" fill="#2c1b10"/><ellipse cx="0" cy="4" rx="2.6" ry="1.6" fill="#7a5a4a"/>`,
  marmot: `
    <path d="M-30 18 C-38 18 -44 12 -44 6" stroke="#6a4426" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M-28 22 C-30 4 -20 -10 -4 -12 C10 -12 20 -2 20 12 C20 22 10 28 -6 28 C-18 28 -26 26 -28 22 Z" fill="#8b5b33"/>
    <path d="M-10 26 C-12 14 -6 6 2 6 C10 6 14 14 12 26 Z" fill="#e0bf8c"/>
    <circle cx="8" cy="-16" r="11" fill="#8b5b33"/><path d="M2 -26 L0 -32 L8 -28 Z M14 -26 L18 -32 L20 -22 Z" fill="#6a4426"/>
    <ellipse cx="14" cy="-11" rx="7" ry="5.6" fill="#e0bf8c"/><ellipse cx="19" cy="-14" rx="2.6" ry="2" fill="#2c1b10"/>${eye(6, -18, 2)}
    <path d="M16 -8 l2 3 l1.4 -3" fill="#fff" stroke="#fff"/>
    <path d="M-6 4 C-14 8 -14 16 -6 16 M10 4 C16 8 16 14 10 16" stroke="#8b5b33" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="-14" cy="-26" r="3" fill="#f6a8c8"/><circle cx="-8" cy="-30" r="2.6" fill="#f6d34a"/><circle cx="-18" cy="-32" r="2.4" fill="#fff"/>`,
  dragonfly: `
    <path d="M-2 -4 C-20 -30 -46 -34 -52 -22 C-50 -10 -22 -6 -2 -4 Z" fill="#a6e8d8" stroke="#2fa98f" stroke-width="1.4" opacity=".85"/>
    <path d="M2 -4 C20 -30 46 -34 52 -22 C50 -10 22 -6 2 -4 Z" fill="#a6e8d8" stroke="#2fa98f" stroke-width="1.4" opacity=".85"/>
    <path d="M-2 0 C-22 10 -44 22 -44 32 C-34 34 -12 18 -2 4 Z" fill="#a6e8d8" stroke="#2fa98f" stroke-width="1.4" opacity=".85"/>
    <path d="M2 0 C22 10 44 22 44 32 C34 34 12 18 2 4 Z" fill="#a6e8d8" stroke="#2fa98f" stroke-width="1.4" opacity=".85"/>
    <path d="M-44 -22 L-6 -4 M-30 -26 L-6 -4 M44 -22 L6 -4 M30 -26 L6 -4 M-36 28 L-6 4 M36 28 L6 4" stroke="#2fa98f" stroke-width="1" opacity=".7"/>
    <path d="M0 -6 C-3 -6 -3 -2 -3 6 L-2 44 L2 44 L3 6 C3 -2 3 -6 0 -6 Z" fill="#1d7f9a"/><path d="M-3 6 H3 M-3 14 H3 M-3 22 H3 M-3 30 H3" stroke="#6fd8d0" stroke-width="2"/>
    <circle cx="0" cy="-10" r="7" fill="#1d7f9a"/><circle cx="-4" cy="-12" r="4" fill="#6fd8d0"/><circle cx="4" cy="-12" r="4" fill="#6fd8d0"/><circle cx="-4" cy="-12" r="1.8" fill="#12404c"/><circle cx="4" cy="-12" r="1.8" fill="#12404c"/>`,
  turtle: `
    <path d="M24 6 C32 6 40 2 42 -6 C44 -12 38 -16 34 -12 C30 -8 28 -2 24 0 Z" fill="#8a9a4a"/><circle cx="40" cy="-10" r="1.8" fill="#222"/>
    <path d="M-30 14 C-30 -12 -14 -24 2 -24 C18 -24 28 -10 28 14 Z" fill="#7a8a52" stroke="#4a5a2a" stroke-width="2"/>
    <path d="M-20 14 C-20 -6 -10 -16 2 -16 C14 -16 20 -6 20 14 Z" fill="#8da060" opacity=".8"/>
    <path d="M-30 14 H28 M-12 14 C-14 0 -8 -14 -2 -24 M12 14 C14 0 8 -14 4 -24 M-26 0 H26 M-22 -10 H22" stroke="#4a5a2a" stroke-width="2.2" fill="none" opacity=".75"/>
    <path d="M-34 14 C-32 22 28 22 30 14 Z" fill="#5a6a38"/>
    <path d="M-24 20 L-28 32 L-16 32 L-14 20 Z M12 20 L14 32 L26 32 L22 20 Z" fill="#8a9a4a"/>
    <path d="M-30 12 L-42 18 L-30 20 Z" fill="#8a9a4a"/>`,
};
