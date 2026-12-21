// Everything that opens over the table: the prompt dock, battle, hero sheets, card zoom, trade, chat, game over.
import { h, morph, toast } from "/static/shared/dom.js";
import * as A from "./art.js";
import { cardFace, costIcons, monsterFace } from "./cards.js";
import { fmt, lc } from "./text.js";
import { S, act, card, game, hero, isHost, mySeat, send } from "./state.js";
import { isMuted, getVolume, sfx } from "./sound.js";
import { aj, esc, html, sheetBlock, wounds } from "./table.js";

const $ = (id) => document.getElementById(id);
const legalOf = (t) => (game()?.legal || []).filter((a) => a.t === t);
const heroName = (seat) => hero(game().players[seat].hero).name;
const ds = (k, s = 18) => `<svg width="${s}" height="${s}" viewBox="-14 -14 28 28">${A.leadDisc(k, 13)}</svg>`;

// ------------------------------------------------------------------ the menu (header ☰)
export function menuHtml() {
  if (!S.ui.menu) return "";
  const st = S.state;
  const vol = Math.round(getVolume() * 100);
  return `<div class="menu"><div data-a="mute">${isMuted() || !vol ? "🔇 Sound is off" : "🔊 Sound is on"}</div><div class="vol"><input type="range" min="0" max="100" value="${vol}" data-vol aria-label="Volume"></div>
<div data-a="rename">✏️ Change name</div><div data-a="rules">📖 Rules</div>
${isHost() && st?.status !== "lobby" ? `<div data-a="end_game">⏹ End game, back to lobby</div>` : ""}<div data-a="leave">🚪 Leave table</div></div>`;
}

// ------------------------------------------------------------------ titles for prompts
const WHY = {
  lead: "Choose the colour of the lead", spend: "Which lead do you spend?", give: "Which lead do you give?", take: "Which lead do you take?",
  wound: "Where does the wound go?", fate: "Where does the foul fate go?", monster: "Where does the monster go?", remove: "Remove it from which region?",
  flee: "Where does it flee to?", paulie: "Choose a region", quest: "Keep one quest", keep: "Keep which card?", discard: "Discard which card?",
  resolve: "Which card do you resolve?", charge: "Put a marker on which card?", drain: "Spend markers from which card?", companion: "Call on which companion?",
  top: "Keep which card on top?", deck: "Which investigation deck?", qdeck: "Which quest deck do you draw from?", ability: "Use a card?",
  obstacle: "Which obstacle do you face?", rest: "How do you rest?", heart: "The healing waters", sing: "What does your song bring?", gold: "How much gold do you spend?",
  vi: "How many cards do you discard?", who: "Choose a hero", heal: "What do you heal?", broker: "The broker's deal", peek: "Which deck do you look at?",
}; // fmt: skip

function dockBody(g, pd) {
  const k = pd.kind;
  const title = WHY[pd.why] || "Your choice";
  const src = pd.src && card(pd.src) ? `<div class="srcc">${esc(card(pd.src).title)}</div>` : "";
  if (k === "choose") {
    return `${src}<h3>${title}</h3><div class="opts">${pd.opts.map((o, i) => `<div class="opt${o.ok ? " go" : " dis"}" ${o.ok ? `data-a="act|${aj({ t: "pick", i })}"` : ""}><span class="ol">${fmt(o.label)}</span></div>`).join("")}</div>`;
  }
  if (k === "colour") return `${src}<h3>${title}</h3><div class="cols">${pd.cols.map((c) => `<div class="colb" data-a="act|${aj({ t: "col", c })}">${ds(c, 46)}<span>${{ r: "Red", b: "Blue", p: "Purple" }[c]}</span></div>`).join("")}</div>`;
  if (k === "row") {
    const names = { travel: "Travel", investigate: "Investigate", develop: "Develop", special: "Hero action", rest: "Rest", armor0: "Armor", armor1: "Armor" };
    return `${src}<h3>${title}</h3><div class="sub2">Click a space of your sheet, or pick here.</div><div class="opts row">${pd.rows.map((r) => `<div class="opt go" data-a="act|${aj({ t: "row", r })}"><span class="ol">${names[r]}</span></div>`).join("")}</div>`;
  }
  if (k === "region") return `${src}<h3>${title}</h3><div class="sub2">Click an obstacle zone on the left, or pick here.</div><div class="opts row">${pd.regions.map((r) => `<div class="opt go" data-a="act|${aj({ t: "reg", r })}"><span class="ol"><i class="rdot" style="background:${A.REG[r]}"></i>${r[0].toUpperCase() + r.slice(1)}</span></div>`).join("")}</div>`;
  if (k === "move") return `${src}<h3>Where do you go?</h3><div class="sub2">Click a glowing place on the map.</div>`;
  if (k === "count") {
    const n = S.ui.count ?? Math.min(pd.max, pd.min ?? 0);
    return `${src}<h3>${title}</h3><div class="stepper"><div class="btn" data-a="cnt|-1">−</div><b>${n}</b><div class="btn" data-a="cnt|1">+</div></div><div class="btn pri" style="justify-content:center;margin-top:10px" data-a="cntok">Confirm</div>`;
  }
  if (k === "trade") {
    const o = pd.offer;
    const side = (m) => Object.entries(m).map(([c, n]) => `<span class="tchip">${c === "g" ? A.sv("coin", 16) : ds(c, 18)}×${n}</span>`).join("") || "nothing";
    return `<h3>${heroName(o.s)} offers a trade</h3><div class="tr"><div><small>You get</small>${side(o.give)}</div><div style="font-size:20px">⇄</div><div><small>You give</small>${side(o.get)}</div></div>
<div style="display:flex;gap:8px;margin-top:12px"><div class="btn pri" style="flex:1;justify-content:center" data-a="act|${aj({ t: "accept" })}">Accept</div><div class="btn" style="flex:1;justify-content:center" data-a="act|${aj({ t: "decline" })}">Decline</div></div>`;
  }
  return "";
}

