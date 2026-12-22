"""The last turn of the game: nothing counts any more but victory points and what turns into them before the turn ends.

`LastTurn` looks at every way to spend what is left of the turn: where to walk, what the hero gathers on the way, which
side quests, support quests and main quest can still be paid, and the obstacle met at the end. It is exact about places
and prices, and weighs an investigation by every card of its deck: three leads at once may finish a quest."""

from __future__ import annotations

from collections.abc import Callable
from functools import cached_property
from itertools import combinations
from typing import TYPE_CHECKING, Any

from witcher.game import cards as C
from witcher.game import data as D

if TYPE_CHECKING:
    from witcher.bots.worth import Worth

FATE_CARD = -0.7  # a foul fate card, in lead units: it may cost a point, never bring one
TIE = 0.02  # a lead or a coin left over: it only breaks ties
Purse = tuple[int, int, int, int]  # red, blue and purple leads, gold
Step = tuple[Any, ...]
Odds = dict[tuple[Purse, float], float]  # (what a card brings, points it brings at once) -> how likely
NOTHING: Odds = {((0, 0, 0, 0), 0.0): 1.0}


def has(purse: Purse, cost: Purse) -> bool:
    return all(a >= b for a, b in zip(purse, cost, strict=True))


def less(purse: Purse, cost: Purse) -> Purse:
    return tuple(a - b for a, b in zip(purse, cost, strict=True))  # type: ignore[return-value]


def price(cost: dict[str, int]) -> Purse:
    return (cost.get("r", 0), cost.get("b", 0), cost.get("p", 0), cost.get("g", 0))


def both(a: Odds, b: Odds) -> Odds:
    """One thing after the other."""
    out: Odds = {}
    for (x, v), p in a.items():
        for (y, u), q in b.items():
            key = (tuple(i + j for i, j in zip(x, y, strict=True)), round(v + u, 2))
            out[key] = out.get(key, 0.0) + p * q  # type: ignore[index,arg-type]
    return out


def mix(parts: list[tuple[float, Odds]]) -> Odds:
    out: Odds = {}
    for share, odds in parts:
        for key, p in odds.items():
            out[key] = out.get(key, 0.0) + share * p
    return out


