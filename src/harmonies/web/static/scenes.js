// The pictures on the cards: for every animal a little landscape that says where it lives, drawn as SVG markup in a
// 100 x 170 box (the bottom third is left quiet because the habitat pattern is printed over it). One file per card in
// `art/` (NN_key.js), the shared scenery pieces in `art/kit.js`.

import * as K from "./art/kit.js";
import { ART } from "./art/index.js";
export { skyDefs } from "./art/kit.js";

// The art of a card as SVG markup (100 x 170).
export function cardArt(id) {
  const own = ART[id];
  return own ? own(K) : K.sky("day");
}
