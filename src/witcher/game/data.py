"""Static data of The Witcher Adventure Game: the map, the heroes, the dice and the war track.

Everything the engine, the bots and the client need to agree on lives here (the client gets it through the game's
config endpoint, see `catalogue`). Cards are in `cards.py`."""

from __future__ import annotations

from typing import Any

COLS = ("r", "b", "p")  # red = combat, blue = magic, purple = diplomacy (leads and proofs)
COL_NAMES = {"r": "red", "b": "blue", "p": "purple"}
ROWS = ("travel", "investigate", "develop", "special", "rest")  # the five action rows of a hero sheet
WOUNDABLE = ("travel", "investigate", "develop", "special")  # rest cannot be wounded

# ------------------------------------------------------------------------------------------------ the map
REGIONS = ("gray", "purple", "red", "blue", "yellow", "green")  # the order of the obstacle zones on the board
REGION_ADJ: dict[str, tuple[str, ...]] = {
    "gray": ("purple", "red"),
    "purple": ("gray", "green", "red"),
    "red": ("gray", "purple", "green", "yellow", "blue"),
    "blue": ("red", "yellow"),
    "yellow": ("red", "green", "blue"),
    "green": ("purple", "yellow", "red"),
}
# location -> (region, lead slots on arrival, heals a wound on arrival). A slot is the set of colours to choose from.
LOCS: dict[str, tuple[str, tuple[str, ...], bool]] = {
    "Novigrad": ("red", ("rbp",), False),
    "Oxenfurt": ("red", ("bp",), False),
    "Wyzima": ("red", ("bp",), False),
    "Tretogor": ("gray", ("rbp",), False),
    "Kaer Morhen": ("gray", ("rb",), False),
    "Ard Carraigh": ("gray", ("rp",), False),
    "Shaerrawedd": ("purple", ("b",), False),
    "Ellander": ("purple", (), True),
    "Dol Blathanna": ("purple", ("bp",), False),
    "Vengerberg": ("green", ("p",), False),
    "Rivia": ("green", ("r",), False),
    "Mahakam": ("green", ("r",), False),
    "Duén Canell": ("blue", ("rb",), True),
    "Brokilon": ("blue", (), False),
    "Cintra": ("yellow", ("r", "p"), False),
    "Jaruga": ("yellow", (), False),
    "Maribor": ("yellow", ("p",), False),
}
# Plain routes, with the gold a sea route costs. Where several routes meet (a junction or a crossing) every pair of
# the places on it is one route apart.
_PLAIN: list[tuple[str, str, int]] = [
    ("Novigrad", "Oxenfurt", 0),
    ("Oxenfurt", "Wyzima", 0),
    ("Tretogor", "Ard Carraigh", 0),
    ("Ard Carraigh", "Kaer Morhen", 0),
    ("Ard Carraigh", "Shaerrawedd", 0),
    ("Vengerberg", "Rivia", 0),
    ("Rivia", "Mahakam", 0),
    ("Wyzima", "Brokilon", 0),
    ("Brokilon", "Duén Canell", 0),
    ("Cintra", "Jaruga", 0),
    ("Jaruga", "Maribor", 0),
    ("Novigrad", "Duén Canell", 2),
    ("Duén Canell", "Cintra", 1),
]
_JUNCTIONS = (
    ("Oxenfurt", "Tretogor", "Ellander"),  # J1
    ("Wyzima", "Mahakam", "Maribor"),  # J2
    ("Ellander", "Shaerrawedd", "Vengerberg", "Dol Blathanna"),  # the crossing
)


def _routes() -> list[tuple[str, str, int]]:
    out = list(_PLAIN)
    for grp in _JUNCTIONS:
        for i, a in enumerate(grp):
            for b in grp[i + 1 :]:
                out.append((a, b, 0))
    return out


ROUTES = _routes()
NEIGH: dict[str, list[tuple[str, int]]] = {name: [] for name in LOCS}
for _a, _b, _g in ROUTES:
    NEIGH[_a].append((_b, _g))
    NEIGH[_b].append((_a, _g))


def region_of(loc: str) -> str:
    return LOCS[loc][0]


def paths(src: str, max_routes: int) -> dict[tuple[str, int], int]:
    """Every (destination, routes used) reachable by moving along 1..max_routes routes without using a route twice
    -> the least gold the sea routes on the way cost."""
    best: dict[tuple[str, int], int] = {}

    def walk(at: str, used: frozenset[tuple[str, str]], n: int, gold: int) -> None:
        if n:
            k = (at, n)
            if k not in best or gold < best[k]:
                best[k] = gold
        if n == max_routes:
            return
        for to, g in NEIGH[at]:
            edge = (min(at, to), max(at, to))
            if edge not in used:
                walk(to, used | {edge}, n + 1, gold + g)

    walk(src, frozenset(), 0, 0)
    return {k: v for k, v in best.items() if k[0] != src or k[1] > 1} if max_routes else {}


