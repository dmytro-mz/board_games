from __future__ import annotations

import random

import pytest
from lotr_helpers import FELLOWSHIP, SAURON, answer, clear_units, fresh, give, play, serve

from lotrduel.game.data import (
    BONUS_STEPS,
    CARDS,
    CHAPTER_CARDS,
    EDGES,
    LAYOUT,
    NEIGHBOURS,
    REGIONS,
    TILES,
    TOKENS,
    covered_by,
)
from lotrduel.game.engine import Game, IllegalMove


# ------------------------------------------------------------------ the components
def test_components_are_complete():
    assert len(CARDS) == 69
    assert {ch: len(ids) for ch, ids in CHAPTER_CARDS.items()} == {1: 23, 2: 23, 3: 23}
    assert len(TILES) == 7 and len(TOKENS) == 18
    assert len(EDGES) == 10 and set(NEIGHBOURS) == set(REGIONS)
    by = {}
    for c in CARDS.values():
        by[c.color] = by.get(c.color, 0) + 1
    assert by == {"grey": 15, "red": 14, "blue": 14, "green": 12, "yellow": 8, "purple": 6}
    # every Race appears on exactly two Green cards
    races = [c.race for c in CARDS.values() if c.race]
    assert all(races.count(r) == 2 for r in set(races)) and len(set(races)) == 6


def test_every_chaining_symbol_links_a_giver_to_a_taker():
    outs = {c.chain_out for c in CARDS.values() if c.chain_out}
    ins = {c.chain_in for c in CARDS.values() if c.chain_in}
    assert outs == ins and len(outs) == 17
    for c in CARDS.values():
        if c.chain_in:
            giver = next(g for g in CARDS.values() if g.chain_out == c.chain_in)
            assert (giver.chapter < c.chapter and giver.color == c.color) or c.color == giver.color


def test_chapter_layouts_have_twenty_cards_and_a_right_start():
    for ch, layout in LAYOUT.items():
        cover = covered_by(ch)
        assert len(layout) == 20
        free = [i for i, c in enumerate(cover) if not c]
        assert len(free) == (6 if ch == 1 else 2)
        # the first available cards are all face up
        assert all(layout[i][2] for i in free)


def test_setup():
    g = Game(5)
    assert g.coins == [3, 2] and g.current == SAURON and g.chapter == 1
    assert g.units["arnor"] == [2, 0] and g.units["mordor"] == [0, 2]
    assert g.frodo == 14 and g.nazgul == 0
    assert len(g.tile_shown) == 3 and len(g.tile_stack) == 4
    assert len(g.discard) == 3  # three cards of the chapter set aside, face down
    assert all(len(s) == 3 for s in g.stacks.values())
    assert len(g.available()) == 6
    g.check()


def test_same_seed_same_game():
    a, b = Game(9), Game(9)
    assert [s["card"] for s in a.slots] == [s["card"] for s in b.slots] and a.tile_shown == b.tile_shown


# ------------------------------------------------------------------ taking cards
def test_discard_gives_the_coins_of_the_chapter():
    g = fresh()
    cid = g.slots[g.available()[0]]["card"]
    g.step(SAURON, {"type": "discard", "card": cid})
    assert g.coins[SAURON] == 3 and g.current == FELLOWSHIP and g.discard[-1] == cid


def test_a_covered_or_hidden_card_cannot_be_taken():
    g = fresh()
    hidden = next(s["card"] for s in g.slots if not s["up"])
    with pytest.raises(IllegalMove):
        g.step(SAURON, {"type": "discard", "card": hidden})
    before = g.clone().snapshot(SAURON)
    assert g.snapshot(SAURON) == before


def test_taking_a_card_uncovers_and_reveals_the_ones_behind():
    g = fresh()
    first = g.available()
    assert all(g.slots[i]["up"] for i in first)
    hidden_now = sum(not s["up"] for s in g.slots)
    # take cards until a face-down one is uncovered
    while sum(not s["up"] for s in g.slots) == hidden_now:
        cid = g.slots[g.available()[0]]["card"]
        g.step(g.current, {"type": "discard", "card": cid})
    assert sum(not s["up"] for s in g.slots) == hidden_now - 1
    g.check()


