"""The Carcassonne rules engine: the tile stack, placing a tile, placing a follower, scoring and the final scoring.

Pure Python: no I/O, no clocks; every random draw comes from the game's own seeded generator.

A turn (rule book): draw a tile and place it so that every touching edge continues (city on city, road on road,
field on field); may deploy one follower on the tile just placed, on a feature that no follower occupies (not even
beyond other tiles it connects to); then every feature the tile completed is scored and its followers return.
The engine takes the tile and the follower as one action, since the order of the two never matters to the rules:

    {"type": "play", "x": int, "y": int, "rot": 0..3, "piece": int | null}    `piece`: index into the tile's pieces

`step` returns the events it caused, for the browsers to animate (all public: nothing in this game is hidden except
the order of the tile stack). An illegal action raises `IllegalMove` and changes nothing.

Features are tracked with a union-find over the pieces of the placed tiles: each root knows its open edges (a city or
road is complete when none is left), pennants, the tiles it spans and the followers standing on it.
"""

from __future__ import annotations

import random
from collections import Counter
from collections.abc import Iterator
from dataclasses import dataclass
from enum import StrEnum
from typing import Any

from carcassonne.game import tiles as T
from carcassonne.game.tiles import CITY, DELTA, FIELD, MONASTERY, ROAD

Event = dict[str, Any]

MIN_PLAYERS = 2
MAX_PLAYERS = 5
FOLLOWERS = 7  # each player's supply (the eighth follower is the scoring marker)
FARM_CITY = 3  # points per completed city a farm supplies
FOLLOWER_NAME = {CITY: "knight", ROAD: "thief", MONASTERY: "monk", FIELD: "farmer"}
CATEGORIES = ("city", "road", "monastery", "farm")


class IllegalMove(Exception):
    pass


class Phase(StrEnum):
    PLAY = "play"
    OVER = "over"


@dataclass
class Placed:
    id: int  # order of placement (0 is the starting tile)
    tile: str
    rot: int
    x: int
    y: int
    nodes: tuple[int, ...]  # one union-find node per piece


@dataclass
class Meeple:
    id: int
    seat: int
    x: int
    y: int
    piece: int
    node: int
    kind: str  # city/road/monastery/field: where it stands (the follower's name is FOLLOWER_NAME[kind])


@dataclass(frozen=True)
class PiecePlan:
    """What a piece of a tile about to be placed would become: the feature it joins, as it would be afterwards."""

    kind: str
    group: int  # pieces with the same group number are the same feature afterwards
    open: int  # city/road: edges still open
    tiles: int
    shields: int
    seats: dict[int, int]  # followers already on that feature, per seat

    @property
    def complete(self) -> bool:
        return self.kind in (CITY, ROAD) and self.open == 0

    @property
    def free(self) -> bool:
        return not self.seats


