// The table: header, board (map, obstacle zones, decks, war track, score track), player column and your tray.
import { morph } from "/static/shared/dom.js";
import * as A from "./art.js";
import { DEV_COL, costIcons, shapeOf } from "./cards.js";
import { fmt } from "./text.js";
import { S, asked, card, game, hero, isHost, keyable, mySeat, timedOut } from "./state.js";
import { menuHtml } from "./panels.js";

export const html = (s) => {
  const t = document.createElement("template");
  t.innerHTML = s.trim();
  return keyable([...t.content.childNodes]);
};
/** Patch `el` to the html string `s`; when the string is the one it was patched to last time, nothing is done. */
export function patch(el, s) {
  if (el._html === s) return;
  el._html = s;
  el._parts = null;
  morph(el, html(s));
}

/** Patch a container whose html is a list of parts with one root element each: only the parts that changed are touched. */
export function patchParts(el, parts) {
  const old = el._parts;
  el._parts = parts;
  el._html = null;
  if (!old || old.length !== parts.length || el.children.length !== parts.length) {
    morph(el, html(parts.join("")));
    return;
  }
  parts.forEach((s, i) => {
    if (old[i] === s) return;
    const [next] = html(s);
    const cur = el.children[i];
    if (cur.nodeName !== next.nodeName) return cur.replaceWith(next);
    for (const { name } of [...cur.attributes]) if (!next.hasAttribute(name)) cur.removeAttribute(name);
    for (const { name, value } of next.attributes) if (cur.getAttribute(name) !== value) cur.setAttribute(name, value);
    morph(cur, [...next.childNodes]);
  });
}
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
export const aj = (o) => esc(JSON.stringify(o));
const $ = (id) => document.getElementById(id);

// ------------------------------------------------------------------ drawings shown many times: drawn once in the table's <defs>, shown with <use>
// (a fate token alone is 160 elements; inline, the table had ~11k nodes and every patch walked them)
const SPR = { el: null, map: new Map() };
export function once(key, make) {
  const el = document.getElementById("sprites");
  if (SPR.el !== el) {
    SPR.el = el;
    SPR.map.clear();
  }
  let out = SPR.map.get(key);
  if (out) return out;
  const svg = make();
  const m = el && /^<svg([^>]*)>([\s\S]*)<\/svg>$/.exec(svg.trim());
  if (!m) return svg;
  const id = `spr-${SPR.map.size}`;
  el.insertAdjacentHTML("beforeend", `<g id="${id}">${m[2]}</g>`);
  out = `<svg${m[1]}><use href="#${id}"/></svg>`;
  SPR.map.set(key, out);
  return out;
}
export const ds = (k, s = 18) => once(`ds${k}${s}`, () => `<svg width="${s}" height="${s}" viewBox="-14 -14 28 28">${A.leadDisc(k, 13)}</svg>`);
export const sh = (c, s = 17) => once(`sh${c}${s}`, () => `<svg width="${s}" height="${s}" viewBox="0 0 32 32">${A.I.proof(c)}</svg>`);
const wTok = (severe, s = 22) => once(`wt${+!!severe}${s}`, () => A.woundTok(severe, s));
const fTok = (s = 22) => once(`ft${s}`, () => A.fateTok(s));
export const avatar = (id, px, r, active = false) => once(`av${id}${px}${r}${active}`, () => `<svg width="${px}" height="${px}" viewBox="-30 -30 60 60">${A.pawn2(id, r, active)}</svg>`);
const ROWNAME = { travel: "Travel", investigate: "Investigate", develop: "Develop", rest: "Rest" };
const ROWICON = { travel: "boot", investigate: "ritual", develop: "book", rest: "heart" };
export const SPECIAL = { brew: ["Brew", "flask"], prepare: ["Prepare", "flame"], sing: ["Sing", "lute"], command: ["Command", "axe"] };
const MAPK = { x0: 30 - 12.5 + 120 * 0.4391, k: 0.4391, y0: 8 };
export const REGN = { gray: "Gray", purple: "Purple", red: "Red", blue: "Blue", yellow: "Yellow", green: "Green" };

const legalSet = () => {
  const g = game();
  const m = new Map();
  if (g?.legal) for (const a of g.legal) m.set(JSON.stringify(a), a);
  return m;
};
const legalOf = (t) => (game()?.legal || []).filter((a) => a.t === t);
const viewSeat = (g) => mySeat() ?? g.turn.seat;

// ------------------------------------------------------------------ the skeleton, built once
export function buildTable(root) {
  const base = new URL("map.avif", import.meta.url).href;
  root.innerHTML = `<div id="tbl"><svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs id="sprites"></defs></svg><header class="top" id="hdr"></header>
<section class="board"><div class="bscale"><div class="mapwin"><div id="map"><div class="mapstack"><img class="terr" src="${base}" alt="" decoding="async">
${A.mapOverlay()}
<svg class="ovl dyn" id="dyn" viewBox="-120 0 2120 1380" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs>${A.mdefs().replace(/^<defs>|<\/defs>$/g, "")}</defs><g id="reach"></g><g id="heroes"></g></svg></div></div></div>
<div id="frame">${A.boardFrame([])}</div><div id="marks"></div><div class="ov zones" id="zones"></div><div class="top3" id="top3"></div></div><div id="popwrap"></div></section>
<aside class="side" id="side"></aside><footer class="tray" id="tray"></footer><nav class="rail" id="rail" aria-label="Parts of the table"></nav></div>`;
}

export function renderTable(root, st) {
  const g = st.game;
  const vs = viewSeat(g);
  // every section is patched only when its html changed; lists are patched part by part
  patch($("hdr"), headerHtml(st, g, vs));
  patch($("marks"), A.boardMarks(g.players.map((p) => [p.hero, p.vp])));
  patchParts($("zones"), zonesHtml(g));
  patchParts($("top3"), topHtml(g));
  patchParts($("side"), sideHtml(st, g, vs));
  fitChips();
  patchParts($("tray"), trayHtml(st, g, vs));
  mapDynamic(st, g);
  patch($("popwrap"), travelPop(g));
  patch($("rail"), railHtml(g));
  const tbl = $("tbl");
  tbl.classList.toggle("watching", mySeat() == null);
  tbl.dataset.tab = S.ui.chat ? "log" : S.ui.tab || "map";
}

