"""The rules engine: board geometry, set-up, production, the robber, building, trading, development cards, scoring."""

from __future__ import annotations

import copy
import random

import pytest

from catan.bots import make_bot
from catan.game.board import (
    BEGINNER,
    COAST,
    EDGES,
    HARBOR_EDGES,
    HEX_NEIGHBORS,
    HEX_VERTICES,
    N_EDGES,
    N_HEXES,
    N_VERTICES,
    NUMBERS,
    RESOURCES,
    TERRAIN_COUNTS,
    VERTEX_EDGES,
    VERTEX_HEXES,
    VERTEX_NEIGHBORS,
    edge_between,
    red_numbers_touch,
    variable_layout,
)
from catan.game.engine import (
    BANK_SIZE,
    CITY,
    DEV_TOTAL,
    SETTLEMENT,
    DevCard,
    Game,
    IllegalMove,
    Phase,
)
from catan.runner import play_game

WOOD, BRICK, SHEEP, STRAW, STONE = range(5)


def hand(**cards: int) -> list[int]:
    return [cards.get(r, 0) for r in RESOURCES]


def give(game: Game, seat: int, **cards: int) -> None:
    """Move cards from the bank into a hand (keeps the card count conserved)."""
    for r, n in cards.items():
        i = RESOURCES.index(r)
        game.bank[i] -= n
        game.players[seat].hand[i] += n


def empty_hands(game: Game) -> None:
    for p in game.players:
        for i in range(5):
            game.bank[i] += p.hand[i]
            p.hand[i] = 0


def main_phase(n: int = 4, seed: int = 1) -> Game:
    """A beginner game, first player has rolled (dice fixed so nothing more happens), hands emptied."""
    g = Game(n, "beginner", seed)
    empty_hands(g)
    g.phase = Phase.MAIN
    g.rolled = True
    return g


def unchanged(game: Game, action: dict, seat: int | None = None) -> None:
    before = copy.deepcopy({k: v for k, v in game.__dict__.items() if k != "rng"})
    with pytest.raises(IllegalMove):
        game.step(game.current if seat is None else seat, action)
    after = game.__dict__
    for k in before:
        if k != "rng":
            assert before[k] == after[k], k


# ---------------------------------------------------------------------- board
def test_geometry() -> None:
    assert (N_HEXES, N_VERTICES, N_EDGES, len(COAST)) == (19, 54, 72, 30)
    assert sorted(len(v) for v in VERTEX_HEXES).count(3) == 24
    assert all(2 <= len(n) <= 3 for n in VERTEX_NEIGHBORS)
    assert all(len(set(vs)) == 6 for vs in HEX_VERTICES)
    for v in range(N_VERTICES):
        for e in VERTEX_EDGES[v]:
            assert v in EDGES[e]
    assert len(set(HARBOR_EDGES)) == 9 and set(HARBOR_EDGES) <= set(COAST)
    # harbours never share a corner
    corners = [v for e in HARBOR_EDGES for v in EDGES[e]]
    assert len(corners) == len(set(corners))


def test_beginner_layout_is_complete_and_fair() -> None:
    lay = BEGINNER
    assert sorted(lay.terrain) == sorted(t for t, n in TERRAIN_COUNTS.items() for _ in range(n))
    assert sorted(x for x in lay.number if x) == sorted(NUMBERS)
    assert lay.number[lay.desert] == 0
    assert not red_numbers_touch(lay.terrain, lay.number)
    assert sorted(k for _, k in lay.harbors) == sorted(["any"] * 4 + list(RESOURCES))
    assert lay.start is not None and len(lay.start) == 4
    for n in (3, 4):
        g = Game(n, "beginner", 3)
        g.check()
        assert g.phase == Phase.ROLL and g.current == 0 and g.turn == 1
        for s in range(n):
            assert g.players[s].pieces == {"road": 13, "settlement": 3, "city": 4}
            # the second town pays its terrain
            second = lay.start[s][1][0]
            assert g.players[s].cards == sum(1 for h in VERTEX_HEXES[second] if lay.resource(h) is not None)


