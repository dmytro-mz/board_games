"""The 60 cards of Wizard: four colours of 1-13, four Wizards, four Jesters.

A card is an int 0..59: 0..51 are number cards (`suit * 13 + rank - 1`), 52..55 Wizards, 56..59 Jesters. Everything the
rules need to know about a card is looked up in the tables below, which keeps the engine and the bots' playouts quick.
"""

from __future__ import annotations

SUITS = ("red", "yellow", "green", "blue")
N_CARDS = 60
WIZARD0 = 52
JESTER0 = 56
WIZARDS = tuple(range(52, 56))
JESTERS = tuple(range(56, 60))

SUIT_OF: tuple[int, ...] = tuple(c // 13 if c < 52 else -1 for c in range(N_CARDS))  # -1: Wizards and Jesters
RANK_OF: tuple[int, ...] = tuple(c % 13 + 1 if c < 52 else 0 for c in range(N_CARDS))
IS_WIZARD: tuple[bool, ...] = tuple(52 <= c < 56 for c in range(N_CARDS))
IS_JESTER: tuple[bool, ...] = tuple(c >= 56 for c in range(N_CARDS))


def card(suit: int, rank: int) -> int:
    return suit * 13 + rank - 1


def name(c: int) -> str:
    if IS_WIZARD[c]:
        return "Wizard"
    if IS_JESTER[c]:
        return "Jester"
    return f"{SUITS[SUIT_OF[c]]} {RANK_OF[c]}"


def _keys() -> list[list[list[int]]]:
    """KEY[led + 1][trump + 1][card]: how strong a card is in a trick with that led suit (-1: none) and trump.

    A Wizard beats everything (the first one played wins, so a later one must not beat an earlier one: callers compare
    with `>`), a trump beats the led suit, the led suit beats everything else; Jesters and off-suit cards are 0 and 1.
    """
    table = []
    for led in range(-1, 4):
        by_trump = []
        for trump in range(-1, 4):
            row = []
            for c in range(N_CARDS):
                if IS_WIZARD[c]:
                    row.append(1000)
                elif IS_JESTER[c]:
                    row.append(0)
                elif SUIT_OF[c] == trump:
                    row.append(100 + RANK_OF[c])
                elif SUIT_OF[c] == led:
                    row.append(RANK_OF[c])
                else:
                    row.append(1)
            by_trump.append(row)
        table.append(by_trump)
    return table


KEY = _keys()


def led_suit(trick: list[tuple[int, int]]) -> int:
    """The suit to follow: that of the first number card played (Jesters are null), none if a Wizard came first."""
    for _, c in trick:
        if IS_JESTER[c]:
            continue
        return SUIT_OF[c]  # a Wizard is -1: nothing to follow
    return -1


def trick_winner(trick: list[tuple[int, int]], trump: int) -> int:
    """The index (in `trick`) of the winning play. The first Wizard wins; else the highest trump; else the highest card
    of the led suit; a trick of Jesters only is won by the first Jester."""
    key = KEY[led_suit(trick) + 1][trump + 1]
    best, best_key = 0, -1
    for i, (_, c) in enumerate(trick):
        k = key[c]
        if k > best_key:
            best, best_key = i, k
    return best


def legal_cards(hand: list[int], trick: list[tuple[int, int]]) -> list[int]:
    """The cards of `hand` that may be played now: follow the led suit if you can; Wizards and Jesters always go."""
    led = led_suit(trick)
    if led < 0 or not any(SUIT_OF[c] == led for c in hand):
        return list(hand)
    return [c for c in hand if SUIT_OF[c] == led or SUIT_OF[c] < 0]


def points(bid: int, took: int) -> int:
    """20 for an exact bid plus 10 a trick; otherwise -10 for every trick over or under."""
    return 20 + 10 * took if bid == took else -10 * abs(bid - took)
