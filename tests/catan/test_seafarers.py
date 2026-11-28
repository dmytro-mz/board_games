"""Seafarers: the maps, ships, the pirate, gold, fog, island bonuses and each scenario's own rules."""

from __future__ import annotations

import copy
import random
from collections import Counter

import pytest

from catan.bots import make_bot
from catan.game.board import FOG, GOLD, RESOURCES, SEA
from catan.game.engine import CITY, SETTLEMENT, DevCard, Game, IllegalMove, Phase
from catan.game.scenarios import SCENARIOS, build, frame, parse
from catan.runner import play_game
from tests.catan.fuzz import play_random

# The component lists printed with each map: (sea, gold, hills, forest, pasture, fields, mountains, desert, fog).
COUNTS = {
    ("new_shores", 3): (13, 2, 4, 3, 5, 4, 4, 0),
    ("new_shores", 4): (14, 2, 5, 5, 5, 5, 5, 1),
    ("four_islands", 3): (15, 0, 4, 4, 4, 4, 4, 0),
    ("four_islands", 4): (12, 0, 4, 5, 5, 5, 4, 0),
    ("desert", 3): (10, 2, 3, 5, 4, 4, 4, 3),
    ("desert", 4): (12, 2, 5, 5, 5, 5, 5, 3),
    ("forgotten_tribe", 4): (19, 2, 5, 5, 5, 5, 5, 3),
    ("pirate_islands", 4): (19, 2, 5, 5, 5, 5, 5, 3),
    ("wonders", 4): (19, 2, 5, 5, 5, 5, 5, 3),
}
TERRAINS = (SEA, GOLD, "hills", "forest", "pasture", "fields", "mountains", "desert")


def hand(**cards: int) -> list[int]:
    return [cards.get(r, 0) for r in RESOURCES]


def give(game: Game, seat: int, **cards: int) -> None:
    for r, n in cards.items():
        i = RESOURCES.index(r)
        game.bank[i] -= n
        game.players[seat].hand[i] += n


def to_main(g: Game) -> Game:
    """Play the set-up with bots, then empty every hand and stand in seat 0's main phase."""
    bots = [make_bot("governor", s) for s in range(g.n)]
    while g.phase in (Phase.SETUP_SETTLEMENT, Phase.SETUP_ROAD, Phase.GOLD):
        seat = g.waiting_on()[0]
        g.step(seat, bots[seat].act(g.view(seat)))
    for p in g.players:
        for i in range(5):
            g.bank[i] += p.hand[i]
            p.hand[i] = 0
    g.phase = Phase.MAIN
    g.rolled = True
    return g


def sailor(g: Game) -> int:
    """A seat with somewhere on the open sea to put a ship (seat 0 gets a coastal town if nobody has one); it
    becomes the player on turn."""

    def open_sea(e: int) -> bool:
        return any(g.terrain[h] == SEA for h in g.geo.edge_hexes[e])

    seat = next((s for s in range(g.n) if any(open_sea(e) for e in g.ship_spots(s))), None)
    if seat is None:
        seat = 0
        v = next(
            v
            for v in range(g.geo.n_vertices)
            if g.free_vertex(v)
            and g.land_vertex(v)
            and any(open_sea(e) and not g.occupied(e) for e in g.geo.vertex_edges[v])
        )
        place(g, seat, v)
    g.current = seat
    return seat


def place(g: Game, seat: int, v: int, kind: int = SETTLEMENT) -> None:
    g.buildings[v] = (seat, kind)
    g.players[seat].pieces["settlement" if kind == SETTLEMENT else "city"] -= 1


