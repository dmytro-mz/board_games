"""The 32 Animal cards and the 10 Nature's Spirit cards, as data.

A card shows a habitat pattern: a few hexes, each with the stack of tokens that must stand there (bottom first), and
one of them (offset 0,0) is where the cube goes. `points` are the points after 1, 2, ... cubes have left the card
(the card prints them top to bottom as the reverse: the topmost space without a cube scores).

Patterns are axial offsets (dq, dr); the card may be turned to any of the six orientations. A stack entry "*" is the
base of a Building: any brown, gray or red token (the Building itself is a red token on top of it).

Transcribed from the owner's photo of the cards; the numbers were checked against the points printed in the rule
book's examples (Shrew 17/10/5, Falcon 11/5, Raccoon 12/6, Flamingo 16/10, Fennec Fox 16/9).
"""

from __future__ import annotations

from dataclasses import dataclass

BLUE, GRAY, BROWN, GREEN, YELLOW, RED = "blue", "gray", "brown", "green", "yellow", "red"
COLORS = (BLUE, GRAY, BROWN, GREEN, YELLOW, RED)
TOKEN_COUNTS = {GRAY: 23, BLUE: 23, BROWN: 21, GREEN: 19, YELLOW: 19, RED: 15}
N_TOKENS = sum(TOKEN_COUNTS.values())  # 120

# Landscape each colour makes, the card strip colour, and the short letters used in the pattern tables below.
LANDSCAPE = {BLUE: "water", GRAY: "mountain", BROWN: "tree", GREEN: "tree", YELLOW: "field", RED: "building"}
_T = {1: BLUE, 2: GRAY, 3: BROWN, 4: GREEN, 5: YELLOW, 6: RED, 0: "*"}

Pattern = tuple[tuple[int, int, tuple[str, ...]], ...]


def _stack(*ids: int) -> tuple[str, ...]:
    return tuple(_T[i] for i in ids)


@dataclass(frozen=True)
class Card:
    id: int
    key: str
    name: str
    kind: str  # "animal" | "spirit"
    points: tuple[int, ...]  # cumulative: points after 1, 2, ... cubes (spirits: unused)
    pattern: Pattern
    rule: str = ""  # spirits: what the card scores, in words

    @property
    def spaces(self) -> int:
        return len(self.points) if self.kind == "animal" else 1

    @property
    def color(self) -> str:
        """The colour of the token the cube stands on (the card's coloured strip)."""
        top = next(s for dq, dr, s in self.pattern if (dq, dr) == (0, 0))[-1]
        return top if top != "*" else RED

    def public(self) -> dict[str, object]:
        return {
            "id": self.id,
            "key": self.key,
            "name": self.name,
            "kind": self.kind,
            "points": list(self.points),
            "pattern": [[dq, dr, list(s)] for dq, dr, s in self.pattern],
            "color": self.color,
            "rule": self.rule,
        }


def _animal(i: int, key: str, name: str, points: tuple[int, ...], *cells: tuple[int, int, tuple[int, ...]]) -> Card:
    return Card(i, key, name, "animal", points, tuple((dq, dr, _stack(*s)) for dq, dr, s in cells))


def _spirit(i: int, key: str, name: str, rule: str, *cells: tuple[int, int, tuple[int, ...]]) -> Card:
    return Card(i, key, name, "spirit", (), tuple((dq, dr, _stack(*s)) for dq, dr, s in cells), rule)


