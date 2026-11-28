"""The rules: set-up, dice and production, the robber, building, trading, development cards, scoring.

`Game.step(seat, action)` is the only way to change a game. It validates the action against the same helpers the
clients and bots use (`Position.settlement_spots`, `road_spots`, …), raises `IllegalMove` and leaves the state
untouched when the action is not allowed, and returns the events that happened (for narration and animation).
`Game.view(seat)` is everything that seat may know: a copy, with the other players' hands and development cards
reduced to counts.

Actions are plain dicts (the JSON the clients send):
  {"type": "roll"} · {"type": "end"}
  {"type": "settlement", "vertex": v} · {"type": "city", "vertex": v} · {"type": "road", "edge": e}
  {"type": "buy"}  (a development card)
  {"type": "knight"} · {"type": "road_building"} · {"type": "plenty", "resources": [r, r]} · {"type": "monopoly",
  "resource": r}
  {"type": "robber", "hex": h, "victim": seat | None}
  {"type": "discard", "cards": {res: n}}
  {"type": "bank", "give": res, "get": res}
  {"type": "offer", "give": {res: n}, "get": {res: n}} · {"type": "respond", "offer": id, "accept": bool}
  {"type": "trade", "offer": id, "with": seat} · {"type": "cancel_offer"}
Resources travel as names ("lumber", …); inside the engine they are indices into `RESOURCES`.
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any

from shores.game.board import (
    EDGES,
    HEX_VERTICES,
    N_EDGES,
    N_HEXES,
    N_VERTICES,
    RESOURCES,
    VERTEX_EDGES,
    VERTEX_HEXES,
    VERTEX_NEIGHBORS,
    Layout,
    edge_between,
    layout_for,
)

Event = dict[str, Any]
Hand = list[int]

N_RES = len(RESOURCES)
BANK_SIZE = 19
WIN_POINTS = 10
HAND_LIMIT = 7  # more than this when a 7 is rolled: discard half
PIECES = {"road": 15, "settlement": 5, "city": 4}
COSTS: dict[str, tuple[int, ...]] = {
    "road": (1, 1, 0, 0, 0),
    "settlement": (1, 1, 1, 1, 0),
    "city": (0, 0, 0, 2, 3),
    "dev": (0, 0, 1, 1, 1),
}
DEV_COUNTS = {"knight": 14, "victory": 5, "road_building": 2, "plenty": 2, "monopoly": 2}
DEV_TOTAL = sum(DEV_COUNTS.values())
LONGEST_MIN = 5
ARMY_MIN = 3
SETTLEMENT, CITY = 1, 2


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
    GAME_OVER = "game_over"


def res_index(name: object) -> int:
    if not isinstance(name, str) or name not in RESOURCES:
        raise IllegalMove(f"unknown resource {name!r}")
    return RESOURCES.index(name)


def parse_cards(data: object) -> Hand:
    """{"lumber": 2, …} -> [2, 0, 0, 0, 0]; counts must be non-negative integers."""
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
    n: int
    buildings: dict[int, tuple[int, int]]  # vertex -> (seat, SETTLEMENT | CITY)
    roads: dict[int, int]  # edge -> seat
    robber: int
    harbor_of: tuple[str | None, ...]

    def _road_vertices(self, seat: int) -> set[int]:
        out: set[int] = set()
        for e, s in self.roads.items():
            if s == seat:
                out.update(EDGES[e])
        return out

    def free_vertex(self, v: int) -> bool:
        """Empty, and no town on any neighbouring corner (the distance rule)."""
        return v not in self.buildings and all(n not in self.buildings for n in VERTEX_NEIGHBORS[v])

    def settlement_spots(self, seat: int, setup: bool = False) -> list[int]:
        if setup:
            return [v for v in range(N_VERTICES) if self.free_vertex(v)]
        return sorted(v for v in self._road_vertices(seat) if self.free_vertex(v))

    def city_spots(self, seat: int) -> list[int]:
        return sorted(v for v, (s, k) in self.buildings.items() if s == seat and k == SETTLEMENT)

    def road_spots(self, seat: int, from_vertex: int | None = None) -> list[int]:
        """Empty sides touching the seat's own town, or its own road through a corner no rival town blocks."""
        if from_vertex is not None:
            return [e for e in VERTEX_EDGES[from_vertex] if e not in self.roads]
        out: set[int] = set()
        for v in range(N_VERTICES):
            b = self.buildings.get(v)
            if b is not None and b[0] != seat:
                continue
            mine = b is not None or any(self.roads.get(e) == seat for e in VERTEX_EDGES[v])
            if mine:
                out.update(e for e in VERTEX_EDGES[v] if e not in self.roads)
        return sorted(out)

    def hex_seats(self, h: int) -> set[int]:
        return {self.buildings[v][0] for v in HEX_VERTICES[h] if v in self.buildings}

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
        """The longest single trail of the seat's roads; a rival town on a corner cuts it."""
        mine = [e for e, s in self.roads.items() if s == seat]
        if not mine:
            return 0
        by_vertex: dict[int, list[int]] = {}
        for e in mine:
            for v in EDGES[e]:
                by_vertex.setdefault(v, []).append(e)

        def blocked(v: int) -> bool:
            b = self.buildings.get(v)
            return b is not None and b[0] != seat

        best = 0
        used: set[int] = set()

        def walk(v: int, length: int) -> None:
            nonlocal best
            best = max(best, length)
            if length and blocked(v):
                return
            for e in by_vertex.get(v, ()):
                if e in used:
                    continue
                used.add(e)
                a, b = EDGES[e]
                walk(b if a == v else a, length + 1)
                used.discard(e)

        for v in by_vertex:
            walk(v, 0)
        return best

    def production(self, seat: int) -> list[int]:
        """Pips per resource the seat's towns collect (cities count double); the robber's hex is left out."""
        out = [0] * N_RES
        for v, (s, k) in self.buildings.items():
            if s != seat:
                continue
            for h in VERTEX_HEXES[v]:
                r = self.layout.resource(h)
                if r is not None and h != self.robber:
                    out[r] += k * (6 - abs(7 - self.layout.number[h]))
        return out


