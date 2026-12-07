// The pictures of the cards, one file each (art/<id>_<key>.js). A file exports `art(K)`: it gets the kit (`art/kit.js`)
// and returns the SVG markup of the whole card face, 100 x 170 units. A card without a finished picture falls back to
// the old drawing in scenes.js.

import { art as a0 } from "./00_alligator.js";
import { art as a1 } from "./01_manta.js";
import { art as a2 } from "./02_fish.js";
import { art as a3 } from "./03_otter.js";
import { art as a4 } from "./04_frog.js";
import { art as a5 } from "./05_duck.js";
import { art as a6 } from "./06_flamingo.js";
import { art as a7 } from "./07_gecko.js";
import { art as a8 } from "./08_shrew.js";
import { art as a9 } from "./09_peacock.js";
import { art as a10 } from "./10_squirrel.js";
import { art as a11 } from "./11_hedgehog.js";
import { art as a12 } from "./12_bumblebee.js";
import { art as a13 } from "./13_brownbear.js";
import { art as a14 } from "./14_rabbit.js";
import { art as a15 } from "./15_parrot.js";
import { art as a16 } from "./16_warthog.js";
import { art as a17 } from "./17_koala.js";
import { art as a18 } from "./18_wolf.js";
import { art as a19 } from "./19_kingfisher.js";
import { art as a20 } from "./20_penguin.js";
import { art as a21 } from "./21_bat.js";
import { art as a22 } from "./22_fennec.js";
import { art as a23 } from "./23_monkey.js";
import { art as a24 } from "./24_falcon.js";
import { art as a25 } from "./25_meerkat.js";
import { art as a26 } from "./26_raven.js";
import { art as a27 } from "./27_alpaca.js";
import { art as a28 } from "./28_arcticfox.js";
import { art as a29 } from "./29_raccoon.js";
import { art as a30 } from "./30_ladybug.js";
import { art as a31 } from "./31_panther.js";
import { art as a32 } from "./32_lion.js";
import { art as a33 } from "./33_butterfly.js";
import { art as a34 } from "./34_deer.js";
import { art as a35 } from "./35_owl.js";
import { art as a36 } from "./36_cat.js";
import { art as a37 } from "./37_stork.js";
import { art as a38 } from "./38_ram.js";
import { art as a39 } from "./39_marmot.js";
import { art as a40 } from "./40_dragonfly.js";
import { art as a41 } from "./41_turtle.js";

export const ART = {
  0: a0,
  1: a1,
  2: a2,
  3: a3,
  4: a4,
  5: a5,
  6: a6,
  7: a7,
  8: a8,
  9: a9,
  10: a10,
  11: a11,
  12: a12,
  13: a13,
  14: a14,
  15: a15,
  16: a16,
  17: a17,
  18: a18,
  19: a19,
  20: a20,
  21: a21,
  22: a22,
  23: a23,
  24: a24,
  25: a25,
  26: a26,
  27: a27,
  28: a28,
  29: a29,
  30: a30,
  31: a31,
  32: a32,
  33: a33,
  34: a34,
  35: a35,
  36: a36,
  37: a37,
  38: a38,
  39: a39,
  40: a40,
  41: a41,
};
