"""Play bot-only games (tournaments, tests)."""

from __future__ import annotations

from wizard.bots import Bot
from wizard.game.engine import Game, Options


def play_game(bots: list[Bot], seed: int | None = None, options: Options | None = None, check: bool = False) -> Game:
    """A bot-only game. `bots[i]` plays seat i."""
    game = Game(len(bots), seed, options)
    while game.phase != "over":
        if game.phase == "round_over":
            game.next_round()
            continue
        seat = game.actors()[0]
        game.step(seat, bots[seat].choose(game.view(seat)))
        if check:
            game.check()
    return game
