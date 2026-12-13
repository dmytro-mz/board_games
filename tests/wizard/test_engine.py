"""The Wizard rules: cards, tricks, following suit, trump, bidding, scoring, hidden information."""

from __future__ import annotations

import json
import random

import pytest

from wizard.game import cards as cd
from wizard.game.engine import Game, IllegalMove, Options, rounds_for

R1, Y1, G1, B1 = (cd.card(s, 1) for s in range(4))
W0, W1, W2, W3 = cd.WIZARDS
J0, J1, J2, J3 = cd.JESTERS


def c(suit: int, rank: int) -> int:
    return cd.card(suit, rank)


def play(*cards: int, first_seat: int = 0) -> list[tuple[int, int]]:
    return [((first_seat + i) % 4, x) for i, x in enumerate(cards)]


def winner(trick: list[tuple[int, int]], trump: int = -1) -> int:
    return trick[cd.trick_winner(trick, trump)][0]


# ------------------------------------------------------------------ the deck
def test_the_deck_is_sixty_distinct_cards():
    assert cd.N_CARDS == 60 and len(cd.SUITS) == 4
    assert len(cd.WIZARDS) == len(cd.JESTERS) == 4
    numbers = [x for x in range(60) if cd.SUIT_OF[x] >= 0]
    assert len(numbers) == 52
    assert {(cd.SUIT_OF[x], cd.RANK_OF[x]) for x in numbers} == {(s, r) for s in range(4) for r in range(1, 14)}
    assert all(cd.IS_WIZARD[x] for x in cd.WIZARDS) and all(cd.IS_JESTER[x] for x in cd.JESTERS)
    assert cd.name(W0) == "Wizard" and cd.name(J0) == "Jester" and cd.name(c(0, 13)) == "red 13"


@pytest.mark.parametrize(("n", "rounds"), [(3, 20), (4, 15), (5, 12), (6, 10)])
def test_the_number_of_rounds_uses_the_whole_deck(n, rounds):
    assert rounds_for(n) == rounds == Game(n, 1).rounds


@pytest.mark.parametrize("n", [2, 7, 0])
def test_three_to_six_players(n):
    with pytest.raises(ValueError):
        Game(n)


# ------------------------------------------------------------------ who wins a trick
def test_the_first_wizard_wins():
    assert winner(play(c(0, 13), W1, W2, c(1, 5)), trump=0) == 1
    assert winner(play(W0, c(0, 13), W2, J0), trump=0) == 0  # a Wizard led wins, even against another Wizard later


def test_the_highest_trump_wins_without_a_wizard():
    assert winner(play(c(1, 13), c(0, 2), c(0, 9), c(2, 7)), trump=0) == 2
    assert winner(play(c(1, 13), c(1, 2), c(2, 9), c(3, 7)), trump=0) == 0  # no trump played: highest of the led colour


def test_the_highest_card_of_the_led_colour_wins_and_others_lose():
    assert winner(play(c(1, 4), c(1, 11), c(2, 13), c(3, 13))) == 1  # off-colour cards never win
    assert winner(play(c(1, 4), c(1, 3), c(1, 2), c(2, 13)), trump=3) == 0


def test_jesters_always_lose_but_all_jesters_are_won_by_the_first():
    assert winner(play(c(1, 2), J0, J1, J2)) == 0
    assert winner(play(J0, J1, J2, J3)) == 0
    assert winner(play(J0, J1, c(2, 1), J3)) == 2  # the lowest number card beats Jesters


def test_a_jester_led_takes_the_colour_of_the_next_card():
    trick = play(J0, c(2, 5), c(2, 9), c(1, 13))
    assert cd.led_suit(trick) == 2 and winner(trick) == 2
    assert cd.led_suit(play(J0, J1, c(3, 2))) == 3
    assert cd.led_suit(play(J0, J1)) == -1
    assert cd.led_suit(play(c(0, 3), J0)) == 0


def test_a_wizard_led_means_no_colour_to_follow():
    trick = play(W0)
    assert cd.led_suit(trick) == -1
    hand = [c(0, 3), c(1, 4)]
    assert cd.legal_cards(hand, trick) == hand
    trick = play(J0, W1)  # a Wizard right after a Jester also frees the table
    assert cd.legal_cards(hand, trick) == hand


# ------------------------------------------------------------------ following suit
def test_you_must_follow_the_colour_led_if_you_can():
    hand = [c(0, 3), c(0, 9), c(1, 4), W0, J0]
    legal = cd.legal_cards(hand, play(c(0, 5)))
    assert sorted(legal) == sorted([c(0, 3), c(0, 9), W0, J0])  # Wizards and Jesters always go


