// The Sky Team lobby: an arrivals board (21 landings), a boarding pass for the chosen one, the Special Abilities,
// the two seats and the take-off button. `lobbyView(m, ctx)` returns the HTML; clicks are handled by app.js
// (`data-act`: scenario, ability, claim, leave, bot, start, mute, rules, rule).
// Every class is prefixed `lb-`: the game view reuses names such as `.log`, `.side` and `.seat`.

import { PLANE_PATH, THEMES, fullscreenIcon, moduleChip } from "./art.js";

const LEVELS = ["green", "yellow", "red", "black"];
const LEVEL_NAME = { green: "Routine Landing", yellow: "Exceptional Conditions", red: "Elite Pilots Only", black: "Heroic Landing" };
const MODULE_ORDER = ["kerosene", "intern", "wind", "realtime", "leak", "ice"];
// One-line summaries; the full rule text of a module opens under it ("Rule ›").
const MOD_SHORT = {
  kerosene: "Fuel the plane from the Kerosene space, or lose 6 at round end.",
  intern: "An Intern space hands out number tokens to place like dice.",
  wind: "The wind ring adds or takes speed, turned by the Axis.",
  realtime: "60 seconds a round; unplaced dice are lost.",
  leak: "No Kerosene space; the Engine dice gap burns fuel each round.",
  ice: "Brake in matching pairs; the marker must pass 5.",
};
const AB_SHORT = {
  anticipation: "First player may reroll 1 die each round",
  adaptation: "Once a game: flip a die to its opposite face",
  control: "Doubles on the Axis earn a Coffee",
  mastery: "Doubles on the Engines earn a Reroll",
  synchronisation: "Gear + Flaps placed: play the Traffic die",
  working_together: "Once a round: swap a die with your partner",
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const chip = (k, bg = "#f2ecda", fg = "#1b3d73") => `<svg viewBox="-16 -16 32 32">${moduleChip(k, 0, 0, 1, bg, fg)}</svg>`;
const star = (n) => `<svg viewBox="-17 -17 34 34"><path d="M0,-16 L4.6,-5.4 L16,-4.4 L7.4,3.2 L10,14.5 L0,8.6 L-10,14.5 L-7.4,3.2 L-16,-4.4 L-4.6,-5.4Z" fill="#ffc933" stroke="#ffc933" stroke-linejoin="round"/>${n ? `<text y="5" text-anchor="middle" font-family="Barlow" font-weight="800" font-size="14" fill="#2d1d00">${n}</text>` : ""}</svg>`;
const plane = (fill = "#fff", rot = 90, size = "") => `<svg ${size} viewBox="-26 -26 52 52"><path d="${PLANE_PATH}" fill="${fill}" transform="rotate(${rot})"/></svg>`;
const die = () => `<svg class="lb-tdie" viewBox="0 0 20 20"><rect x="1" y="1" width="18" height="18" rx="4" fill="#1d1f24"/><circle cx="6" cy="6" r="1.8" fill="#fff"/><circle cx="14" cy="14" r="1.8" fill="#fff"/><circle cx="10" cy="10" r="1.8" fill="#fff"/></svg>`;
const TURN = `<svg viewBox="0 0 12 12"><path d="M2,10 V6 Q2,3 5,3 H9 M7,1 L9.5,3 L7,5" fill="none" stroke="#ffc933" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const SOUND_ON = `<svg class="lb-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/></svg>`;
const SOUND_OFF = `<svg class="lb-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>`;
const BOOK = `<svg class="lb-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/></svg>`;

function header(m, ctx) {
  const bars = LEVELS.map((l) => {
    const all = ctx.scenarios.filter((s) => s.level === l);
    const won = all.filter((s) => m.progress[s.id]?.wins).length;
    return `<div class="lb-bar" style="width:${all.length * 9}px" title="${LEVEL_NAME[l]}: ${won} of ${all.length}"><i style="width:${(won / all.length) * 100}%;background:var(--${l})"></i></div>`;
  }).join("");
  const done = Object.values(m.progress).filter((p) => p.wins).length;
  return `<header class="lb-top">
    <div class="lb-brand"><svg viewBox="-26 -26 52 52"><path d="${PLANE_PATH}" fill="#fff"/></svg>SKY TEAM</div>
    <span class="lb-tablepill">TABLE <b>${esc(m.room)}</b></span>
    <span class="grow"></span>
    <div class="lb-log"><span class="lb-txt">Flight log</span><div class="lb-bars">${bars}</div><span><b>${done}</b> / ${ctx.scenarios.length}</span></div>
    <button class="lb-iconbtn" data-act="mute" title="${ctx.muted ? "Sound off" : "Sound on"}">${ctx.muted ? SOUND_OFF : SOUND_ON}</button>
    ${document.fullscreenEnabled ? `<button class="lb-iconbtn" data-act="fullscreen" title="${document.fullscreenElement ? "Leave full screen" : "Full screen"}">${fullscreenIcon(!!document.fullscreenElement)}</button>` : ""}
    <button class="lb-iconbtn" data-act="rules">${BOOK}Rules</button>
  </header>`;
}

function board(m, ctx) {
  const lanes = LEVELS.map((l) => {
    const all = ctx.scenarios.filter((s) => s.level === l);
    const won = all.filter((s) => m.progress[s.id]?.wins).length;
    const rows = all.map((s) => {
      const p = m.progress[s.id];
      const st = p?.wins ? `<span class="lb-st lb-done">✓ ${p.wins > 1 ? `${p.wins}×` : "landed"}</span>` : p ? `<span class="lb-st lb-tried">${p.attempts} ${p.attempts > 1 ? "tries" : "try"}</span>` : `<span class="lb-st lb-new"></span>`;
      const icons = s.modules.map((x) => chip(x.key)).join("") + (s.abilities ? star(s.abilities) : "");
      return `<button class="lb-row ${s.id === m.scenario ? "lb-sel" : ""}" data-act="scenario" data-id="${s.id}" ${ctx.host ? "" : "disabled"} title="${esc(s.airport)}, ${esc(s.city)}"><span class="lb-code">${s.code}</span>${st}<span class="lb-city">${esc(s.city)}</span><span class="lb-icons">${icons}</span></button>`;
    }).join("");
    return `<div class="lb-lane lb-${l}"><div class="lb-lane-head"><b>${LEVEL_NAME[l]}</b><span>${won}/${all.length}</span></div>${rows}</div>`;
  }).join("");
  const names = {};
  for (const s of ctx.scenarios) for (const x of s.modules) names[x.key] = x.name;
  const legend = MODULE_ORDER.filter((k) => names[k]).map((k) => `<span>${chip(k)}${esc(names[k])}</span>`).join("") + `<span>${star("")}Special Abilities</span>`;
  return `<section class="lb-board lb-panel">
    <div class="lb-board-head"><h2>Arrivals</h2><span class="lb-eyebrow">${ctx.scenarios.length} landings · easy → heroic</span><span class="lb-hint muted">${ctx.host ? "Pick the landing for the table" : "The host picks the landing"}</span></div>
    <div class="lb-lanes">${lanes}</div>
    <div class="lb-legend">${legend}</div>
  </section>`;
}

function pass(m, ctx, s) {
  const [a, b, g] = THEMES[s.theme] || THEMES.day;
  const cells = [];
  for (let i = 0; i < s.length; i++) {
    const n = s.planes[i] || 0, t = s.traffic[i] || 0, turn = s.turns[i];
    let inner = "";
    if (i === 0) inner = `<svg viewBox="-30 -18 60 32" width="30"><g fill="#fff"><ellipse cx="0" cy="6" rx="26" ry="9"/><circle cx="-10" cy="-2" r="11"/><circle cx="6" cy="-6" r="14"/><circle cx="19" cy="1" r="9"/></g></svg>`;
    if (i === s.length - 1) inner = s.code;
    if (n) inner += `<span class="lb-pl">${plane("#1c2a40", 45)}${n > 1 ? `×${n}` : ""}</span>`;
    if (t) inner += die();
    cells.push(`<div class="lb-cell ${i === 0 ? "lb-start" : ""} ${i === s.length - 1 ? "lb-apt" : ""}">${inner}${turn ? `<span class="lb-turn">${TURN}</span>` : ""}</div>`);
  }
  const totalPlanes = Object.values(s.planes).reduce((x, y) => x + y, 0);
  const alts = s.rerolls.map((r) => `${7 - r}k`).join(", ");
  const hasFuel = s.modules.some((x) => x.key === "kerosene" || x.key === "leak");
  const mods = s.modules.map((x) => {
    const open = ctx.ruleOpen === x.key;
    return `<div class="lb-mod">${chip(x.key, "#1c2f55", "#f2ecda")}<div><b>${esc(x.name)}</b> · ${MOD_SHORT[x.key]}${open ? `<p class="lb-modfull">${esc(x.text)}</p>` : ""}</div><button class="lb-more" data-act="rule" data-key="${x.key}">${open ? "Hide ‹" : "Rule ›"}</button></div>`;
  }).join("");
  const p = m.progress[s.id];
  const name = (seat) => { const o = m.seats[seat]; return o ? esc(o.name) : "—"; };
  const seats = [["Pilot", "pilot", "var(--pilot)"], ["Co-Pilot", "copilot", "var(--copilot)"]];
  return `<article class="lb-pass" style="--lc:var(--${s.level})">
    <div class="lb-pass-main">
      <div class="lb-sky" style="background:linear-gradient(180deg, ${a} 0%, ${b} 100%)">
        <svg class="lb-clouds" viewBox="0 0 400 110" preserveAspectRatio="none"><path d="M0,110 L0,96 Q60,84 120,94 T240,90 T400,92 L400,110Z" fill="${g}" opacity=".9"/></svg>
        <div class="lb-sky-top"><span class="lb-lvlpill"><i></i>${esc(s.levelName)}</span><span class="grow"></span><span class="lb-lvlpill">${s.modules.length ? s.modules.map((x) => esc(x.name)).join(" + ") : "Base game"}</span></div>
        <div class="lb-route">
          <div class="lb-from"><small>FROM</small><div class="lb-big">6000 ft</div></div>
          <svg class="lb-path" viewBox="0 0 200 34" preserveAspectRatio="none"><path d="M4,26 Q100,-6 196,26" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="5 6" opacity=".8"/></svg>
          <div class="lb-to"><small>TO</small><div class="lb-big">${s.code}</div><span>${esc(s.airport)} · ${esc(s.city)}</span></div>
        </div>
      </div>
      <div class="lb-pass-body">
        <p class="lb-story">${esc(s.story)}</p>
        <div><div class="lb-label">Approach track <em>${s.length} spaces · ${totalPlanes} airplanes${Object.keys(s.traffic).length ? " · traffic" : ""}${Object.keys(s.turns).length ? " · turns" : ""}</em></div><div class="lb-strip">${cells.join("")}</div></div>
        <div class="lb-stats">
          <div class="lb-stat"><small>Rounds</small><b>7</b></div>
          <div class="lb-stat"><small>Rerolls</small><b>${s.rerolls.length}<span>${alts}</span></b></div>
          <div class="lb-stat"><small>Kerosene</small><b>${hasFuel ? s.kerosene : "—"}</b></div>
          <div class="lb-stat"><small>Abilities</small><b>${s.abilities || "—"}</b></div>
        </div>
        ${mods ? `<div class="lb-mods">${mods}</div>` : ""}
      </div>
    </div>
    <aside class="lb-stub">
      <div><small>Flight</small><b>ST ${s.code}</b></div>
      ${seats.map(([r, seat, c]) => `<div><small>${r}</small><div class="lb-seatline"><i class="lb-dot" style="background:${c}"></i><b>${name(seat)}</b></div></div>`).join("")}
      <div class="lb-record">${p?.wins ? `✓ Landed ${p.wins}×` : p ? `${p.attempts} attempt${p.attempts > 1 ? "s" : ""}` : "First flight"}</div>
      <div class="lb-barcode"></div>
    </aside>
  </article>`;
}

function abilities(m, ctx, s) {
  if (!s.abilities) return "";
  const picked = m.abilities;
  const cards = Object.entries(m.abilityCatalog).map(([k, v]) => {
    const on = picked.includes(k);
    return `<button class="lb-ab ${on ? "lb-on" : ""}" data-act="ability" data-key="${k}" ${ctx.host ? "" : "disabled"}><b>${esc(v.name)}<i class="lb-tick">${on ? "✓" : ""}</i></b><span>${AB_SHORT[k] || esc(v.text)}</span></button>`;
  }).join("");
  return `<section class="lb-abil lb-panel">
    <div class="lb-abil-head"><h3>${star(s.abilities)}Special Abilities</h3><span class="lb-count muted"><b>${picked.length}</b> of ${s.abilities} picked${picked.length < s.abilities ? " · the rest drawn at random" : ""}</span></div>
    <div class="lb-abgrid">${cards}</div>
  </section>`;
}

function crew(m, ctx) {
  const seat = (s) => {
    const o = m.seats[s];
    const mine = o && m.mySeats.includes(s);
    const role = s === "pilot" ? "Pilot" : "Co-Pilot";
    const bot = (on, label, cls) => `<button class="lb-sbtn ${cls}" data-act="bot" data-seat="${s}" data-on="${on}">${label}</button>`;
    if (!o) {
      const acts = `<button class="lb-sbtn lb-primary" data-act="claim" data-seat="${s}">Sit here</button>${ctx.host ? `<button class="lb-sbtn" data-act="bot" data-seat="${s}" data-on="1" title="Let the Autopilot fly this seat">${plane("#fff", 0, 'width="12" height="12"')}Autopilot</button>` : ""}`;
      return `<div class="lb-seat lb-${s} lb-empty"><div class="lb-avatar lb-ghost">?</div><div class="lb-who"><small>${role}</small><b class="muted">Empty seat</b><span class="lb-tag">Open seat</span></div><div class="lb-acts">${acts}</div></div>`;
    }
    const hostTag = mine && ctx.host ? " · host" : "";
    const tag = o.bot ? "Autopilot" : mine ? `You${hostTag}` : o.online ? "Online" : "Away";
    let acts = "";
    if (mine) acts = `<button class="lb-sbtn lb-ghost" data-act="leave">Stand up</button>`;
    else if (o.bot) acts = `<button class="lb-sbtn lb-primary" data-act="claim" data-seat="${s}">Take over</button>${ctx.host ? bot(0, "Remove", "lb-ghost") : ""}`;
    const letter = o.bot ? plane("#fff", 0, 'width="22" height="22"') : esc(o.name.trim().charAt(0).toUpperCase() || "?");
    return `<div class="lb-seat lb-${s}"><div class="lb-avatar ${o.bot ? "lb-bot" : ""}">${letter}${o.online ? `<i class="lb-on"></i>` : ""}</div><div class="lb-who"><small>${role}</small><b>${esc(o.name)}</b><span class="lb-tag">${tag}</span></div>${acts ? `<div class="lb-acts">${acts}</div>` : ""}</div>`;
  };
  return `<section class="lb-crew">${seat("pilot")}${seat("copilot")}</section>`;
}

function takeoff(m, ctx, s) {
  const ready = m.seats.pilot && m.seats.copilot;
  if (ready && ctx.host) {
    return `<button class="lb-takeoff" data-act="start"><svg viewBox="-26 -26 52 52"><path d="${PLANE_PATH}" fill="currentColor" transform="rotate(60)"/></svg>Take off for ${s.code}</button>`;
  }
  if (ready) return `<button class="lb-takeoff lb-wait" disabled>Waiting for the host <span>· to take off</span></button>`;
  const missing = !m.seats.pilot && !m.seats.copilot ? "a crew" : `a ${m.seats.pilot ? "Co-Pilot" : "Pilot"}`;
  return `<button class="lb-takeoff lb-wait" disabled>Waiting for ${missing} ${ctx.host ? "<span>· or let the Autopilot fly</span>" : ""}</button>`;
}

export function lobbyView(m, config, ui, muted) {
  const ctx = { scenarios: config.scenarios, host: m.isHost, ruleOpen: ui.ruleOpen, muted };
  const s = config.scenarios.find((x) => x.id === m.scenario);
  return `<div class="lb">${header(m, ctx)}<main class="lb-main">${board(m, ctx)}<div class="lb-side">${pass(m, ctx, s)}${abilities(m, ctx, s)}${crew(m, ctx)}${takeoff(m, ctx, s)}</div></main></div>`;
}
