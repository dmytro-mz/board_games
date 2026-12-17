// The ten nobles: painted-looking half-length portraits in the manner of Renaissance court paintings, all drawn here as
// vector art (original characters, nobody in particular): a lit face with shaded features, hair, beard and head-dress,
// embroidered clothes, ruffs and ermine, a chain and jewels, a draped or windowed background, and a gilded frame.
// Each noble is described by a few parameters (`CAST`); `nobleArt(id)` turns them into SVG markup (viewBox 0 0 100 100).
// The figure sits right of centre because the tile's requirements are laid over its left side.

const HX = 60; // the head's centre
const HY = 39;

const CAST = [
  // 0 · the queen: auburn hair under a crown, ermine and pearls, crimson drapes
  { female: true, skin: "#f3d2b8", hair: "#8a3f1d", style: "updo", wear: "crown", gown: ["#7a2750", "#d9a441", "#f4d98a"], collar: "ermine", bg: ["#1e4a52", "#0a1e24"], scene: "curtain", drape: "#8a1f33", gem: "#e0405a", pearls: true },
  // 1 · the duchess: braided hair in a jewelled net, emerald gown, lace collar, window onto hills
  { female: true, skin: "#f1cdb0", hair: "#3b2416", style: "braids", wear: "net", gown: ["#1f6a48", "#e2b955", "#f6e6a8"], collar: "lace", bg: ["#3a5a63", "#142a30"], scene: "window", sky: ["#bfe0ee", "#f6e7c2"], gem: "#4fd0a0", pearls: true },
  // 2 · the king: grey beard, crown and ermine, crimson and gold
  { female: false, skin: "#e8bf9b", hair: "#b9b9bd", style: "short", wear: "crown", beard: "full", beardColor: "#c4c4c8", gown: ["#8a1c28", "#e2b04a", "#fbe29a"], collar: "ermine", bg: ["#2a2f55", "#0d1030"], scene: "curtain", drape: "#1d2a6b", gem: "#2f6fe0", chain: true },
  // 3 · the duke: dark doublet with a gold chain, flat cap with a feather, moustache
  { female: false, skin: "#e3b48e", hair: "#4a2b17", style: "short", wear: "cap", beard: "stache", beardColor: "#3b2212", gown: ["#232328", "#c9962f", "#f0d27a"], collar: "ruff", bg: ["#5b3a22", "#1d120a"], scene: "landscape", sky: ["#d9a066", "#f2d9a0"], gem: "#d83a3c", chain: true, plume: "#e9e3d2" },
  // 4 · the chancellor: white beard, soft blue cap, fur-trimmed robe
  { female: false, skin: "#ecc7a6", hair: "#e5e1d8", style: "long", wear: "beret", beard: "full", beardColor: "#ebe7df", gown: ["#1d4f8f", "#c9a44a", "#e9d48f"], collar: "fur", bg: ["#2e3b4a", "#0f1620"], scene: "window", sky: ["#9fc4e4", "#e5ecf4"], gem: "#f2c14e", chain: true },
  // 5 · the sultan: turban with a jewel, red silk, black beard
  { female: false, skin: "#c98f63", hair: "#1c1410", style: "covered", wear: "turban", beard: "pointed", beardColor: "#17110d", gown: ["#a11d2c", "#f0c25a", "#fff0b0"], collar: "high", bg: ["#2c5d57", "#0d2623"], scene: "arch", gem: "#37d3a0", turban: ["#f4efe2", "#d8b05a"] },
  // 6 · the lady in black: French hood, white ruff, pearls
  { female: true, skin: "#f4d8c2", hair: "#4a3020", style: "hood", wear: "hood", gown: ["#1f1f27", "#b9a36a", "#efe3b8"], collar: "ruff", bg: ["#5a2f3c", "#1a0c12"], scene: "curtain", drape: "#3d1a2a", gem: "#f4f0e8", pearls: true },
  // 7 · the emperor: golden-blond beard, arched crown, armour under a mantle
  { female: false, skin: "#eac3a0", hair: "#c79a52", style: "short", wear: "crown", beard: "full", beardColor: "#c29247", gown: ["#2e6b6d", "#e0b24a", "#fbe7a2"], collar: "armour", bg: ["#4a2230", "#1a0a10"], scene: "arch", gem: "#e24a3c", chain: true },
  // 8 · the prince: long chestnut hair, green velvet, plumed hat
  { female: false, skin: "#f1cfb3", hair: "#6a3a1e", style: "long", wear: "plume", gown: ["#2b6b3d", "#d8b04e", "#f2e2a0"], collar: "lace", bg: ["#35523f", "#10211a"], scene: "landscape", sky: ["#a9d4e6", "#f5ecc8"], gem: "#4a8cf0", chain: true, plume: "#f5f0e4" },
  // 9 · the empress: towering lace head-dress and a great white ruff, ivory gown
  { female: true, skin: "#f6dcc8", hair: "#a8742f", style: "hood", wear: "hennin", gown: ["#d9d3c2", "#d0a64a", "#fff3c4"], collar: "ruff", bg: ["#3b2a5c", "#150e26"], scene: "window", sky: ["#c9b6e6", "#f8e8d0"], gem: "#b356e0", pearls: true },
];

