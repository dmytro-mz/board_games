"""Card effects and rules that the review found wrong or untested, one test each."""

from __future__ import annotations

import pytest
from wt_helpers import answer, do, exec_ops, finish_prompts, force_dice, put_card_on_top, ready, start_fight

from witcher.game import cards as C
from witcher.game import data as D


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
def inv(g, seat, cid, kind="trait"):
    for d in g.idecks.values():
        if cid in d:
            d.remove(cid)
    g.P[seat]["held"].append({"id": cid, "kind": kind, "hk": None, "ch": 0})


def resolve(g, cid, seat=0):
    """Resolve an investigation or foul fate card now."""
    ops = (C.INV.get(cid) or C.FATE[cid])["ops"]
    g.pending = g.cont = None
    g.push(ops, {"who": seat, "card": cid, "kept": False})
    g.run()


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
def test_a_good_fortune_card_with_markers_is_open_once_it_is_used():
    g = ready(("triss", "geralt"))
    g.P[0]["gf"] = [{"id": "GFC_8", "ch": None}, {"id": "GFC_5", "ch": None}]
    assert g.snapshot(1)["players"][0]["gfup"] == []
    start_fight(g, {"att": 0, "def": 9, "sp": 0})
    use = next(a for a in g.legal_actions(0) if a["t"] == "use")
    answer(g, "battle", **use)
    seen = g.snapshot(1)["players"][0]
    assert seen["gfup"] == [{"id": "GFC_8", "ch": 2}] and seen["gf"] == 2
    assert "GFC_5" not in str(g.snapshot(1))
    import random

    for s in range(5):  # a bot across the table knows it too
        assert g.view(1, random.Random(s)).P[0]["gf"][0]["id"] == "GFC_8"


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
