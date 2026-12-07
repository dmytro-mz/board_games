"""The personal boards: hex geometry, stacking rules and pattern matching.

Both sides of the personal board are flat-top hex grids in axial coordinates (q, r). Side A has five columns of
5-4-5-4-5 spaces (23), side B seven columns of 4-3-4-3-4-3-4 (25). A cell is an index into `layout(side).cells`.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import cache

from harmonies.game.cards import BLUE, BROWN, CARDS, GRAY, GREEN, RED, YELLOW, Card

DIRS = ((1, 0), (1, -1), (0, -1), (-1, 0), (-1, 1), (0, 1))
SIDES = ("A", "B")

# Every stack a player may build, bottom first: Trees (brown x0-2 under a green), Mountains (1-3 gray),
# Buildings (a red on a brown, gray or red) and the single tokens.
VALID_STACKS: frozenset[tuple[str, ...]] = frozenset(
    {(c,) for c in (BLUE, GRAY, BROWN, GREEN, YELLOW, RED)}
    | {(BROWN, BROWN), (BROWN, GREEN), (BROWN, BROWN, GREEN)}
    | {(GRAY, GRAY), (GRAY, GRAY, GRAY)}
    | {(BROWN, RED), (GRAY, RED), (RED, RED)}
)


def can_stack(stack: tuple[str, ...], color: str) -> bool:
    return (*stack, color) in VALID_STACKS


def rotate(dq: int, dr: int, times: int) -> tuple[int, int]:
    """Turn an axial offset by 60 degrees `times` times."""
    for _ in range(times % 6):
        dq, dr = -dr, dq + dr
    return dq, dr


def stack_matches(stack: tuple[str, ...], need: tuple[str, ...]) -> bool:
    if need[0] == "*":  # the base of a Building: brown, gray or red, with the red on top
        return len(stack) == len(need) and stack[0] in (BROWN, GRAY, RED) and stack[1:] == need[1:]
    return stack == need


def stack_could_grow(stack: tuple[str, ...], need: tuple[str, ...]) -> bool:
    """Is `stack` already `need`, or a start that more tokens on top can turn into it?"""
    if not stack:
        return True
    if len(stack) > len(need):
        return False
    if need[0] == "*":
        return stack[0] in (BROWN, GRAY, RED) and stack[1:] == need[1 : len(stack)]
    return stack == need[: len(stack)]


@dataclass(frozen=True)
class Layout:
    side: str
    cells: tuple[tuple[int, int], ...]
    index: dict[tuple[int, int], int]
    neighbors: tuple[tuple[int, ...], ...]

    def __len__(self) -> int:
        return len(self.cells)


@cache
def layout(side: str) -> Layout:
    if side not in SIDES:
        raise ValueError(f"unknown board side {side!r}")
    columns = (5, 4, 5, 4, 5) if side == "A" else (4, 3, 4, 3, 4, 3, 4)
    cells: list[tuple[int, int]] = []
    for q, height in enumerate(columns):
        # flat-top: the vertical position of (q, r) is r + q / 2, so every column is centred on the same line
        top = 0.0 if height == max(columns) else 0.5
        first = round(top - q / 2)
        cells.extend((q, first + k) for k in range(height))
    index = {c: i for i, c in enumerate(cells)}
    neighbors = tuple(tuple(index[(q + dq, r + dr)] for dq, dr in DIRS if (q + dq, r + dr) in index) for q, r in cells)
    return Layout(side, tuple(cells), index, neighbors)


Placement = tuple[int, tuple[tuple[int, tuple[str, ...]], ...]]  # (cube cell, ((cell, needed stack), ...))


@cache
def placements(side: str, card_id: int) -> tuple[Placement, ...]:
    """Every way this card's habitat fits on the board: all anchors and all six orientations."""
    lay = layout(side)
    card: Card = CARDS[card_id]
    found: dict[tuple[tuple[int, tuple[str, ...]], ...], Placement] = {}
    for turns in range(6):
        shape = [(*rotate(dq, dr, turns), stack) for dq, dr, stack in card.pattern]
        for cq, cr in lay.cells:
            cells: list[tuple[int, tuple[str, ...]]] = []
            for dq, dr, stack in shape:
                at = lay.index.get((cq + dq, cr + dr))
                if at is None:
                    break
                cells.append((at, stack))
            else:
                key = tuple(sorted(cells))
                found.setdefault(key, (lay.index[(cq, cr)], key))
    return tuple(found.values())


def cube_targets(
    side: str, card_id: int, stacks: list[tuple[str, ...]], occupied: set[int] | frozenset[int]
) -> set[int]:
    """Cells where this card's cube could go right now: its habitat stands there exactly and the cell is free."""
    targets: set[int] = set()
    for cube_cell, cells in placements(side, card_id):
        if cube_cell in occupied or cube_cell in targets:
            continue
        if all(stack_matches(stacks[i], need) for i, need in cells):
            targets.add(cube_cell)
    return targets
