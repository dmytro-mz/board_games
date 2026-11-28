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
from dataclasses import dataclass, field
from typing import Any

SQ3 = math.sqrt(3)

RESOURCES = ("wood", "brick", "sheep", "straw", "stone")
WOOD, BRICK, SHEEP, STRAW, STONE = range(5)
TERRAINS = ("forest", "hills", "pasture", "fields", "mountains", "desert")
SEA, GOLD, FOG = "sea", "gold", "fog"  # Seafarers: open sea, gold fields (any resource), a hex still face down
TERRAIN_RESOURCE = {"forest": WOOD, "hills": BRICK, "pasture": SHEEP, "fields": STRAW, "mountains": STONE}
TERRAIN_COUNTS = {"forest": 4, "hills": 3, "pasture": 4, "fields": 4, "mountains": 3, "desert": 1}
NUMBERS = (2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12)
# Harbour kinds: "any" trades 3:1, a resource name trades that resource 2:1.
HARBOR_KINDS = ("any", "any", "any", "any", "wood", "brick", "sheep", "straw", "stone")


def pips(number: int) -> int:
    """How many of the 36 dice outcomes roll this number (the dots on a number token)."""
    return 0 if number in (0, 7) else 6 - abs(7 - number)


# ---------------------------------------------------------------------- geometry
SIDES = ("ne", "e", "se", "sw", "w", "nw")  # a hex's sides, clockwise from the upper right (corner k to k + 1)
STEP = {"ne": (1, -1), "e": (2, 0), "se": (1, 1), "sw": (-1, 1), "w": (-2, 0), "nw": (-1, -1)}  # in (dc, r)


def _corner_of(x: float, y: float, k: int) -> tuple[float, float]:
    """Corner k of the hex centred at (x, y): 0 top, then clockwise (1 upper right … 5 upper left)."""
    a = math.radians(60 * k - 90)
    return x + math.cos(a), y + math.sin(a)


def _key(p: tuple[float, float]) -> tuple[int, int]:
    return round(p[1] * 2), round(p[0] / (SQ3 / 2))  # y in half units, x in half hex widths: exact integers


class Geometry:
    """Hexes (any set, given as "doubled" cells (dc, r): x = dc * sqrt(3) / 2, y = 1.5 * r), their corners and sides.

    Everything is numbered once, in reading order (top to bottom, then left to right). Sides on the rim of the set
    belong to one hex only (the other side is the frame)."""

    def __init__(self, cells: tuple[tuple[int, int], ...]) -> None:
        self.cells = cells
        self.cell_index = {c: i for i, c in enumerate(cells)}
        self.n_hexes = len(cells)
        self.hex_xy = tuple((SQ3 / 2 * dc, 1.5 * r) for dc, r in cells)
        keys: dict[tuple[int, int], tuple[float, float]] = {}
        for x, y in self.hex_xy:
            for k in range(6):
                p = _corner_of(x, y, k)
                keys.setdefault(_key(p), p)
        order = sorted(keys)
        vindex = {k: i for i, k in enumerate(order)}
        self.vertex_xy = tuple(keys[k] for k in order)
        self.n_vertices = len(self.vertex_xy)
        self.hex_vertices = tuple(tuple(vindex[_key(_corner_of(x, y, k))] for k in range(6)) for x, y in self.hex_xy)
        pairs: set[tuple[int, int]] = set()
        for vs in self.hex_vertices:
            for k in range(6):
                a, b = vs[k], vs[(k + 1) % 6]
                pairs.add((min(a, b), max(a, b)))
        vxy = self.vertex_xy
        mid = {e: ((vxy[e[0]][0] + vxy[e[1]][0]) / 2, (vxy[e[0]][1] + vxy[e[1]][1]) / 2) for e in pairs}
        self.edges = tuple(sorted(pairs, key=lambda e: (round(mid[e][1], 3), round(mid[e][0], 3))))
        self.n_edges = len(self.edges)
        self.edge_index = {e: i for i, e in enumerate(self.edges)}
        self.hex_edges = tuple(
            tuple(self.edge_index[(min(vs[k], vs[(k + 1) % 6]), max(vs[k], vs[(k + 1) % 6]))] for k in range(6))
            for vs in self.hex_vertices
        )
        vh: list[list[int]] = [[] for _ in range(self.n_vertices)]
        for h, vs in enumerate(self.hex_vertices):
            for v in vs:
                vh[v].append(h)
        self.vertex_hexes = tuple(tuple(x) for x in vh)
        ve: list[list[int]] = [[] for _ in range(self.n_vertices)]
        for i, (a, b) in enumerate(self.edges):
            ve[a].append(i)
            ve[b].append(i)
        self.vertex_edges = tuple(tuple(x) for x in ve)
        self.vertex_neighbors = tuple(
            tuple(self.edges[e][1] if self.edges[e][0] == v else self.edges[e][0] for e in self.vertex_edges[v])
            for v in range(self.n_vertices)
        )
        eh: list[list[int]] = [[] for _ in range(self.n_edges)]
        for h, es in enumerate(self.hex_edges):
            for e in es:
                eh[e].append(h)
        self.edge_hexes = tuple(tuple(x) for x in eh)
        self.hex_neighbors = tuple(
            tuple(
                self.cell_index[(dc + ddc, r + dr)]
                for ddc, dr in (STEP[k] for k in ("e", "ne", "nw", "w", "sw", "se"))
                if (dc + ddc, r + dr) in self.cell_index
            )
            for dc, r in cells
        )
        self.coast = self._coast()

    def __eq__(self, other: object) -> bool:
        return isinstance(other, Geometry) and other.cells == self.cells

    def __hash__(self) -> int:
        return hash(self.cells)

    def __deepcopy__(self, memo: dict[int, Any]) -> Geometry:
        return self  # never changes

    def side(self, h: int, side: str) -> int:
        """The edge on that side of hex h ("ne", "e", … "nw")."""
        return self.hex_edges[h][SIDES.index(side)]

    def edge_between(self, a: int, b: int) -> int:
        return self.edge_index[(min(a, b), max(a, b))]

    def _coast(self) -> tuple[int, ...]:
        """The rim: sides that belong to one hex only, clockwise from the top."""
        cx = sum(x for x, _ in self.hex_xy) / self.n_hexes
        cy = sum(y for _, y in self.hex_xy) / self.n_hexes
        rim = [e for e in range(self.n_edges) if len(self.edge_hexes[e]) == 1]

        def angle(e: int) -> float:
            a, b = self.edges[e]
            x = (self.vertex_xy[a][0] + self.vertex_xy[b][0]) / 2 - cx
            y = (self.vertex_xy[a][1] + self.vertex_xy[b][1]) / 2 - cy
            return (math.degrees(math.atan2(x, -y)) + 360 - 1e-6) % 360  # 0 = straight up, growing clockwise

        return tuple(sorted(rim, key=angle))

    def public(self) -> dict[str, object]:
        """The geometry the client draws."""
        return {
            "hexes": [[round(x, 4), round(y, 4)] for x, y in self.hex_xy],
            "vertices": [[round(x, 4), round(y, 4)] for x, y in self.vertex_xy],
            "edges": [list(e) for e in self.edges],
            "hex_vertices": [list(vs) for vs in self.hex_vertices],
            "coast": list(self.coast),
        }


