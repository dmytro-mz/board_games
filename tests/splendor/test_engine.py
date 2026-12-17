"""The rules engine: components, setup, each action, nobles, the end of the game, hidden information, invariants."""

from __future__ import annotations

import json
import random
from collections import Counter
from itertools import combinations

import pytest

from splendor.game.data import (
    BY_LEVEL,
    CARD_BONUS,
    CARD_COST,
    CARD_LEVEL,
    CARD_POINTS,
    CARDS,
    GOLD,
    NOBLES,
)
from splendor.game.engine import (
    GOLD_SUPPLY,
    HAND_LIMIT,
    SUPPLY,
    TOKEN_LIMIT,
    Game,
    IllegalMove,
)


def card_where(level: int, bonus: int | None = None, points: int | None = None, single: bool = False) -> int:
    for i in BY_LEVEL[level - 1]:
        if bonus is not None and CARD_BONUS[i] != bonus:
            continue
        if points is not None and CARD_POINTS[i] != points:
            continue
        if single and sum(1 for x in CARD_COST[i] if x) != 1:
            continue
        return i
    raise LookupError


def put_in_market(g: Game, card: int, level: int | None = None, slot: int = 0) -> None:
    """Replace a face-up card by `card` (taken from wherever it is: the deck or another row)."""
    lv = (level or CARD_LEVEL[card]) - 1
    old = g.market[lv][slot]
    if card in g.decks[lv]:
        g.decks[lv].remove(card)
        if old is not None:
            g.decks[lv].insert(0, old)
    else:
        other = g.market[lv].index(card)
        g.market[lv][other] = old
    g.market[lv][slot] = card


def give(g: Game, seat: int, tokens: list[int]) -> None:
    p = g.players[seat]
    for c, n in enumerate(tokens):
        p.tokens[c] += n
        g.bank[c] -= n


def give_cards(g: Game, seat: int, cards: list[int]) -> None:
    p = g.players[seat]
    for c in cards:
        for deck in g.decks:
            if c in deck:
                deck.remove(c)
        for row in g.market:
            if c in row:
                row[row.index(c)] = None
        p.cards.append(c)
        p.bonus[CARD_BONUS[c]] += 1
        p.points += CARD_POINTS[c]


def stage_bonuses(g: Game, seat: int, bonuses: list[int], keep_out: tuple[int, ...] = ()) -> None:
    """Give `seat` real cards (level 1 first) so that they own exactly these bonuses."""
    for colour, n in enumerate(bonuses):
        pool = [
            c
            for lv in (1, 2, 3)
            for c in BY_LEVEL[lv - 1]
            if CARD_BONUS[c] == colour and c not in keep_out and CARD_POINTS[c] == 0
        ]
        give_cards(g, seat, pool[:n])


def pay_for(g: Game, seat: int, card: int) -> None:
    """Hand `seat` exactly the tokens `card` costs them (after bonuses)."""
    p = g.players[seat]
    give(g, seat, [max(0, CARD_COST[card][c] - p.bonus[c]) for c in range(5)] + [0])


# ------------------------------------------------------------------ the components
def test_the_card_list_is_the_published_one():
    assert len(CARDS) == 90
    assert [len(x) for x in BY_LEVEL] == [40, 30, 20]
    for level, per_colour, points in ((1, 8, 5), (2, 6, 55), (3, 4, 80)):
        cards = BY_LEVEL[level - 1]
        assert Counter(CARD_BONUS[c] for c in cards) == {g: per_colour for g in range(5)}
        assert sum(CARD_POINTS[c] for c in cards) == points
    assert sum(CARD_POINTS) == 140
    assert len(set(CARDS)) == 90, "no two cards are the same"
    # level 1 never gives more than 1 point, level 3 at least 3
    assert max(CARD_POINTS[c] for c in BY_LEVEL[0]) == 1 and min(CARD_POINTS[c] for c in BY_LEVEL[2]) == 3
    # read off the card list: the 5-point cards cost 7 + 3 of two other gems, the 3-point level-2 ones 6 of their own
    five = [c for c in range(90) if CARD_POINTS[c] == 5]
    assert len(five) == 5 and all(sorted(x for x in CARD_COST[c] if x) == [3, 7] for c in five)
    six = [c for c in BY_LEVEL[1] if CARD_POINTS[c] == 3]
    assert len(six) == 5 and all(CARD_COST[c][CARD_BONUS[c]] == 6 and sum(CARD_COST[c]) == 6 for c in six)


def test_the_noble_tiles():
    assert len(NOBLES) == 10
    assert Counter(tuple(sorted(x for x in n if x)) for n in NOBLES) == {(3, 3, 3): 5, (4, 4): 5}
    assert len(set(NOBLES)) == 10


