from __future__ import annotations

import itertools

from harmonies.game.board import can_stack, cube_targets, layout, placements, rotate, stack_could_grow, stack_matches
from harmonies.game.cards import ANIMALS


def test_the_two_boards():
    a, b = layout("A"), layout("B")
    assert len(a) == 23 and len(b) == 25
    for lay in (a, b):
        for i, nbs in enumerate(lay.neighbors):
            assert 2 <= len(nbs) <= 6
            assert all(i in lay.neighbors[j] for j in nbs), "neighbours are mutual"
    cols_a = sorted(sum(1 for q, _ in a.cells if q == c) for c in range(5))
    assert cols_a == [4, 4, 5, 5, 5]
    cols_b = [sum(1 for q, _ in b.cells if q == c) for c in range(7)]
    assert cols_b == [4, 3, 4, 3, 4, 3, 4]


def test_rotation_is_six_steps():
    for q, r in itertools.product(range(-3, 4), repeat=2):
        assert rotate(q, r, 6) == (q, r)
        assert rotate(q, r, 3) == (-q, -r)
    seen = {rotate(1, 0, k) for k in range(6)}
    assert seen == {(1, 0), (0, 1), (-1, 1), (-1, 0), (0, -1), (1, -1)}


def test_stacking_rules():
    assert can_stack((), "blue") and can_stack((), "red")
    # trees
    assert can_stack(("brown",), "green") and can_stack(("brown", "brown"), "green") and can_stack(("brown",), "brown")
    assert not can_stack(("brown", "brown"), "brown")  # no fourth... and no three browns
    assert not can_stack(("brown", "brown", "green"), "green")
    assert not can_stack(("green",), "green") and not can_stack(("green",), "brown")
    # mountains
    assert can_stack(("gray",), "gray") and can_stack(("gray", "gray"), "gray")
    assert not can_stack(("gray", "gray", "gray"), "gray")
    # buildings: a red on a brown, gray or red, and nothing else
    for base in ("brown", "gray", "red"):
        assert can_stack((base,), "red")
    assert not can_stack(("yellow",), "red") and not can_stack(("blue",), "red") and not can_stack(("green",), "red")
    assert not can_stack(("brown", "red"), "red") and not can_stack(("gray", "gray"), "red")
    assert not can_stack(("red",), "gray") and not can_stack(("red", "red"), "brown")
    # water and fields never stack
    for c in ("blue", "yellow"):
        assert not any(can_stack((c,), other) for other in ("blue", "gray", "brown", "green", "yellow", "red"))


def test_pattern_matching_details():
    assert stack_matches(("gray", "red"), ("*", "red")) and stack_matches(("red", "red"), ("*", "red"))
    assert stack_matches(("brown", "red"), ("*", "red"))
    assert not stack_matches(("red",), ("*", "red")), "a lone red token is not a Building"
    assert not stack_matches(("yellow", "red"), ("*", "red"))
    assert stack_matches(("brown", "green"), ("brown", "green")) and not stack_matches(("green",), ("brown", "green"))
    assert stack_could_grow(("brown",), ("brown", "brown", "green")) and not stack_could_grow(
        ("gray",), ("brown", "green")
    )
    assert stack_could_grow((), ("blue",)) and not stack_could_grow(("blue", "x"), ("blue",))
    assert stack_could_grow(("gray",), ("*", "red"))


def _empty(side="A"):
    return [() for _ in range(len(layout(side)))]


def test_a_card_matches_in_any_orientation_and_the_cube_cell_must_be_free():
    lay = layout("A")
    shrew = next(c for c in ANIMALS if c.key == "shrew")
    stacks = _empty()
    # a red-on-gray Building with a yellow field on two of its sides, every way round
    for turns in range(6):
        stacks = _empty()
        b = lay.index[(2, 1)]
        stacks[b] = ("gray", "red")
        for dq, dr, st in shrew.pattern:
            if (dq, dr) == (0, 0):
                continue
            q, r = rotate(dq, dr, turns)
            stacks[lay.index[(2 + q, 1 + r)]] = st
        assert b in cube_targets("A", shrew.id, stacks, frozenset()), turns
        assert b not in cube_targets("A", shrew.id, stacks, frozenset({b})), "a cube already stands there"
    stacks[lay.index[(2, 1)]] = ("red",)  # a lone red token is not a Building
    assert lay.index[(2, 1)] not in cube_targets("A", shrew.id, stacks, frozenset())


def test_habitat_height_must_match_exactly():
    lay = layout("A")
    bat = next(c for c in ANIMALS if c.key == "bat")  # a Tree of height 3 next to a Mountain of height 1
    stacks = _empty()
    stacks[lay.index[(2, 1)]] = ("gray",)
    stacks[lay.index[(3, 0)]] = ("brown", "brown", "green")
    assert cube_targets("A", bat.id, stacks, frozenset()) == {lay.index[(2, 1)]}
    stacks[lay.index[(3, 0)]] = ("brown", "green")
    assert cube_targets("A", bat.id, stacks, frozenset()) == set()
    stacks[lay.index[(3, 0)]] = ("brown", "brown", "green")
    stacks[lay.index[(2, 1)]] = ("gray", "gray")
    assert cube_targets("A", bat.id, stacks, frozenset()) == set()


def test_placements_are_unique_per_cell_set():
    for c in ANIMALS[:6]:
        keys = [cells for _, cells in placements("A", c.id)]
        assert len(keys) == len(set(keys))
