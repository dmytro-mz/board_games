"""The bots: they only use what their seat sees, imagine hands that fit what was revealed, and finish every mission."""

from __future__ import annotations

import random

import pytest

from crew.bots import REGISTRY, make_bot
from crew.bots.sim import build_play, sample_hands
from crew.game import engine as E
from crew.game.campaign import Campaign
from crew.game.cards import BLUE, SUIT
from crew.game.missions import MISSIONS, mission
from crew.runner import play_attempt


def bots_for(key: str, n: int, seed: int = 0):
    return [make_bot(key, seed * 31 + s) for s in range(n)]


@pytest.mark.parametrize("number", sorted(MISSIONS))
def test_a_crew_of_bots_finishes_every_mission(number):
    n = 3 + number % 3
    a = Campaign(number).attempt(mission(number), n, timed=number % 2 == 0, auto=set(range(n)))
    play_attempt(a, bots_for("deckhand", n, number), check=True)
    assert a.result is not None


def test_the_navigator_wins_the_easy_missions_most_of_the_time():
    wins = 0
    for seed in range(12):
        a = Campaign(seed).attempt(mission(1), 4, auto=set(range(4)))
        play_attempt(a, bots_for("navigator", 4, seed))
        wins += a.result["won"]
    assert wins >= 9


def test_bots_are_deterministic_for_a_seed():
    results = []
    for _ in range(2):
        a = Campaign(3).attempt(mission(3), 4, auto=set(range(4)))
        play_attempt(a, bots_for("navigator", 4, 3))
        results.append((a.result["won"], [tuple(map(tuple, t.plays)) for t in a.ctx.tricks]))
    assert results[0] == results[1]


def test_the_registry_lists_the_bots_for_the_lobby():
    assert {"deckhand", "navigator"} <= set(REGISTRY)
    assert all(b.description and 1 <= b.stars <= 3 for b in REGISTRY.values())


def midgame(seed: int = 4, tricks: int = 4) -> E.Attempt:
    a = Campaign(seed).attempt(mission(5), 4, auto={0, 1, 2, 3})
    bots = bots_for("deckhand", 4, seed)
    while a.phase != E.PLAY or len(a.ctx.tricks) < tricks or a.play.cur:
        if a.phase == E.OVER:
            raise AssertionError("ended early")
        moved = False
        for seat in range(4):
            if bots[seat].has_move(a.view(seat), seat):
                a.apply(seat, bots[seat].act(a.view(seat), seat))
                moved = True
                break
        assert moved
    return a


def any_midgame(first: int = 1) -> list[E.Attempt]:
    out = []
    for seed in range(first, first + 12):
        try:
            out.append(midgame(seed))
        except AssertionError:
            continue
        if len(out) == 3:
            break
    assert out
    return out


def test_imagined_hands_fit_everything_the_seat_has_seen():
    for seed, a in enumerate(any_midgame(1)):
        seat = a.play.current
        view = a.view(seat)
        rng = random.Random(seed)
        for _ in range(30):
            hands = sample_hands(view, seat, rng)
            assert hands[seat] == sorted(view["hand"])
            assert [len(h) for h in hands] == view["sizes"]
            allc = sorted(c for h in hands for c in h) + sorted(c for tr in a.ctx.tricks for c in tr.cards)
            assert sorted(allc) == list(range(40))
            for s, h in enumerate(hands):  # a colour somebody failed to follow is not in their hand
                for tr in a.ctx.tricks:
                    led = SUIT[tr.plays[0][1]]
                    for who, c in tr.plays[1:]:
                        if who == s and SUIT[c] != led:
                            assert all(SUIT[x] != led for x in h)


def test_imagined_hands_respect_a_sonar_message():
    a = Campaign(2).attempt(mission(5), 4, auto={1, 2, 3})
    # a seat announces its highest blue card: nobody may imagine it holding a higher blue card
    view = a.view(0)
    holder = next(s for s in range(1, 4) if any(SUIT[c] == BLUE for c in a.hands[s]))
    top = max((c for c in a.hands[holder] if SUIT[c] == BLUE), key=lambda c: c)
    view["comms"] = [{"seat": holder, "card": top, "pos": "high", "trick": 0, "played": False}]
    rng = random.Random(0)
    for _ in range(40):
        hands = sample_hands(view, 0, rng)
        assert top in hands[holder]
        assert not any(SUIT[c] == BLUE and c > top for c in hands[holder])


def test_a_bot_never_looks_at_the_hidden_cards_it_is_given():
    a = any_midgame(5)[0]
    seat = a.play.current
    view = a.view(seat)
    assert "hands" not in view and view["hand"] == a.hands[seat]
    play = build_play(view, sample_hands(view, seat, random.Random(1)))
    assert play.hands[seat] == sorted(view["hand"])
    assert play.verdict is None


def test_the_navigator_does_not_pass_or_take_what_it_may_not():
    for seed in range(30):
        a = Campaign(seed).attempt(mission(4), 4, auto={0, 1, 2, 3})
        play_attempt(a, bots_for("navigator", 4, seed), check=True)
