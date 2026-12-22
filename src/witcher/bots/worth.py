"""What things are worth to a hero right now, in "lead" units: effects of cards, wounds and foul fate on their sheet,
a battle with the real dice odds and the cards the hero can play in it, the obstacles of a region, the way to the quest.

One `Worth` is made for one decision (it reads the bot's view and keeps what it worked out)."""

from __future__ import annotations

import random
from collections import Counter
from collections.abc import Callable
from functools import cache, cached_property
from typing import Any

from witcher.bots.last import FATE_CARD, LastTurn, price
from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.engine import Game

VP = 1.7  # a victory point
SILVER = 0.85  # a coin for a hero with Silver Tongue
GOLD, DEV_CARD, GF_CARD = 0.65, 2.6, 2.6
NEEDED, SIDE, SPARE = 1.5, 1.3, 0.5  # a lead the main quest needs, one a side quest asks for, any other
AID = 1.0  # a lead the support quest of another hero asks for (6 VP for three)
DELAY, WAR, FF_TOKEN = -2.6, -0.5, -1.1  # a lost action, the war track moving, a foul fate token on the sheet
STATS = (("att", "sw"), ("def", "sh"), ("sp", "sp"))
RES = ("sw", "sh", "sp", "sign", "dg")
Res = tuple[int, int, int, int, int]  # swords, shields, rituals, signs, dodges
Clauses = dict[str, Any]
NONE: Res = (0, 0, 0, 0, 0)


@cache
def distance(a: str, b: str) -> int:
    seen = {a: 0}
    todo = [a]
    for x in todo:
        if x == b:
            return seen[x]
        for y, _ in D.NEIGH[x]:
            if y not in seen:
                seen[y] = seen[x] + 1
                todo.append(y)
    raise AssertionError((a, b))


@cache
def dice_samples(hero: str, dice: tuple[int, ...], n: int) -> tuple[tuple[Res, int], ...]:
    """n rolls of the battle dice and these of the hero's dice, always the same ones: (result, how often)."""
    own = D.HEROES[hero]["dice"]
    rng = random.Random(f"{hero}{len(dice)}")
    out = []
    for _ in range(n):
        r = dict.fromkeys(RES, 0)
        for die in (*D.BATTLE_DICE, *(own[i] for i in dice)):
            for k, v in D.FACE_RES[rng.choice(die)].items():
                r[k] += v
        out.append(tuple(r[k] for k in RES))
    return tuple(Counter(out).items())


@cache
def success_chance(hero: str) -> float:
    """The odds that a roll of the hero dice is a success."""
    h = D.HEROES[hero]
    miss = 1.0
    for die in h["dice"]:
        miss *= sum(f not in h["success"] for f in die) / 6
    return 1 - miss


