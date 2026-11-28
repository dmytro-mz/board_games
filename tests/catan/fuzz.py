"""A random legal player that tries every kind of action (for the Seafarers stress tests)."""

from __future__ import annotations

import random
from typing import Any

from catan.game.board import RESOURCES
from catan.game.engine import COSTS, Game, Phase, wonder_cost
from catan.game.scenarios import WONDER_INFO


def _can(hand: list[int], cost: tuple[int, ...]) -> bool:
    return all(h >= c for h, c in zip(hand, cost, strict=True))


def _pick(rng: random.Random, n: int, avail: list[int]) -> dict[str, int]:
    out = [0] * 5
    for _ in range(n):
        r = rng.choice([i for i in range(5) if avail[i] > out[i]])
        out[r] += 1
    return {RESOURCES[i]: k for i, k in enumerate(out) if k}


def options(g: Game, seat: int, rng: random.Random) -> list[dict[str, Any]]:
    """Every action (roughly one of each kind) the seat may take now."""
    p = g.players[seat]
    ph = g.phase
    if ph == Phase.DISCARD:
        return [{"type": "discard", "cards": _pick(rng, g.discards[seat], p.hand)}] if seat in g.discards else []
    if ph == Phase.GOLD:
        return [{"type": "gold", "cards": _pick(rng, g.gold_due(seat), g.bank)}] if seat in g.gold else []
    if seat != g.current:
        if g.offer is not None and ph == Phase.MAIN and seat != g.offer.seat and seat not in g.offer.answers:
            ok = _can(p.hand, tuple(g.offer.get))
            return [{"type": "respond", "offer": g.offer.id, "accept": ok and rng.random() < 0.5}]
        return []
    if ph == Phase.SETUP_SETTLEMENT:
        return [{"type": "settlement", "vertex": v} for v in g.settlement_spots(seat, setup=True)]
    if ph == Phase.SETUP_ROAD:
        out = [{"type": "road", "edge": e} for e in g.road_spots(seat, g.setup_vertex)]
        if g.sea and g.key != "pirate_islands":
            out += [{"type": "ship", "edge": e} for e in g.ship_spots(seat, g.setup_vertex)]
        return out
    if ph == Phase.ROLL:
        out: list[dict[str, Any]] = [{"type": "roll"}]
        if g.can_play_dev(seat, "knight"):
            out.append({"type": "knight"})
        return out
    if ph == Phase.ROBBER:
        if g.key == "pirate_islands":
            return [{"type": "steal", "victim": s} for s in g.steal_targets(seat)]
        out = []
        for h, victims in g.robber_targets(seat).items():
            for v in victims or [None]:
                cloth = v is not None and g.key == "cloth" and g.cloth[v] > 0
                cloth = cloth and (not g.players[v].cards or rng.random() < 0.5)
                out.append({"type": "robber", "hex": h, "victim": v, **({"cloth": True} if cloth else {})})
        return out
    if ph == Phase.HARBOR:
        return [{"type": "harbor", "edge": e} for e in g.harbor_spots(seat)]
    if ph == Phase.ROAD_BUILDING:
        out = []
        if p.pieces["road"]:
            out += [{"type": "road", "edge": e} for e in g.road_spots(seat)]
        if p.pieces.get("ship"):
            out += [{"type": "ship", "edge": e} for e in g.ship_spots(seat)]
        return out
    assert ph == Phase.MAIN, ph
    if g.offer is not None and g.offer.seat == seat:
        yes = [s for s, a in g.offer.answers.items() if a]
        return [{"type": "trade", "offer": g.offer.id, "with": yes[0]}] if yes else [{"type": "cancel_offer"}]
    out = [{"type": "end"}]
    hand = p.hand
    if _can(hand, COSTS["road"]) and p.pieces["road"]:
        out += [{"type": "road", "edge": e} for e in g.road_spots(seat)][:6]
    if g.sea and _can(hand, COSTS["ship"]) and p.pieces["ship"]:
        out += [{"type": "ship", "edge": e} for e in g.ship_spots(seat)] * 3
    if _can(hand, COSTS["settlement"]) and p.pieces["settlement"]:
        out += [{"type": "settlement", "vertex": v} for v in g.settlement_spots(seat)] * 6
    if _can(hand, COSTS["city"]) and p.pieces["city"]:
        out += [{"type": "city", "vertex": v} for v in g.city_spots(seat)] * 6
    if _can(hand, COSTS["dev"]) and g.deck:
        out.append({"type": "buy"})
    for e in g.movable_ships(seat)[:2]:
        for t in g.ship_targets(seat, e)[:2]:
            out.append({"type": "move_ship", "from": e, "to": t})
    rates = g.rates(seat)
    for r in range(5):
        if hand[r] >= rates[r]:
            get = rng.choice([x for x in range(5) if x != r])
            if g.bank[get]:
                out += [{"type": "bank", "give": RESOURCES[r], "get": RESOURCES[get]}] * 2
    for kind in ("knight", "road_building", "monopoly"):
        if g.can_play_dev(seat, kind):
            out.append({"type": kind, **({"resource": rng.choice(RESOURCES)} if kind == "monopoly" else {})})
    if g.can_play_dev(seat, "plenty"):
        out.append({"type": "plenty", "resources": _two(rng, g)})
    if g.key == "wonders":
        if g.wonder_of[seat] is None:
            out += [
                {"type": "claim_wonder", "wonder": k}
                for k in WONDER_INFO
                if k not in g.wonders and g.wonder_ready(seat, k, g.points(seat))
            ] * 3
        elif _can(hand, wonder_cost(g.wonder_of[seat])):
            out += [{"type": "build_wonder"}] * 4
    if sum(hand) and rng.random() < 0.05:
        give = rng.choice([i for i in range(5) if hand[i]])
        get = rng.choice([i for i in range(5) if i != give])
        out.append({"type": "offer", "give": {RESOURCES[give]: 1}, "get": {RESOURCES[get]: 1}})
    return out


def _two(rng: random.Random, g: Game) -> list[str]:
    picks = []
    bank = list(g.bank)
    for _ in range(2):
        r = rng.choice([i for i in range(5) if bank[i]])
        bank[r] -= 1
        picks.append(RESOURCES[r])
    return picks


def play_random(g: Game, rng: random.Random, limit: int = 4000) -> int:
    """Random legal steps until the game ends (or the limit); returns the steps taken. Checks every invariant."""
    for i in range(limit):
        if g.over:
            return i
        seats = g.waiting_on()
        if g.offer is not None and g.phase == Phase.MAIN:
            seats = [s for s in range(g.n) if s != g.offer.seat and s not in g.offer.answers] or seats
        seat = seats[0]
        opts = options(g, seat, rng)
        assert opts, (g.key, g.phase, seat)
        g.step(seat, rng.choice(opts))
        g.view(seat)
        g.check()
    return limit
