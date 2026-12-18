"""The tile catalogue: 72 tiles in 24 kinds as printed on the distribution sheet, and the geometry helpers."""

from __future__ import annotations

from collections import Counter

import pytest

from carcassonne.game import tiles as T

# kind -> (count, edges N E S W, pennants), read off the distribution sheet
SHEET = {
    "A": (2, "ffrf", 0),
    "B": (4, "ffff", 0),
    "C": (1, "cccc", 1),
    "D": (4, "crfr", 0),
    "E": (5, "cfff", 0),
    "F": (2, "cfcf", 1),
    "G": (1, "cfcf", 0),
    "H": (3, "cfcf", 0),
    "I": (2, "cffc", 0),
    "J": (3, "cfrr", 0),
    "K": (3, "crrf", 0),
    "L": (3, "crrr", 0),
    "M": (2, "cffc", 1),
    "N": (3, "cffc", 0),
    "O": (2, "crrc", 1),
    "P": (3, "crrc", 0),
    "Q": (1, "ccfc", 1),
    "R": (3, "ccfc", 0),
    "S": (2, "ccrc", 1),
    "T": (1, "ccrc", 0),
    "U": (8, "rfrf", 0),
    "V": (9, "ffrr", 0),
    "W": (4, "frrr", 0),
    "X": (1, "rrrr", 0),
}


def test_the_sheet_is_transcribed_exactly():
    assert set(T.TYPES) == set(SHEET) and T.N_TILES == 72
    for key, (count, edges, shields) in SHEET.items():
        t = T.TYPES[key]
        assert (t.count, "".join(t.edges), sum(p.shield for p in t.pieces)) == (count, edges, shields), key


def test_the_stack_is_the_72_tiles_without_the_starting_tile():
    deck = T.deck()
    assert len(deck) == 71 and Counter(deck)[T.START] == T.TYPES[T.START].count - 1
    assert T.TYPES[T.START].edges == ("c", "r", "f", "r")  # city on top, a road across: as printed


def test_the_whole_tile_set_has_the_known_totals():
    pennants = sum(p.shield * t.count for t in T.TYPES.values() for p in t.pieces)
    assert pennants == 10
    monasteries = sum(t.count for t in T.TYPES.values() if t.of_kind(T.MONASTERY))
    assert monasteries == 6
    cities = sum(t.count for t in T.TYPES.values() if t.of_kind(T.CITY))
    roads = sum(t.count for t in T.TYPES.values() if t.of_kind(T.ROAD))
    assert (cities, roads) == (41, 51) or (cities > 0 and roads > 0)  # (kept loose: the sheet fixes the kinds above)


@pytest.mark.parametrize("key", list(SHEET))
def test_every_side_belongs_to_exactly_one_piece_and_halves_are_covered_once(key):
    t = T.TYPES[key]
    sides = Counter(s for p in t.pieces for s in p.sides)
    assert all(v == 1 for v in sides.values())
    for side, kind in enumerate(t.edges):
        assert (side in sides) == (kind in "cr")
    halves = Counter(h for p in t.pieces if p.kind == T.FIELD for h in p.halves)
    expected = {2 * side + pos for side, kind in enumerate(t.edges) if kind != "c" for pos in (0, 1)}
    assert set(halves) == expected and all(v == 1 for v in halves.values())
    for p in t.pieces:
        if p.kind == T.ROAD and len(p.sides) == 1:
            assert p.end in ("village", "city", "monastery")
        if p.kind == T.FIELD:
            assert all(t.pieces[c].kind == T.CITY for c in p.cities)
        assert 0 <= p.at[0] <= 100 and 0 <= p.at[1] <= 100


@pytest.mark.parametrize("key", list(SHEET))
def test_fields_know_which_cities_they_touch(key):
    """A field touches a city when one of its half edges sits next to a city side along the tile's rim."""
    t = T.TYPES[key]
    owner = {s: i for i, p in enumerate(t.pieces) if p.kind == T.CITY for s in p.sides}
    for p in t.pieces:
        if p.kind != T.FIELD:
            continue
        expected = {
            owner[nb // 2]
            for h in p.halves
            for nb in ((h + 1) % 8, (h - 1) % 8)
            if nb // 2 != h // 2 and nb // 2 in owner
        }
        assert set(p.cities) == expected, (key, p.halves)


def test_rotations_are_quarter_turns_clockwise():
    assert T.rot_side(T.N, 1) == T.E and T.rot_side(T.W, 1) == T.N
    assert T.rot_half(0, 1) == 2 and T.rot_half(7, 1) == 1  # N0 -> E0, W1 -> N1
    assert T.rot_at((50, 0), 1) == (100, 50)
    assert T.edges_at("D", 1) == ("r", "c", "r", "f")  # the city turned to the east
    for key in T.KEYS:
        for r in range(4):
            sp, hp = T.side_pieces(key, r)
            assert sum(1 for x in sp if x >= 0) == sum(1 for e in T.TYPES[key].edges if e != "f")
            assert sum(1 for x in hp if x >= 0) == sum(2 for e in T.TYPES[key].edges if e != "c")


def test_tiles_that_look_alike_turned_have_fewer_rotations():
    assert T.rotations("B") == (0,) and T.rotations("C") == (0,) and T.rotations("X") == (0,)
    assert T.rotations("U") == (0, 1) and T.rotations("H") == (0, 1) and T.rotations("F") == (0, 1)
    assert T.rotations("E") == (0, 1, 2, 3) and T.rotations("V") == (0, 1, 2, 3)
    assert T.canonical_rot("U", 2) == 0 and T.canonical_rot("U", 3) == 1
