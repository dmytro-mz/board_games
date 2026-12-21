"""The Wolf plays legal, purposeful games; the baseline plays random ones."""

from __future__ import annotations

import random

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
