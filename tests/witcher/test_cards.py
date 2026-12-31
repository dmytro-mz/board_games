"""Card effects and rules that the review found wrong or untested, one test each."""

from __future__ import annotations

import pytest
from wt_helpers import (
    answer,
    dev,
    do,
    exec_ops,
    finish_prompts,
    force_dice,
    hand,
    inv,
    put_card_on_top,
    ready,
    resolve,
    start_fight,
)

from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.text import ability_text


def names(g):
    return [e["e"] for e in g.events]


# ------------------------------------------------------------------ travel
def test_foul_fate_card_after_a_two_route_trip_comes_after_the_arrival_leads():
    g = ready(("triss", "geralt"))
    g.P[0]["loc"] = "Wyzima"
    do(g, t="act", r="travel")
    seen = list(g.step(0, {"t": "go", "to": "Novigrad", "n": 2}))  # Novigrad gives one lead of any colour
    seen += g.step(0, {"t": "col", "c": "b"})
    while g.pending and g.pending["kind"] != "turn":
        seen += g.step(g.pending["who"], g.legal_actions(g.pending["who"])[0])
    seq = [e["e"] for e in seen if e["e"] in ("lead", "ffcard")]
    assert seq.index("lead") < seq.index("ffcard")


def test_moving_because_of_a_card_gives_no_leads():
    g = ready(("triss", "geralt"))
    g.P[0]["loc"] = "Oxenfurt"
    exec_ops(g, [("travel", (1, 2))])
    opt = next(o for o in g.pending["opts"] if o["to"] == "Tretogor")
    answer(g, "move", t="go", to=opt["to"], n=opt["n"])
    assert g.pending is None or g.pending["kind"] == "turn"
    assert sum(g.P[0]["lead"].values()) == 0  # Tretogor would give a lead after a travel action


# ------------------------------------------------------------------ cards that say "in this region"
def test_elemental_hurts_only_heroes_in_its_region():
    g = ready(("geralt", "triss", "dandelion"))
    g.P[0]["loc"] = "Kaer Morhen"  # gray
    g.P[1]["loc"] = "Wyzima"  # red
    g.P[2]["loc"] = "Tretogor"  # gray
    m = C.MONSTER["EBC_4"]
    force_dice(g, ["shield"] * 3 + ["shield"] * 3)
    start_fight(g, {"att": m["att"], "def": m["def"], "sp": 0}, {"before": m["clauses"]["before"]})
    while g.pending and g.pending["kind"] == "row":
        answer(g, "row", t="row", r=g.pending["rows"][0])
    sev = lambda s: sum(1 for r in D.WOUNDABLE if g.P[s]["rows"][r]["wd"] == 2)  # noqa: E731
    assert sev(0) == 1 and sev(2) == 1 and sev(1) == 0


def test_band_of_thieves_takes_gold_only_in_its_region():
    g = ready(("geralt", "triss", "dandelion"))
    g.P[0]["loc"], g.P[1]["loc"], g.P[2]["loc"] = "Kaer Morhen", "Wyzima", "Tretogor"
    before = [p["gold"] for p in g.P]
    exec_ops(g, [("each_hero", (("spend", {"g": 1}),), True)])
    assert g.P[0]["gold"] == before[0] - 1 and g.P[2]["gold"] == before[2] - 1 and g.P[1]["gold"] == before[1]


# ------------------------------------------------------------------ Carmen
def test_carmen_takes_a_good_fortune_card_another_hero_discards():
    g = ready(("triss", "dandelion"))
    g.P[1]["dev"].append({"id": "XPDC_7", "ch": 2})
    g.P[0]["gf"].append({"id": "GFC_5", "ch": None})
    exec_ops(g, [("discard_gf", 1)], 0)
    assert g.pending["kind"] == "choose" and g.pending["who"] == 1
    answer(g, "choose", t="pick", i=0)
    assert g.P[1]["gf"] == [{"id": "GFC_5", "ch": None}] and g.P[1]["dev"][-1]["ch"] == 1 and "GFC_5" not in g.gfdisc


# ------------------------------------------------------------------ tasks
def test_two_tasks_for_the_same_action_both_complete():
    g = ready(("triss", "geralt"))
    g.P[0]["held"].append(
        {"id": "TCD_14", "kind": "task", "task": ["act", ["rest", {"any": 1}], [("gold", 3)]], "hk": None, "ch": 0}
    )
    g.P[0]["held"].append(
        {"id": "TMD_18", "kind": "task", "task": ["act", ["rest", {}], [("gold", 2)]], "hk": None, "ch": 0}
    )
    g.P[0]["lead"]["r"] = 1
    gold = g.P[0]["gold"]
    do(g, t="act", r="rest")
    while g.pending and g.pending["kind"] == "choose":
        answer(g, "choose", t="pick", i=0)
    finish_prompts(g)
    assert not [h for h in g.P[0]["held"] if h["kind"] == "task"] and g.P[0]["gold"] == gold + 5


# ------------------------------------------------------------------ "the hero with the most VP"
def test_a_tie_for_most_vp_is_decided_by_the_active_hero():
    g = ready(("triss", "geralt", "dandelion"))
    g.P[0]["vp"], g.P[1]["vp"], g.P[2]["vp"] = 10, 10, 3
    g.turn["seat"] = 2
    exec_ops(g, [("custom", "lose_most_vp", (2,))], 2)
    assert g.pending["kind"] == "choose" and g.pending["who"] == 2
    answer(g, "choose", t="pick", i=1)
    assert [p["vp"] for p in g.P] == [10, 8, 3]


def test_blackmail_makes_the_leader_suffer_and_pays_when_the_sheet_is_full():
    g = ready(("triss", "geralt"))
    g.P[1]["vp"] = 9
    for c in g.P[1]["rows"].values():
        c["ff"] = 1
    exec_ops(g, [("custom", "blackmail", ())], 0)
    assert g.P[1]["vp"] == 7  # no open foul fate space: 2 VP


# ------------------------------------------------------------------ ability costs
def test_suffering_for_an_ability_lets_the_hero_pick_the_space():
    g = ready(("geralt", "triss"))
    g.P[0]["dev"].append({"id": "XPGC_14", "ch": 0})  # Witcher Medallion: suffer a foul fate for a sign
    force_dice(g, ["blank", "blank", "blank", "shield", "dodge", "sword"])
    start_fight(g, {"att": 0, "def": 5, "sp": 0}, {"shbad": []})
    use = next(a for a in g.legal_actions(0) if a["t"] == "use")
    answer(g, "battle", **use)
    assert g.pending["kind"] == "row" and g.pending["why"] == "fate"


def test_swap_with_the_enemy_needs_three_leads():
    g = ready(("triss", "geralt"))
    g.P[0]["lead"] = {"r": 1, "b": 0, "p": 0}
    opts = (("war",), ("custom", "swap3", ()))
    assert not g.option_ok(0, opts)


@pytest.mark.parametrize("cid", ["EBC_4", "EMC_3"])
def test_region_cards_say_so(cid):
    from witcher.game.public import cards_public

    assert "in your region" in "".join(cards_public()[cid]["lines"])


# ------------------------------------------------------------------ options a hero cannot fulfil
def choices(g):
    return [o["ok"] for o in g.pending["opts"]] if g.pending and g.pending["kind"] == "choose" else None


@pytest.mark.parametrize("cid", ["TCD_3", "BFC_4"])  # Landslide!, Angry Mob: "or become delayed"
def test_a_delayed_hero_cannot_choose_to_become_delayed(cid):
    g = ready(("triss", "geralt"))
    resolve(g, cid)
    assert choices(g) == [True, True]
    g = ready(("triss", "geralt"))
    g.P[0]["delayed"] = True
    resolve(g, cid)
    assert g.pending["kind"] == "row"  # straight to where the wound or the foul fate goes


def test_red_herring_takes_the_lead_from_a_delayed_hero_and_nothing_when_both_are_impossible():
    g = ready(("triss", "geralt"))
    g.P[0]["delayed"], g.P[0]["lead"]["r"] = True, 1
    resolve(g, "TCD_32")
    assert g.P[0]["lead"]["r"] == 0 and g.pending["kind"] == "turn"
    g.P[0]["delayed"], g.P[0]["lead"]["r"] = True, 0
    resolve(g, "TCD_32")
    assert g.pending["kind"] == "turn"