def sea_path(g: Game, end: int, length: int) -> list[int]:
    """Sea sides forming a simple line of `length` sides that ends at corner `end` (listed from its far start)."""

    def walk(v: int, path: list[int], seen: set[int]) -> list[int] | None:
        if len(path) == length:
            return path
        for e in g.geo.vertex_edges[v]:
            w = g.other_end(e, v)
            if w in seen or not g.sea_edge(e) or g.occupied(e) or w in g.buildings:
                continue
            got = walk(w, [*path, e], seen | {w})
            if got:
                return got
        return None

    path = walk(end, [], {end})
    assert path is not None
    return path[::-1]


def unchanged(game: Game, action: dict, seat: int = 0) -> None:
    before = copy.deepcopy({k: v for k, v in game.__dict__.items() if k != "rng"})
    with pytest.raises(IllegalMove):
        game.step(seat, action)
    for k in before:
        assert before[k] == game.__dict__[k], k


# ---------------------------------------------------------------------- maps
def test_frames() -> None:
    assert [len(frame(n)) for n in (4, 5, 6)] == [35, 42, 49]


@pytest.mark.parametrize(("key", "n"), list(COUNTS))
def test_printed_maps_match_their_component_lists(key: str, n: int) -> None:
    spec = SCENARIOS[key].maps[n]
    cells = parse(spec.rows, spec.n)
    got = Counter(c.terrain for c in cells.values())
    assert tuple(got[t] for t in TERRAINS) == COUNTS[(key, n)]


@pytest.mark.parametrize("key", list(SCENARIOS))
@pytest.mark.parametrize("n", [3, 4])
@pytest.mark.parametrize("variable", [False, True])
def test_every_map_builds_and_keeps_its_rules(key: str, n: int, variable: bool) -> None:
    sc = SCENARIOS[key]
    for seed in range(4):
        lay = build(key, n, variable and sc.variant is not None, random.Random(seed))
        geo = lay.geo
        land = [h for h in range(geo.n_hexes) if lay.terrain[h] not in (SEA, FOG)]
        for h in range(geo.n_hexes):
            if lay.terrain[h] in (SEA, FOG, "desert"):
                assert lay.number[h] == 0
        # harbours sit on coast sides with land on one side, never two on one corner
        corners = [v for e, _ in lay.harbors for v in geo.edges[e]]
        assert len(corners) == len(set(corners))
        for e, _ in lay.harbors:
            hs = geo.edge_hexes[e]
            assert any(h in land for h in hs) and (len(hs) == 1 or any(lay.terrain[h] == SEA for h in hs))
        if lay.robber_start is not None:
            assert lay.robber_start in land
        if lay.pirate is not None:
            assert lay.terrain[lay.pirate] == SEA
        variant = sc.variant_for(n)
        if variable and variant is not None:
            for h in land:
                num = lay.number[h]
                if variant.no_red_touch and num in (6, 8):
                    assert all(lay.number[x] not in (6, 8) for x in geo.hex_neighbors[h])
                if lay.terrain[h] in variant.no_low_on:
                    assert num not in (2, 3, 11, 12)
                if variant.no_red_on_gold and lay.terrain[h] == GOLD:
                    assert num not in (6, 8)


def test_variable_maps_differ_and_fixed_maps_do_not() -> None:
    a, b = build("new_shores", 4, True, random.Random(1)), build("new_shores", 4, True, random.Random(2))
    assert a.terrain != b.terrain or a.number != b.number
    assert build("new_shores", 4, False, random.Random(1)) == build("new_shores", 4, False, random.Random(2))


def test_new_world_has_islands_and_ten_harbours() -> None:
    for seed in range(10):
        lay = build("new_world", 4, False, random.Random(seed))
        assert len(lay.harbors) == 10 and max(lay.region) >= 1
        assert Counter(lay.terrain)[SEA] == 19


def test_small_islands_and_regions() -> None:
    g = Game(4, scenario="new_shores", seed=1)
    assert len(g.small) == 0  # every New Shores island has numbers
    assert sorted(set(g.layout.region) - {-1}) == [0, 1, 2, 3]
    cloth = Game(4, scenario="cloth", seed=1)
    assert len(cloth.small) == 4  # the villages' islands carry no numbers of their own


