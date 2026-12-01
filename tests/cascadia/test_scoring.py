"""Every wildlife scoring card, the habitat corridors and the majorities, on hand-built boards.

Hexes are (q, r); the six neighbours of (0, 0) are (1,-1) (1,0) (0,1) (-1,1) (-1,0) (0,-1), in that order around it.
"""

from __future__ import annotations

import pytest

from cascadia.game import scoring as sc
from cascadia.game.tiles import ANIMALS, DIRS, HABITAT_TILES

RING = [(1, -1), (1, 0), (0, 1), (-1, 1), (-1, 0), (0, -1)]


def on(animal: str, *cells: tuple[int, int]) -> dict:
    return dict.fromkeys(cells, animal)


def mix(*parts: dict) -> dict:
    out: dict = {}
    for p in parts:
        out.update(p)
    return out


def line(start, d, n):
    q, r = start
    dq, dr = DIRS[d]
    return [(q + dq * i, r + dr * i) for i in range(n)]


# ------------------------------------------------------------------ bears
def test_bear_a_counts_pairs():
    two_pairs = on("bear", (0, 0), (1, 0), (4, 0), (4, 1))
    assert sc.score_animal("bear", "A", two_pairs) == 11
    assert sc.score_animal("bear", "A", on("bear", (0, 0), (1, 0))) == 4
    assert sc.score_animal("bear", "A", on("bear", (0, 0), (1, 0), (2, 0))) == 0  # a trio is not a pair
    four = on("bear", *[(5 * i, 0) for i in range(4) for _ in (0,)], *[(5 * i + 1, 0) for i in range(4)])
    assert sc.score_animal("bear", "A", four) == 27


def test_bear_groups_that_touch_are_one_group():
    # two pairs that touch make a group of four: no pairs at all
    touching = on("bear", (0, 0), (1, 0), (0, 1), (1, 1))
    assert sc.score_animal("bear", "A", touching) == 0
    assert sc.score_animal("bear", "D", touching) == 13


def test_bear_b_trios():
    assert sc.score_animal("bear", "B", on("bear", (0, 0), (1, 0), (2, 0))) == 10
    assert sc.score_animal("bear", "B", on("bear", (0, 0), (1, 0), (2, 0), (6, 0), (6, 1), (7, 0))) == 20
    assert sc.score_animal("bear", "B", on("bear", (0, 0), (1, 0), (2, 0), (3, 0))) == 0


def test_bear_c_and_its_bonus():
    one, two, three = (0, 0), [(4, 0), (5, 0)], [(8, 0), (9, 0), (10, 0)]
    assert sc.score_animal("bear", "C", on("bear", one, *two, *three)) == 2 + 5 + 8 + 3
    assert sc.score_animal("bear", "C", on("bear", one, *two)) == 2 + 5  # no bonus without all three sizes
    assert sc.score_animal("bear", "C", on("bear", *line((0, 0), 1, 4))) == 0  # four is too big


def test_bear_d():
    bears = on("bear", (0, 0), (1, 0), (4, 0), (5, 0), (6, 0), (9, 0), (10, 0), (11, 0), (12, 0), (20, 0))
    assert sc.score_animal("bear", "D", bears) == 5 + 8 + 13


# ------------------------------------------------------------------ elk
def test_elk_a_lines():
    assert sc.score_animal("elk", "A", on("elk", *line((0, 0), 1, 4))) == 13
    assert sc.score_animal("elk", "A", on("elk", *line((0, 0), 1, 5))) == 13 + 2  # a line of five is four and one
    assert sc.score_animal("elk", "A", on("elk", *line((0, 0), 2, 3))) == 9  # any of the three directions
    assert sc.score_animal("elk", "A", on("elk", *line((0, 0), 3, 2))) == 5


def test_elk_a_picks_the_best_split():
    # a hex of 7 elk (a centre and its ring): the best split is a line of 3 through the centre and two pairs
    plus = on("elk", (0, 0), *RING)
    assert sc.score_animal("elk", "A", plus) == 9 + 5 + 5
    # every elk alone would be worth less
    assert 19 > 7 * 2


def test_elk_b_shapes():
    tri = on("elk", (0, 0), (1, 0), (0, 1))
    assert sc.score_animal("elk", "B", tri) == 9
    rhombus = on("elk", (0, 0), (1, 0), (0, 1), (1, 1))
    assert sc.score_animal("elk", "B", rhombus) == 13
    assert (
        sc.score_animal("elk", "B", on("elk", *line((0, 0), 1, 3))) == 5 + 2
    )  # a straight three is a pair and a single
    assert sc.score_animal("elk", "B", on("elk", (0, 0), (9, 9))) == 4