def test_prison_visit_and_carmens_trouble_give_a_delayed_hero_no_free_reward():
    g = ready(("triss", "geralt"))
    g.P[0]["delayed"] = True
    resolve(g, "TDD_10")  # keep the card for a delay, or a purple lead: only the lead is left
    assert g.P[0]["lead"]["p"] == 1 and not g.P[0]["held"]
    resolve(g, "TDD_11")
    assert g.P[0]["lead"]["p"] == 2 and not g.P[0]["gf"] and g.pending["kind"] == "turn"


def test_illness_and_clueless_do_not_offer_a_development_card_you_do_not_have():
    g = ready(("triss", "geralt"))
    resolve(g, "BFC_11")
    assert g.pending["kind"] == "row" and g.pending["severe"]  # the severe wound
    g = ready(("triss", "geralt"))
    g.P[0]["lead"] = {"r": 1, "b": 1, "p": 1}
    resolve(g, "TDD_32")
    assert sum(g.P[0]["lead"].values()) == 0  # the three leads
    g.P[0]["dev"].append({"id": "XPTC_2", "ch": 1})
    resolve(g, "BFC_11")
    assert choices(g) == [True, True]


def test_failure_does_not_let_a_hero_without_vp_lose_one():
    g = ready(("triss", "geralt"))
    resolve(g, "BFC_40")
    assert g.pending["who"] == 1 and g.pending["kind"] == "row"  # 0 VP: suffer foul fate
    g = ready(("triss", "geralt"))
    g.P[1]["vp"] = 1
    resolve(g, "BFC_40")
    assert g.pending["who"] == 1 and choices(g) == [True, True]


def test_savolla_discards_what_the_hero_has():
    g = ready(("triss", "geralt"))
    force_dice(g, ["dodge", "ritual", "ritual"])
    g.P[0]["dev"] = [{"id": "XPTC_2", "ch": 1}]
    g.P[0]["deck"].remove("XPTC_2")
    resolve(g, "TMD_38")  # one failure, no investigation card: the development card goes
    assert not g.P[0]["dev"] and g.pending["kind"] == "turn"
    force_dice(g, ["dodge", "ritual", "ritual"])
    resolve(g, "TMD_38")
    assert g.pending["kind"] == "turn"  # nothing left to lose


def test_a_deal_with_the_enemy_needs_the_card_it_sells():
    g = ready(("triss", "geralt"))
    resolve(g, "TDD_22")
    assert g.pending["kind"] == "turn" and g.war == 0  # neither three leads nor valuable information
    inv(g, 0, "TDD_4")
    resolve(g, "TDD_22")
    assert choices(g) == [False, True, True]


# ------------------------------------------------------------------ which wound, which token
def wound(g, seat=0, **cells):
    for k, v in cells.items():
        g.set_cell(seat, k, v)


def test_rest_lets_the_hero_pick_which_minor_wounds_go():
    g = ready(("geralt", "triss"))
    wound(g, travel=1, investigate=1, develop=1, special=1)
    do(g, t="act", r="rest")
    assert g.pending["kind"] == "row" and g.pending["why"] == "rest" and len(g.pending["rows"]) == 4
    answer(g, "row", t="row", r="develop")
    answer(g, "row", t="row", r="special")
    assert dict(g.wound_cells(0)) == {"travel": 1, "investigate": 1} and g.pending["kind"] == "turn"


def test_rest_asks_nothing_when_there_is_no_choice():
    g = ready(("geralt", "triss"))
    wound(g, travel=1, develop=1)
    do(g, t="act", r="rest")
    assert not g.wound_cells(0) and g.pending["kind"] == "turn"


def test_rest_takes_one_severe_wound_of_the_heros_choice():
    g = ready(("geralt", "triss"))
    wound(g, travel=2, develop=2, special=1)
    do(g, t="act", r="rest")
    answer(g, "row", t="row", r="develop")
    assert dict(g.wound_cells(0)) == {"travel": 2, "special": 1} and g.pending["kind"] == "turn"


def test_rest_with_one_wound_of_each_kind_removes_only_one_and_turns_none():
    """Rules Reference p. 2: two minor wounds or one severe one. Only healing places turn a severe one."""
    for pick, left in (("travel", {"develop": 2}), ("develop", {"travel": 1})):
        g = ready(("geralt", "triss"))
        wound(g, travel=1, develop=2)
        do(g, t="act", r="rest")
        answer(g, "row", t="row", r=pick)
        assert dict(g.wound_cells(0)) == left and g.pending["kind"] == "turn"


def test_the_rock_elemental_costs_a_development_card():
    """The Tower Ruins, failed sword. The digital game says so in Polish and does it in every language."""
    for ruined, faces in ((True, ["blank"] * 3), (False, ["sword"] * 3)):
        g = ready(("geralt", "triss"))
        dev(g, 0, XPGC_1=0, XPGC_2=0)
        fight = C.QUEST["QCC_11"]["fight"]
        if not ruined:
            fight = ("battle", {**fight[1], "att": 1}, fight[2])
        force_dice(g, [*faces, "sword", "sword", "sword"][: 3 + 3 * (not ruined)] + ["shield"] * 3)
        exec_ops(g, [fight])
        finish_prompts(g)
        assert len(g.P[0]["dev"]) == (1 if ruined else 2)
        assert len(g.P[0]["dev"]) + len(g.P[0]["deck"]) == 15  # it goes under the hero's own deck


def test_yarpens_rest_clears_only_one_armor_space():
    g = ready(("yarpen", "triss"))
    wound(g, armor0=1, armor1=1)
    do(g, t="act", r="rest")
    assert sorted(g.P[0]["armor"]) == [0, 1] and g.pending["kind"] == "turn"
    g = ready(("yarpen", "triss"))
    wound(g, armor0=1, armor1=1, travel=1)
    do(g, t="act", r="rest")
    assert sorted(g.P[0]["armor"]) == [0, 1] and g.P[0]["rows"]["travel"]["wd"] == 0


def test_other_healing_is_not_limited_to_one_armor_space():
    g = ready(("yarpen", "triss"))
    wound(g, armor0=1, armor1=1)
    exec_ops(g, [("custom", "nenneke", ())])
    assert g.P[0]["armor"] == [0, 0]


def test_healing_waters_remove_a_minor_or_turn_a_severe_wound():
    g = ready(("triss", "geralt"))
    wound(g, travel=1, develop=2)
    exec_ops(g, [("mend", 1, 0, "heart")])
    answer(g, "row", t="row", r="develop")
    assert dict(g.wound_cells(0)) == {"travel": 1, "develop": 1}
    exec_ops(g, [("mend", 1, 0, "heart")])
    answer(g, "row", t="row", r="travel")
    assert dict(g.wound_cells(0)) == {"develop": 1}


def test_ghoul_flips_the_wound_the_hero_picks():
    g = ready(("triss", "geralt"))
    wound(g, travel=1, develop=1)
    exec_ops(g, [("flip", 1)])
    assert g.pending["why"] == "flip"
    answer(g, "row", t="row", r="develop")
    assert dict(g.wound_cells(0)) == {"travel": 1, "develop": 2}


def test_removing_one_foul_fate_token_asks_which():
    g = ready(("triss", "geralt"))
    for r in ("travel", "investigate", "rest"):
        g.P[0]["rows"][r]["ff"] = 1
    exec_ops(g, [("unfate", 1, "sheet")])
    answer(g, "row", t="row", r="investigate")
    assert g.fate_rows(0) == ["travel", "rest"]
    exec_ops(g, [("unfate", 3, "sheet")])  # up to three: both go
    assert not g.fate_rows(0)


