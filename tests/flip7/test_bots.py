"""The bots: they only play legal actions, see only what a seat may see, and the Card Counter is clearly the best."""

from __future__ import annotations

import pytest

from flip7.bots import REGISTRY, YARDSTICKS, Counter, bots_public, make_bot
from flip7.bots.counter import Evaluator, Utility, line_of, points
from flip7.game import cards as cd
from flip7.game.engine import Game, View
from flip7.runner import play_game


def c(label: str, k: int = 0) -> int:
    return cd.FIRST_OF_TYPE[cd.LABELS.index(label)] + k


def _view(
    numbers: list[list[str]],
    pending: dict | None = None,
    seat: int = 0,
    unseen: list[int] | None = None,
    totals: list[int] | None = None,
    status: list[str] | None = None,
    chance: list[bool] | None = None,
    mods: list[list[str]] | None = None,
) -> View:
    n = len(numbers)
    counts = list(cd.COUNT_OF_TYPE)
    for line in numbers:
        for label in line:
            counts[cd.LABELS.index(label)] -= 1
    counts = unseen or counts
    legal = (
        [{"type": "assign", "target": t} for t in pending["targets"]]
        if pending
        else [{"type": "hit"}, {"type": "stay"}]
    )
    return View(
        n=n,
        seat=seat,
        round=1,
        dealer=n - 1,
        phase="assign" if pending else "turn",
        turn=seat,
        totals=totals or [0] * n,
        status=status or ["active"] * n,
        numbers=[[c(x) for x in line] for line in numbers],
        mods=[[c(x) for x in line] for line in (mods or [[] for _ in range(n)])],
        chance=chance or [False] * n,
        deck_size=sum(counts),
        unseen=counts,
        pending=pending,
        flips=[],
        legal=legal,
        can_stay=True,
    )


# ------------------------------------------------------------------ the lobby
def test_the_lobby_offers_the_counter():
    assert list(REGISTRY) == ["counter"] and bots_public()[0]["key"] == "counter"
    assert {"random", "thumb", "careful"} <= set(YARDSTICKS)
    assert isinstance(make_bot("counter", 1), Counter) and make_bot("thumb", 1).choose


# ------------------------------------------------------------------ the arithmetic
def test_a_line_is_worth_what_the_rules_say():
    view = _view([["3", "11", "5", "7", "10"]], mods=[["×2", "+4"]])
    assert points(line_of(view, 0)) == 36 * 2 + 4
    seven = _view([["3", "11", "5", "7", "10", "9", "4"]])
    assert points(line_of(seven, 0)) == 49 + 15


def test_nothing_to_fear_means_hit_and_certain_bust_means_stay():
    # a line of one low card: another card can hardly hurt
    safe = _view([["1"], ["2"], ["3"]])
    ev = Evaluator(safe.unseen, True, Utility())
    assert ev.hit(line_of(safe, 0)) > ev.stay(line_of(safe, 0))
    # a line holding every number but the pile only has those left: the next card busts for sure
    held = ["12", "11", "10", "9", "8", "7"]
    counts = [0] * cd.N_TYPES
    for label in held:
        counts[cd.LABELS.index(label)] = 3
    doomed = _view([held, ["1"], ["2"]], unseen=counts)
    ev = Evaluator(doomed.unseen, True, Utility())
    assert ev.hit(line_of(doomed, 0)) < ev.stay(line_of(doomed, 0))
    assert Counter().choose(doomed) == {"type": "stay"}


def test_a_second_chance_makes_hitting_safer():
    view = _view([["12", "11", "10", "9"], ["1"], ["2"]])
    ev = Evaluator(view.unseen, True, Utility())
    line = line_of(view, 0)
    protected = (line[0], line[1], line[2], True)
    assert ev.hit(protected) > ev.hit(line)


def test_the_race_makes_a_winning_line_worth_more():
    u = Utility(total=170, best_other=100, race=True)
    assert u(35) > 35 and u(5) == 5 and Utility()(35) == 35


def test_it_gambles_when_staying_means_losing_for_sure():
    # Seat 1 stayed on 205 + 11 = 216: the game ends this round. Staying gives 170 + 42 = 212, a certain loss.
    view = _view([["12", "11", "10", "9"], ["5", "6"], ["2"]], totals=[170, 205, 50], status=["active", "stay", "active"])
    assert Counter().choose(view) == {"type": "hit"}
    # The same line with a rival on 201 only: staying wins the game, so it stays.
    view = _view([["12", "11", "10", "9"], ["5", "6"], ["2"]], totals=[170, 190, 50], status=["active", "stay", "active"])
    assert Counter().choose(view) == {"type": "stay"}