# ------------------------------------------------------------------------------------------------ heroes and dice
# A die is six faces. Faces: sword, shield, dodge, ritual, sign (witcher sign), dsword (2 swords), dshield
# (2 shields), dodgeshield (dodge + shield), sworddshield (sword + 2 shields), blank.
FACE_RES: dict[str, dict[str, int]] = {
    "sword": {"sw": 1},
    "shield": {"sh": 1},
    "dodge": {"dg": 1},
    "ritual": {"sp": 1},
    "sign": {"sign": 1},
    "dsword": {"sw": 2},
    "dshield": {"sh": 2},
    "dodgeshield": {"dg": 1, "sh": 1},
    "sworddshield": {"sw": 1, "sh": 2},
    "blank": {},
}
BATTLE_DICE: tuple[tuple[str, ...], ...] = (
    ("sword", "shield", "shield", "shield", "shield", "blank"),
    ("sword", "sword", "sword", "shield", "shield", "blank"),
    ("sword", "sword", "sword", "sword", "shield", "blank"),
)
HEROES: dict[str, dict[str, Any]] = {
    "geralt": {
        "name": "Geralt",
        "title": "Geralt of Rivia",
        "start": "Kaer Morhen",
        "gold": 3,
        "quest": ("r",),
        "rates": {"r": 3, "b": 5, "p": 7},
        "special": "brew",
        "success": ("sign",),
        "dice": (
            ("sword", "sword", "shield", "shield", "sign", "sign"),
            ("sword", "dodge", "sign", "sign", "sign", "ritual"),
            ("dsword", "sword", "sword", "sword", "sign", "ritual"),
        ),
    },
    "triss": {
        "name": "Triss",
        "title": "Triss Merigold",
        "start": "Wyzima",
        "gold": 5,
        "quest": ("b",),
        "rates": {"b": 3, "p": 5, "r": 7},
        "special": "prepare",
        "success": ("ritual",),
        "dice": (("dodge", "dodge", "ritual", "ritual", "ritual", "ritual"),),
    },
    "dandelion": {
        "name": "Dandelion",
        "title": "Dandelion",
        "start": "Oxenfurt",
        "gold": 1,
        "quest": ("p",),
        "rates": {"p": 3, "b": 5, "r": 7},
        "special": "sing",
        "success": ("dodge",),
        "dice": (("dodge", "dodge", "dodge", "dodge", "ritual", "ritual"),),
    },
    "yarpen": {
        "name": "Yarpen",
        "title": "Yarpen Zigrin",
        "start": "Mahakam",
        "gold": 3,
        "quest": ("r", "p"),
        "rates": {"r": 5, "b": 5, "p": 5},
        "special": "command",
        "success": ("dshield", "dodgeshield"),
        "dice": (("sworddshield", "dodgeshield", "dodgeshield", "dshield", "dshield", "dodge"),),
    },
}
HERO_ORDER = ("geralt", "triss", "dandelion", "yarpen")

# ------------------------------------------------------------------------------------------------ war track
WAR_TRACK = ("ff", "bronze", "ff", "silver", "ff")  # clockwise from the top; the marker starts on the top space
TIERS = ("bronze", "silver", "gold")
START_OBSTACLES = {"gray": "bronze", "purple": "bronze", "red": "bronze", "blue": "ff", "yellow": "ff", "green": "ff"}


def outcome_order(enemy: dict[str, int]) -> list[tuple[str, str, str]]:
    """The numbers an enemy has, in the order their results are resolved: (number, dice result, word). Swords, shields,
    rituals; a ritual number that stands in place of the sword number is resolved in its place, before the shields
    (Rules Reference p. 6)."""
    order = [("att", "sw", "sword"), ("def", "sh", "shield"), ("sp", "sp", "ritual")]
    if enemy["att"] <= 0:
        order.insert(0, order.pop())
    return [x for x in order if enemy[x[0]] > 0]


def catalogue() -> dict[str, Any]:
    """The static part of the game the client needs once (map, heroes, dice)."""
    return {
        "locs": {n: {"region": r, "lead": list(s), "heal": h} for n, (r, s, h) in LOCS.items()},
        "routes": [[a, b, g] for a, b, g in ROUTES],
        "region_adj": {k: list(v) for k, v in REGION_ADJ.items()},
        "regions": list(REGIONS),
        "heroes": {
            k: {
                **{a: v[a] for a in ("name", "title", "start", "gold", "rates", "special")},
                "quest": list(v["quest"]),
                "success": list(v["success"]),
                "dice": [list(d) for d in v["dice"]],
            }
            for k, v in HEROES.items()
        },
        "hero_order": list(HERO_ORDER),
        "battle_dice": [list(d) for d in BATTLE_DICE],
        "war_track": list(WAR_TRACK),
    }