// ------------------------------------------------------------------ the compact table (a phone): a rail of tabs, one part of the table at a time
const TABS = [
  ["map", "Map", "boot"],
  ["me", "Me", "scroll"],
  ["players", "Players", "crown"],
  ["log", "Log", "book"],
];
function railHtml(g) {
  const up = $("vp").classList.contains("up"); // held upright, the map and your tray share one tab
  const now = S.ui.chat ? "log" : S.ui.tab || "map";
  const on = up && now === "me" ? "map" : now;
  const pd = asked();
  const need = { map: pd?.kind === "move" || pd?.kind === "region" || pd?.why === "obstacle", me: pd?.kind === "turn" || pd?.kind === "row", players: legalOf("sup").length > 0, log: !!S.ui.unread && !S.ui.chat };
  if (up) need.map ||= need.me;
  return TABS.filter(([k]) => !up || k !== "me").map(([k, label, ic]) => `<div class="rt${k === on ? " on" : ""}${need[k] && k !== on ? " need" : ""}" data-a="tab|${k}" aria-pressed="${k === on}">${A.sv(ic, 20, k === on ? "#2a1c06" : "#cfd8e6")}<span>${label}</span></div>`).join("");
}

// ------------------------------------------------------------------ header
function headerHtml(st, g, vs) {
  const act = g.turn.seat;
  const ap = g.players[act];
  const mine = act === mySeat();
  const left = Math.max(0, 2 - g.turn.n);
  const goal = g.goal;
  const done = g.players[vs].done.length;
  const flags = Array.from({ length: goal }, (_, i) => `<svg width="20" height="20" viewBox="0 0 32 32">${A.I.flag(i < done ? "#ffe08a" : "#4a4030")}</svg>`).join("");
  const name = hero(ap.hero).name;
  const title = g.over ? "Game over" : mine ? "Your turn" : `${name}'s turn`;
  const s = st.seats[act];
  const who = g.over || mine || s.bot ? "" : `${esc(s.name)}${s.connected ? "" : " (away)"} · `;
  const sub = `${who}${g.final != null && !g.over ? "final round" : `round ${g.round}`}`;
  const timer = g.time_left != null ? `<div class="chip" id="timer" data-total="${g.time_total}" data-left="${g.time_left}">⏱ ${Math.floor(g.time_left / 60)}:${String(Math.floor(g.time_left % 60)).padStart(2, "0")}</div>` : "";
  return `<div class="who">${avatar(ap.hero, 44, 25, true)}<div><div class="t">${title}</div><div class="s">${sub}</div></div></div>
<div class="hsep"></div><div class="pips" title="Actions left this turn">${[0, 1].map((i) => `<i class="pip${i < left ? " on" : ""}"></i>`).join("")}</div>
<div class="flags" title="${hero(g.players[vs].hero).name}: completed quests of ${goal}">${flags}</div>${timer}${mySeat() == null ? `<div class="chip watch" title="You are watching this game">${A.sv("ritual", 14, "#9fb0c8")}Watching</div>` : ""}
${timedOut() ? `<div class="chip auto" role="status">🤖 Time is up: the autopilot plays</div>` : ""}<div class="spacer"></div><div class="btn chatb${S.ui.chat ? " on" : ""}" id="b3" data-a="chat"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#cfd8e6" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>${S.ui.unread && !S.ui.chat ? `<span class="badge">${S.ui.unread}</span>` : ""}</div>
<div class="btn mzoom" data-a="mapzoom" title="Make the map ${S.ui.mapzoom ? "smaller" : "larger"}">${A.sv(S.ui.mapzoom ? "zoomout" : "zoomin", 17, "#f0d58a")}</div>
<div class="btn" id="b1" data-a="rules">${A.sv("book", 15, "#9fb0c8")}Rules</div><div class="btn" id="b2" data-a="menu">☰</div>${menuHtml()}`;
}

// ------------------------------------------------------------------ zones, decks, war track
// a zone's drawing gets fresh element ids on every call: keep the drawing while its contents stay the same, so the patch skips it
const ZONES = new Map();
function zoneSvg(reg, ff, stack) {
  const key = JSON.stringify([reg, ff, stack]);
  let svg = ZONES.get(key);
  if (!svg) {
    if (ZONES.size > 60) ZONES.clear();
    svg = A.B4.zone(reg, A.REG[reg], ff, stack);
    ZONES.set(key, svg);
  }
  return svg;
}

function zonesHtml(g) {
  return S.cfg.regions
    .map((reg) => {
      const z = g.zones[reg];
      const stack = z.mon.map((m) => [m.t, m.up ? { shape: shapeOf(m.id), sw: card(m.id).att || card(m.id).sp, sh: card(m.id).def } : 0]);
      const pick = asked()?.kind === "region" && asked().regions.includes(reg);
      return `<div class="zone4${pick ? " go" : z.mon.length ? " look" : ""}" data-key="z-${reg}" ${pick ? `data-a="act|${aj({ t: "reg", r: reg })}"` : z.mon.length ? `data-a="mons|${reg}" title="${REGN[reg]} region: look at the monsters"` : ""}>${zoneSvg(reg, z.ff, stack)}</div>`;
    });
}

