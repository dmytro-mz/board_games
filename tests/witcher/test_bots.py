"""The Wolf plays legal, purposeful games; the baseline plays random ones."""

from __future__ import annotations

import random

from wt_helpers import answer, do, force_dice, put_card_on_top, quest, ready, start_fight

from witcher.bots import make_bot
from witcher.game import data as D
from witcher.game.engine import Game
from witcher.runner import play_game


def test_wolf_only_makes_legal_moves_and_finishes_games():
    for seed in range(4):
        heroes = random.Random(seed).sample(list(D.HERO_ORDER), 2 + seed % 3)
        game = play_game([make_bot("wolf", seed + i) for i in range(len(heroes))], heroes, seed=seed)
        assert game.over


def test_wolf_beats_random_play():
    wins = 0
    games = 10
    for seed in range(games):
        heroes = random.Random(seed).sample(list(D.HERO_ORDER), 2)
        bots = [make_bot("wolf", seed), make_bot("random", seed)]
        if seed % 2:
            bots.reverse()
        game = play_game(bots, heroes, seed=seed)
        top = max(p["vp"] for p in game.P)
        winners = [i for i, p in enumerate(game.P) if p["vp"] == top]
        wolf = 0 if not seed % 2 else 1
        wins += wolf in winners
    assert wins >= 8


def test_view_hides_what_the_seat_cannot_know():
    """What a bot is given differs from the real game in everything its seat may not know, and in nothing else."""
    g = Game(["triss", "geralt", "yarpen"], seed=2)
    g.start()
    while g.pending["kind"] != "turn":
        g.step(g.pending["who"], g.legal_actions(g.pending["who"])[0])
    for s, ids in enumerate((["GFC_5", "GFC_8"], ["GFC_6", "GFC_3"], ["GFC_1"])):
        g.gfdeck = [c for c in g.gfdeck if c not in ids]
        g.P[s]["gf"] = [{"id": c, "ch": None} for c in ids]
    g.P[1]["gf"][1]["ch"] = 2  # Geralt's Bodyguard lies open
    views = [g.view(0, random.Random(k)) for k in range(12)]
    for v in views:
        v.check()
        assert v is not g and v.pending == g.pending and v.P is not g.P
        assert v.seed != g.seed and v.events == [] and v.lines == [] and v._pd == {}
        assert v.P[0] == {**g.P[0], "deck": v.P[0]["deck"]}  # one's own hand and sheet are real
        assert v.P[1]["gf"][1] == {"id": "GFC_3", "ch": 2}  # an open card is known
        assert [len(p["gf"]) for p in v.P] == [2, 2, 1]
        assert sorted(v.ffdeck) == sorted(g.ffdeck) and [m["up"] for m in v.Z["gray"]["mon"]] == [0]
    hidden = {
        "the hands of the others": [v.P[1]["gf"][0]["id"] for v in views],
        "a face-down monster": [v.Z["gray"]["mon"][0]["id"] for v in views],
        "the top of the foul fate deck": [v.ffdeck[-1] for v in views],
        "the top of an investigation deck": [v.idecks["r"][-1] for v in views],
        "the top of a quest deck": [v.qdeck["c"][-1] for v in views],
        "one's own development deck": [v.P[0]["deck"][-1] for v in views],
        "the next dice": [v.rng.random() for v in views],
    }
    for what, seen in hidden.items():
        assert len(set(seen)) > 2, what


def wolf_plays(g: Game, seat: int = 0) -> dict:
    return make_bot("wolf", 1).act(g.view(seat, random.Random(1)), seat)


def test_wolf_uses_a_free_dodge_when_the_sword_has_failed_anyway():
    g = ready(("triss", "geralt"))
    force_dice(g, ["shield", "sword", "blank", "dodge"])
    start_fight(g, {"att": 4, "def": 2, "sp": 0}, {"swbad": [("delay",)], "shbad": [("hurt", 0, 1, False)]})
    assert g.bt_res()["sw"] == 1 and g.bt_res()["dg"] == 1
    assert wolf_plays(g) == {"t": "bconv"}


