"""Draw our own puzzles: every picture is a few shapes (in cell units), rasterised to the grid, then checked and saved.

    uv run python scripts/nonograms/draw.py [--sheet shots/nonograms/original.png] [--write]

A puzzle must be solvable line by line (no guessing). Where a picture is ambiguous, `settle` flips the fewest edge cells
that make it logical and says which. `--write` saves src/nonograms/puzzles/original/<id>.non.
"""

from __future__ import annotations

import argparse
import math
from collections.abc import Callable
from pathlib import Path

from PIL import Image, ImageDraw

from nonograms.game.lines import clue_of, solve_grid

S = 16  # supersampling
OUT = Path(__file__).parents[2] / "src/nonograms/puzzles/original"


class Pen:
    def __init__(self, w: int, h: int) -> None:
        self.w, self.h = w, h
        self.im = Image.new("L", (w * S, h * S), 0)
        self.d = ImageDraw.Draw(self.im)

    def e(self, cx: float, cy: float, rx: float, ry: float | None = None, on: int = 1) -> None:  # ellipse
        ry = rx if ry is None else ry
        self.d.ellipse([(cx - rx) * S, (cy - ry) * S, (cx + rx) * S - 1, (cy + ry) * S - 1], fill=255 * on)

    def r(self, x0: float, y0: float, x1: float, y1: float, on: int = 1) -> None:  # rectangle, x1/y1 exclusive
        self.d.rectangle([x0 * S, y0 * S, x1 * S - 1, y1 * S - 1], fill=255 * on)

    def p(self, *pts: float, on: int = 1) -> None:  # polygon
        self.d.polygon([v * S for v in pts], fill=255 * on)

    def l(self, *pts: float, w: float = 1.2, on: int = 1) -> None:  # noqa: E743 - thick line
        self.d.line([v * S for v in pts], fill=255 * on, width=round(w * S), joint="curve")

    def ring(self, cx: float, cy: float, r: float, w: float = 1.2, ry: float | None = None) -> None:
        self.e(cx, cy, r, ry)
        self.e(cx, cy, r - w, (ry or r) - w, on=0)

    def cut(self, cx: float, cy: float, r: float, a0: float, a1: float, on: int = 0) -> None:  # pie slice, degrees
        self.d.pieslice([(cx - r) * S, (cy - r) * S, (cx + r) * S, (cy + r) * S], a0, a1, fill=255 * on)

    def grid(self) -> list[list[int]]:
        small = self.im.resize((self.w, self.h), Image.Resampling.BOX)
        px = small.load()
        return [[int(px[x, y] >= 124) for x in range(self.w)] for y in range(self.h)]


Draw = Callable[[Pen], None]
PICTURES: list[tuple[str, str, int, int, Draw]] = []


def picture(key: str, title: str, w: int, h: int) -> Callable[[Draw], Draw]:
    def add(fn: Draw) -> Draw:
        PICTURES.append((key, title, w, h, fn))
        return fn

    return add


@picture("teapot", "Short and Stout", 25, 20)
def _(p: Pen) -> None:
    p.ring(4.5, 10.5, 4.2, 1.5)
    p.p(17, 13, 21.5, 5, 24.6, 4.6, 24.6, 6.4, 23, 7, 19, 17)
    p.e(12.5, 11.5, 7.5, 6.8)
    p.r(8, 17, 17, 19.5)
    p.r(6, 5.6, 19, 6.4, on=0)
    p.e(12.5, 5.6, 5, 2.4)
    p.r(0, 6, 25, 6.9, on=0)
    p.p(20.4, 7, 21.2, 5.6, 24.6, 5.6, 23.2, 7)
    p.r(2.6, 6, 5, 7)
    p.e(12.5, 2, 1.6)
    p.r(8, 9, 9, 14, on=0)
    p.r(9, 14, 10, 16, on=0)


