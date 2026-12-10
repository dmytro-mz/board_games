// Icons: skills, races, chaining symbols, region banners, pieces. All original SVG, drawn on a 32 x 32 grid and kept as
// <symbol>s in one hidden <svg> (installArt in art.js), so a card or a pawn is only a <use>. One module per family in icons/.
import { GRADS } from "./icons/shared.js";
import { SKILL, DEFS as SKILL_DEFS } from "./icons/skills.js";
import { RACE, DEFS as RACE_DEFS } from "./icons/races.js";
import { CHAIN, DEFS as CHAIN_DEFS, tab } from "./icons/chains.js";
import { REGION, DEFS as REGION_DEFS } from "./icons/regions.js";
import { MISC, STAND, DEFS as MISC_DEFS } from "./icons/misc.js";

export function symbols() {
  const out = [`<defs>${CHAIN_DEFS}${GRADS}${SKILL_DEFS}${RACE_DEFS}${REGION_DEFS}${MISC_DEFS}</defs>`];
  const add = (id, body, view = "0 0 32 32") => out.push(`<symbol id="i-${id}" viewBox="${view}">${body}</symbol>`);
  for (const [k, v] of Object.entries(SKILL)) add(k, v);
  for (const [k, v] of Object.entries(RACE)) add(k, v);
  for (const [k, v] of Object.entries(CHAIN)) add(`ch-${k}`, v);
  for (const [k, v] of Object.entries(CHAIN)) add(`tab-${k}`, tab(v), "0 0 32 44");
  add("stand", STAND, "0 0 32 40");
  for (const [k, v] of Object.entries(REGION)) add(`r-${k}`, v);
  for (const [k, v] of Object.entries(MISC)) add(k, v);
  return out.join("");
}

export const SKILL_COLORS = { ruse: "#222a55", strength: "#2d79b8", courage: "#d8512e", knowledge: "#2f8a4d", leadership: "#7c3b93" };
export const RACE_NAMES = { elves: "Elves", ents: "Ents", hobbits: "Hobbits", humans: "Humans", dwarves: "Dwarves", wizards: "Wizards", eagle: "Eagle" };
export const SKILL_NAMES = { ruse: "Ruse", strength: "Strength", courage: "Courage", knowledge: "Knowledge", leadership: "Leadership" };
export const RING_GOLD = "#f6d663";
