// Card faces: every card of the catalogue drawn with the card art of the kit.
import * as A from "./art.js";
import { fmt } from "./text.js";
import { card } from "./state.js";

const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const QTYPE = { c: "Combat", m: "Magic", d: "Diplomacy" };
const QCOL = { c: "#c8404f", m: "#3f93d8", d: "#8a5bd0" };
const PROOF = { r: "r", b: "b", p: "p" };
const SHAPE = {
  ESC_1: "wolf", ESC_2: "bat", ESC_3: "antler", ESC_4: "antler", ESC_5: "wolf", ESC_6: "antler", ESC_7: "wolf", ESC_8: "bat", ESC_9: "wolf", ESC_10: "wolf", ESC_11: "antler",
  EMC_1: "bat", EMC_2: "wolf", EMC_3: "antler", EMC_4: "antler", EMC_5: "wolf", EMC_6: "antler", EMC_7: "bat", EMC_8: "bat", EMC_9: "bat", EMC_10: "wolf", EMC_11: "antler",
  EBC_1: "bat", EBC_2: "wolf", EBC_3: "bat", EBC_4: "antler", EBC_5: "antler", EBC_6: "antler", EBC_7: "bat", EBC_8: "antler",
}; // fmt: skip
export const shapeOf = (id) => SHAPE[id] || "wolf";
export const DEV_COL = { "Witcher Sign": "#c8404f", Potion: "#d9733a", "Witcher Gear": "#9a8f7a", Spell: "#3f93d8", "Magical Object": "#7a6bd4", Friend: "#8a5bd0", Skill: "#b07ae0", Armor: "#8f99a6", Weapon: "#d9a93a", Item: "#5e9d5c" };

export function costIcons(cost, s = 15) {
  return Object.entries(cost)
    .map(([k, n]) => (k === "g" ? `${A.sv("coin", s)}`.repeat(n) : `<svg width="${s}" height="${s}" viewBox="-14 -14 28 28">${A.leadDisc(k, 13)}</svg>`.repeat(n)))
    .join("");
}

// quest cards print a short story; ours are our own words, one of a few per kind of quest (the same card always gets the same)
const FLAV = {
  c: ["Steel is the only argument this job understands.", "Someone has to stand between the village and what hunts it.", "A notice on a post, a fat purse and no questions asked."],
  m: ["Old power stirs here, and the Lodge wants to know why.", "A spell gone wrong leaves traces only a trained eye can read.", "A forgotten tower keeps a secret worth the trouble."],
  d: ["A word in the right ear is worth more than a sword.", "Nobles quarrel and merchants scheme: someone must broker peace.", "Promises, favours and a little flattery open every gate."],
}; // fmt: skip
const GO = ["Ask around in <b>{}</b>: go there.", "A witness waits in <b>{}</b>: go there.", "Check an old rumour: go to <b>{}</b>."];
const SPEND = ["Follow the trail: spend {}.", "Loosen a few tongues: spend {}.", "Dig through the records: spend {}."];

export function questFace(id, mine) {
  const q = card(id);
  const k = hash(id);
  const done = mine ? [...mine.sq, mine.sup] : [0, 0, 0];
  const type = QTYPE[q.deck];
  const req = Object.entries(q.req);
  const proofs = req.filter(([c]) => c !== "g").flatMap(([c, n]) => Array(n).fill(PROOF[c]));
  const res = q.req.g ? `<span class="cnt" style="font-size:13px">${A.sv("coin", 16)}${q.req.g}</span>` : "";
  const side = (s, i) => {
    if (s.kind === "go") return GO[(k + i) % 3].replace("{}", s.arg);
    if (s.kind === "defeat") return "Clear the road: defeat a monster.";
    const price = fmt(s.text, true).replace(/(<\/svg>)(?=<svg)/g, "$1");
    return s.kind === "gold" ? `Pay an informant: spend ${price}.` : SPEND[(k + i) % 3].replace("{}", price);
  };
  const costOf = (s) => (s.kind === "go" || s.kind === "defeat" ? "go" : s.kind === "gold" ? [s.arg, "gold"] : [Object.values(s.arg)[0], Object.keys(s.arg)[0]]);
  const supCost = q.sup.g ? [q.sup.g, "gold"] : [Object.values(q.sup)[0], Object.keys(q.sup)[0]];
  const main = q.fight ? `Bring the proof to <b>${q.loc}</b>; a battle waits there first.` : `Bring the proof to <b>${q.loc}</b> and see the job through.`;
  const tight = q.cons.length + (q.fight || "").length + (q.title.length > 22 ? 40 : 0) > 140; // a long story leaves no room for the opening line
  return A.cardQuest({
    cls: tight ? "k3tight" : "", type, vp: q.vp, title: q.title, flav: tight ? "" : FLAV[q.deck][k % 3], loc: q.loc, proofs: q.req.g ? null : proofs, res, main, sides: q.sides.map(side),
    sup: `Lend a hand here: spend ${costIcons(q.sup, 18)}`, story: "", cons: (q.fight ? `<span class="fightln">${fmt(q.fight, true)}</span>` : "") + fmt(q.cons, true), c: [costOf(q.sides[0]), costOf(q.sides[1]), supCost],
    v: [q.sides[0].vp, q.sides[1].vp, "3 (6)"], done, qt: { c: "combat", m: "magic", d: "diplomacy" }[q.deck],
  }); // fmt: skip
}