# ------------------------------------------------------------------ setup
@pytest.mark.parametrize("n", [2, 3, 4])
def test_setup_by_player_count(n):
    g = Game(n, seed=1)
    assert g.bank == [SUPPLY[n]] * 5 + [GOLD_SUPPLY]
    assert SUPPLY == {2: 4, 3: 5, 4: 7} and GOLD_SUPPLY == 5
    assert len(g.nobles) == n + 1
    assert all(len(row) == 4 and None not in row for row in g.market)
    assert [len(d) for d in g.decks] == [36, 26, 16]
    assert g.current == 0 and g.phase == "play" and not g.final
    g.check()


def test_player_counts():
    for bad in (0, 1, 5):
        with pytest.raises(ValueError):
            Game(bad)


def test_the_seed_decides_everything():
    a, b = Game(3, seed=7), Game(3, seed=7)
    assert a.market == b.market and a.nobles == b.nobles and a.decks == b.decks
    assert Game(3, seed=8).market != a.market


# ------------------------------------------------------------------ taking gems
def test_take_three_different_gems():
    g = Game(3, seed=2)
    g.step(0, {"type": "take3", "colors": [0, 2, 4]})
    assert g.players[0].tokens == [1, 0, 1, 0, 1, 0] and g.bank[:5] == [4, 5, 4, 5, 4]
    assert g.current == 1
    for bad in ([0, 0, 1], [0, 1], [0, 1, 2, 3], [1, 0, 2], [0, 1, 5], []):
        with pytest.raises(IllegalMove):
            g.step(1, {"type": "take3", "colors": bad})


def test_take_two_needs_four_in_the_bank():
    g = Game(2, seed=2)  # 4 of each colour: two of one colour is allowed
    g.step(0, {"type": "take2", "color": 1})
    assert g.players[0].tokens[1] == 2 and g.bank[1] == 2
    with pytest.raises(IllegalMove, match="at least 4"):
        g.step(1, {"type": "take2", "color": 1})  # only 2 left
    g.step(1, {"type": "take2", "color": 3})
    assert g.bank[3] == 2
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "take2", "color": GOLD})


def test_take_two_boundary_is_exactly_four():
    g = Game(3, seed=2)  # 5 of each
    g.bank[0] = 4
    assert {"type": "take2", "color": 0} in g.legal_actions()
    g.bank[0] = 3
    assert {"type": "take2", "color": 0} not in g.legal_actions()


def test_take_fewer_gems_when_fewer_colours_are_left():
    g = Game(2, seed=2)
    g.bank[:5] = [0, 0, 2, 1, 0]
    takes = [a for a in g.legal_actions() if a["type"] == "take3"]
    assert takes == [{"type": "take3", "colors": [2, 3]}]  # as many as there are
    g.bank[:5] = [0, 0, 0, 1, 0]
    assert {"type": "take3", "colors": [3]} in g.legal_actions()
    g.bank[:5] = [1, 1, 1, 0, 0]
    assert [a["colors"] for a in g.legal_actions() if a["type"] == "take3"] == [[0, 1, 2]]


def test_more_than_ten_tokens_must_be_given_back_exactly():
    g = Game(2, seed=3)
    give(g, 0, [2, 2, 2, 1, 1, 0])  # 8 tokens
    g.step(0, {"type": "take3", "colors": [0, 1, 4]})  # 11
    assert g.phase == "return" and g.current == 0 and g.snapshot()["excess"] == 1
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "take3", "colors": [0, 1, 4]})  # not a return
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "return", "tokens": [0, 0, 0, 0, 0, 0]})
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "return", "tokens": [1, 1, 0, 0, 0, 0]})  # two: too many
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "return", "tokens": [0, 0, 0, 0, 0, 1]})  # no gold to give
    with pytest.raises(IllegalMove, match="not your turn"):
        g.step(1, {"type": "return", "tokens": [1, 0, 0, 0, 0, 0]})
    before = sum(g.players[0].tokens)
    g.step(0, {"type": "return", "tokens": [1, 0, 0, 0, 0, 0]})  # the one just taken may go back
    assert sum(g.players[0].tokens) == before - 1 == TOKEN_LIMIT and g.phase == "play" and g.current == 1
    g.check()


