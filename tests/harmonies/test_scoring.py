from __future__ import annotations

from harmonies.game import scoring
from harmonies.game.board import layout
from harmonies.game.cards import ANIMALS, SPIRITS


def board(side: str, cells: dict[tuple[int, int], tuple[str, ...]]):
    lay = layout(side)
    stacks = [() for _ in range(len(lay))]
    for qr, st in cells.items():
        stacks[lay.index[qr]] = st
    return stacks


def test_trees():
    st = board(
        "A", {(0, 0): ("green",), (0, 2): ("brown", "green"), (2, 2): ("brown", "brown", "green"), (4, 2): ("brown",)}
    )
    land = scoring.landscapes(st, "A")
    assert land["trees"]["points"] == 1 + 3 + 7  # a lone brown token scores nothing


def test_mountains_only_count_next_to_another_mountain():
    st = board("A", {(0, 0): ("gray",), (4, 2): ("gray", "gray", "gray")})
    assert scoring.landscapes(st, "A")["mountains"]["points"] == 0
    st = board("A", {(0, 0): ("gray",), (0, 1): ("gray", "gray"), (4, 2): ("gray", "gray", "gray")})
    assert scoring.landscapes(st, "A")["mountains"]["points"] == 1 + 3  # the tall one stands alone


def test_fields_pay_per_group_of_two_or_more():
    st = board(
        "A",
        {
            (0, 0): ("yellow",),
            (0, 1): ("yellow",),
            (2, 0): ("yellow",),
            (4, 2): ("yellow",),
            (3, 2): ("yellow",),
            (4, 1): ("yellow",),
        },
    )
    assert (
        scoring.landscapes(st, "A")["fields"]["points"] == 5 + 5
    )  # a single token is no Field; four touching tokens are one


def test_buildings_need_three_colours_around_them():
    around = {(2, 1): ("gray", "red"), (1, 1): ("blue",), (2, 0): ("yellow",), (3, 0): ("green",)}
    assert scoring.landscapes(board("A", around), "A")["buildings"]["points"] == 5
    two = {(2, 1): ("brown", "red"), (1, 1): ("blue",), (2, 0): ("blue",), (3, 0): ("yellow",)}
    assert scoring.landscapes(board("A", two), "A")["buildings"]["points"] == 0
    lone = {(2, 1): ("red",), (1, 1): ("blue",), (2, 0): ("yellow",), (3, 0): ("green",)}
    assert scoring.landscapes(board("A", lone), "A")["buildings"]["points"] == 0  # a lone red token is not a Building
    stacked = {(2, 1): ("gray", "red"), (1, 1): ("brown", "red"), (2, 0): ("yellow",), (3, 0): ("green",)}
    assert scoring.landscapes(board("A", stacked), "A")["buildings"]["points"] == 5  # only the one with three colours


def test_only_the_top_token_counts_for_neighbours():
    st = {(2, 1): ("gray", "red"), (1, 1): ("brown", "green"), (2, 0): ("yellow",), (3, 0): ("brown", "brown", "green")}
    assert scoring.landscapes(board("A", st), "A")["buildings"]["points"] == 0  # two greens and a yellow: two colours


def test_river_length_and_points():
    assert [scoring.river_points(n) for n in range(0, 10)] == [0, 0, 2, 5, 8, 11, 15, 19, 23, 27]
    line = board("A", {(q, 2): ("blue",) for q in range(5)})
    assert scoring.river_length("A", line) == (5, scoring.river_length("A", line)[1])
    assert scoring.landscapes(line, "A")["water"]["points"] == 11
    # a branch that is not on the shortest path between the ends does not lengthen the river
    chain = board(
        "A",
        {
            (0, 0): ("blue",),
            (0, 1): ("blue",),
            (1, 1): ("blue",),
            (1, 2): ("blue",),
            (2, 1): ("blue",),
            (2, 2): ("blue",),
        },
    )
    assert scoring.river_length("A", chain)[0] == 5
    assert scoring.landscapes(chain, "A")["water"]["points"] == 11


