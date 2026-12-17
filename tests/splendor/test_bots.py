"""The bots: legal in every phase, blind to hidden cards, finishing whole games, and stronger than the yardsticks."""

from __future__ import annotations

import json
import random
import time

import pytest

from splendor.bots import REGISTRY, YARDSTICKS, bots_public, make_bot
from splendor.bots.baseline import GreedyBot
from splendor.bots.merchant import Merchant
from splendor.game.engine import Game
from splendor.runner import play_game


def _position_stream(seed: int, players: int):
    """Positions of a random game (with a bias towards purchases so that it gets somewhere)."""
    rng = random.Random(seed)
    g = Game(players, seed=seed)
    while g.phase != "over":
        yield g
        legal = g.legal_actions()
        buys = [a for a in legal if a["type"] == "buy"]
        g.step(g.current, rng.choice(buys) if buys and rng.random() < 0.6 else rng.choice(legal))


@pytest.mark.parametrize("key", ["merchant", "greedy", "random"])
def test_every_bot_plays_a_legal_action_in_every_phase(key):
    phases = set()
    for seed in range(6):
        bot = make_bot(key, seed)
        for g in _position_stream(seed, 2 + seed % 3):
            if g.turn % 3 and g.phase == "play":
                continue
            seat = g.current
            act = bot.choose(g.view(seat), seat)
            assert act in g.legal_actions(seat)
            phases.add(g.phase)
    assert {"play", "return"} <= phases


def test_the_registry_and_the_lobby_list():
    assert list(REGISTRY) == ["merchant"] and set(YARDSTICKS) == {"random", "greedy"}
    listed = bots_public()
    assert [b["key"] for b in listed] == ["merchant"] and all(b["description"] and b["stars"] for b in listed)


@pytest.mark.parametrize("key", ["merchant", "greedy"])
def test_a_bot_does_not_touch_the_view_it_is_given(key):
    for seed in range(3):
        bot = make_bot(key, seed)
        for g in _position_stream(seed, 3):
            if g.turn > 40:
                break
            view = g.view(g.current, random.Random(1))
            before = json.dumps(view.snapshot(g.current))
            bot.choose(view, g.current)
            assert json.dumps(view.snapshot(g.current)) == before


@pytest.mark.parametrize("key", ["merchant", "greedy"])
def test_a_bot_never_reads_the_hidden_order_of_the_decks_or_the_rivals_blind_cards(key):
    """Two games that differ only in what the seat cannot see lead to the same decision."""
    g = Game(3, seed=50)
    g.step(0, {"type": "take3", "colors": [0, 1, 2]})
    g.step(1, {"type": "reserve", "from": "deck", "level": 2})
    twin = g.clone()
    for lv in range(3):
        twin.decks[lv].reverse()
    old = twin.players[1].reserved[0][0]
    twin.players[1].reserved[0][0], twin.decks[1][0] = twin.decks[1][0], old  # another blind card of that level
    assert g.market == twin.market
    for seed in range(5):
        a = make_bot(key, seed).choose(g.view(2, random.Random(0)), 2)
        b = make_bot(key, seed).choose(twin.view(2, random.Random(0)), 2)
        assert a == b


@pytest.mark.parametrize("players", [2, 3, 4])
def test_whole_games_finish_with_the_invariants_intact(players):
    keys = ["merchant", "greedy", "merchant", "greedy"][:players]
    for seed in range(3):
        game = play_game([make_bot(k, seed * 7 + i) for i, k in enumerate(keys)], seed=seed, check=True)
        assert game.phase == "over" and game.result and max(game.result["scores"]) >= 15


def test_games_are_replayable():
    def run() -> list[int]:
        game = play_game([make_bot("merchant", 1), make_bot("greedy", 2)], seed=4)
        return [*game.result["scores"], game.turn]  # type: ignore[index]

    assert run() == run()


def _wins(keys: list[str], games: int) -> list[float]:
    wins = [0.0] * len(keys)
    n = len(keys)
    for seed in range(games):
        shift = seed % n
        order = [keys[(shift + i) % n] for i in range(n)]
        game = play_game([make_bot(k, seed * 31 + i) for i, k in enumerate(order)], seed=seed)
        assert game.result is not None
        for i in range(n):
            seat = (i + shift) % n
            if seat in game.result["winners"]:
                wins[i] += 1 / len(game.result["winners"])
    return wins


def test_the_merchant_beats_random_and_the_greedy_policy():
    assert _wins(["merchant", "random"], 12)[0] == 12
    won = _wins(["merchant", "greedy"], 40)[0]
    assert won >= 26, f"the Merchant won only {won} of 40 against the greedy policy"


def test_the_merchant_holds_its_own_with_three_and_four_players():
    assert _wins(["merchant", "greedy", "greedy"], 36)[0] >= 14  # 12 by chance
    assert _wins(["merchant", "greedy", "greedy", "greedy"], 32)[0] >= 11  # 8 by chance


def test_a_decision_takes_milliseconds_not_seconds():
    """It runs in a worker thread beside the event loop: it must stay quick."""
    bot = Merchant(1)
    worst = 0.0
    total = 0.0
    n = 0
    for g in _position_stream(3, 4):
        if g.turn % 2:
            continue
        view = g.view(g.current)
        t = time.perf_counter()
        bot.choose(view, g.current)
        dt = time.perf_counter() - t
        worst, total, n = max(worst, dt), total + dt, n + 1
    assert total / n < 0.05 and worst < 0.5, (total / n, worst)


def test_greedy_and_the_race_policy_agree():
    """The greedy bot is the race policy carried out for real."""
    from splendor.bots.sim import Race

    g = Game(2, seed=2)
    bot = GreedyBot(1)
    kind, _ = Race(g, 0).decide()
    act = bot.choose(g.view(0), 0)
    assert {"buy": "buy", "take2": "take2", "take3": "take3"}[kind] == act["type"]
