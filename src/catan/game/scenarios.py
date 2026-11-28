"""Seafarers: the scenarios, their maps and how each one is set up.

Every map lies in a frame of 7 rows of hexes (pointy-top, in "doubled" cells (dc, r): x = dc * sqrt(3) / 2,
y = 1.5 * r). Frames come in three sizes: rows of 4/5/6/5/6/5/4 hexes (35), 5/6/7/6/7/6/5 (42) and 6/7/8/7/8/7/6 (49).
Maps are written row by row, one token per hex, left to right:

  F forest · H hills · P pasture · W fields · M mountains · D desert · G gold field · ~ sea · ? fog (face down)

followed by the hex's number (if it has one) and, rarely, a lower-case tag that splits an island into separate
regions (Through the Desert: the strip beyond the desert). Harbours sit on a side of a land hex: (dc, r, side, kind)
with side one of ne, e, se, sw, w, nw and kind "any" (3:1), a resource (2:1) or "?" (dealt at random).

The maps follow the rulebook's printed set-ups; the art and texts are our own.
"""

from __future__ import annotations

import random
from collections import deque
from dataclasses import dataclass, field
from typing import Any

from catan.game.board import FOG, GOLD, RESOURCES, SEA, Geometry, Layout

CODES = {"F": "forest", "H": "hills", "P": "pasture", "W": "fields", "M": "mountains", "D": "desert", "G": GOLD}
HARBOR_SET_9 = ("any", "any", "any", "any", *RESOURCES)  # 4 × 3:1 and one 2:1 per resource
HARBOR_SET_8 = ("any", "any", "any", *RESOURCES)
HARBOR_SET_6 = ("any", *RESOURCES)
HARBOR_SET_10 = ("any",) * 5 + RESOURCES


def frame(n: int) -> list[tuple[int, int]]:
    """The cells inside a frame whose top row holds n hexes (n = 4, 5, 6)."""
    rows = []
    for r in range(7):
        wide = (0, 1, 2, 1, 2, 1, 0)[r]
        first = 3 - wide
        rows += [(first + 2 * i, r) for i in range(n + wide)]
    return rows


@dataclass(frozen=True)
class Cell:
    terrain: str
    number: int = 0
    tag: str = ""


def parse(rows: str, n: int) -> dict[tuple[int, int], Cell]:
    lines = [ln.split() for ln in rows.strip().splitlines()]
    cells = frame(n)
    by_row: dict[int, list[tuple[int, int]]] = {}
    for c in cells:
        by_row.setdefault(c[1], []).append(c)
    out: dict[tuple[int, int], Cell] = {}
    assert len(lines) == 7, "seven rows"
    for r, toks in enumerate(lines):
        assert len(toks) == len(by_row[r]), f"row {r}: {len(toks)} hexes, the frame has {len(by_row[r])}"
        for c, tok in zip(by_row[r], toks, strict=True):
            if tok == "~":
                out[c] = Cell(SEA)
            elif tok == "?":
                out[c] = Cell(FOG)
            else:
                tag = tok[-1] if tok[-1].islower() else ""
                body = tok[:-1] if tag else tok
                out[c] = Cell(CODES[body[0]], int(body[1:]) if len(body) > 1 else 0, tag)
    return out


@dataclass(frozen=True)
class MapSpec:
    n: int  # frame size (hexes in the top row)
    rows: str
    harbors: tuple[tuple[int, int, str, str], ...]
    robber: tuple[int, int] | None  # None: on the frame (off the board)
    pirate: tuple[int, int] | None = None
    fog: tuple[str, ...] = ()  # the face-down hexes (terrain codes)
    fog_numbers: tuple[int, ...] = ()
    extra: dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class Variant:
    """How the rulebook's variable set-up reshuffles a map."""

    groups: tuple[str, ...] = ("land",)  # land | main | other | main_nodesert | faceup: cells shuffled among themselves
    no_red_touch: bool = True
    no_low_on: tuple[str, ...] = ()  # terrains that may not get 2, 3, 11 or 12
    no_red_on_gold: bool = False
    forbid: dict[tuple[int, int], tuple[int, ...]] = field(default_factory=dict)  # per cell: numbers it may not get
    robber: str = "fixed"  # fixed | twelve | desert


