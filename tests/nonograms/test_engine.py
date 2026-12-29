"""The rules: numbers, the line solver, the shipped puzzles and a player's sheet."""

from __future__ import annotations

import random

import pytest

from nonograms.game.board import CROSS, DOT, EMPTY, FILL, Board, IllegalMove
from nonograms.game.lines import clue_of, solve_grid, solve_line
from nonograms.game.puzzles import FOLDER, parse, puzzles


def tiny() -> Board:
    """A 3×3 ring:  ### / #.# / ###"""
    return Board(parse('title "Ring"\nby "Us <a@b.c>"\nwidth 3\nheight 3\ngoal "111101111"\n', "ring"))


def test_clue_of():
    assert clue_of([1, 1, 0, 1, 0, 0, 1, 1, 1]) == (2, 1, 3)
    assert clue_of([0, 0]) == ()


def _placements(clue: tuple[int, ...], n: int) -> list[tuple[int, ...]]:
    return [cells for i in range(2**n) if clue_of(cells := tuple(i >> k & 1 for k in range(n))) == clue]


def test_solve_line_agrees_with_brute_force():
    rng = random.Random(1)
    for _ in range(400):
        n = rng.randint(1, 9)
        real = [int(rng.random() < 0.55) for _ in range(n)]
        line = tuple(v if rng.random() < 0.3 else -1 for v in real)
        if rng.random() < 0.2:  # sometimes a line that contradicts its numbers
            line = tuple(rng.choice((-1, 0, 1)) for _ in range(n))
        clue = clue_of(real)
        fits = [p for p in _placements(clue, n) if all(a in (-1, b) for a, b in zip(line, p, strict=True))]
        want = tuple(c[0] if len(set(c)) == 1 else -1 for c in zip(*fits, strict=True)) if fits else None
        assert solve_line(clue, line) == want, (clue, line)


def test_every_puzzle_needs_no_guessing_and_its_files_agree():
    for p in puzzles().values():
        grid, rounds = solve_grid(p.rows, p.cols)
        assert [v for row in grid for v in row] == list(p.solution), p.title
        assert rounds == p.rounds, f"{p.id}: run scripts/nonograms/levels.py"
        folder, name = p.id.split("-", 1)
        text = (FOLDER / folder / f"{name}.non").read_text(encoding="utf-8")
        for key, clues in (("rows", p.rows), ("columns", p.cols)):
            lines = text.split(f"\n{key}\n")[1].split("\n")[: len(clues)]
            assert tuple(tuple(int(v) for v in ln.split(",") if int(v)) for ln in lines) == clues, p.id
        assert p.title and p.author and p.license and "@" not in p.author


def test_public_puzzle_has_no_solution():
    p = puzzles()["original-owl"]
    assert set(p.public()) == {"id", "title", "author", "license", "w", "h", "rows", "cols", "size", "level"}


def test_solving_needs_every_line():
    b = tiny()
    assert b.blank and not b.solved
    b.edit([[i, FILL] for i in (0, 1, 2, 3, 5, 6, 7)])
    assert not b.solved
    b.edit([[8, FILL], [4, DOT]])  # a dot is only a mark
    assert b.solved


def test_mistakes_ignore_dots():
    b = tiny()
    b.edit([[4, FILL], [0, CROSS], [1, DOT], [2, FILL]])
    assert b.mistakes() == [0, 4]


def test_hint_names_a_line_and_notices_contradictions():
    b = tiny()
    assert b.hint() == {"row": True, "line": 0, "cells": 3}
    b.edit([[i, FILL] for i in (0, 1, 2, 6, 7, 8, 3, 5)])
    assert b.hint()["cells"] == 0  # the middle cell is an automatic cross
    b = tiny()
    b.edit([[1, CROSS]])
    assert b.hint() is None
    for p in list(puzzles().values())[:8]:  # following hints alone never contradicts the picture
        b = Board(p)
        while (hint := b.hint())["cells"]:
            row, k = hint["row"], hint["line"]
            cells = range(k * p.width, (k + 1) * p.width) if row else range(k, p.width * p.height, p.width)
            clue = (p.rows if row else p.cols)[k]
            for _, _, done_clue, line in b._lines():  # the automatic crosses, as the player sees them
                if b._is_done(done_clue, line):
                    b.edit([[i, CROSS] for i in line if b.cells[i] != FILL])
            known = tuple({FILL: 1, CROSS: 0}.get(b.cells[i], -1) for i in cells)
            assert sum(1 for v in known if v < 0) >= hint["cells"]
            new = solve_line(clue, known)
            b.edit([[i, FILL if v else CROSS] for i, v in zip(cells, new, strict=True) if v >= 0])
        assert b.solved and not b.mistakes()


@pytest.mark.parametrize(
    ("cells", "marks"),
    [
        ([[0, FILL], [9, FILL]], []),
        ([[0, FILL], [-1, FILL]], []),
        ([[0, FILL], [1, 4]], []),
        ([[0, FILL], [1, True]], []),
        ([[0, FILL], ["1", 1]], []),
        ([[0, FILL], [1]], []),
        ([[0, FILL], 7], []),
        ([[0, FILL]], [["r3.0", True]]),
        ([[0, FILL]], [["r1.2", True]]),
        ([[0, FILL]], [["x0.0", True]]),
        ([[0, FILL]], [["r0.0", 1]]),
        ([[0, FILL]], [[5, True]]),
        ([[0, FILL]], [[["r0.0"], True]]),
    ],
)
def test_an_illegal_change_leaves_the_sheet_alone(cells, marks):
    b = tiny()
    with pytest.raises(IllegalMove):
        b.edit(cells, marks)
    assert b.blank


def test_marks():
    b = tiny()
    b.edit([], [["r1.1", True], ["c0.0", False]])
    assert b.marks == {"r1.1": True, "c0.0": False} and not b.blank
    b.edit([], [["r1.1", None], ["c0.0", None]])
    assert b.blank and EMPTY == 0
