"""The readings of the rules that review 5 settled, and the card texts that go with them (see "Readings" in
src/witcher/CLAUDE.md)."""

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
    quest,
    ready,
    resolve,
)

from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.engine import IllegalMove
from witcher.game.public import cards_public

TEXT = {cid: c.get("text", "") for cid, c in cards_public().items()}


def tasks(g, seat=0):
    return [h["id"] for h in g.P[seat]["held"] if h["kind"] == "task"]


# ------------------------------------------------------------------ tasks
def test_a_task_is_not_done_by_the_action_that_drew_its_card():
    g = ready(("triss", "geralt"))
    put_card_on_top(g.idecks["b"], "TMD_12")  # Nilfgaard Messenger: perform an investigate action
    do(g, t="act", r="investigate")
    answer(g, "choose", t="pick", i=1)
    assert tasks(g) == ["TMD_12"] and not [e for e in g.events if e["e"] in ("roll", "task")]
    g.turn["acts"].clear()
    g.P[0]["rows"]["investigate"]["tok"] = 0
    put_card_on_top(g.idecks["r"], "TCD_24")
    do(g, t="act", r="investigate")  # the next one does it
    answer(g, "choose", t="pick", i=0)
    assert not tasks(g) and [e["card"] for e in g.events if e["e"] == "task"] == ["TMD_12"]


@pytest.mark.parametrize(("cid", "row"), [("TMD_6", "develop"), ("TMD_18", "rest"), ("TCD_14", "rest")])
def test_no_task_card_is_done_by_an_action_that_began_before_it(cid, row):
    g = ready(("triss", "geralt"))
    kind, arg, reward = C.INV[cid]["ops"][0][1:]
    ctx = {"who": 0, "row": row, "tasks": g.tasks_of(0)}
    inv(g, 0, cid, "task")
    g.P[0]["held"][-1]["task"] = [kind, arg, list(reward)]
    g.pending = g.cont = None
    g.push([("after_act", row)], ctx)
    g.run()
    assert tasks(g) == [cid]


def test_a_monster_defeated_counts_only_for_tasks_held_when_the_battle_began():
    g = ready(("triss", "geralt"))
    inv(g, 0, "TCD_25", "task")
    g.P[0]["held"][-1]["task"] = ["defeat", "bronze", [("vp", 1)]]
    g.on_defeat(0, "bronze", [])
    assert tasks(g) == ["TCD_25"]
    g.on_defeat(0, "bronze", g.tasks_of(0))
    assert not tasks(g)


# ------------------------------------------------------------------ decks that run out
@pytest.mark.parametrize("name", ["foul fate", "good fortune", "investigation"])
def test_a_deck_that_runs_out_is_renewed_at_once_without_the_card_just_drawn(name):
    g = ready(("triss", "geralt"))
    deck, disc = {
        "foul fate": (g.ffdeck, g.ffdisc),
        "good fortune": (g.gfdeck, g.gfdisc),
        "investigation": (g.idecks["r"], g.idisc["r"]),
    }[name]
    disc.extend(deck[:5])
    last = deck[-1]
    deck[:] = [last]
    rest = set(disc)
    assert g.draw_from(deck, disc) == last
    assert set(deck) == rest and not disc and last not in deck
    assert any(name in text and "shuffled" in text for text, _ in g.lines)


def test_quest_cards_come_from_the_renewed_deck_when_the_old_one_is_too_short():
    g = ready(("geralt", "triss"))
    deck, disc = g.qdeck["c"], g.qdisc["c"]
    disc.extend(deck[:-1])
    deck[:] = deck[-1:]
    first = deck[0]
    g.pending = g.cont = None
    g.P[0]["quest"] = None
    g.quest_draw(0, g.ctx(0))
    g.run()
    assert g.pending["why"] == "quest" and g.pending["cards"][0] == first and len(set(g.pending["cards"])) == 2


# ------------------------------------------------------------------ journeys
def test_a_move_prompt_says_whether_it_is_a_travel_action():
    g = ready(("triss", "geralt"))
    exec_ops(g, [("travel", (1, 2))])  # Road of the Aen Seidhe
    assert g.pending["kind"] == "move" and not g.pending["action"] and not g.pending["war"]
    lead, cards = dict(g.P[0]["lead"]), len(g.ffdisc)
    far = next(a for a in g.legal_actions(0) if a["n"] == 2 and D.LOCS[a["to"]][1])
    do(g, **far)
    assert g.P[0]["lead"] == lead and len(g.ffdisc) == cards  # no leads, no foul fate card
    g = ready(("triss", "geralt"))
    do(g, t="act", r="travel")
    assert g.pending["action"] and not g.pending["anywhere"]