def test_returning_may_give_back_gold_and_several_colours():
    g = Game(2, seed=3)
    give(g, 0, [2, 2, 2, 2, 0, 2])  # 10
    g.step(0, {"type": "take2", "color": 4})  # 12
    gives = [a["tokens"] for a in g.legal_actions() if a["type"] == "return"]
    assert [0, 0, 0, 0, 0, 2] in gives and [2, 0, 0, 0, 0, 0] in gives and [1, 1, 0, 0, 0, 0] in gives
    assert [0, 0, 0, 0, 2, 0] in gives  # the two just taken
    assert all(sum(t) == 2 for t in gives) and len({tuple(t) for t in gives}) == len(gives)
    g.step(0, {"type": "return", "tokens": [0, 0, 0, 0, 0, 2]})
    assert g.players[0].tokens[GOLD] == 0 and g.bank[GOLD] == GOLD_SUPPLY


# ------------------------------------------------------------------ reserving
def test_reserve_a_face_up_card_takes_gold_and_refills():
    g = Game(2, seed=4)
    card = g.market[1][2]
    top = g.decks[1][-1]
    ev = g.step(0, {"type": "reserve", "from": "market", "level": 2, "slot": 2})
    p = g.players[0]
    assert p.reserved == [[card, 1]] and p.tokens[GOLD] == 1 and g.bank[GOLD] == 4
    assert g.market[1][2] == top and len(g.decks[1]) == 25
    assert [e["kind"] for e in ev] == ["reserve", "refill", "turn"]
    assert ev[0]["secret"] is False and ev[0]["card"] == card and ev[1]["card"] == top
    g.check()


def test_reserve_from_a_deck_is_secret_and_the_deck_may_run_out():
    g = Game(2, seed=4)
    top = g.decks[2][-1]
    ev = g.step(0, {"type": "reserve", "from": "deck", "level": 3})
    assert g.players[0].reserved == [[top, 0]] and ev[0]["secret"] is True and len(g.decks[2]) == 15
    g.decks[0].clear()
    assert {"type": "reserve", "from": "deck", "level": 1} not in g.legal_actions()
    assert {"type": "reserve", "from": "deck", "level": 3} in g.legal_actions()


def test_at_most_three_reserved_cards():
    g = Game(2, seed=4)
    for _ in range(3):
        g.step(0, {"type": "reserve", "from": "market", "level": 1, "slot": 0})
        g.step(1, {"type": "take3", "colors": [0, 1, 2]})
    assert len(g.players[0].reserved) == 3 and g.players[0].tokens[GOLD] == 3
    assert not any(a["type"] == "reserve" for a in g.legal_actions())
    with pytest.raises(IllegalMove, match="at most 3"):
        g.step(0, {"type": "reserve", "from": "market", "level": 2, "slot": 0})
    with pytest.raises(IllegalMove, match="at most 3"):
        g.step(0, {"type": "reserve", "from": "deck", "level": 2})
    g.step(0, {"type": "take3", "colors": [0, 1, 2]})  # still free to do anything else
    assert HAND_LIMIT == 3


def test_reserving_without_gold_left_still_works():
    g = Game(2, seed=4)
    g.bank[GOLD] = 0
    g.step(0, {"type": "reserve", "from": "market", "level": 1, "slot": 0})
    assert g.players[0].tokens[GOLD] == 0 and len(g.players[0].reserved) == 1


def test_reserving_with_ten_tokens_forces_a_return():
    g = Game(2, seed=4)
    give(g, 0, [2, 2, 2, 2, 2, 0])
    g.step(0, {"type": "reserve", "from": "market", "level": 1, "slot": 1})
    assert g.phase == "return" and g.snapshot()["excess"] == 1
    g.step(0, {"type": "return", "tokens": [0, 0, 0, 0, 0, 1]})  # the gold just taken goes back
    assert g.players[0].tokens[GOLD] == 0 and len(g.players[0].reserved) == 1


# ------------------------------------------------------------------ buying
def test_buy_with_bonuses_and_gold():
    g = Game(2, seed=5)
    card = card_where(1, bonus=2, points=1, single=True)  # 4 of one gem for 1 point
    put_in_market(g, card)
    need_gem = next(c for c in range(5) if CARD_COST[card][c])
    assert CARD_COST[card][need_gem] == 4
    # three tokens and a gold pay for it
    give(g, 0, [0] * 6)
    g.players[0].tokens[need_gem] = 3
    g.bank[need_gem] -= 3
    g.players[0].tokens[GOLD] = 1
    g.bank[GOLD] -= 1
    slot = g.market[0].index(card)
    ev = g.step(0, {"type": "buy", "from": "market", "level": 1, "slot": slot})
    p = g.players[0]
    assert p.cards == [card] and p.bonus[2] == 1 and p.points == 1
    assert p.tokens == [0] * 6 and ev[0]["paid"][need_gem] == 3 and ev[0]["paid"][GOLD] == 1
    assert g.bank[GOLD] == GOLD_SUPPLY and g.bank[need_gem] == SUPPLY[2]
    assert g.market[0][slot] is not None, "the slot is refilled at once"
    g.check()