def test_echoes_of_prophecy_moves_the_token_the_hero_picks():
    g = ready(("triss", "geralt"))
    g.P[0]["rows"]["travel"]["ff"] = g.P[0]["rows"]["rest"]["ff"] = 1
    exec_ops(g, [("custom", "fate_to_region", ())])
    answer(g, "row", t="row", r="rest")
    answer(g, "region", t="reg", r="gray")
    assert g.fate_rows(0) == ["travel"] and g.Z["gray"]["ff"] == 1


def test_brother_against_brother_moves_a_token_from_the_region_the_hero_picks():
    g = ready(("dandelion", "geralt"))
    g.P[0]["loc"] = "Wyzima"  # red, free
    exec_ops(g, [("custom", "pull_fate", ())])
    assert g.pending["regions"] == ["blue", "yellow", "green"]
    answer(g, "region", t="reg", r="green")
    assert g.Z["red"]["ff"] == 1 and g.Z["green"]["ff"] == 0 and g.Z["blue"]["ff"] == 1


# ------------------------------------------------------------------ which monster
def lair(g, reg, up=(), down=()):
    """Exactly these monsters in the region (ids face up, ids face down)."""
    for cid in (*up, *down):
        for stack in g.mstack.values():
            if cid in stack:
                stack.remove(cid)
        for z in g.Z.values():
            z["mon"] = [m for m in z["mon"] if m["id"] != cid]
    g.Z[reg]["mon"] = [{"id": c, "up": 1} for c in up] + [{"id": c, "up": 0} for c in down]


@pytest.mark.parametrize("name", ["zoltan", "remove_enemy"])
def test_the_hero_picks_which_monster_is_removed(name):
    g = ready(("triss", "geralt"))
    lair(g, "gray", up=["EBC_3"], down=["ESC_1", "ESC_2"])
    exec_ops(g, [("custom", name, ())])
    answer(g, "region", t="reg", r="gray")
    assert [o["label"] for o in g.pending["opts"]] == ["Striga", "A bronze monster (face down)"]  # alike ones once
    answer(g, "choose", t="pick", i=0)
    assert [m["id"] for m in g.Z["gray"]["mon"]] == ["ESC_1", "ESC_2"]


def test_zoltan_can_take_the_token_or_the_monster():
    g = ready(("triss", "geralt"))
    lair(g, "gray", down=["ESC_1"])
    g.Z["gray"]["ff"] = 1
    exec_ops(g, [("custom", "zoltan", ())])
    answer(g, "region", t="reg", r="gray")
    answer(g, "choose", t="pick", i=1)
    assert not g.Z["gray"]["mon"] and g.Z["gray"]["ff"] == 1


def test_regan_drives_off_the_obstacle_the_hero_picks_and_paulie_places_markers():
    assert C.COMPANION["XPYTC_3"]["title"].startswith("Regan") and C.COMPANION["XPYTC_4"]["title"].startswith("Paulie")
    assert C.COMPANION["XPYTC_4"]["ops"] == [("charge", 1, 2)]
    g = ready(("yarpen", "geralt"))
    g.P[0]["loc"] = "Kaer Morhen"  # gray, next to purple and red
    lair(g, "gray", up=["EBC_3"], down=["ESC_1"])
    exec_ops(g, C.COMPANION["XPYTC_3"]["ops"])
    answer(g, "choose", t="pick", i=0)
    assert set(g.pending["regions"]) == {"purple", "red"}
    answer(g, "region", t="reg", r="purple")
    assert [m["id"] for m in g.Z["gray"]["mon"]] == ["ESC_1"] and g.Z["purple"]["mon"][-1]["id"] == "EBC_3"


def test_too_few_monsters_for_each_region_lets_the_hero_choose_the_regions():
    g = ready(("triss", "geralt"))
    lair(g, "gray")
    g.mstack["silver"] = g.mstack["silver"][:2]
    before = {r: len(z["mon"]) for r, z in g.Z.items()}
    exec_ops(g, [("place", "silver", "each", 1, False)])
    answer(g, "region", t="reg", r="green")
    assert "green" not in g.pending["regions"]
    answer(g, "region", t="reg", r="blue")
    grown = [r for r, z in g.Z.items() if len(z["mon"]) > before[r]]
    assert sorted(grown) == ["blue", "green"] and g.pending["kind"] == "turn"


def test_full_moon_fills_the_empty_regions_before_the_fights():
    g = ready(("triss", "geralt"))
    for r in D.REGIONS:
        lair(g, r)
    g.push([("custom", "full_moon", ())], {"who": 0, "card": "BFC_32"})
    g.pending = g.cont = None
    g.run()
    seq = [e for e in names(g) if e in ("mon_in", "battle")]
    assert seq[:7] == ["mon_in"] * 6 + ["battle"]


def test_dangers_multiply_with_too_few_silver_monsters_asks_where():
    g = ready(("triss", "geralt"))  # bronze monsters in gray, purple and red
    g.mstack["silver"] = g.mstack["silver"][:1]
    exec_ops(g, [("custom", "multiply", ())])
    answer(g, "region", t="reg", r="red")
    tier = lambda r: C.MONSTER[g.Z[r]["mon"][0]["id"]]["tier"]  # noqa: E731
    assert [tier(r) for r in ("gray", "purple", "red")] == ["bronze", "bronze", "silver"]


# ------------------------------------------------------------------ "if able", markers, decks
def test_unsettling_news_goes_only_to_a_free_adjacent_region():
    g = ready(("dandelion", "geralt"))
    g.P[0]["loc"] = "Duén Canell"  # blue, next to red and yellow
    g.Z["red"]["ff"], g.Z["yellow"]["ff"] = 0, 1
    resolve(g, "TDD_28")
    assert g.pending["regions"] == ["red"]
    answer(g, "region", t="reg", r="red")
    resolve(g, "TDD_28")  # both taken: nothing happens, nothing lands on the sheet
    assert g.pending["kind"] == "turn" and not g.fate_rows(0)


def test_the_wild_hunt_takes_markers_from_the_cards_the_hero_picks():
    g = ready(("triss", "geralt"))
    g.P[0]["dev"] = [{"id": c, "ch": 3} for c in ("XPTC_1", "XPTC_2", "XPTC_3")]
    exec_ops(g, [("custom", "drain_charges", (2, True))])  # one ritual short: two markers
    answer(g, "cards", t="card", i=2)
    answer(g, "cards", t="card", i=1)
    assert [d["ch"] for d in g.P[0]["dev"]] == [3, 2, 2] and g.pending["kind"] == "turn"


def test_divination_looks_at_any_deck():
    g = ready(("triss", "geralt"))
    g.P[0]["dev"].append({"id": "XPTC_9", "ch": 1})
    g.P[0]["deck"].remove("XPTC_9") if "XPTC_9" in g.P[0]["deck"] else None
    put_card_on_top(g.gfdeck, "GFC_5")
    put_card_on_top(g.gfdeck, "GFC_6")
    do(g, t="use", src="dev", i=len(g.P[0]["dev"]) - 1, a=0, p=0, alt=0)
    labels = [o["label"] for o in g.pending["opts"]]
    assert len(labels) == 10  # three investigation, foul fate, good fortune, three quest, two development decks
    answer(g, "choose", t="pick", i=labels.index("Good fortune"))
    assert g.pending["cards"] == ["GFC_6", "GFC_5"] and g.pending["secret"]
    answer(g, "cards", t="card", i=1)
    assert g.gfdeck[-1] == "GFC_5" and g.gfdeck[0] == "GFC_6"
    g.check()


def test_lodge_ring_puts_a_marker_back_on_the_spell_that_spent_one():
    g = ready(("triss", "geralt"))
    g.P[0]["dev"] = [{"id": "XPTC_2", "ch": 1}, {"id": "XPTC_15", "ch": 3}]
    g.P[0]["rows"]["rest"]["ff"] = 1
    assert not [a for a in g.legal_actions(0) if a["t"] == "use" and a["i"] == 1]  # no use of its own
    do(g, t="use", src="dev", i=0, a=0, p=0, alt=0)  # Aenye
    assert g.pending["kind"] == "choose" and g.pending["src"] == "XPTC_15"
    answer(g, "choose", t="pick", i=0)
    assert [d["ch"] for d in g.P[0]["dev"]] == [1, 2] and not g.fate_rows(0)


