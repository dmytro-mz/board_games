"""Abilities of development and good fortune cards: which ones a hero can use right now, and using them."""

from __future__ import annotations

from typing import Any

from witcher.game import cards as C
from witcher.game.fight import COPY
from witcher.game.text import use_text

Ab = dict[str, Any]
RESULT_COSTS = ("sp", "sign", "dg", "sw", "sh")


def minor_wound(ops: Any) -> bool:
    """Do these effects deal a minor wound anywhere?"""
    if not isinstance(ops, (list, tuple)):
        return False
    return (len(ops) == 4 and ops[0] == "hurt" and bool(ops[1])) or any(minor_wound(o) for o in ops)


class Abil:
    def src_card(self, seat: int, src: str, i: int) -> tuple[dict[str, Any], dict[str, Any]]:
        p = self.P[seat]
        if src == "dev":
            d = p["dev"][i]
            return d, C.DEV[d["id"]]
        g = p["gf"][i]
        return g, C.GOOD[g["id"]]

    def ab_cost(self, ab: dict[str, Any], plus: int) -> dict[str, int]:
        cost = dict(ab["cost"])
        if plus and ab["plus"]:
            for k, v in ab["plus"][0].items():
                cost[k] = cost.get(k, 0) + v
        return cost

    def ab_ok(
        self, seat: int, src: str, i: int, j: int, plus: int, when: str, ctx: dict[str, Any] | None = None
    ) -> bool:
        p = self.P[seat]
        inst, card = self.src_card(seat, src, i)
        ab = card["abil"][j]
        if ab["when"] != when:
            return False
        if src == "gf" and card["keep"] and (ab["mod"] == "keep") != (inst["ch"] is None):
            return False  # such a card is played first, on the hero's own turn; its markers are spent from then on
        if plus and not ab["plus"]:
            return False
        key = f"{src}:{inst['id']}:{j}"
        if ab["once"] == "turn" and key in self.turn["once"]:
            return False
        bt = self.bt if when in ("battle", "start") else None
        if ab["once"] == "battle" and bt and key in bt["used"]:
            return False
        cost = self.ab_cost(ab, plus)
        for k, v in cost.items():
            if k == "ch":
                if inst["ch"] is None or inst["ch"] < v:
                    return False
            elif k == "g":
                if p["gold"] < v:
                    return False
            elif k in RESULT_COSTS:
                if bt is None or self.bt_res()[k] < v:
                    return False
            elif k == "ff":
                if not self.fate_spaces(seat):
                    return False
            elif k == "w" and not self.spaces_open(seat):
                return False
        return self.ab_useful(seat, ab, plus, ctx)

    def ab_useful(self, seat: int, ab: Ab, plus: int, ctx: dict[str, Any] | None) -> bool:
        """Do not offer an ability that would do nothing: any one of its effects is enough. With the extra cost paid,
        the part that is paid for has to do something."""
        if ab["mod"]:
            return ab["mod"] == "keep" or self.mod_useful(ab["mod"])
        if ab["give"]:
            return True
        if not plus:
            return any(self.does(seat, op, ctx) for op in ab["ops"])
        _cost, more, instead = ab["plus"]
        if instead:
            return any(self.does(seat, op, ctx) for op in more if op not in ab["ops"])
        return any(self.does(seat, op, ctx, after=ab["ops"]) for op in more)

    def mod_useful(self, mod: str) -> bool:
        """Would this change anything in the battle? ("prevent" is offered with the wound: Fight.prevent_wound)"""
        bt = self.bt
        if bt is None or mod == "prevent":
            return False
        if mod in COPY:
            return self.bt_res()[COPY[mod][0]] > 0
        if mod == "no_before":
            return not bt["no_before"] and bool(bt["cl"].get("before"))
        if mod == "no_wound":
            return not bt["no_w"] and any(minor_wound(ops) for ops in bt["cl"].values())
        if mod in ("reroll1", "reroll_blank"):
            return bool(self.reroll_sets("one" if mod == "reroll1" else "blank"))
        if mod == "reroll_hero":  # drunk before the roll: is there a hero die left to roll?
            return bool(bt["hero"])
        return True

    def does(self, seat: int, op: tuple[Any, ...], ctx: dict[str, Any] | None, after: Any = ()) -> bool:
        """Would this effect of a card do something now? `after`: the effects of the same card that come before it."""
        p = self.P[seat]
        again = op in after  # the same effect a second time
        if op[0] == "charge":  # `after`: Yaren Bolt has put a marker on every card already
            room = 2 if after else 3
            return any(C.DEV[d["id"]]["chargeable"] and d["ch"] < room for d in p["dev"])
        if op[0] == "devcard":
            return bool(p["deck"])
        if op[0] != "custom":
            return self.can_do(seat, op)
        name = op[1]
        ctx = ctx or {}
        rows, wounds = self.fate_rows(seat), [v for _, v in self.wound_cells(seat)]
        others = self.order_from(seat)[1:]
        match name:
            case "heal_one" | "nenneke":
                return bool(wounds)
            case "nenneke_plus":  # one severe or two minor wounds are gone by then
                return len(wounds) > (1 if 2 in wounds else 2)
            case "lodge_ring":
                return bool(ctx.get("spell"))
            case "ignore_all" | "ignore_monsters" | "ignore_ff":
                z = self.Z[self.region(seat)]
                ff = z["ff"] and not (ctx.get("ign_ff") or ctx.get("ign_all"))
                mon = z["mon"] and not (ctx.get("ign_mon") or ctx.get("ign_all"))
                return bool((ff and name != "ignore_monsters") or (mon and name != "ignore_ff"))
            case "ignore_sheet_fate":
                return not ctx.get("ignore_ff")
            case "myhrman":
                return bool(rows) and any(self.region(s) == self.region(seat) for s in others)
            case "zoltan":
                return sum(z["ff"] + len(z["mon"]) for z in self.Z.values()) > int(again)
            case "carmen":  # offered where the discard happens (Effects.op_carmen_offer)
                return False
            case "shani":
                return any(C.INV[c]["setback"] for c in ctx.get("drawn", []))
            case "teleport" | "dryads":  # one of them settles the journey
                return not (ctx.get("tele") or ctx.get("anywhere"))
            case "force_delay":
                return any(not self.P[s]["delayed"] for s in others)
            case "carole" | "carole_pick":
                return any(sum(self.P[s]["lead"].values()) for s in others)
            case "broker":
                return self.has_goods(seat)
            case "bernie":
                return bool(self.support_targets(seat, region=True))
            case "chronicles":
                q = p["quest"]
                return bool(q and (any(q["sq"]) or q["sup"]))
        return True

    def abilities(self, seat: int, when: str, ctx: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        out = []
        p = self.P[seat]
        for src, items in (("dev", p["dev"]), ("gf", p["gf"])):
            for i in range(len(items)):
                _, card = self.src_card(seat, src, i)
                for j, ab in enumerate(card["abil"]):
                    if ab["when"] != when:
                        continue
                    alts = len(ab["give"]) if isinstance(ab["give"], list) else 1
                    for plus in (0, 1):
                        if self.ab_ok(seat, src, i, j, plus, when, ctx):
                            for alt in range(alts):
                                out.append({"src": src, "i": i, "a": j, "p": plus, "alt": alt})
        return out

    def src_id(self, seat: int, x: dict[str, Any]) -> str:
        return self.src_card(seat, x["src"], x["i"])[0]["id"]

    def ability_opts(self, seat: int, ab: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """The options of a "Use a card?" prompt: the card and what using it costs and does (for its owner only)."""
        out = []
        for x in ab:
            card = self.src_card(seat, x["src"], x["i"])[1]
            text = use_text(card["abil"][x["a"]], x["p"])
            out.append({"ok": True, "label": card["title"], "text": text})
        return out

    def ability_actions(self, seat: int, when: str) -> list[dict[str, Any]]:
        return [
            {"t": "use", "src": x["src"], "i": x["i"], "a": x["a"], "p": x["p"], "alt": x["alt"]}
            for x in self.abilities(seat, when)
        ]

    def use_ability(self, seat: int, x: dict[str, Any], ctx: dict[str, Any] | None = None) -> None:
        inst, card = self.src_card(seat, x["src"], x["i"])
        ab = card["abil"][x["a"]]
        plus = x.get("p", 0)
        ctx = ctx if ctx is not None else self.ctx(seat)
        ctx["src"] = inst["id"]  # what the prompts of its effect name as their source
        key = f"{x['src']}:{inst['id']}:{x['a']}"
        cost = self.ab_cost(ab, plus)
        self.ev("ability", s=seat, card=inst["id"], src=x["src"])
        if ab["mod"] == "keep":
            inst["ch"] = card["keep"]  # from now on it lies open
            return self.say(f'{self.name(seat)} plays "{card["title"]}" and keeps it', seat)
        self.say(f'{self.name(seat)} uses "{card["title"]}"', seat)
        bt = self.bt
        paid: list[tuple[Any, ...]] = []  # costs that need a decision run before the effect
        for k, v in cost.items():
            if k == "ch":
                inst["ch"] -= v
                self.ev("charge", s=seat, card=inst["id"], n=-v)
            elif k == "g":
                self.add_gold(seat, -v)
            elif k in RESULT_COSTS and bt:
                bt["adj"][k] = bt["adj"].get(k, 0) - v
            elif k == "ff":
                paid.append(("fate", 1, False))  # the hero picks the space, as for any foul fate
            elif k == "w":
                paid.append(("wound_n", 1, 0))
        if ab["once"] == "turn":
            self.turn["once"].append(key)
        elif ab["once"] == "battle" and bt:
            bt["used"].append(key)
        if x["src"] == "gf" and (not card["keep"] or inst["ch"] <= 0):
            self.discard_gf(seat, x["i"])
        ops = list(ab["ops"])
        if plus and ab["plus"]:
            ops = list(ab["plus"][1]) if ab["plus"][2] else ops + list(ab["plus"][1])
        if ab["give"] and bt:
            give = ab["give"][x.get("alt", 0)] if isinstance(ab["give"], list) else ab["give"]
            for k, v in give.items():
                bt["adj"][k] = bt["adj"].get(k, 0) + v
        if ab["mod"]:
            self.apply_mod(seat, ab["mod"])
        if ops:
            self.push(ops, ctx)
        if paid:
            self.push(paid, self.ctx(seat, src=inst["id"]))
        if x["src"] == "dev" and card["trait"] == "Spell" and cost.get("ch"):
            self.push([("ring_offer", inst["id"])], self.ctx(seat))
