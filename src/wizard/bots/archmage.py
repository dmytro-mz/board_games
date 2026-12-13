"""The Archmage: the one strong bot.

*Bidding*: it deals the cards it cannot see to the other seats many times (weighing a world by how well each hand fits
what its owner already bid) and plays the whole round out on each, for every bid it considers. Its own cards follow the
bid being tried, the others play to their bids. The bid with the best average score wins.

*Playing*: the same worlds, also consistent with every colour a seat has failed to follow; each card it may play (cards
that are equal in effect are tried once) is played first and the round is played out; the card with the best average
round score is played. The playouts use one quick policy (`sim.pick`): cheapest winner while a player still needs
tricks, highest loser once they have enough.

Everything it uses is in the `View` of its seat; its random choices come from its own seeded generator, so a game can be
replayed. A decision takes at most a few hundred milliseconds (a fixed number of playouts, never a clock)."""

from __future__ import annotations

from wizard.bots.base import Bot
from wizard.bots.sim import deal_unseen, estimate, likelihood, playout, voids, worth
from wizard.game import cards as cd
from wizard.game.cards import IS_JESTER, IS_WIZARD, N_CARDS, RANK_OF, SUIT_OF
from wizard.game.engine import Action, View

BID_PLAYOUTS = 1500  # playouts spent on a bid
PLAY_PLAYOUTS = 2700  # playouts spent on a card
MIN_WORLDS, MAX_WORLDS = 12, 360


class Archmage(Bot):
    def __init__(self, seed: int | None = None, scale: float = 1.0) -> None:
        super().__init__(seed)
        self.scale = scale  # 1.0: full strength; a smaller number thinks proportionally less (tests)

    # ------------------------------------------------------------------ entry
    def choose(self, view: View) -> Action:
        if view.phase == "trump":
            return {"type": "trump", "suit": self._trump(view)}
        if view.phase == "bid":
            return {"type": "bid", "bid": self._bid(view)}
        legal = view.legal
        if len(legal) == 1:
            return {"type": "play", "card": legal[0]}
        return {"type": "play", "card": self._play(view)}

    # ------------------------------------------------------------------ the unseen world
    def _unseen(self, view: View) -> list[int]:
        known = set(view.hand)
        if view.trump_card is not None:
            known.add(view.trump_card)
        known.update(c for plays in view.past for _, c in plays)
        known.update(c for _, c in view.trick)
        return [c for c in range(N_CARDS) if c not in known]

    def _worlds(self, view: View, count: int) -> list[list[list[int]]]:
        """`count` complete deals of the other hands (index = seat; our own seat holds our hand), weighed by what the
        owners of the hands have bid."""
        n, me = view.n, view.seat
        unseen = self._unseen(view)
        sizes = {s: view.hand_sizes[s] for s in range(n) if s != me}
        void = voids(n, view.past, view.trick)
        seen = 0 if view.trump_card is None else 1
        r = view.round
        pool = []
        weights = []
        for _ in range(count * 2):
            dealt = deal_unseen(self.rng, unseen, sizes, void)
            w = 1.0
            # the rule of thumb judges a full hand; once cards are played it would mislead, so only before the play
            if view.round >= 2 and not view.past and not view.trick:
                for s, hand in dealt.items():
                    b = view.bids[s]
                    if b is not None:
                        w *= likelihood(hand, b, view.trump, n, r, seen) + 0.05
            hands = [dealt.get(s, list(view.hand)) for s in range(n)]
            pool.append(hands)
            weights.append(w)
        total = sum(weights)
        if total <= 0:
            return pool[:count]
        # resample `count` worlds in proportion to their weight (systematic, so it is stable)
        out = []
        step = total / count
        pos = self.rng.random() * step
        acc = 0.0
        i = 0
        for k in range(count):
            target = pos + k * step
            while acc + weights[i] < target and i < len(pool) - 1:
                acc += weights[i]
                i += 1
            out.append(pool[i])
        return out

    def _bids_in(self, view: View, hands: list[list[int]]) -> list[int]:
        """Everybody's bid in one world: the real ones where said, the rule of thumb on the world's hand otherwise."""
        seen = 0 if view.trump_card is None else 1
        out = []
        for s in range(view.n):
            b = view.bids[s]
            if b is None:
                b = round(worth(hands[s], view.trump, view.n, view.round, seen))
                b = max(0, min(view.round, b))
            out.append(b)
        return out

    # ------------------------------------------------------------------ trump
    def _trump(self, view: View) -> int:
        return max(range(4), key=lambda s: (estimate(view.hand, s, view.n, view.round, 1), -s))

    # ------------------------------------------------------------------ bidding
    def _bid(self, view: View) -> int:
        r = view.round
        seen = 0 if view.trump_card is None else 1
        center = worth(view.hand, view.trump, view.n, r, seen)
        lo, hi = max(0, round(center) - 2), min(r, round(center) + 2)
        if r <= 4:
            lo, hi = 0, r
        cands = [b for b in range(lo, hi + 1) if b != view.forbidden_bid]
        if not cands:
            cands = [b for b in range(r + 1) if b != view.forbidden_bid]
        if len(cands) == 1:
            return cands[0]
        worlds = self._worlds(view, max(MIN_WORLDS, min(MAX_WORLDS, int(BID_PLAYOUTS * self.scale) // len(cands))))
        totals = dict.fromkeys(cands, 0)
        me = view.seat
        first = (view.dealer + 1) % view.n
        for hands in worlds:
            base = self._bids_in(view, hands)
            for b in cands:
                bids = list(base)
                bids[me] = b
                took = playout([list(h) for h in hands], [], first, [0] * view.n, bids, view.trump)[me]
                totals[b] += cd.points(b, took)
        return max(cands, key=lambda b: (totals[b], -abs(b - center)))

    # ------------------------------------------------------------------ playing
    def _classes(self, view: View, unseen: set[int]) -> list[int]:
        """The legal cards, one for each group of cards that act alike (neighbours in a suit with no unseen card
        between them; all Wizards; all Jesters). The lowest of a group stands for it."""
        out: list[int] = []
        last: int | None = None
        for c in sorted(
            view.legal, key=lambda c: (SUIT_OF[c] if SUIT_OF[c] >= 0 else 9 + (0 if IS_WIZARD[c] else 1), c)
        ):
            if last is not None:
                same_kind = (IS_WIZARD[c] and IS_WIZARD[last]) or (IS_JESTER[c] and IS_JESTER[last])
                if SUIT_OF[c] >= 0 and SUIT_OF[c] == SUIT_OF[last]:
                    between = any(cd.card(SUIT_OF[c], k) in unseen for k in range(RANK_OF[last] + 1, RANK_OF[c]))
                    same_kind = not between
                if same_kind:
                    last = c
                    continue
            out.append(c)
            last = c
        return out

    def _play(self, view: View) -> int:
        me = view.seat
        unseen = set(self._unseen(view))
        options = self._classes(view, unseen)
        if len(options) == 1:
            return options[0]
        bid = view.bids[me]
        assert bid is not None
        worlds = self._worlds(view, max(MIN_WORLDS, min(MAX_WORLDS, int(PLAY_PLAYOUTS * self.scale) // len(options))))
        totals = dict.fromkeys(options, 0)
        for hands in worlds:
            bids = self._bids_in(view, hands)
            bids[me] = bid
            for c in options:
                took = playout(
                    [list(h) for h in hands],
                    list(view.trick),
                    me,
                    list(view.tricks_won),
                    bids,
                    view.trump,
                    first=c,
                )[me]
                totals[c] += cd.points(bid, took)
        return max(options, key=lambda c: (totals[c], -c))
