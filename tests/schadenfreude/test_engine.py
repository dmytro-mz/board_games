"""The rules of Schadenfreude, one test per rule, plus invariants over many random games."""

from __future__ import annotations

import json
import random

import pytest

from schadenfreude.game import cards as cd
from schadenfreude.game.engine import Game, IllegalMove

F, S, H, D = 0, 1, 2, 3  # dagger, potion, helm, axe
K0, K10 = 48, 49


def c(suit: int, rank: int) -> int:
    return cd.card(suit, rank)


def plays(*cards: tuple[int, int]) -> list[tuple[int, int]]:
    return [(i, card) for i, card in enumerate(cards)]


def rigged(n: int, hands: list[list[int]], leader: int = 0, piles: dict[int, list[int]] | None = None) -> Game:
    """A game in round 1 with chosen hands and piles (the cards not used go to the aside / discard so `check` holds)."""
    g = Game(n, 1)
    g.leader = g.starter = g.turn = leader
    g.hands = [sorted(h) for h in hands]
    for seat, pile in (piles or {}).items():
        g.piles[seat] = list(pile)
    used = {x for h in hands for x in h} | {x for p in g.piles for x in p}
    rest = [x for x in g.deck if x not in used]
    g.aside_cards = rest[: len(g.aside_cards)]
    g.discard = rest[len(g.aside_cards) :]
    return g


def play(g: Game, *moves: tuple[int, int]):
    events = []
    for seat, card in moves:
        events = g.step(seat, {"type": "play", "card": card})
    return events


# ------------------------------------------------------------------ the cards
def test_the_deck():
    assert len(cd.deck_for(4)) == len(cd.deck_for(5)) == 50 and len(cd.deck_for(3)) == 38
    ranks = sorted(cd.RANK_OF[x] for x in cd.deck_for(4))
    assert ranks == sorted([-3, -2, -1, *range(1, 10)] * 4 + [0, 10])
    three = cd.deck_for(3)
    assert all(cd.RANK_OF[x] not in (-2, -1, 9) for x in three if not cd.IS_WILD[x])
    assert K0 in three and K10 in three and sum(1 for x in three if cd.SUIT_OF[x] == F) == 9
    assert [cd.hand_size(n) for n in (3, 4, 5)] == [12, 12, 10]
    assert cd.RANK_OF[K0] == 0 and cd.RANK_OF[K10] == 10 and cd.SUIT_OF[K0] == -1


@pytest.mark.parametrize(("n", "hand", "aside"), [(3, 12, 2), (4, 12, 2), (5, 10, 0)])
def test_the_deal(n, hand, aside):
    g = Game(n, 7)
    assert [len(h) for h in g.hands] == [hand] * n and len(g.aside_cards) == aside
    assert g.phase == "play" and g.actors() == [g.leader]
    g.check()


# ------------------------------------------------------------------ who wins a trick
def test_the_second_highest_card_of_the_suit_wins():
    trick = [(0, c(F, 4)), (1, c(F, 7)), (2, c(F, 9)), (3, c(D, 3))]
    assert cd.trick_winner(trick) == 1  # 9 highest, 7 second; the shield 3 did not follow


def test_cards_that_did_not_follow_cannot_win():
    trick = [(0, c(F, 2)), (1, c(S, 9)), (2, c(H, 8)), (3, c(F, 1))]
    assert cd.trick_winner(trick) == 3  # only 2 and 1 follow: the lower is the second highest


def test_a_lone_card_of_the_suit_wins():
    trick = [(0, c(F, 2)), (1, c(S, 9)), (2, c(H, 8))]
    assert cd.trick_winner(trick) == 0


def test_two_cards_of_the_suit_the_lower_wins():
    trick = [(0, c(D, 9)), (1, c(D, -3)), (2, c(F, 5))]
    assert cd.trick_winner(trick) == 1


def test_a_wild_counts_as_the_suit_led():
    # dagger 4, Jester 10 and dagger 6 -> 10 highest, 6 second: seat 2 wins
    assert cd.trick_winner([(0, c(F, 4)), (1, K10), (2, c(F, 6))]) == 2
    # a Jester 0 is the lowest of the suit: dagger 4 and dagger 6 -> 6, 4, 0: seat 0 (4) wins
    assert cd.trick_winner([(0, c(F, 4)), (1, K0), (2, c(F, 6))]) == 0