function topHtml(g) {
  const p = g.piles;
  // the investigation discards, smaller: the decks themselves are picked in a question
  const inv = [["r", "Combat", "c"], ["b", "Magic", "m"], ["p", "Diplomacy", "d"]].map(([c, name, q]) => {
    const n = p.invd[c];
    return `<div class="pile4 inv${n ? "" : " nil"}"${n ? ` data-a="view|${c}"` : ""} title="${name} investigations: ${n || "none"} discarded">${once(`inv${c}`, () => A.B4.invBack(QUEST_COL[q], A.leadDisc(c, 11)))}${n ? `<span class="dkn4">${n}</span>` : ""}</div>`;
  });
  const pile = (kind, n, disc, view) => `<div class="pile4"${disc && n ? ` data-a="view|${view}" style="cursor:pointer"` : ""}>${once(`cb${kind}${disc}`, () => A.B4.cardBack(kind, 58, 82, disc))}<span class="dkn4">${n}</span></div>`;
  return [`<div class="dk4">${pile("ff", p.ff)}${pile("ff", p.ffd, true, "ffd")}</div>`, `<div class="wt4">${once(`war${g.war}`, () => A.B4.warTrack(g.war, 128))}</div>`, `<div class="dk4">${pile("gf", p.gf)}${pile("gf", p.gfd, true, "gfd")}</div>`, `<div class="dk4 invs">${inv.join("")}</div>`];
}

// ------------------------------------------------------------------ the map: heroes and the places you can walk to
// A hero who travels walks the drawn road (one route, or two through the place between) instead of a straight line.
const MOVES = new Map(); // seat -> the move event of the state being rendered
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
export function noteMoves(events) {
  MOVES.clear();
  for (const e of events) if (e.e === "move") MOVES.set(e.s, e);
}
/** The course of the road from a to b in map units, through a junction where the drawing has one; null: no road. */
function road(a, b) {
  for (const [x, y, pts] of A.RT) {
    if (x === a && y === b) return pts;
    if (x === b && y === a) return [...pts].reverse();
  }
  const ends = (p) => A.RT.filter(([x, y]) => x === p || y === p).map(([x, y, pts]) => (x === p ? [y, pts] : [x, [...pts].reverse()]));
  for (const [j, p1] of ends(a)) {
    if (A.LOC[j]) continue; // only through a junction
    const p2 = ends(b).find(([k]) => k === j);
    if (p2) return [...p1, ...[...p2[1]].reverse()];
  }
  return null;
}
function coursePoints(e) {
  if (e.n === 1) return road(e.a, e.b);
  for (const [x, y] of S.cfg.routes) {
    const m = x === e.a ? y : y === e.a ? x : null;
    if (!m || m === e.b) continue;
    const r1 = road(e.a, m);
    const r2 = r1 && road(m, e.b);
    if (r2) return [...r1, [A.LOC[m].x, A.LOC[m].y - 34], ...r2];
  }
  return null;
}
function walk(el, from, to, e) {
  const pts = coursePoints(e);
  if (!pts || calm.matches) return false;
  const P = [from, ...pts.map(([x, y]) => [x, y - 20]), to];
  const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const len = cum[cum.length - 1] || 1;
  el.style.transition = "none";
  const anim = el.animate(
    P.map(([x, y], i) => ({ transform: `translate(${x}px, ${y}px)`, offset: cum[i] / len })),
    { duration: Math.max(700, Math.min(1700, len * 1.6)), easing: "ease-in-out" },
  );
  anim.onfinish = anim.oncancel = () => (el.style.transition = "");
  return true;
}

// How the heroes of one place stand: one over its middle, two side by side, three or four without name plates, every other
// one on a longer pin (`lift`), so that the group is as wide as the lead row of the place. The group moves a little to the
// side, or hangs below its place (Rivia, right under Vengerberg), wherever it would cover a neighbour's leads or name.
const GROUP = {
  1: [[[0, 0]]],
  2: [[[-58, 0], [58, 0]]],
  3: [[[-54, 0], [0, 46], [54, 0]]],
  4: [[[-81, 0], [-27, 46], [27, 0], [81, 46]], [[-81, 46], [-27, 0], [27, 46], [81, 0]]],
}; // fmt: skip
const SPOTS = new Map();
/** The lead rows, ribbons and hearts of every place but `loc`, in map units (`k`: how much larger ribbons are drawn). */
function neighbours(loc, k) {
  return Object.entries(A.LOC).filter(([name]) => name !== loc).flatMap(([name, { x, y, heal }]) => {
    const hw = (A.ribbonW(name) / 2 + 24) * k;
    return [[x - 116, y - 39, x + 116, y + 27], [x - hw, y + 30 - 13 * (k - 1), x + hw, y + 68 + 25 * (k - 1)], ...(heal ? [[x - 18, y + 68, x + 18, y + 104]] : [])];
  });
}
/** Where n heroes stand at a place: {r, hang, at: [[x, lift]…], y} (y: the tips of their pins). */
export function spots(loc, n, k = 1) {
  const key = `${loc}|${n}|${k}`;
  const known = SPOTS.get(key);
  if (known) return known;
  const L = A.LOC[loc];
  const r = n > 2 ? 26 : 34;
  const boxes = neighbours(loc, k);
  let best = null;
  for (const hang of [false, true]) {
    const y = hang ? L.y + (L.heal ? 108 : 72) + 12 * (k - 1) : L.y - 34;
    for (const group of GROUP[n]) {
      for (let dx = -60; dx <= 60; dx += 4) {
        const at = group.map(([x, lift]) => [L.x + x + dx, lift]);
        let cost = Math.abs(dx) + (hang ? 30 : 0);
        for (const [x, lift] of at) {
          const cy = y + (hang ? 1 : -1) * ((n > 2 ? 42 : 48) + r + lift);
          for (const [x0, y0, x1, y1] of boxes) cost += 20 * Math.max(0, r + 9 - Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - cy, 0, cy - y1)));
          cost += 20 * Math.max(0, cy + r + 9 - 1372);
        }
        if (!best || cost < best.cost) best = { cost, r, hang, y, at };
      }
    }
  }
  SPOTS.set(key, best);
  return best;
}

