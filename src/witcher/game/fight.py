"""Battle: the dice, the modifications cards allow, and the outcome clauses of the enemy."""

from __future__ import annotations

import itertools
from typing import Any

from witcher.game import cards as C
from witcher.game import data as D

FACE_ICONS = {f: "".join(f"{{{k}}}" * n for k, n in res.items()) or "–" for f, res in D.FACE_RES.items()}

COPY = {"dbl_sh": ("sh", "sh"), "dbl_sw": ("sw", "sw"), "sh_sw": ("sh", "sw")}


class Fight:
    # ------------------------------------------------------------------------------------------ starting
    def op_battle(self, ctx: dict[str, Any], enemy: dict[str, int], clauses: dict[str, Any]) -> None:
        cid = ctx.get("card") or ctx.get("qid")
        title = C.ALL[cid]["title"] if cid in C.ALL else "Enemy"
        self.start_battle(ctx["who"], enemy, clauses, title=title, card=cid)

    def start_battle(
        self,
        seat: int,
        enemy: dict[str, int],
        clauses: dict[str, Any],
        token: Any = None,
        title: str = "Enemy",
        card: str | None = None,
    ) -> None:
        """Fight an enemy: a monster token (region, index, id) or the enemy of the card or quest `card`."""
        hero_dice = list(D.HEROES[self.P[seat]["hero"]]["dice"])
        cut = 0
        for h in self.held_of(seat, "bad_luck"):
            cut += 1
            self.discard_held(seat, h)
        cut += len(self.held_of(seat, "sore_joints"))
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
            "rr": {"battle": 0, "hero": 0},  # rerolls the potions promised, for each kind of dice
            "hero": [list(d) for d in hero_dice],
            "stage": "start",
            "card": token[2] if token else card,
            "flee": False,
            "tasks": self.tasks_of(seat),
            "by": self.source if token else None,  # the card that sent the hero against this monster (Full Moon)
            "lock": [],
            "outer": self.bt,
        }
        at = token[:2] if token else None
        self.ev("battle", s=seat, enemy=enemy, title=title, card=self.bt["card"], token=at, by=self.bt["by"])
        self.push([("bt_cut", cut), ("bt_start",), ("bt_before",), ("bt_roll",), ("bt_mod",)], {"who": seat})

    def op_bt_cut(self, ctx: dict[str, Any], n: int) -> None:
        """Some hero dice stay on the table (Bad Luck!, Sore Joints): the hero picks which, when they have more."""
        dice = self.bt["hero"]
        if n >= len(dice):
            dice.clear()
        elif n:
            opts = [{"ok": True, "label": " ".join(FACE_ICONS[f] for f in d)} for d in dice]
            self.ask("choose", ctx["who"], ("bt_cut", n), opts=opts, why="cut", src=self.bt["card"])

    def c_bt_cut(self, a: dict[str, Any], n: int) -> None:
        self.bt["hero"].pop(a["i"])
        self.push([("bt_cut", n - 1)], {"who": self.bt["who"]})

    # ------------------------------------------------------------------------------------------ dice
    def bt_res(self) -> dict[str, int]:
        """The results the hero has now: what the dice show, what cards produced, less what was spent."""
        res = {"sw": 0, "sh": 0, "sp": 0, "sign": 0, "dg": 0}
        bt = self.bt
        assert bt
        for d in bt["dice"]:
            for k, v in D.FACE_RES[d["f"]].items():
                res[k] += v
        for k, v in bt["adj"].items():
            res[k] += v
        return res

    def reroll_sets(self, mode: str) -> list[list[int]]:
        """The sets of dice that may be rolled again: one battle die (one), all blank battle dice (blank), any battle
        dice (battle) or any hero dice (hero). A die whose result was already spent or doubled stays as it is."""
        bt = self.bt
        assert bt
        side = "h" if mode == "hero" else "b"
        free = [i for i, d in enumerate(bt["dice"]) if d["s"] == side and i not in bt["lock"]]
        if mode == "blank":
            blank = [i for i in free if bt["dice"][i]["f"] == "blank"]
            return [blank] if blank else []
        res = self.bt_res()

        def unspent(dice: tuple[int, ...]) -> bool:
            return all(res[k] >= sum(D.FACE_RES[bt["dice"][i]["f"]].get(k, 0) for i in dice) for k in res)

        sizes = (1,) if mode == "one" else range(1, len(free) + 1)
        return [list(c) for n in sizes for c in itertools.combinations(free, n) if unspent(c)]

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
        self.push(bt["cl"]["before"], {"who": bt["who"], "btfx": True, "card": None, "src": bt["card"]})

    def op_bt_roll(self, ctx: dict[str, Any]) -> None:
        bt = self.bt
        dice = []
        for d in D.BATTLE_DICE:
            dice.append({"s": "b", "f": self.rng.choice(d)})
        for d in bt["hero"]:
            dice.append({"s": "h", "f": self.rng.choice(d)})
        self.undo = []  # the dice are out: what was drunk before them stays drunk
        bt["dice"] = dice
        bt["stage"] = "mod"
        self.ev("broll", s=bt["who"], dice=[dict(d) for d in dice])

    def op_bt_mod(self, ctx: dict[str, Any]) -> None:
        bt = self.bt
        seat = bt["who"]
        if self.battle_actions(seat, None) == [{"t": "bgo"}] and not self.can_undo():  # the last card can be taken back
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
            out += [{"t": "brr", "d": kind} for kind, n in bt["rr"].items() if n and self.reroll_sets(kind)]
        return [*out, {"t": "bgo"}]

    def c_battle(self, a: dict[str, Any]) -> None:
        bt = self.bt
        seat = bt["who"]
        if a["t"] == "bgo":
            return self.bt_resolve()
        if a["t"] == "brr":
            bt["rr"][a["d"]] -= 1
            self.push([("bt_mod",)], {"who": seat})
            return self.push([("bt_reroll", a["d"])], {"who": seat})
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
        if mod in COPY:  # each result of one kind produces another one
            of, to = COPY[mod]
            bt["adj"][to] = bt["adj"].get(to, 0) + self.bt_res()[of]
            bt["lock"] += [i for i, d in enumerate(bt["dice"]) if of in D.FACE_RES[d["f"]]]
        elif mod == "no_before":
            bt["no_before"] = True
        elif mod == "no_wound":
            bt["no_w"] = True
        elif mod in ("reroll_battle", "reroll_hero"):
            bt["rr"][mod.removeprefix("reroll_")] += 1
        elif mod == "reroll1":
            self.push([("bt_reroll", "one")], {"who": seat})
        elif mod == "reroll_blank":
            self.push([("bt_reroll", "blank")], {"who": seat})
        self.ev("bmod", s=seat, what=mod)

    def op_bt_reroll(self, ctx: dict[str, Any], mode: str) -> None:
        sets = self.reroll_sets(mode)
        if mode == "blank" and sets:
            self.reroll(sets[0])
        elif sets:
            self.ask("dice", self.bt["who"], ("reroll",), subsets=sets, why=mode)

    def c_reroll(self, a: dict[str, Any]) -> None:
        self.reroll(a["dice"])

    def die_faces(self, i: int) -> Any:
        """The faces of die `i` of the battle: the battle dice lie first, then the hero dice that were rolled."""
        return [*D.BATTLE_DICE, *self.bt["hero"]][i]

    def reroll(self, idx: list[int]) -> None:
        bt = self.bt
        self.undo = []
        for i in idx:
            bt["dice"][i]["f"] = self.rng.choice(self.die_faces(i))
        kind = "hero" if bt["dice"][idx[0]]["s"] == "h" else "battle"
        self.ev("brerolled", s=bt["who"], dice=[dict(d) for d in bt["dice"]], idx=idx)
        self.say(
            f"{self.name(bt['who'])} rerolls {f'a {kind} die' if len(idx) == 1 else f'{len(idx)} {kind} dice'}",
            bt["who"],
        )

    # ------------------------------------------------------------------------------------------ outcome
    def bt_resolve(self) -> None:
        bt = self.bt
        seat = bt["who"]
        e, cl = bt["enemy"], bt["cl"]
        res = self.bt_res()
        bt["stage"] = "done"
        ops: list[tuple[list[Any], dict[str, Any]]] = []
        base = {"who": seat, "btfx": True, "res": res, "card": None, "src": bt["card"]}
        won = {}
        order = D.outcome_order(e)
        for stat, key, _word in order:
            ok = res[key] >= e[stat]
            won[key] = ok
            c = {**base, "short": max(0, e[stat] - res[key])}
            ops.append((cl.get(key + ("ok" if ok else "bad"), []), c))
        defeated = (e["att"] > 0 and won.get("sw", False)) or (e["att"] <= 0 and e["sp"] > 0 and won.get("sp", False))
        self.ev("bresult", s=seat, res=res, won=int(defeated))
        self.say(
            f"{self.name(seat)} rolls "
            + " and ".join(f"{res[key]} {word}{'' if res[key] == 1 else 's'}" for _stat, key, word in order)
            + (f" against {bt['title']}" if bt["token"] else f' in the battle of "{bt["title"]}"'),
            seat,
        )
        self.push([("bt_end", defeated)], {"who": seat, "bt": bt})
        for o, c in reversed(ops):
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
            self.on_defeat(seat, C.MONSTER[cid]["tier"], bt["tasks"])
        elif bt["flee"]:
            self.ask("region", seat, ("flee", reg, cid), regions=list(D.REGION_ADJ[reg]), why="flee", src=cid)

    def c_flee(self, a: dict[str, Any], reg: str, cid: str) -> None:
        mons = self.Z[reg]["mon"]
        idx = next((i for i, m in enumerate(mons) if m["id"] == cid), None)
        if idx is not None:
            self.move_monster(reg, idx, a["r"])

    def on_defeat(self, seat: int, tier: str, tasks: list[str]) -> None:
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
        self.task_trigger(seat, "defeat", tier, tasks)
        for o in self.order_from(seat)[1:]:
            if self.region(o) == self.region(seat) and any(d["id"] == "XPDC_11" for d in self.P[o]["dev"]):
                self.add_vp(o, 2 if tier == "gold" else 1 if tier == "silver" else 0)

    def prevent_wound(self, ctx: dict[str, Any], severe: bool) -> bool:
        bt = self.bt
        seat = ctx["who"]
        if bt["no_w"] and not severe:
            self.say(f"The potion spares {self.name(seat)} a wound", seat)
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
            self.say(f"The chainmail spares {self.name(seat)} a {'severe ' if severe else ''}wound", seat)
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
            "res": self.bt_res(),
            "card": bt["card"],  # the monster or the card being fought, open to all: the client has its clauses
            "by": bt["by"],
            "calm": bt["no_before"],  # "before rolling" does not happen
            "token": bt["token"][:2] if bt["token"] else None,
        }
