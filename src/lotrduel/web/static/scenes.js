// The pictures on the cards and tiles: painted scenes drawn as SVG (original art; nothing is copied from the published
// game). `sceneSymbols()` returns one <symbol id="a-<id>"> per card and tile plus the shared gradients and filters.
// The paintings live in ./scenes/: red.js, green.js, blue.js, grey.js, coin.js (yellow + purple) and tiles.js, drawn on
// the kit in kit.js. Anything not painted there yet falls back to the older flat scene in legacy.js.

import { SCENES as OLD, TILE_SCENES as OLD_TILES, GRADIENTS } from "./scenes/legacy.js";
import { KIT_DEFS, H } from "./scenes/kit.js";
import { SCENES as RED } from "./scenes/red.js";
import { SCENES as GREEN } from "./scenes/green.js";
import { SCENES as BLUE } from "./scenes/blue.js";
import { SCENES as GREY } from "./scenes/grey.js";
import { SCENES as COIN } from "./scenes/coin.js";
import { TILES } from "./scenes/tiles.js";

const NEW = { ...RED, ...GREEN, ...BLUE, ...GREY, ...COIN };

// Symbols are built the first time a card or tile is drawn (see art.js), not all 76 at load: the paintings are big.
const symbolOf = (id, vb, fn) => `<symbol id="a-${id}" viewBox="${vb}" preserveAspectRatio="xMidYMid slice">${fn()}</symbol>`;

export function sceneDefs() {
  return `<defs>${GRADIENTS}${KIT_DEFS}</defs>`;
}

// The <symbol> markup for "a-<id>" (card id, or "tile-<id>"), or "" when there is no painting.
export function sceneSymbol(id) {
  if (id.startsWith("tile-")) {
    const t = id.slice(5);
    if (TILES[t]) return symbolOf(id, "0 0 100 74", TILES[t]);
    return OLD_TILES[t] ? symbolOf(id, "0 0 100 100", OLD_TILES[t]) : "";
  }
  if (NEW[id]) return symbolOf(id, `0 0 100 ${H}`, NEW[id]);
  return OLD[id] ? symbolOf(id, "0 0 100 100", OLD[id]) : "";
}

export const SCENE_IDS = [...new Set([...Object.keys(OLD), ...Object.keys(NEW)])];
