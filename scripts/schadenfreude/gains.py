"""Measure what a seat gains in a round when everybody plays the quick policy: the quantiles that `sim.GAIN_QUANTILES`
(the Schemer's model of the rounds still to come) is made of.

uv run python scripts/schadenfreude/gains.py [--games 600]
"""

from __future__ import annotations

import argparse
import statistics

from schadenfreude.bots import make_bot
from schadenfreude.runner import play_game


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--games", type=int, default=600)
    args = ap.parse_args()
    gains: list[int] = []
    for seed in range(args.games):
        n = 3 + seed % 3
        game = play_game([make_bot("thumb", seed * 9 + i) for i in range(n)], seed)
        gains += [r["gain"] for h in game.history for r in h["rows"]]
    gains.sort()
    quantiles = [gains[round(i * (len(gains) - 1) / 20)] for i in range(21)]
    print(f"{len(gains)} seat-rounds, mean {statistics.mean(gains):.1f}")
    print("GAIN_QUANTILES =", tuple(quantiles))


if __name__ == "__main__":
    main()