# ---------------------------------------------------------------------- set-up
def test_new_shores_starts_on_the_main_island_and_may_start_with_a_ship() -> None:
    g = Game(4, scenario="new_shores", seed=2)
    spots = g.settlement_spots(0, setup=True)
    assert spots and all(g.regions_of(v) == {0} for v in spots)
    coastal = next(v for v in spots if g.ship_spots(0, v))
    g.step(0, {"type": "settlement", "vertex": coastal})
    e = g.ship_spots(0, coastal)[0]
    g.step(0, {"type": "ship", "edge": e})
    assert g.ships == {e: 0} and g.players[0].pieces["ship"] == 14
    g.check()


def test_cloth_places_three_settlements_and_only_the_third_pays() -> None:
    g = Game(3, scenario="cloth", seed=3)
    bots = [make_bot("governor", s) for s in range(3)]
    paid = []
    while g.phase in (Phase.SETUP_SETTLEMENT, Phase.SETUP_ROAD, Phase.GOLD):
        seat = g.waiting_on()[0]
        for ev in g.step(seat, bots[seat].act(g.view(seat))):
            if ev["kind"] == "build" and ev["piece"] == "settlement":
                paid.append("income" in ev)
    assert paid == [False] * 6 + [True] * 3
    assert all(sum(1 for s, _ in g.buildings.values() if s == seat) == 3 for seat in range(3))
    assert not any(g.regions_of(v) & g.small for v in g.buildings)


def test_pirate_islands_starts_with_a_town_a_ship_and_a_fortress() -> None:
    g = Game(4, scenario="pirate_islands", seed=1)
    assert g.robber is None and g.pirate is not None
    assert len(g.buildings) == 4 and len(g.ships) == 4 and len(g.fortress) == 4
    assert "victory" not in g.deck and g.deck.count("knight") == 19
    assert "victory" not in Game(3, scenario="pirate_islands", seed=1).deck
    g.check()


# ---------------------------------------------------------------------- ships
def test_ships_need_sea_and_a_link_to_a_town_or_ship_not_a_road() -> None:
    g = to_main(Game(4, scenario="new_shores", seed=4))
    me = sailor(g)
    give(g, me, wood=5, sheep=5)
    spots = g.ship_spots(me)
    assert spots and all(g.sea_edge(e) for e in spots)
    for e in spots:
        a, b = g.geo.edges[e]
        assert any(g.buildings.get(v, (-1, 0))[0] == me for v in (a, b)) or any(
            g.ships.get(x) == me for v in (a, b) for x in g.geo.vertex_edges[v]
        )
    inland = next(e for e in range(g.geo.n_edges) if not g.sea_edge(e))
    unchanged(g, {"type": "ship", "edge": inland}, me)
    g.step(me, {"type": "ship", "edge": spots[0]})
    assert g.players[me].hand == hand(wood=4, sheep=4)
    # the end of a road that touches no town of ours is no place for a ship
    for e, s in g.roads.items():
        for v in g.geo.edges[e]:
            if s == me and v not in g.buildings and not any(g.ships.get(x) == me for x in g.geo.vertex_edges[v]):
                assert not set(g.geo.vertex_edges[v]) & set(g.ship_spots(me))
    g.check()


def test_no_new_ship_next_to_the_pirate() -> None:
    g = to_main(Game(4, scenario="new_shores", seed=4))
    me = sailor(g)
    e = next(e for e in g.ship_spots(me) if any(g.terrain[h] == SEA for h in g.geo.edge_hexes[e]))
    sea = next(h for h in g.geo.edge_hexes[e] if g.terrain[h] == SEA)
    g.pirate = sea
    assert e not in g.ship_spots(me)


