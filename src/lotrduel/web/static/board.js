// The central board: the map of Middle-earth with its seven regions, and the Quest of the Ring track.
// Both are persistent elements patched in place by `update(...)`; the map's backdrop is static SVG and everything that
// moves or pulses (pawns, Fortresses, highlights) is HTML, so an idle table repaints nothing.

import { h, s } from "/static/shared/dom.js";
import { ic } from "./art.js";
import { FIGURE_DEFS, FRODO_SAM, ICONS, NAZGUL, RING_BLACK, RING_GOLD } from "./quest-art.js";

// Where each region's city sits on the map art (map-art.svg is 1000 x 680; the same numbers as in scripts/lotrduel/mapgen).
const CITY = { lindon: [112, 262], arnor: [292, 214], rhovanion: [742, 186], enedwaith: [404, 392], rohan: [652, 350], gondor: [470, 604], mordor: [796, 548] };
const MAP_W = 1000;
const MAP_H = 680;
// Where the two sides' Unit stacks stand next to a city (map units from the city): Fellowship left, Sauron right.
const STACK = { arnor: [[-38, 70], [38, 70]] };
const STACK_DEFAULT = [[-84, 4], [84, 4]];
export const SIDE_COLOR = ["#eef3fb", "#c4321f"]; // Fellowship, Sauron
const MAX_PAWNS = 6;
const MAP_URL = new URL("./map-art.svg", import.meta.url).href;

