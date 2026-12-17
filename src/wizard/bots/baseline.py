"""Yardsticks for `bg wizard eval`: not in the lobby."""

from __future__ import annotations

from wizard.bots.base import Bot
from wizard.bots.sim import estimate, pick, worth
from wizard.game.engine import Action, View


def _bid(view: View, want: int) -> Action:
    want = max(0, min(view.round, want))
    if view.forbidden_bid == want:
        want = want + 1 if want < view.round else want - 1
    return {"type": "bid", "bid": want}


def _best_suit(view: View) -> int:
    return max(range(4), key=lambda s: (estimate(view.hand, s, view.n, view.round, 1), -s))


class RandomBot(Bot):
    """Bids and plays at random (within the rules)."""

    def choose(self, view: View) -> Action:
        if view.phase == "trump":
            return {"type": "trump", "suit": self.rng.randrange(4)}
        if view.phase == "bid":
            return _bid(view, self.rng.randint(0, view.round))
        return {"type": "play", "card": self.rng.choice(view.legal)}


class RuleOfThumbBot(Bot):
    """Bids what its hand is worth by the rule of thumb, then plays to make the bid (cheapest winner, highest loser)."""

    def choose(self, view: View) -> Action:
        if view.phase == "trump":
            return {"type": "trump", "suit": _best_suit(view)}
        if view.phase == "bid":
            seen = 0 if view.trump_card is None else 1
            return _bid(view, round(worth(view.hand, view.trump, view.n, view.round, seen)))
        bid = view.bids[view.seat]
        assert bid is not None
        need = bid - view.tricks_won[view.seat]
        hand = view.hand
        legal = set(view.legal)
        choice = pick([c for c in hand if c in legal] if len(legal) < len(hand) else hand, view.trick, view.trump, need)
        return {"type": "play", "card": choice}
