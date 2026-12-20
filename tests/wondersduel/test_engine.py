"""The rules engine: setup, the Wonder draft, costs and trading, every kind of action, military, science, Progress,
Wonders, Guilds, Ages, scoring and the invariants over many random games. One test per rule of the rulebook."""

from __future__ import annotations

import copy
import random

import pytest
from wd_helpers import answer, build, discard, give, own_wonders, serve, started, tokens, wonder

from wondersduel.game.data import AGE_CARDS, CARDS, GUILDS, LAYOUTS, TOKENS, WONDERS
from wondersduel.game.engine import Game, IllegalMove


def state_of(g: Game) -> dict:
    d = {k: v for k, v in g.__dict__.items() if k not in ("events", "_city")}
    return copy.deepcopy(d)


# ------------------------------------------------------------------ setup and the draft
def test_setup_follows_the_rulebook():
    g = Game(1)
    assert g.coins == [7, 7] and g.pawn == 0 and sorted(g.mil_left) == [(0, 2), (0, 5), (1, 2), (1, 5)]
    assert len(g.board_tokens) == 5 and len(g.box_tokens) == 5
    assert {len(g.decks[a]) for a in (1, 2, 3)} == {20}
    assert sum(1 for c in g.decks[3] if CARDS[c].color == "purple") == 3  # three random Guilds join Age III
    assert len(g.box_cards) == 3 * 3 + 4  # three cards of each Age and the four Guilds not used
    assert g.phase == "draft" and len(g.offer) == 4 and g.pending["seat"] == 0
    g.check()


def test_wonder_draft_order_and_forced_picks():
    g = Game(2)
    order = []
    while g.phase == "draft":
        order.append((g.pending["seat"], len(g.pending["options"])))
        g.step(g.pending["seat"], {"type": "pick_wonder", "wonder": g.pending["options"][0]})
    # first player chooses 1 of 4; second chooses 2 (of 3, then of 2); the first takes the last one; then the reverse
    assert order == [(0, 4), (1, 3), (1, 2), (1, 4), (0, 3), (0, 2)]
    assert [len(w) for w in g.wonders] == [4, 4] and g.phase == "play" and g.age == 1 and g.current == 0
    assert len(g.slot_card) == 20
    g.check()


def test_second_draft_round_shows_four_new_wonders():
    g = Game(3)
    first_round = set(g.offer)
    for _ in range(3):
        g.step(g.pending["seat"], {"type": "pick_wonder", "wonder": g.pending["options"][0]})
    assert set(g.offer) and not set(g.offer) & first_round and len(g.offer) == 4


def test_draft_rejects_a_wonder_that_is_not_offered():
    g = Game(4)
    absent = next(w for w in WONDERS if w not in g.offer)
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "pick_wonder", "wonder": absent})
    with pytest.raises(IllegalMove):
        g.step(1, {"type": "pick_wonder", "wonder": g.offer[0]})


# ------------------------------------------------------------------ the structure
def test_only_uncovered_cards_can_be_taken_and_freed_cards_turn_up():
    g = started()
    assert g.accessible() == [14, 15, 16, 17, 18, 19]  # the bottom row of Age I
    hidden = 9  # the first face-down card: covered by slots 14 and 15
    assert not g.slot_up[hidden]
    discard_slot(g, 14)
    assert not g.slot_up[hidden]
    g.current = 1
    ev = discard_slot(g, 15)
    assert g.slot_up[hidden] and any(e["kind"] == "reveal" and hidden in e["slots"] for e in ev)
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "discard", "card": g.slot_card[0]})  # covered


def discard_slot(g: Game, slot: int) -> list:
    return g.step(g.current, {"type": "discard", "card": g.slot_card[slot]})


def test_turns_alternate_and_only_the_current_player_acts():
    g = started()
    cid = g.slot_card[14]
    with pytest.raises(IllegalMove):
        g.step(1, {"type": "discard", "card": cid})
    g.step(0, {"type": "discard", "card": cid})
    assert g.current == 1


