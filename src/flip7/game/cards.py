"""The 94 cards of Flip 7 as ints, and what each one is.

79 Number cards (one 0, one 1, two 2s … twelve 12s), 6 Score Modifiers (+2 +4 +6 +8 +10 ×2, one each) and 9 Action cards
(three each of Freeze, Flip Three and Second Chance).

    0 … 78    Number cards, grouped by value: 0 is card 0, the 1 is card 1, the 2s are 2–3, the 3s are 4–6 …
    79 … 84   +2, +4, +6, +8, +10, ×2
    85 … 87   Freeze        88 … 90   Flip Three        91 … 93   Second Chance
"""

from __future__ import annotations

N_CARDS = 94
FLIP_TARGET = 7  # unique Number cards that end the round
FLIP_BONUS = 15
WIN_SCORE = 200

NUMBER = "number"
PLUS = "plus"
TIMES = "times"
FREEZE = "freeze"
FLIP3 = "flip3"
CHANCE = "chance"

KIND: list[str] = []
VALUE: list[int] = []  # a Number card's number, a Modifier's amount (×2: 2), 0 for Action cards
for _v in range(13):
    for _ in range(max(1, _v)):
        KIND.append(NUMBER)
        VALUE.append(_v)
for _amount in (2, 4, 6, 8, 10):
    KIND.append(PLUS)
    VALUE.append(_amount)
KIND.append(TIMES)
VALUE.append(2)
for _k in (FREEZE, FLIP3, CHANCE):
    for _ in range(3):
        KIND.append(_k)
        VALUE.append(0)
assert len(KIND) == N_CARDS == len(VALUE)

FIRST_MOD = 79
FIRST_ACTION = 85

IS_NUMBER = [k == NUMBER for k in KIND]
IS_MODIFIER = [k in (PLUS, TIMES) for k in KIND]
IS_ACTION = [k in (FREEZE, FLIP3, CHANCE) for k in KIND]

# One name per distinct card, for logs and the rule book ("7", "+4", "×2", "Freeze" …).
LABELS = [str(v) for v in range(13)] + ["+2", "+4", "+6", "+8", "+10", "×2", "Freeze", "Flip Three", "Second Chance"]
TYPE_OF: list[int] = []  # card id -> index into LABELS (equal cards share a type)
for _c in range(N_CARDS):
    if KIND[_c] == NUMBER:
        TYPE_OF.append(VALUE[_c])
    elif _c < FIRST_ACTION:
        TYPE_OF.append(13 + _c - FIRST_MOD)
    else:
        TYPE_OF.append(19 + (_c - FIRST_ACTION) // 3)
N_TYPES = len(LABELS)
COUNT_OF_TYPE = [TYPE_OF.count(t) for t in range(N_TYPES)]
FIRST_OF_TYPE = [TYPE_OF.index(t) for t in range(N_TYPES)]


def name(card: int) -> str:
    return LABELS[TYPE_OF[card]]


def line_score(numbers: list[int], plus: int, times: bool, flip7: bool) -> int:
    """What a line of cards is worth: the Number cards, doubled by ×2, plus the +N cards, plus 15 for a Flip 7.
    (The ×2 doubles only the Number cards, never the +N cards; with no Number card it is worth nothing.)"""
    total = sum(VALUE[c] for c in numbers)
    if times:
        total *= 2
    return total + plus + (FLIP_BONUS if flip7 else 0)
