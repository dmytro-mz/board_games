"""The 32 Animal cards and the 10 Spirits: the transcription is checked against what the rule book prints."""

from __future__ import annotations

import pytest

from harmonies.game.board import DIRS, SIDES, VALID_STACKS, layout, placements
from harmonies.game.cards import ANIMALS, CARDS, SPIRITS, TOKEN_COUNTS


def test_counts():
    assert len(ANIMALS) == 32 and len(SPIRITS) == 10
    assert [c.id for c in CARDS] == list(range(42))
    assert sum(TOKEN_COUNTS.values()) == 120
    assert TOKEN_COUNTS == {"gray": 23, "blue": 23, "brown": 21, "green": 19, "yellow": 19, "red": 15}
    assert len({c.name for c in CARDS}) == 42


def test_points_grow_with_every_cube():
    for c in ANIMALS:
        assert 2 <= len(c.points) <= 5
        assert list(c.points) == sorted(set(c.points)), c.name


def test_rule_book_examples():
    by = {c.key: c for c in ANIMALS}
    assert by["shrew"].points == (5, 10, 17)  # the card on the rule book's page 7
    assert by["falcon"].points == (5, 11)
    assert by["raccoon"].points == (6, 12)
    assert by["flamingo"].points[1:] == (10, 16)
    assert by["fennec"].points[1:] == (9, 16)
    # the Shrew is a Building between two Fields, whichever way it is turned (the rule book's page 7)
    assert sorted(s for _, _, s in by["shrew"].pattern) == [("*", "red"), ("yellow",), ("yellow",)]


@pytest.mark.parametrize("card", CARDS, ids=lambda c: c.name)
def test_pattern_is_a_connected_legal_habitat(card):
    cells = {(dq, dr): s for dq, dr, s in card.pattern}
    assert len(cells) == len(card.pattern)
    assert (0, 0) in cells, "the cube goes on (0, 0)"
    for stack in cells.values():
        legal = stack in VALID_STACKS or (stack[0] == "*" and stack[1:] == ("red",))
        assert legal, stack
    todo, seen = [(0, 0)], {(0, 0)}
    while todo:
        q, r = todo.pop()
        for dq, dr in DIRS:
            nb = (q + dq, r + dr)
            if nb in cells and nb not in seen:
                seen.add(nb)
                todo.append(nb)
    assert seen == set(cells), "the habitat is one connected piece"
    assert card.color in {"blue", "gray", "green", "yellow", "red"}


@pytest.mark.parametrize("side", SIDES)
def test_every_habitat_fits_on_both_boards_in_all_orientations(side):
    for c in CARDS:
        found = placements(side, c.id)
        assert found, c.name
        # more than one orientation means more than one placement (a pattern of one hex would have exactly 1 per cell)
        assert len(found) >= len(layout(side)) // 2


def test_every_card_is_symmetric_so_mirror_images_do_not_matter():
    """A pattern turned and mirrored is still one of its turns: no card is chiral (the rules turn, never mirror)."""
    from harmonies.game.board import rotate

    def canon(cells):
        keys = set()
        for turns in range(6):
            keys.add(tuple(sorted((*rotate(q, r, turns), s) for (q, r), s in cells)))
        return keys

    for c in CARDS:
        cells = [((dq, dr), s) for dq, dr, s in c.pattern]
        mirrored = [((q + r, -r), s) for (q, r), s in cells]  # reflect across an axis (axial: swap through the line)

        # shift both so the cube is not special: compare the shapes up to translation by anchoring on the first cell
        def anchored(cs):
            out = set()
            for turns in range(6):
                rot = [(rotate(q, r, turns), s) for (q, r), s in cs]
                for (aq, ar), _ in rot:
                    out.add(tuple(sorted(((q - aq, r - ar), s) for (q, r), s in rot)))
            return out

        assert anchored(cells) & anchored(mirrored), f"{c.name} would need mirroring"
