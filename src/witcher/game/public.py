"""What the client needs to know about every card, once: title, kind and the words written from its effects."""

from __future__ import annotations

from typing import Any

from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.lore import LORE
from witcher.game.text import (
    BRIBE,
    BRIEF,
    ability_text,
    battle_text,
    clause_lines,
    cost_text,
    describe,
    effect_text,
    pay_text,
    use_text,
)


def _enemy(stats: dict[str, int], clauses: dict[str, Any]) -> dict[str, Any]:
    """An enemy to fight: its numbers, the order in which they count (`order`) and its outcome clauses (`keys`: which
    clause each line is, for highlighting)."""
    found = clause_lines(stats, clauses)
    out: dict[str, Any] = {k: stats[k] for k in ("att", "def", "sp")}
    return {
        **out,
        "order": [stat for stat, _, _ in D.outcome_order(stats)],
        "lines": [text for _, text in found],
        "keys": [key for key, _ in found],
    }


def battle_of(ops: Any) -> dict[str, Any] | None:
    """The enemy a card makes you fight, wherever in its program the battle stands."""
    if isinstance(ops, (list, tuple)):
        if len(ops) == 3 and ops[0] == "battle":
            return _enemy(ops[1], ops[2])
        return next((e for e in map(battle_of, ops) if e), None)
    return None


def _abil(c: dict[str, Any]) -> list[dict[str, Any]]:
    out = []
    for a in c["abil"]:
        gives = a["give"] if isinstance(a["give"], list) else [a["give"]] if a["give"] else []
        effect = effect_text(a)
        out.append(
            {
                "when": a["when"],
                "text": ability_text(a),
                "cost": cost_text(a["cost"]),  # the icons alone, for the battle dialog
                "pay": pay_text(a["cost"]),  # in words: spend or suffer
                "plus": a["plus"] and use_text(a, 1).rstrip("."),  # what all of it costs and does
                "give": [" ".join(("{" + k + "}") * n for k, n in alt.items()) for alt in gives],  # one, or a choice
                "effect": effect[:1].upper() + effect[1:],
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
            "enemy": battle_of([q["fight"], q["cons"]]),
            "sup": q["sup"],
            "lore": LORE[cid],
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
            "enemy": battle_of(c["ops"]),
            # how many markers it gathers while it is kept (A Breakthrough, Urgent Pursuit)
            "marks": next((C.HELD[op[1]].get("max", 0) for op in c["ops"] if op[0] == "hold"), 0),
        }
    for cid, c in C.FATE.items():
        out[cid] = {
            "kind": "fate",
            "title": c["title"],
            "text": describe(c["ops"]) or "Nothing happens.",
            "enemy": battle_of(c["ops"]),
        }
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
            **_enemy(c, c["clauses"]),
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
            "text": " ".join([*(ability_text(a) for a in c["abil"]), *([BRIBE] if c["friend"] else [])]),
            "abil": _abil(c),
        }
    for cid, c in C.COMPANION.items():
        op = c["ops"][0]
        brief = BRIEF[op[1] if op[0] == "custom" else op[0]]
        out[cid] = {"kind": "companion", "title": c["title"], "text": describe(c["ops"]), "brief": brief}
    for k, v in C.HELD.items():
        out["held:" + k] = {"kind": "held", "title": v["title"]}
    return out


def catalogue() -> dict[str, Any]:
    return {**D.catalogue(), "cards": cards_public()}
