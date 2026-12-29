"""One row or column: its numbers, and everything the numbers alone say about its cells.

A known cell is 1 (filled) or 0 (empty), an open one is -1. `solve_line` finds the cells that are the same in every
placement of the numbers; repeating it over all lines (`solve_grid`) solves every puzzle we ship, without guessing.
"""

from __future__ import annotations

from collections.abc import Sequence
from functools import lru_cache

Clue = tuple[int, ...]


def clue_of(cells: Sequence[int]) -> Clue:
    """The numbers of a line: the lengths of its runs of filled (1) cells, in order. An empty line has none."""
    out: list[int] = []
    run = 0
    for v in cells:
        if v == 1:
            run += 1
        elif run:
            out.append(run)
            run = 0
    if run:
        out.append(run)
    return tuple(out)


@lru_cache(maxsize=20_000)
def solve_line(clue: Clue, line: tuple[int, ...]) -> tuple[int, ...] | None:
    """The line with every certain cell filled in, or None when the numbers don't fit what is already there."""
    n, k = len(line), len(clue)
    # fits[j]: starts where number j may lie; ends with a gap (or the edge) after it
    empty = [0] * (n + 1)  # how many known-empty cells lie before i
    for i, v in enumerate(line):
        empty[i + 1] = empty[i] + (v == 0)

    def after(i: int, j: int) -> int:
        """The first cell behind number j placed at i (and behind its gap), or -1 if it doesn't fit there."""
        e = i + clue[j]
        if e > n or empty[e] != empty[i] or (e < n and line[e] == 1):
            return -1
        return min(e + 1, n)

    # ok[i][j]: the cells from i on can hold the numbers from j on
    ok = [[False] * (k + 1) for _ in range(n + 1)]
    ok[n][k] = True
    for i in range(n - 1, -1, -1):
        for j in range(k, -1, -1):
            good = line[i] != 1 and ok[i + 1][j]
            if not good and j < k:
                e = after(i, j)
                good = e >= 0 and ok[e][j + 1]
            ok[i][j] = good
    if not ok[0][0]:
        return None

    can_fill, can_empty = [False] * n, [False] * n
    seen: set[tuple[int, int]] = set()
    todo = [(0, 0)]
    while todo:
        i, j = todo.pop()
        if i >= n or (i, j) in seen:
            continue
        seen.add((i, j))
        if line[i] != 1 and ok[i + 1][j]:
            can_empty[i] = True
            todo.append((i + 1, j))
        if j < k:
            e = after(i, j)
            if e >= 0 and ok[e][j + 1]:
                end = i + clue[j]
                for x in range(i, end):
                    can_fill[x] = True
                if end < n:
                    can_empty[end] = True
                todo.append((e, j + 1))
    return tuple(-1 if f and o else int(f) for f, o in zip(can_fill, can_empty, strict=True))


def solve_grid(rows: Sequence[Clue], cols: Sequence[Clue]) -> tuple[list[list[int]], int]:
    """Solve from an empty grid line by line. Returns the grid (-1 where the lines alone don't decide) and how many
    rounds over all rows and columns it took, which is a fair measure of the difficulty."""
    g = [[-1] * len(cols) for _ in rows]
    rounds = 0
    while True:
        rounds += 1
        moved = False
        for y, clue in enumerate(rows):
            new = solve_line(clue, tuple(g[y]))
            if new is not None and list(new) != g[y]:
                g[y] = list(new)
                moved = True
        for x, clue in enumerate(cols):
            old = tuple(row[x] for row in g)
            new = solve_line(clue, old)
            if new is not None and new != old:
                for row, v in zip(g, new, strict=True):
                    row[x] = v
                moved = True
        if not moved or not any(-1 in row for row in g):
            return g, rounds
