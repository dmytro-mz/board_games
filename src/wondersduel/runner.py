from __future__ import annotations

import random

from wondersduel.bots import Bot
from wondersduel.game.engine import Game


def play_game(bots: list[Bot], seed: int | None = None, max_actions: int = 600) -> Game:
    """A bot-only game, start to finish (`bots[0]` is seat 0, the first player)."""
    game = Game(seed)
    shuffler = random.Random(seed)
    for _ in range(max_actions):
        if game.over:
            break
        seat = game.pending["seat"] if game.pending else game.current
        game.step(seat, bots[seat].act(game.view(seat, bots[seat].rng or shuffler), seat))
    return game
