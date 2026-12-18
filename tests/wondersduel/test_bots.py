from __future__ import annotations

import random

from wd_helpers import give, own_wonders, serve, started, tokens

from wondersduel.bots import EXTRA, REGISTRY, make_bot
from wondersduel.game.engine import Game
from wondersduel.runner import play_game


def test_every_bot_plays_whole_games_with_only_legal_moves():
    for key in [*REGISTRY, *EXTRA]:
        for seed in range(3):
            other = make_bot("random", seed + 100)
            bots = [make_bot(key, seed), other] if seed % 2 else [other, make_bot(key, seed)]
            game = play_game(bots, seed=seed)
            assert game.over, (key, seed)
            game.check()


def test_bots_are_deterministic_for_a_seed():
    a = play_game([make_bot("vizier", 1), make_bot("autopilot", 2)], seed=7)
    b = play_game([make_bot("vizier", 1), make_bot("autopilot", 2)], seed=7)
    assert (a.winner, a.win_reason, a.turn) == (b.winner, b.win_reason, b.turn)


def test_a_bot_never_changes_the_game_it_looks_at():
    g = started(5)
    view = g.view(0, random.Random(0))
    before = (list(view.slot_card), list(view.coins), view.turn)
    make_bot("vizier", 1).act(view, 0)
    assert (view.slot_card, view.coins, view.turn) == (before[0], before[1], before[2])


def test_the_bot_picks_the_wonder_draft_and_prompts_legally():
    g = Game(3)
    bot = make_bot("vizier", 1)
    while g.phase == "draft":
        seat = g.pending["seat"]
        a = bot.act(g.view(seat, random.Random(1)), seat)
        assert a in g.legal_actions(seat)
        g.step(seat, a)


def test_a_bot_takes_the_win_it_can_and_stops_the_one_it_must():
    # a military win in one: the pawn is two spaces from the capital and the Arsenal (3 shields) is free to take
    g = started(age=3)
    g.pawn = 6
    g.coins[0] = 60
    serve(g, "arsenal", "quarry")
    bot = make_bot("vizier", 3)
    assert bot.act(g.view(0, random.Random(1)), 0) == {"type": "build", "card": "arsenal"}
    # the opponent threatens one: it must take away the card, or answer it
    h = started(age=3)
    h.pawn = -6
    h.current = 0
    h.coins[0] = 60
    h.coins[1] = 60
    serve(h, "arsenal", "obelisk")
    give(h, 0, "baths")
    a = make_bot("vizier", 3).act(h.view(0, random.Random(1)), 0)
    assert a["card"] == "arsenal"  # take it (build or discard): it is the card that would end the game


def test_a_bot_sees_the_sixth_symbol_and_takes_it():
    g = started(age=3)
    give(g, 0, "workshop", "apothecary", "scriptorium", "pharmacist")
    tokens(g, 0, "law")
    g.coins[0] = 40
    serve(g, "academy", "obelisk")
    a = make_bot("vizier", 4).act(g.view(0, random.Random(2)), 0)
    assert a == {"type": "build", "card": "academy"}


def test_the_vizier_beats_the_random_bot_clearly():
    def match(rival: str, n: int) -> float:
        score = 0.0
        for seed in range(n):
            vizier = make_bot("vizier", seed)
            other = make_bot(rival, seed + 50)
            game = play_game([vizier, other] if seed % 2 == 0 else [other, vizier], seed=seed)
            mine = 0 if seed % 2 == 0 else 1
            score += 0.5 if game.winner is None else float(game.winner == mine)
        return score / n

    assert match("random", 16) >= 0.85


def test_a_decision_takes_well_under_a_second():
    import time

    g = started(6, age=3)
    for _ in range(6):
        g.step(g.current, random.Random(g.turn).choice(g.legal_actions(g.current)))
    own_wonders(g, g.current)
    bot = make_bot("vizier", 1)
    t = time.time()
    bot.act(g.view(g.current, random.Random(1)), g.current)
    assert time.time() - t < 1.0