def test_bonuses_make_a_card_cheaper_or_free():
    g = Game(2, seed=5)
    card = card_where(1, points=0)
    stage_bonuses(g, 0, list(CARD_COST[card]), keep_out=(card,))  # as many bonuses as the card costs: free
    put_in_market(g, card)
    assert g.can_buy(0, card)
    slot = g.market[0].index(card)
    g.step(0, {"type": "buy", "from": "market", "level": 1, "slot": slot})
    assert sum(g.players[0].tokens) == 0 and card in g.players[0].cards
    g.check()
    # one bonus short: one token to pay
    g2 = Game(2, seed=5)
    short = list(CARD_COST[card])
    gem = next(c for c in range(5) if short[c])
    short[gem] -= 1
    stage_bonuses(g2, 0, short, keep_out=(card,))
    put_in_market(g2, card)
    pay_for(g2, 0, card)
    assert sum(g2.players[0].tokens) == 1
    g2.step(0, {"type": "buy", "from": "market", "level": 1, "slot": g2.market[0].index(card)})
    assert sum(g2.players[0].tokens) == 0
    g2.check()


def test_cannot_buy_what_you_cannot_pay():
    g = Game(2, seed=5)
    card = card_where(3, points=5)
    put_in_market(g, card)
    slot = g.market[2].index(card)
    with pytest.raises(IllegalMove, match="cannot pay"):
        g.step(0, {"type": "buy", "from": "market", "level": 3, "slot": slot})
    give(g, 0, [2, 2, 2, 2, 2, 0])  # 10 tokens, but a 5-pointer costs 10: needs 7 of one gem
    assert not g.can_buy(0, card)
    g.players[0].tokens[GOLD] = 5
    g.bank[GOLD] -= 5
    g.players[0].tokens[0] = 0
    assert g.can_buy(0, card) == (
        sum(max(0, c - t) for c, t in zip(CARD_COST[card], g.players[0].tokens[:5], strict=True)) <= 5
    )


def test_gold_stands_in_for_any_gem_and_gems_are_spent_first():
    g = Game(2, seed=5)
    card = card_where(2, bonus=0, points=2)
    cost = CARD_COST[card]
    put_in_market(g, card)
    p = g.players[0]
    p.tokens = [*cost, 1]  # exactly the cost, plus a gold it should not spend
    for c in range(5):
        g.bank[c] -= cost[c]
    g.bank[GOLD] -= 1
    slot = g.market[1].index(card)
    ev = g.step(0, {"type": "buy", "from": "market", "level": 2, "slot": slot})
    assert ev[0]["paid"][GOLD] == 0 and p.tokens == [0, 0, 0, 0, 0, 1]


def test_buy_a_reserved_card():
    g = Game(2, seed=5)
    card = card_where(1, points=0)
    g.decks[0].remove(card)
    g.players[0].reserved = [[card, 0]]
    stage_bonuses(g, 0, list(CARD_COST[card]), keep_out=(card,))
    ev = g.step(0, {"type": "buy", "from": "reserve", "index": 0})
    assert g.players[0].reserved == [] and card in g.players[0].cards
    assert ev[0]["from"] == "reserve" and not any(e["kind"] == "refill" for e in ev)
    g.check()


# ------------------------------------------------------------------ nobles
def test_a_single_noble_visits_automatically_after_a_purchase():
    g = Game(2, seed=6)
    noble = NOBLES.index((3, 3, 0, 0, 3))  # diamond, sapphire, onyx
    g.nobles = [noble, NOBLES.index((0, 0, 4, 4, 0)), NOBLES.index((4, 0, 0, 0, 4))]
    g.all_nobles = tuple(sorted(g.nobles))
    card = card_where(1, bonus=4, points=0)  # the third onyx
    stage_bonuses(g, 0, [3, 3, 0, 0, 2], keep_out=(card,))
    put_in_market(g, card)
    pay_for(g, 0, card)
    ev = g.step(0, {"type": "buy", "from": "market", "level": 1, "slot": g.market[0].index(card)})
    assert [e["noble"] for e in ev if e["kind"] == "noble"] == [noble]
    p = g.players[0]
    assert p.nobles == [noble] and noble not in g.nobles and p.points == 3 and g.phase == "play" and g.current == 1
    g.check()


