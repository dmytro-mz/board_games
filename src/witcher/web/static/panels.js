// Everything that opens over the table: the prompt dock, battle, hero sheets, card zoom, trade, chat, game over.
import { h } from "/static/shared/dom.js";
import * as A from "./art.js";
import { cardFace, costIcons, enemyFace, enemyOf, heroDice, monsterFace } from "./cards.js";
import { coin, fmt, hinted, vp } from "./text.js";
import { S, act, asked, card, game, hero, holds, isHost, mySeat, pageDialog, send, timedOut } from "./state.js";
import { getVolume, isSilent, sfx } from "./sound.js";
import { HELD, REGN, SPECIAL, aj, autopilot, avatar, bribeBtn, cues, ds, esc, isAway, patch, sh, sheetBlock, zzz } from "./table.js";

const $ = (id) => document.getElementById(id);
const legalOf = (t) => (game()?.legal || []).filter((a) => a.t === t);
const heroName = (seat) => hero(game().players[seat].hero).name;

// ------------------------------------------------------------------ the menu (header ☰)
/** The sound entry of both menus (table and lobby): what it is now, a click switches it. */
export function soundItems() {
  const vol = Math.round(getVolume() * 100);
  const off = isSilent();
  return `<div data-a="mute" title="${off ? "Turn the sound on" : "Turn the sound off"}">${off ? "🔇 Sound is off" : "🔊 Sound is on"}</div><div class="vol"><input type="range" min="0" max="100" value="${vol}" data-vol aria-label="Volume"></div>`;
}
// full screen is asked of the whole room page, not of the game's frame: what the room shows over a game stays in sight
const roomDoc = () => {
  try {
    return window.parent.document;
  } catch {
    return document;
  }
};
export function toggleFullScreen() {
  const d = roomDoc();
  return d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen();
}
/** The header's button. None where the browser cannot fill the screen with a page (an iPhone). */
export function fullButton() {
  const d = roomDoc();
  if (!d.fullscreenEnabled) return "";
  const on = !!d.fullscreenElement;
  return `<div class="btn" id="b4" data-a="full" title="${on ? "Leave full screen (Esc)" : "Full screen"}">${A.sv(on ? "unfull" : "full", 17, "#f0d58a")}</div>`;
}

export function menuHtml() {
  if (!S.ui.menu) return "";
  const st = S.state;
  return `<div class="menu">${soundItems()}
<div data-a="rename">✏️ Change name</div><div data-a="rules">📖 Rules</div>
${isHost() && st?.status !== "lobby" ? `<div data-a="end_game">⏹ End game, back to lobby</div>` : ""}<div data-a="leave">🚪 Leave table</div></div>`;
}

// ------------------------------------------------------------------ titles for prompts
const WHY = {
  lead: "Choose the colour of the lead", spend: "Which lead do you spend?", give: "Which lead do you give?", take: "Which lead do you take?",
  wound: "Where does the wound go?",  fate: "Where does the foul fate go?", monster: "Where does the monster go?", remove: "Remove it from which region?",
  flee: "Where does it flee to?", drive: "Where does it go?", pull: "Take a foul fate token from which region?", swap: "Which region gets a silver monster?", which: "Which one?", quest: "Keep one quest", keep: "Keep which card?", discard: "Discard which card?",
  resolve: "Which card do you resolve?", setback: "Which setback do you resolve as well?", swap3: "Three leads of which colour do you want?", cut: "Which hero die do you not roll?", markers: "How many markers do you spend?", spend_ch: "Spend markers from which card?",
  support: "Whose support quest do you complete?", delay: "Who becomes delayed instead of you?", suffer: "Who suffers the foul fate?", most_vp: "They share the most VP: who is it?", charge: "Put a marker on which card?", drain: "Which card loses a marker?", companion: "Call on which companion?",
  kind: "Which monster do you place?", top: "Keep which card on top?", deck: "Which investigation deck?", qdeck: "Which quest deck do you draw from?", ability: "Use a card?",
  obstacle: "Which obstacle do you face?", rest: "Rest: which wound do you remove?", nenneke: "Which wound do you remove?", heart: "The healing waters", unfate: "Which foul fate token goes away?", flip: "Which wound becomes severe?", sing: "What does your song bring?", gold: "How much gold do you spend?",
  vi: "How many cards do you discard?", who: "Choose a hero", heal: "Which wound do you heal?", broker: "The broker's deal", peek: "Which deck do you look at?", anydeck: "Which deck do you look at?",
}; // fmt: skip
const ROWHINT = {
  rest: "One severe wound, or two minor ones.", nenneke: "One severe wound, or two minor ones.",
  heart: "A minor wound is removed, a severe one becomes minor.",
};
/** What the wound or token question adds; the sheet itself can be clicked unless a battle covers it. */
const rowHint = (g, pd) => [takenHint(g, pd), ROWHINT[pd.why], !g.bt && "Click a space of your sheet, or pick here."].filter(Boolean).join(" ");
/** The number chosen so far for a "how many" question, always one it allows. */
const countOf = (pd) => Math.max(pd.min ?? 0, Math.min(pd.max, S.ui.count ?? pd.min ?? 0));
/** Where a question comes from: the card with its words (they say what the answer buys or costs), or the place reached. */
function SRC(pd) {
  const c = pd.src && card(pd.src);
  if (!c) return pd.at ? `<div class="srcc">Arriving in ${esc(pd.at)}</div>` : pd.war ? `<div class="srcc">The war track advances</div>` : "";
  const words = c.text || c.cons || "";
  return `<div class="srcc">${esc(c.title)}</div>${words ? `<div class="srct">${fmt(words)}</div>` : ""}`;
}
/** A foul fate token was meant for a region that has one already: why it comes to the sheet. */
const takenHint = (g, pd) => {
  if (!pd.taken) return "";
  const own = S.cfg.locs[g.players[mySeat()].loc].region === pd.taken;
  return `${pd.war && pd.src ? "The war track advances. " : ""}${own ? "Your region" : `The ${pd.taken} region`} already has a foul fate token, so this one comes to your sheet.`;
};
/** A number key picks an option: the first nine carry its number. */
const okey = (i) => (i < 9 ? `<span class="okey">${i + 1}</span>` : ""); // fmt: skip