function mapDynamic(st, g) {
  const heroesG = $("heroes");
  const byLoc = {};
  g.players.forEach((p, i) => (byLoc[p.loc] ||= []).push(i));
  const seen = new Set();
  const compact = $("vp").classList.contains("cmp");
  for (const [loc, seats] of Object.entries(byLoc)) {
    const { r, hang, y, at } = spots(loc, seats.length, compact ? 1.25 : 1);
    seats.forEach((s, k) => {
      const p = g.players[s];
      const [x, lift] = at[k];
      seen.add(p.hero);
      let el = heroesG.querySelector(`[data-hero="${p.hero}"]`);
      const sig = `${r}|${hang}|${lift}|${s === g.turn.seat}|${p.delayed}`;
      if (!el) {
        el = document.createElementNS("http://www.w3.org/2000/svg", "g");
        el.setAttribute("data-hero", p.hero);
        el.setAttribute("class", "st");
        el.style.transform = `translate(${x}px, ${y}px)`;
        heroesG.append(el);
      }
      if (el.dataset.sig !== sig) {
        el.dataset.sig = sig;
        const zzz = `<text x="${r * 0.7}" y="${(hang ? 1 : -1) * (48 + r + lift) - r * 0.8}" font-family="Cinzel" font-weight="700" font-size="24" fill="#ffe08a" stroke="#000" stroke-width="5" paint-order="stroke">zZz</text>`;
        el.innerHTML = A.B4.standee(p.hero, s === g.turn.seat, r, hang, lift) + (p.delayed ? zzz : "");
      }
      const mv = MOVES.get(s);
      if (mv && el.dataset.at === mv.a && loc === mv.b && el._xy) walk(el, el._xy, [x, y], mv);
      MOVES.delete(s);
      el.dataset.at = loc;
      el._xy = [x, y];
      el.style.transform = `translate(${x}px, ${y}px)`;
    });
  }
  for (const el of [...heroesG.children]) if (!seen.has(el.dataset.hero)) el.remove();
  // the places we may walk to
  const pd = asked();
  let reach = "";
  if (pd?.kind === "move") {
    const to = [...new Set(pd.opts.map((o) => o.to))];
    for (const name of to) {
      const L = A.LOC[name];
      const hw = Math.max(118, A.ribbonW(name) / 2 + 30);
      const on = S.ui.sel?.go === name;
      reach += `<g class="reach${on ? " on" : ""}" data-a="goto|${esc(name)}" tabindex="0" role="button" aria-label="${esc(name)}" style="cursor:pointer"><rect x="${L.x - hw}" y="${L.y - 175}" width="${hw * 2}" height="255" rx="64" fill="#ffe08a" opacity="${on ? 0.22 : 0.12}" pointer-events="all"/><rect x="${L.x - hw}" y="${L.y - 175}" width="${hw * 2}" height="255" rx="64" fill="none" stroke="#ffe9a8" stroke-width="${on ? 7 : 5}" ${on ? "" : 'stroke-dasharray="11 9"'}/></g>`;
    }
  }
  const rg = $("reach");
  if (rg.dataset.sig !== reach) {
    rg.dataset.sig = reach;
    rg.innerHTML = reach;
  }
}

/** What a journey takes: only a travel action draws attention on two routes, and only Teleportation moves the war on. */
function wayText(pd, o) {
  const way = pd.anywhere ? "straight there" : `${o.n} route${o.n > 1 ? "s" : ""}`;
  return [way, o.gold && `${o.gold} gold`, pd.action && o.n > 1 && "1 foul fate card", pd.war && "the war track advances"].filter(Boolean).join(" · ");
}

function travelPop(g) {
  const pd = asked();
  const name = S.ui.sel?.go;
  if (!(pd?.kind === "move" && name)) return "";
  const L = A.LOC[name];
  let left = MAPK.x0 + L.x * MAPK.k + 87;
  const top = Math.max(70, Math.min(430, MAPK.y0 + (L.y - 175) * MAPK.k));
  const flip = left > 640;
  if (flip) left -= 87 * 2 + 262;
  const opts = pd.opts.filter((o) => o.to === name);
  const reg = S.cfg.locs[name].region;
  const z = g.zones[reg];
  const slots = S.cfg.locs[name].lead;
  const arrive = slots.map((s) => (s.length === 3 ? ds("rbp", 20) : s.length === 2 ? ds(s, 20) : ds(s, 20))).join("") || `<span style="color:#8a95a8">no leads</span>`;
  const heal = S.cfg.locs[name].heal ? `<div class="l">${A.sv("heart", 18, "#f05866")}<span>Heals a wound</span></div>` : "";
  const obst = (z.ff ? 1 : 0) + z.mon.length;
  return `<div class="pop${flip ? " flip" : ""}" style="left:${left}px;top:${top}px"><h3>${name}</h3><div class="s">${REGN[reg]} region · ${obst ? obst + " obstacle" + (obst > 1 ? "s" : "") + " waiting" : "no obstacles"}</div>
${pd.action ? `<div class="l">${A.sv("coin", 18)}<span>Leads on arrival</span><span style="margin-left:auto;display:flex;gap:4px">${arrive}</span></div>` : ""}${heal}
${opts.map((o) => `<div class="l"><span>${A.sv("boot", 18, "#cfd8e6")}</span><span>${wayText(pd, o)}</span><span style="margin-left:auto" class="btn pri sm" data-a="act|${aj({ t: "go", to: name, n: o.n })}">Go</span></div>`).join("")}
<div style="display:flex;gap:8px;margin-top:10px"><div class="btn" style="flex:1;justify-content:center" data-a="goto|">Cancel</div></div></div>`;
}

// ------------------------------------------------------------------ the player column
const SQ = (cost, go, id) => `<span class="supq${go ? " go" : ""}" ${go ? `data-a="card|${id}"` : ""} title="Support quest: at the same place, return this to the supply; you get 6 VP, the owner 3 VP"><svg width="15" height="15" viewBox="0 0 32 32">${A.I.trade("#c9b48a")}</svg>${cost}</span>`;
const toks = (w, s, f) => Array(w).fill(wTok(0)).join("") + Array(s).fill(wTok(1)).join("") + (f && (w || s) ? '<span class="tsep"></span>' : "") + Array(f).fill(fTok()).join("");
const lead = (c, n, p) => `<span class="res">${ds(c, 16)}${n}${p ? `<i>·</i>${sh(c, 14)}${p}` : ""}</span>`;

