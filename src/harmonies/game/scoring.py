"""End-of-game scoring: the five landscapes (the water counts differently on side A and side B), the Animal cards
and the Nature's Spirit cards. Every function takes `stacks`, the list of token stacks (bottom first) indexed by
cell, and returns what scored and where, so the client can show it on the board."""

from __future__ import annotations

from collections import deque
from typing import Any

from harmonies.game.board import layout
from harmonies.game.cards import BLUE, BROWN, CARDS, COLORS, GRAY, GREEN, RED, YELLOW

TREE_POINTS = (1, 3, 7)  # height 1, 2, 3
MOUNTAIN_POINTS = (1, 3, 7)  # only when next to another Mountain
FIELD_POINTS = 5
BUILDING_POINTS = 5
ISLAND_POINTS = 5
RIVER_POINTS = (0, 2, 5, 8, 11, 15)  # a river of 1..6 tokens; every token beyond the sixth adds 4
RIVER_EXTRA = 4

SOLO_SUNS = ((160, 8), (150, 7), (140, 6), (130, 5), (110, 4), (90, 3), (70, 2), (40, 1))
SOLO_FACE_BONUS = {"A": 1, "B": 0}
SOLO_SPIRIT_BONUS = {None: 2, "lion": 1, "butterfly": 1, "raven": 1, "stork": 1}  # the other Spirits: 0

Stacks = list[tuple[str, ...]]


def tree_height(stack: tuple[str, ...]) -> int:
    return len(stack) if stack and stack[-1] == GREEN else 0


def mountain_height(stack: tuple[str, ...]) -> int:
    return len(stack) if stack and all(t == GRAY for t in stack) else 0


def is_building(stack: tuple[str, ...]) -> bool:
    return len(stack) == 2 and stack[1] == RED


def top(stack: tuple[str, ...]) -> str | None:
    return stack[-1] if stack else None


def groups(side: str, members: set[int]) -> list[list[int]]:
    """Connected groups of the given cells."""
    lay = layout(side)
    seen: set[int] = set()
    out: list[list[int]] = []
    for start in sorted(members):
        if start in seen:
            continue
        seen.add(start)
        comp, todo = [start], [start]
        while todo:
            for nb in lay.neighbors[todo.pop()]:
                if nb in members and nb not in seen:
                    seen.add(nb)
                    comp.append(nb)
                    todo.append(nb)
        out.append(sorted(comp))
    return out


def trees(stacks: Stacks) -> list[dict[str, Any]]:
    return [
        {"cells": [i], "points": TREE_POINTS[h - 1], "height": h} for i, s in enumerate(stacks) if (h := tree_height(s))
    ]


def mountains(side: str, stacks: Stacks) -> list[dict[str, Any]]:
    lay = layout(side)
    out = []
    for i, s in enumerate(stacks):
        if h := mountain_height(s):
            touching = any(mountain_height(stacks[nb]) for nb in lay.neighbors[i])
            out.append({"cells": [i], "points": MOUNTAIN_POINTS[h - 1] if touching else 0, "height": h})
    return out


def fields(side: str, stacks: Stacks) -> list[dict[str, Any]]:
    yellow = {i for i, s in enumerate(stacks) if top(s) == YELLOW}
    return [{"cells": g, "points": FIELD_POINTS} for g in groups(side, yellow) if len(g) >= 2]


def buildings(side: str, stacks: Stacks) -> list[dict[str, Any]]:
    lay = layout(side)
    out = []
    for i, s in enumerate(stacks):
        if is_building(s):
            colors = {top(stacks[nb]) for nb in lay.neighbors[i]} - {None}
            out.append({"cells": [i], "points": BUILDING_POINTS if len(colors) >= 3 else 0, "colors": len(colors)})
    return out


def river_length(side: str, stacks: Stacks) -> tuple[int, list[int]]:
    """The best river: the most tokens on a shortest path between two ends of a group of water tokens."""
    lay = layout(side)
    water = {i for i, s in enumerate(stacks) if top(s) == BLUE}
    best: list[int] = []
    for g in groups(side, water):
        if len(g) <= len(best):
            continue
        for start in g:
            prev = {start: -1}
            queue = deque([start])
            last = start
            while queue:
                last = queue.popleft()
                for nb in lay.neighbors[last]:
                    if nb in water and nb not in prev:
                        prev[nb] = last
                        queue.append(nb)
            if len(prev) and len(best) < (n := _depth(prev, last)):
                path, at = [], last
                while at != -1:
                    path.append(at)
                    at = prev[at]
                best = path[::-1]
                assert len(best) == n
    return len(best), best