def test_dangerous_travel_fights_the_enemy_printed_on_the_card():
    g = ready(("triss", "geralt"))
    inv(g, 0, "TCD_39", "hold")
    g.P[0]["held"][-1]["hk"] = "dangerous_travel"
    force_dice(g, ["blank"] * 3 + ["dodge"])
    loc = g.P[0]["loc"]
    do(g, t="act", r="travel")
    assert g.P[0]["rows"]["travel"]["wd"] == 2 and g.P[0]["loc"] == loc  # lost: no move, a severe wound
    assert any('in the battle of "Dangerous Travel"' in t for t, _ in g.lines)


# ------------------------------------------------------------------ cards in play are open
KEPT = {"GFC_3": "Bodyguard", "GFC_8": "A Dwarven Armorer", "GFC_10": "A Healer's Tools"}


@pytest.mark.parametrize("cid", KEPT)
def test_a_card_to_keep_is_played_on_the_heros_own_turn_and_lies_open_at_once(cid):
    import random

    g = ready(("triss", "geralt"))
    hand(g, 0, cid, "GFC_5")
    assert g.snapshot(1)["players"][0]["gfup"] == [] and cid not in str(g.snapshot(1))
    play = next(a for a in g.legal_actions(0) if a["t"] == "use" and a["i"] == 0)
    do(g, **play)
    assert g.P[0]["gf"][0] == {"id": cid, "ch": 3} and g.pending["kind"] == "turn" and not g.gfdisc
    assert any(f'plays "{KEPT[cid]}"' in t for t, _ in g.lines)
    assert not [a for a in g.legal_actions(0) if a["t"] == "use" and a["i"] == 0]  # nothing more to do with it now
    for viewer in (1, None):
        seen = g.snapshot(viewer)["players"][0]
        assert seen["gfup"] == [{"id": cid, "ch": 3}] and seen["gf"] == 2 and "GFC_5" not in str(g.snapshot(viewer))
    for s in range(5):  # a bot across the table knows it too
        assert g.view(1, random.Random(s)).P[0]["gf"][0]["id"] == cid
    g.check()


def test_a_card_to_keep_is_no_help_from_the_hand():
    g = ready(("triss", "geralt"))
    hand(g, 0, "GFC_3", "GFC_8")
    start_fight(g, {"att": 0, "def": 9, "sp": 0})
    assert not [e for e in g.events if e["e"] == "ability"] and g.pending["kind"] == "turn"  # nothing to play: resolved
    g = ready(("triss", "geralt"))
    hand(g, 0, "GFC_10")
    wound(g, travel=2, develop=2)
    do(g, t="act", r="rest")
    answer(g, "row", t="row", r="travel")
    assert g.pending["kind"] == "turn" and dict(g.wound_cells(0)) == {"develop": 2}


def test_the_markers_of_a_kept_card_are_spent_in_later_battles():
    g = ready(("triss", "geralt"))
    hand(g, 0, "GFC_8")
    g.P[0]["gf"][0]["ch"] = 3
    for left in (2, 1):
        force_dice(g, ["blank", "blank", "blank", "ritual"])
        start_fight(g, {"att": 0, "def": 9, "sp": 0})
        answer(g, "battle", **next(a for a in g.legal_actions(0) if a["t"] == "use"))
        assert g.P[0]["gf"][0]["ch"] == left and g.bt_res()["sh"] == 1
        answer(g, "battle", t="bgo")


def test_a_good_fortune_card_with_markers_can_be_played_only_in_ones_own_turn():
    g = ready(("triss", "geralt"))
    hand(g, 1, "GFC_8")
    assert not g.legal_actions(1) and not [a for a in g.legal_actions(0) if a["t"] == "use"]


def test_a_foul_fate_for_a_taken_region_lands_on_the_sheet_of_the_hero_it_was_given_to():
    g = ready(("triss", "geralt"))
    reg = g.region(1)
    g.Z[reg]["ff"] = 1
    exec_ops(g, [("rfate", "mine", 1, False)], 1)  # Geralt meets an Arachas while it is Triss's turn (Full Moon)
    assert g.pending["who"] == 1 and g.pending["why"] == "fate"


def test_bushwhacked_costs_two_leads_or_a_battle():
    g = ready(("triss", "geralt"))
    g.P[0]["lead"] = {"r": 1, "b": 0, "p": 0}  # too few: it is a battle (Rules Reference, "Spending")
    force_dice(g, ["blank", "blank", "blank", "ritual"])
    resolve(g, "BFC_35")
    fought = next(e for e in g.events if e["e"] == "battle")
    assert fought["enemy"] == {"att": 3, "def": 0, "sp": 0} and g.P[0]["delayed"] and not any(g.P[0]["lead"].values())
    g = ready(("triss", "geralt"))
    g.P[0]["lead"] = {"r": 1, "b": 1, "p": 0}
    resolve(g, "BFC_35")
    assert choices(g) == [True, True]


# ------------------------------------------------------------------ quest decks that run out
def test_yarpen_draws_from_a_quest_deck_whose_cards_are_all_discarded():
    g = ready(("yarpen", "geralt"))
    for k in "cd":
        g.qdisc[k] += g.qdeck[k]
        g.qdeck[k].clear()
    g.P[0]["quest"] = None
    g.pending = g.cont = None
    g.quest_draw(0, g.ctx(0))
    g.run()
    assert g.pending["why"] == "qdeck" and choices(g) == [True, True]
    answer(g, "choose", t="pick", i=1)
    assert g.pending["why"] == "quest" and len(g.pending["cards"]) == 2
    g.qdeck["c"].clear()
    g.qdisc["c"].clear()  # only the diplomacy deck is left: no question
    g.pending = g.cont = None
    g.quest_draw(0, g.ctx(0))
    g.run()
    assert g.pending["why"] == "quest"


# ------------------------------------------------------------------ a card is offered when it does something
def offered(g, seat=0):
    """The cards `seat` may use now: (id, with the extra cost)."""
    return {(g.src_id(seat, a), a["p"]) for a in g.legal_actions(seat) if a["t"] == "use"}


def test_a_fine_meal_is_offered_for_any_part_of_it():
    g = ready(("triss", "geralt"))
    hand(g, 0, "GFC_9")
    assert not offered(g)
    g.P[0]["rows"]["travel"]["ff"] = 1
    assert offered(g) == {("GFC_9", 0)}  # only the foul fate; paying more would bring nothing more
    wound(g, develop=2)
    assert offered(g) == {("GFC_9", 0), ("GFC_9", 1)}
    use = next(a for a in g.legal_actions(0) if a["t"] == "use" and a["p"])
    do(g, **use)
    assert not g.wound_cells(0) and not g.fate_rows(0)


def test_siegfried_is_offered_for_the_foul_fate_of_the_region_alone():
    g = ready(("triss", "geralt"))
    hand(g, 0, "GFC_6")
    g.Z[g.region(0)]["ff"] = 1
    assert offered(g) == {("GFC_6", 1)}
    g.P[0]["gold"] = 0
    assert not offered(g)
    g.P[0]["rows"]["rest"]["ff"] = 1
    assert offered(g) == {("GFC_6", 0)}


def test_paying_more_for_a_card_must_bring_more():
    g = ready(("triss", "geralt"))
    hand(g, 0, "GFC_2", "GFC_13")  # Nenneke: a severe or two minor wounds, for a coin one more · Zoltan: two obstacles
    wound(g, travel=1, develop=1)
    for z in g.Z.values():
        z.update(ff=0, mon=[])
    g.Z["gray"]["ff"] = 1
    assert offered(g) == {("GFC_2", 0), ("GFC_13", 0)}
    wound(g, investigate=2)
    g.Z["red"]["ff"] = 1
    assert offered(g) == {("GFC_2", 0), ("GFC_2", 1), ("GFC_13", 0), ("GFC_13", 1)}


def test_the_keg_heals_minor_wounds_only():
    g = ready(("yarpen", "geralt"))
    dev(g, 0, XPYC_9=1)
    wound(g, travel=2)
    assert not offered(g)
    wound(g, develop=1)
    assert offered(g) == {("XPYC_9", 0)}