@dataclass(frozen=True)
class Scenario:
    key: str
    number: int
    name: str
    blurb: str
    win: int
    maps: dict[int, MapSpec]  # by player count
    variant: Variant | dict[int, Variant] | None = None  # None: no variable set-up
    bonus: int = 0  # victory points for the first settlement on each new island
    bonus_mode: str | None = None  # "small": islands other than the main one · "foreign": not a home island
    start: str | None = None  # "main": starting settlements on the main island · "large": not on small islands
    no_small: bool = False  # no settlements on the small islands at all (Cloth for Catan)
    numbered_only: bool = False  # settlements only next to a hex with a number (The Forgotten Tribe)
    longest: bool = True
    army: bool = True
    robber: bool = True
    pirate: bool = True
    starts: int = 2  # starting settlements per player
    rules: tuple[str, ...] = ()  # the scenario's own rules, as short sentences (rule book and lobby)

    def variant_for(self, n: int) -> Variant | None:
        if isinstance(self.variant, dict):
            return self.variant.get(n)
        return self.variant


# ---------------------------------------------------------------------- the maps
NEW_SHORES_3 = MapSpec(
    4,
    """
    H12 G5 ~ ~
    ~ ~ ~ P4 M9
    ~ W4 P6 ~ W3 ~
    P2 M5 F10 ~ G4
    H8 P10 P9 F8 ~ ~
    W11 M3 H11 ~ M8
    W6 F5 ~ H10
    """,
    (
        (3, 2, "w", "straw"),
        (5, 2, "e", "any"),
        (1, 4, "nw", "stone"),
        (7, 4, "ne", "sheep"),
        (1, 4, "sw", "any"),
        (3, 6, "w", "brick"),
        (5, 6, "e", "any"),
        (5, 6, "sw", "wood"),
    ),
    robber=(3, 0),
)
NEW_SHORES_4 = MapSpec(
    5,
    """
    M8 P11 ~ G4 ~
    ~ ~ ~ ~ H5 M2
    ~ P5 F6 M4 ~ F9 ~
    W12 H11 W3 P9 ~ G10
    H6 F10 D W11 F5 ~ ~
    M3 P4 H9 P8 ~ H3
    W8 F2 M10 ~ W6
    """,
    (
        (3, 2, "w", "any"),
        (7, 2, "nw", "stone"),
        (8, 3, "ne", "any"),
        (1, 4, "nw", "sheep"),
        (1, 4, "sw", "brick"),
        (9, 4, "se", "straw"),
        (3, 6, "w", "any"),
        (5, 6, "sw", "wood"),
        (7, 6, "e", "any"),
    ),
    robber=(5, 4),
)
FOUR_ISLANDS_3 = MapSpec(
    4,
    """
    ~ ~ W4 P3
    M4 F9 ~ W9 H5
    P6 M10 ~ F8 H11 ~
    ~ ~ ~ ~ ~
    W11 M8 F3 ~ H10 H6
    F5 P9 ~ M2 W5
    P12 ~ ~ ~
    """,
    (
        (1, 2, "nw", "any"),
        (4, 1, "se", "stone"),
        (10, 1, "ne", "any"),
        (9, 2, "sw", "brick"),
        (1, 4, "ne", "wood"),
        (1, 4, "sw", "any"),
        (8, 5, "nw", "any"),
        (11, 4, "se", "straw"),
        (4, 5, "se", "sheep"),
    ),
    robber=(3, 6),
)
FOUR_ISLANDS_4 = MapSpec(
    4,
    """
    P8 ~ F9 F11
    H10 ~ M3 W12 P5
    W5 F3 ~ H5 M10 ~
    ~ ~ F6 ~ ~
    H4 P9 ~ ~ F9 P11
    W6 M4 H2 ~ M8
    P10 W11 ~ W4
    """,
    (
        (2, 1, "w", "straw"),
        (1, 2, "se", "any"),
        (6, 3, "nw", "any"),
        (10, 1, "se", "wood"),
        (11, 4, "nw", "stone"),
        (4, 5, "ne", "any"),
        (11, 4, "se", "any"),
        (1, 4, "sw", "brick"),
        (3, 6, "w", "sheep"),
    ),
    robber=(8, 1),
)
FOG_3 = MapSpec(
    5,
    """
    ? ? ~ H6 F11
    ? ? ? ~ F5 W3
    ~ ~ ~ ? ~ P8 P9
    F6 P5 ~ ? ~ M4
    ~ H11 F9 ~ ? ~ ~
    ~ M8 W10 ~ ? ?
    ~ P12 ~ ? ?
    """,
    (
        (9, 0, "ne", "any"),
        (11, 0, "e", "sheep"),
        (13, 2, "ne", "straw"),
        (12, 3, "e", "any"),
        (2, 3, "sw", "stone"),
        (3, 4, "sw", "wood"),
        (5, 6, "w", "any"),
        (6, 5, "se", "brick"),
    ),
    robber=(5, 6),
    fog=("~", "~", "G", "G", "H", "H", "F", "P", "W", "W", "M", "M"),
    fog_numbers=(3, 3, 4, 5, 6, 8, 9, 10, 11, 12),
)
FOG_4 = MapSpec(
    5,
    """
    ? ~ H4 W10 M3
    ? ? ~ P9 F6 H12
    ~ ~ ? ~ ~ P10 M8
    M3 ~ ? ? ~ W11
    W6 F4 ~ ? ? ~ F5
    H9 P8 ~ ? ? ~
    P2 F5 ~ ? ?
    """,
    (
        (7, 0, "ne", "sheep"),
        (11, 0, "nw", "straw"),
        (11, 0, "e", "any"),
        (13, 2, "ne", "brick"),
        (13, 4, "ne", "any"),
        (2, 3, "w", "wood"),
        (1, 4, "sw", "stone"),
        (3, 6, "w", "any"),
        (3, 6, "se", "any"),
    ),
    robber=(12, 1),
    fog=("~", "~", "G", "G", "H", "H", "F", "P", "W", "W", "M", "M"),
    fog_numbers=(3, 4, 5, 6, 8, 9, 10, 11, 11, 12),
)
DESERT_3 = MapSpec(
    4,
    """
    G4s D ~ M8
    F3s D F4 ~ P12
    W6s D H5 P6 ~ ~
    ~ M3 F10 ~ G5
    F11 H6 W2 H9 ~ ~
    M10 W9 F8 ~ W9
    P8 P4 ~ M5
    """,
    (
        (6, 1, "ne", "wood"),
        (3, 4, "nw", "straw"),
        (7, 4, "ne", "any"),
        (1, 4, "sw", "sheep"),
        (7, 4, "se", "any"),
        (3, 6, "w", "stone"),
        (3, 6, "se", "brick"),
        (5, 6, "e", "any"),
    ),
    robber=(4, 1),
)
DESERT_4 = MapSpec(
    5,
    """
    G10s D F5 ~ M9
    M11s D H3 P6 ~ W4
    W8s D M8 W10 F4 ~ H2
    ~ F10 H11 P9 ~ ~
    H12 H6 W5 F8 ~ G5 P3
    P3 P11 M4 ~ ~ ~
    ~ F9 ~ M6 W12
    """,
    (
        (7, 0, "e", "brick"),
        (9, 2, "ne", "any"),
        (9, 2, "se", "any"),
        (4, 3, "w", "sheep"),
        (7, 4, "se", "any"),
        (2, 5, "w", "straw"),
        (2, 5, "se", "stone"),
        (5, 6, "e", "wood"),
        (5, 6, "sw", "any"),
    ),
    robber=(4, 1),
)
TRIBE = MapSpec(
    6,
    """
    G M ~ D M W
    ~ ~ ~ ~ ~ ~ ~
    W6 F9 M11 H5 F6 M4 ~ P
    P10 H8 P4 W12 F5 P2 ~
    F11 W9 M3 P8 H10 W3 ~ F
    ~ ~ ~ ~ ~ ~ ~
    D H ~ H D G
    """,
    (
        (3, 0, "nw", "?"),
        (9, 0, "nw", "?"),
        (15, 2, "ne", "?"),
        (15, 4, "se", "?"),
        (3, 6, "sw", "?"),
        (9, 6, "se", "?"),
    ),
    robber=(11, 6),
    pirate=(7, 0),
    extra={
        "vp": ((3, 0, "ne"), (9, 0, "ne"), (13, 0, "ne"), (15, 2, "e"), (15, 4, "e"), (3, 6, "se"), (9, 6, "sw"),
               (13, 6, "se")),
        "dev": ((3, 0, "w"), (13, 0, "e"), (3, 6, "w"), (13, 6, "e")),
    },
)  # fmt: skip
CLOTH = MapSpec(
    5,
    """
    F4 P6 H5 P11 W8
    W3 F12 ~ ~ F3 M9
    W12 ~ ~ G ~ ~ ~
    ~ D ~ ~ D ~
    ~ ~ ~ G ~ ~ M2
    H9 W2 ~ ~ P11 M4
    P10 F6 M5 W10 H8
    """,
    (
        (3, 0, "ne", "?"),
        (9, 0, "nw", "?"),
        (2, 1, "w", "?"),
        (12, 1, "e", "?"),
        (13, 4, "e", "?"),
        (2, 5, "w", "?"),
        (12, 5, "se", "?"),
        (5, 6, "sw", "?"),
        (9, 6, "se", "?"),
    ),
    robber=(1, 2),
    # villages: (cell, corner (0 top, 3 bottom), number)
    extra={"villages": ((4, 3, 0, 10), (4, 3, 3, 9), (7, 2, 0, 11), (7, 2, 3, 8), (7, 4, 0, 6), (7, 4, 3, 3),
                        (10, 3, 0, 4), (10, 3, 3, 5))},
)  # fmt: skip
PIRATES = MapSpec(
    6,
    """
    G11 M6 ~ ~ W4 H5
    H ~ ~ D ~ M9 F10
    W4 ~ ~ D ~ F3 P8 F5
    ~ M8 ~ ~ W6 H9 P12
    W10 ~ ~ D ~ P11 F8 P9
    H ~ ~ P ~ M5 F2
    G3 M6 ~ ~ W10 H4
    """,
    (
        (11, 0, "nw", "?"),
        (13, 0, "nw", "?"),
        (13, 0, "e", "?"),
        (14, 1, "e", "?"),
        (14, 3, "e", "?"),
        (15, 4, "se", "?"),
        (14, 5, "se", "?"),
        (11, 6, "se", "?"),
    ),
    robber=None,
    pirate=(9, 6),
    extra={
        # the pirate fleet's course round the middle of the board, clockwise (it starts on (9, 6))
        "path": ((7, 0), (9, 0), (10, 1), (9, 2), (8, 3), (9, 4), (10, 5), (9, 6), (7, 6), (6, 5), (5, 4), (6, 3),
                 (5, 2), (6, 1)),
        # per colour (red, blue, orange, white): (cell, corner) of the fortress and the beachhead, and the starting
        # settlement (cell, corner) with its ship (cell, side)
        "fortress": ((3, 0, 0), (1, 4, 2), (3, 6, 3), (1, 2, 1)),
        "beachhead": ((5, 0, 1), (4, 3, 3), (5, 6, 2), (4, 3, 0)),
        "start": (((11, 0, 3), (11, 0, "sw")), ((10, 3, 3), (10, 3, "sw")), ((11, 6, 0), (11, 6, "nw")),
                  ((10, 3, 0), (10, 3, "nw"))),
    },
)  # fmt: skip
WONDERS = MapSpec(
    6,
    """
    G8 H2 ~ M10 ~ ~
    ~ ~ ~ F11 ~ D ~
    M12 W6 H11 W10 P3 F9 D ~
    M3 W4 M6 P5 H4 D ~
    H8 P9 ~ ~ H10 ~ ~ G6
    ~ F3 ~ F8 W9 ~ F4
    M5 ~ P11 P2 ~ W5
    """,
    (
        (3, 2, "nw", "?"),
        (7, 2, "nw", "?"),
        (9, 2, "ne", "?"),
        (2, 3, "w", "?"),
        (4, 3, "se", "?"),
        (4, 5, "w", "?"),
        (10, 5, "ne", "?"),
        (10, 5, "se", "?"),
        (7, 6, "se", "?"),
    ),
    robber=(12, 3),
    extra={
        "wall": ((11, 2, 0), (11, 2, 1), (11, 2, 2), (11, 2, 3), (10, 3, 2)),
        "bridge": ((4, 5, 2), (7, 6, 5)),
        "x": ((4, 5, 1), (4, 5, 3), (7, 6, 0), (7, 6, 4)),
    },
)

