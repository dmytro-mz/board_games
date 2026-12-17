"""The Merchant: it plays each turn by looking at the position every action would leave.

For each action it could take it plays the action on its copy of the game and reads the position with `features.value`:
points, bonuses, tokens, what it could buy, how close the nobles are, set against the strongest rival's. The best one
wins. Purchases that speed it up, gems that make its next card affordable and reservations that take a card the rival
needs show up as better positions, with no rule of thumb for any of them. A reservation from a deck is judged on
several cards it might turn up. The weights of the numbers were tuned by self-play.
"""

from __future__ import annotations

from splendor.bots.base import Bot
from splendor.bots.baseline import give_back
from splendor.bots.features import WEIGHTS, value
from splendor.game.engine import Action, Game


class Merchant(Bot):
    def __init__(
        self, seed: int | None = None, weights: tuple[float, ...] = WEIGHTS, deck_samples: int = 3, blend: float = 1.0
    ) -> None:
        super().__init__(seed)
        self.weights = weights
        self.blend = blend
        self.deck_samples = deck_samples

    def choose(self, view: Game, seat: int) -> Action:
        legal = view.legal_actions(seat)
        if len(legal) == 1:
            return legal[0]
        game = view.view(seat, self.rng)  # deal the unseen cards anew, from this bot's own random stream
        best, best_score = legal[0], -1e18
        for act in legal:
            score = self._score(game, seat, act) + self.rng.random() * 1e-6  # ties go either way
            if score > best_score:
                best, best_score = act, score
        return best

    def _score(self, game: Game, seat: int, act: Action) -> float:
        if act["type"] == "reserve" and act["from"] == "deck":
            pool = game.decks[act["level"] - 1]
            picks = self.rng.sample(range(len(pool)), min(self.deck_samples, len(pool)))
            total = 0.0
            for k in picks:
                g = game.clone()
                d = g.decks[act["level"] - 1]
                d[k], d[-1] = d[-1], d[k]  # the card that tops the deck in this sample
                total += self._after(g, seat, act)
            return total / len(picks)
        return self._after(game.clone(), seat, act)

    def _after(self, g: Game, seat: int, act: Action) -> float:
        g.apply(act)
        while g.current == seat and g.phase in ("return", "noble"):
            g.apply(give_back(g, seat) if g.phase == "return" else g.legal_actions(seat)[0])
        return value(g, seat, self.weights, self.blend)