def test_elk_c_herds():
    for n, pts in ((1, 2), (2, 4), (3, 7), (4, 10), (5, 14), (6, 18), (7, 23), (8, 28), (9, 28)):
        assert sc.score_animal("elk", "C", on("elk", *line((0, 0), 1, n))) == pts


def test_elk_d_rings():
    assert sc.score_animal("elk", "D", on("elk", *RING)) == 21
    assert sc.score_animal("elk", "D", on("elk", *RING[:4])) == 12
    assert sc.score_animal("elk", "D", on("elk", *RING[:5])) == 16
    assert sc.score_animal("elk", "D", on("elk", RING[0], RING[2])) == 2 + 2  # not neighbours around the ring
    assert sc.score_animal("elk", "D", on("elk", RING[0], RING[1])) == 5
    # a straight line of three is no arc of one ring: a pair and a single
    assert sc.score_animal("elk", "D", on("elk", *line((0, 0), 1, 3))) == 5 + 2


# ------------------------------------------------------------------ salmon
def test_salmon_runs():
    run3 = on("salmon", *line((0, 0), 1, 3))
    assert sc.score_animal("salmon", "A", run3) == 8
    assert sc.score_animal("salmon", "B", run3) == 9
    assert sc.score_animal("salmon", "C", run3) == 10
    assert sc.score_animal("salmon", "C", on("salmon", (0, 0), (1, 0))) == 0
    assert sc.score_animal("salmon", "A", on("salmon", *line((0, 0), 1, 9))) == 25
    assert sc.score_animal("salmon", "B", on("salmon", *line((0, 0), 1, 9))) == 17
    assert sc.score_animal("salmon", "C", on("salmon", *line((0, 0), 1, 9))) == 15


def test_salmon_triangle_is_a_run_and_a_tangle_is_not():
    assert sc.score_animal("salmon", "A", on("salmon", (0, 0), (1, 0), (0, 1))) == 8
    y = on("salmon", (0, 0), (1, 0), (-1, 1), (0, -1))  # a salmon touching three others: no run, no points
    assert sc.score_animal("salmon", "A", y) == 0
    ring = on("salmon", *RING)  # a ring of six, each touching two: one run of six
    assert sc.score_animal("salmon", "A", ring) == 20


def test_salmon_d_counts_neighbours_once():
    tokens = mix(on("salmon", (0, 0), (1, 0)), {(-1, 0): "bear", (2, 0): "hawk", (0, 1): "fox"})
    # the bear touches only the first salmon, the hawk the second, the fox touches both: 2 salmon + 3 animals
    assert sc.score_animal("salmon", "D", tokens) == 2 + 3


# ------------------------------------------------------------------ hawks
def test_hawk_a_lone_hawks():
    assert sc.score_animal("hawk", "A", on("hawk", (0, 0), (3, 0), (0, 4))) == 8
    assert sc.score_animal("hawk", "A", on("hawk", (0, 0), (1, 0), (5, 5))) == 2  # the touching pair does not count
    assert sc.score_animal("hawk", "A", on("hawk", *[(3 * i, 0) for i in range(9)])) == 26


def test_hawk_b_needs_a_line_of_sight():
    assert sc.score_animal("hawk", "B", on("hawk", (0, 0), (3, 0))) == 5
    assert sc.score_animal("hawk", "B", on("hawk", (0, 0), (3, 0), (6, 0))) == 9
    assert sc.score_animal("hawk", "B", on("hawk", (0, 0), (3, 1))) == 0  # not on a straight line
    assert sc.score_animal("hawk", "B", on("hawk", (0, 0))) == 0


def test_hawk_c_lines_and_blocking():
    assert sc.score_animal("hawk", "C", on("hawk", (0, 0), (3, 0))) == 3
    # the middle hawk blocks the view from end to end: two lines, not three
    assert sc.score_animal("hawk", "C", on("hawk", (0, 0), (3, 0), (6, 0))) == 6
    triangle = on("hawk", (0, 0), (3, 0), (0, 3))  # (0,0)-(3,0) along E, (0,0)-(0,3) along SE, (3,0)-(0,3) along SW
    assert sc.score_animal("hawk", "C", triangle) == 9
    assert sc.score_animal("hawk", "C", on("hawk", (0, 0), (1, 0))) == 3  # neighbours see each other too


