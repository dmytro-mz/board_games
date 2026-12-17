"""Yardsticks for `bg splendor eval` (not offered in the lobby): a random player and the greedy race policy."""

from __future__ import annotations

from splendor.bots.base import Bot
from splendor.bots.sim import DEFAULT, Params, Race
from splendor.game.data import CARD_COST, GOLD, N_GEMS
from splendor.game.engine import Action, Game


def give_back(view: Game, seat: int) -> Action:
    """Which tokens to return: the ones no card on the table (or in the hand) asks for, gold last."""
    p = view.players[seat]
    asked = [0] * N_GEMS
    cards = [c for row in view.market for c in row if c is not None] + [r[0] for r in p.reserved]
    for card in cards:
        for g in range(N_GEMS):
            if CARD_COST[card][g] > p.bonus[g]:
                asked[g] += 1
    best, best_cost = None, 1e9
    for act in view.legal_actions(seat):
        give = act["tokens"]
        cost = (
            sum(give[g] * (asked[g] + 0.5 * max(0, p.tokens[g] - give[g] - 1) * 0 + 1) for g in range(N_GEMS))
            + give[GOLD] * 6
        )
        cost -= sum(0.1 * max(0, give[g] - 1) for g in range(N_GEMS))
        if cost < best_cost:
            best, best_cost = act, cost
    assert best is not None
    return best


def to_action(view: Game, seat: int, decision: tuple[str, object]) -> Action | None:
    """The engine action that carries out a `Race` decision, or None if there is none."""
    kind, arg = decision
    p = view.players[seat]
    legal = view.legal_actions(seat)
    if kind == "buy":
        for a in legal:
            if a["type"] != "buy":
                continue
            card = view.market[a["level"] - 1][a["slot"]] if a["from"] == "market" else p.reserved[a["index"]][0]
            if card == arg:
                return a
    elif kind == "take2":
        return next((a for a in legal if a["type"] == "take2" and a["color"] == arg), None)
    elif kind == "take3":
        want = set(arg)  # type: ignore[arg-type]
        takes = [a for a in legal if a["type"] == "take3"]
        return max(takes, key=lambda a: len(want & set(a["colors"])), default=None)
    return None


class RandomBot(Bot):
    def choose(self, view: Game, seat: int) -> Action:
        return self.rng.choice(view.legal_actions(seat))


class GreedyBot(Bot):
    """Plays the race policy for real: buy the best card it can pay for, else gather what its best card still lacks."""

    def __init__(self, seed: int | None = None, params: Params = DEFAULT) -> None:
        super().__init__(seed)
        self.params = params

    def choose(self, view: Game, seat: int) -> Action:
        if view.phase == "return":
            return give_back(view, seat)
        if view.phase == "noble":
            return view.legal_actions(seat)[0]
        act = to_action(view, seat, Race(view, seat).decide(self.params))
        if act is not None:
            return act
        legal = view.legal_actions(seat)
        gems = [a for a in legal if a["type"] in ("take3", "take2")]
        return self.rng.choice(gems or legal)
