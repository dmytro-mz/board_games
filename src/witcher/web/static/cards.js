// Card faces: every card of the catalogue drawn with the card art of the kit.
import * as A from "./art.js";
import { coin, fmt, hinted } from "./text.js";
import { S, card, hero } from "./state.js";

/** A hero's own dice laid open: a row of six faces for each die, those that count as a success with a gold frame. */
export function heroDice(id) {
  const { dice, success } = hero(id);
  const many = dice.length > 1;
  const face = (f) => hinted(A.faceHint(f), A.F5.tile(f, id)).replace('class="dtile"', `class="dtile${success.includes(f) ? " win" : ""}"`);
  return `<div class="hdice"><div class="hdcap" data-h="dice"><b>${many ? `${dice.length} hero dice` : "1 hero die"}</b> rolled with the ${S.cfg.battle_dice.length} battle dice</div>
<div class="hdies">${dice.map((d) => `<div class="hdie">${d.map(face).join("")}</div>`).join("")}</div><div class="hdwin" data-h="dice"><i></i>success on a card's roll</div></div>`;
}

const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const QTYPE = { c: "Combat", m: "Magic", d: "Diplomacy" };
// the painted picture of each monster (static/art/<name>-card.avif and -token.avif); `SHAPE` below stands in where there is none
export const MONSTER_ART = {
  ESC_1: "ghoul", ESC_2: "drowner", ESC_3: "nilfgaardian", ESC_4: "bandit", ESC_5: "echinops", ESC_6: "phantom", ESC_7: "wolf", ESC_8: "cockatrice", ESC_9: "bear", ESC_10: "nekker", ESC_11: "band_of_thieves_bronze",
  EMC_1: "arachas", EMC_2: "kikimore", EMC_3: "band_of_thieves_silver", EMC_4: "wraith", EMC_5: "barghest", EMC_6: "troll", EMC_7: "siren", EMC_8: "harpy", EMC_9: "fleder", EMC_10: "endraga", EMC_11: "gravier",
  EBC_1: "griffin", EBC_2: "nidhogg", EBC_3: "striga", EBC_4: "elemental", EBC_5: "leshen", EBC_6: "draug", EBC_7: "dagon", EBC_8: "frightener",
}; // fmt: skip
// the drawing of an enemy: always for one that a card makes you fight, which has no picture; for a monster only where its
// picture is missing. Beasts by name, people as crossed blades
const SHAPE = {
  ESC_1: "wolf", ESC_2: "bat", ESC_5: "wolf", ESC_6: "antler", ESC_7: "wolf", ESC_8: "bat", ESC_9: "wolf", ESC_10: "wolf",
  EMC_1: "bat", EMC_2: "wolf", EMC_4: "antler", EMC_5: "wolf", EMC_6: "antler", EMC_7: "bat", EMC_8: "bat", EMC_9: "bat", EMC_10: "wolf", EMC_11: "antler",
  EBC_1: "bat", EBC_2: "wolf", EBC_3: "bat", EBC_4: "antler", EBC_5: "antler", EBC_6: "antler", EBC_7: "bat", EBC_8: "antler",
  QCC_4: "bat", QCC_7: "bat", QCC_8: "wolf", QCC_9: "wolf", QCC_11: "antler", QCC_13: "antler", QCC_15: "antler", QCC_16: "wolf",
  TCD_2: "wolf", TCD_5: "bat", TCD_10: "antler", TCD_31: "wolf", TCD_35: "antler", TMD_34: "antler", TMD_36: "antler", TMD_37: "antler",
}; // fmt: skip
export const shapeOf = (id) => SHAPE[id] || "arms";
export const DEV_COL = { "Witcher Sign": "#c8404f", Potion: "#d9733a", "Witcher Gear": "#9a8f7a", Spell: "#3f93d8", "Magical Object": "#7a6bd4", Friend: "#8a5bd0", Skill: "#b07ae0", Armor: "#8f99a6", Weapon: "#d9a93a", Item: "#5e9d5c" };

export function costIcons(cost, s = 15) {
  return Object.entries(cost)
    .map(([k, n]) => (k === "g" ? coin(s).repeat(n) : `<svg data-h="${k}" width="${s}" height="${s}" viewBox="-14 -14 28 28">${A.leadDisc(k, 13)}</svg>`.repeat(n)))
    .join("");
}

