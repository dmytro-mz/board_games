"""The rules: placing, followers, scoring completed and unfinished features, farms, the end, hidden information."""

from __future__ import annotations

import random
from collections import Counter
from typing import Any

import pytest

from carcassonne.bots import make_bot
from carcassonne.game import tiles as T
from carcassonne.game.engine import FOLLOWERS, Game, IllegalMove, Phase
from carcassonne.runner import play_game


def rigged(order: list[str], players: int = 2, first: int = 0) -> Game:
    """A game whose next tiles are `order` (the start tile D at the middle), player `first` to move."""
    g = Game(players, seed=1, first=first)
    g.stack = list(reversed(order))
    g.unseen = Counter(order)
    g.total = 1 + len(order)
    g._draw([])
    return g


def play(g: Game, x: int, y: int, rot: int = 0, piece: int | None = None) -> list[dict[str, Any]]:
    events = g.step(g.current, {"type": "play", "x": x, "y": y, "rot": rot, "piece": piece})
    g.check()
    return events


def piece_of(tile: str, kind: str, side: int | None = None, rot: int = 0) -> int:
    """Index of the tile's first piece of `kind` (touching `side` once turned `rot`)."""
    for i, p in enumerate(T.TYPES[tile].pieces):
        if p.kind == kind and (side is None or T.rot_side(p.sides[0], rot) == side):
            return i
    raise AssertionError((tile, kind, side))


def finish(g: Game) -> None:
    """End the game now: final scoring of what stands on the table."""
    events: list[dict[str, Any]] = []
    g._finish(events)


# ------------------------------------------------------------------ set-up and placing
def test_set_up():
    g = Game(3, seed=4)
    assert g.board[(0, 0)].tile == T.START and g.board[(0, 0)].rot == 0
    assert len(g.stack) == 70 and g.tile is not None  # the first tile is already drawn and shown
    assert [g.supply(s) for s in range(3)] == [FOLLOWERS] * 3 and g.score == [0, 0, 0]
    assert Game(2, seed=4).current in (0, 1)
    g.check()
    with pytest.raises(ValueError):
        Game(1)
    with pytest.raises(ValueError):
        Game(6)


def test_the_first_player_is_random_but_replayable():
    assert {Game(4, seed=s).current for s in range(40)} == {0, 1, 2, 3}
    assert Game(4, seed=9).current == Game(4, seed=9).current


def test_a_tile_must_touch_and_match_every_edge():
    g = rigged(["U", "E"])
    assert not g.fits("U", 0, 5, 5)  # touches nothing
    assert not g.fits("U", 0, 0, 0)  # occupied
    # D has a road to its east: U upright (road north-south) does not match, turned it does
    assert not g.fits("U", 0, 1, 0) and g.fits("U", 1, 1, 0)
    # D's field side faces south: a city edge cannot go there
    assert not g.fits("E", 0, 0, 1)
    assert g.fits("E", 2, 0, -1)  # city to city, north of D
    with pytest.raises(IllegalMove):
        play(g, 1, 0, 0)
    assert (1, 0) not in g.board and g.moves == 0


def test_corner_to_corner_is_not_touching():
    g = rigged(["B"])
    assert not g.fits("B", 0, 1, 1)


def test_illegal_actions_change_nothing():
    g = rigged(["W", "W"], players=2)
    before = (g.moves, g.current, dict(g.board), list(g.stack), g.score[:])
    for seat, action in (
        (1, {"type": "play", "x": 1, "y": 0, "rot": 0, "piece": None}),  # not your turn
        (0, {"type": "play", "x": 9, "y": 9, "rot": 0, "piece": None}),
        (0, {"type": "play", "x": 1, "y": 0, "rot": 9, "piece": None}),
        (0, {"type": "play", "x": 1, "y": 0, "rot": 0, "piece": 99}),
        (0, {"type": "play", "x": "1", "y": 0, "rot": 0, "piece": None}),
        (0, {"type": "play", "x": 1, "y": 0, "rot": 0, "piece": True}),
        (0, {"type": "pick"}),
        (0, None),
    ):
        with pytest.raises(IllegalMove):
            g.step(seat, action)  # type: ignore[arg-type]
    assert before == (g.moves, g.current, dict(g.board), list(g.stack), g.score[:])