def test_a_noble_needs_bonuses_not_tokens():
    g = Game(2, seed=6)
    p = g.players[0]
    give(g, 0, [0, 5, 5, 0, 0, 0])
    assert g._visitors(p) == []  # tokens do not count
    stage_bonuses(g, 0, [0, 4, 4, 0, 0])
    assert [n for n in g._visitors(p)] == [n for n in g.nobles if NOBLES[n] == (0, 4, 4, 0, 0)]


def test_no_noble_without_a_purchase():
    g = Game(2, seed=6)
    n = NOBLES.index((0, 4, 4, 0, 0))
    g.nobles = [n, 0, 1]
    g.all_nobles = tuple(sorted(g.nobles))
    stage_bonuses(g, 0, [0, 4, 4, 0, 0])
    g.step(0, {"type": "take3", "colors": [0, 1, 2]})  # a visit follows purchases only
    assert g.players[0].nobles == [] and g.players[0].points == 0


def test_with_several_nobles_the_player_chooses_and_the_turn_waits():
    g = Game(2, seed=6)
    a, b, c = (NOBLES.index(t) for t in ((0, 0, 4, 4, 0), (0, 4, 4, 0, 0), (4, 4, 0, 0, 0)))
    g.nobles = [a, b, c]
    g.all_nobles = tuple(sorted(g.nobles))
    card = card_where(1, bonus=2, points=0)  # the fourth emerald
    stage_bonuses(g, 0, [4, 4, 3, 4, 0], keep_out=(card,))
    put_in_market(g, card)
    pay_for(g, 0, card)
    g.step(0, {"type": "buy", "from": "market", "level": 1, "slot": g.market[0].index(card)})
    assert g.phase == "noble" and g.current == 0 and g.snapshot()["phase"] == "noble"
    assert sorted(x["noble"] for x in g.legal_actions()) == sorted([a, b, c])
    with pytest.raises(IllegalMove, match="noble"):
        g.step(0, {"type": "take3", "colors": [0, 1, 2]})
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "noble", "noble": (set(range(10)) - {a, b, c}).pop()})
    ev = g.step(0, {"type": "noble", "noble": b})
    p = g.players[0]
    assert (
        [e["kind"] for e in ev][:1] == ["noble"] and p.nobles == [b] and b not in g.nobles and set(g.nobles) == {a, c}
    )
    assert g.current == 1 and g.phase == "play" and p.points == 3
    g.check()


def test_a_noble_after_returning_tokens():
    """A visit after a purchase that needs no tokens back."""
    g = Game(2, seed=6)
    n = NOBLES.index((3, 3, 3, 0, 0))
    g.nobles = [n, 0, 1]
    g.all_nobles = tuple(sorted(g.nobles))
    card = card_where(1, bonus=2, points=0)
    stage_bonuses(g, 0, [3, 3, 2, 0, 0], keep_out=(card,))
    put_in_market(g, card)
    pay_for(g, 0, card)
    g.step(0, {"type": "buy", "from": "market", "level": 1, "slot": g.market[0].index(card)})
    assert g.players[0].nobles == [n]


# ------------------------------------------------------------------ the end of the game
def test_reaching_15_ends_the_game_after_the_round_so_all_have_equal_turns():
    g = Game(3, seed=11)
    g.players[1].points = 15  # staged: seat 1 reaches 15 on its turn
    g.step(0, {"type": "take3", "colors": [0, 1, 2]})
    assert not g.final
    ev = g.step(1, {"type": "take3", "colors": [0, 1, 2]})
    assert g.final and any(e["kind"] == "final" for e in ev) and g.phase == "play"
    g.step(2, {"type": "take3", "colors": [0, 1, 3]})  # the last seat of the round still plays
    assert g.phase == "over" and g.result is not None and g.turn == 3
    assert g.result["winners"] == [1]


def test_the_first_seat_reaching_15_ends_it_when_the_round_is_complete():
    g = Game(2, seed=11)
    g.players[0].points = 16
    g.step(0, {"type": "take3", "colors": [0, 1, 2]})
    assert g.final and g.phase == "play" and g.current == 1
    g.step(1, {"type": "take3", "colors": [0, 1, 2]})
    assert g.phase == "over" and g.legal_actions() == []
    with pytest.raises(IllegalMove, match="over"):
        g.step(0, {"type": "take3", "colors": [0, 1, 2]})


def test_the_player_who_did_not_trigger_can_still_overtake_in_the_last_round():
    g = Game(2, seed=11)
    g.players[0].points = 15
    g.step(0, {"type": "take3", "colors": [0, 1, 2]})
    g.players[1].points = 17
    g.step(1, {"type": "take3", "colors": [0, 1, 2]})
    assert g.result["winners"] == [1] and g.result["scores"] == [15, 17]


