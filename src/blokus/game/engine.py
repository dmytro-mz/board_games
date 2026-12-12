"""The Blokus rules engine: pure Python, no I/O, no randomness (the game has none).

The board is a bitboard: bit `y * S + x` is the square (x, y), with `S = width + 4` so that a piece hanging over the
right edge lands in padding columns that are always "taken". Legality for a whole piece shape is then a handful of
big-integer shifts over the entire board at once (`origins`), which is what makes the bots fast.

A game is one `Variant` (see `VARIANTS`): the four ways to play with people (four players, two teams of two, two
players with two colours each, three players sharing the fourth colour) and the six one-player brainteasers of the
rulebook. Colours always play in the order blue, yellow, red, green; a colour that cannot place anything is skipped
for good (nothing ever frees a corner again).
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import cache
from typing import Any

from blokus.game.pieces import BY_SIZE, MONOMINO, N_PIECES, ORIENT_INDEX, ORIENTS, PIECES, SIZES, normalize

COLORS = ("blue", "yellow", "red", "green")
NO_COLOR = -1
Action = dict[str, Any]
Event = dict[str, Any]


class IllegalMove(Exception):
    """A rejected action; the game is left exactly as it was."""


@dataclass(frozen=True)
class Variant:
    key: str
    title: str
    blurb: str
    seats: int
    w: int
    h: int
    pieces: tuple[int, ...]  # the piece ids each colour owns
    seat_colors: tuple[tuple[int, ...], ...]  # the colours each seat plays
    groups: tuple[tuple[int, ...], ...]  # seats whose scores are added together (a team; else one seat)
    first_corner: bool = True  # a colour's first piece covers a corner square
    need_touch: bool = True  # every later piece touches the colour's own pieces at a corner
    apart: bool = True  # pieces of one colour never share an edge
    shared: int = NO_COLOR  # a colour played in turn by every seat (three players)
    puzzle: bool = False  # one player, free choice of colour, no opponents
    descending: bool = False  # puzzle: biggest pieces first, across all colours

    @property
    def colors(self) -> tuple[int, ...]:
        return (0, 1, 2, 3)


_ALL = tuple(range(N_PIECES))
_FOUR = ((0, 1, 2, 3),)
VARIANTS: dict[str, Variant] = {
    v.key: v
    for v in (
        Variant(
            "classic",
            "Four players",
            "Each player has one colour.",
            4,
            20,
            20,
            _ALL,
            ((0,), (1,), (2,), (3,)),
            ((0,), (1,), (2,), (3,)),
        ),
        Variant(
            "teams",
            "Two teams of two",
            "Blue and red against yellow and green; a team adds its scores.",
            4,
            20,
            20,
            _ALL,
            ((0,), (1,), (2,), (3,)),
            ((0, 2), (1, 3)),
        ),
        Variant(
            "duo",
            "Two players",
            "One player has blue and red, the other yellow and green.",
            2,
            20,
            20,
            _ALL,
            ((0, 2), (1, 3)),
            ((0,), (1,)),
        ),
        Variant(
            "trio",
            "Three players",
            "Three colours of their own; green is shared, played in turn and not scored.",
            3,
            20,
            20,
            _ALL,
            ((0,), (1,), (2,)),
            ((0,), (1,), (2,)),
            shared=3,
        ),
        Variant(
            "all84",
            "All 84 pieces",
            "Place all four sets on the 20 × 20 board with the usual rules.",
            1,
            20,
            20,
            _ALL,
            _FOUR,
            ((0,),),
            puzzle=True,
        ),
        Variant(
            "all84_desc",
            "All 84, biggest first",
            "As above, but every five-square piece goes first, then the fours, threes, twos and the singles.",
            1,
            20,
            20,
            _ALL,
            _FOUR,
            ((0,),),
            puzzle=True,
            descending=True,
        ),
        Variant(
            "tetro",
            "20 fours in 8 × 10",
            "Fit the 20 four-square pieces exactly into an 8 × 10 rectangle.",
            1,
            10,
            8,
            BY_SIZE[4],
            _FOUR,
            ((0,),),
            False,
            False,
            False,
            puzzle=True,
        ),
        Variant(
            "tetro_apart",
            "20 fours, colours apart",
            "The same rectangle, but two pieces of one colour may not touch along an edge.",
            1,
            10,
            8,
            BY_SIZE[4],
            _FOUR,
            ((0,),),
            False,
            False,
            True,
            puzzle=True,
        ),
        Variant(
            "penta",
            "48 fives in 15 × 16",
            "Fit the 48 five-square pieces exactly into a 15 × 16 rectangle.",
            1,
            16,
            15,
            BY_SIZE[5],
            _FOUR,
            ((0,),),
            False,
            False,
            False,
            puzzle=True,
        ),
        Variant(
            "penta_apart",
            "48 fives, colours apart",
            "The same rectangle, but two pieces of one colour may not touch along an edge.",
            1,
            16,
            15,
            BY_SIZE[5],
            _FOUR,
            ((0,),),
            False,
            False,
            True,
            puzzle=True,
        ),
    )
}
PUZZLES = tuple(k for k, v in VARIANTS.items() if v.puzzle)


def variant_for(seats: int, teams: bool = False, puzzle: str = "all84") -> Variant:
    """The variant for a number of seats at the table (and the table's choices where there are any)."""
    if seats == 1:
        if puzzle not in PUZZLES:
            raise ValueError(f"unknown brainteaser {puzzle!r}")
        return VARIANTS[puzzle]
    if seats == 2:
        return VARIANTS["duo"]
    if seats == 3:
        return VARIANTS["trio"]
    if seats == 4:
        return VARIANTS["teams" if teams else "classic"]
    raise ValueError(f"no Blokus variant for {seats} seats")


# ------------------------------------------------------------------------------------------------ geometry
@dataclass(frozen=True)
class Geometry:
    w: int
    h: int
    S: int
    board: int  # all squares of the board
    outside: int  # padding columns and the rows below the board: never free
    corners: int
    offsets: tuple[tuple[tuple[int, ...], ...], ...]  # [piece][orient] -> bit offsets of its squares from the origin
    masks: tuple[tuple[int, ...], ...]  # [piece][orient] -> the squares as a mask with the origin at bit 0

    def cell(self, bit: int) -> tuple[int, int]:
        return bit % self.S, bit // self.S


@cache
def geometry(w: int, h: int) -> Geometry:
    S = w + 4
    board = 0
    for y in range(h):
        board |= ((1 << w) - 1) << (y * S)
    outside = ((1 << (S * (h + 5))) - 1) & ~board
    corners = (1 << 0) | (1 << (w - 1)) | (1 << ((h - 1) * S)) | (1 << ((h - 1) * S + w - 1))
    offsets = tuple(tuple(tuple(y * S + x for x, y in o) for o in orients) for orients in ORIENTS)
    masks = tuple(tuple(sum(1 << b for b in o) for o in orients) for orients in offsets)
    return Geometry(w, h, S, board, outside, corners, offsets, masks)


def _bits(mask: int):
    while mask:
        low = mask & -mask
        yield low.bit_length() - 1
        mask ^= low


class Game:
    """One game. `step(seat, action)` is the only way to change it; an illegal action raises `IllegalMove`.

    Actions: {"type": "place", "piece": id, "cells": [[x, y], ...]} (puzzles also name the "color"), and for the
    brainteasers {"type": "undo"} (takes the last piece back; reopens a game that ran out of moves).
    """

    def __init__(self, variant: Variant | str) -> None:
        self.v = VARIANTS[variant] if isinstance(variant, str) else variant
        self.g = geometry(self.v.w, self.v.h)
        self.own = [0, 0, 0, 0]
        self.occ = 0
        self.remaining: list[list[int]] = [list(self.v.pieces) for _ in range(4)]
        self.placed: list[list[tuple[int, int]]] = [[] for _ in range(4)]  # colour -> [(piece, shift of orient)]
        self.shapes: list[list[tuple[int, int, int]]] = [[] for _ in range(4)]  # colour -> [(piece, orient, bit)]
        self.out = [False] * 4
        self.last_piece = [-1] * 4
        self.current = 0
        self.shared_turns = 0
        self.moves = 0
        self.phase = "playing"
        self.result: dict[str, Any] | None = None
        self.last: dict[str, Any] | None = None
        self.log: list[tuple[int, int, int, int]] = []  # undo stack (puzzles): colour, piece, orient, bit
        if not self.v.puzzle:
            self._settle(0)

    # ------------------------------------------------------------------ who is to move
    @property
    def puzzle(self) -> bool:
        return self.v.puzzle

    def controller(self, color: int | None = None) -> int:
        """The seat that plays `color` (default: the colour on turn) at this moment."""
        c = self.current if color is None else color
        v = self.v
        if v.puzzle:
            return 0
        if c == v.shared:
            return self.shared_turns % v.seats
        for seat, colors in enumerate(v.seat_colors):
            if c in colors:
                return seat
        raise AssertionError(c)

    def seat_of_color(self, color: int) -> int:
        return self.controller(color)

    def colors_of(self, seat: int) -> tuple[int, ...]:
        return self.v.seat_colors[seat]

    @property
    def n_seats(self) -> int:
        return self.v.seats

    # ------------------------------------------------------------------ the geometry of legality
    def forbidden(self, color: int) -> int:
        """Squares the colour cannot cover: taken ones, the padding and (normally) its own pieces' edge neighbours."""
        g = self.g
        mask = self.occ | g.outside
        if self.v.apart:
            own = self.own[color]
            mask |= ((own << 1) | (own >> 1) | (own << g.S) | (own >> g.S)) & g.board
        return mask

    def touch(self, color: int) -> int | None:
        """The squares at least one of the colour's next piece must cover (None: no such requirement)."""
        g = self.g
        own = self.own[color]
        if not own:
            return g.corners if self.v.first_corner else None
        if not self.v.need_touch:
            return None
        s = g.S
        return ((own << (s + 1)) | (own << (s - 1)) | (own >> (s + 1)) | (own >> (s - 1))) & g.board

    def allowed_pieces(self, color: int) -> list[int]:
        rem = self.remaining[color]
        if self.v.descending and rem:
            top = max(max(SIZES[p] for p in self.remaining[c]) for c in range(4) if self.remaining[c])
            return [p for p in rem if SIZES[p] == top]
        return rem

    def origins(self, color: int, piece: int, orient: int, forb: int, touch: int | None) -> int:
        """All origins (bit positions) where the piece in that orientation is a legal placement for the colour."""
        g = self.g
        bad = 0
        for off in g.offsets[piece][orient]:
            bad |= forb >> off
        valid = g.board & ~bad
        if valid and touch is not None:
            t = 0
            for off in g.offsets[piece][orient]:
                t |= touch >> off
            valid &= t
        return valid

    def placements(self, color: int):
        """Every legal placement of the colour as (piece, orient, origin bit)."""
        forb = self.forbidden(color)
        touch = self.touch(color)
        for piece in self.allowed_pieces(color):
            for k in range(len(ORIENTS[piece])):
                for bit in _bits(self.origins(color, piece, k, forb, touch)):
                    yield piece, k, bit

    def has_move(self, color: int) -> bool:
        if not self.remaining[color]:
            return False
        forb = self.forbidden(color)
        touch = self.touch(color)
        for piece in sorted(self.allowed_pieces(color), key=lambda p: SIZES[p]):
            for k in range(len(ORIENTS[piece])):
                if self.origins(color, piece, k, forb, touch):
                    return True
        return False

    def playable_pieces(self, color: int) -> list[int]:
        """The pieces of the colour that fit somewhere right now."""
        forb = self.forbidden(color)
        touch = self.touch(color)
        return [
            p
            for p in self.allowed_pieces(color)
            if any(self.origins(color, p, k, forb, touch) for k in range(len(ORIENTS[p])))
        ]

    def reach(self, color: int) -> int:
        """How many squares the colour could cover with its very next piece (a measure of how much room it has)."""
        g = self.g
        forb = self.forbidden(color)
        touch = self.touch(color)
        covered = 0
        for piece in self.allowed_pieces(color):
            for k, offs in enumerate(g.offsets[piece]):
                valid = self.origins(color, piece, k, forb, touch)
                if valid:
                    for off in offs:
                        covered |= valid << off
        return covered.bit_count()

    def after(self, color: int, piece: int, orient: int, bit: int) -> Game:
        """A copy with the piece laid down for the colour and nothing else changed (the turn does not move on).
        For bots that weigh a position; the move is not checked."""
        other = self.clone()
        mask = self.g.masks[piece][orient] << bit
        other.own[color] |= mask
        other.occ |= mask
        other.remaining[color].remove(piece)
        other.last_piece[color] = piece
        return other

    def cells(self, piece: int, orient: int, bit: int) -> list[tuple[int, int]]:
        x0, y0 = self.g.cell(bit)
        return [(x0 + x, y0 + y) for x, y in ORIENTS[piece][orient]]

    # ------------------------------------------------------------------ actions
    def legal_actions(self, seat: int | None = None) -> list[Action]:
        """Every legal action for the seat on turn (every placement for each colour it may play)."""
        if self.phase != "playing":
            return []
        seat = self.controller() if seat is None else seat
        colors = range(4) if self.puzzle else [self.current]
        out: list[Action] = []
        if seat != self.controller():
            return []
        for c in colors:
            for piece, k, bit in self.placements(c):
                a: Action = {"type": "place", "piece": piece, "cells": [list(p) for p in self.cells(piece, k, bit)]}
                if self.puzzle:
                    a["color"] = c
                out.append(a)
        if self.puzzle and self.log:
            out.append({"type": "undo"})
        return out

    def _parse(self, action: Action) -> tuple[int, int, int, int]:
        """(color, piece, orient, origin bit) of a place action, or IllegalMove."""
        if self.v.puzzle:
            color = action.get("color")
            if not isinstance(color, int) or isinstance(color, bool) or not 0 <= color < 4:
                raise IllegalMove("Choose a colour")
        else:
            color = self.current
        cells = action.get("cells")
        if not isinstance(cells, list) or not 1 <= len(cells) <= 5:
            raise IllegalMove("Not a piece")
        try:
            pts = [(int(x), int(y)) for x, y in cells]
        except (TypeError, ValueError):
            raise IllegalMove("Not a piece") from None
        if any(isinstance(x, bool) for pair in cells for x in pair):
            raise IllegalMove("Not a piece")
        if len(set(pts)) != len(pts):
            raise IllegalMove("Not a piece")
        x0 = min(x for x, _ in pts)
        y0 = min(y for _, y in pts)
        found = ORIENT_INDEX.get(normalize(pts))
        if found is None:
            raise IllegalMove("That is not a Blokus piece")
        piece, orient = found
        wanted = action.get("piece")
        if wanted is not None and wanted != piece:
            raise IllegalMove("That is not that piece")
        if x0 < 0 or y0 < 0 or max(x for x, _ in pts) >= self.v.w or max(y for _, y in pts) >= self.v.h:
            raise IllegalMove("The piece must lie on the board")
        return color, piece, orient, y0 * self.g.S + x0

    def check_move(self, color: int, piece: int, orient: int, bit: int) -> None:
        """Raise IllegalMove (with the reason) unless the placement is legal."""
        if piece not in self.remaining[color]:
            raise IllegalMove("That piece is already on the board")
        if piece not in self.allowed_pieces(color):
            raise IllegalMove("The biggest pieces go first")
        g = self.g
        mask = g.masks[piece][orient] << bit
        if mask & g.outside:
            raise IllegalMove("The piece must lie on the board")
        if mask & self.occ:
            raise IllegalMove("That square is taken")
        forb = self.forbidden(color)
        if mask & forb:
            raise IllegalMove("Pieces of one colour may only touch at corners")
        touch = self.touch(color)
        if touch is not None and not mask & touch:
            raise IllegalMove(
                "Your first piece must cover a corner of the board"
                if not self.own[color]
                else "A new piece must touch one of your colour's pieces at a corner"
            )

    def step(self, seat: int, action: Action) -> list[Event]:
        if self.phase != "playing" and not (self.puzzle and isinstance(action, dict) and action.get("type") == "undo"):
            raise IllegalMove("The game is over")
        if not isinstance(action, dict):
            raise IllegalMove("Not an action")
        kind = action.get("type")
        if kind == "undo":
            return self._undo(seat)
        if kind != "place":
            raise IllegalMove(f"Unknown action {kind!r}")
        color, piece, orient, bit = self._parse(action)
        if seat != self.controller(color) or (not self.puzzle and color != self.current):
            raise IllegalMove("It is not your turn")
        self.check_move(color, piece, orient, bit)
        return self._apply(seat, color, piece, orient, bit)

    def _apply(self, seat: int, color: int, piece: int, orient: int, bit: int) -> list[Event]:
        mask = self.g.masks[piece][orient] << bit
        self.own[color] |= mask
        self.occ |= mask
        self.remaining[color].remove(piece)
        self.placed[color].append((piece, bit))
        self.shapes[color].append((piece, orient, bit))
        self.last_piece[color] = piece
        self.moves += 1
        cells = self.cells(piece, orient, bit)
        ev: Event = {"kind": "place", "seat": seat, "color": color, "piece": piece, "cells": [list(c) for c in cells]}
        self.last = {"color": color, "piece": piece, "cells": ev["cells"]}
        events = [ev]
        if self.puzzle:
            self.log.append((color, piece, orient, bit))
            if not any(self.has_move(c) for c in range(4)):
                self._finish(events)
            return events
        if color == self.v.shared:
            self.shared_turns += 1
        self._settle(color + 1, events)
        return events

    def _settle(self, start: int, events: list[Event] | None = None) -> None:
        """Hand the turn to the next colour that can place something; the ones that cannot sit out for good."""
        events = [] if events is None else events
        for step in range(4):
            c = (start + step) % 4
            if self.out[c]:
                continue
            if self.has_move(c):
                self.current = c
                return
            self.out[c] = True
            events.append({"kind": "pass", "color": c, "seat": self.controller(c), "empty": not self.remaining[c]})
        self._finish(events)

    def _finish(self, events: list[Event]) -> None:
        self.phase = "over"
        self.result = self.final()
        events.append({"kind": "over"})

    def _undo(self, seat: int) -> list[Event]:
        if not self.puzzle:
            raise IllegalMove("Moves cannot be taken back")
        if not self.log:
            raise IllegalMove("Nothing to take back")
        color, piece, orient, bit = self.log.pop()
        mask = self.g.masks[piece][orient] << bit
        self.own[color] &= ~mask
        self.occ &= ~mask
        self.placed[color].pop()
        self.shapes[color].pop()
        self.remaining[color].append(piece)
        self.remaining[color].sort()
        self.last_piece[color] = self.placed[color][-1][0] if self.placed[color] else -1
        self.moves -= 1
        self.phase = "playing"
        self.result = None
        if self.log:
            c, p, o, b = self.log[-1]
            self.last = {"color": c, "piece": p, "cells": [list(x) for x in self.cells(p, o, b)]}
        else:
            self.last = None
        cells = [list(x) for x in self.cells(piece, orient, bit)]
        return [{"kind": "undo", "seat": seat, "color": color, "piece": piece, "cells": cells}]

    # ------------------------------------------------------------------ scores
    def color_score(self, c: int) -> dict[str, Any]:
        left = sum(SIZES[p] for p in self.remaining[c])
        done = not self.remaining[c] and bool(self.placed[c])
        bonus = (15 + (5 if self.last_piece[c] == MONOMINO else 0)) if done else 0
        return {
            "color": c,
            "left": left,
            "bonus": bonus,
            "total": bonus - left,
            "pieces": len(self.placed[c]),
            "done": done,
            "mono_last": done and self.last_piece[c] == MONOMINO,
        }

    def scoring_colors(self, seat: int) -> tuple[int, ...]:
        return self.v.seat_colors[seat]

    def group_scores(self) -> list[dict[str, Any]]:
        out = []
        for seats in self.v.groups:
            colors = tuple(c for s in seats for c in self.v.seat_colors[s])
            parts = [self.color_score(c) for c in colors]
            out.append({"seats": list(seats), "colors": list(colors), "total": sum(p["total"] for p in parts)})
        return out

    def final(self) -> dict[str, Any]:
        if self.puzzle:
            n = sum(len(p) for p in self.placed)
            total = sum(len(self.v.pieces) for _ in range(4))
            solved = n == total
            return {
                "puzzle": True,
                "solved": solved,
                "placed": n,
                "pieces": total,
                "squares_left": sum(SIZES[p] for r in self.remaining for p in r),
                "winners": [0] if solved else [],
                "groups": [],
                "colors": [self.color_score(c) for c in range(4)],
            }
        groups = self.group_scores()
        best = max(g["total"] for g in groups)
        return {
            "puzzle": False,
            "groups": groups,
            "winners": [i for i, g in enumerate(groups) if g["total"] == best],
            "colors": [self.color_score(c) for c in range(4)],
        }

    # ------------------------------------------------------------------ copies, invariants, snapshots
    def clone(self) -> Game:
        other = Game.__new__(Game)
        other.v = self.v
        other.g = self.g
        other.own = list(self.own)
        other.occ = self.occ
        other.remaining = [list(r) for r in self.remaining]
        other.placed = [list(p) for p in self.placed]
        other.shapes = [list(s) for s in self.shapes]
        other.out = list(self.out)
        other.last_piece = list(self.last_piece)
        other.current = self.current
        other.shared_turns = self.shared_turns
        other.moves = self.moves
        other.phase = self.phase
        other.result = self.result
        other.last = self.last
        other.log = list(self.log)
        return other

    def view(self, seat: int) -> Game:
        """What a bot in `seat` sees: everything is public in Blokus, so a copy of the game."""
        return self.clone()

    def board_cells(self) -> list[list[int]]:
        """The board as rows of colour indices (-1 for an empty square)."""
        g = self.g
        rows = []
        for y in range(g.h):
            row = []
            for x in range(g.w):
                b = 1 << (y * g.S + x)
                row.append(next((c for c in range(4) if self.own[c] & b), -1))
            rows.append(row)
        return rows

    def check(self) -> None:
        """Raise AssertionError if an invariant is broken (used by the tests after every move)."""
        g = self.g
        union = 0
        for c in range(4):
            assert self.own[c] & union == 0, "two colours on one square"
            union |= self.own[c]
            sizes = sum(SIZES[p] for p in self.remaining[c]) + sum(SIZES[p] for p, _ in self.placed[c])
            assert sizes == sum(SIZES[p] for p in self.v.pieces), "pieces not conserved"
            assert sorted(self.remaining[c] + [p for p, _ in self.placed[c]]) == sorted(self.v.pieces)
            mask = 0
            for p, k, b in self.shapes[c]:
                m = g.masks[p][k] << b
                assert m & mask == 0 and m & g.outside == 0
                mask |= m
            assert mask == self.own[c], "colour mask differs from its pieces"
            if self.v.apart:
                own = self.own[c]
                for p, k, b in self.shapes[c]:
                    m = g.masks[p][k] << b
                    other = own & ~m
                    assert not (other & ((m << 1) | (m >> 1) | (m << g.S) | (m >> g.S))), "same colour edge to edge"
        assert union == self.occ
        if self.v.first_corner:
            for c in range(4):
                if self.shapes[c]:
                    p, k, b = self.shapes[c][0]
                    assert (g.masks[p][k] << b) & g.corners, "first piece not on a corner"

    def snapshot(self) -> dict[str, Any]:
        """The public state for the clients (nothing in Blokus is hidden)."""
        g = self.g
        return {
            "variant": self.v.key,
            "phase": self.phase,
            "current": self.current if self.phase == "playing" and not self.puzzle else None,
            "controller": self.controller() if self.phase == "playing" and not self.puzzle else None,
            "moves": self.moves,
            "out": list(self.out),
            "placed": [
                [[p, [y * g.w + x for x, y in self.cells(p, k, b)]] for p, k, b in self.shapes[c]] for c in range(4)
            ],
            "left": [sum(SIZES[p] for p in self.remaining[c]) for c in range(4)],
            "scores": [self.color_score(c) for c in range(4)],
            "groups": self.group_scores() if not self.puzzle else [],
            "last": self.last,
            "result": self.result,
        }


__all__ = [
    "COLORS",
    "PIECES",
    "PUZZLES",
    "VARIANTS",
    "Action",
    "Event",
    "Game",
    "IllegalMove",
    "Variant",
    "variant_for",
]