# The Wonders of Catan: what it takes to begin one, and what each of its four levels costs.
WONDER_INFO: dict[str, dict[str, Any]] = {
    "bridge": {"name": "Great Bridge", "needs": "a building at a Great Bridge marker",
               "cost": {"wood": 3, "sheep": 1, "straw": 1}},
    "theater": {"name": "Grand Theater", "needs": "two cities", "cost": {"brick": 1, "wood": 1, "sheep": 3}},
    "wall": {"name": "Great Wall", "needs": "a building at a Great Wall marker",
             "cost": {"brick": 3, "wood": 1, "straw": 1}},
    "monument": {"name": "Grand Monument", "needs": "a city at a harbour and a route of 5 roads or ships",
                 "cost": {"straw": 3, "stone": 2}},
    "castle": {"name": "Grand Castle", "needs": "a city and 6 victory points",
               "cost": {"brick": 1, "straw": 1, "stone": 3}},
}  # fmt: skip
WONDER_LEVELS = 4

SCENARIOS: dict[str, Scenario] = {
    s.key: s
    for s in (
        Scenario(
            "new_shores",
            1,
            "Heading for New Shores",
            "Settle the main island, then sail to the small islands around it.",
            14,
            {3: NEW_SHORES_3, 4: NEW_SHORES_4},
            variant={
                3: Variant(groups=("main", "other"), robber="twelve"),
                4: Variant(groups=("main", "other"), robber="desert"),
            },
            bonus=2,
            bonus_mode="small",
            start="main",
            rules=("Start on the main island.", "Your first settlement on each small island: +2 points."),
        ),
        Scenario(
            "four_islands",
            2,
            "The Four Islands",
            "Four islands, no mainland: choose your home and explore the rest.",
            13,
            {3: FOUR_ISLANDS_3, 4: FOUR_ISLANDS_4},
            variant=Variant(no_red_touch=False, no_low_on=("forest", "pasture"), robber="twelve"),
            bonus=2,
            bonus_mode="foreign",
            rules=(
                "Your starting settlements make their islands your home islands.",
                "Your first settlement on each other island: +2 points.",
            ),
        ),
        Scenario(
            "fog_islands",
            3,
            "The Fog Islands",
            "Sail into the fog: every new road or ship next to it reveals land or sea.",
            12,
            {3: FOG_3, 4: FOG_4},
            variant=Variant(groups=("faceup",), no_red_touch=False, robber="twelve"),
            rules=("A road or ship next to a fogged hex reveals it; new land pays you one of its resource.",),
        ),
        Scenario(
            "desert",
            4,
            "Through the Desert",
            "A desert cuts the big island in two. Cross it, or sail to the islands east.",
            14,
            {3: DESERT_3, 4: DESERT_4},
            variant=Variant(groups=("main_nodesert", "other"), no_red_on_gold=True),
            bonus=2,
            bonus_mode="small",
            start="main",
            rules=(
                "Start on the main island (this side of the desert).",
                "Your first settlement beyond the desert and on each small island: +2 points.",
            ),
        ),
        Scenario(
            "forgotten_tribe",
            5,
            "The Forgotten Tribe",
            "Sail along the tribe's islands to collect points, cards and harbours.",
            13,
            {3: TRIBE, 4: TRIBE},
            variant=Variant(
                groups=("main",),
                no_red_touch=False,
                forbid={(11, 2): (5, 6, 8, 9), (12, 3): (5, 6, 8, 9), (11, 4): (5, 6, 8, 9)},
            ),
            start="main",
            numbered_only=True,
            rules=(
                "Settlements only next to a hex with a number; the robber too.",
                "A ship on a point token takes it (+1 point); on a card, takes the card; on a harbour, takes it to"
                " place by one of your coastal settlements.",
            ),
        ),
        Scenario(
            "cloth",
            6,
            "Cloth for Catan",
            "Link the villages on the small islands by ship and trade for cloth.",
            14,
            {3: CLOTH, 4: CLOTH},
            variant=Variant(groups=("numbered",), robber="twelve"),
            start="large",
            no_small=True,
            longest=False,
            starts=3,
            rules=(
                "Three starting settlements; only the third pays at the start.",
                "A route of ships from your building to a village: 1 cloth now, 1 whenever its number rolls.",
                "Every 2 cloth: 1 point. Five villages run out of cloth: most points wins.",
                "No settlements on the small islands, no Longest Route.",
            ),
        ),
        Scenario(
            "pirate_islands",
            7,
            "The Pirate Islands",
            "Build a warship line west and storm your pirate fortress.",
            10,
            {3: PIRATES, 4: PIRATES},
            start="main",
            longest=False,
            army=False,
            robber=False,
            rules=(
                "The pirate fleet sails round the middle on every roll and attacks towns it passes.",
                "One line of ships, shortest way: to your beachhead, then to your fortress.",
                "Knights turn ships into warships. A seven steals one card from anyone.",
                "Win: take your fortress and have 10 points.",
            ),
        ),
        Scenario(
            "wonders",
            8,
            "The Wonders of Catan",
            "Race to build one of five wonders, level by level.",
            10,
            {3: WONDERS, 4: WONDERS},
            variant=Variant(groups=("main_nodesert",), no_red_touch=False, forbid={(11, 2): (6, 8), (10, 3): (6, 8)}),
            bonus=1,
            bonus_mode="small",
            start="main",
            pirate=False,
            rules=(
                "Meet a wonder's needs to claim it; each of its four levels costs the same five cards.",
                "Win: finish your wonder, or have 10 points and the highest wonder.",
                "Your first settlement on each small island: +1 point.",
            ),
        ),
        Scenario(
            "new_world",
            9,
            "New World",
            "A new map every game: islands, numbers and harbours at random.",
            12,
            {},
            variant=None,
            bonus=1,
            bonus_mode="foreign",
            rules=(
                "Your starting settlements make their islands your home islands.",
                "Your first settlement on each other island: +1 point.",
            ),
        ),
    )
}
SCENARIO_KEYS = tuple(SCENARIOS)


