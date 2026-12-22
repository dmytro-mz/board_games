"""Battle: the dice, the modifications cards allow, and the outcome clauses of the enemy."""

from __future__ import annotations

import itertools
from typing import Any

from witcher.game import cards as C
from witcher.game import data as D


class Fight:
    # ------------------------------------------------------------------------------------------ starting
    def op_battle(self, ctx: dict[str, Any], enemy: dict[str, int], clauses: dict[str, Any]) -> None:
        cid = ctx.get("card") or ctx.get("qid")
        self.start_battle(ctx["who"], enemy, clauses, title=C.ALL[cid]["title"] if cid in C.ALL else "Enemy", ctx=ctx)

    def start_battle(
        self,
        seat: int,
        enemy: dict[str, int],
        clauses: dict[str, Any],
        token: Any = None,
        title: str = "Enemy",
        ctx: dict[str, Any] | None = None,
    ) -> None:
        hero_dice = list(D.HEROES[self.P[seat]["hero"]]["dice"])
        cut = 0
        for h in self.held_of(seat, "bad_luck"):
            cut += 1
            self.discard_held(seat, h)
        cut += len(self.held_of(seat, "sore_joints"))
        if cut:
            hero_dice = hero_dice[: max(0, len(hero_dice) - cut)]
        self.bt = {
            "who": seat,
            "enemy": enemy,
            "cl": clauses,
            "token": token,
            "title": title,
            "dice": [],
            "adj": {},
            "used": [],
            "no_before": False,
            "no_w": False,
            "rr_any": 0,
            "hero": [list(d) for d in hero_dice],
            "stage": "start",
            "ctx": ctx,
            "flee": False,
            "hold": None,
            "outer": self.bt,
        }
        self.ev("battle", s=seat, enemy=enemy, title=title, token=token[:2] if token else None)
        self.push([("bt_start",), ("bt_before",), ("bt_roll",), ("bt_mod",)], {"who": seat})

    # ------------------------------------------------------------------------------------------ dice
    def bt_res(self) -> dict[str, int]:
        res = {"sw": 0, "sh": 0, "sp": 0, "sign": 0, "dg": 0}
        bt = self.bt
        assert bt
        for d in bt["dice"]:
            for k, v in D.FACE_RES[d["f"]].items():
                res[k] += v
        for k, v in bt["adj"].items():
            res[k] += v
        return {k: max(0, v) for k, v in res.items()}

    def op_bt_start(self, ctx: dict[str, Any]) -> None:
        seat = ctx["who"]
        if self.abilities(seat, "start"):
            self.bt["stage"] = "start"
            self.ask("btstart", seat, ("btstart",), src=None)

    def c_btstart(self, a: dict[str, Any]) -> None:
        seat = self.bt["who"]
        if a["t"] == "bgo":
            return
        self.push([("bt_start",)], {"who": seat})
        self.use_ability(seat, a)

    def op_bt_before(self, ctx: dict[str, Any]) -> None:
        bt = self.bt
        if bt["no_before"] or not bt["cl"].get("before"):
            return
        self.push(bt["cl"]["before"], {"who": bt["who"], "btfx": True, "card": None})

    def op_bt_roll(self, ctx: dict[str, Any]) -> None:
        bt = self.bt
        dice = []
        for d in D.BATTLE_DICE:
            dice.append({"s": "b", "f": self.rng.choice(d)})
        for d in bt["hero"]:
            dice.append({"s": "h", "f": self.rng.choice(d)})
        bt["dice"] = dice
        bt["stage"] = "mod"
        self.ev("broll", s=bt["who"], dice=[dict(d) for d in dice])

    def op_bt_mod(self, ctx: dict[str, Any]) -> None:
        bt = self.bt
        seat = bt["who"]
        if self.battle_actions(seat, None) == [{"t": "bgo"}]:
            return self.bt_resolve()
        self.ask("battle", seat, ("battle",), src=None)

    def battle_actions(self, seat: int, pd: dict[str, Any] | None) -> list[dict[str, Any]]:
        bt = self.bt
        stage = "start" if (pd and pd["kind"] == "btstart") else "battle"
        out = [
            {"t": "use", "src": x["src"], "i": x["i"], "a": x["a"], "p": x["p"], "alt": x["alt"]}
            for x in self.abilities(seat, stage)
        ]
        if stage == "battle":
            res = self.bt_res()
            if res["dg"] >= 1 and res["sw"] >= 1:
                out.append({"t": "bconv"})
            if bt["rr_any"] > 0:
                out.append({"t": "brr"})
        return [*out, {"t": "bgo"}]

    def c_battle(self, a: dict[str, Any]) -> None:
        bt = self.bt
        seat = bt["who"]
        if a["t"] == "bgo":
            return self.bt_resolve()
        if a["t"] == "brr":
            bt["rr_any"] -= 1
            self.push([("bt_mod",)], {"who": seat})
            return self.push([("bt_reroll", "any")], {"who": seat})
        if a["t"] == "bconv":
            bt["adj"]["dg"] = bt["adj"].get("dg", 0) - 1
            bt["adj"]["sw"] = bt["adj"].get("sw", 0) - 1
            bt["adj"]["sh"] = bt["adj"].get("sh", 0) + 1
            self.ev("bmod", s=seat, what="convert")
        else:
            self.push([("bt_mod",)], {"who": seat})
            return self.use_ability(seat, a)
        self.push([("bt_mod",)], {"who": seat})

    # ------------------------------------------------------------------------------------------ card modifications
    def apply_mod(self, seat: int, mod: str) -> None:
        bt = self.bt
        if bt is None:
            return
        res = self.bt_res()
        if mod == "dbl_sh":
            bt["adj"]["sh"] = bt["adj"].get("sh", 0) + res["sh"]
        elif mod == "dbl_sw":
            bt["adj"]["sw"] = bt["adj"].get("sw", 0) + res["sw"]
        elif mod == "sh_sw":
            bt["adj"]["sw"] = bt["adj"].get("sw", 0) + res["sh"]
        elif mod == "no_before":
            bt["no_before"] = True
        elif mod == "no_wound":
            bt["no_w"] = True
        elif mod == "reroll_any":
            bt["rr_any"] += 1
        elif mod == "reroll1":
            self.push([("bt_reroll", "one")], {"who": seat})
        elif mod == "reroll_blank":
            self.push([("bt_reroll", "blank")], {"who": seat})
        self.ev("bmod", s=seat, what=mod)

    def op_bt_reroll(self, ctx: dict[str, Any], mode: str) -> None:
        bt = self.bt
        seat = bt["who"]
        battle_idx = [i for i, d in enumerate(bt["dice"]) if d["s"] == "b"]
        if not battle_idx:
            return
        if mode == "blank":
            idx = [i for i in battle_idx if bt["dice"][i]["f"] == "blank"]
            return self.reroll(idx)
        if mode == "one":
            subsets = [(i,) for i in battle_idx]
        else:
            subsets = [c for n in range(1, len(battle_idx) + 1) for c in itertools.combinations(battle_idx, n)]
        self.ask("dice", seat, ("reroll",), subsets=[list(s) for s in subsets], why=mode)

    def c_reroll(self, a: dict[str, Any]) -> None:
        self.reroll(a["dice"])

    def reroll(self, idx: list[int]) -> None:
        bt = self.bt
        for i in idx:
            d = bt["dice"][i]
            d["f"] = self.rng.choice(D.BATTLE_DICE[i] if d["s"] == "b" else bt["hero"][i - 3])
        self.ev("brerolled", s=bt["who"], dice=[dict(d) for d in bt["dice"]], idx=idx)

    # ------------------------------------------------------------------------------------------ outcome
    def bt_resolve(self) -> None:
        bt = self.bt
        seat = bt["who"]
        e, cl = bt["enemy"], bt["cl"]
        res = self.bt_res()
        bt["stage"] = "done"
        self.ev("bresult", s=seat, res=res)
        ops: list[tuple[list[Any], dict[str, Any]]] = []
        base = {"who": seat, "btfx": True, "res": res, "card": None}
        flags: dict[str, bool] = {}
        won = {}
        for stat, key, label in (("att", "sw", "sw"), ("def", "sh", "sh"), ("sp", "sp", "sp")):
            if e[stat] <= 0:
                continue
            ok = res[key] >= e[stat]
            won[key] = ok
            c = {**base, "short": max(0, e[stat] - res[key])}
            flags[("ok_" if ok else "fail_") + label] = True
            ops.append((cl.get(label + ("ok" if ok else "bad"), []), c))
        defeated = (e["att"] > 0 and won.get("sw", False)) or (e["att"] <= 0 and e["sp"] > 0 and won.get("sp", False))
        if bt["ctx"] is not None:
            bt["ctx"].update(flags)
            bt["ctx"]["res"] = res
        self.say(
            f"{self.name(seat)} rolls {res['sw']} sword, {res['sh']} shield"
            + (f", {res['sp']} ritual" if e["sp"] else "")
            + (f" against {bt['title']}" if bt["token"] else f' in the battle of "{bt["title"]}"'),
            seat,
        )
        self.push([("bt_end", defeated)], {"who": seat, "bt": bt})
        for o, c in reversed(ops):
            c.update(flags)
            self.push(o, c)

    def op_bt_end(self, ctx: dict[str, Any], defeated: bool) -> None:
        bt = ctx["bt"]
        seat = bt["who"]
        self.bt = bt["outer"]
        tok = bt["token"]
        self.ev("bend", s=seat, won=int(defeated))
        if not tok:
            return
        reg, _, cid = tok
        mons = self.Z[reg]["mon"]
        idx = next((i for i, m in enumerate(mons) if m["id"] == cid), None)
        if idx is None:
            return
        if defeated:
            self.say(f"{self.name(seat)} defeats {bt['title']}", seat)
            self.discard_token(reg, idx)
            self.on_defeat(seat, C.MONSTER[cid]["tier"])
        elif bt["flee"]:
            self.ask("region", seat, ("flee", reg, cid), regions=list(D.REGION_ADJ[reg]), why="flee")

    def c_flee(self, a: dict[str, Any], reg: str, cid: str) -> None:
        mons = self.Z[reg]["mon"]
        idx = next((i for i, m in enumerate(mons) if m["id"] == cid), None)
        if idx is not None:
            m = mons.pop(idx)
            self.Z[a["r"]]["mon"].append(m)
            self.ev("mon_move", a=reg, b=a["r"])

    def on_defeat(self, seat: int, tier: str) -> None:
        p = self.P[seat]
        q = p["quest"]
        if q:
            for i, (vp_, kind, _) in enumerate(C.QUEST[q["id"]]["sides"]):
                if kind == "defeat" and not q["sq"][i]:
                    q["sq"][i] = 1
                    self.ev("side", s=seat, i=i)
                    self.say(f"{self.name(seat)} completes a side quest", seat)
                    self.add_vp(seat, vp_)
                    self.quest_event(seat, "side")
                    break
        self.task_trigger(seat, "defeat", tier)
        for o in self.order_from(seat)[1:]:
            if self.region(o) == self.region(seat) and any(d["id"] == "XPDC_11" for d in self.P[o]["dev"]):
                self.add_vp(o, 2 if tier == "gold" else 1 if tier == "silver" else 0)

    def prevent_wound(self, ctx: dict[str, Any], severe: bool) -> bool:
        bt = self.bt
        seat = ctx["who"]
        if bt["no_w"] and not severe:
            return True
        p = self.P[seat]
        for i, d in enumerate(p["dev"]):
            key = f"dev:{d['id']}:0"
            if d["id"] == "XPYC_3" and d["ch"] > 0 and key not in bt["used"]:
                self.ask(
                    "choose",
                    seat,
                    ("prevent", i, severe, ctx),
                    src=d["id"],
                    opts=[
                        {"ok": True, "label": "Prevent it with Dwarven Chainmail"},
                        {"ok": True, "label": "Suffer it"},
                    ],
                )
                return True
        return False

    def c_prevent(self, a: dict[str, Any], i: int, severe: bool, ctx: dict[str, Any]) -> None:
        seat = ctx["who"]
        if a["i"] == 0:
            d = self.P[seat]["dev"][i]
            d["ch"] -= 1
            self.bt["used"].append(f"dev:{d['id']}:0")
            self.ev("charge", s=seat, card=d["id"], n=-1)
            return
        c2 = {**ctx, "btfx": False}
        self.wound_one(c2, severe)

    def battle_public(self) -> dict[str, Any] | None:
        bt = self.bt
        if not bt:
            return None
        return {
            "who": bt["who"],
            "title": bt["title"],
            "enemy": bt["enemy"],
            "dice": [dict(d) for d in bt["dice"]],
            "stage": bt["stage"],
            "res": self.bt_res() if bt["dice"] else None,
            "token": bt["token"][:2] if bt["token"] else None,
        }
