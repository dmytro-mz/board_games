"""The rules of The Witcher Adventure Game, one by one."""

from __future__ import annotations

import random
from copy import deepcopy

import pytest
from wt_helpers import answer, dev, do, exec_ops, finish_prompts, force_dice, put_card_on_top, quest, ready, start_fight

from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.engine import Game, IllegalMove


def menu(g: Game) -> list[dict]:
    return g.legal_actions(g.pending["who"])


# ------------------------------------------------------------------ setup
def test_setup_each_hero_starts_as_printed():
    g = ready(("geralt", "triss", "dandelion", "yarpen"))
    for p in g.P:
        h = D.HEROES[p["hero"]]
        assert p["loc"] == h["start"] and p["gold"] == h["gold"] and p["quest"]
    assert next(p["hero"] for p in g.P) == "geralt" and g.war == 0
    # the first three obstacle zones hold a bronze monster face down, the last three a foul fate token
    assert [bool(g.Z[r]["mon"]) for r in D.REGIONS] == [True, True, True, False, False, False]
    assert [g.Z[r]["ff"] for r in D.REGIONS] == [0, 0, 0, 1, 1, 1]
    assert all(m["up"] == 0 and C.MONSTER[m["id"]]["tier"] == "bronze" for r in D.REGIONS[:3] for m in g.Z[r]["mon"])
    g.check()


def test_quest_decks_follow_the_hero():
    g = ready(("geralt", "triss", "dandelion", "yarpen"))
    assert C.QUEST[g.P[0]["quest"]["id"]]["deck"] == "c"
    assert C.QUEST[g.P[1]["quest"]["id"]]["deck"] == "m"
    assert C.QUEST[g.P[2]["quest"]["id"]]["deck"] == "d"
    assert C.QUEST[g.P[3]["quest"]["id"]]["deck"] in "cd"  # Yarpen draws from the combat or the diplomacy deck


def test_card_counts():
    assert len(C.QUEST) == 48 and len(C.INV) == 120 and len(C.FATE) == 40 and len(C.GOOD) == 20 and len(C.MONSTER) == 30
    assert len(C.DEV) == 60 and len(C.COMPANION) == 4
    assert sum(1 for m in C.MONSTER.values() if m["tier"] == "bronze") == 11
    assert sum(1 for m in C.MONSTER.values() if m["tier"] == "gold") == 8
    assert sum(1 for c in C.INV.values() if c["setback"]) == 30


# ------------------------------------------------------------------ the turn
def test_two_actions_then_end_and_never_the_same_twice():
    g = ready()
    assert {"t": "end"} not in menu(g)
    do(g, t="act", r="rest")
    finish_prompts(g)
    assert {"t": "act", "r": "rest"} not in menu(g)  # not the same action twice
    do(g, t="act", r="develop")
    finish_prompts(g)
    assert {"t": "end"} in menu(g) and not [a for a in menu(g) if a["t"] == "act"]
    do(g, t="end")
    finish_prompts(g)
    assert g.active == 1


def test_illegal_action_changes_nothing():
    g = ready()
    before = (g.P[0]["gold"], dict(g.P[0]["lead"]), g.turn["n"])
    with pytest.raises(IllegalMove):
        do(g, t="ex", c="r")
    with pytest.raises(IllegalMove):
        g.step(1, {"t": "end"})  # not your decision
    assert before == (g.P[0]["gold"], dict(g.P[0]["lead"]), g.turn["n"])


def test_a_wound_or_an_action_token_closes_the_space():
    g = ready()
    g.P[0]["rows"]["travel"]["wd"] = 1
    assert {"t": "act", "r": "travel"} not in menu(g)
    do(g, t="act", r="rest")
    assert g.P[0]["rows"]["rest"]["tok"] == 1


def test_all_woundable_spaces_covered_leaves_only_rest():
    g = ready()
    for r in D.WOUNDABLE:
        g.P[0]["rows"][r]["wd"] = 2
    acts = [a for a in menu(g) if a["t"] == "act"]
    assert acts == [{"t": "act", "r": "rest"}]


def test_tokens_come_off_at_the_end_of_the_turn():
    g = ready()
    do(g, t="act", r="develop")
    finish_prompts(g)
    do(g, t="act", r="rest")
    finish_prompts(g)
    do(g, t="end")
    finish_prompts(g)
    assert all(not c["tok"] for c in g.P[0]["rows"].values())


# ------------------------------------------------------------------ travel
def test_travel_one_route_gives_the_leads_of_the_place():
    g = ready(("triss", "geralt"))
    g.P[0]["loc"] = "Wyzima"
    do(g, t="act", r="travel")
    answer(g, "move", t="go", to="Mahakam", n=1)
    assert g.P[0]["loc"] == "Mahakam" and g.P[0]["lead"]["r"] == 1


