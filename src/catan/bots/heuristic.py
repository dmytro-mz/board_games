"""A rule-of-thumb player: values corners by the pips around them, saves up for the next building, trades with the
bank and the table to get there, and sends the robber to the leader.

`act(view)` answers whatever the game waits for from this seat (`View`: only what the seat may know): a set-up town or
road, the roll (perhaps a knight first), a discard, the robber, a turn's next step, or an answer to an open offer.
The room calls it again after every step until the bot ends its turn.
"""

from __future__ import annotations

import random
from collections import deque
from dataclasses import dataclass
from typing import Any

from catan.game.board import (
    EDGES,
    HEX_VERTICES,
    N_VERTICES,
    RESOURCES,
    VERTEX_EDGES,
    VERTEX_HEXES,
    VERTEX_NEIGHBORS,
    pips,
)
from catan.game.engine import COSTS, Phase, View, cards_json

Action = dict[str, Any]
N_RES = len(RESOURCES)
WOOD, BRICK, SHEEP, STRAW, STONE = range(5)
# How much a pip of each resource is worth at the start (roads and towns need wood and brick first).
EARLY_WEIGHT = (1.15, 1.15, 0.8, 1.0, 0.85)
LATE_WEIGHT = (0.9, 0.9, 0.85, 1.15, 1.2)
MAX_STEPS = 40


@dataclass
class Style:
    noise: float = 0.0  # random jitter on every valuation (0 = always the best it sees)
    trades: bool = True  # proposes trades to the table
    knights: bool = True  # plays knights for the army, not only to free its own hex
    harbors: bool = True  # values harbours
    max_offers: int = 2  # offers per turn
    bank: bool = True  # trades with the bank to finish a building (else only to shed a hand over seven)
    cities_first: bool = True  # upgrades before settling when both are possible