def test_moving_a_ship() -> None:
    g = to_main(Game(4, scenario="four_islands", seed=1))
    me = sailor(g)
    give(g, me, wood=3, sheep=3)
    first = g.ship_spots(me)[0]
    g.step(me, {"type": "ship", "edge": first})
    assert first not in g.movable_ships(me), "not on the turn it was built"
    g.new_ships = set()
    assert first in g.movable_ships(me)
    target = g.ship_targets(me, first)[0]
    g.step(me, {"type": "move_ship", "from": first, "to": target})
    assert first not in g.ships and g.ships[target] == me and g.ship_moved
    g.new_ships = set()
    unchanged(g, {"type": "move_ship", "from": target, "to": first}, me)  # one move per turn
    g.check()


def test_a_ship_between_two_of_your_towns_is_fixed() -> None:
    g = to_main(Game(4, scenario="four_islands", seed=1))
    me = sailor(g)
    give(g, me, wood=9, sheep=9)
    e = g.ship_spots(me)[0]
    g.step(me, {"type": "ship", "edge": e})
    g.new_ships = set()
    assert e in g.movable_ships(me)
    a, b = g.geo.edges[e]
    place(g, me, b if a in g.buildings else a)  # a town at the open end closes the line
    assert e not in g.movable_ships(me)


def test_longest_route_joins_roads_and_ships_only_at_a_town() -> None:
    g = to_main(Game(4, scenario="new_shores", seed=5))
    g.roads, g.ships, g.buildings = {}, {}, {}
    # a corner on the coast: an inland side (roads only) and a shore side (ships too)
    v = next(
        v
        for v in range(g.geo.n_vertices)
        if any(g.land_edge(e) and not g.sea_edge(e) for e in g.geo.vertex_edges[v])
        and any(g.sea_edge(e) for e in g.geo.vertex_edges[v])
    )
    road = next(e for e in g.geo.vertex_edges[v] if g.land_edge(e) and not g.sea_edge(e))
    ship = next(e for e in g.geo.vertex_edges[v] if g.sea_edge(e))
    g.roads[road] = 0
    g.ships[ship] = 0
    assert g.road_length(0) == 1
    g.buildings[v] = (0, SETTLEMENT)
    assert g.road_length(0) == 2


def test_road_building_may_build_ships() -> None:
    g = to_main(Game(4, scenario="new_shores", seed=6))
    me = sailor(g)
    g.players[me].devs.append(DevCard("road_building", 0))
    g.deck.remove("road_building")
    g.turn = 3
    g.step(me, {"type": "road_building"})
    e = g.ship_spots(me)[0]
    g.step(me, {"type": "ship", "edge": e})
    assert g.phase == Phase.ROAD_BUILDING and g.players[me].hand == hand()
    g.check()


# ---------------------------------------------------------------------- gold, the pirate, fog
def test_gold_fields_pay_a_free_choice() -> None:
    g = to_main(Game(4, scenario="new_shores", seed=7))
    gold = next(h for h in range(g.geo.n_hexes) if g.terrain[h] == GOLD)
    v = g.geo.hex_vertices[gold][0]
    for p in g.players:
        p.pieces.update(settlement=5, city=4, road=15, ship=15)
    g.buildings, g.roads, g.ships = {}, {}, {}
    place(g, 1, v, CITY)
    g.robber = next(h for h in range(g.geo.n_hexes) if g.is_land(h) and h != gold)
    g.phase, g.rolled, g.dice = Phase.ROLL, False, None
    g.rng = random.Random(0)
    while True:
        g.rng.seed(random.random())
        state = g.rng.getstate()
        a, b = g.rng.randint(1, 6), g.rng.randint(1, 6)
        if a + b == g.number[gold]:
            g.rng.setstate(state)
            break
    g.step(0, {"type": "roll"})
    assert g.phase == Phase.GOLD and g.gold == {1: 2}
    unchanged(g, {"type": "gold", "cards": {"stone": 1}}, seat=1)  # exactly two
    g.step(1, {"type": "gold", "cards": {"stone": 1, "wood": 1}})
    assert g.phase == Phase.MAIN and g.players[1].hand == hand(stone=1, wood=1)
    g.check()