def test_an_illegal_move_leaves_the_game_untouched():
    g = started()
    before = state_of(g)
    for bad in (
        {"type": "build", "card": "nonsense"},
        {"type": "wonder", "card": g.slot_card[14], "wonder": "sphinx"},
        {"type": "fly"},
    ):
        with pytest.raises(IllegalMove):
            g.step(0, bad)
    assert state_of(g) == before


# ------------------------------------------------------------------ costs and trading
def test_a_missing_resource_costs_two_plus_what_the_opponent_produces():
    g = started()
    build_free = build(g, "baths")  # needs 1 stone, produced by nobody
    assert build_free[0]["paid"] == 2 and g.coins[0] == 5
    g = started()
    give(g, 1, "quarry", "quarry")  # the opponent makes 2 stones: now 4 each
    assert g.building_cost(0, "baths") == (4, 4, False)


def test_rulebook_examples_of_trading():
    g = started()
    g.coins = [20, 20]
    give(g, 1, "clay_pool")
    give(g, 0, "quarry", "quarry")
    assert g.building_cost(0, "fortifications")[:2] == (5, 5)  # 2 stone own; clay 2+1; papyrus 2
    g = started()
    g.coins[0] = 20
    give(g, 1, "quarry", "stone_pit")
    assert g.building_cost(0, "aqueduct")[0] == 12  # three stones at 2+2
    g = started()
    g.coins[0] = 20
    give(g, 1, "glassworks")
    assert g.building_cost(0, "caravansery")[0] == 7  # 2 coins + glass 3 + papyrus 2


def test_own_production_is_free_and_never_used_up():
    g = started()
    give(g, 0, "quarry")
    assert g.building_cost(0, "baths")[0] == 0
    build(g, "baths")
    assert g.coins[0] == 7
    assert g.building_cost(0, "baths")[0] == 0  # still produced next turn


def test_reserves_fix_the_price_to_one_coin():
    g = started()
    give(g, 1, "quarry", "quarry", "quarry")
    give(g, 0, "stone_reserve")
    assert g.price(0, "s") == 1 and g.price(0, "c") == 2
    give(g, 0, "customs_house")
    assert g.price(0, "g") == 1 and g.price(0, "p") == 1


def test_yellow_and_wonder_production_does_not_raise_the_opponents_prices():
    g = started()
    give(g, 1, "forum", "caravansery")
    own_wonders(g, 1, "great_lighthouse", "piraeus", built=("great_lighthouse", "piraeus"))
    assert all(g.price(0, r) == 2 for r in "cwsgp")
    give(g, 1, "sawmill")  # a brown card does
    assert g.price(0, "w") == 4


def test_choice_production_covers_one_unit_where_it_saves_most():
    g = started()
    give(g, 0, "forum")  # glass or papyrus each turn
    give(g, 1, "glassworks", "glassworks")  # glass costs 4, papyrus 2
    g.coins[0] = 20
    assert g.building_cost(0, "caravansery")[:2] == (2 + 2, 2)  # the Forum makes the dear glass; papyrus is bought


def test_chaining_makes_a_card_free_and_a_missing_symbol_does_not():
    g = started(age=2)
    g.coins[0] = 0
    assert g.building_cost(0, "aqueduct") is None
    give(g, 0, "baths")
    assert g.building_cost(0, "aqueduct") == (0, 0, True)
    ev = build(g, "aqueduct")
    assert ev[0]["chain"] and g.coins[0] == 0


def test_cards_with_coins_and_resources_pay_both():
    g = started()
    g.coins[0] = 7
    assert g.building_cost(0, "caravansery")[:2] == (6, 4)


def test_masonry_and_architecture_take_two_resources_off():
    g = started()
    g.coins[0] = 30
    tokens(g, 0, "masonry")
    assert g.building_cost(0, "tribunal")[0] == 2  # 2 wood + 1 glass: two of the three units are free
    assert g.building_cost(0, "theater")[0] == 0 and g.building_cost(0, "fortifications")[0] == 8  # not blue: no rebate
    tokens(g, 0, "architecture")
    assert g.wonder_cost(0, "pyramids")[0] == 4  # 3 stone + 1 papyrus (8) less two units


