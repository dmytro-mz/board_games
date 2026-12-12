from __future__ import annotations

from abc import ABC, abstractmethod

from blokus.game.engine import Action, Game


class Bot(ABC):
    """A bot sees `Game.view(seat)`: a copy of the (fully public) game. It plays one colour at a time."""

    def __init__(self, seed: int | None = None) -> None:
        import random

        self.rng = random.Random(seed)

    @abstractmethod
    def choose(self, view: Game, color: int, seat: int) -> Action:
        """The placement for `color` (the colour on turn) as a `place` action."""
