"""The Wolf: a heuristic player. It counts what its quest still needs, plans where to walk, weighs what each choice
on a card is worth (fighting with the real dice odds) and only ever sees its own view of the game."""

from __future__ import annotations

import random
from typing import Any

from witcher.bots.base import Bot
from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.engine import Action, Game

VP = 1.7  # what a victory point is worth in "lead" units
WOUND, SEVERE, FATE, DELAY, WAR = -2.6, -4.2, -2.0, -3.0, -1.4
DEV_CARD, GF_CARD, GOLD = 3.4, 2.6, 0.65


class Wolf(Bot):
    # ---------------------------------------------------------------------------------- entry
    def act(self, view: Game, seat: int) -> Action:
        g = view
        pd = g.pending
        assert pd is not None
        acts = g.legal_actions(seat)
        if len(acts) == 1:
            return acts[0]
        fn = getattr(self, "k_" + pd["kind"])
        return fn(g, seat, pd, acts)

    # ---------------------------------------------------------------------------------- what the hero wants
    def need(self, g: Game, seat: int) -> dict[str, float]:
        """Leads still missing per colour for the current main quest (gold counts as 'g')."""
        p = g.P[seat]
        q = g.quest_card(seat)
        rate = D.HEROES[p["hero"]]["rates"]
        out = {"r": 0.0, "b": 0.0, "p": 0.0, "g": 0.0}
        if not q:
            return out
        for c, n in q["req"].items():
            if c == "g":
                out["g"] = max(0.0, n - p["gold"])
            else:
                out[c] = max(0.0, (n - p["proof"][c]) * rate[c] - p["lead"][c])
        return out

    def lead_weight(self, g: Game, seat: int) -> dict[str, float]:
        need = self.need(g, seat)
        q = g.quest_card(seat)
        w = {c: 0.55 for c in D.COLS}
        for c in D.COLS:
            if need[c] > 0:
                w[c] = 1.5
        if q:  # side quests and support quests like their colour too
            for _, kind, arg in q["sides"]:
                if kind == "lead":
                    for c in arg:
                        w[c] = max(w[c], 0.95)
        return w

    def dist(self, a: str, b: str) -> int:
        if a == b:
            return 0
        best = {a: 0}
        frontier = [a]
        while frontier:
            nxt = []
            for x in frontier:
                for y, _ in D.NEIGH[x]:
                    if y not in best:
                        best[y] = best[x] + 1
                        if y == b:
                            return best[y]
                        nxt.append(y)
            frontier = nxt
        return 9

    def target(self, g: Game, seat: int) -> str | None:
        p = g.P[seat]
        q = g.quest_card(seat)
        if not q:
            return None
        need = self.need(g, seat)
        if sum(need.values()) <= 0.01:
            return q["loc"]
        w = self.lead_weight(g, seat)
        best, bs = None, -99.0
        for loc, (_, slots, heal) in D.LOCS.items():
            gain = 0.0
            for s in slots:
                gain += max(w[c] * (1.0 if need[c] > 0 else 0.3) for c in s)
            if heal and (g.wound_cells(seat)):
                gain += 1.5
            s = gain * 2 - self.dist(p["loc"], loc) * 0.9 - self.dist(loc, q["loc"]) * 0.35
            if s > bs:
                best, bs = loc, s
        return best

    def loc_score(self, g: Game, seat: int, loc: str, n: int, gold: int) -> float:
        p = g.P[seat]
        q = g.quest_card(seat)
        w = self.lead_weight(g, seat)
        need = self.need(g, seat)
        _, slots, heal = D.LOCS[loc]
        s = 0.0
        for sl in slots:
            s += max(w[c] * (1.0 if need[c] > 0 else 0.5) for c in sl) * 2
        if heal and g.wound_cells(seat):
            s += 2.5
        if q:
            ready = sum(need.values()) <= 0.01
            if loc == q["loc"]:
                s += 7 if ready else 0.5
            for i, (vp_, kind, arg) in enumerate(q["sides"]):
                if kind == "go" and arg == loc and not g.P[seat]["quest"]["sq"][i]:
                    s += vp_ * VP * 0.8
        for h in p["held"]:
            if h["kind"] == "task" and h["task"][0] == "go" and h["task"][1] == loc:
                s += 3
        for o in g.order_from(seat)[1:]:  # standing with a hero whose quest we can help
            oq = g.P[o]["quest"]
            if oq and g.P[o]["loc"] == loc and not oq["sup"]:
                s += 1.5
        tgt = self.target(g, seat)
        if tgt:
            s -= self.dist(loc, tgt) * 0.8
        reg = D.region_of(loc)
        z = g.Z[reg]
        s -= 0.45 * len(z["mon"]) + (0.6 if z["ff"] else 0)  # the obstacles of the region wait for us at turn end
        s -= gold * 1.0 + (1.2 if n >= 2 else 0)
        return s

    # ---------------------------------------------------------------------------------- valuing effects
    def sim(self, g: Game, seat: int, enemy: dict[str, int], n: int = 120) -> list[tuple[int, int, int]]:
        rng = random.Random(len(g.P) * 7919 + g.P[seat]["vp"])
        hero = D.HEROES[g.P[seat]["hero"]]["dice"]
        out = []
        for _ in range(n):
            sw = sh = sp = dg = 0
            for d in (*D.BATTLE_DICE, *hero):
                r = D.FACE_RES[rng.choice(d)]
                sw += r.get("sw", 0)
                sh += r.get("sh", 0)
                sp += r.get("sp", 0)
                dg += r.get("dg", 0)
            if (
                dg and sw and sh < enemy["def"] <= sh + 1 and sw - 1 >= enemy["att"]
            ):  # a dodge and a sword make a shield
                sw -= 1
                sh += 1
            out.append((sw, sh, sp))
        return out

    def val_battle(self, g: Game, seat: int, enemy: dict[str, int], cl: dict[str, Any]) -> float:
        total = 0.0
        samples = self.sim(g, seat, enemy)
        boost = self.card_boost(g, seat)
        for sw, sh, sp in samples:
            sw += boost["sw"]
            sh += boost["sh"]
            sp += boost["sp"]
            for stat, have, key in (("att", sw, "sw"), ("def", sh, "sh"), ("sp", sp, "sp")):
                if enemy[stat] <= 0:
                    continue
                ok = have >= enemy[stat]
                total += self.val_ops(
                    g, seat, cl.get(key + ("ok" if ok else "bad"), []), short=max(0, enemy[stat] - have)
                )
        total /= len(samples)
        return total + self.val_ops(g, seat, cl.get("before", []))

    def card_boost(self, g: Game, seat: int) -> dict[str, float]:
        b = {"sw": 0.0, "sh": 0.0, "sp": 0.0}
        for d in g.P[seat]["dev"]:
            for a in C.DEV[d["id"]]["abil"]:
                if a["when"] in ("battle", "start") and a["give"] and (d["ch"] > 0 or not a["cost"].get("ch")):
                    give = a["give"][0] if isinstance(a["give"], list) else a["give"]
                    for k in b:
                        b[k] += give.get(k, 0) * 0.5
        return b

    def val_ops(self, g: Game, seat: int, ops: Any, short: int = 1) -> float:
        """What a list of effect ops is worth to this hero (a rough number: leads are worth 1)."""
        v = 0.0
        w = self.lead_weight(g, seat)
        for op in ops or ():
            k = op[0]
            if k == "lead":
                for s in op[1]:
                    v += max(w[c] for c in s)
            elif k == "gold":
                v += op[1] * GOLD
            elif k == "vp":
                v += op[1] * VP
            elif k == "losevp":
                v -= op[1] * VP
            elif k == "proof":
                v += 3
            elif k == "spend":
                cst = op[1]
                v -= sum(cst.get(c, 0) for c in D.COLS) * 1.0 + cst.get("any", 0) * 1.0 + cst.get("g", 0) * GOLD
            elif k == "hurt":
                m = short if op[3] else 1
                v += (op[1] * WOUND + op[2] * SEVERE) * m
            elif k == "flip":
                v += -1.2
            elif k == "heal":
                v += 2.2
            elif k == "fate":
                v += FATE * op[1] * (short if op[2] else 1)
            elif k in ("fate_row",):
                v += FATE * 0.5
            elif k == "wound_row":
                v += WOUND * 0.8
            elif k == "fate_each":
                v += FATE * 0.4 if op[1] != "region" else -0.3
            elif k == "rfate":
                v += -0.6
            elif k == "unfate":
                v += 1.6
            elif k == "ffcard":
                v += -1.6 * op[1]
            elif k == "gfcard":
                v += GF_CARD * op[1]
            elif k == "devcard":
                v += DEV_CARD * (op[2] if op[1] > 1 else 1)
            elif k in ("inv", "reveal"):
                v += 1.6
            elif k == "war":
                v += WAR * op[1]
            elif k == "delay":
                v += DELAY
            elif k == "place":
                v += -1.2 * op[3] * (1 if op[2] == "mine" else 0.3)
            elif k == "charge":
                v += 1.0 * op[1] * min(op[2], 2)
            elif k == "battle":
                v += self.val_battle(g, seat, op[1], op[2])
            elif k == "roll":
                v += 0.55 * self.val_ops(g, seat, op[2]) + 0.45 * self.val_ops(g, seat, op[3])
            elif k == "choose":
                opts = [o for o in op[1] if self.opt_ok(g, seat, o)]
                if opts:
                    v += max(self.val_ops(g, seat, o) for o in opts)
            elif k == "times":
                v += self.val_ops(g, seat, op[2]) * 1.4
            elif k in ("ifhero", "iff", "ifn"):
                v += self.val_ops(g, seat, op[-1]) * 0.5
            elif k == "task":
                v += 0.5 * self.val_ops(g, seat, op[3])
            elif k == "keep_trait":
                v += 0.8
            elif k in ("discard_inv", "discard_dev", "discard_gf"):
                v += -1.0
            elif k == "goldfor":
                v += 0.3
            elif k == "each_hero":
                v += self.val_ops(g, seat, op[1]) * 0.3
            elif k == "others":
                v += -self.val_ops(g, seat, op[1]) * 0.3 + 0.2
            elif k == "dvi":
                v += -0.5
            elif k == "custom":
                v += CUSTOM_VALUE.get(op[1], 0.0)
            elif k == "goto":
                v += 0.0
        return v

    def opt_ok(self, g: Game, seat: int, ops: tuple[Any, ...]) -> bool:
        return g.option_ok(seat, ops)

    # ---------------------------------------------------------------------------------- prompts
    def k_choose(self, g: Game, seat: int, pd: dict[str, Any], acts: list[Action]) -> Action:
        cont = g.cont
        opts = pd["opts"]
        why = pd.get("why")
        best, bv = acts[0], -1e9
        for a in acts:
            i = a["i"]
            v = self.choose_value(g, seat, cont, i, opts[i], why)
            if v > bv:
                best, bv = a, v
        return best

    def choose_value(
        self, g: Game, seat: int, cont: tuple[Any, ...], i: int, opt: dict[str, Any], why: str | None
    ) -> float:
        name = cont[0]
        if name == "choose":
            options = cont[1]
            return self.val_ops(g, seat, options[i]) if options[i] else 0.0
        if why == "deck":
            col = D.COLS[i]
            return (
                self.lead_weight(g, seat)[col]
                + (0.4 if g.P[seat]["hero"] == "geralt" and col == "r" else 0)
                + self.rng.random() * 0.1
            )
        if why == "qdeck":
            return 1.0 if D.HEROES[g.P[seat]["hero"]]["quest"][i] == "r" else 0.9
        if why == "ability":  # hook prompts: the last option is "skip"
            if cont[0] == "carmen":
                return 2.0 if i == 0 else 0.0
            ab = cont[2] if cont[0] == "hook" else cont[1]
            if i >= len(ab):
                return 0.0 if cont[0] == "hook" else 5.0  # not delayed beats everything
            return self.ability_value(g, seat, ab[i]) + (5.0 if cont[0] == "stop_delay" else 0.0)
        if name == "meet":
            reg, opts = cont[2], cont[3]
            o = opts[i]
            z = g.Z[reg]
            if o[0] == "ff":
                return -1.5
            card = C.MONSTER[z["mon"][o[1]]["id"]]
            return -(card["att"] + card["def"] + card["sp"]) * 0.3 - (0 if z["mon"][o[1]]["up"] else 0.3)
        if name == "place_tier":
            return -i
        if name in (
            "sing",
            "heart",
            "rest_pick",
            "nenneke",
            "heal_pick",
            "broker",
            "broker_gain",
            "signet",
            "paulie_what",
        ):
            return self.small_choice(g, seat, name, i)
        if name == "task_act":
            return 1.0 if i == 0 else 0.0
        if name == "prevent":
            return 1.0 if i == 0 else 0.0
        if name == "force_delay":
            return g.P[cont[1][i]]["vp"]
        return 0.0 - i * 0.01

    def small_choice(self, g: Game, seat: int, name: str, i: int) -> float:
        if name == "sing":
            return 1.0 if i == 0 else 0.7
        if name == "heart":
            return 1.0 if i == 0 else 0.5
        if name in ("rest_pick", "nenneke"):
            cells = g.wound_cells(seat)
            sev = sum(1 for _, v in cells if v == 2)
            minor = sum(1 for _, v in cells if v == 1)
            return (4.2 if sev else 0) if i == 0 else min(2, minor) * 2.6
        if name == "heal_pick":
            return 2.6 if i == 0 else 4.2
        if name in ("broker",):
            return [0.8, 0.5, 0.0][i]
        if name == "broker_gain":
            return 1.0 if i == 0 else 0.6
        return 0.0

    def ability_value(self, g: Game, seat: int, x: dict[str, Any]) -> float:
        _inst, card = g.src_card(seat, x["src"], x["i"])
        ab = card["abil"][x["a"]]
        v = self.val_ops(g, seat, ab["plus"][1] if x["p"] and ab["plus"] and ab["plus"][2] else ab["ops"])
        if x["p"] and ab["plus"] and not ab["plus"][2]:
            v += self.val_ops(g, seat, ab["plus"][1]) - self.cost_value(ab["plus"][0])
        return v - self.cost_value(ab["cost"]) + 0.1

    def cost_value(self, cost: dict[str, int]) -> float:
        return cost.get("g", 0) * GOLD + cost.get("ch", 0) * 0.9 + cost.get("ff", 0) * 2 + cost.get("w", 0) * 2.6

    def k_colour(self, g: Game, seat: int, pd: dict[str, Any], acts: list[Action]) -> Action:
        w = self.lead_weight(g, seat)
        why = pd.get("why")
        cols = pd["cols"]
        p = g.P[seat]
        if why in ("spend",):
            c = min(cols, key=lambda c: w[c] * (1 if p["lead"][c] <= 1 else 0.6))
        elif why == "give":
            c = min(cols, key=lambda c: w[c])
        elif why == "take":
            c = max(cols, key=lambda c: w[c])
        else:
            c = max(cols, key=lambda c: (w[c], -p["lead"][c]))
        return {"t": "col", "c": c}

    def k_row(self, g: Game, seat: int, pd: dict[str, Any], acts: list[Action]) -> Action:
        order = (
            ["armor0", "armor1", "develop", "investigate", "special", "travel"]
            if pd["why"] == "wound"
            else ["develop", "special", "investigate", "rest", "travel"]
        )
        for r in order:
            if r in pd["rows"]:
                return {"t": "row", "r": r}
        return {"t": "row", "r": pd["rows"][0]}

    def k_region(self, g: Game, seat: int, pd: dict[str, Any], acts: list[Action]) -> Action:
        mine = g.region(seat)
        regs = pd["regions"]
        why = pd.get("why")

        def foes(r: str) -> int:
            return sum(1 for s in range(g.n) if s != seat and g.region(s) == r)

        if why in ("fate", "monster", "paulie"):
            best = max(
                regs,
                key=lambda r: (
                    foes(r) * 2 - (3 if r == mine else 0) - len(g.Z[r]["mon"]) * 0.2 + self.rng.random() * 0.1
                ),
            )
        elif why in ("remove", "flee"):
            best = max(regs, key=lambda r: (3 if r == mine else 0) + len(g.Z[r]["mon"]) + (1 if g.Z[r]["ff"] else 0))
        else:
            best = regs[0]
        return {"t": "reg", "r": best}

    def k_cards(self, g: Game, seat: int, pd: dict[str, Any], acts: list[Action]) -> Action:
        cards = pd["cards"]
        why = pd.get("why")
        g.P[seat]
        if why == "quest":
            i = max(range(len(cards)), key=lambda k: self.quest_score(g, seat, cards[k]))
        elif why == "keep":
            i = max(range(len(cards)), key=lambda k: self.dev_score(g, seat, cards[k])) if cards[0] in C.DEV else 0
        elif why in ("discard", "drain"):
            if cards and cards[0] in C.DEV:
                i = min(range(len(cards)), key=lambda k: self.dev_score(g, seat, cards[k]))
            elif cards and cards[0] in C.GOOD:
                i = 0
            else:
                i = min(range(len(cards)), key=lambda k: self.held_score(cards[k]))
        elif why == "resolve":
            i = max(
                range(len(cards)),
                key=lambda k: (
                    self.val_ops(g, seat, C.INV[cards[k]]["ops"]) - (1.5 if C.INV[cards[k]]["setback"] else 0)
                ),
            )
        elif why == "charge":
            i = max(range(len(cards)), key=lambda k: self.dev_score(g, seat, cards[k]) + 0.1 * k)
        elif why == "companion":
            order = ["XPYTC_3", "XPYTC_2", "XPYTC_1", "XPYTC_4"]
            i = min(range(len(cards)), key=lambda k: order.index(cards[k]) if cards[k] in order else 9)
        elif why == "top":
            i = 0
        else:
            i = 0
        return {"t": "card", "i": i}

    def held_score(self, cid: str) -> float:
        return 0.0 if cid in C.FATE else 1.0 if C.INV[cid]["trait"] == C.VI else 0.5

    def dev_score(self, g: Game, seat: int, cid: str) -> float:
        card = C.DEV[cid]
        s = 1.0 + card["ch0"] * 0.3
        for a in card["abil"]:
            if a["give"]:
                give = a["give"][0] if isinstance(a["give"], list) else a["give"]
                s += sum(give.values()) * 0.8
            if a["mod"] in ("reroll_any", "reroll_blank"):
                s += 1.2
            if a["when"] in ("turn", "encounter", "quests"):
                s += 0.8
        if card["friend"]:
            s -= 0.3
        return s

    def quest_score(self, g: Game, seat: int, qid: str) -> float:
        p = g.P[seat]
        q = C.QUEST[qid]
        rate = D.HEROES[p["hero"]]["rates"]
        leads = 0.0
        for c, n in q["req"].items():
            leads += n * 0.7 if c == "g" else n * rate[c]
        gold_pen = q["req"].get("g", 0) * 0.5
        sides = sum(vp_ for vp_, kind, _ in q["sides"] if kind == "go") * 0.4
        return (
            q["vp"] * 1.0
            + sides
            - leads * 1.25
            - self.dist(p["loc"], q["loc"]) * 0.8
            - (2.5 if q["fight"] else 0)
            - gold_pen
        )

    def k_move(self, g: Game, seat: int, pd: dict[str, Any], acts: list[Action]) -> Action:
        best, bs = acts[0], -1e9
        for a in acts:
            if a["t"] == "skip":
                continue
            o = next(o for o in pd["opts"] if o["to"] == a["to"] and o["n"] == a["n"])
            s = self.loc_score(g, seat, a["to"], a["n"], o["gold"]) + self.rng.random() * 0.05
            if s > bs:
                best, bs = a, s
        return best

    def k_count(self, g: Game, seat: int, pd: dict[str, Any], acts: list[Action]) -> Action:
        why = pd.get("why")
        mx = pd["max"]
        if why == "gold":
            keep = 2
            return {"t": "n", "n": max(0, min(mx, g.P[seat]["gold"] - keep))}
        if why == "vi":
            return {"t": "n", "n": mx}
        return {"t": "n", "n": mx}

    def k_trade(self, g: Game, seat: int, pd: dict[str, Any], acts: list[Action]) -> Action:
        offer = pd["offer"]
        w = self.lead_weight(g, seat)
        gain = sum(w[c] * n for c, n in offer["give"].items() if c != "g") + offer["give"].get("g", 0) * GOLD
        loss = sum(w[c] * n for c, n in offer["get"].items() if c != "g") + offer["get"].get("g", 0) * GOLD
        return {"t": "accept"} if gain > loss + 0.9 else {"t": "decline"}

    def k_dice(self, g: Game, seat: int, pd: dict[str, Any], acts: list[Action]) -> Action:
        bt = g.bt
        e = bt["enemy"]
        res = g.bt_res()
        need_sw = max(0, e["att"] - res["sw"])
        need_sh = max(0, e["def"] - res["sh"])
        best, bs = acts[0], -1e9
        for a in acts:
            idx = a["dice"]
            s = 0.0
            for i in idx:
                f = bt["dice"][i]["f"]
                r = D.FACE_RES[f]
                gain = r.get("sw", 0) * (1 if need_sw else 0.3) + r.get("sh", 0) * (1 if need_sh else 0.3)
                s += 0.9 - gain
            s -= 0.05 * len(idx)
            if s > bs:
                best, bs = a, s
        return best if bs > 0 else acts[0]

    def k_btstart(self, g: Game, seat: int, pd: dict[str, Any], acts: list[Action]) -> Action:
        e = g.bt["enemy"]
        hard = e["att"] + e["def"] + e["sp"] >= 6
        if hard:
            uses = [a for a in acts if a["t"] == "use"]
            if uses:
                return uses[0]
        return {"t": "bgo"}

    def k_battle(self, g: Game, seat: int, pd: dict[str, Any], acts: list[Action]) -> Action:
        bt = g.bt
        e = bt["enemy"]
        res = g.bt_res()
        need = {
            "sw": max(0, e["att"] - res["sw"]),
            "sh": max(0, e["def"] - res["sh"]),
            "sp": max(0, e["sp"] - res["sp"]),
        }
        if not any(need.values()):
            return {"t": "bgo"}
        if {"t": "bconv"} in acts and need["sh"] and res["sw"] - 1 >= e["att"]:
            return {"t": "bconv"}
        best, bv = None, 0.0
        g.P[seat]
        for a in acts:
            if a["t"] == "brr":
                bv, best = max((bv, best), (0.4, a), key=lambda t: t[0])
                continue
            if a["t"] != "use":
                continue
            _inst, card = g.src_card(seat, a["src"], a["i"])
            ab = card["abil"][a["a"]]
            v = 0.0
            if ab["give"]:
                give = ab["give"][a["alt"]] if isinstance(ab["give"], list) else ab["give"]
                v = sum(min(need[k], give.get(k, 0)) for k in need) + 0.15 * sum(give.values())
                sum(ab["cost"].get(k, 0) for k in ("sp", "sign", "dg"))
                if ab["cost"].get("sp") and e["sp"] == 0:
                    v -= 0  # a ritual result is rarely useful against plain monsters
                v -= 0.3 * ab["cost"].get("ch", 0) + 1.2 * ab["cost"].get("w", 0) + 1.0 * ab["cost"].get("ff", 0)
            elif ab["mod"] in ("dbl_sh", "dbl_sw", "sh_sw"):
                key = "sh" if ab["mod"] == "dbl_sh" else "sw"
                gain = res["sh"] if ab["mod"] in ("dbl_sh", "sh_sw") else res["sw"]
                v = min(need[key], gain) - 0.3
            elif ab["mod"] in ("reroll1", "reroll_blank"):
                v = 0.5 if any(d["f"] == "blank" for d in bt["dice"] if d["s"] == "b") else 0.2
            if v > bv + 0.25:
                best, bv = a, v
        return best if best is not None else {"t": "bgo"}

    # ---------------------------------------------------------------------------------- the turn menu
    def k_turn(self, g: Game, seat: int, pd: dict[str, Any], acts: list[Action]) -> Action:
        p = g.P[seat]
        by: dict[str, list[Action]] = {}
        for a in acts:
            by.setdefault(a["t"], []).append(a)
        if "main" in by:
            return by["main"][0]
        if "sup" in by:
            return max(by["sup"], key=lambda a: -g.P[a["s"]]["vp"])
        need = self.need(g, seat)
        if "sq" in by:
            for a in by["sq"]:
                vp_, kind, arg = C.QUEST[p["quest"]["id"]]["sides"][a["i"]]
                if kind == "go":
                    return a
                cost = sum(arg.values()) if kind == "lead" else arg * GOLD
                spare = (
                    all(p["lead"][c] - n >= self.keep_for(g, seat, c) for c, n in arg.items())
                    if kind == "lead"
                    else p["gold"] - arg >= 2 + need["g"]
                )
                if spare and vp_ * VP >= cost * 0.9:
                    return a
        if "task" in by:
            return by["task"][0]
        for a in by.get("ex", []):
            if need[a["c"]] > 0 or self.proof_wanted(g, seat, a["c"]):
                return a
        use = self.pick_turn_ability(g, seat, by.get("use", []))
        if use:
            return use
        for a in by.get("bribe", []):
            if p["gold"] >= 4:
                return a
        n_done = g.turn["n"]
        if "stand" in by:
            return by["stand"][0]
        if n_done < 2 and "act" in by:
            return self.pick_action(g, seat, [a["r"] for a in by["act"]])
        if "end" in by:
            return by["end"][0]
        return acts[0]

    def keep_for(self, g: Game, seat: int, c: str) -> float:
        need = self.need(g, seat)
        return need[c] if need[c] > 0 else 0.0

    def proof_wanted(self, g: Game, seat: int, c: str) -> bool:
        q = g.quest_card(seat)
        return bool(q and q["req"].get(c, 0) > g.P[seat]["proof"][c])

    def pick_turn_ability(self, g: Game, seat: int, uses: list[Action]) -> Action | None:
        best, bv = None, 0.5
        for a in uses:
            _inst, card = g.src_card(seat, a["src"], a["i"])
            if a["src"] == "gf" and card["id"] in ("GFC_12", "GFC_1", "GFC_19", "GFC_20", "GFC_18", "GFC_4"):
                continue
            v = self.ability_value(g, seat, a)
            if v > bv:
                best, bv = a, v
        return best

    def brew_value(self, p: dict[str, Any]) -> float:
        n = sum(1 for d in p["dev"] if C.DEV[d["id"]]["trait"] == "Potion" and d["ch"] < 3)
        return 0.6 + 0.7 * n if n else -3.0  # Brew with no potion to charge does nothing

    def pick_action(self, g: Game, seat: int, rows: list[str]) -> Action:
        p = g.P[seat]
        best, bs = rows[0], -1e9
        cells = g.wound_cells(seat)
        wounded = sum(1 if v == 1 else 2 for _, v in cells)
        need = self.need(g, seat)
        hero = p["hero"]
        for r in rows:
            s = 0.0
            if r == "rest":
                s = wounded * 1.7 - 0.5
                if not [x for x in D.WOUNDABLE if p["rows"][x]["wd"] == 0] or wounded >= 3:
                    s += 3
            elif r == "travel":
                best_dest = -9.0
                for (to, n), gold in D.paths(p["loc"], 2).items():
                    if gold <= p["gold"]:
                        best_dest = max(best_dest, self.loc_score(g, seat, to, n, gold))
                cur = self.loc_score(g, seat, p["loc"], 0, 0)
                s = (
                    1.2
                    + max(0.0, best_dest - cur) * 0.55
                    + (
                        1.0
                        if g.quest_card(seat) and sum(need.values()) <= 0.01 and p["loc"] != g.quest_card(seat)["loc"]
                        else 0
                    )
                )
            elif r == "investigate":
                w = self.lead_weight(g, seat)
                s = 1.5 + max(w.values()) * 1.1 + (0.4 if sum(need.values()) > 0 else -0.6)
            elif r == "develop":
                s = 3.3 - 0.45 * len(p["dev"])
            elif r == "special":
                s = {
                    "geralt": self.brew_value(p),
                    "triss": 0.4 + 1.2 * sum(1 for d in p["dev"] if C.DEV[d["id"]]["trait"] == "Spell" and d["ch"] < 3),
                    "dandelion": 1.7 + (1.2 if need["g"] > 0 else 0),
                    "yarpen": 2.2,
                }[hero]
            if p["rows"][r]["ff"]:
                s -= 1.9
            if r in g.turn["acts"]:
                s -= 9
            if wounded >= 4 and r != "rest":
                s -= 1.5
            s += self.rng.random() * 0.12
            if s > bs:
                best, bs = r, s
        return {"t": "act", "r": best}


CUSTOM_VALUE = {
    "protector": 1.0,
    "archery": 1.3,
    "ally": 2.0,
    "swap3": 0.2,
    "lead_same": 2.5,
    "yannic": 0.3,
    "monster_move": 0.5,
}