def test_the_pirate_robs_ships_and_blocks_nothing_on_land() -> None:
    g = to_main(Game(4, scenario="new_shores", seed=8))
    me = sailor(g)
    rival = (me + 1) % 4
    give(g, rival, wood=2)
    e = next(e for e in g.ship_spots(me) if any(g.terrain[h] == SEA for h in g.geo.edge_hexes[e]))
    g.ships[e] = rival
    g.players[rival].pieces["ship"] -= 1
    sea = next(h for h in g.geo.edge_hexes[e] if g.terrain[h] == SEA)
    g.phase = Phase.ROBBER
    targets = g.robber_targets(me)
    assert sea in targets and rival in targets[sea]
    robber = g.robber
    g.step(me, {"type": "robber", "hex": sea, "victim": rival})
    assert g.pirate == sea and g.robber == robber
    assert g.players[me].hand == hand(wood=1)  # (the rival's ship stands loose here: no `check`)


def test_fog_reveals_and_pays() -> None:
    g = to_main(Game(4, scenario="fog_islands", seed=9))
    give(g, 0, wood=9, sheep=9, brick=9)
    fogged = sum(1 for t in g.terrain if t == FOG)
    found = []
    for _ in range(12):
        spots = g.ship_spots(0) + g.road_spots(0)
        if not spots:
            break
        e = max(spots, key=lambda x: sum(g.terrain[h] == FOG for v in g.geo.edges[x] for h in g.geo.vertex_hexes[v]))
        kind = "ship" if e in g.ship_spots(0) else "road"
        found += [ev for ev in g.step(0, {"type": kind, "edge": e}) if ev["kind"] == "discover"]
        if g.phase == Phase.GOLD:
            g.step(0, {"type": "gold", "cards": {"wood": g.gold_due(0)}})
        if found:
            break
    assert found, "a road or ship next to the fog turns a hex over"
    ev = found[0]
    assert g.terrain[ev["hex"]] == ev["terrain"] != FOG
    assert sum(1 for t in g.terrain if t == FOG) == fogged - len(found)
    assert (ev["number"] > 0) == (ev["terrain"] != SEA)
    g.check()
    # the view never shows what is still face down
    v = g.view(1)
    assert v.fog_left == len(g.fog_stack) and not hasattr(v, "fog_stack")


# ---------------------------------------------------------------------- island bonuses
def test_first_settlement_on_a_new_island_scores() -> None:
    g = to_main(Game(4, scenario="new_shores", seed=10))
    v = next(v for v in range(g.geo.n_vertices) if g.regions_of(v) == {2} and g.free_vertex(v))
    g.ships[next(e for e in g.geo.vertex_edges[v] if g.sea_edge(e))] = 0
    give(g, 0, wood=2, brick=2, sheep=2, straw=2)
    before = g.public_points(0)
    events = g.step(0, {"type": "settlement", "vertex": v})
    assert any(e["kind"] == "bonus" and e["points"] == 2 for e in events)
    assert g.public_points(0) == before + 3
    v2 = next(x for x in range(g.geo.n_vertices) if g.regions_of(x) == {2} and g.free_vertex(x))
    g.ships[next(e for e in g.geo.vertex_edges[v2] if g.sea_edge(e) and e not in g.ships)] = 0
    events = g.step(0, {"type": "settlement", "vertex": v2})
    assert not any(e["kind"] == "bonus" for e in events), "once per island"


def test_four_islands_bonus_is_for_islands_other_than_home() -> None:
    g = to_main(Game(4, scenario="four_islands", seed=11))
    home = g.home[0]
    assert home
    v = next(v for v in range(g.geo.n_vertices) if g.regions_of(v) and g.regions_of(v) <= home and g.free_vertex(v))
    g.roads[next(e for e in g.geo.vertex_edges[v] if g.land_edge(e))] = 0
    g.players[0].pieces["road"] -= 1
    give(g, 0, wood=1, brick=1, sheep=1, straw=1)
    assert not any(e["kind"] == "bonus" for e in g.step(0, {"type": "settlement", "vertex": v}))