// ------------------------------------------------------------------ pieces
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("")}`;
}

function background(c, id) {
  const [a, b] = c.bg;
  let o = `<rect width="100" height="100" fill="url(#bg${id})"/><rect width="100" height="100" fill="url(#dm${id})" opacity="0.5"/>`;
  if (c.scene === "curtain") {
    const d = c.drape;
    o += `<path d="M0 0H44Q38 30 46 56 40 80 44 100H0Z" fill="url(#dr${id})"/><path d="M8 0Q14 40 6 100M20 0Q28 44 18 100M32 0Q40 46 30 100" fill="none" stroke="${shade(d, 0.55)}" stroke-width="2.4" opacity="0.7"/><path d="M14 0Q20 40 12 100M26 0Q34 44 24 100M38 0Q44 46 36 100" fill="none" stroke="${shade(d, 1.5)}" stroke-width="1.4" opacity="0.5"/><path d="M44 0Q38 30 46 56" fill="none" stroke="#e2b04a" stroke-width="2.2"/><circle cx="44" cy="30" r="2.4" fill="#e2b04a"/><path d="M44 31v9" stroke="#e2b04a" stroke-width="1.2"/><path d="M42 40h4l-1 7h-2Z" fill="#e2b04a"/>`;
    o += `<path d="M62 0H100V100H78Q86 60 70 30Q64 12 62 0Z" fill="${a}" opacity="0.35"/>`;
  } else if (c.scene === "window") {
    o += `<rect x="62" y="6" width="34" height="58" rx="17" fill="#2a1d14"/><path d="M65 62V25a14 14 0 0 1 28 0V62Z" fill="url(#sk${id})"/><path d="M65 50q10-8 14-2t14-5V62H65Z" fill="#6f9a6a" opacity="0.85"/><path d="M65 56q12-6 18 0t10-2V62H65Z" fill="#4a7a52" opacity="0.9"/><path d="M79 8V62M65 36H93" stroke="#2a1d14" stroke-width="1.6"/><rect x="60" y="62" width="38" height="3" fill="#8a6a3a"/>`;
  } else if (c.scene === "landscape") {
    o += `<rect y="0" width="100" height="62" fill="url(#sk${id})"/><path d="M0 52q18-14 36-2t34-6 30 6V100H0Z" fill="#5b7a52" opacity="0.8"/><path d="M0 60q24-12 50-2t50-4V100H0Z" fill="#3f5c3e"/><path d="M70 50h8V38l3-2v-5l3 2 3-2v5l3 2v12h6v8H70Z" fill="#7a6a58" opacity="0.75"/><path d="M12 56l10-18 12 18Z" fill="#6a6a78" opacity="0.5"/><rect x="0" y="66" width="100" height="40" fill="${shade(c.bg[1], 0.9)}" opacity="0.55"/>`;
  } else if (c.scene === "arch") {
    o += `<path d="M58 100V34a24 24 0 0 1 48 0V100Z" fill="url(#ar${id})"/><path d="M62 100V36a20 20 0 0 1 40 0V100" fill="none" stroke="#e2b04a" stroke-width="1.2" opacity="0.7"/><rect x="0" y="0" width="12" height="100" fill="${shade(c.bg[1], 1.4)}" opacity="0.55"/><rect x="12" y="0" width="3" height="100" fill="#e2b04a" opacity="0.4"/>`;
  }
  o += `<rect width="100" height="100" fill="url(#vg${id})"/>`;
  return o;
}

function torso(c, id) {
  const [main, trim, light] = c.gown;
  let o = `<g transform="translate(0 -3)">`;
  // shoulders and chest
  o += `<path d="M20 100C22 80 34 70 50 68L60 72L70 68C86 70 98 80 100 100Z" fill="url(#gw${id})"/>`;
  o += `<path d="M20 100C22 80 34 70 50 68L60 72L70 68C86 70 98 80 100 100Z" fill="url(#em${id})" opacity="0.55"/>`;
  // a lit edge on the left shoulder and a fold or two
  o += `<path d="M24 98C26 82 36 73 50 70" fill="none" stroke="${shade(main, 1.7)}" stroke-width="1.2" opacity="0.7"/><path d="M44 100Q48 86 56 78M76 100Q74 88 66 78" fill="none" stroke="${shade(main, 0.5)}" stroke-width="1.4" opacity="0.6"/>`;
  if (c.collar === "armour") o += `<path d="M34 76q26-12 52 0l4 24H30Z" fill="url(#ar2${id})" stroke="#7a5a1a" stroke-width="0.8"/><path d="M40 78q20-8 40 0M38 86q22-8 44 0M36 94q24-8 48 0" fill="none" stroke="#fff3c4" stroke-width="0.8" opacity="0.7"/>`;
  // neck
  o += `<path d="M53.4 54h13.2v12q-6.6 4.4-13.2 0Z" fill="url(#fc${id})"/><path d="M53.4 54h13.2v4.6q-6.6 3.8-13.2 0Z" fill="#2a1208" opacity="0.32"/><path d="M53.4 54h3.6v14q-2-.6-3.6-1.6Z" fill="#fff" opacity="0.1"/>`;
  // collar
  if (c.collar === "ruff") {
    // a pleated disc round the neck: a plate, scalloped along its lower edge, with pleats radiating from the neck
    let r = "";
    const n = 17;
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * Math.PI;
      const x = 60 - Math.cos(t) * 20.5;
      const y = 67.6 + Math.sin(t) * 7.4;
      r += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="3.9" ry="3.1" transform="rotate(${((t * 180) / Math.PI - 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="url(#rf${id})" stroke="#b8ad90" stroke-width="0.45"/>`;
    }
    let pl = "";
    for (let i = 0; i < 13; i++) {
      const t = (i / 12) * Math.PI;
      pl += `<path d="M${(60 - Math.cos(t) * 8).toFixed(1)} ${(66.4 + Math.sin(t) * 2.4).toFixed(1)}L${(60 - Math.cos(t) * 19.5).toFixed(1)} ${(67.6 + Math.sin(t) * 7).toFixed(1)}" stroke="#b3a88c" stroke-width="0.45" opacity="0.8"/>`;
    }
    o += `<ellipse cx="60" cy="68.4" rx="21" ry="8.6" fill="#8d826b" opacity="0.55"/>${r}<ellipse cx="60" cy="67.2" rx="19" ry="6.8" fill="url(#rf${id})" stroke="#b8ad90" stroke-width="0.4"/>${pl}<path d="M52 64q8 4.4 16 0" fill="none" stroke="#8d826b" stroke-width="0.8" opacity="0.7"/>`;
  } else if (c.collar === "lace") {
    let r = "";
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      r += `<circle cx="${(44 + t * 32).toFixed(1)}" cy="${(71 + 5 * Math.sin(t * Math.PI)).toFixed(1)}" r="3.6" fill="#f7f1e2" stroke="#cfc4a6" stroke-width="0.5"/><circle cx="${(44 + t * 32).toFixed(1)}" cy="${(71 + 5 * Math.sin(t * Math.PI)).toFixed(1)}" r="1.3" fill="none" stroke="#cfc4a6" stroke-width="0.4"/>`;
    }
    o += `<path d="M42 66q18 12 36 0l2 8q-20 11-40 0Z" fill="#f4ecd6" stroke="#cfc4a6" stroke-width="0.6"/>${r}`;
  } else if (c.collar === "ermine" || c.collar === "fur") {
    const fur = c.collar === "ermine" ? "#f6f2e8" : "#d9d0bd";
    o += `<path d="M26 100C26 84 36 73 50 69L60 74L70 69C84 73 94 84 94 100H84C84 88 76 80 68 78L60 84L52 78C44 80 36 88 36 100Z" fill="${fur}" stroke="#b9b09a" stroke-width="0.6"/>`;
    o += `<path d="M30 92C32 84 38 78 46 75M90 92C88 84 82 78 74 75" fill="none" stroke="#fff" stroke-width="1.4" opacity="0.8"/>`;
    if (c.collar === "ermine") {
      for (const [x, y] of [[32, 90], [36, 82], [42, 76], [88, 90], [84, 82], [78, 76], [30, 97], [90, 97], [39, 90], [81, 90], [47, 74], [73, 74]]) o += `<path d="M${x} ${y}l1.4 4 1.4-4-1.4 1.2Z" fill="#1c1c22"/><circle cx="${x + 1.4}" cy="${y - 0.5}" r="0.8" fill="#1c1c22"/>`;
    }
  } else if (c.collar === "high") {
    o += `<path d="M44 64Q60 74 76 64V74Q60 84 44 74Z" fill="url(#gw${id})" stroke="${trim}" stroke-width="1"/><path d="M44 74Q60 84 76 74" fill="none" stroke="${light}" stroke-width="1.2"/>`;
  } else if (c.collar === "armour") {
    o += `<path d="M42 66Q60 78 78 66V76Q60 88 42 76Z" fill="url(#ar2${id})" stroke="#7a5a1a" stroke-width="0.8"/>`;
  }
  // gold trim down the front, embroidery and buttons
  if (c.collar !== "ermine" && c.collar !== "armour") o += `<path d="M60 84V100" stroke="${trim}" stroke-width="2.4"/><circle cx="60" cy="88" r="1.2" fill="${light}"/><circle cx="60" cy="94" r="1.2" fill="${light}"/>`;
  // chain and pendant
  if (c.chain || c.pearls) {
    const dots = c.pearls ? "#f6f0e2" : trim;
    let ch = "";
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const x = 38 + t * 44;
      const y = 76 + 22 * Math.sin(t * Math.PI);
      ch += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${c.pearls ? 1.5 : 1.1}" fill="${dots}" stroke="${shade(trim, 0.6)}" stroke-width="0.3"/>`;
    }
    o += ch + `<path d="M60 98l-3.4-4.6L60 89l3.4 4.4Z" fill="${c.gem}" stroke="${trim}" stroke-width="0.9"/><path d="M60 89l-1.6 3 1.6 1.4 1.6-1.4Z" fill="#fff" opacity="0.6"/>`;
  }
  return `${o}</g>`;
}

