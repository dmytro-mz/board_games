"""What the client needs to know about every card, once: title, kind and the words written from its effects."""

from __future__ import annotations

from typing import Any

from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.text import ability_text, battle_text, clause_text, cost_text, describe


def _enemy_lines(card: dict[str, Any]) -> list[str]:
    out = []
    for key, label in (
        ("before", "Before rolling"),
        ("swok", "Successful {sw}"),
        ("swbad", "Failed {sw}"),
        ("shok", "Successful {sh}"),
        ("shbad", "Failed {sh}"),
        ("spok", "Successful {sp}"),
        ("spbad", "Failed {sp}"),
    ):
        if card["clauses"].get(key):
            out.append(f"{label}: {clause_text(key, card['clauses'][key])}")
    return out


def _abil(c: dict[str, Any]) -> list[dict[str, Any]]:
    out = []
    for a in c["abil"]:
        alts = a["give"] if isinstance(a["give"], list) else None
        out.append(
            {
                "when": a["when"],
                "text": ability_text(a),
                "cost": cost_text(a["cost"]),
                "plus": cost_text(a["plus"][0]) if a["plus"] else None,
                "alts": [" ".join(("{" + k + "}") * n for k, n in alt.items()) for alt in alts] if alts else None,
            }
        )
    return out


def cards_public() -> dict[str, Any]:
    out: dict[str, Any] = {}
    for cid, q in C.QUEST.items():
        out[cid] = {
            "kind": "quest",
            "title": q["title"],
            "deck": q["deck"],
            "loc": q["loc"],
            "req": q["req"],
            "vp": q["vp"],
            "cons": describe(q["cons"]),
            "fight": battle_text(q["fight"][1], q["fight"][2]) if q["fight"] else None,
            "sides": [
                {
                    "vp": vp,
                    "kind": kind,
                    "arg": arg,
                    "text": f"Go to {arg}"
                    if kind == "go"
                    else "Defeat a {en}"
                    if kind == "defeat"
                    else cost_text(arg)
                    if kind == "lead"
                    else f"{arg}{{gold}}",
                }
                for vp, kind, arg in q["sides"]
            ],
            "sup": q["sup"],
            "sup_text": cost_text(q["sup"]),
        }
    for cid, c in C.INV.items():
        out[cid] = {
            "kind": "inv",
            "title": c["title"],
            "col": c["col"],
            "setback": c["setback"],
            "trait": c["trait"],
            "text": describe(c["ops"]),
        }
    for cid, c in C.FATE.items():
        out[cid] = {"kind": "fate", "title": c["title"], "text": describe(c["ops"]) or "Nothing happens."}
    for cid, c in C.GOOD.items():
        out[cid] = {
            "kind": "good",
            "title": c["title"],
            "keep": c["keep"],
            "text": " ".join(ability_text(a) for a in c["abil"]),
            "abil": _abil(c),
        }
    for cid, c in C.MONSTER.items():
        out[cid] = {
            "kind": "monster",
            "title": c["title"],
            "tier": c["tier"],
            "att": c["att"],
            "def": c["def"],
            "sp": c["sp"],
            "lines": _enemy_lines(c),
        }
    for cid, c in C.DEV.items():
        out[cid] = {
            "kind": "dev",
            "title": c["title"],
            "hero": c["hero"],
            "trait": c["trait"],
            "ch0": c["ch0"],
            "friend": c["friend"],
            "chargeable": c["chargeable"],
            "text": " ".join(ability_text(a) for a in c["abil"] if a["when"] != "passive")
            or ability_text(c["abil"][0]),
            "abil": _abil(c),
        }
    for cid, c in C.COMPANION.items():
        out[cid] = {"kind": "companion", "title": c["title"], "text": describe(c["ops"])}
    for k, v in C.HELD.items():
        out["held:" + k] = {"kind": "held", "title": v["title"]}
    return out


def catalogue() -> dict[str, Any]:
    return {**D.catalogue(), "cards": cards_public()}