def test_play_pays_coin_cost_and_one_coin_per_missing_skill():
    g = fresh()
    g.coins[SAURON] = 5
    play(g, "spiders")  # 1 Coin
    assert g.coins[SAURON] == 4
    g.current = SAURON
    play(g, "dwarves")  # 3 Skills missing: 3 Coins
    assert g.coins[SAURON] == 1


def test_cannot_play_what_you_cannot_pay():
    g = fresh()
    g.coins[SAURON] = 2
    serve(g, "dwarves")
    with pytest.raises(IllegalMove):
        g.step(SAURON, {"type": "play", "card": "dwarves", "chain": False})


def test_skills_pay_and_each_symbol_counts_once():
    g = fresh()
    give(g, SAURON, "dwarf-smith-1", "imrahil-1")
    g.coins[SAURON] = 0
    assert g.card_cost(SAURON, "dwarves") == 1  # S S L: one strength is missing
    give(g, SAURON, "dwarf-smith-2")
    assert g.card_cost(SAURON, "dwarves") == 0
    assert g.card_cost(SAURON, "attack-troll") == 2  # Ruse, Strength, Courage: the Strength is owned
    # one Strength symbol cannot pay two Strength needs
    g2 = fresh()
    give(g2, SAURON, "dwarf-smith-1")
    assert g2.skills_missing(SAURON, ("strength", "strength")) == 1


def test_slash_skills_offer_a_choice_each_turn():
    g = fresh()
    give(g, SAURON, "captains-of-the-west")  # leadership / knowledge
    assert g.skills_missing(SAURON, ("leadership",)) == 0
    assert g.skills_missing(SAURON, ("knowledge",)) == 0
    assert g.skills_missing(SAURON, ("leadership", "knowledge")) == 1
    give(g, SAURON, "ambush")  # ruse / strength / courage
    assert g.skills_missing(SAURON, ("ruse", "knowledge")) == 0
    assert g.skills_missing(SAURON, ("ruse", "strength", "leadership")) == 1


def test_matching_finds_the_best_assignment():
    g = fresh()
    give(g, SAURON, "captains-of-the-west", "archives-1")  # (L/K) and K
    assert g.skills_missing(SAURON, ("leadership", "knowledge")) == 0


def test_elves_skill_token_is_a_wildcard():
    g = fresh()
    g.tokens_owned[SAURON].append("elves:skill_any")
    assert g.skills_missing(SAURON, ("ruse", "strength")) == 1
    assert g.skills_missing(SAURON, ("leadership",)) == 0


def test_chaining_makes_a_card_free():
    g = fresh()
    g.coins[SAURON] = 0
    give(g, SAURON, "orcs")  # bow
    assert g.can_chain(SAURON, "uruk-hai")
    assert not g.can_chain(SAURON, "spearmen")
    serve(g, "uruk-hai")
    assert {"type": "play", "card": "uruk-hai", "chain": True} in g.legal_actions(SAURON)
    assert {"type": "play", "card": "uruk-hai", "chain": False} not in g.legal_actions(SAURON)
    g.step(SAURON, {"type": "play", "card": "uruk-hai", "chain": True})
    assert g.coins[SAURON] == 0


def test_chain_symbol_without_the_giver_is_not_enough():
    g = fresh()
    give(g, SAURON, "fellowship")
    assert not g.can_chain(SAURON, "uruk-hai")


def test_whole_chain_of_symbols():
    g = fresh()
    give(g, SAURON, "balrog")
    assert g.can_chain(SAURON, "archers")
    give(g, SAURON, "archers")
    assert g.can_chain(SAURON, "banners")
    give(g, SAURON, "gollum-cave-2")
    assert g.can_chain(SAURON, "gollum-close-1")  # the fish chain skips chapter 2