function face(c, id) {
  const sk = c.skin;
  const dark = shade(sk, 0.78);
  let o = "";
  // ears first (hair may cover them)
  o += `<ellipse cx="${HX - 12.6}" cy="${HY + 3}" rx="2" ry="3.6" fill="${dark}"/><ellipse cx="${HX + 12.6}" cy="${HY + 3}" rx="2" ry="3.6" fill="${dark}"/>`;
  // the face: lit from the upper left
  o += `<path d="M${HX - 12.4} ${HY - 2}C${HX - 12.8} ${HY - 15} ${HX + 12.8} ${HY - 15} ${HX + 12.4} ${HY - 2}C${HX + 12.2} ${HY + 10} ${HX + 6} ${HY + 17} ${HX} ${HY + 17.4}C${HX - 6} ${HY + 17} ${HX - 12.2} ${HY + 10} ${HX - 12.4} ${HY - 2}Z" fill="url(#fc${id})"/>`;
  o += `<path d="M${HX + 4} ${HY - 12}C${HX + 14} ${HY - 4} ${HX + 10} ${HY + 12} ${HX} ${HY + 17.4}C${HX + 8} ${HY + 14} ${HX + 13} ${HY + 4} ${HX + 12.4} ${HY - 2}Z" fill="#000" opacity="0.1"/>`;
  o += `<path d="M${HX - 11.6} ${HY + 4}C${HX - 9} ${HY + 14} ${HX - 4} ${HY + 17} ${HX} ${HY + 17.4}C${HX + 4} ${HY + 17} ${HX + 9} ${HY + 14} ${HX + 11.6} ${HY + 4}C${HX + 8} ${HY + 12} ${HX + 3} ${HY + 14.6} ${HX} ${HY + 14.6}C${HX - 3} ${HY + 14.6} ${HX - 8} ${HY + 12} ${HX - 11.6} ${HY + 4}Z" fill="#6a2f1a" opacity="0.16"/><ellipse cx="${HX - 3}" cy="${HY - 9}" rx="6" ry="2.6" fill="#fff" opacity="0.12"/>`;
  // cheeks, nose, brows, eyes, mouth
  o += `<circle cx="${HX - 7}" cy="${HY + 7}" r="3.6" fill="#e07a6a" opacity="${c.female ? 0.22 : 0.12}"/><circle cx="${HX + 7}" cy="${HY + 7}" r="3.6" fill="#e07a6a" opacity="${c.female ? 0.22 : 0.12}"/>`;
  o += `<path d="M${HX - 0.6} ${HY - 1}C${HX - 1.6} ${HY + 4} ${HX - 2.8} ${HY + 6} ${HX - 2.2} ${HY + 8}Q${HX} ${HY + 9.4} ${HX + 2.4} ${HY + 8}C${HX + 2.6} ${HY + 6} ${HX + 1.4} ${HY + 4} ${HX + 1} ${HY - 1}" fill="none" stroke="${shade(sk, 0.6)}" stroke-width="0.7" stroke-linecap="round" opacity="0.7"/><path d="M${HX - 2.4} ${HY + 8.4}q2.4 1.2 4.8 0" fill="none" stroke="${shade(sk, 0.5)}" stroke-width="0.6" opacity="0.7"/>`;
  const brow = c.female ? shade(c.hair, 0.9) : shade(c.beardColor || c.hair, 0.8);
  const bw = c.female ? 0.9 : 1.4;
  o += `<path d="M${HX - 9} ${HY - 3.6}q4-3 7.4-1.2M${HX + 1.6} ${HY - 4.8}q3.4-1.8 7.4 1.2" fill="none" stroke="${brow}" stroke-width="${bw}" stroke-linecap="round"/>`;
  for (const dx of [-5.4, 5.4]) {
    const x = HX + dx;
    o += `<path d="M${x - 3.2} ${HY - 0.2}q3.2-3 6.4 0q-3.2 2.2-6.4 0Z" fill="#fbf8f2"/><circle cx="${x + 0.2}" cy="${HY - 0.6}" r="1.45" fill="${c.female ? "#4a6a8a" : "#4a3524"}"/><circle cx="${x + 0.2}" cy="${HY - 0.6}" r="0.7" fill="#0b0b10"/><circle cx="${x + 0.7}" cy="${HY - 1.1}" r="0.4" fill="#fff"/><path d="M${x - 3.4} ${HY - 0.2}q3.4-3.4 6.8 0" fill="none" stroke="#2a1a12" stroke-width="0.7" stroke-linecap="round"/><path d="M${x - 3} ${HY + 1.4}q3 1.4 6 0" fill="none" stroke="${shade(sk, 0.6)}" stroke-width="0.4" opacity="0.6"/>`;
  }
  const lip = c.female ? "#c4505a" : "#b4605a";
  o += `<path d="M${HX - 3.6} ${HY + 12.2}q1.8-1.8 3.6-0.6q1.8-1.2 3.6 0.6q-3.6 1.4-7.2 0Z" fill="${lip}"/><path d="M${HX - 3.6} ${HY + 12.2}q3.6 3.2 7.2 0q-3.6 0.6-7.2 0Z" fill="${shade(lip, 1.15)}"/><path d="M${HX - 3.8} ${HY + 12.2}q3.8 0.8 7.6 0" fill="none" stroke="${shade(lip, 0.55)}" stroke-width="0.5"/>`;
  return o;
}

