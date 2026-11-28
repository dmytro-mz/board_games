"""A rule-of-thumb player: values corners by the pips around them, saves up for the next building, trades with the
bank and the table to get there, and sends the robber to the leader. With Seafarers it also sails: routes of roads
and ships to new islands, tokens, villages and fog, gold picks, the pirate, the warship line and the wonders.

`act(view)` answers whatever the game waits for from this seat (`View`: only what the seat may know): a set-up town or
road, the roll (perhaps a knight first), a discard, gold, the robber, a turn's next step, or an answer to an offer.
The room calls it again after every step until the bot ends its turn.
"""

from __future__ import annotations

import random
from collections import deque
from dataclasses import dataclass
from typing import Any

from catan.game.board import FOG, GOLD, RESOURCES, SEA, pips
from catan.game.engine import COSTS, Phase, View, cards_json, wonder_cost
from catan.game.scenarios import WONDER_INFO, WONDER_LEVELS

Action = dict[str, Any]
N_RES = len(RESOURCES)
WOOD, BRICK, SHEEP, STRAW, STONE = range(5)
# How much a pip of each resource is worth at the start (roads and towns need wood and brick first).
EARLY_WEIGHT = (1.15, 1.15, 0.8, 1.0, 0.85)
LATE_WEIGHT = (0.9, 0.9, 0.85, 1.15, 1.2)
MAX_STEPS = 40
STORM_WARSHIPS = 4  # The Pirate Islands: reach the fortress only with this many warships
TOKEN_VALUE = {"vp": 5.0, "dev": 3.0, "harbor": 2.0}


@dataclass
class Style:
    noise: float = 0.0  # random jitter on every valuation (0 = always the best it sees)
    trades: bool = True  # proposes trades to the table
    knights: bool = True  # plays knights for the army, not only to free its own hex
    harbors: bool = True  # values harbours
    max_offers: int = 2  # offers per turn
    bank: bool = True  # trades with the bank to finish a building (else only to shed a hand over seven)
    cities_first: bool = True  # upgrades before settling when both are possible


