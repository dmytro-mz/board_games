"""The Flip 7 rules: the deck, scoring, the deal, Hit and Stay, busting, Second Chance, Freeze, Flip Three (with the
edge cases of the publisher's FAQ), the end of a round and of the game, and invariants over many random games.

`rigged(first)` makes a game whose draw pile starts with the given cards; with dealer 3 the deal starts at seat 0 and
so does the first Hit-or-Stay turn, which keeps the scripts below easy to read."""

from __future__ import annotations

import json
import random

import pytest

from flip7.game import cards as cd
from flip7.game.engine import ACTIVE, BUST, FROZEN, STAY, Game, IllegalMove

HIT = {"type": "hit"}
STAYING = {"type": "stay"}


def c(label: str, k: int = 0) -> int:
    """The k-th card with this label: c("7"), c("7", 1) (the second 7), c("Freeze", 2)."""
    return cd.FIRST_OF_TYPE[cd.LABELS.index(label)] + k


def assign(t: int) -> dict:
    return {"type": "assign", "target": t}


def cards(*labels: str) -> list[int]:
    """Labels to cards; a repeated label is the next card of that kind ("5", "5" is two different 5s)."""
    seen: dict[str, int] = {}
    out = []
    for label in labels:
        out.append(c(label, seen.get(label, 0)))
        seen[label] = seen.get(label, 0) + 1
    return out


def rigged(*labels: str, n: int = 4, dealer: int | None = None) -> Game:
    return Game(n, seed=1, first=cards(*labels), dealer=n - 1 if dealer is None else dealer)


def stay_all(g: Game, *seats: int) -> None:
    for s in seats:
        g.step(s, STAYING)


def with_totals(g: Game, totals: list[int]) -> None:
    """Pretend an earlier round scored these totals (the history keeps adding up)."""
    g.totals = list(totals)
    g.history.insert(0, {"round": 0, "rows": [{"seat": s, "points": t} for s, t in enumerate(totals)]})


# ------------------------------------------------------------------ the deck
def test_the_deck_has_94_cards():
    assert cd.N_CARDS == 94 and len(cd.KIND) == 94
    assert cd.KIND.count(cd.NUMBER) == 79
    assert cd.KIND.count(cd.PLUS) == 5 and cd.KIND.count(cd.TIMES) == 1
    assert [cd.KIND.count(k) for k in (cd.FREEZE, cd.FLIP3, cd.CHANCE)] == [3, 3, 3]
    for v in range(1, 13):  # as many cards of a number as its value
        assert sum(1 for i in range(94) if cd.KIND[i] == cd.NUMBER and cd.VALUE[i] == v) == v
    assert sum(1 for i in range(94) if cd.KIND[i] == cd.NUMBER and cd.VALUE[i] == 0) == 1  # a single zero
    assert [cd.VALUE[i] for i in range(79, 85)] == [2, 4, 6, 8, 10, 2]
    assert cd.name(c("Second Chance")) == "Second Chance" and cd.name(c("×2")) == "×2" and cd.name(c("0")) == "0"
    assert cd.COUNT_OF_TYPE == [1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 1, 1, 1, 1, 1, 3, 3, 3]


@pytest.mark.parametrize("n", [2, 19, 0])
def test_three_to_eighteen_players(n):
    with pytest.raises(ValueError):
        Game(n)


def test_a_new_game_is_a_shuffled_deck_with_a_random_dealer_and_is_replayable_from_its_seed():
    a, b, other = Game(4, 7), Game(4, 7), Game(4, 8)
    assert a.deck == b.deck and a.dealer == b.dealer and a.numbers == b.numbers
    assert a.deck != other.deck
    assert a.round == 1 and a.totals == [0] * 4


# ------------------------------------------------------------------ scoring
def test_a_line_scores_numbers_then_times_two_then_plus_cards():
    five = [c("3"), c("11"), c("5"), c("7"), c("10")]
    assert cd.line_score(five, 0, False, False) == 36
    assert cd.line_score(five, 0, True, False) == 72
    assert cd.line_score(five, 10, False, False) == 46
    assert cd.line_score([c("7"), c("11")], 8, True, False) == 44  # FAQ 10: (7+11)×2, then +8
    assert cd.line_score([], 2 + 6, True, False) == 8  # FAQ 11: with no Number card the ×2 is worth nothing
    seven = [*five, c("9"), c("4")]
    assert cd.line_score(seven, 0, False, True) == 64  # the rulebook's Flip 7 example


