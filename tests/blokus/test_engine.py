from __future__ import annotations

import random

import pytest

from blokus.game.engine import PUZZLES, VARIANTS, Game, IllegalMove, variant_for
from blokus.game.pieces import BY_SIZE, MONOMINO, ORIENTS, PIECES, SIZES

BLUE, YELLOW, RED, GREEN = range(4)
I1, I2, I3, V3 = 0, 1, 2, 3
X5 = next(p.id for p in PIECES if p.name == "X5")
I5 = next(p.id for p in PIECES if p.name == "I5")
O4 = next(p.id for p in PIECES if p.name == "O4")


def place(piece: int, *cells, color: int | None = None) -> dict:
    a = {"type": "place", "piece": piece, "cells": [list(c) for c in cells]}
    if color is not None:
        a["color"] = color
    return a


def snap(g: Game):
    return (g.snapshot(), list(g.own), g.occ, [list(r) for r in g.remaining], g.current)


# ------------------------------------------------------------------ the standard rules
def test_first_piece_must_cover_a_corner():
    g = Game("classic")
    with pytest.raises(IllegalMove, match="corner"):
        g.step(0, place(I2, (5, 5), (6, 5)))
    before = snap(g)
    with pytest.raises(IllegalMove):
        g.step(0, place(I2, (1, 0), (2, 0)))
    assert snap(g) == before
    g.step(0, place(I2, (0, 0), (1, 0)))
    assert g.current == YELLOW
    # any free corner will do, for any colour: yellow takes the opposite one
    g.step(1, place(I1, (19, 19)))
    # a taken corner is gone
    g.step(2, place(I1, (19, 0)))
    with pytest.raises(IllegalMove):
        g.step(3, place(I1, (0, 0)))


def test_pieces_touch_their_own_colour_only_at_corners():
    g = Game("classic")
    for seat, corner in enumerate(((0, 0), (19, 0), (19, 19), (0, 19))):
        g.step(seat, place(I1, corner))
    # blue's second piece: edge contact is illegal, no contact is illegal, a corner contact is legal
    with pytest.raises(IllegalMove, match="corner"):
        g.step(0, place(I2, (1, 0), (2, 0)))
    with pytest.raises(IllegalMove, match="touch"):
        g.step(0, place(I2, (5, 5), (6, 5)))
    g.step(0, place(I2, (1, 1), (2, 1)))
    g.check()


def test_other_colours_may_touch_edge_to_edge():
    rng = random.Random(9)
    g = Game("classic")
    while g.phase == "playing":
        g.step(g.controller(), rng.choice(g.legal_actions()))
    board = g.board_cells()
    pairs = set()
    for y in range(20):
        for x in range(20):
            for dx, dy in ((1, 0), (0, 1)):
                if x + dx < 20 and y + dy < 20:
                    a, b = board[y][x], board[y + dy][x + dx]
                    if a != b and -1 not in (a, b):
                        pairs.add((a, b))
    assert pairs  # different colours lie edge to edge all over a finished board (g.check(): never the same one)
    g.check()


def test_the_board_is_the_limit():
    g = Game("classic")
    with pytest.raises(IllegalMove):
        g.step(0, place(I2, (19, 0), (20, 0)))
    with pytest.raises(IllegalMove):
        g.step(0, place(I2, (-1, 0), (0, 0)))
    with pytest.raises(IllegalMove, match="not a Blokus piece"):
        g.step(0, place(I2, (0, 0), (2, 0)))


def test_malformed_actions_are_rejected_and_change_nothing():
    g = Game("classic")
    before = snap(g)
    for bad in (
        {},
        {"type": "place"},
        {"type": "place", "cells": "x"},
        {"type": "place", "cells": [[0, 0], [0, 0]]},
        {"type": "place", "cells": [[0, "a"]]},
        {"type": "place", "cells": [[True, 0]]},
        {"type": "place", "cells": [[0, 0]] * 9},
        {"type": "place", "cells": [[0, 0]], "piece": 4},
        {"type": "pass"},
        {"type": "undo"},
        "place",
    ):
        with pytest.raises(IllegalMove):
            g.step(0, bad)  # type: ignore[arg-type]
    assert snap(g) == before


def test_only_the_player_on_turn_moves():
    g = Game("classic")
    with pytest.raises(IllegalMove, match="turn"):
        g.step(1, place(I1, (19, 0)))