@pytest.mark.parametrize("seed", range(30))
def test_variable_layout_keeps_red_numbers_apart(seed: int) -> None:
    lay = variable_layout(random.Random(seed))
    assert not red_numbers_touch(lay.terrain, lay.number)
    assert sorted(x for x in lay.number if x) == sorted(NUMBERS)
    for h in range(N_HEXES):
        assert (lay.number[h] == 0) == (lay.terrain[h] == "desert")
        for n in HEX_NEIGHBORS[h]:
            assert h in HEX_NEIGHBORS[n]


def test_variable_layouts_differ_by_seed() -> None:
    assert Game(4, "variable", 1).layout != Game(4, "variable", 2).layout
    assert Game(4, "variable", 1).layout == Game(4, "variable", 1).layout


# ---------------------------------------------------------------------- set-up
def test_snake_setup_and_second_town_income() -> None:
    g = Game(3, "variable", 5)
    assert g.phase == Phase.SETUP_SETTLEMENT
    order = []
    while g.phase in (Phase.SETUP_SETTLEMENT, Phase.SETUP_ROAD):
        seat = g.current
        if g.phase == Phase.SETUP_SETTLEMENT:
            order.append(seat)
            spots = g.settlement_spots(seat, setup=True)
            v = spots[len(spots) // 2]
            unchanged(g, {"type": "road", "edge": 0})
            before = g.players[seat].cards
            ev = g.step(seat, {"type": "settlement", "vertex": v})[0]
            gained = g.players[seat].cards - before
            if len(order) <= 3:
                assert gained == 0 and "income" not in ev
            else:
                assert gained == sum(1 for h in VERTEX_HEXES[v] if g.layout.resource(h) is not None)
        else:
            far = next(e for e in range(N_EDGES) if g.setup_vertex not in EDGES[e])
            unchanged(g, {"type": "road", "edge": far})
            g.step(seat, {"type": "road", "edge": g.road_spots(seat, g.setup_vertex)[0]})
    assert order == [0, 1, 2, 2, 1, 0]
    assert g.phase == Phase.ROLL and g.current == 0
    g.check()


def test_setup_distance_rule() -> None:
    g = Game(3, "variable", 5)
    g.step(0, {"type": "settlement", "vertex": 20})
    g.step(0, {"type": "road", "edge": VERTEX_EDGES[20][0]})
    unchanged(g, {"type": "settlement", "vertex": VERTEX_NEIGHBORS[20][0]})
    unchanged(g, {"type": "settlement", "vertex": 20})


# ---------------------------------------------------------------------- dice and production
def _rig(g: Game, a: int, b: int) -> None:
    class Dice:
        def __init__(self, vals: list[int], real: random.Random) -> None:
            self.vals, self.real = vals, real

        def randint(self, lo: int, hi: int) -> int:
            return self.vals.pop(0) if self.vals else self.real.randint(lo, hi)

        def __getattr__(self, name: str):
            return getattr(self.real, name)

    g.rng = Dice([a, b], g.rng)  # type: ignore[assignment]


def test_production_pays_towns_and_cities_and_skips_the_robber() -> None:
    g = Game(4, "beginner", 1)
    empty_hands(g)
    number = 6
    hexes = [h for h in range(N_HEXES) if g.layout.number[h] == number]
    h0 = hexes[0]
    v = HEX_VERTICES[h0][0]
    for x in list(g.buildings):
        del g.buildings[x]
    g.buildings[v] = (1, CITY)
    g.buildings[HEX_VERTICES[h0][3]] = (2, SETTLEMENT)
    g.players[1].pieces["city"] -= 1
    r = g.layout.resource(h0)
    _rig(g, 3, 3)
    ev = g.step(0, {"type": "roll"})
    assert ev[0]["total"] == 6 and g.phase == Phase.MAIN
    assert g.players[1].hand[r] >= 2 and g.players[2].hand[r] >= 1
    # robber on that hex: nothing from it
    g2 = Game(4, "beginner", 1)
    empty_hands(g2)
    g2.buildings = {v: (1, CITY)}
    g2.robber = h0
    _rig(g2, 3, 3)
    ev = g2.step(0, {"type": "roll"})
    gains = next(e for e in ev if e["kind"] == "produce")
    assert gains["blocked"] == h0
    assert g2.players[1].hand[r] == sum(2 for h in hexes[1:] if v in HEX_VERTICES[h])


def test_bank_shortage_rules() -> None:
    g = Game(4, "beginner", 1)
    empty_hands(g)
    h = next(h for h in range(N_HEXES) if g.layout.number[h] == 8)
    r = g.layout.resource(h)
    assert r is not None
    vs = HEX_VERTICES[h]
    g.buildings = {vs[0]: (1, CITY), vs[3]: (2, CITY)}
    # two players want 4, the bank has 3: nobody gets any
    g.players[3].hand[r] = BANK_SIZE - 3
    g.bank[r] = 3
    _rig(g, 4, 4)
    ev = g.step(0, {"type": "roll"})
    prod = next(e for e in ev if e["kind"] == "produce")
    assert RESOURCES[r] in prod["short"]
    assert g.players[1].hand[r] == 0 and g.players[2].hand[r] == 0
    # one player wants 2, the bank has 1: they get the 1
    g = Game(4, "beginner", 1)
    empty_hands(g)
    g.buildings = {vs[0]: (1, CITY)}
    g.players[3].hand[r] = BANK_SIZE - 1
    g.bank[r] = 1
    _rig(g, 4, 4)
    g.step(0, {"type": "roll"})
    assert g.players[1].hand[r] == 1 and g.bank[r] == 0


def test_seven_discards_then_robber_and_steal() -> None:
    g = Game(4, "beginner", 1)
    empty_hands(g)
    give(g, 1, wood=5, brick=4)  # 9 cards: discard 4
    give(g, 2, sheep=7)  # 7 cards: safe
    give(g, 3, stone=8)  # 8: discard 4
    _rig(g, 3, 4)
    g.step(0, {"type": "roll"})
    assert g.phase == Phase.DISCARD and g.discards == {1: 4, 3: 4}
    assert g.waiting_on() == [1, 3]
    unchanged(g, {"type": "discard", "cards": {"wood": 3}}, seat=1)
    unchanged(g, {"type": "discard", "cards": {"sheep": 3}}, seat=2)
    unchanged(g, {"type": "discard", "cards": {"stone": 5}}, seat=1)
    unchanged(g, {"type": "end"})
    g.step(1, {"type": "discard", "cards": {"wood": 2, "brick": 2}})
    assert g.phase == Phase.DISCARD
    g.step(3, {"type": "discard", "cards": {"stone": 4}})
    assert g.phase == Phase.ROBBER
    unchanged(g, {"type": "robber", "hex": g.robber, "victim": None})
    targets = g.robber_targets(0)
    h = next(h for h, vs in targets.items() if 1 in vs)
    unchanged(g, {"type": "robber", "hex": h, "victim": None})
    unchanged(g, {"type": "robber", "hex": h, "victim": 0})
    before = g.players[0].cards
    ev = g.step(0, {"type": "robber", "hex": h, "victim": 1})
    assert g.robber == h and g.players[0].cards == before + 1
    assert [e["kind"] for e in ev] == ["robber", "steal"]
    assert g.phase == Phase.MAIN
    g.check()


def test_robber_to_empty_hex_needs_no_victim() -> None:
    g = main_phase()
    g.phase = Phase.ROBBER
    h = next(h for h, vs in g.robber_targets(0).items() if not vs)
    unchanged(g, {"type": "robber", "hex": h, "victim": 1})
    g.step(0, {"type": "robber", "hex": h, "victim": None})
    assert g.robber == h


# ---------------------------------------------------------------------- building
def test_build_costs_and_placement() -> None:
    g = main_phase()
    unchanged(g, {"type": "road", "edge": g.road_spots(0)[0]})  # no cards
    give(g, 0, wood=1, brick=1)
    far = next(e for e in range(N_EDGES) if e not in g.roads and e not in g.road_spots(0))
    unchanged(g, {"type": "road", "edge": far})
    e = g.road_spots(0)[0]
    g.step(0, {"type": "road", "edge": e})
    assert g.roads[e] == 0 and g.players[0].hand == [0] * 5
    # a settlement needs a free corner on our road, two steps from every town
    give(g, 0, wood=1, brick=1, sheep=1, straw=1)
    for v in range(N_VERTICES):
        if v not in g.settlement_spots(0):
            unchanged(g, {"type": "settlement", "vertex": v})
            break
    # city: only on our own settlement, costs 2 straw 3 stone
    give(g, 0, straw=1, stone=3)
    rival = next(v for v, (s, _) in g.buildings.items() if s == 1)
    unchanged(g, {"type": "city", "vertex": rival})
    mine = g.city_spots(0)[0]
    g.step(0, {"type": "city", "vertex": mine})
    assert g.buildings[mine] == (0, CITY)
    assert g.players[0].pieces["settlement"] == 4 and g.players[0].pieces["city"] == 3
    g.check()


def test_rival_town_blocks_roads_through_it() -> None:
    g = main_phase()
    g.buildings = {}
    g.roads = {}
    # our road ends at corner c, a rival town sits on c: we can't continue through c
    e = 30
    a, c = EDGES[e]
    g.roads[e] = 0
    g.buildings[c] = (1, SETTLEMENT)
    spots = set(g.road_spots(0))
    through_c = set(VERTEX_EDGES[c]) - {e}
    assert not spots & through_c
    assert set(VERTEX_EDGES[a]) - {e} <= spots


def test_piece_limits() -> None:
    g = main_phase()
    g.players[0].pieces["road"] = 0
    give(g, 0, wood=1, brick=1)
    unchanged(g, {"type": "road", "edge": g.road_spots(0)[0]})


# ---------------------------------------------------------------------- longest road and largest army
def test_longest_road_needs_five_and_moves_only_when_beaten() -> None:
    g = main_phase()
    g.buildings, g.roads = {}, {}
    for p in g.players:
        p.pieces["road"] = 15
    path0 = [edge_between(a, b) for a, b in zip([0, 3, 7, 12, 17, 22], [3, 7, 12, 17, 22, 28], strict=False)]
    path0 = [e for e in path0]
    # build a chain of 5 connected sides for seat 0 by walking the vertex graph
    chain = _chain(0, 6)
    for e in chain[:4]:
        g.roads[e] = 0
    g._update_longest()
    assert g.longest is None and g.lengths[0] == 4
    g.roads[chain[4]] = 0
    g._update_longest()
    assert g.longest == 0 and g.lengths[0] == 5
    del path0


def _chain(start: int, n: int, avoid: set[int] | None = None) -> list[int]:
    """n connected sides walking from corner `start` without revisiting corners."""
    avoid = avoid or set()
    seen = {start}

    def walk(v: int, left: int) -> list[int] | None:
        if left == 0:
            return []
        for e in VERTEX_EDGES[v]:
            a, b = EDGES[e]
            w = b if a == v else a
            if w in seen or e in avoid:
                continue
            seen.add(w)
            rest = walk(w, left - 1)
            if rest is not None:
                return [e, *rest]
            seen.discard(w)
        return None

    out = walk(start, n)
    assert out is not None
    return out


def test_longest_road_tie_keeps_holder_and_a_cut_can_set_it_aside() -> None:
    g = main_phase()
    g.buildings, g.roads = {}, {}
    a = _chain(0, 5)
    b = _chain(40, 5, set(a))
    for e in a:
        g.roads[e] = 0
    g._update_longest()
    assert g.longest == 0
    for e in b:
        g.roads[e] = 1
    g._update_longest()
    assert g.longest == 0  # a tie doesn't take it
    g.roads[_extend(g, b, 1)] = 1
    g._update_longest()
    assert g.longest == 1  # beaten
    # cut seat 1's road in the middle with a rival town: back to 5 vs 5 → tie without the holder → set aside
    mid_vertex = _shared(b[2], b[3])
    g.buildings[mid_vertex] = (2, SETTLEMENT)
    g._update_longest()
    assert g.lengths[1] < 6
    assert g.longest in (0, None)


def _shared(e1: int, e2: int) -> int:
    return (set(EDGES[e1]) & set(EDGES[e2])).pop()


def _extend(g: Game, chain: list[int], seat: int) -> int:
    ends = set(EDGES[chain[-1]]) - set(EDGES[chain[-2]])
    v = ends.pop()
    return next(e for e in VERTEX_EDGES[v] if e not in g.roads)


def test_road_length_counts_a_trail_not_a_tree() -> None:
    g = main_phase()
    g.buildings, g.roads = {}, {}
    # a Y: three arms of 2 from one corner = longest trail 4
    centre = next(
        v
        for v in range(N_VERTICES)
        if len(VERTEX_NEIGHBORS[v]) == 3 and all(len(VERTEX_NEIGHBORS[n]) == 3 for n in VERTEX_NEIGHBORS[v])
    )
    for e in VERTEX_EDGES[centre]:
        g.roads[e] = 0
        a, b = EDGES[e]
        w = b if a == centre else a
        nxt = next(x for x in VERTEX_EDGES[w] if x not in g.roads and centre not in EDGES[x])
        g.roads[nxt] = 0
    assert g.road_length(0) == 4


def test_largest_army() -> None:
    g = main_phase()
    p = g.players[0]
    for _ in range(3):
        p.devs.append(DevCard("knight", 0))
        g.deck.remove("knight")
    g.turn = 5
    for _ in range(2):
        g.step(0, {"type": "knight"})
        g.step(0, {"type": "robber", "hex": next(h for h, v in g.robber_targets(0).items() if not v), "victim": None})
        g.dev_played = False
    assert g.army is None
    ev = g.step(0, {"type": "knight"})
    assert g.army == 0 and any(e["kind"] == "army" for e in ev)
    assert g.public_points(0) == 2 + 2


# ---------------------------------------------------------------------- development cards
def test_development_cards_wait_a_turn_and_one_per_turn() -> None:
    g = main_phase()
    give(g, 0, sheep=2, straw=2, stone=2)
    g.deck[-1] = "monopoly"
    g.deck[-2] = "plenty"
    g.step(0, {"type": "buy"})
    unchanged(g, {"type": "monopoly", "resource": "sheep"})
    g.step(0, {"type": "buy"})
    g.step(0, {"type": "end"})
    for s in (1, 2, 3):
        g.phase, g.rolled = Phase.MAIN, True
        g.step(s, {"type": "end"})
    assert g.current == 0
    give(g, 1, sheep=2)
    g.step(0, {"type": "monopoly", "resource": "sheep"})  # playable before rolling
    assert g.players[0].hand[SHEEP] == 2 and g.players[1].hand[SHEEP] == 0
    unchanged(g, {"type": "plenty", "resources": ["stone", "stone"]})  # one card per turn
    g.check()


def test_victory_cards_are_never_played() -> None:
    g = main_phase()
    g.players[0].devs.append(DevCard("victory", 0))
    g.deck.remove("victory")
    g.turn = 3
    assert not g.can_play_dev(0, "victory") and not g.view(0).playable("victory")
    unchanged(g, {"type": "victory"})


def test_year_of_plenty_and_road_building() -> None:
    g = main_phase()
    g.players[0].devs += [DevCard("plenty", 0), DevCard("road_building", 0)]
    g.deck.remove("plenty")
    g.deck.remove("road_building")
    g.bank[STONE] = 1
    g.players[1].hand[STONE] += BANK_SIZE - 1
    unchanged(g, {"type": "plenty", "resources": ["stone", "stone"]})
    g.step(0, {"type": "plenty", "resources": ["stone", "brick"]})
    assert g.players[0].hand[STONE] == 1 and g.players[0].hand[BRICK] == 1
    g.dev_played = False
    roads = g.players[0].pieces["road"]
    g.step(0, {"type": "road_building"})
    assert g.phase == Phase.ROAD_BUILDING
    unchanged(g, {"type": "end"})
    g.step(0, {"type": "road", "edge": g.road_spots(0)[0]})
    g.step(0, {"type": "road", "edge": g.road_spots(0)[0]})
    assert g.phase == Phase.MAIN and g.players[0].pieces["road"] == roads - 2
    assert g.players[0].hand[BRICK] == 1  # the roads were free
    g.check()


def test_knight_before_rolling_returns_to_the_roll() -> None:
    g = Game(4, "beginner", 2)
    g.players[0].devs.append(DevCard("knight", 0))
    g.deck.remove("knight")
    g.step(0, {"type": "knight"})
    assert g.phase == Phase.ROBBER
    h, victims = next((h, v) for h, v in g.robber_targets(0).items())
    g.step(0, {"type": "robber", "hex": h, "victim": victims[0] if victims else None})
    assert g.phase == Phase.ROLL


def test_victory_cards_win_on_your_turn() -> None:
    g = main_phase()
    p = g.players[0]
    for v in g.city_spots(0):
        g.buildings[v] = (0, CITY)  # 2 cities: 4 points
    g.players[0].pieces.update(settlement=5, city=2)
    g.army = 0  # +2 (as if three knights were out)
    pts = g.points(0)
    assert pts == 6
    for _ in range(10 - pts - 1):
        p.devs.append(DevCard("victory", 0))
        g.deck.remove("victory")
    give(g, 0, sheep=2, straw=2, stone=2)
    g.deck[-1] = "knight"
    g.step(0, {"type": "buy"})
    assert not g.over and g.points(0) == 9
    g.deck.remove("victory")
    g.deck.append("victory")
    ev = g.step(0, {"type": "buy"})
    assert g.over and g.result is not None and g.result.winner == 0
    assert ev[-1]["kind"] == "game_over"
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "end"})