export function questFace(id, mine) {
  const q = card(id);
  const [open, main, ...steps] = q.lore; // our own words for every quest: opening, main, side 1, side 2, support, end
  const [, , help, end] = steps;
  const done = mine ? [...mine.sq, mine.sup] : [0, 0, 0];
  const req = Object.entries(q.req);
  const proofs = req.filter(([c]) => c !== "g").flatMap(([c, n]) => Array(n).fill(c));
  const res = q.req.g ? `<span class="cnt" style="font-size:13px">${coin(16)}${q.req.g}</span>` : "";
  const side = (s, i) => {
    const todo = s.kind === "go" ? `go to <b>${s.arg}</b>` : s.kind === "defeat" ? `defeat a ${fmt("{en}", true)}` : `spend <span class="tp">${costIcons(s.kind === "gold" ? { g: s.arg } : s.arg, 17)}</span>`;
    return `${steps[i]}: ${todo}`;
  };
  const costOf = (s) => (s.kind === "go" || s.kind === "defeat" ? "go" : s.kind === "gold" ? [s.arg, "gold"] : [Object.values(s.arg)[0], Object.keys(s.arg)[0]]);
  const hintOf = (s) => (s.kind === "defeat" ? "hunt" : s.kind === "go" ? "visit" : s.kind === "gold" ? "gold" : Object.keys(s.arg)[0]);
  const supCost = q.sup.g ? [q.sup.g, "gold"] : [Object.values(q.sup)[0], Object.keys(q.sup)[0]];
  const fight = q.fight ? `<span class="fightln">${fmt(q.fight, true)}</span>` : "";
  const size = (q.fight ? 70 : 0) + open.length + main.length + steps.join("").length + (q.cons + (q.fight || "")).replace(/\{\w+\}/g, "xx").length;
  return A.cardQuest({
    cls: size > 440 ? "k3tight" : size > 300 ? "k3mid" : "", type: QTYPE[q.deck], vp: q.vp, title: q.title, flav: open, loc: q.loc, proofs: q.req.g ? null : proofs, res,
    main: `<i>${main}</i>${fight}`, sides: q.sides.map(side), sup: `${help}: spend <span class="tp">${costIcons(q.sup, 17)}</span>`, story: end, cons: fmt(q.cons, true), c: [costOf(q.sides[0]), costOf(q.sides[1]), supCost], h: [...q.sides.map(hintOf), "sup"],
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
      return sized(A.cardInv({ title: c.title, setback: c.setback, rc: { r: A.C.red, b: A.C.blue, p: A.C.purple }[c.col], seed, flav: "", body: fmt(c.text, true), trait: c.trait, marks: c.marks, m: o.ch }), c.text);
    case "fate":
      return sized(A.cardFoul({ title: c.title, seed, flav: "", body: fmt(c.text, true) }), c.text);
    case "good":
      return sized(A.cardGood({ title: c.title, seed, flav: "", body: fmt(c.text, true), m: o.ch }), c.text);
    case "dev": // only a card that takes markers has places for them
      return sized(A.cardDev({ hero: HTYPE[c.hero], seed, title: c.title, type: c.trait, body: fmt(c.text, true), m: c.chargeable ? (o.ch ?? c.ch0) : null }), c.text);
    case "monster":
      return monsterFace(id);
    case "companion":
      return sized(A.cardDev({ hero: "Yarpen", seed, title: c.title, type: "Companion", body: fmt(c.text, true) }), c.text);
    case "held":
      return `<div class="k3 k3i"><div class="k3hd"><div class="k3ti">${c.title}</div></div></div>`;
  }
  return "";
}

// an enemy's drawn picture gets fresh element ids on every call: the same face is kept, so a re-render can skip it
const FACES = new Map();
const QKIND = { c: "red", m: "blue", d: "purple", r: "red", b: "blue", p: "purple" };

/** The big token of a monster, or of the enemy a card makes you fight. `mark(key)` gives each outcome clause a class. */
export function enemyFace(id, mark = () => "") {
  const key = `${id} ${A.pictureState()}`;
  let face = FACES.get(key);
  if (!face) {
    if (FACES.size > 40) FACES.clear();
    face = drawEnemy(id);
    FACES.set(key, face);
  }
  return face.replace(/class="ln" data-k="(\w+)"/g, (_, k) => `class="ln ${mark(k)}" data-k="${k}"`);
}
export const monsterFace = (id) => enemyFace(id);

/** The enemy of a card: a monster token itself, or what an investigation, foul fate or quest card makes you fight. */
export const enemyOf = (id) => (card(id).kind === "monster" ? card(id) : card(id).enemy);

function drawEnemy(id) {
  const c = card(id);
  const e = enemyOf(id);
  const lines = e.lines.map((l, i) => {
    const [head, ...rest] = l.split(": ");
    return `<span class="ln" data-k="${e.keys[i]}"><b>${fmt(head + ":", true)}</b> ${fmt(rest.join(": "), true)}</span>`;
  });
  const kind = c.kind === "monster" ? c.tier : c.kind === "fate" ? "fate" : QKIND[c.deck || c.col];
  const ink = "#1d150e";
  const icon = { att: A.I.sword(ink), def: A.I.shield(ink, "#f6efdc"), sp: A.I.ritual(ink) };
  const stats = e.order.map((k) => [icon[k], e[k], `need.${k}`]); // no swords: the ritual number stands on the left
  if (e.order[0] === "def") stats.unshift(null); // a shield number alone keeps its place on the right
  const rows = e.lines.reduce((n, l) => n + Math.ceil(l.replace(/\{\w+\}/g, "xx").length / 31), 0);
  const pic = c.kind === "monster" ? A.monsterPic(MONSTER_ART[id], shapeOf(id)) : A.monsterArt(shapeOf(id));
  return A.monsterBig(c.title, kind, stats, lines.join("") || '<span class="ln">No other effect.</span>', pic, rows > 4);
}
