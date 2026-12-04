"""The components: 85 habitat tiles, 5 starter clusters, terrains, animals and hex geometry.

The habitat tiles were transcribed one by one from a photo of the whole set. Checks that the transcription is
right (tests/cascadia/test_tiles.py): 25 keystones (5 per habitat, 5 per animal), 60 two-habitat tiles (6 of every
pair of habitats), 45 tiles with two animals and 15 with three, and 32 icons of every animal.

Geometry: axial coordinates (q, r) on a pointy-top grid. The six directions run clockwise from north-east:
    0 NE (+1,-1)   1 E (+1,0)   2 SE (0,+1)   3 SW (-1,+1)   4 W (-1,0)   5 NW (0,-1)
A tile has one terrain on each of its six edges, listed in that order for rotation 0; rotating a tile clockwise by
`rot` steps puts its edge `e` on direction `(e + rot) % 6`. Two tiles share a matching edge when the terrains on
the two sides of the shared edge (directions d and (d + 3) % 6) are the same.
"""

from __future__ import annotations

from dataclasses import dataclass

Hex = tuple[int, int]

TERRAINS = ("mountain", "forest", "prairie", "wetland", "river")
ANIMALS = ("bear", "elk", "salmon", "hawk", "fox")
TERRAIN_TITLES = {
    "mountain": "Mountains",
    "forest": "Forests",
    "prairie": "Prairies",
    "wetland": "Wetlands",
    "river": "Rivers",
}
ANIMAL_TITLES = {"bear": "Bear", "elk": "Elk", "salmon": "Salmon", "hawk": "Hawk", "fox": "Fox"}

DIRS: tuple[Hex, ...] = ((1, -1), (1, 0), (0, 1), (-1, 1), (-1, 0), (0, -1))

_T = {"M": "mountain", "F": "forest", "P": "prairie", "W": "wetland", "R": "river"}
_A = {"B": "bear", "E": "elk", "S": "salmon", "H": "hawk", "X": "fox"}


def neighbors(h: Hex) -> list[Hex]:
    q, r = h
    return [(q + dq, r + dr) for dq, dr in DIRS]


def opposite(d: int) -> int:
    return (d + 3) % 6


@dataclass(frozen=True)
class Tile:
    id: int
    edges: tuple[str, ...]  # the terrain on each of the six edges at rotation 0
    animals: tuple[str, ...]  # the wildlife that may be placed here (1-3)
    keystone: bool  # one terrain, one animal: placing that animal here earns a Nature Token

    @property
    def terrains(self) -> tuple[str, ...]:
        return tuple(dict.fromkeys(self.edges))

    def rotated(self, rot: int) -> tuple[str, ...]:
        """The terrain on each direction when the tile is turned `rot` steps clockwise."""
        return tuple(self.edges[(d - rot) % 6] for d in range(6))

    def rotations(self) -> range:
        """The turns that give different pictures (a one-terrain tile looks the same turned any way)."""
        return range(1) if len(self.terrains) == 1 else range(6)


# (terrains, animals), 85 tiles: 25 keystones, then 10 pairs of habitats with 6 tiles each.
_CATALOGUE = (
    ("M", "B"),
    ("M", "E"),
    ("M", "E"),
    ("M", "H"),
    ("M", "H"),
    ("F", "B"),
    ("F", "B"),
    ("F", "E"),
    ("F", "X"),
    ("F", "X"),
    ("P", "E"),
    ("P", "E"),
    ("P", "S"),
    ("P", "S"),
    ("P", "X"),
    ("W", "H"),
    ("W", "S"),
    ("W", "S"),
    ("W", "X"),
    ("W", "X"),
    ("R", "B"),
    ("R", "B"),
    ("R", "H"),
    ("R", "H"),
    ("R", "S"),
    ("MF", "BEH"),
    ("MF", "BEX"),
    ("MF", "BH"),
    ("MF", "BX"),
    ("MF", "EH"),
    ("MF", "EX"),
    ("MP", "BEX"),
    ("MP", "BS"),
    ("MP", "BSX"),
    ("MP", "EH"),
    ("MP", "ES"),
    ("MP", "HX"),
    ("MW", "BES"),
    ("MW", "BHX"),
    ("MW", "BS"),
    ("MW", "EH"),
    ("MW", "EX"),
    ("MW", "HS"),
    ("MR", "BE"),
    ("MR", "BH"),
    ("MR", "BS"),
    ("MR", "BHS"),
    ("MR", "EH"),
    ("MR", "HS"),
    ("FP", "BE"),
    ("FP", "BX"),
    ("FP", "ES"),
    ("FP", "ESX"),
    ("FP", "EX"),
    ("FP", "SX"),
    ("FW", "BS"),
    ("FW", "BX"),
    ("FW", "EH"),
    ("FW", "ES"),
    ("FW", "EHS"),
    ("FW", "HX"),
    ("FR", "BE"),
    ("FR", "BS"),
    ("FR", "BX"),
    ("FR", "EH"),
    ("FR", "EHX"),
    ("FR", "SX"),
    ("PW", "ES"),
    ("PW", "ESX"),
    ("PW", "EX"),
    ("PW", "HX"),
    ("PW", "HS"),
    ("PW", "HSX"),
    ("PR", "BHX"),
    ("PR", "BSX"),
    ("PR", "BX"),
    ("PR", "EH"),
    ("PR", "ES"),
    ("PR", "HX"),
    ("WR", "BH"),
    ("WR", "BS"),
    ("WR", "BHS"),
    ("WR", "HX"),
    ("WR", "HS"),
    ("WR", "SX"),
)