// One Unit: a round token seen from a slant (the White Tree for the Fellowship, the Eye's flame for Sauron).
const GLYPH = [
  '<g stroke="#27456f" stroke-width="1.7" stroke-linecap="round" fill="none"><path d="M0 8V-1M0 3L-4.5 -1.5M0 3L4.5 -1.5M0 -1L-3.4 -5M0 -1L3.4 -5M0 -1V-6"/></g>',
  '<path d="M-8.5 0Q0 -9 8.5 0Q0 9 -8.5 0Z" fill="#ff8a1a" stroke="#ffd27a" stroke-width="1.1"/><ellipse rx="1.6" ry="6.2" fill="#1b0a05"/>',
];
const PIECE = [
  ["#f6f2e6", "#8fa6c8", "#c9d7ec", "#31507d"],
  ["#24100c", "#4a0f08", "#d2452a", "#120503"],
];
export function pieceSvg(side, cls = "pw") {
  const [face, edge, rim, line] = PIECE[side];
  const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  el.setAttribute("class", cls);
  el.setAttribute("viewBox", "-12 -8 24 19");
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<path d="M-11 0v4a11 6.6 0 0 0 22 0v-4z" fill="${edge}" stroke="${line}"/><ellipse rx="11" ry="6.6" fill="${face}" stroke="${line}" stroke-width="1.1"/><ellipse rx="8.6" ry="5.1" fill="none" stroke="${rim}" stroke-width="1.2"/><g transform="scale(.62 .4)">${GLYPH[side]}</g>`;
  return el;
}
// A Fortress: a crenellated tower in the side's colour.
function towerSvg(side) {
  const [col, dk] = side === 0 ? ["#eef3fb", "#7a93b5"] : ["#c4321f", "#4a0f08"];
  const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  el.setAttribute("class", `rfort f${side}`);
  el.setAttribute("viewBox", "-10 -21 20 24");
  el.innerHTML = `<ellipse cx="0" cy="1" rx="9" ry="2.6" fill="#000" opacity=".35"/><path d="M-6 0V-14h-2v-5h3v2h2v-2h2v2h2v-2h3v5h-2V0Z" fill="${col}" stroke="${dk}" stroke-width="1.1" stroke-linejoin="round"/><path d="M0-14H6V0H0Z" fill="#000" opacity=".16"/><path d="M-1.5 0v-5a1.5 1.5 0 0 1 3 0v5z" fill="${dk}"/>`;
  return el;
}

// ---------------------------------------------------------------------------------------------- the map
export function buildMap(cfg, onRegion) {
  const rgn = {};
  const el = h("div", { class: "map" }, h("img", { class: "map-bg", src: MAP_URL, alt: "", draggable: "false" }));
  for (const id of cfg.regions) {
    const stack = STACK[id] || STACK_DEFAULT;
    const pawns = [0, 1].map((side) => h("div", { class: `grp g${side}`, style: { left: `${(stack[side][0] / MAP_W) * 54}em`, top: `${(stack[side][1] / MAP_W) * 54}em` } }, h("span", { class: "pws" }), h("b", { class: "cnt" })));
    const forts = [0, 1].map((side) => {
      const t = towerSvg(side);
      t.style.left = `${((side ? 50 : -50) / MAP_W) * 54}em`;
      t.append(s("title", {}, `${cfg.sides[side]} Fortress`));
      return t;
    });
    const hit = h("span", { class: "rgn-hit" });
    const node = h(
      "button",
      { class: "rgn", "data-region": id, style: { left: `${(CITY[id][0] / MAP_W) * 100}%`, top: `${(CITY[id][1] / MAP_H) * 100}%` }, onclick: () => onRegion(id) },
      hit,
      h("span", { class: "rgn-anchor" }, h("span", { class: "rgn-plaque" }, h("span", { class: "rgn-name" }, cfg.region_names[id])), forts, pawns),
    );
    rgn[id] = { node, hit, pawns, forts, n: [0, 0], fort: [false, false] };
    el.append(node);
  }
  return {
    el,
    rgn,
    // game: snapshot; ui: { targets: Set|null, sources: Set|null, chosen: region|null }; fx(event) for animations
    update(game, ui = {}, fresh = {}) {
      for (const id of cfg.regions) {
        const r = rgn[id];
        const [a, b] = game.units[id];
        const f = game.fortress[id];
        [a, b].forEach((n, side) => {
          const box = r.pawns[side].firstChild;
          const grow = n > r.n[side];
          const show = Math.min(n, MAX_PAWNS);
          while (box.childNodes.length > show) box.lastChild.remove();
          while (box.childNodes.length < show) {
            const pw = pieceSvg(side);
            pw.style.setProperty("--i", box.childNodes.length);
            if (grow && fresh.pop) pw.classList.add("pop");
            box.append(pw);
          }
          const cnt = r.pawns[side].lastChild;
          cnt.textContent = n > 1 ? n : "";
          r.pawns[side].classList.toggle("has", n > 0);
          r.n[side] = n;
        });
        [0, 1].forEach((side) => {
          const el = r.forts[side];
          const was = r.fort[side];
          el.classList.toggle("on", f[side]);
          if (f[side] && !was && fresh.pop) {
            el.classList.remove("drop");
            void el.getBoundingClientRect();
            el.classList.add("drop");
          }
          r.fort[side] = f[side];
        });
        r.node.classList.toggle("target", !!ui.targets?.has(id));
        r.node.classList.toggle("source", !!ui.sources?.has(id));
        r.node.classList.toggle("chosen", ui.chosen === id);
        r.node.disabled = !(ui.targets?.has(id) || ui.sources?.has(id));
        r.node.classList.toggle("mine0", game.present0?.includes(id));
      }
    },
    // A one-off effect on a region (conflict flash, hit, arrival …).
    flash(id, kind) {
      const hit = rgn[id].hit;
      hit.className = "rgn-hit";
      void hit.offsetWidth;
      hit.className = `rgn-hit ${kind}`;
    },
    center(id) {
      const m = el.getBoundingClientRect();
      const r = rgn[id].hit.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, map: m };
    },
  };
}

// ---------------------------------------------------------------------------------------------- the Quest track
// Frodo's road is the lower strip; the Nazgûl's glass slider lies on it above. When Frodo walks, the glass slides on
// with him (the gap never grows); the Nazgûl walks along the glass towards Frodo's end of it. Each strip has Bonus
// spaces 3 / 6 / 9 / 12 steps from its own start, and the Nazgûl's ride on the glass.
const QW = 1000;
const QH = 192;
const DX = 31.4;
const X0 = 40;
const Y_BASE = 156;
const Y_GLASS = 108;
const STEPS = 14;
const xOf = (a) => X0 + a * DX;
const SVGNS = "http://www.w3.org/2000/svg";
const BONUS_TEXT = { coin: "Take 1 Coin", unit: "Place 1 Unit in any region", turn: "Take another turn", fortress: "Remove 1 enemy Fortress" };

function disc(x, y, kind, tint) {
  const body = kind
    ? `<circle cx="${x}" cy="${y + 1.5}" r="14.5" fill="#000" opacity=".35"/><circle cx="${x}" cy="${y}" r="14.6" fill="#1b130b" stroke="${tint}" stroke-width="2.2"/><circle cx="${x}" cy="${y}" r="11.6" fill="#3a2a14" stroke="#8a6a24" stroke-width=".9"/><g transform="translate(${x} ${y})">${ICONS[kind]}</g>`
    : `<circle cx="${x}" cy="${y + 1.6}" r="12" fill="#000" opacity=".35"/><circle cx="${x}" cy="${y}" r="12" fill="#f4efe0" stroke="${tint}" stroke-width="1.4"/><circle cx="${x - 2}" cy="${y - 3}" r="4.5" fill="#fff" opacity=".5"/><path d="M${x} ${y - 6}l1.5 4.5 4.5 1.5-4.5 1.5-1.5 4.5-1.5-4.5-4.5-1.5 4.5-1.5z" fill="#c9b27a" opacity=".75"/>`;
  const title = kind ? `<title>${BONUS_TEXT[kind]}</title>` : "";
  return `<g class="qd${kind ? " bonus" : ""}">${body}<path class="chk" d="M${x - 5} ${y}l3.6 4 6.4-8" stroke="#f6d663" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${title}</g>`;
}

function questStatic(bonusSteps) {
  const kindAt = (s) => bonusSteps[String(s)];
  const r = (() => {
    let a = 3;
    return () => ((a = (a * 1103515245 + 12345) % 2147483648) / 2147483648);
  })();
  let stars = "";
  for (let i = 0; i < 40; i++) {
    const x = r() * 1000, y = 6 + r() * 64;
    stars += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.5 + r() * 0.8).toFixed(1)}" fill="${x < 600 ? "#fff6d0" : "#ffb070"}" opacity="${(0.25 + r() * 0.45).toFixed(2)}"/>`;
  }
  const yb = Y_BASE;
  const bx0 = xOf(14), bx1 = xOf(28);
  // the road: 15 spaces from Frodo's start to Mount Doom
  let road = `<path d="M${bx0 - 22} ${yb + 16}H${bx1 + 22}a14 14 0 0 0 0-32H${bx0 - 22}a14 14 0 0 0 0 32Z" fill="#14100a" opacity=".62"/><rect x="${bx0 - 20}" y="${yb - 17}" width="${bx1 - bx0 + 40}" height="34" rx="16" fill="#26190d" stroke="#e8c76a" stroke-width="1.4" opacity=".92"/><rect x="${bx0 - 17}" y="${yb - 14}" width="${bx1 - bx0 + 34}" height="28" rx="13" fill="#6a4f2c" opacity=".7"/>`;
  for (let k = 0; k < 15; k++) {
    const x = xOf(14 + k);
    road += k === 14
      ? `<circle cx="${x}" cy="${yb + 1.6}" r="12" fill="#000" opacity=".35"/><circle cx="${x}" cy="${yb}" r="12" fill="#f4efe0" stroke="#e8c76a" stroke-width="1.4"/><g transform="translate(${x} ${yb})"><path d="M-9 6L-4-4-1-1 2-8 5-1 9 6Z" fill="#c4321f" stroke="#5a0f06"/><path d="M-1-3Q1-8 3-3" stroke="#ffd36a" stroke-width="1.6" fill="none"/><title>Mount Doom: the Fellowship wins</title></g>`
      : disc(x, yb, kindAt(k), "#e8c76a").replace('class="qd', `data-s="${k}" class="qd`);
  }
  const back = `<defs>${FIGURE_DEFS}
<linearGradient id="qsky" x1="0" x2="1"><stop offset="0" stop-color="#3e6a3e"/><stop offset=".3" stop-color="#4b5a52"/><stop offset=".62" stop-color="#5a3a2e"/><stop offset="1" stop-color="#7a2410"/></linearGradient>
<linearGradient id="qlight" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffd890" stop-opacity=".3"/><stop offset=".6" stop-color="#ffd890" stop-opacity="0"/></linearGradient>
<linearGradient id="qfade" x1="0" x2="0" y1="0" y2="1"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient>
<linearGradient id="qmg" gradientUnits="userSpaceOnUse" x1="0" x2="800"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="qm"><rect width="1000" height="192" fill="url(#qmg)"/></mask>
<radialGradient id="doomglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff9a2e" stop-opacity=".95"/><stop offset=".5" stop-color="#ff5a0a" stop-opacity=".4"/><stop offset="1" stop-color="#ff5a0a" stop-opacity="0"/></radialGradient>
<radialGradient id="eyeglow"><stop offset="0" stop-color="#ff9a2e" stop-opacity=".9"/><stop offset="1" stop-color="#ff5a0a" stop-opacity="0"/></radialGradient>
<linearGradient id="glass" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".30"/><stop offset=".5" stop-color="#cfe6ff" stop-opacity=".10"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient>
<clipPath id="qclip"><rect width="1000" height="192" rx="8"/></clipPath></defs>
<g clip-path="url(#qclip)"><rect width="1000" height="192" fill="url(#qsky)"/><rect width="1000" height="192" fill="url(#qlight)"/>${stars}
<g mask="url(#qm)"><path d="M0 144Q60 112 130 128T260 122T400 134L400 192H0Z" fill="#2f5a30" opacity=".85"/><path d="M0 160Q80 134 160 150T330 144L330 192H0Z" fill="#274a27"/><path d="M120 192L170 148 220 116 250 82 292 112 330 66 380 116 420 92 470 128 520 100 580 136 640 96 700 134 760 128 800 192Z" fill="#59606a" opacity=".55"/><path d="M170 148L220 116 250 82 270 100 230 134Z" fill="#fff" opacity=".12"/></g>
<path d="M470 192L520 154 560 124 590 100 610 120 640 78 672 116 700 90 736 124 770 100 800 128 830 114 870 136 1000 96V192Z" fill="#2a1814"/>
<path d="M840 192L900 134 940 86 964 56 986 92 1000 106V192Z" fill="#3a2420"/><ellipse cx="940" cy="136" rx="170" ry="84" fill="url(#doomglow)" opacity=".85"/>
<path d="M956 60q-10-14 4-26 14-10 2-26" fill="none" stroke="#2a1a16" stroke-width="10" opacity=".4" stroke-linecap="round"/><path d="M962 58Q954 86 940 116M964 60Q974 90 968 128" stroke="#ff8a2a" stroke-width="3" fill="none" opacity=".9" stroke-linecap="round"/>
<rect width="1000" height="192" fill="url(#qfade)"/>${road}`;
  return back;
}