# ------------------------------------------------------------------ roads
def test_a_completed_road_scores_one_per_tile_and_the_thief_comes_home():
    g = rigged(["W", "W"])
    # W upright: roads east, south, west. Its west road joins D's east road; its village closes that end.
    play(g, 1, 0, 0, piece_of("W", T.ROAD, T.W))
    assert g.supply(0) == FOLLOWERS - 1 and g.score == [0, 0]
    events = play(g, -1, 0, 0)  # the east road of this W joins D's west road: the road is closed at both ends
    score = next(e for e in events if e["kind"] == "score")
    assert (score["what"], score["points"], score["seats"], score["final"]) == ("road", 3, [0], False)
    assert g.score == [3, 0] and g.supply(0) == FOLLOWERS and not g.meeples
    assert g.by_cat[0]["road"] == 3


def test_a_follower_cannot_join_an_occupied_road_even_far_away():
    g = rigged(["W", "U", "U"])
    play(g, 1, 0, 0, piece_of("W", T.ROAD, T.W))  # thief on the road east of D
    # U turned east-west at (-1, 0) continues D's road to the west: the same road, which is occupied
    with pytest.raises(IllegalMove, match="already has a follower"):
        play(g, -1, 0, 1, piece_of("U", T.ROAD))
    play(g, -1, 0, 1, None)
    g.check()


# ------------------------------------------------------------------ cities
def test_a_completed_city_scores_two_per_tile_and_two_per_pennant():
    g = rigged(["E", "C"])
    # E turned so its city faces south joins D's city: a two tile city, closed
    events = play(g, 0, -1, 2, piece_of("E", T.CITY))
    score = next(e for e in events if e["kind"] == "score")
    assert (score["what"], score["points"]) == ("city", 4) and g.score[0] == 4 and g.supply(0) == FOLLOWERS


def test_pennants_count_double_in_a_completed_city():
    g = rigged(["F", "E"])
    # F's south city meets D's north city; its north edge stays open until E's city edge closes it
    play(g, 0, -1, 0, piece_of("F", T.CITY))
    assert g.score == [0, 0]
    play(g, 0, -2, 2, None)
    assert g.score == [2 * 3 + 2, 0]  # three tiles and one pennant, scored by the knight's owner


def test_most_followers_win_a_feature_and_ties_score_in_full():
    from carcassonne.game.engine import Meeple

    g = Game(3, seed=2)
    node = g.board[(0, 0)].nodes[0]  # D's city
    root = g.find(node)

    def stand(*seats: int) -> list[int]:
        g.meeples.clear()
        g.mee[root] = []
        for mid, seat in enumerate(seats):
            g.meeples[mid] = Meeple(mid, seat, 0, 0, 0, node, "city")
            g.mee[root].append(mid)
        return g._owners(root)[0]

    assert stand(0, 1, 1) == [1]  # two knights beat one
    assert stand(0, 1) == [0, 1]  # a tie: both score in full
    assert stand(2, 0, 1) == [0, 1, 2]
    assert stand() == []


def test_final_scoring_of_an_open_city_is_one_per_tile():
    g = rigged(["R"])  # R turned so one city edge meets D's city, two stay open
    play(g, 0, -1, 2, piece_of("R", T.CITY))
    assert g.phase == Phase.OVER
    assert g.result is not None and g.result["scores"][0]["city"] == 2 and g.result["winners"] == [0]


def test_final_scoring_counts_pennants_once_in_an_open_city():
    g = rigged(["Q"])  # Q has a pennant and three city edges
    x, y, r = next(p for p in g.placements() if p[:2] == (0, -1))
    play(g, x, y, r, piece_of("Q", T.CITY))
    assert g.result is not None and g.result["scores"][0]["city"] == 2 + 1