def test_hawk_d_pairs_by_animals_between():
    two = mix(on("hawk", (0, 0), (3, 0)), {(1, 0): "bear", (2, 0): "elk"})
    assert sc.score_animal("hawk", "D", two) == 7
    one = mix(on("hawk", (0, 0), (3, 0)), {(1, 0): "bear", (2, 0): "bear"})
    assert sc.score_animal("hawk", "D", one) == 4
    three = mix(on("hawk", (0, 0), (4, 0)), {(1, 0): "bear", (2, 0): "elk", (3, 0): "fox"})
    assert sc.score_animal("hawk", "D", three) == 9
    assert sc.score_animal("hawk", "D", on("hawk", (0, 0), (3, 0))) == 0  # nothing between them


def test_hawk_d_each_hawk_in_one_pair():
    # three hawks in a row; the middle one can only be paired once: take the better pair
    tokens = mix(on("hawk", (0, 0), (3, 0), (6, 0)), {(1, 0): "bear", (2, 0): "elk", (4, 0): "bear"})
    assert sc.score_animal("hawk", "D", tokens) == 7


# ------------------------------------------------------------------ foxes
def test_fox_a_kinds_around():
    tokens = mix(on("fox", (0, 0)), {(1, 0): "bear", (0, 1): "elk", (-1, 1): "salmon", (-1, 0): "bear"})
    assert sc.score_animal("fox", "A", tokens) == 3
    with_fox = mix(
        tokens, on("fox", (0, -1))
    )  # another fox is a kind for the first (4) and has a bear and a fox around it (2)
    assert sc.score_animal("fox", "A", with_fox) == 4 + 2


def test_fox_b_pairs():
    tokens = mix(
        on("fox", (0, 0)), {(1, 0): "bear", (0, 1): "bear", (-1, 1): "salmon", (-1, 0): "salmon", (0, -1): "elk"}
    )
    assert sc.score_animal("fox", "B", tokens) == 5
    three = mix(on("fox", (0, 0)), dict(zip(RING, ["bear", "bear", "salmon", "salmon", "hawk", "hawk"], strict=True)))
    assert sc.score_animal("fox", "B", three) == 7
    assert sc.score_animal("fox", "B", mix(on("fox", (0, 0)), {(1, 0): "fox", (0, 1): "fox"})) >= 0


def test_fox_c_most_common():
    tokens = mix(on("fox", (0, 0)), {(1, 0): "elk", (0, 1): "elk", (-1, 1): "elk", (-1, 0): "bear"})
    assert sc.score_animal("fox", "C", tokens) == 3
    assert sc.score_animal("fox", "C", on("fox", (0, 0), (1, 0))) == 0  # other foxes are not counted


def test_fox_d_pairs_of_foxes():
    foxes = on("fox", (0, 0), (1, 0))
    around = {(-1, 0): "bear", (0, 1): "bear", (2, 0): "elk", (1, -1): "elk"}  # all touch one fox or the other
    assert sc.score_animal("fox", "D", mix(foxes, around)) == 7
    assert sc.score_animal("fox", "D", on("fox", (0, 0), (5, 5))) == 0  # no touching pair of foxes
    # three foxes in a row: only two can pair
    row = mix(on("fox", (0, 0), (1, 0), (2, 0)), {(-1, 0): "bear", (0, -1): "bear"})
    assert sc.score_animal("fox", "D", row) == 5


# ------------------------------------------------------------------ family card, whole sets
def test_family_card():
    tokens = mix(
        on("bear", (0, 0)), on("bear", (9, 9)), on("salmon", (1, 0), (2, 0), (3, 0)), on("fox", (5, 0), (6, 0))
    )
    assert sc.score_animal("bear", sc.FAMILY, tokens) == 2 + 2
    assert sc.score_animal("salmon", sc.FAMILY, tokens) == 9
    assert sc.score_animal("fox", sc.FAMILY, tokens) == 5
    assert sc.score_animal("hawk", sc.FAMILY, tokens) == 0


def test_every_card_scores_nothing_on_an_empty_board_and_never_negative():
    for animal in ANIMALS:
        for card in "ABCD":
            assert sc.score_animal(animal, card, {}) == 0


