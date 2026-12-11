from __future__ import annotations

import random
import time

import pytest

from lotrduel.bots import REGISTRY, make_bot
from lotrduel.game.engine import Game
from lotrduel.runner import play_game


def test_every_registered_bot_plays_whole_games_with_only_legal_moves():
    for key in REGISTRY:
        for seed in range(3):
            other = make_bot("orc", seed + 100)
            bots = [make_bot(key, seed), other] if seed % 2 else [other, make_bot(key, seed)]
            game = play_game(bots, seed=seed)
            assert game.over, (key, seed)
            game.check()


def test_bots_are_deterministic_for_a_seed():
    a = play_game([make_bot("ranger", 1), make_bot("strider", 2)], seed=7)
    b = play_game([make_bot("ranger", 1), make_bot("strider", 2)], seed=7)
    assert (a.winner, a.win_reason, a.turn) == (b.winner, b.win_reason, b.turn)


def test_a_bot_never_sees_the_hidden_cards():
    game = Game(3)
    view = game.view(0, random.Random(0))
    assert view.discard == [None] * len(game.discard)
    assert view.decks.keys() <= {2, 3}  # future chapters are shuffled afresh, never the real order
    assert {s["card"] for s in view.slots if not s["up"]} <= {s["card"] for s in game.slots if not s["up"]} | set(
        game.setup_left
    )


def test_a_bot_takes_a_win_in_one_and_blocks_one():
    from lotrduel.game.data import FELLOWSHIP, SAURON

    # Sauron can win now: the Nazgûl are one step from Frodo and a Blue card is available
    g = Game(2)
    g.current = SAURON
    g.nazgul = g.frodo - 1
    g.slots[g.available()[0]]["card"] = "gollum-cave-1"
    bot = make_bot("ranger", 1)
    action = bot.act(g.view(SAURON, random.Random(1)), SAURON)
    assert action == {"type": "play", "card": "gollum-cave-1", "chain": False}
    # and the Fellowship takes Mount Doom when it can
    h = Game(2)
    h.current = FELLOWSHIP
    h.frodo, h.nazgul = 27, 10
    h.slots[h.available()[0]]["card"] = "gollum-cave-1"
    action = make_bot("strider", 1).act(h.view(FELLOWSHIP, random.Random(1)), FELLOWSHIP)
    assert action["card"] == "gollum-cave-1" and action["type"] == "play"


def test_strider_beats_orc_scout_clearly():
    wins = 0
    n = 12
    for seed in range(n):
        orc, strider = make_bot("orc", seed), make_bot("strider", seed + 50)
        bots = [strider, orc] if seed % 2 == 0 else [orc, strider]
        game = play_game(bots, seed=seed)
        seat = 0 if seed % 2 == 0 else 1
        wins += game.winner == seat
    assert wins >= n * 0.7


@pytest.mark.parametrize("key", ["ranger", "strider"])
def test_a_decision_is_fast(key):
    game = Game(4)
    bot = make_bot(key, 1)
    worst = 0.0
    rng = random.Random(1)
    for _ in range(40):
        if game.over:
            break
        seat = game.current
        start = time.perf_counter()
        action = bot.act(game.view(seat, rng), seat)
        worst = max(worst, time.perf_counter() - start)
        game.step(seat, action)
    assert worst < 1.0