function beard(c) {
  if (!c.beard) return "";
  const col = c.beardColor;
  const hi = shade(col, 1.35);
  if (c.beard === "stache") return `<path d="M${HX - 7.4} ${HY + 10.6}q3.8-3.4 7.4-1.2q3.6-2.2 7.4 1.2q-3.2 3.4-7.4 1.2q-4.2 2.2-7.4-1.2Z" fill="${col}"/><path d="M${HX - 5} ${HY + 10}q3-1.6 5 0" fill="none" stroke="${hi}" stroke-width="0.5" opacity="0.6"/>`;
  if (c.beard === "pointed") return `<path d="M${HX - 7.4} ${HY + 10.6}q3.8-3.4 7.4-1.2q3.6-2.2 7.4 1.2q-3.2 3.4-7.4 1.2q-4.2 2.2-7.4-1.2Z" fill="${col}"/><path d="M${HX - 5} ${HY + 14}q5 8 5 14 0-6 5-14q-5 2-10 0Z" fill="${col}"/><path d="M${HX - 2} ${HY + 16}q2 6 2 10" fill="none" stroke="${hi}" stroke-width="0.5" opacity="0.5"/>`;
  return `<path d="M${HX - 12.6} ${HY + 2}C${HX - 13.6} ${HY + 14} ${HX - 9} ${HY + 24} ${HX} ${HY + 27}C${HX + 9} ${HY + 24} ${HX + 13.6} ${HY + 14} ${HX + 12.6} ${HY + 2}C${HX + 10} ${HY + 8} ${HX + 8} ${HY + 9} ${HX + 4} ${HY + 10.4}Q${HX} ${HY + 9} ${HX - 4} ${HY + 10.4}C${HX - 8} ${HY + 9} ${HX - 10} ${HY + 8} ${HX - 12.6} ${HY + 2}Z" fill="${col}"/><path d="M${HX - 7.4} ${HY + 10.6}q3.8-3.6 7.4-1.2q3.6-2.4 7.4 1.2q-3.2 3-7.4 1q-4.2 2-7.4-1Z" fill="${shade(col, 0.9)}"/><path d="M${HX - 8} ${HY + 14}q2 6 4 10M${HX} ${HY + 14}q0 6 0 12M${HX + 8} ${HY + 14}q-2 6-4 10" fill="none" stroke="${hi}" stroke-width="0.6" opacity="0.5"/><path d="M${HX - 4} ${HY + 11.6}q4 2 8 0" fill="none" stroke="#3a1a1a" stroke-width="0.5" opacity="0.5"/>`;
}

