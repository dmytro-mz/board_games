"""The Seneschal: looks at every legal move (tile spot, turn, follower or none) on a copy of the table and keeps the
one that leaves the best position.

A position is worth the points on the scoring track plus what the features with followers on them are expected to be
worth at the end: a city, road or monastery is worth its completed score with the chance that it is ever completed
(each open end needs a tile that fits its place, and there is only so much of the stack left) and its unfinished score
otherwise; a farm is worth 3 for every completed city it supplies and for those still to be completed, weighted the
same way. A follower in the supply is worth something while enough tiles remain; one that is returned by a completion
is worth what the supply would pay. The move's value is my position minus the average of the others'.

The bot only reads the table's public data (`engine.Game.view`, a copy); randomness comes from its own generator.
"""

from __future__ import annotations

import random
from collections import Counter
from dataclasses import dataclass
from typing import Any

from carcassonne.game import tiles as T
from carcassonne.game.engine import FARM_CITY, FOLLOWERS, Game
from carcassonne.game.tiles import CITY, DELTA, FIELD, MONASTERY, ROAD


@dataclass(frozen=True)
class Style:
    noise: float = 0.0  # random value added to each move (the autopilot plays a little loosely)
    reach: float = 0.5  # share of the remaining tiles that are expected to be placed where they help a feature
    supply: float = 2.6  # what a full supply of followers is worth
    grow: float = 2.0  # expected extra points for a feature that is still growing
    lock: float = 0.88  # every open end delays a completion, which keeps the follower busy
    rival: float = 1.0  # how much the opponents' positions count against mine
    farm: float = 1.0  # weight of what the farms are expected to supply (at the end of the game)
    farm_pow: float = 2.0  # farmers are never returned: early on they cost more than they promise
    ret: float = 1.0  # weight of getting a follower back when a feature is completed
    spill: float = 0.0  # extra care about the points the next player can take with the tiles that are left


class Evaluator:
    """Values positions for one decision (the stack's contents are fixed, so tile-fit counts are cached)."""

    def __init__(self, g: Game, style: Style) -> None:
        self.style = style
        self.left = sum(g.unseen.values())
        self.unseen = dict(g.unseen)
        self.fit_memo: dict[tuple[str | None, ...], float] = {}

    # ------------------------------------------------------------------ how likely is a place to be filled
    def fill_chance(self, g: Game, x: int, y: int) -> float:
        sig = []
        for s in range(4):
            nb = g.board.get((x + DELTA[s][0], y + DELTA[s][1]))
            sig.append(T.edges_at(nb.tile, nb.rot)[(s + 2) % 4] if nb else None)
        key = tuple(sig)
        f = self.fit_memo.get(key)
        if f is None:
            fit = 0
            for tile, n in self.unseen.items():
                if any(
                    all(k is None or T.edges_at(tile, r)[s] == k for s, k in enumerate(key)) for r in T.rotations(tile)
                ):
                    fit += n
            f = fit / self.left if self.left else 0.0
            self.fit_memo[key] = f
        draws = self.left * self.style.reach
        return 1.0 - (1.0 - f) ** draws if f > 0 else 0.0

    def open_cells(self, g: Game, root: int) -> set[tuple[int, int]]:
        """The empty places next to a city or road that still need a tile."""
        out = set()
        for tid in g.tset[root] or ():
            p = g.order[tid]
            sp, _ = T.side_pieces(p.tile, p.rot)
            for s in range(4):
                if sp[s] >= 0 and g.find(p.nodes[sp[s]]) == root:
                    cell = (p.x + DELTA[s][0], p.y + DELTA[s][1])
                    if cell not in g.board:
                        out.add(cell)
        return out

    def complete_chance(self, g: Game, root: int) -> float:
        if g.open[root] == 0:
            return 1.0
        p = 1.0
        cells = self.open_cells(g, root)
        for x, y in cells:
            p *= self.fill_chance(g, x, y)
        return p * self.style.lock ** max(0, g.open[root] - len(cells))

    # ------------------------------------------------------------------ what a position is worth to a seat
    def supply_value(self, supply: int) -> float:
        late = min(1.0, self.left / 22)
        return self.style.supply * (1 - 0.72**supply) * late

    def position(self, g: Game, seat: int) -> float:
        total = float(g.score[seat]) + self.supply_value(g.supply(seat))
        marginal = (self.supply_value(g.supply(seat) + 1) - self.supply_value(g.supply(seat))) * self.style.ret
        farms: list[int] = []
        seen: set[int] = set()
        for m in g.meeples.values():
            r = g.find(m.node)
            if r in seen:
                continue
            seen.add(r)
            owners, _ = g._owners(r)
            if seat not in owners:
                continue
            kind = g.kind[r]
            if kind == FIELD:
                farms.append(r)
                continue
            total += self.feature_value(g, r, kind, marginal)
        for r in farms:
            total += self.farm_value(g, r)
        return total

    def feature_value(self, g: Game, r: int, kind: str, marginal: float) -> float:
        st = self.style
        ts = g.tset[r]
        assert ts is not None
        n = len(ts)
        if kind == MONASTERY:
            node = next(m.node for m in g.meeples.values() if g.find(m.node) == r)
            p = next(pl for pl in g.order if node in pl.nodes)
            cells = g.monastery_cells(p.x, p.y)
            have = len(cells)
            pc = 1.0
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    if (p.x + dx, p.y + dy) not in g.board:
                        pc *= self.fill_chance(g, p.x + dx, p.y + dy) * 0.95
            return pc * (9 + marginal) + (1 - pc) * (have + 0.35 * (9 - have))
        pc = self.complete_chance(g, r)
        if kind == CITY:
            size = n + g.shield[r]
            done = 2 * size + st.grow * min(1.0, g.open[r] / 2)
            return pc * (done + marginal) + (1 - pc) * (size + 0.3 * st.grow)
        done = n + 1.0 * min(1.0, g.open[r] / 2)
        return pc * (done + marginal) + (1 - pc) * n

    def farm_value(self, g: Game, r: int) -> float:
        cities: set[int] = set()
        ts = g.tset[r] or ()
        for tid in ts:
            p = g.order[tid]
            for i, piece in enumerate(T.TYPES[p.tile].pieces):
                if piece.kind == FIELD and piece.cities and g.find(p.nodes[i]) == r:
                    cities.update(g.find(p.nodes[c]) for c in piece.cities)
        value = 0.0
        for c in cities:
            value += FARM_CITY * (1.0 if g.open[c] == 0 else self.complete_chance(g, c) * 0.9)
        progress = 1.0 - self.left / T.N_TILES
        return value * self.style.farm * max(0.0, progress) ** self.style.farm_pow