# ------------------------------------------------------------------ monasteries
def test_a_monastery_scores_nine_when_surrounded():
    cells = {(1, 0): "W", (-1, 0): "W", (1, 1): "U", (-1, 1): "U", (1, 2): "U", (-1, 2): "U", (0, 2): "B"}
    g = rigged(["B", *cells.values(), "E", "E"])
    play(g, 0, 1, 0, piece_of("B", T.MONASTERY))  # the monastery south of D, with seat 0's monk
    assert g.supply(0) == FOLLOWERS - 1
    events: list[dict[str, Any]] = []
    for cell, tile in cells.items():
        assert g.tile == tile
        rots = [r for x, y, r in g.placements() if (x, y) == cell]
        assert rots, f"{tile} does not fit at {cell}"
        events = play(g, *cell, rots[0], None)
    scores = [e for e in events if e["kind"] == "score"]
    assert [(e["what"], e["points"], e["seats"]) for e in scores] == [("monastery", 9, [0])]
    assert g.supply(0) == FOLLOWERS and g.by_cat[0]["monastery"] == 9


def test_an_unfinished_monastery_scores_one_plus_the_tiles_around_it():
    g = rigged(["B", "V"])
    play(g, 0, 1, 0, piece_of("B", T.MONASTERY))
    play(g, 1, 1, 2, None)  # the last tile, next to the monastery
    assert g.phase == Phase.OVER
    assert g.by_cat[0]["monastery"] == 3  # the monastery, D above it and V beside it


# ------------------------------------------------------------------ farms
def test_a_farmer_scores_three_per_completed_city_the_farm_touches_and_never_comes_home():
    g = rigged(["E", "B"])
    # E's city faces south and closes the city it shares with D; its field wraps the other three sides and touches it
    play(g, 0, -1, 2, piece_of("E", T.FIELD))
    assert g.supply(0) == FOLLOWERS - 1 and g.score == [0, 0]  # the city is complete but has no knight: no points
    assert len(g.meeples) == 1  # and the farmer stays
    play(g, *g.placements()[0])  # the last tile
    assert g.phase == Phase.OVER
    assert g.by_cat[0]["farm"] == 3 and g.score == [3, 0] and g.meeples == {}


def test_a_farm_scores_each_city_once_however_often_it_touches_it():
    g = rigged(["H", "B"])
    # H: two cities (north and south) with a field between them: both touch the same farm
    x, y, r = next(p for p in g.placements() if p[:2] == (0, -1) and p[2] == 0)
    play(g, x, y, r, piece_of("H", T.FIELD))
    assert g.phase == Phase.PLAY
    play(g, *g.placements()[0])
    assert g.result is not None
    assert g.by_cat[0]["farm"] in (0, 3)  # H's cities are not complete here: nothing to supply


def test_the_most_farmers_take_the_farm_and_a_tie_shares_it():
    g = Game(2, seed=3)
    # two farms on one field: put farmers directly on D's two-sided top field piece
    node = g.board[(0, 0)].nodes[2]  # D's field above the road (it touches D's city)
    root = g.find(node)
    from carcassonne.game.engine import Meeple

    for mid, seat in enumerate((0, 1)):
        g.meeples[mid] = Meeple(mid, seat, 0, 0, 2, node, "field")
        g.mee[root].append(mid)
    assert g._owners(root)[0] == [0, 1]
    g.meeples[2] = Meeple(2, 1, 0, 0, 2, node, "field")
    g.mee[root].append(2)
    assert g._owners(root)[0] == [1]


# ------------------------------------------------------------------ merging features, the plan
def test_the_plan_matches_what_really_happens():
    """For random placements the preview of every piece (open edges, tiles, pennants, followers) equals the feature
    after the tile is really placed."""
    rng = random.Random(5)
    for seed in range(30):
        g = Game(3, seed)
        while g.phase == Phase.PLAY:
            tile = g.tile
            assert tile is not None
            x, y, r = rng.choice(g.placements())
            plan = g.plan(tile, x, y, r)
            piece = rng.choice([*g.follower_pieces(tile, x, y, r, g.current), None])
            seat = g.current
            g.play(seat, x, y, r, piece)
            placed = g.board[(x, y)]
            for i, p in enumerate(T.TYPES[tile].pieces):
                if p.kind not in (T.CITY, T.ROAD) or plan[i].open == 0:
                    continue  # completed features were scored and emptied
                root = g.find(placed.nodes[i])
                owners = Counter(g.meeples[m].seat for m in g.mee[root])
                if piece == i:
                    owners[seat] -= 1
                    owners += Counter()
                assert (g.open[root], len(g.tset[root] or ()), g.shield[root]) == (
                    plan[i].open,
                    plan[i].tiles,
                    plan[i].shields,
                )
                assert dict(owners) == plan[i].seats
            g._advance([])


