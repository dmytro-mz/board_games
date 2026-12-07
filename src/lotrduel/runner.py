from __future__ import annotations

import random

from lotrduel.bots import Bot
from lotrduel.game.engine import Game


def play_game(bots: list[Bot], seed: int | None = None, max_actions: int = 600) -> Game:
    """A bot-only game, start to finish (`bots[0]` plays the Fellowship, `bots[1]` Sauron)."""
    game = Game(seed)
    shuffler = random.Random(seed)
    for _ in range(max_actions):
        if game.over:
            break
        seat = game.current
        game.step(seat, bots[seat].act(game.view(seat, bots[seat].rng or shuffler), seat))
    return game