# ---------------------------------------------------------------------- building a layout
def _islands(geo: Geometry, terrain: list[str], tags: list[str]) -> list[int]:
    """Region id per hex: land hexes joined by land of the same tag; the biggest region is 0. -1 off land."""
    land = [t not in (SEA, FOG) for t in terrain]
    comp = [-1] * geo.n_hexes
    groups: list[list[int]] = []
    for h in range(geo.n_hexes):
        if not land[h] or comp[h] >= 0:
            continue
        comp[h] = len(groups)
        group = [h]
        q = deque([h])
        while q:
            x = q.popleft()
            for y in geo.hex_neighbors[x]:
                if land[y] and comp[y] < 0 and tags[y] == tags[h]:
                    comp[y] = comp[h]
                    group.append(y)
                    q.append(y)
        groups.append(group)
    order = sorted(range(len(groups)), key=lambda g: (-len(groups[g]), min(groups[g])))
    rank = {g: i for i, g in enumerate(order)}
    return [rank[c] if c >= 0 else -1 for c in comp]


def _red_touch(geo: Geometry, number: list[int]) -> bool:
    return any(
        number[h] in (6, 8) and any(number[x] in (6, 8) for x in geo.hex_neighbors[h]) for h in range(geo.n_hexes)
    )


def _vertex(geo: Geometry, cell: tuple[int, int], corner: int) -> int:
    return geo.hex_vertices[geo.cell_index[cell]][corner]


