// Hints: what an icon is and why you need it, and what the actions do. Every drawing with `data-h="key"` has one, and so
// has the (i) beside each action. A mouse shows it by resting on the drawing, the keyboard by reaching an (i), a finger by a
// tap or by holding (`tapReads`). The browser's own `title` tooltips are drawn in the same box, after a longer rest.
import * as A from "./art.js";
import { S, asked, card, game, hero, mySeat } from "./state.js";
import { ICONS, fmt } from "./text.js";

// ------------------------------------------------------------------ the words
/** What each die face counts for (data.py FACE_RES); a key of its own where it is no plain icon. */
export const FACES = { sword: "sw", shield: "sh", dodge: "dg", ritual: "sp", sign: "sign", dsword: "sw sw", dshield: "sh sh", dodgeshield: "dg sh", sworddshield: "sw sh sh", blank: "" };
const NAMES = { r: "red", b: "blue", p: "purple" };
const DECK = { r: "Combat", b: "Magic", p: "Diplomacy" };
const either = (cols) => [...cols].map((c) => NAMES[c]).join(", ").replace(/, (\w+)$/, " or $1");
const chips = (label, list) => `<small>${label}</small>${list.map(([name, n]) => `<span><b>${name}</b> ${n}</span>`).join("")}`;

/** On which dice a result is found, counted from the dice themselves. */
function onDice(test) {
  const count = (dice) => [dice.flat().filter(test).length, dice.flat().length];
  const all = [["Battle dice", S.cfg.battle_dice], ...S.cfg.hero_order.map((id) => [hero(id).name, hero(id).dice])];
  return chips("Faces that show it", all.map(([name, dice]) => [name, ...count(dice)]).filter(([, n]) => n).map(([name, n, of]) => [name, `${n} of ${of}`]));
}
/** A roll of the hero dice alone: whose success this face is. */
function success(face) {
  const who = S.cfg.hero_order.filter((id) => hero(id).success.includes(face)).map((id) => hero(id).name);
  return who.length ? ` When a card makes ${who.join(" or ")} roll the hero dice, this face is a success.` : "";
}
const result = (key, name, kind, text) => () => ({ icon: ICONS[key](), name, kind, text: text + success(Object.keys(FACES).find((f) => FACES[f] === key)), foot: onDice((f) => FACES[f].split(" ").includes(key)) });
const face = (f, name, text) => () => ({ icon: A.F5.glyph(f, "#f6dc92", 26), name, kind: "A face of the hero dice", text: text + success(f), foot: onDice((x) => x === f) });

/** How many leads make a proof, for each hero (your own first). */
function rates(c) {
  const own = game()?.players[mySeat()]?.hero;
  const ids = [...S.cfg.hero_order].sort((a, b) => (b === own) - (a === own) || hero(a).rates[c] - hero(b).rates[c]);
  return chips(`${NAMES[c]} leads for 1 proof`, ids.map((id) => [hero(id).name, hero(id).rates[c]]));
}
const lead = (cols) => {
  const icon = `<svg width="26" height="26" viewBox="-14 -14 28 28">${A.leadDisc(cols, 13)}</svg>`;
  if (cols.length > 1) return { icon, name: cols.length > 2 ? "Any lead" : "A lead of your choice", kind: "Clue", text: `One lead, ${either(cols)}: you choose the colour. Leads are turned into proof and pay for side and support quests.` };
  return { icon, name: `${NAMES[cols][0].toUpperCase()}${NAMES[cols].slice(1)} lead`, kind: `${DECK[cols]} clue`, text: `Turn several of one colour into a proof for your main quest, at any time in your turn. Many side quests and support quests are paid with leads as they are. You find them on the map when you travel, and on investigation cards.`, foot: rates(cols) };
};
const proof = (c) => () => ({ icon: ICONS[`${c}p`](), name: `${NAMES[c][0].toUpperCase()}${NAMES[c].slice(1)} proof`, kind: DECK[c], text: `Main quests ask for proof: bring what the card shows to its place, and it is spent there. You make it from ${NAMES[c]} leads in your turn. Proof cannot be traded.`, foot: rates(c) });

const enemy = (res, name, text) => () => ({ icon: ICONS[res](), name, kind: "The number beside it is what you need", text, foot: onDice((f) => FACES[f].split(" ").includes(res)) });

