"""The 96 task cards: the box contents, and how each kind of task is judged."""

from __future__ import annotations

import re
from pathlib import Path

import pytest
from crew_helpers import by_winners, position

from crew.game.cards import BLUE, GREEN, PINK, SUB, YELLOW, card
from crew.game.tasks import BY_ID, DONE, FAIL, TASKS, WAIT, clash

LIST = Path(__file__).with_name("task_list.txt")


def test_the_box_has_ninety_six_task_cards_with_the_printed_difficulties():
    """task_list.txt: the owner's transcription of the cards in the order of their ids: (3/4/5 crew), the sentence."""
    rows = [re.match(r"\((\d+)/(\d+)/(\d+)\)\s+(.*)", line) for line in LIST.read_text().splitlines() if line.strip()]
    assert len(rows) == 96 and len(TASKS) == 96
    for i, m in enumerate(rows, start=1):
        assert m is not None, i
        task = BY_ID[i]
        assert task.diff == (int(m.group(1)), int(m.group(2)), int(m.group(3))), task.text
        mine, theirs = _words(task.text), _words(m.group(4))
        assert len(mine & theirs) >= 0.6 * len(mine), (i, task.text, m.group(4))


def _words(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower().replace("colour", "color"))) - {"i", "a", "the"}


def status(task_id: int, owner: int, x):
    return BY_ID[task_id].status(owner, x)


def lone(n=4):
    return position(n, [], final=False)


# ---------------------------------------------------------------------- winning particular cards
def test_win_a_particular_card():
    pink3 = card(PINK, 3)
    x = position(4, [(0, [card(PINK, 5), pink3, card(PINK, 1), card(PINK, 2)])], final=False)
    assert x.tricks[0].winner == 0
    assert status(16, 0, x) == DONE  # "Win the pink 3": owner won it
    assert status(16, 1, x) == FAIL  # somebody else has it
    assert status(16, 0, lone()) == WAIT


def test_a_set_of_cards_fails_as_soon_as_one_goes_to_somebody_else():
    cards = [card(BLUE, 1), card(BLUE, 2), card(BLUE, 3)]
    x = position(4, [(0, [card(BLUE, 9), cards[0], card(BLUE, 4), card(BLUE, 5)])], final=False)
    assert status(27, 0, x) == WAIT  # 1 won, 2 and 3 to come
    y = position(4, [(0, [card(BLUE, 1), card(BLUE, 2), card(BLUE, 9), card(BLUE, 5)])], final=False)
    assert status(27, 0, y) == FAIL  # the blue 9 took the 1 and 2 away from the owner


def test_win_all_four_threes_counts_colours_only():
    threes = [card(s, 3) for s in (BLUE, GREEN, PINK, YELLOW)]
    # the blue 3 is led and the others, void in blue, play their threes: the blue 3 wins them all with a 9 behind it
    x = position(4, [(0, [card(BLUE, 3), card(GREEN, 3), card(PINK, 3), card(BLUE, 9)])], final=False)
    assert x.tricks[0].winner == 3
    assert status(20, 3, x) == WAIT and status(20, 0, x) == FAIL  # seat 3 holds 3 of them; the yellow 3 is still out
    y = position(4, [(0, [card(BLUE, 9), card(GREEN, 3), card(PINK, 3), threes[3]])], final=False)
    assert status(20, 0, y) == WAIT  # three 3s won, the blue 3 is still to come
    z = position(
        4,
        [
            (0, [card(BLUE, 9), card(GREEN, 3), card(PINK, 3), threes[3]]),
            (0, [card(BLUE, 3), card(BLUE, 4), card(BLUE, 1), card(BLUE, 2)]),
        ],
        final=False,
    )
    assert status(20, 0, z) == FAIL  # the blue 3 went to the 4