// "Draw from the {r} deck": the investigation decks by name, with what is left in them
const DECKS = { r: ["Combat", "red"], b: ["Magic", "blue"], p: ["Diplomacy", "purple"] };
function deckLabel(g, text) {
  const c = /\{([rbp])\}/.exec(text)?.[1];
  if (!c) return `<span class="ol">${fmt(text)}</span>`;
  const [name, col] = DECKS[c];
  const n = g.piles.inv?.[c] ?? 0;
  const d = g.piles.invd?.[c] ?? 0;
  const left = n ? `${n} card${n === 1 ? "" : "s"} left` : d ? `empty: the ${d} discarded are shuffled back` : "empty";
  return `<span class="ol deckl">${ds(c, 26)}<span><b>${name}</b> <span class="dcol">(${col})</span><small>${left}</small></span></span>`;
}

/** An obstacle in a prompt: what a face-up monster asks for and does. */
function foeText(o) {
  if (o.ff) return `<small class="otx">Draw a foul fate card.</small>`;
  if (!o.mon) return "";
  const c = card(o.mon);
  const stats = [[c.att, "sw"], [c.def, "sh"], [c.sp, "sp"]].filter(([n]) => n).map(([n, k]) => `<span class="fst">${n}${fmt(`{${k}}`)}</span>`).join("");
  return `<span class="fsts">${stats}</span><small class="otx">${c.lines.map((l) => fmt(l)).join("<br>")}</small>`;
}

/** What a question about obstacles offers: a monster lying face down is its token, as it lies on the board. */
const obstacle = (o) => (o.tier ? A.B4.back(o.tier, 58) : `<span class="ol">${fmt(o.label)}${foeText(o)}</span>`);

/** Any question may step aside, so that the whole map is seen before it is answered (`S.ui.away`): `dockHtml` puts this button
 * on every one of them, a new kind of question has it without asking. */
const awayBtn = `<div class="btn sm lookb" data-a="away" title="Put this question aside for a moment and look at the whole map">${A.sv("ritual", 15, "#9fb0c8")}<span>Look at the map</span></div>`;

/** The button stands beside the head of the question: the card it comes from, up to its title. What can be picked has the
 * rest of the box, and scrolls when it is more: the box is as large for one option as for ten. */
/** While a card used in a battle can still be taken back (engine `can_undo`), its button. */
const undoBtn = (words, cls) => (legalOf("bundo").length ? `<div class="btn${cls}" data-a="act|${aj({ t: "bundo" })}" title="Take back the last card you used">${words}</div>` : "");
const askTop = (body) => ((end) => `<div class="dtop sc">${awayBtn}${undoBtn("Cancel", " sm lookb")}${body.slice(0, end)}</div><div class="dbody sc">${body.slice(end)}</div>`)(body.indexOf("</h3>") + 5);
/** The size of the box goes with the kind of question, never with what is in it (game.css `.q-…`). */
const SIZES = { move: "slim", choose: "q-choose", region: "q-region", row: "q-row" };
const askSize = (pd) => (pd.why === "obstacle" || pd.opts?.some((o) => "mon" in o) ? "q-foes" : SIZES[pd.kind] || "q-small");

function dockBody(g, pd) {
  const k = pd.kind;
  const title = pd.why === "wound" && pd.severe ? "Where does the severe wound go?" : WHY[pd.why] || "Your choice";
  const src = SRC(pd);
  if (k === "choose") {
    const what = (o) => (o.text ? `<small class="otx">${fmt(o.text)}</small>` : "");
    const foes = pd.opts.some((o) => "mon" in o || o.ff); // obstacles
    const backs = pd.opts.some((o) => o.tier); // tokens lying face down, or a kind of monster to place
    const label = pd.why === "deck" ? (o) => deckLabel(g, o.label) : (o) => (foes || o.tier ? obstacle(o) : `<span class="ol">${fmt(o.label)}${what(o)}</span>`);
    let key = 0; // the number keys count the options that can be picked
    return `${src}<h3>${title}</h3><div class="opts${pd.opts.length > (foes ? 2 : 5) ? " two" : ""}${foes ? " foes" : backs ? " backs" : ""}">${pd.opts.map((o, i) => `<div class="opt${o.ok ? " go" : " dis"}" ${o.ok ? `data-a="act|${aj({ t: "pick", i })}"` : ""}>${o.ok ? okey(key++) : ""}${label(o)}</div>`).join("")}</div>`;
  }
  if (k === "colour") return `${src}<h3>${title}${pd.left > 1 ? ` <small class="left">${pd.left} to go</small>` : ""}</h3><div class="cols">${pd.cols.map((c, i) => `<div class="colb" data-a="act|${aj({ t: "col", c })}">${okey(i)}${ds(c, 46)}<span>${{ r: "Red", b: "Blue", p: "Purple" }[c]}</span></div>`).join("")}</div>`;
  if (k === "row") {
    const names = { travel: "Travel", investigate: "Investigate", develop: "Develop", special: SPECIAL[hero(g.players[mySeat()].hero).special][0], rest: "Rest", armor0: "Armor", armor1: "Armor" };
    const me = g.players[mySeat()];
    const there = (r) => (pd.why === "unfate" ? fmt("{ff}") : ((v) => (v ? fmt(v === 2 ? "{ws}" : "{w}") : ""))(r.startsWith("armor") ? me.armor[+r[5]] : me.rows[r].wd));
    return `${src}<h3>${title}</h3><div class="sub2">${rowHint(g, pd)}</div><div class="opts row">${pd.rows.map((r, i) => `<div class="opt go" data-a="act|${aj({ t: "row", r })}">${okey(i)}<span class="ol">${names[r]}</span>${there(r)}</div>`).join("")}</div>`;
  }
  if (k === "region") return `${src}<h3>${title}${pd.tier && !pd.peek ? A.B4.back(pd.tier, 34) : ""}</h3>${pd.peek ? `<div class="foes peek"><b>${esc(card(pd.peek).title)}</b>${foeText({ mon: pd.peek })}</div>` : ""}${g.bt && !S.ui.aside ? "" : `<div class="sub2">Click an obstacle zone on the board, or pick here.</div>`}<div class="opts row">${pd.regions.map((r, i) => `<div class="opt go" data-a="act|${aj({ t: "reg", r })}">${okey(i)}<span class="ol"><i class="rdot">${A.regSign(r, 20)}</i>${r[0].toUpperCase() + r.slice(1)}</span></div>`).join("")}</div>`;
  if (k === "move") return `<h3>Where do you go?</h3><div class="sub2">${pd.src && card(pd.src) ? `${esc(card(pd.src).title)}. ` : ""}Click a glowing place.</div>`;
  if (k === "count") {
    const n = countOf(pd);
    return `${src}<h3>${title}</h3>${pd.note ? `<div class="sub2">${fmt(pd.note)}</div>` : ""}<div class="stepper"><div class="btn" data-a="cnt|-1">−</div><b>${n}</b><div class="btn" data-a="cnt|1">+</div></div><div class="btn pri wide" data-a="cntok">Confirm</div>`;
  }
  if (k === "trade") {
    const o = pd.offer;
    const side = (m) => Object.entries(m).map(([c, n]) => `<span class="tchip">${c === "g" ? coin(16) : ds(c, 18)}×${n}</span>`).join("") || "nothing";
    return `<h3>${heroName(o.s)} offers a trade</h3><div class="tr"><div><small>You get</small>${side(o.give)}</div><div style="font-size:20px">⇄</div><div><small>You give</small>${side(o.get)}</div></div>
<div class="two2"><div class="btn pri" data-a="act|${aj({ t: "accept" })}">Accept</div><div class="btn" data-a="act|${aj({ t: "decline" })}">Decline</div></div>`;
  }
  return "";
}