export function wounds(p) {
  let w = 0;
  let s = 0;
  for (const r of ["travel", "investigate", "develop", "special"]) {
    if (p.rows[r].wd === 1) w++;
    else if (p.rows[r].wd === 2) s++;
  }
  for (const a of p.armor) {
    if (a === 1) w++;
    else if (a === 2) s++;
  }
  const f = Object.values(p.rows).filter((r) => r.ff).length;
  return [w, s, f];
}

function heldChips(p, seat) {
  return p.held
    .map((h, i) => {
      const c = card(h.id) || card("held:" + h.hk);
      const icon = h.kind === "task" ? "flag" : h.kind === "trait" ? "scroll" : "hour";
      const ready = seat === mySeat() && legalOf("task").some((a) => a.i === i);
      const marks = c.marks ? [`: ${h.ch} of ${c.marks} markers`, `<i>${h.ch}</i>`] : ["", ""]; // it gathers markers
      return `<span class="hchip${ready ? " go" : ""}${c.marks ? " gfch" : ""}" data-a="${ready ? "card" : "zoom"}|${h.id}" title="${esc(c.title)}${marks[0]}">${A.sv(icon, 13, ready ? "#2a1c06" : "#c9b48a")}${marks[1]}</span>`;
    })
    .join("");
}

/** Good fortune cards another hero has in play (Bodyguard, a Dwarven Armorer…): open, with their markers. */
const openCards = (p) => p.gfup.map((x) => `<span class="hchip gfch" data-a="zoom|${x.id}|${x.ch}" title="${esc(card(x.id).title)}: ${x.ch} left">${A.sv("crown", 13, "#f0c860")}<i>${x.ch}</i></span>`).join("");

/** Who plays for a seat when its player does not: the host can hand it over while they are away, everybody can see it. */
export function autopilot(st, seat) {
  const s = st.seats[seat];
  if (s.timed_out) return `<span class="autob on" title="Time is up: the autopilot finishes this turn">🤖 Autopilot</span>`;
  if (s.bot || (!s.autoplay && s.connected)) return "";
  if (!isHost() || s.member === st.you.member) return s.autoplay ? `<span class="autob on" title="The autopilot plays for ${esc(s.name)}">🤖 Autopilot</span>` : "";
  return `<span class="autob act${s.autoplay ? " on" : ""}" data-a="send|${aj({ type: "autoplay", seat, on: !s.autoplay })}" title="Let the autopilot play for ${esc(s.name)}">${s.autoplay ? "🤖 Autopilot on" : "🤖 Autopilot"}</span>`;
}
/** Has the player of this seat left, with nobody playing for them? */
export const isAway = (s) => !s.bot && !s.connected && !s.autoplay;
/** The player behind a hero, on their player card. */
const person = (st, seat) => {
  const s = st.seats[seat];
  return `<span class="pn">${s.bot ? "bot" : esc(s.name)}</span>${s.bot || s.connected ? "" : '<span class="away" title="Not at the table right now">away</span>'}`;
};

/** With two or three heroes their cards have room: the quest they are on and, with two, the cards they have in play. */
function planHtml(p, players, seat) {
  const q = p.quest;
  const c = q && card(q.id);
  const ink = "#9fb0c8";
  const sides = c ? c.sides.map((s, i) => `<span class="qs${q.sq[i] ? " done" : ""}">${sideWhat(s, ink)}<b>${q.sq[i] ? "✓" : `+${s.vp}`}</b></span>`).join("") : "";
  const quest = c ? `<div class="plan" data-a="zoom|${q.id}" style="--rc:${QUEST_COL[c.deck]}"><div class="pt"><b>${esc(c.title)}</b><span>+${c.vp}${A.sv("vp", 13, "#f0d58a")}</span></div><div class="pr"><span class="qs">${A.sv("flag", 12, p.loc === c.loc ? "#7fe0a6" : ink)}${c.loc}${proofIcons(c)}</span>${sides}</div></div>` : "";
  if (players > 2) return quest;
  const chips = [...p.dev.map((d) => [d.id, d.ch, card(d.id).chargeable, DEV_COL[card(d.id).trait]]), ...p.comp.map((id) => [id, null, false, "#d9a93a"])];
  const own = chips.map(([id, ch, marks, col]) => `<span class="dchip" style="--rc:${col}" data-a="zoom|${id}${ch == null ? "" : `|${ch}`}">${esc(card(id).title)}${marks ? `<i>${ch}</i>` : ""}</span>`).join("");
  return quest + (own ? `<div class="dchips">${own}<span class="dchip more" data-a="sheet|${seat}" title="All cards of ${hero(p.hero).name}" hidden></span></div>` : "");
}
/** On the desktop the player cards share the height of the table: chips that find no room there are counted on a last
 * one ("+3 more"), which opens the hero sheet. On a phone the card grows and shows them all. */
let faces = 0; // web fonts that came in late change the width of words: measure again
document.fonts.addEventListener("loadingdone", () => (faces++, S.hooks.render()));
function fitChips() {
  for (const box of document.querySelectorAll(".dchips")) {
    const chips = [...box.children];
    const more = chips.pop();
    const now = `${faces} ${$("vp").className.split(" ").filter((c) => c === "cmp" || c === "up")} ${box.clientWidth} ${chips.map((c) => c.textContent)}`;
    if (box._fit?.now === now && box._fit.html === box.innerHTML) continue; // as it was left last time
    for (const c of chips) c.hidden = false;
    more.hidden = true;
    let n = 0;
    while (box.scrollHeight > box.clientHeight + 1 && n < chips.length) {
      more.hidden = false;
      chips[chips.length - ++n].hidden = true;
      more.textContent = `+${n} more`;
    }
    box._fit = { now, html: box.innerHTML };
  }
}
const QUEST_COL = { c: "#c8404f", m: "#2f78b8", d: "#8a5bd0" };

