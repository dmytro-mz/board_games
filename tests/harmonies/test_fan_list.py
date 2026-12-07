"""The Animal cards against the published card list (the picture the owner supplied: every habitat drawn as tokens).

The list is written here in screen terms, as it is drawn: each cell is (column, row in half hexes, stack bottom first)
and the cube's cell is marked. Letters: B blue, G gray, N brown, E green, Y yellow, R red. A red stack "RR" is a
Building (any base). A card may be turned to any of the six orientations, so a card and its list entry are compared
as shapes.
"""

from __future__ import annotations

import pytest

from harmonies.game.cards import ANIMALS

LETTERS = {"B": "blue", "G": "gray", "N": "brown", "E": "green", "Y": "yellow", "R": "red"}

# key: (points, ((col, half_row, stack, is_cube), ...))
FAN: dict[str, tuple[tuple[int, ...], tuple[tuple[int, int, str, bool], ...]]] = {
    "alligator": ((4, 9, 15), ((0, 0, "NNE", 0), (1, 1, "B", 0), (2, 2, "B", 1))),
    "manta": ((4, 10, 16), ((0, 0, "G", 0), (0, 2, "G", 0), (1, 1, "B", 1))),
    "fish": ((3, 6, 10, 16), ((0, 0, "GGG", 0), (1, 1, "B", 1))),
    "otter": ((5, 10, 16), ((0, 0, "E", 0), (1, 1, "E", 0), (2, 2, "B", 1))),
    "frog": ((2, 4, 6, 10, 15), ((0, 0, "E", 0), (1, 1, "B", 1))),
    "duck": ((2, 4, 8, 13), ((0, 0, "RR", 0), (1, 1, "B", 1))),
    "flamingo": ((4, 10, 16), ((0, 0, "Y", 0), (0, 2, "Y", 0), (1, 1, "B", 1))),
    "gecko": ((5, 10, 16), ((0, 0, "Y", 0), (1, 1, "Y", 0), (2, 2, "RR", 1))),
    "shrew": ((5, 10, 17), ((0, 0, "Y", 0), (1, -1, "RR", 1), (2, 0, "Y", 0))),
    "peacock": ((5, 10, 17), ((0, 0, "B", 0), (1, -1, "RR", 1), (2, 0, "B", 0))),
    "squirrel": ((4, 9, 15), ((0, 0, "NNE", 0), (1, 1, "RR", 1))),
    "hedgehog": ((5, 12), ((0, 0, "NE", 0), (0, 2, "NE", 0), (1, 1, "RR", 1))),
    "bumblebee": ((8, 18), ((0, 1, "Y", 0), (1, 0, "NE", 1), (1, 2, "Y", 0), (2, 1, "Y", 0))),
    "brownbear": ((5, 11), ((0, 0, "GG", 0), (0, 2, "GG", 0), (1, 1, "E", 1))),
    "rabbit": ((5, 10, 17), ((0, 0, "RR", 0), (1, 1, "E", 0), (2, 2, "E", 1))),
    "parrot": ((4, 9, 14), ((0, 0, "B", 0), (0, 2, "B", 0), (1, 1, "NE", 1))),
    "warthog": ((4, 8, 13), ((0, 0, "RR", 0), (1, 1, "NE", 1))),
    "koala": ((3, 6, 10, 15), ((0, 0, "E", 0), (1, 1, "NE", 1))),
    "wolf": ((4, 10, 16), ((0, 0, "Y", 0), (0, 2, "Y", 0), (1, 1, "NNE", 1))),
    "kingfisher": ((5, 11, 18), ((0, 0, "B", 0), (1, -1, "NNE", 1), (2, 0, "B", 0))),
    "penguin": ((4, 10, 16), ((0, 0, "B", 0), (1, -1, "G", 1), (2, 0, "B", 0))),
    "bat": ((3, 6, 10, 15), ((0, 0, "NNE", 0), (1, 1, "G", 1))),
    "fennec": ((4, 9, 16), ((0, 0, "Y", 0), (1, 1, "G", 0), (2, 2, "G", 1))),
    "monkey": ((5, 11), ((0, 0, "B", 0), (0, 2, "B", 0), (1, 1, "GG", 1))),
    "falcon": ((5, 11), ((0, 0, "Y", 0), (1, 1, "GGG", 1))),
    "meerkat": ((2, 5, 9, 14), ((0, 0, "Y", 0), (1, 1, "G", 1))),
    "raven": ((4, 9), ((0, 0, "RR", 0), (1, -1, "Y", 1), (2, 0, "RR", 0))),
    "alpaca": ((5, 12), ((0, 0, "GG", 0), (1, 1, "Y", 0), (2, 2, "Y", 1))),
    "arcticfox": ((5, 10, 17), ((0, 0, "NE", 0), (1, -1, "Y", 1), (2, 0, "NE", 0))),
    "raccoon": ((6, 12), ((0, 1, "B", 0), (1, 0, "Y", 1), (1, 2, "B", 0), (2, 1, "B", 0))),
    "ladybug": ((2, 5, 8, 12, 17), ((0, 0, "E", 0), (1, 1, "Y", 1))),
    "panther": ((5, 11), ((0, 0, "NE", 0), (1, 1, "NE", 0), (2, 2, "Y", 1))),
}


def stack_of(letters: str) -> tuple[str, ...]:
    if letters == "RR":  # a Building: a red token on any base
        return ("*", "red")
    return tuple(LETTERS[ch] for ch in letters)


def turn(q: int, r: int) -> tuple[int, int]:
    return -r, q + r


def shape(cells: list[tuple[int, int, tuple[str, ...]]]) -> tuple:
    """The cells as a set that does not depend on the orientation: the smallest of the six turns."""
    best = None
    for _ in range(6):
        cells = [(*turn(q, r), st) for q, r, st in cells]
        key = tuple(sorted(cells))
        if best is None or key < best:
            best = key
    return best


def fan_shape(cells: tuple[tuple[int, int, str, bool], ...]) -> tuple:
    ((cx, cy),) = [(c, y) for c, y, _, cube in cells if cube]
    out = []
    for col, half, st, _ in cells:
        q = col - cx
        r = (half - cy - q) // 2
        assert (half - cy - q) % 2 == 0, "cells must sit on the hex grid"
        out.append((q, r, stack_of(st)))
    return shape(out)


def test_the_list_has_every_animal_once():
    assert set(FAN) == {c.key for c in ANIMALS}
    assert len(ANIMALS) == 32


@pytest.mark.parametrize("card", ANIMALS, ids=lambda c: c.name)
def test_card_matches_the_published_list(card):
    points, cells = FAN[card.key]
    assert card.points == points
    assert shape([(dq, dr, st) for dq, dr, st in card.pattern]) == fan_shape(cells)
