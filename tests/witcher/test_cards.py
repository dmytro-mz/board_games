"""Card effects and rules that the review found wrong or untested, one test each."""

from __future__ import annotations

import pytest
from wt_helpers import answer, do, exec_ops, finish_prompts, force_dice, ready, start_fight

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