def test_wolf_keeps_the_sword_it_needs():
    g = ready(("triss", "geralt"))
    force_dice(g, ["shield", "sword", "blank", "dodge"])
    start_fight(g, {"att": 1, "def": 2, "sp": 0}, {"swok": [("vp", 3)], "shbad": [("fate", 1, False)]})
    assert wolf_plays(g) == {"t": "bgo"}


def test_wolf_does_not_waste_a_card_on_a_test_it_still_fails():
    g = ready(("yarpen", "geralt"))
    g.P[0]["dev"] = [{"id": "XPYC_5", "ch": 2}]  # an axe: two swords
    force_dice(g, ["shield", "blank", "blank", "dodge"])
    start_fight(g, {"att": 4, "def": 0, "sp": 0}, {"swok": [("vp", 2)], "swbad": [("hurt", 1, 0, False)]})
    assert wolf_plays(g) == {"t": "bgo"}
    g = ready(("yarpen", "geralt"))
    g.P[0]["dev"] = [{"id": "XPYC_5", "ch": 2}]
    force_dice(g, ["shield", "blank", "blank", "dodge"])
    start_fight(g, {"att": 2, "def": 0, "sp": 0}, {"swok": [("vp", 2)], "swbad": [("hurt", 1, 0, False)]})
    assert wolf_plays(g)["t"] == "use"


def test_wolf_picks_the_potion_that_helps_or_none():
    g = ready(("geralt", "triss"))
    g.P[0]["dev"] = [{"id": "XPGC_7", "ch": 1}, {"id": "XPGC_11", "ch": 1}]  # no before-rolling effects · two rituals
    start_fight(g, {"att": 0, "def": 0, "sp": 3}, {"spok": [("vp", 3)], "spbad": [("hurt", 0, 2, False)]})
    act = wolf_plays(g)
    assert act["t"] == "use" and act["i"] == 1
    g = ready(("geralt", "triss"))
    g.P[0]["dev"] = [{"id": "XPGC_7", "ch": 1}, {"id": "XPGC_11", "ch": 1}]
    start_fight(g, {"att": 1, "def": 0, "sp": 0}, {"swok": [("gold", 1)]})
    assert wolf_plays(g) == {"t": "bgo"}


def test_wolf_offers_a_trade_both_heroes_like_once_a_turn():
    g = ready(("triss", "geralt"))
    quest(g, 0, "QMC_5")  # two blue proofs
    quest(g, 1, "QCC_12")  # two red proofs
    for p in g.P:
        p["loc"] = "Brokilon"
    g.P[0].update(lead={"r": 2, "b": 0, "p": 0}, gold=0)
    g.P[1]["lead"] = {"r": 0, "b": 2, "p": 0}
    act = wolf_plays(g)
    assert act == {"t": "trade", "s": 1, "give": {"r": 2}, "get": {"b": 2}}
    g.step(0, act)
    assert wolf_plays(g, 1) == {"t": "accept"}
    g.step(1, {"t": "decline"})
    assert wolf_plays(g)["t"] != "trade"


def test_wolves_finish_a_two_player_game_in_reasonable_time():
    rounds = []
    for seed in range(12):
        heroes = random.Random(seed).sample(list(D.HERO_ORDER), 2)
        rounds.append(play_game([make_bot("wolf", seed), make_bot("wolf", seed + 1)], heroes, seed=seed).round)
    assert max(rounds) <= 50 and sum(rounds) / len(rounds) <= 28


# ------------------------------------------------------------------ the last turn
def last_turn(hero: str = "triss", other: str = "geralt", **player) -> Game:
    """Somebody finished their last quest: `hero` has one more turn, nothing ready, no obstacle anywhere."""
    g = ready((hero, other))
    g.final_by, g.final_left = 1, []
    g.P[1].update(loc="Kaer Morhen", quest=None)
    for z in g.Z.values():
        z.update(ff=0, mon=[])
    g.P[0].update(player)
    return g


def play_out(g: Game, seat: int = 0) -> int:
    """The Wolf plays the rest of its turn; the VP it made of it."""
    before, bot = g.P[seat]["vp"], make_bot("wolf", 1)
    while not g.over and g.active == seat:
        who = g.pending["who"]
        act = bot.act(g.view(seat, random.Random(1)), seat) if who == seat else g.legal_actions(who)[0]
        g.step(who, act)
    return g.P[seat]["vp"] - before