def test_a_wild_led_the_first_other_card_sets_the_suit():
    trick = [(0, K10), (1, K0), (2, c(S, 3)), (3, c(H, 9))]
    assert cd.led_suit(trick) == S
    # in the suit: 10, 3, 0 (the helm 9 did not follow) -> second highest is the 3
    assert cd.trick_winner(trick) == 2
    assert cd.led_suit([(0, K10)]) == -1


# ------------------------------------------------------------------ following
def test_you_must_follow_the_suit_but_a_wild_always_goes():
    hand = [c(F, 1), c(F, 5), c(S, 2), K10]
    assert sorted(cd.legal_cards(hand, [(0, c(F, 3))])) == sorted([c(F, 1), c(F, 5), K10])
    assert sorted(cd.legal_cards(hand, [(0, c(H, 3))])) == sorted(hand)  # no helm: anything
    assert sorted(cd.legal_cards(hand, [])) == sorted(hand)  # leading
    assert sorted(cd.legal_cards(hand, [(0, K0)])) == sorted(hand)  # a Knight led: nothing to follow yet
    assert sorted(cd.legal_cards(hand, [(0, K0), (1, c(S, 4))])) == sorted([c(S, 2), K10])


def test_a_wild_need_not_be_played_without_the_suit():
    g = rigged(3, [[c(F, 3)], [c(S, 1), K10], [c(H, 4)]])
    play(g, (0, c(F, 3)))
    assert {a["card"] for a in g.legal_actions(1)} == {c(S, 1), K10}


# ------------------------------------------------------------------ taking cards
def test_the_winner_takes_their_card_and_the_cards_that_did_not_follow():
    g = rigged(4, [[c(F, 4)], [c(F, 7)], [c(F, 9)], [c(D, 3)]])
    ev = play(g, (0, c(F, 4)), (1, c(F, 7)), (2, c(F, 9)), (3, c(D, 3)))
    trick = ev[-1] if ev[-1]["kind"] == "trick" else next(e for e in ev if e["kind"] == "trick")
    assert trick["winner"] == 1 and sorted(trick["kept"]) == sorted([c(F, 7), c(D, 3)])
    assert sorted(trick["lost"]) == sorted([c(F, 4), c(F, 9)])
    assert sorted(g.piles[1]) == sorted([c(F, 7), c(D, 3)]) or g.phase != "play"
    assert c(F, 4) in g.discard and c(F, 9) in g.discard


def test_the_winner_leads_the_next_trick():
    g = rigged(3, [[c(F, 4), c(S, 1)], [c(F, 7), c(S, 2)], [c(F, 9), c(S, 3)]])
    play(g, (0, c(F, 4)), (1, c(F, 7)), (2, c(F, 9)))
    assert g.turn == 1 and g.actors() == [1]


def test_the_same_value_twice_cancels():
    g = rigged(3, [[c(F, 5), c(F, 2)], [c(F, 8), c(F, 4)], [c(S, 5), c(S, 1)]], piles={1: [c(H, 5)]})
    # dagger 5, dagger 8, potion 5: the 8 is highest, the 5 second: seat 0 takes the dagger 5 and the potion 5, a pair
    ev = play(g, (0, c(F, 5)), (1, c(F, 8)), (2, c(S, 5)))
    trick = next(e for e in ev if e["kind"] == "trick")
    assert trick["winner"] == 0 and trick["kept"] == [] and trick["pairs"] == [[c(S, 5), c(F, 5)]]
    assert g.piles[0] == [] and g.piles[1] == [c(H, 5)]  # the other pile is untouched
    assert {c(F, 5), c(S, 5)} <= set(g.discard)
    g.check()


def test_a_card_cancels_one_that_is_already_in_the_pile():
    g = rigged(3, [[c(F, 5), c(F, 2)], [c(F, 8), c(F, 4)], [c(S, 7), c(S, 1)]], piles={0: [c(H, 7), c(D, 2)]})
    ev = play(g, (0, c(F, 5)), (1, c(F, 8)), (2, c(S, 7)))  # seat 0 wins: takes dagger 5 and potion 7; the 7s cancel
    trick = next(e for e in ev if e["kind"] == "trick")
    assert trick["pairs"] == [[c(S, 7), c(H, 7)]] and trick["kept"] == [c(F, 5)]
    assert sorted(g.piles[0]) == sorted([c(D, 2), c(F, 5)])
    g.check()


