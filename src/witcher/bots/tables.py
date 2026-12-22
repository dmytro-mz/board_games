"""What games of the Wolf against itself say about the development cards, where its rules of thumb miss it: 700 games of
four players in which the card to keep was picked at random, and the VP that followed. The values are drawn towards zero
because of the luck in them."""

from __future__ import annotations

# fmt: off
# how many VP more than usual a hero makes who got that development card early
GOOD_CARD = {
    "XPGC_1": 4.5, "XPGC_6": 2.0, "XPGC_5": 1.6, "XPGC_3": 1.2, "XPGC_2": 1.0, "XPGC_15": 0.9, "XPGC_11": 0.5,
    "XPGC_7": 0.4, "XPGC_10": 0.3, "XPGC_4": -0.3, "XPGC_12": -0.6, "XPGC_13": -0.6,
    "XPTC_10": 2.6, "XPTC_13": 1.7, "XPTC_8": 0.9, "XPTC_15": 0.8, "XPTC_3": 0.7, "XPTC_14": 0.5, "XPTC_7": 0.4,
    "XPTC_11": -0.2, "XPTC_4": -0.2, "XPTC_6": -0.6, "XPTC_12": -1.1, "XPTC_9": -1.6, "XPTC_1": -1.6,
    "XPDC_12": 2.2, "XPDC_13": 1.7, "XPDC_11": 1.3, "XPDC_15": 1.1, "XPDC_2": 1.0, "XPDC_5": 0.9, "XPDC_7": 0.4,
    "XPDC_10": 0.4, "XPDC_1": 0.2, "XPDC_4": -0.7, "XPDC_6": -0.8, "XPDC_9": -0.8, "XPDC_3": -1.2,
    "XPYC_15": 2.7, "XPYC_13": 1.5, "XPYC_1": 1.0, "XPYC_5": 0.6, "XPYC_7": 0.5, "XPYC_6": 0.3, "XPYC_4": 0.2,
    "XPYC_10": -0.3, "XPYC_12": -0.7, "XPYC_9": -1.0, "XPYC_3": -1.0,
}
# fmt: on