/** A place on the map: what a journey that ends there brings. */
function place(name) {
  const { lead: slots, heal, region } = S.cfg.locs[name];
  const what = slots.map((s) => (s.length === 1 ? `{${s}}` : `a lead of your choice (${either(s)})`)).join(" and ");
  const gives = what ? `When your travel action ends here you receive ${what}.` : "No leads are found here.";
  return { name, kind: `${region} region`, text: gives + (heal ? " Moving here also eases one wound: {w} is removed, {ws} becomes {w}." : "") };
}

/** A hero's own development deck. */
function deck(id) {
  const g = game();
  const n = g.players.find((p) => p.hero === id).decks;
  const pd = asked();
  const choosing = g.players[mySeat()]?.hero === id && pd?.why === "keep" && pd.cards.every((c) => card(c).kind === "dev");
  return { icon: HINTS.dev.icon, name: "Development deck", kind: `${n} card${n === 1 ? "" : "s"} left`, text: `What ${hero(id).name} can still draw: with the Develop action, or when a card says so.${choosing ? " The cards you are choosing from now are not counted." : ""} Cards that are not kept, and development cards that are lost, go to the bottom of this deck.` };
}

const TWICE = "Two actions a turn, never the same one twice.";
const DRAWS = { geralt: "Witcher Signs, Potions and gear", triss: "Spells and magical objects", dandelion: "Friends and skills", yarpen: "armor, weapons and items" };
const SPECIAL = {
  geralt: ["Brew", "Put {ch} on each of your Potions, up to 3 on one card. At the start of a battle a Potion spends {ch} to work. Without a Potion this brings nothing."],
  triss: ["Prepare", "Put {ch} on one of your Spells, up to 3 on one card (two at once with the Magic Tome). Casting a Spell always spends {ch}. Without a Spell this brings nothing."],
  dandelion: ["Sing", "Receive 2{gold}. With the Enchanting Voice card you may take {b} instead."],
  yarpen: ["Command", "Call on two different companions, one after the other. Yannic swaps a lead for another colour, Xavier brings 1{gold}, Regan drives {en} or {ff} from your region to the next one, Paulie puts {ch} on up to two of your cards."],
};
const ACTS = {
  travel: () => ["Travel", "Move along 1 or 2 routes and receive the leads shown where you stop. Ellander and Duén Canell ease a wound as well. Sea routes cost {gold}. If you take 2 routes, you then draw a foul fate card."],
  investigate: () => ["Investigate", "Choose the Combat, Magic or Diplomacy deck, draw its top card and do what it says. Most cards bring leads, {gold} or a task. One in four is a setback, which hurts."],
  develop: (id) => ["Develop", `Draw 2 cards from ${hero(id).name}'s own deck (${DRAWS[id]}). Keep one in play; the other goes under the deck.`],
  special: (id) => SPECIAL[id],
  rest: (id) => ["Rest", `Remove two {w} or one {ws} from your sheet, your choice: never one of each, and resting does not turn {ws} into {w}.${id === "yarpen" ? " Only one of them may lie on your armor." : ""} Rest itself can never be closed by a wound.`],
};
const action = (row, id) => {
  const [name, text] = ACTS[row](id);
  return { name, kind: row === "special" ? `${hero(id).name}'s own action` : "Action", text, foot: `<small>${TWICE}</small>` };
};

/** A monster token lying face down. */
const down = (tier, text) => () => ({ icon: A.B4.back(tier, 34), name: `A ${tier} monster`, kind: "Face down", text: `${text} Nobody knows which one it is until a hero fights it: then the token is turned over.` });

const ZZZ = { icon: '<span class="zz">zZz</span>', kind: "Loses the next action" };
const ASUSUAL = "Everything else goes on as usual: exchanging leads, quests, trades and cards. Becoming delayed once more meanwhile changes nothing.";
/** The sign of a delayed hero: which action it costs them, the one after this or the first of their next turn. */
function late(id) {
  const g = game();
  const seat = g.players.findIndex((p) => p.hero === id);
  const [who, their] = seat === mySeat() ? ["You are", "your"] : [`${hero(id).name} is`, "their"];
  const now = seat === g.turn.seat && g.turn.n < 2;
  const when = now ? `The next action of this turn is lost${seat === mySeat() ? ": press “Get up” in its place" : ""}.` : `The first action of ${their} next turn is lost: getting back up takes its place.`;
  return { ...ZZZ, name: `${who} delayed`, text: `${when} ${ASUSUAL}` };
}

