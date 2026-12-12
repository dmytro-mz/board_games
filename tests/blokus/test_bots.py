from __future__ import annotations

import random

import pytest

from blokus.bots import REGISTRY, YARDSTICKS, GreedyBot, RandomBot, Tactician, make_bot
from blokus.game.engine import VARIANTS, Game
from blokus.runner import play_game


def test_the_registry_has_one_strong_bot():
    assert list(REGISTRY) == ["tactician"]
    assert isinstance(make_bot("tactician", 1), Tactician)
    assert set(YARDSTICKS) == {"random", "greedy"}


@pytest.mark.parametrize("variant", ["classic", "teams", "duo", "trio"])
def test_bots_finish_every_way_to_play_legally(variant):
    n = VARIANTS[variant].seats
    game = play_game([Tactician(i) for i in range(n)], variant, check=True)
    assert game.phase == "over" and game.result is not None
    assert all(not game.has_move(c) for c in range(4))


def test_a_bot_never_sees_a_live_game_and_never_changes_it():
    g = Game("classic")
    bot = Tactician(1)
    for _ in range(12):
        view = g.view(g.controller())
        assert view is not g
        before = (list(g.own), g.occ, [list(r) for r in g.remaining])
        action = bot.choose(view, g.current, g.controller())
        assert (list(g.own), g.occ, [list(r) for r in g.remaining]) == before
        g.step(g.controller(), action)


def test_bots_are_deterministic_for_a_seed():
    def run(seed):
        game = play_game([Tactician(seed + i) for i in range(4)])
        return [grp["total"] for grp in game.result["groups"]]  # type: ignore[index]

    assert run(3) == run(3)


def test_a_team_bot_does_not_block_its_partner_more_than_the_enemy():
    """In a team game the partner's colour counts as a friend (see `_friends`)."""
    from blokus.bots.tactician import _friends

    g = Game("teams")
    mine, enemies, neutral = _friends(g, 0, 0)
    assert mine == [0, 2] and enemies == [1, 3] and neutral == []
    t = Game("trio")
    mine, enemies, neutral = _friends(t, 1, 1)
    assert mine == [1] and enemies == [0, 2] and neutral == [3]
    d = Game("duo")
    assert _friends(d, 1, 1)[0] == [1, 3]


def test_the_tactician_beats_weaker_players():
    """Seat for seat over a few games the Tactician out-scores a greedy and a random player (a sanity floor)."""
    wins = 0
    games = 6
    for seed in range(games):
        order = [Tactician(seed), GreedyBot(seed + 1), GreedyBot(seed + 2), RandomBot(seed + 3)]
        shift = seed % 4
        seats = order[-shift:] + order[:-shift] if shift else order
        game = play_game(seats)
        totals = [g["total"] for g in game.result["groups"]]  # type: ignore[index]
        mine = seats.index(order[0])
        wins += totals[mine] == max(totals)
    assert wins >= games - 1


def test_brainteasers_are_not_for_bots_but_the_baselines_can_play_one_colour_at_a_time():
    g = Game("tetro")
    bot = RandomBot(1)
    action = bot.choose(g.view(0), 2, 0)
    assert action["color"] == 2
    g.step(0, action)
    assert g.moves == 1


def test_random_bot_plays_only_legal_moves_in_a_full_game():
    rng = random.Random(1)
    game = play_game([RandomBot(rng.randrange(99)) for _ in range(4)], check=True)
    assert game.phase == "over"
