// The central board: the map of Middle-earth with its seven regions, and the Quest of the Ring track.
// Both are persistent elements patched in place by `update(...)`; the map's backdrop is static SVG and everything that
// moves or pulses (pawns, Fortresses, highlights) is HTML, so an idle table repaints nothing.

import { h, s } from "/static/shared/dom.js";
import { ic } from "./art.js";

// Where each region's plaque sits, in percent of the map (the board of the printed game inspired the layout).
export const POS = {
  lindon: [12, 26],
  arnor: [36, 15],
  rhovanion: [76, 24],
  enedwaith: [26, 50],
  rohan: [56, 51],
  gondor: [36, 82],
  mordor: [82, 80],
};
export const SIDE_COLOR = ["#eef3fb", "#c4321f"]; // Fellowship, Sauron pawns
const MAX_PAWNS = 6;

// ---------------------------------------------------------------------------------------------- the map
function backdrop(cfg) {
  const lines = cfg.edges.map(([a, b]) => s("line", { x1: POS[a][0] * 1.5, y1: POS[a][1], x2: POS[b][0] * 1.5, y2: POS[b][1], class: "road" }));
  const mtn = (x, y, k) => s("path", { d: `M${x} ${y} l${5 * k} ${-9 * k} l${3 * k} ${5 * k} l${3 * k} ${-7 * k} l${5 * k} ${11 * k}z`, class: "mtn" });
  const forest = (x, y) => s("g", { class: "for" }, [0, 1, 2, 3].map((i) => s("path", { d: `M${x + i * 3} ${y} l2.2 -5 l2.2 5z` })));
  return s(
    "svg",
    { class: "map-bg", viewBox: "0 0 150 100", preserveAspectRatio: "none", "aria-hidden": "true" },
    s("defs", {}, s("linearGradient", { id: "sea", x1: 0, y1: 0, x2: 1, y2: 1 }, s("stop", { offset: 0, "stop-color": "#7fb6c4" }), s("stop", { offset: 1, "stop-color": "#4f8aa4" })), s("radialGradient", { id: "land", cx: ".5", cy: ".5", r: ".7" }, s("stop", { offset: 0, "stop-color": "#efdfb4" }), s("stop", { offset: 1, "stop-color": "#d2b878" }))),
    s("rect", { width: 150, height: 100, fill: "url(#sea)" }),
    s("path", { d: "M26 0 H150 V100 H12 Q6 86 14 74 Q6 60 18 50 Q8 40 20 28 Q14 14 26 0Z", fill: "url(#land)" }),
    s("path", { d: "M26 0 H150 V100 H12 Q6 86 14 74 Q6 60 18 50 Q8 40 20 28 Q14 14 26 0Z", class: "coast" }),
    s("path", { d: "M100 100 Q112 74 132 70 Q148 66 150 56 V100Z", fill: "#a8452a", opacity: ".22" }),
    s("path", { d: "M104 58 Q120 46 150 50 V30 Q132 36 112 34Z", fill: "#7a8a52", opacity: ".25" }),
    mtn(50, 50, 1.2), mtn(66, 28, 1.1), mtn(78, 58, 1.2), mtn(104, 54, 1), mtn(116, 90, 1.3), mtn(124, 40, 1), mtn(88, 16, 1),
    forest(42, 34), forest(88, 36), forest(96, 62), forest(30, 66), forest(58, 36),
    lines,
    s("g", { class: "compass", transform: "translate(14 90)" }, s("circle", { r: 6, class: "cmp" }), s("path", { d: "M0 -6 L1.6 0 L0 6 L-1.6 0Z M-6 0 L0 -1.6 L6 0 L0 1.6Z", class: "cmp-star" })),
  );
}

