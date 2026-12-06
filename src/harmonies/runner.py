"""Play bot-only games (tournaments, tests)."""

from __future__ import annotations

from harmonies.bots import RangerBot
from harmonies.game.engine import Game


def play_game(
    bots: list[RangerBot], seed: int = 0, side: str = "A", spirits: bool = False, check: bool = False
) -> Game:
    game = Game(len(bots), seed=seed, side=side, spirits=spirits)
    plans: dict[int, list] = {}
    while game.phase != "over":
        seat = game.current
        if not plans.get(seat):
            plans[seat] = bots[seat].plan_turn(game.view(seat), seat)
        action = plans[seat].pop(0)
        game.step(seat, action)
        if check:
            game.check()
    return game