def test_battle_cards_that_change_nothing_are_not_offered():
    g = ready(("geralt", "triss"))
    dev(g, 0, XPGC_3=0, XPGC_5=0)  # Heliotrop doubles shields, Aard swords
    force_dice(g, ["blank", "sword", "blank", "sign", "sign", "sword"])
    start_fight(g, {"att": 9, "def": 9, "sp": 0})
    assert offered(g) == {("XPGC_5", 0)}
    g = ready(("geralt", "triss"))
    dev(g, 0, XPGC_7=1, XPGC_12=1)  # nothing happens before rolling, no minor wounds: neither potion helps
    start_fight(g, {"att": 9, "def": 9, "sp": 0}, {"shbad": [("hurt", 0, 1, False)]})
    assert not offered(g)


def test_a_potion_works_once_at_the_start_of_a_battle():
    g = ready(("geralt", "triss"))
    dev(g, 0, XPGC_10=3)  # Maribor Forest: a sword, a shield or a ritual, as printed
    start_fight(g, {"att": 9, "def": 9, "sp": 0})
    answer(g, "btstart", **next(a for a in g.legal_actions(0) if a["t"] == "use" and a["alt"] == 2))
    assert g.P[0]["dev"][-1]["ch"] == 2 and g.bt["adj"] == {"sp": 1} and g.bt["dice"]  # the dice are rolled at once


# ------------------------------------------------------------------ three leads of another colour
def test_a_deal_with_the_enemy_gives_a_colour_that_was_not_spent():
    g = ready(("triss", "geralt"))
    g.P[0]["lead"] = {"r": 3, "b": 1, "p": 0}
    exec_ops(g, [("custom", "swap3", ())])
    assert g.pending["why"] == "swap3" and g.pending["cols"] == ["b", "p"]  # three leads that are not red are not there
    answer(g, "colour", t="col", c="b")
    assert g.P[0]["lead"] == {"r": 0, "b": 4, "p": 0} and g.pending["kind"] == "turn"


def test_a_deal_with_the_enemy_lets_the_hero_pick_which_leads_go():
    g = ready(("triss", "geralt"))
    g.P[0]["lead"] = {"r": 2, "b": 0, "p": 2}
    exec_ops(g, [("custom", "swap3", ())])
    answer(g, "colour", t="col", c="b")  # the only colour four such leads can buy
    for c in "rpr":
        assert set(g.pending["cols"]) <= {"r", "p"}
        if g.pending["kind"] == "colour":
            answer(g, "colour", t="col", c=c)
    assert g.P[0]["lead"] == {"r": 0, "b": 3, "p": 1}


def test_swapping_leads_is_refused_when_every_colour_would_have_to_go():
    g = ready(("triss", "geralt"))
    g.P[0]["lead"] = {"r": 1, "b": 1, "p": 1}
    assert not g.can_do(0, ("custom", "swap3", ()))


# ------------------------------------------------------------------ Carmen sees every discard
def test_carmen_sees_a_kept_card_lose_its_last_marker():
    g = ready(("geralt", "dandelion"))
    dev(g, 1, XPDC_7=1)
    hand(g, 0, "GFC_8")
    g.P[0]["gf"][0]["ch"] = 1
    force_dice(g, ["shield", "blank", "blank", "shield", "ritual", "ritual"])
    start_fight(g, {"att": 0, "def": 9, "sp": 0})
    answer(g, "battle", **next(a for a in g.legal_actions(0) if a["t"] == "use"))
    assert g.pending["who"] == 1 and g.pending["src"] == "XPDC_7"
    answer(g, "choose", t="pick", i=0)
    assert [c["id"] for c in g.P[1]["gf"]] == ["GFC_8"] and not g.P[0]["gf"]
    g.check()


def test_carmen_sees_the_cards_the_protector_turns_down():
    g = ready(("geralt", "dandelion"))
    dev(g, 1, XPDC_7=2)
    g.pending = g.cont = None
    g.push([("custom", "protector", ())], g.ctx(0, res={"sw": 4}, card="TCD_13"))
    g.run()
    drawn = list(g.pending["cards"])
    answer(g, "cards", t="card", i=0)
    assert g.pending["who"] == 1 and [c["id"] for c in g.P[0]["gf"]] == drawn[:1] and g.gfdisc[-1] == drawn[1]


def test_every_way_to_discard_good_fortune_is_one_function():
    import inspect

    from witcher.game import abil, effects, engine, fight

    code = "".join(inspect.getsource(m) for m in (abil, effects, engine, fight))
    assert code.count("self.gfdisc.append(") == 1


# ------------------------------------------------------------------ Dark Times
def test_dark_times_asks_how_many_markers():
    g = ready(("triss", "geralt"))
    dev(g, 0, XPTC_3=3, XPTC_4=1)
    resolve(g, "BFC_27")
    assert g.pending["src"] == "BFC_27" and g.pending["chs"] == [3, 1] and "suffer" in g.pending["skip"]
    answer(g, "cards", t="card", i=0)
    assert (g.pending["kind"], g.pending["min"], g.pending["max"]) == ("count", 1, 3)
    answer(g, "count", t="n", n=2)
    assert g.P[0]["dev"][0]["ch"] == 1 and g.pending["why"] == "fate"
    answer(g, "row", t="row", r="rest")
    assert g.fate_rows(0) == ["rest"] and g.pending["kind"] == "turn"


def test_dark_times_with_one_marker_or_none_spent():
    g = ready(("triss", "geralt"))
    dev(g, 0, XPTC_3=3, XPTC_4=1)
    resolve(g, "BFC_27")
    answer(g, "cards", t="card", i=1)  # nothing to ask: the one marker goes, two foul fates come
    answer(g, "row", t="row", r="rest")
    answer(g, "row", t="row", r="travel")
    assert g.P[0]["dev"][1]["ch"] == 0 and g.pending["kind"] == "turn"
    g = ready(("triss", "geralt"))
    dev(g, 0, XPTC_3=3)
    resolve(g, "BFC_27")
    answer(g, "cards", t="skip")
    finish_prompts(g)
    assert g.P[0]["dev"][0]["ch"] == 3 and len(g.fate_rows(0)) == 3


# ------------------------------------------------------------------ Bernie Hofmeier
def bernie(*places, ch=1):
    g = ready(("dandelion", "geralt", "triss"))
    dev(g, 0, XPDC_6=ch)
    for p, loc in zip(g.P, places, strict=True):
        p["loc"] = loc
    g.P[0]["lead"] = {"r": 9, "b": 9, "p": 9}
    g.P[0]["gold"] = 9
    return g


def test_bernie_completes_one_support_quest_elsewhere_in_the_region():
    g = bernie("Novigrad", "Oxenfurt", "Wyzima", ch=2)
    assert not [a for a in g.legal_actions(0) if a["t"] == "sup"]
    do(g, **next(a for a in g.legal_actions(0) if a["t"] == "use"))
    assert g.pending["why"] == "support" and len(g.pending["opts"]) == 2
    answer(g, "choose", t="pick", i=1)
    assert [p["quest"]["sup"] for p in g.P] == [0, 0, 1] and g.P[0]["vp"] == 6
    assert not [a for a in g.legal_actions(0) if a["t"] in ("sup", "use")]  # once per turn, one quest


def test_bernie_is_offered_only_with_somebody_to_help():
    assert not offered(bernie("Novigrad", "Cintra", "Rivia"))  # nobody in the region
    assert not offered(bernie("Novigrad", "Novigrad", "Rivia"))  # at the same place no help from Bernie is needed
    g = bernie("Novigrad", "Oxenfurt", "Rivia")
    assert offered(g) == {("XPDC_6", 0)}
    g.P[0]["lead"], g.P[0]["gold"] = {"r": 0, "b": 0, "p": 0}, 0
    assert not offered(g)