# ------------------------------------------------------------------ Units, conflicts, movement
def test_red_card_places_all_units_in_a_chosen_region():
    g = fresh(seat=FELLOWSHIP)
    play(g, "orcs")  # Gondor or Rohan, 1 Unit
    assert g.pending["kind"] == "red_region" and g.pending["options"] == ["gondor", "rohan"]
    answer(g, "rohan")
    assert g.units["rohan"] == [1, 0] and g.current == SAURON


def test_conflict_removes_one_unit_each_until_one_side_is_gone():
    g = fresh(seat=FELLOWSHIP)
    clear_units(g)
    g.units["gondor"] = [0, 2]
    g.units["rohan"] = [3, 0]
    g.coins[FELLOWSHIP] = 9
    play(g, "uruk-hai")  # 2 Units in Gondor or Mordor
    answer(g, "gondor")
    assert g.units["gondor"] == [0, 0]  # 2 vs 2
    g.check_units = None
    g2 = fresh(seat=FELLOWSHIP)
    clear_units(g2)
    g2.units["mordor"] = [0, 1]
    g2.coins[FELLOWSHIP] = 9
    play(g2, "uruk-hai")
    answer(g2, "mordor")
    assert g2.units["mordor"] == [1, 0]  # 2 vs 1: one Unit stays


def test_enemy_fortress_does_not_stop_you_and_both_can_be_present():
    g = fresh(seat=FELLOWSHIP)
    g.fortress["gondor"][SAURON] = True
    play(g, "orcs")
    answer(g, "gondor")
    assert g.units["gondor"] == [1, 0] and g.fortress["gondor"] == [False, True]
    assert "gondor" in g.present(FELLOWSHIP) and "gondor" in g.present(SAURON)


def test_units_are_limited_by_the_supply():
    g = fresh(seat=FELLOWSHIP)
    clear_units(g)
    g.units["lindon"] = [13, 0]
    g.coins[FELLOWSHIP] = 9
    play(g, "uruk-hai")
    answer(g, "gondor")
    assert g.units_on_board(FELLOWSHIP) == 15


def test_purple_card_resolves_in_printed_order_and_moves_are_mandatory():
    g = fresh(seat=FELLOWSHIP)
    g.chapter = 3
    clear_units(g)
    g.units["arnor"] = [1, 0]
    g.units["mordor"] = [0, 1]
    g.coins[FELLOWSHIP] = 9
    g.coins[SAURON] = 2
    play(g, "mountain-army")  # remove 1 enemy Unit, then 2 movements
    assert g.units["mordor"] == [0, 0]  # the only enemy Unit was removed (a single choice is taken automatically)
    assert g.pending["kind"] == "move"
    assert set(g.pending["options"]) == {"arnor>lindon", "arnor>rhovanion", "arnor>enedwaith"}
    answer(g, "arnor>enedwaith")
    assert g.pending["kind"] == "move" and g.pending["options"][0].startswith("enedwaith>")
    answer(g, "enedwaith>gondor")
    assert g.units["gondor"] == [1, 0] and g.current == SAURON


def test_movement_only_along_connections_and_it_can_trigger_a_conflict():
    g = fresh(seat=FELLOWSHIP)
    clear_units(g)
    g.units["enedwaith"] = [1, 0]
    g.units["rohan"] = [0, 1]
    g.coins[FELLOWSHIP] = 9
    g.chapter = 3
    play(g, "hill-army")
    assert set(g.pending["options"]) == {
        "enedwaith>arnor",
        "enedwaith>rhovanion",
        "enedwaith>rohan",
        "enedwaith>gondor",
    }
    answer(g, "enedwaith>rohan")
    assert g.units["rohan"] == [0, 0] and g.units["enedwaith"] == [0, 0]


def test_opponent_loses_a_coin_but_never_goes_below_zero():
    g = fresh(seat=FELLOWSHIP)
    g.chapter = 3
    g.coins[:] = [9, 0]
    play(g, "swords-orc")  # remove, coin, coin
    answer_pending = g.pending
    assert g.coins[SAURON] == 0
    assert answer_pending is None or answer_pending["kind"] == "remove_unit"


