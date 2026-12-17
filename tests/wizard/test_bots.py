from __future__ import annotations

import random
import statistics

import pytest

from wizard.bots import REGISTRY, YARDSTICKS, Archmage, RandomBot, RuleOfThumbBot, make_bot
from wizard.bots.sim import deal_unseen, estimate, likelihood, pick, playout, voids, worth
from wizard.game import cards as cd
from wizard.game.engine import Game, Options
from wizard.runner import play_game

W0, J0 = cd.WIZARDS[0], cd.JESTERS[0]
c = cd.card


def test_the_registry_has_one_strong_bot():
    assert list(REGISTRY) == ["archmage"]
    assert isinstance(make_bot("archmage", 1), Archmage)
    assert set(YARDSTICKS) == {"random", "thumb"}


@pytest.mark.parametrize("mode", ["turn", "hidden"])
@pytest.mark.parametrize("n", [3, 4, 5, 6])
def test_every_bot_finishes_every_table_size_legally(n, mode):
    bots = [
        Archmage(1, scale=0.2),
        RuleOfThumbBot(2),
        RandomBot(3),
        Archmage(4, scale=0.2),
        RuleOfThumbBot(5),
        RandomBot(6),
    ]
    game = play_game(bots[:n], seed=n, options=Options(bid_mode=mode, no_even=True), check=True)
    assert game.phase == "over" and game.result is not None


def test_a_bot_never_sees_a_live_game_and_never_changes_it():
    g = Game(4, 3)
    bot = Archmage(1, scale=0.3)
    while g.phase != "over":
        if g.phase == "round_over":
            g.next_round()
            continue
        s = g.actors()[0]
        view = g.view(s)
        before = (list(map(list, g.hands)), list(g.bids), list(g.scores), list(g.trick), g.rng.getstate())
        action = bot.choose(view)
        assert (list(map(list, g.hands)), list(g.bids), list(g.scores), list(g.trick), g.rng.getstate()) == before
        assert action in g.legal_actions(s)
        g.step(s, action)


def test_bots_are_deterministic_for_a_seed():
    def run(seed: int) -> list[int]:
        return play_game([Archmage(seed + i, scale=0.3) for i in range(4)], seed=5).scores

    assert run(3) == run(3)


def test_a_bot_knows_nothing_it_was_not_shown():
    """Two deals that differ only in the other players' hands give the bot the same view, hence the same move."""
    g = Game(4, 2)
    seat = g.actors()[0]
    view = g.view(seat)
    assert view.hand_sizes == [1, 1, 1, 1] and [h for h in g.hands if h != g.hands[seat]]  # others exist ...
    for field in vars(view):
        assert "hands" not in field  # ... but the view has no way to reach them
    first = Archmage(9, scale=0.3).choose(view)
    swapped = Game(4, 2)
    others = [i for i in range(4) if i != seat]
    swapped.hands[others[0]], swapped.hands[others[1]] = swapped.hands[others[1]], swapped.hands[others[0]]
    assert Archmage(9, scale=0.3).choose(swapped.view(seat)) == first


# ------------------------------------------------------------------ the pieces the bots share
def test_a_hand_of_wizards_is_worth_more_than_a_hand_of_jesters():
    wizards = estimate(list(cd.WIZARDS[:3]), 0, 4, 3, 1)
    jesters = estimate(list(cd.JESTERS[:3]), 0, 4, 3, 1)
    assert wizards > 2.5 and jesters == 0
    assert estimate([c(0, 13)], 0, 4, 1, 1) > estimate([c(1, 13)], 0, 4, 1, 1) > estimate([c(1, 2)], 0, 4, 1, 1)
    assert estimate([c(0, 13)], 0, 3, 1, 1) > estimate([c(0, 13)], 0, 6, 1, 1)  # fewer rivals, better odds


@pytest.mark.parametrize(("n", "r"), [(3, 1), (3, 7), (4, 5), (4, 15), (5, 12), (6, 4), (6, 10)])
def test_an_average_hand_is_worth_its_share_of_the_tricks(n, r):
    rng = random.Random(n * r)
    total = 0.0
    for _ in range(300):
        deck = list(range(60))
        rng.shuffle(deck)
        total += worth(deck[:r], 0, n, r, 1 if r * n < 60 else 0)
    assert abs(total / 300 - r / n) < 0.35 * max(1.0, r / n) ** 0.5


def test_the_policy_wins_cheaply_when_it_needs_tricks_and_loses_high_when_it_does_not():
    trick = [(0, c(1, 7))]
    hand = [c(1, 3), c(1, 9), c(1, 12), W0]
    assert pick(hand, trick, -1, need=1) == c(1, 9)  # the cheapest card that wins
    assert pick(hand, trick, -1, need=0) == c(1, 3)  # the highest card that still loses
    assert pick([c(2, 1), J0], [(0, c(1, 7))], -1, need=0) == c(2, 1)  # no colour to follow: the off-colour card loses
    assert pick([c(1, 3), c(1, 4)], [(0, c(1, 9))], -1, need=1) == c(1, 3)  # cannot win: gets rid of the lowest
    assert pick([c(1, 11), W0, J0], [], -1, need=1) == W0  # leading to win: the Wizard
    assert pick([c(1, 11), W0, J0], [], -1, need=0) == J0  # leading to lose: the Jester