# ---------------------------------------------------------------------- trading
def test_bank_and_harbor_rates() -> None:
    g = main_phase()
    give(g, 0, wood=4)
    unchanged(g, {"type": "bank", "give": "wood", "get": "wood"})
    g.harbor_of = tuple(None for _ in range(N_VERTICES))
    assert g.rates(0) == [4] * 5
    g.step(0, {"type": "bank", "give": "wood", "get": "stone"})
    assert g.players[0].hand == hand(stone=1)
    town = next(v for v, (s, _) in g.buildings.items() if s == 0)
    g.harbor_of = tuple("any" if v == town else None for v in range(N_VERTICES))
    assert g.rates(0) == [3] * 5
    g.harbor_of = tuple("sheep" if v == town else None for v in range(N_VERTICES))
    assert g.rates(0) == [4, 4, 2, 4, 4]
    unchanged(g, {"type": "bank", "give": "sheep", "get": "stone"})


def test_trade_offer_answers_and_trade() -> None:
    g = main_phase()
    give(g, 0, wood=2)
    give(g, 1, stone=1)
    give(g, 2, stone=1)
    unchanged(g, {"type": "offer", "give": {"wood": 3}, "get": {"stone": 1}})
    unchanged(g, {"type": "offer", "give": {"wood": 1}, "get": {"wood": 1}})
    unchanged(g, {"type": "offer", "give": {}, "get": {"stone": 1}})
    g.step(0, {"type": "offer", "give": {"wood": 2}, "get": {"stone": 1}})
    oid = g.offer.id  # type: ignore[union-attr]
    unchanged(g, {"type": "respond", "offer": oid, "accept": True}, seat=3)  # seat 3 has no stone
    unchanged(g, {"type": "trade", "offer": oid, "with": 1})  # not accepted yet
    g.step(3, {"type": "respond", "offer": oid, "accept": False})
    g.step(1, {"type": "respond", "offer": oid, "accept": True})
    g.step(2, {"type": "respond", "offer": oid, "accept": True})
    unchanged(g, {"type": "trade", "offer": oid, "with": 3})
    g.step(0, {"type": "trade", "offer": oid, "with": 2})
    assert g.players[0].hand == hand(stone=1) and g.players[2].hand == hand(wood=2)
    assert g.offer is None
    g.check()


