"""The rules engine of The Witcher Adventure Game (pure Python, seeded, no I/O).

A `Game` is plain data (dicts and lists) plus a stack of effect frames. Everything a card does is a list of ops
(`fx.py`) that the interpreter in `effects.py` runs; whenever a player must decide something the interpreter stops
with `Game.pending` (a prompt owned by one seat) and goes on after `step(seat, action)`. `legal_actions(seat)` is the
one source of truth for what a seat may do; an illegal action raises `IllegalMove` and changes nothing.

Layout: this file holds the setup, the turn, the operations and the scoring; `effects.py` the ops and the card
specials, `fight.py` the battle, `abil.py` development and good fortune card abilities."""

from __future__ import annotations

import copy
import random
from typing import Any

from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.abil import Abil
from witcher.game.effects import Effects, src_of
from witcher.game.fight import Fight
from witcher.game.text import amounts

GOAL = {False: 3, True: 5}  # completed main quests that end the game (Epic Adventuring: 5)
# events that end taking back: something was rolled, turned over or drawn, and what was seen stays seen
SEEN = {"broll", "brerolled", "bresult", "roll", "invdraw", "invcard", "ffcard", "gfdraw", "questdraw", "peek", "dev"}
SEEN |= {"war", "mon_in", "mon_flip"}
CAUSED = {"vp", "gold", "lead", "proof", "wound", "fate", "delay", "gfdraw", "dev"}  # events that say which card did it


class IllegalMove(Exception):
    """A refused action: the details are for the log; `plain`, where there is something to tell, is for the player."""

    def __init__(self, details: str, plain: str = "") -> None:
        super().__init__(details)
        self.plain = plain


Action = dict[str, Any]


def _new_player(hero: str, seat: int) -> dict[str, Any]:
    h = D.HEROES[hero]
    return {
        "hero": hero,
        "seat": seat,
        "vp": 0,
        "gold": h["gold"],
        "lead": {c: 0 for c in D.COLS},
        "proof": {c: 0 for c in D.COLS},
        "loc": h["start"],
        "delayed": False,
        "rows": {r: {"ff": 0, "tok": 0, "wd": 0} for r in D.ROWS},
        "armor": [0, 0] if hero == "yarpen" else [],
        "dev": [],
        "deck": [],
        "gf": [],
        "held": [],
        "quest": None,
        "done": [],
        "comp": [],
        "ended": None,
    }