def test_exactly_two_nines_and_at_least_three_fives():
    nines = [card(s, 9) for s in (BLUE, GREEN)]
    x = position(
        4,
        [
            (0, [nines[0], card(BLUE, 1), card(BLUE, 2), card(BLUE, 3)]),
            (0, [nines[1], card(GREEN, 1), card(GREEN, 2), card(GREEN, 3)]),
        ],
        final=False,
    )
    assert status(26, 0, x) == WAIT  # two nines in hand, but the other two may still come
    fives = [card(s, 5) for s in (BLUE, GREEN, PINK)]
    y = position(
        4,
        [
            (0, [fives[0], card(BLUE, 1), card(BLUE, 2), card(BLUE, 3)]),
            (0, [fives[1], card(GREEN, 1), card(GREEN, 2), card(GREEN, 3)]),
            (0, [fives[2], card(PINK, 1), card(PINK, 2), card(PINK, 3)]),
        ],
        final=False,
    )
    assert status(21, 0, y) == DONE


def test_no_pink_cards_fails_when_a_pink_card_is_won_and_is_done_at_the_end():
    x = position(4, [(0, [card(PINK, 9), card(PINK, 1), card(PINK, 2), card(PINK, 3)])], final=False)
    assert status(43, 0, x) == FAIL
    assert status(43, 1, x) == WAIT  # pink cards are still around
    z = position(4, [(0, [card(BLUE, 9), card(BLUE, 1), card(BLUE, 2), card(BLUE, 3)])] * 1, final=True)
    assert status(43, 1, z) == DONE


# ---------------------------------------------------------------------- tricks
def test_first_tricks_and_last_trick():
    x = position(4, [(0, [card(BLUE, 9), card(BLUE, 1), card(BLUE, 2), card(BLUE, 3)])], final=False)
    assert status(79, 0, x) == DONE  # the first trick
    assert status(78, 0, x) == WAIT  # the first two
    assert status(79, 1, x) == FAIL
    assert status(73, 0, x) == FAIL  # none of the first five
    assert status(73, 1, x) == WAIT
    assert status(82, 0, x) == WAIT  # only the first trick: still possible
    assert status(74, 0, x) == FAIL  # no tricks at all


def test_the_last_trick_and_the_first_and_last():
    x = by_winners(4, [0] * 10)
    assert x.final and x.won_idx[0] == list(range(10))
    assert status(76, 0, x) == DONE and status(80, 0, x) == DONE and status(76, 1, x) == FAIL
    assert status(82, 0, x) == FAIL and status(83, 0, x) == FAIL  # only the first / exactly one: no
    y = by_winners(4, [1] + [0] * 8 + [1])
    assert status(80, 1, y) == DONE and status(80, 0, y) == FAIL
    assert status(82, 1, y) == FAIL  # won the last trick too
    z = by_winners(4, [2] + [0] * 9)
    assert status(82, 2, z) == DONE and status(81, 0, z) == FAIL


def test_only_the_last_trick():
    x = by_winners(4, [0] * 9 + [1])
    assert status(81, 1, x) == DONE and status(81, 0, x) == FAIL
    assert status(81, 1, by_winners(4, [0] * 5, final=False)) == WAIT
    assert status(81, 1, by_winners(4, [1, 0, 0], final=False)) == FAIL  # won one before the last


def test_exactly_k_tricks_and_runs():
    x = by_winners(4, [0, 0, 1, 1], final=False)  # seat 1 won tricks 2 and 3 of 10
    assert x.won_idx[1] == [2, 3]
    assert status(85, 1, x) == DONE  # two in a row
    assert status(86, 1, x) == WAIT  # three in a row is still possible
    assert status(84, 1, x) == WAIT  # exactly two so far, more tricks to come
    assert status(89, 1, x) == WAIT  # exactly two tricks, in a row
    assert status(75, 1, x) == FAIL  # never two in a row: broken
    assert status(75, 2, x) == WAIT
    y = by_winners(4, [0, 1, 0, 1], final=False)
    assert status(75, 1, y) == WAIT and status(89, 1, y) == FAIL  # not in a row


def test_a_run_that_can_no_longer_happen_fails():
    x = by_winners(4, [0, 1] * 4 + [0], final=False)  # nine tricks, nobody won two in a row, one trick left
    assert status(86, 0, x) == FAIL
    assert status(88, 1, x) == FAIL
    assert status(85, 0, x) == WAIT  # two in a row: one trick left, seat 0 won the last one played? no: trick 9 -> yes
    assert status(75, 0, x) == WAIT