@dataclass
class Goal:
    """Where the next road or ship heads: the first side to build and what it is."""

    score: float
    piece: str  # road | ship
    edge: int
    length: int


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
        if view.phase == Phase.GOLD:
            return self.gold(view, view.gold_owed[me])
        if view.offer is not None and view.offer.seat != me and me not in view.offer.answers:
            return self.answer(view)
        if view.current != me:
            raise RuntimeError("not my turn")
        match view.phase:
            case Phase.SETUP_SETTLEMENT:
                return {"type": "settlement", "vertex": self.best_start(view)}
            case Phase.SETUP_ROAD:
                return self.setup_route(view)
            case Phase.ROLL:
                if self._want_knight(view, before_roll=True):
                    return {"type": "knight"}
                return {"type": "roll"}
            case Phase.ROBBER:
                return self.robber(view)
            case Phase.ROAD_BUILDING:
                goal = self.route_toward(view, free=True)
                if goal is None:  # should not happen: the card needs room
                    spots = view.road_spots(me) or view.ship_spots(me)
                    return {"type": "road" if view.road_spots(me) else "ship", "edge": spots[0]}
                return {"type": goal.piece, "edge": goal.edge}
            case Phase.HARBOR:
                return {"type": "harbor", "edge": self.harbor_spot(view)}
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
        """Pips around the corner, weighted by resource, with a bonus for resources we don't produce yet, harbours,
        gold, new islands and the fog next door."""
        me = view.seat
        assert me is not None
        have = have if have is not None else view.production(me)
        w = self._weights(view)
        total = 0.0
        new_kinds = set()
        geo = view.geo
        for h in geo.vertex_hexes[v]:
            t = view.terrain[h]
            if t == FOG:
                total += 1.8  # something lies there
                continue
            p = pips(view.number[h]) * (0.4 if h == view.robber else 1.0)
            if t == GOLD:
                total += p * 1.25
                continue
            r = view.resource(h)
            if r is None:
                continue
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
                    have[r] + sum(pips(view.number[h]) for h in geo.vertex_hexes[v] if view.resource(h) == r)
                )
        total += self._bonus_value(view, v)
        return total * self._jitter()

    def _bonus_value(self, view: View, v: int) -> float:
        r = view.rules
        me = view.seat
        assert me is not None
        if r is None or view.phase == Phase.SETUP_SETTLEMENT:
            return 0.0
        out = 0.0
        if r.bonus:
            for g in view.regions_of(v):
                if g in view.claimed[me]:
                    continue
                if (r.bonus_mode == "small" and g != 0) or (r.bonus_mode == "foreign" and g not in view.home[me]):
                    out += 3.5 * r.bonus
                    break
        if r.key == "wonders" and view.wonder_of[me] is None:
            free = [k for k in WONDER_INFO if k not in view.wonders]
            if any(v in view.layout.extra[k] for k in ("bridge", "wall") if k in free):
                out += 2.5
        return out

    def best_start(self, view: View) -> int:
        me = view.seat
        assert me is not None
        have = view.production(me)
        spots = view.settlement_spots(me, setup=True)
        return max(spots, key=lambda v: self.vertex_value(view, v, have))

    def setup_route(self, view: View) -> Action:
        """The side of the new town that heads towards the best free corner two steps away (a ship if that way is
        the sea)."""
        me = view.seat
        assert me is not None and view.setup_vertex is not None
        start = view.setup_vertex
        options = [("road", e) for e in view.road_spots(me, start)]
        if view.sea and view.key != "pirate_islands":
            options += [("ship", e) for e in view.ship_spots(me, start)]
        best, best_opt = -1.0, None
        for piece, e in options:
            mid = view.other_end(e, start)
            score = 0.0
            for n in view.geo.vertex_neighbors[mid]:
                if n != start and view.free_vertex(n) and view.may_settle(me, n, False):
                    score = max(score, self.vertex_value(view, n))
            if piece == "ship":
                score = score * 0.85 + 0.6  # a ship opens the sea, a road is cheaper to extend
            if score > best:
                best, best_opt = score, (piece, e)
        assert best_opt is not None
        return {"type": best_opt[0], "edge": best_opt[1]}

    def gold(self, view: View, count: int) -> Action:
        """Take what the next building lacks, then what we produce least of."""
        need = self._target_need(view)
        have = view.production(view.seat)  # type: ignore[arg-type]
        hand = list(view.hand)
        bank = list(view.bank)
        out = [0] * N_RES
        for _ in range(count):
            options = [r for r in range(N_RES) if bank[r] > 0]
            r = max(options, key=lambda i: (need[i] - hand[i] > 0, need[i] - hand[i], -have[i]))
            out[r] += 1
            hand[r] += 1
            bank[r] -= 1
        return {"type": "gold", "cards": cards_json(out)}

    def harbor_spot(self, view: View) -> int:
        me = view.seat
        kind = view.held[me][0] if me is not None and view.held[me] else "any"
        have = view.production(me)  # type: ignore[arg-type]

        def score(e: int) -> float:
            if kind == "any":
                return 1.0 + self.rng.random() * 0.1
            return have[RESOURCES.index(kind)] + self.rng.random() * 0.1

        return max(view.harbor_options, key=score)

    # ------------------------------------------------------------------ the robber and the pirate
    def robber(self, view: View) -> Action:
        me = view.seat
        assert me is not None
        leader_pts = [view.public_points[s] + (0.5 * view.dev_counts[s]) for s in range(view.n)]
        if view.key == "pirate_islands":
            victims = view.steal_targets(me)
            return {"type": "steal", "victim": max(victims, key=lambda s: (leader_pts[s], view.card_counts[s]))}
        targets = view.robber_targets(me)
        best, best_h = -1e9, None
        for h, victims in targets.items():
            if view.terrain[h] == SEA:
                owners = [view.ships[e] for e in view.geo.hex_edges[h] if e in view.ships]
                score = sum(-2.0 if s == me else 0.6 * (1 + 0.25 * leader_pts[s]) for s in owners)
                score += 1.5 if victims else 0
            elif view.resource(h) is None and view.terrain[h] != GOLD:
                score = -1.0
            else:
                score = 0.0
                for v in view.geo.hex_vertices[h]:
                    b = view.buildings.get(v)
                    if b is None:
                        continue
                    s, k = b
                    p = pips(view.number[h]) * k
                    score += -3 * p if s == me else p * (1 + 0.25 * leader_pts[s])
                score += 1.5 if victims else 0
            score *= self._jitter()
            if score > best:
                best, best_h = score, h
        assert best_h is not None
        victims = targets[best_h]
        victim = max(victims, key=lambda s: (view.public_points[s], view.card_counts[s])) if victims else None
        action: Action = {"type": "robber", "hex": best_h, "victim": victim}
        cloth = victim is not None and view.key == "cloth" and view.cloth[victim] > 0
        if cloth and (view.card_counts[victim] == 0 or view.cloth[victim] % 2 == 0):  # type: ignore[index]
            action["cloth"] = True  # breaks a pair of theirs, or the only thing to take
        return action

    def _want_knight(self, view: View, before_roll: bool) -> bool:
        me = view.seat
        assert me is not None
        if not view.playable("knight"):
            return False
        if view.key == "pirate_islands":
            return True  # every knight is a warship
        if view.robber is not None:
            on_me = any(view.buildings.get(v, (-1, 0))[0] == me for v in view.geo.hex_vertices[view.robber])
            if on_me and view.number[view.robber]:
                return True
        if not self.style.knights:
            return False
        mine = view.knights[me]
        top = max(view.knights[s] for s in range(view.n) if s != me)
        if view.army != me and mine + 1 >= 3 and mine + 1 > top and (view.rules is None or view.rules.army):
            return True  # takes the largest army
        return not before_roll and self.rng.random() < 0.35

    # ------------------------------------------------------------------ discarding and answering offers
    def _target_need(self, view: View) -> tuple[int, ...]:
        target = self.target(view)
        if target == "wonder":
            key = view.wonder_of[view.seat]  # type: ignore[index]
            return wonder_cost(key) if key else (0,) * N_RES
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
        goal = view.rules.win if view.rules else 10
        if view.public_points[offer.seat] >= goal - 2:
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
        """What we save for next: a wonder level, a city, a settlement (if there is a corner to reach), a road or
        ship, or a card."""
        me = view.seat
        assert me is not None
        pieces = view.pieces[me]
        building = view.wonder_of[me] is not None and view.wonder_level[me] < WONDER_LEVELS
        if building and (view.wonder_level[me] or view.public_points[me] >= 5):
            return "wonder"
        sailing = view.key == "pirate_islands" and view.fortress.get(me) and pieces.get("ship")
        if sailing and view.ship_spots(me) and self._line_ready(view):
            return "ship"
        if sailing and view.deck_left and not self._line_ready(view):
            return "dev"  # the line waits at the fortress for warships: knights arm them
        if pieces["city"] and view.city_spots(me) and view.hand[STRAW] + view.hand[STONE] >= 3:
            return "city"
        if pieces["settlement"] and view.settlement_spots(me):
            return "settlement"
        if view.sea and pieces["settlement"]:
            # at sea the next town is a voyage away: head out before saving for a city
            goal = self._route_goal(view)
            if goal is not None and goal.score >= 1.5:
                return goal.piece
        if pieces["city"] and view.city_spots(me):
            return "city"
        goal = self._route_goal(view)
        if goal is not None and (pieces["settlement"] or goal.score >= 2.5):
            return goal.piece
        if view.deck_left:
            return "dev"
        if pieces["road"] and view.road_spots(me):
            return "road"
        return None

    def _line_ready(self, view: View) -> bool:
        """The Pirate Islands: build on, unless the next ship would reach the fortress without enough warships."""
        me = view.seat
        assert me is not None
        fort = view.fortress[me][0]
        mine = sum(1 for e in view.lines[me] if e in view.warships)
        if mine >= STORM_WARSHIPS:
            return True
        end = view.line_end(me)
        return all(view.other_end(e, end) != fort for e in view.ship_spots(me)) if end is not None else False

    def _cost(self, view: View, what: str) -> tuple[int, ...]:
        if what == "wonder":
            key = view.wonder_of[view.seat]  # type: ignore[index]
            return wonder_cost(key) if key else (99,) * N_RES
        return COSTS[what]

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
        if view.key == "wonders":
            claim = self._claim(view)
            if claim is not None:
                return claim
            key = view.wonder_of[me]
            ready = key and view.wonder_level[me] < WONDER_LEVELS and _can(hand, wonder_cost(key))
            if ready and (self.target(view) == "wonder" or sum(hand) > 9):
                return {"type": "build_wonder"}
        # build whatever we can, best first
        if not self.style.cities_first and pieces["settlement"] and _can(hand, COSTS["settlement"]):
            spots = view.settlement_spots(me)
            if spots:
                return {"type": "settlement", "vertex": max(spots, key=lambda v: self.vertex_value(view, v))}
        if pieces["city"] and _can(hand, COSTS["city"]):
            spots = view.city_spots(me)
            if spots:
                return {"type": "city", "vertex": max(spots, key=lambda v: self._city_value(view, v))}
        if pieces["settlement"] and _can(hand, COSTS["settlement"]):
            spots = view.settlement_spots(me)
            if spots:
                return {"type": "settlement", "vertex": max(spots, key=lambda v: self.vertex_value(view, v))}
        target = self.target(view)
        if target and not _can(hand, self._cost(view, target)):
            trade = self._bank_trade(view, target)
            if trade is not None:
                return trade
            offer = self._offer(view, target)
            if offer is not None:
                return offer
        if target in ("road", "ship") and _can(hand, COSTS[target]):
            goal = self.route_toward(view)
            if goal is not None and goal.piece == target:
                return {"type": goal.piece, "edge": goal.edge}
        if target == "wonder" and view.wonder_of[me] and _can(hand, self._cost(view, "wonder")):
            return {"type": "build_wonder"}
        if _can(hand, COSTS["dev"]) and view.deck_left and target in ("dev", None):
            return {"type": "buy"}
        # spare cards: a card when it doesn't slow the target, else end
        if _can(hand, COSTS["dev"]) and view.deck_left and self._spare_for(view, target, "dev"):
            return {"type": "buy"}
        goal = self.route_toward(view)
        if (
            goal is not None
            and pieces.get(goal.piece)
            and _can(hand, COSTS[goal.piece])
            and self._spare_for(view, target, goal.piece)
            and (target != "settlement" or not view.settlement_spots(me))
        ):
            return {"type": goal.piece, "edge": goal.edge}
        return {"type": "end"}

    def _claim(self, view: View) -> Action | None:
        me = view.seat
        assert me is not None
        if view.wonder_of[me] is not None:
            return None
        ready = [k for k in WONDER_INFO if k not in view.wonders and view.wonder_ready(me, k, view.points)]
        if not ready:
            return None
        have = view.production(me)
        best = max(ready, key=lambda k: sum(have[i] * c for i, c in enumerate(wonder_cost(k))))
        return {"type": "claim_wonder", "wonder": best}

    def _spare_for(self, view: View, target: str | None, what: str) -> bool:
        if target is None or target == what:
            return True
        need = self._cost(view, target)
        cost = COSTS[what]
        return all(view.hand[i] - cost[i] >= need[i] for i in range(N_RES)) or sum(view.hand) > 7

    def _city_value(self, view: View, v: int) -> float:
        return sum(
            pips(view.number[h]) * (1.3 if view.resource(h) in (STRAW, STONE) else 1.0)
            for h in view.geo.vertex_hexes[v]
            if (view.resource(h) is not None or view.terrain[h] == GOLD) and h != view.robber
        )

    def _bank_trade(self, view: View, target: str) -> Action | None:
        need = self._cost(view, target)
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
        need = self._cost(view, target)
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
        need = self._cost(view, target) if target else COSTS["city"]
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
        pieces = view.pieces[me]
        two = pieces["road"] + pieces.get("ship", 0) >= 2
        if two and view.playable("road_building") and self._route_goal(view) is not None:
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

    # ------------------------------------------------------------------ roads and ships
    def _route_goal(self, view: View) -> Goal | None:
        """The best free corner (or token, village, fogged hex) a few roads or ships away, and the first side of the
        shortest way there. Roads and ships only meet at our own towns."""
        me = view.seat
        assert me is not None
        geo = view.geo
        pieces = view.pieces[me]
        if view.key == "pirate_islands":
            spots = view.ship_spots(me) if pieces.get("ship") and view.fortress.get(me) else []
            if spots and self._line_ready(view):
                return Goal(6.0, "ship", spots[0], 1)
            # roads on the main island
            pieces = {**pieces, "ship": 0}
        modes = []
        if pieces["road"]:
            modes.append("road")
        if view.sea and pieces.get("ship") and view.key != "pirate_islands":
            modes.append("ship")
        if not modes:
            return None
        starts: list[tuple[int, str]] = []
        for v in range(geo.n_vertices):
            if view.blocked(v, me):
                continue
            b = view.buildings.get(v)
            for m in modes:
                own = view.roads if m == "road" else view.ships
                if b is not None or any(own.get(e) == me for e in geo.vertex_edges[v]):
                    starts.append((v, m))
        if not starts:
            return None
        depth = 6 if view.sea else 4
        first: dict[tuple[int, str], tuple[int, int] | None] = {s: None for s in starts}  # (edge, length)
        q = deque(starts)
        goals: list[Goal] = []
        while q:
            v, m = q.popleft()
            info = first[(v, m)]
            d = 0 if info is None else info[1]
            if d >= depth or (d and view.blocked(v, me)):
                continue
            for e in geo.vertex_edges[v]:
                if view.occupied(e):
                    continue
                if m == "road" and not view.land_edge(e):
                    continue
                if m == "ship" and (not view.sea_edge(e) or view.pirate_edge(e)):
                    continue
                f = e if info is None else info[0]
                if m == "ship":
                    tok = view.tokens.get(e)
                    if tok is not None:
                        goals.append(Goal(TOKEN_VALUE[tok[0]] / (1 + 0.5 * d), "ship", f, d + 1))
                w = view.other_end(e, v)
                if (w, m) not in first:
                    first[(w, m)] = (f, d + 1)
                    q.append((w, m))
        for (v, m), info in first.items():
            if info is None:
                continue
            f, d = info
            score = 0.0
            if view.free_vertex(v) and view.may_settle(me, v, False):
                score = self.vertex_value(view, v) / (1 + 0.6 * d)
            if view.fog_left and any(view.terrain[h] == FOG for h in geo.vertex_hexes[v]):
                score = max(score, 3.0 / (1 + 0.5 * d))
            for i, village in enumerate(view.villages):
                if village[0] == v and m == "ship" and i not in view.trade[me] and village[2]:
                    score = max(score, (4.0 + pips(village[1]) * 0.5) / (1 + 0.4 * d))
            if score > 0:
                goals.append(Goal(score, m, f, d))
        if not goals:
            return None
        return max(goals, key=lambda g: (g.score, -g.length))

    def route_toward(self, view: View, free: bool = False) -> Goal | None:
        me = view.seat
        assert me is not None
        goal = self._route_goal(view)
        if goal is not None:
            return goal
        if not free:
            return None
        # lengthen the longest route: a side touching the end of our roads (or ships)
        spots = [("road", e) for e in view.road_spots(me)] if view.pieces[me]["road"] else []
        if view.pieces[me].get("ship"):
            spots += [("ship", e) for e in view.ship_spots(me)]
        if not spots:
            return None
        piece, e = max(spots, key=lambda pe: self._road_extension(view, pe[1], pe[0]))
        return Goal(0.0, piece, e, 1)

    def _road_extension(self, view: View, e: int, piece: str = "road") -> float:
        me = view.seat
        assert me is not None
        own = view.roads if piece == "road" else view.ships
        own[e] = me
        try:
            return view.road_length(me) + self.rng.random() * 0.1
        finally:
            del own[e]


def _can(hand: list[int], cost: tuple[int, ...]) -> bool:
    return all(h >= c for h, c in zip(hand, cost, strict=True))
