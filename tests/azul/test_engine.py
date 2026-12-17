"""Azul's rules, one test per rule of the rulebook, plus invariants over many random games."""

from __future__ import annotations

import copy
import json
import random

import pytest

from azul.game.engine import (
    COLORS,
    FACTORIES,
    FIRST,
    FLOOR,
    PER_COLOR,
    Game,
    IllegalMove,
    N,
    floor_penalty,
    tile_score,
    wall_color,
)

BLUE, YELLOW, RED, BLACK, WHITE = range(5)


def fresh(players: int = 2, free: bool = False, seed: int = 1) -> Game:
    return Game(players, seed=seed, free_wall=free)


def clear_table(g: Game) -> None:
    """Take every tile off the factories and the centre (into the lid), so a test can lay out its own."""
    for f in g.factories:
        for t in f:
            g.lid[t] += 1
        f.clear()
    for c in range(N):
        g.lid[c] += g.center[c]
        g.center[c] = 0


def put(g: Game, factory: int, *tiles: int) -> None:
    for t in tiles:
        g.lid[t] -= 1  # keep the tile count right: they come out of the lid
        g.factories[factory].append(t)


# ------------------------------------------------------------------ setup
@pytest.mark.parametrize("players", [2, 3, 4])
def test_setup_follows_the_rulebook(players):
    g = fresh(players)
    assert len(g.factories) == FACTORIES[players] == {2: 5, 3: 7, 4: 9}[players]
    assert all(len(f) == 4 for f in g.factories)
    assert g.tiles() == [PER_COLOR] * N == [20] * 5
    assert len(g.bag) == 100 - 4 * len(g.factories)
    assert g.marker and g.phase == "offer" and g.current == 0
    assert all(p.score == 0 and not p.floor for p in g.players)
    g.check()


def test_the_wall_has_every_colour_once_per_row_and_column_shifted_by_one():
    rows = [[wall_color(r, c) for c in range(N)] for r in range(N)]
    assert rows[0] == [BLUE, YELLOW, RED, BLACK, WHITE]
    for r in range(1, N):
        assert rows[r] == [rows[r - 1][-1], *rows[r - 1][:-1]]  # the row above, moved one space to the right
    assert all(sorted(row) == list(range(N)) for row in rows)
    assert all(sorted(rows[r][c] for r in range(N)) == list(range(N)) for c in range(N))
    assert COLORS == ("blue", "yellow", "red", "black", "white")


def test_players_outside_two_to_four_are_refused():
    for n in (0, 1, 5):
        with pytest.raises(ValueError):
            Game(n)


def test_the_same_seed_gives_the_same_game():
    a, b = fresh(3, seed=9), fresh(3, seed=9)
    assert a.snapshot() == b.snapshot()
    assert fresh(3, seed=10).snapshot() != a.snapshot()


# ------------------------------------------------------------------ taking tiles
def test_taking_from_a_factory_moves_the_rest_to_the_centre():
    g = fresh()
    clear_table(g)
    put(g, 0, BLUE, BLUE, RED, BLACK)
    ev = g.step(0, {"type": "take", "source": 0, "color": BLUE, "line": 1})[0]
    assert g.factories[0] == [] and g.center == [0, 0, 1, 1, 0]
    assert g.players[0].lines[1] == [BLUE, 2]
    assert ev["to_center"] == [[RED, 1], [BLACK, 1]] and ev["placed"] == 2 and g.marker  # no marker from a factory
    assert g.current == 1


def test_taking_from_the_centre_takes_the_marker_once():
    g = fresh()
    clear_table(g)
    put(g, 0, RED, RED, BLACK, BLACK)
    put(g, 1, RED, BLUE, BLUE, BLUE)
    g.step(0, {"type": "take", "source": 0, "color": RED, "line": 2})
    assert g.center == [0, 0, 0, 2, 0]
    ev = g.step(1, {"type": "take", "source": "center", "color": BLACK, "line": 0})[0]
    assert ev["marker"] and not g.marker and g.next_start == 1
    assert g.players[1].floor == [FIRST, BLACK]  # the marker takes the leftmost free floor space, then the overflow
    assert g.players[1].lines[0] == [BLACK, 1]
    assert ev["floor_slots"] == [0, 1]
    # the marker does not come twice
    ev = g.step(0, {"type": "take", "source": 1, "color": BLUE, "line": 4})[0]
    assert not ev["marker"] and g.players[0].floor == []