def test_three_of_a_value_keep_one():
    g = rigged(3, [[c(F, 5)], [c(S, 5)], [c(H, 5)]])
    g.tricks = 1
    play(g, (0, c(F, 5)), (1, c(S, 5)), (2, c(H, 5)))  # a lone follower wins and takes all three 5s
    assert [cd.RANK_OF[x] for x in g.history[0]["rows"][0]["pile"]] == [5]
    assert g.history[0]["rows"][0]["gain"] == 5


def test_a_wild_in_the_trick_goes_to_the_discard_unless_it_won():
    g = rigged(3, [[c(F, 4)], [K10], [c(F, 9)]])
    ev = play(g, (0, c(F, 4)), (1, K10), (2, c(F, 9)))
    trick = next(e for e in ev if e["kind"] == "trick")
    assert trick["winner"] == 2 and K10 in trick["lost"] and trick["kept"] == [c(F, 9)]


# ------------------------------------------------------------------ scoring and the end
def _finish(g: Game, piles: list[list[int]]) -> list[dict]:
    """End the round with the given score piles."""
    g.hands = [[] for _ in range(g.n)]
    g.piles = [list(p) for p in piles]
    g.past = [[(0, 0)] * g.n for _ in range(g.tricks)]
    return g._finish_round()


def test_a_marker_never_goes_below_zero():
    g = Game(3, 1)
    g.scores = [2, 10, 0]
    ev = _finish(g, [[c(F, -3), c(S, -3)], [c(H, -1)], [c(D, 4)]])
    rows = ev[0]["rows"]
    assert [r["gain"] for r in rows] == [-6, -1, 4]
    assert g.scores == [0, 9, 4] and g.phase == "round_over"


def test_the_game_goes_on_while_nobody_is_over_forty():
    g = Game(3, 1)
    g.scores = [30, 0, 0]
    _finish(g, [[c(F, 9), c(S, 1)], [], []])  # exactly 40
    assert g.scores[0] == 40 and g.phase == "round_over"
    g.next_round()
    assert g.round == 2 and g.phase == "play"


def test_the_next_round_is_led_by_the_lowest_marker():
    g = Game(4, 3)
    g.scores = [20, 5, 20, 9]
    _finish(g, [[], [], [], []])
    assert g.leader == 1
    h = Game(4, 3)
    h.scores = [4, 9, 4, 20]
    _finish(h, [[], [], [], []])
    assert h.leader in (0, 2)  # a tie is drawn


def test_over_forty_ends_the_game_and_the_closest_wins():
    g = Game(4, 1)
    g.scores = [35, 30, 20, 10]
    ev = _finish(g, [[c(F, 9)], [c(F, 8)], [c(F, 5)], [c(F, 3)]])
    assert g.phase == "over" and g.result is not None
    assert g.scores == [44, 38, 25, 13]
    assert g.result["winners"] == [1] and g.result["busted"] == [0] and g.result["order"] == [1, 2, 3, 0]
    assert ev[-1]["kind"] == "over"


@pytest.mark.parametrize(
    ("scores", "winners"),
    [
        ([41, 38, 20], [1]),
        ([41, 38, 38], []),  # the tie for the best score loses and nobody is left under it
        ([45, 38, 38, 36], [3]),  # the tie at 38 loses: the next highest, 36, wins
        ([40, 40, 22], [2]),
        ([50, 41, 43], []),
        ([42, 30, 30, 30], []),
        ([40, 41, 12], [0]),
    ],
)
def test_who_wins(scores, winners):
    assert cd.winners_of(scores) == winners


def test_standings_put_the_winner_first_and_the_busted_by_how_little_they_passed():
    assert cd.standings([45, 38, 38, 36]) == [3, 1, 2, 0]
    assert cd.standings([50, 41, 43]) == [1, 2, 0]


def test_a_full_game_ends_with_somebody_over_forty():
    rng = random.Random(2)
    g = Game(4, 11)
    while g.phase != "over":
        if g.phase == "round_over":
            assert max(g.scores) <= 40
            g.next_round()
            continue
        seat = g.actors()[0]
        g.step(seat, rng.choice(g.legal_actions(seat)))
    assert max(g.scores) > 40 and g.result is not None and g.result["scores"] == g.scores


