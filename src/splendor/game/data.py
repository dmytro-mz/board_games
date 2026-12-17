"""Every component of Splendor: the 90 development cards and the 10 noble tiles.

The card list comes from the owner's card list (`Splendor_Card_List_with_Pics.pdf`: colour, prestige points and the
cost in the five gems) and was checked against the A5 card sheet (`Splendor_Cards_A5_V1.1.pdf`: level, colour, points
and the cost of every card). The level of a card is not printed in the card list; it follows from the sheet:
level 1 holds the 0-point cards and the 1-point card that costs four of one gem, level 2 the other 1-point cards,
the 2-point cards and the 3-point card that costs six of one gem, level 3 the rest (3, 4 and 5 points).

Gems are the integers 0..4 = diamond (white), sapphire (blue), emerald (green), ruby (red), onyx (black), the order
of the rulebook's reference card; `GOLD` (5) is the joker.
"""

from __future__ import annotations

GEMS = ("white", "blue", "green", "red", "black")
GEM_NAMES = ("diamond", "sapphire", "emerald", "ruby", "onyx")
GOLD = 5
N_GEMS = 5

# (level, bonus gem, prestige points, cost in white, blue, green, red, black)
CARDS: tuple[tuple[int, int, int, tuple[int, int, int, int, int]], ...] = (
    # level 1
    (1, 0, 0, (0, 0, 0, 2, 1)),
    (1, 0, 0, (0, 1, 1, 1, 1)),
    (1, 0, 0, (0, 1, 2, 1, 1)),
    (1, 0, 0, (0, 2, 2, 0, 0)),
    (1, 0, 0, (0, 2, 2, 0, 1)),
    (1, 0, 0, (0, 3, 0, 0, 0)),
    (1, 0, 0, (3, 1, 0, 0, 1)),
    (1, 0, 1, (0, 0, 4, 0, 0)),
    (1, 1, 0, (0, 0, 0, 0, 3)),
    (1, 1, 0, (0, 0, 2, 0, 2)),
    (1, 1, 0, (0, 1, 3, 1, 0)),
    (1, 1, 0, (1, 0, 0, 0, 2)),
    (1, 1, 0, (1, 0, 1, 1, 1)),
    (1, 1, 0, (1, 0, 1, 2, 1)),
    (1, 1, 0, (1, 0, 2, 2, 0)),
    (1, 1, 1, (0, 0, 0, 4, 0)),
    (1, 2, 0, (0, 0, 0, 3, 0)),
    (1, 2, 0, (0, 1, 0, 2, 2)),
    (1, 2, 0, (0, 2, 0, 2, 0)),
    (1, 2, 0, (1, 1, 0, 1, 1)),
    (1, 2, 0, (1, 1, 0, 1, 2)),
    (1, 2, 0, (1, 3, 1, 0, 0)),
    (1, 2, 0, (2, 1, 0, 0, 0)),
    (1, 2, 1, (0, 0, 0, 0, 4)),
    (1, 3, 0, (0, 2, 1, 0, 0)),
    (1, 3, 0, (1, 0, 0, 1, 3)),
    (1, 3, 0, (1, 1, 1, 0, 1)),
    (1, 3, 0, (2, 0, 0, 2, 0)),
    (1, 3, 0, (2, 0, 1, 0, 2)),
    (1, 3, 0, (2, 1, 1, 0, 1)),
    (1, 3, 0, (3, 0, 0, 0, 0)),
    (1, 3, 1, (4, 0, 0, 0, 0)),
    (1, 4, 0, (0, 0, 1, 3, 1)),
    (1, 4, 0, (0, 0, 2, 1, 0)),
    (1, 4, 0, (0, 0, 3, 0, 0)),
    (1, 4, 0, (1, 1, 1, 1, 0)),
    (1, 4, 0, (1, 2, 1, 1, 0)),
    (1, 4, 0, (2, 0, 2, 0, 0)),
    (1, 4, 0, (2, 2, 0, 1, 0)),
    (1, 4, 1, (0, 4, 0, 0, 0)),
    # level 2
    (2, 0, 1, (0, 0, 3, 2, 2)),
    (2, 0, 1, (2, 3, 0, 3, 0)),
    (2, 0, 2, (0, 0, 0, 5, 0)),
    (2, 0, 2, (0, 0, 0, 5, 3)),
    (2, 0, 2, (0, 0, 1, 4, 2)),
    (2, 0, 3, (6, 0, 0, 0, 0)),
    (2, 1, 1, (0, 2, 2, 3, 0)),
    (2, 1, 1, (0, 2, 3, 0, 3)),
    (2, 1, 2, (0, 5, 0, 0, 0)),
    (2, 1, 2, (2, 0, 0, 1, 4)),
    (2, 1, 2, (5, 3, 0, 0, 0)),
    (2, 1, 3, (0, 6, 0, 0, 0)),
    (2, 2, 1, (2, 3, 0, 0, 2)),
    (2, 2, 1, (3, 0, 2, 3, 0)),
    (2, 2, 2, (0, 0, 5, 0, 0)),
    (2, 2, 2, (0, 5, 3, 0, 0)),
    (2, 2, 2, (4, 2, 0, 0, 1)),
    (2, 2, 3, (0, 0, 6, 0, 0)),
    (2, 3, 1, (0, 3, 0, 2, 3)),
    (2, 3, 1, (2, 0, 0, 2, 3)),
    (2, 3, 2, (0, 0, 0, 0, 5)),
    (2, 3, 2, (1, 4, 2, 0, 0)),
    (2, 3, 2, (3, 0, 0, 0, 5)),
    (2, 3, 3, (0, 0, 0, 6, 0)),
    (2, 4, 1, (3, 0, 3, 0, 2)),
    (2, 4, 1, (3, 2, 2, 0, 0)),
    (2, 4, 2, (0, 0, 5, 3, 0)),
    (2, 4, 2, (0, 1, 4, 2, 0)),
    (2, 4, 2, (5, 0, 0, 0, 0)),
    (2, 4, 3, (0, 0, 0, 0, 6)),
    # level 3
    (3, 0, 3, (0, 3, 3, 5, 3)),
    (3, 0, 4, (0, 0, 0, 0, 7)),
    (3, 0, 4, (3, 0, 0, 3, 6)),
    (3, 0, 5, (3, 0, 0, 0, 7)),
    (3, 1, 3, (3, 0, 3, 3, 5)),
    (3, 1, 4, (6, 3, 0, 0, 3)),
    (3, 1, 4, (7, 0, 0, 0, 0)),
    (3, 1, 5, (7, 3, 0, 0, 0)),
    (3, 2, 3, (5, 3, 0, 3, 3)),
    (3, 2, 4, (0, 7, 0, 0, 0)),
    (3, 2, 4, (3, 6, 3, 0, 0)),
    (3, 2, 5, (0, 7, 3, 0, 0)),
    (3, 3, 3, (3, 5, 3, 0, 3)),
    (3, 3, 4, (0, 0, 7, 0, 0)),
    (3, 3, 4, (0, 3, 6, 3, 0)),
    (3, 3, 5, (0, 0, 7, 3, 0)),
    (3, 4, 3, (3, 3, 5, 3, 0)),
    (3, 4, 4, (0, 0, 0, 7, 0)),
    (3, 4, 4, (0, 0, 3, 6, 3)),
    (3, 4, 5, (0, 0, 0, 7, 3)),
)