def test_a_line_takes_one_colour_and_fills_from_the_right():
    g = fresh()
    clear_table(g)
    put(g, 0, BLUE, BLUE, BLUE, RED)
    put(g, 1, BLUE, RED, RED, RED)
    g.step(0, {"type": "take", "source": 0, "color": BLUE, "line": 3})
    g.step(1, {"type": "take", "source": 1, "color": RED, "line": 0})
    assert g.players[0].lines[3] == [BLUE, 3]
    assert g.players[1].lines[0] == [RED, 1] and g.players[1].floor == [RED, RED]  # one fits, the excess falls
    with pytest.raises(IllegalMove, match="cannot take"):  # line 4 holds blue
        g.step(0, {"type": "take", "source": "center", "color": RED, "line": 3})


def test_excess_tiles_fall_on_the_floor_and_beyond_seven_into_the_lid():
    g = fresh()
    clear_table(g)
    put(g, 0, BLUE, BLUE, BLUE, BLUE)
    g.players[0].floor = [YELLOW] * 5
    lid_before = g.lid[BLUE]
    ev = g.step(0, {"type": "take", "source": 0, "color": BLUE, "line": "floor"})[0]
    assert g.players[0].floor == [YELLOW] * 5 + [BLUE, BLUE]
    assert ev["floor_slots"] == [5, 6] and ev["lid"] == 2 and g.lid[BLUE] == lid_before + 2
    g.players[0].floor = [YELLOW] * 5  # (tiles are only counted by check() in complete positions)


def test_the_marker_is_taken_even_when_the_floor_is_full():
    g = fresh()
    clear_table(g)
    put(g, 0, RED, RED, BLUE, BLUE)
    g.step(0, {"type": "take", "source": 0, "color": RED, "line": 0})
    g.players[1].floor = [BLUE] * 7
    ev = g.step(1, {"type": "take", "source": "center", "color": BLUE, "line": "floor"})[0]
    assert ev["marker"] and g.next_start == 1 and g.players[1].floor == [BLUE] * 7
    assert FIRST not in g.players[1].floor and ev["lid"] == 2


def test_a_colour_already_on_the_wall_row_cannot_go_to_that_line():
    g = fresh()
    clear_table(g)
    c = wall_color(1, 3)
    g.players[0].wall[1][3] = c  # row 1 holds this colour
    g.lid[c] -= 1
    put(g, 0, c, c, c, BLUE if c != BLUE else RED)
    assert 1 not in g.lines_for(0, c) and 2 in g.lines_for(0, c)
    with pytest.raises(IllegalMove, match="already has"):
        g.step(0, {"type": "take", "source": 0, "color": c, "line": 1})
    g.step(0, {"type": "take", "source": 0, "color": c, "line": 2})  # the other lines are fine


def test_a_full_line_and_a_line_of_another_colour_are_refused():
    g = fresh()
    clear_table(g)
    g.players[0].lines[0] = [RED, 1]
    g.players[0].lines[2] = [BLUE, 1]
    g.lid[RED] -= 1
    g.lid[BLUE] -= 1
    put(g, 0, RED, RED, BLUE, BLUE)
    for line in (0, 2):  # line 0 is full, line 2 holds blue
        with pytest.raises(IllegalMove):
            g.step(0, {"type": "take", "source": 0, "color": RED, "line": line})
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "take", "source": 0, "color": BLUE, "line": 0})
    g.step(0, {"type": "take", "source": 0, "color": BLUE, "line": 2})
    assert g.players[0].lines[2] == [BLUE, 3]


