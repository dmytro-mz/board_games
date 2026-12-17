from __future__ import annotations

import random
from abc import ABC, abstractmethod

from splendor.game.engine import Action, Game


class Bot(ABC):
    """A bot sees `Game.view(seat)`: a copy of the game in which the decks' order and the other seats' secretly
    reserved cards are dealt anew (it never reads a hidden card)."""

    def __init__(self, seed: int | None = None) -> None:
        self.rng = random.Random(seed)

    @abstractmethod
    def choose(self, view: Game, seat: int) -> Action:
        """The seat's next action in whatever phase the game is in: an action of the turn, `return` or `noble`."""
