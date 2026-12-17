from __future__ import annotations

import random
from abc import ABC, abstractmethod

from azul.game.engine import Action, Game


class Bot(ABC):
    """A bot sees `Game.view(seat)`: a copy of the game in which only the bag's order is unknown."""

    def __init__(self, seed: int | None = None) -> None:
        self.rng = random.Random(seed)

    @abstractmethod
    def choose(self, view: Game, seat: int) -> Action:
        """The seat's next action: a `take` in the offer phase, a `wall` when a finished line needs a space."""