// hair behind the head, and the part that falls over the forehead
function hairBack(c) {
  const h = c.hair;
  switch (c.style) {
    case "long":
      return `<path d="M${HX - 15} ${HY - 4}C${HX - 18} ${HY + 12} ${HX - 17} ${HY + 26} ${HX - 20} ${HY + 36}L${HX - 6} ${HY + 30}L${HX + 6} ${HY + 30}L${HX + 20} ${HY + 36}C${HX + 17} ${HY + 26} ${HX + 18} ${HY + 12} ${HX + 15} ${HY - 4}Z" fill="${h}"/>`;
    case "updo":
    case "braids":
      return `<ellipse cx="${HX}" cy="${HY - 4}" rx="16" ry="17" fill="${h}"/>`;
    case "hood":
      return `<ellipse cx="${HX}" cy="${HY - 2}" rx="15" ry="16" fill="${h}"/>`;
    case "short":
      return `<ellipse cx="${HX}" cy="${HY - 3}" rx="14.6" ry="16.6" fill="${h}"/>`;
    default:
      return "";
  }
}

function hairFront(c) {
  const h = c.hair;
  const hi = shade(h, 1.5);
  switch (c.style) {
    case "long":
      return `<path d="M${HX - 13} ${HY - 3}C${HX - 14} ${HY - 17} ${HX + 14} ${HY - 17} ${HX + 13} ${HY - 3}C${HX + 9} ${HY - 11} ${HX + 2} ${HY - 12} ${HX - 3} ${HY - 11}C${HX - 8} ${HY - 10} ${HX - 11} ${HY - 7} ${HX - 13} ${HY - 3}Z" fill="${h}"/><path d="M${HX - 10} ${HY - 10}q8-5 18-1" fill="none" stroke="${hi}" stroke-width="0.8" opacity="0.5"/><path d="M${HX - 15} ${HY + 4}C${HX - 16} ${HY + 18} ${HX - 18} ${HY + 28} ${HX - 20} ${HY + 36}" fill="none" stroke="${hi}" stroke-width="0.8" opacity="0.35"/>`;
    case "updo":
      return `<path d="M${HX - 13} ${HY - 2}C${HX - 14.4} ${HY - 17} ${HX + 14.4} ${HY - 17} ${HX + 13} ${HY - 2}C${HX + 10} ${HY - 10} ${HX + 4} ${HY - 11.4} ${HX} ${HY - 7}C${HX - 4} ${HY - 11.4} ${HX - 10} ${HY - 10} ${HX - 13} ${HY - 2}Z" fill="${h}"/><path d="M${HX - 10} ${HY - 11}q6-5 14-3M${HX} ${HY - 13}q6 0 10 4" fill="none" stroke="${hi}" stroke-width="0.8" opacity="0.5"/><circle cx="${HX + 13}" cy="${HY - 12}" r="5" fill="${h}"/><path d="M${HX + 10} ${HY - 13}q3-3 6 0" fill="none" stroke="${hi}" stroke-width="0.7" opacity="0.5"/>`;
    case "braids":
      return `<path d="M${HX - 13} ${HY - 2}C${HX - 14.4} ${HY - 16} ${HX + 14.4} ${HY - 16} ${HX + 13} ${HY - 2}C${HX + 10} ${HY - 9} ${HX + 3} ${HY - 10} ${HX} ${HY - 7}C${HX - 3} ${HY - 10} ${HX - 10} ${HY - 9} ${HX - 13} ${HY - 2}Z" fill="${h}"/><path d="M${HX - 13} ${HY - 4}Q${HX - 19} ${HY + 6} ${HX - 14} ${HY + 16}M${HX + 13} ${HY - 4}Q${HX + 19} ${HY + 6} ${HX + 14} ${HY + 16}" fill="none" stroke="${h}" stroke-width="5" stroke-linecap="round"/><path d="M${HX - 13} ${HY - 2}Q${HX - 18} ${HY + 6} ${HX - 14} ${HY + 14}M${HX + 13} ${HY - 2}Q${HX + 18} ${HY + 6} ${HX + 14} ${HY + 14}" fill="none" stroke="${hi}" stroke-width="0.7" stroke-dasharray="1.6 1.6" opacity="0.7"/>`;
    case "hood":
      return `<path d="M${HX - 12.6} ${HY - 3}C${HX - 12} ${HY - 11} ${HX - 5} ${HY - 13} ${HX} ${HY - 10}C${HX + 5} ${HY - 13} ${HX + 12} ${HY - 11} ${HX + 12.6} ${HY - 3}C${HX + 9} ${HY - 9} ${HX + 4} ${HY - 8.4} ${HX} ${HY - 6}C${HX - 4} ${HY - 8.4} ${HX - 9} ${HY - 9} ${HX - 12.6} ${HY - 3}Z" fill="${h}"/>`;
    case "short":
      return `<path d="M${HX - 13} ${HY - 2}C${HX - 14.4} ${HY - 17} ${HX + 14.4} ${HY - 17} ${HX + 13} ${HY - 2}C${HX + 11} ${HY - 8} ${HX + 5} ${HY - 10} ${HX} ${HY - 9}C${HX - 5} ${HY - 10} ${HX - 11} ${HY - 8} ${HX - 13} ${HY - 2}Z" fill="${h}"/><path d="M${HX - 9} ${HY - 11}q6-3 12-1" fill="none" stroke="${hi}" stroke-width="0.7" opacity="0.5"/>`;
    default:
      return "";
  }
}