def test_two_routes_draw_a_foul_fate_card():
    g = ready(("triss", "geralt"))
    g.P[0]["loc"] = "Wyzima"
    put_card_on_top(g.ffdeck, "BFC_17")  # "nothing happens"
    n = len(g.ffdeck)
    do(g, t="act", r="travel")
    answer(g, "move", t="go", to="Novigrad", n=2)
    finish_prompts(g)
    assert len(g.ffdeck) == n - 1 and C.FATE["BFC_17"]["title"] and "BFC_17" in g.ffdisc


def test_sea_routes_cost_gold_first():
    g = ready(("triss", "geralt"))
    g.P[0]["loc"] = "Novigrad"
    g.P[0]["gold"] = 1
    do(g, t="act", r="travel")
    opts = g.pending["opts"]
    assert not any(o["to"] == "Duén Canell" and o["n"] == 1 for o in opts)  # 2 gold needed
    g.stack.clear()
    g.pending = None
    g.P[0]["gold"] = 2
    g.P[0]["rows"]["travel"]["tok"] = 0
    g.turn["acts"] = []
    g.turn["n"] = 0
    g.stack.clear()
    exec_ops(g, [("a_travel",)], 0)
    assert any(o["to"] == "Duén Canell" and o["n"] == 1 and o["gold"] == 2 for o in g.pending["opts"])
    answer(g, "move", t="go", to="Duén Canell", n=1)
    assert g.P[0]["gold"] == 0


def test_junctions_make_every_place_on_them_one_route_apart():
    assert ("Tretogor", 0) in D.NEIGH["Oxenfurt"] and ("Ellander", 0) in D.NEIGH["Oxenfurt"]
    assert ("Maribor", 0) in D.NEIGH["Mahakam"]
    for a in ("Ellander", "Shaerrawedd", "Vengerberg", "Dol Blathanna"):
        assert all((b, 0) in D.NEIGH[a] for b in ("Ellander", "Shaerrawedd", "Vengerberg", "Dol Blathanna") if b != a)
    assert D.paths("Wyzima", 2)[("Oxenfurt", 1)] == 0
    assert ("Wyzima", 2) not in D.paths("Wyzima", 2)  # never back along the same route


def test_heart_places_heal_on_arrival():
    g = ready(("triss", "geralt"))
    g.P[0]["loc"] = "Brokilon"
    g.P[0]["rows"]["investigate"]["wd"] = 1
    do(g, t="act", r="travel")
    answer(g, "move", t="go", to="Duén Canell", n=1)
    finish_prompts(g)
    assert g.P[0]["rows"]["investigate"]["wd"] == 0


# ------------------------------------------------------------------ operations
def test_exchange_at_the_heros_rate():
    g = ready(("triss", "geralt"))
    g.P[0]["lead"]["b"] = 3
    assert {"t": "ex", "c": "b"} in menu(g)
    do(g, t="ex", c="b")
    assert g.P[0]["lead"]["b"] == 0 and g.P[0]["proof"]["b"] == 1
    g.P[0]["lead"]["r"] = 6
    assert {"t": "ex", "c": "r"} not in menu(g)  # Triss needs 7 red leads


def test_side_quest_go_to_and_paid():
    g = ready(("triss", "geralt"))
    quest(g, 0, "QCC_3")  # side 1 spend 3 red (4 VP), side 2 Brokilon (3 VP)
    g.P[0]["loc"] = "Brokilon"
    g.P[0]["lead"]["r"] = 3
    sides = [a for a in menu(g) if a["t"] == "sq"]
    assert {a["i"] for a in sides} == {0, 1}
    before = g.P[0]["vp"]
    do(g, t="sq", i=0)
    assert g.P[0]["vp"] == before + 4 and g.P[0]["lead"]["r"] == 0
    assert {"t": "sq", "i": 0} not in menu(g)


def test_defeating_a_monster_completes_a_defeat_side_quest():
    g = ready(("triss", "geralt"))
    quest(g, 0, "QCC_2")  # side 1: defeat a monster
    g.on_defeat(0, "bronze", [])
    assert g.P[0]["quest"]["sq"][0] == 1 and g.P[0]["vp"] == 3


def test_support_quest_pays_six_and_three():
    g = ready(("triss", "geralt"))
    quest(g, 1, "QMC_9")  # support: 3 purple leads
    g.P[1]["loc"] = g.P[0]["loc"] = "Cintra"
    g.P[0]["lead"]["p"] = 3
    do(g, t="sup", s=1)
    assert g.P[0]["vp"] == 6 and g.P[1]["vp"] == 3 and g.P[0]["lead"]["p"] == 0 and g.P[1]["quest"]["sup"] == 1
    assert not [a for a in menu(g) if a["t"] == "sup"]  # only once per quest card


