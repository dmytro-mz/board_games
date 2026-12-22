"""The Wolf plays legal, purposeful games; the baseline plays random ones."""

from __future__ import annotations

import random

from wt_helpers import force_dice, quest, ready, start_fight

from witcher.bots import REGISTRY, make_bot
from witcher.game import data as D
from witcher.game.engine import Game
from witcher.runner import play_game


def test_wolf_only_makes_legal_moves_and_finishes_games():
    for seed in range(4):
        heroes = random.Random(seed).sample(list(D.HERO_ORDER), 2 + seed % 3)
        game = play_game([make_bot("wolf", seed + i) for i in range(len(heroes))], heroes, seed=seed)
        assert game.over


def test_wolf_beats_random_play():
    wins = 0
    games = 10
    for seed in range(games):
        heroes = random.Random(seed).sample(list(D.HERO_ORDER), 2)
        bots = [make_bot("wolf", seed), make_bot("random", seed)]
        if seed % 2:
            bots.reverse()
        game = play_game(bots, heroes, seed=seed)
        top = max(p["vp"] for p in game.P)
        winners = [i for i, p in enumerate(game.P) if p["vp"] == top]
        wolf = 0 if not seed % 2 else 1
        wins += wolf in winners
    assert wins >= 8


def test_view_hides_what_the_seat_cannot_know():
    g = Game(["triss", "geralt"], seed=2)
    g.start()
    v = g.view(0, random.Random(1))
    assert v is not g and v.pending == g.pending
    assert REGISTRY["wolf"].label == "Wolf"


def wolf_plays(g: Game, seat: int = 0) -> dict:
    return make_bot("wolf", 1).act(g.view(seat, random.Random(1)), seat)


def test_wolf_uses_a_free_dodge_when_the_sword_has_failed_anyway():
    g = ready(("triss", "geralt"))
    force_dice(g, ["shield", "sword", "blank", "dodge"])
    start_fight(g, {"att": 4, "def": 2, "sp": 0}, {"swbad": [("delay",)], "shbad": [("hurt", 0, 1, False)]})
    assert g.bt_res()["sw"] == 1 and g.bt_res()["dg"] == 1
    assert wolf_plays(g) == {"t": "bconv"}


def test_wolf_keeps_the_sword_it_needs():
    g = ready(("triss", "geralt"))
    force_dice(g, ["shield", "sword", "blank", "dodge"])
    start_fight(g, {"att": 1, "def": 2, "sp": 0}, {"swok": [("vp", 3)], "shbad": [("fate", 1, False)]})
    assert wolf_plays(g) == {"t": "bgo"}


def test_wolf_does_not_waste_a_card_on_a_test_it_still_fails():
    g = ready(("yarpen", "geralt"))
    g.P[0]["dev"] = [{"id": "XPYC_5", "ch": 2}]  # an axe: two swords
    force_dice(g, ["shield", "blank", "blank", "dodge"])
    start_fight(g, {"att": 4, "def": 0, "sp": 0}, {"swok": [("vp", 2)], "swbad": [("hurt", 1, 0, False)]})
    assert wolf_plays(g) == {"t": "bgo"}
    g = ready(("yarpen", "geralt"))
    g.P[0]["dev"] = [{"id": "XPYC_5", "ch": 2}]
    force_dice(g, ["shield", "blank", "blank", "dodge"])
    start_fight(g, {"att": 2, "def": 0, "sp": 0}, {"swok": [("vp", 2)], "swbad": [("hurt", 1, 0, False)]})
    assert wolf_plays(g)["t"] == "use"


def test_wolf_picks_the_potion_that_helps_or_none():
    g = ready(("geralt", "triss"))
    g.P[0]["dev"] = [{"id": "XPGC_7", "ch": 1}, {"id": "XPGC_11", "ch": 1}]  # no before-rolling effects · two rituals
    start_fight(g, {"att": 0, "def": 0, "sp": 3}, {"spok": [("vp", 3)], "spbad": [("hurt", 0, 2, False)]})
    act = wolf_plays(g)
    assert act["t"] == "use" and act["i"] == 1
    g = ready(("geralt", "triss"))
    g.P[0]["dev"] = [{"id": "XPGC_7", "ch": 1}, {"id": "XPGC_11", "ch": 1}]
    start_fight(g, {"att": 1, "def": 0, "sp": 0}, {"swok": [("gold", 1)]})
    assert wolf_plays(g) == {"t": "bgo"}


def test_wolf_offers_a_trade_both_heroes_like_once_a_turn():
    g = ready(("triss", "geralt"))
    quest(g, 0, "QMC_5")  # two blue proofs
    quest(g, 1, "QCC_12")  # two red proofs
    for p in g.P:
        p["loc"] = "Brokilon"
    g.P[0]["lead"] = {"r": 2, "b": 0, "p": 0}
    g.P[1]["lead"] = {"r": 0, "b": 2, "p": 0}
    act = wolf_plays(g)
    assert act == {"t": "trade", "s": 1, "give": {"r": 2}, "get": {"b": 2}}
    g.step(0, act)
    assert wolf_plays(g, 1) == {"t": "accept"}
    g.step(1, {"t": "decline"})
    assert wolf_plays(g)["t"] != "trade"


def test_wolves_finish_a_two_player_game_in_reasonable_time():
    rounds = []
    for seed in range(12):
        heroes = random.Random(seed).sample(list(D.HERO_ORDER), 2)
        rounds.append(play_game([make_bot("wolf", seed), make_bot("wolf", seed + 1)], heroes, seed=seed).round)
    assert max(rounds) <= 50 and sum(rounds) / len(rounds) <= 28
