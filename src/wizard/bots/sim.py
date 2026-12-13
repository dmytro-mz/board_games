"""The small machinery the bots share: a quick estimate of a hand, a greedy bid-aware card policy, playouts of a whole
round on bare lists, and dealing the unseen cards to the other seats (consistent with what they have shown)."""

from __future__ import annotations

import functools
import math
import random

from wizard.game import cards as cd
from wizard.game.cards import IS_JESTER, IS_WIZARD, KEY, N_CARDS, RANK_OF, SUIT_OF


# ---------------------------------------------------------------------- the value of a hand
def estimate(hand: list[int], trump: int, n: int, r: int, seen: int = 0) -> float:
    """About how many tricks `hand` takes in a round of `r` cards among `n` players (a rule of thumb, not a search).

    Every card is given the chance that nobody else plays something stronger into its trick. `seen` is the number of
    cards known to be out of the unseen pool besides the hand (the turned-up card)."""
    unseen = N_CARDS - len(hand) - seen
    mine = set(hand)
    wiz_mine = sum(1 for c in hand if IS_WIZARD[c])
    wiz_out = 4 - wiz_mine
    others = n - 1
    total = 0.0
    for c in hand:
        if IS_JESTER[c]:
            continue
        if IS_WIZARD[c]:
            total += 0.93 if wiz_mine == 1 else 0.97  # an earlier Wizard of someone else may beat it
            continue
        suit, rank = SUIT_OF[c], RANK_OF[c]
        higher = sum(1 for k in range(rank + 1, 14) if cd.card(suit, k) not in mine)
        trump_out = 0 if trump < 0 else 13 - sum(1 for h in hand if SUIT_OF[h] == trump)
        if suit == trump:
            stronger = wiz_out + higher
        else:
            # a trump only matters when the opponent has none of this suit left
            suit_out = 13 - sum(1 for h in hand if SUIT_OF[h] == suit)
            void = (1 - suit_out / max(unseen, 1)) ** r
            stronger = wiz_out + higher + trump_out * void
        total += (1 - min(stronger, unseen) / max(unseen, 1)) ** (others * 1.15)
    return total


@functools.cache
def _mean_estimate(n: int, r: int, with_trump_card: bool) -> float:
    """What `estimate` gives an average hand of `r` cards at an `n`-player table (the same deals every time)."""
    rng = random.Random(n * 100 + r)
    total = 0.0
    samples = 120
    for _ in range(samples):
        deck = list(range(N_CARDS))
        rng.shuffle(deck)
        hand = deck[:r]
        trump = -1
        if with_trump_card and not IS_WIZARD[deck[r * n]] and not IS_JESTER[deck[r * n]]:
            trump = SUIT_OF[deck[r * n]]
        total += estimate(hand, trump, n, r, 1 if with_trump_card else 0)
    return max(total / samples, 1e-6)


def worth(hand: list[int], trump: int, n: int, r: int, seen: int = 0) -> float:
    """`estimate`, scaled so that an average hand is worth r / n tricks (the tricks of a round are shared out between
    the players): the number to compare with a bid."""
    return estimate(hand, trump, n, r, seen) * (r / n) / _mean_estimate(n, r, bool(seen) and r * n < N_CARDS)