@picture("sailboat", "Wind Power", 25, 25)
def _(p: Pen) -> None:
    p.r(12, 1, 13, 20)
    p.p(11, 3, 11, 17, 2, 17)
    p.p(14, 5, 14, 17, 22, 17)
    p.r(4, 13, 11, 14, on=0)
    p.p(1.5, 19, 23.5, 19, 20, 23, 5, 23)
    for x in range(0, 25, 6):
        p.r(x, 24, x + 4, 25)
    p.r(12, 0, 17, 1)
    p.r(12, 1, 15, 2)
    p.r(8, 20, 9, 21, on=0)
    p.r(12, 20, 13, 21, on=0)
    p.r(16, 20, 17, 21, on=0)


@picture("owl", "Night Shift", 22, 28)
def _(p: Pen) -> None:
    p.e(11, 13, 8.6, 11)
    p.p(2.6, 1, 9, 4, 3, 10)
    p.p(19.4, 1, 13, 4, 19, 10)
    for x in (7, 15):
        p.e(x, 8, 3.6, on=0)
        p.e(x, 8, 1.7)
    p.p(9.6, 10, 12.4, 10, 11, 14, on=0)
    p.p(10, 9.4, 12, 9.4, 11, 12.6)
    p.e(11, 18.6, 4.6, 4.6, on=0)
    for y, xs in ((16, (9, 12)), (18, (8, 10.5, 13)), (20, (9, 12))):
        for x in xs:
            p.r(x, y, x + 1, y + 1)
    p.r(0, 24, 22, 26)
    p.r(7, 23, 9, 25)
    p.r(13, 23, 15, 25)
    p.r(3, 26, 5, 28)
    p.r(16, 26, 19, 27)


@picture("mushroom", "After the Rain", 24, 24)
def _(p: Pen) -> None:
    p.cut(12, 12.5, 11.4, 180, 360, on=1)
    p.r(1, 12, 23, 14)
    p.e(12, 5.6, 2.6, 2.2, on=0)
    p.e(5.4, 9.4, 1.8, on=0)
    p.e(18.6, 9.4, 1.8, on=0)
    p.r(8, 14, 16, 22)
    p.r(9, 14.6, 13, 22, on=0)
    p.r(7, 21, 17, 23)
    for x in (1, 4, 19, 22):
        p.r(x, 20, x + 1, 23)
    p.r(0, 23, 24, 24)


@picture("anchor", "Holding Fast", 23, 27)
def _(p: Pen) -> None:
    p.ring(11.5, 3.5, 3.3, 1.6)
    p.r(10, 6.4, 13, 25)
    p.r(5, 8, 18, 10)
    p.cut(11.5, 15, 11, 10, 170, on=1)
    p.cut(11.5, 13, 9, 0, 180)
    p.r(10, 6.4, 13, 25)
    p.p(0, 19, 1, 12.6, 6.4, 17.6)
    p.p(23, 19, 22, 12.6, 16.6, 17.6)
    p.e(11.5, 25, 1.9)


@picture("umbrella", "Just in Case", 25, 25)
def _(p: Pen) -> None:
    p.cut(12.5, 12.5, 11.6, 180, 360, on=1)
    for x in (4.8, 12.5, 20.2):
        p.e(x, 13, 3.6, 2, on=0)
    p.r(12, 0, 13, 22)
    p.r(8, 23, 13, 24)
    p.r(7, 21, 8, 23)
    p.r(12, 21, 13, 23)
    p.l(8.6, 11, 9.4, 6, 12, 2, w=0.9, on=0)
    p.l(16.4, 11, 15.6, 6, 13, 2, w=0.9, on=0)


@picture("whale", "Big Breath", 30, 22)
def _(p: Pen) -> None:
    p.e(12, 14.5, 11.6, 7)
    p.p(16, 9, 25, 14, 27.4, 8, 29, 8, 28, 16, 22, 20, 14, 21)
    p.p(27.6, 9, 22.6, 4.6, 26, 4, 27.6, 6, 29.2, 3, 30, 6)
    p.p(0, 16, 14, 17.6, 20, 21, 12, 22, 3, 21, on=0)
    p.e(12, 17, 9.6, 3.4)
    for y in (18, 20):
        p.r(4, y, 15, y + 0.8, on=0)
    p.e(5.4, 13, 1.1, on=0)
    p.l(9, 7.4, 9, 4, w=1)
    p.l(9, 4, 7, 2, 5, 3, w=1)
    p.l(9, 4, 11, 2, 13, 3, w=1)


