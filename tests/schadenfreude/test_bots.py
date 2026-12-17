"""The bots: legal, deterministic, blind to what they must not see, and the Schemer is stronger than the yardsticks."""

from __future__ import annotations

import copy
import pickle
import random

import pytest

from schadenfreude.bots import REGISTRY, YARDSTICKS, Schemer, bots_public, make_bot, sim
from schadenfreude.game import cards as cd
from schadenfreude.game.engine import Game
from schadenfreude.runner import play_game


@pytest.mark.parametrize("key", ["schemer", "thumb", "random"])
@pytest.mark.parametrize("n", [3, 4, 5])
def test_every_bot_plays_legal_games_to_the_end(key, n):
    games = 2 if key == "schemer" else 6
    for seed in range(games):
        game = play_game([make_bot(key, seed * 10 + i) for i in range(n)], seed, check=True)
        assert game.phase == "over" and game.result is not None


def test_the_registry_feeds_the_lobby():
    assert list(REGISTRY) == ["schemer"] and set(YARDSTICKS) == {"random", "thumb"}
    assert [b["key"] for b in bots_public()] == ["schemer"] and bots_public()[0]["stars"] == 5


def test_the_schemer_is_deterministic_and_picklable():
    game = Game(4, 3)
    seat = game.actors()[0]
    view = game.view(seat)
    a = Schemer(5).choose(view)
    assert a == Schemer(5).choose(view)
    bot = pickle.loads(pickle.dumps(Schemer(7)))  # a bot that may travel to a worker process
    assert bot.choose(view)["card"] in view.legal


def test_the_schemer_never_touches_the_game():
    game = Game(4, 9)
    seat = game.actors()[0]
    before = copy.deepcopy(game.snapshot(seat))
    hands = copy.deepcopy(game.hands)
    Schemer(1).choose(game.view(seat))
    assert game.snapshot(seat) == before and game.hands == hands


def test_a_single_legal_card_is_played_at_once():
    game = Game(3, 1)
    game.hands[game.actors()[0]] = [5]
    seat = game.actors()[0]
    assert Schemer(1).choose(game.view(seat)) == {"type": "play", "card": 5}


def test_the_unseen_cards_are_dealt_to_seats_that_can_hold_them():
    rng = random.Random(1)
    for seed in range(20):
        game = Game(4, seed)
        r = random.Random(seed)
        for _ in range(r.randrange(5, 30)):  # play a few tricks so that voids show up
            if game.phase != "play":
                break
            seat = game.actors()[0]
            game.step(seat, r.choice(game.legal_actions(seat)))
        if game.phase != "play":
            continue
        seat = game.actors()[0]
        view = game.view(seat)
        void = sim.voids(view)
        pool = sim.unseen(view)
        assert len(pool) == sum(view.hand_sizes) - len(view.hand) + view.aside
        for _ in range(5):
            deal = sim.deal_unseen(view, rng, pool, void)
            assert sorted(c for h in deal for c in h) == sorted(pool + view.hand)
            for s in range(view.n):
                if s != seat:
                    assert len(deal[s]) == view.hand_sizes[s]
                    assert all(cd.SUIT_OF[c] not in void[s] for c in deal[s])
            assert len(deal[view.n]) == view.aside and deal[seat] == view.hand


def test_voids_are_read_from_the_cards_that_did_not_follow():
    game = Game(3, 1)
    f, s, h = cd.card(0, 5), cd.card(1, 2), cd.card(2, 3)
    game.hands = [[f, 1], [s, 13], [h, 25]]
    game.turn = 0
    game.step(0, {"type": "play", "card": f})
    game.step(1, {"type": "play", "card": s})
    view = game.view(2)
    assert sim.voids(view)[1] == {0}  # seat 1 played a potion on a dagger: no daggers


def test_the_value_of_a_position_between_rounds():
    fut = sim.Futures(0)
    even = fut.win_prob((10, 10, 10))
    assert 0.85 < even.sum() <= 1.0 + 1e-9 and max(even) - min(even) < 0.15  # (a tie at the end has no winner here)
    assert fut.win_prob((36, 5, 5))[0] < fut.win_prob((20, 5, 5))[0]  # too close to 40: it will probably bust
    ended = sim.utility(fut, [30, 30, 30], [12, 8, 2])  # the first is over 40: the second (38) wins
    assert list(ended) == [0.0, 1.0, 0.0]
    assert list(sim.utility(fut, [30, 30], [12, 12])) == [0.0, 0.0]  # a tie: nobody wins


def test_the_quick_policy_takes_a_trick_it_can_win_when_it_wants_points():
    f = cd.card
    trick = [(0, f(0, 3)), (1, f(0, 9))]
    legal = [f(0, 5), f(0, 1), f(0, 8)]
    # to be the second highest of 9, 3, x as the last player x must lie between: 8 wins (highest that does), 1 does not
    assert sim.pick(legal, trick, 0, hungry=True, last=True) == f(0, 8)
    assert sim.pick(legal, trick, 0, hungry=False, last=True) != f(0, 8)


def test_the_schemer_beats_the_yardsticks():
    wins = 0
    games = 24
    for seed in range(games):
        n = 3
        order = ["schemer", "thumb", "random"]
        shift = seed % n
        keys = [order[(shift + i) % n] for i in range(n)]
        game = play_game([make_bot(k, seed * 7 + i) for i, k in enumerate(keys)], seed)
        assert game.result is not None
        wins += keys.index("schemer") in game.result["winners"]
    assert wins >= games * 0.45, wins  # chance is a third; the full-strength bot wins about two thirds