# ------------------------------------------------------------------ coins, quest
def test_yellow_card_gives_coins():
    g = fresh()
    play(g, "gold-coins-1")
    assert g.coins[SAURON] == 4


def test_frodo_moves_and_carries_the_nazgul():
    g = fresh(seat=FELLOWSHIP)
    play(g, "gollum-cave-1")
    assert (g.frodo, g.nazgul) == (15, 1)


def test_sauron_closes_in_on_frodo():
    g = fresh()
    play(g, "gollum-cave-1")
    assert (g.frodo, g.nazgul) == (14, 1)


def test_bonus_spaces_of_the_quest_track():
    assert BONUS_STEPS == {3: "coin", 6: "unit", 9: "turn", 12: "fortress"}  # on each strip, from its own start
    g = fresh()
    g.coins[SAURON] = 0
    g.nazgul = 2
    play(g, "gollum-cave-1")  # 2 -> 3: a Coin
    assert g.nazgul == 3 and g.coins[SAURON] == 1


def test_the_nazguls_bonus_spaces_ride_with_him_when_frodo_moves():
    g = fresh()
    g.frodo, g.nazgul = 20, 8  # Frodo walked 6, the Nazgûl 2 of his own steps
    g.coins[SAURON] = 0
    play(g, "gollum-cave-1")  # his 3rd step: a Coin, wherever the strip lies
    assert g.nazgul == 9 and g.coins[SAURON] == 1


def test_frodo_moving_gives_sauron_no_bonus():
    g = fresh(seat=FELLOWSHIP)
    g.nazgul = 2
    g.coins[SAURON] = 0
    play(g, "gollum-cave-1")  # the strip slides on: still 2 steps taken, gap unchanged
    assert (g.frodo, g.nazgul) == (15, 3) and g.coins[SAURON] == 0


def test_passing_several_bonus_spaces_gives_all_of_them():
    g = fresh(seat=FELLOWSHIP)
    g.frodo = 16
    g.nazgul = 2
    g.coins[FELLOWSHIP] = 9
    g.chapter = 3
    g.slots[g.available()[0]]["card"] = "gollum-close-5"
    g.step(FELLOWSHIP, {"type": "play", "card": "gollum-close-5", "chain": False})  # 3 rings: 17, 18, 19 ... coin
    assert g.frodo == 19 and g.coins[FELLOWSHIP] == 9 - 3 + 1


def test_unit_bonus_space_lets_you_place_a_unit():
    g = fresh(seat=FELLOWSHIP)
    g.frodo = 19
    play(g, "gollum-cave-1")  # to 20: place 1 Unit in any region
    assert g.pending["kind"] == "place_region" and len(g.pending["options"]) == 7


def test_extra_turn_bonus_space():
    g = fresh(seat=FELLOWSHIP)
    g.frodo = 22
    play(g, "gollum-cave-1")  # to 23
    assert g.current == FELLOWSHIP


def test_fortress_bonus_space_removes_an_enemy_fortress():
    g = fresh(seat=FELLOWSHIP)
    g.frodo = 25
    g.fortress["rohan"][SAURON] = True
    play(g, "gollum-cave-1")  # to 26
    assert g.fortress["rohan"] == [False, False]


def test_fellowship_wins_at_mount_doom():
    g = fresh(seat=FELLOWSHIP)
    g.frodo = 27
    g.nazgul = 13
    play(g, "gollum-cave-1")
    assert g.over and g.winner == FELLOWSHIP


def test_sauron_wins_when_the_nazgul_catches_frodo():
    g = fresh()
    g.nazgul = 13
    play(g, "gollum-cave-1")
    assert g.over and g.winner == SAURON