# ------------------------------------------------------------------ travelling and meeting obstacles
def test_no_travel_card_is_offered_for_a_journey_that_was_cancelled():
    g = ready(("triss", "geralt"))
    dev(g, 0, XPTC_6=1)
    hand(g, 0, "GFC_20")
    inv(g, 0, "TCD_39", "hold")
    g.P[0]["held"][-1]["hk"] = "dangerous_travel"
    force_dice(g, ["blank"] * 3 + ["dodge"])
    war = g.war
    do(g, t="act", r="travel")
    assert g.pending["kind"] == "turn" and g.war == war and len(g.P[0]["gf"]) == 1 and g.P[0]["dev"][-1]["ch"] == 1


def end_turn(g):
    g.turn["n"] = 2
    do(g, t="end")


def test_an_obstacle_already_ignored_does_not_call_for_another_card():
    g = ready(("triss", "geralt"))
    dev(g, 0, XPTC_1=1)
    hand(g, 0, "GFC_12")
    lair(g, g.region(0))
    g.Z[g.region(0)]["ff"] = 1
    end_turn(g)
    assert len(g.pending["opts"]) == 3
    answer(g, "choose", t="pick", i=0)
    assert g.active == 1 and len(g.P[0]["gf"]) == 1 and g.war == 0


def test_ignoring_the_monsters_leaves_the_foul_fate_and_the_card_for_it():
    g = ready(("yarpen", "geralt"))
    dev(g, 0, XPYC_11=2)
    lair(g, g.region(0), down=["ESC_1"])
    g.Z[g.region(0)]["ff"] = 1
    end_turn(g)
    answer(g, "choose", t="pick", i=0)  # Diplomatic Immunity: only the monster is left, no more cards
    assert g.bt or g.active == 1


def test_echoes_of_prophecy_offers_no_foul_fate_the_hero_does_not_have():
    g = ready(("triss", "geralt"))
    resolve(g, "TMD_16")
    assert g.P[0]["lead"]["b"] == 1 and g.pending["kind"] == "turn"
    g.P[0]["rows"]["rest"]["ff"] = 1
    resolve(g, "TMD_16")
    assert choices(g) == [True, True]


def test_alike_monsters_are_one_option_and_no_question_alone():
    g = ready(("geralt", "triss"))
    lair(g, g.region(0), down=["ESC_1", "ESC_2"])
    g.Z[g.region(0)]["ff"] = 1
    end_turn(g)
    assert [o["label"] for o in g.pending["opts"]] == ["The foul fate token", "A bronze monster (face down)"]
    g = ready(("geralt", "triss"))
    lair(g, g.region(0), down=["ESC_1", "ESC_2"])
    exec_ops(g, [("custom", "full_moon", ())])
    assert "battle" in names(g) and not (g.pending["kind"] == "choose" and g.pending.get("why") == "obstacle")


def test_an_obstacle_option_carries_the_card_of_a_face_up_monster_only():
    g = ready(("geralt", "triss"))
    lair(g, g.region(0), up=["EBC_3"], down=["ESC_1"])
    g.Z[g.region(0)]["ff"] = 1
    end_turn(g)
    assert [o.get("mon", "-") for o in g.pending["opts"]] == ["-", "EBC_3", None]
    assert "ESC_1" not in str(g.snapshot(0)["pending"])


def test_an_empty_stack_places_nothing_and_asks_nothing():
    g = ready(("triss", "geralt"))
    g.mstack["gold"] = []
    resolve(g, "TCD_20")  # The Legend of the Graveyard Tarantula
    assert g.pending["kind"] == "turn" and any("No gold monster is left" in t for t, _ in g.lines)
    g.mstack["silver"], g.war, g.lines = [], 2, []
    g.advance_war()
    said = " ".join(t for t, _ in g.lines)
    assert "none is left" in said and "appears" not in said


# ------------------------------------------------------------------ dice
def test_a_spent_die_is_not_rolled_again():
    g = ready(("triss", "geralt"))
    hand(g, 0, "GFC_3")  # Bodyguard: reroll one battle die
    g.P[0]["gf"][0]["ch"] = 3
    force_dice(g, ["sword", "blank", "blank", "dodge"])
    start_fight(g, {"att": 0, "def": 9, "sp": 0})
    assert g.reroll_sets("one") == [[0], [1], [2]]
    answer(g, "battle", t="bconv")
    assert g.reroll_sets("one") == [[1], [2]] and g.reroll_sets("battle") == [[1], [2], [1, 2]]
    force_dice(g, ["shield", "shield"])
    answer(g, "battle", **next(a for a in g.legal_actions(0) if a["t"] == "use"))
    assert g.pending["subsets"] == [[1], [2]]
    answer(g, "dice", t="rr", dice=[1])
    assert g.bt_res()["sh"] == 2 and g.bt["dice"][0]["f"] == "sword"


def test_a_doubled_die_is_not_rolled_again():
    g = ready(("geralt", "triss"))
    dev(g, 0, XPGC_3=0)  # Heliotrop: each shield produces one more
    hand(g, 0, "GFC_3")
    g.P[0]["gf"][0]["ch"] = 3
    force_dice(g, ["shield", "sword", "shield", "sign", "sign", "sword"])
    start_fight(g, {"att": 0, "def": 9, "sp": 0})
    heliotrop = next(a for a in g.legal_actions(0) if a["t"] == "use" and a["src"] == "dev")
    answer(g, "battle", **heliotrop)
    assert g.bt_res()["sh"] == 4 and g.reroll_sets("battle") == [[1]]
    assert g.reroll_sets("hero") == [[3], [4], [5], [3, 5], [4, 5]]  # one of the two signs paid for the card


def drink(g, *ids):
    """Use these potions before the roll, then roll."""
    for cid in ids:
        i = next(i for i, d in enumerate(g.P[0]["dev"]) if d["id"] == cid)
        answer(g, "btstart", **next(a for a in g.legal_actions(0) if a["t"] == "use" and a["i"] == i))
    if g.pending["kind"] == "btstart":
        answer(g, "btstart", t="bgo")


def rerolls(g):
    return {a["d"] for a in g.legal_actions(0) if a["t"] == "brr"}


@pytest.mark.parametrize(("cid", "kind", "dice"), [("XPGC_8", "battle", {0, 1, 2}), ("XPGC_13", "hero", {3, 4, 5})])
def test_brock_rolls_battle_dice_again_and_zeugls_vigor_hero_dice(cid, kind, dice):
    """As in the box (FFG's preview of Geralt, 21 Nov 2014); the digital game has the words of Brock on both."""
    assert f"any number of {kind} dice" in words(cid)
    g = ready(("geralt", "triss"))
    dev(g, 0, **{cid: 2})
    force_dice(g, ["blank", "blank", "blank", "shield", "dodge", "ritual"])
    start_fight(g, {"att": 9, "def": 9, "sp": 0})
    drink(g, cid)
    assert g.P[0]["dev"][-1]["ch"] == 1 and rerolls(g) == {kind}
    answer(g, "battle", t="brr", d=kind)
    assert g.pending["why"] == kind and len(g.pending["subsets"]) == 7
    assert {i for s in g.pending["subsets"] for i in s} == dice
    pick = sorted(dice)[1:]  # any number: two of the three; the third keeps its face
    before = [d["f"] for d in g.bt["dice"]]
    force_dice(g, ["shield", "shield"] if kind == "battle" else ["sign", "dsword"])
    answer(g, "dice", t="rr", dice=pick)
    after = next(e for e in g.events if e["e"] == "brerolled")
    assert after["idx"] == pick and [d["s"] for d in after["dice"]] == ["b"] * 3 + ["h"] * 3
    assert [d["f"] for d in after["dice"]] == (
        ["blank", "shield", "shield", "shield", "dodge", "ritual"]
        if kind == "battle"
        else [*before[:4], "sign", "dsword"]
    )
    assert any(f"rerolls 2 {kind} dice" in t for t, _ in g.lines)
    assert not g.pending or g.pending["kind"] != "battle" or not rerolls(g)  # once in the battle


def words(cid):
    return ability_text(C.DEV[cid]["abil"][0])