@picture("penguin", "Formal Wear", 20, 28)
def _(p: Pen) -> None:
    p.e(10, 6, 5, 5.6)
    p.e(10, 16, 7.6, 9.6)
    p.p(3.6, 11, 0, 19, 1.6, 20, 5, 16)
    p.p(16.4, 11, 20, 19, 18.4, 20, 15, 16)
    p.e(10, 17.6, 5, 7.6, on=0)
    p.e(7.6, 6, 1.9, 2.2, on=0)
    p.e(12.4, 6, 1.9, 2.2, on=0)
    p.r(7, 5, 8, 7)
    p.r(12, 5, 13, 7)
    p.p(8.4, 8, 11.6, 8, 10, 11)
    p.p(8, 12, 12, 14.6, 12, 12, 8, 14.6)
    p.e(5.6, 26.6, 3.6, 1.5)
    p.e(14.4, 26.6, 3.6, 1.5)


@picture("snail", "No Rush", 29, 21)
def _(p: Pen) -> None:
    p.e(12, 9.5, 9, 9)
    p.ring(12, 9.5, 7, 1.1)
    for r0 in (7,):
        p.e(12, 9.5, r0, on=0)
    p.e(12.6, 10, 5.6)
    p.e(13, 10.4, 4.2, on=0)
    p.e(13.4, 10.6, 2.6)
    p.p(1, 20.6, 4, 17, 20, 17, 21.6, 9, 26.6, 9, 27.4, 13, 24, 20.6)
    p.l(23, 9.6, 21.4, 4, w=1)
    p.l(25.4, 9.6, 27.4, 4, w=1)
    p.r(20.6, 3, 22.4, 5)
    p.r(26.4, 3, 28.4, 5)
    p.r(25, 11, 26, 12, on=0)


@picture("rocket", "Countdown", 21, 30)
def _(p: Pen) -> None:
    p.p(10.5, 0, 15, 7, 15.6, 14, 14.6, 21, 6.4, 21, 5.4, 14, 6, 7)
    p.e(10.5, 10, 2.8, on=0)
    p.e(10.5, 10, 1.4)
    p.r(7, 5, 14, 6, on=0)
    p.p(5, 13, 0.6, 19, 0.6, 24, 6, 20)
    p.p(16, 13, 20.4, 19, 20.4, 24, 15, 20)
    p.r(10, 14, 11, 21, on=0)
    p.r(7, 22, 14, 23)
    p.p(7.6, 24, 13.4, 24, 10.5, 30)
    p.r(5, 25, 6, 28)
    p.r(15, 25, 16, 28)


@picture("lighthouse", "Home at Last", 25, 29)
def _(p: Pen) -> None:
    p.p(12.5, 0, 17, 4, 8, 4)
    p.r(9, 4, 16, 8)
    p.r(11, 5, 14, 8, on=0)
    p.r(7, 8, 18, 10)
    p.p(9, 10, 16, 10, 18, 25, 7, 25)
    p.p(8.4, 13, 16.6, 13, 17, 16, 8, 16, on=0)
    p.p(7.6, 19, 17.4, 19, 17.8, 22, 7.2, 22, on=0)
    p.r(8, 13, 9, 23)
    p.r(16, 13, 17, 23)
    p.p(7, 5.4, 0, 2, 0, 5)
    p.p(7, 6.6, 0, 7, 0, 10)
    p.p(18, 5.4, 25, 2, 25, 5)
    p.p(18, 6.6, 25, 7, 25, 10)
    p.e(12.5, 28.6, 12.4, 4.2)


@picture("guitar", "Six Strings", 20, 30)
def _(p: Pen) -> None:
    p.e(10, 23, 7.6, 6.6)
    p.e(10, 15.6, 5.6, 4.6)
    p.r(8, 4, 12, 16)
    p.p(7, 0, 13, 0, 12.4, 5, 7.6, 5)
    p.e(10, 17.6, 2.6, on=0)
    p.r(9, 5, 10, 22, on=0)
    p.r(6, 23, 14, 25, on=0)
    p.r(7, 23.6, 13, 24.6)
    for y in (0, 3):
        p.r(5, y, 6, y + 2)
        p.r(14, y, 15, y + 2)