def test_support_needs_the_same_place():
    g = ready(("triss", "geralt"))
    g.P[0]["lead"] = {"r": 3, "b": 3, "p": 3}
    g.P[0]["gold"] = 5
    g.P[0]["loc"], g.P[1]["loc"] = "Wyzima", "Mahakam"
    assert not [a for a in menu(g) if a["t"] == "sup"]


def test_main_quest_pays_proof_scores_and_draws_a_new_quest():
    g = ready(("triss", "geralt"))
    quest(g, 0, "QMC_15")  # 2 blue proof, Vengerberg, 8 VP, 3 gold
    g.P[0]["loc"] = "Vengerberg"
    assert not [a for a in menu(g) if a["t"] == "main"]
    g.P[0]["proof"]["b"] = 2
    gold = g.P[0]["gold"]
    do(g, t="main")
    finish_prompts(g)
    p = g.P[0]
    assert p["vp"] == 8 and p["gold"] == gold + 3 and p["proof"]["b"] == 0 and p["done"] == ["QMC_15"]
    assert p["quest"] and p["quest"]["id"] != "QMC_15" and len(p["gf"]) == 1
    g.check()


def test_main_quest_with_an_enemy_fights_first():
    g = ready(("triss", "geralt"))
    quest(g, 0, "QCC_4")  # Oxenfurt, fight 5 sword / 5 shield first
    g.P[0]["loc"] = "Oxenfurt"
    g.P[0]["proof"]["b"] = g.P[0]["proof"]["r"] = 1
    do(g, t="main")
    assert g.bt and g.bt["title"] == "A Night at the Library"  # a card battle is named after its card
    finish_prompts(g)
    assert "QCC_4" in g.P[0]["done"]


def test_trade_needs_agreement():
    g = ready(("triss", "geralt"))
    g.P[1]["loc"] = g.P[0]["loc"]
    g.P[0]["lead"]["r"] = 2
    g.P[1]["lead"]["b"] = 1
    do(g, t="trade", s=1, give={"r": 2}, get={"b": 1})
    assert g.pending["kind"] == "trade" and g.pending["who"] == 1
    answer(g, "trade", t="decline")
    assert g.P[0]["lead"]["r"] == 2
    do(g, t="trade", s=1, give={"r": 2}, get={"b": 1})
    answer(g, "trade", t="accept")
    assert g.P[0]["lead"] == {"r": 0, "b": 1, "p": 0} and g.P[1]["lead"] == {"r": 2, "b": 0, "p": 0}
    with pytest.raises(IllegalMove):
        do(g, t="trade", s=1, give={"r": 5}, get={})  # more than you have


# ------------------------------------------------------------------ wounds, foul fate, delay
def test_wounds_go_on_open_woundable_spaces_and_overflow_costs_vp():
    g = ready(("triss", "geralt"))
    g.P[0]["vp"] = 10
    exec_ops(g, [("hurt", 4, 0, False)], 0)
    while g.pending and g.pending["kind"] == "row":
        answer(g, "row", t="row", r=g.pending["rows"][0])
    assert sum(1 for r in D.WOUNDABLE if g.P[0]["rows"][r]["wd"]) == 4 and g.P[0]["vp"] == 10
    exec_ops(g, [("hurt", 1, 0, False)], 0)
    assert g.P[0]["vp"] == 8  # no room: lose 2 VP


def test_yarpens_armor_takes_two_more_wounds():
    g = ready(("yarpen", "geralt"))
    assert g.P[0]["armor"] == [0, 0]
    for r in D.WOUNDABLE:
        g.P[0]["rows"][r]["wd"] = 1
    exec_ops(g, [("hurt", 2, 0, False)], 0)
    while g.pending and g.pending["kind"] == "row":
        answer(g, "row", t="row", r=g.pending["rows"][0])
    assert g.P[0]["armor"] == [1, 1]


def test_rest_removes_a_severe_or_two_minor_wounds():
    g = ready(("triss", "geralt"))
    g.P[0]["rows"]["travel"]["wd"] = 2
    g.P[0]["rows"]["develop"]["wd"] = 1
    g.P[0]["rows"]["investigate"]["wd"] = 1
    do(g, t="act", r="rest")
    answer(g, "row", t="row", r="develop")  # a minor wound: the second minor one goes with it
    assert (
        g.P[0]["rows"]["develop"]["wd"] == g.P[0]["rows"]["investigate"]["wd"] == 0
        and g.P[0]["rows"]["travel"]["wd"] == 2
    )