def test_exactly_four_tricks_fails_beyond_four():
    cards = [card(BLUE, 9), card(BLUE, 1), card(BLUE, 2), card(BLUE, 3)]
    x = position(4, [(0, cards)] * 5, final=False)
    assert status(87, 0, x) == FAIL


def test_predictions_are_judged_against_the_written_number():
    cards = [card(BLUE, 9), card(BLUE, 1), card(BLUE, 2), card(BLUE, 3)]
    x = position(4, [(0, cards)] * 10)
    assert status(90, 0, x) == WAIT  # nothing written
    x.pred[90] = 10
    assert status(90, 0, x) == DONE
    x.pred[90] = 9
    assert status(90, 0, x) == FAIL


# ---------------------------------------------------------------------- comparing tricks
def test_comparisons_are_judged_at_the_end():
    assert status(1, 0, by_winners(4, [0, 0], final=False)) == WAIT
    x = by_winners(4, [0, 0, 0, 1, 1, 2, 3, 3, 3, 3])  # 3, 2, 1, 4 tricks: seat 3 has the most
    assert status(1, 3, x) == DONE and status(1, 0, x) == FAIL
    assert status(3, 2, x) == DONE  # fewer than everyone else: 1 trick
    assert status(3, 1, x) == FAIL
    assert status(2, 3, x) == FAIL  # more than all the others together: 4 vs 6


@pytest.mark.parametrize(
    ("task", "owner_tricks", "captain_tricks", "expected"),
    [(4, 4, 2, DONE), (4, 2, 2, FAIL), (5, 1, 2, DONE), (5, 2, 2, FAIL), (6, 3, 3, DONE), (6, 3, 2, FAIL)],
)
def test_tasks_that_compare_with_the_captain(task, owner_tricks, captain_tricks, expected):
    # seat 0 holds the task, seat 1 is the captain; seats 2 and 3 take the rest
    rest = 10 - owner_tricks - captain_tricks
    winners = [0] * owner_tricks + [1] * captain_tricks + [2] * rest
    x = by_winners(4, winners, captain=1)
    assert status(task, 0, x) == expected


def test_more_than_everyone_together_needs_a_majority():
    x = by_winners(4, [0] * 6 + [1] * 4)
    assert status(2, 0, x) == DONE
    y = by_winners(4, [0] * 5 + [1] * 5)
    assert status(2, 0, y) == FAIL


# ---------------------------------------------------------------------- tricks with a property
def test_win_a_trick_with_a_card_of_that_value():
    x = position(4, [(0, [card(BLUE, 6), card(BLUE, 1), card(BLUE, 2), card(BLUE, 3)])], final=False)
    assert status(9, 0, x) == DONE  # with a 6
    assert status(10, 0, x) == WAIT  # with a 5: five-valued cards remain
    z = position(4, [(0, [card(BLUE, 6), card(BLUE, 1), card(BLUE, 2), card(BLUE, 3)])], final=False)
    for s in (BLUE, GREEN, PINK, YELLOW):
        z.unplayed.discard(card(s, 5))
    assert status(10, 0, z) == FAIL  # every 5 is gone


def test_a_five_with_a_seven_and_an_eight_with_a_four():
    x = position(4, [(0, [card(BLUE, 7), card(BLUE, 1), card(GREEN, 5), card(BLUE, 2)])], final=False)
    assert status(12, 0, x) == DONE  # a 7 wins a trick containing a 5
    y = position(4, [(0, [card(BLUE, 4), card(BLUE, 1), card(GREEN, 8), card(BLUE, 2)])], final=False)
    assert status(13, 0, y) == DONE  # the 4 wins: the 8 is of another colour
    z = position(4, [(0, [card(BLUE, 4), card(BLUE, 1), card(BLUE, 8), card(BLUE, 2)])], final=False)
    assert status(13, 2, z) == WAIT and status(13, 0, z) == WAIT  # the 8 beat the 4


def test_any_six_with_another_six_needs_two_sixes():
    x = position(4, [(0, [card(BLUE, 6), card(GREEN, 6), card(BLUE, 2), card(BLUE, 3)])], final=False)
    assert status(14, 0, x) == DONE
    y = position(4, [(0, [card(BLUE, 6), card(GREEN, 5), card(BLUE, 2), card(BLUE, 3)])], final=False)
    assert status(14, 0, y) == WAIT


