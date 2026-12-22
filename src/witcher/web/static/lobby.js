// The lobby: four hero cards, who sits where, and the options of the game.
import { morph } from "/static/shared/dom.js";
import * as A from "./art.js";
import { soundItems } from "./panels.js";
import { S, hero, isHost, keyable } from "./state.js";

const SPOT = { geralt: [1750, 175], triss: [920, 700], dandelion: [640, 470], yarpen: [1205, 1020] };
const DESC = {
  geralt: "Monster hunter with three dice, signs and potions.",
  triss: "Powerful spells that need time to prepare.",
  dandelion: "Avoids combat and scores from the deeds of others.",
  yarpen: "Commands four companions; armor soaks up wounds.",
};
const QCOL = { geralt: [A.C.red], triss: [A.C.blue], dandelion: [A.C.purple], yarpen: [A.C.red, A.C.purple] };
const html = (s) => {
  const t = document.createElement("template");
  t.innerHTML = s.trim();
  return keyable([...t.content.childNodes]);
};
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const act = (o) => esc(JSON.stringify(o));

const removeX = (s) => `<span class="x" data-a="send|${act({ type: "remove_seat", seat: s.seat })}" title="Remove ${esc(s.name)}">✕</span>`;

function heroCard(st, id, rand, you) {
  const hd = hero(id);
  const seat = st.seats.find((s) => s.hero === id);
  const mine = seat && seat.member === st.you.member;
  let slot = "";
  if (!rand) {
    const x = seat && isHost() ? removeX(seat) : "";
    if (mine) slot = `<div class="slot me" data-a="send|${act({ type: "hero", hero: id })}" title="Let go of this hero">${A.sv("check", 16, "#1b1306")}You</div>`;
    else if (seat?.bot) slot = `<div class="slot bot">${A.sv("hour", 18, "#9fb0c8")}Bot${x}</div>`;
    else if (seat) slot = `<div class="slot tk">${esc(seat.name)}${x}</div>`;
    else if (isHost() && st.seats.length < S.cfg.max_seats) slot = `<div class="slot add" data-a="send|${act({ type: "add_bot", bot: "wolf", hero: id })}">+ Add bot</div>`;
    else slot = `<div class="slot tk">Free</div>`;
  }
  const take = !rand && !seat ? `data-a="send|${act({ type: "hero", hero: id })}"` : mine ? `data-a="send|${act({ type: "hero", hero: id })}"` : "";
  return `<div class="hc${rand ? " rnd" : mine ? " sel" : seat ? " tk" : ""}" ${take}><div class="ar">${A.mapArt(...SPOT[id], 0.75)}<div style="position:absolute;inset:0;background:linear-gradient(#0000 40%,#0b0907)"></div><div class="em"><svg width="128" height="128" viewBox="-40 -40 80 80">${A.pawn2(id, 32, false)}</svg></div></div>
<div class="bd"><div class="nm">${hd.title}</div><div style="font:600 15.5px/1.25 'Cormorant Garamond';color:#cdbfa0;text-align:center">${DESC[id]}</div>
<div class="facts"><div class="fct">${QCOL[id].map((c) => `<i style="width:14px;height:20px;border-radius:3px;background:${c};display:block"></i>`).join("")}</div><div class="fct">${hd.success.map((k) => A.F5.face(k, id, 34)).join("")}</div></div>
<div class="facts"><div class="fct">${A.sv("flag", 16, "#9fb0c8")}${hd.start}</div><div class="fct">${A.sv("coin", 17)}${hd.gold}</div></div>${slot}</div></div>`;
}

function seatRows(st, rand) {
  const rows = st.seats.map((s, i) => {
    const portrait = s.hero && !rand ? `<svg width="46" height="46" viewBox="-30 -30 60 60">${A.pawn2(s.hero, 26)}</svg>` : `<svg width="46" height="46" viewBox="-30 -30 60 60"><circle r="25" fill="#1a140b" stroke="#5d4426" stroke-width="2"/><text y="9" text-anchor="middle" font-family="Cinzel" font-size="26" font-weight="700" fill="#8a6a3a">?</text></svg>`;
    const crown = s.member && s.member === st.host ? A.sv("crown", 20, "#d6b25e") : "";
    const me = s.member === st.you.member;
    const x = me ? `<span class="x leave" data-a="send|${act({ type: "stand" })}" title="Leave seat (watch instead)">⏏</span>` : isHost() ? removeX(s) : "";
    const note = s.member && !s.connected ? "away" : !s.hero && !rand ? "no hero yet" : "";
    const off = note ? ` <span style="color:#8a95a8;font-weight:500">(${note})</span>` : "";
    return `<div class="seatr"><b style="width:18px;color:#8a7a5a;font:700 15px Cinzel">${i + 1}</b>${portrait}<b style="flex:1">${esc(s.name)}${s.bot ? " <span style='color:#8a95a8;font-weight:500'>(bot)</span>" : ""}${off}</b>${crown}${x}</div>`;
  });
  if (isHost() && rand && st.seats.length < S.cfg.max_seats) rows.push(`<div class="seatr addb" data-a="send|${act({ type: "add_bot", bot: "wolf" })}">+ Add bot</div>`);
  if (st.you.seat == null && st.seats.length < S.cfg.max_seats) rows.push(`<div class="seatr addb" data-a="send|${act({ type: "sit" })}">Take a seat</div>`);
  if (!st.seats.length) rows.push(`<div class="seatr" style="color:#8a95a8">Nobody is seated yet</div>`);
  return rows.join("");
}