@picture("cactus", "No Hugs Please", 22, 27)
def _(p: Pen) -> None:
    p.e(11, 4, 3.4)
    p.r(7.6, 4, 14.4, 20)
    p.l(8, 14, 3, 14, 3, 8, w=2.8)
    p.l(14, 11.4, 19, 11.4, 19, 5, w=2.8)
    p.e(3, 7.6, 1.4)
    p.e(19, 4.6, 1.4)
    for x, y in ((9, 5), (12, 7), (9, 10), (12, 13), (9, 16)):
        p.r(x, y, x + 1, y + 2, on=0)
    p.r(4, 19, 18, 21)
    p.p(5, 22, 17, 22, 15.4, 27, 6.6, 27)
    p.p(9, 1.2, 11, 2.4, 13, 1.2, 12, 0, 10, 0)


@picture("butterfly", "Fresh Wings", 29, 24)
def _(p: Pen) -> None:
    for s in (-1, 1):
        x = 14.5
        p.p(x + s, 11, x + s * 5, 3, x + s * 13, 0.6, x + s * 14, 6, x + s * 10, 12.4, x + s, 13)
        p.e(x + s * 6.4, 17, 5, 5.4)
        p.e(x + s * 9.4, 6, 2.6, on=0)
        p.e(x + s * 9.4, 6, 1.1)
        p.e(x + s * 6.8, 17.6, 2.2, on=0)
        p.l(x + s * 0.4, 7, x + s * 3, 2, x + s * 4.4, 1, w=1)
    p.r(13, 6, 16, 21)
    p.r(14, 21, 15, 23)
    p.r(12, 9, 13, 20, on=0)
    p.r(16, 9, 17, 20, on=0)


@picture("coffee", "Monday Morning", 25, 25)
def _(p: Pen) -> None:
    p.ring(18.6, 14.6, 5, 1.7)
    p.r(3, 9, 19, 17)
    p.cut(11, 16, 8, 0, 180, on=1)
    p.r(4, 10, 18, 11, on=0)
    p.r(5, 12, 6, 17, on=0)
    p.r(6, 18, 7, 20, on=0)
    p.r(0, 23, 23, 25)
    p.r(4, 22, 18, 23, on=0)
    for x in (6, 11, 16):
        p.r(x, 0, x + 1, 2)
        p.r(x + 1, 2, x + 2, 4)
        p.r(x, 4, x + 1, 6)


@picture("turtle", "Slow and Steady", 30, 20)
def _(p: Pen) -> None:
    p.cut(13, 13, 11.4, 180, 360, on=1)
    p.r(1, 12, 25, 14)
    p.e(26, 9.4, 3.8, 3)
    p.p(20, 14, 24, 9, 27, 12, 24, 15)
    p.r(26, 8, 27, 9, on=0)
    p.p(4, 15, 9, 15, 8, 19, 3, 19)
    p.p(17, 15, 22, 15, 23, 19, 18, 19)
    p.p(0, 15, 3, 14, 3, 16)
    p.p(9.4, 5, 16.6, 5, 18, 9, 13, 11, 8, 9, on=0)
    p.p(10.6, 6, 15.4, 6, 16.4, 8.6, 13, 9.8, 9.6, 8.6)
    p.l(8.4, 9, 4.6, 11.4, w=0.9, on=0)
    p.l(17.6, 9, 21.4, 11.4, w=0.9, on=0)


@picture("balloon", "Quiet Ascent", 21, 29)
def _(p: Pen) -> None:
    p.e(10.5, 9.4, 9.6, 9.4)
    p.p(2.6, 14, 18.4, 14, 13.4, 21, 7.6, 21)
    p.l(10.5, 0, 6.6, 5, 6.2, 12, 9, 21, w=1.1, on=0)
    p.l(10.5, 0, 14.4, 5, 14.8, 12, 12, 21, w=1.1, on=0)
    p.r(7, 21, 8, 24)
    p.r(13, 21, 14, 24)
    p.r(7, 24, 14, 28)
    p.r(8, 25, 13, 26, on=0)