export function buildMap(cfg, onRegion) {
  const rgn = {};
  const el = h("div", { class: "map" }, backdrop(cfg));
  for (const id of cfg.regions) {
    const pawns = [0, 1].map((side) => h("div", { class: `grp g${side}` }, h("span", { class: "pws" }), h("b", { class: "cnt" })));
    const forts = [0, 1].map((side) => h("span", { class: `rfort f${side}`, title: `${cfg.sides[side]} Fortress` }, ic("fort")));
    const node = h(
      "button",
      { class: "rgn", "data-region": id, style: { left: `${POS[id][0]}%`, top: `${POS[id][1]}%` }, onclick: () => onRegion(id) },
      h("span", { class: "rgn-plaque" }, ic(`r-${id}`, "rgn-ban"), h("span", { class: "rgn-name" }, cfg.region_names[id])),
      h("span", { class: "rgn-forts" }, forts),
      h("span", { class: "rgn-units" }, pawns),
      h("span", { class: "rgn-hit" }),
    );
    rgn[id] = { node, pawns, forts, n: [0, 0], fort: [false, false] };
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
            const pw = h("span", { class: `pw s${side}`, style: { "--c": SIDE_COLOR[side] } }, ic("unit"));
            if (grow && fresh.pop) pw.classList.add("pop");
            box.append(pw);
          }
          const cnt = r.pawns[side].lastChild;
          cnt.textContent = n > 1 ? `×${n}` : "";
          r.pawns[side].classList.toggle("has", n > 0);
          r.n[side] = n;
        });
        [0, 1].forEach((side) => {
          const el = r.forts[side];
          const was = r.fort[side];
          el.classList.toggle("on", f[side]);
          if (f[side] && !was && fresh.pop) {
            el.classList.remove("drop");
            void el.offsetWidth;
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
    // A one-off effect on a region plaque (conflict flash, hit, arrival …).
    flash(id, kind) {
      const hit = rgn[id].node.querySelector(".rgn-hit");
      hit.className = "rgn-hit";
      void hit.offsetWidth;
      hit.className = `rgn-hit ${kind}`;
    },
    center(id) {
      const m = el.getBoundingClientRect();
      const r = rgn[id].node.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, map: m };
    },
  };
}

// ---------------------------------------------------------------------------------------------- the Quest track
export function buildTrack(cfg) {
  const n = cfg.track.length + 1;
  const cells = [];
  for (let i = 0; i < n; i++) {
    const kind = cfg.bonus_steps[String(i > cfg.track.frodo ? i - cfg.track.frodo : i)]; // both strips start with the same Bonus spaces
    let inner = null;
    if (kind === "coin") inner = ic("coin");
    else if (kind === "unit") inner = ic("unit", "ic-unit");
    else if (kind === "turn") inner = ic("turn");
    else if (kind === "fortress") inner = h("span", { class: "fx" }, ic("fort"), ic("cross"));
    else if (i === 0) inner = ic("nazgul");
    else if (i === cfg.track.frodo) inner = ic("ring");
    else if (i === cfg.track.length) inner = ic("volcano");
    cells.push(h("span", { class: `tc ${kind ? "bonus" : ""} ${i === 0 ? "start-n" : i === cfg.track.frodo ? "start-f" : i === cfg.track.length ? "doom" : ""}`, "data-i": i, title: kind ? { coin: "Take 1 Coin", unit: "Place 1 Unit in any region", turn: "Take another turn", fortress: "Remove 1 enemy Fortress" }[kind] : i === cfg.track.length ? "Mount Doom: the Fellowship wins" : i === cfg.track.frodo ? "Frodo and Sam start here" : i === 0 ? "The Nazgûl start here" : "" }, inner));
  }
  const frodo = h("span", { class: "fig frodo", title: "Frodo and Sam" }, ic("frodo"));
  const nazgul = h("span", { class: "fig nazgul", title: "The Nazgûl" }, ic("nazgul"));
  const gap = h("span", { class: "gap" });
  const el = h("div", { class: "track" }, h("div", { class: "track-bg" }), h("div", { class: "cells" }, cells), h("div", { class: "lane" }, gap, nazgul, frodo), h("div", { class: "track-cap" }, h("span", {}, "The Nazgûl"), h("span", { class: "cap-mid" }, "The Quest of the Ring"), h("span", {}, "Mount Doom")));
  const pct = (p) => `${((p + 0.5) / n) * 100}%`;
  return {
    el,
    cells,
    update(game) {
      frodo.style.left = pct(game.frodo);
      nazgul.style.left = pct(game.nazgul);
      gap.style.left = pct(game.nazgul);
      gap.style.width = `${((game.frodo - game.nazgul) / n) * 100}%`;
      cells.forEach((c, i) => c.classList.toggle("between", i > game.nazgul && i < game.frodo));
      const left = el.querySelector(".cap-mid");
      left.textContent = `The Quest of the Ring · the Nazgûl are ${game.frodo - game.nazgul} spaces behind · Mount Doom is ${cfg.track.length - game.frodo} away`;
    },
    pulse(pos) {
      const c = cells[pos];
      if (!c) return;
      c.classList.remove("hit");
      void c.offsetWidth;
      c.classList.add("hit");
    },
    figure(who) {
      return who === "frodo" ? frodo : nazgul;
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