def test_without_the_colour_anything_goes():
    hand = [c(1, 4), c(2, 7), c(3, 3)]
    assert cd.legal_cards(hand, play(c(0, 5))) == hand
    assert cd.legal_cards(hand, []) == hand  # leading: any card


def test_after_a_jester_lead_the_next_card_sets_the_colour_to_follow():
    hand = [c(2, 3), c(1, 4)]
    assert cd.legal_cards(hand, play(J0)) == hand  # still nothing to follow
    assert cd.legal_cards(hand, play(J0, c(2, 9))) == [c(2, 3)]


# ------------------------------------------------------------------ scoring
@pytest.mark.parametrize(
    ("bid", "took", "pts"),
    [(0, 0, 20), (1, 1, 30), (2, 2, 40), (3, 3, 50), (1, 0, -10), (0, 1, -10), (2, 1, -10), (3, 1, -20), (0, 4, -40)],
)
def test_scoring(bid, took, pts):
    assert cd.points(bid, took) == pts


def test_the_rulebook_sample_rounds():
    # Round one: Paul 0 made it (+20), Thomas 1 broke (-10), Marie 1 made it (+30). Round two: Paul 2 took 1 (-10),
    # Thomas 0 made it (+20), Marie 0 took 1 (-10).
    assert [cd.points(0, 0), cd.points(1, 0), cd.points(1, 1)] == [20, -10, 30]
    assert [cd.points(2, 1), cd.points(0, 0), cd.points(0, 1)] == [-10, 20, -10]


# ------------------------------------------------------------------ the deal and the trump
def _rig(n: int = 4, rnd: int = 3, **kw: object) -> Game:
    """A game at round `rnd` with hands we choose (set `g.hands` after)."""
    g = Game(n, 1, Options(**kw))  # type: ignore[arg-type]
    g.dealer = 0
    g.round = rnd - 1
    g.rng = random.Random(0)
    g.phase = "round_over"
    g.next_round()
    return g


def test_every_round_deals_one_more_card_and_the_dealer_moves_on():
    g = Game(4, 2)
    first = g.dealer
    for r in range(1, g.rounds + 1):
        assert g.round == r and all(len(h) == r for h in g.hands)
        assert g.dealer == (first + r - 1) % 4
        g.check()
        rng = random.Random(r)
        while g.phase not in ("round_over", "over"):
            s = g.actors()[0]
            g.step(s, rng.choice(g.legal_actions(s)))
        if g.phase == "round_over":
            g.next_round()
    assert g.phase == "over"


def test_a_number_card_turned_up_sets_the_trump():
    for seed in range(40):
        g = Game(4, seed)
        tc = g.trump_card
        assert tc is not None
        if cd.SUIT_OF[tc] >= 0:
            assert g.trump == cd.SUIT_OF[tc] and g.phase == "bid"
        elif cd.IS_JESTER[tc]:
            assert g.trump == -1 and g.phase == "bid"
        else:
            assert g.trump == -1 and g.phase == "trump" and g.turn == g.dealer


def test_a_turned_up_wizard_lets_the_dealer_name_the_trump():
    seed = next(s for s in range(500) if (t := Game(4, s).trump_card) is not None and cd.IS_WIZARD[t])
    g = Game(4, seed)
    assert g.phase == "trump" and g.actors() == [g.dealer]
    other = (g.dealer + 1) % 4
    with pytest.raises(IllegalMove, match="turn"):
        g.step(other, {"type": "trump", "suit": 0})
    with pytest.raises(IllegalMove):
        g.step(g.dealer, {"type": "bid", "bid": 0})
    with pytest.raises(IllegalMove):
        g.step(g.dealer, {"type": "trump", "suit": 4})
    ev = g.step(g.dealer, {"type": "trump", "suit": 2})
    assert g.trump == 2 and g.phase == "bid" and ev[0]["kind"] == "trump"
    g.check()


def test_a_turned_up_jester_means_no_trump():
    seed = next(s for s in range(500) if (t := Game(4, s).trump_card) is not None and cd.IS_JESTER[t])
    g = Game(4, seed)
    assert g.trump == -1 and g.phase == "bid"


def test_the_last_round_deals_everything_and_has_no_trump():
    for n in (3, 4, 5, 6):
        g = Game(n, 3)
        g.round = g.rounds - 1
        g.phase = "round_over"
        g.next_round()
        assert g.round == g.rounds and g.trump_card is None and g.trump == -1 and g.phase == "bid"
        assert sorted(x for h in g.hands for x in h) == list(range(60))
        g.check()


