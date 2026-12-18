"""The 72 land tiles of the base game: 24 kinds (A–X, lettered as in the rule book's tile list) with their counts.

A tile is described once, in its printed orientation, as *pieces*: city segments, road segments, the monastery and
field segments. Sides are numbered N=0, E=1, S=2, W=3 (clockwise) and every side has two *halves* (the two field
halves a road or a field edge has), numbered clockwise: half `2*side` and `2*side + 1` (N0 is the left half of the
north side, N1 the right one, E0 the upper half of the east side…).

* a city or road piece lists the sides it touches; a road that lists one side ends inside the tile (`end`: a village or
  crossing, a city, the monastery);
* a field piece lists its halves and the city pieces that border it (they supply a city to the farmers there);
* `at` is where a follower stands on the piece, in a 100 x 100 tile, in the printed orientation.

Everything is rotated clockwise in quarter turns (`rot` 0..3) by the helpers below. The engine and the bots only ever
use these helpers; the client draws the same data.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import cache
from typing import Any

N, E, S, W = range(4)
SIDE_NAMES = "NESW"
DELTA = ((0, -1), (1, 0), (0, 1), (-1, 0))  # x grows to the east, y to the south
CITY, ROAD, FIELD, MONASTERY = "city", "road", "field", "monastery"
KINDS = (CITY, ROAD, FIELD, MONASTERY)


@dataclass(frozen=True)
class Piece:
    kind: str
    sides: tuple[int, ...] = ()  # city, road: the sides it touches
    halves: tuple[int, ...] = ()  # field: its half edges
    shield: int = 0  # city: pennants
    end: str = ""  # road touching one side: what it ends at ("village", "city" or "monastery")
    cities: tuple[int, ...] = ()  # field: indices of the city pieces that border it
    at: tuple[int, int] = (50, 50)  # where a follower stands

    def public(self) -> dict[str, Any]:
        out: dict[str, Any] = {"kind": self.kind, "at": list(self.at)}
        if self.sides:
            out["sides"] = list(self.sides)
        if self.halves:
            out["halves"] = list(self.halves)
        if self.shield:
            out["shield"] = self.shield
        if self.end:
            out["end"] = self.end
        return out


@dataclass(frozen=True)
class TileType:
    key: str
    count: int
    pieces: tuple[Piece, ...]
    title: str
    edges: tuple[str, str, str, str]  # per side: "c" city, "r" road, "f" field

    def of_kind(self, kind: str) -> list[int]:
        return [i for i, p in enumerate(self.pieces) if p.kind == kind]

    def public(self) -> dict[str, Any]:
        return {
            "key": self.key,
            "count": self.count,
            "title": self.title,
            "edges": "".join(self.edges),
            "pieces": [p.public() for p in self.pieces],
        }


def _city(*sides: int, shield: int = 0, at: tuple[int, int] = (50, 50)) -> Piece:
    return Piece(CITY, sides=sides, shield=shield, at=at)


def _road(*sides: int, end: str = "", at: tuple[int, int] = (50, 50)) -> Piece:
    return Piece(ROAD, sides=sides, end=end, at=at)


def _field(*halves: int, cities: tuple[int, ...] = (), at: tuple[int, int]) -> Piece:
    return Piece(FIELD, halves=halves, cities=cities, at=at)


def _monastery(at: tuple[int, int] = (50, 48)) -> Piece:
    return Piece(MONASTERY, at=at)


# half edges: N0 N1 E0 E1 S0 S1 W0 W1 = 0..7
_ALL = (0, 1, 2, 3, 4, 5, 6, 7)

_DEFS: tuple[tuple[str, int, str, tuple[Piece, ...]], ...] = (
    (
        "A",
        2,
        "Monastery with a road",
        (_monastery(), _road(S, end="monastery", at=(50, 84)), _field(*_ALL, at=(17, 20))),
    ),
    ("B", 4, "Monastery", (_monastery(), _field(*_ALL, at=(17, 20)))),
    ("C", 1, "City, shield", (_city(N, E, S, W, shield=1),)),
    (
        "D",
        4,
        "City edge, road across",
        (
            _city(N, at=(50, 13)),
            _road(E, W, at=(50, 52)),
            _field(2, 7, cities=(0,), at=(76, 40)),
            _field(3, 4, 5, 6, at=(50, 82)),
        ),
    ),
    ("E", 5, "City edge", (_city(N, at=(50, 13)), _field(2, 3, 4, 5, 6, 7, cities=(0,), at=(50, 70)))),
    (
        "F",
        2,
        "City across, shield",
        (
            _city(N, S, shield=1),
            _field(2, 3, cities=(0,), at=(88, 50)),
            _field(6, 7, cities=(0,), at=(12, 50)),
        ),
    ),
    (
        "G",
        1,
        "City across",
        (
            _city(N, S),
            _field(2, 3, cities=(0,), at=(88, 50)),
            _field(6, 7, cities=(0,), at=(12, 50)),
        ),
    ),
    (
        "H",
        3,
        "Two city edges, opposite",
        (_city(N, at=(50, 12)), _city(S, at=(50, 88)), _field(2, 3, 6, 7, cities=(0, 1), at=(50, 50))),
    ),
    (
        "I",
        2,
        "Two city edges, side by side",
        (_city(N, at=(50, 12)), _city(W, at=(12, 50)), _field(2, 3, 4, 5, cities=(0, 1), at=(66, 66))),
    ),
    (
        "J",
        3,
        "City edge, road bend",
        (
            _city(N, at=(50, 13)),
            _road(S, W, at=(40, 62)),
            _field(2, 3, 4, 7, cities=(0,), at=(78, 52)),
            _field(5, 6, at=(14, 88)),
        ),
    ),
    (
        "K",
        3,
        "City edge, road bend",
        (
            _city(N, at=(50, 13)),
            _road(E, S, at=(60, 62)),
            _field(3, 4, at=(86, 88)),
            _field(5, 6, 7, 2, cities=(0,), at=(22, 52)),
        ),
    ),
    (
        "L",
        3,
        "City edge, three roads",
        (
            _city(N, at=(50, 13)),
            _road(E, end="village", at=(80, 52)),
            _road(S, end="village", at=(50, 82)),
            _road(W, end="village", at=(20, 52)),
            _field(3, 4, at=(78, 82)),
            _field(5, 6, at=(22, 82)),
            _field(7, 2, cities=(0,), at=(50, 40)),
        ),
    ),
    ("M", 2, "City corner, shield", (_city(N, W, shield=1, at=(30, 30)), _field(2, 3, 4, 5, cities=(0,), at=(68, 68)))),
    ("N", 3, "City corner", (_city(N, W, at=(30, 30)), _field(2, 3, 4, 5, cities=(0,), at=(68, 68)))),
    (
        "O",
        2,
        "City corner, road bend, shield",
        (
            _city(N, W, shield=1, at=(30, 30)),
            _road(E, S, at=(60, 62)),
            _field(2, 5, cities=(0,), at=(50, 44)),
            _field(3, 4, at=(86, 88)),
        ),
    ),
    (
        "P",
        3,
        "City corner, road bend",
        (
            _city(N, W, at=(30, 30)),
            _road(E, S, at=(60, 62)),
            _field(2, 5, cities=(0,), at=(50, 44)),
            _field(3, 4, at=(86, 88)),
        ),
    ),
    (
        "Q",
        1,
        "Three city edges, shield",
        (_city(N, E, W, shield=1, at=(50, 30)), _field(4, 5, cities=(0,), at=(50, 92))),
    ),
    ("R", 3, "Three city edges", (_city(N, E, W, at=(50, 30)), _field(4, 5, cities=(0,), at=(50, 92)))),
    (
        "S",
        2,
        "Three city edges, road, shield",
        (
            _city(N, E, W, shield=1, at=(50, 30)),
            _road(S, end="city", at=(50, 88)),
            _field(4, cities=(0,), at=(82, 90)),
            _field(5, cities=(0,), at=(18, 90)),
        ),
    ),
    (
        "T",
        1,
        "Three city edges, road",
        (
            _city(N, E, W, at=(50, 30)),
            _road(S, end="city", at=(50, 88)),
            _field(4, cities=(0,), at=(82, 90)),
            _field(5, cities=(0,), at=(18, 90)),
        ),
    ),
    (
        "U",
        8,
        "Straight road",
        (_road(N, S, at=(50, 50)), _field(1, 2, 3, 4, at=(80, 50)), _field(5, 6, 7, 0, at=(20, 50))),
    ),
    (
        "V",
        9,
        "Curved road",
        (_road(S, W, at=(40, 60)), _field(5, 6, at=(12, 88)), _field(7, 0, 1, 2, 3, 4, at=(66, 34))),
    ),
    (
        "W",
        4,
        "Three roads",
        (
            _road(E, end="village", at=(80, 52)),
            _road(S, end="village", at=(50, 82)),
            _road(W, end="village", at=(20, 52)),
            _field(3, 4, at=(78, 82)),
            _field(5, 6, at=(22, 82)),
            _field(7, 0, 1, 2, at=(50, 24)),
        ),
    ),
    (
        "X",
        1,
        "Four roads",
        (
            _road(N, end="village", at=(50, 20)),
            _road(E, end="village", at=(80, 50)),
            _road(S, end="village", at=(50, 80)),
            _road(W, end="village", at=(20, 50)),
            _field(1, 2, at=(80, 20)),
            _field(3, 4, at=(80, 80)),
            _field(5, 6, at=(20, 80)),
            _field(7, 0, at=(20, 20)),
        ),
    ),
)


def _edges(pieces: tuple[Piece, ...]) -> tuple[str, str, str, str]:
    out = ["f"] * 4
    for p in pieces:
        for side in p.sides:
            out[side] = "c" if p.kind == CITY else "r"
    return out[0], out[1], out[2], out[3]


TYPES: dict[str, TileType] = {
    key: TileType(key, count, pieces, title, _edges(pieces)) for key, count, title, pieces in _DEFS
}
KEYS = tuple(TYPES)
N_TILES = sum(t.count for t in TYPES.values())  # 72, the starting tile included
START = "D"  # the starting tile: a city edge with a road across (one of the four D tiles; printed upright)


# ------------------------------------------------------------------ rotation
def rot_side(side: int, rot: int) -> int:
    return (side + rot) % 4


def rot_half(half: int, rot: int) -> int:
    return ((half // 2 + rot) % 4) * 2 + half % 2


def rot_at(at: tuple[int, int], rot: int) -> tuple[int, int]:
    x, y = at
    for _ in range(rot % 4):
        x, y = 100 - y, x
    return x, y


@cache
def edges_at(tile: str, rot: int) -> tuple[str, str, str, str]:
    """The edge kinds of the tile turned `rot` quarter turns clockwise (index = side)."""
    e = TYPES[tile].edges
    return tuple(e[(s - rot) % 4] for s in range(4))  # type: ignore[return-value]


@cache
def side_pieces(tile: str, rot: int) -> tuple[tuple[int, ...], tuple[int, ...]]:
    """Per side of the turned tile: the index of the city/road piece that touches it (-1 for none), and per half
    edge: the index of the field piece that holds it. Returned as (side -> piece [4], half -> field piece [8])."""
    t = TYPES[tile]
    side_piece = [-1] * 4
    half_piece = [-1] * 8
    for i, p in enumerate(t.pieces):
        for s in p.sides:
            side_piece[rot_side(s, rot)] = i
        for h in p.halves:
            half_piece[rot_half(h, rot)] = i
    return tuple(side_piece), tuple(half_piece)


@cache
def signature(tile: str, rot: int) -> tuple[Any, ...]:
    """How the turned tile looks (pieces by kind, sides, halves, pennants, ends): equal for turns that look alike."""
    t = TYPES[tile]
    items = []
    for p in t.pieces:
        items.append(
            (
                p.kind,
                tuple(sorted(rot_side(s, rot) for s in p.sides)),
                tuple(sorted(rot_half(h, rot) for h in p.halves)),
                p.shield,
                p.end,
            )
        )
    return tuple(sorted(items))


@cache
def rotations(tile: str) -> tuple[int, ...]:
    """The turns that look different (a straight road has two, a monastery one)."""
    seen: set[tuple[Any, ...]] = set()
    out = []
    for r in range(4):
        sig = signature(tile, r)
        if sig not in seen:
            seen.add(sig)
            out.append(r)
    return tuple(out)


def canonical_rot(tile: str, rot: int) -> int:
    """The first turn that looks like `rot` (so a client may send any of them)."""
    sig = signature(tile, rot)
    return next(r for r in range(4) if signature(tile, r) == sig)


def catalogue() -> dict[str, Any]:
    return {key: t.public() for key, t in TYPES.items()}


def deck() -> list[str]:
    """Every tile but the starting one (71), in catalogue order (the game shuffles it)."""
    out = []
    for key, t in TYPES.items():
        out.extend([key] * (t.count - (1 if key == START else 0)))
    return out
