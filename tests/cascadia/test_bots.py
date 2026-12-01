"""The bots: they finish legal games at every table size, see only a copy of the table, and differ in strength."""

from __future__ import annotations

import statistics

import pytest

from cascadia.bots import REGISTRY, bots_public, make_bot
from cascadia.game.engine import Game, IllegalMove, Phase
from cascadia.runner import play_game


@pytest.mark.parametrize(
    "keys", [["forager"], ["ranger", "forager"], ["biologist", "ranger", "forager"], ["ranger"] * 4]
)
def test_bots_finish_games_without_an_illegal_move_or_a_broken_invariant(keys):
    for seed in range(2):
        game = play_game([make_bot(k, seed * 10 + i) for i, k in enumerate(keys)], seed=seed, check=True)
        assert game.phase == Phase.OVER and [p.turns for p in game.players] == [20] * len(keys)


def test_a_bot_only_sees_a_copy_of_the_table():
    game = Game(2, seed=3)
    view = game.view(game.current)
    bot = make_bot("ranger", 1)
    action = bot.act(view)
    # acting on the view changed nothing in the game, and the view has no way to the hidden stack or bag order
    assert game.phase == Phase.SELECT and game.picked is None
    assert not hasattr(view, "stack") and not hasattr(view, "bag_list")
    assert action["type"] in {"pick", "nature_pick", "wipe3", "nature_wipe"}
    game.step(game.current, action)


def test_bots_are_deterministic_for_a_seed():
    a = play_game([make_bot("ranger", 4), make_bot("forager", 5)], seed=9)
    b = play_game([make_bot("ranger", 4), make_bot("forager", 5)], seed=9)
    assert a.result == b.result


def test_the_forager_never_spends_nature_tokens_and_the_others_do():
    spent = {"forager": 0, "ranger": 0}
    for key in spent:
        for seed in range(8):
            game = Game(1, seed=seed)
            bot = make_bot(key, seed)
            while game.phase != Phase.OVER:
                if game.phase == Phase.SELECT:
                    game.players[0].nature += 1  # always one to spend
                action = bot.act(game.view(0))
                spent[key] += action["type"] in ("nature_pick", "nature_wipe")
                game.step(0, action)
    assert spent["forager"] == 0 and spent["ranger"] > 0


def test_stronger_bots_score_more():
    def mean(key: str) -> float:
        return statistics.mean(
            play_game([make_bot(key, s)], seed=s).result["scores"][0]["total"]  # type: ignore[index]
            for s in range(12)
        )

    forager, ranger, biologist = mean("forager"), mean("ranger"), mean("biologist")
    assert ranger > forager + 5
    assert biologist > forager + 5


def test_registry_is_what_the_lobby_offers():
    assert [b["key"] for b in bots_public()] == list(REGISTRY) == ["forager", "ranger", "biologist"]
    assert [b["stars"] for b in bots_public()] == [1, 2, 3]


def test_a_bot_decision_is_always_legal_even_with_many_nature_tokens():
    game = Game(3, seed=2)
    bots = [make_bot("biologist", i) for i in range(3)]
    for p in game.players:
        p.nature = 5
    while game.phase != Phase.OVER:
        seat = game.current
        try:
            game.step(seat, bots[seat].act(game.view(seat)))
        except IllegalMove as e:  # pragma: no cover
            raise AssertionError(f"illegal bot move: {e}") from e
    game.check()
