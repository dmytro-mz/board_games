from __future__ import annotations

import random
from abc import ABC, abstractmethod

from witcher.game.engine import Action, Game


class Bot(ABC):
    """A bot sees only `Game.view(seat, rng)`: a playable copy in which everything hidden is dealt again at random.
    It never gets the real game."""

    def __init__(self, seed: int | None = None) -> None:
        self.rng = random.Random(seed)

    @abstractmethod
    def act(self, view: Game, seat: int) -> Action:
        """The next action for `seat` (the answer to the open prompt or a move in the turn menu)."""


class RandomBot(Bot):
    """Not offered at the table: the baseline the real bot is measured against."""

    def act(self, view: Game, seat: int) -> Action:
        acts = [a for a in view.legal_actions(seat) if a["t"] != "trade"]
        menu = view.pending and view.pending["kind"] == "turn"
        if menu:
            ops = [a for a in acts if a["t"] not in ("act", "end", "stand", "use")]
            if ops and self.rng.random() < 0.7:
                return self.rng.choice(ops)
            ends = [a for a in acts if a["t"] == "end"]
            if ends and self.rng.random() < 0.8:
                return ends[0]
            acts = [a for a in acts if a["t"] in ("act", "stand", "use")] or acts
        return self.rng.choice(acts)
