"""The card tables and the map: every card is playable and describable."""

from __future__ import annotations

import json
from pathlib import Path

from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.engine import Game
from witcher.game.public import catalogue
from witcher.game.text import describe

SLOTS = {"r", "b", "p", "rb", "rp", "bp", "rbp"}  # lead slots look like ops


def _walk(ops):
    """Every op in a program, nested ones included."""
    for op in ops or ():
        if not (isinstance(op, tuple) and op and isinstance(op[0], str)) or op[0] in SLOTS:
            continue
        yield op
        for part in op[1:]:
            if isinstance(part, (list, tuple)):
                yield from _walk(part)
                for sub in part:
                    if isinstance(sub, (list, tuple)):
                        yield from _walk(sub)
            elif isinstance(part, dict):
                for v in part.values():
                    if isinstance(v, list):
                        yield from _walk(v)


def _programs():
    for q in C.QUEST.values():
        yield q["cons"]
        if q["fight"]:
            yield [q["fight"]]
    for group in (C.INV, C.FATE, C.COMPANION):
        for c in group.values():
            yield c["ops"]
    for m in C.MONSTER.values():
        yield from m["clauses"].values()
    for c in (*C.DEV.values(), *C.GOOD.values()):
        for a in c["abil"]:
            yield a["ops"]
            if a["plus"]:
                yield a["plus"][1]


def test_every_op_and_special_has_an_implementation():
    ops, customs = set(), set()
    for prog in _programs():
        for op in _walk(prog):
            ops.add(op[0])
            if op[0] == "custom":
                customs.add(op[1])
    assert ops
    assert not [o for o in ops if not hasattr(Game, "op_" + o)], [o for o in ops if not hasattr(Game, "op_" + o)]
    assert not [c for c in customs if not hasattr(Game, "cu_" + c)], [
        c for c in customs if not hasattr(Game, "cu_" + c)
    ]


def test_every_ability_modifier_is_known():
    from witcher.game.text import MODS

    for c in C.DEV.values():
        for a in c["abil"]:
            assert a["mod"] is None or a["mod"] in MODS, (c["id"], a["mod"])
            assert a["when"] in {
                "battle",
                "start",
                "turn",
                "travel",
                "investigate",
                "invdraw",
                "encounter",
                "rest",
                "quests",
                "delay",
                "action",
                "complete",
                "command",
                "gf_discard",
                "spell",
                "passive",
            }


def test_card_numbers_match_the_reference():
    """data/cards_numbers.json holds only the numbers and places of the printed cards, read from the reference."""
    ref = json.loads((Path(__file__).parent / "data" / "cards_numbers.json").read_text())
    stats = lambda m: {k: m[k] for k in ("att", "def", "sp")}  # noqa: E731
    assert {c: stats(m) for c, m in C.MONSTER.items()} == ref["monsters"]
    ours = {}
    for c, q in C.QUEST.items():  # The Mad Priest is fought among the consequences
        fight = next((op for op in [q["fight"], *q["cons"]] if op and op[0] == "battle"), None)
        pays = {"go": lambda a: {"go": a}, "defeat": lambda _: {"defeat": 1}, "gold": lambda a: {"pay": {"g": a}}}
        ours[c] = {
            "fight": stats(fight[1]) if fight else None,
            "loc": q["loc"],
            "vp": q["vp"],
            "proof": q["req"],
            "sides": [{"vp": vp, **pays.get(kind, lambda a: {"pay": a})(arg)} for vp, kind, arg in q["sides"]],
            "support": q["sup"],
        }
    assert ours == ref["quests"]
    battles = {c: stats(x["enemy"]) for c, x in catalogue()["cards"].items() if x.get("enemy") and c not in C.QUEST}
    assert battles == ref["battles"]
    assert sorted(c for c, i in C.INV.items() if i["setback"]) == sorted(ref["setbacks"])