# ---------------------------------------------------------------------- the card policy of the playouts
def pick(hand: list[int], trick: list[tuple[int, int]], trump: int, need: int) -> int:
    """A quick, sensible card for a player who wants `need` more tricks (<= 0: wants none)."""
    if not trick:
        led = -2
        legal = hand
    else:
        led = -1
        for _, c in trick:
            if not IS_JESTER[c]:
                led = SUIT_OF[c]
                break
        if led >= 0 and any(SUIT_OF[c] == led for c in hand):
            legal = [c for c in hand if SUIT_OF[c] == led or SUIT_OF[c] < 0]
        else:
            legal = hand
    if len(legal) == 1:
        return legal[0]
    want = need > 0
    tkey = trump + 1
    if led == -2:  # leading
        if want:
            best, bk = legal[0], -1
            for c in legal:
                k = KEY[SUIT_OF[c] + 1][tkey][c] if SUIT_OF[c] >= 0 else 1000
                if k > bk:
                    best, bk = c, k
            return best
        best, bk = legal[0], 10**6
        for c in legal:
            k = -1 if IS_JESTER[c] else (KEY[SUIT_OF[c] + 1][tkey][c] if SUIT_OF[c] >= 0 else 1000)
            if k < bk:
                best, bk = c, k
        return best
    # following: what must a card beat?
    open_lead = led == -1 and all(IS_JESTER[c] for _, c in trick)  # nothing but Jesters so far: my card sets the suit
    key = KEY[led + 1][tkey]
    best_key = 0 if open_lead else max(key[c] for _, c in trick)
    winners: list[tuple[int, int]] = []
    losers: list[tuple[int, int]] = []
    for c in legal:
        k = KEY[SUIT_OF[c] + 1][tkey][c] if open_lead and SUIT_OF[c] >= 0 else key[c]
        (winners if k > best_key else losers).append((k, c))
    if want:
        if winners:
            return min(winners)[1]
        return min(losers)[1]
    if losers:
        return max(losers)[1]
    return min(winners)[1]


# ---------------------------------------------------------------------- playouts
def playout(
    hands: list[list[int]],
    trick: list[tuple[int, int]],
    nxt: int,
    won: list[int],
    bids: list[int],
    trump: int,
    first: int | None = None,
) -> list[int]:
    """Play the rest of the round (the hands are used up, `won` is updated and returned). `nxt` plays next into
    `trick`; `first`, if given, is a card `nxt` has to play (the move being tried)."""
    n = len(hands)
    while True:
        while len(trick) < n:
            h = hands[nxt]
            if first is not None:
                c, first = first, None
            else:
                c = pick(h, trick, trump, bids[nxt] - won[nxt])
            h.remove(c)
            trick.append((nxt, c))
            nxt = (nxt + 1) % n
        nxt = trick[cd.trick_winner(trick, trump)][0]
        won[nxt] += 1
        trick = []
        if not hands[nxt]:
            return won


# ---------------------------------------------------------------------- what the others may hold
def voids(n: int, past: list[list[tuple[int, int]]], trick: list[tuple[int, int]]) -> list[set[int]]:
    """For each seat, the suits it has shown not to have (it played another colour than the one led)."""
    out: list[set[int]] = [set() for _ in range(n)]
    for plays in [*past, trick]:
        led = cd.led_suit(plays)
        if led < 0:
            continue
        started = False
        for seat, c in plays:
            if started and SUIT_OF[c] >= 0 and SUIT_OF[c] != led:
                out[seat].add(led)
            if not IS_JESTER[c]:
                started = True
    return out


def deal_unseen(
    rng: random.Random, unseen: list[int], sizes: dict[int, int], void: list[set[int]]
) -> dict[int, list[int]]:
    """Deal `unseen` cards out to the other seats (`sizes`: seat -> hand size), keeping away from suits a seat has
    shown it lacks. The most restricted seats choose first."""
    avail = list(unseen)
    rng.shuffle(avail)
    out: dict[int, list[int]] = {}
    for seat in sorted(sizes, key=lambda s: -len(void[s])):
        k = sizes[seat]
        bad = void[seat]
        take = [c for c in avail if SUIT_OF[c] not in bad][:k]
        if len(take) < k:  # cannot happen in a legal game, but never fail on it
            take += [c for c in avail if c not in take][: k - len(take)]
        out[seat] = take
        taken = set(take)
        avail = [c for c in avail if c not in taken]
    return out


def likelihood(hand: list[int], bid: int, trump: int, n: int, r: int, seen: int) -> float:
    """How plausible it is that a player holding `hand` said `bid` (a soft rule of thumb used to weigh the worlds)."""
    sigma = 0.9 + 0.12 * r
    d = worth(hand, trump, n, r, seen) - bid
    return math.exp(-0.5 * (d / sigma) ** 2)
