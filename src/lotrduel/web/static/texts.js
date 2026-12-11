// What a Chapter card or a Landmark tile does, in words (shown next to the big card when you click one).

import { RACE_NAMES, SKILL_NAMES } from "./icons.js";
import { LANDMARK_TEXT } from "./rules.js";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// A list of sentences: the effect, then the chaining symbol it gives.
export function cardLines(c, cfg) {
  const out = [];
  const region = (r) => cfg.region_names[r];
  switch (c.color) {
    case "red":
      out.push(`Place ${plural(c.units, "Unit")} in ${region(c.regions[0])} or in ${region(c.regions[1])}.`);
      break;
    case "grey":
      for (const alts of c.gives) out.push(alts.length > 1 ? `Skill: ${alts.map((k) => SKILL_NAMES[k]).join(" or ")} (one of them each turn).` : `Skill: ${SKILL_NAMES[alts[0]]}.`);
      break;
    case "green":
      out.push(`Race: ${RACE_NAMES[c.race]}. Two symbols of one Race, or three different Races (once per game), let you reveal Alliance tokens and keep one.`);
      break;
    case "blue":
      out.push(`Move your character ${plural(c.rings, "space")} on the Quest of the Ring.`);
      break;
    case "yellow":
      out.push(`Take ${plural(c.coin_gain, "Coin")}.`);
      break;
    case "purple":
      out.push(c.effects.map((e) => (e === "move" ? "Complete 1 movement" : e === "coin" ? "your opponent loses 1 Coin" : "remove 1 enemy Unit")).join(", then ") + ".");
      break;
  }
  return out;
}

export function costLine(c) {
  const parts = [];
  if (c.coins) parts.push(plural(c.coins, "Coin"));
  if (c.skills?.length) parts.push(c.skills.map((k) => SKILL_NAMES[k]).join(", "));
  return parts.length ? parts.join(" + ") : "Free";
}

export const tileText = (t) => LANDMARK_TEXT[t.id];