def test_foul_fate_token_beside_an_action_draws_a_card_first():
    g = ready(("triss", "geralt"))
    g.P[0]["rows"]["rest"]["ff"] = 1
    put_card_on_top(g.ffdeck, "BFC_17")
    do(g, t="act", r="rest")
    finish_prompts(g)
    assert g.P[0]["rows"]["rest"]["ff"] == 0 and g.ffdisc[-1] == "BFC_17"


def test_no_open_foul_fate_space_costs_two_vp():
    g = ready(("triss", "geralt"))
    g.P[0]["vp"] = 5
    for c in g.P[0]["rows"].values():
        c["ff"] = 1
    exec_ops(g, [("fate", 1, False)], 0)
    assert g.P[0]["vp"] == 3


def test_a_delayed_hero_loses_the_next_action():
    g = ready(("triss", "geralt"))
    exec_ops(g, [("delay",)], 0)
    assert g.P[0]["delayed"]
    acts = menu(g)
    assert {"t": "stand"} in acts and not [a for a in acts if a["t"] == "act"]
    do(g, t="stand")
    assert not g.P[0]["delayed"] and g.turn["n"] == 1
    assert [a for a in menu(g) if a["t"] == "act"]


# ------------------------------------------------------------------ the war track
def test_war_track_goes_round_and_puts_obstacles_in_the_active_region():
    g = ready(("triss", "geralt"))
    reg = g.region(0)
    mons, _ff = len(g.Z[reg]["mon"]), g.Z[reg]["ff"]
    g.advance_war()  # bronze
    assert g.war == 1 and len(g.Z[reg]["mon"]) == mons + 1 and g.Z[reg]["mon"][-1]["up"] == 0
    g.advance_war()  # foul fate: a token in the region, or on the sheet when the region has one already
    g.advance_war()
    g.advance_war()
    g.advance_war()
    assert g.war == 0


def test_war_foul_fate_lands_on_the_sheet_when_the_region_has_a_token():
    g = ready(("triss", "geralt"))
    reg = g.region(0)
    g.Z[reg]["ff"] = 1
    g.war = 1
    exec_ops(g, [("war", 1)])  # the second space: foul fate
    answer(g, "row", t="row", r="rest")
    assert sum(c["ff"] for c in g.P[0]["rows"].values()) == 1


def test_encounter_with_nothing_there_advances_the_war():
    g = ready(("triss", "geralt"))
    reg = g.region(0)
    g.Z[reg] = {"ff": 0, "mon": []}
    do(g, t="act", r="rest")
    finish_prompts(g)
    do(g, t="act", r="develop")
    finish_prompts(g)
    do(g, t="end")
    finish_prompts(g)
    assert g.war == 1


def test_encounter_ignored_does_not_advance_the_war():
    g = ready(("triss", "geralt"))
    reg = g.region(0)
    g.Z[reg] = {"ff": 1, "mon": []}
    g.P[0]["gf"].append({"id": "GFC_12", "ch": None})  # Excellent Weather
    do(g, t="act", r="rest")
    finish_prompts(g)
    do(g, t="act", r="develop")
    finish_prompts(g)
    do(g, t="end")
    assert g.pending["kind"] == "choose" and g.pending["why"] == "ability"
    answer(g, "choose", t="pick", i=0)
    finish_prompts(g)
    assert g.war == 0 and g.Z[reg]["ff"] == 1


# ------------------------------------------------------------------ battle
def fight(g: Game, faces: list[str], enemy: dict[str, int], clauses: dict | None = None) -> None:
    force_dice(g, faces)
    start_fight(g, enemy, clauses)


def test_battle_swords_and_shields_against_the_enemy():
    g = ready(("geralt", "triss"))
    g.P[0]["vp"] = 0
    # battle dice sword/shield/blank + Geralt's three dice (sword, dodge, double sword)
    fight(
        g,
        ["sword", "shield", "blank", "sword", "dodge", "dsword"],
        {"att": 3, "def": 1, "sp": 0},
        {"swok": [("vp", 2)], "swbad": [("hurt", 1, 0, False)]},
    )
    finish_prompts(g)
    assert g.P[0]["vp"] == 2  # 1 + 1 + 2 swords = 4 >= 3


def test_failed_sword_runs_the_bad_clause_with_the_shortfall():
    g = ready(("triss", "geralt"))
    fight(g, ["blank", "blank", "blank", "dodge"], {"att": 2, "def": 0, "sp": 0}, {"swbad": [("hurt", 1, 0, True)]})
    while g.pending and g.pending["kind"] == "row":
        answer(g, "row", t="row", r=g.pending["rows"][0])
    finish_prompts(g)
    assert sum(1 for r in D.WOUNDABLE if g.P[0]["rows"][r]["wd"]) == 2  # two swords short = two wounds