const HINTS = {
  sw: result("sw", "Sword", "A face of the dice", "Swords defeat enemies. In a battle you need as many as the number beside the enemy's sword. With fewer, the line “Failed {sw}” happens to you."),
  sh: result("sh", "Shield", "A face of the dice", "Shields keep you safe. In a battle you need as many as the number beside the enemy's shield. With fewer, the line “Failed {sh}” happens, mostly wounds. In a battle you may also turn {dg} and {sw} together into {sh}."),
  sp: result("sp", "Ritual", "A face of the hero dice", "The eye is one of the faces of the dice. The three battle dice never show it, only some hero dice. You need it against the few enemies that have a ritual number, and Triss spends it on some of her Spells. A few cards produce it."),
  sign: result("sign", "Witcher sign", "A face of Geralt's dice", "The hand with the triangle is one of the faces of the dice, and only Geralt's hero dice have it. In a battle he spends it on his Witcher Sign cards, such as Quen or Igni, to get swords, shields or a ritual. No enemy asks for it."),
  dg: result("dg", "Dodge", "A face of the hero dice", "In a battle you may turn {dg} and {sw} together into {sh}. No enemy asks for a dodge by itself."),
  dsword: face("dsword", "Two swords", "This one face counts as {sw}{sw}."),
  dshield: face("dshield", "Two shields", "This one face counts as {sh}{sh}."),
  dodgeshield: face("dodgeshield", "Dodge and shield", "This one face counts as {dg} and {sh}. In a battle you may turn {dg} and {sw} together into another {sh}."),
  sworddshield: face("sworddshield", "Sword and two shields", "This one face counts as {sw} and {sh}{sh}."),
  dice: () => ({ name: "Hero dice", text: `Each hero has dice of their own; a row shows the six faces of one die. In a battle they are rolled together with the ${S.cfg.battle_dice.length} battle dice, which are the same for everybody. Some cards ask for a roll of the hero dice alone: it is a success when at least one die shows a face with a gold frame.` }),
  blank: () => ({ name: "Blank", kind: "A face of the battle dice", text: "Nothing. Some cards let you roll battle dice again. A die whose result was spent or doubled stays as it is.", foot: onDice((f) => f === "blank") }),
  "need.att": enemy("sw", "Swords needed", "Get at least this many {sw} to defeat it. With fewer, the line “Failed {sw}” happens to you."),
  "need.def": enemy("sh", "Shields needed", "Get at least this many {sh} to be safe from its attack. With fewer, the line “Failed {sh}” happens to you."),
  "need.sp": enemy("sp", "Rituals needed", "Get at least this many {sp}. With fewer, the line “Failed {sp}” happens to you. An enemy without a sword number is defeated with rituals."),
  gold: { name: "Gold", kind: "Money", text: "It pays for sea routes, for some quests, for extra effects of cards and for Dandelion's bribes. You may also give it in a trade." },
  vp: { name: "Victory points (VP)", text: "Whoever has the most when the game ends wins. Most come from quests: your main quest, its side quests, and support quests for other heroes." },
  w: { name: "Wound", text: "It closes the action it lies on until it is removed: by resting, in Ellander or Duén Canell, or with a card. With no free space for it you lose 2 VP instead." },
  ws: { name: "Severe wound", text: "It closes an action like {w} but is harder to remove. A rest removes only one, and Ellander and Duén Canell just turn it into {w}." },
  ff: { name: "Foul fate token", text: "On your sheet: before you next take the action beside it, you draw a foul fate card. In a region: it is an obstacle, and the hero who meets it draws the card. Few of these cards are harmless." },
  ch: { name: "Marker", kind: "A charge on a card", text: "A card that says “spend {ch}” works only while it has one. Most hold up to 3. New ones come from Brew (Geralt), Prepare (Triss), bribes (Dandelion) and Paulie Dahlberg (Yarpen). On a kept investigation card they count your progress." },
  en: { name: "Monster", kind: "Obstacle", text: "It waits in a region: bronze ones are the weakest, gold ones the strongest. At the end of your turn you meet one obstacle of your region, and a monster means a battle. Defeating any monster also completes a “defeat” side quest." },
  "back.bronze": down("bronze", "One of the weakest."),
  "back.silver": down("silver", "Stronger than bronze, weaker than gold."),
  "back.gold": down("gold", "One of the strongest, and worth the most."),
  ffc: { icon: ICONS.ff(), name: "Foul fate card", text: "You draw one when you meet a foul fate token, when you take an action with a token beside it, and when a travel action takes 2 routes. Most are bad news, a few do nothing." },
  ffd: { icon: ICONS.ff(), name: "Foul fate discards", text: "The foul fate cards drawn so far. Open the pile to read them again." },
  gfc: { icon: A.sv("crown", 26, "#f0c860"), name: "Good fortune card", text: "A helpful card. It stays hidden in your hand until you use it, at the moment its words name." },
  gfd: { icon: A.sv("crown", 26, "#f0c860"), name: "Good fortune discards", text: "The good fortune cards used so far. Open the pile to read them again." },
  dev: { icon: A.sv("book", 26, "#9fd2f5"), name: "Development card", text: "A card of the hero's own deck, gained with the Develop action. It stays in play and can be used again and again when its cost is paid." },
  war: { name: "War track", text: "It moves one step when a hero ends a turn in a region without obstacles, and through some cards. Each step brings an obstacle to the region of the hero whose turn it is: {ff}, or a bronze or silver {en}." },
  sea: () => ({ icon: ICONS.gold(), name: "Sea route", text: `Travelling by sea costs gold: ${S.cfg.routes.filter(([, , g]) => g).map(([a, b, g]) => `${g}{gold} between ${a} and ${b}`).join(", ")}.` }),
  heal: { icon: ICONS.w(), name: "Healing place", text: "Moving here eases one wound: {w} is removed, {ws} becomes {w}." },
  place: { icon: A.sv("flag", 26, "#7fe0a6"), name: "Place", text: "You have to be here, in your own turn, to complete this quest." },
  start: { icon: A.sv("flag", 26, "#9fb0c8"), name: "Starting place", text: "Where this hero stands when the game begins." },
  visit: { name: "Go there", kind: "Side quest", text: "This side quest costs nothing: be at the place it names in your turn and complete it." },
  hunt: { icon: ICONS.en(), name: "Defeat a monster", kind: "Side quest", text: "This side quest costs nothing: it is completed by itself when you defeat any monster." },
  side: { name: "Side quest", text: "The number below is what it brings you in VP. Side quests are optional: complete them before the main quest." },
  sup: { name: "Support quest", text: "Another hero at the same place can do this, in their own turn, by paying the cost shown. That hero gets 6 VP, the owner of the quest gets 3 VP." },
  main: { name: "Main quest", text: "The number is what it brings in VP. Complete it at its place, in your turn, with the proof or gold it asks for. Then you choose a new quest." },
  done: () => ({ name: "Completed main quests", text: `When a hero has ${game()?.goal ?? 3}, every other hero takes one more turn and the game ends.` }),
  tok: { name: "Action token", text: "This action was taken in this turn and cannot be taken again. The token comes off when the turn ends." },
  armor: { name: "Armor", text: "Two spaces where Yarpen can put a wound without closing an action. One rest clears only one of them." },
  delayed: () => ({ ...ZZZ, name: "Delayed", text: `A delayed hero loses the next action, in this turn or in the next one: getting back up takes its place. ${ASUSUAL}` }),
  "col.ff": { name: "Space for foul fate", text: "With {ff} here, you draw a foul fate card before you take this action." },
  "col.act": { name: "Space for the action", text: "Your action token lies here when you have taken the action in this turn. With {w} or {ws} here, the action is closed until the wound is removed." },
  "col.rest": { name: "Space for the action", text: "Your action token lies here when you have rested in this turn. A wound can never close Rest." },
}; // fmt: skip
for (const c of "rbp") HINTS[`${c}p`] = proof(c);