# ------------------------------------------------------------------ landmark tiles
def test_tile_costs_one_coin_per_own_fortress_already_on_the_board():
    g = fresh()
    g.tile_shown = ["helms-deep", "bree", "erebor"]
    g.coins[SAURON] = 20
    give(g, SAURON, "nazgul-1", "nazgul-2", "imrahil-1", "archives-1")
    base = g.tile_cost(SAURON, "bree")
    g.fortress["lindon"][SAURON] = True
    g.fortress["gondor"][SAURON] = True
    assert g.tile_cost(SAURON, "bree") == base + 2
    g.tokens_owned[SAURON].append("dwarves:landmark_free")
    assert g.tile_cost(SAURON, "bree") == base


def test_tile_places_fortress_and_units_and_does_not_reveal_a_new_tile():
    g = fresh(seat=FELLOWSHIP)
    g.tile_shown = ["helms-deep", "bree", "erebor"]
    g.coins[FELLOWSHIP] = 30
    g.step(FELLOWSHIP, {"type": "tile", "tile": "helms-deep"})
    assert g.fortress["rohan"] == [True, False] and g.units["rohan"] == [3, 0]
    assert g.tile_shown == ["bree", "erebor"] and len(g.tile_stack) == 4
    assert g.current == SAURON


def test_tiles_are_refilled_at_the_end_of_a_chapter():
    g = fresh()
    g.tile_shown = ["bree"]
    g.tile_stack = [t for t in TILES if t != "bree"][:2]
    rest = [t for t in TILES if t != "bree" and t not in g.tile_stack]
    g.tiles_owned[0] = rest
    for s in g.slots:
        s["taken"] = True
    g.slots[0]["taken"] = False
    g.slots[0]["up"] = True
    g.discard = []
    # take the last card of chapter 1
    last = g.slots[0]["card"]
    g.cover = [[] for _ in g.slots]
    g.step(SAURON, {"type": "discard", "card": last})
    assert g.chapter == 2 and len(g.tile_shown) == 3


def test_erebor_gives_five_coins_and_a_movement():
    g = fresh(seat=FELLOWSHIP)
    g.tile_shown = ["erebor"]
    g.coins[FELLOWSHIP] = 20
    cost = g.tile_cost(FELLOWSHIP, "erebor")
    g.step(FELLOWSHIP, {"type": "tile", "tile": "erebor"})
    assert g.coins[FELLOWSHIP] == 20 - cost + 5 and g.pending["kind"] == "move"


def test_minas_tirith_tile_and_isengard():
    g = fresh(seat=FELLOWSHIP)
    g.tile_shown = ["minas-tirith-tile", "isengard"]
    g.coins[FELLOWSHIP] = 40
    give(g, SAURON, "nazgul-1", "dwarf-smith-1")
    g.step(FELLOWSHIP, {"type": "tile", "tile": "isengard"})
    assert g.pending["kind"] == "grey"
    answer(g, "dwarf-smith-1")
    assert g.area[SAURON] == ["nazgul-1"] and g.discard[-1] == "dwarf-smith-1"
    assert g.frodo == 15 and g.fortress["enedwaith"][FELLOWSHIP]
    g.step(SAURON, {"type": "discard", "card": g.slots[g.available()[0]]["card"]})
    g.coins[FELLOWSHIP] = 40
    g.step(FELLOWSHIP, {"type": "tile", "tile": "minas-tirith-tile"})
    assert g.units["gondor"] == [1, 0] and g.frodo == 17


def test_barad_dur_plays_a_card_from_the_discard_for_free():
    g = fresh(seat=FELLOWSHIP)
    g.tile_shown = ["barad-dur"]
    g.coins[FELLOWSHIP] = 40
    g.discard = ["gold-coins-1", "gollum-cave-1", "orcs"]
    g.step(FELLOWSHIP, {"type": "tile", "tile": "barad-dur"})
    assert g.pending["kind"] == "discard_card" and set(g.pending["options"]) == {
        "gold-coins-1",
        "gollum-cave-1",
        "orcs",
    }
    coins = g.coins[FELLOWSHIP]
    answer(g, "gold-coins-1")
    assert g.coins[FELLOWSHIP] == coins + 2 and "gold-coins-1" in g.area[FELLOWSHIP]
    assert sorted(g.discard) == ["gollum-cave-1", "orcs"]  # the others stay in the discard


