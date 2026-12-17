"""Play bot-only games (tournaments, tests)."""

from __future__ import annotations

from schadenfreude.bots import Bot
from schadenfreude.game.engine import Game


def play_game(bots: list[Bot], seed: int | None = None, check: bool = False, max_rounds: int = 60) -> Game:
    """A bot-only game. `bots[i]` plays seat i. Stops (unfinished) after `max_rounds` rounds."""
    game = Game(len(bots), seed)
    while game.phase != "over":
        if game.phase == "round_over":
            if game.round >= max_rounds:
                break
            game.next_round()
            continue
        seat = game.actors()[0]
        game.step(seat, bots[seat].choose(game.view(seat)))
        if check:
            game.check()
    return game
