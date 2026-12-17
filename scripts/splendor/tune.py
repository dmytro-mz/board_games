"""Tune the Merchant's weights (`splendor.bots.features.WEIGHTS`) by self-play with an evolution strategy.

uv run python scripts/splendor/tune.py [--gens 14] [--games 96] [--seed 7] [--start "[...]"]

Each candidate plays seat-rotated games against the greedy yardsticks (2–4 players) and, every third generation onwards,
against the best weights so far; its fitness is its win share against chance (1.0 = par). The best eighth of every
generation sets the mean and spread of the next one. Prints the mean weights after each generation: paste the last
into `WEIGHTS`. (14 generations of 32 candidates × 96 games take about 10 minutes on 8 cores.)
"""

from __future__ import annotations

import argparse
import json
import random
import statistics
from concurrent.futures import ProcessPoolExecutor

from splendor.bots.baseline import GreedyBot
from splendor.bots.features import WEIGHTS, N
from splendor.bots.merchant import Merchant
from splendor.bots.sim import Params
from splendor.game.engine import Game

EARLY = Params(
    bonus=0.55, fade=0.2, noble=0.3, spend=0.1, gamma=0.8, buy_floor=0.0, floor_until=99
)  # the first greedy policy
TUNED = Params()
MIX = [("B",), ("A", "B"), ("B", "B"), ("A", "B", "B"), ("B", "B", "B"), ("B", "B", "B")]  # the rivals' kinds


def play(w: tuple[float, ...], kinds: tuple[str, ...], seed: int, champion: tuple[float, ...] | None) -> float:
    n = 1 + len(kinds)
    shift = seed % n
    order = ["me", *kinds]
    order = [order[(i - shift) % n] for i in range(n)]

    def make(kind: str, i: int):
        if kind == "me":
            return Merchant(seed * 7 + i, w)
        if kind == "M":
            return Merchant(seed * 7 + i, champion or WEIGHTS)
        return GreedyBot(seed * 7 + i, EARLY if kind == "A" else TUNED)

    bots = [make(k, i) for i, k in enumerate(order)]
    g = Game(n, seed)
    while g.phase != "over" and g.turn < 300:
        s = g.current
        g.step(s, bots[s].choose(g.view(s), s))
    if g.result is None:
        return 0.0
    wins = g.result["winners"]
    return n / len(wins) if order.index("me") in wins else 0.0


def fitness(args: tuple[list[float], int, list[float] | None]) -> float:
    w, games, champion = args
    total = 0.0
    for k in range(games):
        kinds = MIX[k % len(MIX)]
        if champion is not None and k % 4 == 3:
            kinds = ("M", *kinds[1:])
        total += play(tuple(w), kinds, 5000 + k, tuple(champion) if champion else None)
    return total / games


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--gens", type=int, default=14)
    ap.add_argument("--games", type=int, default=96)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--start", default="", help="a JSON list of 16 weights to start from (default: the current ones)")
    args = ap.parse_args()
    rng = random.Random(args.seed)
    mu = json.loads(args.start) if args.start else list(WEIGHTS)
    sd = [0.35 * abs(x) + 0.1 for x in mu]
    champion = None
    with ProcessPoolExecutor(8) as ex:
        for gen in range(args.gens):
            pop = [[rng.gauss(mu[i], sd[i]) for i in range(N)] for _ in range(32)]
            pop[0] = list(mu)
            res = list(ex.map(fitness, [(w, args.games, champion) for w in pop]))
            best = sorted(range(len(pop)), key=lambda i: -res[i])[:8]
            mu = [statistics.mean(pop[j][i] for j in best) for i in range(N)]
            sd = [max(0.03, statistics.pstdev([pop[j][i] for j in best]) * 1.1) for i in range(N)]
            if gen % 3 == 2:
                champion = list(mu)
            print(
                gen,
                round(res[best[0]], 2),
                round(statistics.mean(res[i] for i in best), 2),
                json.dumps([round(x, 3) for x in mu]),
                flush=True,
            )


if __name__ == "__main__":
    main()
