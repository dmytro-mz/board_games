"""Find our fixed beginner island once: numbers for the fixed terrain, then every colour's first two towns and roads.

uv run python scripts/shores/beginner.py [--tries 4000]

Numbers: red 6/8 never touch, no equal numbers touch, and every resource gets pips in proportion to its hexes.
Towns: a snake-order draft by the strongest bot, repeated with small jitter; the draft whose four colours end up with
the most even pips (and every colour touching at least four resources) wins. Prints the data to paste into
`shores/game/board.py` (BEGINNER).
"""

from __future__ import annotations

import argparse
import random
import statistics

from shores.bots.heuristic import HeuristicBot, Style
from shores.game.board import BEGINNER, HEX_NEIGHBORS, N_HEXES, NUMBERS, TERRAIN_COUNTS, Layout, pips, red_numbers_touch
from shores.game.engine import Game, Phase


def number_score(terrain: tuple[str, ...], number: list[int]) -> float:
    by: dict[str, int] = {}
    for h in range(N_HEXES):
        by[terrain[h]] = by.get(terrain[h], 0) + pips(number[h])
    total = sum(by.values())
    hexes = sum(TERRAIN_COUNTS.values()) - 1
    return sum((by[t] / total - TERRAIN_COUNTS[t] / hexes) ** 2 for t in by if t != "desert")


def numbers(rng: random.Random, tries: int) -> list[int]:
    terrain = BEGINNER.terrain
    best, best_n = 1e9, None
    for _ in range(tries):
        nums = list(NUMBERS)
        rng.shuffle(nums)
        it = iter(nums)
        number = [0 if t == "desert" else next(it) for t in terrain]
        if red_numbers_touch(terrain, number):
            continue
        if any(number[h] and number[h] == number[n] for h in range(N_HEXES) for n in HEX_NEIGHBORS[h]):
            continue
        score = number_score(terrain, number)
        if score < best:
            best, best_n = score, number
    assert best_n is not None
    return best_n


def draft(layout: Layout, seed: int) -> tuple[float, list]:
    game = Game(4, "variable", seed=0)
    game.layout = layout
    game.harbor_of = layout.vertex_harbor()
    game.robber = layout.desert
    bot = HeuristicBot(seed, Style(noise=0.08))
    picks: list[list[tuple[int, int]]] = [[] for _ in range(4)]
    while game.phase in (Phase.SETUP_SETTLEMENT, Phase.SETUP_ROAD):
        seat = game.current
        action = bot.act(game.view(seat))
        if action["type"] == "settlement":
            town = action["vertex"]
        else:
            picks[seat].append((town, action["edge"]))
        game.step(seat, action)
    prod = [game.production(s) for s in range(4)]
    totals = [sum(p) for p in prod]
    kinds = [sum(1 for x in p if x) for p in prod]
    lopsided = sum(max(p) for p in prod) / 4  # a colour living off one resource
    score = statistics.pstdev(totals) + 3 * sum(max(0, 4 - k) for k in kinds) + 0.5 * lopsided
    return score, picks


def win_spread(layout: Layout, picks: list, games: int) -> float:
    """How uneven the strongest bots' win shares are from these starts (3 and 4 players)."""
    from shores.bots import make_bot
    from shores.runner import play_game

    spread = 0.0
    for n in (3, 4):
        start = tuple(tuple(p) for p in picks)
        lay = Layout("beginner", layout.terrain, layout.number, layout.harbors, start)  # type: ignore[arg-type]
        wins = [0] * n
        for g in range(games):
            import shores.game.engine as engine

            old = engine.layout_for
            engine.layout_for = lambda choice, rng, lay=lay: lay  # type: ignore[assignment]
            try:
                game = play_game([make_bot("governor", g * 7 + i) for i in range(n)], "beginner", g)
            finally:
                engine.layout_for = old
            assert game.result is not None
            wins[game.result.winner] += 1
        spread += max(abs(w / games - 1 / n) for w in wins)
    return spread


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--tries", type=int, default=4000)
    ap.add_argument("--seed", type=int, default=11)
    ap.add_argument("--shortlist", type=int, default=40)
    ap.add_argument("--games", type=int, default=120)
    args = ap.parse_args()
    rng = random.Random(args.seed)
    number = numbers(rng, args.tries)
    layout = Layout("beginner", BEGINNER.terrain, tuple(number), BEGINNER.harbors)
    drafts = sorted((draft(layout, s) for s in range(400)), key=lambda x: x[0])
    seen, shortlist = set(), []
    for score, picks in drafts:
        key = tuple(tuple(p) for p in picks)
        if key not in seen:
            seen.add(key)
            shortlist.append((score, picks))
    shortlist = shortlist[: args.shortlist]
    best = min(shortlist, key=lambda x: win_spread(layout, x[1], args.games) + 0.02 * x[0])
    print("number =", tuple(number))
    print("start =", tuple(tuple(p) for p in best[1]))
    print("pip score", round(best[0], 2), "win spread", round(win_spread(layout, best[1], 400), 3))


if __name__ == "__main__":
    main()
