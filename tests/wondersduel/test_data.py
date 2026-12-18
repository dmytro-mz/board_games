"""The component lists: counts, costs and symbols as printed in the rulebook."""

from __future__ import annotations

from collections import Counter

from wondersduel.game.data import (
    AGE_CARDS,
    CARDS,
    CHAINS,
    GUILDS,
    LAYOUTS,
    SCIENCES,
    TOKENS,
    WONDERS,
    catalogue,
)


def test_card_counts_follow_the_rulebook():
    assert {a: len(c) for a, c in AGE_CARDS.items()} == {1: 23, 2: 23, 3: 20}
    assert len(GUILDS) == 7 and len(CARDS) == 73
    by_age = {a: Counter(CARDS[c].color for c in ids) for a, ids in AGE_CARDS.items()}
    assert by_age[1] == {"brown": 6, "grey": 2, "red": 4, "green": 4, "blue": 3, "yellow": 4}
    assert by_age[2] == {"brown": 3, "grey": 2, "red": 5, "green": 4, "blue": 5, "yellow": 4}
    assert by_age[3] == {"red": 5, "green": 4, "blue": 6, "yellow": 5}  # no brown or grey in Age III


def test_every_chaining_symbol_is_given_once_and_asked_for_once():
    gives = Counter(c.gives for c in CARDS.values() if c.gives)
    needs = Counter(c.needs for c in CARDS.values() if c.needs)
    assert set(gives) == set(needs) == set(CHAINS) and len(CHAINS) == 17
    assert all(n == 1 for n in gives.values()) and all(n == 1 for n in needs.values())
    for c in CARDS.values():  # a card is only free through a building of an earlier Age
        if c.needs:
            giver = next(x for x in CARDS.values() if x.gives == c.needs)
            assert giver.age < c.age, (giver.id, c.id)


def test_each_scientific_symbol_is_on_two_cards_and_law_is_a_token():
    sci = Counter(c.science for c in CARDS.values() if c.science)
    assert set(sci) == set(SCIENCES) - {"law"} and all(n == 2 for n in sci.values())
    assert TOKENS["law"].science == "law"


def test_costs_checked_against_the_card_list():
    c = CARDS
    assert (c["lumber_yard"].coins, c["lumber_yard"].cost) == (0, "") and c["stone_pit"].coins == 1
    assert c["baths"].cost == "s" and c["arena"].cost == "csw" and c["arena"].needs == "barrel"
    assert c["horse_breeders"].cost == "cw" and c["horse_breeders"].needs == "horseshoe"
    assert (c["caravansery"].coins, c["caravansery"].cost, c["caravansery"].choice) == (2, "gp", "cws")
    assert (c["forum"].coins, c["forum"].cost, c["forum"].choice) == (3, "c", "gp")
    assert c["courthouse"].coins == 8 and c["courthouse"].shields == 3 and c["palace"].vp == 7
    assert c["scientists_guild"].cost == "ccww" and c["builders_guild"].cost == "sscwg"
    assert WONDERS["pyramids"].cost == "sssp" and WONDERS["pyramids"].vp == 9
    assert WONDERS["great_library"].cost == "wwwgp" and WONDERS["mausoleum"].cost == "ccggp"
    assert len(WONDERS) == 12 and all(2 <= len(w.cost) <= 5 for w in WONDERS.values())


def test_layouts_hold_twenty_cards_and_cover_as_printed():
    for spots in LAYOUTS.values():
        assert len(spots) == 20
    assert [sum(1 for s in LAYOUTS[1] if s.row == r) for r in range(5)] == [2, 3, 4, 5, 6]
    assert [sum(1 for s in LAYOUTS[2] if s.row == r) for r in range(5)] == [6, 5, 4, 3, 2]
    assert [sum(1 for s in LAYOUTS[3] if s.row == r) for r in range(7)] == [2, 3, 4, 2, 4, 3, 2]
    assert [s.up for s in LAYOUTS[1] if s.row in (0, 2, 4)] == [True] * 12
    assert not any(s.up for s in LAYOUTS[1] if s.row in (1, 3))
    # Age I: each card is covered by the two below it, the bottom row by nothing
    assert all(len(s.covered_by) == 2 for s in LAYOUTS[1] if s.row < 4)
    assert all(not s.covered_by for s in LAYOUTS[1] if s.row == 4)
    # Age III: the two cards of the middle row each lie on two of the row above and under two of the row below
    mid = [i for i, s in enumerate(LAYOUTS[3]) if s.row == 3]
    for i in mid:
        assert sum(1 for s in LAYOUTS[3] if i in s.covered_by) == 2 and len(LAYOUTS[3][i].covered_by) == 2


def test_catalogue_is_plain_data():
    import json

    cat = catalogue()
    assert json.loads(json.dumps(cat)) == cat and len(cat["cards"]) == 73