/** A dialog over the table steps aside in the same way: the battle, a choice of cards, the results. */
const asideBtn = `<div class="btn sm" data-a="aside" title="Hide this for a moment and look at the whole map">${A.sv("ritual", 15, "#9fb0c8")}Look at the map</div>`;
const backPill = (label, back = "asideback") => `<div class="dock pill"><div class="btn pri" data-a="${back}">${label}</div></div>`;

const WAIT = { choose: "choosing", colour: "choosing a colour", row: "choosing", region: "choosing a region", cards: "choosing a card", move: "choosing the road", count: "deciding", trade: "answering the trade", dice: "rerolling", btstart: "preparing for battle", battle: "fighting", turn: "playing" };

/** What I can do with this card right now: one button each, in its large view. A click on a card only ever opens that. */
function cardActions(g, id) {
  const me = g.players[mySeat()];
  if (!me) return [];
  const out = [];
  const btn = (a, label, sub = "") => `<div class="btn pri act" data-a="act|${aj(a)}"><b>${label}</b>${sub ? `<span>${sub}</span>` : ""}</div>`;
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  const how = ({ pay, plus, effect }, more) => (more ? plus : pay ? `${cap(pay)}: ${effect[0].toLowerCase()}${effect.slice(1)}` : effect);
  for (const [src, list] of [["dev", me.dev], ["gf", me.gf]]) {
    const i = list.findIndex((x) => x.id === id);
    if (i < 0) continue;
    for (const a of legalOf("use")) if (a.src === src && a.i === i) out.push(btn(a, a.p ? "Pay and use" : "Use", fmt(how(card(id).abil[a.a], a.p), true)));
    if (src === "dev" && legalOf("bribe").some((a) => a.i === i)) out.push(bribeBtn(i, me.dev[i], " btn pri"));
  }
  for (const a of legalOf("task")) if (me.held[a.i].id === id) out.push(btn(a, "Complete the task"));
  for (const a of legalOf("sup")) {
    const cost = `<span class="tp">${costIcons(card(id).sup, 17)}</span>`;
    if (g.players[a.s].quest.id === id) out.push(btn(a, `Help ${heroName(a.s)}`, `Spend ${cost}: 6 VP for you, 3 VP for ${heroName(a.s)}`));
  }
  return out.filter(Boolean);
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
<p>You are in <b>${esc(a.loc)}</b>: complete it now for <b class="nw">+${a.vp} ${vp(13, "#f0d58a")}</b> at no cost. Once you leave, the chance is gone.</p>
<div class="ab"><div class="btn pri" data-a="asksq">Complete it · +${a.vp} ${A.sv("vp", 13, "#3a2a08")}</div><div class="btn" data-a="askend">End turn anyway</div></div></div>`;
}

const waitPill = (words, cls = "", btn = "") => `<div class="dock wait${cls}"><span class="dots"></span><span class="ww">${words}</span>${btn}</div>`;
function dockHtml(st, g) {
  const pd = g.pending;
  const mine = asked();
  if (S.ui.ask && mine?.kind === "turn") return askHtml();
  if (!pd || g.over) return "";
  const { reading } = g;
  if (reading.names.length && !reading.you) return waitPill(`${esc(reading.names.join(" and "))} ${reading.names.length > 1 ? "are" : "is"} reading what happened…`);
  if (timedOut() && pd.who === mySeat()) return waitPill("Your time ran out: the autopilot finishes this turn");
  const seat = st.seats[pd.who];
  if (!mine && isAway(seat) && !(g.bt && pd.kind !== "turn" && !S.ui.aside)) return waitPill(`${esc(seat.name)} (${heroName(pd.who)}) is away${isHost() ? "" : ". The host can let the autopilot play"}`, " gone", autopilot(st, pd.who));
  if (pd.kind === "turn" || ["btstart", "battle", "dice"].includes(pd.kind) || mine?.kind === "cards") return "";
  if (!mine) return waitPill(`${heroName(pd.who)} is ${WAIT[pd.kind] || "deciding"}…`);
  if (S.ui.away) return backPill("Back to the question", "awayback");
  return `<div class="dock ${askSize(pd)}">${askTop(dockBody(g, pd))}</div>`;
}

// ------------------------------------------------------------------ modals
/** What becomes of the development cards that are not kept (effects.py `c_dev_keep`). The deck does not count them now. */
function underDeck(n) {
  const left = game().players[mySeat()].decks;
  const where = left ? `to the bottom of your own development deck, under the ${left} card${left > 1 ? "s" : ""} left in it` : "back into your own development deck, which has no other cards left";
  const [what, are, them] = n > 1 ? [`The ${n} cards you do not keep go`, "They are", "them"] : ["The card you do not keep goes", "It is", "it"];
  return `<div class="pickwhy under">${what} ${where}. ${are} not discarded, and nobody else sees ${them}.</div>`;
}
function cardsModal(pd) {
  const cards = pd.cards;
  const title = WHY[pd.why] || "Choose a card";
  const left = pd.count > 1 ? `choose ${pd.count}, one at a time` : pd.left > 1 ? `${pd.left} markers to go` : "";
  const src = pd.src && card(pd.src);
  const why = src ? `<div class="pickwhy"><b>${esc(src.title)}</b>${src.text ? `<span>${fmt(src.text)}</span>` : ""}</div>` : "";
  const faces = cards.map((id, i) => `<div class="pickc" data-a="act|${aj({ t: "card", i })}"><div class="zoomc">${cardFace(id, { mine: null, ch: pd.chs?.[i] })}</div>${pd.chs ? `<span class="pch">${pd.chs[i]}${fmt("{ch}")}</span>` : ""}</div>`).join("");
  const under = pd.why === "keep" && cards.every((id) => card(id).kind === "dev") ? underDeck(cards.length - (pd.count ?? 1)) : "";
  const skip = pd.skip ? `<div class="pickend"><div class="btn" data-a="act|${aj({ t: "skip" })}">${fmt(pd.skip)}</div></div>` : "";
  const size = cards.length <= 3 ? "" : ` n${Math.min(6, cards.length)}`;
  return `<div class="dim"></div><div class="modal v-pick${size}"><div class="mh"><h2>${title}</h2><span class="sub">${left}</span><span style="flex:1"></span>${asideBtn}</div>${why}${under}<div class="pickrow sc">${faces}</div>${skip}</div>`;
}

function zoomModal(g) {
  const { id, ch } = S.ui.zoom;
  const inPlay = g.players.flatMap((p) => [...p.dev, ...p.gfup, ...p.held]).find((x) => x.id === id); // its markers as they are now
  const quest = g.players.find((p) => p.quest?.id === id)?.quest;
  const acts = cardActions(g, id);
  return `<div class="dim" data-a="zoomx"></div><div class="modal v-zoom" data-a="zoomx"><div class="zoomc big">${cardFace(id, { ch: inPlay ? inPlay.ch : ch, mine: quest })}</div>${acts.length ? `<div class="zact">${acts.join("")}<div class="btn" data-a="zoomx">Close</div></div>` : ""}</div>`;
}

function sheetModal(g) {
  const seat = S.ui.sheet;
  if (seat == null) return "";
  const p = g.players[seat];
  const hd = hero(p.hero);
  const me = seat === mySeat();
  const cn = (k, n) => `<span class="cnt">${ds(k, 28)}${n}</span>`;
  const pf = (c, n) => `<span class="cnt pf">${sh(c, 26)}${n}</span>`;
  const small = (id, ch) => `<div class="hc" data-a="zoom|${id}${ch == null ? "" : "|" + ch}">${cardFace(id, { ch })}</div>`;
  /** A card by its words: many of them can be read side by side. */
  const tile = (id, icon, words, ch, kind = "") => `<div class="ctile" data-a="zoom|${id}${ch == null ? "" : `|${ch}`}"><b>${A.sv(icon, 15, "#e8c56a")}<span>${esc(card(id).title)}</span>${ch == null ? "" : `<i>${ch}${fmt("{ch}")}</i>`}</b>${kind ? `<small>${kind}</small>` : ""}<p>${fmt(words)}</p></div>`;
  /** A part of the sheet: always there and always as large; what is too much for it scrolls. */
  const pane = (cls, title, n, body, none) => `<section class="pane ${cls}"><h3>${title}<b>${n}</b></h3><div class="plist sc">${body || `<div class="none">${none}</div>`}</div></section>`;
  const quest = p.quest ? `<div class="hq" data-a="zoom|${p.quest.id}">${cardFace(p.quest.id, { mine: p.quest })}</div>` : `<div class="hq none">No quest card</div>`;
  const devs = p.dev.map((d) => small(d.id, d.ch)).join("");
  const comps = p.comp.length ? `<div class="hcomp"><small>Companions: Command calls on two of them</small>${p.comp.map((id) => tile(id, "axe", card(id).text)).join("")}</div>` : "";
  const held = p.held.map((x) => ((c) => tile(x.id, (HELD[x.kind] ?? HELD.hold)[0], c.text, c.marks ? x.ch : null, x.kind === "hold" ? HELD.hold[1] : ""))(card(x.id))).join("");
  const hidden = me ? 0 : p.gfn - p.gfup.length;
  const gf = (me ? p.gf : p.gfup).map((x) => tile(x.id, "crown", card(x.id).text, x.ch)).join("") + (hidden ? `<div class="none">${hidden} good fortune card${hidden > 1 ? "s" : ""} in hand</div>` : "");
  const done = Array.from({ length: g.goal }, (_, i) => ((id) => (id ? `<div class="hdone" data-a="zoom|${id}" title="Main quest done: ${esc(card(id).title)}">${A.sv("check", 22, "#2e7d4f")}</div>` : `<div class="hdone nil" title="Main quests done: ${p.done.length} of ${g.goal}"></div>`))(p.done[i])).join("");
  return `<div class="dim" data-a="sheetx"></div><div class="modal v-hero"><div class="mh">${avatar(p.hero, 46, 25, true)}<h2>${hd.title}</h2><span class="sub">${p.vp} VP · ${p.loc}</span>${p.delayed ? `<span class="chip late" data-h="delayed.${p.hero}"><span class="zz">zZz</span>Delayed: loses the next action</span>` : ""}<span style="flex:1"></span><div class="hdones">${done}</div><div class="btn" data-a="sheetx">✕</div></div>
<div class="g hs"><div class="hl"><div class="hsheet">${sheetBlock(g, p, false)}</div>
<div class="hleads"><div>${["r", "b", "p"].map((c) => cn(c, p.lead[c])).join("")}</div><i></i><div>${["r", "b", "p"].map((c) => pf(c, p.proof[c])).join("")}</div></div>
${heroDice(p.hero)}
${pane("pheld", "Tasks and cards kept", p.held.length, held, "Tasks, kept cards and lasting foul fate lie here")}</div>
<div class="hm">${quest}${pane("pgf", "Good fortune", p.gfn, gf, "No good fortune cards")}</div>
<div class="hr">${comps}${pane("hdev", "Development", p.dev.length, devs, "No development cards yet")}</div></div></div>`;
}

const BARS = {
  att: ["sw", ["sword", "#f08b95"], "#c8404f,#f0707c"],
  def: ["sh", ["shield", "#8cc3f2"], "#3f93d8,#7cc0f5"],
  sp: ["sp", ["ritual", "#c9a8ff"], "#8a5bd0,#b690ee"],
};
/** Which outcome clauses apply to the roll as it stands: they stand out, the others step back. */
function clauseMark(bt) {
  const rolled = bt.dice.length > 0;
  const met = { sw: bt.res.sw >= bt.enemy.att, sh: bt.res.sh >= bt.enemy.def, sp: bt.res.sp >= bt.enemy.sp };
  return (k) => {
    if (k === "before") return rolled || bt.calm ? "dn" : "now";
    if (!rolled) return "";
    return met[k.slice(0, 2)] === k.endsWith("ok") ? (k.endsWith("ok") ? "good" : "bad") : "soft";
  };
}

/** The potion that lets each kind of dice be rolled again. */
const REROLL = { battle: "Brock Potion", hero: "Zeugl's Vigor" };
const chip = (html) => `<span class="chipf">${html}</span>`;
const plusJoin = (text) => text.split(" ").map((t) => fmt(t)).join("+"); // "{ch} {sp}" -> marker + ritual

/** One row per card: what it costs, what it does, and a button for each way to use it. */
function battleCards(g, stage) {
  const me = g.players[mySeat()];
  const can = legalOf("use");
  const rows = [];
  const dim = [];
  for (const [src, list] of [["dev", me.dev], ["gf", me.gf]]) {
    list.forEach((inst, i) => {
      const c = card(inst.id);
      c.abil.forEach((ab, k) => {
        if (ab.when !== stage || inst.ch === null) return; // a card to keep that was not played yet is no help
        const uses = can.filter((a) => a.src === src && a.i === i && a.a === k);
        const go = (a, label) => `<div class="btn pri sm" data-a="act|${aj(a)}">${label}</div>`;
        const choice = ab.give.length > 1;
        const go2 = choice ? uses.map((a) => go(a, fmt(ab.give[a.alt]))).join("") : "";
        const effect = choice ? go2 || ab.give.map((t) => chip(fmt(t))).join("<small>or</small>") : ab.give.length ? chip(ab.give[0].split(" ").map((t) => fmt(t)).join("")) : `<span class="eff">${fmt(ab.effect)}</span>`;
        const btns = uses.length && !choice ? go(uses[0], "Use") : "";
        const ch = c.chargeable || c.keep ? `<small class="chn">${inst.ch}${fmt("{ch}")}</small>` : "";
        const html = `<div class="opt ${uses.length ? "go" : "dis"}"><div class="mini2" data-h="${src === "dev" ? "dev" : "gfc"}">${A.sv(src === "dev" ? "flame" : "crown", 20, src === "dev" ? "#3f93d8" : "#b98d33")}</div><b class="on">${esc(c.title)}${ch}</b><div class="row form">${ab.cost ? `${/\{(w|ff)\}/.test(ab.cost) ? "<small>suffer</small>" : ""}${chip(plusJoin(ab.cost))}<i>→</i>` : ""}${effect}</div><div class="obtn">${btns}</div></div>`;
        (uses.length ? rows : dim).push(html);
      });
    });
  }
  return [rows, dim];
}

const extraRow = (icon, title, form, a, label = "Use") => `<div class="opt ${a ? "go" : "dis"}"><div class="mini2 plain">${icon}</div><b class="on">${title}</b><div class="row form">${form}</div><div class="obtn">${a ? `<div class="btn pri sm" data-a="act|${aj(a)}">${label}</div>` : ""}</div></div>`;

function battleModal(g) {
  const bt = g.bt;
  const pd = g.pending;
  const hd = g.players[bt.who];
  const mine = bt.who === mySeat();
  const actor = ["battle", "btstart", "dice"].includes(asked()?.kind);
  const e = bt.enemy;
  const rolled = bt.dice.length > 0;
  const gold = (k, key) => hinted(key, A.glyph(k, "#f6dc92", 20));
  const dice = rolled
    ? bt.dice.map((d, i) => {
        const can = actor && pd.kind === "dice" && pd.subsets.some((s) => s.includes(i));
        return `${i === 3 ? '<div class="dsep"></div>' : ""}<div class="dcell${S.ui.picks.includes(i) ? " pick" : ""}${can ? " pickable" : ""}" id="die-${i}" data-a="${can ? "die|" + i : ""}">${A.die(d.f, d.s === "h" ? hd.hero : null, 92)}</div>`;
      }).join("")
    : `<div class="dwait">Before the dice are rolled…</div>`;
  const bar = (have, need, icon, col) => `<div class="cmp${rolled ? (have >= need ? " ok" : " no") : ""}"><div class="n">${have}<small> / ${need}</small></div><div style="flex:1"><div style="margin-bottom:7px">${icon}</div><div class="bar"><i style="width:${Math.min(100, (have / need) * 100)}%;background:${col}"></i></div></div></div>`;
  const foe = enemyOf(bt.card);
  const stats = foe.order.map((k) => bar(bt.res[BARS[k][0]], e[k], hinted(`need.${k}`, A.glyph(...BARS[k][1], 24)), `linear-gradient(90deg,${BARS[k][2]})`));
  const mark = clauseMark(bt);
  // on a phone the words of the token would be tiny: they stand below it instead (game.css shows one or the other)
  const words = foe.lines.map((l, i) => `<div class="fl ${mark(foe.keys[i])}">${fmt(l)}</div>`).join("") || '<div class="fl">No other effect.</div>';
  let rows = [];
  let dim = [];
  if (actor && pd.kind === "dice") {
    const one = Math.max(...pd.subsets.map((s) => s.length)) === 1;
    const picked = pd.subsets.some((s) => s.length === S.ui.picks.length && s.every((x) => S.ui.picks.includes(x)));
    const what = one ? "battle die" : pd.why === "hero" ? "hero dice" : "battle dice"; // which dice, a card says (fight.py reroll_sets)
    rows = [`<div class="opt go"><b class="on" style="flex:1">Click the ${what} to roll again</b><div class="obtn"><div class="btn pri sm${picked ? "" : " off"}" data-a="rrgo">Reroll</div></div></div>`];
  } else if (actor) {
    [rows, dim] = battleCards(g, rolled ? "battle" : "start");
    if (rolled) {
      const conv = legalOf("bconv")[0];
      const again = legalOf("brr"); // drunk before the roll: one row for each potion, it says which dice
      const form = `${chip(`${gold("dodge", "dg")}+${gold("sword", "sw")}`)}<i>→</i>${chip(gold("shield", "sh"))}`;
      (conv ? rows : dim).push(extraRow(hinted("dg", A.glyph("dodge", "#9fb0c8", 22)), "Dodge", form, conv));
      for (const a of again) rows.push(extraRow(A.sv("flask", 20, "#d9733a"), REROLL[a.d], `<span class="eff">Reroll any of the ${a.d} dice once</span>`, a, "Reroll"));
    }
  }
  const opts = [...rows, ...dim].join("") || (rolled && !mine ? `<div class="dwait">${heroName(bt.who)} decides what to play…</div>` : "");
  const more = rows.length + dim.length > 4 ? " many" : "";
  const s = S.state.seats[bt.who];
  const idle = actor ? "Reroll first" : timedOut(bt.who) ? "The autopilot plays" : mine ? "Answer the question first" : isAway(s) ? `${esc(s.name)} is away` : `${heroName(bt.who)} is fighting`;
  const takeOver = !actor && !mine && isAway(s) && isHost() ? `<div class="btn pri" data-a="send|${aj({ type: "autoplay", seat: bt.who, on: true })}" title="Let the autopilot play for ${esc(s.name)}">🤖 Autopilot</div>` : "";
  const end = actor && pd.kind !== "dice" ? `<div class="btn pri" data-a="act|${aj({ t: "bgo" })}">${pd.kind === "btstart" ? '<span>Roll<span class="rest"> the dice</span></span>' : "Resolve"}</div>` : `<div class="btn off">${idle}</div>${takeOver}`;
  const undo = actor ? undoBtn(pd.kind === "dice" ? "Cancel" : "Undo", "") : "";
  return `<div class="dim"></div><div class="modal v-battle"><div class="mh">${avatar(hd.hero, 44, 25, true)}<h2>Battle</h2><span class="sub${bt.by ? " why" : ""}">${bt.by ? `<b data-a="zoom|${bt.by}" title="The card that brought this battle: read it">${esc(card(bt.by).title)}</b><i> · </i>` : ""}<span>${esc(bt.title)}</span></span><span style="flex:1"></span>${asideBtn}</div>
<div class="body"><div id="mon">${enemyFace(bt.card, mark)}</div><div class="foelines">${words}</div>
<div class="bmid"><div class="tray2"><div class="row" id="dice">${dice}</div></div><div class="tray2 sc${more}" id="opts">${opts}</div></div>
<div class="tray2 bend"><div class="bstat">${stats.join("")}</div><div class="bgo">${undo ? `<div class="bpair">${end}${undo}</div>` : end}</div></div></div></div>`;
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
    return `<div class="trow"><span class="tic">${c === "g" ? coin(22) : ds(c, 24)}</span><div class="btn sm" data-a="tr|${side}|${c}|-1">−</div><b>${v}</b><div class="btn sm" data-a="tr|${side}|${c}|1">+</div><small>of ${have}</small></div>`;
  }).join("");
  const who = `<div class="seg mini" style="margin:0 0 14px">${cands.map((s) => `<div class="${s === t.s ? "on" : ""}" data-a="trs|${s}">${heroName(s)}</div>`).join("")}</div>`;
  const ok = Object.values(t.give).some((v) => v) || Object.values(t.get).some((v) => v);
  return `<div class="dim" data-a="trx"></div><div class="modal v-trade"><div class="mh"><h2>Trade with ${heroName(t.s)}</h2><span style="flex:1"></span><div class="btn" data-a="trx">✕</div></div><div class="tbody">${who}
<div class="tgrid"><div><small class="cap">You give</small>${row(me, "give")}</div><div class="tarr">⇄</div><div><small class="cap">${heroName(t.s)} gives</small>${row(other, "get")}</div></div>
<p class="sub2">The other hero must agree. Either side may be empty: leads and gold can be given for a promise, which binds nobody. Talk it over in the chat first.</p><div class="btn pri wide${ok ? "" : " off"}" ${ok ? `data-a="tradego"` : ""}>Offer the trade</div></div></div>`;
}

// ------------------------------------------------------------------ discard piles and game over
const PILES = [["ffd", "Foul fate"], ["gfd", "Good fortune"], ["r", "Combat"], ["b", "Magic"], ["p", "Diplomacy"]];
function viewModal(g) {
  const v = S.ui.view;
  if (!v) return "";
  const pile = (k) => g[k] ?? g.invd[k]; // everything discarded lies face up
  const ids = pile(v).slice().reverse();
  const n = ids.length > 1 ? `<span class="sub">The latest card first</span>` : "";
  const tabs = PILES.map(([k, name]) => `<div class="${k === v ? "on" : pile(k).length ? "" : "nil"}" data-a="view|${k}">${name} <small>${pile(k).length}</small></div>`).join("");
  return `<div class="dim" data-a="viewx"></div><div class="modal v-pick v-pile pile"><div class="mh"><h2>Discard piles</h2>${n}<span style="flex:1"></span><div class="btn" data-a="viewx">✕</div></div><div class="seg mini piles">${tabs}</div><div class="pickrow sc">${ids.map((id) => `<div class="zoomc" style="cursor:default">${cardFace(id)}</div>`).join("") || '<div style="padding:30px;color:#8a95a8">Empty</div>'}</div></div>`;
}

/** The monsters of a region, face up ones readable (clicked on the board). */
function monsModal(g) {
  const reg = S.ui.mons;
  const mons = reg ? g.zones[reg].mon : [];
  if (!mons.length) return "";
  const down = (m) => `<div class="mdown">${A.B4.back(m.t, 270)}</div>`; // the token as it lies there; its hint has the words
  return `<div class="dim" data-a="monsx"></div><div class="modal v-pick"><div class="mh">${A.regSign(reg, 30)}<h2>${REGN[reg]} region</h2><span class="sub">${mons.length} monster${mons.length > 1 ? "s" : ""}</span><span style="flex:1"></span><div class="btn" data-a="monsx">✕</div></div><div class="pickrow sc">${mons.map((m) => (m.up ? `<div class="monc">${monsterFace(m.id)}</div>` : down(m))).join("")}</div></div>`;
}

function overModal(st, g) {
  if (!g.over) return "";
  const rows = g.rank.map((i, k) => {
    const p = g.players[i];
    const s = st.seats[i];
    return `<div class="seatr"><b style="width:26px;font:700 20px Cinzel;color:${k ? "#8a7a5a" : "#f0d58a"}">${k + 1}</b>${avatar(p.hero, 46, 26)}<b style="flex:1">${esc(s.name)}${[hero(p.hero).name, hero(p.hero).title].includes(s.name) ? "" : ` <span style="color:#8a95a8;font-weight:500">${hero(p.hero).name}</span>`}</b><span style="color:#9fb0c8">${p.done.length} quest${p.done.length === 1 ? "" : "s"}</span><b style="font:700 24px Cinzel;color:#f4e2a8;width:70px;text-align:right">${p.vp} VP</b></div>`;
  }).join("");
  const won = g.winner === mySeat();
  return `<div class="dim"></div><div class="modal v-over"><div class="mh"><h2>${won ? "Victory!" : "Game over"}</h2><span class="sub">${heroName(g.winner)} wins</span></div><div style="padding:6px 26px 4px">${rows}</div>
<div style="display:flex;gap:10px;padding:14px 26px 22px">${isHost() ? `<div class="btn pri" style="flex:1;justify-content:center" data-a="send|${aj({ type: "play_again" })}">Play again</div><div class="btn" style="flex:1;justify-content:center" data-a="send|${aj({ type: "to_lobby" })}">Back to the lobby</div>` : `<div class="btn" style="flex:1;justify-content:center;color:#9fb0c8">Waiting for the host…</div>`}<div class="btn" data-a="aside">Look at the board</div></div></div>`;
}