class SeneschalBot:
    def __init__(self, seed: int, style: Style | None = None) -> None:
        self.rng = random.Random(seed)
        self.style = style or Style()

    def rank(self, view: Game, seat: int) -> list[tuple[float, tuple[int, int, int, int | None]]]:
        ev = Evaluator(view, self.style)
        rivals = [s for s in range(view.n) if s != seat]
        out = []
        for x, y, r, piece in view.legal_moves(seat):
            g = view.clone()
            g.play(seat, x, y, r, piece)
            mine = ev.position(g, seat)
            theirs = sum(ev.position(g, s) for s in rivals) / len(rivals)
            value = mine - self.style.rival * theirs
            if self.style.noise:
                value += self.rng.gauss(0.0, self.style.noise)
            out.append((value, (x, y, r, piece)))
        out.sort(key=lambda t: -t[0])
        return out

    def act(self, view: Game) -> dict[str, Any]:
        seat = view.current
        ranked = self.rank(view, seat)
        x, y, r, piece = ranked[0][1]
        return {"type": "play", "x": x, "y": y, "rot": r, "piece": piece}


# ------------------------------------------------------------------ baselines for tests and `bg carcassonne eval`
class RandomBot:
    """Any legal move, a follower now and then."""

    def __init__(self, seed: int) -> None:
        self.rng = random.Random(seed)

    def act(self, view: Game) -> dict[str, Any]:
        seat = view.current
        spots = view.placements()
        x, y, r = self.rng.choice(spots)
        pieces = view.follower_pieces(view.tile or "", x, y, r, seat)
        piece = self.rng.choice(pieces) if pieces and self.rng.random() < 0.5 else None
        return {"type": "play", "x": x, "y": y, "rot": r, "piece": piece}


class GreedyBot:
    """Takes the points in front of it: the move that scores most now, else a follower on a road or city."""

    def __init__(self, seed: int) -> None:
        self.rng = random.Random(seed)

    def act(self, view: Game) -> dict[str, Any]:
        seat = view.current
        best, pick = -1.0, None
        for x, y, r, piece in view.legal_moves(seat):
            g = view.clone()
            before = g.score[seat]
            g.play(seat, x, y, r, piece)
            kind = T.TYPES[view.tile or ""].pieces[piece].kind if piece is not None else ""
            value = (
                (g.score[seat] - before) + (0.3 if kind in (CITY, ROAD, MONASTERY) else 0.0) + self.rng.random() * 0.2
            )
            if value > best:
                best, pick = value, (x, y, r, piece)
        assert pick is not None
        return {"type": "play", "x": pick[0], "y": pick[1], "rot": pick[2], "piece": pick[3]}


__all__ = ["FOLLOWERS", "Counter", "Evaluator", "GreedyBot", "RandomBot", "SeneschalBot", "Style"]
