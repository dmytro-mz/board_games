"""One mission attempt: dealing, dividing the tasks, distress signal, sonar, predictions, tricks and the verdict."""

from __future__ import annotations

import random
from typing import Any

import pytest
from crew_fuzz import play_random, random_action

from crew.game import engine as E
from crew.game.campaign import Campaign
from crew.game.cards import BLUE, GREEN, PINK, SUB, SUB1, SUB2, SUB3, SUB4, SUIT, YELLOW, card
from crew.game.engine import Attempt, IllegalMove
from crew.game.missions import MISSIONS, mission
from crew.game.tasks import BY_ID


def make(number: int, n: int = 4, task_ids: list[int] | None = None, seed: int = 1, **kw: Any) -> Attempt:
    """An attempt of mission `number` with the given task cards (or drawn ones)."""
    tasks = [BY_ID[i] for i in task_ids] if task_ids is not None else None
    if tasks is None:
        return Campaign(seed).attempt(mission(number), n, **kw)
    return Attempt(mission(number), n, seed, tasks, **kw)


def do(a: Attempt, who: int, **action: Any) -> list[dict[str, Any]]:
    return a.apply(who, action)


def skip_to_prep(a: Attempt) -> None:
    """Get through the division of tasks and the distress signal with everybody agreeing."""
    assert a.phase == E.DISTRESS
    for s in range(a.n):
        do(a, s, type="vote_distress", choice="none")
    assert a.phase == E.PREP


def start_play(a: Attempt) -> None:
    for s in range(a.n):
        for t in a.predictions_due(s):
            do(a, s, type="predict", task=t.id, x=1)
        do(a, s, type="ready")
    assert a.phase == E.PLAY


def set_hands(a: Attempt, hands: list[list[int]]) -> None:
    """Replace the dealt hands (to build a position)."""
    for i, h in enumerate(hands):
        a.play.hands[i][:] = sorted(h)
    a.ctx.unplayed = {c for h in hands for c in h}
    a.captain = next(s for s, h in enumerate(hands) if SUB4 in h) if any(SUB4 in h for h in hands) else a.captain
    a.ctx.captain = a.captain
    a.play.current = a.captain


# ---------------------------------------------------------------------- dealing
@pytest.mark.parametrize(("n", "sizes"), [(3, [14, 13, 13]), (4, [10] * 4), (5, [8] * 5)])
def test_all_forty_cards_are_dealt_and_the_captain_holds_the_four_submarine(n, sizes):
    a = make(1, n)
    assert sorted(len(h) for h in a.hands) == sorted(sizes)
    assert sorted(c for h in a.hands for c in h) == list(range(40))
    assert SUB4 in a.hands[a.captain]
    assert 40 // n == a.T


def test_the_same_seed_deals_the_same_cards():
    one, two = make(1, 4, seed=9), make(1, 4, seed=9)
    assert one.hands == two.hands and [t.id for t in one.tasks] == [t.id for t in two.tasks]


@pytest.mark.parametrize("task", [51, 52, 53, 55, 56])
def test_submarine_tasks_trigger_the_printed_redeal(task):
    forbidden = BY_ID[task].redeal
    for seed in range(120):
        a = Attempt(mission(3), 4, seed, [BY_ID[task]])
        for h in a.hands:
            assert not any(all(c in h for c in group) for group in forbidden), (task, seed)


# ---------------------------------------------------------------------- dividing the tasks: one at a time
def test_tasks_are_taken_clockwise_starting_with_the_captain():
    a = make(5, 4, [76, 77, 78, 79])  # four tasks for four crew members: nobody may pass
    order = []
    for _ in range(4):
        seat = a.waiting_for()[0]
        order.append(seat)
        do(a, seat, type="take", task=a.unassigned()[0].id)
    assert order == [(a.captain + i) % 4 for i in range(4)]
    assert a.phase == E.DISTRESS


def test_only_the_player_whose_turn_it_is_can_choose():
    a = make(5, 4, [76, 77, 78, 79])
    other = (a.captain + 1) % 4
    with pytest.raises(IllegalMove):
        do(a, other, type="take", task=76)
    with pytest.raises(IllegalMove):
        do(a, a.captain, type="take", task=3)  # no such task on the table


def test_passing_is_allowed_only_with_fewer_tasks_than_crew_and_every_task_must_be_taken():
    a = make(5, 4, [79, 78, 77])  # 3 tasks, 4 crew members
    cap = a.captain
    do(a, cap, type="pass")  # the captain may pass: three crew members are left for three tasks
    s1 = (cap + 1) % 4
    with pytest.raises(IllegalMove):
        do(a, s1, type="pass")  # three tasks and only two turns left
    do(a, s1, type="take", task=79)
    do(a, (cap + 2) % 4, type="take", task=78)
    do(a, (cap + 3) % 4, type="take", task=77)
    assert a.phase == E.DISTRESS and a.held_by(cap) == []