@pytest.mark.parametrize(
    "action",
    [
        {"type": "take", "source": 9, "color": BLUE, "line": 0},
        {"type": "take", "source": -1, "color": BLUE, "line": 0},
        {"type": "take", "source": True, "color": BLUE, "line": 0},
        {"type": "take", "source": "elsewhere", "color": BLUE, "line": 0},
        {"type": "take", "source": 0, "color": 7, "line": 0},
        {"type": "take", "source": 0, "color": "blue", "line": 0},
        {"type": "take", "source": 0, "color": BLUE, "line": 5},
        {"type": "take", "source": 0, "color": BLUE, "line": -1},
        {"type": "take", "source": 0, "color": BLUE, "line": None},
        {"type": "take", "source": 0, "color": BLUE},
        {"type": "wall", "col": 0},
        {"type": "nonsense"},
        {},
    ],
)
def test_nonsense_is_refused_and_leaves_the_game_untouched(action):
    g = fresh()
    clear_table(g)
    put(g, 0, RED, RED, BLACK, BLACK)
    before = json.dumps(g.snapshot(), sort_keys=True)
    with pytest.raises(IllegalMove):
        g.step(0, action)
    assert json.dumps(g.snapshot(), sort_keys=True) == before


def test_only_the_player_on_turn_may_pick_and_only_tiles_that_are_there():
    g = fresh()
    clear_table(g)
    put(g, 0, RED, RED, BLACK, BLACK)
    with pytest.raises(IllegalMove, match="not your turn"):
        g.step(1, {"type": "take", "source": 0, "color": RED, "line": 0})
    with pytest.raises(IllegalMove, match="no such tile"):
        g.step(0, {"type": "take", "source": 0, "color": BLUE, "line": 0})
    with pytest.raises(IllegalMove, match="no such tile"):
        g.step(0, {"type": "take", "source": "center", "color": RED, "line": 0})
    with pytest.raises(IllegalMove, match="no such tile"):
        g.step(0, {"type": "take", "source": 1, "color": RED, "line": 0})  # an empty factory


def test_legal_actions_match_what_step_accepts():
    rng = random.Random(3)
    sources = [*range(9), "center"]
    for seed in range(8):
        g = fresh(rng.choice([2, 3, 4]), free=bool(seed % 2), seed=seed)
        while g.phase != "over":
            if g.needs_advance():
                g.advance()
                continue
            seat = g.current if g.phase == "offer" else next(iter(g.pending))
            legal = g.legal_actions(seat)
            assert legal
            if g.phase == "offer":
                tries = [
                    {
                        "type": "take",
                        "source": rng.choice(sources),
                        "color": rng.randrange(N),
                        "line": rng.choice([*range(N), "floor"]),
                    }
                    for _ in range(40)
                ]
                for action in [*tries, *rng.sample(legal, min(5, len(legal)))]:
                    trial = copy.deepcopy(g)
                    try:
                        trial.step(seat, action)
                        ok = True
                    except IllegalMove:
                        ok = False
                    assert ok == (action in legal), (action, g.snapshot())
            g.step(seat, rng.choice(legal))


# ------------------------------------------------------------------ the end of the offer phase and the wall-tiling
def test_the_offer_ends_when_everything_is_taken():
    g = fresh()
    clear_table(g)
    put(g, 0, RED, RED, RED, RED)
    g.step(0, {"type": "take", "source": 0, "color": RED, "line": 3})
    assert g.phase == "tiling" and g.current is None and g.needs_advance()
    with pytest.raises(IllegalMove):
        g.step(1, {"type": "take", "source": 0, "color": RED, "line": 0})


def tile_round(g: Game):
    events = g.advance()
    assert g.phase == "floor"
    return events


def test_a_complete_line_puts_its_rightmost_tile_on_its_colour_and_the_rest_in_the_lid():
    g = fresh()
    clear_table(g)
    g.players[0].lines[1] = [RED, 2]
    g.players[0].lines[2] = [BLUE, 2]  # incomplete: stays
    g.players[0].lines[3] = [BLACK, 4]
    g.phase, g.current = "tiling", None
    lid = g.lid[:]
    events = g.advance()
    p = g.players[0]
    assert p.wall[1][next(c for c in range(N) if wall_color(1, c) == RED)] == RED
    assert p.wall[3][next(c for c in range(N) if wall_color(3, c) == BLACK)] == BLACK
    assert p.lines == [[-1, 0], [-1, 0], [BLUE, 2], [-1, 0], [-1, 0]]
    assert g.lid[RED] == lid[RED] + 1 and g.lid[BLACK] == lid[BLACK] + 3
    assert [e["row"] for e in events if e["kind"] == "tile"] == [1, 3]  # top to bottom
    assert p.score == 2 and g.phase == "floor"


