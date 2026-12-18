"""Play bot-only games (tournaments, tests)."""

from __future__ import annotations

from flip7.bots import Bot
from flip7.game.engine import Game


def play_game(bots: list[Bot], seed: int | None = None, check: bool = False) -> Game:
    """A bot-only game. `bots[i]` plays seat i."""
    game = Game(len(bots), seed)
    while game.phase != "over":
        if game.phase == "round_over":
            game.next_round()
            continue
        seat = game.actors()[0]
        game.step(seat, bots[seat].choose(game.view(seat)))
        if check:
            game.check()
    return game