# ------------------------------------------------------------------ bidding
def test_bids_are_said_in_turn_from_the_left_of_the_dealer():
    g = Game(4, 5)
    if g.phase == "trump":
        g.step(g.dealer, {"type": "trump", "suit": 0})
    order = [(g.dealer + 1 + i) % 4 for i in range(4)]
    assert g.actors() == [order[0]]
    with pytest.raises(IllegalMove, match="turn"):
        g.step(order[1], {"type": "bid", "bid": 0})
    for seat in order:
        assert g.phase == "bid" and g.actors() == [seat]
        ev = g.step(seat, {"type": "bid", "bid": 0})
        assert ev[0] == {"kind": "bid", "seat": seat, "bid": 0}
    assert g.phase == "play" and g.turn == order[0]  # the player left of the dealer leads


def test_a_bid_is_between_zero_and_the_cards_in_hand():
    g = _rig(rnd=3)
    seat = g.actors()[0]
    for bad in (-1, 4, 1.0, True, "2", None):
        with pytest.raises(IllegalMove):
            g.step(seat, {"type": "bid", "bid": bad})
    assert [a["bid"] for a in g.legal_actions(seat)] == [0, 1, 2, 3]
    g.step(seat, {"type": "bid", "bid": 3})


def test_hidden_bids_are_made_together_and_revealed_at_the_end():
    g = Game(4, 7, Options(bid_mode="hidden"))
    if g.phase == "trump":
        g.step(g.dealer, {"type": "trump", "suit": 1})
    assert sorted(g.actors()) == [0, 1, 2, 3]
    ev = g.step(2, {"type": "bid", "bid": 0})
    assert ev == [{"kind": "bid", "seat": 2, "bid": None}]  # nobody learns the value yet
    assert g.view(0).bids == [None] * 4 and g.view(2).bids[2] == 0  # you know your own
    assert g.snapshot(0)["bids"] == [None] * 4 and g.snapshot(None)["bids"] == [None] * 4
    assert g.snapshot(0)["bid_done"][2] is True
    with pytest.raises(IllegalMove):
        g.step(2, {"type": "bid", "bid": 1})  # no second bid
    for s in (0, 1):
        g.step(s, {"type": "bid", "bid": 0})
    assert g.phase == "bid"
    ev = g.step(3, {"type": "bid", "bid": 0})
    assert ev[-1] == {"kind": "reveal", "bids": [0, 0, 0, 0]} and g.phase == "play"
    assert g.snapshot(1)["bids"] == [0, 0, 0, 0]


def test_the_last_bidder_in_the_lead_may_not_make_the_bids_even():
    g = _rig(rnd=3, no_even=True)
    dealer = g.dealer
    g.scores = [0, 0, 0, 0]
    g.scores[dealer] = 50  # alone in the lead
    order = [(dealer + 1 + i) % 4 for i in range(4)]
    for s, b in zip(order[:3], (1, 1, 0), strict=True):
        g.step(s, {"type": "bid", "bid": b})
    assert g.forbidden_bid(dealer) == 1  # 3 tricks - 2 bid
    assert [a["bid"] for a in g.legal_actions(dealer)] == [0, 2, 3]
    with pytest.raises(IllegalMove, match="even"):
        g.step(dealer, {"type": "bid", "bid": 1})
    assert g.view(dealer).forbidden_bid == 1 and g.snapshot(dealer)["me"]["forbidden_bid"] == 1
    assert g.view(order[0]).forbidden_bid is None


def test_a_tie_for_the_lead_or_a_trailing_dealer_is_not_held_back():
    tied = _rig(rnd=3, no_even=True)
    tied.scores = [0] * 4
    tied.scores[tied.dealer] = tied.scores[(tied.dealer + 1) % 4] = 50  # two share the lead: the rule does not apply
    assert tied.forbidden_bid(tied.dealer) is None
    behind = _rig(rnd=3, no_even=True)
    behind.scores = [0] * 4
    behind.scores[(behind.dealer + 1) % 4] = 50  # somebody else leads
    assert behind.forbidden_bid(behind.dealer) is None
    off = _rig(rnd=3)  # the rule is optional: off, nothing is forbidden
    off.scores[off.dealer] = 90
    assert off.forbidden_bid(off.dealer) is None
    hidden = _rig(rnd=3, no_even=True, bid_mode="hidden")  # nobody bids last when all bid at once
    hidden.scores[hidden.dealer] = 90
    assert hidden.forbidden_bid(hidden.dealer) is None