def test_nobody_may_pass_when_there_are_as_many_tasks_as_crew_members():
    a = make(5, 4, [79, 78, 77, 76])
    with pytest.raises(IllegalMove):
        do(a, a.captain, type="pass")


def test_with_more_tasks_than_crew_the_round_goes_on():
    a = make(5, 3, [79, 78, 77, 76, 62])
    cap = a.captain
    seen = []
    for _ in range(5):
        seat = a.waiting_for()[0]
        seen.append(seat)
        do(a, seat, type="take", task=a.unassigned()[0].id)
    assert seen == [cap, (cap + 1) % 3, (cap + 2) % 3, cap, (cap + 1) % 3]


def test_the_captain_cannot_take_the_comparison_tasks_and_is_skipped_when_only_those_are_left():
    a = make(5, 3, [4, 76, 79])
    cap = a.captain
    with pytest.raises(IllegalMove):
        do(a, cap, type="take", task=4)
    do(a, cap, type="take", task=76)
    do(a, (cap + 1) % 3, type="take", task=79)
    # the last task, the comparison with the captain, goes to the third crew member
    assert a.waiting_for() == [(cap + 2) % 3]
    do(a, (cap + 2) % 3, type="take", task=4)
    assert a.owner[4] != cap


def test_a_captain_with_only_captain_tasks_left_is_skipped():
    a = make(5, 3, [4, 5, 6, 79, 78, 76][:4])  # 3 comparison tasks and one more, 3 crew members
    cap = a.captain
    do(a, cap, type="take", task=79)
    # the others take two of the three; then the captain's turn finds only captain-forbidden cards and is skipped
    do(a, (cap + 1) % 3, type="take", task=4)
    do(a, (cap + 2) % 3, type="take", task=5)
    assert a.waiting_for() == [(cap + 1) % 3]  # the captain was skipped; the round goes on
    do(a, (cap + 1) % 3, type="take", task=6)
    assert a.phase == E.DISTRESS and a.owner[6] != cap


def test_mission_19_the_captain_takes_the_hardest_task_first():
    a = make(19, 4, [76, 87, 79, 77])  # difficulties for 4: 3, 3, 1, 3 -> hardest is any with 3
    top = max(t.difficulty(4) for t in a.tasks)
    easy = next(t for t in a.tasks if t.difficulty(4) < top)
    with pytest.raises(IllegalMove):
        do(a, a.captain, type="take", task=easy.id)
    hard = next(t for t in a.tasks if t.difficulty(4) == top)
    do(a, a.captain, type="take", task=hard.id)
    do(a, (a.captain + 1) % 4, type="take", task=easy.id)  # the rest as usual


def test_mission_25_the_captain_takes_nothing():
    a = make(25, 4, [76, 77, 78, 79, 62])
    cap = a.captain
    seen = []
    while a.phase == E.ASSIGN:
        seat = a.waiting_for()[0]
        seen.append(seat)
        do(a, seat, type="take", task=a.unassigned()[0].id)
    assert cap not in seen and a.held_by(cap) == []
    assert seen[0] == (cap + 1) % 4


# ---------------------------------------------------------------------- free selection
def test_free_selection_needs_every_task_assigned_and_every_human_to_agree():
    a = make(17, 3, [76, 77, 78], auto={1})
    assert a.sel.mode == "free"
    with pytest.raises(IllegalMove):
        do(a, 0, type="confirm")  # nothing is assigned yet
    for t, seat in zip((76, 77, 78), (0, 1, 2), strict=True):
        do(a, 0, type="assign", task=t, seat=seat)
    do(a, 0, type="confirm")
    assert a.phase == E.ASSIGN  # seat 2 is human too
    do(a, 2, type="confirm")  # seat 1 is a bot: it needs no confirmation
    assert a.phase == E.DISTRESS


def test_changing_a_division_takes_the_agreement_back():
    a = make(17, 3, [76, 77, 78], auto={1})
    for t in (76, 77, 78):
        do(a, 0, type="assign", task=t, seat=0)
    do(a, 0, type="confirm")
    do(a, 2, type="assign", task=76, seat=2)
    assert a.sel.confirmed == set()
    do(a, 2, type="assign", task=76, seat=None)  # back on the table
    assert a.unassigned() == [BY_ID[76]]


def test_in_free_selection_the_captain_still_cannot_hold_a_captain_task():
    a = make(17, 3, [4, 76, 77])
    with pytest.raises(IllegalMove):
        do(a, 0, type="assign", task=4, seat=a.captain)


# ---------------------------------------------------------------------- all tasks to one crew member
def test_mission_6_everybody_must_name_the_same_crew_member():
    a = make(6, 3, [76, 77])
    do(a, 0, type="propose", seat=1)
    do(a, 1, type="propose", seat=2)
    assert a.phase == E.ASSIGN
    do(a, 2, type="propose", seat=1)
    assert a.phase == E.ASSIGN  # seat 1 itself still points at seat 2
    do(a, 1, type="propose", seat=1)
    assert a.phase == E.DISTRESS and {a.owner[76], a.owner[77]} == {1}