def _side(geo: Geometry, cell: tuple[int, int], side: str) -> int:
    return geo.side(geo.cell_index[cell], side)


def _shuffle(spec: MapSpec, variant: Variant, cells: list[tuple[int, int]], data: dict[tuple[int, int], Cell],
             region: list[int], geo: Geometry, rng: random.Random) -> dict[tuple[int, int], Cell]:  # fmt: skip
    """Deal the land of each group afresh until the variant's number rules hold."""
    land = [c for c in cells if data[c].terrain not in (SEA, FOG)]

    def group(name: str) -> list[tuple[int, int]]:
        rg = {c: region[geo.cell_index[c]] for c in land}
        if name in ("land", "faceup"):
            return land
        if name == "numbered":
            return [c for c in land if data[c].number]
        if name == "main":
            return [c for c in land if rg[c] == 0]
        if name == "main_nodesert":
            return [c for c in land if rg[c] == 0 and data[c].terrain != "desert"]
        return [c for c in land if rg[c] != 0 and data[c].terrain != "desert"]  # "other": the rest of the land

    groups = [group(g) for g in variant.groups]
    for _ in range(5000):
        out = dict(data)
        for g in groups:
            terr = [data[c].terrain for c in g]
            nums = [data[c].number for c in g if data[c].number]
            rng.shuffle(terr)
            rng.shuffle(nums)
            it = iter(nums)
            for c, t in zip(g, terr, strict=True):
                out[c] = Cell(t, 0 if t == "desert" else next(it), data[c].tag)
        number = [out[c].number for c in cells]
        if variant.no_red_touch and _red_touch(geo, number):
            continue
        ok = True
        for c in land:
            x = out[c]
            if variant.no_low_on and x.terrain in variant.no_low_on and x.number in (2, 3, 11, 12):
                ok = False
            if variant.no_red_on_gold and x.terrain == GOLD and x.number in (6, 8):
                ok = False
            if x.number in variant.forbid.get(c, ()):
                ok = False
        if ok:
            return out
    raise RuntimeError("no variable set-up found")