# Noble tiles (3 prestige points each): the bonuses (white, blue, green, red, black) a player needs.
NOBLES: tuple[tuple[int, int, int, int, int], ...] = (
    (3, 3, 0, 0, 3),  # diamond, sapphire, onyx
    (0, 3, 3, 3, 0),  # sapphire, emerald, ruby
    (3, 0, 0, 3, 3),  # diamond, ruby, onyx
    (0, 0, 4, 4, 0),  # emerald, ruby
    (0, 4, 4, 0, 0),  # sapphire, emerald
    (0, 0, 0, 4, 4),  # ruby, onyx
    (4, 0, 0, 0, 4),  # diamond, onyx
    (3, 3, 3, 0, 0),  # diamond, sapphire, emerald
    (0, 0, 3, 3, 3),  # emerald, ruby, onyx
    (4, 4, 0, 0, 0),  # diamond, sapphire
)
NOBLE_POINTS = 3

CARD_LEVEL = tuple(c[0] for c in CARDS)
CARD_BONUS = tuple(c[1] for c in CARDS)
CARD_POINTS = tuple(c[2] for c in CARDS)
CARD_COST = tuple(c[3] for c in CARDS)
BY_LEVEL: tuple[tuple[int, ...], ...] = tuple(tuple(i for i, c in enumerate(CARDS) if c[0] == lv) for lv in (1, 2, 3))
