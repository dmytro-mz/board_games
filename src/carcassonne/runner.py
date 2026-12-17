"""Play bot-only games (tournaments, tests)."""

from __future__ import annotations

from typing import Any

from carcassonne.game.engine import Game, Phase


def play_game(bots: list[Any], seed: int = 0, check: bool = False) -> Game:
    game = Game(len(bots), seed=seed)
    while game.phase != Phase.OVER:
        seat = game.current
        action: dict[str, Any] = bots[seat].act(game.view(seat))
        game.step(seat, action)
        if check:
            game.check()
    return game