const WAIT = { choose: "choosing", colour: "choosing a colour", row: "choosing", region: "choosing a region", cards: "choosing a card", move: "choosing the road", count: "deciding", trade: "answering the trade", dice: "rerolling", btstart: "preparing for battle", battle: "fighting", turn: "playing" };

function useMenu(g) {
  const u = S.ui.usemenu;
  if (!u) return "";
  const me = g.players[mySeat()];
  const inst = u.src === "dev" ? me.dev[u.i] : me.gf[u.i];
  if (!inst) return "";
  const c = card(inst.id);
  const uses = legalOf("use").filter((a) => a.src === u.src && a.i === u.i);
  if (!uses.length) return "";
  const label = (a) => (a.p ? `Also spend ${fmt(c.abil[a.a].plus)}` : c.abil[a.a].alts ? `Produce ${fmt(c.abil[a.a].alts[a.alt])}` : fmt(c.abil[a.a].text.replace(/^[^:]+: /, "")));
  return `<div class="dock"><div class="srcc">${esc(c.title)}</div><h3>How do you use it?</h3><div class="opts">${uses.map((a) => `<div class="opt go" data-a="act|${aj(a)}"><span class="ol">${label(a)}</span></div>`).join("")}<div class="opt go" data-a="usex"><span class="ol">Cancel</span></div></div></div>`;
}

/** Ending the turn with a free "go to" side quest still waiting asks once. */
export function waitingFree(g) {
  const p = g.players[mySeat()];
  if (!p?.quest) return null;
  const c = card(p.quest.id);
  for (const a of legalOf("sq")) {
    const key = `${p.quest.id}:${a.i}`;
    if (c.sides[a.i].kind === "go" && !S.ui.asked.has(key)) return { i: a.i, key, vp: c.sides[a.i].vp, loc: c.sides[a.i].arg };
  }
  return null;
}

function askHtml() {
  const a = S.ui.ask;
  if (!a) return "";
  return `<div class="ask" style="right:24px;bottom:204px;--ax:${a.i ? 78 : 240}px"><div class="ah">${A.sv("flag", 18, "#f3dc9c")}<h3>Side quest ${a.i + 1} is waiting</h3></div>
<p>You are in <b>${esc(a.loc)}</b>: complete it now for <b class="nw">+${a.vp} ${A.sv("vp", 13, "#f0d58a")}</b> at no cost. Once you leave, the chance is gone.</p>
<div class="ab"><div class="btn pri" data-a="asksq">Complete it · +${a.vp} ${A.sv("vp", 13, "#3a2a08")}</div><div class="btn" data-a="askend">End turn anyway</div></div></div>`;
}

