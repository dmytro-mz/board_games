"""The Schemer: the one strong bot.

For every card it may play it deals the cards it cannot see to the other seats many times (never giving a seat a suit it
has shown it could not follow), plays that card and then the rest of the round out with a quick policy for everybody,
and reads the result: if the round ends the game, who wins; if not, each seat's chance to win from the new scores (a set
of random futures played to the first bust). The card with the best average chance for the bot's seat is played. The
quick policy gives a seat that still has room below 40 an appetite for points and one that has not a wish to stay out
of them, so the bot sees opponents near 40 as ones that refuse points, and a dump of high cards on them as a threat.

Everything it uses is in the `View` of its seat; its random choices come from its own seeded generator, so a game can be
replayed. A decision is a fixed number of card plays (never a clock).
"""

from __future__ import annotations

from schadenfreude.bots.base import Bot
from schadenfreude.bots.sim import (
    Futures,
    deal_unseen,
    piles_state,
    playout,
    unseen,
    utility,
    voids,
)
from schadenfreude.game import cards as cd
from schadenfreude.game.engine import Action, View

PLAY_BUDGET = 30_000  # card plays spent on one decision (about a tenth of a second)
MIN_WORLDS, MAX_WORLDS = 24, 400


def equivalent(view: View, legal: list[int]) -> list[int]:
    """Cards that act alike are tried once: neighbours of one suit with only cards of the same hand between them."""
    known = set(view.hand)
    gone = set(view.deck) - set(unseen(view)) - known  # played cards (and nothing else) are out of the game
    keep: list[int] = []
    for c in sorted(legal, key=lambda x: (cd.SUIT_OF[x], cd.RANK_OF[x])):
        if keep and cd.SUIT_OF[c] == cd.SUIT_OF[keep[-1]] >= 0:
            lo, hi = sorted((cd.RANK_OF[keep[-1]], cd.RANK_OF[c]))
            between = [
                x
                for x in view.deck
                if cd.SUIT_OF[x] == cd.SUIT_OF[c] and lo < cd.RANK_OF[x] < hi and x not in gone and x not in known
            ]
            if not between:
                continue
        keep.append(c)
    return keep


class Schemer(Bot):
    def __init__(self, seed: int | None = None, scale: float = 1.0) -> None:
        super().__init__(seed)
        self.scale = scale  # 1.0: full strength; a smaller number thinks proportionally less (tests)
        self.futures = Futures(0)

    def choose(self, view: View) -> Action:
        if len(view.legal) == 1:
            return {"type": "play", "card": view.legal[0]}
        return {"type": "play", "card": self._play(view)}

    def _play(self, view: View) -> int:
        cands = equivalent(view, view.legal)
        if len(cands) == 1:
            return cands[0]
        left = sum(view.hand_sizes) + (view.n - len(view.trick))
        worlds = int(max(MIN_WORLDS, min(MAX_WORLDS, PLAY_BUDGET * self.scale / (max(1, left) * len(cands)))))
        pool = unseen(view)
        void = voids(view)
        bits0, sums0 = piles_state(view)
        totals = [0.0] * len(cands)
        for _ in range(worlds):
            deal = deal_unseen(view, self.rng, pool, void)
            for k, c in enumerate(cands):
                hands = [list(h) for h in deal[: view.n]]
                trick = list(view.trick)
                bits, sums = list(bits0), list(sums0)
                hands[view.seat].remove(c)
                trick.append((view.seat, c))
                turn = (view.seat + 1) % view.n
                if len(trick) == view.n:
                    from schadenfreude.bots.sim import settle

                    turn = settle(trick, bits, sums)
                    trick = []
                playout(hands, trick, turn, view.scores, bits, sums)
                totals[k] += float(utility(self.futures, view.scores, sums)[view.seat])
        best = max(range(len(cands)), key=lambda k: (totals[k], -cd.RANK_OF[cands[k]]))
        return cands[best]