def test_teleportation_moves_the_war_track_once_the_journey_is_over():
    g = ready(("triss", "geralt"))
    dev(g, 0, XPTC_6=1)
    for z in g.Z.values():
        z.update(ff=0, mon=[])
    war, here = g.war, g.region(0)
    do(g, t="act", r="travel")
    answer(g, "choose", t="pick", i=0)
    assert g.pending["kind"] == "move" and g.pending["war"] and g.war == war  # not yet
    ways = g.legal_actions(0)
    assert {a["n"] for a in ways} == {2, 3, 4}  # at least one route more than the shortest action
    put_card_on_top(g.ffdeck, "BFC_17")
    far = next(a for a in ways if D.region_of(a["to"]) != here and a["n"] == 3)
    do(g, **far)
    finish_prompts(g)
    assert g.war == war + 1
    there = g.Z[D.region_of(far["to"])]
    assert there["ff"] or there["mon"]
    assert not g.Z[here]["ff"] and not g.Z[here]["mon"]  # the obstacle waits where the journey ended


def test_only_one_card_settles_a_journey():
    g = ready(("triss", "geralt"))
    dev(g, 0, XPTC_6=1)
    hand(g, 0, "GFC_20")
    do(g, t="act", r="travel")
    labels = [o["label"] for o in g.pending["opts"]]
    answer(g, "choose", t="pick", i=labels.index("Friend of the Dryads"))
    assert g.pending["kind"] == "move" and g.pending["anywhere"] and g.P[0]["dev"][0]["ch"] == 1
    assert len(g.pending["opts"]) == 16


# ------------------------------------------------------------------ single cards
@pytest.mark.parametrize("face", ["ritual", "dodge"])  # Triss: a success, a failure
def test_cover_your_tracks_places_a_foul_fate_whatever_the_roll(face):
    g = ready(("triss", "geralt"))
    for z in g.Z.values():
        z["ff"] = 0
    g.P[0]["rows"]["rest"]["ff"] = 1
    force_dice(g, [face])
    resolve(g, "TDD_27")
    assert g.pending["kind"] == "region" and g.pending["why"] == "fate"
    assert bool(g.fate_rows(0)) == (face == "dodge")
    answer(g, "region", t="reg", r="blue")
    assert g.Z["blue"]["ff"] == 1
    assert "Whatever the roll, place" in TEXT["TDD_27"]


def test_the_viy_of_maribor_that_escapes_is_one_monster():
    g = ready(("geralt", "triss"))
    quest(g, 0, "QCC_15")
    p = g.P[0]
    p["loc"], p["proof"]["r"] = "Maribor", 2
    before = len(g.Z["yellow"]["mon"])
    force_dice(g, ["blank"] * 3 + ["shield", "dodge", "ritual"])
    do(g, t="main")
    finish_prompts(g)
    assert [C.MONSTER[m["id"]]["tier"] for m in g.Z["yellow"]["mon"][before:]] == ["gold"]


def test_the_lodge_ring_gives_back_markers_spent_in_dark_times():
    g = ready(("triss", "geralt"))
    dev(g, 0, XPTC_3=3, XPTC_15=2)
    resolve(g, "BFC_27")
    answer(g, "cards", t="card", i=0)
    answer(g, "count", t="n", n=3)
    for left in (1, 0):  # once for each marker spent, while the ring has some
        assert g.pending["src"] == "XPTC_15"
        answer(g, "choose", t="pick", i=0)
        assert g.P[0]["dev"][1]["ch"] == left
    assert g.pending["kind"] == "turn" and g.P[0]["dev"][0]["ch"] == 2 and not g.fate_rows(0)


def test_dark_times_with_another_card_does_not_call_for_the_ring():
    g = ready(("triss", "geralt"))
    dev(g, 0, XPTC_14=3, XPTC_15=2)
    resolve(g, "BFC_27")
    answer(g, "cards", t="card", i=0)
    answer(g, "count", t="n", n=3)
    assert g.pending["kind"] == "turn"