export function buildTrack(cfg) {
  const bonusSteps = cfg.bonus_steps;
  const svg = document.createElementNS(SVGNS, "svg");
  svg.setAttribute("class", "quest-svg");
  svg.setAttribute("viewBox", `0 0 ${QW} ${QH}`);
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  const gx0 = xOf(0), gx1 = xOf(STEPS);
  let glass = `<rect x="${gx0 - 19}" y="${Y_GLASS - 14}" width="${gx1 - gx0 + 38}" height="38" rx="14" fill="#000" opacity=".25"/><rect x="${gx0 - 19}" y="${Y_GLASS - 19}" width="${gx1 - gx0 + 38}" height="38" rx="14" fill="url(#glass)" stroke="#dff0ff" stroke-width="1.5" opacity=".95"/><path d="M${gx0 - 8} ${Y_GLASS - 16}H${gx1 + 8}" stroke="#fff" stroke-width="1.4" opacity=".55" stroke-linecap="round"/>`;
  for (let k = 0; k < STEPS; k++) glass += disc(xOf(k), Y_GLASS, bonusSteps[String(k)], "#c4321f").replace('class="qd', `data-s="${k}" class="qd`);
  glass += `<circle cx="${gx1}" cy="${Y_GLASS}" r="12" fill="#2a0a08" stroke="#c4321f" stroke-width="2"/><circle cx="${gx1}" cy="${Y_GLASS}" r="6" fill="none" stroke="#ff7a4a" stroke-width="1.2" stroke-dasharray="2 2"/>`;
  svg.innerHTML = `${questStatic(bonusSteps)}
<g class="q-glass">${glass}<path class="q-arc" fill="none" stroke="#ff9a60" stroke-width="1.6" stroke-dasharray="3 5" stroke-linecap="round"/><g class="q-gap"><rect x="-76" y="-11" width="152" height="20" rx="10" fill="#150f09" stroke="#e0562a" stroke-width="1.3"/><text y="3.6" text-anchor="middle" font-family="Cinzel,serif" font-weight="800" font-size="11" fill="#ffb78a"></text></g>
<g class="q-piece q-naz"><g class="hopper"><g transform="translate(0 -4)">${RING_BLACK}</g><g transform="translate(0 -13) scale(.5)">${NAZGUL}</g></g></g></g>
<g class="q-piece q-frodo"><g class="hopper"><g transform="translate(0 -4)">${RING_GOLD}</g><g transform="translate(0 -13) scale(1.18)">${FRODO_SAM}</g></g></g></g></svg>`.replace(/<\/svg>$/, "");
  const q = (sel) => svg.querySelector(sel);
  const glassG = q(".q-glass");
  const nazG = q(".q-naz");
  const frodoG = q(".q-frodo");
  const arc = q(".q-arc");
  const gapG = q(".q-gap");
  const gapText = gapG.querySelector("text");
  const discs = (root, tint) => [...root.querySelectorAll(".qd[data-s]")];
  const baseDiscs = discs(svg).filter((d) => !glassG.contains(d));
  const glassDiscs = discs(glassG);
  const el = h("div", { class: "track" }, svg, h("div", { class: "track-cap" }, h("span", {}, "The Nazgûl"), h("span", { class: "cap-mid" }), h("span", {}, "Mount Doom")));
  const place = (g, x, y = 0) => {
    g.style.transform = `translate(${x}px, ${y}px)`;
  };
  return {
    el,
    update(game) {
      const fs = game.frodo - cfg.track.frodo; // Frodo's steps from his start
      const ks = game.nazgul - fs; // the Nazgûl's steps along the glass
      place(glassG, fs * DX);
      place(nazG, xOf(ks) - 0, Y_GLASS); // inside the glass group: it moves with it
      place(frodoG, xOf(14 + fs), Y_BASE);
      const ax = xOf(ks);
      const mx = (ax + gx1) / 2;
      arc.setAttribute("d", `M${ax + 16} ${Y_GLASS - 26}Q${mx} ${Y_GLASS - 44} ${gx1 - 12} ${Y_GLASS - 26}`);
      arc.style.display = ks >= STEPS ? "none" : "";
      gapG.style.display = ks >= STEPS ? "none" : "";
      gapG.setAttribute("transform", `translate(${mx} ${Y_GLASS - 42})`);
      gapText.textContent = `${STEPS - ks} TO CATCH FRODO`;
      baseDiscs.forEach((d) => d.classList.toggle("spent", +d.dataset.s <= fs && d.classList.contains("bonus")));
      glassDiscs.forEach((d) => d.classList.toggle("spent", +d.dataset.s <= ks && d.classList.contains("bonus")));
      el.querySelector(".cap-mid").textContent = `The Quest of the Ring · the Nazgûl are ${game.frodo - game.nazgul} spaces behind · Mount Doom is ${cfg.track.length - game.frodo} away`;
    },
    // A Bonus space was taken: `seat` 0 = Frodo's road, 1 = the Nazgûl's glass.
    pulse(seat, step) {
      const d = (seat === 0 ? baseDiscs : glassDiscs).find((x) => +x.dataset.s === step);
      if (!d) return;
      d.classList.remove("hit");
      void d.getBoundingClientRect();
      d.classList.add("hit");
    },
    figure(who) {
      return (who === "frodo" ? frodoG : nazG).querySelector(".hopper");
    },
  };
}

export function buildRaces(cfg) {
  const stacks = {};
  const el = h("div", { class: "races", title: "Alliance tokens left in each Race's stack" });
  for (const race of Object.keys(cfg.tokens)) {
    const dots = h("span", { class: "dots" });
    const box = h("div", { class: "race", "data-race": race }, ic(race, "ic-race"), dots);
    stacks[race] = { box, dots };
    el.append(box);
  }
  return {
    el,
    update(game) {
      for (const [race, st] of Object.entries(stacks)) {
        const left = game.stacks[race];
        st.dots.replaceChildren(...[0, 1, 2].map((i) => h("i", { class: i < left ? "on" : "" })));
        st.box.classList.toggle("empty", left === 0);
      }
    },
  };
}
