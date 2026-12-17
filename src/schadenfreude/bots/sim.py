"""What the Schemer plays with: a quick card policy, round playouts, dealing the unseen cards and the value of a
position between rounds.

A playout works on plain lists and ints (hands, the trick, per-seat score pile as a bit mask of the values it holds and
their sum), because a decision plays out thousands of rounds.
"""

from __future__ import annotations

import random

import numpy as np

from schadenfreude.game import cards as cd
from schadenfreude.game.cards import IS_WILD, RANK_OF, SUIT_OF, TARGET
from schadenfreude.game.engine import View

HUNGRY_ROOM = 16  # a seat with more room than this below 40 still wants points; with less it wants to stay out of them


# ---------------------------------------------------------------------- the quick policy
def pick(legal: list[int], trick: list[tuple[int, int]], led: int, hungry: bool, last: bool) -> int:
    """A rule-of-thumb card for one seat. `hungry`: it wants points (it has room below 40); otherwise it avoids them."""
    if len(legal) == 1:
        return legal[0]
    if led < 0:  # leading (or only Wilds so far): a middling card to win with, the highest one to be rid of it
        if hungry:
            return min(legal, key=lambda c: (abs(RANK_OF[c] - 4), c))
        return max(legal, key=lambda c: (RANK_OF[c], c))
    ranks = sorted((RANK_OF[c] for _, c in trick if IS_WILD[c] or SUIT_OF[c] == led), reverse=True)
    top = ranks[0] if ranks else -99
    second = ranks[1] if len(ranks) > 1 else -99
    follow = [c for c in legal if IS_WILD[c] or SUIT_OF[c] == led]
    if not follow:  # void in the suit: only a dump (no Wild in hand either)
        return min(legal, key=lambda c: (RANK_OF[c], c)) if hungry else max(legal, key=lambda c: (RANK_OF[c], c))
    wins = []  # cards that would win the trick as it stands
    loses = []
    for c in follow:
        r = RANK_OF[c]
        if len(ranks) == 0:
            second_after = -99
        elif r > top:
            second_after = top
        elif r > second:
            second_after = r
        else:
            second_after = second
        (wins if second_after == r else loses).append(c)
    dump = [c for c in legal if c not in follow]
    if hungry:
        if wins:
            return max(wins, key=lambda c: (RANK_OF[c], c))
        cheap = [c for c in follow if not IS_WILD[c]] or follow
        pool = dump if dump else cheap
        return min(pool, key=lambda c: (RANK_OF[c], c))
    if loses:
        safe = [c for c in loses if sum(1 for r in ranks if r > RANK_OF[c]) >= 2 or (last and c in loses)]
        pool = safe or loses
        if dump and not last:
            pool = pool + dump
        return max(pool, key=lambda c: (RANK_OF[c], c))
    return min(follow, key=lambda c: (RANK_OF[c], c))


# ---------------------------------------------------------------------- playouts
def take(bits: list[int], sums: list[int], seat: int, c: int) -> None:
    """Add a card to a seat's pile: the same value twice cancels."""
    r = RANK_OF[c]
    bit = 1 << (r + 3)
    if bits[seat] & bit:
        bits[seat] ^= bit
        sums[seat] -= r
    else:
        bits[seat] |= bit
        sums[seat] += r


def settle(trick: list[tuple[int, int]], bits: list[int], sums: list[int]) -> int:
    """Resolve a full trick into the piles; returns the winner (who leads next)."""
    led = cd.led_suit(trick)
    i = cd.trick_winner(trick)
    winner = trick[i][0]
    take(bits, sums, winner, trick[i][1])
    for j, (_, c) in enumerate(trick):
        if j != i and not (IS_WILD[c] or SUIT_OF[c] == led):
            take(bits, sums, winner, c)
    return winner


def playout(
    hands: list[list[int]],
    trick: list[tuple[int, int]],
    turn: int,
    scores: list[int],
    bits: list[int],
    sums: list[int],
) -> list[int]:
    """Play the rest of the round with the quick policy from a position; returns the piles' sums (the hands, the
    trick and the lists are consumed)."""
    n = len(hands)
    while True:
        h = hands[turn]
        if not h:
            break
        led = cd.led_suit(trick)
        legal = cd.legal_cards(h, trick) if trick else h
        hungry = TARGET - scores[turn] - sums[turn] > HUNGRY_ROOM
        c = pick(legal, trick, led, hungry, len(trick) == n - 1)
        h.remove(c)
        trick.append((turn, c))
        if len(trick) == n:
            turn = settle(trick, bits, sums)
            trick = []
        else:
            turn = (turn + 1) % n
    return sums


