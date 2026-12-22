"""Abilities of development and good fortune cards: which ones a hero can use right now, and using them."""

from __future__ import annotations

from typing import Any

from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.text import use_text

Ab = dict[str, Any]
RESULT_COSTS = ("sp", "sign", "dg", "sw", "sh")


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
                have = inst["ch"] if src == "dev" or inst["ch"] is not None else card["keep"]
                if have is None or have < v:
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
        """Do not offer an ability that would do nothing."""
        p = self.P[seat]
        if ab["mod"] == "prevent":  # only meant for a wound being suffered (see Fight.prevent_wound)
            return False
        ops = ab["plus"][1] if plus and ab["plus"] and ab["plus"][2] else ab["ops"]
        if not ops:
            return True
        o = ops[0]
        if o[0] == "unfate" and o[2] == "sheet":
            return any(p["rows"][r]["ff"] for r in D.ROWS)
        if o[0] == "heal":
            return bool(self.wound_cells(seat))
        if o[0] == "charge":
            return any(C.DEV[d["id"]]["chargeable"] and d["ch"] < 3 for d in p["dev"])
        if o[0] == "custom":
            n = o[1]
            if n in ("heal_one", "nenneke"):
                return bool(self.wound_cells(seat))
            if n == "lodge_ring":
                return bool(ctx and ctx.get("spell"))
            if n in ("ignore_all", "ignore_monsters", "ignore_ff"):
                z = self.Z[self.region(seat)]
                return bool((z["ff"] and n != "ignore_monsters") or (z["mon"] and n != "ignore_ff"))
            if n == "myhrman":
                return any(p["rows"][r]["ff"] for r in D.ROWS) and any(
                    self.region(s) == self.region(seat) for s in self.order_from(seat)[1:]
                )
            if n == "zoltan":
                return any(z["ff"] or z["mon"] for z in self.Z.values())
            if n == "carmen":
                return bool(ctx and ctx.get("gf") in self.gfdisc)
            if n in ("shani_plus",):
                return True
            if n == "shani":
                return bool(ctx and any(C.INV[c]["setback"] for c in ctx.get("drawn", [])))
            if n == "force_delay":
                return any(not self.P[s]["delayed"] for s in self.order_from(seat)[1:])
            if n == "carole":
                return any(sum(self.P[s]["lead"].values()) for s in self.order_from(seat)[1:])
            if n == "ignore_sheet_fate":
                return True
        if o[0] == "gfcard":
            return True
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
        p = self.P[seat]
        inst, card = self.src_card(seat, x["src"], x["i"])
        ab = card["abil"][x["a"]]
        plus = x.get("p", 0)
        ctx = ctx if ctx is not None else self.ctx(seat)
        key = f"{x['src']}:{inst['id']}:{x['a']}"
        cost = self.ab_cost(ab, plus)
        self.say(f'{self.name(seat)} uses "{card["title"]}"', seat)
        self.ev("ability", s=seat, card=inst["id"], src=x["src"])
        bt = self.bt
        paid: list[tuple[Any, ...]] = []  # costs that need a decision run before the effect
        for k, v in cost.items():
            if k == "ch":
                if x["src"] == "gf":
                    if inst["ch"] is None:
                        inst["ch"] = card["keep"]
                    inst["ch"] -= v
                else:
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
        if x["src"] == "gf":
            if card["keep"]:
                if inst["ch"] is not None and inst["ch"] <= 0:
                    p["gf"].pop(x["i"])
                    self.gfdisc.append(inst["id"])
                    self.ev("gf_out", s=seat, card=inst["id"])
            else:
                p["gf"].pop(x["i"])
                self.gfdisc.append(inst["id"])
                self.ev("gf_out", s=seat, card=inst["id"])
                self.on_gf_discard(seat, inst["id"])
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
            self.push(paid, self.ctx(seat))
        if x["src"] == "dev" and card["trait"] == "Spell" and cost.get("ch"):
            self.push([("ring_offer", inst["id"])], self.ctx(seat))