def build(key: str, n_players: int, variable: bool, rng: random.Random) -> Layout:
    """The scenario's map for this many players: printed (fixed) or reshuffled by its variable set-up."""
    sc = SCENARIOS[key]
    if key == "new_world":
        return new_world(rng)
    spec = sc.maps[n_players]
    cells = frame(spec.n)
    geo = Geometry(tuple(sorted(cells, key=lambda c: (c[1], c[0]))))
    cells = list(geo.cells)
    data = parse(spec.rows, spec.n)
    tags = [data[c].tag for c in cells]
    region = _islands(geo, [data[c].terrain for c in cells], tags)
    variant = sc.variant_for(n_players) if variable else None
    harbor_kinds = [k for *_, k in spec.harbors]
    robber_cell = spec.robber
    if variant is not None:
        data = _shuffle(spec, variant, cells, data, region, geo, rng)
        rng.shuffle(harbor_kinds)
        if variant.robber == "twelve":
            robber_cell = next(c for c in cells if data[c].number == 12)
        elif variant.robber == "desert":
            robber_cell = next(c for c in cells if data[c].terrain == "desert")
    if "?" in harbor_kinds:
        dealt = list({9: HARBOR_SET_9, 8: HARBOR_SET_8, 6: HARBOR_SET_6}[len(harbor_kinds)])
        rng.shuffle(dealt)
        harbor_kinds = dealt
    if key == "cloth" and variable:
        robber_cell = rng.choice([c for c in cells if data[c].number == 12])
    terrain = tuple(data[c].terrain for c in cells)
    number = tuple(data[c].number for c in cells)
    harbors = tuple(
        (_side(geo, (dc, r), side), kind) for (dc, r, side, _), kind in zip(spec.harbors, harbor_kinds, strict=True)
    )
    extra = _extra(key, spec, geo, rng)
    if key == "forgotten_tribe":  # the harbours wait on the sea to be collected by ship
        extra["tokens"].update({e: ["harbor", k] for e, k in harbors})
        harbors = ()
    fog_terrain = tuple(CODES.get(t, SEA) if t != "~" else SEA for t in spec.fog)
    return Layout(
        key=key,
        terrain=terrain,
        number=number,
        harbors=harbors,
        geo=geo,
        robber=geo.cell_index[robber_cell] if robber_cell is not None else None,
        pirate=geo.cell_index[spec.pirate] if spec.pirate is not None else None,
        region=tuple(region),
        fog=(fog_terrain, spec.fog_numbers),
        extra=extra,
    )