/** The words of a hint: {name, text, icon, kind, foot}. */
export function hintOf(key) {
  const [group, ...rest] = key.split(".");
  if (group === "act") return action(...rest);
  if (group === "deck") return deck(...rest);
  if (group === "delayed" && rest.length) return late(rest[0]);
  if (group === "at") return place(rest.join("."));
  const cols = key === "L" ? "rbp" : key;
  if (/^[rbp]{1,3}$/.test(cols) && !HINTS[key]) return lead(cols);
  const h = HINTS[key];
  const made = typeof h === "function" ? h() : h;
  return made && { icon: ICONS[key]?.(), ...made };
}

// ------------------------------------------------------------------ the box: one element, in the page only while it is shown
const REST = 140; // ms a mouse rests on an icon before its hint shows, and on something with a `title`
const READ = 650;
const HOLD = 450; // ms a finger holds
const SLOP = 12; // px a finger may miss an icon by
const TARGET = "[data-h],[data-t]";
const box = document.createElement("div");
box.id = "hint";
box.setAttribute("role", "tooltip");
let open = null; // {el, name (its data-h or data-t), x, y (a point of it that has to stay in sight)}
let timer = 0;
let closed = 0; // when the last one closed: the next one follows without a wait

const nameOf = (el) => el.dataset.h ?? el.dataset.t;
function write(el) {
  if (el.dataset.h == null) {
    box.className = "say";
    box.textContent = el.dataset.t;
    return true;
  }
  const h = hintOf(el.dataset.h);
  if (!h) return false;
  box.className = "";
  box.innerHTML = `<div class="hh">${h.icon ?? ""}<div><b>${h.name}</b>${h.kind ? `<small>${h.kind}</small>` : ""}</div></div><p>${fmt(h.text)}</p>${h.foot ? `<div class="hf">${h.foot}</div>` : ""}`;
  return true;
}

