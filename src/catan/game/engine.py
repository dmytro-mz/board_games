"""The rules: set-up, dice and production, the robber, building, trading, development cards, scoring, and the
Seafarers expansion (ships, the pirate, gold fields, fog, islands and the eight scenarios plus New World).

`Game.step(seat, action)` is the only way to change a game. It validates the action against the same helpers the
clients and bots use (`Position.settlement_spots`, `road_spots`, `ship_spots`, …), raises `IllegalMove` and leaves the
state untouched when the action is not allowed, and returns the events that happened (for narration and animation).
`Game.view(seat)` is everything that seat may know: a copy, with the other players' hands and development cards
reduced to counts (and the face-down fog hexes left out).

Actions are plain dicts (the JSON the clients send):
  {"type": "roll"} · {"type": "end"}
  {"type": "settlement", "vertex": v} · {"type": "city", "vertex": v} · {"type": "road", "edge": e}
  {"type": "buy"}  (a development card)
  {"type": "knight"} · {"type": "road_building"} · {"type": "plenty", "resources": [r, r]} · {"type": "monopoly",
  "resource": r}
  {"type": "robber", "hex": h, "victim": seat | None}  (a sea hex moves the pirate; "cloth": true steals cloth)
  {"type": "discard", "cards": {res: n}}
  {"type": "bank", "give": res, "get": res}
  {"type": "offer", "give": {res: n}, "get": {res: n}} · {"type": "respond", "offer": id, "accept": bool}
  {"type": "trade", "offer": id, "with": seat} · {"type": "cancel_offer"}
Seafarers adds:
  {"type": "ship", "edge": e} · {"type": "move_ship", "from": e, "to": e} · {"type": "gold", "cards": {res: n}}
  {"type": "harbor", "edge": e}  (place a harbour taken by ship) · {"type": "steal", "victim": seat} (Pirate Islands)
  {"type": "claim_wonder", "wonder": key} · {"type": "build_wonder"}  (Wonders of Catan)
Resources travel as names ("wood", …); inside the engine they are indices into `RESOURCES`.
"""

from __future__ import annotations

import random
from collections import deque
from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any

from catan.game.board import (
    FOG,
    GOLD,
    RESOURCES,
    SEA,
    TERRAIN_RESOURCE,
    Geometry,
    Layout,
    edge_between,
    layout_for,
)
from catan.game.scenarios import SCENARIOS, WONDER_INFO, WONDER_LEVELS, Scenario, build

Event = dict[str, Any]
Hand = list[int]

N_RES = len(RESOURCES)
BANK_SIZE = 19
WIN_POINTS = 10
HAND_LIMIT = 7  # more than this when a 7 is rolled: discard half
PIECES = {"road": 15, "settlement": 5, "city": 4}
SHIPS = 15
COSTS: dict[str, tuple[int, ...]] = {
    "road": (1, 1, 0, 0, 0),
    "settlement": (1, 1, 1, 1, 0),
    "city": (0, 0, 0, 2, 3),
    "dev": (0, 0, 1, 1, 1),
    "ship": (1, 0, 1, 0, 0),
}
DEV_COUNTS = {"knight": 14, "victory": 5, "road_building": 2, "plenty": 2, "monopoly": 2}
DEV_TOTAL = sum(DEV_COUNTS.values())
LONGEST_MIN = 5
ARMY_MIN = 3
SETTLEMENT, CITY = 1, 2
CLOTH_PER_VILLAGE = 5
CLOTH_SUPPLY = 10  # the general supply (50 tokens in all)
LAIRS = 3  # pirate lair tokens under each fortress
EMPTY_VILLAGES_END = 5


class IllegalMove(Exception):
    """The action is not allowed now; the game is unchanged."""


class Phase(StrEnum):
    SETUP_SETTLEMENT = "setup_settlement"
    SETUP_ROAD = "setup_road"
    ROLL = "roll"
    DISCARD = "discard"
    ROBBER = "robber"
    MAIN = "main"
    ROAD_BUILDING = "road_building"
    GOLD = "gold"  # players owed a free choice of resources pick them (gold fields, beating the pirate fleet)
    HARBOR = "harbor"  # the player on turn places a harbour taken by ship (The Forgotten Tribe)
    GAME_OVER = "game_over"


def res_index(name: object) -> int:
    if not isinstance(name, str) or name not in RESOURCES:
        raise IllegalMove(f"unknown resource {name!r}")
    return RESOURCES.index(name)


def parse_cards(data: object) -> Hand:
    """{"wood": 2, …} -> [2, 0, 0, 0, 0]; counts must be non-negative integers."""
    if not isinstance(data, dict):
        raise IllegalMove("cards must be an object")
    out = [0] * N_RES
    for k, v in data.items():
        if not isinstance(v, int) or isinstance(v, bool) or v < 0 or v > BANK_SIZE:
            raise IllegalMove("bad card count")
        out[res_index(k)] += v
    return out


def cards_json(hand: Hand | tuple[int, ...]) -> dict[str, int]:
    return {RESOURCES[i]: n for i, n in enumerate(hand) if n}


def _has(hand: Hand, need: Hand | tuple[int, ...]) -> bool:
    return all(h >= n for h, n in zip(hand, need, strict=True))


def _int(value: object, hi: int, what: str) -> int:
    if not isinstance(value, int) or isinstance(value, bool) or not 0 <= value < hi:
        raise IllegalMove(f"no such {what}")
    return value


def wonder_cost(key: str) -> tuple[int, ...]:
    cost = WONDER_INFO[key]["cost"]
    return tuple(cost.get(r, 0) for r in RESOURCES)


@dataclass
class DevCard:
    kind: str
    bought: int  # the turn it was bought: it can be played from the next turn on (victory points always count)


@dataclass
class Player:
    hand: Hand = field(default_factory=lambda: [0] * N_RES)
    devs: list[DevCard] = field(default_factory=list)
    knights: int = 0  # knights played (face up)
    played: list[str] = field(default_factory=list)  # other development cards played, in order
    pieces: dict[str, int] = field(default_factory=lambda: dict(PIECES))

    @property
    def cards(self) -> int:
        return sum(self.hand)

    @property
    def victory_cards(self) -> int:
        return sum(1 for d in self.devs if d.kind == "victory")


@dataclass
class Offer:
    """A trade the player on turn proposes to everyone: they give `give` and receive `get`."""

    id: int
    seat: int
    give: Hand
    get: Hand
    answers: dict[int, bool] = field(default_factory=dict)  # seat -> accepted

    def public(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "seat": self.seat,
            "give": cards_json(self.give),
            "get": cards_json(self.get),
            "answers": {str(s): a for s, a in self.answers.items()},
        }