def test_costs_tell_the_price_also_of_what_cannot_be_afforded():
    g = started()
    g.coins[0] = 0
    rows = g.costs(0)
    assert rows
    for row in rows:
        assert row["price"] == g.building_price(0, row["card"])[0]
        assert (row["build"] is None) == (row["price"] > 0 and not row["chain"])
        for wid, pay in row["wonders"].items():
            assert row["wonder_prices"][wid] == g.wonder_price(0, wid)
            assert (pay is None) == (row["wonder_prices"][wid] > 0)
    g.coins[0] = 99
    assert all(pay == row["wonder_prices"][w] for row in g.costs(0) for w, pay in row["wonders"].items())


def test_what_cannot_be_paid_is_not_a_legal_move():
    g = started()
    g.coins[0] = 1
    serve(g, "palace")
    assert {"type": "build", "card": "palace"} not in g.legal_actions(0)
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "build", "card": "palace"})


def test_trade_money_goes_to_the_bank_and_to_economy():
    g = started()
    tokens(g, 1, "economy")
    c1 = g.coins[1]
    build(g, "baths")
    assert g.coins[0] == 5 and g.coins[1] == c1 + 2
    g = started()
    tokens(g, 1, "economy")
    build(g, "palisade")  # a coin cost is not trade
    assert g.coins[1] == 7


# ------------------------------------------------------------------ the three ways to play a card
def test_discarding_gives_two_coins_plus_one_per_yellow_card():
    g = started()
    give(g, 0, "tavern", "stone_reserve")
    ev = discard(g, "lumber_yard")
    assert ev[0]["gain"] == 4 and g.coins[0] == 11 and g.discard == ["lumber_yard"]


def test_building_a_wonder_pays_the_wonders_cost_not_the_cards():
    g = started()
    own_wonders(g, 0, "colossus", "sphinx")
    g.coins[0] = 20
    ev = wonder(g, "palace", "colossus")  # the card is irrelevant: 3 clay + 1 glass at 2 each
    assert ev[0]["paid"] == 8 and g.coins[0] == 12 and g.built == {"colossus": "palace"}
    assert "palace" not in g.cards[0] and g.pawn == 2


def test_only_seven_wonders_are_built_and_the_last_goes_back_to_the_box():
    g = started()
    own_wonders(g, 0, "colossus", "sphinx", "pyramids", "piraeus")
    own_wonders(g, 1, "mausoleum", "great_library", "hanging_gardens", "appian_way")
    g.built.update(
        {w: "lumber_yard" for w in ("sphinx", "pyramids", "piraeus", "mausoleum", "great_library", "hanging_gardens")}
    )
    g.coins[0] = 30
    ev = wonder(g, "quarry", "colossus")
    assert len(g.built) == 7 and g.wonder_box == ["appian_way"] and [w for w in g.wonders[1] if w not in g.built] == []
    assert any(e["kind"] == "wonder_box" for e in ev)
    assert not [a for a in g.legal_actions(g.current) if a["type"] == "wonder"]


# ------------------------------------------------------------------ military
def test_shields_move_the_pawn_towards_the_opponent_and_loot_when_a_zone_is_entered():
    g = started(age=2)
    g.coins = [7, 9]
    give(g, 0, "stable")  # irrelevant
    g.coins[0] = 20
    build(g, "archery_range")  # 2 shields: pawn 2, no token yet
    assert g.pawn == 2 and g.coins[1] == 9
    g.current = 0
    g.coins[0] = 20
    ev = build(g, "walls")  # 2 shields: pawn 4: enters the zone of the 2-coin token on seat 1's side
    assert g.pawn == 4 and g.coins[1] == 7 and (1, 2) not in g.mil_left
    assert next(e for e in ev if e["kind"] == "loot")["lost"] == 2
    g.current = 1
    g.coins[1] = 20
    build(g, "barracks")  # seat 1 pushes back: pawn 3, no second looting
    assert g.pawn == 3