/** Beside the element, inside the window: above it, else below, else to its side. An (i) prefers the side: the other actions
 * stay in sight. */
function put(el) {
  const k = Number(document.getElementById("vp").style.getPropertyValue("--k")) || 1;
  box.style.fontSize = `${Math.max(13, Math.min(20, 13 * k))}px`; // a large screen draws the table larger
  box.style.left = box.style.top = "0px";
  document.body.append(box);
  const r = el.getBoundingClientRect();
  const [w, h, gap, edge] = [box.offsetWidth, box.offsetHeight, 9, 8];
  const within = (v, size, room) => Math.max(edge, Math.min(v, room - size - edge));
  const [mx, my] = [r.left + r.width / 2, r.top + r.height / 2];
  let left = within(mx - w / 2, w, innerWidth);
  let top = r.top - gap - h;
  if (top < edge) top = r.bottom + gap;
  const right = r.right + gap + w <= innerWidth - edge;
  if (top + h > innerHeight - edge || (right && el.matches(".info"))) {
    top = within(my - h / 2, h, innerHeight);
    left = within(right || r.left < innerWidth / 2 ? r.right + gap : r.left - gap - w, w, innerWidth);
  }
  box.style.left = `${Math.round(left)}px`;
  box.style.top = `${Math.round(top)}px`;
}

/** Nothing may cover or replace the element while its hint is open: watched only then. */
const watcher = new MutationObserver(() => {
  const { el, name, x, y } = open;
  if (!el.isConnected || nameOf(el) !== name || !el.contains(document.elementFromPoint(x, y))) hide();
});
function show(el, at) {
  hide();
  if (!el.isConnected || !write(el)) return;
  put(el);
  const r = el.getBoundingClientRect();
  open = { el, name: nameOf(el), x: at?.x ?? r.left + r.width / 2, y: at?.y ?? r.top + r.height / 2 };
  if (el.matches(".info")) el.setAttribute("aria-describedby", "hint");
  watcher.observe(document.body, { subtree: true, childList: true, attributes: true });
}
function hide() {
  clearTimeout(timer);
  if (!open) return;
  watcher.disconnect();
  open.el.removeAttribute("aria-describedby");
  open = null;
  closed = performance.now();
  box.remove();
}