const seg = (key, values, cur, labels = values) =>
  `<div class="seg ${key === "goal" ? "" : "mini"}">${values.map((v, i) => `<div class="${v === cur ? "on" : ""}" ${isHost() ? `data-a="send|${act({ type: "settings", changes: { [key]: v } })}"` : ""}>${labels[i]}</div>`).join("")}</div>`;
const toggle = (key, icon, label, on) => `<div class="row2" style="border-top:1px solid #2a2216"><span>${icon}</span><span class="ol">${label}</span><div class="tg${on ? " on" : ""}" ${isHost() ? `data-a="send|${act({ type: "settings", changes: { [key]: !on } })}"` : ""}></div></div>`;

export function renderLobby(root, st) {
  const s = st.settings;
  const rand = s.random_heroes;
  const everyone = st.seats.length >= 2 && (rand || st.seats.every((x) => x.hero));
  const timers = [0, 60, 120, 180, 300];
  const body = `<div class="pg"><header class="top" style="grid-column:auto"><div class="who"><div class="t" style="font:600 17px Cinzel;color:#f3ecd8;letter-spacing:.03em">The Witcher Adventure Game</div></div>
<div class="chip" data-a="copy" title="Copy the invite link" style="cursor:pointer">${S.code} ⧉</div><div class="spacer"></div><div class="btn" data-a="rules">${A.sv("book", 15, "#9fb0c8")}Rules</div><div class="btn" id="b2" data-a="menu">☰</div>${menu()}</header>
<div class="bgart">${A.mapArt(940, 640, 0.62, "filter:blur(3px) brightness(.7)")}</div><div class="shade"></div>
<div class="cont"><div class="heroes">${S.cfg.hero_order.map((id) => heroCard(st, id, rand)).join("")}</div>
<div style="display:flex;flex-direction:column;gap:18px"><div class="panel2">${seatRows(st, rand)}</div>
<div class="panel2"><div style="font:600 11px Inter;letter-spacing:.14em;color:#c9a96a;text-transform:uppercase;margin-top:10px">Quests to win</div>${seg("goal", [3, 5], s.goal, ["3", "5 · Epic"])}
${toggle("random_heroes", `<svg width="26" height="26" viewBox="-15 -15 30 30"><circle r="13" fill="none" stroke="#c9a96a" stroke-width="2"/><text y="6" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="17" fill="#c9a96a">?</text></svg>`, "Random heroes", rand)}
${toggle("random_seats", A.sv("trade", 24, "#c9a96a"), "Random seat order", s.random_seats)}
<div class="row2" style="border-top:1px solid #2a2216"><span class="ol" style="font-size:13px">Bot speed</span>${seg("bot_speed", ["slow", "normal", "fast"], s.bot_speed)}</div>
<div class="row2" style="border-top:1px solid #2a2216"><span class="ol" style="font-size:13px">Turn timer</span>${seg("turn_timer", timers, s.turn_timer, timers.map((t) => (t ? t / 60 + "m" : "off")))}</div></div>
<div style="margin-top:auto;display:flex;gap:10px"><div class="btn" style="flex:1;justify-content:center;padding:14px" data-a="leave" title="Leave the table">←</div>
${isHost() ? `<div class="btn pri${everyone ? "" : " off"}" style="flex:4;justify-content:center;padding:14px;font-size:15px" ${everyone ? `data-a="send|${act({ type: "start" })}"` : ""}>${everyone ? "Start" : st.seats.length < 2 ? "Add a second hero" : "Everyone needs a hero"}</div>` : `<div class="btn" style="flex:4;justify-content:center;padding:14px;font-size:14px;color:#9fb0c8">Waiting for the host to start</div>`}</div></div></div></div>`;
  morph(root, html(body));
}

function menu() {
  if (!S.ui.menu) return "";
  return `<div class="menu">${soundItems()}<div data-a="rename">✏️ Change name</div><div data-a="leave">🚪 Leave table</div></div>`;
}