def test_tricks_by_total_value_never_count_submarines():
    low = position(4, [(0, [card(BLUE, 2), card(BLUE, 1), card(BLUE, 3), card(BLUE, 1)])], final=False)  # total 7
    assert status(49, 2, low) == DONE  # lower than 12
    sub = position(4, [(0, [card(BLUE, 2), card(SUB, 1), card(BLUE, 3), card(BLUE, 1)])], final=False)
    assert status(49, 1, sub) == WAIT  # a submarine in the trick: it does not count
    big = position(4, [(0, [card(BLUE, 9), card(BLUE, 8), card(BLUE, 7), card(BLUE, 6)])], final=False)  # 30
    assert status(48, 0, big) == DONE  # above 28 (four crew)
    exact = position(4, [(0, [card(BLUE, 9), card(BLUE, 8), card(BLUE, 3), card(BLUE, 2)])], final=False)  # 22
    assert status(50, 0, exact) == DONE


def test_all_cards_lower_than_seven_and_greater_than_five():
    x = position(4, [(0, [card(BLUE, 6), card(BLUE, 1), card(BLUE, 2), card(BLUE, 3)])], final=False)
    assert status(7, 0, x) == DONE
    y = position(4, [(0, [card(BLUE, 9), card(BLUE, 6), card(BLUE, 7), card(BLUE, 8)])], final=False)
    assert status(8, 0, y) == DONE
    assert status(7, 0, y) == WAIT


def test_a_trick_of_only_even_or_only_odd_numbers():
    ev = position(4, [(0, [card(BLUE, 8), card(BLUE, 2), card(BLUE, 4), card(BLUE, 6)])], final=False)
    assert status(46, 0, ev) == DONE
    od = position(4, [(0, [card(BLUE, 9), card(BLUE, 1), card(BLUE, 3), card(BLUE, 5)])], final=False)
    assert status(47, 0, od) == DONE
    assert status(46, 0, od) == WAIT


def test_the_green_two_in_the_last_trick():
    filler = [card(YELLOW, 9), card(YELLOW, 1), card(YELLOW, 2), card(YELLOW, 3)]
    last = [card(GREEN, 9), card(GREEN, 2), card(GREEN, 3), card(GREEN, 4)]
    x = position(4, [(0, filler)] * 9 + [(0, last)])
    assert status(36, 0, x) == DONE  # won the last trick, and the green 2 was in it
    assert status(36, 1, x) == FAIL
    early = [card(GREEN, 2), card(GREEN, 1), card(GREEN, 3), card(GREEN, 4)]  # seat 3 wins this one
    y = position(4, [(0, early)] + [(3, filler)] * 9)
    assert status(36, 3, y) == FAIL  # the green 2 was not in the last trick


def test_the_pink_seven_with_a_submarine():
    x = position(4, [(0, [card(PINK, 7), card(SUB, 1), card(PINK, 2), card(PINK, 3)])], final=False)
    assert status(58, 1, x) == DONE
    y = position(4, [(0, [card(PINK, 7), card(PINK, 9), card(PINK, 2), card(PINK, 3)])], final=False)
    assert status(58, 1, y) == FAIL  # the pink 7 was played without a submarine: gone for good
    assert status(58, 1, lone()) == WAIT


def test_the_same_number_of_two_colours_in_one_trick():
    x = position(4, [(0, [card(GREEN, 9), card(YELLOW, 1), card(GREEN, 2), card(YELLOW, 3)])], final=False)
    assert status(93, 0, x) == DONE  # two green, two yellow
    y = position(4, [(0, [card(GREEN, 9), card(YELLOW, 1), card(GREEN, 2), card(GREEN, 3)])], final=False)
    assert status(93, 0, y) == WAIT