def test_zero_is_a_number_card_worth_nothing_but_counts_toward_seven():
    g = rigged("0", "5", "6", "7")
    assert g.numbers[0] == [c("0")] and g.points_now(0) == 0 and g.has_cards(0)


# ------------------------------------------------------------------ the deal
def test_the_deal_goes_round_from_the_left_of_the_dealer_and_the_left_player_starts():
    g = rigged("1", "2", "3", "4")
    assert [g.numbers[s] for s in range(4)] == [[c("1")], [c("2")], [c("3")], [c("4")]]
    assert g.phase == "turn" and g.turn == 0  # asked in the same order: left of the dealer first, the dealer last
    assert g.dealer == 3 and g.start_events[0] == {"kind": "deal", "round": 1, "dealer": 3}


def test_a_dealt_freeze_is_given_away_at_once_even_to_a_player_not_yet_dealt():
    g = rigged("Freeze", "2", "3", "4")
    assert g.phase == "assign" and g.actors() == [0]
    assert [a["target"] for a in g.legal_actions(0)] == [0, 1, 2, 3]  # also oneself (FAQ 3)
    g.step(0, assign(2))  # seat 2 has not been dealt yet (FAQ 2)
    assert g.status[2] == FROZEN and g.freeze[2] == c("Freeze") and g.numbers[2] == []
    # seat 0 was dealt the Freeze: that was their card; the deal goes on without the frozen seat
    assert g.numbers[0] == [] and g.numbers[1] == [c("2")] and g.numbers[3] == [c("3")]
    g.check()


def test_a_player_with_nothing_in_front_has_to_hit():
    g = rigged("Freeze", "2", "3", "4")
    g.step(0, assign(2))
    assert g.turn == 0 and not g.has_cards(0)
    assert g.legal_actions(0) == [HIT]  # you may stay only with a card in front of you
    with pytest.raises(IllegalMove):
        g.step(0, STAYING)
    g.step(0, HIT)
    g.check()


def test_a_dealt_flip_three_is_resolved_at_once_by_whoever_gets_it():
    g = rigged("Flip Three", "5", "6", "7", "2", "3")
    assert g.phase == "assign"
    g.step(0, assign(1))
    assert g.numbers[1] == [c("5"), c("6"), c("7")]
    # FAQ 18: seat 1 has cards already, so the dealer does not deal them another: the deal goes on with seats 2 and 3
    assert g.numbers[2] == [c("2")] and g.numbers[3] == [c("3")] and g.numbers[0] == []
    assert g.phase == "turn" and g.turn == 0
    g.check()


def test_a_dealt_modifier_is_a_card_in_front_of_you():
    g = rigged("+6", "2", "3", "4")
    assert g.legal_actions(0) == [HIT, STAYING]
    g.step(0, STAYING)
    assert g.points_now(0) == 6 and g.status[0] == STAY


# ------------------------------------------------------------------ hit, stay, bust
def test_hit_adds_a_card_stay_banks_the_line_and_the_round_goes_on_round_and_round():
    g = rigged("1", "2", "3", "4", "12")
    g.step(0, HIT)
    assert g.numbers[0] == [c("1"), c("12")] and g.turn == 1
    stay_all(g, 1, 2, 3)
    assert g.status[1] == STAY and g.turn == 0  # the players who stayed are skipped
    g.step(0, STAYING)
    assert g.phase == "round_over" and g.totals == [13, 2, 3, 4]
    assert g.history[0]["reason"] == "done"


def test_a_second_card_of_the_same_number_busts_and_scores_nothing():
    g = rigged("5", "6", "7", "8", "5")
    ev = g.step(0, HIT)
    assert g.status[0] == BUST and g.bust_card[0] == c("5", 1) and g.points_now(0) == 0
    assert any(e["kind"] == "bust" and e["seat"] == 0 and e["lost"] == 5 for e in ev)
    assert g.turn == 1  # a bust ends the turn and the player is out
    stay_all(g, 1, 2, 3)
    assert g.phase == "round_over" and g.totals == [0, 6, 7, 8] and g.round_rows[0]["status"] == BUST
    g.check()