def test_the_even_bid_may_be_impossible_to_make_and_then_nothing_is_forbidden():
    g = _rig(rnd=2, no_even=True)
    g.scores = [0] * 4
    g.scores[g.dealer] = 30
    for s in [(g.dealer + 1 + i) % 4 for i in range(3)]:
        g.step(s, {"type": "bid", "bid": 2})
    assert g.forbidden_bid(g.dealer) is None  # 2 - 6 < 0: the bids cannot be even


# ------------------------------------------------------------------ playing a round
def _start_play(g: Game, bids: list[int]) -> None:
    if g.phase == "trump":
        g.step(g.dealer, {"type": "trump", "suit": 0})
    while g.phase == "bid":
        s = g.actors()[0]
        g.step(s, {"type": "bid", "bid": bids[s]})


def test_a_trick_is_won_led_and_scored_by_the_rules():
    g = Game(4, 11)
    g.round = 2
    g.hands = [[], [], [], []]
    # round 2, trump yellow: set the hands by hand
    g.hands = [[c(1, 9), c(0, 2)], [c(0, 13), c(1, 1)], [W0, c(3, 5)], [J0, c(2, 5)]]
    g.trump_card, g.trump = c(1, 4), 1
    g.undealt = 60 - 8 - 1
    g.dealer = 3
    g.leader = 0
    g.bids = [0, 1, 1, 0]
    g.bids_shown = [True] * 4
    g.tricks_won = [0] * 4
    g.trick, g.past, g.leaders = [], [], []
    g.phase, g.turn = "play", 0
    g.check()
    ev = g.step(0, {"type": "play", "card": c(0, 2)})
    assert ev == [{"kind": "play", "seat": 0, "card": c(0, 2)}]
    with pytest.raises(IllegalMove, match="follow"):
        g.step(1, {"type": "play", "card": c(1, 1)})  # seat 1 holds red 13: must follow red
    g.step(1, {"type": "play", "card": c(0, 13)})
    g.step(2, {"type": "play", "card": W0})  # a Wizard may always be played
    ev = g.step(3, {"type": "play", "card": J0})
    trick = ev[-1]
    assert trick["kind"] == "trick" and trick["winner"] == 2 and trick["led"] == 0
    assert g.tricks_won == [0, 0, 1, 0] and g.turn == 2 and g.leader == 2  # the winner leads
    g.step(2, {"type": "play", "card": c(3, 5)})
    g.step(3, {"type": "play", "card": c(2, 5)})
    g.step(0, {"type": "play", "card": c(1, 9)})
    ev = g.step(1, {"type": "play", "card": c(1, 1)})  # trump 9 beats everything: seat 0 wins the second trick
    assert [e["kind"] for e in ev] == ["play", "trick", "round_end"]
    assert ev[1]["winner"] == 0
    rows = ev[2]["rows"]
    assert [(r["bid"], r["took"], r["points"]) for r in rows] == [(0, 1, -10), (1, 0, -10), (1, 1, 30), (0, 0, 20)]
    assert g.scores == [-10, -10, 30, 20] and g.phase == "round_over"
    g.check()


def test_a_wrong_move_changes_nothing():
    g = Game(4, 9)
    _start_play(g, [0] * 4)
    before = json.dumps(g.snapshot(0), sort_keys=True)
    seat = g.turn
    assert seat is not None
    for bad in (
        {"type": "play", "card": 999},
        {"type": "play", "card": True},
        {"type": "play", "card": 3.0},
        {"type": "play"},
        {"type": "play", "card": 0, "extra": 1},
        {"type": "bid", "bid": 0},
        {"type": "jump"},
        {"type": ["play"]},
        "play",
        None,
    ):
        with pytest.raises(IllegalMove):
            g.step(seat, bad)  # type: ignore[arg-type]
    other = (seat + 1) % 4
    with pytest.raises(IllegalMove, match="turn"):
        g.step(other, {"type": "play", "card": g.hands[other][0]})
    with pytest.raises(IllegalMove):
        g.step(seat, {"type": "play", "card": next(x for x in range(60) if x not in g.hands[seat])})
    assert json.dumps(g.snapshot(0), sort_keys=True) == before


def test_nothing_can_be_done_between_rounds_and_after_the_end():
    g = Game(3, 4)
    rng = random.Random(4)
    while g.phase != "round_over":
        s = g.actors()[0]
        g.step(s, rng.choice(g.legal_actions(s)))
    assert g.actors() == [] and g.legal_actions(0) == []
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "bid", "bid": 0})
    g.next_round()
    with pytest.raises(IllegalMove, match="not over"):
        g.next_round()


