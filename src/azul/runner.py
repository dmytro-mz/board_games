"""Play bot-only games (tournaments, tests)."""

from __future__ import annotations

from azul.bots import Bot
from azul.game.engine import Game


def play_game(bots: list[Bot], seed: int = 0, free_wall: bool = False, check: bool = False) -> Game:
    """A bot-only game. `bots[i]` plays seat i."""
    game = Game(len(bots), seed=seed, free_wall=free_wall)
    while game.phase != "over":
        if check:
            game.check()
        if game.needs_advance():
            game.advance()
            continue
        seat = game.current if game.phase == "offer" else next(iter(game.pending))
        game.step(seat, bots[seat].choose(game.view(seat), seat))
    if check:
        game.check()
    return game