# ---------------------------------------------------------------------- opening, colour counts
def test_not_opening_with_given_colours_fails_at_once():
    x = position(4, [(0, [card(PINK, 9), card(PINK, 1), card(PINK, 2), card(PINK, 3)])], final=False)
    assert status(61, 0, x) == FAIL  # opened with pink
    assert status(61, 1, x) == WAIT and status(60, 0, x) == FAIL
    y = position(4, [(0, [card(BLUE, 9), card(BLUE, 1), card(BLUE, 2), card(BLUE, 3)])], final=False)
    assert status(61, 0, y) == WAIT
    assert status(61, 0, position(4, [(0, [card(BLUE, 9)] * 4)] * 10)) == DONE


def test_more_yellow_than_blue_and_as_many_pink_as_yellow():
    tricks = [(0, [card(YELLOW, 9), card(YELLOW, 1), card(YELLOW, 2), card(PINK, 3)])]
    x = position(4, tricks, final=True)
    assert status(95, 0, x) == DONE  # 3 yellow cards > 0 blue
    assert status(92, 0, x) == FAIL  # 3 yellow vs 0 pink
    assert status(96, 0, x) == DONE


def test_at_least_one_card_of_each_colour_and_all_cards_of_a_colour():
    t1 = [card(BLUE, 9), card(GREEN, 1), card(PINK, 2), card(YELLOW, 3)]
    x = position(4, [(0, t1)], final=True)
    assert x.tricks[0].winner == 0
    assert status(44, 0, x) == DONE  # one trick holds a card of each colour: the winner has them all
    assert status(44, 1, x) == FAIL
    nine_blue = [card(BLUE, v) for v in range(1, 10)]
    all_blue = position(4, [(0, [nine_blue[8], card(GREEN, 1), card(GREEN, 2), card(GREEN, 3)])], final=False)
    for c in nine_blue[:8]:
        all_blue.won_cards[0].add(c)
        all_blue.unplayed.discard(c)
    assert status(45, 0, all_blue) == DONE  # all nine blue cards


# ---------------------------------------------------------------------- submarines
def test_submarine_counts():
    x = position(4, [(0, [card(SUB, 3), card(BLUE, 1), card(BLUE, 2), card(BLUE, 3)])], final=False)
    assert status(54, 0, x) == DONE  # the 3 submarine
    assert status(57, 0, x) == FAIL  # no submarines
    assert status(51, 0, x) == WAIT  # exactly one: three more exist
    y = position(4, [(0, [card(SUB, 1), card(BLUE, 1), card(BLUE, 2), card(BLUE, 3)])], final=False)
    assert status(52, 0, y) == WAIT  # the 1 submarine and no other
    z = position(4, [(0, [card(SUB, 2), card(SUB, 1), card(BLUE, 2), card(BLUE, 3)])], final=False)
    assert status(52, 1, z) == FAIL or status(52, 0, z) == FAIL  # the 2 beat the 1: it went to the other seat
    assert status(53, 0, z) == FAIL  # won the 1 as well


def test_submarine_tasks_have_their_redeal_rules():
    assert BY_ID[51].redeal and BY_ID[56].redeal and BY_ID[52].redeal and BY_ID[53].redeal and BY_ID[55].redeal
    assert not BY_ID[54].redeal and not BY_ID[57].redeal


# ---------------------------------------------------------------------- clashes
def test_tasks_that_need_the_same_trick_or_card_clash():
    assert clash(BY_ID[79], BY_ID[78], 10)  # the first trick / the first two tricks
    assert clash(BY_ID[79], BY_ID[82], 10)  # the first trick / only the first trick
    assert clash(BY_ID[16], BY_ID[20], 10)  # the pink 3 / all four 3s
    assert clash(BY_ID[76], BY_ID[81], 10)  # the last trick / only the last trick
    assert not clash(BY_ID[79], BY_ID[76], 10)
    assert not clash(BY_ID[16], BY_ID[17], 10)


def test_the_captain_cannot_take_the_comparison_tasks():
    assert [t.id for t in TASKS if t.no_captain] == [4, 5, 6]


def test_every_task_card_has_a_text_a_picture_and_a_difficulty_for_each_crew_size():
    for t in TASKS:
        assert t.text and t.lines and all(d >= 1 for d in t.diff)
        assert t.public()["lines"][0][0] == "t" or t.lines[0][0] in ("t", "c", "v", "s", "sub", "n")