# ------------------------------------------------------------------ legality
def test_only_the_player_on_turn_may_play_a_card_they_hold():
    g = Game(3, 4)
    a, b = g.actors()[0], (g.actors()[0] + 1) % 3
    card = g.hands[b][0]
    with pytest.raises(IllegalMove, match="not your turn"):
        g.step(b, {"type": "play", "card": card})
    with pytest.raises(IllegalMove, match="do not hold"):
        g.step(a, {"type": "play", "card": g.hands[b][0]})
    assert g.moves == 0


def test_a_player_must_follow_suit_and_nothing_changes_on_an_error():
    g = rigged(3, [[c(F, 3)], [c(F, 1), c(S, 2)], [c(H, 4)]])
    play(g, (0, c(F, 3)))
    before = json.dumps(g.snapshot(1))
    with pytest.raises(IllegalMove, match="follow dagger"):
        g.step(1, {"type": "play", "card": c(S, 2)})
    assert json.dumps(g.snapshot(1)) == before


@pytest.mark.parametrize(
    "bad",
    [
        {"type": "play", "card": True},
        {"type": "play", "card": 1.0},
        {"type": "play"},
        {"type": "pass"},
        "play",
        None,
        {"type": "play", "card": 0, "x": 1},
    ],
)
def test_malformed_actions_are_refused(bad):
    g = Game(3, 4)
    seat = g.actors()[0]
    if bad == {"type": "play", "card": True}:
        g.hands[seat][0] = 1  # `True == 1`: a card the seat holds must not be accepted as the boolean
        g.hands[seat].sort()
    with pytest.raises(IllegalMove):
        g.step(seat, bad)  # type: ignore[arg-type]
    assert g.moves == 0


def test_nothing_can_be_played_between_rounds():
    g = Game(3, 1)
    _finish(g, [[], [], []])
    assert g.phase == "round_over" and g.actors() == []
    with pytest.raises(IllegalMove, match="round is over"):
        g.step(0, {"type": "play", "card": 0})
    with pytest.raises(IllegalMove):
        Game(3, 1).next_round()


# ------------------------------------------------------------------ hidden information
def test_a_snapshot_and_a_view_show_only_your_own_hand():
    g = Game(4, 9)
    for seat in range(4):
        snap = g.snapshot(seat)
        assert snap["me"]["hand"] == g.hands[seat]
        text = json.dumps(snap)
        for other in range(4):
            if other != seat:
                assert str(g.hands[other]) not in text
        assert "aside_cards" not in text
        v = g.view(seat)
        assert v.hand == g.hands[seat] and v.aside == 2 and not hasattr(v, "hands")
    assert "me" not in g.snapshot(None)
    # the aside cards are never in the public snapshot or the played list
    assert not set(g.aside_cards) & set(g.snapshot(0)["played"])


def test_the_view_is_a_copy():
    g = Game(3, 2)
    v = g.view(0)
    v.hand.clear()
    v.piles[0].append(5)
    assert g.hands[0] and g.piles[0] == []


# ------------------------------------------------------------------ invariants
@pytest.mark.parametrize("n", [3, 4, 5])
def test_random_games_keep_every_invariant(n):
    rounds = 0
    for seed in range(40):
        rng = random.Random(seed)
        g = Game(n, seed)
        g.check()
        while g.phase != "over":
            if g.phase == "round_over":
                g.next_round()
                g.check()
                continue
            seat = g.actors()[0]
            events = g.step(seat, rng.choice(g.legal_actions(seat)))
            g.check()
            for ev in events:
                json.dumps(ev)
        rounds += g.round
        assert g.result is not None and cd.winners_of(g.scores) == g.result["winners"]
    assert rounds >= 40


def test_a_game_is_replayable_from_its_seed():
    def run() -> list[int]:
        rng = random.Random(5)
        g = Game(4, 21)
        while g.phase != "over":
            if g.phase == "round_over":
                g.next_round()
                continue
            seat = g.actors()[0]
            g.step(seat, rng.choice(g.legal_actions(seat)))
        return g.scores

    assert run() == run()