def _extra(key: str, spec: MapSpec, geo: Geometry, rng: random.Random) -> dict[str, Any]:
    x = spec.extra
    if key == "forgotten_tribe":
        kinds = list(HARBOR_SET_6)
        rng.shuffle(kinds)
        tokens: dict[int, list[str]] = {}
        for dc, r, side in x["vp"]:
            tokens[_side(geo, (dc, r), side)] = ["vp"]
        for dc, r, side in x["dev"]:
            tokens[_side(geo, (dc, r), side)] = ["dev"]
        return {"tokens": tokens}
    if key == "cloth":
        return {"villages": [[_vertex(geo, (dc, r), k), num] for dc, r, k, num in x["villages"]]}
    if key == "pirate_islands":
        return {
            "path": [geo.cell_index[c] for c in x["path"]],
            "fortress": [_vertex(geo, (dc, r), k) for dc, r, k in x["fortress"]],
            "beachhead": [_vertex(geo, (dc, r), k) for dc, r, k in x["beachhead"]],
            "start": [[_vertex(geo, (a, b), k), _side(geo, (c, d), s)] for (a, b, k), (c, d, s) in x["start"]],
        }
    if key == "wonders":
        return {name: [_vertex(geo, (dc, r), k) for dc, r, k in x[name]] for name in ("wall", "bridge", "x")}
    return {}