function dockHtml(st, g) {
  const pd = g.pending;
  if (S.ui.ask && pd?.kind === "turn" && pd.who === mySeat()) return askHtml();
  if (S.ui.usemenu && pd?.kind === "turn" && pd.who === mySeat()) return useMenu(g);
  if (!pd || g.over || pd.kind === "turn" || pd.kind === "btstart" || pd.kind === "battle" || pd.kind === "dice" || pd.kind === "cards") return "";
  if (pd.who !== mySeat()) return `<div class="dock wait"><span class="dots"></span> ${heroName(pd.who)} is ${WAIT[pd.kind] || "deciding"}…</div>`;
  return `<div class="dock">${dockBody(g, pd)}</div>`;
}

// ------------------------------------------------------------------ modals
function cardsModal(g, pd) {
  const mine = pd.who === mySeat();
  const cards = Array.isArray(pd.cards) ? pd.cards : [];
  const title = WHY[pd.why] || "Choose a card";
  if (!mine) return `<div class="dock wait"><span class="dots"></span> ${heroName(pd.who)} is choosing a card…</div>`;
  const faces = cards.map((id, i) => `<div class="pickc" data-a="act|${aj({ t: "card", i })}"><div class="zoomc">${cardFace(id, { mine: null })}</div></div>`).join("");
  return `<div class="dim"></div><div class="modal v-pick"><div class="mh"><h2>${title}</h2><span class="sub">${pd.count > 1 ? `choose ${pd.count}, one at a time` : ""}</span></div><div class="pickrow">${faces}</div>${pd.skip ? `<div class="btn" style="margin:0 auto 16px" data-a="act|${aj({ t: "skip" })}">Done</div>` : ""}</div>`;
}

function zoomModal() {
  const z = S.ui.zoom;
  if (!z) return "";
  return `<div class="dim" data-a="zoomx"></div><div class="modal v-zoom" data-a="zoomx"><div class="zoomc big">${cardFace(z.id, { ch: z.ch, mine: z.mine })}</div></div>`;
}

