"""The cards of Schadenfreude: four suits of twelve (−3, −2, −1, 1…9) and two Wild cards, the Jesters (0 and 10).

A card is an int 0..49: suit * 12 + index (suits dagger, potion, helm, axe; index 0..11 is the rank −3, −2, −1, 1…9),
48 is the Wild 0 and 49 the Wild 10. Everything the rules need to know about a card is looked up in the tables below.
Three players use 38 cards: the ranks −2, −1 and 9 are taken out of every suit.
"""

from __future__ import annotations

SUITS = ("dagger", "potion", "helm", "axe")
SUIT_RANKS = (-3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9)
N_CARDS = 50
WILDS = (48, 49)
TARGET = 40

SUIT_OF: tuple[int, ...] = tuple(c // 12 if c < 48 else -1 for c in range(N_CARDS))  # -1: a Wild
RANK_OF: tuple[int, ...] = tuple(SUIT_RANKS[c % 12] if c < 48 else (0 if c == 48 else 10) for c in range(N_CARDS))
IS_WILD: tuple[bool, ...] = tuple(c >= 48 for c in range(N_CARDS))
REMOVED_AT_3 = (-2, -1, 9)  # the ranks taken out of every suit with three players


def card(suit: int, rank: int) -> int:
    return suit * 12 + SUIT_RANKS.index(rank)


def name(c: int) -> str:
    return f"Wild {RANK_OF[c]}" if IS_WILD[c] else f"{SUITS[SUIT_OF[c]]} {RANK_OF[c]}"


def deck_for(n: int) -> list[int]:
    """The cards in play: all 50 with four or five players, 38 with three."""
    if n == 3:
        return [c for c in range(N_CARDS) if IS_WILD[c] or RANK_OF[c] not in REMOVED_AT_3]
    return list(range(N_CARDS))


def hand_size(n: int) -> int:
    """Cards each player is dealt: 12 with three or four players, 10 with five."""
    return 10 if n == 5 else 12


def led_suit(trick: list[tuple[int, int]]) -> int:
    """The suit to follow: that of the first card that is not a Wild (−1 while only Wilds, or nothing, were played)."""
    for _, c in trick:
        if not IS_WILD[c]:
            return SUIT_OF[c]
    return -1


def legal_cards(hand: list[int], trick: list[tuple[int, int]]) -> list[int]:
    """The cards of `hand` that may be played now: follow the suit led if you can (a Wild always follows)."""
    led = led_suit(trick)
    if led < 0 or not any(SUIT_OF[c] == led for c in hand):
        return list(hand)
    return [c for c in hand if SUIT_OF[c] == led or IS_WILD[c]]


def in_lead(c: int, led: int) -> bool:
    """A card counts for the trick if it follows the suit led; a Wild always does."""
    return IS_WILD[c] or SUIT_OF[c] == led


def trick_winner(trick: list[tuple[int, int]]) -> int:
    """The index (in `trick`) of the winning play: the second highest card of the suit led (Wilds count as that suit).
    A lone card of the suit wins."""
    led = led_suit(trick)
    ranked = sorted(((RANK_OF[c], i) for i, (_, c) in enumerate(trick) if in_lead(c, led)), reverse=True)
    return ranked[0][1] if len(ranked) == 1 else ranked[1][1]


def winners_of(scores: list[int]) -> list[int]:
    """Who wins when the game has ended: the highest score at or below 40, if one player has it alone; a tie there
    loses and the next highest score at or below 40 is looked at in turn. No player (empty list) if nobody is left."""
    levels = sorted({s for s in scores if s <= TARGET}, reverse=True)
    for level in levels:
        holders = [i for i, s in enumerate(scores) if s == level]
        if len(holders) == 1:
            return holders
    return []


def standings(scores: list[int]) -> list[int]:
    """All seats best first: the winner, then those at or below 40 by score, then the busted, the least over first."""
    win = winners_of(scores)
    return sorted(range(len(scores)), key=lambda i: (i not in win, scores[i] > TARGET, abs(TARGET - scores[i]), i))