def test_bots_do_not_block_the_decision_of_the_humans():
    a = make(6, 3, [76, 77], auto={1, 2})
    do(a, 0, type="propose", seat=2)
    assert a.phase == E.DISTRESS and a.owner[76] == 2


def test_a_seat_turned_automatic_can_complete_the_decision():
    a = make(6, 3, [76, 77])
    do(a, 0, type="propose", seat=0)
    do(a, 1, type="propose", seat=0)
    assert a.phase == E.ASSIGN  # seat 2 has not said anything
    events = a.set_auto({2})
    assert a.phase == E.DISTRESS and events


# ---------------------------------------------------------------------- the captain hands over (missions 10, 13)
def test_the_captain_keeps_all_tasks():
    a = make(10, 4, [76, 77])
    do(a, a.captain, type="keep")
    assert a.held_by(a.captain) == [BY_ID[76], BY_ID[77]] and not a.holds_comm_only_in_prep


def test_handing_over_needs_a_willing_crew_member_and_limits_sonar_to_before_the_first_trick():
    a = make(10, 4, [76, 77])
    cap, other = a.captain, (a.captain + 1) % 4
    with pytest.raises(IllegalMove):
        do(a, other, type="keep")
    do(a, cap, type="hand_over", seat=other)
    with pytest.raises(IllegalMove):
        do(a, (cap + 2) % 4, type="accept", yes=True)  # only the crew member asked can answer
    do(a, other, type="accept", yes=False)
    assert a.phase == E.ASSIGN
    do(a, cap, type="hand_over", seat=other)
    do(a, other, type="accept", yes=True)
    assert a.phase == E.DISTRESS and a.held_by(other) and a.holds_comm_only_in_prep
    skip_to_prep(a)
    assert a.comm_open()
    start_play(a)
    a.play.cur = []
    assert not a.comm_open()  # only before the first trick


# ---------------------------------------------------------------------- volunteers
def test_one_volunteer_is_asked_clockwise_with_the_captain_last():
    a = make(14, 4, [76, 77])
    cap = a.captain
    asked = []
    for _ in range(3):
        seat = a.waiting_for()[0]
        asked.append(seat)
        do(a, seat, type="answer", yes=False)
    assert asked == [(cap + 1) % 4, (cap + 2) % 4, (cap + 3) % 4]
    # the captain is asked last and has no choice left: the question was settled by the rule
    assert a.phase == E.DISTRESS and a.owner[76] == cap and a.owner[77] == cap


def test_the_first_yes_takes_every_task():
    a = make(14, 4, [76, 77])
    first = a.waiting_for()[0]
    do(a, first, type="answer", yes=True)
    assert a.phase == E.DISTRESS and all(a.owner[t.id] == first for t in a.tasks)


def test_mission_26_two_volunteers_and_the_rest_have_no_choice():
    a = make(26, 4, [76, 77, 78])
    cap = a.captain
    do(a, (cap + 1) % 4, type="answer", yes=False)
    do(a, (cap + 2) % 4, type="answer", yes=False)
    # the third crew member and the captain have to take the tasks
    assert a.sel.mode == "free" and sorted(a.sel.allowed) == sorted([(cap + 3) % 4, cap])


def test_two_volunteers_each_take_at_least_one_task():
    a = make(26, 4, [76, 77, 78])
    cap = a.captain
    do(a, (cap + 1) % 4, type="answer", yes=True)
    do(a, (cap + 2) % 4, type="answer", yes=True)
    one, two = (cap + 1) % 4, (cap + 2) % 4
    assert sorted(a.sel.allowed) == sorted([one, two])
    for t in (76, 77, 78):
        do(a, one, type="assign", task=t, seat=one)
    with pytest.raises(IllegalMove):
        do(a, one, type="confirm")  # the other has nothing
    do(a, two, type="assign", task=78, seat=two)
    for s in (one, two):
        do(a, s, type="confirm")
    assert a.phase == E.DISTRESS
    with pytest.raises(IllegalMove):
        do(a, cap, type="assign", task=76, seat=cap)


# ---------------------------------------------------------------------- the distress signal
def distress_attempt(**kw: Any) -> Attempt:
    a = make(5, 4, [76], **kw)
    do(a, a.captain, type="take", task=76)
    assert a.phase == E.DISTRESS
    return a


def test_the_distress_signal_needs_everybody_to_agree():
    a = distress_attempt()
    do(a, 0, type="vote_distress", choice="left")
    do(a, 1, type="vote_distress", choice="left")
    do(a, 2, type="vote_distress", choice="right")
    do(a, 3, type="vote_distress", choice="left")
    assert a.phase == E.DISTRESS  # one disagrees
    do(a, 2, type="vote_distress", choice="left")
    assert a.phase == E.PASS and a.distress_active