def test_playing_a_card_withdraws_an_open_offer() -> None:
    g = main_phase()
    give(g, 0, wood=1)
    g.players[0].devs.append(DevCard("knight", 0))
    g.deck.remove("knight")
    g.turn = 3
    g.step(0, {"type": "offer", "give": {"wood": 1}, "get": {"stone": 1}})
    oid = g.offer.id  # type: ignore[union-attr]
    g.step(0, {"type": "knight"})
    assert g.offer is None and g.phase == Phase.ROBBER
    unchanged(g, {"type": "respond", "offer": oid, "accept": False}, seat=1)


def test_offers_end_with_the_turn() -> None:
    g = main_phase()
    give(g, 0, wood=1)
    g.step(0, {"type": "offer", "give": {"wood": 1}, "get": {"stone": 1}})
    g.step(0, {"type": "end"})
    assert g.offer is None


def test_illegal_actions_leave_the_game_untouched() -> None:
    g = main_phase()
    for bad in (
        None,
        {"type": "fly"},
        {"type": "roll"},
        {"type": "road", "edge": 999},
        {"type": "road", "edge": True},
        {"type": "settlement", "vertex": -1},
        {"type": "bank", "give": "gold", "get": "stone"},
        {"type": "discard", "cards": {"stone": 1}},
        {"type": "robber", "hex": 3},
        {"type": "knight"},
        {"type": "buy"},
        {"type": "offer", "give": "lots", "get": {}},
    ):
        unchanged(g, bad)  # type: ignore[arg-type]
    unchanged(g, {"type": "end"}, seat=1)


