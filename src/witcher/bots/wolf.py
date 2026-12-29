"""The Wolf: a heuristic player. It weighs what each choice is worth (`worth.py`: the real dice odds, the cards it can
play, what its quest still needs), plans both actions of a turn together with the place where the turn will end, and
only ever sees its own view of the game."""

from __future__ import annotations

import itertools
from typing import Any

from witcher.bots.base import Bot
from witcher.bots.last import FATE_CARD, price
from witcher.bots.tables import GOOD_CARD
from witcher.bots.worth import AID, RES, VP, Worth, distance, success_chance
from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.engine import Action, Game

Prompt = dict[str, Any]
FAR = -1e9
GOLD_NEEDED = 2.0  # a coin the main quest asks for, when the hero can sing for it

# what a hero does better their own way (tried against the common numbers, 500 four-player games a side). Dandelion wins
# few fights and has no reason to hurry: he learns more, sings more and keeps his friends busy; against
# one opponent it is a race after all, and he plays like the others
STYLE: dict[str, dict[str, float]] = {
    "dandelion": {"TEMPO": 3.4, "DEVELOP": 4.8, "SPECIAL": 1.3, "PURSE": 2, "BRIBE": -0.1, "BESIDE": 0.3},
}


class Wolf(Bot):
    # tuned by playing the Wolf against itself, 600-1000 games a value (in the units of worth.py: a needed lead is 1.5)
    TEMPO = 4.6  # what a round is worth
    PACE = 2.0  # leads gathered in a round
    INVESTIGATE = 1.5  # weight of an average investigation card
    DEVELOP, FADE = 3.6, 0.55  # the first development card, and how much less each one after it is worth
    SPECIAL = 0.9  # weight of the hero action
    TOKEN = 1.5  # an action with a foul fate token beside it: a foul fate card comes first
    LONG_ROAD = 1.0  # two routes: a foul fate card at the end
    PREPARE = 1.0  # Triss: how much of a marker's worth her action brings
    PURSE, BRIBE = 3, 0.15  # Dandelion bribes a friend with that much gold, for a marker worth so much more than a coin
    FAIR = 0.4  # what a trade has to bring its partner
    AID = AID  # what a lead for somebody's support quest is worth
    BACK = 0.6  # going back to the place just left
    BESIDE = 0.5  # Dandelion with a ballad or a poem: each hero in the region he ends his turn in

    def __init__(self, seed: int | None = None) -> None:
        super().__init__(seed)
        self.hero = ""  # whom it plays now
        self.trail: list[str] = []  # the places of the last turns, to notice walking to and fro
        self.known: tuple[str, dict[Any, float]] = ("", {})  # what `Worth` found out about the monsters, per state
        self.asked: dict[int, Any] = {}  # partner -> the last trade offered (not repeated while nothing changes)

    # ------------------------------------------------------------------------------------------ entry
    def act(self, view: Game, seat: int) -> Action:
        pd = view.pending
        assert pd is not None
        hero, loc = view.P[seat]["hero"], view.P[seat]["loc"]
        if hero != self.hero:  # the autopilot of a table may play for several heroes in turn
            for name in STYLE.get(self.hero, {}):
                self.__dict__.pop(name, None)
            self.hero, self.trail = hero, []
            self.__dict__.update(STYLE.get(hero, {}) if view.n > 2 else {})
        if not self.trail or self.trail[-1] != loc:
            self.trail = [*self.trail[-3:], loc]
        acts = view.legal_actions(seat)
        if len(acts) == 1:
            return acts[0]
        state = Worth.state(view, seat)
        if self.known[0] != state:
            self.known = (state, {})
        w = Worth(view, seat, self.TEMPO, self.PACE, self.known[1], self.AID)
        return getattr(self, "k_" + pd["kind"])(w, pd, acts)

    # ------------------------------------------------------------------------------------------ prompts: options
    def k_choose(self, w: Worth, pd: Prompt, acts: list[Action]) -> Action:
        cont = w.g.cont
        assert cont is not None
        fn = getattr(self, "o_" + cont[0], None)
        if not fn:
            return acts[0]
        return max(acts, key=lambda a: fn(w, a["i"], *cont[1:]) - a["i"] * 1e-6)

    def o_choose(self, w: Worth, i: int, options: Any, _ctx: Any) -> float:
        return w.ops(options[i])

    def o_act_inv_deck(self, w: Worth, i: int, *_: Any) -> float:
        return w.inv_deck(D.COLS[i])

    o_inv_deck = o_reveal_deck = o_act_inv_deck

    def o_quest_deck(self, w: Worth, i: int, *_: Any) -> float:
        return [0.1, 0.0][i]

    def o_hook(self, w: Worth, i: int, _when: str, ab: list[Any], _ctx: Any) -> float:
        return self.ability(w, ab[i]) if i < len(ab) else 0.0

    def o_stop_delay(self, w: Worth, i: int, ab: list[Any], _ctx: Any) -> float:
        return 5.0 + self.ability(w, ab[i]) if i < len(ab) else 0.0

    def o_meet(self, w: Worth, i: int, _seat: int, reg: str, opts: list[Any]) -> float:
        what, k = opts[i]
        return (FATE_CARD if w.last else -1.2) if what == "ff" else w.obstacle(w.g.Z[reg]["mon"][k])

    def o_obstacle(self, w: Worth, i: int, _ctx: Any, reg: str, _then: str, opts: list[Any]) -> float:
        return -self.o_meet(w, i, w.seat, reg, opts)  # away with the worst one

    def o_leader(self, w: Worth, i: int, then: Any, tied: list[int]) -> float:
        return 0.0 if tied[i] == w.seat else 1.0

    def o_bernie(self, w: Worth, i: int, _seat: int, far: list[int]) -> float:
        return w.support_gain(far[i])

    def o_bt_cut(self, w: Worth, i: int, _n: int) -> float:
        """The hero die that is missed least in this battle stays on the table."""
        bt = w.g.bt
        assert bt
        own = D.HEROES[w.p["hero"]]["dice"]
        kept = [list(d) for k, d in enumerate(bt["hero"]) if k != i]
        dice = tuple(k for k, d in enumerate(own) if list(d) in kept)
        return w.battle(bt["enemy"], bt["cl"], dice=dice)

    def o_force_delay(self, w: Worth, i: int, others: list[int]) -> float:
        return w.g.P[others[i]]["vp"]

    o_myhrman = o_force_delay

    def o_sing(self, w: Worth, i: int, _seat: int) -> float:
        return 2 * w.gold_worth() if i == 0 else w.lead["b"]

    def o_broker(self, w: Worth, i: int, *_: Any) -> float:
        give = min((w.lead[c] for c in D.COLS if w.p["lead"][c]), default=9.0)
        best = max(*w.lead.values(), w.gold_worth())
        return [best - give, best - w.gold_worth(), 0.05][i]

    def o_broker_gain(self, w: Worth, i: int, *_: Any) -> float:
        return max(w.lead.values()) if i == 0 else w.gold_worth()

    # ------------------------------------------------------------------------------------------ prompts: the rest
    def ability(self, w: Worth, x: dict[str, Any]) -> float:
        inst, card = w.g.src_card(w.seat, x["src"], x["i"])
        ab = card["abil"][x["a"]]
        if ab["mod"] == "keep":
            return 1.0  # it costs nothing, and only a card in play can be used
        plus = ab["plus"] if x["p"] else None
        value = w.ops(plus[1] if plus and plus[2] else ab["ops"])
        cost = dict(ab["cost"])
        if plus:
            value += 0.0 if plus[2] else w.ops(plus[1])
            cost["g"] = cost.get("g", 0) + plus[0].get("g", 0)
        names = {o[1] for o in ab["ops"] if o[0] == "custom"}
        if names & {"dryads", "teleport"}:
            value = self.far_travel(w, "dryads" in names)
        if w.last:
            return value - 0.01 + (w.end.gain(price({"g": -cost["g"]})) if w.end and cost.get("g") else 0.0)
        if x["src"] == "gf" and not card["keep"]:
            value -= 0.6  # the card is gone afterwards: there may be a better moment
        full = inst["ch"] is not None and inst["ch"] >= 3
        return value - cost.get("g", 0) * w.gold_worth() - (0.3 if full else 0.7) * cost.get("ch", 0)

    def far_travel(self, w: Worth, anywhere: bool) -> float:
        """What it brings to be able to go further than two routes."""
        # Teleportation adds a route or two, and only the action's own second route draws a foul fate card
        extra = [(loc, max(1, n - 2), gold) for (loc, n), gold in D.paths(w.p["loc"], 4).items() if n > 1]
        if w.end:
            reach = [(loc, 1, 0) for loc in D.LOCS] if anywhere else extra
            far = [self.last_trip(w, *way) for way in reach if way[0] != w.p["loc"]]
            near = [self.last_trip(w, *k, gold) for k, gold in D.paths(w.p["loc"], 2).items()]
            return max(far) - max(near)
        near = max(self.trips(w, 2).values(), default=0.0)
        if anywhere:
            return max(self.arrive(w, loc, 1, 0) for loc in D.LOCS if loc != w.p["loc"]) - near
        far = [self.arrive(w, *way) for way in extra if way[2] <= w.p["gold"]]
        return max(far, default=0.0) - near - 0.5

    def k_colour(self, w: Worth, pd: Prompt, acts: list[Action]) -> Action:
        cols = pd["cols"]
        if pd.get("why") in ("spend", "give"):
            c = min(cols, key=lambda c: (w.lead[c], -w.p["lead"][c]))
        elif pd.get("why") == "take":
            c = max(cols, key=lambda c: w.lead[c])
        else:
            c = max(cols, key=lambda c: (w.lead[c], -w.need[c] if w.need[c] else 0))
        return {"t": "col", "c": c}

    def k_row(self, w: Worth, pd: Prompt, acts: list[Action]) -> Action:
        rows, why, cells = pd["rows"], pd["why"], w.wounds()
        if why == "wound":
            r = max(rows, key=lambda r: w.sheet({**cells, r: 2 if pd.get("severe") else 1}))
        elif why == "fate":
            r = max(rows, key=w.token)
        elif why == "unfate":
            r = min(rows, key=w.token)
        elif why == "flip":  # the wound we shall mend last
            r = max(rows, key=lambda r: w.sheet({r: 2}))
        else:
            n = w.g.cont[2] if w.g.cont else 1
            r = w.healed({k: v for k, v in cells.items() if k in rows}, n, why)[1] or rows[0]
        return {"t": "row", "r": r}

    def k_region(self, w: Worth, pd: Prompt, acts: list[Action]) -> Action:
        g, why, mine = w.g, pd.get("why"), w.g.region(w.seat)

        def score(r: str) -> float:
            z = g.Z[r]
            # trouble is best sent to those who are ahead
            foes = sum(
                1 + min(1.0, max(0, g.P[s]["vp"] - w.p["vp"]) / 15)
                for s in range(g.n)
                if s != w.seat and g.region(s) == r
            )
            if why in ("remove", "pull"):
                return (3 if r == mine else 0) - foes + 0.1 * len(z["mon"])
            full = 5 if why == "fate" and z["ff"] and w.seat == g.active else 0  # it would land on our sheet
            return foes * 2 - (3 if r == mine else 0) - full - 0.2 * len(z["mon"])

        return {"t": "reg", "r": max(pd["regions"], key=lambda r: score(r) + self.rng.random() * 0.1)}

    def k_cards(self, w: Worth, pd: Prompt, acts: list[Action]) -> Action:
        cards, why = pd["cards"], pd.get("why")

        def score(cid: str) -> float:
            if cid in C.QUEST:
                return self.quest_score(w, cid)
            if cid in C.DEV:
                if why == "charge":
                    return w.marker(cid, pd["chs"][cards.index(cid)])
                if why == "spend_ch":  # every marker spent saves a foul fate
                    return min(3, pd["chs"][cards.index(cid)]) - 0.1 * self.dev_score(w, cid)
                if why == "drain":
                    return -w.marker(cid, pd["chs"][cards.index(cid)] - 1)
                if why == "discard":
                    left = pd["chs"][cards.index(cid)]
                    return -self.dev_score(w, cid) - sum(w.marker(cid, k) for k in range(left))
                return self.dev_score(w, cid)
            if cid in C.INV and why == "discard":
                return -(1.0 if C.INV[cid]["trait"] == C.VI else 0.5)
            if cid in C.COMPANION:
                return w.ops(C.COMPANION[cid]["ops"])
            if cid in C.INV or cid in C.FATE:
                return w.ops((C.INV.get(cid) or C.FATE[cid])["ops"])
            return 0.0

        return {"t": "card", "i": max(range(len(cards)), key=lambda i: score(cards[i]))}

    def dev_score(self, w: Worth, cid: str) -> float:
        """How good a development card is to have, with the markers it enters with."""
        return 2.0 + 0.5 * GOOD_CARD.get(cid, 0.0)

    def quest_score(self, w: Worth, qid: str) -> float:
        """What a quest brings, less the rounds it takes."""
        q, p = C.QUEST[qid], w.p
        rate = D.HEROES[p["hero"]]["rates"]
        leads = max(0, q["req"].get("g", 0) - p["gold"]) * 0.75
        for c in set(q["req"]) - {"g"}:
            leads += max(0, (q["req"][c] - p["proof"][c]) * rate[c] - p["lead"][c])
        rounds = max(leads / w.pace, distance(p["loc"], q["loc"]) * 0.65)
        value = q["vp"] * VP + w.ops(q["cons"]) - w.tempo * rounds
        value += w.ops([q["fight"]]) if q["fight"] else 0.0
        for vp, kind, arg in q["sides"]:
            if kind == "go":
                on_the_way = distance(p["loc"], arg) + distance(arg, q["loc"]) - distance(p["loc"], q["loc"])
                value += vp * VP * max(0.1, 0.7 - 0.2 * on_the_way)
            else:
                value += vp * VP * 0.35
        return value

    def k_move(self, w: Worth, pd: Prompt, acts: list[Action]) -> Action:
        ways = {(o["to"], o["n"]): o for o in pd["opts"]}
        go = [a for a in acts if a["t"] == "go"]
        trip = self.last_trip if w.end else self.arrive
        value = []
        for a in go:
            o = ways[a["to"], a["n"]]
            value.append(trip(w, a["to"], o["n"] - o["add"], o["gold"]) + self.rng.random() * 0.02)
        return go[value.index(max(value))]

    @staticmethod
    def last_trip(w: Worth, loc: str, n: int, gold: int) -> float:
        assert w.end
        return w.end.arrive(loc, n, gold, w.end.purse) if gold <= w.p["gold"] else FAR

    def k_count(self, w: Worth, pd: Prompt, acts: list[Action]) -> Action:
        n = pd["max"]
        if pd.get("why") == "gold":
            _, _, mode, ops, _ = w.g.cont or (0, 0, "", (), 0)
            gain = w.ops(ops) * (1 if mode == "each" else success_chance(w.p["hero"]))
            n = n if gain > w.gold_worth() else 0
        return {"t": "n", "n": n}

    # ------------------------------------------------------------------------------------------ trade
    @staticmethod
    def bundle(w: Worth, offer: dict[str, int]) -> float:
        return sum(n * (w.gold_worth() if c == "g" else w.lead[c]) for c, n in offer.items())

    def k_trade(self, w: Worth, pd: Prompt, acts: list[Action]) -> Action:
        offer = pd["offer"]
        good = self.bundle(w, offer["give"]) > self.bundle(w, offer["get"]) + self.FAIR
        return {"t": "accept"} if good else {"t": "decline"}

    def offer_trade(self, w: Worth, partners: list[int]) -> Action | None:
        """Leads or gold we can spare for leads we need, when the partner should like it too (`k_trade`): their quest,
        leads and gold are open. One offer per partner and turn, and never the same one again while nothing changed."""
        best: tuple[float, Action | None] = (0.4, None)
        for s in partners:
            if s in w.g.turn["offered"]:
                continue
            o = Worth(w.g, s, self.TEMPO, self.PACE)
            have = {**w.p["lead"], "g": w.p["gold"] - w.need["g"]}
            for give, get in itertools.permutations(("r", "b", "p", "g"), 2):
                if get == "g":
                    continue
                for n, m in ((1, 1), (2, 1), (2, 2), (3, 1), (3, 2), (4, 2), (3, 3)):
                    if n > have[give] or m > min(o.p["lead"][get], w.need[get]):
                        continue
                    if give != "g" and n > o.need[give]:
                        continue
                    a, b = {give: n}, {get: m}
                    if self.bundle(o, a) <= self.bundle(o, b) + self.FAIR:
                        continue
                    gain = self.bundle(w, b) - self.bundle(w, a)
                    if gain > best[0] and self.asked.get(s) != (a, b, dict(o.p["lead"])):
                        best = (gain, {"t": "trade", "s": s, "give": a, "get": b})
        offer = best[1]
        if offer:
            self.asked[offer["s"]] = (offer["give"], offer["get"], dict(w.g.P[offer["s"]]["lead"]))
        return offer

    # ------------------------------------------------------------------------------------------ battle
    def weigh(self, w: Worth) -> Any:
        """(what a result of the current battle is worth, the cards that can still be played in it)."""
        bt = w.g.bt
        assert bt
        tier = C.MONSTER[bt["token"][2]]["tier"] if bt["token"] else ""
        w.no_w = bt["no_w"]
        return w.clause_values(bt["enemy"], bt["cl"], w.monster_bonus(tier) if tier else 0.0), w.battle_uses(bt["used"])

    def rerolled(self, w: Worth, idx: list[int], value: Any, uses: Any, memo: Any) -> float:
        """The expected worth of the battle after rolling these dice again."""
        bt = w.g.bt
        assert bt
        fixed = [bt["adj"].get(k, 0) for k in RES]
        for i, d in enumerate(bt["dice"]):
            if i not in idx:
                for k, v in D.FACE_RES[d["f"]].items():
                    fixed[RES.index(k)] += v
        total, n = 0.0, 0
        for faces in itertools.product(*(w.g.die_faces(i) for i in idx)):
            res = list(fixed)
            for f in faces:
                for k, v in D.FACE_RES[f].items():
                    res[RES.index(k)] += v
            total += w.best_uses(tuple(max(0, r) for r in res), value, uses, memo)[0]
            n += 1
        return total / n

    def k_dice(self, w: Worth, pd: Prompt, acts: list[Action]) -> Action:
        value, uses = self.weigh(w)
        memo: Any = {}
        return max(acts, key=lambda a: self.rerolled(w, a["dice"], value, uses, memo))

    def k_battle(self, w: Worth, pd: Prompt, acts: list[Action]) -> Action:
        """Every legal set of cards and dodges is weighed by what comes out of it; a reroll by its average."""
        bt = w.g.bt
        assert bt
        value, uses = self.weigh(w)
        memo: Any = {}
        res = tuple(w.g.bt_res()[k] for k in RES)
        best, first = w.best_uses(res, value, uses, memo)
        for a in acts:
            mod = None
            if a["t"] == "use":
                mod = w.g.src_card(w.seat, a["src"], a["i"])[1]["abil"][a["a"]]["mod"]
            if a["t"] == "brr":
                sets, price = w.g.reroll_sets(a["d"]), 0.0
            elif mod == "reroll1":
                sets, price = w.g.reroll_sets("one"), 0.0 if w.last else 0.5
            elif mod == "reroll_blank":
                sets, price = w.g.reroll_sets("blank"), 0.0 if w.last else 0.6
            else:
                continue
            v = max((self.rerolled(w, s, value, uses, memo) for s in sets if s), default=FAR) - price
            if v > best + 0.05:
                best, first = v, a
        return first if first in acts else {"t": "bgo"}

    def k_btstart(self, w: Worth, pd: Prompt, acts: list[Action]) -> Action:
        """Potions before the roll: the one that raises the expected outcome most, when it is worth its marker."""
        bt = w.g.bt
        assert bt
        tier = C.MONSTER[bt["token"][2]]["tier"] if bt["token"] else ""
        bonus = w.monster_bonus(tier) if tier else 0.0
        extra = tuple(bt["adj"].get(k, 0) for k in RES)
        before = 0.0 if bt["no_before"] else w.ops(bt["cl"].get("before", []))
        w.no_w = bt["no_w"]
        now = w.battle(bt["enemy"], bt["cl"], bonus, extra)
        best, bv = {"t": "bgo"}, 0.02 if w.last else 0.55
        for a in acts:
            if a["t"] != "use":
                continue
            ab = w.g.src_card(w.seat, a["src"], a["i"])[1]["abil"][a["a"]]
            gain = 0.0
            if ab["give"]:
                give = ab["give"][a["alt"]] if isinstance(ab["give"], list) else ab["give"]
                more = tuple(x + give.get(k, 0) for x, k in zip(extra, RES, strict=True))
                gain = w.battle(bt["enemy"], bt["cl"], bonus, more) - now
            elif ab["mod"] == "no_before" and not bt["no_before"]:
                gain = -before
            elif ab["mod"] == "no_wound" and not bt["no_w"]:
                w.no_w = True
                gain = w.battle(bt["enemy"], bt["cl"], bonus, extra) - now
                w.no_w = False
            elif ab["mod"] in ("reroll_battle", "reroll_hero") and not any(bt["rr"].values()):
                top = w.clause_values(bt["enemy"], bt["cl"], bonus)((99, 99, 99, 0, 0)) + before
                gain = 0.4 * (top - now)
            if gain > bv:
                best, bv = a, gain
        return best

    # ------------------------------------------------------------------------------------------ the turn menu
    def k_turn(self, w: Worth, pd: Prompt, acts: list[Action]) -> Action:
        p, g = w.p, w.g
        by: dict[str, list[Action]] = {}
        for a in acts:
            by.setdefault(a["t"], []).append(a)
        if w.end:
            return self.last_step(w, by, acts)
        for a in by.get("sq", []):  # side quests go before the main quest: it takes the card away
            _vp, kind, arg = w.quest["sides"][a["i"]]  # type: ignore[index]
            cost = 0.0 if kind == "go" else w.ops([("spend", arg if kind == "lead" else {"g": arg})])
            if _vp * VP + cost > 0.5:
                return a
        if "main" in by:
            return by["main"][0]
        help_ = max(by.get("sup", []), key=lambda a: w.support_gain(a["s"]), default=None)
        if help_ and w.support_gain(help_["s"]) > 0:
            return help_
        if "task" in by:
            return by["task"][0]
        for a in by.get("ex", []):
            if w.quest and w.quest["req"].get(a["c"], 0) > p["proof"][a["c"]]:
                return a
        use = max(by.get("use", []), key=lambda a: self.ability(w, a), default=None)
        if use and self.ability(w, use) > 0.4:
            return use
        for a in by.get("bribe", []):
            d = p["dev"][a["i"]]
            if p["gold"] >= self.PURSE and not w.need["g"] and w.marker(d["id"], d["ch"]) > w.gold_worth() + self.BRIBE:
                return a
        if "trade" in by:
            offer = self.offer_trade(w, [a["s"] for a in by["trade"]])
            if offer:
                return offer
        if "stand" in by:
            return by["stand"][0]
        if g.turn["n"] < 2 and "act" in by:
            return {"t": "act", "r": self.plan(w, [a["r"] for a in by["act"]])}
        return by["end"][0] if "end" in by else acts[0]

    def last_step(self, w: Worth, by: dict[str, list[Action]], acts: list[Action]) -> Action:
        """The last turn: only points count (`last.py`)."""
        assert w.end
        use = max(by.get("use", []), key=lambda a: self.ability(w, a), default=None)
        if use and self.ability(w, use) > 0.1:
            return use
        for a in by.get("task", []):
            if w.ops(w.p["held"][a["i"]]["task"][2]) > 0:
                return a
        how, *arg = w.end.best(w.p["loc"], w.end.purse)[1]
        if how == "sq":
            return {"t": "sq", "i": arg[0]}
        if how == "sup":
            return {"t": "sup", "s": arg[0]}
        if how == "main":
            missing = [a for a in by.get("ex", []) if w.quest["req"].get(a["c"], 0) > w.p["proof"][a["c"]]]  # type: ignore[index]
            return by["main"][0] if "main" in by else missing[0]
        if "stand" in by:
            return by["stand"][0]
        if how == "act":
            return {"t": "act", "r": arg[0]}
        if "act" not in by:
            return by["end"][0] if "end" in by else acts[0]
        # nothing left to win: an action that cannot do harm
        order = ("special", "rest", "develop", "investigate", "travel")
        rows = [a["r"] for a in by["act"]]
        return {"t": "act", "r": min(rows, key=lambda r: (w.p["rows"][r]["ff"], order.index(r)))}

    def arrive(self, w: Worth, loc: str, n: int, gold: int) -> float:
        """Walking to a place: what the place gives and allows, and how the hero stands there. `n` counts the action's
        own routes, not those a spell adds: two draw a foul fate card."""
        p = w.p
        _, slots, heal = D.LOCS[loc]
        value = -gold * w.gold_worth() - (self.LONG_ROAD if n >= 2 else 0.0)
        leads = dict(p["lead"])
        missing = dict(w.need)
        for s in slots:  # a lead the quest needs shortens the way, any other counts for itself
            c = max(s, key=lambda c: (w.lead[c], missing[c]))
            leads[c] += 1
            if missing[c] > 0:
                missing[c] -= 1
            else:
                value += min(w.lead[c], 1.3)
        if heal:
            value += w.healed(w.wounds(), 1, "heart")[0]
        left = sum(missing.values())
        if w.quest:
            for (vp, kind, arg), done in zip(w.quest["sides"], p["quest"]["sq"], strict=True):
                if kind == "go" and not done:
                    value += vp * VP / (1 + 1.6 * distance(loc, arg))
            if loc == w.quest["loc"] and left <= 0:
                value += 3.0
        for h in p["held"]:
            if h["kind"] == "task" and h["task"][0] == "go":
                value += w.ops(h["task"][2]) / (1 + 1.6 * distance(loc, h["task"][1]))
        for s in w.g.order_from(w.seat)[1:]:
            q = w.g.P[s]["quest"]
            if q and not q["sup"] and w.g.P[s]["loc"] == loc:
                cost = C.QUEST[q["id"]]["sup"]
                have = leads if "g" not in cost else {"g": p["gold"] - gold}
                if all(have[c] >= k for c, k in cost.items()):
                    value += max(0.0, w.support_gain(s))
        songs = sum(d["id"] in ("XPDC_11", "XPDC_12") for d in p["dev"])  # he scores from what happens around him
        if songs:
            reg = D.region_of(loc)
            value += songs * self.BESIDE * sum(w.g.region(s) == reg for s in w.g.order_from(w.seat)[1:])
        if len(self.trail) > 1 and loc == self.trail[-2] and not (w.quest and loc == w.quest["loc"]):
            value -= self.BACK
        return value + w.way(loc, left) + w.region(D.region_of(loc))

    def trips(self, w: Worth, far: int) -> dict[tuple[str, int], float]:
        """Every place within reach -> how good it is to end the turn there."""
        reach = D.paths(w.p["loc"], far).items()
        return {k: self.arrive(w, *k, gold) for k, gold in reach if gold <= w.p["gold"]}

    def plan(self, w: Worth, rows: list[str]) -> str:
        """The best pair of actions (one, when one is left) with the place the turn ends at; which one comes first."""
        p, g = w.p, w.g
        stay = w.way(p["loc"], sum(w.need.values())) + w.region(g.region(w.seat))
        worth = {}
        for r in rows:
            if r == "travel":
                v = max(self.trips(w, 2).values(), default=FAR) - stay
                v += sum(1.2 for h in p["held"] if h["hk"] in ("urgent_pursuit", "hide_seek"))
                v -= 2.0 * len(w.g.held_of(w.seat, "dangerous_travel"))
            elif r == "investigate":
                v = self.INVESTIGATE * max(w.inv_deck(c) for c in D.COLS)
            elif r == "rest":
                restless = w.g.held_of(w.seat, "restless")
                v = 0.4 if restless else w.healed(w.wounds(), 2, "rest")[0]
            elif r == "develop":
                v = self.DEVELOP - self.FADE * len(p["dev"])
            else:
                v = self.SPECIAL * self.special(w)
            for h in p["held"]:
                if h["kind"] == "task" and h["task"][0] == "act" and h["task"][1][0] == r:
                    v += w.ops(h["task"][2])
            worth[r] = v - (self.TOKEN if p["rows"][r]["ff"] else 0.0) + self.rng.random() * 0.05
        order = sorted(rows, key=lambda r: -worth[r])[: 2 - g.turn["n"]]
        # the road last: what the other action brings may change where to go; but first when it finishes the quest now
        if len(order) == 2 and "travel" in order and not (w.quest and sum(w.need.values()) == 0):
            order.remove("travel")
        return order[0]

    def special(self, w: Worth) -> float:
        p = w.p
        hero = p["hero"]
        if hero == "geralt":
            return 0.75 * sum(C.DEV[d["id"]]["trait"] == "Potion" and d["ch"] < 3 for d in p["dev"]) - 0.2
        if hero == "triss":
            spells = [d for d in p["dev"] if C.DEV[d["id"]]["trait"] == "Spell"]
            both = any(d["id"] == "XPTC_11" for d in p["dev"])  # the Tome: two markers at once
            gain = [w.marker(d["id"], d["ch"]) + (w.marker(d["id"], d["ch"] + 1) if both else 0.0) for d in spells]
            return self.PREPARE * max(gain, default=-1.0)
        if hero == "dandelion":
            if w.need["g"]:  # a quest paid in gold: singing is the shortest way to it
                return 2 * GOLD_NEEDED
            friend = max((w.marker(d["id"], d["ch"]) for d in p["dev"] if C.DEV[d["id"]]["friend"]), default=0.0)
            sung = 2 * max(w.gold_worth(), 0.8 * friend)
            return max(sung, w.lead["b"] if any(d["id"] == "XPDC_8" for d in p["dev"]) else 0.0)
        return sum(sorted((w.ops(c["ops"]) for c in C.COMPANION.values()), reverse=True)[:2])
