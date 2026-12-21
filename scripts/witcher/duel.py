"""Bot strength: `uv run python scripts/witcher/duel.py -n 40 -a wolf,random` plays n games per seating."""

from __future__ import annotations

import argparse
import random
import time

from witcher.bots import make_bot
from witcher.game.data import HERO_ORDER
from witcher.game.engine import Game


def play(agents: list[str], heroes: list[str], seed: int, view_each: bool = True) -> Game:
    g = Game(heroes, seed=seed)
    bots = [make_bot(a, seed * 31 + i) for i, a in enumerate(agents)]
    g.start()
    steps = 0
    while not g.over and steps < 60000:
        seat = g.pending["who"]
        v = g.view(seat, random.Random(seed * 1000 + steps))
        a = bots[seat].act(v, seat)
        g.step(seat, a)
        steps += 1
    return g


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("-n", type=int, default=20)
    ap.add_argument("-a", default="wolf,random")
    ap.add_argument("--seed", type=int, default=0)
    args = ap.parse_args()
    kinds = args.a.split(",")
    wins = {k: 0.0 for k in kinds}
    quests = {k: 0 for k in kinds}
    games = 0
    t0 = time.time()
    for k in range(args.n):
        seed = args.seed + k
        r = random.Random(seed)
        heroes = r.sample(list(HERO_ORDER), len(kinds))
        for order in (kinds, kinds[::-1]):
            g = play(order, heroes if order is kinds else heroes[::-1], seed)
            games += 1
            if g.over:
                top = max(p["vp"] for p in g.P)
                winners = [i for i, p in enumerate(g.P) if p["vp"] == top]
                for i in winners:
                    wins[order[i]] += 1 / len(winners)
            for i, p in enumerate(g.P):
                quests[order[i]] += len(p["done"])
    print(f"{games} games in {time.time() - t0:.0f}s")
    for k in kinds:
        print(f"{k}: wins {wins[k]:.1f} ({wins[k] / games:.0%}), quests per game {quests[k] / games:.2f}")


if __name__ == "__main__":
    main()