def test_a_playout_gives_every_trick_to_someone():
    rng = random.Random(1)
    deck = list(range(60))
    rng.shuffle(deck)
    hands = [sorted(deck[i * 5 : (i + 1) * 5]) for i in range(4)]
    won = playout([list(h) for h in hands], [], 1, [0] * 4, [1, 1, 1, 1], 2)
    assert sum(won) == 5


def test_voids_come_from_failing_to_follow():
    past = [[(0, c(0, 5)), (1, c(1, 2)), (2, W0), (3, c(0, 9))]]
    trick = [(1, c(2, 4)), (2, c(2, 1)), (3, c(3, 7))]
    v = voids(4, past, trick)
    assert v[1] == {0} and v[2] == set() and v[3] == {2}  # a Wizard proves nothing; a Jester neither
    assert voids(3, [[(0, J0), (1, c(1, 1)), (2, c(2, 3))]], [])[2] == {1}


def test_dealt_hands_respect_the_voids_and_the_sizes():
    rng = random.Random(4)
    unseen = [x for x in range(60) if x % 3 == 0]
    void = [set(), {0}, set(), {0, 1}]
    for _ in range(50):
        dealt = deal_unseen(rng, unseen, {1: 3, 2: 4, 3: 3}, void)
        assert [len(dealt[s]) for s in (1, 2, 3)] == [3, 4, 3]
        assert len({x for h in dealt.values() for x in h}) == 10
        assert all(cd.SUIT_OF[x] != 0 for x in dealt[1]) and all(cd.SUIT_OF[x] not in (0, 1) for x in dealt[3])


def test_a_bid_is_more_likely_when_it_matches_the_hand():
    hand = [W0, c(0, 13)]
    assert likelihood(hand, 2, 0, 4, 2, 1) > likelihood(hand, 0, 0, 4, 2, 1)


# ------------------------------------------------------------------ playing strength
def test_the_archmage_bids_what_its_hand_is_worth():
    bot = Archmage(2)
    g = Game(4, 1, Options())
    g.round = 3
    g.phase = "bid"
    g.hands = [
        [W0, cd.WIZARDS[1], cd.WIZARDS[2]],
        [c(1, 1), c(1, 2), c(2, 1)],
        [c(3, 4), c(3, 5), c(2, 7)],
        [c(2, 9), c(3, 1), J0],
    ]
    g.trump_card, g.trump = c(0, 3), 0
    g.bids = [None] * 4
    g.dealer = 3
    g.turn = 0
    assert bot.choose(g.view(0)) == {"type": "bid", "bid": 3}  # three Wizards: three tricks
    g.turn = 1
    g.bids = [3, None, None, None]
    g.bids_shown = [True, False, False, False]
    assert bot.choose(g.view(1))["bid"] == 0  # a handful of low cards, and three Wizards are out: nothing


def test_the_archmage_leads_its_wizard_when_it_still_needs_a_trick():
    g = Game(4, 1)
    g.round = 2
    g.phase = "play"
    g.dealer = 3
    g.hands = [[W0, J0], [c(2, 2), c(2, 3)], [c(3, 2), c(3, 3)], [c(1, 2), c(1, 3)]]
    g.trump_card, g.trump = c(0, 5), 0
    g.bids, g.bids_shown, g.tricks_won = [1, 0, 0, 0], [True] * 4, [0] * 4
    g.trick, g.past, g.leaders = [], [], []
    g.turn = 0
    assert Archmage(3).choose(g.view(0)) == {"type": "play", "card": W0}


def test_the_archmage_beats_the_yardsticks():
    scores: dict[str, list[int]] = {"archmage": [], "thumb": [], "random": []}
    for seed in range(6):
        order = ["archmage", "thumb", "thumb", "random"]
        order = order[seed % 4 :] + order[: seed % 4]
        game = play_game([make_bot(k, seed * 7 + i) for i, k in enumerate(order)], seed=seed)
        for k, s in zip(order, game.scores, strict=True):
            scores[k].append(s)
    assert (
        statistics.mean(scores["archmage"]) > statistics.mean(scores["thumb"]) > statistics.mean(scores["random"]) - 150
    )
    assert statistics.mean(scores["archmage"]) > 100


@pytest.mark.full_strength
def test_the_real_budget_plays_rounds_and_never_takes_long():
    import time

    bots = [Archmage(i) for i in range(6)]
    g = Game(6, 4)
    slowest = 0.0
    while g.phase != "over" and g.round <= 4:
        if g.phase == "round_over":
            g.next_round()
            continue
        s = g.actors()[0]
        view = g.view(s)
        t = time.perf_counter()
        action = bots[s].choose(view)
        slowest = max(slowest, time.perf_counter() - t)
        g.step(s, action)
    g.check()
    assert slowest < 1.5  # a decision is a fixed number of playouts: about a tenth of a second on a laptop
