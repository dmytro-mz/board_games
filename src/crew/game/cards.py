"""The 40 playing cards: four colours with the values 1-9 and the submarines 1-4 (the trumps).

A card is an int 0..39. Colour cards are `suit * 9 + value - 1` (suits blue, green, pink, yellow); the submarines
are 36..39 (value 1..4). Everything else (hands, tricks, task sets) is built from these ints.
"""

from __future__ import annotations

BLUE, GREEN, PINK, YELLOW, SUB = range(5)
COLOURS = (BLUE, GREEN, PINK, YELLOW)
SUIT_NAMES = ("blue", "green", "pink", "yellow", "submarine")
N_CARDS = 40
SUB1, SUB2, SUB3, SUB4 = 36, 37, 38, 39  # the captain holds SUB4

SUIT: tuple[int, ...] = tuple(c // 9 if c < 36 else SUB for c in range(N_CARDS))
VALUE: tuple[int, ...] = tuple(c % 9 + 1 if c < 36 else c - 35 for c in range(N_CARDS))
SUBS = frozenset(range(36, 40))


def card(suit: int, value: int) -> int:
    if suit == SUB:
        assert 1 <= value <= 4
        return 35 + value
    assert 1 <= value <= 9
    return suit * 9 + value - 1


def name(c: int) -> str:
    return f"{SUIT_NAMES[SUIT[c]]} {VALUE[c]}"


def cards_of(suit: int) -> list[int]:
    return list(range(36, 40)) if suit == SUB else list(range(suit * 9, suit * 9 + 9))


def trick_winner(plays: list[tuple[int, int]]) -> int:
    """The seat that wins a trick of `(seat, card)` plays in playing order: the highest submarine if there is one,
    else the highest card of the suit that was led."""
    led = SUIT[plays[0][1]]
    best_seat, best = plays[0]
    best_key = (SUIT[best] == SUB, SUIT[best] == led, VALUE[best])
    for seat, c in plays[1:]:
        key = (SUIT[c] == SUB, SUIT[c] == led, VALUE[c])
        if key > best_key:
            best_seat, best_key = seat, key
    return best_seat


def legal(hand: list[int] | tuple[int, ...] | set[int], led: int | None) -> list[int]:
    """The cards a player may play: the led suit if they hold it, anything otherwise."""
    if led is None:
        return sorted(hand)
    follow = [c for c in hand if SUIT[c] == led]
    return sorted(follow or hand)