def test_a_piece_goes_down_once():
    g = Game("classic")
    for seat, corner in enumerate(((0, 0), (19, 0), (19, 19), (0, 19))):
        g.step(seat, place(I1, corner))
    with pytest.raises(IllegalMove, match="already"):
        g.step(0, place(I1, (1, 1)))


# ------------------------------------------------------------------ legality against a slow reference
def naive_legal(g: Game, color: int) -> set[tuple[int, int, tuple]]:
    w, h = g.v.w, g.v.h
    board = g.board_cells()
    own = {(x, y) for y in range(h) for x in range(w) if board[y][x] == color}
    out = set()
    for piece in g.allowed_pieces(color):
        for k, orient in enumerate(ORIENTS[piece]):
            for oy in range(h):
                for ox in range(w):
                    cells = [(ox + x, oy + y) for x, y in orient]
                    if any(not (0 <= x < w and 0 <= y < h) or board[y][x] != -1 for x, y in cells):
                        continue
                    if g.v.apart and any(
                        (x + dx, y + dy) in own for x, y in cells for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                    ):
                        continue
                    if not own and g.v.first_corner:
                        if not any((x, y) in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)) for x, y in cells):
                            continue
                    elif g.v.need_touch and not any(
                        (x + dx, y + dy) in own for x, y in cells for dx, dy in ((1, 1), (1, -1), (-1, 1), (-1, -1))
                    ):
                        continue
                    out.add((piece, k, tuple(sorted(cells))))
    return out


@pytest.mark.parametrize("key", ["classic", "tetro", "tetro_apart", "all84"])
def test_the_bitboard_agrees_with_a_naive_rulebook(key):
    rng = random.Random(7)
    g = Game(key)
    for _ in range(18):
        if g.phase != "playing":
            break
        for c in range(4):
            if not g.remaining[c]:
                continue
            fast = {(p, k, tuple(sorted(g.cells(p, k, b)))) for p, k, b in g.placements(c)}
            assert fast == naive_legal(g, c), (key, c, g.moves)
        acts = [a for a in g.legal_actions() if a["type"] == "place"]
        a = rng.choice(acts)
        g.step(g.controller(a.get("color")), a)
        g.check()


# ------------------------------------------------------------------ the end of the game and the scores
def test_scores_follow_the_rulebook():
    g = Game("classic")
    # blue placed everything and the single square last: +15 and +5
    g.remaining[BLUE] = []
    g.placed[BLUE] = [(I2, 0)]
    g.last_piece[BLUE] = MONOMINO
    assert g.color_score(BLUE)["total"] == 20
    g.last_piece[BLUE] = I5
    assert g.color_score(BLUE)["total"] == 15
    # the +5 needs all 21 pieces: the single square placed last while others stay in the tray earns nothing
    g.remaining[BLUE] = [I2]
    g.last_piece[BLUE] = MONOMINO
    assert g.color_score(BLUE)["bonus"] == 0 and g.color_score(BLUE)["total"] == -2
    g.remaining[BLUE] = []
    # yellow could not place two four-square pieces: -8
    g.remaining[YELLOW] = [p for p in BY_SIZE[4]][:2]
    assert g.color_score(YELLOW)["total"] == -8
    # red could not place one three-, four four- and one five-square piece: -24 (the rulebook's example)
    g.remaining[RED] = [BY_SIZE[3][0], *BY_SIZE[4][:4], BY_SIZE[5][0]]
    assert g.color_score(RED)["left"] == 3 + 16 + 5
    assert g.color_score(RED)["total"] == -24


def test_a_colour_without_moves_sits_out_and_the_game_ends_when_all_are_blocked():
    rng = random.Random(3)
    g = Game("classic")
    passes = 0
    while g.phase == "playing":
        acts = g.legal_actions()
        assert acts
        events = g.step(g.controller(), rng.choice(acts))
        passes += sum(1 for e in events if e["kind"] == "pass")
        g.check()
    assert passes == 4  # every colour sat out once, for good
    assert all(not g.has_move(c) for c in range(4))
    assert g.result and g.result["winners"]
    assert g.legal_actions() == []
    with pytest.raises(IllegalMove, match="over"):
        g.step(0, place(I1, (0, 0)))
    totals = [grp["total"] for grp in g.result["groups"]]
    assert g.result["winners"] == [i for i, t in enumerate(totals) if t == max(totals)]


# ------------------------------------------------------------------ the other ways to play
def test_variants_by_number_of_seats():
    assert variant_for(2).key == "duo"
    assert variant_for(3).key == "trio"
    assert variant_for(4).key == "classic"
    assert variant_for(4, teams=True).key == "teams"
    assert variant_for(1, puzzle="penta").key == "penta"
    with pytest.raises(ValueError):
        variant_for(5)
    with pytest.raises(ValueError):
        variant_for(1, puzzle="nope")