function playerCard(st, g, seat) {
  const p = g.players[seat];
  const me = seat === mySeat();
  const hd = hero(p.hero);
  const q = p.quest;
  const sup = q ? (() => {
        const cost = card(q.id).sup;
        const target = legalOf("sup").find((a) => a.s === seat);
        return q.sup ? `<span class="supq done" title="Support quest done">${A.sv("check", 13, "#7fe0a6")}</span>` : SQ(costIcons(cost, 15), !!target, q.id);
      })() : "";
  const [w, s, f] = wounds(p);
  const done = p.done.length;
  const flags = Array.from({ length: g.goal }, (_, i) => `<span class="pq"><svg width="16" height="16" viewBox="0 0 32 32">${A.I.flag(i < done ? "#f0d58a" : "#3b475b")}</svg></span>`).join("");
  const res = ["r", "b", "p"].map((c) => lead(c, p.lead[c], p.proof[c])).join("");
  const react = S.reacts[seat] ? `<span class="react">${S.reacts[seat]}</span>` : "";
  const playing = seat === g.turn.seat && !g.over;
  return `<div class="hero${me ? " me" : ""}${playing ? " act" : ""}${st.seats[seat].connected ? "" : " gone"}" data-key="pl-${seat}" data-seat="${seat}"><div class="av${playing ? " act" : ""}" data-a="sheet|${seat}" style="cursor:pointer">${avatar(p.hero, 50, 26)}${react}</div>
<div><div class="nm"><b>${hd.name}</b>${person(st, seat)}${me ? '<span class="you">you</span>' : ""}</div><div class="rrow"><span class="res gold">${A.sv("coin", 15)}<b>${p.gold}</b></span>${res}</div></div>
<div class="vp" data-seat-vp="${seat}">${once(`vd${p.hero}`, () => `<svg width="22" height="22" viewBox="-12 -12 24 24">${A.vpDisc(p.hero, null, 10)}</svg>`)}${p.vp}</div>
<div class="hrow"><span class="pipsq">${flags}</span>${sup}${me ? "" : openCards(p)}${heldChips(p, seat)}${autopilot(st, seat)}<span style="flex:1"></span><span class="tks">${toks(w, s, f)}</span></div>${g.players.length < 4 ? planHtml(p, g.players.length, seat) : ""}</div>`;
}

function sideHtml(st, g, vs) {
  const order = g.players.map((_, i) => i);
  const start = mySeat() ?? g.turn.seat;
  const rot = order.map((i) => (start + i) % g.players.length);
  return rot.map((i) => playerCard(st, g, i));
}


/** The hero sheet. The tray shows two columns (an action token sits on the wound space); `three` (the hero sheet
 * dialog) shows the printed three: action token, foul fate, wound. */
export function sheetBlock(g, p, mine, extra = "", three = false) {
  const hd = hero(p.hero);
  const rows = ["travel", "investigate", "develop", "special", "rest"].map((k) => arow(g, p, k, mine, three)).join("");
  const rates = Object.entries(hd.rates).sort((a, b) => a[1] - b[1]);
  const foot = rates.map(([c, n]) => `<span class="ex">${ds(c, 17)}<b>${n}</b>→${sh(c)}</span>`).join("");
  const space = (w, i) => {
    const pick = mine && asked()?.kind === "row" && asked().rows.includes("armor" + i);
    return `<div class="sp ac${pick ? " go" : ""}" ${pick ? `data-a="act|${aj({ t: "row", r: "armor" + i })}"` : ""}>${w ? wTok(w === 2) : A.sv("shield", 13, "#6a5535")}</div>`;
  };
  const armor = p.armor.length ? `<div class="armor" title="Armor: two more places for wounds">${p.armor.map(space).join("")}</div>` : "";
  const head = `${three ? `<span>${A.sv("flame", 12, "#6a5535")}</span>` : ""}<span>${A.sv("skull", 12, "#6a5535")}</span><span>${A.sv("heart", 12, "#6a5535")}</span>`;
  return `<div class="sheet${three ? " s3" : ""}"><div class="sport">${avatar(p.hero, 62, 27)}<div style="display:flex;gap:5px;align-items:center;font:700 14px Cinzel">${A.sv("coin", 16)}${p.gold}</div>${armor}</div>
<div class="rows"><div class="sh5">${head}</div>${rows}</div>
<div class="sheetfoot">${foot}${extra}</div></div>`;
}

// ------------------------------------------------------------------ your tray
function arow(g, p, key, vsMine, three = false) {
  const cell = p.rows[key];
  const [name, ic] = key === "special" ? SPECIAL[hero(p.hero).special] : [ROWNAME[key], ROWICON[key]];
  const go = vsMine && legalOf("act").some((a) => a.r === key);
  const pickRow = vsMine && asked()?.kind === "row" && asked().rows.includes(key);
  const tok = cell.tok ? `<div class="tok act">${A.sv(ic, 13, "#3a2a08")}</div>` : "";
  const wound = cell.wd ? wTok(cell.wd === 2) : "";
  const a = go ? `data-a="act|${aj({ t: "act", r: key })}"` : pickRow ? `data-a="act|${aj({ t: "row", r: key })}"` : "";
  const ff = `<div class="sp ff">${cell.ff ? fTok() : ""}</div>`;
  const ac = `<div class="sp ac${key === "rest" ? " rest" : ""}">${three ? wound : tok || wound}</div>`;
  return `<div class="arow5${go ? " go" : ""}${pickRow ? " pickrow" : ""}" data-key="ar-${key}" ${a}>${three ? `<div class="sp tk">${tok}</div>` : ""}${ff}${ac}<div class="an">${name}</div></div>`;
}

/** Dandelion's operation on a Friend: one gold for a marker. The button stands on the card and in its large view. */
export function bribeBtn(i, d, cls = "") {
  if (!card(d.id).friend || d.ch >= 3) return "";
  const can = legalOf("bribe").some((a) => a.i === i);
  return `<div class="bribe${cls}${can ? " go" : ""}" ${can ? `data-a="act|${aj({ t: "bribe", i })}"` : ""} title="Bribe this friend, any time during your turn: spend 1 gold, place a marker here"><span class="bw">Bribe:</span>1${A.sv("coin", 14)}</div>`;
}
/** Yarpen's four companions, face up in his play area: his Command action uses two of them. */
const companions = (p) => p.comp.length ? `<div class="dvs"><div class="dev comps" style="--rc:#d9a93a" data-key="comps"><div class="rib"></div><div class="tt">Companions</div>${p.comp.map((id) => `<div class="cpn" data-a="zoom|${id}" title="${esc(plain(card(id).text))}"><b>${esc(card(id).title.split(" ")[0])}</b><span>${fmt(card(id).brief, true)}</span></div>`).join("")}</div></div>` : ""; // fmt: skip
const plain = (text) => text.replace(/\{(\w+)\}/g, (_, k) => WORDS[k] || "");
const WORDS = { r: "red lead", b: "blue lead", p: "purple lead", L: "lead", rp: "red proof", bp: "blue proof", pp: "purple proof", gold: " gold", sw: " sword", sh: " shield", sp: " ritual", sign: " witcher sign", dg: " dodge", w: " wound", ws: " severe wound", ff: " foul fate", ch: " marker", en: "monster" };

