"""One player's sheet of one puzzle: what they put in the cells and which numbers they crossed off.

A cell is empty, filled, cancelled (an X) or a dot (a private mark without meaning). When the filled cells of a line
match its numbers, the line is done and its other cells count as cancelled; that is derived, never stored, so it goes
away again when the line changes.
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from typing import Any

from nonograms.game.lines import Clue, clue_of, solve_line
from nonograms.game.puzzles import Puzzle

EMPTY, FILL, CROSS, DOT = range(4)
_MARK = re.compile(r"([rc])(\d{1,3})\.(\d{1,3})")


class IllegalMove(Exception):
    """A rejected change; the sheet is untouched."""


class Board:
    def __init__(self, puzzle: Puzzle, cells: bytes | None = None, marks: dict[str, bool] | None = None) -> None:
        self.puzzle = puzzle
        self.cells = bytearray(cells if cells is not None else puzzle.width * puzzle.height)
        self.marks: dict[str, bool] = {}  # "r3.1": the second number of row 3, crossed (or un-crossed) by hand
        if len(self.cells) != puzzle.width * puzzle.height or any(v > DOT for v in self.cells):
            raise IllegalMove("That sheet doesn't fit this puzzle")
        self.edit([], (marks or {}).items())

    # ------------------------------------------------------------------ changes
    def edit(self, cells: Iterable[Any], marks: Iterable[Any] = ()) -> None:
        """Set cells to ``[index, value]`` and hand-crossed numbers to ``[key, bool | None]``: all of them or none."""
        new_cells: list[tuple[int, int]] = []
        new_marks: list[tuple[str, bool | None]] = []
        try:
            for i, v in cells:
                if type(i) is not int or type(v) is not int or not 0 <= i < len(self.cells) or not EMPTY <= v <= DOT:
                    raise IllegalMove("No such cell")
                new_cells.append((i, v))
            for key, on in marks:
                if not self._has_number(key) or not (on is None or type(on) is bool):
                    raise IllegalMove("No such number")
                new_marks.append((key, on))
        except (TypeError, ValueError):
            raise IllegalMove("Malformed change") from None
        for i, v in new_cells:
            self.cells[i] = v
        for key, on in new_marks:
            if on is None:
                self.marks.pop(key, None)
            else:
                self.marks[key] = on

    def _has_number(self, key: object) -> bool:
        found = _MARK.fullmatch(key) if isinstance(key, str) else None
        if found is None:
            return False
        lines = self.puzzle.rows if found[1] == "r" else self.puzzle.cols
        return int(found[2]) < len(lines) and int(found[3]) < len(lines[int(found[2])])

    # ------------------------------------------------------------------ lines
    def _lines(self) -> Iterable[tuple[bool, int, Clue, range]]:
        """Every row, then every column: (is it a row, its number, its clue, its cells)."""
        w, h = self.puzzle.width, self.puzzle.height
        for y, clue in enumerate(self.puzzle.rows):
            yield True, y, clue, range(y * w, y * w + w)
        for x, clue in enumerate(self.puzzle.cols):
            yield False, x, clue, range(x, w * h, w)

    def _is_done(self, clue: Clue, cells: range) -> bool:
        return clue_of([self.cells[i] for i in cells]) == clue

    @property
    def solved(self) -> bool:
        return all(self._is_done(clue, cells) for _, _, clue, cells in self._lines())

    @property
    def blank(self) -> bool:
        return not any(self.cells) and not self.marks

    # ------------------------------------------------------------------ help
    def mistakes(self) -> list[int]:
        """Cells filled that stay empty in the picture, or cancelled that belong to it. Dots never count."""
        goal = self.puzzle.solution
        return [i for i, v in enumerate(self.cells) if (v == FILL and not goal[i]) or (v == CROSS and goal[i])]

    def hint(self) -> dict[str, Any] | None:
        """The line where the numbers settle the most open cells: which one and how many, never which cells.
        None when some line contradicts its numbers."""
        known = [1 if v == FILL else 0 if v == CROSS else -1 for v in self.cells]
        lines = list(self._lines())
        for _, _, clue, cells in lines:
            if self._is_done(clue, cells):
                for i in cells:
                    if known[i] < 0:
                        known[i] = 0
        best: dict[str, Any] = {"row": True, "line": 0, "cells": 0}
        for row, k, clue, cells in lines:
            now = tuple(known[i] for i in cells)
            if -1 not in now:
                if clue_of(now) != clue:
                    return None
                continue
            new = solve_line(clue, now)
            if new is None:
                return None
            n = sum(1 for a, b in zip(now, new, strict=True) if a < 0 <= b)
            if n > best["cells"]:
                best = {"row": row, "line": k, "cells": n}
        return best