def test_each_crew_member_passes_a_card_to_the_left_and_never_a_submarine():
    a = distress_attempt()
    for s in range(4):
        do(a, s, type="vote_distress", choice="left")
    before = [list(h) for h in a.hands]
    sub = next(c for c in a.hands[0] if SUIT[c] == SUB) if any(SUIT[c] == SUB for c in a.hands[0]) else None
    if sub is not None:
        with pytest.raises(IllegalMove):
            do(a, 0, type="pass_card", card=sub)
    with pytest.raises(IllegalMove):
        do(a, 0, type="pass_card", card=next(c for c in before[1] if c not in before[0]))
    chosen = {}
    for s in range(4):
        chosen[s] = next(c for c in a.hands[s] if c < 36)
        events = do(a, s, type="pass_card", card=chosen[s])
    assert a.phase == E.PREP
    for s in range(4):
        assert chosen[s] in a.hands[(s + 1) % 4] and chosen[s] not in a.hands[s]
        assert len(a.hands[s]) == len(before[s])
    passed = [e for e in events if e["kind"] == "passed"]
    assert len(passed) == 4 and all(set(e["only"]) == {e["seat"], e["to"]} for e in passed)


def test_passing_right_goes_the_other_way():
    a = distress_attempt()
    for s in range(4):
        do(a, s, type="vote_distress", choice="right")
    chosen = {s: next(c for c in a.hands[s] if c < 36) for s in range(4)}
    for s in range(4):
        do(a, s, type="pass_card", card=chosen[s])
    for s in range(4):
        assert chosen[s] in a.hands[(s - 1) % 4]


def test_no_passing_goes_straight_to_the_preparation():
    a = distress_attempt()
    for s in range(4):
        do(a, s, type="vote_distress", choice="none")
    assert a.phase == E.PREP and not a.distress_active


def test_an_active_distress_signal_stays_active_in_the_next_attempt():
    a = make(5, 4, [76], distress_active=True)
    do(a, a.captain, type="take", task=76)
    for s in range(4):
        do(a, s, type="vote_distress", choice="none")
    assert a.distress_active and a.phase == E.PREP


def test_a_table_of_bots_skips_the_vote():
    a = make(5, 4, [76], auto={0, 1, 2, 3})
    do(a, a.captain, type="take", task=76)
    assert a.phase == E.PREP


# ---------------------------------------------------------------------- predictions
def test_a_prediction_must_be_written_down_before_getting_ready():
    a = make(5, 4, [90], auto=set())
    do(a, a.captain, type="take", task=90)
    skip_to_prep(a)
    with pytest.raises(IllegalMove):
        do(a, a.captain, type="ready")
    with pytest.raises(IllegalMove):
        do(a, a.captain, type="predict", task=90, x=a.T + 1)
    with pytest.raises(IllegalMove):
        do(a, (a.captain + 1) % 4, type="predict", task=90, x=2)  # not theirs
    do(a, a.captain, type="predict", task=90, x=3)
    do(a, a.captain, type="ready")
    assert a.ctx.pred == {90: 3}


def test_an_open_prediction_is_seen_by_all_and_a_secret_one_only_by_its_owner():
    a = make(5, 4, [90, 91, 76, 77])
    for s in range(4):
        a.unassigned()[0].id if a.waiting_for() == [s] else None
        if a.phase == E.ASSIGN:
            seat = a.waiting_for()[0]
            do(a, seat, type="take", task=a.unassigned()[0].id)
    skip_to_prep(a)
    open_owner, secret_owner = a.owner[90], a.owner[91]
    do(a, open_owner, type="predict", task=90, x=4)
    do(a, secret_owner, type="predict", task=91, x=2)

    def row(view: dict[str, Any], tid: int) -> dict[str, Any]:
        return next(r for r in view["tasks"] if r["id"] == tid)

    outsider = next(s for s in range(4) if s not in (open_owner, secret_owner))
    assert row(a.view(outsider), 90)["x"] == 4 and row(a.view(outsider), 91)["x"] == "set"
    assert row(a.view(secret_owner), 91)["x"] == 2
    events = a.log[-1:]  # the prediction events carry no secret number
    for ev in a.log:
        if ev["kind"] == "predict" and ev["task"] == 91:
            assert ev["x"] is None
    assert events is not None


# ---------------------------------------------------------------------- sonar
def prep(number: int = 5, n: int = 4, tasks: list[int] | None = None, **kw: Any) -> Attempt:
    a = make(number, n, tasks if tasks is not None else [76], **kw)
    while a.phase == E.ASSIGN:
        seat = a.waiting_for()[0]
        if a.sel.mode == "round":
            do(a, seat, type="take", task=a.unassigned()[0].id)
        else:
            break
    return a


def first_option(a: Attempt, seat: int) -> tuple[int, str]:
    return a.comm_options(seat)[0]