def _make(i: int, terrains: str, animals: str) -> Tile:
    ts = [_T[c] for c in terrains]
    edges = tuple(ts * 6) if len(ts) == 1 else tuple([ts[0]] * 3 + [ts[1]] * 3)
    return Tile(i, edges, tuple(_A[c] for c in animals), keystone=len(ts) == 1)


N_HABITAT_TILES = len(_CATALOGUE)
HABITAT_TILES: tuple[Tile, ...] = tuple(_make(i, t, a) for i, (t, a) in enumerate(_CATALOGUE))

# Starter clusters: three tiles, top (0,0), bottom-left (-1,1) and bottom-right (0,1). The top tile is a keystone tile;
# the two lower ones are cut between two habitats along a line through two opposite corners. The edge lists are in
# direction order (NE, E, SE, SW, W, NW): bottom-left has its first habitat on NE/W/NW and its second on E/SE/SW;
# bottom-right has its first habitat on NE/E/NW and its second on SE/SW/W.
STARTER_CELLS: tuple[Hex, ...] = ((0, 0), (-1, 1), (0, 1))
_STARTERS = (
    ("W", "H", ("R", "F", "SEH"), ("P", "M", "BX")),
    ("M", "B", ("F", "W", "HEX"), ("R", "P", "SB")),
    ("F", "E", ("M", "R", "HEB"), ("W", "P", "XS")),
    ("R", "S", ("P", "F", "SEB"), ("M", "W", "XH")),
    ("P", "X", ("W", "R", "SHX"), ("F", "M", "BE")),
)


def _starter_tiles(base: int, top: str, top_animal: str, left: tuple[str, str, str], right: tuple[str, str, str]):
    t = _T[top]
    tiles = [Tile(base, (t,) * 6, (_A[top_animal],), keystone=True)]
    a, b, animals = (_T[left[0]], _T[left[1]], left[2])
    # first habitat on NE (0), W (4), NW (5); second on E (1), SE (2), SW (3)
    tiles.append(Tile(base + 1, (a, b, b, b, a, a), tuple(_A[c] for c in animals), keystone=False))
    a, b, animals = (_T[right[0]], _T[right[1]], right[2])
    # first habitat on NE (0), E (1), NW (5); second on SE (2), SW (3), W (4)
    tiles.append(Tile(base + 2, (a, a, b, b, b, a), tuple(_A[c] for c in animals), keystone=False))
    return tiles


STARTER_TILES: tuple[Tile, ...] = tuple(
    tile
    for i, (top, an, left, right) in enumerate(_STARTERS)
    for tile in _starter_tiles(N_HABITAT_TILES + 3 * i, top, an, left, right)
)
N_STARTERS = len(_STARTERS)
ALL_TILES: tuple[Tile, ...] = HABITAT_TILES + STARTER_TILES


def tile(i: int) -> Tile:
    return ALL_TILES[i]


def starter_ids(starter: int) -> tuple[int, int, int]:
    base = N_HABITAT_TILES + 3 * starter
    return base, base + 1, base + 2


def catalogue() -> list[dict[str, object]]:
    """The tile list for the browser: id, six edge terrains, animals, keystone."""
    return [{"id": t.id, "edges": list(t.edges), "animals": list(t.animals), "keystone": t.keystone} for t in ALL_TILES]