// ------------------------------------------------------------------ the mouse and the keyboard
let mouse = null; // where it is
let over = null; // what it rests on: read once, until it goes elsewhere
document.addEventListener(
  "pointerover",
  (e) => {
    if (e.pointerType !== "mouse") return;
    // the browser would draw a `title` in its own box, over ours: it becomes one of ours (the next render writes it anew)
    for (let el = e.target.closest?.("[title]"); el; el = el.closest("[title]")) {
      if (el.title) el.dataset.t = el.title;
      el.removeAttribute("title");
    }
    if (e.target.closest?.(TARGET) !== over) {
      over = null;
      hide();
    }
  },
  { passive: true },
);
// only a mouse that moves asks for a hint: not one that lies still while something opens or closes under it
document.addEventListener(
  "pointermove",
  (e) => {
    if (e.pointerType !== "mouse") return;
    mouse = { x: e.clientX, y: e.clientY };
    const el = e.target.closest?.(TARGET);
    if (!el || el === over || e.buttons) return;
    over = el;
    hide();
    timer = setTimeout(() => show(el, mouse), el.dataset.h == null ? READ : performance.now() - closed < 250 ? 0 : REST);
  },
  { passive: true },
);
document.addEventListener("pointerout", (e) => e.pointerType === "mouse" && !e.relatedTarget && hide(), { passive: true });
// a frame later: reaching it may scroll it into view first
document.addEventListener("focusin", (e) => e.target.matches?.(".info:focus-visible") && requestAnimationFrame(() => document.activeElement === e.target && show(e.target)));
document.addEventListener("focusout", (e) => e.target === open?.el && hide());
document.addEventListener("keydown", (e) => e.key === "Escape" && hide(), true);
document.addEventListener("scroll", (e) => (!open || e.target.contains(open.el)) && hide(), { capture: true, passive: true });
addEventListener("resize", hide);
addEventListener("blur", hide);

// ------------------------------------------------------------------ a finger
// A tap on an icon reads it where the tap would otherwise do nothing, close the card or choose it: a card is never chosen by
// touching one of its icons. On buttons, dice and things that open, a tap does what it always does, and holding reads.
// The tap that puts an open hint away does nothing else.
let finger = "mouse"; // what pressed last
let from = null; // where the finger went down
let swallow = false; // the click of this press is used up
const control = (el) => el.closest("[data-a]")?.dataset.a || "";
const onCard = (el) => !!el.closest(".pickc");
const tapReads = (el) => el.matches(".info") || onCard(el) || ["", "zoomx"].includes(control(el));
/** The icon under a finger, or on a card, a sheet or the map the nearest one it just missed. */
function under(e) {
  const el = e.target.closest?.("[data-h]");
  if (el) return el;
  const c = control(e.target);
  const near = !c || c === "zoomx" || onCard(e.target) ? e.target.closest?.(".k3, .m3, .mapstack") : null;
  let best = null;
  let least = SLOP;
  for (const x of near?.querySelectorAll("[data-h]") ?? []) {
    const r = x.getBoundingClientRect();
    const d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom));
    if (d < least) [best, least] = [x, d];
  }
  return best;
}
document.addEventListener(
  "pointerdown",
  (e) => {
    finger = e.pointerType;
    swallow = false;
    if (finger === "mouse") return;
    const was = open?.el;
    hide();
    const el = under(e);
    from = { x: e.clientX, y: e.clientY, was };
    if (el && el !== was) timer = setTimeout(() => (show(el), (swallow = true)), HOLD);
  },
  { capture: true, passive: true },
);
const moved = (e) => from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10;
document.addEventListener("pointermove", (e) => e.pointerType !== "mouse" && moved(e) && clearTimeout(timer), { passive: true });
document.addEventListener("pointercancel", () => clearTimeout(timer), { passive: true });
document.addEventListener("contextmenu", (e) => finger !== "mouse" && under(e) && e.preventDefault());
document.addEventListener(
  "click",
  (e) => {
    const done = () => (e.stopPropagation(), e.preventDefault());
    if (e.target.closest?.(".info") && (finger === "mouse" || !e.isTrusted)) return done(), show(e.target.closest(".info"));
    if (finger === "mouse" || !e.isTrusted) return;
    if (!swallow) clearTimeout(timer);
    if (swallow) return done();
    const el = under(e);
    const was = from?.was;
    if (el && el !== was && tapReads(el)) return done(), show(el);
    if (was || el?.matches(".info")) done();
  },
  true,
);