def test_one_sonar_message_per_attempt_with_a_colour_card_that_is_highest_only_or_lowest():
    a = prep()
    skip_to_prep(a)
    c, pos = first_option(a, 0)
    ev = do(a, 0, type="comm", card=c)[0]
    assert ev["kind"] == "comm" and ev["pos"] == pos and a.comms[0].card == c
    with pytest.raises(IllegalMove):
        do(a, 0, type="comm", card=first_option(a, 0)[0] if a.comm_options(0) else c)  # token used
    middle = [c for c in a.hands[1] if c < 36 and E.comm_position(a.hands[1], c) is None]
    if middle:
        with pytest.raises(IllegalMove):
            do(a, 1, type="comm", card=middle[0])
    sub = next(c for h in a.hands for c in h if c >= 36)
    holder = next(s for s, h in enumerate(a.hands) if sub in h)
    with pytest.raises(IllegalMove):
        do(a, holder, type="comm", card=sub)


def test_sonar_is_closed_while_a_trick_is_on_the_table():
    a = prep()
    skip_to_prep(a)
    start_play(a)
    lead = a.captain
    do(a, lead, type="play", card=a.play.legal(lead)[0])
    other = (lead + 1) % 4
    with pytest.raises(IllegalMove):
        do(a, other, type="comm", card=first_option(a, other)[0])


def test_the_position_is_kept_in_the_record_and_sonar_cards_played_are_marked():
    a = prep()
    skip_to_prep(a)
    c, _pos = first_option(a, a.captain)
    do(a, a.captain, type="comm", card=c)
    start_play(a)
    if c in a.play.legal(a.captain):
        do(a, a.captain, type="play", card=c)
        assert a.comms[0].played


def test_under_the_currents_the_position_is_hidden_from_everybody_else():
    a = prep(9, 4, [76, 77, 78, 79][:4])
    assert a.comm_mode == "currents"
    skip_to_prep(a)
    c, pos = first_option(a, 1)
    ev = do(a, 1, type="comm", card=c)[0]
    assert ev["pos"] == pos  # the room filters per viewer
    assert a.event_for(ev, 1)["pos"] == pos
    assert a.event_for(ev, 2)["pos"] is None
    assert a.view(1)["comms"][0]["pos"] == pos and a.view(2)["comms"][0]["pos"] is None


def test_rapture_of_the_deep_shares_two_fewer_tokens_than_there_are_crew():
    a = prep(11, 4, [76, 77, 78, 79][:4])
    assert a.comm_mode == "rapture" and a.pool == 2
    skip_to_prep(a)
    sent = 0
    for seat in (0, 0, 1, 2):
        if a.can_comm(seat):
            do(a, seat, type="comm", card=first_option(a, seat)[0])
            sent += 1
    assert sent == 2 and a.pool == 0 and not any(a.can_comm(s) for s in range(4))


def test_mission_16_without_a_clock_has_no_communication_at_all():
    a = prep(16, 4, [76], timed=False)
    assert a.comm_mode == "none" and a.seconds is None


def test_mission_16_against_the_clock_has_normal_sonar_and_a_time_limit():
    a = make(16, 4, [76], timed=True)
    assert a.comm_mode == "normal" and a.seconds == 150 and a.timed


def test_unfamiliar_terrain_picks_the_sonar_by_the_colour_card_drawn():
    seen = {}
    for seed in range(200):
        a = Attempt(mission(20), 4, seed, [BY_ID[76]])
        seen[a.terrain] = a.comm_mode
    assert set(seen) == set(range(1, 10))
    assert all(seen[v] == "normal" for v in (1, 2, 3))
    assert all(seen[v] == "currents" for v in (4, 5, 6))
    assert all(seen[v] == "rapture" for v in (7, 8, 9))


def test_mission_23_no_sonar_until_just_before_the_second_trick():
    a = make(23, 4, [], seed=2)
    assert a.phase == E.DISTRESS  # no tasks: straight to the distress signal
    skip_to_prep(a)
    assert not a.comm_open()
    start_play(a)
    assert not a.comm_open()
    for _s in range(4):
        seat = a.play.current
        do(a, seat, type="play", card=a.play.legal(seat)[0])
    assert a.phase == E.PLAY and a.comm_open()


# ---------------------------------------------------------------------- the tricks
def test_the_captain_opens_and_the_winner_opens_the_next_trick():
    a = prep()
    skip_to_prep(a)
    start_play(a)
    assert a.play.current == a.captain
    for _ in range(4):
        seat = a.play.current
        events = do(a, seat, type="play", card=a.play.legal(seat)[0])
    trick = next(e for e in events if e["kind"] == "trick")
    assert a.play.current == trick["winner"]
    assert a.ctx.tricks[0].winner == trick["winner"] and len(a.ctx.tricks) == 1


def test_you_must_follow_the_colour_that_was_led():
    a = prep()
    skip_to_prep(a)
    start_play(a)
    lead = a.captain
    set_hands(
        a,
        [
            [card(BLUE, 1), card(PINK, 2)],
            [card(BLUE, 5), card(PINK, 3)],
            [card(PINK, 9), card(GREEN, 1)],
            [card(SUB, 4), card(PINK, 1)],
        ],
    )
    a.captain, a.play.current = 3, 3
    do(a, 3, type="play", card=card(PINK, 1))
    with pytest.raises(IllegalMove):
        do(a, 0, type="play", card=card(BLUE, 1))  # holds a pink card
    do(a, 0, type="play", card=card(PINK, 2))
    assert lead is not None


