"""Bot strength: `uv run python scripts/witcher/duel.py -n 40 -a wolf,random` plays n games per seating. Results are
counted per entry of -a, so a bot can play against itself; the heroes stay with the entry in both seatings."""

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
    n = len(kinds)
    wins, quests, vps = [0.0] * n, [0] * n, [0] * n  # per entry of -a (two entries may be the same bot)
    rounds: list[int] = []
    unfinished = 0
    t0 = time.time()
    for k in range(args.n):
        seed = args.seed + k
        heroes = random.Random(seed).sample(list(HERO_ORDER), n)
        for order in (list(range(n)), list(range(n))[::-1]):  # seat -> entry
            g = play([kinds[e] for e in order], [heroes[e] for e in order], seed)
            rounds.append(g.round)
            unfinished += not g.over
            top = max(p["vp"] for p in g.P)
            winners = [i for i, p in enumerate(g.P) if p["vp"] == top]
            for i, p in enumerate(g.P):
                wins[order[i]] += (i in winners) / len(winners) if g.over else 0
                quests[order[i]] += len(p["done"])
                vps[order[i]] += p["vp"]
    games = len(rounds)
    print(f"{games} games in {time.time() - t0:.0f}s, {unfinished} unfinished")
    print(f"rounds: mean {sum(rounds) / games:.1f}, median {sorted(rounds)[games // 2]}, longest {max(rounds)}")
    for e, k in enumerate(kinds):
        print(f"{e + 1}. {k}: wins {wins[e]:.1f} ({wins[e] / games:.0%})", end=", ")
        print(f"{quests[e] / games:.2f} quests and {vps[e] / games:.1f} VP per game")


if __name__ == "__main__":
    main()
