from __future__ import annotations

import random
from abc import ABC, abstractmethod

from schadenfreude.game.engine import Action, View


class Bot(ABC):
    """A bot sees `Game.view(seat)`: a copy with only its own hand. It decides one action per call."""

    def __init__(self, seed: int | None = None) -> None:
        self.rng = random.Random(seed)

    @abstractmethod
    def choose(self, view: View) -> Action:
        """The card to play, as an action."""