def test_it_does_not_gamble_when_the_game_is_not_decided():
    view = _view([["12", "11", "10", "9"], ["5", "6"], ["2"]], totals=[100, 150, 50], status=["active", "stay", "active"])
    assert Counter().choose(view) == {"type": "stay"}


def test_an_empty_draw_pile_is_counted_from_the_discard_pile():
    g = Game(3, 5)
    g.deck, g.discard = [], g.deck[:20]
    assert sum(g.view(0).unseen) == 20 and g.deck_types() == [0] * cd.N_TYPES and sum(g.snapshot(0)["remaining"]) == 0


def test_the_counter_with_nothing_in_front_has_to_hit():
    view = _view([[], ["5"], ["6"]])
    view.legal = [{"type": "hit"}]
    assert Counter().choose(view) == {"type": "hit"}


# ------------------------------------------------------------------ who gets an Action card
def test_a_freeze_goes_to_the_player_who_would_gain_most_from_going_on():
    # seat 1 has one low card (lots to gain by hitting), seat 2 already holds a big line it will stay with
    pend = {"seat": 0, "card": c("Freeze"), "purpose": "act", "targets": [1, 2]}
    view = _view([["5", "6", "7"], ["1"], ["12", "11", "10", "9", "8"]], pending=pend)
    assert Counter().choose(view) == {"type": "assign", "target": 1}


def test_a_flip_three_goes_to_a_line_that_is_likely_to_bust():
    pend = {"seat": 0, "card": c("Flip Three"), "purpose": "act", "targets": [1, 2]}
    view = _view([["5", "6", "7"], ["12", "11", "10", "9", "8"], ["1"]], pending=pend)
    assert Counter().choose(view) == {"type": "assign", "target": 1}


def test_a_flip_three_for_oneself_when_it_is_the_best_use():
    # the others are out of reach (stayed), the Counter's own line is tiny: three cards are good for it
    pend = {"seat": 0, "card": c("Flip Three"), "purpose": "act", "targets": [0]}
    view = _view([["1"], ["5"], ["6"]], pending=pend)
    assert Counter().choose(view) == {"type": "assign", "target": 0}


def test_a_spare_second_chance_goes_to_whoever_needs_it_least():
    pend = {"seat": 0, "card": c("Second Chance", 1), "purpose": "chance", "targets": [1, 2]}
    view = _view([["5"], ["12", "11", "10", "9", "8"], ["1"]], pending=pend)
    # a one-card line can go on hitting boldly with the protection; a line of 50 points would stay anyway
    assert Counter().choose(view) == {"type": "assign", "target": 1}


# ------------------------------------------------------------------ whole games
@pytest.mark.parametrize("key", ["counter", "thumb", "careful", "random"])
def test_every_bot_plays_only_legal_actions_in_whole_games(key):
    for n, seed in [(3, 1), (5, 2), (8, 3)]:
        bots = [make_bot(key, seed * 10 + i) for i in range(n)]
        game = play_game(bots, seed, check=True)
        assert game.phase == "over" and max(game.totals) >= cd.WIN_SCORE


def test_the_counter_decides_the_same_way_every_time():
    game = Game(4, 5)
    view = game.view(game.actors()[0])
    first = Counter(1).choose(view)
    assert all(Counter(seed).choose(view) == first for seed in range(5))


def test_the_counter_does_not_touch_the_game():
    game = Game(4, 7)
    seat = game.actors()[0]
    before = (list(game.deck), [list(x) for x in game.numbers], game.moves)
    Counter().choose(game.view(seat))
    assert (game.deck, game.numbers, game.moves) == before


def test_the_counter_beats_the_rule_of_thumb_and_chance():
    wins = 0
    games = 30
    for seed in range(games):
        shift = seed % 4
        bots = [make_bot(k, seed * 31 + i) for i, k in enumerate(["counter", "thumb", "random", "careful"])]
        order = [bots[(shift + i) % 4] for i in range(4)]
        game = play_game(order, seed)
        winner = (game.result["winners"][0] + shift) % 4  # type: ignore[index]
        wins += winner == 0
    assert wins >= 18, f"the Counter won only {wins} of {games}"
