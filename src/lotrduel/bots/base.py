from __future__ import annotations

import random
from abc import ABC, abstractmethod

from lotrduel.game.engine import Action, Game


class Bot(ABC):
    """A bot sees only `Game.view(seat, rng)`: a playable copy in which everything hidden is filled in with a random
    card that could be there. It never gets the real game."""

    def __init__(self, seed: int | None = None) -> None:
        self.rng = random.Random(seed)

    @abstractmethod
    def act(self, view: Game, seat: int) -> Action:
        """The next action for `seat` (a prompt answer or the turn's main action)."""