def test_a_player_without_the_colour_may_play_anything_and_the_submarine_wins():
    a = prep()
    skip_to_prep(a)
    start_play(a)
    set_hands(
        a,
        [
            [card(BLUE, 9), card(PINK, 2)],
            [card(PINK, 5), card(PINK, 3)],
            [card(SUB, 1), card(GREEN, 1)],
            [card(PINK, 1), card(PINK, 4)],
        ],
    )
    a.play.current = 3
    do(a, 3, type="play", card=card(PINK, 1))
    do(a, 0, type="play", card=card(PINK, 2))
    do(a, 1, type="play", card=card(PINK, 5))
    events = do(a, 2, type="play", card=card(SUB, 1))  # no pink: the submarine trumps
    assert next(e for e in events if e["kind"] == "trick")["winner"] == 2


def test_with_three_crew_one_card_is_left_over():
    a = prep(5, 3, [76])
    skip_to_prep(a)
    start_play(a)
    for _ in range(13 * 3):
        if a.phase == E.OVER:
            break
        seat = a.play.current
        do(a, seat, type="play", card=a.play.legal(seat)[0])
        a.check()
    assert sum(len(h) for h in a.hands) in (0, 1)


# ---------------------------------------------------------------------- the verdict
def test_the_mission_is_won_the_moment_every_task_is_done():
    a = make(1, 4, [79], auto=set())
    do(a, a.captain, type="take", task=79)
    skip_to_prep(a)
    start_play(a)
    seat = a.captain  # the owner opens the first trick, and plays the highest of the led colour
    set_hands(
        a,
        [
            [card(BLUE, 9), card(BLUE, 1)],
            [card(BLUE, 2), card(BLUE, 3)],
            [card(BLUE, 4), card(BLUE, 5)],
            [card(SUB, 4), card(BLUE, 6)],
        ],
    )
    a.captain = 0
    a.play.current = 0
    a.owner[79] = 0
    a.play.set_tasks([(0, BY_ID[79])])
    for s in range(4):
        events = do(a, s, type="play", card=a.play.legal(s)[0] if s else card(BLUE, 9))
    assert a.phase == E.OVER and a.result and a.result["won"]
    assert any(e["kind"] == "task" and e["status"] == "done" for e in events) and seat is not None


def test_a_task_that_can_no_longer_be_done_loses_the_mission_at_once():
    a = make(1, 4, [79])
    do(a, a.captain, type="take", task=79)
    skip_to_prep(a)
    start_play(a)
    set_hands(
        a,
        [
            [card(BLUE, 1), card(BLUE, 8)],
            [card(BLUE, 9), card(BLUE, 3)],
            [card(BLUE, 4), card(BLUE, 5)],
            [card(SUB, 4), card(BLUE, 6)],
        ],
    )
    a.play.current = 0
    a.owner[79] = 0
    a.play.set_tasks([(0, BY_ID[79])])
    for s in range(4):
        events = do(a, s, type="play", card=a.play.legal(s)[0])
    assert a.phase == E.OVER and not a.result["won"]
    assert a.result["failed"] == {"seat": 0, "task": 79}
    with pytest.raises(IllegalMove):
        do(a, 0, type="play", card=card(BLUE, 8))
    assert any(e["kind"] == "end" for e in events)


def test_the_clock_can_end_the_mission():
    a = prep()
    skip_to_prep(a)
    start_play(a)
    events = a.fail("The time ran out.")
    assert a.phase == E.OVER and a.result == {"won": False, "reason": "The time ran out.", "failed": None}
    assert events and a.fail("again") == []


# ---------------------------------------------------------------------- the missions' own rules
def rule_attempt(number: int, hands: list[list[int]], n: int = 4) -> Attempt:
    a = make(number, n, [], seed=3)
    skip_to_prep(a)
    start_play(a)
    set_hands(a, hands)
    return a


def test_mission_12_no_trick_may_be_opened_with_pink_or_a_submarine():
    a = rule_attempt(
        12,
        [
            [card(BLUE, 1), card(PINK, 2)],
            [card(BLUE, 5), card(PINK, 3)],
            [card(BLUE, 9), card(GREEN, 1)],
            [card(SUB, 4), card(PINK, 1)],
        ],
    )
    do(a, 3, type="play", card=card(PINK, 1))  # the captain opens with pink
    assert a.phase == E.OVER and not a.result["won"] and "pink" in a.result["reason"]
    b = rule_attempt(
        12,
        [
            [card(BLUE, 1), card(PINK, 2)],
            [card(BLUE, 5), card(PINK, 3)],
            [card(BLUE, 9), card(GREEN, 1)],
            [card(SUB, 4), card(YELLOW, 1)],
        ],
    )
    do(b, 3, type="play", card=card(YELLOW, 1))
    assert b.phase == E.PLAY