def test_a_looting_token_is_used_once_and_takes_what_is_there():
    g = started()
    g.pawn = 5
    g.coins[1] = 3
    g.current = 0
    g.coins[0] = 20
    serve(g, "guard_tower")
    g.step(0, {"type": "build", "card": "guard_tower"})  # pawn 6: the 5-coin token
    assert g.coins[1] == 0 and (1, 5) not in g.mil_left
    g.pawn = 5
    g.current = 0
    build(g, "garrison")
    assert g.pawn == 6 and g.coins[1] == 0  # nothing left to loot, no second token


def test_the_second_player_pushes_the_pawn_the_other_way():
    g = started()
    g.current = 1
    build(g, "guard_tower")
    assert g.pawn == -1


def test_reaching_the_capital_wins_at_once():
    g = started(age=3)
    g.pawn = 7
    g.coins[0] = 50
    build(g, "arsenal")  # 3 shields: 7 -> 9
    assert g.over and g.winner == 0 and "military" in g.win_reason and g.phase == "over"
    assert g.legal_actions(0) == [] and g.legal_actions(1) == []


def test_strategy_adds_a_shield_to_cards_but_not_to_wonders():
    g = started(age=2)
    tokens(g, 0, "strategy")
    g.coins[0] = 20
    build(g, "walls")
    assert g.pawn == 3
    g.current = 0
    own_wonders(g, 0, "colossus")
    g.coins[0] = 30
    wonder(g, "quarry", "colossus")
    assert g.pawn == 5


def test_military_points_by_zone_at_the_end():
    g = started()
    for pawn, pts in [(0, 0), (1, 2), (2, 2), (3, 5), (5, 5), (6, 10), (8, 10)]:
        g.pawn = pawn
        assert g.military_points(0) == pts and g.military_points(1) == 0
        g.pawn = -pawn
        assert g.military_points(1) == pts and g.military_points(0) == 0


# ------------------------------------------------------------------ science and Progress tokens
def test_a_pair_of_symbols_earns_a_progress_token_from_the_board():
    g = started(age=2)
    give(g, 0, "workshop")  # set square
    g.coins[0] = 20
    build(g, "laboratory")  # the second set square
    assert g.pending and g.pending["kind"] == "progress" and g.pending["seat"] == 0
    assert sorted(g.pending["options"]) == sorted(g.board_tokens)
    tok = g.pending["options"][0]
    answer(g, "pick_token", token=tok)
    assert g.tokens[0] == [tok] and tok not in g.board_tokens and len(g.board_tokens) == 4
    assert g.current == 1 and g.pending is None
    # a third symbol of the same kind is no new pair
    g.current = 0
    g.coins[0] = 20
    give(g, 0, "workshop")
    assert g.pending is None


def test_six_different_symbols_win_and_law_counts_as_one():
    g = started(age=3)
    give(g, 0, "workshop", "apothecary", "scriptorium", "pharmacist")
    tokens(g, 0, "law")
    assert len(g.city(0).science) == 5
    g.coins[0] = 30
    build(g, "academy")  # sundial: the sixth
    assert g.over and g.winner == 0 and "scientific" in g.win_reason


def test_the_last_progress_token_is_taken_without_asking_and_none_left_means_no_prompt():
    g = started(age=2)
    g.board_tokens = ["law"]
    give(g, 0, "workshop")
    g.coins[0] = 20
    build(g, "laboratory")
    assert g.pending is None and g.tokens[0] == ["law"] and g.board_tokens == []
    g = started(age=2)
    g.board_tokens = []
    give(g, 0, "workshop")
    g.coins[0] = 20
    build(g, "laboratory")
    assert g.pending is None and g.tokens[0] == []


def test_agriculture_urbanism_and_their_coins():
    g = started(age=2)
    g.board_tokens = ["agriculture", "urbanism", "law"]
    give(g, 0, "workshop")
    g.coins[0] = 20
    build(g, "laboratory")
    answer(g, "pick_token", token="agriculture")
    assert g.coins[0] == 20 - 6 + 6  # the Laboratory: 1 wood + 2 glass bought at 2 each, then 6 coins from the bank
    assert g.score(0)["progress"] == 4
    g = started(age=2)
    tokens(g, 0, "urbanism")
    give(g, 0, "baths")
    g.coins[0] = 10
    build(g, "aqueduct")  # free by chaining: 4 coins
    assert g.coins[0] == 14