def _depth(prev: dict[int, int], leaf: int) -> int:
    n = 0
    while leaf != -1:
        n += 1
        leaf = prev[leaf]
    return n


def river_points(length: int) -> int:
    if length <= 0:
        return 0
    if length <= len(RIVER_POINTS):
        return RIVER_POINTS[length - 1]
    return RIVER_POINTS[-1] + RIVER_EXTRA * (length - len(RIVER_POINTS))


def water(side: str, stacks: Stacks, board_side: str) -> dict[str, Any]:
    if board_side == "A":
        n, path = river_length(side, stacks)
        return {"kind": "river", "length": n, "cells": path, "points": river_points(n)}
    land = {i for i, s in enumerate(stacks) if top(s) != BLUE}
    islands = groups(side, land)
    return {
        "kind": "islands",
        "groups": islands,
        "count": max(1, len(islands)),
        "points": ISLAND_POINTS * max(1, len(islands)),
    }


def landscapes(stacks: Stacks, side: str) -> dict[str, Any]:
    """Points for the five landscapes with the pieces that scored."""
    tr, mo, fi, bu, wa = (
        trees(stacks),
        mountains(side, stacks),
        fields(side, stacks),
        buildings(side, stacks),
        water(side, stacks, side),
    )
    parts = {
        "trees": {"points": sum(x["points"] for x in tr), "items": tr},
        "mountains": {"points": sum(x["points"] for x in mo), "items": mo},
        "fields": {"points": sum(x["points"] for x in fi), "items": fi},
        "buildings": {"points": sum(x["points"] for x in bu), "items": bu},
        "water": wa,
    }
    parts["total"] = sum(parts[k]["points"] for k in ("trees", "mountains", "fields", "buildings", "water"))
    return parts


# ------------------------------------------------------------------ Nature's Spirits
def spirit_points(key: str, stacks: Stacks, side: str) -> int:
    """What this Spirit card scores on this board (only when its cube has been placed)."""
    if key in ("lion", "butterfly"):
        yellow = groups(side, {i for i, s in enumerate(stacks) if top(s) == YELLOW})
        if key == "butterfly":
            return 5 * len(yellow)
        return sum(2 if len(g) <= 2 else 10 for g in yellow)
    if key == "deer":
        return 4 * sum(1 for s in stacks if tree_height(s) >= 2)
    if key == "owl":
        return sum(3 if h <= 2 else 1 for s in stacks if (h := tree_height(s)))
    if key in ("raven", "stork"):
        found = groups(side, {i for i, s in enumerate(stacks) if is_building(s)})
        return 4 * len(found) if key == "raven" else 6 * sum(1 for g in found if len(g) >= 2)
    if key == "ram":
        return 4 * sum(1 for s in stacks if mountain_height(s) >= 2)
    if key == "marmot":
        return sum(3 if h <= 2 else 1 for s in stacks if (h := mountain_height(s)))
    if key == "dragonfly":
        return 7 * sum(1 for g in groups(side, {i for i, s in enumerate(stacks) if top(s) == BLUE}) if len(g) >= 2)
    if key == "turtle":
        return 2 * sum(1 for s in stacks if top(s) == BLUE)
    raise KeyError(key)


def animal_points(card_id: int, placed: int) -> int:
    """An Animal card scores its topmost space without a cube: after `placed` cubes left that is points[placed-1]."""
    points = CARDS[card_id].points
    return points[min(placed, len(points)) - 1] if placed > 0 else 0


def solo_rating(total: int, side: str, spirit: str | None) -> dict[str, int]:
    suns = next((s for floor, s in SOLO_SUNS if total >= floor), 0)
    face = SOLO_FACE_BONUS[side]
    bonus = SOLO_SPIRIT_BONUS.get(spirit, 0)
    return {"suns": suns + face + bonus, "score_suns": suns, "face": face, "spirit": bonus}


__all__ = ["BROWN", "COLORS", "animal_points", "landscapes", "river_points", "solo_rating", "spirit_points"]