/** A short card text is printed larger, so the words fill the card instead of a corner of it. */
const sizeCls = (text) => {
  const n = String(text || "").replace(/\{\w+\}/g, "xx").length;
  return n <= 60 ? " k3s1" : n <= 115 ? " k3s2" : "";
};
const sized = (face, text) => face.replace('class="k3body', `class="k3body${sizeCls(text)}`);

const HTYPE = { geralt: "Geralt", triss: "Triss", dandelion: "Dandelion", yarpen: "Yarpen" };
export function cardFace(id, o = {}) {
  const c = card(id);
  const seed = hash(id) % 97;
  switch (c.kind) {
    case "quest":
      return questFace(id, o.mine);
    case "inv":
      return sized(A.cardInv({ title: c.title, setback: c.setback, rc: { r: A.C.red, b: A.C.blue, p: A.C.purple }[c.col], seed, flav: "", body: fmt(c.text, true), trait: c.trait }), c.text);
    case "fate":
      return sized(A.cardFoul({ title: c.title, seed, flav: "", body: fmt(c.text, true) }), c.text);
    case "good":
      return sized(A.cardGood({ title: c.title, seed, flav: "", body: fmt(c.text, true) }), c.text);
    case "dev":
      return sized(A.cardDev({ hero: HTYPE[c.hero], seed, title: c.title, type: c.trait, body: fmt(c.text, true), m: o.ch ?? c.ch0 }), c.text);
    case "monster":
      return monsterFace(id);
    case "companion":
      return sized(A.cardDev({ hero: "Yarpen", seed, title: c.title, type: "Companion", body: fmt(c.text, true), m: 0 }), c.text);
    case "held":
      return `<div class="k3 k3i"><div class="k3hd"><div class="k3ti">${c.title}</div></div></div>`;
  }
  return "";
}

// a monster's drawing gets fresh element ids on every call: the same face is kept, so a re-render can skip it
const FACES = new Map();
export function monsterFace(id, text) {
  const key = `${id}|${text ?? ""}`;
  let face = FACES.get(key);
  if (!face) {
    if (FACES.size > 40) FACES.clear();
    face = drawMonster(id, text);
    FACES.set(key, face);
  }
  return face;
}

function drawMonster(id, text) {
  const c = card(id);
  const lines = (c.lines || []).map((l) => {
    const [head, ...rest] = l.split(": ");
    return `<span class="ln${/^before rolling/i.test(head) ? " br" : ""}"><b>${fmt(head + ":", true)}</b> ${fmt(rest.join(": "), true)}</span>`;
  });
  const sw = c.sp && !c.att ? A.I.ritual : A.I.sword;
  const face = A.monsterBig(c.title, c.tier, c.att || c.sp, c.def, 0, text ?? lines.join(""), shapeOf(id), sw("#1d150e"));
  // a monster fought by rituals alone has no shield number: no empty "0" disc
  return c.def ? face : face.replace('<div class="m3r">', '<div class="m3r" hidden>');
}

export function faceBack(kind) {
  return `<div class="k3 k3back k3back-${kind}"></div>`;
}