@dataclass
class Result:
    winner: int
    points: list[int]  # final victory points per seat (victory cards included)
    detail: list[dict[str, int]]


class Game(Position):
    def __init__(self, n_players: int, layout: str = "beginner", seed: int | None = None) -> None:
        if not 3 <= n_players <= 4:
            raise ValueError("3 or 4 players")
        self.n = n_players
        self.rng = random.Random(seed)
        self.layout = layout_for(layout, self.rng)
        self.harbor_of = self.layout.vertex_harbor()
        self.buildings = {}
        self.roads = {}
        self.robber = self.layout.desert
        self.bank = [BANK_SIZE] * N_RES
        self.deck = [k for k, c in DEV_COUNTS.items() for _ in range(c)]
        self.rng.shuffle(self.deck)
        self.players = [Player() for _ in range(n_players)]
        self.current = 0
        self.turn = 0  # counts turns after the set-up (development cards bought on turn t are playable from t + 1)
        self.setup_order = list(range(n_players)) + list(reversed(range(n_players)))
        self.setup_step = 0
        self.setup_vertex: int | None = None
        self.dice: tuple[int, int] | None = None
        self.rolled = False
        self.dev_played = False
        self.discards: dict[int, int] = {}  # seat -> cards still to discard
        self.free_roads = 0
        self.longest: int | None = None
        self.army: int | None = None
        self.lengths = [0] * n_players
        self.offer: Offer | None = None
        self._offer_ids = 0
        self.result: Result | None = None
        self.moves = 0
        if self.layout.start is not None:
            self._beginner_start()
        else:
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

    def _starting_income(self, seat: int, v: int) -> list[int]:
        got = [0] * N_RES
        for h in VERTEX_HEXES[v]:
            r = self.layout.resource(h)
            if r is not None and self.bank[r]:
                self.bank[r] -= 1
                self.players[seat].hand[r] += 1
                got[r] += 1
        return got

    @property
    def over(self) -> bool:
        return self.phase == Phase.GAME_OVER

    # ------------------------------------------------------------------ scoring
    def public_points(self, seat: int) -> int:
        pts = sum(k for s, k in self.buildings.values() if s == seat)
        pts += 2 * (self.longest == seat) + 2 * (self.army == seat)
        return pts

    def points(self, seat: int) -> int:
        return self.public_points(seat) + self.players[seat].victory_cards

    def _update_longest(self) -> None:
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

    def _check_win(self, events: list[Event]) -> None:
        seat = self.current
        if self.phase != Phase.GAME_OVER and self.points(seat) >= WIN_POINTS:
            self.phase = Phase.GAME_OVER
            self.offer = None
            pts = [self.points(s) for s in range(self.n)]
            detail = []
            for s in range(self.n):
                detail.append(
                    {
                        "settlements": sum(1 for o, k in self.buildings.values() if o == s and k == SETTLEMENT),
                        "cities": sum(1 for o, k in self.buildings.values() if o == s and k == CITY),
                        "longest": 2 if self.longest == s else 0,
                        "army": 2 if self.army == s else 0,
                        "victory": self.players[s].victory_cards,
                    }
                )
            self.result = Result(seat, pts, detail)
            events.append({"kind": "game_over", "seat": seat, "points": pts})

    # ------------------------------------------------------------------ what may be done
    def waiting_on(self) -> list[int]:
        """Seats the game waits for right now (several only while discarding)."""
        if self.phase == Phase.GAME_OVER:
            return []
        if self.phase == Phase.DISCARD:
            return sorted(self.discards)
        return [self.current]

    def can_play_dev(self, seat: int, kind: str) -> bool:
        if kind == "victory":
            return False  # never played: it counts when it wins
        if seat != self.current or self.dev_played or self.phase not in (Phase.ROLL, Phase.MAIN):
            return False
        if kind == "road_building" and (self.players[seat].pieces["road"] == 0 or not self.road_spots(seat)):
            return False
        return any(d.kind == kind and d.bought < self.turn for d in self.players[seat].devs)

    def robber_targets(self, seat: int) -> dict[int, list[int]]:
        """Hex -> the rivals there with cards to steal (the robber must move to another hex)."""
        out = {}
        for h in range(N_HEXES):
            if h == self.robber:
                continue
            out[h] = sorted(s for s in self.hex_seats(h) if s != seat and self.players[s].cards > 0)
        return out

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
        else:
            if seat != self.current:
                raise IllegalMove("It's not your turn")
            handler = {
                "roll": self._roll,
                "end": self._end,
                "settlement": self._settlement,
                "city": self._city,
                "road": self._road,
                "buy": self._buy,
                "knight": self._knight,
                "road_building": self._road_building,
                "plenty": self._plenty,
                "monopoly": self._monopoly,
                "robber": self._robber,
                "bank": self._bank,
                "offer": self._offer,
                "trade": self._trade,
                "cancel_offer": self._cancel_offer,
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
                }.get(self.phase, "Not now")
            )

    def _pay(self, seat: int, cost: tuple[int, ...] | Hand) -> None:
        hand = self.players[seat].hand
        for i in range(N_RES):
            hand[i] -= cost[i]
            self.bank[i] += cost[i]

    def _afford(self, seat: int, what: str) -> None:
        if not _has(self.players[seat].hand, COSTS[what]):
            raise IllegalMove("Not enough resources")

    # ------------------------------------------------------------------ dice
    def _roll(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.ROLL)
        a, b = self.rng.randint(1, 6), self.rng.randint(1, 6)
        self.dice = (a, b)
        self.rolled = True
        total = a + b
        events.append({"kind": "roll", "seat": seat, "dice": [a, b], "total": total})
        if total == 7:
            self.discards = {s: p.cards // 2 for s, p in enumerate(self.players) if p.cards > HAND_LIMIT}
            if self.discards:
                self.phase = Phase.DISCARD
                events.append({"kind": "must_discard", "seats": {str(s): n for s, n in self.discards.items()}})
            else:
                self.phase = Phase.ROBBER
            return
        self._produce(total, events)
        self.phase = Phase.MAIN

    def _produce(self, total: int, events: list[Event]) -> None:
        want = [[0] * N_RES for _ in range(self.n)]
        flows: list[list[int]] = []  # [hex, seat, resource, count]
        blocked = None
        for h in range(N_HEXES):
            if self.layout.number[h] != total:
                continue
            if h == self.robber:
                blocked = h
                continue
            r = self.layout.resource(h)
            assert r is not None
            for v in HEX_VERTICES[h]:
                b = self.buildings.get(v)
                if b is not None:
                    want[b[0]][r] += b[1]
                    flows.append([h, b[0], r, b[1]])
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
        events.append(
            {
                "kind": "produce",
                "total": total,
                "gains": {str(s): cards_json(want[s]) for s in range(self.n) if any(want[s])},
                "flows": flows,
                "blocked": blocked,
                "short": short,
            }
        )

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
            self.phase = Phase.ROBBER

    def _robber(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.ROBBER)
        h = _int(action.get("hex"), N_HEXES, "hex")
        if h == self.robber:
            raise IllegalMove("The robber must move to another hex")
        victims = self.robber_targets(seat)[h]
        victim = action.get("victim")
        if victims:
            if victim not in victims or isinstance(victim, bool):
                raise IllegalMove("Choose whom to steal from")
        elif victim is not None:
            raise IllegalMove("Nobody to steal from there")
        old = self.robber
        self.robber = h
        events.append({"kind": "robber", "seat": seat, "hex": h, "from": old})
        if victims:
            assert isinstance(victim, int)
            hand = self.players[victim].hand
            pick = self.rng.randrange(sum(hand))
            r = 0
            while pick >= hand[r]:
                pick -= hand[r]
                r += 1
            hand[r] -= 1
            self.players[seat].hand[r] += 1
            events.append({"kind": "steal", "seat": seat, "victim": victim, "resource": RESOURCES[r]})
        self.phase = Phase.MAIN if self.rolled else Phase.ROLL

    # ------------------------------------------------------------------ building
    def _settlement(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        v = _int(action.get("vertex"), N_VERTICES, "corner")
        p = self.players[seat]
        if self.phase == Phase.SETUP_SETTLEMENT:
            if not self.free_vertex(v):
                raise IllegalMove("Too close to another settlement")
            self.buildings[v] = (seat, SETTLEMENT)
            p.pieces["settlement"] -= 1
            self.setup_vertex = v
            self.phase = Phase.SETUP_ROAD
            ev: Event = {"kind": "build", "seat": seat, "piece": "settlement", "vertex": v}
            if self.setup_step >= self.n:
                ev["income"] = cards_json(self._starting_income(seat, v))
            events.append(ev)
            self._update_longest()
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
        self._after_road_change(events)

    def _city(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        self._need(Phase.MAIN)
        v = _int(action.get("vertex"), N_VERTICES, "corner")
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

    def _road(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        e = _int(action.get("edge"), N_EDGES, "side")
        p = self.players[seat]
        if self.phase == Phase.SETUP_ROAD:
            assert self.setup_vertex is not None
            if e not in self.road_spots(seat, self.setup_vertex):
                raise IllegalMove("The road must touch your new settlement")
            self.roads[e] = seat
            p.pieces["road"] -= 1
            events.append({"kind": "build", "seat": seat, "piece": "road", "edge": e})
            self._update_longest()
            self.setup_step += 1
            self.setup_vertex = None
            if self.setup_step == len(self.setup_order):
                self.current = 0
                self.turn = 1
                self.phase = Phase.ROLL
                events.append({"kind": "turn", "seat": 0, "turn": 1})
            else:
                self.current = self.setup_order[self.setup_step]
                self.phase = Phase.SETUP_SETTLEMENT
            return
        self._need(Phase.MAIN, Phase.ROAD_BUILDING)
        if p.pieces["road"] == 0:
            raise IllegalMove("You have no roads left")
        if e not in self.road_spots(seat):
            raise IllegalMove("Roads must connect to your roads or towns")
        free = self.phase == Phase.ROAD_BUILDING
        if not free:
            self._afford(seat, "road")
            self._pay(seat, COSTS["road"])
        self.roads[e] = seat
        p.pieces["road"] -= 1
        events.append({"kind": "build", "seat": seat, "piece": "road", "edge": e, "free": free})
        if free:
            self.free_roads -= 1
            if self.free_roads == 0 or p.pieces["road"] == 0 or not self.road_spots(seat):
                self.free_roads = 0
                self.phase = Phase.MAIN if self.rolled else Phase.ROLL
        self._after_road_change(events)

    def _after_road_change(self, events: list[Event]) -> None:
        old = self.longest
        self._update_longest()
        if self.longest != old:
            events.append({"kind": "longest", "seat": self.longest, "from": old, "length": self.lengths})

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
        self._use_dev(seat, self._dev_card(seat, "knight"))
        p = self.players[seat]
        p.knights += 1
        events.append({"kind": "dev", "seat": seat, "card": "knight", "knights": p.knights})
        holder = self.army
        best = self.players[holder].knights if holder is not None else ARMY_MIN - 1
        if holder != seat and p.knights > best:
            self.army = seat
            events.append({"kind": "army", "seat": seat, "from": holder, "knights": p.knights})
        self.phase = Phase.ROBBER

    def _road_building(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        card = self._dev_card(seat, "road_building")
        if self.players[seat].pieces["road"] == 0 or not self.road_spots(seat):
            raise IllegalMove("No room for a road")
        self._use_dev(seat, card)
        self.free_roads = min(2, self.players[seat].pieces["road"])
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
        self.current = (self.current + 1) % self.n
        self.turn += 1
        self.rolled = False
        self.dev_played = False
        self.dice = None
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
        assert devs == DEV_TOTAL, "development cards conserved"
        for s, p in enumerate(self.players):
            towns = [k for o, k in self.buildings.values() if o == s]
            assert p.pieces["settlement"] + towns.count(SETTLEMENT) == PIECES["settlement"]
            assert p.pieces["city"] + towns.count(CITY) == PIECES["city"]
            assert p.pieces["road"] + sum(1 for o in self.roads.values() if o == s) == PIECES["road"]
            assert min(p.pieces.values()) >= 0
        for v in self.buildings:
            assert all(n not in self.buildings for n in VERTEX_NEIGHBORS[v]), "distance rule"
        for e, s in self.roads.items():
            # every road touches its owner's town or another of its roads (a rival town built later may cut it)
            ends = EDGES[e]
            touches = any(self.buildings.get(v, (-1, 0))[0] == s for v in ends) or any(
                self.roads.get(x) == s for v in ends for x in VERTEX_EDGES[v] if x != e
            )
            assert touches, f"road {e} is connected"
        assert 0 <= self.robber < N_HEXES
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
        self.harbor_of = game.harbor_of
        self.n = game.n
        self.seat = seat
        self.buildings = dict(game.buildings)
        self.roads = dict(game.roads)
        self.robber = game.robber
        self.phase = game.phase
        self.current = game.current
        self.turn = game.turn
        self.bank = list(game.bank)
        self.deck_left = len(game.deck)
        self.dice = game.dice
        self.rolled = game.rolled
        self.dev_played = game.dev_played
        self.discards = dict(game.discards)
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
        self.offer = None
        if game.offer is not None:
            o = game.offer
            self.offer = Offer(o.id, o.seat, list(o.give), list(o.get), dict(o.answers))
        me = game.players[seat] if seat is not None else None
        self.hand = list(me.hand) if me else [0] * N_RES
        self.devs = [DevCard(d.kind, d.bought) for d in me.devs] if me else []
        self.points = self.public_points[seat] + me.victory_cards if me and seat is not None else 0

    def playable(self, kind: str) -> bool:
        if kind == "victory":
            return False
        if self.seat != self.current or self.dev_played or self.phase not in (Phase.ROLL, Phase.MAIN):
            return False
        if kind == "road_building" and (self.pieces[self.seat]["road"] == 0 or not self.road_spots(self.seat)):
            return False
        return any(d.kind == kind and d.bought < self.turn for d in self.devs)

    def robber_targets(self, seat: int) -> dict[int, list[int]]:
        return {
            h: sorted(s for s in self.hex_seats(h) if s != seat and self.card_counts[s] > 0)
            for h in range(N_HEXES)
            if h != self.robber
        }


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
]