def test_modifiers_are_not_numbers_and_cannot_bust():
    g = rigged("5", "6", "7", "8", "+4", "+2")
    g.step(0, HIT)
    stay_all(g, 1, 2, 3)
    g.step(0, HIT)
    assert g.mods[0] == [c("+4"), c("+2")] and g.numbers[0] == [c("5")] and g.points_now(0) == 11
    assert g.status[0] == ACTIVE


def test_x2_doubles_the_numbers_but_not_the_plus_cards():
    g = rigged("5", "6", "7", "8", "×2", "+10")
    g.step(0, HIT)
    g.step(1, HIT)
    assert g.points_now(0) == 10 and g.points_now(1) == 16
    stay_all(g, 2, 3, 0, 1)
    assert g.totals == [10, 16, 7, 8]


# ------------------------------------------------------------------ Flip 7
def test_seven_different_numbers_end_the_round_at_once_with_15_bonus():
    g = rigged("1", "2", "3", "4", "5", "6", "7", "8", "9", "10")
    g.step(0, HIT)
    stay_all(g, 1, 2, 3)
    for _ in range(4):
        g.step(0, HIT)
    assert g.numbers[0] == [c(x) for x in ("1", "5", "6", "7", "8", "9")]
    ev = g.step(0, HIT)
    assert any(e["kind"] == "flip7" and e["seat"] == 0 for e in ev)
    assert g.phase == "round_over" and g.history[0]["reason"] == "flip7" and g.round_rows[0]["flip7"]
    assert g.totals == [1 + 5 + 6 + 7 + 8 + 9 + 10 + 15, 2, 3, 4]
    g.check()


def test_a_flip_7_ends_the_round_for_the_players_still_in_and_they_score_what_they_have():
    s0, s1, s2, s3 = ["5", "6", "7", "8", "9", "10"], ["12", "11", "10", "9", "8"], None, None
    s2 = ["12", "11", "10", "9", "8"]
    s3 = ["12", "11", "10", "9", "8"]
    draws = []
    for k in range(5):
        draws += [s0[k], s1[k], s2[k], s3[k]]
    draws.append(s0[5])
    g = rigged("1", "2", "3", "4", *draws)
    while g.phase == "turn":
        g.step(g.turn, HIT)
    assert g.history[0]["reason"] == "flip7" and g.flip7_seat == 0
    assert g.totals[0] == 1 + 5 + 6 + 7 + 8 + 9 + 10 + 15
    assert g.totals[1:] == [
        2 + 12 + 11 + 10 + 9 + 8,
        3 + 12 + 11 + 10 + 9 + 8,
        4 + 12 + 11 + 10 + 9 + 8,
    ]  # not busted: scored
    g.check()


# ------------------------------------------------------------------ Second Chance
def test_second_chance_is_kept_in_front_of_the_player():
    g = rigged("5", "6", "7", "8", "Second Chance")
    g.step(0, HIT)
    assert g.chance[0] == c("Second Chance") and g.points_now(0) == 5 and g.status[0] == ACTIVE
    g.check()


def test_second_chance_saves_from_a_bust_discarding_both_cards_and_the_turn_is_over():
    g = rigged("5", "6", "7", "8", "Second Chance", "5")
    g.step(0, HIT)
    stay_all(g, 1, 2, 3)
    ev = g.step(0, HIT)  # FAQ 5, 6: the duplicate and the Second Chance are discarded, the first 5 stays
    assert any(e["kind"] == "saved" for e in ev)
    assert g.status[0] == ACTIVE and g.numbers[0] == [c("5")] and g.chance[0] is None
    assert c("5", 1) in g.discard and c("Second Chance") in g.discard
    assert g.turn == 0  # the turn was over; the others are out, so it comes round to them again
    g.check()


def test_a_second_second_chance_goes_to_another_player_still_in_who_has_none():
    g = rigged("5", "6", "7", "8", "Second Chance", "12", "11", "10", "Second Chance")
    for _ in range(4):
        g.step(g.turn, HIT)  # seat 0 keeps one, the others draw numbers
    g.step(0, HIT)  # the second Second Chance: seat 0 chooses who gets it (FAQ 8)
    assert g.phase == "assign" and g.pending()["purpose"] == "chance"
    assert g.pending()["targets"] == [1, 2, 3]
    g.step(0, assign(2))
    assert g.chance[2] == c("Second Chance", 1) and g.chance[0] == c("Second Chance")
    g.check()