class Game:
    def __init__(self, n_players: int, seed: int = 0, first: int | None = None) -> None:
        if not MIN_PLAYERS <= n_players <= MAX_PLAYERS:
            raise ValueError("Carcassonne is for 2 to 5 players")
        self.n = n_players
        self.rng = random.Random(seed)
        self.hidden = False  # a bot's copy: the order of the stack is not known
        self.board: dict[tuple[int, int], Placed] = {}
        self.order: list[Placed] = []
        # union-find over the pieces of placed tiles
        self.par: list[int] = []
        self.kind: list[str] = []
        self.open: list[int] = []
        self.shield: list[int] = []
        self.tset: list[set[int] | None] = []
        self.mee: list[list[int]] = []  # per root: ids of the followers standing on it
        self.meeples: dict[int, Meeple] = {}
        self._next_meeple = 0
        self.score = [0] * n_players
        self.by_cat = [dict.fromkeys(CATEGORIES, 0) for _ in range(n_players)]
        self.stack = T.deck()
        self.rng.shuffle(self.stack)
        self.unseen: Counter[str] = Counter(self.stack)
        self.discarded: list[str] = []
        self.total = T.N_TILES  # tiles in this game (tests deal short games)
        self.tile: str | None = None  # the tile in play (public: it is shown to everyone)
        self.phase = Phase.PLAY
        self.current = self.rng.randrange(n_players) if first is None else first
        self.turn = 1
        self.moves = 0
        self.last: dict[str, Any] | None = None  # the last move, for highlighting
        self.result: dict[str, Any] | None = None
        self._cache: tuple[int, str, list[tuple[int, int, int]]] | None = None
        self._put(T.START, 0, 0, 0)
        self.begin_events: list[Event] = []
        self._draw(self.begin_events)

    # ------------------------------------------------------------------ union-find
    def find(self, a: int) -> int:
        par = self.par
        while par[a] != a:
            par[a] = par[par[a]]
            a = par[a]
        return a

    def _new_node(self, kind: str, open_: int, shield: int, tile_id: int) -> int:
        n = len(self.par)
        self.par.append(n)
        self.kind.append(kind)
        self.open.append(open_)
        self.shield.append(shield)
        self.tset.append({tile_id})
        self.mee.append([])
        return n

    def _join(self, a: int, b: int) -> None:
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            sa, sb = self.tset[ra], self.tset[rb]
            assert sa is not None and sb is not None
            if len(sa) < len(sb):
                ra, rb, sa, sb = rb, ra, sb, sa
            self.par[rb] = ra
            self.open[ra] += self.open[rb]
            self.shield[ra] += self.shield[rb]
            sa |= sb
            self.tset[rb] = None
            self.mee[ra].extend(self.mee[rb])
            self.mee[rb] = []
        if self.kind[ra] in (CITY, ROAD):
            self.open[ra] -= 2  # the two edges that just met

    # ------------------------------------------------------------------ placing tiles
    def _matches(self, tile: str, rot: int, x: int, y: int) -> Iterator[tuple[str, int, int]]:
        """What the tile would touch: (kind, piece index of the new tile, node of the piece next door)."""
        sp, hp = T.side_pieces(tile, rot)
        for s in range(4):
            nb = self.board.get((x + DELTA[s][0], y + DELTA[s][1]))
            if nb is None:
                continue
            opp = (s + 2) % 4
            nsp, nhp = T.side_pieces(nb.tile, nb.rot)
            if sp[s] >= 0:
                yield "edge", sp[s], nb.nodes[nsp[opp]]
            for pos in (0, 1):
                fp = hp[2 * s + pos]
                if fp >= 0:
                    yield "half", fp, nb.nodes[nhp[2 * opp + 1 - pos]]

    def fits(self, tile: str, rot: int, x: int, y: int) -> bool:
        if (x, y) in self.board:
            return False
        edges = T.edges_at(tile, rot)
        touching = False
        for s in range(4):
            nb = self.board.get((x + DELTA[s][0], y + DELTA[s][1]))
            if nb is None:
                continue
            touching = True
            if T.edges_at(nb.tile, nb.rot)[(s + 2) % 4] != edges[s]:
                return False
        return touching

    def spots(self) -> list[tuple[int, int]]:
        found = set()
        for x, y in self.board:
            for dx, dy in DELTA:
                if (x + dx, y + dy) not in self.board:
                    found.add((x + dx, y + dy))
        return sorted(found)

    def placements(self, tile: str | None = None) -> list[tuple[int, int, int]]:
        """Every (x, y, rot) where `tile` (default: the tile in play) may go, one per look of the tile."""
        tile = tile or self.tile
        if tile is None:
            return []
        if tile == self.tile and self._cache is not None and self._cache[:2] == (self.moves, tile):
            return self._cache[2]
        out = [(x, y, r) for x, y in self.spots() for r in T.rotations(tile) if self.fits(tile, r, x, y)]
        if tile == self.tile:
            self._cache = (self.moves, tile, out)
        return out

    def _put(self, tile: str, rot: int, x: int, y: int) -> Placed:
        t = T.TYPES[tile]
        tid = len(self.order)
        nodes = tuple(
            self._new_node(p.kind, len(p.sides) if p.kind in (CITY, ROAD) else 0, p.shield, tid) for p in t.pieces
        )
        placed = Placed(tid, tile, rot, x, y, nodes)
        for _, piece, other in self._matches(tile, rot, x, y):
            self._join(nodes[piece], other)
        self.board[(x, y)] = placed
        self.order.append(placed)
        return placed

    def plan(self, tile: str, x: int, y: int, rot: int) -> list[PiecePlan]:
        """What each piece of `tile` placed at (x, y, rot) would become, without changing anything."""
        pieces = T.TYPES[tile].pieces
        parent: dict[Any, Any] = {}  # a small union-find over the new pieces ("n", i) and the roots they touch

        def lfind(k: Any) -> Any:
            while parent.get(k, k) != k:
                k = parent[k]
            return k

        matched: Counter[int] = Counter()  # new piece -> edges that meet a neighbour
        touched: set[int] = set()
        for what, piece, other in self._matches(tile, rot, x, y):
            root = self.find(other)
            touched.add(root)
            a, b = lfind(("n", piece)), lfind(root)
            if a != b:
                parent[b] = a
            if what == "edge":
                matched[piece] += 1
        groups: dict[Any, tuple[set[int], list[int]]] = {}
        for i in range(len(pieces)):
            groups.setdefault(lfind(("n", i)), (set(), []))[1].append(i)
        for r in touched:
            groups[lfind(r)][0].add(r)
        out: list[PiecePlan | None] = [None] * len(pieces)
        for number, (roots, members) in enumerate(groups.values()):
            kind = pieces[members[0]].kind
            open_ = sum(self.open[r] for r in roots) + sum(len(pieces[i].sides) - 2 * matched[i] for i in members)
            shields = sum(self.shield[r] for r in roots) + sum(pieces[i].shield for i in members)
            tiles: set[int] = set()
            seats: Counter[int] = Counter()
            for r in roots:
                ts = self.tset[r]
                assert ts is not None
                tiles |= ts
                seats.update(self.meeples[m].seat for m in self.mee[r])
            plan = PiecePlan(kind, number, open_ if kind in (CITY, ROAD) else 0, len(tiles) + 1, shields, dict(seats))
            for i in members:
                out[i] = plan
        return out  # type: ignore[return-value]

    def follower_pieces(self, tile: str, x: int, y: int, rot: int, seat: int) -> list[int]:
        """The pieces of the tile (as placed at x, y, rot) where `seat` may deploy a follower."""
        if self.supply(seat) <= 0:
            return []
        return [i for i, pl in enumerate(self.plan(tile, x, y, rot)) if pl.free]

    def supply(self, seat: int) -> int:
        return FOLLOWERS - sum(1 for m in self.meeples.values() if m.seat == seat)

    # ------------------------------------------------------------------ the turn
    def _draw(self, events: list[Event]) -> bool:
        """The next tile that can be placed (tiles that fit nowhere leave the game). False: the stack is empty."""
        self.tile = None
        while self.stack:
            tile = self.stack.pop()
            self.unseen[tile] -= 1
            if self.unseen[tile] == 0:
                del self.unseen[tile]
            self.tile = tile
            if self.placements(tile):
                events.append({"kind": "draw", "tile": tile, "seat": self.current, "left": len(self.stack)})
                return True
            self.discarded.append(tile)
            self.tile = None
            events.append({"kind": "discard", "tile": tile, "seat": self.current})
        return False

    def step(self, seat: int, action: dict[str, Any]) -> list[Event]:
        if self.phase != Phase.PLAY:
            raise IllegalMove("The game is over")
        if seat != self.current:
            raise IllegalMove("It is not your turn")
        if not isinstance(action, dict) or action.get("type") != "play":
            raise IllegalMove("Not an action")
        x, y, rot, piece = action.get("x"), action.get("y"), action.get("rot"), action.get("piece")
        for v in (x, y, rot):
            if not isinstance(v, int) or isinstance(v, bool):
                raise IllegalMove("Choose a place and a turn for the tile")
        if piece is not None and (not isinstance(piece, int) or isinstance(piece, bool)):
            raise IllegalMove("No such place for a follower")
        assert self.tile is not None
        events = self.play(seat, x, y, rot, piece)
        self._advance(events)
        return events

    def play(self, seat: int, x: int, y: int, rot: int, piece: int | None) -> list[Event]:
        """Place the tile in play and the follower, score what was completed (no new tile is drawn). Bots use this
        on their own copy to look ahead."""
        tile = self.tile
        if tile is None:
            raise IllegalMove("No tile to place")
        if not 0 <= rot < 4:
            raise IllegalMove("Turn the tile a quarter, a half or three quarters")
        rot = T.canonical_rot(tile, rot)
        if not self.fits(tile, rot, x, y):
            raise IllegalMove("The tile does not fit there")
        if piece is not None:
            t = T.TYPES[tile]
            if not 0 <= piece < len(t.pieces):
                raise IllegalMove("No such place for a follower")
            if self.supply(seat) <= 0:
                raise IllegalMove("You have no followers left")
            if not self.plan(tile, x, y, rot)[piece].free:
                raise IllegalMove("That feature already has a follower")
        events: list[Event] = []
        placed = self._put(tile, rot, x, y)
        events.append({"kind": "tile", "seat": seat, "tile": tile, "x": x, "y": y, "rot": rot, "id": placed.id})
        self.tile = None
        if piece is not None:
            kind = T.TYPES[tile].pieces[piece].kind
            m = Meeple(self._next_meeple, seat, x, y, piece, placed.nodes[piece], kind)
            self._next_meeple += 1
            self.meeples[m.id] = m
            self.mee[self.find(m.node)].append(m.id)
            events.append({"kind": "meeple", "seat": seat, "id": m.id, "x": x, "y": y, "piece": piece, "what": kind})
        self._score_completed(placed, events)
        self.moves += 1
        self.last = {"seat": seat, "x": x, "y": y, "rot": rot, "tile": tile, "id": placed.id}
        return events

    def _advance(self, events: list[Event]) -> None:
        self.current = (self.current + 1) % self.n
        self.turn += 1
        if not self._draw(events):
            self._finish(events)

    # ------------------------------------------------------------------ scoring
    def _owners(self, root: int) -> tuple[list[int], dict[int, int]]:
        counts: Counter[int] = Counter(self.meeples[m].seat for m in self.mee[root])
        if not counts:
            return [], {}
        top = max(counts.values())
        return sorted(s for s, c in counts.items() if c == top), dict(counts)

    def feature_points(self, root: int, final: bool = False) -> int:
        kind = self.kind[root]
        ts = self.tset[root]
        assert ts is not None
        if kind == ROAD:
            return len(ts)
        if kind == CITY:
            done = self.open[root] == 0
            return (2 if done else 1) * (len(ts) + self.shield[root])
        raise ValueError(kind)

    def cells(self, root: int) -> list[list[int]]:
        ts = self.tset[root]
        assert ts is not None
        return sorted([self.order[i].x, self.order[i].y] for i in ts)

    def _award(
        self,
        what: str,
        points: int,
        owners: list[int],
        cells: list[list[int]],
        removed: list[int],
        final: bool,
        events: list[Event],
    ) -> None:
        for s in owners:
            self.score[s] += points
            self.by_cat[s][what] += points
        events.append(
            {
                "kind": "score",
                "what": what,
                "points": points,
                "seats": owners,
                "cells": cells,
                "meeples": removed,
                "final": final,
            }
        )

    def _return(self, root: int) -> list[int]:
        ids = list(self.mee[root])
        for mid in ids:
            del self.meeples[mid]
        self.mee[root] = []
        return ids

    def monastery_cells(self, x: int, y: int) -> list[list[int]]:
        return [[x + dx, y + dy] for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (x + dx, y + dy) in self.board]

    def _monastery_pieces(self) -> Iterator[tuple[Placed, int]]:
        for p in self.order:
            for i in T.TYPES[p.tile].of_kind(MONASTERY):
                yield p, p.nodes[i]

    def _score_completed(self, placed: Placed, events: list[Event]) -> None:
        done: set[int] = set()
        for i, piece in enumerate(T.TYPES[placed.tile].pieces):
            if piece.kind in (CITY, ROAD):
                r = self.find(placed.nodes[i])
                if self.open[r] == 0:
                    done.add(r)
        for r in sorted(done):
            owners, _ = self._owners(r)
            if owners:
                pts = self.feature_points(r)
                what = "city" if self.kind[r] == CITY else "road"
                self._award(what, pts, owners, self.cells(r), self._return(r), False, events)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                nb = self.board.get((placed.x + dx, placed.y + dy))
                if nb is None:
                    continue
                for i in T.TYPES[nb.tile].of_kind(MONASTERY):
                    cells = self.monastery_cells(nb.x, nb.y)
                    if len(cells) == 9:
                        r = self.find(nb.nodes[i])
                        owners, _ = self._owners(r)
                        if owners:
                            self._award("monastery", 9, owners, cells, self._return(r), False, events)

    def _finish(self, events: list[Event]) -> None:
        """The last tile has been placed: score what is unfinished and the farms."""
        self.phase = Phase.OVER
        roots = sorted({self.find(n) for n in range(len(self.par))})
        done_cities = {r for r in roots if self.kind[r] == CITY and self.open[r] == 0}
        for r in roots:
            if self.kind[r] in (CITY, ROAD) and self.open[r] > 0 and self.mee[r]:
                owners, _ = self._owners(r)
                what = "city" if self.kind[r] == CITY else "road"
                self._award(what, self.feature_points(r, True), owners, self.cells(r), self._return(r), True, events)
        for p, node in self._monastery_pieces():
            r = self.find(node)
            if self.mee[r]:
                cells = self.monastery_cells(p.x, p.y)
                owners, _ = self._owners(r)
                self._award("monastery", len(cells), owners, cells, self._return(r), True, events)
        supplied: dict[int, set[int]] = {}
        for p in self.order:
            for i, piece in enumerate(T.TYPES[p.tile].pieces):
                if piece.kind == FIELD and piece.cities:
                    f = self.find(p.nodes[i])
                    for c in piece.cities:
                        cr = self.find(p.nodes[c])
                        if cr in done_cities:
                            supplied.setdefault(f, set()).add(cr)
        for r in roots:
            if self.kind[r] == FIELD and self.mee[r]:
                owners, _ = self._owners(r)
                cities = supplied.get(r, set())
                ts = self.tset[r]
                assert ts is not None
                cells = sorted(
                    {tuple(c) for city in cities for c in self.cells(city)}
                    | {(self.order[i].x, self.order[i].y) for i in ts}
                )
                self._award(
                    "farm", FARM_CITY * len(cities), owners, [list(c) for c in cells], self._return(r), True, events
                )
        top = max(self.score)
        self.result = {
            "scores": [dict(total=self.score[s], **self.by_cat[s]) for s in range(self.n)],
            "winners": [s for s in range(self.n) if self.score[s] == top],
        }
        events.append({"kind": "game_over"})

    # ------------------------------------------------------------------ views, copies, checks
    def clone(self, hide: bool = False) -> Game:
        g = object.__new__(Game)
        g.__dict__.update(self.__dict__)
        g.board = dict(self.board)
        g.order = list(self.order)
        g.par, g.kind, g.open, g.shield = self.par[:], self.kind[:], self.open[:], self.shield[:]
        g.tset = [s.copy() if s is not None else None for s in self.tset]
        g.mee = [m[:] for m in self.mee]
        g.meeples = {k: Meeple(m.id, m.seat, m.x, m.y, m.piece, m.node, m.kind) for k, m in self.meeples.items()}
        g.score = self.score[:]
        g.by_cat = [dict(c) for c in self.by_cat]
        g.discarded = self.discarded[:]
        g.unseen = Counter(self.unseen)
        g._cache = None
        g.last = dict(self.last) if self.last else None
        g.result = None if self.result is None else dict(self.result)
        g.begin_events = []
        if hide:
            g.hidden = True
            g.stack = []
            g.rng = random.Random(0)
        else:
            g.stack = self.stack[:]
            g.rng = random.Random()
            g.rng.setstate(self.rng.getstate())
        return g

    def view(self, seat: int) -> Game:
        """What the player in `seat` may know: everything on the table and which tiles are still to come (not their
        order). A copy: playing moves on it never touches the game."""
        return self.clone(hide=True)

    def legal_moves(self, seat: int | None = None) -> Iterator[tuple[int, int, int, int | None]]:
        seat = self.current if seat is None else seat
        tile = self.tile
        if tile is None or self.phase != Phase.PLAY:
            return
        for x, y, r in self.placements():
            yield x, y, r, None
            for piece in self.follower_pieces(tile, x, y, r, seat):
                yield x, y, r, piece

    def scores(self) -> list[dict[str, int]]:
        return [dict(total=self.score[s], **self.by_cat[s]) for s in range(self.n)]

    def check(self) -> None:
        """Invariants (tests call this after every move): tiles and followers are conserved, every open count matches
        a recount from the board, a feature holds followers of one kind, every touching edge matches."""
        placed = len(self.order)
        if not self.hidden:
            assert placed + len(self.stack) + len(self.discarded) + (1 if self.tile else 0) == self.total
        assert sum(self.unseen.values()) == len(self.stack) or self.hidden
        for s in range(self.n):
            assert 0 <= self.supply(s) <= FOLLOWERS
        assert len(self.board) == placed
        # recount open edges of every feature from the board
        recount: Counter[int] = Counter()
        for p in self.order:
            sp, _ = T.side_pieces(p.tile, p.rot)
            for s in range(4):
                if sp[s] < 0:
                    continue
                nb = self.board.get((p.x + DELTA[s][0], p.y + DELTA[s][1]))
                if nb is None:
                    recount[self.find(p.nodes[sp[s]])] += 1
        for r in {self.find(n) for n in range(len(self.par))}:
            if self.kind[r] in (CITY, ROAD):
                assert self.open[r] == recount[r], (self.kind[r], self.open[r], recount[r])
            ts = self.tset[r]
            assert ts is not None and ts
            for mid in self.mee[r]:
                m = self.meeples[mid]
                assert self.find(m.node) == r
        assert sum(len(m) for m in self.mee) == len(self.meeples)
        for r in {self.find(m.node) for m in self.meeples.values()}:
            assert len({self.meeples[m].kind for m in self.mee[r]}) == 1
        for (x, y), p in self.board.items():
            assert (p.x, p.y) == (x, y)
            for s in range(4):
                nb = self.board.get((x + DELTA[s][0], y + DELTA[s][1]))
                if nb:
                    assert T.edges_at(p.tile, p.rot)[s] == T.edges_at(nb.tile, nb.rot)[(s + 2) % 4]