class HeuristicBot:
    def __init__(self, seed: int | None = None, style: Style | None = None) -> None:
        self.rng = random.Random(seed)
        self.style = style or Style()
        self._offers_turn = -1
        self._offers = 0
        self._tried: set[tuple[int, int]] = set()  # (give, get) offered this turn
        self._tried_before: set[tuple[int, int]] = set()  # ... and on the turn before
        self._steps = 0  # actions this turn (a safety net: never more than MAX_STEPS)

    # ------------------------------------------------------------------ entry point
    def act(self, view: View) -> Action:
        me = view.seat
        assert me is not None
        if view.phase == Phase.DISCARD:
            return self.discard(view, view.discards[me])
        if view.offer is not None and view.offer.seat != me and me not in view.offer.answers:
            return self.answer(view)
        if view.current != me:
            raise RuntimeError("not my turn")
        match view.phase:
            case Phase.SETUP_SETTLEMENT:
                return {"type": "settlement", "vertex": self.best_start(view)}
            case Phase.SETUP_ROAD:
                return {"type": "road", "edge": self.setup_road(view)}
            case Phase.ROLL:
                if self._want_knight(view, before_roll=True):
                    return {"type": "knight"}
                return {"type": "roll"}
            case Phase.ROBBER:
                return self.robber(view)
            case Phase.ROAD_BUILDING:
                return {"type": "road", "edge": self.road_toward(view, free=True)}
            case Phase.MAIN:
                return self.turn(view)
        raise RuntimeError(f"nothing to do in {view.phase}")

    # ------------------------------------------------------------------ valuations
    def _jitter(self) -> float:
        return 1.0 + (self.rng.uniform(-self.style.noise, self.style.noise) if self.style.noise else 0.0)

    def _weights(self, view: View) -> tuple[float, ...]:
        me = view.seat
        assert me is not None
        towns = sum(1 for s, _ in view.buildings.values() if s == me)
        return EARLY_WEIGHT if towns < 4 else LATE_WEIGHT

    def vertex_value(self, view: View, v: int, have: list[int] | None = None) -> float:
        """Pips around the corner, weighted by resource, with a bonus for resources we don't produce yet."""
        me = view.seat
        assert me is not None
        have = have if have is not None else view.production(me)
        w = self._weights(view)
        total = 0.0
        new_kinds = set()
        for h in VERTEX_HEXES[v]:
            r = view.layout.resource(h)
            if r is None:
                continue
            p = pips(view.layout.number[h]) * (0.4 if h == view.robber else 1.0)
            total += p * w[r]
            if have[r] == 0:
                new_kinds.add(r)
        total += 1.6 * len(new_kinds)
        if self.style.harbors:
            kind = view.harbor_of[v]
            if kind == "any":
                total += 1.2
            elif kind is not None:
                r = RESOURCES.index(kind)
                total += 0.45 * (
                    have[r] + sum(pips(view.layout.number[h]) for h in VERTEX_HEXES[v] if view.layout.resource(h) == r)
                )
        return total * self._jitter()

    def best_start(self, view: View) -> int:
        me = view.seat
        assert me is not None
        have = view.production(me)
        spots = view.settlement_spots(me, setup=True)
        return max(spots, key=lambda v: self.vertex_value(view, v, have))

    def setup_road(self, view: View) -> int:
        """The side of the new town that heads towards the best free corner two steps away."""
        me = view.seat
        assert me is not None and view.setup_vertex is not None
        start = view.setup_vertex
        best, best_e = -1.0, None
        for e in view.road_spots(me, start):
            a, b = EDGES[e]
            mid = b if a == start else a
            score = 0.0
            for n in VERTEX_NEIGHBORS[mid]:
                if n != start and view.free_vertex(n):
                    score = max(score, self.vertex_value(view, n))
            if score > best:
                best, best_e = score, e
        assert best_e is not None
        return best_e

    # ------------------------------------------------------------------ the robber
    def robber(self, view: View) -> Action:
        me = view.seat
        assert me is not None
        targets = view.robber_targets(me)
        leader_pts = [view.public_points[s] + (0.5 * view.dev_counts[s]) for s in range(view.n)]
        best, best_h = -1e9, None
        for h, victims in targets.items():
            if view.layout.resource(h) is None:
                score = -1.0
            else:
                score = 0.0
                for v in HEX_VERTICES[h]:
                    b = view.buildings.get(v)
                    if b is None:
                        continue
                    s, k = b
                    p = pips(view.layout.number[h]) * k
                    score += -3 * p if s == me else p * (1 + 0.25 * leader_pts[s])
                score += 1.5 if victims else 0
            score *= self._jitter()
            if score > best:
                best, best_h = score, h
        assert best_h is not None
        victims = targets[best_h]
        victim = max(victims, key=lambda s: (view.public_points[s], view.card_counts[s])) if victims else None
        return {"type": "robber", "hex": best_h, "victim": victim}

    def _want_knight(self, view: View, before_roll: bool) -> bool:
        me = view.seat
        assert me is not None
        if not view.playable("knight"):
            return False
        on_me = any(view.buildings.get(v, (-1, 0))[0] == me for v in HEX_VERTICES[view.robber])
        if on_me and view.layout.resource(view.robber) is not None:
            return True
        if not self.style.knights:
            return False
        mine = view.knights[me]
        top = max(view.knights[s] for s in range(view.n) if s != me)
        if view.army != me and mine + 1 >= 3 and mine + 1 > top:
            return True  # takes the largest army
        return not before_roll and self.rng.random() < 0.35

    # ------------------------------------------------------------------ discarding and answering offers
    def _target_need(self, view: View) -> tuple[int, ...]:
        target = self.target(view)
        return COSTS[target] if target else (0,) * N_RES

    def discard(self, view: View, count: int) -> Action:
        hand = list(view.hand)
        need = self._target_need(view)
        out = [0] * N_RES
        for _ in range(count):
            # drop the card we have the most of beyond what the next building needs
            r = max(range(N_RES), key=lambda i: (hand[i] - need[i], hand[i]) if hand[i] else (-99, 0))
            hand[r] -= 1
            out[r] += 1
        return {"type": "discard", "cards": cards_json(out)}

    def answer(self, view: View) -> Action:
        me = view.seat
        offer = view.offer
        assert me is not None and offer is not None
        # we receive offer.give and pay offer.get
        if any(view.hand[i] < offer.get[i] for i in range(N_RES)):
            return {"type": "respond", "offer": offer.id, "accept": False}
        if view.public_points[offer.seat] >= 8:
            return {"type": "respond", "offer": offer.id, "accept": False}
        need = self._target_need(view)
        missing = [max(0, need[i] - view.hand[i]) for i in range(N_RES)]
        gain = sum(min(offer.give[i], missing[i]) for i in range(N_RES))
        after = [view.hand[i] - offer.get[i] for i in range(N_RES)]
        hurt = sum(max(0, need[i] - after[i]) - missing[i] for i in range(N_RES))
        fair = sum(offer.give) >= sum(offer.get)
        ok = gain > 0 and hurt <= 0 and (fair or gain >= 2)
        if not ok and self.style.noise and self.rng.random() < 0.1 and sum(offer.give) > sum(offer.get):
            ok = True
        return {"type": "respond", "offer": offer.id, "accept": ok}

    # ------------------------------------------------------------------ planning a turn
    def target(self, view: View) -> str | None:
        """What we save for next: a city, a settlement (if there is a corner to reach), a road, or a card."""
        me = view.seat
        assert me is not None
        pieces = view.pieces[me]
        if pieces["city"] and view.city_spots(me) and view.hand[STRAW] + view.hand[STONE] >= 3:
            return "city"
        if pieces["settlement"] and view.settlement_spots(me):
            return "settlement"
        if pieces["city"] and view.city_spots(me):
            return "city"
        if pieces["settlement"] and pieces["road"] and self._road_goal(view) is not None:
            return "road"
        if view.deck_left:
            return "dev"
        if pieces["road"] and view.road_spots(me):
            return "road"
        return None

    def turn(self, view: View) -> Action:
        me = view.seat
        assert me is not None
        if view.offer is not None and view.offer.seat == me:
            accepted = [s for s, a in view.offer.answers.items() if a]
            if accepted:
                return {
                    "type": "trade",
                    "offer": view.offer.id,
                    "with": min(accepted, key=lambda s: view.public_points[s]),
                }
            return {"type": "cancel_offer"}
        if self._offers_turn != view.turn:
            self._offers_turn, self._offers, self._steps = view.turn, 0, 0
            self._tried_before, self._tried = self._tried, set()
        self._steps += 1
        if self._steps > MAX_STEPS:
            return {"type": "end"}
        hand = view.hand
        pieces = view.pieces[me]
        # development cards first: they may open better builds
        dev = self._play_dev(view)
        if dev is not None:
            return dev
        # build whatever we can, best first
        if not self.style.cities_first and pieces["settlement"] and _can(hand, "settlement"):
            spots = view.settlement_spots(me)
            if spots:
                return {"type": "settlement", "vertex": max(spots, key=lambda v: self.vertex_value(view, v))}
        if pieces["city"] and _can(hand, "city"):
            spots = view.city_spots(me)
            if spots:
                return {"type": "city", "vertex": max(spots, key=lambda v: self._city_value(view, v))}
        if pieces["settlement"] and _can(hand, "settlement"):
            spots = view.settlement_spots(me)
            if spots:
                return {"type": "settlement", "vertex": max(spots, key=lambda v: self.vertex_value(view, v))}
        target = self.target(view)
        if target and not _can(hand, target):
            trade = self._bank_trade(view, target)
            if trade is not None:
                return trade
            offer = self._offer(view, target)
            if offer is not None:
                return offer
        if target == "road" and _can(hand, "road"):
            edge = self.road_toward(view)
            if edge is not None:
                return {"type": "road", "edge": edge}
        if _can(hand, "dev") and view.deck_left and target in ("dev", None):
            return {"type": "buy"}
        # spare cards: a card when it doesn't slow the target, else end
        if _can(hand, "dev") and view.deck_left and self._spare_for(view, target, "dev"):
            return {"type": "buy"}
        if (
            pieces["road"]
            and _can(hand, "road")
            and self._spare_for(view, target, "road")
            and (edge := self.road_toward(view)) is not None
            and (target != "settlement" or not view.settlement_spots(me))
        ):
            return {"type": "road", "edge": edge}
        return {"type": "end"}

    def _spare_for(self, view: View, target: str | None, what: str) -> bool:
        if target is None or target == what:
            return True
        need = COSTS[target]
        cost = COSTS[what]
        return all(view.hand[i] - cost[i] >= need[i] for i in range(N_RES)) or sum(view.hand) > 7

    def _city_value(self, view: View, v: int) -> float:
        return sum(
            pips(view.layout.number[h]) * (1.3 if view.layout.resource(h) in (STRAW, STONE) else 1.0)
            for h in VERTEX_HEXES[v]
            if view.layout.resource(h) is not None and h != view.robber
        )

    def _bank_trade(self, view: View, target: str) -> Action | None:
        need = COSTS[target]
        hand = view.hand
        if not self.style.bank and sum(hand) <= 7:
            return None
        rates = view.rates(view.seat)  # type: ignore[arg-type]
        missing = [r for r in range(N_RES) if hand[r] < need[r] and view.bank[r]]
        if not missing:
            return None
        short = sum(max(0, need[r] - hand[r]) for r in range(N_RES))
        # the resource with the most surplus that can pay for one missing card
        best = None
        for r in range(N_RES):
            surplus = hand[r] - need[r]
            if surplus >= rates[r] and (best is None or surplus - rates[r] > hand[best] - need[best] - rates[best]):
                best = r
        if best is None:
            return None
        # don't burn 4 cards for a card when we're still far away, unless the hand is big (the robber threat)
        if rates[best] == 4 and short > 1 and sum(hand) <= 7:
            return None
        get = max(missing, key=lambda r: need[r] - hand[r])
        return {"type": "bank", "give": RESOURCES[best], "get": RESOURCES[get]}

    def _offer(self, view: View, target: str) -> Action | None:
        """A 1:1 swap when one card short, never one already offered this turn or on the turn before."""
        if not self.style.trades or self._offers >= self.style.max_offers:
            return None
        need = COSTS[target]
        hand = view.hand
        missing = [r for r in range(N_RES) if hand[r] < need[r]]
        if len(missing) != 1 or need[missing[0]] - hand[missing[0]] != 1:
            return None
        spare = sorted((r for r in range(N_RES) if hand[r] > need[r]), key=lambda r: hand[r] - need[r], reverse=True)
        for give in spare:
            key = (give, missing[0])
            if key in self._tried or key in self._tried_before:
                continue
            self._tried.add(key)
            self._offers += 1
            return {"type": "offer", "give": {RESOURCES[give]: 1}, "get": {RESOURCES[missing[0]]: 1}}
        return None

    def _play_dev(self, view: View) -> Action | None:
        me = view.seat
        assert me is not None
        if view.dev_played:
            return None
        if self._want_knight(view, before_roll=False):
            return {"type": "knight"}
        target = self.target(view)
        need = COSTS[target] if target else COSTS["city"]
        missing = [max(0, need[i] - view.hand[i]) for i in range(N_RES)]
        if view.playable("plenty") and sum(missing) >= 1:
            picks: list[int] = []
            m = list(missing)
            for _ in range(2):
                options = [r for r in range(N_RES) if m[r] and view.bank[r] > picks.count(r)]
                r = max(options, key=lambda i: m[i]) if options else max(range(N_RES), key=lambda i: view.bank[i])
                picks.append(r)
                m[r] = max(0, m[r] - 1)
            if all(view.bank[r] >= picks.count(r) for r in picks):
                return {"type": "plenty", "resources": [RESOURCES[r] for r in picks]}
        if view.playable("road_building") and self._road_goal(view) is not None and view.pieces[me]["road"] >= 2:
            return {"type": "road_building"}
        if view.playable("monopoly") and view.turn > 8:
            # the resource the rivals produce the most of, among those we need (or any)
            rival = [0] * N_RES
            for s in range(view.n):
                if s != me:
                    for i, p in enumerate(view.production(s)):
                        rival[i] += p
            wanted = [r for r in range(N_RES) if missing[r]] or list(range(N_RES))
            r = max(wanted, key=lambda i: rival[i])
            if rival[r] >= 10:
                return {"type": "monopoly", "resource": RESOURCES[r]}
        return None

    # ------------------------------------------------------------------ roads
    def _road_goal(self, view: View) -> tuple[int, list[int]] | None:
        """The best free corner a few roads away, and the sides of the shortest way there."""
        me = view.seat
        assert me is not None
        starts = set()
        for v in range(N_VERTICES):
            b = view.buildings.get(v)
            if (b is not None and b[0] == me) or (b is None and any(view.roads.get(e) == me for e in VERTEX_EDGES[v])):
                starts.add(v)
        if not starts:
            return None
        prev: dict[int, tuple[int, int] | None] = {v: None for v in starts}
        dist = {v: 0 for v in starts}
        q = deque(starts)
        while q:
            v = q.popleft()
            if dist[v] >= 4:
                continue
            b = view.buildings.get(v)
            if b is not None and b[0] != me:
                continue
            for e in VERTEX_EDGES[v]:
                if e in view.roads:
                    continue
                a, c = EDGES[e]
                n = c if a == v else a
                if n not in dist:
                    dist[n] = dist[v] + 1
                    prev[n] = (v, e)
                    q.append(n)
        best, best_v = 0.0, None
        for v, d in dist.items():
            if d == 0 or not view.free_vertex(v):
                continue
            score = self.vertex_value(view, v) / (1 + 0.6 * d)
            if score > best:
                best, best_v = score, v
        if best_v is None:
            return None
        path = []
        v = best_v
        while prev[v] is not None:
            p, e = prev[v]  # type: ignore[misc]
            path.append(e)
            v = p
        path.reverse()
        return best_v, path

    def road_toward(self, view: View, free: bool = False) -> int | None:
        me = view.seat
        assert me is not None
        spots = view.road_spots(me)
        if not spots:
            return None
        goal = self._road_goal(view)
        if goal is not None and goal[1] and goal[1][0] in spots:
            return goal[1][0]
        if free or goal is None:
            # lengthen the longest road: a side touching the end of our roads
            return max(spots, key=lambda e: self._road_extension(view, e))
        return None

    def _road_extension(self, view: View, e: int) -> float:
        me = view.seat
        trial = dict(view.roads)
        trial[e] = me  # type: ignore[assignment]
        saved = view.roads
        view.roads = trial
        try:
            return view.road_length(me) + self.rng.random() * 0.1  # type: ignore[arg-type]
        finally:
            view.roads = saved


def _can(hand: list[int], what: str) -> bool:
    return all(h >= c for h, c in zip(hand, COSTS[what], strict=True))