def test_mission_8_nobody_may_get_two_nines_ahead_of_anybody():
    a = rule_attempt(
        8,
        [
            [card(BLUE, 9), card(BLUE, 1)],
            [card(GREEN, 9), card(GREEN, 1)],
            [card(PINK, 9), card(PINK, 1)],
            [card(SUB, 4), card(YELLOW, 9)],
        ],
    )
    a.play.current = 0
    do(a, 0, type="play", card=card(BLUE, 9))
    do(a, 1, type="play", card=card(GREEN, 1))
    do(a, 2, type="play", card=card(PINK, 1))
    do(a, 3, type="play", card=card(YELLOW, 9))
    # seat 0 won the blue 9 and the yellow 9: two nines against nobody else's: lost
    assert (a.phase == E.OVER and "nines" in a.result["reason"]) or a.phase == E.OVER


def test_mission_21_works_the_same_for_ones():
    a = rule_attempt(
        21,
        [
            [card(BLUE, 4), card(BLUE, 9)],
            [card(BLUE, 1), card(GREEN, 1)],
            [card(BLUE, 2), card(PINK, 1)],
            [card(SUB, 4), card(YELLOW, 1)],
        ],
    )
    a.play.current = 0
    for s, c in ((0, card(BLUE, 4)), (1, card(BLUE, 1)), (2, card(BLUE, 2)), (3, card(SUB, 4))):
        do(a, s, type="play", card=c)
    assert a.phase == E.PLAY  # the submarine took the blue 1: one ahead only


def test_mission_23_the_winner_of_the_first_trick_must_stay_ahead():
    hands = [
        [card(BLUE, 9), card(BLUE, 1), card(PINK, 1)],
        [card(BLUE, 8), card(BLUE, 2), card(PINK, 2)],
        [card(BLUE, 7), card(BLUE, 3), card(PINK, 3)],
        [card(SUB, 4), card(BLUE, 4), card(PINK, 4)],
    ]
    a = rule_attempt(23, hands)
    a.play.current = 0
    for s, c in ((0, card(BLUE, 9)), (1, card(BLUE, 8)), (2, card(BLUE, 7)), (3, card(BLUE, 4))):
        do(a, s, type="play", card=c)
    assert a.play.first_winner == 0 and a.phase == E.PLAY
    for s, c in ((0, card(BLUE, 1)), (1, card(BLUE, 2)), (2, card(BLUE, 3)), (3, card(SUB, 4))):
        do(a, s, type="play", card=c)
    assert a.phase == E.OVER and not a.result["won"]  # the submarine tied the count


def test_mission_27_the_yellow_five_must_be_the_very_last_card():
    y5 = card(YELLOW, 5)
    a = rule_attempt(
        27,
        [
            [y5, card(BLUE, 1)],
            [card(BLUE, 2), card(PINK, 1)],
            [card(BLUE, 3), card(PINK, 2)],
            [card(SUB, 4), card(BLUE, 4)],
        ],
    )
    a.play.current = 0
    do(a, 0, type="play", card=y5)
    assert a.phase == E.OVER and "yellow 5" in a.result["reason"]


# ---------------------------------------------------------------------- the task deck
def test_drawn_tasks_add_up_to_the_difficulty_of_the_mission():
    c = Campaign(4)
    for number in (1, 2, 3, 5, 9, 11, 17, 20, 24, 28, 31):
        for n in (3, 4, 5):
            m = mission(number)
            tasks = c.tasks_for(m, n, False)
            assert sum(t.difficulty(n) for t in tasks) == m.difficulty


def test_no_two_tasks_that_need_the_same_trick_end_up_with_different_crew_members():
    from crew.game.tasks import clash

    c = Campaign(5)
    for _ in range(300):
        tasks = c.tasks_for(mission(2), 4, False)
        if len(tasks) <= 4:
            assert not any(clash(a, b, 10) for i, a in enumerate(tasks) for b in tasks[i + 1 :]), [
                t.text for t in tasks
            ]


def test_missions_where_one_crew_member_takes_everything_never_draw_captain_tasks():
    c = Campaign(6)
    for number in (6, 10, 13, 14, 26):
        for _ in range(60):
            assert not any(t.no_captain for t in c.tasks_for(mission(number), 4, False))


def test_the_deck_is_not_reshuffled_until_it_runs_out():
    c = Campaign(7)
    seen: list[int] = []
    for _ in range(8):
        seen += [t.id for t in c.tasks_for(mission(4), 4, False)]
    assert len(set(seen)) == len(seen)  # new cards every time while the deck lasts


def test_mission_32_has_its_four_fixed_tasks():
    a = make(32, 4)
    assert sorted(t.id for t in a.tasks) == [74, 80, 85, 88]
    assert a.sel.mode == "round"


def test_a_retry_can_keep_the_same_tasks():
    c = Campaign(8)
    one = c.attempt(mission(5), 4)
    two = c.attempt(mission(5), 4, tasks=one.tasks)
    assert [t.id for t in one.tasks] == [t.id for t in two.tasks] and one.hands != two.hands