# ---------------------------------------------------------------------- scenario rules
def test_forgotten_tribe_tokens_go_to_the_ship() -> None:
    g = to_main(Game(4, scenario="forgotten_tribe", seed=12))
    e = next(e for e, t in g.tokens.items() if t[0] == "vp")
    a, _ = g.geo.edges[e]
    g.buildings[a] = (0, SETTLEMENT)
    g.players[0].pieces["settlement"] -= 1
    give(g, 0, wood=1, sheep=1)
    before = g.public_points(0)
    events = g.step(0, {"type": "ship", "edge": e})
    assert any(ev["kind"] == "token" and ev["what"] == "vp" for ev in events)
    assert g.public_points(0) == before + 1 and e not in g.tokens


def test_forgotten_tribe_settles_only_by_numbers() -> None:
    g = Game(4, scenario="forgotten_tribe", seed=12)
    for v in g.settlement_spots(0, setup=True):
        assert any(g.number[h] for h in g.geo.vertex_hexes[v])
    assert all(g.number[h] for h in g.robber_hexes(0) if g.terrain[h] != SEA)


def test_harbour_taken_by_ship_is_placed_by_a_town() -> None:
    g = to_main(Game(4, scenario="forgotten_tribe", seed=13))
    e = next(e for e, t in g.tokens.items() if t[0] == "harbor")
    kind = g.tokens[e][1]
    a, _ = g.geo.edges[e]
    g.buildings[a] = (0, SETTLEMENT)
    g.players[0].pieces["settlement"] -= 1
    give(g, 0, wood=1, sheep=1)
    g.step(0, {"type": "ship", "edge": e})
    assert g.phase == Phase.HARBOR and g.held[0] == [kind]
    spot = g.harbor_spots(0)[0]
    g.step(0, {"type": "harbor", "edge": spot})
    assert g.phase == Phase.MAIN and g.harbors[spot] == kind and not g.held[0]
    assert any(g.harbor_of[v] == kind for v in g.geo.edges[spot])


def test_cloth_villages_trade_and_count() -> None:
    g = to_main(Game(4, scenario="cloth", seed=14))
    v, num, _ = g.villages[0]
    e = g.geo.vertex_edges[v][0]
    w = g.other_end(e, v)
    place(g, 0, w)
    g.current = 0
    give(g, 0, wood=1, sheep=1)
    assert e in g.ship_spots(0)
    events = g.step(0, {"type": "ship", "edge": e})
    assert 0 in [ev["seat"] for ev in events if ev["kind"] == "village"]
    assert g.cloth[0] == 1 and 0 in g.trade[0]
    g._produce(num, [])
    pts = g.public_points(0)
    g._produce(num, [])
    assert g.cloth[0] == 3 and g.public_points(0) == pts
    g.check()