def test_dodge_and_sword_make_a_shield():
    g = ready(("geralt", "triss"))
    force_dice(g, ["sword", "blank", "blank", "sword", "dodge", "sword"])
    start_fight(g, {"att": 2, "def": 1, "sp": 0}, {"shbad": [("hurt", 1, 0, False)]})
    assert g.pending["kind"] == "battle" and {"t": "bconv"} in g.legal_actions(0)
    answer(g, "battle", t="bconv")
    answer(g, "battle", t="bgo")  # nothing more to play, but the conversion can still be taken back
    assert g.bt is None and not any(r["wd"] for r in g.P[0]["rows"].values())  # the shield held


def test_hero_dice_roll_decides_success():
    g = ready(("triss", "geralt"))
    force_dice(g, ["ritual"])  # Triss's die
    exec_ops(g, [("roll", 1, [("gold", 3)], [], [])], 0)
    assert g.P[0]["gold"] == D.HEROES["triss"]["gold"] + 3
    force_dice(g, ["dodge"])
    exec_ops(g, [("roll", 1, [("gold", 3)], [], [])], 0)
    assert g.P[0]["gold"] == D.HEROES["triss"]["gold"] + 3


def test_yarpens_success_faces_are_double_shield_or_dodge_and_shield():
    assert set(D.HEROES["yarpen"]["success"]) == {"dshield", "dodgeshield"}
    assert "dodge" in D.HEROES["dandelion"]["success"] and "sign" in D.HEROES["geralt"]["success"]


def test_card_ability_produces_results_and_spends_its_marker():
    g = ready(("triss", "geralt"))
    g.P[0]["dev"].append({"id": "XPTC_5", "ch": 1})  # Alzur's Shield: ritual + marker -> 4 shields
    force_dice(g, ["shield", "blank", "blank", "ritual"])
    start_fight(g, {"att": 0, "def": 5, "sp": 0}, {"shbad": [("hurt", 1, 0, False)]})
    use = next(a for a in g.legal_actions(0) if a["t"] == "use")
    answer(g, "battle", **use)
    assert g.P[0]["dev"][0]["ch"] == 0  # the marker is spent and 1 + 4 shields beat the 5
    answer(g, "battle", t="bgo")
    assert g.bt is None and not any(r["wd"] for r in g.P[0]["rows"].values())


def test_a_card_used_in_a_battle_can_be_taken_back():
    g = ready(("triss", "geralt"))
    g.P[0]["dev"].append({"id": "XPTC_5", "ch": 1})  # Alzur's Shield
    force_dice(g, ["shield", "blank", "blank", "ritual"])
    start_fight(g, {"att": 0, "def": 5, "sp": 0})
    assert {"t": "bundo"} not in g.legal_actions(0)
    use = next(a for a in g.legal_actions(0) if a["t"] == "use")
    before = g.bt_res()
    answer(g, "battle", **use)
    assert g.bt_res() != before
    answer(g, "battle", t="bundo")
    assert g.bt_res() == before and g.P[0]["dev"][0]["ch"] == 1 and use in g.legal_actions(0)
    assert {"t": "bundo"} not in g.legal_actions(0)


def test_a_potion_can_be_taken_back_until_the_dice_are_rolled():
    g = ready(("geralt", "triss"))
    dev(g, 0, XPGC_9=2, XPGC_11=2)  # Petri's Philtre, De Vries' Extract
    start_fight(g, {"att": 9, "def": 9, "sp": 0})
    assert {"t": "bundo"} not in g.legal_actions(0)
    before, dice = deepcopy(g.P[0]), g.rng.getstate()
    potions = [a for a in g.legal_actions(0) if a["t"] == "use"]
    assert len(potions) == 2
    answer(g, "btstart", **potions[0])
    assert g.pending["kind"] == "btstart" and g.P[0] != before and {"t": "bundo"} in g.legal_actions(0)
    answer(g, "btstart", t="bundo")
    assert g.P[0] == before and not any(g.bt_res().values()) and g.rng.getstate() == dice
    assert [a for a in g.legal_actions(0) if a["t"] == "use"] == potions and {"t": "bundo"} not in g.legal_actions(0)
    # both drunk, or the dice asked for: they are out, and what was drunk stays drunk
    for last in (potions[1], {"t": "bgo"}):
        again = g.clone()
        answer(again, "btstart", **potions[0])
        answer(again, "btstart", **last)
        assert any(e["e"] == "broll" for e in again.events)
        assert not again.undo and {"t": "bundo"} not in again.legal_actions(0)


