"""Bots: they only ever take legal steps (every registered bot, both islands) and the strength order holds."""

from __future__ import annotations

import pytest

from shores.bots import ALL, REGISTRY, make_bot
from shores.game.engine import Phase
from shores.runner import play_game


@pytest.mark.parametrize("key", list(ALL))
@pytest.mark.parametrize("layout", ["beginner", "variable"])
def test_every_bot_finishes_games_with_legal_steps(key: str, layout: str) -> None:
    for seed in range(3):
        game = play_game([make_bot(key, seed * 10 + i) for i in range(3 + seed % 2)], layout, seed)
        game.check()
        assert game.phase == Phase.GAME_OVER and game.result is not None


def test_registry_has_three_levels() -> None:
    assert [b.stars for b in REGISTRY.values()] == [1, 3, 5]


def test_bots_are_reproducible() -> None:
    a = play_game([make_bot("trader", i) for i in range(4)], "variable", 9)
    b = play_game([make_bot("trader", i) for i in range(4)], "variable", 9)
    assert a.result == b.result and a.moves == b.moves


def test_governor_beats_random_players() -> None:
    wins = 0
    for seed in range(30):
        game = play_game(
            [make_bot("governor", seed), make_bot("random", seed + 1), make_bot("random", seed + 2)], "variable", seed
        )
        assert game.result is not None
        wins += game.result.winner == 0
    assert wins >= 20


def test_governor_beats_the_homesteader_on_variable_islands() -> None:
    wins = 0
    for seed in range(60):
        seat = seed % 4
        bots = [make_bot("homesteader", seed * 10 + i) for i in range(4)]
        bots[seat] = make_bot("governor", seed)
        game = play_game(bots, "variable", seed)
        assert game.result is not None
        wins += game.result.winner == seat
    assert wins >= 60 * 0.3  # a fair share would be 25%