def test_scoring_examples_from_the_rulebook():
    def wall_of(cells):
        w = [[-1] * N for _ in range(N)]
        for r, c in cells:
            w[r][c] = 0
        return w

    assert tile_score(wall_of([(2, 2)]), 2, 2) == 1  # alone
    assert tile_score(wall_of([(2, 1), (2, 2), (2, 3)]), 2, 2) == 3  # three in a row
    assert tile_score(wall_of([(1, 2), (2, 2), (3, 2)]), 2, 2) == 3  # three in a column
    assert tile_score(wall_of([(2, 1), (2, 2), (2, 3), (2, 4), (1, 2), (0, 2), (3, 2)]), 2, 2) == 4 + 4  # both
    # the rulebook's picture: 4 along the row and 3 down the column = 7
    assert tile_score(wall_of([(2, 0), (2, 1), (2, 2), (2, 3), (1, 2), (3, 2)]), 2, 2) == 4 + 3
    # a tile next to others that are not in line with it counts only its own runs
    assert tile_score(wall_of([(1, 1), (3, 3), (2, 2)]), 2, 2) == 1
    assert tile_score(wall_of([(2, 2), (2, 3), (0, 3), (1, 3)]), 2, 2) == 2


def test_tiles_laid_in_one_round_score_in_order_and_count_each_other():
    g = fresh()
    clear_table(g)
    # rows 0 and 1 finish this round: the second tile touches the first
    g.players[0].lines[0] = [BLUE, 1]
    col_blue = wall_color(0, 0)
    assert col_blue == BLUE
    c1 = next(c for c in range(N) if wall_color(1, c) == WHITE)  # (1, 0): below (0, 0)
    g.players[0].lines[1] = [WHITE, 2]
    g.phase, g.current = "tiling", None
    g.advance()
    assert g.players[0].wall[0][0] == BLUE and g.players[0].wall[1][c1] == WHITE and c1 == 0
    assert g.players[0].score == 1 + 2  # the blue alone, then the white makes a column of two


def test_floor_line_costs_points_and_never_below_zero():
    assert FLOOR == (-1, -1, -2, -2, -2, -3, -3)
    assert [floor_penalty(n) for n in range(8)] == [0, -1, -2, -4, -6, -8, -11, -14]
    g = fresh()
    clear_table(g)
    g.players[0].score = 10
    g.players[0].floor = [FIRST, BLUE, BLUE, RED, RED]  # the rulebook's Peter: four tiles and the marker lose 8
    g.players[1].score = 3
    g.players[1].floor = [RED] * 7
    g.next_start = 0
    lid = g.lid[:]
    g.phase, g.current = "floor", None
    events = g.advance()
    assert [p.score for p in g.players] == [2, 0]
    assert events[0]["penalty"] == -8 and events[1]["penalty"] == -3  # the second cannot drop below 0
    assert all(p.floor == [] for p in g.players)
    assert g.lid[BLUE] == lid[BLUE] + 2 and g.lid[RED] == lid[RED] + 2 + 7  # the marker is not put in the lid
    assert g.next_start == 0 and g.phase == "refill"


def test_the_player_with_the_marker_starts_the_next_round_and_the_marker_returns_to_the_centre():
    g = fresh(3)
    g.players[2].floor = [FIRST]
    clear_table(g)
    g.phase, g.current = "floor", None
    g.advance()
    assert g.phase == "refill"
    ev = g.advance()[0]
    assert g.phase == "offer" and g.current == 2 and g.starter == 2 and g.marker and ev["starter"] == 2
    assert all(len(f) == 4 for f in g.factories) and g.round == 2
    g.check()


def test_nobody_taking_the_marker_keeps_the_same_starter():
    g = fresh()
    g.starter = 1
    clear_table(g)
    g.phase, g.current = "floor", None
    g.advance()
    g.advance()
    assert g.starter == 1 and g.current == 1