def test_the_only_candidate_for_a_spare_second_chance_gets_it_without_asking():
    g = rigged("5", "6", "7", "8", "Second Chance", "12", "Second Chance")
    g.step(0, HIT)
    g.step(1, HIT)
    stay_all(g, 2, 3)
    ev = g.step(0, HIT)
    assert g.chance[1] == c("Second Chance", 1) and g.phase == "turn"
    assert any(e["kind"] == "assign" and e["target"] == 1 for e in ev)


def test_a_spare_second_chance_is_discarded_when_nobody_can_take_it():
    g = rigged("5", "6", "7", "8", "Second Chance", "Second Chance")
    g.step(0, HIT)
    stay_all(g, 1, 2, 3)
    ev = g.step(0, HIT)
    assert g.chance[0] == c("Second Chance") and c("Second Chance", 1) in g.discard
    assert any(e["kind"] == "fizzle" for e in ev)
    g.check()


def test_a_second_chance_that_was_never_used_is_discarded_when_the_round_ends():
    g = rigged("5", "6", "7", "8", "Second Chance")
    g.step(0, HIT)
    stay_all(g, 1, 2, 3, 0)
    assert g.phase == "round_over" and g.chance[0] is not None and g.points_now(0) == 5
    g.next_round()
    assert g.chance[0] is None and c("Second Chance") in g.discard
    g.check()


def test_a_second_chance_held_before_a_flip_three_can_save_during_it():
    g = rigged("5", "6", "7", "8", "Second Chance", "Flip Three", "5", "1", "2")
    g.step(0, HIT)
    g.step(1, HIT)
    g.step(1, assign(0))  # FAQ 22: seat 0 flips 5 (a duplicate: saved), 1, 2
    assert g.status[0] == ACTIVE and g.numbers[0] == [c("5"), c("1"), c("2")] and g.chance[0] is None
    g.check()


def test_a_second_chance_drawn_while_flipping_three_is_kept_and_can_be_used_in_the_same_flip():
    g = rigged("5", "6", "7", "8", "Flip Three", "Second Chance", "5", "1")
    g.step(0, HIT)
    g.step(0, assign(0))  # FAQ 24
    assert g.status[0] == ACTIVE and g.numbers[0] == [c("5"), c("1")] and g.chance[0] is None
    g.check()


def test_a_second_chance_drawn_while_flipping_three_with_one_held_goes_to_another_player():
    g = rigged("5", "6", "7", "8", "Second Chance", "Flip Three", "Second Chance", "1", "2")
    g.step(0, HIT)
    g.step(1, HIT)
    g.step(1, assign(0))
    assert g.phase == "assign" and g.pending()["purpose"] == "chance" and g.pending()["seat"] == 0  # FAQ 23
    g.step(0, assign(3))
    assert g.chance[3] == c("Second Chance", 1) and g.chance[0] == c("Second Chance")
    assert g.numbers[0] == [c("5"), c("1"), c("2")]  # the Second Chance counted as one of the three cards
    g.check()


# ------------------------------------------------------------------ Freeze
def test_freeze_banks_the_line_of_the_frozen_player_and_stays_face_up():
    g = rigged("5", "6", "7", "8", "Freeze")
    g.step(0, HIT)
    assert g.phase == "assign" and g.pending()["purpose"] == "act" and g.pending()["card"] == c("Freeze")
    g.step(0, assign(2))
    assert g.status[2] == FROZEN and g.points_now(2) == 7 and g.turn == 1
    assert g.freeze[2] == c("Freeze")  # FAQ 4: it stays on the table, and so do the cards of the line
    stay_all(g, 1, 3, 0)
    assert g.totals == [5, 6, 7, 8]


def test_a_freeze_can_be_given_to_oneself():
    g = rigged("5", "6", "7", "8", "Freeze")
    g.step(0, HIT)
    g.step(0, assign(0))
    assert g.status[0] == FROZEN and g.points_now(0) == 5