# ---------------------------------------------------------------------- the unseen cards
def voids(view: View) -> list[set[int]]:
    """For each seat the suits it has shown it cannot follow (a seat that played off-suit had none of the suit)."""
    out: list[set[int]] = [set() for _ in range(view.n)]
    for plays in [*view.past, view.trick]:
        led = -1
        for seat, c in plays:
            if led >= 0 and not (IS_WILD[c] or SUIT_OF[c] == led):
                out[seat].add(led)
            if led < 0 and not IS_WILD[c]:
                led = SUIT_OF[c]
    return out


def unseen(view: View) -> list[int]:
    known = set(view.hand)
    for plays in [*view.past, view.trick]:
        known.update(c for _, c in plays)
    return [c for c in view.deck if c not in known]


def deal_unseen(view: View, rng: random.Random, pool: list[int], void: list[set[int]]) -> list[list[int]]:
    """One possible deal of the cards the seat cannot see: a hand for every seat (the seat's own is its real one) and
    the cards left aside as the last entry. A card goes only to a seat that may hold it (a suit it could follow)."""
    n = view.n
    need = [0 if s == view.seat else view.hand_sizes[s] for s in range(n)] + [view.aside]
    cap = [1 << 30 if s == n else need[s] for s in range(n + 1)]
    for _ in range(12):
        hands: list[list[int]] = [[] for _ in range(n + 1)]
        room = list(need)
        cards = list(pool)
        rng.shuffle(cards)
        cards.sort(key=lambda c: -sum(1 for s in range(n) if SUIT_OF[c] in void[s]))
        ok = True
        for c in cards:
            opts = [s for s in range(n + 1) if room[s] > 0 and (s == n or SUIT_OF[c] not in void[s])]
            if not opts:
                ok = False
                break
            total = sum(room[s] for s in opts)
            x = rng.random() * total
            for s in opts:
                x -= room[s]
                if x < 0:
                    break
            hands[s].append(c)
            room[s] -= 1
        if ok:
            hands[view.seat] = list(view.hand)
            return hands
    cards = list(pool)  # the constraints could not be met (should not happen): ignore them
    rng.shuffle(cards)
    hands = [[] for _ in range(n + 1)]
    i = 0
    for s in range(n + 1):
        k = need[s]
        hands[s] = cards[i : i + k]
        i += k
    hands[view.seat] = list(view.hand)
    del cap
    return hands


def piles_state(view: View) -> tuple[list[int], list[int]]:
    bits = [0] * view.n
    sums = [0] * view.n
    for s, pile in enumerate(view.piles):
        for c in pile:
            take(bits, sums, s, c)
    return bits, sums


# ---------------------------------------------------------------------- the value of a position
# What a seat gains in a round: quantiles of the quick policy playing itself (`scripts/schadenfreude/gains.py`)
GAIN_QUANTILES = (-6, 0, 0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 17, 19, 21, 25, 42)


class Futures:
    """P(win) for every seat from a set of scores after a round that did not end the game: a fixed set of random
    futures (rounds whose gains are drawn from GAIN_QUANTILES for every seat) is played to the first bust."""

    CHAINS = 128
    ROUNDS = 6

    def __init__(self, seed: int = 0) -> None:
        rng = np.random.default_rng(seed)
        q = np.array(GAIN_QUANTILES, dtype=np.int64)
        self.gains = q[rng.integers(0, len(q), size=(self.CHAINS, self.ROUNDS, 5))]
        self.cache: dict[tuple[int, ...], np.ndarray] = {}

    def __getstate__(self) -> dict[str, object]:
        return {"gains": self.gains, "cache": {}}

    def win_prob(self, scores: tuple[int, ...]) -> np.ndarray:
        got = self.cache.get(scores)
        if got is not None:
            return got
        n = len(scores)
        cur = np.tile(np.array(scores, dtype=np.int64), (self.CHAINS, 1))
        credit = np.zeros((self.CHAINS, n))
        alive = np.ones(self.CHAINS, dtype=bool)
        for r in range(self.ROUNDS):
            cur = np.maximum(0, cur + self.gains[:, r, :n])
            bust = alive & (cur > TARGET).any(axis=1)
            if bust.any():
                masked = np.where(cur <= TARGET, cur, -1)
                top = masked.max(axis=1)
                is_top = masked == top[:, None]
                unique = is_top.sum(axis=1) == 1
                credit[bust] = (is_top & unique[:, None] & (top >= 0)[:, None])[bust]
                alive &= ~bust
        credit[alive] = 1.0 / n
        out = credit.mean(axis=0)
        if len(self.cache) > 20000:
            self.cache.clear()
        self.cache[scores] = out
        return out


def utility(futures: Futures, scores: list[int], sums: list[int]) -> np.ndarray:
    """How well every seat stands when the round ends with these piles (a win probability for each)."""
    new = tuple(max(0, s + g) for s, g in zip(scores, sums, strict=True))
    if max(new) > TARGET:
        out = np.zeros(len(new))
        for w in cd.winners_of(list(new)):
            out[w] = 1.0
        return out
    return futures.win_prob(new)