# ---------------------------------------------------------------------- New World
NEW_WORLD_TERRAIN = {SEA: 19, "hills": 4, "forest": 5, "pasture": 5, "fields": 5, "mountains": 4}
NEW_WORLD_NUMBERS = (2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 12)


def new_world(rng: random.Random) -> Layout:
    """Hexes laid at random in the middle frame, numbers dealt with the red ones apart, ten harbours placed one at a
    time on free coast sides at least one side apart (players take turns in the book; here they fall at random)."""
    cells = frame(5)
    geo = Geometry(tuple(sorted(cells, key=lambda c: (c[1], c[0]))))
    while True:
        terrain = [t for t, k in NEW_WORLD_TERRAIN.items() for _ in range(k)]
        rng.shuffle(terrain)
        region = _islands(geo, terrain, [""] * geo.n_hexes)
        sizes = [region.count(i) for i in range(max(region) + 1)]
        if len(sizes) >= 2 and sizes[0] >= 6 and sum(1 for s in sizes if s == 1) <= 2:
            break
    for _ in range(5000):
        nums = list(NEW_WORLD_NUMBERS)
        rng.shuffle(nums)
        it = iter(nums)
        number = [0 if t == SEA else next(it) for t in terrain]
        if not _red_touch(geo, number):
            break
    coast = [
        e
        for e in range(geo.n_edges)
        if any(terrain[h] != SEA for h in geo.edge_hexes[e])
        and (len(geo.edge_hexes[e]) == 1 or any(terrain[h] == SEA for h in geo.edge_hexes[e]))
    ]
    kinds = list(HARBOR_SET_10)
    rng.shuffle(kinds)
    harbors: list[tuple[int, str]] = []
    used: set[int] = set()
    rng.shuffle(coast)
    for e in coast:
        if len(harbors) == len(kinds):
            break
        a, b = geo.edges[e]
        if {a, b} & used:
            continue  # a free side between any two harbours
        harbors.append((e, kinds[len(harbors)]))
        used.update((a, b))
    return Layout(
        key="new_world",
        terrain=tuple(terrain),
        number=tuple(number),
        harbors=tuple(sorted(harbors)),
        geo=geo,
        robber=None,
        pirate=None,
        region=tuple(region),
    )


__all__ = ["SCENARIOS", "SCENARIO_KEYS", "WONDER_INFO", "WONDER_LEVELS", "Scenario", "build", "frame", "new_world"]