def test_the_discard_is_secret():
    g = fresh(seat=FELLOWSHIP)
    g.tile_shown = ["barad-dur"]
    g.coins[FELLOWSHIP] = 40
    g.discard = ["gold-coins-1", "orcs"]
    g.step(FELLOWSHIP, {"type": "tile", "tile": "barad-dur"})
    assert g.snapshot(FELLOWSHIP)["pending"]["options"]
    assert g.snapshot(SAURON)["pending"]["options"] == []
    assert "discard" not in g.snapshot(SAURON) and g.snapshot(SAURON)["discard_n"] == 2


# ------------------------------------------------------------------ alliances
def test_two_matching_race_symbols_reveal_two_tokens_and_keep_one():
    g = fresh(seat=FELLOWSHIP)
    play(g, "gimli")
    play_next = g.current
    assert g.pending is None
    g.current = FELLOWSHIP
    top2 = list(g.stacks["dwarves"][:2])
    g.coins[FELLOWSHIP] = 9
    play(g, "dwarves")
    assert g.pending["kind"] == "token" and g.pending["options"] == top2
    answer(g, top2[0])
    assert g.tokens_owned[FELLOWSHIP] == [top2[0]]
    assert g.stacks["dwarves"][0] == top2[1] and len(g.stacks["dwarves"]) == 2  # the other goes back on top
    assert play_next == SAURON


def test_three_different_races_once_per_game():
    g = fresh(seat=FELLOWSHIP)
    g.coins[FELLOWSHIP] = 20
    g.stacks["dwarves"] = ["dwarves:landmark_free", "dwarves:landmark_turn", "dwarves:green_moves"]
    play(g, "gimli")
    g.current = FELLOWSHIP
    play(g, "legolas")
    g.current = FELLOWSHIP
    tops = [g.stacks[r][0] for r in ("dwarves", "elves", "humans")]
    play(g, "aragorn")
    assert g.pending["kind"] == "token" and set(g.pending["options"]) == set(tops)
    answer(g, tops[0])
    assert len(g.tokens_owned[FELLOWSHIP]) == 1 and g.triple_used[FELLOWSHIP]
    g.current = FELLOWSHIP
    play(g, "frodo-sam")  # a fourth Race: nothing more happens
    assert g.pending is None


def test_grey_havens_takes_two_tokens_of_any_race():
    g = fresh(seat=FELLOWSHIP)
    g.tile_shown = ["grey-havens"]
    g.coins[FELLOWSHIP] = 40
    g.step(FELLOWSHIP, {"type": "tile", "tile": "grey-havens"})
    assert g.pending["kind"] == "race"
    top2 = list(g.stacks["ents"][:2])
    answer(g, "ents")
    assert g.pending["options"] == top2


def test_immediate_wizard_and_ent_tokens():
    g = fresh(seat=FELLOWSHIP)
    g.stacks["wizards"] = ["wizards:wiz_quest", "wizards:wiz_place", "wizards:wiz_discard"]
    g.tile_shown = ["grey-havens"]
    g.coins[FELLOWSHIP] = 40
    g.step(FELLOWSHIP, {"type": "tile", "tile": "grey-havens"})
    answer(g, "wizards")
    answer(g, "wizards:wiz_quest")
    assert g.frodo == 16
    assert g.stacks["wizards"] == ["wizards:wiz_place", "wizards:wiz_discard"]


def test_wizard_places_two_units_anywhere():
    g = fresh(seat=FELLOWSHIP)
    clear_units(g)
    g.stacks["wizards"] = ["wizards:wiz_place", "wizards:wiz_quest", "wizards:wiz_discard"]
    g.tile_shown = ["grey-havens"]
    g.coins[FELLOWSHIP] = 40
    g.step(FELLOWSHIP, {"type": "tile", "tile": "grey-havens"})
    answer(g, "wizards")
    answer(g, "wizards:wiz_place")
    answer(g, "gondor")
    answer(g, "gondor")
    assert g.units["gondor"] == [2, 0]