def test_the_bag_is_refilled_from_the_lid_and_may_run_short():
    g = fresh()
    clear_table(g)
    g.lid = [3, 3, 3, 3, 3]
    g.bag = [BLUE, RED]
    g.phase, g.current = "refill", None
    # the rest of the tiles are on the walls and floors for this test
    g.players[0].wall[0] = [0, 1, 2, 3, 4]
    g.players[0].wall[1] = [4, 0, 1, 2, 3]
    g.players[0].wall[2] = [3, 4, 0, 1, 2]
    g.players[0].wall[3] = [2, 3, 4, 0, 1]
    g.players[0].wall[4] = [1, 2, 3, 4, 0]
    g.players[1].floor = []
    g.advance()
    assert len(g.factories[0]) == 4 and sum(map(len, g.factories)) == 17 < 20  # 2 from the bag + 15 from the lid
    assert g.bag == [] and g.lid == [0] * N


# ------------------------------------------------------------------ the end of the game
def test_a_complete_row_ends_the_game_after_the_floors_and_pays_the_bonuses():
    g = fresh()
    clear_table(g)
    p = g.players[0]
    p.wall[0] = [0, 1, 2, 3, 4]  # row done
    for r in (1, 2, 3, 4):
        p.wall[r][0] = wall_color(r, 0)  # column 0 done
    p.score = 10
    p.floor = [BLUE]
    g.phase, g.current = "floor", None
    for t in range(N):
        g.lid[t] -= sum(row.count(t) for row in p.wall)
    g.lid[BLUE] -= 1
    g.advance()
    assert g.phase == "bonus" and p.score == 9
    events = g.advance()
    assert p.rows_done() == [0] and p.cols_done() == [0]
    bonus = events[0]
    assert bonus["rows"] == [0] and bonus["cols"] == [0] and bonus["points"] == 2 + 7 and bonus["colors"] == []
    assert p.score == 9 + 9 and g.phase == "over" and g.result["winners"] == [0]


def test_ten_points_for_each_colour_with_all_five_tiles_on_the_wall():
    g = fresh()
    clear_table(g)
    p = g.players[1]
    for r in range(N):
        p.wall[r][next(c for c in range(N) if wall_color(r, c) == RED)] = RED
    assert p.colors_done() == [RED]
    g.players[0].wall[2] = [3, 4, 0, 1, 2]  # somebody finishes a row, the game ends
    g.phase, g.current = "floor", None
    g.advance()
    events = g.advance()
    assert events[1]["colors"] == [RED] and events[1]["rows"] == [] and events[1]["points"] == 10
    assert g.players[1].score == 10 and g.players[0].score == 2


def test_ties_go_to_more_complete_rows_else_the_win_is_shared():
    g = fresh(3)
    clear_table(g)
    g.players[0].wall[0] = [0, 1, 2, 3, 4]
    g.players[1].wall[0] = [0, 1, 2, 3, 4]
    g.players[1].wall[1] = [4, 0, 1, 2, 3]
    g.players[0].score = 18  # +2 for its row = 20
    g.players[1].score = 16  # +4 for its two rows = 20
    g.players[2].score = 20
    g.phase, g.current = "bonus", None
    g.advance()
    assert [p.score for p in g.players] == [20, 20, 20]
    assert g.result["winners"] == [1]  # two rows beat one and none
    g2 = fresh(2)
    clear_table(g2)
    g2.players[0].wall[0] = [0, 1, 2, 3, 4]
    g2.players[1].wall[0] = [0, 1, 2, 3, 4]
    g2.players[0].score = g2.players[1].score = 5
    g2.phase, g2.current = "bonus", None
    g2.advance()
    assert g2.result["winners"] == [0, 1]  # the victory is shared


def test_a_game_without_a_complete_row_goes_on_to_the_next_round():
    g = fresh()
    clear_table(g)
    g.phase, g.current = "floor", None
    g.advance()
    assert g.phase == "refill"