function sheetModal(g) {
  const seat = S.ui.sheet;
  if (seat == null) return "";
  const p = g.players[seat];
  const hd = hero(p.hero);
  const me = seat === mySeat();
  const sh = (c, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32">${A.I.proof(c)}</svg>`;
  const cn = (k, n) => `<span class="cnt" style="font-size:19px;padding:5px 13px 5px 7px">${ds(k, 28)}${n}</span>`;
  const pf = (c, n) => `<span class="cnt pf" style="font-size:19px;padding:5px 13px 5px 7px">${sh(c, 26)}${n}</span>`;
  const quest = p.quest ? `<div style="zoom:1.02">${cardFace(p.quest.id, { mine: p.quest })}</div>` : `<div style="width:330px;color:#8a95a8;padding:40px 0;text-align:center">No quest card</div>`;
  const devs = p.dev.map((d) => `<div style="zoom:.5;cursor:pointer" data-a="zoom|${d.id}|${d.ch}">${cardFace(d.id, { ch: d.ch })}</div>`).join("");
  const held = p.held.map((x) => `<div style="zoom:.4;cursor:pointer" data-a="zoom|${x.id}">${cardFace(x.id)}</div>`).join("");
  const gf = me ? p.gf.map((x) => `<div style="zoom:.4;cursor:pointer" data-a="zoom|${x.id}">${cardFace(x.id)}</div>`).join("") : p.gfn ? `<div style="color:#9fb0c8">${p.gfn} good fortune card${p.gfn > 1 ? "s" : ""} in hand</div>` : "";
  const done = p.done.map((id) => `<div style="width:60px;height:86px;border-radius:7px;background:linear-gradient(160deg,#d4c9a8,#9e9068);border:2px solid #2f78b8;display:grid;place-items:center;box-shadow:0 8px 16px #000a;cursor:pointer" data-a="zoom|${id}" title="${esc(card(id).title)}">${A.sv("check", 30, "#2e7d4f")}</div>`).join("");
  return `<div class="dim" data-a="sheetx"></div><div class="modal v-hero" style="left:40px;top:44px;width:1360px;height:770px"><div class="mh"><svg width="46" height="46" viewBox="-30 -30 60 60">${A.pawn2(p.hero, 25, true)}</svg><h2>${hd.title}</h2><span class="sub">${p.vp} VP · ${p.loc}</span><span style="flex:1"></span><div class="btn" data-a="sheetx">✕</div></div>
<div class="g"><div><div style="zoom:1.8;width:fit-content;margin:0 auto">${sheetBlock(g, p, false)}</div>
<div style="display:flex;gap:26px;align-items:center;padding:12px 18px;background:linear-gradient(#141c29,#101620);border:1px solid #2a3547;border-radius:14px;margin-top:18px"><div style="display:flex;gap:9px">${["r", "b", "p"].map((c) => cn(c, p.lead[c])).join("")}</div><div style="width:1px;height:46px;background:#2a3547"></div><div style="display:flex;gap:9px">${["r", "b", "p"].map((c) => pf(c, p.proof[c])).join("")}</div></div>
<div style="display:flex;gap:30px;margin-top:20px;align-items:flex-end;flex-wrap:wrap"><div style="display:flex;gap:8px">${done}</div><div class="cardrow">${gf}</div><div class="cardrow">${held}</div></div></div>
<div style="display:flex;gap:22px;align-items:flex-start"><div id="qc">${quest}</div><div id="devs" style="display:flex;flex-wrap:wrap;gap:14px;width:320px">${devs}</div></div></div></div>`;
}

function battleModal(st, g) {
  const bt = g.bt;
  const pd = g.pending;
  if (!bt) return "";
  const hd = g.players[bt.who];
  const mine = bt.who === mySeat();
  const actor = pd && pd.who === mySeat() && (pd.kind === "battle" || pd.kind === "btstart" || pd.kind === "dice");
  const e = bt.enemy;
  const tokenId = bt.token ? g.zones[bt.token[0]].mon[bt.token[1]]?.id : null;
  const mon = tokenId ? monsterFace(tokenId) : questEnemy(bt);
  const dice = bt.dice.length
    ? bt.dice.map((d, i) => `<div class="dcell${S.ui.picks.includes(i) ? " pick" : ""}${pd?.kind === "dice" && pd.subsets.some((s) => s.includes(i)) ? " pickable" : ""}" id="die-${i}" data-a="${pd?.kind === "dice" && actor ? "die|" + i : ""}">${A.die(d.f, d.s === "h" ? hd.hero : null, 92)}</div>`).join("").replace(/(<div class="dcell[^>]*id="die-3")/, '<div style="width:1px;height:78px;background:#3a4a64;margin:0 8px"></div>$1')
    : `<div style="color:#9fb0c8;padding:26px">Before the dice are rolled…</div>`;
  const res = bt.res || { sw: 0, sh: 0, sp: 0 };
  const bar = (have, need, col) => `<div class="cmp"><div class="n">${have}<small> / ${need}</small></div><div style="flex:1"><div style="margin-bottom:7px">${col[0]}</div><div class="bar"><i style="width:${Math.min(100, (have / Math.max(1, need)) * 100)}%;background:${col[1]}"></i></div></div></div>`;
  const stats = [];
  if (e.att) stats.push(bar(res.sw, e.att, [A.glyph("sword", "#f08b95", 24), "linear-gradient(90deg,#c8404f,#f0707c)"]));
  if (e.def) stats.push(bar(res.sh, e.def, [A.glyph("shield", "#8cc3f2", 24), "linear-gradient(90deg,#3f93d8,#7cc0f5)"]));
  if (e.sp) stats.push(bar(res.sp, e.sp, [A.glyph("ritual", "#c9a8ff", 24), "linear-gradient(90deg,#8a5bd0,#b690ee)"]));
  let opts = "";
  if (actor) {
    const me = g.players[mySeat()];
    for (const a of g.legal) {
      if (a.t === "use") opts += abilityRow(me, a);
      else if (a.t === "bconv") opts += `<div class="opt go"><div class="mini2" style="border-color:#4a5870;background:#1b2231">${A.glyph("dodge", "#9fb0c8", 26)}</div><div class="row" style="flex:1;gap:8px"><span class="chipf">${A.glyph("dodge", "#f6dc92", 22)}+${A.glyph("sword", "#f6dc92", 22)}</span><span style="color:#8a7a5a">→</span><span class="chipf">${A.glyph("shield", "#f6dc92", 22)}</span></div><div class="btn pri sm" data-a="act|${aj(a)}">Use</div></div>`;
      else if (a.t === "brr") opts += `<div class="opt go"><div class="mini2">${A.glyph("dodge", "#9fb0c8", 26)}</div><div class="row" style="flex:1"><span>Reroll any of the battle dice (once)</span></div><div class="btn pri sm" data-a="act|${aj(a)}">Use</div></div>`;
    }
    if (pd.kind === "dice") {
      const need = Math.max(...pd.subsets.map((s) => s.length));
      opts += `<div class="opt go"><div class="row" style="flex:1"><span>Click the dice to reroll${need === 1 ? " (one)" : ""}</span></div><div class="btn pri sm${S.ui.picks.length && pd.subsets.some((s) => s.length === S.ui.picks.length && s.every((x) => S.ui.picks.includes(x))) ? "" : " off"}" data-a="rrgo">Reroll</div></div>`;
    }
  }
  const resolveBtn = actor && pd.kind !== "dice" ? `<div class="btn pri" style="justify-content:center;padding:14px;font-size:14px" data-a="act|${aj({ t: pd.kind === "btstart" ? "bgo" : "bgo" })}">${pd.kind === "btstart" ? "Fight!" : "Resolve"}</div>` : `<div class="btn off" style="justify-content:center;padding:14px">${actor ? "…" : `${heroName(bt.who)} is fighting`}</div>`;
  return `<div class="dim"></div><div class="modal v-battle" style="left:92px;top:78px;width:1256px;height:${opts ? 640 : 600}px"><div class="mh"><svg width="44" height="44" viewBox="-30 -30 60 60">${A.pawn2(hd.hero, 25, true)}</svg><h2>Battle</h2><span class="sub">${esc(bt.title)}</span></div>
<div class="body"><div id="mon" style="display:flex;justify-content:center">${mon}</div>
<div style="display:flex;flex-direction:column;gap:16px"><div class="tray2"><div class="row" style="gap:16px" id="dice">${dice}</div></div><div class="tray2" style="flex:1" id="opts">${opts || `<div style="color:#8a95a8;padding:8px 2px">${bt.dice.length ? "Nothing more to play." : ""}</div>`}</div></div>
<div class="tray2" style="display:flex;flex-direction:column">${stats.join("")}<div style="flex:1"></div>${resolveBtn}</div></div></div>`;
}

function questEnemy(bt) {
  const e = bt.enemy;
  return `<div class="m3 m3silver"><div class="m3in"><div class="m3pic">${A.monsterArt("wolf")}</div><div class="m3tx" style="text-align:center;padding-top:150px"><b>${esc(bt.title)}</b><br>${e.att ? A.glyph("sword", "#2a1c06", 18) + e.att + " " : ""}${e.def ? A.glyph("shield", "#2a1c06", 18) + e.def + " " : ""}${e.sp ? A.glyph("ritual", "#2a1c06", 18) + e.sp : ""}</div></div></div>`;
}

function abilityRow(me, a) {
  const inst = a.src === "dev" ? me.dev[a.i] : me.gf[a.i];
  const c = card(inst.id);
  const ab = c.abil[a.a];
  const give = ab.alts ? ab.alts[a.alt] : null;
  const text = a.p ? `also spend ${fmt(ab.plus)}` : give ? `${fmt(ab.cost || "")} → ${fmt(give)}` : fmt(ab.text.replace(/^[^:]+: /, ""));
  return `<div class="opt go"><div class="mini2">${A.sv(a.src === "dev" ? "flame" : "crown", 24, "#3f93d8")}</div><div class="row" style="flex:1;gap:8px;flex-wrap:wrap"><b style="font:600 13px Cinzel;min-width:130px">${esc(c.title)}</b><span>${text}</span></div><div class="btn pri sm" data-a="act|${aj(a)}">Use</div></div>`;
}

// ------------------------------------------------------------------ trade composer
function tradeModal(g) {
  const t = S.ui.trade;
  if (!t) return "";
  const me = g.players[mySeat()];
  const cands = legalOf("trade").map((a) => a.s);
  const other = g.players[t.s];
  const row = (who, side, key) => ["r", "b", "p", "g"].map((c) => {
    const have = c === "g" ? who.gold : who.lead[c];
    const v = t[side][c] || 0;
    return `<div class="trow"><span>${c === "g" ? A.sv("coin", 22) : ds(c, 24)}</span><div class="btn sm" data-a="tr|${side}|${c}|-1">−</div><b>${v}</b><div class="btn sm" data-a="tr|${side}|${c}|1">+</div><small>of ${have}</small></div>`;
  }).join("");
  const who = cands.length > 1 ? `<div class="seg mini" style="margin:0 0 14px">${cands.map((s) => `<div class="${s === t.s ? "on" : ""}" data-a="trs|${s}">${heroName(s)}</div>`).join("")}</div>` : "";
  const ok = Object.values(t.give).some((v) => v) || Object.values(t.get).some((v) => v);
  return `<div class="dim" data-a="trx"></div><div class="modal v-trade" style="left:360px;top:130px;width:720px"><div class="mh"><h2>Trade with ${heroName(t.s)}</h2><span style="flex:1"></span><div class="btn" data-a="trx">✕</div></div><div style="padding:18px 24px 22px">${who}
<div style="display:grid;grid-template-columns:1fr 40px 1fr;gap:10px"><div><small class="cap">You give</small>${row(me, "give")}</div><div style="align-self:center;font-size:24px;text-align:center">⇄</div><div><small class="cap">${heroName(t.s)} gives</small>${row(other, "get")}</div></div>
<p class="sub2">The other hero must agree. Talk in the chat first if you like.</p><div class="btn pri${ok ? "" : " off"}" style="justify-content:center;margin-top:8px" ${ok ? `data-a="tradego"` : ""}>Offer the trade</div></div></div>`;
}

// ------------------------------------------------------------------ discard piles and game over
function viewModal(g) {
  const v = S.ui.view;
  if (!v) return "";
  const ids = (v === "ffd" ? g.ffd : g.gfd).slice().reverse();
  return `<div class="dim" data-a="viewx"></div><div class="modal v-pick"><div class="mh"><h2>${v === "ffd" ? "Foul fate discard pile" : "Good fortune discard pile"}</h2><span style="flex:1"></span><div class="btn" data-a="viewx">✕</div></div><div class="pickrow">${ids.map((id) => `<div class="zoomc" style="cursor:default">${cardFace(id)}</div>`).join("") || '<div style="padding:30px;color:#8a95a8">Empty</div>'}</div></div>`;
}

function overModal(st, g) {
  if (!g.over || S.ui.overHidden) return "";
  const rows = g.rank.map((i, k) => {
    const p = g.players[i];
    const s = st.seats[i];
    return `<div class="seatr"><b style="width:26px;font:700 20px Cinzel;color:${k ? "#8a7a5a" : "#f0d58a"}">${k + 1}</b><svg width="46" height="46" viewBox="-30 -30 60 60">${A.pawn2(p.hero, 26)}</svg><b style="flex:1">${esc(s.name)} <span style="color:#8a95a8;font-weight:500">${hero(p.hero).name}</span></b><span style="color:#9fb0c8">${p.done.length} quests</span><b style="font:700 24px Cinzel;color:#f4e2a8;width:70px;text-align:right">${p.vp} VP</b></div>`;
  }).join("");
  const won = g.winner === mySeat();
  return `<div class="dim"></div><div class="modal v-over" style="left:400px;top:150px;width:640px"><div class="mh"><h2>${won ? "Victory!" : "Game over"}</h2><span class="sub">${heroName(g.winner)} wins</span></div><div style="padding:6px 26px 4px">${rows}</div>
<div style="display:flex;gap:10px;padding:14px 26px 22px">${isHost() ? `<div class="btn pri" style="flex:1;justify-content:center" data-a="send|${aj({ type: "play_again" })}">Play again</div><div class="btn" style="flex:1;justify-content:center" data-a="send|${aj({ type: "to_lobby" })}">Back to the lobby</div>` : `<div class="btn" style="flex:1;justify-content:center;color:#9fb0c8">Waiting for the host…</div>`}<div class="btn" data-a="overx">Look at the board</div></div></div>`;
}

// ------------------------------------------------------------------ chat and log drawer
const LOGICON = [[/travel|taken to/i, "boot", "#e8c56a"], [/defeat|fights|rolls/i, "monster", "#d9a96a"], [/VP/i, "vp", "#f0d58a"], [/gold|coin/i, "coin"], [/quest/i, "flag", "#c9b48a"], [/wound|suffer/i, "heart", "#f05866"], [/foul fate/i, "skull", "#c9b48a"], [/delayed/i, "hour", "#9fb0c8"], [/war/i, "monster", "#d9a96a"], [/turn/i, "crown", "#d6b25e"]]; // fmt: skip
function logIcon(text) {
  for (const [re, ic, col] of LOGICON) if (re.test(text)) return A.sv(ic, 16, col);
  return A.sv("scroll", 16, "#9fb0c8");
}
function entryHtml(e) {
  if (e.kind === "chat") {
    const mine = e.member === S.me;
    const seat = S.state?.seats.find((s) => s.member === e.member);
    const col = seat?.hero ? A.HERO[seat.hero].col : "#8e9bb0";
    return `<div class="msg${mine ? " me" : ""}" style="--c:${col}"><b>${esc(e.name)}</b>${esc(e.text)}</div>`;
  }
  return `<div class="le">${logIcon(e.text)}<div>${esc(e.text)}</div></div>`;
}
export function renderLogFeed() {
  const f = $("stream");
  if (!f) return;
  f.innerHTML = S.log.slice(-120).map(entryHtml).join("");
  f.scrollTop = f.scrollHeight;
}
export function appendLogEntry(e) {
  const f = $("stream");
  if (!f) return;
  const bottom = f.scrollHeight - f.scrollTop - f.clientHeight < 80;
  f.insertAdjacentHTML("beforeend", entryHtml(e));
  while (f.children.length > 200) f.firstChild.remove();
  if (bottom || e.member === S.me) f.scrollTop = f.scrollHeight;
}
function drawerHtml(st) {
  if (!S.ui.chat) return "";
  return `<div class="drawer"><div class="dhead"><b>Log &amp; chat</b><span class="x" data-a="chat">✕</span></div><div class="stream" id="stream"></div>
<div class="emo">${S.cfg.reactions.map((e) => `<span data-a="send|${aj({ type: "react", emoji: e })}">${e}</span>`).join("")}</div>
<form class="din" id="chatform"><input id="chatin" maxlength="240" placeholder="Message the table…" autocomplete="off"><button class="btn pri" type="submit">Send</button></form></div>`;
}

// ------------------------------------------------------------------ the whole panel layer
export function renderPanels(root, st) {
  const g = st.game;
  const app = $("tbl");
  let layer = $("pnl");
  if (!layer) {
    layer = h("div", { id: "pnl" }, h("div", { id: "dockw" }), h("div", { id: "modal" }), h("div", { id: "drawerw" }), h("div", { id: "revealw" }));
    app.append(layer);
    layer.addEventListener("submit", (e) => {
      if (e.target.id === "chatform") {
        e.preventDefault();
        const i = $("chatin");
        if (i.value.trim()) send({ type: "chat", text: i.value });
        i.value = "";
      }
    });
  }
  morph($("dockw"), html(dockHtml(st, g)));
  const pd = g.pending;
  let modal = "";
  if (S.ui.zoom) modal = zoomModal();
  else if (S.ui.view) modal = viewModal(g);
  else if (S.ui.sheet != null) modal = sheetModal(g);
  else if (S.ui.trade) modal = tradeModal(g);
  else if (pd?.kind === "cards" && pd.who === mySeat()) modal = cardsModal(g, pd);
  else if (g.bt && ["btstart", "battle", "dice"].includes(pd?.kind) || (g.bt && pd?.kind !== "turn")) modal = battleModal(st, g);
  else if (g.over) modal = overModal(st, g);
  if (!modal && pd?.kind === "cards" && pd.who !== mySeat()) morph($("dockw"), html(`<div class="dock wait"><span class="dots"></span> ${heroName(pd.who)} is choosing a card…</div>`));
  morph($("modal"), html(modal));
  const had = !!$("drawerw").firstChild;
  morph($("drawerw"), html(drawerHtml(st)));
  if (S.ui.chat && !had) {
    renderLogFeed();
    $("chatin")?.focus();
  }
}

export function closeAllPanels() {
  Object.assign(S.ui, { zoom: null, sheet: null, view: null, trade: null, picks: [], count: null, overHidden: false });
}

// ------------------------------------------------------------------ clicks of the panels
export function panelClick(name, arg) {
  const g = game();
  const r = () => S.hooks.render();
  switch (name) {
    case "chat":
      S.ui.chat = !S.ui.chat;
      S.ui.unread = 0;
      r();
      return true;
    case "zoom": {
      const [id, ch] = arg.split("|");
      S.ui.zoom = { id, ch: ch === undefined ? undefined : Number(ch) };
      r();
      return true;
    }
    case "zoomx":
      S.ui.zoom = null;
      r();
      return true;
    case "sheet":
      S.ui.sheet = Number(arg);
      r();
      return true;
    case "sheetx":
      S.ui.sheet = null;
      r();
      return true;
    case "view":
      S.ui.view = arg;
      r();
      return true;
    case "viewx":
      S.ui.view = null;
      r();
      return true;
    case "overx":
      S.ui.overHidden = true;
      r();
      return true;
    case "usecard": {
      const [src, i] = arg.split("|");
      const uses = legalOf("use").filter((a) => a.src === src && a.i === Number(i));
      if (uses.length === 1) act(uses[0]);
      else if (uses.length) S.ui.usemenu = { src, i: Number(i) };
      r();
      return true;
    }
    case "asksq": {
      const a = S.ui.ask;
      S.ui.ask = null;
      act({ t: "sq", i: a.i });
      return true;
    }
    case "askend": {
      const a = S.ui.ask;
      S.ui.asked.add(a.key);
      S.ui.ask = null;
      act({ t: "end" });
      return true;
    }
    case "usex":
      S.ui.usemenu = null;
      r();
      return true;
    case "die": {
      const i = Number(arg);
      const pd = g.pending;
      const one = Math.max(...pd.subsets.map((s) => s.length)) === 1;
      if (one) S.ui.picks = [i];
      else S.ui.picks = S.ui.picks.includes(i) ? S.ui.picks.filter((x) => x !== i) : [...S.ui.picks, i];
      sfx.select();
      r();
      return true;
    }
    case "rrgo": {
      const dice = [...S.ui.picks].sort((a, b) => a - b);
      S.ui.picks = [];
      act({ t: "rr", dice });
      return true;
    }
    case "cnt": {
      const pd = g.pending;
      const n = Math.max(pd.min ?? 0, Math.min(pd.max, (S.ui.count ?? pd.min ?? 0) + Number(arg)));
      S.ui.count = n;
      r();
      return true;
    }
    case "cntok": {
      const pd = g.pending;
      const n = S.ui.count ?? pd.min ?? 0;
      S.ui.count = null;
      act({ t: "n", n });
      return true;
    }
    case "trade": {
      const first = legalOf("trade")[0];
      if (first) S.ui.trade = { s: first.s, give: {}, get: {} };
      r();
      return true;
    }
    case "trx":
      S.ui.trade = null;
      r();
      return true;
    case "trs":
      S.ui.trade = { s: Number(arg), give: {}, get: {} };
      r();
      return true;
    case "tr": {
      const [side, c, d] = arg.split("|");
      const t = S.ui.trade;
      if (!t) return true;
      const who = g.players[side === "give" ? mySeat() : t.s];
      const have = c === "g" ? who.gold : who.lead[c];
      t[side][c] = Math.max(0, Math.min(have, (t[side][c] || 0) + Number(d)));
      r();
      return true;
    }
    case "tradego": {
      const t = S.ui.trade;
      if (!t) return true;
      S.ui.trade = null;
      act({ t: "trade", s: t.s, give: { ...t.give }, get: { ...t.get } });
      return true;
    }
  }
  return false;
}

// ------------------------------------------------------------------ the rules, in a few words
export function rulesDialog() {
  const body = h("div", { class: "modal2 rules" }, h("h2", {}, "How to play"));
  body.insertAdjacentHTML("beforeend", RULES);
  const back = h("div", { class: "backdrop" }, body);
  const close = () => back.remove();
  back.addEventListener("click", (e) => e.target === back && close());
  body.append(h("div", { class: "actions" }, h("button", { class: "btn pri", onclick: close }, "Got it")));
  document.body.append(back);
}
const RULES = `<p class="sub">Be the hero with the most victory points after someone finishes their ${"third"} quest (the fifth in Epic Adventuring); everyone else takes one more turn.</p>
<h3>Your turn</h3><ol><li><b>Operations</b> any time, as often as you like: exchange leads for proof, complete side quests, help another hero's support quest, complete your main quest, trade with a hero at your place, use cards.</li>
<li><b>Two actions</b>: Travel, Investigate, Develop, your hero action or Rest. Never the same one twice in a turn. An action needs an open space on your sheet: no action token, no wound.</li>
<li><b>Obstacles</b>: at the end of your turn you meet one obstacle (a foul fate token or a monster) in your region. With none there, the war track advances.</li></ol>
<h3>Quests</h3><p>Leads (red combat, blue magic, purple diplomacy) turn into proof at your hero's rate. Your main quest needs its proof and you at its place. Side quests ask for a visit or a price; helping others pays 6 VP to you and 3 to them.</p>
<h3>Trouble</h3><p>Wounds cover action spaces, severe ones need a rest. Foul fate tokens beside an action make you draw a foul fate card first. No room left means losing 2 VP each. Delay costs your next action.</p>
<h3>Battle</h3><p>Roll the three battle dice and your hero dice. Swords against the enemy's sword number, shields against its shield number; modify with cards, spend a dodge and a sword for a shield. Failures hurt.</p>`;