def test_ent_choice_three_times():
    g = fresh(seat=FELLOWSHIP)
    clear_units(g)
    g.units["rohan"] = [0, 2]
    g.units["arnor"] = [1, 0]
    g.coins[:] = [10, 5]
    g.stacks["ents"] = ["ents:ent_choice", "ents:ent_turn", "ents:ent_fortress"]
    g.tile_shown = ["grey-havens"]
    g.coins[FELLOWSHIP] = 40
    g.step(FELLOWSHIP, {"type": "tile", "tile": "grey-havens"})
    answer(g, "ents")
    answer(g, "ents:ent_choice")
    assert g.pending["kind"] == "choice" and set(g.pending["options"]) == {"remove", "coin", "move"}
    answer(g, "coin")
    assert g.coins[SAURON] == 4
    answer(g, "remove")
    assert g.units["rohan"] == [0, 1]
    answer(g, "remove")
    assert g.units["rohan"] == [0, 0]
    assert g.current == SAURON


def test_token_effects_when_playing_cards():
    g = fresh(seat=FELLOWSHIP)
    g.tokens_owned[FELLOWSHIP] += ["elves:yellow_turn", "humans:yellow_quest", "humans:red_unit", "hobbits:blue_unit"]
    play(g, "gold-coins-1")
    assert g.current == FELLOWSHIP and g.frodo == 15  # another turn and 1 space
    g.step(FELLOWSHIP, {"type": "discard", "card": g.slots[g.available()[0]]["card"]})
    assert g.current == SAURON
    g.current = FELLOWSHIP
    clear_units(g)
    play(g, "orcs")
    answer(g, "gondor")
    assert g.units["gondor"] == [2, 0]  # 1 + 1 additional
    g.current = FELLOWSHIP
    play(g, "gollum-cave-1")
    answer(g, "rohan")
    assert g.units["rohan"] == [1, 0]


def test_elves_red_token_allows_any_region():
    g = fresh(seat=FELLOWSHIP)
    g.tokens_owned[FELLOWSHIP].append("elves:red_anywhere")
    play(g, "orcs")
    assert g.pending["options"] == list(REGIONS)


def test_hobbit_chain_token_and_humans_discard_token():
    g = fresh(seat=FELLOWSHIP)
    g.tokens_owned[FELLOWSHIP] += ["hobbits:chain_coins", "humans:discard_double"]
    give(g, FELLOWSHIP, "orcs")
    g.coins[FELLOWSHIP] = 0
    play(g, "uruk-hai", chain=True)
    answer(g, "gondor")
    assert g.coins[FELLOWSHIP] == 3
    g.current = FELLOWSHIP
    g.step(FELLOWSHIP, {"type": "discard", "card": g.slots[g.available()[0]]["card"]})
    assert g.coins[FELLOWSHIP] == 3 + 2  # twice the coins of chapter 1


def test_dwarf_green_token_two_movements():
    g = fresh(seat=FELLOWSHIP)
    g.tokens_owned[FELLOWSHIP].append("dwarves:green_moves")
    play(g, "gimli")
    assert g.pending["kind"] == "move"


# ------------------------------------------------------------------ victory
def test_six_different_races_win_and_the_eagle_counts():
    g = fresh(seat=FELLOWSHIP)
    give(g, FELLOWSHIP, "gimli", "legolas", "aragorn", "frodo-sam", "treebeard")
    g.coins[FELLOWSHIP] = 40
    g.chapter = 3
    play(g, "saruman")
    assert g.over and g.winner == FELLOWSHIP
    h = fresh(seat=FELLOWSHIP)
    give(h, FELLOWSHIP, "gimli", "legolas", "aragorn", "frodo-sam")
    h.tokens_owned[FELLOWSHIP].append("hobbits:eagle")
    h.coins[FELLOWSHIP] = 40
    h.chapter = 3
    play(h, "saruman")
    assert h.over and h.winner == FELLOWSHIP


