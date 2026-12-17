"""Azul rules engine (Plan B Games 2017 rulebook): pure Python, no I/O, all randomness from the game's own seed.

A round has four phases, and the engine walks through them one `advance()` at a time so a table can show each:

    offer   players take turns (`step(seat, take)`) until the factories and the centre are empty
    tiling  every complete pattern line puts its rightmost tile on the wall and scores (free wall: the player may
            have to choose the space, `step(seat, wall)`); the other tiles of the line go to the lid
    floor   floor lines cost points (never below 0) and are emptied; the first-player marker is kept by its holder
    refill  (unless somebody completed a row) the factories are filled again and the next round starts
    bonus   (otherwise) rows +2, columns +7, colours +10, then the game is over

Tiles are the integers 0..4 (blue, yellow, red, black, white). The marker lives on the floor line as `FIRST`.
"""

from __future__ import annotations

import copy
import random
from typing import Any

N = 5  # lines, columns and colours
COLORS = ("blue", "yellow", "red", "black", "white")
PER_COLOR = 20
FIRST = 5  # the first-player marker in a floor line
FLOOR = (-1, -1, -2, -2, -2, -3, -3)
FACTORIES = {2: 5, 3: 7, 4: 9}
PER_FACTORY = 4
ROW_BONUS, COL_BONUS, COLOR_BONUS = 2, 7, 10
MIN_PLAYERS, MAX_PLAYERS = 2, 4

Action = dict[str, Any]
Event = dict[str, Any]


class IllegalMove(Exception):
    """A rejected action; the message is shown to the player. The game is left untouched."""


def wall_color(row: int, col: int) -> int:
    """The colour printed on the coloured side of the wall: each row is the one above shifted one space right."""
    return (col - row) % N


def tile_score(wall: list[list[int]], row: int, col: int) -> int:
    """What a tile just laid at (row, col) scores: the run it makes along the row and along the column (a run of
    one tile does not count, unless the tile stands alone: then it is 1 point)."""
    h = 1
    c = col - 1
    while c >= 0 and wall[row][c] >= 0:
        h += 1
        c -= 1
    c = col + 1
    while c < N and wall[row][c] >= 0:
        h += 1
        c += 1
    v = 1
    r = row - 1
    while r >= 0 and wall[r][col] >= 0:
        v += 1
        r -= 1
    r = row + 1
    while r < N and wall[r][col] >= 0:
        v += 1
        r += 1
    if h == 1 and v == 1:
        return 1
    return (h if h > 1 else 0) + (v if v > 1 else 0)


def floor_penalty(n: int) -> int:
    return sum(FLOOR[:n])


class Player:
    __slots__ = ("floor", "lines", "score", "wall")

    def __init__(self) -> None:
        self.score = 0
        self.lines: list[list[int]] = [[-1, 0] for _ in range(N)]  # [colour, tiles]; line i holds up to i + 1
        self.wall: list[list[int]] = [[-1] * N for _ in range(N)]  # the colour laid there, or -1
        self.floor: list[int] = []  # colours and FIRST, left to right, at most 7

    def rows_done(self) -> list[int]:
        return [r for r in range(N) if all(t >= 0 for t in self.wall[r])]

    def cols_done(self) -> list[int]:
        return [c for c in range(N) if all(self.wall[r][c] >= 0 for r in range(N))]

    def colors_done(self) -> list[int]:
        return [k for k in range(N) if sum(row.count(k) for row in self.wall) == N]