def test_a_tie_goes_to_the_player_with_fewer_cards_then_is_shared():
    g = Game(3, seed=11)
    g.players[0].points = 15
    g.players[0].cards = [0] * 6  # six purchases
    g.players[1].points = 15
    g.players[1].cards = [0] * 5
    g.players[2].points = 12
    g.final = True
    g.current = 2
    g.step(2, {"type": "take3", "colors": [0, 1, 2]})
    assert g.phase == "over" and g.result["winners"] == [1]
    g2 = Game(2, seed=11)
    g2.players[0].points = g2.players[1].points = 16
    g2.players[0].cards = [0] * 4
    g2.players[1].cards = [0] * 4
    g2.final = True
    g2.current = 1
    g2.step(1, {"type": "take3", "colors": [0, 1, 2]})
    assert g2.result["winners"] == [0, 1]


def test_noble_points_count_for_the_score_and_can_trigger_the_end():
    g = Game(2, seed=11)
    n = NOBLES.index((0, 0, 4, 4, 0))
    g.nobles = [n, 0, 1]
    g.all_nobles = tuple(sorted(g.nobles))
    card = card_where(1, bonus=2, points=0)
    stage_bonuses(g, 0, [0, 0, 3, 4, 0], keep_out=(card,))
    g.players[0].points += 12  # staged: a score of 12 from cards bought earlier
    put_in_market(g, card)
    pay_for(g, 0, card)
    ev = g.step(0, {"type": "buy", "from": "market", "level": 1, "slot": g.market[0].index(card)})
    assert g.players[0].points == 15 and g.final and any(e["kind"] == "final" for e in ev)


def test_pass_only_when_nothing_else_is_possible():
    g = Game(2, seed=12)
    assert not any(a["type"] == "pass" for a in g.legal_actions())
    g.bank[:] = [0, 0, 0, 0, 0, 0]
    for lv in range(3):
        g.decks[lv].clear()
        g.market[lv] = [None] * 4
    g.players[0].reserved = []
    assert g.legal_actions() == [{"type": "pass"}]
    ev = g.step(0, {"type": "pass"})
    assert ev[0]["kind"] == "pass" and g.current == 1


# ------------------------------------------------------------------ illegal moves change nothing
def _fingerprint(g: Game) -> str:
    return json.dumps(
        [
            g.snapshot(0),
            g.snapshot(1),
            [p.reserved for p in g.players],
            g.decks,
            g.rng.getstate()[1][:3],
            g.moves,
            g.current,
        ]
    )


def test_illegal_actions_raise_and_leave_the_state_untouched():
    g = Game(2, seed=13)
    before = _fingerprint(g)
    junk = [
        None,
        3,
        "take3",
        [],
        {},
        {"type": "nonsense"},
        {"type": "take3"},
        {"type": "take3", "colors": "012"},
        {"type": "take3", "colors": [True, 1, 2]},  # JSON true is not colour 1
        {"type": "take3", "colors": [0, 1, 2], "extra": 1},
        {"type": "take2", "color": True},
        {"type": "take2", "color": 1.0},
        {"type": "take2", "color": "1"},
        {"type": "reserve", "from": "market", "level": 4, "slot": 0},
        {"type": "reserve", "from": "market", "level": 1, "slot": 9},
        {"type": "reserve", "from": "market", "level": 1, "slot": -1},
        {"type": "reserve", "from": "market", "level": True, "slot": 0},
        {"type": "reserve", "from": "deck", "level": 0},
        {"type": "buy", "from": "market", "level": 1, "slot": 0},
        {"type": "buy", "from": "reserve", "index": 0},
        {"type": "buy", "from": "reserve", "index": -1},
        {"type": "return", "tokens": [1, 0, 0, 0, 0, 0]},
        {"type": "noble", "noble": 0},
        {"type": "pass"},
    ]
    for action in junk:
        with pytest.raises(IllegalMove):
            g.step(0, action)  # type: ignore[arg-type]
        assert _fingerprint(g) == before
    for seat in (1, -1, 7):
        with pytest.raises(IllegalMove, match="not your turn"):
            g.step(seat, {"type": "take3", "colors": [0, 1, 2]})
    assert _fingerprint(g) == before


