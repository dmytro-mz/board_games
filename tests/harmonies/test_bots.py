from __future__ import annotations

import copy

import pytest

from harmonies.bots import REGISTRY, RangerBot, make_bot
from harmonies.bots.ranger import landscape
from harmonies.game import scoring
from harmonies.game.engine import Game
from harmonies.runner import play_game


def test_the_fast_scorer_agrees_with_the_real_one():
    import random

    rng = random.Random(3)
    for side in "AB":
        g = Game(1, 1, side)
        n = len(g.lay)
        for _ in range(60):
            g = Game(1, rng.randrange(10**6), side)
            stacks = [()] * n
            for i in range(n):
                roll = rng.random()
                stacks[i] = (
                    ()
                    if roll < 0.2
                    else rng.choice(
                        [
                            ("blue",),
                            ("yellow",),
                            ("gray",),
                            ("gray", "gray"),
                            ("gray", "gray", "gray"),
                            ("green",),
                            ("brown", "green"),
                            ("brown", "brown", "green"),
                            ("brown",),
                            ("gray", "red"),
                            ("brown", "red"),
                            ("red", "red"),
                            ("red",),
                        ]
                    )
                )
            assert landscape(tuple(stacks), side) == scoring.landscapes(list(stacks), side)["total"]


@pytest.mark.parametrize("key", list(REGISTRY))
@pytest.mark.parametrize("n", [1, 3])
def test_bots_finish_legal_games(key, n):
    game = play_game([make_bot(key, i) for i in range(n)], seed=n * 7, check=True)
    assert game.phase == "over" and game.result is not None
    assert all(s["total"] > 0 for s in game.result["scores"])


def test_a_plan_is_always_playable_from_any_point_in_a_turn():
    bot = make_bot("naturalist", 1)
    game = Game(2, seed=4, spirits=True)
    for _ in range(30):
        seat = game.current
        plan = bot.plan_turn(game.view(seat), seat)
        assert plan[-1] == {"type": "end"}
        for k, action in enumerate(plan[:-1]):
            game.step(seat, action)
            if k == 1 and not game.final:  # interrupted mid-turn (a human timed out): plan again from here
                rest = bot.plan_turn(game.view(seat), seat)
                for a in rest:
                    game.step(seat, a)
                break
        else:
            game.step(seat, plan[-1])
        game.check()
        if game.phase == "over":
            break


def test_bots_are_deterministic_for_a_seed():
    a = play_game([make_bot("gardener", 1), make_bot("sprout", 2)], seed=5)
    b = play_game([make_bot("gardener", 1), make_bot("sprout", 2)], seed=5)
    assert [s["total"] for s in a.result["scores"]] == [s["total"] for s in b.result["scores"]]


def test_a_bot_only_sees_its_view():
    game = Game(2, seed=6)
    view = game.view(0)
    before = copy.deepcopy(game.pouch)
    make_bot("naturalist", 3).plan_turn(view, 0)
    assert game.pouch == before and game.took is None, "planning must not touch the real game"
    assert set(view.pouch) == {"?"}


def test_planning_is_quick_enough_for_the_event_loop_thread():
    import time

    bot = make_bot("naturalist", 1)
    game = Game(4, seed=2)
    t = time.perf_counter()
    bot.plan_turn(game.view(0), 0)
    assert time.perf_counter() - t < 3.0


def test_the_stronger_bots_beat_the_weakest():
    wins = {"sprout": 0, "naturalist": 0}
    for seed in range(12):
        order = ["sprout", "naturalist"] if seed % 2 else ["naturalist", "sprout"]
        g = play_game([make_bot(k, seed * 31 + i) for i, k in enumerate(order)], seed=seed)
        for i in g.result["winners"]:
            wins[order[i]] += 1
    assert wins["naturalist"] > wins["sprout"], wins
    assert isinstance(make_bot("sprout", 1), RangerBot)
