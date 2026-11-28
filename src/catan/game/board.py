"""The island: 19 land hexes, their 54 corners (where towns stand), 72 sides (where roads run) and 9 harbours.

Hexes are pointy-top, in axial coordinates (q, r) with |q|, |r|, |q + r| <= 2, r growing downwards. A hex of size 1
has its centre at x = sqrt(3) * (q + r / 2), y = 1.5 * r. Everything is numbered once, in reading order (top to
bottom, then left to right), so the numbers are stable: hexes 0..18, vertices 0..53, edges 0..71.

Two layouts (see `layout_for`): the fixed beginner set-up (terrain, numbers, harbours and every player's first two
towns and roads printed in `BEGINNER`) and the variable set-up (terrain, numbers and harbours shuffled by the game's
seeded generator, numbers placed so that no two red numbers (6 and 8) touch).
"""

from __future__ import annotations

import math
import random
from dataclasses import dataclass

SQ3 = math.sqrt(3)

RESOURCES = ("wood", "brick", "sheep", "straw", "stone")
WOOD, BRICK, SHEEP, STRAW, STONE = range(5)
TERRAINS = ("forest", "hills", "pasture", "fields", "mountains", "desert")
TERRAIN_RESOURCE = {"forest": WOOD, "hills": BRICK, "pasture": SHEEP, "fields": STRAW, "mountains": STONE}
TERRAIN_COUNTS = {"forest": 4, "hills": 3, "pasture": 4, "fields": 4, "mountains": 3, "desert": 1}
NUMBERS = (2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12)
# Harbour kinds: "any" trades 3:1, a resource name trades that resource 2:1.
HARBOR_KINDS = ("any", "any", "any", "any", "wood", "brick", "sheep", "straw", "stone")


def pips(number: int) -> int:
    """How many of the 36 dice outcomes roll this number (the dots on a number token)."""
    return 0 if number in (0, 7) else 6 - abs(7 - number)


# ---------------------------------------------------------------------- geometry
HEXES: tuple[tuple[int, int], ...] = tuple((q, r) for r in range(-2, 3) for q in range(-2, 3) if abs(q + r) <= 2)
N_HEXES = len(HEXES)  # 19
HEX_INDEX = {c: i for i, c in enumerate(HEXES)}
HEX_XY: tuple[tuple[float, float], ...] = tuple((SQ3 * (q + r / 2), 1.5 * r) for q, r in HEXES)


def _corner(h: int, k: int) -> tuple[float, float]:
    """Corner k of hex h: 0 top, then clockwise (1 upper right … 5 upper left)."""
    x, y = HEX_XY[h]
    a = math.radians(60 * k - 90)
    return x + math.cos(a), y + math.sin(a)


def _key(p: tuple[float, float]) -> tuple[int, int]:
    return round(p[1] * 2), round(p[0] / (SQ3 / 2))  # y in half units, x in half hex widths: exact integers


def _build() -> tuple:
    keys: dict[tuple[int, int], tuple[float, float]] = {}
    for h in range(N_HEXES):
        for k in range(6):
            p = _corner(h, k)
            keys.setdefault(_key(p), p)
    order = sorted(keys)
    vindex = {k: i for i, k in enumerate(order)}
    vxy = tuple(keys[k] for k in order)
    hex_vertices = tuple(tuple(vindex[_key(_corner(h, k))] for k in range(6)) for h in range(N_HEXES))
    pairs: set[tuple[int, int]] = set()
    for vs in hex_vertices:
        for k in range(6):
            a, b = vs[k], vs[(k + 1) % 6]
            pairs.add((min(a, b), max(a, b)))
    mid = {e: ((vxy[e[0]][0] + vxy[e[1]][0]) / 2, (vxy[e[0]][1] + vxy[e[1]][1]) / 2) for e in pairs}
    edges = tuple(sorted(pairs, key=lambda e: (round(mid[e][1], 3), round(mid[e][0], 3))))
    return vxy, hex_vertices, edges


VERTEX_XY, HEX_VERTICES, EDGES = _build()
N_VERTICES = len(VERTEX_XY)  # 54
N_EDGES = len(EDGES)  # 72
EDGE_INDEX = {e: i for i, e in enumerate(EDGES)}

VERTEX_HEXES: tuple[tuple[int, ...], ...] = tuple(
    tuple(h for h in range(N_HEXES) if v in HEX_VERTICES[h]) for v in range(N_VERTICES)
)
VERTEX_EDGES: tuple[tuple[int, ...], ...] = tuple(
    tuple(i for i, e in enumerate(EDGES) if v in e) for v in range(N_VERTICES)
)
VERTEX_NEIGHBORS: tuple[tuple[int, ...], ...] = tuple(
    tuple(EDGES[e][1] if EDGES[e][0] == v else EDGES[e][0] for e in VERTEX_EDGES[v]) for v in range(N_VERTICES)
)
HEX_EDGES: tuple[tuple[int, ...], ...] = tuple(
    tuple(EDGE_INDEX[(min(vs[k], vs[(k + 1) % 6]), max(vs[k], vs[(k + 1) % 6]))] for k in range(6))
    for vs in HEX_VERTICES
)
HEX_NEIGHBORS: tuple[tuple[int, ...], ...] = tuple(
    tuple(
        HEX_INDEX[(q + dq, r + dr)]
        for dq, dr in ((1, 0), (1, -1), (0, -1), (-1, 0), (-1, 1), (0, 1))
        if (q + dq, r + dr) in HEX_INDEX
    )
    for q, r in HEXES
)