def test_on_the_last_turn_the_wolf_walks_to_a_side_quest_within_reach():
    g = last_turn(loc="Wyzima")
    quest(g, 0, "QMC_9")  # a side quest in Novigrad: two routes away
    g.P[0]["quest"]["sq"] = [0, 1]
    assert wolf_plays(g) == {"t": "act", "r": "travel"}
    put_card_on_top(g.ffdeck, "BFC_17")  # nothing happens on the road
    assert play_out(g) == 3


def test_on_the_last_turn_the_wolf_pays_every_quest_it_can():
    g = last_turn(loc="Oxenfurt")
    quest(g, 0, "QMC_3")  # sides: 3 purple for 4 VP, 2 blue for 3 VP
    quest(g, 1, "QCC_1")  # support: 3 purple for 6 VP
    g.P[1]["loc"] = "Oxenfurt"
    g.P[0]["lead"] = {"r": 0, "b": 2, "p": 3}
    assert play_out(g) >= 9  # the three purple leads buy the 6 VP


def test_on_the_last_turn_the_wolf_finishes_the_quest_it_stands_at():
    g = last_turn(loc="Vengerberg")
    quest(g, 0, "QMC_15")  # two blue proofs, 8 VP
    g.P[0]["proof"]["b"], g.P[0]["lead"]["b"] = 1, 3
    assert wolf_plays(g) == {"t": "ex", "c": "b"}
    assert play_out(g) >= 8


def test_on_the_last_turn_nobody_rests_while_points_are_to_be_had():
    g = last_turn("dandelion", loc="Oxenfurt")
    quest(g, 0, "QDC_7")  # a side quest for 4 gold
    g.P[0]["gold"] = 2
    for r in ("investigate", "develop"):
        g.P[0]["rows"][r]["wd"] = 1
    assert wolf_plays(g)["r"] != "rest" and play_out(g) >= 4  # sing for the two coins that are missing


# ------------------------------------------------------------------ prompts the Wolf has to answer
def test_wolf_spends_markers_in_dark_times_and_lends_a_hand_with_bernie():
    g = ready(("triss", "geralt"))
    g.P[0]["dev"] = [{"id": "XPTC_3", "ch": 1}, {"id": "XPTC_4", "ch": 3}]
    g.pending = g.cont = None
    g.push([("custom", "dark_times", ())], g.ctx(0, card="BFC_27"))
    g.run()
    assert wolf_plays(g) == {"t": "card", "i": 1}
    answer(g, "cards", t="card", i=1)
    assert wolf_plays(g) == {"t": "n", "n": 3}
    g = ready(("dandelion", "geralt"))
    g.P[0]["dev"] = [{"id": "XPDC_6", "ch": 1}]
    g.P[0]["loc"], g.P[1]["loc"] = "Novigrad", "Oxenfurt"
    quest(g, 0, "QDC_3")
    quest(g, 1, "QCC_1")  # 3 purple leads for 6 VP
    g.P[0]["lead"] = {"r": 0, "b": 0, "p": 3}
    act = wolf_plays(g)
    assert act["t"] == "use"
    do(g, **act)
    assert g.P[0]["vp"] == 6


def test_one_wolf_can_play_several_heroes_in_turn():
    """The autopilot of a table is one Wolf: what it does for Dandelion must not stay with it for the next hero."""
    bot = make_bot("wolf", 1)
    usual = bot.TEMPO
    g = ready(("dandelion", "geralt", "triss"))
    bot.act(g.view(0, random.Random(1)), 0)
    assert usual != bot.TEMPO
    g = ready(("geralt", "dandelion", "triss"))
    bot.act(g.view(0, random.Random(1)), 0)
    assert usual == bot.TEMPO and "SPECIAL" not in vars(bot)


def test_wolf_leaves_its_weakest_die_on_the_table():
    g = ready(("geralt", "triss"))
    g.P[0]["held"].append({"id": "TCD_36", "kind": "hold", "hk": "sore_joints", "ch": 0})
    start_fight(g, {"att": 5, "def": 0, "sp": 0}, {"swok": [("vp", 3)]})
    assert g.pending["why"] == "cut" and wolf_plays(g)["i"] != 2  # the die with the double sword is rolled