def test_card_words_are_complete_and_grammatical():
    cat = catalogue()["cards"]
    words = {cid: " ".join([c.get("text", ""), c.get("cons") or "", *c.get("lines", [])]) for cid, c in cat.items()}
    for cid, text in words.items():
        assert " a i" not in text and "2 your" not in text and "{l}" not in text, (cid, text)
    road = words["TCD_39"]  # the enemy and the price of losing are on the card
    assert "3{sw}" in road and "Do not move" in road and "{ws} on your travel action" in road
    assert "for no VP" in words["BFC_36"] and "lose 2 VP" in words["BFC_36"]
    assert "Triss" in words["TMD_32"] and "Triss" not in words["BFC_11"]
    assert "any deck" in words["XPTC_9"] and "if able" in words["TDD_28"]
    assert "rolls their hero dice" in words["BFC_34"] and "they suffer {w}" in words["BFC_34"]
    assert "Each hero in your region suffers {ws}" in words["EBC_4"] and "each hero in your region: " not in road
    for cid, text in words.items():
        assert ": suffer {w}{w}. " not in text or "Each hero" not in text, cid
        assert "hero: " not in text and "region: " not in text, (cid, text)


def test_every_quest_has_a_story_of_its_own():
    from witcher.game.lore import LORE

    assert set(LORE) == set(C.QUEST) and all(len(lines) == 6 and all(lines) for lines in LORE.values())
    said = [line for lines in LORE.values() for line in lines]
    assert len(set(said)) == len(said)


def test_held_cards_are_all_defined():
    for c in (*C.INV.values(), *C.FATE.values()):
        for op in _walk(c["ops"]):
            if op[0] == "hold":
                assert op[1] in C.HELD


def test_all_cards_have_words():
    cat = catalogue()["cards"]
    assert len(cat) >= 322
    for cid, c in cat.items():
        assert c["title"], cid
    for cid in C.INV:
        assert cat[cid]["text"], cid
    for cid, _q in C.QUEST.items():
        assert cat[cid]["cons"] and len(cat[cid]["sides"]) == 2, cid
    for cid, m in C.MONSTER.items():
        assert m["att"] or m["sp"] or m["def"], cid
    assert describe([("gold", 3)]) == "Receive 3{gold}."


def test_catalogue_is_json():
    json.dumps(catalogue())


def test_quests_use_known_places_and_proofs():
    for q in C.QUEST.values():
        assert q["loc"] in D.LOCS and set(q["req"]) <= {"r", "b", "p", "g"}
        for _, kind, arg in q["sides"]:
            assert kind in ("go", "lead", "gold", "defeat")
            if kind == "go":
                assert arg in D.LOCS
        assert sum(q["sup"].values()) == 3
    assert {q["vp"] for q in C.QUEST.values()} == {8, 12, 16}


def test_the_map_is_connected_and_symmetric():
    assert len(D.LOCS) == 17
    seen = {"Wyzima"}
    todo = ["Wyzima"]
    while todo:
        for to, _ in D.NEIGH[todo.pop()]:
            if to not in seen:
                seen.add(to)
                todo.append(to)
    assert seen == set(D.LOCS)
    for a, nb in D.NEIGH.items():
        for b, g in nb:
            assert (a, g) in D.NEIGH[b]
    assert sorted(g for a, b, g in D.ROUTES if g) == [1, 2]  # the two sea routes
    assert all(set(D.REGION_ADJ[r]) <= set(D.REGIONS) for r in D.REGIONS)
    assert all(a in D.REGION_ADJ[b] for a in D.REGIONS for b in D.REGION_ADJ[a])


def test_dice_faces():
    assert len(D.BATTLE_DICE) == 3 and all(len(d) == 6 for d in D.BATTLE_DICE)
    for h in D.HEROES.values():
        for die in h["dice"]:
            assert len(die) == 6 and set(die) <= set(D.FACE_RES)
        assert set(h["success"]) <= {f for die in h["dice"] for f in die}
    assert sum(len(d) for h in D.HEROES.values() for d in h["dice"]) == 6 * 6  # Geralt rolls three dice, the others one


def test_exchange_rates_as_printed():
    assert D.HEROES["geralt"]["rates"] == {"r": 3, "b": 5, "p": 7}
    assert D.HEROES["triss"]["rates"] == {"b": 3, "p": 5, "r": 7}
    assert D.HEROES["dandelion"]["rates"] == {"p": 3, "b": 5, "r": 7}
    assert set(D.HEROES["yarpen"]["rates"].values()) == {5}
