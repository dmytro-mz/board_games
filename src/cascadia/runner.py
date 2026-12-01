"""Play bot-only games (tournaments, tests)."""

from __future__ import annotations

from typing import Any

from cascadia.bots import RangerBot
from cascadia.game.engine import Game, Phase


def play_game(
    bots: list[RangerBot],
    seed: int = 0,
    cards: dict[str, str] | None = None,
    family: bool = False,
    check: bool = False,
) -> Game:
    game = Game(len(bots), seed=seed, cards=cards, family=family)
    while game.phase != Phase.OVER:
        seat = game.current
        action: dict[str, Any] = bots[seat].act(game.view(seat))
        game.step(seat, action)
        if check:
            game.check()
    return game