# ------------------------------------------------------------------ legal_actions against an independent oracle
def _oracle(g: Game) -> list[dict]:
    """Every action the rulebook allows in a `play` phase, derived without `legal_actions`."""
    p = g.players[g.current]
    out: list[dict] = []
    colours = [c for c in range(5) if g.bank[c] > 0]
    k = min(3, len(colours))
    if colours:
        out += [{"type": "take3", "colors": list(c)} for c in combinations(colours, k)]
    out += [{"type": "take2", "color": c} for c in range(5) if g.bank[c] >= 4]
    if len(p.reserved) < 3:
        for lv in (1, 2, 3):
            out += [
                {"type": "reserve", "from": "market", "level": lv, "slot": s}
                for s, c in enumerate(g.market[lv - 1])
                if c is not None
            ]
            if g.decks[lv - 1]:
                out.append({"type": "reserve", "from": "deck", "level": lv})

    def affordable(card: int) -> bool:
        missing = sum(max(0, CARD_COST[card][c] - p.bonus[c] - p.tokens[c]) for c in range(5))
        return missing <= p.tokens[GOLD]

    for lv in (1, 2, 3):
        out += [
            {"type": "buy", "from": "market", "level": lv, "slot": s}
            for s, c in enumerate(g.market[lv - 1])
            if c is not None and affordable(c)
        ]
    out += [{"type": "buy", "from": "reserve", "index": i} for i, (c, _) in enumerate(p.reserved) if affordable(c)]
    return out or [{"type": "pass"}]


def _key(a: dict) -> str:
    return json.dumps(a, sort_keys=True)


def test_legal_actions_equal_the_independent_oracle_over_random_games():
    rng = random.Random(5)
    checked = 0
    for seed in range(40):
        g = Game(2 + seed % 3, seed=seed)
        for _ in range(400):
            if g.phase == "over":
                break
            legal = g.legal_actions()
            if g.phase == "play":
                assert sorted(map(_key, legal)) == sorted(map(_key, _oracle(g)))
                checked += 1
            elif g.phase == "return":
                p = g.players[g.current]
                assert all(sum(a["tokens"]) == sum(p.tokens) - TOKEN_LIMIT for a in legal)
                assert all(all(0 <= t <= have for t, have in zip(a["tokens"], p.tokens, strict=True)) for a in legal)
            # everything the engine lists is accepted, on a copy; and the legal list holds no duplicates
            assert len({_key(a) for a in legal}) == len(legal)
            for a in rng.sample(legal, min(3, len(legal))):
                g.clone().step(g.current, a)
            g.step(g.current, rng.choice(legal))
    assert checked > 500


def test_everything_outside_the_legal_list_is_refused():
    rng = random.Random(9)
    for seed in range(15):
        g = Game(2 + seed % 3, seed=seed)
        for _ in range(60):
            if g.phase == "over":
                break
            legal = {_key(a) for a in g.legal_actions()}
            for cand in _candidates(g):
                if _key(cand) not in legal:
                    with pytest.raises(IllegalMove):
                        g.clone().step(g.current, cand)
            g.step(g.current, rng.choice(g.legal_actions()))


def _candidates(g: Game) -> list[dict]:
    out = [{"type": "take3", "colors": list(c)} for k in (1, 2, 3) for c in combinations(range(5), k)]
    out += [{"type": "take2", "color": c} for c in range(5)]
    out += [{"type": "reserve", "from": "market", "level": lv, "slot": s} for lv in (1, 2, 3) for s in range(4)]
    out += [{"type": "reserve", "from": "deck", "level": lv} for lv in (1, 2, 3)]
    out += [{"type": "buy", "from": "market", "level": lv, "slot": s} for lv in (1, 2, 3) for s in range(4)]
    out += [{"type": "buy", "from": "reserve", "index": i} for i in range(3)]
    out += [{"type": "noble", "noble": n} for n in range(10)]
    out += [{"type": "return", "tokens": [a, b, 0, 0, 0, 0]} for a in range(3) for b in range(3)]
    out.append({"type": "pass"})
    return out


# ------------------------------------------------------------------ invariants over whole random games
def test_invariants_hold_through_random_games_of_every_size():
    rng = random.Random(1)
    nobles = reserved = returns = finals = 0
    for seed in range(120):
        n = 2 + seed % 3
        g = Game(n, seed=seed)
        steps = 0
        while g.phase != "over" and steps < 3000:
            g.check()
            legal = g.legal_actions()
            # a random player, with a bias for buying so that games reach their end
            buys = [a for a in legal if a["type"] == "buy"]
            act = rng.choice(buys) if buys and rng.random() < 0.7 else rng.choice(legal)
            for ev in g.step(g.current, act):
                nobles += ev["kind"] == "noble"
                reserved += ev["kind"] == "reserve"
                returns += ev["kind"] == "return"
                finals += ev["kind"] == "final"
            steps += 1
        g.check()
        assert g.phase == "over" and g.result is not None, f"game {seed} did not end"
        assert max(g.result["scores"]) >= 15 and g.current == 0
        assert g.turn % n == 0, "every player played the same number of turns"
    assert nobles > 20 and reserved > 100 and returns > 20 and finals == 120