def test_both_potions_help_in_one_battle_each_with_its_own_dice():
    g = ready(("geralt", "triss"))
    dev(g, 0, XPGC_8=1, XPGC_13=1)
    force_dice(g, ["blank"] * 3 + ["shield", "dodge", "ritual"])
    start_fight(g, {"att": 9, "def": 9, "sp": 0})
    drink(g, "XPGC_8", "XPGC_13")
    assert rerolls(g) == {"battle", "hero"}
    answer(g, "battle", t="brr", d="hero")
    answer(g, "dice", t="rr", dice=[3])
    assert rerolls(g) == {"battle"}


def test_a_hero_die_whose_result_was_spent_or_doubled_is_not_rolled_again():
    g = ready(("geralt", "triss"))
    dev(g, 0, XPGC_13=1, XPGC_5=0)  # Aard: a sign, and each sword produces one more
    force_dice(g, ["blank", "blank", "sword", "sign", "dodge", "sword"])
    start_fight(g, {"att": 9, "def": 9, "sp": 0})
    drink(g, "XPGC_13")
    assert len(g.reroll_sets("hero")) == 7
    answer(g, "battle", **next(a for a in g.legal_actions(0) if a["t"] == "use"))
    assert g.reroll_sets("hero") == [[4]]  # the sign is spent and the swords are doubled: only the dodge is left
    answer(g, "battle", t="brr", d="hero")
    assert g.pending["subsets"] == [[4]]


def test_zeugls_vigor_rolls_only_the_hero_dice_that_are_in_the_battle():
    g = ready(("geralt", "triss"))
    dev(g, 0, XPGC_13=1)
    g.P[0]["held"].append({"id": "TCD_36", "kind": "hold", "hk": "sore_joints", "ch": 0})
    force_dice(g, ["blank"] * 3 + ["dodge", "ritual"])
    start_fight(g, {"att": 9, "def": 9, "sp": 0})
    answer(g, "choose", t="pick", i=0)  # the first hero die stays on the table
    drink(g, "XPGC_13")
    assert g.reroll_sets("hero") == [[3], [4], [3, 4]]
    answer(g, "battle", t="brr", d="hero")
    force_dice(g, ["dsword"])  # a face only the third hero die has, which is die 4 of this battle
    answer(g, "dice", t="rr", dice=[4])
    assert next(e for e in g.events if e["e"] == "brerolled")["dice"][4]["f"] == "dsword"
    g = ready(("geralt", "triss"))
    dev(g, 0, XPGC_13=1)
    g.P[0]["held"] += [{"id": "TCD_36", "kind": "hold", "hk": "sore_joints", "ch": 0} for _ in range(3)]
    start_fight(g, {"att": 9, "def": 9, "sp": 0})
    assert not [e for e in g.events if e["e"] == "ability"]  # no hero die in the battle: the potion is not offered
    assert g.pending["kind"] == "turn"


def test_the_hero_picks_the_die_that_stays_on_the_table():
    g = ready(("geralt", "triss"))
    g.P[0]["held"].append({"id": "TCD_36", "kind": "hold", "hk": "sore_joints", "ch": 0})
    start_fight(g, {"att": 9, "def": 9, "sp": 0})
    assert g.pending["why"] == "cut" and len(g.pending["opts"]) == 3 and "{sign}" in g.pending["opts"][0]["label"]
    answer(g, "choose", t="pick", i=0)
    rolled = next(e for e in g.events if e["e"] == "broll")
    assert [d["s"] for d in rolled["dice"]] == ["b", "b", "b", "h", "h"]
    g = ready(("triss", "geralt"))
    g.P[0]["held"].append({"id": "TCD_36", "kind": "hold", "hk": "sore_joints", "ch": 0})
    force_dice(g, ["blank", "blank", "blank"])
    start_fight(g, {"att": 9, "def": 9, "sp": 0})
    assert next(e for e in g.events if e["e"] == "broll")["dice"] == [{"s": "b", "f": "blank"}] * 3


@pytest.mark.parametrize("cid", ["TMD_38", "TDD_27", "TCD_12", "TMD_25"])
def test_hero_dice_are_shown_and_told(cid):
    g = ready(("triss", "geralt"))
    dev(g, 0, XPTC_2=1)
    g.lines = []
    resolve(g, cid)
    if g.pending["kind"] == "count":  # Visit to the Antiquary: a roll for each coin
        answer(g, "count", t="n", n=2)
    rolls = [e for e in g.events if e["e"] == "roll"]
    assert rolls and all(e["card"] == cid and e["s"] == 0 and len(e["faces"]) == 1 for e in rolls)
    assert any(f'rolls the hero die for "{C.INV[cid]["title"]}"' in t for t, _ in g.lines)


@pytest.mark.parametrize(
    ("hk", "cid", "row"),
    [("breakthrough", "TMD_19", "develop"), ("urgent_pursuit", "TMD_20", "travel"), ("hide_seek", "TDD_14", "travel")],
)
def test_kept_cards_show_their_rolls(hk, cid, row):
    g = ready(("triss", "geralt"))
    inv(g, 0, cid, "hold")
    g.P[0]["held"][-1]["hk"] = hk
    seen = list(g.step(0, {"t": "act", "r": row}))
    while g.pending["kind"] != "turn":
        seen += g.step(g.pending["who"], g.legal_actions(g.pending["who"])[0])
    assert [e["card"] for e in seen if e["e"] == "roll"] == [cid]


def test_archery_training_and_an_apparition_are_shown_and_told():
    g = ready(("triss", "geralt"))
    force_dice(g, ["sword", "sword", "shield"])
    g.lines = []
    resolve(g, "TCD_21")
    roll = next(e for e in g.events if e["e"] == "roll")
    assert roll["battle"] and roll["ok"] == 2 and g.P[0]["lead"]["r"] == 2
    assert any("2 swords" in t for t, _ in g.lines)
    g.events, g.lines = [], []
    resolve(g, "BFC_5")
    shown = next(e for e in g.events if e["e"] == "invdraw")
    assert shown["reveal"] and shown["n"] == len(shown["cards"]) == 3
    assert all(C.INV[c]["title"] in g.lines[0][0] for c in shown["cards"])


# ------------------------------------------------------------------ battles of cards
def test_a_battle_names_the_card_that_holds_its_clauses():
    from witcher.game.public import cards_public

    cat = cards_public()
    fought = {c for c, x in cat.items() if x.get("enemy")}
    assert len(fought) == 35 and sum(c.startswith("Q") for c in fought) == 14 - 1  # twelve main quests, The Mad Priest
    for cid in fought | set(C.MONSTER):
        e = cat[cid].get("enemy") or cat[cid]
        assert len(e["lines"]) == len(e["keys"]) and (e["att"] or e["def"] or e["sp"])
    g = ready(("triss", "geralt"))
    dev(g, 0, XPTC_4=1)
    force_dice(g, ["blank", "blank", "blank", "ritual"])
    resolve(g, "BFC_28")  # Deserters
    bt = g.snapshot(1)["bt"]
    assert bt["card"] == "BFC_28" and cat["BFC_28"]["enemy"]["keys"] == ["swbad"]
    assert "{w}" in cat["BFC_28"]["enemy"]["lines"][0]


def test_prompts_name_the_card_they_come_from():
    g = ready(("triss", "geralt"))
    lair(g, g.region(0), up=["EBC_2"])  # Nidhogg: a severe wound before rolling
    end_turn(g)
    assert g.pending["why"] == "wound" and g.pending["src"] == "EBC_2"
    g = ready(("triss", "geralt"))
    hand(g, 0, "GFC_7")  # Vesemir: three development cards, keep one
    do(g, **next(a for a in g.legal_actions(0) if a["t"] == "use" and not a["p"]))
    assert g.pending["src"] == "GFC_7" and "GFC_7" not in str(g.snapshot(1)["pending"])


# ------------------------------------------------------------------ Shani, the Signet, the moment a quest is complete
def setback_on_top(g, col="r"):
    bad = next(c for c in g.idecks[col] if C.INV[c]["setback"])
    put_card_on_top(g.idecks[col], bad)
    return bad