def test_cards_tables_are_complete():
    for animal in ANIMALS:
        assert set(sc.CARD_TABLES[animal]) == set("ABCD")
        for table in sc.CARD_TABLES[animal].values():
            assert table["rows"] and table["head"]


# ------------------------------------------------------------------ habitats
def board_edges(*tiles):
    return {h: e for h, e in tiles}


def test_corridor_needs_matching_edges_on_both_sides():
    forest = ("forest",) * 6
    river = ("river",) * 6
    edges = {(0, 0): forest, (1, 0): forest, (2, 0): river, (3, 0): river, (1, 1): forest}
    sizes = sc.corridor_sizes(edges)
    assert sizes["forest"] == 3 and sizes["river"] == 2
    assert sizes["mountain"] == 0


def test_corridor_of_two_habitat_tile_joins_either_side():
    # tile A: forest on the east edge, river on the west; tile B (to its east): forest west, prairie east
    a = ("river", "forest", "forest", "forest", "river", "river")
    b = ("prairie", "prairie", "prairie", "forest", "forest", "forest")
    sizes = sc.corridor_sizes({(0, 0): a, (1, 0): b})
    assert sizes["forest"] == 2
    assert sizes["river"] == 1 and sizes["prairie"] == 1


def test_corridor_requires_the_shared_edges_to_match():
    # two tiles touch, both have forest somewhere but not on the edge they share
    a = ("forest", "river", "river", "river", "forest", "forest")  # east edge is river
    b = ("forest", "forest", "forest", "river", "river", "river")  # west edge is river
    sizes = sc.corridor_sizes({(0, 0): a, (1, 0): b})
    assert sizes["forest"] == 1
    assert sizes["river"] == 2


def test_largest_corridor_counts_not_the_total():
    forest = ("forest",) * 6
    edges = {(0, 0): forest, (1, 0): forest, (5, 5): forest, (6, 5): forest, (7, 5): forest}
    assert sc.corridor_sizes(edges)["forest"] == 3


def test_two_habitat_tiles_chain_when_turned_to_match():
    t = next(t for t in HABITAT_TILES if len(t.terrains) == 2)
    a, b = t.terrains
    # turned one way and the other, neighbouring tiles meet on matching edges: A with A, then B with B, then A with A...
    chain = {(i, 0): t.rotated(1 if i % 2 == 0 else 4) for i in range(4)}
    sizes = sc.corridor_sizes(chain)
    assert sizes[a] == 2 and sizes[b] == 2


# ------------------------------------------------------------------ majorities
@pytest.mark.parametrize(
    ("sizes", "players", "bonus"),
    [
        ([5], 1, [0]),
        ([7], 1, [2]),
        ([9], 1, [2]),
        ([6, 4], 2, [2, 0]),
        ([5, 5], 2, [1, 1]),
        ([0, 0], 2, [0, 0]),
        ([8, 5, 4], 3, [3, 1, 0]),
        ([8, 8, 4], 3, [2, 2, 0]),
        ([8, 5, 5], 3, [3, 0, 0]),
        ([6, 6, 6], 3, [1, 1, 1]),
        ([6, 6, 6, 2], 4, [1, 1, 1, 0]),
        ([7, 7, 3, 3], 4, [2, 2, 0, 0]),
        ([7, 4, 3, 1], 4, [3, 1, 0, 0]),
        ([7, 0, 0], 3, [3, 0, 0]),
    ],
)
def test_majority_bonus(sizes, players, bonus):
    assert sc.majority_bonus(sizes, players) == bonus


def test_the_worked_example_from_the_rule_book():
    """Jade, Lee and Ash: mountains 6 / ? / 6 tie for most, forests a three-way tie, prairies second, wetlands most."""
    assert sc.majority_bonus([6, 5, 6], 3)[0] == 2  # Jade ties Ash for most mountains: 2
    assert sc.majority_bonus([4, 4, 4], 3)[0] == 1  # a three-way tie: 1 each
    assert sc.majority_bonus([7, 6, 8], 3)[0] == 1  # second most prairies: 1
    assert sc.majority_bonus([8, 7, 7], 3)[0] == 3  # most wetlands: 3
    assert sc.majority_bonus([5, 8, 6], 3)[0] == 0  # fewest rivers: nothing


def test_solo_rating():
    assert sc.solo_rating(59) is None
    assert sc.solo_rating(60) == "A good start!"
    assert sc.solo_rating(89) == "Very Good!"
    assert sc.solo_rating(120) == "Ascended!!"