def test_taking_urbanism_gives_six_coins_straight_away():
    g = started(age=2)
    g.board_tokens = ["urbanism", "law"]
    give(g, 0, "workshop")
    g.coins[0] = 20
    build(g, "laboratory")
    before = g.coins[0]
    answer(g, "pick_token", token="urbanism")
    assert g.coins[0] == before + 6


def test_mathematics_philosophy_and_coins_count_at_the_end():
    g = started()
    tokens(g, 0, "mathematics", "philosophy", "law")
    g.coins[0] = 10
    s = g.score(0)
    assert s["progress"] == 7 + 3 * 3 and s["coins"] == 3


def test_theology_makes_every_new_wonder_play_again():
    g = started()
    tokens(g, 0, "theology")
    own_wonders(g, 0, "colossus", "pyramids")
    g.coins[0] = 40
    wonder(g, "quarry", "colossus")  # has no replay of its own
    assert g.current == 0 and g.again is False
    wonder(g, "stone_pit", "pyramids")
    assert g.current == 0


# ------------------------------------------------------------------ Wonders
def test_appian_way_takes_three_coins_from_the_opponent_and_plays_again():
    g = started()
    own_wonders(g, 0, "appian_way")
    g.coins = [30, 2]
    wonder(g, "quarry", "appian_way")
    assert g.coins[1] == 0 and g.current == 0  # the opponent had only 2 to lose; the Wonder plays again
    assert g.coins[0] == 30 - 10 + 3  # five resources bought at 2 each, 3 coins from the bank
    g.coins = [30, 5]
    own_wonders(g, 0, "temple_of_artemis")
    wonder(g, "stone_pit", "temple_of_artemis")
    assert g.coins[0] == 30 - 8 + 12 and g.current == 0  # four resources, then 12 coins from the bank


def test_hanging_gardens_sphinx_and_piraeus_play_again():
    for wid in ("hanging_gardens", "sphinx", "piraeus"):
        g = started()
        own_wonders(g, 0, wid)
        g.coins[0] = 40
        wonder(g, "quarry", wid)
        assert g.current == 0, wid


def test_a_replay_effect_at_the_end_of_an_age_is_lost():
    g = started()
    own_wonders(g, 0, "sphinx")
    g.coins[0] = 40
    for i in range(20):
        g.slot_card[i] = None
    g.slot_card[19] = "quarry"
    g.slot_up[19] = True
    wonder(g, "quarry", "sphinx")
    # Age II is laid out; the player who played the last card (pawn in the middle) chooses who opens it, and the
    # Sphinx's second turn is gone
    assert g.age == 2 and g.pending["kind"] == "first" and g.pending["seat"] == 0 and g.current == 0


def test_circus_maximus_and_zeus_discard_an_opponents_card_of_the_right_colour():
    g = started()
    own_wonders(g, 0, "circus_maximus", "statue_of_zeus")
    give(g, 1, "glassworks", "press", "quarry", "lumber_yard")
    g.coins[0] = 60
    wonder(g, "baths", "circus_maximus")
    assert g.pending["kind"] == "destroy" and sorted(g.pending["options"]) == ["glassworks", "press"]
    answer(g, "pick_destroy", card="press")
    assert "press" not in g.cards[1] and g.discard[-1] == "press" and g.pawn == 1 and g.current == 1
    g.current = 0
    wonder(g, "altar", "statue_of_zeus")
    assert sorted(g.pending["options"]) == ["lumber_yard", "quarry"]
    answer(g, "pick_destroy", card="quarry")
    assert g.cards[1].count("quarry") == 0