# The base island: 19 hexes with |q|, |r|, |q + r| <= 2 (axial), i.e. dc = 2q + r.
HEXES: tuple[tuple[int, int], ...] = tuple((q, r) for r in range(-2, 3) for q in range(-2, 3) if abs(q + r) <= 2)
BASE_GEO = Geometry(tuple((2 * q + r, r) for q, r in HEXES))
N_HEXES = BASE_GEO.n_hexes  # 19
HEX_INDEX = {c: i for i, c in enumerate(HEXES)}
HEX_XY = BASE_GEO.hex_xy
VERTEX_XY = BASE_GEO.vertex_xy
HEX_VERTICES = BASE_GEO.hex_vertices
EDGES = BASE_GEO.edges
N_VERTICES = BASE_GEO.n_vertices  # 54
N_EDGES = BASE_GEO.n_edges  # 72
EDGE_INDEX = BASE_GEO.edge_index
VERTEX_HEXES = BASE_GEO.vertex_hexes
VERTEX_EDGES = BASE_GEO.vertex_edges
VERTEX_NEIGHBORS = BASE_GEO.vertex_neighbors
HEX_EDGES = BASE_GEO.hex_edges
HEX_NEIGHBORS = BASE_GEO.hex_neighbors
COAST = BASE_GEO.coast  # 30 sides
# Nine harbour berths spread around the shore (3, 3, 4 coast sides apart, three times round).
HARBOR_EDGES: tuple[int, ...] = tuple(COAST[i] for i in (1, 4, 7, 11, 14, 17, 21, 24, 27))


def edge_between(a: int, b: int) -> int:
    return EDGE_INDEX[(min(a, b), max(a, b))]


# ---------------------------------------------------------------------- layouts
@dataclass(frozen=True)
class Layout:
    """One island (or archipelago): what lies where at the start. `start` (beginner set-up only): per colour,
    ((town, road), (town, road)); the second town pays out its neighbouring terrain at the start.

    Seafarers maps also carry sea, gold fields and fog (hexes still face down), the pirate, islands (`region`: an id
    per land hex, -1 elsewhere) and the scenario's own pieces in `extra` (see `catan.game.scenarios`)."""

    key: str
    terrain: tuple[str, ...]  # per hex
    number: tuple[int, ...]  # per hex, 0 where there is no number
    harbors: tuple[tuple[int, str], ...]  # (edge, kind)
    start: tuple[tuple[tuple[int, int], tuple[int, int]], ...] | None = None
    geo: Geometry = BASE_GEO
    robber: int | None = -1  # -1: the (first) desert; None: off the board (on the frame)
    pirate: int | None = None  # None: on the frame (or no pirate)
    region: tuple[int, ...] = ()
    fog: tuple[tuple[str, ...], tuple[int, ...]] = ((), ())  # the face-down hexes and numbers (shuffled by the game)
    extra: dict[str, Any] = field(default_factory=dict)

    @property
    def desert(self) -> int:
        return self.terrain.index("desert")

    @property
    def robber_start(self) -> int | None:
        return self.desert if self.robber == -1 else self.robber

    def resource(self, h: int) -> int | None:
        return TERRAIN_RESOURCE.get(self.terrain[h])

    def vertex_harbor(self) -> tuple[str | None, ...]:
        out: list[str | None] = [None] * self.geo.n_vertices
        for e, kind in self.harbors:
            for v in self.geo.edges[e]:
                out[v] = kind
        return tuple(out)

    def public(self) -> dict[str, object]:
        out: dict[str, object] = {
            "key": self.key,
            "terrain": list(self.terrain),
            "number": list(self.number),
            "harbors": [[e, k] for e, k in self.harbors],
        }
        if self.geo != BASE_GEO:
            out["cells"] = [list(c) for c in self.geo.cells]  # the client rebuilds the geometry from these
            out["markers"] = {k: self.extra[k] for k in ("wall", "bridge", "x") if k in self.extra}
        return out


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
    """The base island's geometry (the client draws Seafarers maps from the geometry sent with the game)."""
    return BASE_GEO.public()