@pytest.mark.parametrize(("hero", "card"), [("yarpen", "XPYC_3"), ("geralt", "XPGC_12")])
def test_a_wound_that_is_placed_on_an_action_is_not_prevented(hero, card):
    """Shadows of the Past says "place", not "suffer": Dwarven Chainmail and White Raffard's Decoction are no help."""
    g = ready((hero, "triss"))
    dev(g, 0, **{card: 2})
    force_dice(g, ["blank"] * 3 + ["dodge"] * 3)
    resolve(g, "TCD_35")
    while g.pending["kind"] in ("btstart", "battle"):
        use = [a for a in g.legal_actions(0) if a["t"] == "use"]
        assert not use or card == "XPGC_12"
        answer(g, g.pending["kind"], **(use[0] if use else {"t": "bgo"}))
        assert not use or not [a for a in g.legal_actions(0) if a["t"] == "use"]
    assert g.P[0]["rows"]["travel"]["wd"] == 1 and g.pending["kind"] == "turn"


def test_an_ally_among_enemies_takes_two_and_gives_two_even_from_oneself():
    g = ready(("triss", "geralt"))
    g.P[0]["vp"], g.P[1]["vp"] = 1, 0
    exec_ops(g, [("custom", "ally", ())])
    assert g.P[0]["vp"] == 2  # 1 - 2 stops at 0, then +2
    g.P[0]["vp"], g.P[1]["vp"] = 10, 3
    exec_ops(g, [("custom", "ally", ())])
    assert g.P[0]["vp"] == 10


# ------------------------------------------------------------------ trade
def test_leads_may_be_given_for_a_promise():
    g = ready(("triss", "geralt"))
    a, b = g.P
    b["loc"] = a["loc"]
    a["gold"] = b["gold"] = 0
    a["lead"] = dict.fromkeys(D.COLS, 0)
    b["lead"] = {"r": 2, "b": 0, "p": 0}
    assert {"t": "trade", "s": 1} in g.legal_actions(0)  # empty hands, but the partner has something
    do(g, t="trade", s=1, give={}, get={"r": 2})
    answer(g, "trade", t="accept")
    assert a["lead"]["r"] == 2 and not any(b["lead"].values())
    a["lead"] = dict.fromkeys(D.COLS, 0)
    g._menu()
    assert not [x for x in g.legal_actions(0) if x["t"] == "trade"]  # nothing on either side
    with pytest.raises(IllegalMove):
        do(g, t="trade", s=1, give={}, get={})


def test_the_proposer_learns_that_a_trade_was_declined():
    g = ready(("triss", "geralt"))
    g.P[1]["loc"] = g.P[0]["loc"]
    do(g, t="trade", s=1, give={"g": 1}, get={})
    answer(g, "trade", t="decline")
    assert {"e": "declined", "s": 1, "o": 0} in g.events


# ------------------------------------------------------------------ bribing
def test_bribing_a_friend_costs_a_coin_and_stops_at_three_markers():
    g = ready(("dandelion", "geralt"))
    dev(g, 0, XPDC_3=0, XPDC_14=0)
    g.P[0]["gold"] = 4
    for ch in (1, 2, 3):
        assert [a for a in g.legal_actions(0) if a["t"] == "bribe"] == [{"t": "bribe", "i": 0}]
        do(g, t="bribe", i=0)
        assert g.P[0]["dev"][0]["ch"] == ch and g.P[0]["gold"] == 4 - ch
    assert not [a for a in g.legal_actions(0) if a["t"] == "bribe"]


# ------------------------------------------------------------------ words
def test_every_friend_says_it_can_be_bribed():
    for cid, card in C.DEV.items():
        assert ("Bribe" in TEXT[cid]) == card["friend"], cid


def test_costs_say_what_is_suffered_and_what_is_spent():
    for cid, c in cards_public().items():
        for ab in c.get("abil", ()):
            pay = ab["pay"]
            for token in ("{w}", "{ff}"):
                assert token not in ab["cost"] or f"suffer {token}" in pay, cid
                assert f"spend {token}" not in ab["text"], cid
            assert not ab["cost"] or pay in ab["text"].replace("Spend", "spend"), cid


def test_cards_that_watch_others_say_so():
    assert "another hero in your region" in TEXT["XPDC_11"] and "another hero in your region" in TEXT["XPDC_12"]
    assert "same companion may be used twice" in TEXT["XPYC_12"]