def test_a_wonder_that_finds_nothing_to_discard_just_skips_it_and_one_choice_is_automatic():
    g = started()
    own_wonders(g, 0, "circus_maximus")
    g.coins[0] = 60
    wonder(g, "baths", "circus_maximus")
    assert g.pending is None and g.current == 1
    g = started()
    own_wonders(g, 0, "circus_maximus")
    give(g, 1, "press")
    g.coins[0] = 60
    wonder(g, "baths", "circus_maximus")
    assert g.pending is None and "press" not in g.cards[1]


def test_destroying_a_producer_lowers_the_opponents_ability_to_build():
    g = started()
    own_wonders(g, 0, "circus_maximus")
    give(g, 1, "press")
    g.coins[0] = 60
    assert g.city(1).fixed == {"p": 1}
    wonder(g, "baths", "circus_maximus")
    assert g.city(1).fixed == {}


def test_mausoleum_builds_a_discarded_card_for_free_and_ignores_the_setup_box():
    g = started()
    own_wonders(g, 0, "mausoleum")
    g.discard = ["glassworks", "quarry"]
    g.coins[0] = 60
    box = list(g.box_cards)
    wonder(g, "baths", "mausoleum")
    assert g.pending["kind"] == "revive" and sorted(g.pending["options"]) == ["glassworks", "quarry"]
    assert not set(box) & set(g.pending["options"])
    c = g.coins[0]
    answer(g, "pick_revive", card="quarry")
    assert "quarry" in g.cards[0] and g.coins[0] == c and g.discard == ["glassworks"]
    assert g.current == 1


def test_mausoleum_can_start_a_chain_of_effects():
    g = started()
    own_wonders(g, 0, "mausoleum")
    give(g, 0, "workshop")
    g.discard = ["laboratory", "quarry"]
    g.coins[0] = 60
    wonder(g, "baths", "mausoleum")
    answer(g, "pick_revive", card="laboratory")  # the second set square: a pair
    assert g.pending and g.pending["kind"] == "progress"


def test_great_library_draws_three_set_aside_tokens_and_only_the_player_sees_them():
    g = started()
    own_wonders(g, 0, "great_library")
    g.coins[0] = 60
    aside = list(g.box_tokens)
    wonder(g, "baths", "great_library")
    p = g.pending
    assert p["kind"] == "progress" and p["source"] == "library" and p["options"] == aside[:3]
    assert g.snapshot(0)["pending"]["options"] == aside[:3] and g.snapshot(1)["pending"]["options"] == []
    answer(g, "pick_token", token=aside[1])
    assert g.tokens[0] == [aside[1]] and len(g.board_tokens) == 5 and g.box_tokens == aside[3:]


def test_great_lighthouse_and_piraeus_produce_a_choice_for_cheaper_building():
    g = started()
    own_wonders(g, 0, "great_lighthouse", "piraeus", built=("great_lighthouse", "piraeus"))
    assert g.building_cost(0, "baths")[0] == 0  # stone from the Lighthouse
    assert g.building_cost(0, "apothecary")[0] == 0  # glass from Piraeus


# ------------------------------------------------------------------ cards that pay out
def test_yellow_cards_pay_coins_when_built():
    g = started()
    g.coins[0] = 0
    build(g, "tavern")
    assert g.coins[0] == 4
    g = started(age=3)
    give(g, 0, "lumber_yard", "clay_pool")  # two brown cards
    g.coins[0] = 20
    ev = build(g, "port")  # 2 coins per brown card
    assert g.coins[0] == 20 - ev[0]["paid"] + 4
    g = started(age=3)
    give(g, 0, "stone_reserve", "tavern")
    g.coins[0] = 50
    ev = build(g, "lighthouse")  # 1 coin per yellow card, itself included
    assert g.coins[0] == 50 - ev[0]["paid"] + 3


