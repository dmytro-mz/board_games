"""The 40 cards, who wins a trick and what may be played (the examples are those of the rule book)."""

from __future__ import annotations

from crew.game.cards import BLUE, GREEN, PINK, SUB, SUBS, YELLOW, card, cards_of, legal, name, trick_winner
from crew.game.engine import comm_position


def test_the_deck_has_four_colours_and_four_submarines():
    assert len({card(s, v) for s in (BLUE, GREEN, PINK, YELLOW) for v in range(1, 10)} | set(SUBS)) == 40
    assert [name(c) for c in cards_of(SUB)] == [f"submarine {v}" for v in (1, 2, 3, 4)]
    assert name(card(PINK, 9)) == "pink 9"


def test_the_highest_card_of_the_led_colour_wins():
    # yellow 2 led, yellow 8 and yellow 6 follow: 8 wins
    plays = [(0, card(YELLOW, 2)), (1, card(YELLOW, 8)), (2, card(YELLOW, 6))]
    assert trick_winner(plays) == 1


def test_a_higher_card_of_another_colour_does_not_win():
    plays = [(0, card(GREEN, 5)), (1, card(GREEN, 3)), (2, card(PINK, 9))]
    assert trick_winner(plays) == 0


def test_a_submarine_beats_any_colour_and_the_highest_submarine_wins():
    plays = [(0, card(BLUE, 7)), (1, card(SUB, 1)), (2, card(BLUE, 3))]
    assert trick_winner(plays) == 1
    plays = [(0, card(SUB, 3)), (1, card(SUB, 2)), (2, card(SUB, 4))]
    assert trick_winner(plays) == 2
    plays = [(0, card(BLUE, 9)), (1, card(SUB, 2)), (2, card(SUB, 3))]
    assert trick_winner(plays) == 2


def test_a_led_submarine_is_a_colour_that_must_be_followed():
    hand = [card(SUB, 1), card(BLUE, 4)]
    assert legal(hand, SUB) == [card(SUB, 1)]
    assert legal([card(BLUE, 4), card(PINK, 2)], SUB) == [card(BLUE, 4), card(PINK, 2)]  # none: anything goes


def test_following_suit_is_compulsory_if_possible():
    hand = [card(BLUE, 4), card(PINK, 2), card(SUB, 2)]
    assert legal(hand, PINK) == [card(PINK, 2)]
    assert legal(hand, GREEN) == sorted(hand)
    assert legal(hand, None) == sorted(hand)


def test_a_sonar_card_is_the_highest_lowest_or_only_card_of_its_colour():
    hand = [card(YELLOW, 2), card(YELLOW, 6), card(YELLOW, 8), card(PINK, 9), card(GREEN, 2), card(SUB, 1)]
    assert comm_position(hand, card(YELLOW, 8)) == "high"
    assert comm_position(hand, card(YELLOW, 2)) == "low"
    assert comm_position(hand, card(YELLOW, 6)) is None  # in the middle
    assert comm_position(hand, card(PINK, 9)) == "only"
    assert comm_position(hand, card(GREEN, 2)) == "only"
    assert comm_position(hand, card(SUB, 1)) is None  # submarines can never be shown
    assert comm_position(hand, card(BLUE, 1)) is None  # not in the hand
