"""The bots: legality, the search position against the engine, and that strength is worth something."""

from __future__ import annotations

import copy
import random

import pytest

from azul.bots import REGISTRY, bots_public, make_bot, sim
from azul.bots.mosaicist import Mosaicist
from azul.game.engine import FIRST, Game, N, wall_color
from azul.runner import play_game


def test_the_registry_offers_one_strong_bot():
    assert list(REGISTRY) == ["mosaicist"]
    assert bots_public()[0]["stars"] == 5
    assert isinstance(make_bot("mosaicist", 1), Mosaicist)
    assert make_bot("greedy", 1) and make_bot("random", 1)


@pytest.mark.parametrize("free", [False, True])
@pytest.mark.parametrize("key", ["mosaicist", "greedy", "random"])
def test_bots_only_play_legal_actions_in_whole_games(key, free):
    for seed in range(3):
        for players in (2, 3, 4):
            game = Game(players, seed=seed, free_wall=free)
            bots = [make_bot(key, seed * 10 + i) for i in range(players)]
            while game.phase != "over":
                if game.needs_advance():
                    game.advance()
                    continue
                seat = game.current if game.phase == "offer" else next(iter(game.pending))
                action = bots[seat].choose(game.view(seat), seat)
                assert action in game.legal_actions(seat)
                game.step(seat, action)
            game.check()


def test_bots_are_deterministic_for_a_seed():
    a = play_game([make_bot("mosaicist", 4), make_bot("greedy", 5)], seed=2)
    b = play_game([make_bot("mosaicist", 4), make_bot("greedy", 5)], seed=2)
    assert a.result == b.result and a.moves == b.moves


def test_a_bot_sees_a_copy_and_cannot_change_the_game():
    game = Game(2, seed=1)
    view = game.view(0)
    bot = make_bot("mosaicist", 1)
    bot.choose(view, 0)
    assert game.moves == 0 and game.snapshot() == Game(2, seed=1).snapshot()


# ------------------------------------------------------------------ the search copy of the position
def engine_round_end(g: Game) -> list[int]:
    """The scores once the engine has tiled the walls and paid the floors (and, if a row is done, the bonuses)."""
    h = copy.deepcopy(g)
    while h.phase in ("tiling", "floor", "bonus"):
        h.advance()
    return [p.score for p in h.players]


def test_the_simulation_scores_a_round_like_the_engine():
    """Play random picks in the engine and in `sim` side by side; when the round ends both must agree."""
    rng = random.Random(11)
    checked = 0
    for seed in range(40):
        g = Game(rng.choice([2, 3, 4]), seed=seed)
        while g.phase != "over":
            if g.needs_advance():
                g.advance()
                continue
            seat = g.current
            pos = sim.from_game(g, seat)
            acts = g.legal_actions(seat)
            keys = {
                (-1 if a["source"] == "center" else a["source"], a["color"], N if a["line"] == "floor" else a["line"])
                for a in acts
            }
            mvs = sim.moves(pos)
            assert set(mvs) <= keys  # the sim drops the duplicates of identical factories
            assert {(c, ln) for _, c, ln in mvs} == {(c, ln) for _, c, ln in keys}
            action = rng.choice(acts)
            mv = (
                -1 if action["source"] == "center" else action["source"],
                action["color"],
                N if action["line"] == "floor" else action["line"],
            )
            child = sim.apply(pos, mv)
            g.step(seat, action)
            if g.phase == "tiling":
                assert child.fresh
                assert [p[6] for p in child.pl] == engine_round_end(g), seed
                checked += 1
            else:
                p = g.players[seat]
                assert child.pl[seat][1] == tuple(n for _, n in p.lines)
                assert child.pl[seat][5] == len(p.floor)
    assert checked > 100


def test_sim_wall_and_marker_bookkeeping_matches_the_engine():
    g = Game(2, seed=5)
    while g.phase == "offer":
        seat = g.current
        a = g.legal_actions(seat)[0]
        g.step(seat, a)
    # fill a wall cell and read it back as bitmasks
    g.players[0].wall[2][3] = wall_color(2, 3)
    pl = sim.player_from_engine(g.players[0])
    assert pl[2][2] == 1 << 3 and pl[3][2] == 1 << wall_color(2, 3) and pl[4][3] == 1 << wall_color(2, 3)
    g.players[1].floor = [FIRST, 0]
    assert sim.player_from_engine(g.players[1])[5] == 2


# ------------------------------------------------------------------ strength
def strong(seed: int) -> Mosaicist:
    return Mosaicist(seed, depth=3, beams=(10, 5, 4), budget=4000)  # a lighter search than the lobby's, still a search


def duel(a: str, b: str, games: int, players: int = 2) -> int:
    """Games won by `a` (seats rotate) against `players - 1` copies of `b`."""
    wins = 0
    for s in range(games):
        shift = s % players
        keys = [a if i == shift else b for i in range(players)]
        bots = [strong(s * 7 + i) if k == "mosaicist" else make_bot(k, s * 7 + i) for i, k in enumerate(keys)]
        game = play_game(bots, seed=s)
        assert game.result is not None
        wins += shift in game.result["winners"]
    return wins


def test_the_mosaicist_beats_a_one_pick_greedy_bot_and_greedy_beats_random():
    assert duel("greedy", "random", 8) == 8
    assert duel("mosaicist", "greedy", 6) >= 4
    assert duel("mosaicist", "random", 2) == 2
