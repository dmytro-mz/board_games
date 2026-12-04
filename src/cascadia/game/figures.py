"""The pictures on the scoring cards: small hex formations drawn next to the numbers.

Pure data, in axial hex coordinates (see tiles.py). Every picture is a real board that the real scorer is asked about
in tests/cascadia/test_figures.py, so a card can never show a formation that scores something else than its number.

A card's picture is one of
  panels   one little board per row of the card's table (row i of the table goes with panel i): the formation that
           earns that row's points, drawn next to the row's number, like the printed cards;
  example  one board that shows how the card counts (for cards that count things around a hex or along a line of
           sight), drawn beside the table.

A cell is [q, r], [q, r, animal] or [q, r, animal, mark]. No animal means "the animal of this card", so the same
picture serves the Family card for any animal. A mark is "ok" (counted) or "no" (looks like it counts but does not).
`ghosts` are empty hexes worth showing, `links` are lines of sight between two hexes.
"""

from __future__ import annotations

from cascadia.game.tiles import DIRS, neighbors

Cell = list


def _cells(*groups) -> list[Cell]:
    return [list(c) for g in groups for c in g]


def _shift(cells, dq: int, dr: int) -> list[tuple]:
    return [(c[0] + dq, c[1] + dr, *c[2:]) for c in cells]


def _panel(cells, score: int | None = None, *, ghosts=(), links=(), caption: str | None = None) -> dict:
    """`score` is what the scorer must give for the whole board (the table's number, except for a bonus row)."""
    out: dict = {"cells": [list(c) for c in cells]}
    if score is not None:
        out["score"] = score
    if ghosts:
        out["ghosts"] = [list(g) for g in ghosts]
    if links:
        out["links"] = [list(link) for link in links]
    if caption:
        out["caption"] = caption
    return out


def _ring(center, arcs):
    """Cells on the ring around `center`, given as direction indexes."""
    cq, cr = center
    return [(cq + DIRS[d][0], cr + DIRS[d][1]) for d in arcs]


# ------------------------------------------------------------------------------------------------ shapes
PAIR = [(0, 0), (1, 0)]
TRIANGLE = [(0, 0), (1, 0), (0, 1)]
RHOMBUS = [(0, 0), (1, 0), (0, 1), (1, 1)]
SNAKE = [(0, 0), (1, 0), (2, 0), (2, 1), (1, 2), (0, 2), (-1, 3)]  # a winding run; any prefix is a run too