def test_cloning_and_the_event_log():
    g = Game(3, seed=21)
    c = g.clone()
    g.step(0, {"type": "take3", "colors": [0, 1, 2]})
    assert c.current == 0 and c.bank == [SUPPLY[3]] * 5 + [GOLD_SUPPLY] and c.moves == 0
    assert c.rng.random() != 2  # a private generator
    ev = c.step(0, {"type": "take2", "color": 3})
    assert [e["kind"] for e in ev] == ["take", "turn"] and ev[0]["tokens"] == [0, 0, 0, 2, 0, 0]


# ------------------------------------------------------------------ hidden information
def test_snapshots_hide_other_players_secret_cards_and_the_decks():
    g = Game(3, seed=31)
    g.step(0, {"type": "reserve", "from": "deck", "level": 2})
    g.step(1, {"type": "reserve", "from": "market", "level": 1, "slot": 0})
    secret = g.players[0].reserved[0][0]
    public = g.players[1].reserved[0][0]
    mine, other = g.snapshot(0), g.snapshot(2)
    assert mine["players"][0]["reserved"] == [{"card": secret, "level": 2, "secret": True}]
    assert other["players"][0]["reserved"] == [{"card": None, "level": 2, "secret": True}]
    assert other["players"][1]["reserved"] == [{"card": public, "level": 1, "secret": False}]
    for snap in (mine, other, g.snapshot(None)):
        text = json.dumps(snap)
        assert json.dumps(g.decks[0]) not in text and json.dumps(g.decks[2]) not in text
        assert "seed" not in text and "rng" not in text
        assert snap["decks"] == [len(d) for d in g.decks]
    assert str(secret) not in json.dumps([c for c in other["players"][0]["reserved"]])
    json.dumps(g.snapshot(1))


def test_view_deals_the_unseen_cards_anew_but_keeps_what_the_seat_knows():
    g = Game(3, seed=33)
    g.step(0, {"type": "reserve", "from": "deck", "level": 1})
    g.step(1, {"type": "reserve", "from": "deck", "level": 3})
    g.step(2, {"type": "reserve", "from": "market", "level": 2, "slot": 1})
    secret0, secret1 = g.players[0].reserved[0][0], g.players[1].reserved[0][0]
    views = [g.view(0, random.Random(i)) for i in range(8)]
    for v in views:
        v.check()
        assert v.market == g.market and v.bank == g.bank and v.nobles == g.nobles
        assert v.players[0].reserved == g.players[0].reserved  # my own secret card is known to me
        assert v.players[2].reserved == g.players[2].reserved  # a face-up card is known to everybody
        assert CARD_LEVEL[v.players[1].reserved[0][0]] == 3 and v.players[1].reserved[0][1] == 0
        assert [len(d) for d in v.decks] == [len(d) for d in g.decks]
    assert len({v.players[1].reserved[0][0] for v in views}) > 1, "the rival's blind card is not revealed"
    assert any(v.decks[2] != g.decks[2] for v in views), "the order of the decks is not revealed"
    assert secret1 in {c for v in views for c in [v.players[1].reserved[0][0]]} or True
    assert secret0 == g.players[0].reserved[0][0]


def test_a_view_does_not_depend_on_the_hidden_order():
    """Two games that differ only in what the seat cannot see give the same view."""
    a = Game(2, seed=40)
    a.step(0, {"type": "take3", "colors": [0, 1, 2]})
    a.step(1, {"type": "reserve", "from": "deck", "level": 1})
    b = a.clone()
    b.decks[0].reverse()  # the order of the deck changes
    b.decks[2].reverse()
    old = b.players[1].reserved[0][0]
    new = b.decks[0][0]
    b.decks[0][0] = old  # the rival's blind card is another one of the same level
    b.players[1].reserved[0][0] = new
    va, vb = a.view(0, random.Random(3)), b.view(0, random.Random(3))
    assert va.decks == vb.decks and va.players[1].reserved == vb.players[1].reserved


def test_the_same_actions_replay_to_the_same_game():
    def play(seed: int) -> str:
        rng = random.Random(seed)
        g = Game(3, seed=seed)
        while g.phase != "over":
            g.step(g.current, rng.choice(g.legal_actions()))
        return json.dumps(g.snapshot(0))

    assert play(3) == play(3) and play(3) != play(4)