ANIMALS: tuple[Card, ...] = (
    _animal(0, "alligator", "Alligator", (4, 9, 15), (2, 0, (3, 3, 4)), (1, 0, (1,)), (0, 0, (1,))),
    _animal(1, "manta", "Manta Ray", (4, 10, 16), (1, 0, (2,)), (0, 1, (2,)), (0, 0, (1,))),
    _animal(2, "fish", "Fish", (3, 6, 10, 16), (1, 0, (2, 2, 2)), (0, 0, (1,))),
    _animal(3, "otter", "Otter", (5, 10, 16), (2, 0, (4,)), (1, 0, (4,)), (0, 0, (1,))),
    _animal(4, "frog", "Frog", (2, 4, 6, 10, 15), (1, 0, (4,)), (0, 0, (1,))),
    _animal(5, "duck", "Duck", (2, 4, 8, 13), (1, 0, (0, 6)), (0, 0, (1,))),
    _animal(6, "flamingo", "Flamingo", (4, 10, 16), (1, 0, (5,)), (0, 0, (1,)), (0, 1, (5,))),
    _animal(7, "gecko", "Gecko", (5, 10, 16), (2, 0, (5,)), (1, 0, (5,)), (0, 0, (0, 6))),
    _animal(8, "shrew", "Shrew", (5, 10, 17), (0, 1, (5,)), (0, 0, (0, 6)), (-1, 0, (5,))),
    _animal(9, "peacock", "Peacock", (5, 10, 17), (0, 1, (1,)), (0, 0, (0, 6)), (-1, 0, (1,))),
    _animal(10, "squirrel", "Squirrel", (4, 9, 15), (1, 0, (3, 3, 4)), (0, 0, (0, 6))),
    _animal(11, "hedgehog", "Hedgehog", (5, 12), (1, 0, (3, 4)), (0, 0, (0, 6)), (0, 1, (3, 4))),
    _animal(12, "bumblebee", "Bumblebee", (8, 18), (0, 1, (5,)), (0, 0, (3, 4)), (-1, 1, (5,)), (-1, 0, (5,))),
    _animal(13, "brownbear", "Brown Bear", (5, 11), (1, 0, (2, 2)), (0, 0, (4,)), (0, 1, (2, 2))),
    _animal(14, "rabbit", "Rabbit", (5, 10, 17), (2, 0, (0, 6)), (1, 0, (4,)), (0, 0, (4,))),
    _animal(15, "parrot", "Parrot", (4, 9, 14), (1, 0, (1,)), (0, 0, (3, 4)), (0, 1, (1,))),
    _animal(16, "warthog", "Warthog", (4, 8, 13), (1, 0, (0, 6)), (0, 0, (3, 4))),
    _animal(17, "koala", "Koala", (3, 6, 10, 15), (1, 0, (4,)), (0, 0, (3, 4))),
    _animal(18, "wolf", "Wolf", (4, 10, 16), (1, 0, (5,)), (0, 0, (3, 3, 4)), (0, 1, (5,))),
    _animal(19, "kingfisher", "Kingfisher", (5, 11, 18), (0, 1, (1,)), (0, 0, (3, 3, 4)), (-1, 0, (1,))),
    _animal(20, "penguin", "Penguin", (4, 10, 16), (0, 1, (1,)), (0, 0, (2,)), (-1, 0, (1,))),
    _animal(21, "bat", "Bat", (3, 6, 10, 15), (1, 0, (3, 3, 4)), (0, 0, (2,))),
    _animal(22, "fennec", "Fennec Fox", (4, 9, 16), (2, 0, (5,)), (1, 0, (2,)), (0, 0, (2,))),
    _animal(23, "monkey", "Arctic Monkey", (5, 11), (1, 0, (1,)), (0, 0, (2, 2)), (0, 1, (1,))),
    _animal(24, "falcon", "Falcon", (5, 11), (1, 0, (5,)), (0, 0, (2, 2, 2))),
    _animal(25, "meerkat", "Meerkat", (2, 5, 9, 14), (1, 0, (5,)), (0, 0, (2,))),
    _animal(26, "raven", "Raven", (4, 9), (0, 1, (0, 6)), (0, 0, (5,)), (-1, 0, (0, 6))),
    _animal(27, "alpaca", "Alpaca", (5, 12), (2, 0, (2, 2)), (1, 0, (5,)), (0, 0, (5,))),
    _animal(28, "arcticfox", "Arctic Fox", (5, 10, 17), (0, 1, (3, 4)), (0, 0, (5,)), (-1, 0, (3, 4))),
    _animal(29, "raccoon", "Raccoon", (6, 12), (0, 1, (1,)), (0, 0, (5,)), (-1, 1, (1,)), (-1, 0, (1,))),
    _animal(30, "ladybug", "Ladybug", (2, 5, 8, 12, 17), (1, 0, (4,)), (0, 0, (5,))),
    _animal(31, "panther", "Panther", (5, 11), (2, 0, (3, 4)), (1, 0, (3, 4)), (0, 0, (5,))),
)

SPIRITS: tuple[Card, ...] = (
    _spirit(
        32,
        "lion",
        "Lion",
        "2 points for each group of 1 or 2 yellow tokens, 10 for each group of 3 or more",
        (1, 0, (3, 4)),
        (0, 0, (5,)),
        (-1, 0, (5,)),
    ),
    _spirit(
        33,
        "butterfly",
        "Butterfly",
        "5 points for each group of yellow tokens, single ones included",
        (1, 1, (5,)),
        (1, 0, (1,)),
        (0, 1, (1,)),
        (0, 0, (5,)),
    ),
    _spirit(
        34,
        "deer",
        "Deer",
        "4 points for each Tree of height 2 and each Tree of height 3",
        (1, 0, (3, 3, 4)),
        (0, 0, (3, 4)),
        (-1, 0, (4,)),
    ),
    _spirit(
        35,
        "owl",
        "Owl",
        "3 points for each Tree of height 1 and of height 2, 1 point for each of height 3",
        (1, 0, (4,)),
        (0, 0, (3, 3, 4)),
        (0, 1, (4,)),
    ),
    _spirit(
        36,
        "cat",
        "Cat",
        "4 points for each group of Buildings, single ones included",
        (2, 0, (0, 6)),
        (1, 0, (4,)),
        (0, 0, (0, 6)),
    ),
    _spirit(
        37,
        "stork",
        "Stork",
        "6 points for each group of 2 or more Buildings",
        (2, 0, (5,)),
        (1, 0, (0, 6)),
        (0, 0, (0, 6)),
    ),
    _spirit(
        38,
        "ram",
        "Ram",
        "4 points for each Mountain of height 2 and each of height 3, isolated ones included",
        (1, 0, (2, 2)),
        (0, 0, (2, 2, 2)),
    ),
    _spirit(
        39,
        "marmot",
        "Marmot",
        "3 points for each Mountain of height 1 and of height 2, 1 for each of height 3, isolated ones included",
        (0, 1, (2,)),
        (0, 0, (2, 2)),
        (-1, 0, (2,)),
    ),
    _spirit(
        40,
        "dragonfly",
        "Dragonfly",
        "7 points for each group of 2 or more water tokens",
        (1, 0, (3, 4)),
        (0, 0, (1,)),
        (-1, 0, (3, 4)),
    ),
    _spirit(41, "turtle", "Turtle", "2 points for each water token", (1, 0, (2, 2)), (0, 0, (1,)), (-1, 0, (1,))),
)

CARDS: tuple[Card, ...] = ANIMALS + SPIRITS
ANIMAL_IDS = tuple(c.id for c in ANIMALS)
SPIRIT_IDS = tuple(c.id for c in SPIRITS)


def card(card_id: int) -> Card:
    return CARDS[card_id]
