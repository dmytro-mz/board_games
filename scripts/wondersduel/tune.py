"""Tune the Vizier's evaluation weights by self-play: coordinate ascent, each candidate plays the current best (one-ply
bots, both seats), and is kept when it wins clearly more than half the games.

uv run python scripts/wondersduel/tune.py [--games 250] [--minutes 20] [--accept 0.55] [--out tmp/wd_weights.json]

Prints the accepted weights as they change; paste the final dict into `WEIGHTS` in bots/vizier.py.
"""

from __future__ import annotations

import argparse
import json
import random
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from wondersduel.bots.vizier import WEIGHTS, Searcher
from wondersduel.runner import play_game


def _game(args: tuple[dict, dict, int]) -> int | None:
    first, second, seed = args
    g = play_game(
        [Searcher(seed * 2, worlds=1, top=0, weights=first), Searcher(seed * 2 + 1, worlds=1, top=0, weights=second)],
        seed=seed,
    )
    return g.winner


def duel(ex: ProcessPoolExecutor, cand: dict, best: dict, games: int, base: int) -> float:
    jobs = [(cand, best, base + s) for s in range(games)] + [(best, cand, base + s) for s in range(games)]
    res = list(ex.map(_game, jobs, chunksize=8))
    score = 0.0
    for i, w in enumerate(res):
        mine = 0 if i < games else 1
        score += 0.5 if w is None else float(w == mine)
    return score / (2 * games)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--games", type=int, default=250)
    ap.add_argument("--minutes", type=float, default=20)
    ap.add_argument("--accept", type=float, default=0.55)
    ap.add_argument("--workers", type=int, default=8)
    ap.add_argument("--out", default="tmp/wd_weights.json")
    args = ap.parse_args()
    rng = random.Random(1)
    best = dict(WEIGHTS)
    deadline = time.time() + args.minutes * 60
    base = 10_000
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(args.workers) as ex:
        while time.time() < deadline:
            keys = list(best)
            rng.shuffle(keys)
            for k in keys:
                if time.time() > deadline:
                    break
                for factor in (1.5, 0.6):
                    cand = dict(best)
                    cand[k] = best[k] * factor if best[k] else (0.5 if factor > 1 else 0.0)
                    if cand[k] == best[k]:
                        continue
                    base += 1000
                    rate = duel(ex, cand, best, args.games, base)
                    print(f"{k:>12} {best[k]:7.3f} -> {cand[k]:7.3f}: {rate:.3f}", flush=True)
                    if rate >= args.accept:
                        best = cand
                        Path(args.out).write_text(json.dumps(best, indent=1))
                        print("   accepted", flush=True)
                        break
    print(json.dumps(best, indent=1))


if __name__ == "__main__":
    main()
