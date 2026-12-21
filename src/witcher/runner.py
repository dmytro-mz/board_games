from __future__ import annotations

import random

from witcher.bots import Bot
from witcher.game.engine import Game


def play_game(bots: list[Bot], heroes: list[str], seed: int = 0, epic: bool = False, max_steps: int = 80_000) -> Game:
    """A bot-only game, start to finish (`bots[0]` is seat 0, the first player)."""
    game = Game(heroes, seed=seed, epic=epic)
    game.start()
    steps = 0
    while not game.over and steps < max_steps:
        seat = game.pending["who"]
        view = game.view(seat, random.Random(f"{seed}/{steps}"))
        game.step(seat, bots[seat].act(view, seat))
        steps += 1
    return game