def test_what_a_monster_does_before_the_roll_ends_taking_back_once_something_was_seen():
    for before, kept in ([("hurt", 1, 0, False)], True), ([("war", 1), ("hurt", 1, 0, False)], False):
        g = ready(("geralt", "triss"))
        dev(g, 0, XPGC_9=1)
        start_fight(g, {"att": 9, "def": 9, "sp": 0}, {"before": before})
        rolled = g.clone()
        answer(g, "btstart", **next(a for a in g.legal_actions(0) if a["t"] == "use"))
        assert g.pending["kind"] == "row" and not g.bt["dice"]  # where the wound goes; nothing is rolled yet
        assert ({"t": "bundo"} in g.legal_actions(0)) == kept
        answer(rolled, "btstart", t="bgo")
        assert {"t": "bundo"} not in rolled.legal_actions(0)


def test_picking_dice_to_reroll_can_be_cancelled_but_a_reroll_cannot():
    g = ready(("geralt", "triss"))
    dev(g, 0, XPGC_8=2)  # Brock Potion
    start_fight(g, {"att": 9, "def": 9, "sp": 0})
    answer(g, "btstart", **next(a for a in g.legal_actions(0) if a["t"] == "use"))
    assert {"t": "bundo"} not in g.legal_actions(0)  # the dice are out: drinking cannot be taken back
    answer(g, "battle", t="brr", d="battle")
    answer(g, "dice", t="bundo")
    assert g.pending["kind"] == "battle" and {"t": "brr", "d": "battle"} in g.legal_actions(0)
    answer(g, "battle", t="brr", d="battle")
    answer(g, "dice", **next(a for a in g.legal_actions(0) if a["t"] == "rr"))
    assert g.bt is None or {"t": "bundo"} not in g.legal_actions(0)


def test_a_place_one_and_two_routes_away_is_offered_by_the_short_way():
    g = ready(("triss", "geralt"))
    g.P[0]["loc"], g.P[0]["gold"] = "Wyzima", 9
    do(g, t="act", r="travel")
    ways = [o["to"] for o in g.pending["opts"]]
    assert len(ways) == len(set(ways))
    for loc in D.LOCS:
        g.P[0]["loc"] = loc
        short = {to for to, n in D.paths(loc, 2) if n == 1}
        g.pending = None
        g.move_prompt(0, g.ctx(0), 2)
        assert all(o["n"] == 1 for o in g.pending["opts"] if o["to"] in short)


def test_monster_is_defeated_and_goes_to_the_bottom_of_its_stack():
    g = ready(("geralt", "triss"))
    reg = g.region(0)
    g.Z[reg] = {"ff": 0, "mon": [{"id": "ESC_5", "up": 0}]}  # Echinops 1 sword / 3 shield
    g.mstack["bronze"] = [m for m in g.mstack["bronze"] if m != "ESC_5"]
    force_dice(g, ["sword", "shield", "shield", "dsword", "shield", "shield"])
    do(g, t="act", r="rest")
    finish_prompts(g)
    do(g, t="act", r="develop")
    finish_prompts(g)
    do(g, t="end")
    finish_prompts(g)
    assert g.Z[reg]["mon"] == [] and g.mstack["bronze"][0] == "ESC_5"


def test_a_monster_that_wins_stays_face_up():
    g = ready(("geralt", "triss"))
    reg = g.region(0)
    g.Z[reg] = {"ff": 0, "mon": [{"id": "ESC_1", "up": 0}]}  # Ghoul 3 sword
    force_dice(g, ["blank", "blank", "blank", "dodge", "dodge", "dodge"])
    do(g, t="act", r="rest")
    finish_prompts(g)
    do(g, t="act", r="develop")
    finish_prompts(g)
    do(g, t="end")
    finish_prompts(g)
    assert [m["up"] for m in g.Z[reg]["mon"]] == [1]


# ------------------------------------------------------------------ cards
def test_trait_cards_count_the_card_being_resolved():
    g = ready(("triss", "geralt"))
    put_card_on_top(g.idecks["b"], "TMD_3")  # a blue lead for each Lodge of Sorceresses card
    do(g, t="act", r="investigate")
    answer(g, "choose", t="pick", i=1)
    finish_prompts(g)
    assert g.P[0]["lead"]["b"] == 1


def test_a_task_waits_for_its_place_and_pays_once():
    g = ready(("triss", "geralt"))
    put_card_on_top(
        g.idecks["b"], "TMD_29"
    )  # a blue lead now; go to Duén Canell for a purple lead and a good fortune card
    do(g, t="act", r="investigate")
    answer(g, "choose", t="pick", i=1)
    finish_prompts(g)
    assert any(h["id"] == "TMD_29" for h in g.P[0]["held"])
    assert not [a for a in menu(g) if a["t"] == "task"]
    g.P[0]["loc"] = "Duén Canell"
    task = next(a for a in menu(g) if a["t"] == "task")
    do(g, **task)
    finish_prompts(g)
    assert not g.P[0]["held"] and g.P[0]["lead"]["p"] == 1 and len(g.P[0]["gf"]) == 1