def test_the_only_player_left_has_to_freeze_themself_without_being_asked():
    g = rigged("5", "6", "7", "8", "Freeze")
    stay_all(g, 0, 1, 2)
    ev = g.step(3, HIT)  # FAQ 13
    assert g.status[3] == FROZEN and any(e["kind"] == "assign" and e["target"] == 3 for e in ev)
    assert g.phase == "round_over"


# ------------------------------------------------------------------ Flip Three
def test_flip_three_makes_the_receiver_take_three_cards_and_the_card_is_discarded():
    g = rigged("5", "6", "7", "8", "Flip Three", "1", "2", "3")
    g.step(0, HIT)
    ev = g.step(0, assign(3))
    assert g.numbers[3] == [c("8"), c("1"), c("2"), c("3")]
    assert c("Flip Three") in g.discard  # FAQ 12
    assert [e["seat"] for e in ev if e["kind"] == "draw"] == [3, 3, 3]
    assert g.turn == 1  # FAQ 19: the player after the one who drew the Flip Three, not after the one who flipped
    g.check()


def test_every_kind_of_card_counts_toward_the_three_when_flipping_three():
    g = rigged("5", "6", "7", "8", "Flip Three", "+2", "Second Chance", "1", "12")
    g.step(0, HIT)
    g.step(0, assign(0))
    assert g.mods[0] == [c("+2")] and g.chance[0] == c("Second Chance") and c("1") in g.numbers[0]
    assert c("12") in g.deck  # exactly three cards were flipped
    g.check()


def test_a_bust_while_flipping_three_stops_at_once_and_the_rest_is_not_drawn():
    g = rigged("5", "6", "7", "8", "Flip Three", "6", "1", "2")
    g.step(0, HIT)
    g.step(0, assign(1))  # seat 1 holds a 6: the first flipped card busts them (FAQ 20)
    assert g.status[1] == BUST and g.numbers[1] == [c("6")]
    assert c("1") in g.deck and c("2") in g.deck and c("Flip Three") in g.discard
    g.check()


def test_a_flip_7_while_flipping_three_ends_the_round_without_the_remaining_cards():
    g = rigged("1", "2", "3", "4", "5", "6", "7", "8", "Flip Three", "9", "10", "11")
    g.step(0, HIT)
    stay_all(g, 1, 2, 3)
    for _ in range(3):
        g.step(0, HIT)
    assert g.numbers[0] == [c(x) for x in ("1", "5", "6", "7", "8")]
    g.step(0, HIT)  # the Flip Three: nobody else is in, so it goes to the player themself without a question
    assert g.numbers[0] == [c(x) for x in ("1", "5", "6", "7", "8", "9", "10")]  # the 7th card ends it (FAQ 21)
    assert g.phase == "round_over" and g.history[0]["reason"] == "flip7"
    assert c("11") in g.deck
    assert g.totals[0] == sum(cd.VALUE[x] for x in g.numbers[0]) + 15
    g.check()


# ------------------------------------------------------------------ chained Flip Three and Freeze (FAQ 14-16)
def test_a_flip_three_and_a_freeze_drawn_while_flipping_wait_until_the_three_cards_are_done():
    g = rigged("1", "2", "3", "4", "Flip Three", "Flip Three", "Freeze", "9", "12", "11", "10")
    g.step(0, HIT)
    g.step(0, assign(0))
    assert g.numbers[0] == [c("1"), c("9")]  # FAQ 14, 15: set aside, but they count toward the three cards
    assert g.pending()["card"] == c("Flip Three", 1) and g.pending()["purpose"] == "aside"  # in the order flipped
    g.check()
    g.step(0, assign(1))
    assert g.pending()["card"] == c("Freeze")
    g.step(0, assign(2))
    # FAQ 16: nothing happens until all are handed out; then seat 1 flips three and then seat 2 is frozen
    assert g.numbers[1] == [c("2"), c("12"), c("11"), c("10")] and g.status[2] == FROZEN
    assert c("Flip Three") in g.discard and c("Flip Three", 1) in g.discard
    assert g.turn == 1  # FAQ 19
    g.check()


