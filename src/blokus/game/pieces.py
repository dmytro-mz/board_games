"""The 21 free polyominoes every colour owns (1 monomino, 1 domino, 2 trominoes, 5 tetrominoes, 12 pentominoes).

A piece is identified by its index in `PIECES` (the order of the rulebook's figure 1: by size, then by shape).
`ORIENTS[i]` lists the distinct ways to lay piece `i` on the board (rotations and flips), each as a sorted tuple of
(x, y) cells translated so that the smallest x and the smallest y are 0.
"""

from __future__ import annotations

from dataclasses import dataclass

# name, rows ('#' is a square)
_SHAPES: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("I1", ("#",)),
    ("I2", ("##",)),
    ("I3", ("###",)),
    ("V3", ("#.", "##")),
    ("I4", ("####",)),
    ("L4", ("#..", "###")),
    ("O4", ("##", "##")),
    ("T4", ("###", ".#.")),
    ("Z4", ("##.", ".##")),
    ("F5", (".##", "##.", ".#.")),
    ("I5", ("#####",)),
    ("L5", ("####", "#...")),
    ("N5", ("##..", ".###")),
    ("P5", ("##", "##", "#.")),
    ("T5", ("###", ".#.", ".#.")),
    ("U5", ("#.#", "###")),
    ("V5", ("#..", "#..", "###")),
    ("W5", ("#..", "##.", ".##")),
    ("X5", (".#.", "###", ".#.")),
    ("Y5", ("####", ".#..")),
    ("Z5", ("##.", ".#.", ".##")),
)

Cells = tuple[tuple[int, int], ...]


def normalize(cells: object) -> Cells:
    """Translate cells so the smallest x and y are 0, sorted by (y, x)."""
    pts = [(int(x), int(y)) for x, y in cells]  # type: ignore[attr-defined]
    mx = min(x for x, _ in pts)
    my = min(y for _, y in pts)
    return tuple(sorted(((x - mx, y - my) for x, y in pts), key=lambda p: (p[1], p[0])))


def _orients(cells: Cells) -> tuple[Cells, ...]:
    seen: dict[Cells, None] = {}
    cur = cells
    for _ in range(4):
        cur = normalize([(-y, x) for x, y in cur])  # a quarter turn
        seen[cur] = None
        seen[normalize([(-x, y) for x, y in cur])] = None  # and its mirror image
    return tuple(sorted(seen, key=lambda c: (len(c), c)))


@dataclass(frozen=True)
class Piece:
    id: int
    name: str
    size: int
    cells: Cells  # the picture used for the tray
    orients: tuple[Cells, ...]


def _build() -> tuple[Piece, ...]:
    out = []
    for i, (name, rows) in enumerate(_SHAPES):
        cells = normalize([(x, y) for y, row in enumerate(rows) for x, ch in enumerate(row) if ch == "#"])
        out.append(Piece(i, name, len(cells), cells, _orients(cells)))
    return tuple(out)


PIECES: tuple[Piece, ...] = _build()
ORIENTS: tuple[tuple[Cells, ...], ...] = tuple(p.orients for p in PIECES)
SIZES: tuple[int, ...] = tuple(p.size for p in PIECES)
N_PIECES = len(PIECES)
TOTAL_SQUARES = sum(SIZES)  # 89
BY_SIZE: dict[int, tuple[int, ...]] = {n: tuple(p.id for p in PIECES if p.size == n) for n in range(1, 6)}
MONOMINO = 0

# (piece, normalized cells) -> index among the piece's orientations
ORIENT_INDEX: dict[Cells, tuple[int, int]] = {}
for _p in PIECES:
    for _k, _o in enumerate(_p.orients):
        ORIENT_INDEX[_o] = (_p.id, _k)