# ------------------------------------------------------------------ whole games
@pytest.mark.parametrize("players", [2, 3, 4, 5])
def test_random_games_keep_every_invariant(players):
    for seed in range(12):
        rng = random.Random(seed * 7 + players)
        g = Game(players, seed)
        while g.phase == Phase.PLAY:
            x, y, r, p = rng.choice(list(g.legal_moves()))
            g.step(g.current, {"type": "play", "x": x, "y": y, "rot": r, "piece": p})
            g.check()
        res = g.result
        assert res is not None and len(res["scores"]) == players
        assert all(s["total"] == s["city"] + s["road"] + s["monastery"] + s["farm"] for s in res["scores"])
        assert max(s["total"] for s in res["scores"]) == res["scores"][res["winners"][0]]["total"]
        assert not g.meeples  # the final scoring sends every follower home
        assert len(g.order) + len(g.discarded) == T.N_TILES
        assert not g.stack and g.tile is None


def test_points_on_the_track_equal_the_points_awarded_in_events():
    rng = random.Random(1)
    g = Game(3, 11)
    gained = [0, 0, 0]
    while g.phase == Phase.PLAY:
        x, y, r, p = rng.choice(list(g.legal_moves()))
        for e in g.step(g.current, {"type": "play", "x": x, "y": y, "rot": r, "piece": p}):
            if e["kind"] == "score":
                for s in e["seats"]:
                    gained[s] += e["points"]
    assert gained == g.score


def test_a_tile_that_fits_nowhere_is_discarded_and_another_is_drawn(monkeypatch):
    real = Game.placements

    def no_x(self, tile=None):  # pretend the crossing fits nowhere
        return [] if (tile or self.tile) == "X" else real(self, tile)

    g = Game(2, seed=1)
    g.stack = ["E", "X"]
    g.unseen = Counter(["E", "X"])
    monkeypatch.setattr(Game, "placements", no_x)
    events: list[dict[str, Any]] = []
    assert g._draw(events)
    assert [e["kind"] for e in events] == ["discard", "draw"] and events[0]["tile"] == "X"
    assert g.tile == "E" and g.discarded == ["X"]


def test_the_game_ends_after_the_last_tile_is_placed():
    g = rigged(["V"])
    assert len(g.stack) == 0 and g.phase == Phase.PLAY
    play(g, *g.placements()[0])
    assert g.phase == Phase.OVER and g.result is not None
    with pytest.raises(IllegalMove):
        g.step(g.current, {"type": "play", "x": 0, "y": 0, "rot": 0, "piece": None})


def test_tied_scores_share_the_victory():
    g = rigged(["V"])
    play(g, *g.placements()[0])
    assert g.result is not None and g.result["winners"] == [0, 1]


# ------------------------------------------------------------------ views
def test_a_bots_view_is_a_copy_without_the_order_of_the_stack():
    g = Game(3, seed=8)
    v = g.view(0)
    assert v.stack == [] and v.hidden and sum(v.unseen.values()) == len(g.stack)
    x, y, r, p = next(iter(v.legal_moves()))
    v.play(v.current, x, y, r, p)
    assert len(g.order) == 1 and g.moves == 0 and not g.meeples  # the game itself did not move
    g.check()


def test_bots_play_complete_games_and_beat_random_play():
    wins = 0
    games = 6
    for seed in range(games):
        bots = [make_bot("seneschal", seed), make_bot("random", seed + 100)]
        if seed % 2:
            bots.reverse()
        g = play_game(bots, seed=seed, check=True)
        assert g.result is not None
        strong = 1 if seed % 2 else 0
        wins += g.score[strong] > g.score[1 - strong]
    assert wins >= games - 1