# ------------------------------------------------------------------------------------------------ the cards
FIGURES: dict[str, dict[str, dict]] = {
    "bear": {
        "A": {
            "mode": "panels",
            "items": [
                _panel(_shift(PAIR, 0, 0), 4),
                _panel(_shift(PAIR, 0, 0) + _shift(PAIR, 3, 0), 11),
                _panel(_shift(PAIR, 0, 0) + _shift(PAIR, 3, 0) + _shift(PAIR, -1, 2), 19),
                _panel(_shift(PAIR, 0, 0) + _shift(PAIR, 3, 0) + _shift(PAIR, -1, 2) + _shift(PAIR, 2, 2), 27),
            ],
        },
        "B": {"mode": "panels", "items": [_panel(TRIANGLE, 10)]},
        "C": {
            "mode": "panels",
            "items": [
                _panel([(0, 0)], 2),
                _panel(PAIR, 5),
                _panel(TRIANGLE, 8),
                # one group of each size: 2 + 5 + 8 and the bonus of 3
                _panel([(0, 0), *_shift(PAIR, 2, 0), *_shift(TRIANGLE, 0, 2)], 18),
            ],
        },
        "D": {
            "mode": "panels",
            "items": [
                _panel([(0, 0), (0, 1)], 5),
                _panel([(0, 0), (1, 0), (1, 1)], 8),
                _panel([(0, 0), (1, 0), (1, 1), (2, 1)], 13),
            ],
        },
    },
    "elk": {
        "A": {
            "mode": "panels",
            "items": [
                _panel([(0, 0)], 2),
                _panel(PAIR, 5),
                _panel([(0, 0), (0, 1), (0, 2)], 9),
                _panel([(0, 3), (1, 2), (2, 1), (3, 0)], 13),
            ],
        },
        "B": {
            "mode": "panels",
            "items": [_panel([(0, 0)], 2), _panel(PAIR, 5), _panel(TRIANGLE, 9), _panel(RHOMBUS, 13)],
        },
        "C": {
            "mode": "panels",
            "items": [
                _panel([(0, 0)], 2),
                _panel(PAIR, 4),
                _panel(TRIANGLE, 7),
                _panel(RHOMBUS, 10),
                _panel([(0, 0), (1, 0), (2, 0), (0, 1), (1, 1)], 14),
                _panel([(0, 0), (1, 0), (2, 0), (0, 1), (1, 1), (2, 1)], 18),
                _panel([(0, 0), (1, -1), (1, 0), (0, 1), (-1, 1), (-1, 0), (0, -1)], 23),
                _panel([(0, 0), (1, -1), (1, 0), (0, 1), (-1, 1), (-1, 0), (0, -1), (2, -1)], 28),
            ],
        },
        "D": {
            "mode": "panels",
            "items": [
                _panel(_ring((0, 0), range(n)), score, ghosts=[(0, 0)])
                for n, score in enumerate((2, 5, 8, 12, 16, 21), 1)
            ],
        },
    },
    "salmon": {
        "A": {
            "mode": "panels",
            "items": [_panel(SNAKE[:n], score) for n, score in enumerate((2, 5, 8, 12, 16, 20, 25), 1)],
        },
        "B": {"mode": "panels", "items": [_panel(SNAKE[:n], score) for n, score in enumerate((2, 4, 9, 11, 17), 1)]},
        "C": {"mode": "panels", "items": [_panel(SNAKE[:n], score) for n, score in ((3, 10), (4, 12), (5, 15))]},
        "D": {
            "mode": "example",
            "items": [
                _panel(
                    [
                        (0, 0),
                        (1, 0),
                        (2, 0),
                        (0, -1, "bear", "ok"),
                        (-1, 1, "fox", "ok"),
                        (3, -1, "hawk", "ok"),
                        (2, 1, "elk", "ok"),
                    ],
                    7,
                    caption="3 salmon + 4 animals touching = 7",
                )
            ],
        },
    },
    "hawk": {
        "A": {
            "mode": "example",
            "items": [
                _panel(
                    [
                        (0, 0, None, "ok"),
                        (2, 0, None, "ok"),
                        (4, 0, None, "ok"),
                        (1, 2, None, "no"),
                        (2, 2, None, "no"),
                    ],
                    8,
                    caption="3 lone hawks = 8 (touching hawks are not alone)",
                )
            ],
        },
        "B": {
            "mode": "example",
            "items": [
                _panel(
                    [(0, 0, None, "ok"), (3, 0, None, "ok"), (3, 2, None, "ok"), (1, 1, None, "no")],
                    9,
                    links=[(0, 0, 3, 0), (3, 0, 3, 2)],
                    caption="3 hawks that see another hawk = 9",
                )
            ],
        },
        "C": {
            "mode": "example",
            "items": [
                _panel(
                    [(0, 0), (3, 0), (3, 2), (0, 2)],
                    12,
                    links=[(0, 0, 3, 0), (3, 0, 3, 2), (3, 2, 0, 2), (0, 2, 0, 0)],
                    caption="4 lines of sight x 3 = 12",
                )
            ],
        },
        "D": {
            "mode": "panels",
            "items": [
                _panel([(0, 0), (1, 0, "bear"), (2, 0)], 4, links=[(0, 0, 2, 0)]),
                _panel([(0, 0), (1, 0, "bear"), (2, 0, "elk"), (3, 0)], 7, links=[(0, 0, 3, 0)]),
                _panel([(0, 0), (1, 0, "bear"), (2, 0, "elk"), (3, 0, "salmon"), (4, 0)], 9, links=[(0, 0, 4, 0)]),
            ],
        },
    },
    "fox": {
        "A": {
            "mode": "example",
            "items": [
                _panel(
                    [(0, 0), (1, -1, "bear", "ok"), (1, 0, "elk", "ok"), (0, 1, "salmon", "ok"), (-1, 1, "bear", "no")],
                    3,
                    caption="bear, elk, salmon = 3 kinds = 3",
                )
            ],
        },
        "B": {
            "mode": "example",
            "items": [
                _panel(
                    [
                        (0, 0),
                        (1, -1, "elk", "ok"),
                        (1, 0, "elk", "ok"),
                        (0, 1, "bear", "ok"),
                        (-1, 1, "bear", "ok"),
                        (-1, 0, "hawk", "no"),
                    ],
                    5,
                    caption="2 pairs (elk, bear) = 5",
                )
            ],
        },
        "C": {
            "mode": "example",
            "items": [
                _panel(
                    [
                        (0, 0),
                        (1, -1, "elk", "ok"),
                        (1, 0, "elk", "ok"),
                        (0, 1, "elk", "ok"),
                        (-1, 1, "bear", "no"),
                        (-1, 0, "salmon", "no"),
                    ],
                    3,
                    caption="most of one kind: 3 elk = 3",
                )
            ],
        },
        "D": {
            "mode": "example",
            "items": [
                _panel(
                    [
                        (0, 0),
                        (1, 0),
                        (0, -1, "elk", "ok"),
                        (1, -1, "elk", "ok"),
                        (-1, 0, "bear", "ok"),
                        (-1, 1, "bear", "ok"),
                        (2, -1, "hawk", "no"),
                        (2, 0, "salmon", "no"),
                    ],
                    7,
                    caption="2 pairs around the two foxes = 7",
                )
            ],
        },
    },
    # the Family card: groups of any shape, whatever the animal
    "family": {
        "F": {
            "mode": "panels",
            "items": [_panel([(0, 0)], 2), _panel(PAIR, 5), _panel(RHOMBUS, 9)],
        }
    },
}


def _show_surroundings(cards: dict[str, dict]) -> None:
    """Foxes score from what stands around them, so draw the empty hexes around every fox too."""
    for fig in cards.values():
        for item in fig["items"]:
            taken = {(c[0], c[1]) for c in item["cells"]}
            foxes = [(c[0], c[1]) for c in item["cells"] if len(c) < 3 or not c[2]]
            item["ghosts"] = sorted([list(n) for h in foxes for n in neighbors(h) if n not in taken])


_show_surroundings(FIGURES["fox"])
