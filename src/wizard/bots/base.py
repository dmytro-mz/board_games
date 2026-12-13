from __future__ import annotations

from abc import ABC, abstractmethod

from wizard.game.engine import Action, View


class Bot(ABC):
    """A bot sees `Game.view(seat)`: a copy with only its own hand. It decides one action per call."""

    def __init__(self, seed: int | None = None) -> None:
        import random

        self.rng = random.Random(seed)

    @abstractmethod
    def choose(self, view: View) -> Action:
        """The bid, the trump suit (after a turned-up Wizard) or the card to play, as an action."""