// A full hand slides under each other: what can be hit is the strip of a card that shows (`.dvs`), never its covered part.
function devHtml(g, p, vsMine) {
  const uses = legalOf("use").filter((a) => a.src === "dev");
  return companions(p) + p.dev
    .map((d, i) => {
      const c = card(d.id);
      const mine = vsMine && uses.some((a) => a.i === i);
      const m = c.chargeable ? Array.from({ length: 3 }, (_, k) => `<span class="mrk${k < d.ch ? "" : " e"}"></span>`).join("") : "";
      const words = c.text.replace(/ Bribe, .*/, ""); // the button says it; the large view has the whole text
      const long = words.replace(/\{\w+\}/g, "xx").length;
      return `<div class="dvs${mine ? " go" : ""}" data-key="dv-${d.id}" data-a="${mine ? `card|${d.id}` : `zoom|${d.id}|${d.ch}`}" title="${esc(plain(c.text))}"><div class="dev${mine ? " go" : ""}" style="--rc:${DEV_COL[c.trait] || "#888"}"><div class="rib"></div><div class="tt">${esc(c.title)}</div><div class="tx${long > 115 ? " xlng" : long > 85 ? " lng" : ""}">${fmt(words, true)}</div>${m ? `<div class="mk2">${m}</div>` : ""}${vsMine ? bribeBtn(i, d) : ""}</div></div>`;
    })
    .join("");
}

const proofIcons = (c) => Object.entries(c.req).map(([k, n]) => (k === "g" ? `<span class="cnt" style="font-size:12px;padding:1px 5px">${A.sv("coin", 14)}${n}</span>` : Array(n).fill(sh(k, 15)).join(""))).join("");
/** What a side quest asks for, in icons. */
const sideWhat = (s, ink) => (s.kind === "go" ? `${A.sv("flag", 12, ink)}${s.arg}` : s.kind === "defeat" ? `${A.sv("monster", 13, ink)}Defeat` : s.kind === "gold" ? `${A.sv("coin", 14)}${s.arg}` : costIcons(s.arg, 15));

function questMini(g, p) {
  const q = p.quest;
  if (!q) return `<div class="qcard" style="--rc:#555"><div class="tt" style="padding:12px 6px;color:#6a5a40">No quest</div></div>`;
  const c = card(q.id);
  const here = p.loc === c.loc;
  const proofs = proofIcons(c);
  const sideRow = (s, i) => {
    const d = q.sq[i];
    return `<div class="mini${d ? " done" : ""}"><b style="font-family:Cinzel;font-size:12px">${i + 1}</b>${sideWhat(s, "#4a3a22")}<span style="margin-left:auto;font-weight:700">${d ? "✓" : s.vp}</span></div>`;
  };
  return `<div class="qcard" style="--rc:${QUEST_COL[c.deck]}" data-a="zoom|${q.id}"><div class="rib"><b>${c.vp}</b></div><div class="tt">${esc(c.title)}</div>
<div class="ln">${A.sv("flag", 12, here ? "#2e7d4f" : "#4a3a22")}${c.loc}<span style="margin-left:auto;display:flex;gap:2px">${proofs}</span></div><div style="padding:8px 0 0">${c.sides.map(sideRow).join("")}
<div class="mini${q.sup ? " done" : ""}" style="border-top:1px solid #0002;margin-top:3px;padding-top:4px"><svg width="14" height="14" viewBox="0 0 32 32">${A.I.trade("#4a3a22")}</svg>${costIcons(c.sup, 15)}<span style="margin-left:auto;font-weight:700">${q.sup ? "✓" : "3·6"}</span></div></div></div>`;
}

const gfTile = (g, p, vsMine) => {
  const uses = legalOf("use").filter((a) => a.src === "gf");
  return (Array.isArray(p.gf) ? p.gf : [])
    .map((x, i) => {
      const c = card(x.id);
      const can = vsMine && uses.some((a) => a.i === i);
      const ch = x.ch != null ? `<span class="gch">${x.ch}</span>` : ""; // in play, open to all, with its markers
      return `<div class="gf6${can ? " go" : ""}${ch ? " keep" : ""}" data-key="gf-${x.id}" data-a="${can ? `card|${x.id}` : `zoom|${x.id}${x.ch == null ? "" : "|" + x.ch}`}" title="${esc(plain(c.text))}"><span class="gfc"><svg width="20" height="15" viewBox="10 14 80 66">${A.B4.defs}${A.B4.crown()}</svg></span><div class="gft">${esc(c.title)}</div>${ch}</div>`;
    })
    .join("");
};

function opTile(label, body, go, action, dis) {
  return `<div class="op5 ${go ? "go" : dis ? "dis" : ""}" ${go ? `data-a="act|${aj(action)}"` : ""}><div class="oc">${label}</div><div class="of">${body}</div></div>`;
}