// ------------------------------------------------------------------ chat and log drawer
const LOGICON = [[/travel|taken to/i, "boot", "#e8c56a"], [/defeat|fights|rolls/i, "monster", "#d9a96a"], [/VP/i, "vp", "#f0d58a"], [/gold|coin/i, "coin"], [/quest/i, "flag", "#c9b48a"], [/foul fate/i, "skull", "#c9b48a"], [/wound|suffer/i, "heart", "#f05866"], [/delayed/i, "hour", "#9fb0c8"], [/war/i, "monster", "#d9a96a"], [/turn/i, "crown", "#d6b25e"]]; // fmt: skip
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
  // the cards a line names can be read again: a click on the line opens the only one, else on each name
  const names = [...new Set([...e.text.matchAll(/"([^"]+)"/g)].map((m) => cardNamed(m[1])).filter(Boolean))];
  const link = (id) => ` data-a="zoom|${id}" role="button" tabindex="0"`;
  let text = esc(e.text);
  for (const id of names) text = text.replaceAll(`&quot;${esc(card(id).title)}&quot;`, `<u${names.length > 1 ? link(id) : ""}>${esc(card(id).title)}</u>`);
  text = text.replace(/\bdelayed\b/, '<span class="kw" data-h="delayed">delayed</span>');
  return `<div class="le"${names.length === 1 ? link(names[0]) : ""}>${logIcon(e.text)}<div>${text}</div></div>`;
}
let NAMES = null;
/** The id of the card with this title. */
function cardNamed(title) {
  NAMES ??= new Map(Object.entries(S.cfg.cards).filter(([id]) => !id.startsWith("held:")).map(([id, c]) => [c.title, id]));
  return NAMES.get(title);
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
        i.value = S.ui.draft = "";
      }
    });
    layer.addEventListener("input", (e) => e.target.id === "chatin" && (S.ui.draft = e.target.value));
  }
  const pd = g.pending;
  const u = S.ui;
  // what the player opened themselves goes over everything; below it the question of the game, which may step aside
  let modal = "";
  if (u.zoom) modal = zoomModal(g);
  else if (u.view) modal = viewModal(g);
  else if (u.mons) modal = monsModal(g);
  else if (u.sheet != null) modal = sheetModal(g);
  else if (u.trade) modal = tradeModal(g);
  const own = !!modal;
  const picking = asked()?.kind === "cards";
  const fighting = !!g.bt && pd?.kind !== "turn";
  const back = g.over ? "Results" : picking ? "Back to the cards" : fighting ? "Back to the battle" : "";
  if (!back) u.aside = false;
  const away = u.away && !!asked();
  if (!own && !u.aside && !away) modal = g.over ? overModal(st, g) : picking ? cardsModal(pd) : fighting ? battleModal(g) : "";
  let dock = dockHtml(st, g);
  if (!own && u.aside && !away) dock = backPill(back) + (dock.includes("dock wait") ? "" : dock);
  layer.classList.toggle("own", own);
  layer.classList.toggle("fight", fighting && !own && !u.aside && !away);
  patch($("dockw"), dock);
  patch($("modal"), modal);
  cues($("dockw"));
  cues($("modal"));
  const had = !!$("drawerw").firstChild;
  patch($("drawerw"), drawerHtml(st));
  if (S.ui.chat && !had) {
    renderLogFeed();
    $("chatin").value = S.ui.draft; // begun before a question closed the log
    $("chatin").focus();
  }
}