# ---------------------------------------------------------------------- whole games
@pytest.mark.parametrize("seed", range(16))
def test_random_and_bot_games_keep_the_invariants(seed: int) -> None:
    n = 3 + seed % 2
    layout = "variable" if seed % 4 >= 2 else "beginner"
    bots = [make_bot("random" if i % 2 else "governor", seed * 10 + i) for i in range(n)]
    game = Game(n, layout, seed)
    for _ in range(20_000):
        if game.over:
            break
        if game.phase == Phase.DISCARD:
            seat = min(game.discards)
        elif game.offer is not None and (
            pending := [s for s in range(n) if s != game.offer.seat and s not in game.offer.answers]
        ):
            seat = pending[0]
        else:
            seat = game.current
        game.step(seat, bots[seat].act(game.view(seat)))
        game.check()
    assert game.over and game.result is not None
    assert game.result.points[game.result.winner] >= 10
    assert len(game.deck) + sum(len(p.devs) + p.knights + len(p.played) for p in game.players) == DEV_TOTAL


def test_view_hides_other_hands_and_is_a_copy() -> None:
    g = play_game([make_bot("governor", i) for i in range(4)], "beginner", 3)
    v = g.view(1)
    assert v.hand == g.players[1].hand
    assert v.card_counts == [p.cards for p in g.players]
    assert not hasattr(v, "players") and not hasattr(v, "deck") and not hasattr(v, "rng")
    v.buildings.clear()
    v.hand[0] += 5
    assert g.buildings and v.hand != g.players[1].hand