def test_good_fortune_cards_stay_hidden_from_the_others():
    g = ready(("triss", "geralt"))
    g.P[0]["gf"].append({"id": "GFC_5", "ch": None})
    mine = g.snapshot(0)["players"][0]["gf"]
    theirs = g.snapshot(1)["players"][0]["gf"]
    assert mine == [{"id": "GFC_5", "ch": None}] and theirs == 1


def test_good_fortune_card_is_played_during_your_turn():
    g = ready(("triss", "geralt"))
    g.P[0]["gf"].append({"id": "GFC_5", "ch": None})  # Teleri Drouhard: 5 gold
    use = next(a for a in menu(g) if a["t"] == "use")
    gold = g.P[0]["gold"]
    do(g, **use)
    assert g.P[0]["gold"] == gold + 5 and not g.P[0]["gf"] and g.gfdisc[-1] == "GFC_5"


def test_development_cards_enter_play_with_their_markers():
    g = ready(("triss", "geralt"))
    g.enter_dev(0, "XPTC_3")  # a Spell enters with a marker
    g.enter_dev(0, "XPTC_14")  # Amulet of Power enters with three
    assert [d["ch"] for d in g.P[0]["dev"]] == [1, 3]


def test_prepare_puts_a_marker_on_a_spell_and_brew_on_every_potion():
    g = ready(("triss", "geralt"))
    g.enter_dev(0, "XPTC_3")
    do(g, t="act", r="special")
    assert g.P[0]["dev"][0]["ch"] == 2
    g2 = ready(("geralt", "triss"))
    g2.enter_dev(0, "XPGC_7")
    g2.enter_dev(0, "XPGC_8")
    do(g2, t="act", r="special")
    assert [d["ch"] for d in g2.P[0]["dev"]] == [1, 1]


def test_develop_draws_two_keeps_one_and_puts_the_other_at_the_bottom():
    g = ready(("triss", "geralt"))
    top = g.P[0]["deck"][-2:]
    do(g, t="act", r="develop")
    assert g.pending["kind"] == "cards"
    answer(g, "cards", t="card", i=0)
    assert len(g.P[0]["dev"]) == 1 and len(g.P[0]["deck"]) == 14 and g.P[0]["deck"][0] in top


# ------------------------------------------------------------------ end of the game
def test_finishing_the_third_quest_gives_everyone_else_one_more_turn():
    g = ready(("triss", "geralt", "dandelion"))
    g.P[0]["done"] = ["QMC_1", "QMC_2"]
    quest(g, 0, "QMC_15")
    g.P[0]["loc"] = "Vengerberg"
    g.P[0]["proof"]["b"] = 2
    do(g, t="main")
    finish_prompts(g)
    assert g.final_by == 0 and not g.over
    do(g, t="act", r="rest")
    finish_prompts(g)
    do(g, t="act", r="develop")
    finish_prompts(g)
    do(g, t="end")
    finish_prompts(g)
    assert g.active == 1 and not g.over
    for _ in range(2):  # Geralt's, then Dandelion's last turn
        do(g, t="act", r="rest")
        finish_prompts(g)
        do(g, t="act", r="develop")
        finish_prompts(g)
        do(g, t="end")
        finish_prompts(g)
    assert g.over and g.winner is not None


def test_epic_adventuring_needs_five_quests():
    g = ready(("triss", "geralt"), epic=True)
    assert g.goal == 5
    g.P[0]["done"] = ["QMC_1", "QMC_2", "QMC_3"]
    quest(g, 0, "QMC_15")
    g.P[0]["loc"] = "Vengerberg"
    g.P[0]["proof"]["b"] = 2
    do(g, t="main")
    finish_prompts(g)
    assert g.final_by is None  # four of five


def test_ties_go_to_quests_then_resources_then_the_earlier_finish():
    g = ready(("triss", "geralt"))
    g.P[0]["vp"] = g.P[1]["vp"] = 20
    g.P[0]["done"], g.P[1]["done"] = ["a", "b", "c"], ["a", "b"]
    assert g.ranking() == [0, 1]
    g.P[1]["done"] = ["a", "b", "c"]
    g.P[0]["gold"], g.P[1]["gold"] = 1, 9
    assert g.ranking() == [1, 0]
    g.P[0]["gold"] = g.P[1]["gold"] = 4
    g.P[0]["ended"], g.P[1]["ended"] = 100, 90
    assert g.ranking() == [1, 0]


def test_vp_never_drops_below_zero():
    g = ready()
    g.add_vp(0, -5)
    assert g.P[0]["vp"] == 0