// ------------------------------------------------------------------ clicks of the panels
/** On a phone, where one part of the table shows at a time: go to what the player wants to see, and back to where they were. */
function stepAside(on, tab) {
  if (!$("vp").classList.contains("cmp")) return;
  if (on) {
    S.ui.tabWas ??= S.ui.tab;
    S.ui.tab = tab;
    S.ui.chat = false;
  } else if (S.ui.tabWas) {
    S.ui.tab = S.ui.tabWas;
    S.ui.tabWas = null;
  }
}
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
    case "mons":
      S.ui.mons = arg;
      r();
      return true;
    case "monsx":
      S.ui.mons = null;
      r();
      return true;
    case "viewx":
      S.ui.view = null;
      r();
      return true;
    case "aside":
    case "asideback":
      S.ui.aside = name === "aside";
      stepAside(S.ui.aside, g.bt && asked()?.kind === "row" ? "me" : "map");
      r();
      return true;
    case "away":
    case "awayback":
      S.ui.away = name === "away";
      S.ui.sel = null;
      stepAside(S.ui.away, "map");
      r();
      return true;
    case "card": // one I can do something with: its large view says what
      S.ui.zoom = { id: arg, own: holds(g.players[mySeat()], arg) };
      r();
      return true;
    case "asksq": {
      act({ t: "sq", i: S.ui.ask.i });
      return true;
    }
    case "askend": {
      S.ui.asked.add(S.ui.ask.key);
      act({ t: "end" });
      return true;
    }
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
      act({ t: "rr", dice: [...S.ui.picks].sort((a, b) => a - b) });
      return true;
    }
    case "cnt": {
      const pd = g.pending;
      S.ui.count = countOf(pd) + Number(arg);
      S.ui.count = countOf(pd);
      r();
      return true;
    }
    case "cntok": {
      act({ t: "n", n: countOf(g.pending) });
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
  let close = null;
  const ok = h("button", { class: "btn pri", onclick: () => close() }, "Got it");
  body.append(h("div", { class: "actions" }, ok));
  close = pageDialog(body);
  ok.focus({ preventScroll: true }); // it lies at the end: the dialog opens at its beginning
}
const RULES = `<p class="sub">Be the hero with the most victory points after someone finishes their third quest (the fifth in Epic Adventuring); everyone else takes one more turn.</p>
<h3>Your turn</h3><ol><li><b>Operations</b> any time, as often as you like: exchange leads for proof, complete side quests, help another hero's support quest, complete your main quest, trade with a hero at your place, use cards. Dandelion may also bribe his Friends: 1 gold places a marker on a Friend card, up to three.</li>
<li><b>Two actions</b>: Travel, Investigate, Develop, your hero action or Rest. Never the same one twice in a turn. An action needs an open space on your sheet: no action token, no wound.</li>
<li><b>Obstacles</b>: at the end of your turn you meet one obstacle (a foul fate token or a monster) in your region. With none there, the war track advances.</li></ol>
<h3>Hero actions</h3><p>Geralt brews: a marker on each of his Potions. Triss prepares: a marker on one Spell. Dandelion sings for 2 gold. Yarpen commands: he uses two of his four companions.</p>
<h3>Quests</h3><p>Leads (red combat, blue magic, purple diplomacy) turn into proof at your hero's rate. Your main quest needs its proof and you at its place. Side quests ask for a visit or a price; helping others pays 6 VP to you and 3 to them.</p>
<h3>Trouble</h3><p>A wound covers an action space, and the action stays closed until the wound is gone. Resting removes two minor wounds or one severe one; Ellander, Duén Canell and some cards help too. Foul fate tokens beside an action make you draw a foul fate card first. No room left means losing 2 VP each. A delayed hero (zZz) loses the next action: getting back up takes its place.</p>
<h3>Battle</h3><p>Roll the three battle dice and your hero dice. Swords against the enemy's sword number, shields against its shield number; modify with cards, spend a dodge and a sword for a shield. Failures hurt.</p>`;