class Game(Effects, Fight, Abil):
    def __init__(self, heroes: list[str], seed: int = 0, epic: bool = False) -> None:
        assert 2 <= len(heroes) <= 4 and len(set(heroes)) == len(heroes)
        self.seed = seed
        self.rng = random.Random(seed)
        self.epic = epic
        self.n = len(heroes)
        self.P: list[dict[str, Any]] = [_new_player(h, i) for i, h in enumerate(heroes)]
        self.stack: list[list[Any]] = []
        self.pending: dict[str, Any] | None = None
        self.cont: tuple[Any, ...] | None = None
        self.events: list[dict[str, Any]] = []
        self.cause: str | None = None  # the card whose effect runs now: what heroes get names it (`by`)
        self.source: str | None = None  # the same for questions (`ask`), a good fortune card included
        self.lines: list[tuple[str, int | None]] = []
        self.tally: list[tuple[int, bool, dict[str, int]]] = []  # leads, proof and gold not yet told in the log
        self.phase = "setup"
        self.over = False
        self.winner: int | None = None
        self.final_by: int | None = None
        self.final_left: list[int] = []
        self.round = 1
        self.turn = self._new_turn(0)
        self.bt: dict[str, Any] | None = None
        self._pd: dict[str, Any] = {}
        self.undo: list[Game] = []  # the table as it was before each card used in this battle (`_take_back`)
        self.setup_i = 0
        self._setup()

    # ------------------------------------------------------------------------------------------ setup
    def _shuffled(self, ids: list[str]) -> list[str]:
        ids = list(ids)
        self.rng.shuffle(ids)
        return ids

    def _setup(self) -> None:
        sh = self._shuffled
        self.qdeck = {k: sh(v) for k, v in C.DECK_IDS["quest"].items()}  # c, m, d (top = end)
        self.qdisc: dict[str, list[str]] = {k: [] for k in self.qdeck}
        self.idecks = {c: sh(v) for c, v in C.DECK_IDS["inv"].items()}
        self.idisc: dict[str, list[str]] = {c: [] for c in D.COLS}
        self.ffdeck, self.ffdisc = sh(list(C.FATE)), []
        self.gfdeck, self.gfdisc = sh(list(C.GOOD)), []
        self.mstack: dict[str, list[str]] = {
            t: sh([m for m in C.MONSTER if C.MONSTER[m]["tier"] == t]) for t in D.TIERS
        }
        self.Z: dict[str, dict[str, Any]] = {r: {"ff": 0, "mon": []} for r in D.REGIONS}
        for reg, what in D.START_OBSTACLES.items():
            if what == "ff":
                self.Z[reg]["ff"] = 1
            else:
                self.Z[reg]["mon"].append({"id": self.mstack[what].pop(), "up": 0})
        self.war = 0
        for p in self.P:
            p["deck"] = sh(C.HERO_DEV[p["hero"]])
            if p["hero"] == "yarpen":
                p["comp"] = list(C.COMPANION)
        self.say(f"The game begins with {', '.join(D.HEROES[p['hero']]['name'] for p in self.P)}.")

    def clone(self) -> Game:
        return copy.deepcopy(self)

    def can_undo(self) -> bool:
        """A card used in a battle can be taken back as long as nothing was rolled or shown since."""
        return bool(self.undo) and self.undo[-1].rng.getstate() == self.rng.getstate()

    def _remember(self) -> None:
        kept, self.undo = self.undo, []  # a snapshot holds no snapshots of its own
        kept.append(self.clone())
        self.undo = kept

    def _take_back(self, seat: int) -> list[dict[str, Any]]:
        rest = self.undo
        self.__dict__.update(rest.pop().__dict__)
        self.undo = rest
        self.events, self.lines = [], []
        self.ev("bundo", s=seat)
        self.say(f"{self.name(seat)} takes the last card back", seat)
        return self.events

    def _forget_undo(self, seat: int) -> None:
        """Dice and cards that were seen stay seen: nothing before them can be taken back."""
        mine = self.bt and self.bt["who"] == seat and self.pending and self.pending["who"] == seat
        if not mine or not self.can_undo() or any(e["e"] in SEEN for e in self.events):
            self.undo = []

    # ------------------------------------------------------------------------------------------ small helpers
    def say(self, text: str, seat: int | None = None) -> None:
        self.tell_tally()
        self.lines.append((text, seat))

    def note(self, seat: int, key: str, n: int) -> None:
        """Remember what a hero got or spent: one log line for all that came together."""
        up = n > 0
        if not self.tally or self.tally[-1][:2] != (seat, up):
            self.tally.append((seat, up, {}))
        got = self.tally[-1][2]
        got[key] = got.get(key, 0) + abs(n)

    def tell_tally(self) -> None:
        for seat, up, got in self.tally:
            self.lines.append((f"{self.name(seat)} {'receives' if up else 'spends'} {amounts(got)}", seat))
        self.tally = []

    def ev(self, kind: str, **kw: Any) -> None:
        if kind in CAUSED and self.cause:
            kw["by"] = self.cause
        self.events.append({"e": kind, **kw})

    def name(self, seat: int) -> str:
        return D.HEROES[self.P[seat]["hero"]]["name"]

    def region(self, seat: int) -> str:
        return D.region_of(self.P[seat]["loc"])

    @property
    def active(self) -> int:
        return self.turn["seat"]

    def order_from(self, seat: int) -> list[int]:
        return [(seat + i) % self.n for i in range(self.n)]

    @property
    def goal(self) -> int:
        return GOAL[self.epic]

    def add_vp(self, seat: int, n: int) -> None:
        p = self.P[seat]
        before = p["vp"]
        p["vp"] = max(0, p["vp"] + n)
        if p["vp"] != before:
            self.ev("vp", s=seat, n=p["vp"] - before)
            self.say(f"{self.name(seat)} {'receives' if n > 0 else 'loses'} {abs(p['vp'] - before)} VP", seat)

    def add_gold(self, seat: int, n: int, tell: bool = True) -> None:
        p = self.P[seat]
        n = max(n, -p["gold"])
        if n:
            p["gold"] += n
            self.ev("gold", s=seat, n=n)
            if tell:
                self.note(seat, "g", n)

    def add_lead(self, seat: int, col: str, n: int = 1, tell: bool = True) -> None:
        p = self.P[seat]
        n = max(n, -p["lead"][col])
        if n:
            p["lead"][col] += n
            self.ev("lead", s=seat, c=col, n=n)
            if tell:
                self.note(seat, col, n)

    def add_proof(self, seat: int, col: str, n: int = 1, tell: bool = True) -> None:
        p = self.P[seat]
        n = max(n, -p["proof"][col])
        if n:
            p["proof"][col] += n
            self.ev("proof", s=seat, c=col, n=n)
            if tell:
                self.note(seat, col + "p", n)

    # ------------------------------------------------------------------------------------------ the interpreter
    def push(self, ops: Any, ctx: dict[str, Any]) -> None:
        if ops:
            self.stack.append([tuple(ops), 0, ctx])

    def ctx(self, seat: int, **kw: Any) -> dict[str, Any]:
        return {"who": seat, **kw}

    def ask(self, kind: str, who: int, cont: tuple[Any, ...], **data: Any) -> None:
        """Open a question. `src` names the card it comes from: the one whose effect runs, unless told otherwise."""
        assert self.pending is None
        data["src"] = data.get("src") or self.source
        self.pending = {"kind": kind, "who": who, **data}
        self.cont = cont

    def run(self) -> None:
        """Go on until a player has to decide or the game is over."""
        guard = 0
        while self.pending is None and not self.over:
            guard += 1
            assert guard < 100000, "the effect interpreter does not stop"
            if self.stack:
                fr = self.stack[-1]
                if fr[1] >= len(fr[0]):
                    self.stack.pop()
                    continue
                op = fr[0][fr[1]]
                fr[1] += 1
                self.cause, self.source = self.cause_of(fr[2]), src_of(fr[2])
                getattr(self, "op_" + op[0])(fr[2], *op[1:])
            else:
                self.cause = self.source = None
                self.flow()
        self.cause = self.source = None
        self.tell_tally()

    @staticmethod
    def cause_of(ctx: dict[str, Any]) -> str | None:
        """The open card whose effect runs. A good fortune card is left out, as in `pending_public`."""
        cid = src_of(ctx)
        return cid if cid not in C.GOOD else None

    # ------------------------------------------------------------------------------------------ the flow of the game
    def flow(self) -> None:
        if self.phase == "setup":
            return self._setup_step()
        st = self.turn["stage"]
        if st == "ops":
            return self._menu()
        if st == "enc":
            self.turn["stage"] = "fin"
            return self.push([("encounter",)], self.ctx(self.active))
        if st == "fin":
            return self._end_turn()
        raise AssertionError(st)

    def _setup_step(self) -> None:
        if self.setup_i >= self.n:
            self.phase = "play"
            self.say(f"{self.name(0)} takes the first turn.")
            return self._begin_turn(0)
        seat = self.setup_i
        self.quest_draw(seat, self.ctx(seat), first=True)
        self.setup_i += 1

    @staticmethod
    def _new_turn(seat: int) -> dict[str, Any]:
        """What only counts this turn. once: abilities used; offered: heroes asked to trade."""
        return {"seat": seat, "n": 0, "acts": [], "stage": "ops", "once": [], "flags": {}, "offered": []}

    def _begin_turn(self, seat: int) -> None:
        self.turn = self._new_turn(seat)
        self.ev("turn", s=seat, round=self.round)
        self.say(f"— {self.name(seat)}'s turn —", seat)

    def _end_turn(self) -> None:
        seat = self.active
        p = self.P[seat]
        for r in p["rows"].values():
            r["tok"] = 0
        p["ended"] = self.round * 10 + seat
        self.ev("turn_end", s=seat)
        if self.final_by is None and any(len(q["done"]) >= self.goal for q in self.P):
            self._trigger_end(next(i for i, q in enumerate(self.P) if len(q["done"]) >= self.goal))
        if self.final_by is not None:
            if not self.final_left:
                return self._finish()
            nxt = self.final_left.pop(0)
        else:
            nxt = (seat + 1) % self.n
        if nxt == 0:
            self.round += 1
        self._begin_turn(nxt)

    def _trigger_end(self, seat: int) -> None:
        if self.final_by is None:
            self.final_by = seat
            self.final_left = [s for s in self.order_from(seat)[1:]]
            self.say(f"{self.name(seat)} completed quest number {self.goal}: everyone else takes one more turn.", seat)
            self.ev("final", s=seat)

    def _finish(self) -> None:
        self.over = True
        order = self.ranking()
        self.winner = order[0]
        self.say(f"The game is over. {self.name(self.winner)} wins with {self.P[self.winner]['vp']} VP!", self.winner)
        self.ev("over", winner=self.winner)

    def ranking(self) -> list[int]:
        def key(i: int) -> tuple[int, int, int, int]:
            p = self.P[i]
            rates = D.HEROES[p["hero"]]["rates"]
            res = sum(p["lead"].values()) + sum(p["proof"][c] * rates[c] for c in D.COLS) + p["gold"]
            return (-p["vp"], -len(p["done"]), -res, p["ended"] or 0)

        return sorted(range(self.n), key=key)

    # ------------------------------------------------------------------------------------------ the turn menu
    def _menu(self) -> None:
        seat = self.active
        self.pending = {"kind": "turn", "who": seat}
        self.cont = ("menu",)  # answered by `_menu_do`

    def can_pay(self, seat: int, cost: dict[str, int]) -> bool:
        p = self.P[seat]
        need_any = cost.get("any", 0)
        spare = 0
        for c in D.COLS:
            n = cost.get(c, 0)
            if p["lead"][c] < n:
                return False
            spare += p["lead"][c] - n
        return spare >= need_any and p["gold"] >= cost.get("g", 0)

    def pay_exact(self, seat: int, cost: dict[str, int]) -> None:
        for c in D.COLS:
            if cost.get(c):
                self.add_lead(seat, c, -cost[c])
        if cost.get("g"):
            self.add_gold(seat, -cost["g"])

    def quest_card(self, seat: int) -> dict[str, Any] | None:
        q = self.P[seat]["quest"]
        return C.QUEST[q["id"]] if q else None

    def side_ready(self, seat: int, i: int) -> bool:
        p = self.P[seat]
        q = p["quest"]
        if not q or q["sq"][i]:
            return False
        _, kind, arg = C.QUEST[q["id"]]["sides"][i]
        if kind == "go":
            return p["loc"] == arg
        if kind == "lead":
            return self.can_pay(seat, arg)
        if kind == "gold":
            return p["gold"] >= arg
        return False  # defeat: completes by itself when a monster is defeated

    def main_ready(self, seat: int) -> bool:
        p = self.P[seat]
        q = self.quest_card(seat)
        if not q or p["loc"] != q["loc"]:
            return False
        for c, n in q["req"].items():
            if c == "g":
                if p["gold"] < n:
                    return False
            elif p["proof"][c] < n:
                return False
        return True

    def support_targets(self, seat: int, region: bool = False) -> list[int]:
        """The heroes whose support quest `seat` can complete now: those at the same place, or (`region`: Bernie
        Hofmeier) those elsewhere in the region."""
        here = self.P[seat]["loc"]
        out = []
        for q in self.order_from(seat)[1:]:
            o = self.P[q]
            if not o["quest"] or o["quest"]["sup"] or not self.can_pay(seat, C.QUEST[o["quest"]["id"]]["sup"]):
                continue
            if (o["loc"] != here and self.region(q) == self.region(seat)) if region else o["loc"] == here:
                out.append(q)
        return out

    def has_goods(self, seat: int) -> bool:
        """Anything to trade with: leads or gold."""
        p = self.P[seat]
        return p["gold"] > 0 or any(p["lead"].values())

    def free_rows(self, seat: int) -> list[str]:
        p = self.P[seat]
        t = self.turn
        out = []
        for r in D.ROWS:
            cell = p["rows"][r]
            if cell["tok"] or cell["wd"] or r in t["acts"]:
                continue
            out.append(r)
        return out

    def menu_actions(self, seat: int) -> list[Action]:
        p = self.P[seat]
        t = self.turn
        out: list[Action] = []
        for c in D.COLS:
            if p["lead"][c] >= D.HEROES[p["hero"]]["rates"][c]:
                out.append({"t": "ex", "c": c})
        for i in (0, 1):
            if self.side_ready(seat, i):
                out.append({"t": "sq", "i": i})
        for q in self.support_targets(seat):
            out.append({"t": "sup", "s": q})
        if self.main_ready(seat):
            out.append({"t": "main"})
        for q in self.order_from(seat)[1:]:
            # leads or gold on one side are enough: they may be given for a promise (Rules Reference, "Trading")
            if self.P[q]["loc"] == p["loc"] and (self.has_goods(seat) or self.has_goods(q)):
                out.append({"t": "trade", "s": q})
        if p["hero"] == "dandelion" and p["gold"] >= 1:
            for k, d in enumerate(p["dev"]):
                if C.DEV[d["id"]]["friend"] and d["ch"] < 3:
                    out.append({"t": "bribe", "i": k})
        for k, h in enumerate(p["held"]):
            if self.task_ready(seat, h):
                out.append({"t": "task", "i": k})
        out += self.ability_actions(seat, "turn")
        if t["n"] < 2:
            if p["delayed"]:
                out.append({"t": "stand"})
            else:
                for r in self.free_rows(seat):
                    out.append({"t": "act", "r": r})
        if t["n"] >= 2 or (not p["delayed"] and not self.free_rows(seat)):
            out.append({"t": "end"})
        return out

    # ------------------------------------------------------------------------------------------ player input
    def legal_actions(self, seat: int) -> list[Action]:
        pd = self.pending
        if pd is None or self.over or pd["who"] != seat:
            return []
        return self._legal(seat, pd) + ([{"t": "bundo"}] if self.can_undo() else [])

    def _legal(self, seat: int, pd: dict[str, Any]) -> list[Action]:
        k = pd["kind"]
        if k == "turn":
            return self.menu_actions(seat)
        if k == "choose":
            return [{"t": "pick", "i": i} for i, o in enumerate(pd["opts"]) if o["ok"]]
        if k == "colour":
            return [{"t": "col", "c": c} for c in pd["cols"]]
        if k == "row":
            return [{"t": "row", "r": r} for r in pd["rows"]]
        if k == "region":
            return [{"t": "reg", "r": r} for r in pd["regions"]]
        if k == "cards":
            return [{"t": "card", "i": i} for i in range(len(pd["cards"]))] + (
                [{"t": "skip"}] if pd.get("skip") else []
            )
        if k == "move":
            return [{"t": "go", "to": o["to"], "n": o["n"]} for o in pd["opts"]]
        if k == "count":
            return [{"t": "n", "n": i} for i in range(pd.get("min", 0), pd["max"] + 1)]
        if k == "trade":
            return [{"t": "accept"}, {"t": "decline"}]
        if k == "dice":
            return [{"t": "rr", "dice": list(c)} for c in pd["subsets"]]
        if k in ("btstart", "battle"):
            return self.battle_actions(seat, pd)
        raise AssertionError(k)

    def step(self, seat: int, action: Action) -> list[dict[str, Any]]:
        """Apply one action of `seat`. Returns the events it caused (for animation); raises IllegalMove."""
        pd = self.pending
        if pd is None or self.over:
            raise IllegalMove("nothing to do now")
        if pd["who"] != seat:
            raise IllegalMove("not your decision", "It is not your turn to decide")
        if pd["kind"] == "turn" and action.get("t") == "trade":
            self._check_trade(seat, action)
        else:
            legal = next((a for a in self.legal_actions(seat) if a == action), None)
            if legal is None:
                raise IllegalMove(f"illegal action {action}")
            action = legal  # the engine's own copy: no look-alikes such as 1.0 or true for 1
        if action["t"] == "bundo":
            return self._take_back(seat)
        if pd["kind"] in ("btstart", "battle") and action["t"] in ("use", "brr", "bconv"):
            self._remember()
        elif pd["kind"] == "btstart":
            self.undo = []  # "Roll the dice" ends what comes before the roll
        self.events = []
        self.lines = []
        self.apply(seat, action)
        self.run()
        self._forget_undo(seat)
        return self.events

    def apply(self, seat: int, a: Action) -> None:
        pd, cont = self.pending, self.cont
        assert pd is not None and cont is not None
        self._pd = pd
        self.source = pd.get("src")  # what follows from the answer comes from the card that asked
        self.pending = None
        self.cont = None
        if pd["kind"] == "turn":
            return self._menu_do(seat, a)
        getattr(self, "c_" + cont[0])(a, *cont[1:])

    def start(self) -> list[dict[str, Any]]:
        self.events = []
        self.lines = []
        self.run()
        return self.events

    # ------------------------------------------------------------------------------------------ operations
    def _menu_do(self, seat: int, a: Action) -> None:
        p = self.P[seat]
        t = a["t"]
        if t == "act":
            return self.do_action(seat, a["r"])
        if t == "stand":
            p["delayed"] = False
            self.turn["n"] += 1
            self.ev("stand", s=seat)
            self.say(f"{self.name(seat)} is delayed: getting back up takes this action.", seat)
            return
        if t == "end":
            self.turn["stage"] = "enc"
            return
        if t == "ex":
            c = a["c"]
            rate = D.HEROES[p["hero"]]["rates"][c]
            self.add_lead(seat, c, -rate, tell=False)
            self.add_proof(seat, c, 1, tell=False)
            self.say(f"{self.name(seat)} turns {rate} {D.COL_NAMES[c]} leads into a proof", seat)
            return
        if t == "sq":
            return self.complete_side(seat, a["i"])
        if t == "sup":
            return self.complete_support(seat, a["s"])
        if t == "main":
            return self.complete_main(seat)
        if t == "trade":
            return self.start_trade(seat, a)
        if t == "bribe":
            self.add_gold(seat, -1, tell=False)
            p["dev"][a["i"]]["ch"] += 1
            self.ev("charge", s=seat, card=p["dev"][a["i"]]["id"], n=1)
            self.say(f"{self.name(seat)} bribes {C.DEV[p['dev'][a['i']]['id']]['title']}", seat)
            return
        if t == "task":
            return self.do_task(seat, a["i"])
        if t == "use":
            return self.use_ability(seat, a)
        raise AssertionError(t)

    def complete_side(self, seat: int, i: int) -> None:
        p = self.P[seat]
        q = p["quest"]
        vp_, kind, arg = C.QUEST[q["id"]]["sides"][i]
        if kind == "lead":
            self.pay_exact(seat, arg)
        elif kind == "gold":
            self.add_gold(seat, -arg)
        q["sq"][i] = 1
        self.ev("side", s=seat, i=i)
        self.say(f'{self.name(seat)} completes a side quest of "{C.QUEST[q["id"]]["title"]}"', seat)
        self.add_vp(seat, vp_)
        self.quest_event(seat, "side")

    def complete_support(self, seat: int, owner: int) -> None:
        o = self.P[owner]
        card = C.QUEST[o["quest"]["id"]]
        self.pay_exact(seat, card["sup"])
        o["quest"]["sup"] = 1
        self.say(f'{self.name(seat)} helps {self.name(owner)} with "{card["title"]}"', seat)
        self.ev("support", s=seat, o=owner)
        self.add_vp(seat, 6)
        self.add_vp(owner, 3)
        self.quest_event(seat, "support")

    def quest_event(self, seat: int, kind: str) -> None:
        """A hero completed a side, support or main quest: standing effects react."""
        p = self.P[seat]
        for h in list(p["held"]):
            if h["kind"] == "hold" and h["hk"] == "sore_joints":
                self.discard_held(seat, h)
        for d in p["dev"]:
            if d["id"] == "XPDC_15":
                self.add_gold(seat, 1)
        for o in self.order_from(seat)[1:]:
            if self.region(o) == self.region(seat) and any(d["id"] == "XPDC_12" for d in self.P[o]["dev"]):
                self.add_vp(o, 1)

    def complete_main(self, seat: int) -> None:
        q = self.quest_card(seat)
        assert q is not None
        for c, n in q["req"].items():
            if c == "g":
                self.add_gold(seat, -n)
            else:
                self.add_proof(seat, c, -n)
        self.say(f'{self.name(seat)} completes the main quest "{q["title"]}"', seat)
        self.ev("main", s=seat)
        ctx = self.ctx(seat, qid=q["id"])
        ops = ([q["fight"]] if q["fight"] else []) + [("main_vp",), ("main_cons",), ("fire", "complete"), ("main_end",)]
        self.push(ops, ctx)

    # ------------------------------------------------------------------------------------------ trade
    def _check_trade(self, seat: int, a: Action) -> None:
        o = a.get("s")
        if type(o) is not int or not 0 <= o < self.n or o == seat or self.P[o]["loc"] != self.P[seat]["loc"]:
            raise IllegalMove("nobody to trade with", "You can only trade with a hero at your place")
        for side in ("give", "get"):
            offer = a.get(side)
            if not isinstance(offer, dict) or any(
                k not in ("r", "b", "p", "g") or type(v) is not int or v < 0 for k, v in offer.items()
            ):
                raise IllegalMove("bad offer")
        if not (sum(a["give"].values()) + sum(a["get"].values())):
            raise IllegalMove("empty offer", "Put something into the offer first")
        self._affordable(seat, a["give"])
        self._affordable(o, a["get"])

    def _affordable(self, seat: int, offer: dict[str, int]) -> None:
        p = self.P[seat]
        for k, v in offer.items():
            have = p["gold"] if k == "g" else p["lead"][k]
            if v > have:
                raise IllegalMove("not enough to trade", "There are not enough leads or gold for that trade")

    def start_trade(self, seat: int, a: Action) -> None:
        o = a["s"]
        offer = {
            "s": seat,
            "give": {k: v for k, v in a["give"].items() if v},
            "get": {k: v for k, v in a["get"].items() if v},
        }
        what = f"{amounts(offer['give'])} for {amounts(offer['get'])}"
        self.say(f"{self.name(seat)} offers {self.name(o)} a trade: {what}", seat)
        self.ev("offer", s=seat, o=o)
        self.turn["offered"].append(o)
        self.ask("trade", o, ("trade", seat, o, offer), offer=offer)

    def c_trade(self, a: Action, seat: int, o: int, offer: dict[str, Any]) -> None:
        if a["t"] == "decline":
            self.say(f"{self.name(o)} declines the trade", o)
            self.ev("declined", s=o, o=seat)
            return
        self._affordable(seat, offer["give"])
        self._affordable(o, offer["get"])
        for src, dst, what in ((seat, o, offer["give"]), (o, seat, offer["get"])):
            for k, v in what.items():
                if k == "g":
                    self.add_gold(src, -v, tell=False)
                    self.add_gold(dst, v, tell=False)
                else:
                    self.add_lead(src, k, -v, tell=False)
                    self.add_lead(dst, k, v, tell=False)
        gave, got = amounts(offer["give"]), amounts(offer["get"])
        self.say(f"{self.name(seat)} gives {self.name(o)} {gave} and gets {got}", seat)
        self.ev("traded", s=seat, o=o)

    # ------------------------------------------------------------------------------------------ views
    def check(self) -> None:
        """Invariants that hold after every step."""
        seen: dict[str, int] = {}

        def see(cid: str) -> None:
            seen[cid] = seen.get(cid, 0) + 1

        for deck in (
            *self.qdeck.values(),
            *self.qdisc.values(),
            *self.idecks.values(),
            *self.idisc.values(),
            self.ffdeck,
            self.ffdisc,
            self.gfdeck,
            self.gfdisc,
            *self.mstack.values(),
        ):
            for cid in deck:
                see(cid)
        for z in self.Z.values():
            for m in z["mon"]:
                see(m["id"])
        for p in self.P:
            for cid in p["deck"]:
                see(cid)
            for d in p["dev"]:
                see(d["id"])
                assert d["ch"] >= 0
            for g in p["gf"]:
                see(g["id"])
            for h in p["held"]:
                see(h["id"])
            if p["quest"]:
                see(p["quest"]["id"])
            for cid in p["done"]:
                see(cid)
            assert p["gold"] >= 0 and p["vp"] >= 0
            assert all(v >= 0 for v in p["lead"].values()) and all(v >= 0 for v in p["proof"].values())
        for pd in [self.pending] if self.pending else []:
            for cid in pd.get("hold", ()):
                see(cid)
        for fr in self.stack:
            for cid in fr[2].get("hold", ()):
                see(cid)
        dupes = [c for c, k in seen.items() if k > 1]
        assert not dupes, f"cards in two places: {dupes}"

    def pile_sizes(self) -> dict[str, Any]:
        return {
            "ff": len(self.ffdeck),
            "ffd": len(self.ffdisc),
            "gf": len(self.gfdeck),
            "gfd": len(self.gfdisc),
            "inv": {c: len(v) for c, v in self.idecks.items()},
            "invd": {c: len(v) for c, v in self.idisc.items()},
            "mon": {t: len(v) for t, v in self.mstack.items()},
        }

    def snapshot(self, viewer: int | None) -> dict[str, Any]:
        """The state as `viewer` (a seat, or None for a spectator) may see it. Hidden things never leave here, and
        what the game changes in place is copied: a snapshot may be kept."""
        players = []
        for i, p in enumerate(self.P):
            me = i == viewer
            players.append(
                {
                    "hero": p["hero"],
                    "vp": p["vp"],
                    "gold": p["gold"],
                    "lead": dict(p["lead"]),
                    "proof": dict(p["proof"]),
                    "loc": p["loc"],
                    "delayed": p["delayed"],
                    "rows": {k: dict(row) for k, row in p["rows"].items()},
                    "armor": list(p["armor"]),
                    "dev": [dict(d) for d in p["dev"]],
                    "decks": len(p["deck"]),
                    "gf": [dict(g) for g in p["gf"]] if me else len(p["gf"]),
                    "gfn": len(p["gf"]),
                    "gfup": [dict(g) for g in p["gf"] if g["ch"] is not None],  # in play with markers: open to all
                    "held": [self.held_public(h) for h in p["held"]],
                    "quest": {**p["quest"], "sq": list(p["quest"]["sq"])} if p["quest"] else None,
                    "done": list(p["done"]),
                    "comp": list(p["comp"]),
                }
            )
        zones = {
            r: {
                "ff": z["ff"],
                "mon": [
                    {"t": C.MONSTER[m["id"]]["tier"], "up": m["up"], "id": m["id"] if m["up"] else None}
                    for m in z["mon"]
                ],
            }
            for r, z in self.Z.items()
        }
        snap: dict[str, Any] = {
            "phase": self.phase,
            "over": self.over,
            "winner": self.winner,
            "epic": self.epic,
            "goal": self.goal,
            "round": self.round,
            "turn": {
                "seat": self.turn["seat"],
                "n": self.turn["n"],
                "acts": list(self.turn["acts"]),
                "stage": self.turn["stage"],
            },
            "players": players,
            "zones": zones,
            "war": self.war,
            "piles": self.pile_sizes(),
            "ffd": list(self.ffdisc),  # face up, open to all; the last one lies on top
            "gfd": list(self.gfdisc),
            "invd": {c: list(v) for c, v in self.idisc.items()},
            "final": self.final_by,
            "pending": self.pending_public(viewer),
            "bt": self.battle_public(),
            "rank": self.ranking() if self.over else None,
        }
        return snap

    def held_public(self, h: dict[str, Any]) -> dict[str, Any]:
        return {"id": h["id"], "kind": h["kind"], "ch": h.get("ch", 0), "hk": h.get("hk")}

    def pending_public(self, viewer: int | None) -> dict[str, Any] | None:
        """The open prompt. Its owner gets all of it; everybody else only what they may know: who decides what kind of
        thing because of which open card, how many cards are being looked at, and a trade offer (trades are public)."""
        pd = self.pending
        if pd is None:
            return None
        if viewer == pd["who"]:
            return {k: v for k, v in pd.items() if k not in ("hold", "secret")}
        out: dict[str, Any] = {"kind": pd["kind"], "who": pd["who"]}
        if pd.get("src") and pd["src"] not in C.GOOD:
            out["src"] = pd["src"]
        if "cards" in pd:
            out["cards"] = len(pd["cards"])
        if "offer" in pd:
            out["offer"] = pd["offer"]
        return out

    def view(self, seat: int, rng: random.Random) -> Game:
        """A copy for a bot in `seat`: everything it cannot know is dealt again at random."""
        g = self.clone()
        g.undo = []  # bots never take a card back
        g.seed, g.rng = 0, random.Random(rng.random())
        g.events, g.lines, g._pd = [], [], {}  # they name cards other heroes drew or turned down
        for deck in (
            *g.qdeck.values(),
            *g.idecks.values(),
            g.ffdeck,
            g.gfdeck,
            *g.mstack.values(),
            *(p["deck"] for p in g.P),
        ):
            g.rng.shuffle(deck)
        for t in D.TIERS:  # face-down tokens: same tier, identity unknown
            slots = [m for z in g.Z.values() for m in z["mon"] if not m["up"] and C.MONSTER[m["id"]]["tier"] == t]
            ids = [m["id"] for m in slots] + g.mstack[t]
            g.rng.shuffle(ids)
            for m in slots:
                m["id"] = ids.pop()
            g.mstack[t] = ids
        unknown = [x for i, p in enumerate(g.P) if i != seat for x in p["gf"] if x["ch"] is None]
        hidden = g.gfdeck + [x["id"] for x in unknown]
        g.rng.shuffle(hidden)
        for x in unknown:
            x["id"] = hidden.pop()
        g.gfdeck = hidden
        return g
