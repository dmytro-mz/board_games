from __future__ import annotations

import random
from abc import ABC, abstractmethod

from flip7.game.engine import Action, View


class Bot(ABC):
    """A bot sees `Game.view(seat)`: the public table and what is left in the draw pile, as a copy. It decides one
    action per call: Hit or Stay, or who gets an Action card."""

    def __init__(self, seed: int | None = None) -> None:
        self.rng = random.Random(seed)

    @abstractmethod
    def choose(self, view: View) -> Action: ...
