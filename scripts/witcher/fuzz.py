"""Play random games and check the invariants after every step: `uv run python scripts/witcher/fuzz.py -n 50`."""

from __future__ import annotations

import argparse
import random
import sys
import traceback

from witcher.game.engine import Game


def pick(g: Game, rng: random.Random, seat: int, acts: list[dict]) -> dict:
    kind = g.pending["kind"]
    if kind == "turn":
        acts = [a for a in acts if a["t"] != "trade"]
        ops = [a for a in acts if a["t"] not in ("act", "end", "stand", "trade", "use")]
        if ops and rng.random() < 0.7:
            return rng.choice(ops)
        ends = [a for a in acts if a["t"] == "end"]
        if ends and rng.random() < 0.8:
            return ends[0]
        rest = [a for a in acts if a["t"] in ("act", "stand", "use")]
        return rng.choice(rest or acts)
    if kind == "move":
        return rng.choice([a for a in acts if a["t"] == "go"] or acts)
    return rng.choice(acts)


def play(
    seed: int, heroes: list[str], epic: bool = False, max_steps: int = 40000, check: bool = True
) -> tuple[Game, int]:
    rng = random.Random(seed)
    g = Game(heroes, seed=seed, epic=epic)
    g.start()
    steps = 0
    while not g.over and steps < max_steps:
        seat = g.pending["who"]
        acts = g.legal_actions(seat)
        assert acts, f"no legal actions for {g.pending}"
        a = pick(g, rng, seat, acts)
        try:
            g.step(seat, a)
        except Exception:
            print("seed", seed, "action", a, "pending", g.pending)
            raise
        if check:
            g.check()
        steps += 1
    return g, steps


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("-n", type=int, default=20)
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--players", type=int, default=0)
    ap.add_argument("--epic", action="store_true")
    args = ap.parse_args()
    from witcher.game.data import HERO_ORDER

    done = 0
    for k in range(args.n):
        seed = args.seed + k
        r = random.Random(seed)
        n = args.players or r.choice([2, 3, 4])
        heroes = r.sample(list(HERO_ORDER), n)
        try:
            g, steps = play(seed, heroes, args.epic)
        except Exception:
            traceback.print_exc()
            sys.exit(1)
        done += g.over
        print(
            f"seed {seed} {heroes} steps {steps} over {g.over} round {g.round} vp {[p['vp'] for p in g.P]} quests {[len(p['done']) for p in g.P]}"
        )
    print(f"{done}/{args.n} finished")


if __name__ == "__main__":
    main()