def _coast() -> tuple[int, ...]:
    """The 30 sides on the shore (they belong to one hex only), clockwise from the top."""
    count: dict[int, int] = {}
    for es in HEX_EDGES:
        for e in es:
            count[e] = count.get(e, 0) + 1
    coast = [e for e, n in count.items() if n == 1]

    def angle(e: int) -> float:
        a, b = EDGES[e]
        x = (VERTEX_XY[a][0] + VERTEX_XY[b][0]) / 2
        y = (VERTEX_XY[a][1] + VERTEX_XY[b][1]) / 2
        return (math.degrees(math.atan2(x, -y)) + 360 - 1e-6) % 360  # 0 = straight up, growing clockwise

    return tuple(sorted(coast, key=angle))


COAST = _coast()
# Nine harbour berths spread around the shore (3, 3, 4 coast sides apart, three times round).
HARBOR_EDGES: tuple[int, ...] = tuple(COAST[i] for i in (1, 4, 7, 11, 14, 17, 21, 24, 27))


def edge_between(a: int, b: int) -> int:
    return EDGE_INDEX[(min(a, b), max(a, b))]


# ---------------------------------------------------------------------- layouts
@dataclass(frozen=True)
class Layout:
    """One island: what lies where. `start` (beginner set-up only): per colour, ((town, road), (town, road)); the
    second town pays out its neighbouring terrain at the start."""

    key: str
    terrain: tuple[str, ...]  # per hex
    number: tuple[int, ...]  # per hex, 0 on the desert
    harbors: tuple[tuple[int, str], ...]  # (edge, kind)
    start: tuple[tuple[tuple[int, int], tuple[int, int]], ...] | None = None

    @property
    def desert(self) -> int:
        return self.terrain.index("desert")

    def resource(self, h: int) -> int | None:
        return TERRAIN_RESOURCE.get(self.terrain[h])

    def vertex_harbor(self) -> tuple[str | None, ...]:
        out: list[str | None] = [None] * N_VERTICES
        for e, kind in self.harbors:
            for v in EDGES[e]:
                out[v] = kind
        return tuple(out)

    def public(self) -> dict[str, object]:
        return {
            "key": self.key,
            "terrain": list(self.terrain),
            "number": list(self.number),
            "harbors": [[e, k] for e, k in self.harbors],
        }


def red_numbers_touch(terrain: tuple[str, ...] | list[str], number: tuple[int, ...] | list[int]) -> bool:
    return any(number[h] in (6, 8) and any(number[n] in (6, 8) for n in HEX_NEIGHBORS[h]) for h in range(N_HEXES))


def variable_layout(rng: random.Random) -> Layout:
    """Shuffle terrain and harbours; deal the numbers until no two 6/8 tokens touch (the rulebook's requirement)."""
    terrain = [t for t, n in TERRAIN_COUNTS.items() for _ in range(n)]
    rng.shuffle(terrain)
    kinds = list(HARBOR_KINDS)
    rng.shuffle(kinds)
    while True:
        nums = list(NUMBERS)
        rng.shuffle(nums)
        it = iter(nums)
        number = [0 if t == "desert" else next(it) for t in terrain]
        if not red_numbers_touch(terrain, number):
            break
    return Layout("variable", tuple(terrain), tuple(number), tuple(zip(HARBOR_EDGES, kinds, strict=True)))


# Our own fixed beginner island (terrain and numbers balanced so every resource has a fair share of pips, red numbers
# apart), with the first two towns and roads of each colour already placed. Found once with
# scripts/catan/beginner.py and frozen here; tests check it is legal.
# fmt: off
_BEGINNER_TERRAIN = (
    "mountains", "pasture", "forest",
    "fields", "hills", "pasture", "hills",
    "fields", "forest", "desert", "forest", "mountains",
    "forest", "mountains", "fields", "pasture",
    "hills", "fields", "pasture",
)
_BEGINNER_NUMBERS = (
    6, 5, 8,
    9, 4, 12, 5,
    3, 11, 0, 2, 3,
    6, 4, 11, 9,
    10, 8, 10,
)
# fmt: on
BEGINNER = Layout(
    "beginner",
    # rows of 3, 4, 5, 4, 3 hexes, top to bottom
    terrain=_BEGINNER_TERRAIN,
    number=_BEGINNER_NUMBERS,
    harbors=tuple(
        zip(HARBOR_EDGES, ("any", "sheep", "any", "stone", "wood", "any", "brick", "any", "straw"), strict=True)
    ),
    start=(
        ((8, 13), (33, 49)),
        ((14, 15), (7, 10)),
        ((44, 56), (5, 4)),
        ((17, 25), (34, 50)),
    ),
)

LAYOUT_CHOICES = ("variable", "beginner")


def layout_for(choice: str, rng: random.Random) -> Layout:
    if choice == "beginner":
        return BEGINNER
    if choice == "variable":
        return variable_layout(rng)
    raise ValueError(choice)


def public_board() -> dict[str, object]:
    """The fixed geometry the client draws (served once with the config)."""
    return {
        "hexes": [[round(x, 4), round(y, 4)] for x, y in HEX_XY],
        "vertices": [[round(x, 4), round(y, 4)] for x, y in VERTEX_XY],
        "edges": [list(e) for e in EDGES],
        "hex_vertices": [list(vs) for vs in HEX_VERTICES],
        "coast": list(COAST),
    }