def test_only_the_best_river_counts():
    st = board("A", {(0, 0): ("blue",), (0, 1): ("blue",), (4, 0): ("blue",), (4, 1): ("blue",), (4, 2): ("blue",)})
    assert scoring.landscapes(st, "A")["water"]["points"] == 5  # 3 tokens, the other river of 2 is lost


def test_islands_on_side_b():
    lay = layout("B")
    assert scoring.landscapes([() for _ in range(len(lay))], "B")["water"]["points"] == 5  # at least one island
    wall = board("B", {(2, r): ("blue",) for r in range(-1, 3)})  # a column of water cuts the board in two
    water = scoring.landscapes(wall, "B")["water"]
    assert water["count"] == 2 and water["points"] == 10
    ring = {(3, 0): ("blue",), (3, 1): ("blue",), (2, 0): ("blue",), (2, 1): ("blue",)}
    assert scoring.landscapes(board("B", ring), "B")["water"]["count"] == 1  # a pond cuts nothing off


def test_animal_cards_score_the_topmost_space_without_a_cube():
    shrew = next(c for c in ANIMALS if c.key == "shrew")
    assert [scoring.animal_points(shrew.id, k) for k in range(4)] == [0, 5, 10, 17]
    assert scoring.animal_points(shrew.id, 9) == 17


def test_spirits_by_the_rule_book():
    s = {c.key: c for c in SPIRITS}
    # the rule book's two examples: 4 per Mountain of height 2 or 3 (isolated included);
    # 2 per group of 1-2 yellow tokens and 10 per group of 3 or more
    mountains = board("A", {(0, 0): ("gray", "gray"), (4, 2): ("gray", "gray", "gray"), (2, 2): ("gray",)})
    assert scoring.spirit_points("ram", mountains, "A") == 8
    yellow = board(
        "A",
        {
            (0, 0): ("yellow",),
            (0, 1): ("yellow",),
            (2, 0): ("yellow",),
            (4, 0): ("yellow",),
            (4, 1): ("yellow",),
            (4, 2): ("yellow",),
        },
    )
    assert scoring.spirit_points("lion", yellow, "A") == 2 + 2 + 10
    assert scoring.spirit_points("butterfly", yellow, "A") == 5 * 3
    trees = board("A", {(0, 0): ("green",), (0, 2): ("brown", "green"), (2, 2): ("brown", "brown", "green")})
    assert scoring.spirit_points("deer", trees, "A") == 8
    assert scoring.spirit_points("owl", trees, "A") == 3 + 3 + 1
    assert scoring.spirit_points("marmot", mountains, "A") == 3 + 1 + 3
    water = board("A", {(0, 0): ("blue",), (0, 1): ("blue",), (4, 2): ("blue",)})
    assert scoring.spirit_points("turtle", water, "A") == 6
    assert scoring.spirit_points("dragonfly", water, "A") == 7
    houses = board("A", {(0, 0): ("gray", "red"), (0, 1): ("brown", "red"), (4, 2): ("red", "red")})
    assert scoring.spirit_points("raven", houses, "A") == 8
    assert scoring.spirit_points("stork", houses, "A") == 6
    assert set(s) == {"lion", "butterfly", "deer", "owl", "raven", "stork", "ram", "marmot", "dragonfly", "turtle"}


def test_solo_suns_follow_the_chart():
    assert [
        scoring.solo_rating(t, "B", "ram")["score_suns"] for t in (39, 40, 70, 90, 110, 130, 140, 150, 160, 200)
    ] == [0, 1, 2, 3, 4, 5, 6, 7, 8, 8]
    # the rule book's own example: 130 points (5 suns) on side A (+1) with the Lion (+1) is 7 suns
    assert scoring.solo_rating(130, "A", "lion")["suns"] == 7
    assert scoring.solo_rating(130, "B", None)["suns"] == 5 + 0 + 2