def test_a_whole_game_scores_and_ends_in_the_last_round():
    for n in (3, 6):
        g = Game(n, n)
        rng = random.Random(n)
        while g.phase != "over":
            if g.phase == "round_over":
                g.next_round()
                continue
            s = rng.choice(g.actors())
            g.step(s, rng.choice(g.legal_actions(s)))
        assert g.round == g.rounds and len(g.history) == g.rounds
        assert g.result is not None and g.result["scores"] == g.scores
        best = max(g.scores)
        assert g.result["winners"] == [s for s in range(n) if g.scores[s] == best]
        assert g.scores == [sum(h["rows"][s]["points"] for h in g.history) for s in range(n)]
        g.check()


def _last_round_scored(scores: list[int], bids: list[int], took: list[int]) -> Game:
    g = Game(3, 1)
    g.round = g.rounds
    g.scores = list(scores)
    g.bids, g.tricks_won, g.history = list(bids), list(took), []
    g._finish_round()
    return g


def test_the_highest_total_wins_and_a_tie_is_shared():
    alone = _last_round_scored([10, 0, 0], [0, 0, 0], [0, 0, 0])  # everybody +20: seat 0 stays ahead
    assert alone.phase == "over" and alone.result["winners"] == [0] and alone.result["order"][0] == 0  # type: ignore[index]
    tied = _last_round_scored([0, 0, -20], [0, 0, 0], [0, 0, 0])
    assert tied.result["winners"] == [0, 1]  # type: ignore[index]
    assert tied.scores == [20, 20, 0]


@pytest.mark.parametrize("mode", ["turn", "hidden"])
@pytest.mark.parametrize("n", [3, 4, 5, 6])
def test_random_games_keep_every_invariant(n, mode):
    rng = random.Random(n * 7)
    g = Game(n, n, Options(bid_mode=mode, no_even=(mode == "turn")))
    while g.phase != "over":
        if g.phase == "round_over":
            g.next_round()
        else:
            s = rng.choice(g.actors())
            assert g.legal_actions(s)
            g.step(s, rng.choice(g.legal_actions(s)))
        g.check()


def test_games_replay_from_their_seed():
    def run(seed: int) -> list[int]:
        g = Game(4, seed)
        rng = random.Random(1)
        while g.phase != "over":
            if g.phase == "round_over":
                g.next_round()
                continue
            s = g.actors()[0]
            g.step(s, rng.choice(g.legal_actions(s)))
        return g.scores

    assert run(3) == run(3) and run(3) != run(4)


# ------------------------------------------------------------------ hidden information
def test_a_snapshot_only_holds_the_viewers_own_hand():
    g = Game(4, 8)
    _start_play(g, [0] * 4)
    g.step(g.turn, {"type": "play", "card": g.legal_cards(g.turn)[0]})  # type: ignore[arg-type]
    for viewer in range(4):
        snap = g.snapshot(viewer)
        assert snap["me"]["hand"] == g.hands[viewer]
        text = json.dumps(snap)
        assert "hands" not in snap and "deck" not in snap
        for other in range(4):
            if other != viewer:
                assert snap["hand_sizes"][other] == len(g.hands[other])
                # an opponent's cards appear nowhere in what this viewer is sent unless they are public anyway
                public = {x for _, x in g.trick} | {x for t in g.past for _, x in t} | {g.trump_card}
                secret = [x for x in g.hands[other] if x not in public and x not in g.hands[viewer]]
                assert all(f"{x}" not in json.dumps(snap["me"]) for x in secret)
        assert text
    spectator = g.snapshot(None)
    assert "me" not in spectator and spectator["hand_sizes"] == [len(h) for h in g.hands]


def test_a_view_is_a_copy_without_other_hands():
    g = Game(5, 6)
    _start_play(g, [0] * 5)
    v = g.view(2)
    v.hand.append(99)
    v.trick.append((0, 99))
    v.scores[0] = 999
    assert 99 not in g.hands[2] and g.trick == [] and g.scores[0] == 0
    assert not any(hasattr(v, a) for a in ("hands", "rng", "undealt"))
    assert v.hand_sizes == [1] * 5 and v.legal == g.legal_cards(2)


def test_the_undealt_cards_stay_unknown_but_the_turned_card_is_public():
    g = Game(3, 2)
    snap = g.snapshot(0)
    assert snap["trump_card"] == g.trump_card and snap["undealt"] == 60 - 3 - 1
    assert "deck" not in snap