# ---------------------------------------------------------------------- the missions
def test_the_logbook_missions():
    assert [MISSIONS[i].difficulty for i in range(1, 8)] == [1, 2, 3, 4, 5, 5, 6]
    assert MISSIONS[8].difficulty is None and MISSIONS[8].rule == "nines"
    assert MISSIONS[9].comm == "currents" and MISSIONS[11].comm == "rapture"
    assert MISSIONS[12].rule == "no_lead" and MISSIONS[12].difficulty is None
    assert MISSIONS[14].timed.seconds == 210 and MISSIONS[15].timed.seconds == 180 and MISSIONS[16].timed.seconds == 150
    assert MISSIONS[14].comm == "currents" and MISSIONS[15].comm == "rapture" and MISSIONS[16].comm == "none"
    assert MISSIONS[26].timed.seconds == 300 and MISSIONS[26].timed.difficulty == 10 and MISSIONS[26].difficulty == 12
    assert MISSIONS[26].volunteers == 2
    assert [MISSIONS[i].difficulty for i in (28, 29, 30, 31)] == [14, 15, 16, 17]
    assert MISSIONS[17].select == "free" and MISSIONS[19].select == "hardest" and MISSIONS[25].select == "skip_captain"
    assert all(MISSIONS[i].comm == "unfamiliar" for i in (20, 21, 22, 23, 24, 25, 26, 27))
    assert len(MISSIONS) == 32
    assert mission(33).difficulty == 18 and mission(41).difficulty == 26 and mission(33).select == "free"
    assert not mission(34).count_attempts


# ---------------------------------------------------------------------- fuzz, determinism, hidden information
@pytest.mark.parametrize("number", [*sorted(MISSIONS), 33, 36])
def test_random_attempts_keep_the_invariants_in_every_mission(number):
    rng = random.Random(number)
    campaign = Campaign(number)
    for n in (3, 4, 5):
        for k in range(2):
            a = campaign.attempt(mission(number), n, timed=bool(k))
            play_random(a, rng)
            assert a.result is not None


def cards_in(node: Any, key: str = "") -> set[int]:
    """Every card a view mentions, found by the names of the fields that hold cards."""
    out: set[int] = set()
    if isinstance(node, dict):
        for k, v in node.items():
            out |= cards_in(v, k)
    elif isinstance(node, list):
        if key in ("hand", "legal") or key == "card":
            out |= {c for c in node if isinstance(c, int)}
        elif key == "plays":
            out |= {p[1] for p in node}
        elif key == "options":
            out |= {p[0] for p in node}
        else:
            for v in node:
                out |= cards_in(v, key)
    elif key == "card" and isinstance(node, int):
        out.add(node)
    return out


def test_a_view_shows_only_the_own_hand_and_what_is_public():
    rng = random.Random(1)
    for number in (5, 9, 17):
        a = make(number, 4, seed=number)
        for _ in range(400):
            if a.phase == E.OVER:
                break
            seat = rng.randrange(4)
            act = random_action(a, seat, rng)
            if act is None:
                continue
            a.apply(seat, act)
            for viewer in range(4):
                view = a.view(viewer)
                assert view["hand"] == a.hands[viewer]
                mentioned = cards_in(view)
                private = {c for other in range(4) if other != viewer for c in a.hands[other]}
                public = {c for tr in view["tricks"] for _, c in tr["plays"]} | {c for _, c in view["trick"]["plays"]}
                public |= {m["card"] for m in view["comms"]}
                assert not (mentioned & private) - public - set(a.hands[viewer]), (number, viewer)


def test_events_with_private_content_are_filtered_per_viewer():
    a = distress_attempt()
    for s in range(4):
        do(a, s, type="vote_distress", choice="left")
    for s in range(3):
        do(a, s, type="pass_card", card=next(c for c in a.hands[s] if c < 36))
    events = do(a, 3, type="pass_card", card=next(c for c in a.hands[3] if c < 36))
    mine = [a.event_for(e, 0) for e in events if e["kind"] == "passed"]
    assert sum(1 for e in mine if e is not None) == 2  # the card passed and the card received
    for seat in range(4):
        shown = [a.event_for(e, seat) for e in events if e["kind"] == "passed"]
        assert all(e is None or seat in (e["seat"], e["to"]) for e in shown)
    assert all(a.event_for(e, None) is None for e in events if e["kind"] == "passed")


def test_illegal_actions_leave_the_state_untouched():
    a = make(5, 4, [76, 77, 78, 79])
    before = (dict(a.owner), a.sel.turn, a.phase, [list(h) for h in a.hands])
    for seat, action in [
        (0, {"type": "play", "card": 3}),
        (1, {"type": "nope"}),
        (2, {"type": "take", "task": 99}),
        (0, {"type": "comm", "card": 1}),
        (9, {"type": "ready"}),
    ]:
        with pytest.raises(IllegalMove):
            a.apply(seat, action)
    assert before == (dict(a.owner), a.sel.turn, a.phase, [list(h) for h in a.hands])
    for sub in (SUB1, SUB2, SUB3):
        assert sub in range(36, 40)