def test_cards_set_aside_are_discarded_when_the_flipper_busts():
    g = rigged("5", "2", "3", "4", "Flip Three", "Freeze", "Flip Three", "5")
    g.step(0, HIT)
    g.step(0, assign(0))
    assert g.status[0] == BUST  # the second 5 is the third card
    assert {c("Flip Three"), c("Freeze"), c("Flip Three", 1)} <= set(g.discard)
    assert g.phase == "turn" and g.turn == 1
    g.check()


def test_the_only_player_left_has_to_give_everything_to_themself():
    g = rigged("5", "6", "7", "8", "Flip Three", "Freeze", "1", "2")
    stay_all(g, 0, 1, 2)
    g.step(3, HIT)  # seat 3 is alone: the Flip Three is theirs and so is the Freeze that comes up while flipping
    assert g.status[3] == FROZEN and g.numbers[3] == [c("8"), c("1"), c("2")]
    assert g.phase == "round_over"
    g.check()


def test_freeze_then_flip_three_given_to_one_player_the_flip_three_is_discarded():
    g = rigged("1", "2", "3", "4", "Flip Three", "Freeze", "Flip Three", "9", "12", "11", "10")
    g.step(0, HIT)
    g.step(0, assign(0))
    g.step(0, assign(1))  # the Freeze, flipped first, to seat 1
    g.step(0, assign(1))  # and the Flip Three to seat 1 as well (FAQ 16a)
    assert g.status[1] == FROZEN and g.numbers[1] == [c("2")]  # frozen first: the Flip Three has nobody to flip for
    assert c("Flip Three", 1) in g.discard and c("12") in g.deck
    g.check()


def test_two_flip_threes_for_one_player_the_second_is_flipped_by_them_unless_they_bust():
    g = rigged("1", "2", "3", "4", "Flip Three", "Flip Three", "Flip Three", "9", "12", "11", "10", "8", "7", "6")
    g.step(0, HIT)
    g.step(0, assign(0))
    g.step(0, assign(1))
    g.step(0, assign(1))
    # FAQ 16b: seat 1 flips three, and then must flip the second Flip Three too (not hand it on): that is a Flip 7
    assert g.numbers[1] == [c(x) for x in ("2", "12", "11", "10", "8", "7", "6")]
    assert g.phase == "round_over" and g.history[0]["reason"] == "flip7"
    g.check()


def test_two_flip_threes_for_one_player_the_second_is_discarded_when_the_first_busts():
    g = rigged("1", "2", "3", "4", "Flip Three", "Flip Three", "Flip Three", "9", "12", "2", "10")
    g.step(0, HIT)
    g.step(0, assign(0))
    g.step(0, assign(1))
    g.step(0, assign(1))
    assert g.status[1] == BUST and c("Flip Three", 2) in g.discard and c("10") in g.deck
    g.check()


# ------------------------------------------------------------------ the end of the game
def test_the_game_ends_with_the_highest_total_at_or_above_200():
    g = rigged("12", "11", "10", "9")
    with_totals(g, [190, 195, 100, 0])
    stay_all(g, 0, 1, 2, 3)
    assert g.totals == [202, 206, 110, 9]
    assert g.phase == "over" and g.result["winners"] == [1] and g.result["order"][0] == 1
    assert g.history[-1]["totals"] == g.totals
    with pytest.raises(IllegalMove):
        g.next_round()
    json.dumps(g.snapshot(0))
    g.check()


def test_the_game_goes_on_while_nobody_has_200():
    g = rigged("12", "11", "10", "9")
    with_totals(g, [180, 100, 100, 0])
    stay_all(g, 0, 1, 2, 3)
    assert g.totals[0] == 192 and g.phase == "round_over" and g.result is None


def test_a_tie_for_the_most_points_at_or_above_200_means_another_round_for_everyone():
    g = rigged("12", "12", "10", "9")
    with_totals(g, [190, 190, 100, 0])
    stay_all(g, 0, 1, 2, 3)
    assert g.totals[:2] == [202, 202] and g.phase == "round_over" and g.result is None  # FAQ 9
    g.next_round()
    assert g.round == 2 and g.dealer == 0  # the deal moves to the left
    g.check()


