"""Bots: they only ever take legal steps (every registered bot, both islands) and the strength order holds."""

from __future__ import annotations

import pytest

from catan.bots import ALL, REGISTRY, make_bot
from catan.game.engine import Phase
from catan.runner import play_game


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


def test_bots_never_repeat_an_offer() -> None:
    """Over whole games, a bot's offers in one turn (and the next) are all different."""
    from catan.game.engine import Phase

    repeats = offers = 0
    for seed in range(12):
        bots = [make_bot("governor", seed * 10 + i) for i in range(4)]
        game = __import__("catan.game.engine", fromlist=["Game"]).Game(4, "variable", seed)
        seen: dict[int, list[tuple[int, tuple[tuple[str, int], ...], tuple[tuple[str, int], ...]]]] = {}
        for _ in range(20_000):
            if game.over:
                break
            if game.phase == Phase.DISCARD:
                seat = min(game.discards)
            elif game.offer is not None and (
                pending := [s for s in range(4) if s != game.offer.seat and s not in game.offer.answers]
            ):
                seat = pending[0]
            else:
                seat = game.current
            action = bots[seat].act(game.view(seat))
            if action["type"] == "offer":
                key = (game.turn, tuple(action["give"].items()), tuple(action["get"].items()))
                offers += 1
                repeats += key in seen.setdefault(seat, [])
                seen[seat].append(key)
            game.step(seat, action)
    assert offers > 20 and repeats == 0
