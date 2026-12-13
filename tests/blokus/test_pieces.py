from __future__ import annotations

from blokus.game.pieces import BY_SIZE, ORIENT_INDEX, ORIENTS, PIECES, TOTAL_SQUARES, normalize


def connected(cells) -> bool:
    todo, seen = [cells[0]], {cells[0]}
    pts = set(cells)
    while todo:
        x, y = todo.pop()
        for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if n in pts and n not in seen:
                seen.add(n)
                todo.append(n)
    return len(seen) == len(pts)


def test_the_set_of_21():
    assert len(PIECES) == 21
    assert [len(BY_SIZE[n]) for n in range(1, 6)] == [1, 1, 2, 5, 12]
    assert TOTAL_SQUARES == 89
    assert len({p.cells for p in PIECES}) == 21


def test_orientations_are_the_distinct_rotations_and_flips():
    assert sum(len(o) for o in ORIENTS) == 91  # the known number of fixed polyominoes of size 1..5 in this set
    for piece in PIECES:
        assert len(set(piece.orients)) == len(piece.orients)
        for o in piece.orients:
            assert len(o) == piece.size and connected(o) and normalize(o) == o
    counts = {p.name: len(p.orients) for p in PIECES}
    assert (counts["I1"], counts["O4"], counts["X5"], counts["F5"], counts["T5"]) == (1, 1, 1, 8, 4)


def test_no_two_pieces_are_the_same_shape():
    assert len(ORIENT_INDEX) == 91  # every orientation belongs to exactly one piece