@picture("knight", "Moves in an L", 22, 28)
def _(p: Pen) -> None:
    p.p(
        8,
        1,
        10,
        4,
        15,
        5,
        19,
        10,
        20,
        17,
        18,
        23,
        6,
        23,
        7,
        19,
        12,
        14,
        12,
        12,
        8,
        13,
        5,
        16,
        1.6,
        14,
        2,
        11,
        6,
        6,
        7,
        4,
    )
    p.r(8, 7, 9.6, 8.6, on=0)
    p.r(3, 12, 4, 13, on=0)
    p.l(15, 7, 17, 11, 17.4, 17, 16, 21, w=1, on=0)
    p.r(4, 24, 20, 25)
    p.r(2, 26, 22, 28)


@picture("swan", "Still Water", 28, 24)
def _(p: Pen) -> None:
    p.p(6, 15, 12, 10, 20, 9, 27.6, 5, 26, 13, 20, 19, 8, 19)
    p.l(8, 16, 5, 13, 8, 8, 8, 4, 5.4, 2.6, w=2.6)
    p.e(5.4, 3, 2.4)
    p.p(3.6, 2.6, 3.8, 4.6, 0, 5)
    p.r(5, 2, 6, 3, on=0)
    p.l(12, 14, 17, 14.4, 23, 11, w=1, on=0)
    p.l(12, 16.6, 17, 16.8, 21, 14.6, w=1, on=0)
    p.r(2, 20, 26, 21)
    p.r(6, 22, 12, 23)
    p.r(15, 22, 24, 23)
    p.r(9, 23, 18, 24)


@picture("saturn", "Far Out", 30, 22)
def _(p: Pen) -> None:
    ring = Image.new("L", p.im.size, 0)
    d = ImageDraw.Draw(ring)
    d.ellipse([0.4 * S, 7 * S, 29.6 * S, 15 * S], fill=255)
    d.ellipse([3.4 * S, 8.8 * S, 26.6 * S, 13.2 * S], fill=0)
    ring = ring.rotate(14, center=(15 * S, 11 * S))
    p.e(15, 11, 8, 8)
    p.l(8, 6.4, 20, 4, w=0.9, on=0)
    halo = Image.new("L", p.im.size, 0)
    d = ImageDraw.Draw(halo)
    d.ellipse([-0.8 * S, 5.8 * S, 30.8 * S, 16.2 * S], fill=255)
    d.ellipse([4.6 * S, 10 * S, 25.4 * S, 12 * S], fill=0)
    halo = halo.rotate(14, center=(15 * S, 11 * S))
    for y in range(p.im.height):  # the ring passes behind the upper half of the planet, in front of the lower half
        for x in range(p.im.width):
            cx, cy = x / S - 15, y / S - 11
            front = cy > -math.tan(math.radians(14)) * cx
            inside = math.hypot(cx, cy) < 8
            if inside and not front:
                continue
            if ring.getpixel((x, y)):
                p.im.putpixel((x, y), 255)
            elif inside and front and halo.getpixel((x, y)):
                p.im.putpixel((x, y), 0)
    for x, y in ((2, 2), (26, 19), (5, 19), (23, 1)):
        p.r(x, y, x + 1, y + 1)


@picture("fish", "Bubbles", 28, 20)
def _(p: Pen) -> None:
    p.e(12, 11, 9.6, 6.6)
    p.p(19, 11, 27.6, 4, 25.6, 11, 27.6, 18)
    p.p(8, 6, 13, 1.4, 18, 7)
    p.p(10, 16, 15, 20, 15, 16)
    p.e(6.4, 9.4, 1.8, on=0)
    p.r(6, 9, 7, 10)
    p.l(10.4, 5.4, 12, 11, 10.4, 16.6, w=1, on=0)
    p.l(15.4, 5.6, 17, 11, 15.4, 16.4, w=1, on=0)
    p.l(1.6, 13, 5, 13, w=1, on=0)
    p.r(1, 6, 2, 8)
    p.r(3, 2, 5, 4)
    p.r(0, 0, 1, 1)