# ------------------------------------------------------------------ the grey side (variant)
def test_free_wall_lets_the_player_choose_any_free_space_of_the_row():
    g = fresh(free=True)
    clear_table(g)
    g.players[0].lines[1] = [RED, 2]
    g.players[0].lines[2] = [BLUE, 3]
    g.phase, g.current = "tiling", None
    assert g.advance() == [] and g.pending == {0: 1}  # waits for a choice at line 1
    assert not g.needs_advance()
    assert [a["col"] for a in g.legal_actions(0)] == [0, 1, 2, 3, 4]
    with pytest.raises(IllegalMove):
        g.step(1, {"type": "wall", "col": 0})
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "wall", "col": 5})
    events = g.step(0, {"type": "wall", "col": 3})
    assert g.players[0].wall[1][3] == RED
    assert g.pending == {0: 2}, "the next finished line also needs a choice"
    assert events[0]["col"] == 3
    g.step(0, {"type": "wall", "col": 0})
    assert g.pending == {} and g.phase == "floor"


def test_free_wall_no_colour_twice_in_a_column_and_not_in_a_row():
    g = fresh(free=True)
    clear_table(g)
    g.players[0].wall[0][2] = RED
    assert g.space_for(0, 1, RED) == [0, 1, 3, 4]  # column 2 already holds red
    assert g.space_for(0, 0, RED) == []  # the row has it
    g.players[0].wall[1][0] = BLUE
    assert g.space_for(0, 1, YELLOW) == [1, 2, 3, 4]  # the blue in column 0 fills that space
    assert not g.can_fill(0, 0, RED)  # a pattern line needs a wall row without that colour


def test_free_wall_a_line_that_has_no_space_left_loses_its_tiles_to_the_lid():
    g = fresh(free=True)
    clear_table(g)
    p = g.players[0]
    # row 4 has one free space, in a column that already holds red
    p.wall[4] = [YELLOW, BLUE, BLACK, WHITE, -1]
    p.wall[0][4] = RED
    p.lines[4] = [RED, 5]
    g.phase, g.current = "tiling", None
    events = g.advance()
    assert events[0]["kind"] == "lost" and events[0]["lid"] == 5 and p.lines[4] == [-1, 0] and g.phase == "floor"


def test_free_wall_a_pick_needs_a_space_to_go_to_later():
    g = fresh(free=True)
    clear_table(g)
    p = g.players[0]
    p.wall[4] = [YELLOW, BLUE, BLACK, WHITE, -1]
    p.wall[0][4] = RED
    put(g, 0, RED, RED, BLUE, BLUE)
    assert 4 not in g.lines_for(0, RED)
    with pytest.raises(IllegalMove, match="no space"):
        g.step(0, {"type": "take", "source": 0, "color": RED, "line": 4})


def test_free_wall_is_scored_like_the_coloured_side():
    g = fresh(free=True)
    clear_table(g)
    g.players[0].wall[2] = [-1, YELLOW, -1, -1, -1]
    g.players[0].lines[2] = [RED, 3]
    g.phase, g.current = "tiling", None
    g.advance()
    g.step(0, {"type": "wall", "col": 2})
    assert g.players[0].score == 2  # next to the yellow


# ------------------------------------------------------------------ hidden information and invariants
def test_the_snapshot_and_the_bots_view_do_not_show_the_bag_order():
    g = fresh()
    snap = g.snapshot()
    assert snap["bag"] == len(g.bag) and "bag_order" not in snap
    assert all(len(json.dumps(v)) < 4000 for v in snap.values())
    v = g.view(0)
    assert v.bag == sorted(g.bag) and v is not g
    v.step(0, v.legal_actions(0)[0])  # a view is a copy: playing it does not touch the game
    assert g.moves == 0 and g.current == 0


@pytest.mark.parametrize("free", [False, True])
@pytest.mark.parametrize("players", [2, 3, 4])
def test_random_games_keep_every_invariant(players, free):
    for seed in range(25):
        g = Game(players, seed=seed, free_wall=free)
        rng = random.Random(seed)
        while g.phase != "over":
            g.check()
            if g.needs_advance():
                g.advance()
                continue
            seat = g.current if g.phase == "offer" else rng.choice(list(g.pending))
            g.step(seat, rng.choice(g.legal_actions(seat)))
        g.check()
        assert g.result and any(p.rows_done() for p in g.players)
        assert g.result["scores"] == [p.score for p in g.players]
        assert all(s >= 0 for s in g.result["scores"])
        assert g.tiles() == [PER_COLOR] * N
