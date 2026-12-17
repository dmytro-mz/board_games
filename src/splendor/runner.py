"""Play bot-only games (tournaments, tests)."""

from __future__ import annotations

from splendor.bots import Bot
from splendor.game.engine import Game

MAX_TURNS = 600  # a safety net: no sane game gets near it


def play_game(bots: list[Bot], seed: int = 0, check: bool = False) -> Game:
    """A bot-only game. `bots[i]` plays seat i."""
    game = Game(len(bots), seed=seed)
    while game.phase != "over" and game.turn < MAX_TURNS:
        if check:
            game.check()
        seat = game.current
        game.step(seat, bots[seat].choose(game.view(seat), seat))
    if check:
        game.check()
    return game