class Position:
    """What the board looks like, and the placement rules that follow from it (shared by `Game` and `View`)."""

    layout: Layout
    rules: Scenario | None  # None: the base game
    geo: Geometry
    n: int
    terrain: list[str]
    number: list[int]
    buildings: dict[int, tuple[int, int]]  # vertex -> (seat, SETTLEMENT | CITY)
    roads: dict[int, int]  # edge -> seat
    ships: dict[int, int]  # edge -> seat
    robber: int | None
    pirate: int | None
    harbor_of: tuple[str | None, ...]
    fortress: dict[int, list[int]]  # seat -> [vertex, lairs left] (The Pirate Islands, until taken)
    beachhead: list[int | None]
    origin: list[int | None]  # where each line of ships starts (The Pirate Islands)
    lines: list[list[int]]
    warships: set[int]
    new_ships: set[int]  # ships built this turn (they may not move)
    ship_moved: bool
    villages: list[list[int]]  # [vertex, number, cloth left] (Cloth for Catan)
    trade: list[set[int]]  # villages each seat trades with
    small: frozenset[int]  # regions that are small islands (no numbers on them)
    current: int
    dev_played: bool

    # ------------------------------------------------------------------ terrain
    @property
    def sea(self) -> bool:
        return self.rules is not None

    @property
    def key(self) -> str:
        return self.rules.key if self.rules else "base"

    def is_land(self, h: int) -> bool:
        return self.terrain[h] not in (SEA, FOG)

    def resource(self, h: int) -> int | None:
        return TERRAIN_RESOURCE.get(self.terrain[h])

    def land_vertex(self, v: int) -> bool:
        return any(self.is_land(h) for h in self.geo.vertex_hexes[v])

    def land_edge(self, e: int) -> bool:
        return any(self.is_land(h) for h in self.geo.edge_hexes[e])

    def sea_edge(self, e: int) -> bool:
        """Ships sail on sides with sea (or the frame) on at least one side."""
        hs = self.geo.edge_hexes[e]
        return len(hs) < 2 or any(self.terrain[h] == SEA for h in hs)

    def pirate_edge(self, e: int) -> bool:
        return self.pirate is not None and self.pirate in self.geo.edge_hexes[e]

    def occupied(self, e: int) -> bool:
        return e in self.roads or e in self.ships

    def regions_of(self, v: int) -> set[int]:
        rg = self.layout.region
        return {rg[h] for h in self.geo.vertex_hexes[v] if self.is_land(h) and rg and rg[h] >= 0}

    def other_end(self, e: int, v: int) -> int:
        a, b = self.geo.edges[e]
        return b if a == v else a

    # ------------------------------------------------------------------ towns
    def blocked(self, v: int, seat: int) -> bool:
        """A rival's town (or a pirate fortress) stands here: roads and ships can't pass."""
        b = self.buildings.get(v)
        return (b is not None and b[0] != seat) or any(f[0] == v for f in self.fortress.values())

    def taken(self, v: int) -> bool:
        return v in self.buildings or any(f[0] == v for f in self.fortress.values())

    def free_vertex(self, v: int) -> bool:
        """Empty, and no town on any neighbouring corner (the distance rule)."""
        return not self.taken(v) and all(not self.taken(n) for n in self.geo.vertex_neighbors[v])

    def may_settle(self, seat: int, v: int, setup: bool) -> bool:
        """The scenario's own limits on where towns may stand."""
        r = self.rules
        if r is None:
            return True
        if not self.land_vertex(v):
            return False
        lands = [h for h in self.geo.vertex_hexes[v] if self.is_land(h)]
        regions = self.regions_of(v)
        if r.numbered_only and not any(self.number[h] for h in lands):
            return False
        if r.no_small and regions & self.small:
            return False
        if r.key == "pirate_islands" and regions != {0} and (setup or v != self.beachhead[seat]):
            return False
        if setup:
            if r.start == "main" and regions != {0}:
                return False
            if r.key == "wonders" and any(v in self.layout.extra[k] for k in ("wall", "bridge", "x")):
                return False
        return True

    def _route_vertices(self, seat: int) -> set[int]:
        out: set[int] = set()
        for e, s in self.roads.items():
            if s == seat:
                out.update(self.geo.edges[e])
        for e, s in self.ships.items():
            if s == seat:
                out.update(self.geo.edges[e])
        return out

    def settlement_spots(self, seat: int, setup: bool = False) -> list[int]:
        if setup:
            return [v for v in range(self.geo.n_vertices) if self.free_vertex(v) and self.may_settle(seat, v, True)]
        return sorted(v for v in self._route_vertices(seat) if self.free_vertex(v) and self.may_settle(seat, v, False))

    def city_spots(self, seat: int) -> list[int]:
        return sorted(v for v, (s, k) in self.buildings.items() if s == seat and k == SETTLEMENT)

    # ------------------------------------------------------------------ roads and ships
    def road_spots(self, seat: int, from_vertex: int | None = None) -> list[int]:
        """Empty land sides touching the seat's own town, or its own road through a corner no rival town blocks."""
        ve = self.geo.vertex_edges
        if from_vertex is not None:
            return [e for e in ve[from_vertex] if not self.occupied(e) and self.land_edge(e)]
        out: set[int] = set()
        for v in range(self.geo.n_vertices):
            if self.blocked(v, seat):
                continue
            mine = v in self.buildings or any(self.roads.get(e) == seat for e in ve[v])
            if mine:
                out.update(e for e in ve[v] if not self.occupied(e) and self.land_edge(e))
        return sorted(out)

    def ship_spots(self, seat: int, from_vertex: int | None = None) -> list[int]:
        """Empty sea sides touching the seat's own town or ship (not past a rival town, never next to the pirate)."""
        if not self.sea:
            return []
        ve = self.geo.vertex_edges
        ok = lambda e: not self.occupied(e) and self.sea_edge(e) and not self.pirate_edge(e)  # noqa: E731
        if from_vertex is not None:
            return [e for e in ve[from_vertex] if ok(e)]
        if self.key == "pirate_islands":
            return self._line_spots(seat)
        out: set[int] = set()
        for v in range(self.geo.n_vertices):
            if self.blocked(v, seat):
                continue
            mine = v in self.buildings or any(self.ships.get(e) == seat for e in ve[v])
            if mine:
                out.update(e for e in ve[v] if ok(e))
        return sorted(out)

    # The Pirate Islands: one line of ships, the shortest way to the beachhead and then to the fortress.
    def line_end(self, seat: int) -> int | None:
        v = self.origin[seat]
        if v is None:
            return None
        for e in self.lines[seat]:
            v = self.other_end(e, v)
        return v

    def line_vertices(self, seat: int) -> list[int]:
        v = self.origin[seat]
        if v is None:
            return []
        out = [v]
        for e in self.lines[seat]:
            v = self.other_end(e, v)
            out.append(v)
        return out

    def line_target(self, seat: int) -> int | None:
        if seat not in self.fortress:
            return None
        bh = self.beachhead[seat]
        return self.fortress[seat][0] if bh is None or bh in self.line_vertices(seat) else bh

    def _sea_distance(self, seat: int, target: int) -> dict[int, int]:
        dist = {target: 0}
        q = deque([target])
        mine = set(self.lines[seat])
        while q:
            v = q.popleft()
            if v != target and self.blocked(v, seat):
                continue
            for e in self.geo.vertex_edges[v]:
                if not self.sea_edge(e) or (self.occupied(e) and e not in mine):
                    continue
                w = self.other_end(e, v)
                if w not in dist:
                    dist[w] = dist[v] + 1
                    q.append(w)
        return dist

    def _line_spots(self, seat: int) -> list[int]:
        end, target = self.line_end(seat), self.line_target(seat)
        if end is None or target is None or end == self.fortress.get(seat, [None])[0]:
            return []
        dist = self._sea_distance(seat, target)
        d = dist.get(end)
        out = []
        for e in self.geo.vertex_edges[end]:
            if self.occupied(e) or not self.sea_edge(e) or self.pirate_edge(e):
                continue
            w = self.other_end(e, end)
            if d is None or dist.get(w) == d - 1:
                out.append(e)
        return sorted(out)

    def ship_locked(self, seat: int, e: int) -> bool:
        """Cloth for Catan: a ship on a route from the seat's town to a village it trades with may not move."""
        if self.key != "cloth" or not self.trade[seat]:
            return False
        targets = {self.villages[i][0] for i in self.trade[seat]}
        towns = {v for v, (s, _) in self.buildings.items() if s == seat}
        rest = {x for x, s in self.ships.items() if s == seat and x != e}

        def reach(starts: set[int]) -> set[int]:
            seen = set(starts)
            q = deque(starts)
            while q:
                v = q.popleft()
                for x in self.geo.vertex_edges[v]:
                    if x in rest:
                        w = self.other_end(x, v)
                        if w not in seen:
                            seen.add(w)
                            q.append(w)
            return seen

        a, b = self.geo.edges[e]
        r1, r2 = reach(towns), reach(targets)
        return (a in r1 and b in r2) or (b in r1 and a in r2)

    def movable_ships(self, seat: int) -> list[int]:
        """Ships that may sail elsewhere: not built this turn, one end open (no own ship or town), not next to the
        pirate, not part of a closed route."""
        if not self.sea or self.key == "pirate_islands" or self.ship_moved:
            return []
        out = []
        for e, s in self.ships.items():
            if s != seat or e in self.new_ships or self.pirate_edge(e):
                continue
            if not any(self._open_end(seat, e, v) for v in self.geo.edges[e]):
                continue
            if self.ship_locked(seat, e):
                continue
            out.append(e)
        return sorted(out)

    def _open_end(self, seat: int, e: int, v: int) -> bool:
        b = self.buildings.get(v)
        if b is not None and b[0] == seat:
            return False
        return not any(self.ships.get(x) == seat for x in self.geo.vertex_edges[v] if x != e)

    def ship_targets(self, seat: int, e: int) -> list[int]:
        """Where ship e may go (the usual rules, with the ship lifted off the board)."""
        owner = self.ships.pop(e)
        try:
            return [x for x in self.ship_spots(seat) if x != e]
        finally:
            self.ships[e] = owner

    # ------------------------------------------------------------------ scoring helpers
    def hex_seats(self, h: int) -> set[int]:
        return {self.buildings[v][0] for v in self.geo.hex_vertices[h] if v in self.buildings}

    def ship_seats(self, h: int) -> set[int]:
        return {self.ships[e] for e in self.geo.hex_edges[h] if e in self.ships}

    def rates(self, seat: int) -> list[int]:
        """Bank trade rate per resource: 4, 3 with a 3:1 harbour, 2 with that resource's harbour."""
        rates = [4] * N_RES
        for v, (s, _) in self.buildings.items():
            if s != seat:
                continue
            kind = self.harbor_of[v]
            if kind == "any":
                rates = [min(r, 3) for r in rates]
            elif kind is not None:
                rates[RESOURCES.index(kind)] = 2
        return rates

    def road_length(self, seat: int) -> int:
        """The longest single trail of the seat's roads and ships; a rival town on a corner cuts it, and a road meets
        a ship only at the seat's own town."""
        kind = {e: "r" for e, s in self.roads.items() if s == seat}
        kind.update({e: "s" for e, s in self.ships.items() if s == seat})
        if not kind:
            return 0
        edges = self.geo.edges
        by_vertex: dict[int, list[int]] = {}
        for e in kind:
            for v in edges[e]:
                by_vertex.setdefault(v, []).append(e)

        def own(v: int) -> bool:
            b = self.buildings.get(v)
            return b is not None and b[0] == seat

        best = 0
        used: set[int] = set()
        total = len(kind)

        class Done(Exception):
            pass

        def walk(v: int, length: int, came: str) -> None:
            nonlocal best
            if length > best:
                best = length
                if best == total:
                    raise Done
            if length and self.blocked(v, seat):
                return
            for e in by_vertex.get(v, ()):
                if e in used or (length and kind[e] != came and not own(v)):
                    continue
                used.add(e)
                a, b = edges[e]
                walk(b if a == v else a, length + 1, kind[e])
                used.discard(e)

        # A longest trail can always start where the network branches, ends, is cut or changes from road to ship
        # without a town; a plain loop needs one start of its own.
        def plain(v: int) -> bool:
            es = by_vertex[v]
            return len(es) == 2 and not self.blocked(v, seat) and (kind[es[0]] == kind[es[1]] or own(v))

        starts = [v for v in by_vertex if not plain(v)]
        seen: set[int] = set(starts)
        for v in by_vertex:
            if v in seen:
                continue
            starts.append(v)  # a loop of plain corners: walk it from here, and skip the rest of it
            stack = [v]
            while stack:
                x = stack.pop()
                if x in seen:
                    continue
                seen.add(x)
                stack += [self.other_end(e, x) for e in by_vertex[x]]
        try:
            for v in starts:
                walk(v, 0, "")
        except Done:
            pass
        return best

    def production(self, seat: int) -> list[int]:
        """Pips per resource the seat's towns collect (cities count double); the robber's hex is left out."""
        out = [0] * N_RES
        for v, (s, k) in self.buildings.items():
            if s != seat:
                continue
            for h in self.geo.vertex_hexes[v]:
                r = self.resource(h)
                if r is not None and h != self.robber:
                    out[r] += k * (6 - abs(7 - self.number[h]))
        return out

    def robber_hexes(self, seat: int) -> list[int]:
        """Where the robber (land) or the pirate (sea) may go now."""
        r = self.rules
        out: list[int] = []
        if self.key == "pirate_islands":
            return out  # no robber, and the pirate fleet keeps its own course
        for h in range(self.geo.n_hexes):
            t = self.terrain[h]
            if t == SEA:
                if r is None or not r.pirate or h == self.pirate:
                    continue
                if r.key == "cloth" and not self.trade[seat]:
                    continue
                out.append(h)
            elif t != FOG:
                if (r is not None and not r.robber) or h == self.robber:
                    continue
                if r is not None and r.numbered_only and not self.number[h]:
                    continue
                if r is not None and r.no_small and self.layout.region[h] in self.small:
                    continue
                out.append(h)
        return out

    def _victims_at(self, seat: int, h: int, has_cards: list[bool], has_cloth: list[bool]) -> list[int]:
        seats = self.ship_seats(h) if self.terrain[h] == SEA else self.hex_seats(h)
        return sorted(s for s in seats if s != seat and (has_cards[s] or has_cloth[s]))

    # ------------------------------------------------------------------ wonders
    def wonder_ready(self, seat: int, key: str, points: int) -> bool:
        mine = [(v, k) for v, (s, k) in self.buildings.items() if s == seat]
        extra = self.layout.extra
        if key == "bridge":
            return any(v in extra["bridge"] for v, _ in mine)
        if key == "wall":
            return any(v in extra["wall"] for v, _ in mine)
        if key == "theater":
            return sum(1 for _, k in mine if k == CITY) >= 2
        if key == "castle":
            return any(k == CITY for _, k in mine) and points >= 6
        if key == "monument":
            return any(k == CITY and self.harbor_of[v] for v, k in mine) and self.road_length(seat) >= 5
        return False