class Worth:
    def __init__(
        self, g: Game, seat: int, tempo: float, pace: float, known: dict[Any, float] | None = None, aid: float = AID
    ) -> None:
        self.g = g
        self.seat = seat
        self.p = g.P[seat]
        self.tempo = tempo  # what a round is worth
        self.pace = pace  # leads a hero gathers in a round
        self.aid = aid  # a lead somebody's support quest asks for
        self.quest = g.quest_card(seat)
        self.last = g.final_by is not None  # the game ends with this hero's coming (or running) turn
        self.need = self.missing()
        self.zones: dict[str, float] = {}
        self.fights: dict[Any, float] = {}
        self.known: dict[Any, float] = {} if known is None else known  # monsters and decks, while `state` holds
        self.uses: list[dict[str, Any]] | None = None
        self.no_w = False  # minor wounds are prevented in the battle being weighed
        self.lead = dict.fromkeys(D.COLS, 0.0) if self.last else self.lead_weights()
        self.end: LastTurn | None = None
        if self.last:
            plan = LastTurn(self, VP)
            self.lead = {c: plan.gain(price({c: 1})) for c in D.COLS}
            self.end = plan

    @staticmethod
    def state(g: Game, seat: int) -> str:
        """Everything the worth of a monster or a deck depends on."""
        p = g.P[seat]
        others = [(o["quest"]["id"], o["quest"]["sup"]) for i, o in enumerate(g.P) if i != seat and o["quest"]]
        rows = [(r["ff"], r["wd"]) for r in p["rows"].values()]
        rest = ("armor", "dev", "gf", "lead", "proof", "gold", "quest", "held", "loc", "delayed", "vp")
        return repr([rows, others, g.final_by is None, *(p[k] for k in rest)])

    # ------------------------------------------------------------------------------------------ what the quest needs
    @cached_property
    def success(self) -> float:
        """The odds of a success with the hero dice."""
        return success_chance(self.p["hero"])

    def odds(self, k: int, need: int) -> float:
        """How often a plain roll shows at least `need` of the k-th result (swords, shields, rituals)."""
        rolls = dice_samples(self.p["hero"], self.dice(), 32)
        return sum(n for r, n in rolls if r[k] >= need) / 32

    def missing(self) -> dict[str, int]:
        """Leads still missing per colour for the current main quest (gold counts as 'g')."""
        out = {"r": 0, "b": 0, "p": 0, "g": 0}
        rate = D.HEROES[self.p["hero"]]["rates"]
        for c, n in (self.quest["req"] if self.quest else {}).items():
            have = self.p["gold"] if c == "g" else self.p["proof"][c] * rate[c] + self.p["lead"][c]
            out[c] = max(0, (n if c == "g" else n * rate[c]) - have)
        return out

    def side_cost(self) -> dict[str, int]:
        """Leads and gold the open side quests ask for."""
        out = {"r": 0, "b": 0, "p": 0, "g": 0}
        if self.quest:
            for (_vp, kind, arg), done in zip(self.quest["sides"], self.p["quest"]["sq"], strict=True):
                if kind in ("lead", "gold") and not done:
                    for c, n in (arg if kind == "lead" else {"g": arg}).items():
                        out[c] += n
        return out

    @cached_property
    def asked(self) -> dict[str, int]:
        """What the open support quests of the others ask for, at most, per colour and in gold."""
        out = {"r": 0, "b": 0, "p": 0, "g": 0}
        for s in self.g.order_from(self.seat)[1:]:
            q = self.g.P[s]["quest"]
            if q and not q["sup"]:
                for c, n in C.QUEST[q["id"]]["sup"].items():
                    out[c] = max(out[c], n)
        return out

    def lead_weights(self) -> dict[str, float]:
        side = self.side_cost()
        rate = D.HEROES[self.p["hero"]]["rates"]
        out = {}
        for c in D.COLS:
            req = self.quest["req"].get(c, 0) if self.quest else 0
            spare = self.p["lead"][c] - max(0, req - self.p["proof"][c]) * rate[c]
            aid = self.aid if self.asked[c] > spare - side[c] else SPARE
            out[c] = NEEDED if self.need[c] else max(SIDE, aid) if side[c] > spare else aid
        return out

    def gold_worth(self) -> float:
        if self.last:
            return self.end.gain(price({"g": 1})) if self.end else 0.0
        if self.need["g"]:
            return 1.1
        if self.need["p"] and any(d["id"] == "XPDC_14" for d in self.p["dev"]):
            return SILVER  # five coins buy a purple proof
        if self.asked["g"] > self.p["gold"] - self.side_cost()["g"]:
            return max(GOLD, self.aid * 0.7)
        return GOLD if self.p["gold"] < 6 + self.side_cost()["g"] else GOLD / 2

    def way(self, loc: str, missing: float) -> float:
        """What still lies between the hero and the quest, as a (negative) value: gathering the missing leads and
        walking to the place go on side by side."""
        if not self.quest:
            return 0.0
        gather = missing / self.pace
        walk = distance(loc, self.quest["loc"]) * 0.65
        return -self.tempo * (max(gather, walk) + 0.2 * min(gather, walk))

    # ------------------------------------------------------------------------------------------ the sheet
    def row_worth(self, row: str) -> float:
        """How much a hero likes to take that action, on average."""
        if row == "special":
            return {"geralt": 1.4, "triss": 2.0, "dandelion": 1.6, "yarpen": 2.2}[self.p["hero"]]
        return {"travel": 3.2, "investigate": 3.0, "develop": 1.5, "rest": 0.5}[row]

    def sheet(self, wounds: dict[str, int]) -> float:
        """What the wounds cost: the actions they block for a while, and the way to a full sheet."""
        rows = [self.row_worth(r) for r in D.ROWS]
        free = sorted((self.row_worth(r) for r in D.ROWS if not wounds.get(r)), reverse=True)
        lost = sum(sorted(rows, reverse=True)[:2]) - sum(free[:2])
        return -1.5 * lost - sum(0.6 if v == 1 else 1.1 for v in wounds.values() if v)

    def wounds(self) -> dict[str, int]:
        return dict(self.g.wound_cells(self.seat))

    def suffer_wound(self, severe: bool = False, where: str | None = None) -> float:
        now = self.wounds()
        spaces = [where] if where else self.g.spaces_open(self.seat)
        if not spaces:
            return -2 * VP
        if self.last:
            return 0.0  # it hurts nobody any more
        base = self.sheet(now)
        return max(self.sheet({**now, s: 2 if severe else 1}) for s in spaces) - base

    def healed(self, cells: dict[str, int], n: int, how: str) -> tuple[float, str | None]:
        """The best way to mend n wounds: (gain, the wound to start with). See `Effects.op_mend`."""
        base = self.sheet(cells)
        best: tuple[float, str | None] = (0.0, None)
        for k, v in cells.items():
            after = {x: y for x, y in cells.items() if x != k}
            if how == "heart" and v == 2:
                after[k] = 1
            gain = self.sheet(after) - base
            if n > 1 and v == 1:  # the second one is a minor wound too (resting clears one armor space only)
                armor = how == "rest" and k.startswith("armor")
                more = {x: y for x, y in after.items() if y == 1 and not (armor and x.startswith("armor"))}
                both = [self.sheet({a: b for a, b in after.items() if a != x}) - base for x in more]
                gain = max([gain, *both])
            if gain > best[0]:
                best = (gain, k)
        return best

    def token(self, row: str) -> float:
        """A foul fate token beside that action."""
        use = {"travel": 1.4, "investigate": 1.4, "rest": 0.7}.get(row, 0.8)
        return FF_TOKEN * use

    def suffer_fate(self) -> float:
        spaces = self.g.fate_spaces(self.seat)
        if self.last and spaces:
            return 0.0
        return max((self.token(r) for r in spaces), default=-2 * VP)

    # ------------------------------------------------------------------------------------------ effects
    def ops(self, ops: Any, short: int = 1) -> float:
        """What a list of effect ops is worth to this hero (a rough number)."""
        if self.last:
            return self.last_ops(ops, short)
        total = 0.0
        for op in ops or ():
            fn = getattr(self, "w_" + op[0], None)
            total += fn(op, short) if fn else FLAT.get(op[0], 0.0)
        return total

    def last_ops(self, ops: Any, short: int) -> float:
        """The same on the last turn: points, what the hands full of leads and gold can still buy, nothing else."""
        total, purse = 0.0, {"r": 0, "b": 0, "p": 0, "g": 0}
        for op in ops or ():
            k = op[0]
            if k == "lead":
                for slot in op[1]:
                    purse[max(slot, key=lambda c: self.lead[c])] += 1
            elif k == "gold":
                purse["g"] += op[1]
            elif k == "spend":
                for c, n in op[1].items():
                    purse[min(D.COLS, key=lambda x: self.lead[x]) if c == "any" else c] -= n
            elif k == "ffcard":
                total += FATE_CARD * op[1]
            elif k == "delay":
                total += self.end.lost_action if self.end else 0.0
            elif k in ("hurt", "fate"):  # only what finds no room on the sheet costs points
                many = (op[1] + op[2] if k == "hurt" else op[1]) * (short if op[-1] else 1)
                room = self.g.spaces_open(self.seat) if k == "hurt" else self.g.fate_spaces(self.seat)
                total -= 2 * VP * max(0, many - len(room))
            elif k == "custom" and op[1] in LAST_CUSTOM:
                total += self.w_custom(op, short)
            elif k == "custom" and op[1] in LAST_LUCK:
                total += LAST_LUCK[op[1]]
            elif k in LAST_OPS:
                total += getattr(self, "w_" + k)(op, short)
        if self.end and any(purse.values()):
            total += self.end.gain(price(purse))
        return total

    def w_lead(self, op: Any, _s: int) -> float:
        return sum(max(self.lead[c] for c in s) for s in op[1])

    def w_gold(self, op: Any, _s: int) -> float:
        return op[1] * self.gold_worth()

    def w_vp(self, op: Any, _s: int) -> float:
        return op[1] * VP

    def w_losevp(self, op: Any, _s: int) -> float:
        return -min(op[1], self.p["vp"]) * VP

    def w_proof(self, op: Any, _s: int) -> float:
        c = op[1]
        if self.last:  # as good as the leads it stands for, when the quest asks for one more
            rate = D.HEROES[self.p["hero"]]["rates"][c]
            return self.end.gain(price({c: rate})) if self.end and self.need[c] else 0.0
        return min(self.need[c], D.HEROES[self.p["hero"]]["rates"][c]) * NEEDED + 0.5

    def w_spend(self, op: Any, _s: int) -> float:
        cost, left = op[1], dict(self.p["lead"])
        out = -min(cost.get("g", 0), self.p["gold"]) * self.gold_worth()
        for c in D.COLS:
            n = min(cost.get(c, 0), left[c])
            left[c] -= n
            out -= n * self.lead[c]
        cheap = sorted(self.lead[c] for c in D.COLS for _ in range(left[c]))
        return out - sum(cheap[: cost.get("any", 0)])

    def w_hurt(self, op: Any, short: int) -> float:
        k = short if op[3] else 1
        minor = 0 if self.no_w else op[1] * k
        return minor * self.suffer_wound() * 1.1 + op[2] * k * self.suffer_wound(True) * 1.1

    def w_wound_row(self, op: Any, _s: int) -> float:
        return 0.0 if self.p["rows"][op[1]]["wd"] else self.suffer_wound(op[2], op[1])

    def w_flip(self, op: Any, _s: int) -> float:
        return -0.9 * min(sum(v == 1 for v in self.wounds().values()), 9 if op[1] == "all" else op[1])

    def w_heal(self, op: Any, _s: int) -> float:
        cells = self.wounds()
        out = 0.0
        for sev, n in ((1, op[1]), (2, op[2])):
            some = {k: v for k, v in cells.items() if v == sev}
            if n and some:
                out += self.sheet({}) - self.sheet(cells) if n == "all" else self.healed(some, 1, "heal")[0]
        return out

    def w_fate(self, op: Any, short: int) -> float:
        return self.suffer_fate() * op[1] * (short if op[2] else 1)

    def w_fate_row(self, op: Any, _s: int) -> float:
        return 0.0 if self.p["rows"][op[1]]["ff"] else self.token(op[1])

    def w_fate_each(self, op: Any, _s: int) -> float:
        return 0.4 if op[1] == "others" else self.suffer_fate() + 0.4

    def w_rfate(self, op: Any, _s: int) -> float:
        return self.suffer_fate() if op[1] == "mine" and self.g.Z[self.g.region(self.seat)]["ff"] else -0.2

    def w_unfate(self, op: Any, _s: int) -> float:
        if op[2] != "sheet":
            return 0.3
        n = len(self.g.fate_rows(self.seat))
        return 1.1 * min(n, 5 if op[1] == "all" else op[1])

    def w_ffcard(self, op: Any, _s: int) -> float:
        return -1.5 * op[1]

    def w_gfcard(self, op: Any, _s: int) -> float:
        return GF_CARD * op[1]

    def w_devcard(self, op: Any, _s: int) -> float:
        return DEV_CARD * op[2] * max(0.4, 1.15 - 0.12 * len(self.p["dev"])) + 0.1 * (op[1] - op[2])

    def w_inv(self, op: Any, _s: int) -> float:
        return 1.8 * (1.3 if op[3] else op[2])

    def w_war(self, op: Any, _s: int) -> float:
        return WAR * op[1]

    def w_delay(self, op: Any, _s: int) -> float:
        return 0.0 if self.p["delayed"] else DELAY

    def w_place(self, op: Any, _s: int) -> float:
        return -0.3 * op[3] if op[2] == "mine" else -0.1

    def marker(self, cid: str, ch: int) -> float:
        """One more marker on a development card that has `ch` of them: the first ones are worth most."""
        if not C.DEV[cid]["chargeable"] or ch >= 3:
            return 0.0
        value = MARKER.get(cid, 0.9)
        if cid in ("XPTC_2", "XPDC_9"):  # against foul fate on the sheet
            value *= 0.5 + 0.5 * len(self.g.fate_rows(self.seat))
        elif cid in ("XPDC_10", "XPYC_9"):  # against wounds
            value *= 0.6 + 0.5 * len(self.wounds())
        return value * (1.0, 0.6, 0.35)[ch]

    def w_charge(self, op: Any, _s: int) -> float:
        gain = sorted(
            (sum(self.marker(d["id"], d["ch"] + k) for k in range(op[1])) for d in self.p["dev"]), reverse=True
        )
        return sum(gain[: op[2]])

    def w_battle(self, op: Any, _s: int) -> float:
        return self.battle(op[1], op[2])

    def w_roll(self, op: Any, _s: int) -> float:
        n = op[1] if isinstance(op[1], int) else 1
        p = success_chance(self.p["hero"])
        return n * (p * self.ops(op[2]) + (1 - p) * self.ops(op[3])) + (1 - p) ** n * self.ops(op[4])

    def w_choose(self, op: Any, _s: int) -> float:
        return max((self.ops(o) for o in op[1] if self.g.option_ok(self.seat, o)), default=0.0)

    def w_times(self, op: Any, _s: int) -> float:
        n = 1.5 if op[1] in ("discarded", "enemy_region") else self.g.count(op[1], {"who": self.seat}) + 1
        return self.ops(op[2]) * n

    def w_ifhero(self, op: Any, _s: int) -> float:
        return self.ops(op[2]) if self.p["hero"] == op[1] else 0.0

    def w_ifn(self, op: Any, _s: int) -> float:
        return self.ops(op[3]) * 0.3

    def w_each_hero(self, op: Any, _s: int) -> float:
        return self.ops(op[1]) * 0.7

    def w_others(self, op: Any, _s: int) -> float:
        return 0.4

    def w_task(self, op: Any, _s: int) -> float:
        reward = self.ops(op[3])
        if op[1] == "go":
            return reward * max(0.15, 0.75 - 0.15 * distance(self.p["loc"], op[2]))
        if op[1] == "discard_vi":
            return reward * (0.6 if any(self.g.is_vi(h) for h in self.p["held"]) else 0.3)
        return reward * (0.35 if op[1] == "defeat" else 0.55)

    def w_goldfor(self, op: Any, _s: int) -> float:
        gain = self.ops(op[3]) * (1 if op[2] == "each" else success_chance(self.p["hero"]))
        return max(0.0, gain - self.gold_worth()) * min(op[1], self.p["gold"])

    def w_discard_dev(self, op: Any, _s: int) -> float:
        return -1.4 if self.p["dev"] else 0.0

    def w_discard_inv(self, op: Any, _s: int) -> float:
        return -0.8 if any(h["id"] in C.INV for h in self.p["held"]) else 0.0

    def w_hold(self, op: Any, _s: int) -> float:
        return HOLD.get(op[1], 0.0)

    def w_custom(self, op: Any, short: int) -> float:
        name = op[1]
        if name in ("ignore_all", "ignore_monsters", "ignore_ff"):
            return max(0.0, -self.region(self.g.region(self.seat)))
        if name in ("nenneke", "heal_one", "nenneke_plus"):
            return self.healed(self.wounds(), 2 if name == "nenneke" else 1, name)[0]
        if name in ("poisoned", "rat_king"):
            return self.w_flip(("flip", "all"), 1) if self.wounds() else self.suffer_wound()
        if name in ("zoltan", "drive_off"):
            z = self.g.Z[self.g.region(self.seat)]
            alone = len(z["mon"]) + z["ff"] == 1
            return max(0.2, (WAR if alone else -1.0) - self.region(self.g.region(self.seat)))
        if name == "lead_same":
            return op[2][0] * max(self.lead.values())
        if name == "yannic":
            have = [self.lead[c] for c in D.COLS if self.p["lead"][c]]
            return max(0.0, max(self.lead.values()) - min(have)) if have else 0.0
        if name == "myhrman":
            return 2.0 if self.g.fate_rows(self.seat) else 0.0
        if name == "chronicles":
            q = self.p["quest"]
            return VP * (sum(q["sq"]) + q["sup"]) if q else 0.0
        if name == "carole":
            return 1.1 * (self.g.n - 1)
        if name == "drain_charges":
            return -0.7 * min(sum(d["ch"] for d in self.p["dev"]), op[2][0] * (short if len(op[2]) > 1 else 1))
        if name in ("lose_most_vp", "blackmail"):
            return (-2 * VP if name == "lose_most_vp" else FF_TOKEN) if self.seat in self.g.leaders() else 0.8
        if name == "bernie":
            return max((self.support_gain(s) for s in self.g.support_targets(self.seat, region=True)), default=0.0)
        if name == "swap3":
            return 3 * (max(self.lead.values()) - min(self.lead.values()))
        if name == "betrayal":
            return -1.5 if self.p["gf"] else self.suffer_fate()
        return CUSTOM.get(name, 0.0)

    def support_gain(self, s: int) -> float:
        """Helping another hero: 6 VP for us, 3 for them, and what it costs."""
        cost = self.ops([("spend", C.QUEST[self.g.P[s]["quest"]["id"]]["sup"])])
        ahead = max(0, self.g.P[s]["vp"] - self.p["vp"])  # their three points hurt most when they are winning
        return 6 * VP - 3 * VP * min(1.0, 1 / self.g.n + ahead / 40) + cost

    # ------------------------------------------------------------------------------------------ battle
    def battle_uses(self, used: list[str] = ()) -> list[dict[str, Any]]:  # type: ignore[assignment]
        """Every way the hero's cards can change a roll: what it costs, what it gives, how often it can be used."""
        out = []
        for src, items in (("dev", self.p["dev"]), ("gf", self.p["gf"])):
            for i, inst in enumerate(items):
                card = (C.DEV if src == "dev" else C.GOOD)[inst["id"]]
                for j, ab in enumerate(card["abil"]):
                    if ab["when"] != "battle" or not (ab["give"] or ab["mod"] in ("dbl_sh", "dbl_sw", "sh_sw")):
                        continue
                    if ab["once"] and f"{src}:{inst['id']}:{j}" in used:
                        continue
                    ch = inst["ch"] or 0  # a card to keep must have been played first
                    left = ch // ab["cost"]["ch"] if ab["cost"].get("ch") else 3
                    if not left:
                        continue
                    alts = ab["give"] if isinstance(ab["give"], list) else [ab["give"]]
                    out += [
                        {
                            "act": {"t": "use", "src": src, "i": i, "a": j, "p": 0, "alt": k},
                            "id": (src, i, j),
                            "left": 1 if ab["once"] else left,
                            "cost": tuple(ab["cost"].get(r, 0) for r in RES),
                            "price": self.price(card, ab, inst),
                            "give": tuple((give or {}).get(r, 0) for r in RES),
                            "mod": ab["mod"],
                        }
                        for k, give in enumerate(alts)
                    ]
        return out

    def price(self, card: dict[str, Any], ab: dict[str, Any], inst: dict[str, Any]) -> float:
        cost = ab["cost"]
        out = 0.05
        if self.last:
            return 0.01
        if cost.get("ch"):
            out += 1.2 if card.get("trait") == "Spell" else 0.6
        if cost.get("ff"):
            out -= self.suffer_fate()
        if cost.get("w"):
            out -= self.suffer_wound()
        return out

    def clause_values(self, enemy: dict[str, int], cl: Clauses, bonus: float = 0.0) -> Callable[[Res], float]:
        """res -> what the outcome is worth (bonus: for defeating the enemy)."""
        memo: dict[tuple[int, int], float] = {}
        beaten = "att" if enemy["att"] else "sp"
        stats = [(k, stat, key) for k, (stat, key) in enumerate(STATS) if enemy[stat] > 0]

        def part(k: int, stat: str, key: str, short: int) -> float:
            v = memo.get((k, short))
            if v is None:
                v = self.ops(cl.get(key + ("bad" if short else "ok"), []), short=max(1, short))
                v += bonus if stat == beaten and not short else 0.0
                memo[(k, short)] = v
            return v

        return lambda res: sum(part(k, stat, key, max(0, enemy[stat] - res[k])) for k, stat, key in stats)

    def best_uses(self, res: Res, value: Callable[[Res], float], uses: list[dict[str, Any]], memo: Any) -> Any:
        """(value, first action or None): the best set of cards and dodges to play on this roll, by what comes out.
        `memo` keeps what was worked out for the same battle and cards."""
        top = memo.get("top")
        if top is None:
            top = memo["top"] = value((99, 99, 99, 0, 0)) - 1e-6
            memo["slot"] = {x: k for k, x in enumerate(dict.fromkeys(u["id"] for u in uses))}
        slot = memo["slot"]

        def go(res: Res, spent: tuple[int, ...]) -> Any:
            key = (res, spent)
            found = memo.get(key)
            if found is not None:
                return found
            best = (value(res), None)
            if best[0] >= top:
                memo[key] = best
                return best
            sw, sh, sp, sign, dg = res
            if dg and sw:  # a dodge and a sword make a shield
                v = go((sw - 1, sh + 1, sp, sign, dg - 1), spent)[0]
                if v > best[0] + 1e-6:
                    best = (v, {"t": "bconv"})
            for u in uses:
                k = slot[u["id"]]
                if spent[k] >= u["left"]:
                    continue
                c, n, mod = u["cost"], u["give"], u["mod"]
                if sw < c[0] or sh < c[1] or sp < c[2] or sign < c[3] or dg < c[4]:
                    continue
                a, b = sw - c[0] + n[0], sh - c[1] + n[1]
                if mod:
                    a += sw if mod == "dbl_sw" else sh if mod == "sh_sw" else 0
                    b += sh if mod == "dbl_sh" else 0
                after = (min(a, 9), min(b, 9), sp - c[2] + n[2], sign - c[3] + n[3], dg - c[4] + n[4])
                v = go(after, (*spent[:k], spent[k] + 1, *spent[k + 1 :]))[0] - u["price"]
                if v > best[0] + 1e-6:
                    best = (v, u["act"])
            memo[key] = best
            return best

        return go(res, (0,) * len(slot))

    def dice(self) -> tuple[int, ...]:
        """The hero dice that will be rolled: a card may keep one on the table, the hero leaves out the weakest."""
        own = D.HEROES[self.p["hero"]]["dice"]
        cut = len(self.g.held_of(self.seat, "sore_joints")) + len(self.g.held_of(self.seat, "bad_luck"))
        return tuple(range(min(cut, len(own)), len(own)))

    def battle(
        self,
        enemy: dict[str, int],
        cl: Clauses,
        bonus: float = 0.0,
        extra: Res = NONE,
        n: int = 32,
        dice: tuple[int, ...] | None = None,
    ) -> float:
        """The expected worth of a battle, playing cards as well as `best_uses` does (extra: results added to every
        roll, n: how many rolls to look at, dice: the hero dice to roll)."""
        dice = self.dice() if dice is None else dice
        key = (tuple(enemy.values()), id(cl), bonus, extra, self.no_w, dice)
        if key not in self.fights:
            self.fights[key] = 0.0  # a battle inside its own clauses
            if self.uses is None:
                self.uses = self.battle_uses()
            rolls = dice_samples(self.p["hero"], dice, n)
            value = self.clause_values(enemy, cl, bonus)
            memo: Any = {}
            total = 0.0
            for r, k in rolls:
                roll = tuple(a + b for a, b in zip(r, extra, strict=True)) if extra != NONE else r
                total += k * self.best_uses(roll, value, self.uses, memo)[0]
            self.fights[key] = total / n + self.ops(cl.get("before", []))
        return self.fights[key]

    def monster_bonus(self, tier: str) -> float:
        """What defeating a monster brings besides its own reward: side quests and tasks."""
        out = 0.2
        if self.quest:
            for (vp, kind, _), done in zip(self.quest["sides"], self.p["quest"]["sq"], strict=True):
                if kind == "defeat" and not done:
                    out += vp * VP
                    break
        for h in self.p["held"]:
            if h["kind"] == "task" and h["task"][0] == "defeat" and h["task"][1] in ("any", tier):
                out += self.ops(h["task"][2])
        return out

    def monster(self, cid: str, n: int = 32) -> float:
        v = self.known.get((cid, n))
        if v is None:
            m = C.MONSTER[cid]
            stats = {"att": m["att"], "def": m["def"], "sp": m["sp"]}
            v = self.known[(cid, n)] = self.battle(stats, m["clauses"], self.monster_bonus(m["tier"]), n=n)
        return v

    def unknown(self, tier: str) -> float:
        """A face-down monster of that kind: the average of a few of those it may be."""
        ids = [c for c, m in C.MONSTER.items() if m["tier"] == tier][::2]
        return sum(self.monster(c, 12) for c in ids) / len(ids)

    def obstacle(self, m: dict[str, Any]) -> float:
        return self.monster(m["id"]) if m["up"] else self.unknown(C.MONSTER[m["id"]]["tier"])

    def region(self, reg: str) -> float:
        """The obstacle the hero would meet there at the end of the turn (they pick the mildest)."""
        if reg not in self.zones:
            z = self.g.Z[reg]
            found = ([FATE_CARD if self.last else -1.2] if z["ff"] else []) + [self.obstacle(m) for m in z["mon"]]
            self.zones[reg] = max(found) if found else 0.0 if self.last else WAR
        return self.zones[reg]

    def inv_deck(self, col: str) -> float:
        """An average card of that investigation deck."""
        if self.end:
            return self.end.draw(col, self.end.gain)
        if col not in self.known:
            ids = C.DECK_IDS["inv"][col]
            self.known[col] = sum(self.ops(C.INV[c]["ops"]) for c in ids) / len(ids)
        return self.known[col]