def test_two_players_each_play_two_colours():
    g = Game("duo")
    assert [g.controller(c) for c in range(4)] == [0, 1, 0, 1]
    for corner in ((0, 0), (19, 0), (19, 19), (0, 19)):
        g.step(g.controller(), place(I1, corner))
    # the first player's blue and red are scored together
    assert [grp["colors"] for grp in g.group_scores()] == [[0, 2], [1, 3]]
    assert g.group_scores()[0]["total"] == -(2 * 88)


def test_two_teams_add_their_scores():
    g = Game("teams")
    assert [grp["seats"] for grp in g.group_scores()] == [[0, 2], [1, 3]]
    rng = random.Random(5)
    while g.phase == "playing":
        g.step(g.controller(), rng.choice(g.legal_actions()))
    sc = g.result["colors"]
    assert g.result["groups"][0]["total"] == sc[0]["total"] + sc[2]["total"]
    assert g.result["groups"][1]["total"] == sc[1]["total"] + sc[3]["total"]
    assert len(g.result["winners"]) in (1, 2)


def test_three_players_share_green_in_turn_and_its_score_is_ignored():
    g = Game("trio")
    who = []
    for corner in ((0, 0), (19, 0), (19, 19), (0, 19)):
        who.append(g.controller())
        g.step(g.controller(), place(I1, corner))
    assert who == [0, 1, 2, 0]  # green's first move is the first player's
    assert g.shared_turns == 1
    assert g.controller(3) == 1  # and its next one the second player's
    assert [grp["colors"] for grp in g.group_scores()] == [[0], [1], [2]]
    assert g.current == BLUE
    with pytest.raises(IllegalMove, match="turn"):
        g.step(1, place(I1, (1, 1)))


def test_the_shared_colour_alternates_through_a_whole_game():
    rng = random.Random(11)
    g = Game("trio")
    by_seat = [0, 0, 0]
    while g.phase == "playing":
        c = g.current
        seat = g.controller()
        if c == 3:
            by_seat[seat] += 1
        g.step(seat, rng.choice(g.legal_actions()))
        g.check()
    assert max(by_seat) - min(by_seat) <= 1
    assert sum(by_seat) == len(g.placed[3])


# ------------------------------------------------------------------ the brainteasers
def test_all_84_descending_goes_by_size_across_colours():
    g = Game("all84_desc")
    with pytest.raises(IllegalMove, match="biggest"):
        g.step(0, place(I1, (0, 0), color=BLUE))
    g.step(0, place(I5, (0, 0), (1, 0), (2, 0), (3, 0), (4, 0), color=BLUE))
    # the other colours' five-square pieces are still due before any four-square piece
    with pytest.raises(IllegalMove, match="biggest"):
        g.step(0, place(O4, (19, 19), (18, 19), (19, 18), (18, 18), color=GREEN))
    g.step(0, place(I5, (19, 0), (19, 1), (19, 2), (19, 3), (19, 4), color=YELLOW))
    assert [len(p) for p in g.placed] == [1, 1, 0, 0]
    assert all(SIZES[p] == 5 for p in g.allowed_pieces(GREEN))


def test_the_colour_must_be_named_in_a_brainteaser_and_the_order_is_free():
    g = Game("all84")
    with pytest.raises(IllegalMove, match="colour"):
        g.step(0, place(I1, (0, 0)))
    g.step(0, place(I1, (0, 0), color=GREEN))
    g.step(0, place(I2, (19, 19), (18, 19), color=BLUE))
    assert g.remaining[GREEN] == [p for p in range(21) if p != I1]
    assert len(g.remaining[BLUE]) == 20


@pytest.mark.parametrize("key", ["tetro", "tetro_apart", "penta", "penta_apart"])
def test_the_rectangles_have_the_right_size_and_piece_count(key):
    v = VARIANTS[key]
    g = Game(key)
    area = v.w * v.h
    assert area == sum(SIZES[p] for p in v.pieces) * 4
    assert (v.w, v.h) in ((10, 8), (16, 15))
    assert len(v.pieces) * 4 == (20 if "tetro" in key else 48)
    assert g.snapshot()["current"] is None