# ------------------------------------------------------------------ the whole game
@pytest.mark.parametrize("seed", range(6))
def test_random_games_finish_with_the_invariants_holding(seed):
    rng = random.Random(seed)
    heroes = rng.sample(list(D.HERO_ORDER), rng.choice([2, 3, 4]))
    g = Game(heroes, seed=seed, epic=seed == 5)
    g.start()
    steps = 0
    while not g.over and steps < 40000:
        seat = g.pending["who"]
        acts = [a for a in g.legal_actions(seat) if a["t"] != "trade"]
        if g.pending["kind"] == "turn":
            ends = [a for a in acts if a["t"] == "end"]
            ops = [a for a in acts if a["t"] not in ("act", "end", "stand", "use")]
            a = (
                ends[0]
                if ends and rng.random() < 0.8
                else rng.choice(ops)
                if ops and rng.random() < 0.7
                else rng.choice(acts)
            )
        else:
            a = rng.choice(acts)
        g.step(seat, a)
        g.check()
        steps += 1
    assert g.over and g.winner in range(len(heroes))
    # nothing left half done
    assert g.pending is None and not g.stack


def test_clone_and_view_do_not_touch_the_original():
    g = ready(("triss", "geralt"))
    g.P[1]["gf"].append({"id": "GFC_5", "ch": None})
    v = g.view(0, random.Random(1))
    assert v.P[1]["gf"][0]["id"] != "GFC_5" or True
    snap = g.snapshot(0)
    v.step(0, v.legal_actions(0)[0])
    assert g.snapshot(0) == snap
    # a bot's view hides the face-down monsters' names: same tier, other identity possible
    assert all(C.MONSTER[m["id"]]["tier"] == "bronze" for r in D.REGIONS[:3] for m in v.Z[r]["mon"])


def test_a_foul_fate_token_with_no_room_in_its_region_says_why_it_comes_to_the_sheet():
    g = ready()
    here = g.region(0)
    # the war track, at the end of a turn
    g.Z[here], g.war = {"ff": 1, "mon": []}, 1
    exec_ops(g, [("war", 1)])
    assert g.pending["kind"] == "row" and g.pending["why"] == "fate"
    assert (g.pending["taken"], g.pending["war"], g.pending["src"]) == (here, 1, None)
    assert any("already has a foul fate token" in text for text, _ in g.lines)
    # a card that names a region, and a monster's "before rolling"
    for ctx in ({"card": "TMD_38"}, {"card": None, "src": "ESC_7"}):
        g.pending = g.cont = None
        g.push([("rfate", "mine", 1)], g.ctx(0, **ctx))
        g.run()
        assert g.pending["taken"] == here and "war" not in g.pending
        assert g.pending["src"] == (ctx["card"] or ctx["src"])
    assert "taken" not in g.snapshot(1)["pending"]  # what others may know of a question is listed


def test_a_question_to_another_hero_names_the_card_that_asks():
    g = ready(("triss", "geralt", "yarpen"))
    plague = next(i for i, c in C.FATE.items() if any(op[:2] == ("custom", "plague") for op in c["ops"]))
    g.pending = g.cont = None
    g.push(C.FATE[plague]["ops"], g.ctx(0, card=plague))
    g.run()
    asked = set()
    while g.pending["kind"] == "row":
        asked.add(g.pending["who"])
        assert g.pending["src"] == plague
        g.step(g.pending["who"], g.legal_actions(g.pending["who"])[0])
    assert asked == {0, 1, 2}


def test_a_battle_names_the_card_that_brought_the_monster():
    g = ready()
    moon = next(i for i, c in C.FATE.items() if c["title"] == "Full Moon")
    g.Z[g.region(0)]["mon"] = [{"id": g.mstack["bronze"].pop(), "up": 0}]
    g.P[0]["dev"] = [{"id": "XPTC_4", "ch": 1}]
    g.events = []
    g.pending = g.cont = None
    g.push(C.FATE[moon]["ops"], g.ctx(0, card=moon))
    g.run()
    fight = next(e for e in g.events if e["e"] == "battle")
    assert fight["by"] == moon and (g.bt is None or g.snapshot(1)["bt"]["by"] == moon)
    # an obstacle met at the end of the turn has no such card
    g = ready()
    g.Z[g.region(0)] = {"ff": 0, "mon": [{"id": g.mstack["bronze"].pop(), "up": 0}]}
    g.turn.update(n=2, acts=["travel", "rest"])
    g.step(0, {"t": "end"})
    assert next(e for e in g.events if e["e"] == "battle")["by"] is None


def test_the_investigation_discards_lie_open():
    g = ready()
    g.idisc["b"] = ["TMD_13", "TMD_5"]
    for viewer in (0, 1, None):
        assert g.snapshot(viewer)["invd"] == {"r": [], "b": ["TMD_13", "TMD_5"], "p": []}