function headwear(c, id) {
  const [, trim, light] = c.gown;
  const gold = `url(#gd${id})`;
  switch (c.wear) {
    case "crown": {
      const gems = [[-9, "#d83a3c"], [-3, c.gem], [3, "#2f73d4"], [9, "#27a064"]];
      let o = `<path d="M${HX - 14} ${HY - 11}L${HX - 15} ${HY - 22}L${HX - 8} ${HY - 17}L${HX - 4} ${HY - 25}L${HX} ${HY - 18}L${HX + 4} ${HY - 25}L${HX + 8} ${HY - 17}L${HX + 15} ${HY - 22}L${HX + 14} ${HY - 11}Z" fill="${gold}" stroke="#7a5214" stroke-width="0.8" stroke-linejoin="round"/>`;
      o += `<path d="M${HX - 14.4} ${HY - 11}H${HX + 14.4}V${HY - 7.6}Q${HX} ${HY - 5.4} ${HX - 14.4} ${HY - 7.6}Z" fill="${gold}" stroke="#7a5214" stroke-width="0.8"/>`;
      for (const [dx, col] of gems) o += `<ellipse cx="${HX + dx}" cy="${HY - 8.8}" rx="1.7" ry="1.9" fill="${col}" stroke="#fff" stroke-width="0.4"/><ellipse cx="${HX + dx - 0.5}" cy="${HY - 9.4}" rx="0.5" ry="0.5" fill="#fff" opacity="0.8"/>`;
      for (const dx of [-15, -4, 4, 15]) o += `<circle cx="${HX + dx}" cy="${HY - (dx === -4 || dx === 4 ? 25.6 : 22.6)}" r="1.5" fill="#f6f0e2" stroke="#b8a878" stroke-width="0.4"/>`;
      o += `<path d="M${HX - 12} ${HY - 12}q12-3 24 0" fill="none" stroke="#fff3c4" stroke-width="0.8" opacity="0.7"/>`;
      return o;
    }
    case "net": {
      let o = `<path d="M${HX - 14} ${HY - 4}C${HX - 15} ${HY - 17} ${HX + 15} ${HY - 17} ${HX + 14} ${HY - 4}C${HX + 10} ${HY - 12} ${HX - 10} ${HY - 12} ${HX - 14} ${HY - 4}Z" fill="${shade(c.hair, 0.8)}" opacity="0.5"/>`;
      o += `<path d="M${HX - 14} ${HY - 6}C${HX - 15} ${HY - 18} ${HX + 15} ${HY - 18} ${HX + 14} ${HY - 6}" fill="none" stroke="${trim}" stroke-width="1.2"/>`;
      for (let i = 0; i < 6; i++) {
        const x = HX - 11 + i * 4.4;
        o += `<path d="M${x} ${HY - 15}L${x + 4.4} ${HY - 9}M${x + 4.4} ${HY - 15}L${x} ${HY - 9}" stroke="${trim}" stroke-width="0.5" opacity="0.8"/><circle cx="${x + 2.2}" cy="${HY - 12}" r="0.9" fill="#f6f0e2"/>`;
      }
      o += `<path d="M${HX - 4} ${HY - 15}l4-3 4 3-4 3Z" fill="${c.gem}" stroke="${trim}" stroke-width="0.7"/>`;
      return o;
    }
    case "cap": {
      const feather = c.plume || "#eee";
      return `<path d="M${HX - 15} ${HY - 8}Q${HX - 16} ${HY - 22} ${HX} ${HY - 21}Q${HX + 16} ${HY - 22} ${HX + 15} ${HY - 8}Q${HX} ${HY - 13} ${HX - 15} ${HY - 8}Z" fill="#1d1d22" stroke="#000" stroke-width="0.6"/><path d="M${HX - 16} ${HY - 8}Q${HX} ${HY - 13} ${HX + 16} ${HY - 8}" fill="none" stroke="${trim}" stroke-width="1.8"/><path d="M${HX - 11} ${HY - 17}q10-4 22 0" fill="none" stroke="#4a4a56" stroke-width="0.7" opacity="0.8"/><path d="M${HX + 4} ${HY - 19}C${HX + 16} ${HY - 34} ${HX + 28} ${HY - 26} ${HX + 24} ${HY - 12}C${HX + 22} ${HY - 22} ${HX + 14} ${HY - 24} ${HX + 4} ${HY - 19}Z" fill="${feather}" stroke="#bdb59f" stroke-width="0.5"/><path d="M${HX + 6} ${HY - 20}C${HX + 16} ${HY - 28} ${HX + 24} ${HY - 22} ${HX + 24} ${HY - 13}" fill="none" stroke="#9c947c" stroke-width="0.5"/><circle cx="${HX + 4}" cy="${HY - 12}" r="2" fill="${c.gem}" stroke="${trim}" stroke-width="0.6"/>`;
    }
    case "beret":
      return `<path d="M${HX - 16} ${HY - 7}C${HX - 20} ${HY - 22} ${HX - 4} ${HY - 28} ${HX + 10} ${HY - 24}C${HX + 22} ${HY - 21} ${HX + 20} ${HY - 10} ${HX + 15} ${HY - 7}C${HX} ${HY - 12} ${HX - 8} ${HY - 11} ${HX - 16} ${HY - 7}Z" fill="url(#bt${id})" stroke="#0e2748" stroke-width="0.7"/><path d="M${HX - 12} ${HY - 19}q10-6 22-2M${HX - 8} ${HY - 14}q10-3 20-1" fill="none" stroke="${shade(c.gown[0], 1.6)}" stroke-width="0.7" opacity="0.6"/><path d="M${HX - 16} ${HY - 7}Q${HX} ${HY - 12} ${HX + 15} ${HY - 7}" fill="none" stroke="${trim}" stroke-width="1.4"/><circle cx="${HX + 17}" cy="${HY - 11}" r="1.6" fill="${trim}"/>`;
    case "turban": {
      const [w, g] = c.turban;
      let o = `<ellipse cx="${HX}" cy="${HY - 10}" rx="17" ry="9.4" fill="${w}" stroke="#b8ad90" stroke-width="0.6"/>`;
      for (let i = 0; i < 5; i++) o += `<path d="M${HX - 16 + i * 1.6} ${HY - 5 - i * 1.4}Q${HX} ${HY - 17 - i * 1.8} ${HX + 16 - i * 1.6} ${HY - 5 - i * 1.4}" fill="none" stroke="${i % 2 ? g : "#c7bb9c"}" stroke-width="1.3"/>`;
      o += `<path d="M${HX - 15} ${HY - 7}q-3 10 2 14M${HX + 15} ${HY - 7}q3 8 -2 12" fill="none" stroke="${w}" stroke-width="3"/>`;
      o += `<path d="M${HX - 4} ${HY - 12}l4-5 4 5-4 4Z" fill="${c.gem}" stroke="${g}" stroke-width="0.9"/><path d="M${HX} ${HY - 17}C${HX + 2} ${HY - 26} ${HX + 10} ${HY - 28} ${HX + 11} ${HY - 22}" fill="none" stroke="#f4efe2" stroke-width="2" stroke-linecap="round"/>`;
      return o;
    }
    case "hood":
      return `<path d="M${HX - 15} ${HY + 4}C${HX - 18} ${HY - 10} ${HX - 12} ${HY - 22} ${HX} ${HY - 21}C${HX + 12} ${HY - 22} ${HX + 18} ${HY - 10} ${HX + 15} ${HY + 4}C${HX + 14} ${HY - 6} ${HX + 10} ${HY - 13} ${HX} ${HY - 12}C${HX - 10} ${HY - 13} ${HX - 14} ${HY - 6} ${HX - 15} ${HY + 4}Z" fill="#17171d" stroke="#000" stroke-width="0.5"/><path d="M${HX - 14} ${HY - 6}C${HX - 10} ${HY - 15} ${HX + 10} ${HY - 15} ${HX + 14} ${HY - 6}" fill="none" stroke="${trim}" stroke-width="1.2"/>${[-10, -6, -2, 2, 6, 10].map((dx) => `<circle cx="${HX + dx}" cy="${(HY - 12.4 + 0.07 * dx * dx / 3).toFixed(1)}" r="1.1" fill="#f6f0e2" stroke="#b8a878" stroke-width="0.3"/>`).join("")}<path d="M${HX + 14} ${HY - 4}Q${HX + 24} ${HY + 6} ${HX + 20} ${HY + 24}" fill="none" stroke="#17171d" stroke-width="3"/>`;
    case "hennin":
      return `<path d="M${HX - 14} ${HY - 5}L${HX - 4} ${HY - 40}Q${HX} ${HY - 44} ${HX + 4} ${HY - 40}L${HX + 14} ${HY - 5}Q${HX} ${HY - 12} ${HX - 14} ${HY - 5}Z" fill="url(#hn${id})" stroke="${shade(trim, 0.7)}" stroke-width="0.8"/><path d="M${HX - 11} ${HY - 12}Q${HX} ${HY - 17} ${HX + 11} ${HY - 12}M${HX - 8} ${HY - 22}Q${HX} ${HY - 26} ${HX + 8} ${HY - 22}M${HX - 5} ${HY - 32}Q${HX} ${HY - 35} ${HX + 5} ${HY - 32}" fill="none" stroke="${trim}" stroke-width="1"/><path d="M${HX - 4} ${HY - 40}C${HX - 24} ${HY - 38} ${HX - 30} ${HY - 18} ${HX - 22} ${HY + 4}M${HX + 4} ${HY - 40}C${HX + 24} ${HY - 38} ${HX + 30} ${HY - 18} ${HX + 22} ${HY + 4}" fill="none" stroke="#f3eee0" stroke-width="3.4" opacity="0.8"/><path d="M${HX - 14} ${HY - 4}C${HX - 16} ${HY - 14} ${HX + 16} ${HY - 14} ${HX + 14} ${HY - 4}" fill="none" stroke="${trim}" stroke-width="1.6"/>${[-9, -3, 3, 9].map((dx) => `<circle cx="${HX + dx}" cy="${(HY - 9.6 - 0.04 * (81 - dx * dx) / 9).toFixed(1)}" r="1.3" fill="#f6f0e2" stroke="#b8a878" stroke-width="0.3"/>`).join("")}<circle cx="${HX}" cy="${HY - 27}" r="2.2" fill="${c.gem}" stroke="${trim}" stroke-width="0.7"/>`;
    case "plume": {
      return `<ellipse cx="${HX + 2}" cy="${HY - 10}" rx="21" ry="5.4" fill="#16301f" stroke="#0a1a10" stroke-width="0.6"/><path d="M${HX - 13} ${HY - 11}C${HX - 14} ${HY - 26} ${HX + 16} ${HY - 28} ${HX + 15} ${HY - 11}Z" fill="url(#bt${id})" stroke="#0a1a10" stroke-width="0.6"/><path d="M${HX - 14} ${HY - 11}Q${HX + 1} ${HY - 7} ${HX + 16} ${HY - 11}" fill="none" stroke="${trim}" stroke-width="1.6"/><path d="M${HX + 8} ${HY - 22}C${HX + 22} ${HY - 40} ${HX + 36} ${HY - 28} ${HX + 28} ${HY - 10}C${HX + 28} ${HY - 22} ${HX + 20} ${HY - 28} ${HX + 8} ${HY - 22}Z" fill="${c.plume}" stroke="#bdb59f" stroke-width="0.5"/><path d="M${HX + 10} ${HY - 23}C${HX + 22} ${HY - 34} ${HX + 32} ${HY - 24} ${HX + 28} ${HY - 11}" fill="none" stroke="#9c947c" stroke-width="0.5"/><path d="M${HX + 4} ${HY - 13}l2-3 2 3-2 3Z" fill="${c.gem}" stroke="${trim}" stroke-width="0.6"/>`;
    }
    default:
      return "";
  }
}