def test_each_coin_card_counts_what_the_rulebook_says():
    cases = [
        ("chamber_of_commerce", ["glassworks", "press"], 6),  # 3 per grey card
        ("armory", ["stable", "garrison", "palisade"], 3),  # 1 per red card
        ("arena", [], 0),
    ]
    for card, owned, expected_gain in cases:
        g = started(age=3)
        give(g, 0, *owned)
        g.coins[0] = 40
        before = g.coins[0]
        ev = build(g, card)
        paid = ev[0]["paid"]
        assert g.coins[0] == before - paid + expected_gain, card
    g = started(age=3)
    own_wonders(g, 0, "colossus", "sphinx", built=("colossus", "sphinx"))
    give(g, 0, "baths")
    g.coins[0] = 40
    before = g.coins[0]
    ev = build(g, "arena")  # chained by Baths? no: pays; 2 coins per Wonder
    assert g.coins[0] == before - ev[0]["paid"] + 4


def test_guilds_pay_coins_now_and_points_at_the_end_for_the_best_city():
    g = started(age=3)
    give(g, 0, "workshop", "apothecary")
    give(g, 1, "scriptorium", "pharmacist", "laboratory")  # the opponent has the most green cards
    g.coins[0] = 40
    before = g.coins[0]
    ev = build(g, "scientists_guild")
    assert g.coins[0] == before - ev[0]["paid"] + 3
    assert g.score(0)["purple"] == 3  # 1 point per green card in the city that has the most
    g = started(age=3)
    give(g, 0, "scientists_guild")
    own_wonders(g, 1, "colossus", "sphinx", "pyramids", built=("colossus", "sphinx", "pyramids"))
    give(g, 0, "builders_guild")
    assert g.score(0)["purple"] == 3 * 2 + 0  # builders: 2 per Wonder in the city with most; scientists: none green
    g.coins = [9, 30]
    give(g, 0, "moneylenders_guild")
    assert g.score(0)["purple"] == 6 + 10  # richest city has 30 coins: 10 points


def test_shipowners_use_one_city_for_both_colours():
    g = started(age=3)
    give(g, 0, "lumber_yard", "glassworks")
    give(g, 1, "quarry", "press", "clay_pool", "sawmill")
    g.coins[0] = 40
    before = g.coins[0]
    ev = build(g, "shipowners_guild")
    assert g.coins[0] == before - ev[0]["paid"] + 4


# ------------------------------------------------------------------ Ages and the end
def clear_to_last_card(g: Game, keep: str = "quarry") -> None:
    for i in range(20):
        g.slot_card[i] = None
    g.slot_card[19] = keep
    g.slot_up[19] = True


@pytest.mark.parametrize(("pawn", "chooser"), [(2, 1), (-3, 0), (0, 0)])
def test_the_weaker_military_chooses_who_opens_the_next_age(pawn, chooser):
    g = started()
    g.pawn = pawn
    clear_to_last_card(g)
    g.current = 0
    discard(g, "quarry")  # seat 0 plays the last card
    assert g.age == 2 and len(g.slot_card) == 20
    assert g.pending == {"kind": "first", "seat": chooser, "options": [0, 1]}
    assert g.legal_actions(1 - chooser) == []
    answer(g, "choose_first", seat=1)
    assert g.current == 1 and g.pending is None


def test_at_the_end_of_age_three_the_game_is_scored():
    g = started(age=3)
    clear_to_last_card(g, "obelisk")
    give(g, 0, "temple", "altar")
    g.coins = [0, 0]
    g.current = 1
    discard(g, "obelisk")
    assert g.over and g.winner == 0 and g.phase == "over"
    assert g.score(0)["blue"] == 7  # temple 4 + altar 3


def test_ties_go_to_the_most_civilian_points_and_then_are_shared():
    g = started(age=3)
    clear_to_last_card(g)
    give(g, 0, "theater")  # 3 blue points
    own_wonders(g, 1, "pyramids", built=("pyramids",))
    g.cards[1] = []
    g.wonders[1] = ["pyramids"]
    g.pawn = 0
    g.coins = [0, 0]
    # seat 1 has 9 from the Pyramids, seat 0 has 3 + 6 from the Gardens
    give(g, 0, "gardens")
    g.current = 0
    discard(g, "quarry")
    assert g.over and g.winner == 0 and "civilian" in g.win_reason
    g = started(age=3)
    clear_to_last_card(g)
    g.coins = [0, 0]
    g.current = 0
    g.coins[0] = -2  # the discard brings it to nothing: the cities are exactly level
    g.coins[0] = 0
    g.discard_gain = lambda seat: 0  # type: ignore[method-assign]
    discard(g, "quarry")
    assert g.over and g.winner is None and "shared" in g.win_reason