@dataclass
class Result:
    winner: int
    points: list[int]  # final victory points per seat (victory cards included)
    detail: list[dict[str, int]]


class Game(Position):
    def __init__(
        self,
        n_players: int,
        layout: str = "beginner",
        seed: int | None = None,
        scenario: str | None = None,
        variable: bool = False,
    ) -> None:
        if not 3 <= n_players <= 4:
            raise ValueError("3 or 4 players")
        self.n = n_players
        self.rng = random.Random(seed)
        self.rules = SCENARIOS[scenario] if scenario else None
        self.layout = build(scenario, n_players, variable, self.rng) if scenario else layout_for(layout, self.rng)
        lay = self.layout
        self.geo = lay.geo
        self.terrain = list(lay.terrain)
        self.number = list(lay.number)
        self.harbors = dict(lay.harbors)
        self.harbor_of = lay.vertex_harbor()
        self.buildings = {}
        self.roads = {}
        self.ships = {}
        self.robber = lay.robber_start
        self.pirate = lay.pirate
        self.bank = [BANK_SIZE] * N_RES
        self.deck = [k for k, c in DEV_COUNTS.items() for _ in range(c)]
        if self.key == "pirate_islands":
            # three players play without victory point cards; four treat them as knights
            self.deck = [k for k in self.deck if k != "victory"] + (["knight"] * 5 if n_players == 4 else [])
        self.dev_total = len(self.deck)
        self.rng.shuffle(self.deck)
        self.players = [Player() for _ in range(n_players)]
        if self.sea:
            for p in self.players:
                p.pieces["ship"] = SHIPS
        self.current = 0
        self.turn = 0  # counts turns after the set-up (development cards bought on turn t are playable from t + 1)
        starts = self.rules.starts if self.rules else 2
        self.setup_order = list(range(n_players)) + list(reversed(range(n_players)))
        if starts == 3:
            self.setup_order += list(range(n_players))
        self.setup_step = 0
        self.setup_vertex: int | None = None
        self.dice: tuple[int, int] | None = None
        self.rolled = False
        self.dev_played = False
        self.discards: dict[int, int] = {}  # seat -> cards still to discard
        self.gold: dict[int, int] = {}  # seat -> resources of their choice still to take
        self.gold_then: str = Phase.MAIN.value
        self.free_roads = 0
        self.longest: int | None = None
        self.army: int | None = None
        self.lengths = [0] * n_players
        self.offer: Offer | None = None
        self._offer_ids = 0
        self.result: Result | None = None
        self.moves = 0
        # Seafarers
        self.new_ships = set()
        self.ship_moved = False
        self.home: list[set[int]] = [set() for _ in range(n_players)]
        self.claimed: list[set[int]] = [set() for _ in range(n_players)]
        regions = lay.region
        self.small = frozenset(
            g
            for g in set(regions)
            if g >= 0 and not any(self.number[h] for h in range(len(regions)) if regions[h] == g)
        )
        fog_t, fog_n = list(lay.fog[0]), list(lay.fog[1])
        self.rng.shuffle(fog_t)
        self.rng.shuffle(fog_n)
        self.fog_stack, self.fog_numbers = fog_t, fog_n
        self.tokens: dict[int, list[str]] = {int(e): list(t) for e, t in lay.extra.get("tokens", {}).items()}
        self.vp_tokens = [0] * n_players
        self.held: list[list[str]] = [[] for _ in range(n_players)]  # harbours taken, waiting for a place
        self.harbor_then = Phase.MAIN.value
        self.villages = [[v, num, CLOTH_PER_VILLAGE] for v, num in lay.extra.get("villages", [])]
        self.cloth_supply = CLOTH_SUPPLY if self.villages else 0
        self.cloth = [0] * n_players
        self.trade: list[set[int]] = [set() for _ in range(n_players)]
        self.fortress = {}
        self.beachhead = [None] * n_players
        self.origin = [None] * n_players
        self.lines = [[] for _ in range(n_players)]
        self.warships = set()
        self.captured = [False] * n_players
        self.path: list[int] = list(lay.extra.get("path", []))
        self.wonders: dict[str, int] = {}  # wonder -> the seat that claimed it
        self.wonder_of: list[str | None] = [None] * n_players
        self.wonder_level = [0] * n_players
        if lay.start is not None:
            self._beginner_start()
        else:
            if self.key == "pirate_islands":
                self._pirate_islands_start()
            self.phase = Phase.SETUP_SETTLEMENT

    # ------------------------------------------------------------------ set-up
    def _beginner_start(self) -> None:
        start = self.layout.start
        assert start is not None
        for seat in range(self.n):
            for town, road in start[seat]:
                self.buildings[town] = (seat, SETTLEMENT)
                self.players[seat].pieces["settlement"] -= 1
                self.roads[road] = seat
                self.players[seat].pieces["road"] -= 1
            self._starting_income(seat, start[seat][1][0])
        self._update_longest()
        self.phase = Phase.ROLL
        self.turn = 1

    def _pirate_islands_start(self) -> None:
        x = self.layout.extra
        for seat in range(self.n):
            v, e = x["start"][seat]
            self.buildings[v] = (seat, SETTLEMENT)
            self.players[seat].pieces["settlement"] -= 1
            self.ships[e] = seat
            self.players[seat].pieces["ship"] -= 1
            self.origin[seat] = v
            self.lines[seat] = [e]
            self.fortress[seat] = [x["fortress"][seat], LAIRS]
            self.beachhead[seat] = x["beachhead"][seat]
            self.home[seat] |= self.regions_of(v)

    def _starting_income(self, seat: int, v: int) -> list[int]:
        got = [0] * N_RES
        for h in self.geo.vertex_hexes[v]:
            r = self.resource(h)
            if r is not None and self.bank[r]:
                self.bank[r] -= 1
                self.players[seat].hand[r] += 1
                got[r] += 1
            elif self.terrain[h] == GOLD:
                self.gold[seat] = self.gold.get(seat, 0) + 1
        return got

    def _income_round(self) -> bool:
        """Does a settlement placed now pay its terrain? (The last round of the set-up.)"""
        return self.setup_step >= len(self.setup_order) - self.n

    @property
    def over(self) -> bool:
        return self.phase == Phase.GAME_OVER

    # ------------------------------------------------------------------ scoring
    def public_points(self, seat: int) -> int:
        pts = sum(k for s, k in self.buildings.values() if s == seat)
        pts += 2 * (self.longest == seat) + 2 * (self.army == seat)
        if self.rules:
            pts += self.rules.bonus * len(self.claimed[seat]) + self.vp_tokens[seat] + self.cloth[seat] // 2
        return pts

    def points(self, seat: int) -> int:
        return self.public_points(seat) + self.players[seat].victory_cards

    def _update_longest(self) -> None:
        if self.rules is not None and not self.rules.longest:
            return
        self.lengths = [self.road_length(s) for s in range(self.n)]
        best = max(self.lengths)
        tops = [s for s in range(self.n) if self.lengths[s] == best]
        if best < LONGEST_MIN:
            self.longest = None
        elif self.longest in tops:
            pass
        elif len(tops) == 1:
            self.longest = tops[0]
        else:
            self.longest = None  # the holder was cut back and several now tie: the card is set aside

    def has_won(self, seat: int) -> bool:
        pts = self.points(seat)
        r = self.rules
        if r is None:
            return pts >= WIN_POINTS
        if r.key == "pirate_islands":
            return self.captured[seat] and pts >= r.win
        if r.key == "wonders":
            mine = self.wonder_level[seat]
            top = max((self.wonder_level[s] for s in range(self.n) if s != seat), default=0)
            return mine >= WONDER_LEVELS or (pts >= r.win and mine > top)
        return pts >= r.win

    def _check_win(self, events: list[Event]) -> None:
        seat = self.current
        live = self.phase not in (Phase.GAME_OVER, Phase.SETUP_SETTLEMENT, Phase.SETUP_ROAD)
        if live and self.has_won(seat):
            self._finish(seat, events)

    def _finish(self, seat: int, events: list[Event]) -> None:
        self.phase = Phase.GAME_OVER
        self.offer = None
        self.gold = {}
        self.discards = {}
        pts = [self.points(s) for s in range(self.n)]
        detail = []
        for s in range(self.n):
            d = {
                "settlements": sum(1 for o, k in self.buildings.values() if o == s and k == SETTLEMENT),
                "cities": sum(1 for o, k in self.buildings.values() if o == s and k == CITY),
                "longest": 2 if self.longest == s else 0,
                "army": 2 if self.army == s else 0,
                "victory": self.players[s].victory_cards,
            }
            if self.rules:
                d["islands"] = self.rules.bonus * len(self.claimed[s])
                d["tokens"] = self.vp_tokens[s]
                d["cloth"] = self.cloth[s] // 2
                d["wonder"] = self.wonder_level[s]
                d["fortress"] = int(self.captured[s])
            detail.append(d)
        self.result = Result(seat, pts, detail)
        events.append({"kind": "game_over", "seat": seat, "points": pts})

    # ------------------------------------------------------------------ what may be done
    def waiting_on(self) -> list[int]:
        """Seats the game waits for right now (several while discarding or picking gold)."""
        if self.phase == Phase.GAME_OVER:
            return []
        if self.phase == Phase.DISCARD:
            return sorted(self.discards)
        if self.phase == Phase.GOLD:
            return sorted(self.gold)
        return [self.current]

    def gold_due(self, seat: int) -> int:
        return min(self.gold.get(seat, 0), sum(self.bank))

    def can_play_dev(self, seat: int, kind: str) -> bool:
        if kind == "victory":
            return False  # never played: it counts when it wins
        if seat != self.current or self.dev_played or self.phase not in (Phase.ROLL, Phase.MAIN):
            return False
        p = self.players[seat]
        if kind == "road_building" and not self._room_for_route(seat):
            return False
        if kind == "knight" and self.key == "pirate_islands" and not self._convertible(seat):
            return False
        return any(d.kind == kind and d.bought < self.turn for d in p.devs)

    def _room_for_route(self, seat: int) -> bool:
        p = self.players[seat]
        return bool(p.pieces["road"] and self.road_spots(seat)) or bool(p.pieces.get("ship") and self.ship_spots(seat))

    def _convertible(self, seat: int) -> int | None:
        """The Pirate Islands: the line's normal ship nearest its start (a knight turns it into a warship)."""
        return next((e for e in self.lines[seat] if e not in self.warships), None)

    def robber_targets(self, seat: int) -> dict[int, list[int]]:
        """Hex -> the rivals there with something to steal (the robber on land, the pirate at sea)."""
        cards = [p.cards > 0 for p in self.players]
        cloth = [c > 0 for c in self.cloth] if self.key == "cloth" else [False] * self.n
        return {h: self._victims_at(seat, h, cards, cloth) for h in self.robber_hexes(seat)}

    def steal_targets(self, seat: int) -> list[int]:
        """The Pirate Islands: after a seven, the roller takes a card from anyone."""
        return [s for s in range(self.n) if s != seat and self.players[s].cards > 0]

    # ------------------------------------------------------------------ the one way in
    def step(self, seat: int, action: object) -> list[Event]:
        if not isinstance(action, dict):
            raise IllegalMove("bad action")
        kind = action.get("type")
        if self.phase == Phase.GAME_OVER:
            raise IllegalMove("The game is over")
        if not 0 <= seat < self.n:
            raise IllegalMove("No such seat")
        events: list[Event] = []
        if kind == "discard":
            self._discard(seat, action, events)
        elif kind == "respond":
            self._respond(seat, action, events)
        elif kind == "gold":
            self._gold(seat, action, events)
            self._check_win(events)
        else:
            if seat != self.current:
                raise IllegalMove("It's not your turn")
            handler = {
                "roll": self._roll,
                "end": self._end,
                "settlement": self._settlement,
                "city": self._city,
                "road": self._road,
                "ship": self._ship,
                "move_ship": self._move_ship,
                "buy": self._buy,
                "knight": self._knight,
                "road_building": self._road_building,
                "plenty": self._plenty,
                "monopoly": self._monopoly,
                "robber": self._robber,
                "steal": self._steal,
                "bank": self._bank,
                "offer": self._offer,
                "trade": self._trade,
                "cancel_offer": self._cancel_offer,
                "harbor": self._harbor,
                "claim_wonder": self._claim_wonder,
                "build_wonder": self._build_wonder,
            }.get(kind)  # type: ignore[arg-type]
            if handler is None:
                raise IllegalMove(f"unknown action {kind!r}")
            handler(seat, action, events)
            self._check_win(events)
        self.moves += 1
        return events

    def _need(self, *phases: Phase) -> None:
        if self.phase not in phases:
            raise IllegalMove(
                {
                    Phase.ROLL: "Roll the dice first",
                    Phase.DISCARD: "Waiting for players to discard",
                    Phase.ROBBER: "Move the robber first",
                    Phase.ROAD_BUILDING: "Place your free roads first",
                    Phase.SETUP_SETTLEMENT: "Place a settlement first",
                    Phase.SETUP_ROAD: "Place a road next to your new settlement",
                    Phase.GOLD: "Waiting for players to choose their gold",
                    Phase.HARBOR: "Place your harbour first",
                }.get(self.phase, "Not now")
            )

    def _pay(self, seat: int, cost: tuple[int, ...] | Hand) -> None:
        hand = self.players[seat].hand
        for i in range(N_RES):
            hand[i] -= cost[i]
            self.bank[i] += cost[i]

    def _afford(self, seat: int, what: str | tuple[int, ...]) -> None:
        if not _has(self.players[seat].hand, COSTS[what] if isinstance(what, str) else what):
            raise IllegalMove("Not enough resources")

    def _take(self, seat: int, r: int, n: int = 1) -> int:
        n = min(n, self.bank[r])
        self.bank[r] -= n
        self.players[seat].hand[r] += n
        return n

    def _random_card(self, seat: int) -> int:
        hand = self.players[seat].hand
        pick = self.rng.randrange(sum(hand))
        r = 0
        while pick >= hand[r]:
            pick -= hand[r]
            r += 1
        return r

    # ------------------------------------------------------------------ gold (a free choice of resources)
    def _then(self, then: str, events: list[Event]) -> None:
        if then == "seven":
            self._seven(events)
        else:
            self.phase = Phase(then)

    def _settle_gold(self, then: str, events: list[Event]) -> None:
        """Ask everyone owed gold to choose (or carry on when nobody is)."""
        self.gold = {s: n for s, n in self.gold.items() if self.gold_due(s) > 0}
        if not self.gold:
            self._then(then, events)
            return
        self.gold_then = then
        self.phase = Phase.GOLD
        events.append({"kind": "must_gold", "seats": {str(s): self.gold_due(s) for s in sorted(self.gold)}})

    def _gold(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.GOLD)
        if seat not in self.gold:
            raise IllegalMove("You have no gold to take")
        due = self.gold_due(seat)
        cards = parse_cards(action.get("cards"))
        if sum(cards) != due:
            raise IllegalMove(f"Choose exactly {due} cards")
        if not _has(self.bank, cards):
            raise IllegalMove("The bank doesn't have those")
        for i in range(N_RES):
            self._take(seat, i, cards[i])
        del self.gold[seat]
        events.append({"kind": "gold", "seat": seat, "cards": cards_json(cards)})
        self._settle_gold(self.gold_then, events)

    # ------------------------------------------------------------------ dice
    def _roll(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.ROLL)
        a, b = self.rng.randint(1, 6), self.rng.randint(1, 6)
        self.dice = (a, b)
        self.rolled = True
        total = a + b
        events.append({"kind": "roll", "seat": seat, "dice": [a, b], "total": total})
        if self.key == "pirate_islands" and self.pirate is not None:
            self._fleet(min(a, b), events)
        if total == 7:
            self._settle_gold("seven", events)
            return
        self._produce(total, events)
        self._settle_gold(Phase.MAIN.value, events)

    def _seven(self, events: list[Event]) -> None:
        self.discards = {s: p.cards // 2 for s, p in enumerate(self.players) if p.cards > HAND_LIMIT}
        if self.discards:
            self.phase = Phase.DISCARD
            events.append({"kind": "must_discard", "seats": {str(s): n for s, n in self.discards.items()}})
        else:
            self._after_discards()

    def _after_discards(self) -> None:
        if self.key == "pirate_islands" and not self.steal_targets(self.current):
            self.phase = Phase.MAIN
        else:
            self.phase = Phase.ROBBER

    def _produce(self, total: int, events: list[Event]) -> None:
        want = [[0] * N_RES for _ in range(self.n)]
        flows: list[list[int]] = []  # [hex, seat, resource, count]
        gold_flows: list[list[int]] = []  # [hex, seat, count]
        blocked = None
        for h in range(self.geo.n_hexes):
            if self.number[h] != total or not self.is_land(h):
                continue
            if h == self.robber:
                blocked = h
                continue
            r = self.resource(h)
            for v in self.geo.hex_vertices[h]:
                b = self.buildings.get(v)
                if b is None:
                    continue
                if r is not None:
                    want[b[0]][r] += b[1]
                    flows.append([h, b[0], r, b[1]])
                elif self.terrain[h] == GOLD:
                    self.gold[b[0]] = self.gold.get(b[0], 0) + b[1]
                    gold_flows.append([h, b[0], b[1]])
        short = []
        for r in range(N_RES):
            need = sum(w[r] for w in want)
            if need <= self.bank[r]:
                continue
            takers = [s for s in range(self.n) if want[s][r]]
            short.append(RESOURCES[r])
            if len(takers) == 1:
                want[takers[0]][r] = self.bank[r]  # only one player: they get what is left
            else:
                for s in takers:
                    want[s][r] = 0  # several players: nobody gets any
        for s in range(self.n):
            for r in range(N_RES):
                self.players[s].hand[r] += want[s][r]
                self.bank[r] -= want[s][r]
        flows = [f for f in flows if want[f[1]][f[2]] > 0]
        ev: Event = {
            "kind": "produce",
            "total": total,
            "gains": {str(s): cards_json(want[s]) for s in range(self.n) if any(want[s])},
            "flows": flows,
            "blocked": blocked,
            "short": short,
        }
        if gold_flows:
            ev["gold"] = gold_flows
        cloth = self._weave(total)
        if cloth:
            ev["cloth"] = cloth
        events.append(ev)

    def _weave(self, total: int) -> dict[str, int]:
        """Cloth for Catan: every village whose number rolled gives a cloth to each player trading with it."""
        got: dict[str, int] = {}
        for i, village in enumerate(self.villages):
            if village[1] != total or village[2] == 0:
                continue
            for s in range(self.n):
                if i not in self.trade[s]:
                    continue
                if village[2]:
                    village[2] -= 1
                elif self.cloth_supply:
                    self.cloth_supply -= 1
                else:
                    continue
                self.cloth[s] += 1
                got[str(s)] = got.get(str(s), 0) + 1
        return got

    def _discard(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.DISCARD)
        need = self.discards.get(seat)
        if need is None:
            raise IllegalMove("You don't need to discard")
        cards = parse_cards(action.get("cards"))
        if sum(cards) != need:
            raise IllegalMove(f"Discard exactly {need} cards")
        if not _has(self.players[seat].hand, cards):
            raise IllegalMove("You don't have those cards")
        self._pay(seat, cards)
        del self.discards[seat]
        events.append({"kind": "discard", "seat": seat, "cards": cards_json(cards)})
        if not self.discards:
            self._after_discards()

    def _robber(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.ROBBER)
        if self.key == "pirate_islands":
            raise IllegalMove("Steal a card from a player instead")
        h = _int(action.get("hex"), self.geo.n_hexes, "hex")
        targets = self.robber_targets(seat)
        if h not in targets:
            if self.terrain[h] == SEA:
                raise IllegalMove("The pirate can't sail there now")
            raise IllegalMove(
                "The robber must move to another hex" if h == self.robber else "The robber can't go there"
            )
        victims = targets[h]
        victim = action.get("victim")
        if victims:
            if victim not in victims or isinstance(victim, bool):
                raise IllegalMove("Choose whom to steal from")
        elif victim is not None:
            raise IllegalMove("Nobody to steal from there")
        take_cloth = bool(action.get("cloth")) and self.key == "cloth"
        if victims:
            assert isinstance(victim, int)
            if take_cloth and not self.cloth[victim]:
                raise IllegalMove("They have no cloth")
            if not take_cloth and not self.players[victim].cards:
                raise IllegalMove("They have no cards")
        pirate = self.terrain[h] == SEA
        if pirate:
            old = self.pirate
            self.pirate = h
            events.append({"kind": "pirate", "seat": seat, "hex": h, "from": old})
        else:
            old = self.robber
            self.robber = h
            events.append({"kind": "robber", "seat": seat, "hex": h, "from": old})
        if victims:
            assert isinstance(victim, int)
            if take_cloth:
                self.cloth[victim] -= 1
                self.cloth[seat] += 1
                events.append({"kind": "steal", "seat": seat, "victim": victim, "resource": None, "cloth": True})
            else:
                r = self._random_card(victim)
                self.players[victim].hand[r] -= 1
                self.players[seat].hand[r] += 1
                events.append({"kind": "steal", "seat": seat, "victim": victim, "resource": RESOURCES[r]})
        self.phase = Phase.MAIN if self.rolled else Phase.ROLL

    def _steal(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.ROBBER)
        if self.key != "pirate_islands":
            raise IllegalMove("Move the robber first")
        victim = action.get("victim")
        if victim not in self.steal_targets(seat) or isinstance(victim, bool):
            raise IllegalMove("Choose whom to steal from")
        assert isinstance(victim, int)
        r = self._random_card(victim)
        self.players[victim].hand[r] -= 1
        self.players[seat].hand[r] += 1
        events.append({"kind": "steal", "seat": seat, "victim": victim, "resource": RESOURCES[r]})
        self.phase = Phase.MAIN

    # ------------------------------------------------------------------ the pirate fleet (The Pirate Islands)
    def _fleet(self, steps: int, events: list[Event]) -> None:
        assert self.pirate is not None
        i = self.path.index(self.pirate)
        course = [self.path[(i + k) % len(self.path)] for k in range(1, steps + 1)]
        old = self.pirate
        self.pirate = course[-1]
        attacks = []
        for s in range(self.n):
            if not any(self.buildings.get(v, (-1, 0))[0] == s for v in self.geo.hex_vertices[self.pirate]):
                continue
            mine = sum(1 for e in self.warships if self.ships.get(e) == s)
            if steps > mine:
                lost = [0] * N_RES
                cities = sum(1 for o, k in self.buildings.values() if o == s and k == CITY)
                for _ in range(1 + cities):
                    if not self.players[s].cards:
                        break
                    r = self._random_card(s)
                    self.players[s].hand[r] -= 1
                    self.bank[r] += 1
                    lost[r] += 1
                attacks.append({"seat": s, "result": "lost", "warships": mine, "cards": cards_json(lost)})
            elif mine > steps:
                self.gold[s] = self.gold.get(s, 0) + 1
                attacks.append({"seat": s, "result": "won", "warships": mine})
            else:
                attacks.append({"seat": s, "result": "tie", "warships": mine})
        events.append({"kind": "fleet", "from": old, "hex": self.pirate, "course": course, "strength": steps,
                       "attacks": attacks})  # fmt: skip

    def _storm(self, seat: int, events: list[Event]) -> None:
        """End of the action phase with the line at the fortress: attack it."""
        f = self.fortress.get(seat)
        if f is None or self.line_end(seat) != f[0]:
            return
        die = self.rng.randint(1, 6)
        mine = sum(1 for e in self.lines[seat] if e in self.warships)
        ev: Event = {"kind": "fortress", "seat": seat, "die": die, "warships": mine, "vertex": f[0]}
        if mine > die:
            f[1] -= 1
            ev["result"] = "won"
            ev["lairs"] = f[1]
            if f[1] == 0:
                self.buildings[f[0]] = (seat, SETTLEMENT)
                del self.fortress[seat]
                self.captured[seat] = True
                ev["captured"] = True
                if not self.fortress:
                    events.append(ev)
                    events.append({"kind": "pirate", "seat": seat, "hex": None, "from": self.pirate})
                    self.pirate = None
                    return
        else:
            lose = 2 if mine < die else 1
            removed = []
            for _ in range(lose):
                if not self.lines[seat]:
                    break
                e = self.lines[seat].pop()
                del self.ships[e]
                self.warships.discard(e)
                self.players[seat].pieces["ship"] += 1
                removed.append(e)
            ev["result"] = "lost"
            ev["removed"] = removed
            ev["lairs"] = f[1]
            self._update_longest()
        events.append(ev)

    # ------------------------------------------------------------------ building
    def _settlement(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        v = _int(action.get("vertex"), self.geo.n_vertices, "corner")
        p = self.players[seat]
        if self.phase == Phase.SETUP_SETTLEMENT:
            if not self.free_vertex(v):
                raise IllegalMove("Too close to another settlement")
            if not self.may_settle(seat, v, True):
                raise IllegalMove("You can't start there")
            self.buildings[v] = (seat, SETTLEMENT)
            p.pieces["settlement"] -= 1
            self.setup_vertex = v
            self.home[seat] |= self.regions_of(v)
            ev: Event = {"kind": "build", "seat": seat, "piece": "settlement", "vertex": v}
            if self._income_round():
                ev["income"] = cards_json(self._starting_income(seat, v))
            events.append(ev)
            self._update_longest()
            self._settle_gold(Phase.SETUP_ROAD.value, events)
            return
        self._need(Phase.MAIN)
        if p.pieces["settlement"] == 0:
            raise IllegalMove("You have no settlements left (build a city to get one back)")
        if v not in self.settlement_spots(seat):
            raise IllegalMove("You can't build a settlement there")
        self._afford(seat, "settlement")
        self._pay(seat, COSTS["settlement"])
        self.buildings[v] = (seat, SETTLEMENT)
        p.pieces["settlement"] -= 1
        events.append({"kind": "build", "seat": seat, "piece": "settlement", "vertex": v})
        self._island_bonus(seat, v, events)
        self._after_route_change(events)
        self._link_villages(seat, events)
        self._offer_harbor(seat, events)

    def _island_bonus(self, seat: int, v: int, events: list[Event]) -> None:
        r = self.rules
        if r is None or not r.bonus:
            return
        for g in sorted(self.regions_of(v)):
            if g in self.claimed[seat]:
                continue
            if (r.bonus_mode == "small" and g != 0) or (r.bonus_mode == "foreign" and g not in self.home[seat]):
                self.claimed[seat].add(g)
                events.append({"kind": "bonus", "seat": seat, "vertex": v, "region": g, "points": r.bonus})

    def _city(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.MAIN)
        v = _int(action.get("vertex"), self.geo.n_vertices, "corner")
        p = self.players[seat]
        if v not in self.city_spots(seat):
            raise IllegalMove("Cities replace one of your settlements")
        if p.pieces["city"] == 0:
            raise IllegalMove("You have no cities left")
        self._afford(seat, "city")
        self._pay(seat, COSTS["city"])
        self.buildings[v] = (seat, CITY)
        p.pieces["city"] -= 1
        p.pieces["settlement"] += 1
        events.append({"kind": "build", "seat": seat, "piece": "city", "vertex": v})

    def _setup_route(self, seat: int, e: int, piece: str, events: list[Event]) -> None:
        """The road (or ship) after a starting settlement; then the next player (or the first roll)."""
        p = self.players[seat]
        (self.roads if piece == "road" else self.ships)[e] = seat
        p.pieces[piece] -= 1
        events.append({"kind": "build", "seat": seat, "piece": piece, "edge": e})
        self._update_longest()
        self.setup_step += 1
        self.setup_vertex = None
        if self.setup_step == len(self.setup_order):
            self.current = 0
            self.turn = 1
            then = Phase.ROLL.value
            events.append({"kind": "turn", "seat": 0, "turn": 1})
        else:
            self.current = self.setup_order[self.setup_step]
            then = Phase.SETUP_SETTLEMENT.value
        self._discover(seat, e, events)
        self._settle_gold(then, events)

    def _road(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        e = _int(action.get("edge"), self.geo.n_edges, "side")
        p = self.players[seat]
        if self.phase == Phase.SETUP_ROAD:
            assert self.setup_vertex is not None
            if e not in self.road_spots(seat, self.setup_vertex):
                raise IllegalMove("The road must touch your new settlement")
            self._setup_route(seat, e, "road", events)
            return
        self._need(Phase.MAIN, Phase.ROAD_BUILDING)
        if p.pieces["road"] == 0:
            raise IllegalMove("You have no roads left")
        if e not in self.road_spots(seat):
            raise IllegalMove("Roads must connect to your roads or towns")
        self._place_route(seat, e, "road", events)

    def _ship(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        if not self.sea:
            raise IllegalMove("There are no ships in this game")
        e = _int(action.get("edge"), self.geo.n_edges, "side")
        p = self.players[seat]
        if self.phase == Phase.SETUP_ROAD:
            assert self.setup_vertex is not None
            if self.key == "pirate_islands":
                raise IllegalMove("Start with a road: your line of ships is already at sea")
            if e not in self.ship_spots(seat, self.setup_vertex):
                raise IllegalMove("The ship must touch your new settlement, on the sea")
            self._setup_route(seat, e, "ship", events)
            return
        self._need(Phase.MAIN, Phase.ROAD_BUILDING)
        if p.pieces["ship"] == 0:
            raise IllegalMove("You have no ships left")
        if e not in self.ship_spots(seat):
            if self.key == "pirate_islands":
                raise IllegalMove("Your line of ships must take the shortest way on")
            raise IllegalMove("Ships must connect to your ships or towns, away from the pirate")
        self._place_route(seat, e, "ship", events)

    def _place_route(self, seat: int, e: int, piece: str, events: list[Event]) -> None:
        p = self.players[seat]
        free = self.phase == Phase.ROAD_BUILDING
        if not free:
            self._afford(seat, piece)
            self._pay(seat, COSTS[piece])
        if piece == "road":
            self.roads[e] = seat
        else:
            self.ships[e] = seat
            self.new_ships.add(e)
            if self.key == "pirate_islands":
                self.lines[seat].append(e)
        p.pieces[piece] -= 1
        events.append({"kind": "build", "seat": seat, "piece": piece, "edge": e, "free": free})
        then = self.phase.value
        if free:
            self.free_roads -= 1
            if self.free_roads == 0 or not self._room_for_route(seat):
                self.free_roads = 0
                then = (Phase.MAIN if self.rolled else Phase.ROLL).value
                self.phase = Phase(then)
        self._after_route_change(events)
        if piece == "ship":
            self._collect(seat, e, events)
            self._link_villages(seat, events)
        self._discover(seat, e, events)
        self._offer_harbor(seat, events)
        if self.phase != Phase.HARBOR:
            self._settle_gold(self.phase.value, events)

    def _move_ship(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.MAIN)
        if not self.sea:
            raise IllegalMove("There are no ships in this game")
        a = _int(action.get("from"), self.geo.n_edges, "side")
        b = _int(action.get("to"), self.geo.n_edges, "side")
        if self.ship_moved:
            raise IllegalMove("You may move one ship per turn")
        if a not in self.movable_ships(seat):
            raise IllegalMove("That ship can't move")
        if b not in self.ship_targets(seat, a):
            raise IllegalMove("The ship can't sail there")
        del self.ships[a]
        self.ships[b] = seat
        self.ship_moved = True
        self.new_ships.add(b)  # a ship that just moved stays put for the rest of the turn
        events.append({"kind": "move_ship", "seat": seat, "from": a, "to": b})
        self._after_route_change(events)
        self._collect(seat, b, events)
        self._link_villages(seat, events)
        self._discover(seat, b, events)
        self._offer_harbor(seat, events)
        if self.phase != Phase.HARBOR:
            self._settle_gold(self.phase.value, events)

    def _after_route_change(self, events: list[Event]) -> None:
        old = self.longest
        self._update_longest()
        if self.longest != old:
            events.append({"kind": "longest", "seat": self.longest, "from": old, "length": self.lengths})

    # ------------------------------------------------------------------ fog, tokens, villages, harbours
    def _discover(self, seat: int, e: int, events: list[Event]) -> None:
        """The Fog Islands: a road or ship ending next to a face-down hex turns it over."""
        if not self.fog_stack:
            return
        for v in self.geo.edges[e]:
            for h in self.geo.vertex_hexes[v]:
                if self.terrain[h] != FOG or not self.fog_stack:
                    continue
                t = self.fog_stack.pop()
                self.terrain[h] = t
                ev: Event = {"kind": "discover", "seat": seat, "hex": h, "terrain": t, "number": 0}
                if t != SEA:
                    self.number[h] = self.fog_numbers.pop() if self.fog_numbers else 0
                    ev["number"] = self.number[h]
                    r = self.resource(h)
                    if r is not None and self._take(seat, r):
                        ev["income"] = {RESOURCES[r]: 1}
                    elif t == GOLD:
                        self.gold[seat] = self.gold.get(seat, 0) + 1
                events.append(ev)

    def _collect(self, seat: int, e: int, events: list[Event]) -> None:
        """The Forgotten Tribe: a ship arriving on a token takes it."""
        tok = self.tokens.pop(e, None)
        if tok is None:
            return
        ev: Event = {"kind": "token", "seat": seat, "edge": e, "what": tok[0]}
        if tok[0] == "vp":
            self.vp_tokens[seat] += 1
        elif tok[0] == "dev":
            if self.deck:
                card = self.deck.pop()
                self.players[seat].devs.append(DevCard(card, self.turn))
                ev["card"] = card
        else:
            self.held[seat].append(tok[1])
            ev["harbor"] = tok[1]
        events.append(ev)

    def harbor_spots(self, seat: int) -> list[int]:
        """Coast sides by the seat's towns, with a free side between them and every other harbour."""
        near = {v for e in self.harbors for v in self.geo.edges[e]}
        out = []
        for e in range(self.geo.n_edges):
            if e in self.harbors:
                continue
            a, b = self.geo.edges[e]
            if near & {a, b}:
                continue
            if not (self.land_edge(e) and self.sea_edge(e)):
                continue
            if any(self.buildings.get(v, (-1, 0))[0] == seat for v in (a, b)):
                out.append(e)
        return out

    def _offer_harbor(self, seat: int, events: list[Event]) -> None:
        if self.held[seat] and self.phase in (Phase.MAIN, Phase.ROAD_BUILDING) and self.harbor_spots(seat):
            self.harbor_then = self.phase.value
            self.phase = Phase.HARBOR

    def _harbor(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.HARBOR)
        e = _int(action.get("edge"), self.geo.n_edges, "side")
        if e not in self.harbor_spots(seat):
            raise IllegalMove("Harbours go by your coastal towns, a side apart from other harbours")
        kind = self.held[seat].pop(0)
        self.harbors[e] = kind
        self.harbor_of = tuple(kind if v in self.geo.edges[e] else k for v, k in enumerate(self.harbor_of))
        events.append({"kind": "harbor", "seat": seat, "edge": e, "harbor": kind})
        if not self.held[seat] or not self.harbor_spots(seat):
            self.phase = Phase(self.harbor_then)
            self._settle_gold(self.phase.value, events)

    def _link_villages(self, seat: int, events: list[Event]) -> None:
        """Cloth for Catan: a route of ships from the seat's town to a village opens trade with it."""
        if not self.villages:
            return
        towns = {v for v, (s, _) in self.buildings.items() if s == seat}
        seen = set(towns)
        q = deque(towns)
        while q:
            v = q.popleft()
            for e in self.geo.vertex_edges[v]:
                if self.ships.get(e) == seat:
                    w = self.other_end(e, v)
                    if w not in seen:
                        seen.add(w)
                        q.append(w)
        for i, village in enumerate(self.villages):
            if village[0] in seen and i not in self.trade[seat]:
                self.trade[seat].add(i)
                got = 0
                if village[2]:
                    village[2] -= 1
                    self.cloth[seat] += 1
                    got = 1
                events.append({"kind": "village", "seat": seat, "village": i, "cloth": got})

    # ------------------------------------------------------------------ development cards
    def _buy(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.MAIN)
        if not self.deck:
            raise IllegalMove("No development cards left")
        self._afford(seat, "dev")
        self._pay(seat, COSTS["dev"])
        card = self.deck.pop()
        self.players[seat].devs.append(DevCard(card, self.turn))
        events.append({"kind": "buy", "seat": seat, "card": card, "left": len(self.deck)})

    def _dev_card(self, seat: int, kind: str) -> DevCard:
        """The playable card of that kind (validation only: nothing changes yet)."""
        if seat != self.current or self.phase not in (Phase.ROLL, Phase.MAIN):
            raise IllegalMove("Not now")
        if self.dev_played:
            raise IllegalMove("Only one development card per turn")
        p = self.players[seat]
        card = next((d for d in p.devs if d.kind == kind and d.bought < self.turn), None)
        if card is None:
            if any(d.kind == kind for d in p.devs):
                raise IllegalMove("Cards bought this turn can be played from your next turn")
            raise IllegalMove("You don't have that card")
        return card

    def _use_dev(self, seat: int, card: DevCard) -> None:
        self.offer = None  # a card changes the hands (and may leave the main phase): an open offer is withdrawn
        p = self.players[seat]
        p.devs.remove(card)
        if card.kind != "knight":
            p.played.append(card.kind)
        self.dev_played = True

    def _knight(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        card = self._dev_card(seat, "knight")
        if self.key == "pirate_islands":
            e = self._convertible(seat)
            if e is None:
                raise IllegalMove("You have no ship to turn into a warship")
            self._use_dev(seat, card)
            self.players[seat].knights += 1
            self.warships.add(e)
            events.append({"kind": "dev", "seat": seat, "card": "knight", "knights": self.players[seat].knights})
            events.append({"kind": "warship", "seat": seat, "edge": e})
            return
        self._use_dev(seat, card)
        p = self.players[seat]
        p.knights += 1
        events.append({"kind": "dev", "seat": seat, "card": "knight", "knights": p.knights})
        holder = self.army
        best = self.players[holder].knights if holder is not None else ARMY_MIN - 1
        if (self.rules is None or self.rules.army) and holder != seat and p.knights > best:
            self.army = seat
            events.append({"kind": "army", "seat": seat, "from": holder, "knights": p.knights})
        self.phase = Phase.ROBBER

    def _road_building(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        card = self._dev_card(seat, "road_building")
        if not self._room_for_route(seat):
            raise IllegalMove("No room for a road")
        self._use_dev(seat, card)
        p = self.players[seat]
        self.free_roads = min(2, p.pieces["road"] + p.pieces.get("ship", 0))
        self.phase = Phase.ROAD_BUILDING
        events.append({"kind": "dev", "seat": seat, "card": "road_building"})

    def _plenty(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        picks = action.get("resources")
        if not isinstance(picks, list) or len(picks) != 2:
            raise IllegalMove("Choose two resources")
        take = [0] * N_RES
        for r in picks:
            take[res_index(r)] += 1
        if not _has(self.bank, take):
            raise IllegalMove("The bank doesn't have those")
        self._use_dev(seat, self._dev_card(seat, "plenty"))
        for i in range(N_RES):
            self.bank[i] -= take[i]
            self.players[seat].hand[i] += take[i]
        events.append({"kind": "dev", "seat": seat, "card": "plenty", "cards": cards_json(take)})

    def _monopoly(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        r = res_index(action.get("resource"))
        self._use_dev(seat, self._dev_card(seat, "monopoly"))
        taken = {}
        for s, p in enumerate(self.players):
            if s != seat and p.hand[r]:
                taken[str(s)] = p.hand[r]
                self.players[seat].hand[r] += p.hand[r]
                p.hand[r] = 0
        events.append({"kind": "dev", "seat": seat, "card": "monopoly", "resource": RESOURCES[r], "taken": taken})

    # ------------------------------------------------------------------ wonders (The Wonders of Catan)
    def _claim_wonder(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.MAIN)
        key = action.get("wonder")
        if self.key != "wonders" or key not in WONDER_INFO:
            raise IllegalMove("No such wonder")
        assert isinstance(key, str)
        if self.wonder_of[seat] is not None:
            raise IllegalMove("You have already claimed a wonder")
        if key in self.wonders:
            raise IllegalMove("Someone else has claimed it")
        if not self.wonder_ready(seat, key, self.points(seat)):
            raise IllegalMove(f"It needs {WONDER_INFO[key]['needs']}")
        self.wonders[key] = seat
        self.wonder_of[seat] = key
        events.append({"kind": "wonder", "seat": seat, "wonder": key, "level": 0})

    def _build_wonder(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.MAIN)
        key = self.wonder_of[seat]
        if key is None:
            raise IllegalMove("Claim a wonder first")
        if self.wonder_level[seat] >= WONDER_LEVELS:
            raise IllegalMove("Your wonder is finished")
        cost = wonder_cost(key)
        self._afford(seat, cost)
        self._pay(seat, cost)
        self.wonder_level[seat] += 1
        events.append({"kind": "wonder", "seat": seat, "wonder": key, "level": self.wonder_level[seat]})

    # ------------------------------------------------------------------ trading
    def _bank(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.MAIN)
        give, get = res_index(action.get("give")), res_index(action.get("get"))
        if give == get:
            raise IllegalMove("Trade for a different resource")
        rate = self.rates(seat)[give]
        hand = self.players[seat].hand
        if hand[give] < rate:
            raise IllegalMove(f"You need {rate} {RESOURCES[give]}")
        if not self.bank[get]:
            raise IllegalMove(f"The bank has no {RESOURCES[get]} left")
        hand[give] -= rate
        self.bank[give] += rate
        hand[get] += 1
        self.bank[get] -= 1
        events.append({"kind": "bank", "seat": seat, "give": RESOURCES[give], "count": rate, "get": RESOURCES[get]})

    def _offer(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.MAIN)
        give, get = parse_cards(action.get("give")), parse_cards(action.get("get"))
        if not sum(give) or not sum(get):
            raise IllegalMove("A trade gives something and gets something")
        if any(give[i] and get[i] for i in range(N_RES)):
            raise IllegalMove("Don't trade a resource for itself")
        if not _has(self.players[seat].hand, give):
            raise IllegalMove("You don't have those cards")
        self._offer_ids += 1
        self.offer = Offer(self._offer_ids, seat, give, get)
        events.append({"kind": "offer", **self.offer.public()})

    def _respond(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        offer = self.offer
        if offer is None or action.get("offer") != offer.id or self.phase != Phase.MAIN:
            raise IllegalMove("That offer is gone")
        if seat == offer.seat:
            raise IllegalMove("That's your own offer")
        accept = action.get("accept") is True
        if accept and not _has(self.players[seat].hand, offer.get):
            raise IllegalMove("You don't have what they ask for")
        offer.answers[seat] = accept
        events.append({"kind": "answer", "seat": seat, "offer": offer.id, "accept": accept})

    def _trade(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.MAIN)
        offer = self.offer
        if offer is None or action.get("offer") != offer.id:
            raise IllegalMove("That offer is gone")
        other = action.get("with")
        if not isinstance(other, int) or isinstance(other, bool) or not offer.answers.get(other):
            raise IllegalMove("They haven't accepted")
        mine, theirs = self.players[seat].hand, self.players[other].hand
        if not _has(mine, offer.give) or not _has(theirs, offer.get):
            raise IllegalMove("Someone no longer has the cards")
        for i in range(N_RES):
            mine[i] += offer.get[i] - offer.give[i]
            theirs[i] += offer.give[i] - offer.get[i]
        self.offer = None
        events.append(
            {"kind": "trade", "seat": seat, "with": other, "give": cards_json(offer.give), "get": cards_json(offer.get)}
        )

    def _cancel_offer(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        if self.offer is None:
            raise IllegalMove("No open offer")
        self.offer = None
        events.append({"kind": "cancel_offer", "seat": seat})

    # ------------------------------------------------------------------ turns
    def _end(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.MAIN)
        self.offer = None
        if self.key == "pirate_islands":
            self._storm(seat, events)
            if self.has_won(seat):
                self._finish(seat, events)
                return
        if self.villages and sum(1 for v in self.villages if v[2] == 0) >= EMPTY_VILLAGES_END:
            best = max(range(self.n), key=lambda s: (self.points(s), self.cloth[s], s == seat))
            self._finish(best, events)
            return
        self.current = (self.current + 1) % self.n
        self.turn += 1
        self.rolled = False
        self.dev_played = False
        self.dice = None
        self.new_ships = set()
        self.ship_moved = False
        self.phase = Phase.ROLL
        events.append({"kind": "turn", "seat": self.current, "turn": self.turn})

    # ------------------------------------------------------------------ views and checks
    def view(self, seat: int | None) -> View:
        return View(self, seat)

    def check(self) -> None:
        """Invariants: cards and pieces are conserved, the board obeys the placement rules."""
        for r in range(N_RES):
            assert self.bank[r] + sum(p.hand[r] for p in self.players) == BANK_SIZE, "resource cards conserved"
            assert self.bank[r] >= 0 and all(p.hand[r] >= 0 for p in self.players)
        devs = len(self.deck) + sum(len(p.devs) + p.knights + len(p.played) for p in self.players)
        assert devs == self.dev_total, "development cards conserved"
        for s, p in enumerate(self.players):
            towns = [k for o, k in self.buildings.values() if o == s]
            extra = 1 if self.captured[s] else 0
            assert p.pieces["settlement"] + towns.count(SETTLEMENT) == PIECES["settlement"] + extra
            assert p.pieces["city"] + towns.count(CITY) == PIECES["city"]
            assert p.pieces["road"] + sum(1 for o in self.roads.values() if o == s) == PIECES["road"]
            if self.sea:
                assert p.pieces["ship"] + sum(1 for o in self.ships.values() if o == s) == SHIPS
            assert min(p.pieces.values()) >= 0
        for v in self.buildings:
            assert all(n not in self.buildings for n in self.geo.vertex_neighbors[v]), "distance rule"
        assert not set(self.roads) & set(self.ships), "one piece per side"
        ve, edges = self.geo.vertex_edges, self.geo.edges
        for e, s in self.roads.items():
            # every road touches its owner's town or another of its roads (a rival town built later may cut it)
            touches = any(self.buildings.get(v, (-1, 0))[0] == s for v in edges[e]) or any(
                self.roads.get(x) == s for v in edges[e] for x in ve[v] if x != e
            )
            assert touches, f"road {e} is connected"
            assert self.land_edge(e), "roads on land"
        for e, s in self.ships.items():
            touches = any(self.buildings.get(v, (-1, 0))[0] == s for v in edges[e]) or any(
                self.ships.get(x) == s for v in edges[e] for x in ve[v] if x != e
            )
            assert touches or self.key == "pirate_islands", f"ship {e} is connected"
            assert self.sea_edge(e), "ships at sea"
        assert self.robber is None or (0 <= self.robber < self.geo.n_hexes and self.is_land(self.robber))
        assert self.pirate is None or self.terrain[self.pirate] == SEA
        if self.villages:
            total = self.cloth_supply + sum(v[2] for v in self.villages) + sum(self.cloth)
            assert total == CLOTH_PER_VILLAGE * len(self.villages) + CLOTH_SUPPLY, "cloth conserved"
        if self.longest is not None:
            assert self.lengths[self.longest] >= LONGEST_MIN
            assert self.lengths[self.longest] == max(self.lengths)
        if self.army is not None:
            assert self.players[self.army].knights >= ARMY_MIN
            assert self.players[self.army].knights == max(p.knights for p in self.players)


class View(Position):
    """What one seat may know (None: a spectator). A copy: changing it never touches the game."""

    def __init__(self, game: Game, seat: int | None) -> None:
        self.layout = game.layout
        self.rules = game.rules
        self.geo = game.geo
        self.terrain = list(game.terrain)
        self.number = list(game.number)
        self.harbors = dict(game.harbors)
        self.harbor_of = game.harbor_of
        self.n = game.n
        self.seat = seat
        self.buildings = dict(game.buildings)
        self.roads = dict(game.roads)
        self.ships = dict(game.ships)
        self.robber = game.robber
        self.pirate = game.pirate
        self.phase = game.phase
        self.current = game.current
        self.turn = game.turn
        self.bank = list(game.bank)
        self.deck_left = len(game.deck)
        self.dice = game.dice
        self.rolled = game.rolled
        self.dev_played = game.dev_played
        self.discards = dict(game.discards)
        self.gold = dict(game.gold)
        self.gold_owed = {s: game.gold_due(s) for s in game.gold}
        self.free_roads = game.free_roads
        self.setup_vertex = game.setup_vertex
        self.setup_step = game.setup_step
        self.longest = game.longest
        self.army = game.army
        self.lengths = list(game.lengths)
        self.card_counts = [p.cards for p in game.players]
        self.dev_counts = [len(p.devs) for p in game.players]
        self.knights = [p.knights for p in game.players]
        self.pieces = [dict(p.pieces) for p in game.players]
        self.public_points = [game.public_points(s) for s in range(game.n)]
        self.new_ships = set(game.new_ships)
        self.ship_moved = game.ship_moved
        self.home = [set(h) for h in game.home]
        self.claimed = [set(c) for c in game.claimed]
        self.small = game.small
        self.tokens = {e: list(t) for e, t in game.tokens.items()}
        self.held = [list(h) for h in game.held]
        self.villages = [list(v) for v in game.villages]
        self.cloth = list(game.cloth)
        self.trade = [set(t) for t in game.trade]
        self.fortress = {s: list(f) for s, f in game.fortress.items()}
        self.beachhead = list(game.beachhead)
        self.origin = list(game.origin)
        self.lines = [list(x) for x in game.lines]
        self.warships = set(game.warships)
        self.captured = list(game.captured)
        self.path = list(game.path)
        self.wonders = dict(game.wonders)
        self.wonder_of = list(game.wonder_of)
        self.wonder_level = list(game.wonder_level)
        self.fog_left = len(game.fog_stack)
        self.offer = None
        if game.offer is not None:
            o = game.offer
            self.offer = Offer(o.id, o.seat, list(o.give), list(o.get), dict(o.answers))
        me = game.players[seat] if seat is not None else None
        self.hand = list(me.hand) if me else [0] * N_RES
        self.devs = [DevCard(d.kind, d.bought) for d in me.devs] if me else []
        self.points = self.public_points[seat] + me.victory_cards if me and seat is not None else 0
        self.harbor_options = game.harbor_spots(seat) if seat is not None and game.phase == Phase.HARBOR else []

    def playable(self, kind: str) -> bool:
        if kind == "victory":
            return False
        if self.seat != self.current or self.dev_played or self.phase not in (Phase.ROLL, Phase.MAIN):
            return False
        me = self.seat
        assert me is not None
        if kind == "road_building" and not (
            (self.pieces[me]["road"] and self.road_spots(me)) or (self.pieces[me].get("ship") and self.ship_spots(me))
        ):
            return False
        if (
            kind == "knight"
            and self.key == "pirate_islands"
            and not any(e not in self.warships for e in self.lines[me])
        ):
            return False
        return any(d.kind == kind and d.bought < self.turn for d in self.devs)

    def robber_targets(self, seat: int) -> dict[int, list[int]]:
        cards = [c > 0 for c in self.card_counts]
        cloth = [c > 0 for c in self.cloth] if self.key == "cloth" else [False] * self.n
        return {h: self._victims_at(seat, h, cards, cloth) for h in self.robber_hexes(seat)}

    def steal_targets(self, seat: int) -> list[int]:
        return [s for s in range(self.n) if s != seat and self.card_counts[s] > 0]


__all__ = [
    "BANK_SIZE",
    "COSTS",
    "DEV_COUNTS",
    "PIECES",
    "WIN_POINTS",
    "Event",
    "Game",
    "IllegalMove",
    "Offer",
    "Phase",
    "Position",
    "View",
    "cards_json",
    "edge_between",
    "parse_cards",
    "wonder_cost",
]