function frame() {
  return `<rect x="1.6" y="1.6" width="96.8" height="96.8" rx="6" fill="none" stroke="url(#fr)" stroke-width="3.2"/><rect x="3.6" y="3.6" width="92.8" height="92.8" rx="4.4" fill="none" stroke="#5a3a0a" stroke-width="0.7" opacity="0.8"/><rect x="0.8" y="0.8" width="98.4" height="98.4" rx="6.6" fill="none" stroke="#fff3c4" stroke-width="0.5" opacity="0.7"/>${[[4, 4, 1, 1], [96, 4, -1, 1], [4, 96, 1, -1], [96, 96, -1, -1]].map(([x, y, sx, sy]) => `<path d="M${x} ${y + 6 * sy}Q${x} ${y} ${x + 6 * sx} ${y}" fill="none" stroke="#fff3c4" stroke-width="0.9" opacity="0.8"/><circle cx="${x + 2 * sx}" cy="${y + 2 * sy}" r="1.4" fill="#f2bd2e" stroke="#7a5214" stroke-width="0.4"/>`).join("")}`;
}

export function nobleArt(id) {
  const c = CAST[id % CAST.length];
  const [main, trim, light] = c.gown;
  const [b1, b2] = c.bg;
  const sky = c.sky || ["#a9cde0", "#f1e4c0"];
  const defs = `<defs>
<radialGradient id="bg${id}" cx="0.7" cy="0.3" r="0.9"><stop offset="0" stop-color="${shade(b1, 1.5)}"/><stop offset="0.55" stop-color="${b1}"/><stop offset="1" stop-color="${b2}"/></radialGradient>
<radialGradient id="vg${id}" cx="0.6" cy="0.45" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></radialGradient>
<pattern id="dm${id}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M4 0.8L7.2 4 4 7.2 0.8 4Z" fill="none" stroke="${shade(b1, 1.7)}" stroke-width="0.4" opacity="0.5"/><circle cx="4" cy="4" r="0.7" fill="${shade(b1, 1.8)}" opacity="0.4"/></pattern>
<linearGradient id="sk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>
<linearGradient id="dr${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(c.drape || b1, 0.6)}"/><stop offset="0.5" stop-color="${c.drape || b1}"/><stop offset="1" stop-color="${shade(c.drape || b1, 0.7)}"/></linearGradient>
<linearGradient id="ar${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6d58a" stop-opacity="0.75"/><stop offset="1" stop-color="${b1}" stop-opacity="0.2"/></linearGradient>
<linearGradient id="gw${id}" x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stop-color="${shade(main, 1.5)}"/><stop offset="0.5" stop-color="${main}"/><stop offset="1" stop-color="${shade(main, 0.55)}"/></linearGradient>
<pattern id="em${id}" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M3.5 0.6L6.4 3.5 3.5 6.4 0.6 3.5Z" fill="none" stroke="${trim}" stroke-width="0.5"/><circle cx="3.5" cy="3.5" r="0.8" fill="${light}"/></pattern>
<linearGradient id="gd${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset="0.5" stop-color="#f2bd2e"/><stop offset="1" stop-color="#a8700f"/></linearGradient>
<linearGradient id="ar2${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset="0.45" stop-color="${trim}"/><stop offset="1" stop-color="#6a4a12"/></linearGradient>
<radialGradient id="fc${id}" cx="0.38" cy="0.32" r="0.85"><stop offset="0" stop-color="${shade(c.skin, 1.1)}"/><stop offset="0.6" stop-color="${c.skin}"/><stop offset="1" stop-color="${shade(c.skin, 0.72)}"/></radialGradient>
<radialGradient id="rf${id}" cx="0.4" cy="0.3" r="0.9"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d9d0b8"/></radialGradient>
<linearGradient id="bt${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(main, 1.6)}"/><stop offset="1" stop-color="${shade(main, 0.6)}"/></linearGradient>
<linearGradient id="hn${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(main, 1.15)}"/><stop offset="1" stop-color="${shade(main, 0.7)}"/></linearGradient>
<radialGradient id="lt${id}" cx="0.3" cy="0.2" r="0.9"><stop offset="0" stop-color="#fff6d8" stop-opacity="0.22"/><stop offset="0.6" stop-color="#fff6d8" stop-opacity="0"/></radialGradient>
<linearGradient id="fr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset="0.35" stop-color="#e2ad2e"/><stop offset="0.7" stop-color="#b57d14"/><stop offset="1" stop-color="#f5d56a"/></linearGradient>
</defs>`;
  const hairFirst = c.wear === "hennin" || c.style === "long";
  return (
    defs +
    background(c, id) +
    (hairFirst ? hairBack(c) : "") +
    torso(c, id) +
    (hairFirst ? "" : hairBack(c)) +
    face(c, id) +
    hairFront(c) +
    beard(c) +
    headwear(c, id) +
    `<rect width="100" height="100" fill="url(#lt${id})"/>` +
    frame()
  );
}