@picture("house", "Moving Day", 26, 25)
def _(p: Pen) -> None:
    p.r(18, 2, 21, 9)
    p.p(13, 1, 25.6, 12, 0.4, 12)
    p.r(4, 13, 22, 25)
    p.r(3, 24, 23, 25)
    p.r(5, 14, 21, 23, on=0)
    p.r(11, 16, 15, 24)
    p.r(13, 19, 14, 20, on=0)
    for x in (6, 17):
        p.r(x, 16, x + 3, 19)
        p.r(x + 1, 17, x + 2, 18, on=0)
    p.e(13, 8, 1.6, on=0)


# ---------------------------------------------------------------------- making a picture logical
def unsolved(g: list[list[int]]) -> list[tuple[int, int]]:
    rows = [clue_of(r) for r in g]
    cols = [clue_of(c) for c in zip(*g, strict=True)]
    known, _ = solve_grid(rows, cols)
    return [(x, y) for y, row in enumerate(known) for x, v in enumerate(row) if v < 0]


def trim(g: list[list[int]]) -> list[list[int]]:
    """Cut empty rows and columns off the edges."""
    ys = [y for y, row in enumerate(g) if any(row)]
    xs = [x for x in range(len(g[0])) if any(row[x] for row in g)]
    return [row[xs[0] : xs[-1] + 1] for row in g[ys[0] : ys[-1] + 1]]


def settle(g: list[list[int]]) -> list[tuple[int, int]]:
    """Flip single cells, each time the one that settles the most, until the lines alone solve the picture."""
    flips: list[tuple[int, int]] = []
    left = unsolved(g)
    while left:
        best = None
        for x, y in left:
            g[y][x] ^= 1
            n = len(unsolved(g))
            g[y][x] ^= 1
            if best is None or n < best[0]:
                best = (n, x, y)
        assert best is not None and len(flips) < 12, "too ambiguous: change the drawing"
        g[best[2]][best[1]] ^= 1
        flips.append(best[1:])
        left = unsolved(g)
    return flips


def text(title: str, g: list[list[int]]) -> str:
    rows = [clue_of(r) for r in g]
    cols = [clue_of(c) for c in zip(*g, strict=True)]
    line = lambda c: ",".join(map(str, c)) or "0"  # noqa: E731
    head = f'title "{title}"\nby "Board Games"\nlicense MIT\nwidth {len(g[0])}\nheight {len(g)}\n'
    goal = "".join("".join(map(str, r)) for r in g)
    return (
        head
        + "\nrows\n"
        + "\n".join(map(line, rows))
        + "\n\ncolumns\n"
        + "\n".join(map(line, cols))
        + f'\n\ngoal "{goal}"\n'
    )


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--sheet", type=Path)
    ap.add_argument("--write", action="store_true")
    args = ap.parse_args()
    c, cell = 7, 226
    sheet = Image.new("L", (6 * cell, -(-len(PICTURES) // 6) * cell), 200)
    if args.write:
        OUT.mkdir(parents=True, exist_ok=True)
    for i, (key, title, w, h, fn) in enumerate(PICTURES):
        pen = Pen(w, h)
        fn(pen)
        g = trim(pen.grid())
        flips = settle(g)
        print(f"{key:11} {len(g[0])}x{len(g)}  {title:20} flipped {flips or '-'}")
        for y, row in enumerate(g):
            for x, v in enumerate(row):
                sheet.paste(
                    0 if v else 255,
                    (
                        i % 6 * cell + 4 + x * c,
                        i // 6 * cell + 4 + y * c,
                        i % 6 * cell + 4 + x * c + c,
                        i // 6 * cell + 4 + y * c + c,
                    ),
                )
        if args.write:
            (OUT / f"{key}.non").write_text(text(title, g))
    if args.sheet:
        args.sheet.parent.mkdir(parents=True, exist_ok=True)
        sheet.save(args.sheet)


if __name__ == "__main__":
    main()