def test_tiling_puzzle_lets_a_colour_touch_itself_unless_it_must_stay_apart():
    I4 = next(p.id for p in PIECES if p.name == "I4")
    g = Game("tetro")
    g.step(0, place(O4, (0, 0), (1, 0), (0, 1), (1, 1), color=BLUE))
    g.step(0, place(I4, (2, 0), (3, 0), (4, 0), (5, 0), color=BLUE))  # edge to edge: fine here
    with pytest.raises(IllegalMove, match="taken"):
        g.step(0, place(I4, (3, 0), (3, 1), (3, 2), (3, 3), color=RED))
    a = Game("tetro_apart")
    a.step(0, place(O4, (0, 0), (1, 0), (0, 1), (1, 1), color=BLUE))
    with pytest.raises(IllegalMove, match="corner"):
        a.step(0, place(I4, (2, 0), (3, 0), (4, 0), (5, 0), color=BLUE))
    a.step(0, place(I4, (2, 0), (3, 0), (4, 0), (5, 0), color=RED))  # another colour is fine


def test_undo_restores_the_position_exactly():
    rng = random.Random(2)
    g = Game("all84")
    states = [snap(g)]
    for _ in range(12):
        a = rng.choice([x for x in g.legal_actions() if x["type"] == "place"])
        g.step(0, a)
        states.append(snap(g))
    for expected in reversed(states[:-1]):
        g.step(0, {"type": "undo"})
        assert snap(g) == expected
        g.check()
    with pytest.raises(IllegalMove, match="Nothing"):
        g.step(0, {"type": "undo"})


def test_a_stuck_brainteaser_can_be_reopened_by_undo():
    rng = random.Random(4)
    g = Game("penta")
    while g.phase == "playing":
        g.step(0, rng.choice([a for a in g.legal_actions() if a["type"] == "place"]))
    assert g.result and not g.result["solved"] and g.result["placed"] < 48
    g.step(0, {"type": "undo"})
    assert g.phase == "playing" and g.result is None
    assert any(a["type"] == "place" for a in g.legal_actions())


def test_a_solved_brainteaser():
    """Tile the 8 x 10 rectangle with the 20 tetrominoes (a depth-first search over free cells) through the engine."""
    g = Game("tetro")
    w, h = g.v.w, g.v.h
    count = {p: 4 for p in BY_SIZE[4]}
    grid = [[False] * w for _ in range(h)]
    path = []

    def first_free():
        for y in range(h):
            for x in range(w):
                if not grid[y][x]:
                    return x, y
        return None

    nodes = [0]

    def solve() -> bool:
        spot = first_free()
        if spot is None:
            return True
        nodes[0] += 1
        if nodes[0] > 200_000:
            return False
        x0, y0 = spot
        for piece in BY_SIZE[4]:
            if not count[piece]:
                continue
            for orient in ORIENTS[piece]:
                ax, ay = orient[0]  # the first cell in (y, x) order sits on the first free square
                cells = [(x0 + x - ax, y0 + y - ay) for x, y in orient]
                if all(0 <= x < w and 0 <= y < h and not grid[y][x] for x, y in cells):
                    for x, y in cells:
                        grid[y][x] = True
                    count[piece] -= 1
                    path.append((piece, cells))
                    if solve():
                        return True
                    path.pop()
                    count[piece] += 1
                    for x, y in cells:
                        grid[y][x] = False
        return False

    assert solve()
    for piece, cells in path:
        color = next(c for c in range(4) if piece in g.remaining[c])
        g.step(0, place(piece, *cells, color=color))
        g.check()
    assert g.phase == "over" and g.result and g.result["solved"] and g.result["winners"] == [0]
    assert g.result["placed"] == 20


# ------------------------------------------------------------------ random games keep every invariant
@pytest.mark.parametrize("key", list(VARIANTS))
def test_random_games_keep_the_invariants(key):
    rng = random.Random(hash(key) % 1000)
    g = Game(key)
    n = 0
    while g.phase == "playing":
        acts = [a for a in g.legal_actions() if a["type"] == "place"]
        assert acts, "a game in progress always has a move"
        a = rng.choice(acts)
        before = snap(g)
        events = g.step(g.controller(a.get("color")), a)
        assert events[0]["kind"] == "place"
        g.check()
        n += 1
        assert before != snap(g)
        if n % 7 == 0 and g.phase == "playing":  # an illegal move leaves everything alone
            kept = snap(g)
            with pytest.raises(IllegalMove):
                g.step(g.controller(), place(I1, (-1, -1), color=0 if g.puzzle else None))
            assert snap(g) == kept
    assert g.result is not None
    assert g.moves == sum(len(p) for p in g.placed)
    assert key in PUZZLES or g.result["winners"]