function trayHtml(st, g, vs) {
  const p = g.players[vs];
  const hd = hero(p.hero);
  const mine = vs === mySeat();
  const lg = legalOf;
  const rates = Object.entries(hd.rates).sort((a, b) => a[1] - b[1]);
  const eye = `<span class="ex eye" data-a="sheet|${vs}" style="cursor:pointer;margin-left:auto" title="The whole hero sheet"><span style="display:inline-grid;place-items:center;width:24px;height:24px;border-radius:5px;background:linear-gradient(145deg,#2b6fb2,#0e2c4d)">${A.sv("ritual", 16, "#bfe0ff")}</span></span>`;
  const sheet = sheetBlock(g, p, mine, eye);
  // ledger
  const exs = lg("ex");
  const cols = [...rates].sort((a, b) => "rbp".indexOf(a[0]) - "rbp".indexOf(b[0]));
  const lcols = cols.map(([c, rate]) => {
    const can = mine && exs.some((a) => a.c === c);
    return `<div class="lc"><span class="cnt">${ds(c, 18)}${p.lead[c]}</span><span class="xb${can ? " go" : ""}" ${can ? `data-a="act|${aj({ t: "ex", c })}"` : ""} title="Exchange ${rate} leads for 1 proof"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M5 1v7M1.5 5L5 8.5 8.5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>${rate}</span><span class="cnt pf">${sh(c, 18)}${p.proof[c]}</span></div>`;
  }).join("");
  const gfs = mine ? gfTile(g, p, mine) : `<div style="color:#8a95a8;font-size:12px;align-self:center">${p.gfn} good fortune</div>`;
  // operations
  const q = p.quest ? card(p.quest.id) : null;
  const sqs = [0, 1].map((i) => {
    if (!q) return opTile(`Side quest ${i + 1}`, "", false, null, true);
    const s = q.sides[i];
    const done = p.quest.sq[i];
    const can = mine && lg("sq").some((a) => a.i === i);
    const what = s.kind === "go" ? `${A.sv("flag", 14, can ? "#f3dc9c" : "#9fb0c8")}<span class="pl">${s.arg}</span>` : s.kind === "defeat" ? `${A.sv("monster", 15, "#9fb0c8")}<span class="pl">Defeat</span>` : s.kind === "gold" ? `<b>${s.arg}</b>${A.sv("coin", 16)}` : costIcons(s.arg, 18);
    const body = done ? `${A.sv("check", 14, "#7fe0a6")}<span class="pl" style="color:#7fe0a6">done</span>` : `${what}<i>→</i><b>+${s.vp}</b>${A.sv("vp", 14, "#f0d58a")}`;
    return opTile(`Side quest ${i + 1}`, body, can, { t: "sq", i }, true).replace('class="op5 ', `class="op5${S.ui.ask?.i === i ? " wait" : ""} `);
  });
  const canMain = mine && lg("main").length > 0;
  const mainBody = q ? `${A.sv("flag", 14, canMain ? "#f3dc9c" : "#9fb0c8")}<span class="pl">${q.loc}</span>${canMain ? `<i>→</i><b>+${q.vp}</b>${A.sv("vp", 14, "#f0d58a")}` : ""}` : "";
  const trades = mine ? lg("trade") : [];
  const here = g.players.filter((o, i) => i !== vs && o.loc === p.loc).map((o) => hero(o.hero).name);
  const tradeBody = `<span class="pl${here.length === 2 ? " two" : ""}">${!here.length ? "nobody here" : mine && asked()?.kind === "turn" && !trades.length ? "nothing to trade" : here.length > 2 ? `${here.length} heroes here` : `with ${here.join(", ")}`}</span>`;
  const tasks = mine ? lg("task").map((a) => p.held[a.i].id).map((id) => `<div class="op5 go task" data-a="card|${id}"><div class="oc">Task ready</div><div class="of">${A.sv("check", 14, "#f3dc9c")}<span class="pl">${esc(card(id).title)}</span></div></div>`).join("") : "";
  const ops = `<div class="ops5">${tasks}${sqs.join("")}${opTile("Main quest", mainBody, canMain, { t: "main" }, true)}
<div class="op5 ${trades.length ? "go" : "dis"}" ${trades.length ? `data-a="trade"` : ""}><div class="oc">Trade</div><div class="of">${tradeBody}</div></div>
${bigBtn(g, vs, mine)}</div>`;
  const devs = `<div class="devs" id="devs">${devHtml(g, p, mine)}</div>`;
  return [sheet, questMini(g, p), devs, `<div class="ledger5"><div class="lg5"><div class="lcols">${lcols}</div><div class="gfs">${gfs}</div></div>${ops}</div>`];
}

function bigBtn(g, vs, mine) {
  if (mySeat() == null) return ""; // a spectator ends nobody's turn
  if (mine && legalOf("end").length) return `<div class="btn pri big" data-a="act|${aj({ t: "end" })}">End turn</div>`;
  if (mine && legalOf("stand").length) return `<div class="btn pri big" data-a="act|${aj({ t: "stand" })}">Get up (lose this action)</div>`;
  if (timedOut()) return `<div class="btn big off hint">The autopilot finishes your turn</div>`;
  if (mine && asked()?.kind === "turn") return `<div class="btn big off hint"><svg width="18" height="12" viewBox="0 0 18 12"><path d="M17 6H2M6.5 1.5 2 6l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>Choose an action on your sheet</div>`;
  return `<div class="btn big off">End turn</div>`;
}

// ------------------------------------------------------------------ clicks that belong to the table
export function tableClick(name, arg) {
  if (name === "tab") {
    S.ui.chat = arg === "log";
    if (S.ui.chat) S.ui.unread = 0;
    else S.ui.tab = arg;
    S.hooks.render();
    return true;
  }
  if (name === "mapzoom") {
    S.ui.mapzoom = !S.ui.mapzoom;
    S.hooks.render();
    const me = game()?.players[viewSeat(game())];
    const board = document.querySelector(".board");
    const L = me && A.LOC[me.loc];
    if (S.ui.mapzoom && L) {
      const k = Number(getComputedStyle($("vp")).getPropertyValue("--bk")); // the hero in the middle of what is left visible
      board.scrollTo((MAPK.x0 + L.x * MAPK.k) * k - board.clientWidth / 2, (MAPK.y0 + L.y * MAPK.k) * k - board.clientHeight / 2);
    } else board.scrollTo(0, 0);
    return true;
  }
  if (name === "goto") {
    S.ui.sel = arg ? { go: arg } : null;
    S.hooks.render();
    return true;
  }
  return false;
}