def test_a_meeting_with_shani_lets_the_hero_choose_the_deck_of_the_new_card():
    g = ready(("triss", "geralt"))
    hand(g, 0, "GFC_19")
    bad = setback_on_top(g)
    exec_ops(g, [("inv", "r", 1, 0)])
    answer(g, "choose", t="pick", i=1)  # with the coin
    assert g.pending["why"] == "deck" and bad in g.idisc["r"]
    put_card_on_top(g.idecks["p"], "TDD_24")
    answer(g, "choose", t="pick", i=2)
    assert any(e["e"] == "invcard" and e["card"] == "TDD_24" for e in g.events)


def test_the_signet_shuffles_the_discards_back_in_first():
    g = ready(("yarpen", "triss"))
    dev(g, 0, XPYC_14=1)
    g.gfdisc, g.gfdeck = g.gfdeck[1:], g.gfdeck[:1]
    top = g.gfdeck[0]
    do(g, **next(a for a in g.legal_actions(0) if a["t"] == "use"))
    answer(g, "choose", t="pick", i=1)
    peek = next(e for e in g.events if e["e"] == "peek")
    assert len(peek["cards"]) == 2 and peek["cards"][0] == top and not g.gfdisc and len(g.gfdeck) == 20


def test_half_a_century_of_poetry_counts_where_the_quest_was_completed():
    from wt_helpers import quest

    g = ready(("geralt", "dandelion"))
    quest(g, 0, "QCC_6")  # Decimated Partisans: the consequences take the hero to Cintra
    g.P[0]["loc"], g.P[1]["loc"] = "Novigrad", "Oxenfurt"
    g.P[0]["proof"]["r"] = 2
    dev(g, 1, XPDC_12=0)
    do(g, t="main")
    finish_prompts(g)
    assert g.P[0]["loc"] == "Cintra" and g.P[1]["vp"] == 1


def test_sore_joints_are_over_before_the_consequences_of_the_quest():
    from wt_helpers import quest

    g = ready(("dandelion", "geralt"))
    quest(g, 0, "QDC_1")  # The Mad Priest is fought among the consequences
    g.P[0]["loc"] = "Tretogor"
    g.P[0]["proof"].update(r=1, p=1)
    g.P[0]["held"].append({"id": "TCD_36", "kind": "hold", "hk": "sore_joints", "ch": 0})
    do(g, t="main")
    assert not g.held_of(0, "sore_joints")


# ------------------------------------------------------------------ the log
def test_the_log_tells_what_was_gained_spent_and_traded():
    g = ready(("triss", "geralt"))
    g.lines = []
    exec_ops(g, [("lead", ("r", "r")), ("gold", 3)])
    assert [t for t, _ in g.lines] == ["Triss receives 2 red leads and 3 gold"]
    g.P[1]["loc"] = g.P[0]["loc"]
    do(g, t="trade", s=1, give={"r": 2, "g": 1}, get={"g": 2})
    assert any("2 red leads and 1 gold for 2 gold" in t for t, _ in g.lines)
    answer(g, "trade", t="accept")
    assert [t for t, _ in g.lines] == ["Triss gives Geralt 2 red leads and 1 gold and gets 2 gold"]


def test_the_log_tells_kept_cards_and_moving_monsters():
    g = ready(("triss", "geralt"))
    g.lines = []
    resolve(g, "TCD_23")
    assert any(t == 'Triss keeps "The Sound of Silence"' for t, _ in g.lines)
    lair(g, "gray", up=["EBC_3"])
    g.lines = []
    g.move_monster("gray", 0, "red")
    assert g.lines[0][0] == "Striga moves from the gray region to the red region"


def test_the_log_names_no_face_down_monster_and_no_drawn_good_fortune():
    g = ready(("triss", "geralt"))
    g.lines = []
    exec_ops(g, [("gfcard", 2), ("place", "silver", "mine", 1, False)])
    said = " ".join(t for t, _ in g.lines)
    assert "good fortune card" in said and "A silver monster appears" in said
    assert not [c for c in (*C.GOOD.values(), *C.MONSTER.values()) if c["title"] in said]


def test_disturbing_news_shows_the_monster_to_its_reader_only():
    g = ready(("triss", "geralt"))
    top = g.mstack["silver"][-1]
    exec_ops(g, [("custom", "disturbing_news", ())])
    assert g.pending["peek"] == top and g.snapshot(0)["pending"]["peek"] == top
    assert top not in str(g.snapshot(1)) and top not in str(g.events)


@pytest.mark.parametrize("name", ["poisoned", "rat_king"])
def test_a_hero_with_only_severe_wounds_suffers_a_minor_one(name):
    """Poisoned! and The Rat King flip minor wounds; "with no minor wound" is true of a sheet full of severe ones."""
    g = ready()
    rows = g.P[0]["rows"]
    rows["travel"]["wd"] = 2
    exec_ops(g, [("custom", name, ())])
    assert g.pending["kind"] == "row"
    answer(g, "row", t="row", r="develop")
    assert (rows["travel"]["wd"], rows["develop"]["wd"]) == (2, 1)
    exec_ops(g, [("custom", name, ())])  # now there is a minor one: it is flipped, nothing is suffered
    assert (rows["travel"]["wd"], rows["develop"]["wd"]) == (2, 2)
    assert sum(1 for r in rows.values() if r["wd"]) == 2


def test_carmen_says_which_card_she_takes():
    text = ability_text(C.DEV["XPDC_7"]["abil"][0])
    assert "take that card" in text and "discard pile" not in text


# ------------------------------------------------------------------ blue cards with a trait
@pytest.mark.parametrize("cid", [c for c, card in C.INV.items() if card["trait"] in (C.LODGE, C.NILF, C.AEN)])
def test_a_blue_card_with_a_trait_stays_with_the_hero(cid):
    assert C.INV[cid]["ops"][-1][0] in ("keep_trait", "task")  # the printed cards: "Keep this card for its trait"


def test_a_kept_trait_card_counts_for_the_next_one():
    g = ready(("geralt", "triss"))
    before = g.P[0]["lead"]["b"]
    resolve(g, "TMD_9")  # Southern Merchants: one lead, for itself
    resolve(g, "TMD_10")  # Fringilla Vigo: two, itself and the merchants
    assert g.P[0]["lead"]["b"] - before == 3
    assert [h["id"] for h in g.P[0]["held"] if h["id"] in C.INV] == ["TMD_9", "TMD_10"]


# ------------------------------------------------------------------ Valuable Information
def test_the_cards_that_are_valuable_information():
    """The printed task cards are not: "A Chance to Make Some Coin" has no trait."""
    assert {c for c, card in C.INV.items() if card["trait"] == C.VI} == {f"TDD_{n}" for n in range(4, 11)}


def test_one_valuable_information_pays_for_one_task_and_a_done_task_card_goes():
    g = ready(("geralt", "triss"))
    resolve(g, "TDD_1")  # A Chance to Make Some Coin
    resolve(g, "TDD_40")  # An Ally among Enemies
    held = g.P[0]["held"]
    assert not g.task_ready(0, held[0]) and not g.task_ready(0, held[1])  # neither task card pays for a task
    inv(g, 0, "TDD_4")
    assert g.task_ready(0, held[0]) and g.task_ready(0, held[1])
    gold = g.P[0]["gold"]
    g.pending = g.cont = None
    g.do_task(0, 0)
    g.run()
    answer(g, "count", t="n", n=1)
    assert g.P[0]["gold"] == gold + 5
    assert [h["id"] for h in g.P[0]["held"]] == ["TDD_40"] and not g.task_ready(0, g.P[0]["held"][0])


# ------------------------------------------------------------------ Time Is Running Out, as printed
def test_time_is_running_out_marks_a_side_quest_for_no_points():
    g = ready(("geralt", "triss"))
    g.P[0]["vp"] = 10
    resolve(g, "BFC_36")
    answer(g, "choose", t="pick", i=1)
    assert g.P[0]["quest"]["sq"] == [0, 1] and g.P[0]["vp"] == 10
    resolve(g, "BFC_36")  # one is left: nothing to choose
    assert g.P[0]["quest"]["sq"] == [1, 1] and g.P[0]["vp"] == 10
    resolve(g, "BFC_36")  # both are done
    assert g.P[0]["vp"] == 8 and not g.P[0]["held"]