def test_coins_score_one_point_per_three_and_progress_scores():
    g = started()
    g.coins = [8, 2]
    assert g.score(0)["coins"] == 2 and g.score(1)["coins"] == 0


# ------------------------------------------------------------------ hidden information
def test_snapshots_hide_face_down_cards_and_set_aside_things():
    g = started()
    s = g.snapshot(0)
    hidden = [sl for sl in s["slots"] if sl["present"] and sl["card"] is None]
    assert len(hidden) == 8 and all(not sl["free"] for sl in hidden)
    assert all(sl["card"] for sl in s["slots"] if sl["present"] and sl["card"] is not None)
    text = repr(s)
    for c in g.box_cards:
        assert f"'{c}'" not in text
    for a in (2, 3):
        for c in g.decks[a]:
            assert f"'{c}'" not in text
    for t in g.box_tokens:
        assert f"'{t}'" not in repr({k: v for k, v in s.items() if k not in ("tokens", "board_tokens")})
    assert s["box_tokens"] == 5 and "wonder_stock" not in s


def test_a_view_keeps_everything_visible_and_deals_the_hidden_again():
    g = started()
    for _ in range(5):
        g.step(g.current, random.Random(g.turn).choice(g.legal_actions(g.current)))
    v1 = g.view(0, random.Random(1))
    v2 = g.view(0, random.Random(2))
    for i, (c, up) in enumerate(zip(g.slot_card, g.slot_up, strict=True)):
        if up:
            assert v1.slot_card[i] == c == v2.slot_card[i]
    assert v1.cards == g.cards and v1.coins == g.coins and v1.discard == g.discard
    assert v1.slot_card != v2.slot_card or v1.decks != v2.decks
    v1.check()
    v2.check()
    assert {(a["type"], a.get("card")) for a in v1.legal_actions(g.current)} >= {
        (a["type"], a.get("card")) for a in g.legal_actions(g.current) if a["type"] == "discard"
    }
    # playing the copy never touches the real game
    before = state_of(g)
    v1.step(v1.current, v1.legal_actions(v1.current)[0])
    assert state_of(g) == before


def test_a_view_deals_each_card_exactly_once():
    g = started()
    v = g.view(1, random.Random(9))
    v.check()
    assert sorted(v.board_tokens + v.box_tokens + v.tokens[0] + v.tokens[1]) == sorted(TOKENS)


# ------------------------------------------------------------------ whole games
@pytest.mark.parametrize("seed", range(40))
def test_random_games_keep_every_invariant(seed):
    g = Game(seed)
    rng = random.Random(seed)
    steps = 0
    while not g.over:
        seat = g.pending["seat"] if g.pending else g.current
        acts = g.legal_actions(seat)
        assert acts and g.legal_actions(1 - seat) == []
        g.step(seat, rng.choice(acts))
        g.check()
        steps += 1
        assert steps < 400
    assert g.phase == "over" and (g.winner in (0, 1) or "shared" in g.win_reason)


def test_the_same_seed_and_moves_give_the_same_game():
    def play(seed):
        g = Game(seed)
        rng = random.Random(7)
        while not g.over:
            seat = g.pending["seat"] if g.pending else g.current
            g.step(seat, rng.choice(g.legal_actions(seat)))
        return g.winner, g.score(0), g.score(1), g.turn

    assert play(5) == play(5)


def test_all_cards_of_the_three_ages_come_up_over_many_games():
    seen = set()
    for seed in range(12):
        g = Game(seed)
        for a in (1, 2, 3):
            seen.update(g.decks[a])
    assert seen == set(CARDS)
    assert set(GUILDS) <= seen and set(AGE_CARDS[1]) <= seen and len(LAYOUTS) == 3