class Game:
    def __init__(self, players: int, seed: int = 0, free_wall: bool = False) -> None:
        if not MIN_PLAYERS <= players <= MAX_PLAYERS:
            raise ValueError(f"Azul is played by {MIN_PLAYERS}–{MAX_PLAYERS} players")
        self.n = players
        self.seed = seed
        self.rng = random.Random(seed)
        self.free_wall = free_wall  # the grey side: any space of the line, no colour twice in a column
        self.players = [Player() for _ in range(players)]
        self.bag: list[int] = [c for c in range(N) for _ in range(PER_COLOR)]
        self.rng.shuffle(self.bag)
        self.lid = [0] * N
        self.factories: list[list[int]] = [[] for _ in range(FACTORIES[players])]
        self.center = [0] * N
        self.marker = True  # the first-player marker lies in the centre
        self.starter = 0  # who plays first this round
        self.next_start: int | None = None  # whoever took the marker this round
        self.round = 0
        self.moves = 0
        self.phase = "offer"
        self.current: int | None = 0
        self.pending: dict[int, int] = {}  # seat -> the pattern line whose tile waits for a space (free wall)
        self.result: dict[str, Any] | None = None
        self.events: list[Event] = []
        self._fill()

    # ------------------------------------------------------------------ setup
    def _draw(self) -> int | None:
        if not self.bag:
            if not any(self.lid):
                return None
            self.bag = [c for c in range(N) for _ in range(self.lid[c])]
            self.lid = [0] * N
            self.rng.shuffle(self.bag)
        return self.bag.pop()

    def _fill(self) -> list[list[int]]:
        """Four tiles on each factory (fewer if the bag and the lid run dry)."""
        for f in self.factories:
            f.clear()
            for _ in range(PER_FACTORY):
                t = self._draw()
                if t is None:
                    break
                f.append(t)
        self.round += 1
        self.marker = True
        self.current = self.starter
        self.phase = "offer"
        return [list(f) for f in self.factories]

    # ------------------------------------------------------------------ legality
    def space_for(self, seat: int, row: int, color: int) -> list[int]:
        """The wall columns in `row` where a `color` tile could be laid now."""
        wall = self.players[seat].wall
        if any(t == color for t in wall[row]):
            return []
        if not self.free_wall:
            return [c for c in range(N) if wall_color(row, c) == color]
        return [c for c in range(N) if wall[row][c] < 0 and all(wall[r][c] != color for r in range(N))]

    def can_fill(self, seat: int, line: int, color: int) -> bool:
        """May tiles of `color` go to pattern line `line`? Empty or the same colour, not full, and the wall row does
        not hold the colour yet (on the grey side: and the tile would still have a space to go to)."""
        ln = self.players[seat].lines[line]
        if ln[1] >= line + 1 or (ln[1] and ln[0] != color):
            return False
        if any(t == color for t in self.players[seat].wall[line]):
            return False
        return not self.free_wall or bool(self.space_for(seat, line, color))

    def sources(self) -> list[tuple[int | str, list[int]]]:
        """(source, colours available) for every factory and the centre that still hold tiles."""
        out: list[tuple[int | str, list[int]]] = []
        for i, f in enumerate(self.factories):
            if f:
                out.append((i, sorted(set(f))))
        here = [c for c in range(N) if self.center[c]]
        if here:
            out.append(("center", here))
        return out

    def lines_for(self, seat: int, color: int) -> list[int]:
        return [i for i in range(N) if self.can_fill(seat, i, color)]

    def legal_actions(self, seat: int) -> list[Action]:
        if self.phase == "offer" and seat == self.current:
            acts: list[Action] = []
            for src, colors in self.sources():
                for c in colors:
                    for line in [*self.lines_for(seat, c), "floor"]:
                        acts.append({"type": "take", "source": src, "color": c, "line": line})
            return acts
        if self.phase == "tiling" and seat in self.pending:
            row = self.pending[seat]
            color = self.players[seat].lines[row][0]
            return [{"type": "wall", "col": c} for c in self.space_for(seat, row, color)]
        return []

    def needs_advance(self) -> bool:
        """The game moves on by itself (`advance()`): the tiling when nobody has to choose, the floors, the refill."""
        if self.phase == "tiling":
            return not self.pending
        return self.phase in ("floor", "refill", "bonus")

    # ------------------------------------------------------------------ actions
    def step(self, seat: int, action: Action) -> list[Event]:
        """Apply a player's action; returns the events it caused. Raises `IllegalMove`, state untouched."""
        if self.phase == "over":
            raise IllegalMove("The game is over")
        kind = action.get("type") if isinstance(action, dict) else None
        if kind == "take":
            events = self._take(seat, action)
        elif kind == "wall":
            events = self._wall(seat, action)
        else:
            raise IllegalMove("Not an action")
        self.moves += 1
        return events

    def _take(self, seat: int, a: Action) -> list[Event]:
        if self.phase != "offer":
            raise IllegalMove("Not the time to pick tiles")
        if seat != self.current:
            raise IllegalMove("It is not your turn")
        src, color, line = a.get("source"), a.get("color"), a.get("line")
        if isinstance(color, bool) or not isinstance(color, int) or not 0 <= color < N:
            raise IllegalMove("Pick a colour")
        if src == "center":
            have = self.center[color]
        elif isinstance(src, int) and not isinstance(src, bool) and 0 <= src < len(self.factories):
            have = self.factories[src].count(color)
        else:
            raise IllegalMove("Pick a factory display or the centre")
        if not have:
            raise IllegalMove("There is no such tile there")
        if line != "floor":
            if isinstance(line, bool) or not isinstance(line, int) or not 0 <= line < N:
                raise IllegalMove("Pick a pattern line or the floor")
            ln = self.players[seat].lines[line]
            if ln[1] >= line + 1 or (ln[1] and ln[0] != color):
                raise IllegalMove("That pattern line cannot take these tiles")
            if any(t == color for t in self.players[seat].wall[line]):
                raise IllegalMove(f"Your wall already has {COLORS[color]} in that row")
            if self.free_wall and not self.space_for(seat, line, color):
                raise IllegalMove(f"There is no space left for {COLORS[color]} in that row")
        # ---- committed: nothing below can fail
        p = self.players[seat]
        left: list[list[int]] = []
        took_marker = False
        if src == "center":
            self.center[color] = 0
            if self.marker:
                self.marker = False
                self.next_start = seat
                took_marker = True
        else:
            f = self.factories[src]  # type: ignore[index]
            rest = [t for t in f if t != color]
            f.clear()
            for t in rest:
                self.center[t] += 1
            left = [[c, rest.count(c)] for c in range(N) if c in rest]
        floor_slots: list[int] = []
        if took_marker and len(p.floor) < len(FLOOR):
            floor_slots.append(len(p.floor))
            p.floor.append(FIRST)
        placed = lid = 0
        if line == "floor":
            overflow = have
        else:
            ln = p.lines[line]  # type: ignore[index]
            placed = min(have, line + 1 - ln[1])  # type: ignore[operator]
            ln[0] = color
            ln[1] += placed
            overflow = have - placed
        for _ in range(overflow):
            if len(p.floor) < len(FLOOR):
                floor_slots.append(len(p.floor))
                p.floor.append(color)
            else:
                self.lid[color] += 1
                lid += 1
        ev: Event = {
            "kind": "take",
            "seat": seat,
            "source": src,
            "color": color,
            "count": have,
            "to_center": left,
            "marker": took_marker,
            "line": line,
            "placed": placed,
            "floor_slots": floor_slots,
            "lid": lid,
        }
        events = [ev]
        if any(self.factories) or any(self.center):
            self.current = (seat + 1) % self.n
        else:
            self.current = None
            self.phase = "tiling"
            ev["last"] = True
        return events

    def _wall(self, seat: int, a: Action) -> list[Event]:
        if self.phase != "tiling" or seat not in self.pending:
            raise IllegalMove("There is no tile of yours waiting for a space")
        col = a.get("col")
        row = self.pending[seat]
        color = self.players[seat].lines[row][0]
        if isinstance(col, bool) or not isinstance(col, int) or col not in self.space_for(seat, row, color):
            raise IllegalMove("That space does not take this tile")
        del self.pending[seat]
        events = [self._lay(seat, row, col)]
        events += self._tile_player(seat, row + 1)
        if not self.pending:
            self.phase = "floor"
        return events

    # ------------------------------------------------------------------ the automatic phases
    def advance(self) -> list[Event]:
        """Do the next automatic piece of work (see `needs_advance`); returns its events."""
        if not self.needs_advance():
            raise IllegalMove("Nothing to advance")
        match self.phase:
            case "tiling":
                events: list[Event] = []
                for seat in range(self.n):
                    events += self._tile_player(seat, 0)
                if not self.pending:
                    self.phase = "floor"
            case "floor":
                events = self._floors()
            case "refill":
                events = self._refill()
            case _:
                events = self._bonus()
        return events

    def _lay(self, seat: int, row: int, col: int) -> Event:
        p = self.players[seat]
        color, count = p.lines[row]
        p.wall[row][col] = color
        pts = tile_score(p.wall, row, col)
        p.score += pts
        p.lines[row] = [-1, 0]
        self.lid[color] += count - 1
        return {
            "kind": "tile",
            "seat": seat,
            "row": row,
            "col": col,
            "color": color,
            "points": pts,
            "score": p.score,
            "lid": count - 1,
        }

    def _tile_player(self, seat: int, start: int) -> list[Event]:
        """Move the tiles of this player's complete lines, top to bottom, from line `start` on, until one needs a
        choice (grey side) or all are done."""
        events: list[Event] = []
        p = self.players[seat]
        for row in range(start, N):
            color, count = p.lines[row]
            if count != row + 1:
                continue
            spaces = self.space_for(seat, row, color)
            if len(spaces) > 1:
                self.pending[seat] = row
                return events
            if not spaces:  # grey side only: the column rule left no space; the tiles go to the lid
                p.lines[row] = [-1, 0]
                self.lid[color] += count
                events.append({"kind": "lost", "seat": seat, "row": row, "color": color, "lid": count})
                continue
            events.append(self._lay(seat, row, spaces[0]))
        return events

    def _floors(self) -> list[Event]:
        events: list[Event] = []
        for seat, p in enumerate(self.players):
            lost = floor_penalty(len(p.floor))
            before = p.score
            p.score = max(0, p.score + lost)
            tiles = list(p.floor)
            for t in tiles:
                if t != FIRST:
                    self.lid[t] += 1
            if FIRST in tiles:
                self.next_start = seat
            events.append(
                {"kind": "floor", "seat": seat, "tiles": tiles, "penalty": p.score - before, "score": p.score}
            )
            p.floor = []
        self.phase = "bonus" if any(p.rows_done() for p in self.players) else "refill"
        return events

    def _refill(self) -> list[Event]:
        if self.next_start is not None:
            self.starter = self.next_start
        self.next_start = None
        factories = self._fill()
        return [{"kind": "refill", "factories": factories, "starter": self.starter}]

    def _bonus(self) -> list[Event]:
        events: list[Event] = []
        for seat, p in enumerate(self.players):
            rows, cols, colors = p.rows_done(), p.cols_done(), p.colors_done()
            pts = ROW_BONUS * len(rows) + COL_BONUS * len(cols) + COLOR_BONUS * len(colors)
            p.score += pts
            events.append(
                {
                    "kind": "bonus",
                    "seat": seat,
                    "rows": rows,
                    "cols": cols,
                    "colors": colors,
                    "points": pts,
                    "score": p.score,
                }
            )
        best = max(p.score for p in self.players)
        tied = [i for i, p in enumerate(self.players) if p.score == best]
        most = max(len(self.players[i].rows_done()) for i in tied)
        winners = [i for i in tied if len(self.players[i].rows_done()) == most]
        self.result = {
            "scores": [p.score for p in self.players],
            "rows": [len(p.rows_done()) for p in self.players],
            "cols": [len(p.cols_done()) for p in self.players],
            "colors": [len(p.colors_done()) for p in self.players],
            "winners": winners,
        }
        self.phase = "over"
        self.current = None
        events.append({"kind": "over", "winners": winners})
        return events

    # ------------------------------------------------------------------ views
    def snapshot(self) -> dict[str, Any]:
        """Everything the table shows; nothing in Azul is hidden except the order of the bag."""
        return {
            "phase": self.phase,
            "round": self.round,
            "moves": self.moves,
            "current": self.current,
            "starter": self.starter,
            "next_start": self.next_start,
            "free_wall": self.free_wall,
            "factories": [list(f) for f in self.factories],
            "center": list(self.center),
            "marker": self.marker,
            "bag": len(self.bag),
            "lid": list(self.lid),
            "pending": {str(k): v for k, v in self.pending.items()},
            "players": [
                {
                    "score": p.score,
                    "lines": [list(x) for x in p.lines],
                    "wall": [list(r) for r in p.wall],
                    "floor": list(p.floor),
                }
                for p in self.players
            ],
            "result": self.result,
        }

    def view(self, seat: int) -> Game:
        """A copy for a bot: the same position, but the bag's order is not known and its dice are not ours."""
        g = copy.deepcopy(self)
        g.bag = sorted(g.bag)
        g.rng = random.Random(0)
        return g

    # ------------------------------------------------------------------ invariants
    def tiles(self) -> list[int]:
        """Tiles of each colour over bag, lid, factories, centre, pattern lines, walls and floors."""
        total = [0] * N
        for t in self.bag:
            total[t] += 1
        for c in range(N):
            total[c] += self.lid[c] + self.center[c]
        for f in self.factories:
            for t in f:
                total[t] += 1
        for p in self.players:
            for color, count in p.lines:
                if count:
                    total[color] += count
            for row in p.wall:
                for t in row:
                    if t >= 0:
                        total[t] += 1
            for t in p.floor:
                if t != FIRST:
                    total[t] += 1
        return total

    def check(self) -> None:
        assert self.tiles() == [PER_COLOR] * N, f"tiles not conserved: {self.tiles()}"
        marker_places = int(self.marker) + sum(p.floor.count(FIRST) for p in self.players)
        assert marker_places <= 1, "the first-player marker is in two places"
        for seat, p in enumerate(self.players):
            assert len(p.floor) <= len(FLOOR) and p.score >= 0
            for i, (color, count) in enumerate(p.lines):
                assert 0 <= count <= i + 1 and (count == 0) == (color == -1), (seat, i, color, count)
                if count:
                    assert not any(t == color for t in p.wall[i]), "line over a laid colour"
            for r in range(N):
                for c in range(N):
                    t = p.wall[r][c]
                    if t < 0:
                        continue
                    if self.free_wall:
                        assert sum(1 for rr in range(N) if p.wall[rr][c] == t) == 1, "colour twice in a column"
                    else:
                        assert t == wall_color(r, c), "tile on the wrong space"
                assert len({t for t in p.wall[r] if t >= 0}) == len([t for t in p.wall[r] if t >= 0]), (
                    "colour twice in a row"
                )
