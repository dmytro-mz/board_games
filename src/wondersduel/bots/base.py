from __future__ import annotations

import random
from abc import ABC, abstractmethod

from wondersduel.game.engine import Action, Game


class Bot(ABC):
    """A bot sees only `Game.view(seat, rng)`: a playable copy in which everything hidden is dealt again at random from
    the cards that could be there. It never gets the real game."""

    def __init__(self, seed: int | None = None) -> None:
        self.rng = random.Random(seed)

    @abstractmethod
    def act(self, view: Game, seat: int) -> Action:
        """The next action for `seat` (a prompt answer or the turn's main action)."""


class RandomBot(Bot):
    """Not offered at the table: the baseline the real bot is measured against."""

    def act(self, view: Game, seat: int) -> Action:
        return self.rng.choice(view.legal_actions(seat))