def test_present_in_all_seven_regions_wins():
    g = fresh(seat=FELLOWSHIP)
    clear_units(g)
    for r in REGIONS[:-1]:
        g.units[r] = [1, 0]
    g.coins[FELLOWSHIP] = 9
    g.chapter = 2
    play(g, "uruk-hai")
    answer(g, "mordor")
    assert g.over and g.winner == FELLOWSHIP


def test_a_fortress_counts_as_presence():
    g = fresh()
    clear_units(g)
    g.fortress["rohan"][SAURON] = True
    assert g.present(SAURON) == ["rohan"]


def test_after_chapter_three_most_regions_wins_and_a_tie_is_shared():
    for fell, sau, winner in ((3, 2, FELLOWSHIP), (2, 4, SAURON), (3, 3, None)):
        g = fresh()
        g.chapter = 3
        clear_units(g)
        for i in range(fell):
            g.units[REGIONS[i]] = [1, 0]
        for i in range(sau):
            g.units[REGIONS[6 - i]] = [0, 1]
        for s in g.slots:
            s["taken"] = True
        g.slots[0].update(taken=False, up=True)
        g.cover = [[] for _ in g.slots]
        g.step(SAURON, {"type": "discard", "card": g.slots[0]["card"]})
        assert g.over and g.winner == winner


# ------------------------------------------------------------------ flow
def test_sauron_begins_and_turns_alternate():
    g = Game(3)
    assert g.current == SAURON
    g.step(SAURON, {"type": "discard", "card": g.slots[g.available()[0]]["card"]})
    assert g.current == FELLOWSHIP


def test_ending_a_chapter_does_not_pass_the_start_unless_an_extra_turn():
    g = fresh()
    for s in g.slots:
        s["taken"] = True
    g.slots[0].update(taken=False, up=True)
    g.cover = [[] for _ in g.slots]
    g.step(SAURON, {"type": "discard", "card": g.slots[0]["card"]})
    assert g.chapter == 2 and g.current == FELLOWSHIP
    assert len(g.discard) >= 3 and len(g.slots) == 20


def test_illegal_actions_leave_the_game_untouched():
    g = fresh()
    before = g.snapshot(SAURON)
    for bad in (
        {"type": "tile", "tile": "nope"},
        {"type": "choose", "value": "x"},
        {"type": "discard", "card": "nope"},
    ):
        with pytest.raises(IllegalMove):
            g.step(SAURON, bad)
    with pytest.raises(IllegalMove):
        g.step(FELLOWSHIP, {"type": "discard", "card": g.slots[g.available()[0]]["card"]})
    assert g.snapshot(SAURON) == before


def test_random_games_keep_every_invariant():
    outcomes = set()
    for seed in range(40):
        g = Game(seed)
        rng = random.Random(seed)
        n = 0
        while not g.over:
            g.step(g.current, rng.choice(g.legal_actions(g.current)))
            g.check()
            n += 1
            assert n < 400
        outcomes.add(g.winner)
    assert outcomes


# ------------------------------------------------------------------ hidden information
def test_snapshot_shows_no_face_down_card_and_no_discard():
    g = Game(4)
    hidden = [s["card"] for s in g.slots if not s["up"]]
    text = str(g.snapshot(SAURON)) + str(g.snapshot(None))
    assert all(h not in text for h in hidden)
    assert all(d not in text for d in g.discard)


def test_a_bots_view_hides_everything_hidden():
    g = Game(6)
    v = g.view(SAURON, random.Random(1))
    assert v.discard == [None] * len(g.discard) and v.setup_left == []
    assert [s["card"] for s in v.slots if s["up"]] == [s["card"] for s in g.slots if s["up"]]
    pool = {s["card"] for s in g.slots if not s["up"]} | set(g.setup_left)
    assert all(s["card"] in pool for s in v.slots if not s["up"])
    # playing on the view never touches the real game
    snap = g.snapshot(SAURON)
    v.step(SAURON, v.legal_actions(SAURON)[0])
    assert g.snapshot(SAURON) == snap
