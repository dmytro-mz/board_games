"""Yardsticks for `bg flip7 eval`: not in the lobby."""

from __future__ import annotations

from flip7.bots.base import Bot
from flip7.bots.counter import line_of, points
from flip7.game import cards as cd
from flip7.game.engine import Action, View


class RandomBot(Bot):
    """Plays at random (within the rules), hitting more often than staying."""

    def choose(self, view: View) -> Action:
        legal = view.legal
        if legal[0]["type"] == "assign":
            return self.rng.choice(legal)
        return self.rng.choice(legal) if self.rng.random() < 0.4 else legal[0]


class ThresholdBot(Bot):
    """The rule of thumb many people play: hit until the line is worth `limit` points, then stay. Freeze and Flip
    Three go to the opponent with the best line; a spare Second Chance to the one with the fewest cards."""

    limit = 20

    def choose(self, view: View) -> Action:
        legal = view.legal
        if len(legal) == 1:
            return legal[0]
        if view.phase == "assign":
            assert view.pending is not None
            return self._assign(view)
        return {"type": "stay"} if points(line_of(view, view.seat)) >= self.limit else {"type": "hit"}

    def _assign(self, view: View) -> Action:
        assert view.pending is not None
        targets = view.pending["targets"]
        others = [t for t in targets if t != view.seat] or targets
        if cd.KIND[view.pending["card"]] == cd.CHANCE:
            pick = min(others, key=lambda t: len(view.numbers[t]))
        else:
            pick = max(others, key=lambda t: (points(line_of(view, t)), -t))
        return {"type": "assign", "target": pick}


class CautiousBot(ThresholdBot):
    limit = 14