def test_the_dealer_moves_left_and_the_lines_go_to_the_discard_pile_when_the_next_round_starts():
    g = rigged("12", "11", "10", "9")
    stay_all(g, 0, 1, 2, 3)
    assert g.phase == "round_over" and g.numbers[0] == [c("12")]  # the table stays for everybody to look at
    g.next_round()
    assert g.round == 2 and g.dealer == 0 and g.turn == 1  # the player left of the new dealer starts
    assert {c("12"), c("11"), c("10"), c("9")} <= set(g.discard)
    g.check()


def test_the_discard_pile_is_shuffled_back_only_when_the_draw_pile_runs_out():
    g = Game(3, seed=2)
    g.discard = g.deck[:60]
    g.deck = g.deck[60:]
    rng = random.Random(3)
    events = []
    for _ in range(600):
        if g.phase == "round_over":
            events += g.next_round()
        elif g.phase == "over":
            break
        else:
            seat = g.actors()[0]
            events += g.step(seat, rng.choice(g.legal_actions(seat)))
        g.check()
    assert any(e["kind"] == "reshuffle" for e in events)


# ------------------------------------------------------------------ legality and hidden information
def test_only_the_player_to_act_can_act_and_illegal_moves_change_nothing():
    g = rigged("1", "2", "3", "4")
    before = json.dumps(g.snapshot(0), sort_keys=True)
    for seat, action in [
        (1, HIT),
        (0, {"type": "assign", "target": 1}),
        (0, {"type": "hit", "extra": 1}),
        (0, {"type": "fly"}),
        (0, None),
        (0, "hit"),
    ]:
        with pytest.raises(IllegalMove):
            g.step(seat, action)  # type: ignore[arg-type]
    assert json.dumps(g.snapshot(0), sort_keys=True) == before
    assert g.moves == 0


def test_assign_targets_are_checked_and_booleans_are_not_seats():
    g = rigged("Freeze", "2", "3", "4")
    for bad in (7, -1, True, 1.0, "1", None):
        with pytest.raises(IllegalMove):
            g.step(0, {"type": "assign", "target": bad})
    assert g.phase == "assign"
    with pytest.raises(IllegalMove):
        g.step(0, HIT)
    g.step(0, assign(1))


def test_nobody_acts_when_the_round_is_over():
    g = rigged("12", "11", "10", "9")
    stay_all(g, 0, 1, 2, 3)
    assert g.actors() == [] and g.legal_actions(0) == []
    with pytest.raises(IllegalMove):
        g.step(0, HIT)


def test_the_snapshot_and_the_view_never_show_the_order_of_the_draw_pile():
    g = Game(4, seed=9)
    snap = g.snapshot(0)
    assert isinstance(snap["deck"], int) and sum(snap["remaining"]) == snap["deck"] == len(g.deck)
    assert str(g.deck) not in json.dumps(snap) and "deck_order" not in snap
    view = g.view(0)
    assert view.unseen == g.deck_types() and not hasattr(view, "deck")
    view.numbers[0].append(99)
    view.status[0] = "bust"
    assert 99 not in g.numbers[0] and g.status[0] == ACTIVE  # a copy


def test_the_snapshot_says_what_the_viewer_may_do():
    g = rigged("1", "2", "3", "4")
    assert g.snapshot(0)["me"] == {"my_turn": True, "legal": [HIT, STAYING]}
    assert g.snapshot(1)["me"] == {"my_turn": False, "legal": []}
    assert "me" not in g.snapshot(None)


# ------------------------------------------------------------------ whole random games
@pytest.mark.parametrize("n", [3, 4, 5, 6, 8, 12, 18])
def test_random_games_keep_every_invariant_and_end_with_a_winner(n):
    for seed in range(5):
        rng = random.Random(seed * 100 + n)
        g = Game(n, seed)
        g.check()
        steps = 0
        while g.phase != "over":
            if g.phase == "round_over":
                g.next_round()
            else:
                seat = g.actors()[0]
                acts = g.legal_actions(seat)
                weights = [3 if a["type"] == "hit" else 1 for a in acts] if acts[0]["type"] != "assign" else None
                g.step(seat, rng.choices(acts, weights)[0])
            g.check()
            steps += 1
            assert steps < 100_000
        assert g.result and max(g.totals) >= cd.WIN_SCORE
        assert len(g.result["winners"]) == 1 and g.totals[g.result["winners"][0]] == max(g.totals)
        json.dumps(g.snapshot(None))