class LastTurn:
    def __init__(self, w: Worth, vp: float) -> None:
        self.w = w
        self.vp = vp
        g, p = w.g, w.p
        self.purse: Purse = price({**p["lead"], "g": p["gold"]})
        mine = g.active == w.seat
        waiting = w.seat in g.final_left
        self.left = 2 - g.turn["n"] - bool(p["delayed"]) if mine else 2 - bool(p["delayed"]) if waiting else 0
        blocked = set(g.turn["acts"]) if mine else set()
        self.rows = tuple(r for r in D.ROWS if r not in blocked and not p["rows"][r]["wd"])
        self.hurt = {r: p["rows"][r]["wd"] for r in D.WOUNDABLE if r not in blocked and p["rows"][r]["wd"]}
        self.over = not mine and not waiting  # the hero has had their last turn
        self.goals = self.find_goals()
        self.memo: dict[Any, tuple[float, Step]] = {}

    def find_goals(self) -> list[tuple[Step, float, Purse, str | None]]:
        """Everything that still pays: (how, worth, cost, the place it needs)."""
        g, p = self.w.g, self.w.p
        out: list[tuple[Step, float, Purse, str | None]] = []
        q = self.w.quest
        if q:
            for i, (vp, kind, arg) in enumerate(q["sides"]):
                if not p["quest"]["sq"][i] and kind != "defeat":
                    cost = price(arg if kind == "lead" else {"g": arg} if kind == "gold" else {})
                    out.append((("sq", i), vp * self.vp, cost, arg if kind == "go" else None))
            rate = D.HEROES[p["hero"]]["rates"]
            need = {c: max(0, n - p["proof"][c]) * rate[c] for c, n in q["req"].items() if c != "g"}
            brings = q["vp"] * self.vp + self.w.ops(q["cons"]) + (self.w.ops([q["fight"]]) if q["fight"] else 0.0)
            out.append((("main",), brings, price({**need, "g": q["req"].get("g", 0)}), q["loc"]))
        for s in g.order_from(self.w.seat)[1:]:
            o = g.P[s]
            if o["quest"] and not o["quest"]["sup"]:
                gain = 6 * self.vp - 3 * self.vp / g.n
                out.append((("sup", s), gain, price(C.QUEST[o["quest"]["id"]]["sup"]), o["loc"]))
        return out

    # ------------------------------------------------------------------------------------------ the search
    def best(self, loc: str, purse: Purse, done: int = 0, rows: tuple[str, ...] | None = None, left: int = -1) -> Any:
        """(worth, first step) of the best way to go on from here. `done`: the goals reached, as bits."""
        rows = self.rows if rows is None else rows
        left = self.left if left < 0 else left
        if self.over:
            return TIE * sum(purse), ("end",)
        key = (loc, purse, done, rows, left)
        found = self.memo.get(key)
        if found is not None:
            return found
        value, step = self.stop(loc) + TIE * sum(purse), ("end",)
        for k, (how, gain, cost, place) in enumerate(self.goals):
            if done >> k & 1 or (place and place != loc) or not has(purse, cost):
                continue
            if how == ("main",):  # it takes the card away: its side quests are out of reach afterwards
                after = done | sum(1 << i for i, x in enumerate(self.goals) if x[0][0] in ("sq", "main"))
            else:
                after = done | 1 << k
            v = gain + self.best(loc, less(purse, cost), after, rows, left)[0]
            if v > value + 1e-9:
                value, step = v, how
        if left > 0:
            for row in rows:
                v = self.action(row, loc, purse, done, tuple(r for r in rows if r != row), left - 1)
                if v > value + 1e-9:
                    value, step = v, ("act", row)
        self.memo[key] = (value, step)
        return value, step

    def action(self, row: str, loc: str, purse: Purse, done: int, rows: tuple[str, ...], left: int) -> float:
        token = FATE_CARD if self.w.p["rows"][row]["ff"] else 0.0

        def then(more: Purse) -> float:
            return self.best(loc, tuple(a + b for a, b in zip(purse, more, strict=True)), done, rows, left)[0]  # type: ignore[arg-type]

        if row == "travel":
            gold = purse[3]
            trips = [self.arrive(to, n, fare, purse, done, rows, left) for to, n, fare in self.trips(loc, gold)]
            return token + max(trips, default=-9.0)
        if row == "investigate":
            return token + max(self.draw(c, then) for c in D.COLS)
        if row == "rest" and self.hurt and left:  # it may open an action for the rest of the turn
            minor = [r for r, wd in self.hurt.items() if wd == 1]
            opened = [(r,) for r, wd in self.hurt.items() if wd == 2] + (list(combinations(minor, 2)) or [tuple(minor)])
            return token + max(self.best(loc, purse, done, (*rows, *more), left)[0] for more in opened)
        if row == "special":
            hero = self.w.p["hero"]
            if hero == "dandelion":
                return token + then((0, 0, 0, 2))
            if hero == "yarpen":
                return token + then((0, 0, 0, 1))
        return token + then((0, 0, 0, 0)) - (0.01 if row == "rest" else 0.0)

    # ------------------------------------------------------------------------------------------ investigation cards
    def draw(self, col: str, then: Callable[[Purse], float]) -> float:
        """The average over the deck of what a card of it leads to."""
        seen: dict[Purse, float] = {}
        total = 0.0
        for (purse, points), p in self.decks[col].items():
            if purse not in seen:
                seen[purse] = then(purse)
            total += p * (points + seen[purse])
        return total

    @cached_property
    def decks(self) -> dict[str, Odds]:
        ids = C.DECK_IDS["inv"]
        return {c: mix([(1 / len(ids[c]), self.brings(C.INV[i]["ops"])) for i in ids[c]]) for c in D.COLS}

    @cached_property
    def wanted(self) -> str:
        """The colour the hero takes when a card lets them choose: what the main quest lacks most."""
        need = self.w.need
        return max(D.COLS, key=lambda c: need[c])

    def brings(self, ops: Any) -> Odds:
        """What these effects put into the hero's hands, with their odds; wounds and the like no longer matter."""
        out = NOTHING
        for op in ops or ():
            k = op[0]
            if k == "lead":
                purse = [0, 0, 0, 0]
                for slot in op[1]:
                    purse["rbp".index(self.wanted if self.wanted in slot else slot[0])] += 1
                out = both(out, {(tuple(purse), 0.0): 1.0})  # type: ignore[dict-item]
            elif k == "gold":
                out = both(out, {((0, 0, 0, op[1]), 0.0): 1.0})
            elif k == "vp":
                out = both(out, {((0, 0, 0, 0), op[1] * self.vp): 1.0})
            elif k == "times" and op[1] not in ("discarded", "enemy_region"):
                for _ in range(self.w.g.count(op[1], {"who": self.w.seat}) + 1):
                    out = both(out, self.brings(op[2]))
            elif k == "choose":
                live = [o for o in op[1] if self.w.g.option_ok(self.w.seat, o)]
                if live:
                    out = both(out, self.brings(max(live, key=lambda o: self.size(self.brings(o)))))
            elif k == "roll":
                win = self.w.success
                one = mix([(win, self.brings(op[2])), (1 - win, self.brings(op[3]))])
                for _ in range(op[1] if isinstance(op[1], int) else 1):
                    out = both(out, one)
            elif k == "battle":
                for stat, key, i in (("att", "sw", 0), ("def", "sh", 1), ("sp", "sp", 2)):
                    if op[1][stat] and op[2].get(key + "ok"):
                        win = self.w.odds(i, op[1][stat])
                        out = both(out, mix([(win, self.brings(op[2][key + "ok"])), (1 - win, NOTHING)]))
            elif k == "task" and op[1] == "go" and self.w.p["loc"] == op[2]:
                out = both(out, self.brings(op[3]))
        return out

    @staticmethod
    def size(odds: Odds) -> float:
        return sum(p * (sum(purse) + points) for (purse, points), p in odds.items())

    def trips(self, loc: str, gold: int) -> list[tuple[str, int, int]]:
        return [(to, n, fare) for (to, n), fare in D.paths(loc, 2).items() if fare <= gold]

    def arrive(
        self, to: str, n: int, fare: int, purse: Purse, done: int = 0, rows: Any = None, left: int | None = None
    ) -> float:
        """Walking to a place: its leads in the colours that help most."""
        rows = tuple(r for r in self.rows if r != "travel") if rows is None else rows
        left = self.left if left is None else left
        purses = {less(purse, (0, 0, 0, fare))}
        for slot in D.LOCS[to][1]:
            purses = {less(x, tuple(-(c == d) for d in "rbpg")) for x in purses for c in slot}  # type: ignore[arg-type]
        return max(self.best(to, x, done, rows, left)[0] for x in purses) + (FATE_CARD if n >= 2 else 0.0)

    @cached_property
    def ends(self) -> dict[str, float]:
        """What the obstacle met at the end of the turn is worth, per region."""
        return {r: self.w.region(r) for r in D.REGIONS}

    def stop(self, loc: str) -> float:
        return self.ends[D.region_of(loc)]

    # ------------------------------------------------------------------------------------------ what a gift is worth
    @cached_property
    def now(self) -> float:
        return self.best(self.w.p["loc"], self.purse)[0]

    @cached_property
    def lost_action(self) -> float:
        """What it costs to become delayed: the next action of this turn, when there is one."""
        if self.over or self.left <= 0 or self.w.p["delayed"]:
            return 0.0
        return self.best(self.w.p["loc"], self.purse, left=self.left - 1)[0] - self.now

    def gain(self, purse: Purse) -> float:
        """How much better the turn ends with that much more (or less) in hand."""
        more = tuple(max(0, a + b) for a, b in zip(self.purse, purse, strict=True))
        return self.best(self.w.p["loc"], more)[0] - self.now  # type: ignore[arg-type]