# on the last turn only these can still bring or cost points
LAST_OPS = ("vp", "losevp", "proof", "battle", "roll", "choose", "times", "ifhero", "each_hero", "goldfor")
LAST_CUSTOM = ("ally", "chronicles", "bernie", "swap3", "lead_same", "lose_most_vp", "yannic", "ignore_all")
LAST_LUCK = {"iorveth": 0.8, "iorveth_all": 1.4, "codringher": 0.5, "shani": 0.2, "shani_plus": 0.4}  # more cards drawn
LAST_CUSTOM += ("ignore_monsters", "ignore_ff", "broker")
# a marker on a development card without one, where it is not the usual 0.9
MARKER = {"XPTC_1": 1.8, "XPTC_2": 1.0, "XPTC_3": 2.2, "XPTC_4": 2.4, "XPTC_5": 2.0, "XPTC_6": 0.9, "XPTC_7": 1.6}
MARKER |= {"XPTC_8": 0.8, "XPTC_9": 0.3, "XPDC_1": 1.0, "XPDC_3": 1.1, "XPDC_4": 1.5, "XPDC_7": 0.8, "XPDC_10": 0.9}
FLAT = {"keep_trait": 1.6, "dvi": -1.0, "reveal": 3.0, "discard_gf": -1.8, "travel": 0.8}
HOLD = {
    "sore_joints": -1.2,
    "dangerous_travel": -1.8,
    "breakthrough": 1.0,
    "urgent_pursuit": 2.5,
    "hide_seek": 1.9,
    "bad_luck": -0.7,
    "time_running": -1.5,
    "unexpected_enemy": -2.0,
    "restless": -1.2,
}
CUSTOM = {
    "protector": 1.6,
    "archery": 2.2,
    "ally": 3.4,
    "swap3": 0.8,
    "monster_move": 0.4,
    "clear_charges": -1.2,
    "plague": -1.8,
    "full_moon": -1.2,
    "dark_times": -2.0,
    "broker": 1.0,
    "carole_pick": 2.0,
    "quest_extra": 2.0,
    "iorveth": 2.0,
    "iorveth_all": 3.6,
    "codringher": 1.2,
    "shani": 1.8,
    "shani_plus": 1.8,
    "force_delay": 1.8,
    "ignore_sheet_fate": 1.5,
    "carmen": 2.0,
    "banner": 1.4,
    "lodge_ring": 1.2,
    "disturbing_news": -0.1,
}