def test_pirate_fleet_attacks_and_fortresses_fall() -> None:
    g = to_main(Game(4, scenario="pirate_islands", seed=15))
    g.phase = Phase.ROLL
    g.rolled = False
    seen = Counter()
    for _ in range(40):
        evs = g.step(g.current, {"type": "roll"})
        seen.update(e["kind"] for e in evs)
        while g.phase != Phase.MAIN:
            seat = g.waiting_on()[0]
            if g.phase == Phase.DISCARD:
                g.step(seat, {"type": "discard", "cards": {RESOURCES[i]: n for i, n in enumerate(_drop(g, seat)) if n}})
            elif g.phase == Phase.GOLD:
                g.step(seat, {"type": "gold", "cards": {"wood": g.gold_due(seat)}})
            elif g.phase == Phase.ROBBER:
                g.step(seat, {"type": "steal", "victim": g.steal_targets(seat)[0]})
        g.step(g.current, {"type": "end"})
    assert seen["fleet"] == 40
    # storm a fortress: a line ending at the fortress with enough warships wins
    seat = g.current
    fort = g.fortress[seat][0]
    for e in g.lines[seat]:
        del g.ships[e]
    g.players[seat].pieces["ship"] = 15
    results = []
    for _ in range(60):
        if seat not in g.fortress:
            break
        for e in g.lines[seat]:
            g.ships.pop(e, None)
        line = sea_path(g, fort, 7)  # seven warships: they beat any die
        g.lines[seat] = line
        g.origin[seat] = next(v for v in g.geo.edges[line[0]] if v not in g.geo.edges[line[1]])
        for e in line:
            g.ships[e] = seat
        g.warships = set(line)
        g.players[seat].pieces["ship"] = 15 - len(line)
        g.phase, g.rolled, g.current = Phase.MAIN, True, seat
        evs = g.step(seat, {"type": "end"})
        results += [x for x in evs if x["kind"] == "fortress"]
    assert [r["result"] for r in results] == ["won"] * 3
    assert results[-1].get("captured") and g.captured[seat] and g.buildings[fort] == (seat, SETTLEMENT)
    g.check()


def _drop(g: Game, seat: int) -> list[int]:
    need = g.discards[seat]
    h = list(g.players[seat].hand)
    out = [0] * 5
    for _ in range(need):
        r = max(range(5), key=lambda i: h[i])
        h[r] -= 1
        out[r] += 1
    return out


def test_wonders_claim_build_and_win() -> None:
    g = to_main(Game(4, scenario="wonders", seed=16))
    unchanged(g, {"type": "claim_wonder", "wonder": "theater"})  # two cities needed
    towns = [v for v, (s, _) in g.buildings.items() if s == 0]
    for v in towns[:2]:
        g.buildings[v] = (0, CITY)
        g.players[0].pieces["city"] -= 1
        g.players[0].pieces["settlement"] += 1
    g.step(0, {"type": "claim_wonder", "wonder": "theater"})
    unchanged(g, {"type": "claim_wonder", "wonder": "castle"})  # one wonder each
    assert g.wonder_of[0] == "theater"
    for level in range(1, 5):
        give(g, 0, brick=1, wood=1, sheep=3)
        events = g.step(0, {"type": "build_wonder"})
        assert g.wonder_level[0] == level
    assert any(e["kind"] == "game_over" for e in events) and g.result is not None and g.result.winner == 0


def test_wonders_start_away_from_markers() -> None:
    g = Game(4, scenario="wonders", seed=17)
    marked = {v for k in ("wall", "bridge", "x") for v in g.layout.extra[k]}
    assert not marked & set(g.settlement_spots(0, setup=True))


# ---------------------------------------------------------------------- whole games
@pytest.mark.parametrize("key", list(SCENARIOS))
def test_random_games_keep_every_invariant(key: str) -> None:
    for seed in range(3):
        g = Game(3 + seed % 2, scenario=key, variable=seed == 1, seed=seed)
        play_random(g, random.Random(seed), 3000)


@pytest.mark.parametrize("key", list(SCENARIOS))
def test_bots_finish_every_scenario(key: str) -> None:
    for seed in range(2):
        n = 3 + seed
        game = play_game([make_bot(k, seed) for k in ("governor", "trader", "homesteader", "governor")[:n]], key, seed)
        assert game.result is not None
        game.check()
        assert game.has_won(game.result.winner) or key == "cloth"


def test_the_base_game_is_untouched() -> None:
    g = Game(4, "variable", seed=3)
    assert not g.sea and "ship" not in g.players[0].pieces and g.pirate is None
    assert g.ship_spots(0) == [] and g.movable_ships(0) == []
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "ship", "edge": 0})
