"""The effect interpreter: one `op_<name>` method per op of `fx.py`, the hero actions, the obstacles and the war
track, and the specials (`cu_<name>`) that single cards need. Mixed into `Game`.

A handler is `op_x(ctx, *args)`; `ctx` is the context of the effect being resolved (`who`: the hero it happens to,
`card`: the card, a few flags). A handler that needs a decision calls `self.ask(kind, who, cont, ...)` and returns;
the answer arrives in the matching `c_<cont[0]>` method."""

from __future__ import annotations

from typing import Any

from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.text import amounts, cost_text, describe, side_text

Ctx = dict[str, Any]


def src_of(ctx: Ctx) -> str | None:
    """The card a prompt comes from: the one being resolved, the quest, the enemy fought or the ability used."""
    return ctx.get("card") or ctx.get("qid") or ctx.get("src")


class Effects:
    # ======================================================================================= helpers
    def draw_from(self, deck: list[str], disc: list[str]) -> str | None:
        """The top card. When a deck runs out its discards become a new one at once (Rules Reference, "Component
        limitations"), so the last card drawn is not among them."""
        self.renew(deck, disc)  # only when the discard pile was empty too when the deck ran out
        cid = deck.pop() if deck else None
        self.renew(deck, disc)
        return cid

    def renew(self, deck: list[str], disc: list[str]) -> None:
        if not deck and disc:
            deck.extend(disc)
            disc.clear()
            self.rng.shuffle(deck)
            self.say(f"The {self.deck_name(deck)} deck ran out: its discard pile is shuffled into a new one")

    def deck_name(self, deck: list[str]) -> str:
        """What the log calls a deck that has a discard pile."""
        named = [(f"{D.COL_NAMES[c]} investigation", d) for c, d in self.idecks.items()]
        named += [(f"{D.COL_NAMES[C.DECK_COL[k]]} quest", d) for k, d in self.qdeck.items()]
        named += [("foul fate", self.ffdeck), ("good fortune", self.gfdeck)]
        return next(name for name, d in named if d is deck)

    def label(self, ops: Any) -> str:
        t = describe(ops).rstrip(".")
        return t or "Nothing"

    def top_up(self, deck: list[str], disc: list[str], n: int) -> None:
        """Before n cards are looked at together: a deck too short for that gets its discards back below."""
        if len(deck) < n and disc:
            self.rng.shuffle(disc)
            deck[:0] = disc
            disc.clear()

    def held_of(self, seat: int, kind: str) -> list[dict[str, Any]]:
        return [h for h in self.P[seat]["held"] if h.get("hk") == kind]

    def discard_held(self, seat: int, h: dict[str, Any], tell: bool = True) -> None:
        self.P[seat]["held"].remove(h)
        cid = h["id"]
        if tell:
            self.say(f'{self.name(seat)} discards "{C.ALL[cid]["title"]}"', seat)
        (self.ffdisc if cid in C.FATE else self.idisc[C.INV[cid]["col"]]).append(cid)
        self.ev("held_out", s=seat, card=cid)

    def trait_count(self, seat: int, trait: str, ctx: Ctx) -> int:
        n = sum(1 for h in self.P[seat]["held"] if h["id"] in C.INV and C.INV[h["id"]]["trait"] == trait)
        cid = ctx.get("card")
        if cid in C.INV and C.INV[cid]["trait"] == trait and not any(h["id"] == cid for h in self.P[seat]["held"]):
            n += 1
        return n

    def count(self, name: str, ctx: Ctx) -> int:
        seat = ctx["who"]
        if name == "lodge":
            return self.trait_count(seat, C.LODGE, ctx)
        if name == "nilf":
            return self.trait_count(seat, C.NILF, ctx)
        if name == "aen":
            return self.trait_count(seat, C.AEN, ctx)
        if name == "lodge+nilf":
            return self.trait_count(seat, C.LODGE, ctx) + self.trait_count(seat, C.NILF, ctx)
        if name == "enemy_region":
            return len(self.Z[self.region(seat)]["mon"])
        if name == "discarded":
            return ctx.get("discarded", 0)
        raise AssertionError(name)

    def pick_cards(self, who: int, cards: list[str], cont: tuple[Any, ...], **kw: Any) -> None:
        self.ask("cards", who, cont, cards=cards, **kw)

    def pick_dev(self, who: int, idx: list[int], cont: tuple[Any, ...], why: str, src: str | None, **kw: Any) -> None:
        """Pick one of the hero's development cards in play (`idx`), shown with the markers it has now."""
        dev = [self.P[who]["dev"][i] for i in idx]
        self.pick_cards(who, [d["id"] for d in dev], cont, idx=idx, chs=[d["ch"] for d in dev], why=why, src=src, **kw)

    # ======================================================================================= resources
    def op_lead(self, ctx: Ctx, slots: tuple[str, ...]) -> None:
        if not slots:
            return
        first, rest = slots[0], slots[1:]
        if rest:
            self.push([("lead", rest)], ctx)
        if len(first) == 1:
            self.add_lead(ctx["who"], first)
        else:
            at = {"at": ctx["at"]} if "at" in ctx else {}  # the leads of this place, on arrival
            self.ask("colour", ctx["who"], ("lead1", ctx["who"]), cols=list(first), why="lead", src=src_of(ctx), **at)

    def c_lead1(self, a: dict[str, Any], seat: int) -> None:
        self.add_lead(seat, a["c"])

    def op_gold(self, ctx: Ctx, n: int) -> None:
        self.add_gold(ctx["who"], n)

    def op_vp(self, ctx: Ctx, n: int) -> None:
        self.add_vp(ctx["who"], n)

    def op_losevp(self, ctx: Ctx, n: int) -> None:
        self.add_vp(ctx["who"], -n)

    def op_proof(self, ctx: Ctx, col: str, n: int) -> None:
        self.add_proof(ctx["who"], col, n)

    def op_spend(self, ctx: Ctx, cost: dict[str, int]) -> None:
        seat = ctx["who"]
        p = self.P[seat]
        for c in D.COLS:
            if cost.get(c):
                self.add_lead(seat, c, -min(cost[c], p["lead"][c]))
        if cost.get("g"):
            self.add_gold(seat, -min(cost["g"], p["gold"]))
        if cost.get("any"):
            self.spend_any(seat, cost["any"])

    def spend_any(self, seat: int, k: int, cols: tuple[str, ...] = D.COLS) -> None:
        """Spend k leads of these colours, the hero picking which."""
        p = self.P[seat]
        while k > 0:
            have = [c for c in cols if p["lead"][c] > 0]
            if not have:
                return
            if len(have) == 1 or k >= sum(p["lead"][c] for c in have):
                for c in have:
                    n = min(k, p["lead"][c])
                    self.add_lead(seat, c, -n)
                    k -= n
                continue
            return self.ask("colour", seat, ("spend1", seat, k, cols), cols=have, why="spend", left=k)

    def c_spend1(self, a: dict[str, Any], seat: int, k: int, cols: tuple[str, ...]) -> None:
        self.add_lead(seat, a["c"], -1)
        if k > 1:
            self.spend_any(seat, k - 1, cols)

    def op_choose(self, ctx: Ctx, options: tuple[tuple[Any, ...], ...]) -> None:
        seat = ctx["who"]
        oks = [self.option_ok(seat, o) for o in options]
        live = [i for i, ok in enumerate(oks) if ok]
        if not live:
            return
        if len(live) == 1:
            return self.push(options[live[0]], ctx)  # the only thing that can be done (an empty option does nothing)
        opts = [{"ok": ok, "label": self.label(o) if o else "Skip"} for o, ok in zip(options, oks, strict=True)]
        self.ask("choose", seat, ("choose", options, ctx), opts=opts, src=src_of(ctx))

    def option_ok(self, seat: int, ops: tuple[Any, ...]) -> bool:
        """An option may be picked only when the hero can do what it asks (Rules Reference, "Spending")."""
        return all(self.can_do(seat, o) for o in ops)

    def can_do(self, seat: int, op: tuple[Any, ...]) -> bool:
        p = self.P[seat]
        k = op[0]
        if k == "spend":
            return self.can_pay(seat, op[1])
        if k == "dvi":
            return len([h for h in p["held"] if self.is_vi(h)]) >= op[1]
        if k == "delay":
            return not p["delayed"]
        if k == "losevp":
            return p["vp"] >= op[1]
        if k == "discard_dev":
            return bool(p["dev"])
        if k == "discard_inv":
            return any(h["id"] in C.INV for h in p["held"])
        if k == "discard_gf":
            return bool(p["gf"])
        if k == "charge":
            return any(C.DEV[d["id"]]["chargeable"] and d["ch"] < 3 for d in p["dev"])
        if k == "heal":
            return any((v == 1 and op[1]) or (v == 2 and op[2]) for _, v in self.wound_cells(seat))
        if k == "unfate":
            if op[2] == "each_region":
                return any(z["ff"] for z in self.Z.values())
            return bool(self.fate_rows(seat)) if op[2] == "sheet" else bool(self.Z[self.region(seat)]["ff"])
        if k == "custom" and op[1] == "swap3":
            return bool(self.swap_cols(seat))
        if k == "custom" and op[1] == "fate_to_region":
            return bool(self.fate_rows(seat))
        return True

    def c_choose(self, a: dict[str, Any], options: tuple[Any, ...], ctx: Ctx) -> None:
        self.push(options[a["i"]], ctx)

    def op_times(self, ctx: Ctx, counter: str, ops: tuple[Any, ...]) -> None:
        for _ in range(self.count(counter, ctx)):
            self.push(ops, ctx)

    def op_ifhero(self, ctx: Ctx, hero: str, ops: tuple[Any, ...]) -> None:
        if self.P[ctx["who"]]["hero"] == hero:
            self.push(ops, ctx)

    def op_ifn(self, ctx: Ctx, counter: str, n: int, ops: tuple[Any, ...]) -> None:
        if self.count(counter, ctx) >= n:
            self.push(ops, ctx)

    def op_each_hero(self, ctx: Ctx, ops: tuple[Any, ...], region: bool = False) -> None:
        seats = self.order_from(ctx["who"])
        if region:
            seats = [s for s in seats if self.region(s) == self.region(ctx["who"])]
        for s in reversed(seats):
            self.push(ops, {**ctx, "who": s})

    def op_others(self, ctx: Ctx, ops: tuple[Any, ...]) -> None:
        for s in reversed(self.order_from(ctx["who"])[1:]):
            self.push(ops, {**ctx, "who": s})

    def op_custom(self, ctx: Ctx, name: str, args: tuple[Any, ...]) -> None:
        getattr(self, "cu_" + name)(ctx, *args)

    # ======================================================================================= wounds and foul fate
    def spaces_open(self, seat: int) -> list[str]:
        p = self.P[seat]
        out = [r for r in D.WOUNDABLE if p["rows"][r]["wd"] == 0]
        out += [f"armor{i}" for i, w in enumerate(p["armor"]) if w == 0]
        return out

    def op_hurt(self, ctx: Ctx, w: int, s: int, per: bool) -> None:
        k = ctx.get("short", 1) if per else 1
        self.wound_n(ctx, w * k, s * k)

    def wound_n(self, ctx: Ctx, w: int, s: int) -> None:
        """Suffer wounds one token at a time (minor first): a token may need a prompt."""
        if w > 0:
            if w - 1 or s:
                self.push([("wound_n", w - 1, s)], ctx)
            return self.wound_one(ctx, False)
        if s > 0:
            if s - 1:
                self.push([("wound_n", 0, s - 1)], ctx)
            return self.wound_one(ctx, True)

    def op_wound_n(self, ctx: Ctx, w: int, s: int) -> None:
        self.wound_n(ctx, w, s)

    def wound_one(self, ctx: Ctx, severe: bool) -> None:
        seat = ctx["who"]
        if ctx.get("btfx") and self.bt and self.bt["who"] == seat and self.prevent_wound(ctx, severe):
            return
        spaces = self.spaces_open(seat)
        if not spaces:
            self.say(f"{self.name(seat)} has no room for the wound", seat)
            return self.add_vp(seat, -2)
        if len(spaces) == 1:
            return self.put_wound(seat, spaces[0], severe)
        self.ask("row", seat, ("wound_at", seat, severe), rows=spaces, why="wound", severe=severe, src=src_of(ctx))

    def c_wound_at(self, a: dict[str, Any], seat: int, severe: bool) -> None:
        self.put_wound(seat, a["r"], severe)

    def put_wound(self, seat: int, space: str, severe: bool) -> None:
        p = self.P[seat]
        v = 2 if severe else 1
        if space.startswith("armor"):
            p["armor"][int(space[5:])] = v
        else:
            p["rows"][space]["wd"] = v
        self.ev("wound", s=seat, r=space, sev=int(severe))
        self.say(f"{self.name(seat)} suffers a {'severe ' if severe else ''}wound", seat)

    def op_wound_row(self, ctx: Ctx, row: str, severe: bool) -> None:
        seat = ctx["who"]
        if self.P[seat]["rows"][row]["wd"] == 0:
            self.put_wound(seat, row, severe)

    def wound_cells(self, seat: int) -> list[tuple[str, int]]:
        p = self.P[seat]
        out = [(r, p["rows"][r]["wd"]) for r in D.WOUNDABLE if p["rows"][r]["wd"]]
        out += [(f"armor{i}", w) for i, w in enumerate(p["armor"]) if w]
        return out

    def set_cell(self, seat: int, key: str, v: int) -> None:
        p = self.P[seat]
        if key.startswith("armor"):
            p["armor"][int(key[5:])] = v
        else:
            p["rows"][key]["wd"] = v

    def wound_options(self, seat: int, cells: list[tuple[str, int]]) -> list[tuple[str, int]]:
        """Wounds the hero may tell apart: the armor spaces are alike, every action space is its own."""
        out, armor = [], set()
        for k, v in cells:
            if k.startswith("armor"):
                if v in armor:
                    continue
                armor.add(v)
            out.append((k, v))
        return out

    def op_mend(self, ctx: Ctx, n: int, sev: int, how: str, armor: bool = True) -> None:
        """Take n wounds off the sheet, the hero picking which (sev 1 minor, 2 severe, 0 either). how: heal | rest or
        nenneke (two minor or one severe) | heart (remove a minor or flip a severe). Resting clears at most one armor
        space (`armor` turns False after it)."""
        seat = ctx["who"]
        cells = [(k, v) for k, v in self.wound_cells(seat) if sev in (0, v) and (armor or not k.startswith("armor"))]
        opts = self.wound_options(seat, cells)
        if not cells or n <= 0:
            return
        if how == "rest":
            armors = [c for c in opts if c[0].startswith("armor")]
            cells = opts if len(armors) < 2 else cells
        kinds = {v for _, v in cells}
        if len(kinds) == 1 and len(cells) <= (n if sev or kinds == {1} else 1):
            for k, v in cells:
                self.mend_one(seat, k, v, how)
            return
        if len(opts) == 1:
            return self.mend_pick(ctx, opts[0][0], n, how, armor)
        self.ask("row", seat, ("mend", ctx, n, how, armor), rows=[k for k, _ in opts], why=how, src=src_of(ctx))

    def c_mend(self, a: dict[str, Any], ctx: Ctx, n: int, how: str, armor: bool) -> None:
        self.mend_pick(ctx, a["r"], n, how, armor)

    def mend_pick(self, ctx: Ctx, key: str, n: int, how: str, armor: bool) -> None:
        seat = ctx["who"]
        v = dict(self.wound_cells(seat))[key]
        self.mend_one(seat, key, v, how)
        if n > 1 and not (v == 2 and how in ("rest", "nenneke")):
            keep = armor and not (how == "rest" and key.startswith("armor"))
            self.push([("mend", n - 1, v, how, keep)], ctx)

    def mend_one(self, seat: int, key: str, v: int, how: str) -> None:
        eased = how == "heart" and v == 2
        self.set_cell(seat, key, 1 if eased else 0)
        self.ev("heal", s=seat, r=key, sev=int(v == 2), eased=int(eased))
        what = "turns a severe wound into a minor one" if eased else f"removes a {'severe ' if v == 2 else ''}wound"
        self.say(f"{self.name(seat)} {what}", seat)

    def op_flip(self, ctx: Ctx, n: int | str) -> None:
        seat = ctx["who"]
        cells = [(k, v) for k, v in self.wound_cells(seat) if v == 1]
        if n == "all" or len(cells) <= n:
            for k, _ in cells:
                self.flip_one(seat, k)
            return
        opts = self.wound_options(seat, cells)
        if len(opts) == 1:
            return self.c_flip({"r": opts[0][0]}, ctx, n)
        self.ask("row", seat, ("flip", ctx, n), rows=[k for k, _ in opts], why="flip", src=src_of(ctx))

    def c_flip(self, a: dict[str, Any], ctx: Ctx, n: int) -> None:
        self.flip_one(ctx["who"], a["r"])
        if n > 1:
            self.push([("flip", n - 1)], ctx)

    def flip_one(self, seat: int, key: str) -> None:
        self.set_cell(seat, key, 2)
        self.ev("wound", s=seat, r=key, sev=1, flip=1)
        self.say(f"A wound of {self.name(seat)} becomes severe", seat)

    def op_heal(self, ctx: Ctx, w: int | str, s: int | str) -> None:
        self.push([("mend", 99 if k == "all" else k, sev, "heal") for sev, k in ((1, w), (2, s)) if k], ctx)

    def fate_spaces(self, seat: int) -> list[str]:
        return [r for r in D.ROWS if self.P[seat]["rows"][r]["ff"] == 0]

    def fate_rows(self, seat: int) -> list[str]:
        """The rows of the sheet with a foul fate token beside them."""
        return [r for r in D.ROWS if self.P[seat]["rows"][r]["ff"]]

    def op_fate(self, ctx: Ctx, n: int, per: bool) -> None:
        n = n * (ctx.get("short", 1) if per else 1)
        if n <= 0:
            return
        seat = ctx["who"]
        if n > 1:
            self.push([("fate", n - 1, False)], ctx)
        spaces = self.fate_spaces(seat)
        if not spaces:
            self.say(f"{self.name(seat)} has no room for foul fate", seat)
            return self.add_vp(seat, -2)
        if len(spaces) == 1:
            return self.put_fate(seat, spaces[0])
        full = {k: ctx[k] for k in ("taken", "war") if k in ctx}  # why it comes to the sheet and not to a region
        self.ask("row", seat, ("fate_at", seat), rows=spaces, why="fate", src=src_of(ctx), **full)

    def c_fate_at(self, a: dict[str, Any], seat: int) -> None:
        self.put_fate(seat, a["r"])

    def put_fate(self, seat: int, row: str) -> None:
        self.P[seat]["rows"][row]["ff"] = 1
        self.ev("fate", s=seat, r=row)
        self.say(f"{self.name(seat)} suffers a foul fate", seat)

    def op_fate_row(self, ctx: Ctx, row: str, n: int) -> None:
        seat = ctx["who"]
        if self.P[seat]["rows"][row]["ff"] == 0:
            self.put_fate(seat, row)

    def op_fate_each(self, ctx: Ctx, who: str, n: int) -> None:
        seats = self.order_from(ctx["who"])
        if who == "others":
            seats = seats[1:]
        elif who == "region":
            seats = [s for s in seats if self.region(s) == self.region(ctx["who"])]
        for s in reversed(seats):
            self.push([("fate", n, False)], {**ctx, "who": s})

    def op_unfate(self, ctx: Ctx, n: int | str, where: str) -> None:
        seat = ctx["who"]
        if where == "sheet":
            rows = self.fate_rows(seat)
            if n == "all" or len(rows) <= n:
                for r in rows:
                    self.drop_fate(seat, r)
            else:
                self.lift_fate(ctx, ("again", n - 1))
        elif where == "region":
            self.clear_zone_fate(self.region(seat))
        elif where == "each_region":
            for reg in D.REGIONS:
                self.clear_zone_fate(reg)

    def drop_fate(self, seat: int, row: str) -> None:
        self.P[seat]["rows"][row]["ff"] = 0
        self.ev("unfate", s=seat, r=row)
        self.say(f"{self.name(seat)} removes a foul fate token", seat)

    def lift_fate(self, ctx: Ctx, then: tuple[Any, ...]) -> None:
        """The hero picks a foul fate token of their sheet to take off; `lf_<then[0]>(ctx, *rest)` goes on."""
        rows = self.fate_rows(ctx["who"])
        if len(rows) == 1:
            return self.c_lift({"r": rows[0]}, ctx, then)
        if rows:
            self.ask("row", ctx["who"], ("lift", ctx, then), rows=rows, why="unfate", src=src_of(ctx))

    def c_lift(self, a: dict[str, Any], ctx: Ctx, then: tuple[Any, ...]) -> None:
        self.drop_fate(ctx["who"], a["r"])
        getattr(self, "lf_" + then[0])(ctx, *then[1:])

    def lf_again(self, ctx: Ctx, n: int) -> None:
        if n:
            self.op_unfate(ctx, n, "sheet")

    def clear_zone_fate(self, reg: str) -> None:
        if self.Z[reg]["ff"]:
            self.Z[reg]["ff"] = 0
            self.ev("zff", reg=reg, on=0)
            self.say(f"The foul fate token leaves the {reg} region")

    def op_rfate(self, ctx: Ctx, where: str, n: int, able: bool = False) -> None:
        seat = ctx["who"]
        if where == "mine":
            return self.zone_fate(seat, self.region(seat))
        if where == "each":
            for reg in D.REGIONS:
                self.zone_fate(seat, reg)
            return
        if where == "each_free":
            for reg in D.REGIONS:
                if not self.Z[reg]["ff"]:
                    self.zone_fate(seat, reg)
            return
        regs = list(D.REGION_ADJ[self.region(seat)]) if where == "adj" else list(D.REGIONS)
        if able:  # "if able": only where the space is free
            regs = [r for r in regs if not self.Z[r]["ff"]]
            if not regs:
                return
        self.ask("region", seat, ("fate_in", seat), regions=regs, why="fate", src=src_of(ctx))

    def c_fate_in(self, a: dict[str, Any], seat: int) -> None:
        self.zone_fate(seat, a["r"])

    def zone_fate(self, seat: int, reg: str, war: bool = False) -> None:
        """The hero places a foul fate token in a region; where one lies already it lands on their own sheet, and the
        question where it goes says why (`taken`: the region, `war`: the war track brought it, else the card)."""
        if self.Z[reg]["ff"]:
            self.say(f"The {reg} region already has a foul fate token: this one goes to {self.name(seat)}", seat)
            why = {"src": self.source, "taken": reg, **({"war": 1} if war else {})}
            return self.push([("fate", 1, False)], self.ctx(seat, **why))
        self.Z[reg]["ff"] = 1
        self.ev("zff", reg=reg, on=1)
        self.say(f"A foul fate token appears in the {reg} region")

    def cu_fate_to_region(self, ctx: Ctx) -> None:
        self.lift_fate(ctx, ("to_region",))

    def lf_to_region(self, ctx: Ctx) -> None:
        regs = [r for r in D.REGIONS if not self.Z[r]["ff"]] or list(D.REGIONS)
        self.ask("region", ctx["who"], ("fate_in", ctx["who"]), regions=regs, why="fate", src=src_of(ctx))

    def cu_pull_fate(self, ctx: Ctx) -> None:
        mine = self.region(ctx["who"])
        src = [r for r in D.REGIONS if r != mine and self.Z[r]["ff"]]
        if not src or self.Z[mine]["ff"]:
            return
        if len(src) == 1:
            return self.c_pull_fate({"r": src[0]}, mine)
        self.ask("region", ctx["who"], ("pull_fate", mine), regions=src, why="pull", src=src_of(ctx))

    def c_pull_fate(self, a: dict[str, Any], mine: str) -> None:
        self.Z[a["r"]]["ff"] = 0
        self.Z[mine]["ff"] = 1
        self.ev("zff", reg=a["r"], on=0)
        self.ev("zff", reg=mine, on=1)
        self.say(f"A foul fate token moves from the {a['r']} region to the {mine} region")

    # ======================================================================================= draws
    def op_ffcard(self, ctx: Ctx, n: int) -> None:
        for _ in range(n):
            self.push([("ff_draw",)], ctx)

    def op_ff_draw(self, ctx: Ctx) -> None:
        cid = self.draw_from(self.ffdeck, self.ffdisc)
        if cid is None:
            return
        seat = ctx["who"]
        self.ev("ffcard", s=seat, card=cid)
        self.say(f'{self.name(seat)} draws the foul fate card "{C.FATE[cid]["title"]}"', seat)
        c2 = {"who": seat, "card": cid, "kept": False}
        self.push([("ff_end",)], c2)
        self.push(C.FATE[cid]["ops"], c2)

    def op_ff_end(self, ctx: Ctx) -> None:
        if not ctx.get("kept"):
            self.ffdisc.append(ctx["card"])

    def op_ff_token(self, ctx: Ctx, row: str) -> None:
        seat = ctx["who"]
        if ctx.get("ignore_ff"):
            return
        self.P[seat]["rows"][row]["ff"] = 0
        self.ev("unfate", s=seat, r=row, draw=1)
        self.say(f"{self.name(seat)} must draw a foul fate card first", seat)
        self.push([("ffcard", 1)], ctx)

    def op_gfcard(self, ctx: Ctx, n: int) -> None:
        seat = ctx["who"]
        for _ in range(n):
            blocked = self.held_of(seat, "unexpected_enemy")
            if blocked:
                self.discard_held(seat, blocked[0])
                self.say(f"{self.name(seat)}'s good fortune card is lost to the enemy", seat)
                continue
            cid = self.draw_from(self.gfdeck, self.gfdisc)
            if cid is None:
                continue
            self.P[seat]["gf"].append({"id": cid, "ch": None})
            self.ev("gfdraw", s=seat, card=cid)
            self.say(f"{self.name(seat)} draws a good fortune card", seat)

    def op_devcard(self, ctx: Ctx, n: int, keep: int) -> None:
        seat = ctx["who"]
        p = self.P[seat]
        ids = []
        for _ in range(n):
            cid = p["deck"].pop() if p["deck"] else None  # what a hero turns down goes under the deck: no discard pile
            if cid:
                ids.append(cid)
        if not ids:
            return
        if len(ids) <= keep:
            for cid in ids:
                self.enter_dev(seat, cid)
            return
        self.pick_cards(
            seat, ids, ("dev_keep", seat, keep), why="keep", count=keep, hold=ids, secret=True, src=src_of(ctx)
        )

    def c_dev_keep(self, a: dict[str, Any], seat: int, keep: int) -> None:
        cards = self._pd["cards"]
        cid = cards[a["i"]]
        rest = [c for c in cards if c != cid]
        self.enter_dev(seat, cid)
        if keep > 1:
            return self.pick_cards(
                seat,
                rest,
                ("dev_keep", seat, keep - 1),
                why="keep",
                count=keep - 1,
                hold=rest,
                secret=True,
                src=self._pd["src"],
            )
        for c in rest:
            self.P[seat]["deck"].insert(0, c)

    def enter_dev(self, seat: int, cid: str) -> None:
        card = C.DEV[cid]
        self.P[seat]["dev"].append({"id": cid, "ch": card["ch0"]})
        self.ev("dev", s=seat, card=cid)
        self.say(f'{self.name(seat)} adds "{card["title"]}" to their development cards', seat)

    def op_war(self, ctx: Ctx, n: int) -> None:
        for _ in range(n):
            self.advance_war()

    def advance_war(self) -> None:
        seat = self.active
        self.war = (self.war + 1) % 5
        kind = D.WAR_TRACK[self.war]
        reg = self.region(seat)
        self.ev("war", pos=self.war)
        if kind == "ff":
            self.say("The war track advances to a foul fate token")
            self.zone_fate(seat, reg, war=True)
        else:
            left = "" if self.mstack[kind] else ", but none is left"
            self.say(f"The war track advances to a {kind} monster{left}")
            self.put_monster(kind, reg, False)

    def put_monster(self, tier: str, reg: str, up: bool) -> bool:
        stack = self.mstack[tier]
        if not stack:
            return False
        cid = stack.pop()
        self.Z[reg]["mon"].append({"id": cid, "up": int(up)})
        self.ev("mon_in", reg=reg, tier=tier, up=int(up), card=cid if up else None)
        self.say(f"{self.mon_name(self.Z[reg]['mon'][-1])} appears in the {reg} region")
        return True

    def mon_name(self, m: dict[str, Any]) -> str:
        """What everybody may know of a monster token: its name when it lies face up, else its kind."""
        card = C.MONSTER[m["id"]]
        return card["title"] if m["up"] else f"A {card['tier']} monster"

    def op_delay(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        p = self.P[seat]
        if p["delayed"]:
            return
        if self.offer_stop_delay(seat, ctx):
            return
        self.set_delayed(seat)

    def set_delayed(self, seat: int) -> None:
        self.P[seat]["delayed"] = True
        self.ev("delay", s=seat)
        self.say(f"{self.name(seat)} is delayed and loses the next action", seat)

    def op_place(self, ctx: Ctx, tier: str, where: str, n: int, up: bool) -> None:
        seat = ctx["who"]
        mine = self.region(seat)
        if tier == "any":
            tiers = [t for t in D.TIERS if self.mstack[t]]
            if not tiers:
                return
            if len(tiers) > 1:
                opts = [{"ok": True, "label": f"Place a {t} {{en}}", "tier": t} for t in tiers]
                cont = ("place_tier", tiers, where, n, up, ctx)
                return self.ask("choose", seat, cont, opts=opts, why="kind", src=src_of(ctx))
            tier = tiers[0]
        if not self.mstack[tier]:  # none left: nothing to place, nothing to ask
            return self.say(f"No {tier} monster is left to place")
        if where == "mine":
            for _ in range(n):
                self.put_monster(tier, mine, up)
        elif where == "each":
            self.push([("spread", tier, list(D.REGIONS), up)] * n, ctx)
        elif where == "other":
            self.place_each_other(seat, tier, n, [], ctx)
        else:
            regs = list(D.REGION_ADJ[mine]) if where == "adj" else list(D.REGIONS)
            if n > 1:
                self.push([("place", tier, where, n - 1, up)], ctx)
            self.ask("region", seat, ("place_in", tier, up), regions=regs, why="monster", tier=tier, src=src_of(ctx))

    def c_place_tier(self, a: dict[str, Any], tiers: list[str], where: str, n: int, up: bool, ctx: Ctx) -> None:
        self.push([("place", tiers[a["i"]], where, n, up)], ctx)

    def c_place_in(self, a: dict[str, Any], tier: str, up: bool) -> None:
        self.put_monster(tier, a["r"], up)

    def place_each_other(self, seat: int, tier: str, n: int, used: list[str], ctx: Ctx) -> None:
        if n <= 0 or not self.mstack[tier]:
            return
        regs = [r for r in D.REGIONS if r not in used]
        cont = ("place_other", seat, tier, n, used, ctx)
        self.ask("region", seat, cont, regions=regs, why="monster", tier=tier, src=src_of(ctx))

    def c_place_other(self, a: dict[str, Any], seat: int, tier: str, n: int, used: list[str], ctx: Ctx) -> None:
        self.put_monster(tier, a["r"], False)
        self.place_each_other(seat, tier, n - 1, [*used, a["r"]], ctx)

    def op_spread(self, ctx: Ctx, tier: str, regs: list[str], up: bool) -> None:
        """One monster in each of the regions; when the stack runs short the hero picks which regions get one."""
        if len(self.mstack[tier]) >= len(regs):
            for reg in regs:
                self.put_monster(tier, reg, up)
        elif self.mstack[tier]:
            cont = ("spread", ctx, tier, regs, up)
            self.ask("region", ctx["who"], cont, regions=regs, why="monster", tier=tier, src=src_of(ctx))

    def c_spread(self, a: dict[str, Any], ctx: Ctx, tier: str, regs: list[str], up: bool) -> None:
        self.put_monster(tier, a["r"], up)
        self.op_spread(ctx, tier, [r for r in regs if r != a["r"]], up)

    def cu_place_short(self, ctx: Ctx, tier: str) -> None:
        self.op_place(ctx, tier, "mine", ctx.get("short", 1), False)

    def op_charge(self, ctx: Ctx, n: int, cards: int) -> None:
        seat = ctx["who"]
        p = self.P[seat]
        targets = [i for i, d in enumerate(p["dev"]) if C.DEV[d["id"]]["chargeable"] and d["ch"] < 3]
        if not targets:
            return
        if cards >= 99:
            for i in targets:
                self.add_charge(seat, i, n)
            return
        if len(targets) == 1:
            return self.add_charge(seat, targets[0], n)
        self.charge_ask(seat, n, cards, ctx, targets, cards > 1)

    def charge_ask(self, seat: int, n: int, cards: int, ctx: Ctx, idx: list[int], stop: bool) -> None:
        cont = ("charge_pick", seat, n, cards, ctx)
        self.pick_dev(seat, idx, cont, "charge", src_of(ctx), skip="No more markers" if stop else None)

    def c_charge_pick(self, a: dict[str, Any], seat: int, n: int, cards: int, ctx: Ctx) -> None:
        if a["t"] == "skip":
            return
        dev, idx = self.P[seat]["dev"], self._pd["idx"]
        i = idx[a["i"]]
        self.add_charge(seat, i, n)
        rest = [j for j in idx if j != i and dev[j]["ch"] < 3]
        if cards > 1 and rest:
            self.charge_ask(seat, n, cards - 1, ctx, rest, True)

    def add_charge(self, seat: int, i: int, n: int) -> None:
        d = self.P[seat]["dev"][i]
        n = min(3 - d["ch"], n)
        if n <= 0:
            return
        d["ch"] += n
        self.ev("charge", s=seat, card=d["id"], n=n)
        many = "a marker" if n == 1 else f"{n} markers"
        self.say(f'{self.name(seat)} puts {many} on "{C.DEV[d["id"]]["title"]}"', seat)

    def take_charge(self, seat: int, i: int, n: int) -> None:
        """Markers leave a development card without its effect."""
        d = self.P[seat]["dev"][i]
        n = min(n, d["ch"])
        if n <= 0:
            return
        d["ch"] -= n
        self.ev("charge", s=seat, card=d["id"], n=-n)
        self.say(f'"{C.DEV[d["id"]]["title"]}" loses {"a marker" if n == 1 else f"{n} markers"}', seat)

    def op_discard_inv(self, ctx: Ctx, n: int) -> None:
        seat = ctx["who"]
        mine = [h for h in self.P[seat]["held"] if h["id"] in C.INV]  # foul fate cards are not investigation cards
        if not mine:
            return
        if len(mine) == 1:
            return self.discard_held(seat, mine[0])
        self.ask(
            "cards",
            seat,
            ("discard_held", seat),
            cards=[h["id"] for h in mine],
            idx=[self.P[seat]["held"].index(h) for h in mine],
            why="discard",
            src=src_of(ctx),
        )

    def c_discard_held(self, a: dict[str, Any], seat: int) -> None:
        h = self.P[seat]["held"][self._pd["idx"][a["i"]]]
        self.discard_held(seat, h)

    def op_discard_dev(self, ctx: Ctx, n: int, first: str | None) -> None:
        seat = ctx["who"]
        p = self.P[seat]
        idx = list(range(len(p["dev"])))
        if first and p["hero"] == "triss":
            spells = [i for i in idx if C.DEV[p["dev"][i]["id"]]["trait"] == first]
            idx = spells or idx
        if not idx:
            return
        if len(idx) == 1:
            return self.lose_dev(seat, idx[0])
        self.pick_dev(seat, idx, ("lose_dev", seat), "discard", src_of(ctx))

    def c_lose_dev(self, a: dict[str, Any], seat: int) -> None:
        self.lose_dev(seat, self._pd["idx"][a["i"]])

    def lose_dev(self, seat: int, i: int) -> None:
        d = self.P[seat]["dev"].pop(i)
        self.P[seat]["deck"].insert(0, d["id"])  # a discarded development card goes under its deck
        self.ev("dev_out", s=seat, card=d["id"])
        self.say(f'{self.name(seat)} discards "{C.DEV[d["id"]]["title"]}"', seat)

    def op_discard_gf(self, ctx: Ctx, n: int) -> None:
        seat = ctx["who"]
        hand = self.P[seat]["gf"]
        if not hand:
            return
        if len(hand) == 1:
            return self.lose_gf(seat, 0)
        self.ask("cards", seat, ("lose_gf", seat), cards=[g["id"] for g in hand], why="discard", src=src_of(ctx))

    def c_lose_gf(self, a: dict[str, Any], seat: int) -> None:
        self.lose_gf(seat, a["i"])

    def lose_gf(self, seat: int, i: int) -> None:
        self.say(f'{self.name(seat)} discards "{C.GOOD[self.P[seat]["gf"][i]["id"]]["title"]}"', seat)
        self.discard_gf(seat, i)

    def discard_gf(self, seat: int, i: int) -> None:
        """The one way a good fortune card reaches the discard pile, whatever sent it there: others may react."""
        g = self.P[seat]["gf"].pop(i)
        self.gfdisc.append(g["id"])
        self.ev("gf_out", s=seat, card=g["id"])
        self.on_gf_discard(seat, g["id"])

    # ======================================================================================= goldfor, roll
    def op_goldfor(self, ctx: Ctx, n: int, mode: str, ops: tuple[Any, ...]) -> None:
        seat = ctx["who"]
        top = min(n, self.P[seat]["gold"])
        if top <= 0:
            return
        self.ask("count", seat, ("goldfor", seat, mode, ops, ctx), max=top, why="gold", src=src_of(ctx))

    def c_goldfor(self, a: dict[str, Any], seat: int, mode: str, ops: tuple[Any, ...], ctx: Ctx) -> None:
        k = a["n"]
        if not k:
            return
        self.add_gold(seat, -k)
        if mode == "each":
            for _ in range(k):
                self.push(ops, ctx)
        else:
            self.push([("roll", k, list(ops), [], [])], ctx)

    def roll_hero(self, seat: int) -> tuple[list[str], bool]:
        h = D.HEROES[self.P[seat]["hero"]]
        faces = [self.rng.choice(d) for d in h["dice"]]
        return faces, any(f in h["success"] for f in faces)

    def op_roll(self, ctx: Ctx, times: int, ok: list[Any], bad: list[Any], none: list[Any]) -> None:
        seat = ctx["who"]
        results = self.show_rolls(seat, times, src_of(ctx))
        frames = [ok if success else bad for success in results]
        if not any(results):
            frames.append(none)
        for ops in reversed(frames):
            self.push(ops, ctx)

    def show_rolls(self, seat: int, times: int, src: str | None) -> list[bool]:
        """Roll the hero dice `times` times for everybody to see; which of the rolls were successes."""
        results = []
        for _ in range(times):
            faces, success = self.roll_hero(seat)
            results.append(success)
            self.ev("roll", s=seat, faces=faces, ok=int(success), card=src)
        dice = "hero die" if len(faces) == 1 else "hero dice"
        out = ("success" if results[0] else "failure") if times == 1 else f"{sum(results)} of {times} succeed"
        what = f' for "{C.ALL[src]["title"]}"' if src else ""
        self.say(f"{self.name(seat)} rolls the {dice}{what}: {out}", seat)
        return results

    # ======================================================================================= investigation
    def deck_ask(self, seat: int, cont: tuple[Any, ...], ctx: Ctx) -> None:
        opts = [{"ok": bool(self.idecks[c] or self.idisc[c]), "label": f"Draw from the {{{c}}} deck"} for c in D.COLS]
        self.ask("choose", seat, cont, opts=opts, why="deck", src=src_of(ctx))

    def op_inv(self, ctx: Ctx, col: str | None, n: int, pick: int) -> None:
        seat = ctx["who"]
        if col is None:
            return self.deck_ask(seat, ("inv_deck", n, pick, ctx), ctx)
        self.draw_inv(seat, col, n, pick, ctx)

    def c_inv_deck(self, a: dict[str, Any], n: int, pick: int, ctx: Ctx) -> None:
        self.draw_inv(ctx["who"], D.COLS[a["i"]], n, pick, ctx)

    def draw_inv(self, seat: int, col: str, n: int, pick: int, ctx: Ctx) -> None:
        ids = []
        for _ in range(n):
            cid = self.draw_from(self.idecks[col], self.idisc[col])
            if cid:
                ids.append(cid)
        # the cards a hero chooses between are theirs to know; a card that will be resolved is open
        self.ev("invdraw", s=seat, cards=ids, n=len(ids), priv=int(bool(pick) and len(ids) > 1))
        if len(ids) > 1:
            self.say(f"{self.name(seat)} draws {len(ids)} {D.COL_NAMES[col]} investigation cards", seat)
        self.invdraw_done(seat, ids, pick, ctx)

    def invdraw_done(self, seat: int, ids: list[str], pick: int, ctx: Ctx) -> None:
        """Cards were drawn: Shani may bin the setbacks, then the cards are resolved (all, or the chosen one)."""
        ctx = {**ctx, "drawn": ids, "pick": pick}
        if any(C.INV[c]["setback"] for c in ids) and self.abilities(seat, "invdraw", ctx):
            self.push([("resolve_drawn",)], ctx)
            return self.push([("hook", "invdraw")], ctx)
        self.resolve_drawn(ctx)

    def op_resolve_drawn(self, ctx: Ctx) -> None:
        self.resolve_drawn(ctx)

    def resolve_drawn(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        ids = [c for c in ctx["drawn"] if c not in ctx.get("binned", ())]
        for c in ctx.get("binned", ()):
            self.idisc[C.INV[c]["col"]].append(c)
            self.ev("inv_out", s=seat, card=c)
            self.say(f'{self.name(seat)} discards "{C.INV[c]["title"]}"', seat)
        for _ in range(ctx.get("redraw", 0)):  # Shani: a new card for each one she binned, from a deck of your choice
            self.push([("inv", None, 1, 0)], self.ctx(seat, src=self.source))
        if not ids:
            return
        if ctx.get("pick") and len(ids) > 1:
            return self.pick_cards(seat, ids, ("inv_pick", seat, ids), why="resolve", hold=ids, src=src_of(ctx))
        for cid in reversed(ids):
            self.push([("resolve_inv", cid)], ctx)

    def c_inv_pick(self, a: dict[str, Any], seat: int, ids: list[str]) -> None:
        cid = ids[a["i"]]
        for o in ids:
            if o != cid:
                self.idisc[C.INV[o]["col"]].append(o)
                self.ev("inv_out", s=seat, card=o)
        self.push([("resolve_inv", cid)], self.ctx(seat))

    def op_resolve_inv(self, ctx: Ctx, cid: str) -> None:
        seat = ctx["who"]
        card = C.INV[cid]
        self.ev("invcard", s=seat, card=cid)
        self.say(f'{self.name(seat)} resolves "{card["title"]}"' + (" (setback)" if card["setback"] else ""), seat)
        c2 = {"who": seat, "card": cid, "kept": False}
        self.push([("inv_end",)], c2)
        self.push(card["ops"], c2)

    def op_inv_end(self, ctx: Ctx) -> None:
        if not ctx.get("kept"):
            cid = ctx["card"]
            self.idisc[C.INV[cid]["col"]].append(cid)
            self.ev("inv_out", s=ctx["who"], card=cid)

    def op_reveal(self, ctx: Ctx, col: str | None, n: int, setbacks: str) -> None:
        seat = ctx["who"]
        if col is None:
            return self.deck_ask(seat, ("reveal_deck", n, setbacks, ctx), ctx)
        self.reveal_cards(seat, col, n, setbacks, ctx)

    def c_reveal_deck(self, a: dict[str, Any], n: int, setbacks: str, ctx: Ctx) -> None:
        self.reveal_cards(ctx["who"], D.COLS[a["i"]], n, setbacks, ctx)

    def reveal_cards(self, seat: int, col: str, n: int, setbacks: str, ctx: Ctx) -> None:
        ids = []
        for _ in range(n):
            cid = self.draw_from(self.idecks[col], self.idisc[col])
            if cid:
                ids.append(cid)
        if not ids:
            return
        self.ev("invdraw", s=seat, cards=ids, n=len(ids), reveal=1)
        self.say(f"{self.name(seat)} reveals {len(ids)} cards of the {D.COL_NAMES[col]} investigation deck", seat)
        cont = ("reveal_pick", seat, ids, setbacks, src_of(ctx))
        self.pick_cards(seat, ids, cont, why="resolve", hold=ids, src=src_of(ctx))

    def c_reveal_pick(self, a: dict[str, Any], seat: int, ids: list[str], setbacks: str, src: str | None) -> None:
        chosen = ids[a["i"]]
        rest = [c for c in ids if c != chosen]
        sb = [c for c in rest if C.INV[c]["setback"]]
        ctx = self.ctx(seat, src=src)
        self.push([("reveal_rest", rest, sb, setbacks)], ctx)
        self.push([("resolve_inv", chosen)], ctx)

    def op_reveal_rest(self, ctx: Ctx, rest: list[str], sb: list[str], setbacks: str) -> None:
        seat = ctx["who"]
        keepers = sb if setbacks == "all" else []
        if setbacks == "one" and sb:
            if len(sb) == 1:
                keepers = sb
            else:
                for c in rest:
                    if c not in sb:
                        self.idisc[C.INV[c]["col"]].append(c)
                return self.pick_cards(seat, sb, ("reveal_one", seat, sb), why="setback", hold=sb, src=src_of(ctx))
        for c in rest:
            if c not in keepers:
                self.idisc[C.INV[c]["col"]].append(c)
        for c in reversed(keepers):
            self.push([("resolve_inv", c)], ctx)

    def c_reveal_one(self, a: dict[str, Any], seat: int, sb: list[str]) -> None:
        chosen = sb[a["i"]]
        for c in sb:
            if c != chosen:
                self.idisc[C.INV[c]["col"]].append(c)
        self.push([("resolve_inv", chosen)], self.ctx(seat))

    # ======================================================================================= tasks and kept cards
    def is_vi(self, h: dict[str, Any]) -> bool:
        return h["id"] in C.INV and C.INV[h["id"]]["trait"] == C.VI

    def op_task(self, ctx: Ctx, kind: str, arg: Any, reward: tuple[Any, ...]) -> None:
        ctx["kept"] = True
        self.P[ctx["who"]]["held"].append(
            {"id": ctx["card"], "kind": "task", "task": [kind, arg, list(reward)], "hk": None, "ch": 0}
        )
        self.kept(ctx)

    def op_keep_trait(self, ctx: Ctx) -> None:
        ctx["kept"] = True
        self.P[ctx["who"]]["held"].append({"id": ctx["card"], "kind": "trait", "hk": None, "ch": 0})
        self.kept(ctx)

    def op_hold(self, ctx: Ctx, kind: str, ops: tuple[Any, ...] = ()) -> None:
        ctx["kept"] = True
        self.P[ctx["who"]]["held"].append({"id": ctx["card"], "kind": "hold", "hk": kind, "ch": 0})
        self.kept(ctx)

    def kept(self, ctx: Ctx) -> None:
        self.ev("held_in", s=ctx["who"], card=ctx["card"])
        self.say(f'{self.name(ctx["who"])} keeps "{C.ALL[ctx["card"]]["title"]}"', ctx["who"])

    def op_dvi(self, ctx: Ctx, n: int) -> None:
        seat = ctx["who"]
        vis = [h for h in self.P[seat]["held"] if self.is_vi(h)]
        self.discard_vi_n(seat, ctx, n, vis)

    def discard_vi_n(self, seat: int, ctx: Ctx, n: int, vis: list[dict[str, Any]]) -> None:
        if n <= 0:
            return
        if len(vis) <= n:
            for h in vis[:n]:
                self.discard_held(seat, h)
            ctx["discarded"] = ctx.get("discarded", 0) + min(n, len(vis))
            return
        self.ask(
            "cards", seat, ("dvi_pick", seat, n, ctx), cards=[h["id"] for h in vis], why="discard", src=src_of(ctx)
        )

    def c_dvi_pick(self, a: dict[str, Any], seat: int, n: int, ctx: Ctx) -> None:
        vis = [h for h in self.P[seat]["held"] if self.is_vi(h)]
        self.discard_held(seat, vis[a["i"]])
        ctx["discarded"] = ctx.get("discarded", 0) + 1
        rest = [h for h in self.P[seat]["held"] if self.is_vi(h)]
        if n > 1 and rest:
            self.discard_vi_n(seat, ctx, n - 1, rest)

    def task_ready(self, seat: int, h: dict[str, Any]) -> bool:
        if h["kind"] != "task":
            return False
        kind, arg, _ = h["task"]
        if kind == "go":
            return self.P[seat]["loc"] == arg
        if kind == "discard_vi":
            return any(self.is_vi(o) and o is not h for o in self.P[seat]["held"])
        return False

    def retire_task(self, seat: int, h: dict[str, Any]) -> None:
        """A task is done: its card goes away, unless it has a trait (then it stays, for the trait)."""
        self.ev("task", s=seat, card=h["id"])
        if C.INV[h["id"]]["trait"]:
            h["kind"] = "trait"
            h.pop("task", None)
        else:
            self.discard_held(seat, h, tell=False)

    def do_task(self, seat: int, i: int) -> None:
        p = self.P[seat]
        h = p["held"][i]
        kind, arg, reward = h["task"]
        self.say(f'{self.name(seat)} completes the task "{C.INV[h["id"]]["title"]}"', seat)
        ctx = self.ctx(seat, card=h["id"])
        vis = [o for o in p["held"] if self.is_vi(o) and o is not h]
        self.retire_task(seat, h)
        if kind == "discard_vi":
            if arg == "one":
                self.push(reward, ctx)
                return self.discard_vi_n(seat, ctx, 1, vis)
            return self.ask(
                "count",
                seat,
                ("task_vi", seat, tuple(reward), ctx, h["id"]),
                min=1,
                max=len(vis),
                why="vi",
                src=h["id"],
            )
        self.push(reward, ctx)

    def c_task_vi(self, a: dict[str, Any], seat: int, reward: tuple[Any, ...], ctx: Ctx, own: str) -> None:
        vis = [h for h in self.P[seat]["held"] if self.is_vi(h) and h["id"] != own]
        self.push(reward, ctx)  # the reward follows the discards (it counts them)
        self.discard_vi_n(seat, ctx, max(1, a["n"]), vis)

    def tasks_of(self, seat: int) -> list[str]:
        """The unfinished tasks a hero holds: noted when an action or a battle begins (see `task_trigger`)."""
        return [h["id"] for h in self.P[seat]["held"] if h["kind"] == "task"]

    def task_trigger(self, seat: int, kind: str, arg: Any, known: list[str]) -> None:
        """An action was performed or a monster defeated: finish every matching task the hero held when it began
        (`known`). A card drawn by the very action it asks for waits for the next one."""
        held = [h for h in self.P[seat]["held"] if h["kind"] == "task" and h["task"][0] == kind and h["id"] in known]
        for h in reversed(held):
            _k, a, reward = h["task"]
            if kind == "defeat" and a not in ("any", arg):
                continue
            if kind == "act":
                row, cost = a
                if row != arg or (cost and not self.can_pay(seat, cost)):
                    continue
                if cost:
                    self.push([("task_offer", h["id"], cost, tuple(reward))], self.ctx(seat))
                    continue
            self.say(f'{self.name(seat)} completes the task "{C.INV[h["id"]]["title"]}"', seat)
            self.retire_task(seat, h)
            self.push(reward, self.ctx(seat, card=h["id"]))

    def op_task_offer(self, ctx: Ctx, cid: str, cost: dict[str, int], reward: tuple[Any, ...]) -> None:
        seat = ctx["who"]
        if not self.can_pay(seat, cost) or not any(x["id"] == cid for x in self.P[seat]["held"]):
            return
        title = C.INV[cid]["title"]
        opts = [
            {"ok": True, "label": f'Do "{title}": spend {self.label([("spend", cost)])[6:]}'},
            {"ok": True, "label": "Not now"},
        ]
        self.ask("choose", seat, ("task_act", seat, cid, cost, reward), opts=opts, src=cid)

    def c_task_act(self, a: dict[str, Any], seat: int, cid: str, cost: dict[str, int], reward: tuple[Any, ...]) -> None:
        if a["i"] == 1:
            return
        h = next((x for x in self.P[seat]["held"] if x["id"] == cid), None)
        if h is None:
            return
        self.say(f'{self.name(seat)} completes the task "{C.INV[cid]["title"]}"', seat)
        self.retire_task(seat, h)
        self.push(reward, self.ctx(seat, card=cid))
        self.push([("spend", cost)], self.ctx(seat, src=cid))

    # ============================================================================ hooks (abilities and held cards)
    def op_hook(self, ctx: Ctx, when: str) -> None:
        """Offer the usable abilities of that moment to the hero (they pick one, or skip)."""
        seat = ctx["who"]
        used = ctx.setdefault("usedab", [])
        ab = [
            x for x in self.abilities(seat, when, ctx) if [x["src"], x["i"], x["a"]] not in used
        ]  # each card once per moment
        if ab:
            opts = [*self.ability_opts(seat, ab), {"ok": True, "label": "Skip"}]
            self.ask("choose", seat, ("hook", when, ab, ctx), opts=opts, why="ability", src=None)

    def c_hook(self, a: dict[str, Any], when: str, ab: list[dict[str, Any]], ctx: Ctx) -> None:
        if a["i"] >= len(ab):
            return
        x = ab[a["i"]]
        ctx.setdefault("usedab", []).append([x["src"], x["i"], x["a"]])
        self.push([("hook", when)], ctx)
        self.use_ability(ctx["who"], x, ctx)

    def op_fire(self, ctx: Ctx, name: str) -> None:
        if name == "complete":
            self.push([("hook", "complete")], ctx)

    def on_gf_discard(self, seat: int, cid: str) -> None:
        """Another hero discarded a good fortune card: a Friend with a marker (Carmen) may take it."""
        for o in self.order_from(seat)[1:]:
            if any(d["id"] == "XPDC_7" and d["ch"] > 0 for d in self.P[o]["dev"]):
                self.push([("carmen_offer", cid)], {"who": o})

    def op_carmen_offer(self, ctx: Ctx, cid: str) -> None:
        o = ctx["who"]
        if cid in self.gfdisc and any(d["id"] == "XPDC_7" and d["ch"] > 0 for d in self.P[o]["dev"]):
            opts = [
                {"ok": True, "label": f'Take "{C.GOOD[cid]["title"]}": spend a {{ch}} from Carmen'},
                {"ok": True, "label": "Leave it"},
            ]
            self.ask("choose", o, ("carmen", o, cid), opts=opts, why="ability", src="XPDC_7")

    def c_carmen(self, a: dict[str, Any], o: int, cid: str) -> None:
        d = next((x for x in self.P[o]["dev"] if x["id"] == "XPDC_7"), None)
        if a["i"] or d is None or d["ch"] <= 0 or cid not in self.gfdisc:
            return
        d["ch"] -= 1
        self.gfdisc.remove(cid)
        self.P[o]["gf"].append({"id": cid, "ch": None})
        self.ev("charge", s=o, card="XPDC_7", n=-1)
        self.ev("gfdraw", s=o, card=cid)
        self.say(f'{self.name(o)} takes "{C.GOOD[cid]["title"]}" with the help of Carmen', o)

    # ======================================================================================= the quests
    def op_main_vp(self, ctx: Ctx) -> None:
        """The quest is complete here and now: whatever reacts to that does so before the consequences."""
        self.add_vp(ctx["who"], C.QUEST[ctx["qid"]]["vp"])
        self.quest_event(ctx["who"], "main")

    def op_main_cons(self, ctx: Ctx) -> None:
        self.push(C.QUEST[ctx["qid"]]["cons"], ctx)

    def op_main_end(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        p = self.P[seat]
        p["done"].append(ctx["qid"])
        p["quest"] = None
        self.ev("main_done", s=seat, card=ctx["qid"])
        if len(p["done"]) >= self.goal:
            return self._trigger_end(seat)
        self.quest_draw(seat, self.ctx(seat))

    def quest_draw(self, seat: int, ctx: Ctx, first: bool = False) -> None:
        p = self.P[seat]
        ctx = {**ctx, "qextra": 0}
        decks = [C.COL_DECK[c] for c in D.HEROES[p["hero"]]["quest"]]
        live = [k for k in decks if self.qdeck[k] or self.qdisc[k]] or decks[:1]  # an empty deck gets its discards back
        if len(live) == 1:
            return self.quest_draw_from(seat, live[0], ctx, first)
        opts = [{"ok": True, "label": f"Draw from the {{{C.DECK_COL[k]}}} quest deck"} for k in live]
        self.ask("choose", seat, ("quest_deck", seat, live, ctx, first), opts=opts, why="qdeck")

    def c_quest_deck(self, a: dict[str, Any], seat: int, live: list[str], ctx: Ctx, first: bool) -> None:
        self.quest_draw_from(seat, live[a["i"]], ctx, first)

    def quest_draw_from(self, seat: int, deck: str, ctx: Ctx, first: bool) -> None:
        ctx = {**ctx, "deck": deck}
        self.push([("quest_cards",)], ctx)
        if not first:
            self.push([("hook", "quests")], ctx)

    def op_quest_cards(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        deck, disc = self.qdeck[ctx["deck"]], self.qdisc[ctx["deck"]]
        ids = [c for _ in range(2 + ctx.get("qextra", 0)) if (c := self.draw_from(deck, disc))]
        if not ids:
            return
        self.ev("questdraw", s=seat, n=len(ids))
        if len(ids) == 1:
            return self.take_quest(seat, ids[0], [], ctx["deck"])
        self.pick_cards(seat, ids, ("quest_pick", seat, ids, ctx["deck"]), why="quest", hold=ids, secret=True, src=None)

    def c_quest_pick(self, a: dict[str, Any], seat: int, ids: list[str], deck: str) -> None:
        chosen = ids[a["i"]]
        self.take_quest(seat, chosen, [c for c in ids if c != chosen], deck)

    def take_quest(self, seat: int, cid: str, rest: list[str], deck: str) -> None:
        self.qdisc[deck].extend(rest)
        self.P[seat]["quest"] = {"id": cid, "sq": [0, 0], "sup": 0}
        self.ev("quest", s=seat, card=cid)
        self.say(f'{self.name(seat)} takes the quest "{C.QUEST[cid]["title"]}"', seat)

    def cu_quest_extra(self, ctx: Ctx, n: int) -> None:
        ctx["qextra"] = ctx.get("qextra", 0) + n

    # ======================================================================================= obstacles
    def op_encounter(self, ctx: Ctx) -> None:
        self.push([("enc_pick",)], ctx)
        self.push([("hook", "encounter")], ctx)

    def op_enc_pick(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        reg = self.region(seat)
        z = self.Z[reg]
        if not z["ff"] and not z["mon"]:
            self.say(f"No obstacle in the {reg} region: the war advances")
            return self.advance_war()
        opts: list[tuple[str, int]] = []
        if z["ff"] and not ctx.get("ign_ff") and not ctx.get("ign_all"):
            opts.append(("ff", 0))
        if not ctx.get("ign_mon") and not ctx.get("ign_all"):
            opts += [("mon", i) for i in range(len(z["mon"]))]
        if not opts:
            self.say(f"{self.name(seat)} slips past every obstacle", seat)
            return
        self.meet_one(seat, reg, opts)

    def meet_one(self, seat: int, reg: str, opts: list[tuple[str, int]]) -> None:
        """The hero faces one of these obstacles of the region, their choice when they differ."""
        z = self.Z[reg]
        opts = self.distinct(z, opts)
        if len(opts) == 1:
            return self.meet(seat, reg, opts[0])
        shown = [self.opt_shown(z, o) for o in opts]
        self.ask("choose", seat, ("meet", seat, reg, opts), opts=shown, why="obstacle", src=None)

    def distinct(self, z: dict[str, Any], opts: list[tuple[str, int]]) -> list[tuple[str, int]]:
        """The obstacles a hero can tell apart: face-down monsters of one kind are alike."""
        alike: dict[Any, tuple[str, int]] = {}
        for o in opts:
            alike.setdefault(self.opt_sig(z, o), o)
        return list(alike.values())

    def opt_sig(self, z: dict[str, Any], o: tuple[str, int]) -> Any:
        if o[0] == "ff":
            return "ff"
        m = z["mon"][o[1]]
        return (C.MONSTER[m["id"]]["tier"], m["id"] if m["up"] else None)

    def opt_shown(self, z: dict[str, Any], o: tuple[str, int]) -> dict[str, Any]:
        """An obstacle as an option: its name and, for a monster lying face up, its card (the client shows the rest)."""
        if o[0] == "ff":
            return {"ok": True, "label": "The foul fate token", "ff": 1}
        m = z["mon"][o[1]]
        if m["up"]:
            return {"ok": True, "label": self.mon_name(m), "mon": m["id"]}
        return {"ok": True, "label": f"{self.mon_name(m)} (face down)", "mon": None, "tier": C.MONSTER[m["id"]]["tier"]}

    def c_meet(self, a: dict[str, Any], seat: int, reg: str, opts: list[Any]) -> None:
        self.meet(seat, reg, tuple(opts[a["i"]]))

    def meet(self, seat: int, reg: str, o: tuple[str, int]) -> None:
        z = self.Z[reg]
        if o[0] == "ff":
            z["ff"] = 0
            self.ev("zff", reg=reg, on=0)
            self.say(f"{self.name(seat)} meets the foul fate in the {reg} region", seat)
            return self.push([("ffcard", 1)], self.ctx(seat))
        m = z["mon"][o[1]]
        card = C.MONSTER[m["id"]]
        m["up"] = 1
        self.ev("mon_flip", reg=reg, i=o[1], card=m["id"])
        self.say(f"{self.name(seat)} fights {card['title']}", seat)
        self.start_battle(
            seat,
            {"att": card["att"], "def": card["def"], "sp": card["sp"]},
            card["clauses"],
            token=(reg, o[1], m["id"]),
            title=card["title"],
        )

    def cu_monster_move(self, ctx: Ctx) -> None:
        bt = self.bt
        if bt and bt.get("token"):
            bt["flee"] = True

    def pick_obstacle(self, ctx: Ctx, reg: str, then: str, ff: bool = True) -> None:
        """`po_<then>(ctx, reg, obstacle)` for the obstacle of the region the hero picks (no question when all of them
        are alike). An obstacle is ("ff", 0) or ("mon", index)."""
        z = self.Z[reg]
        opts = [("ff", 0)] if ff and z["ff"] else []
        opts = self.distinct(z, opts + [("mon", i) for i in range(len(z["mon"]))])
        if len(opts) == 1:
            return self.c_obstacle({"i": 0}, ctx, reg, then, opts)
        if opts:
            shown = [self.opt_shown(z, o) for o in opts]
            cont = ("obstacle", ctx, reg, then, opts)
            self.ask("choose", ctx["who"], cont, opts=shown, why="which", src=src_of(ctx))

    def c_obstacle(self, a: dict[str, Any], ctx: Ctx, reg: str, then: str, opts: list[Any]) -> None:
        getattr(self, "po_" + then)(ctx, reg, tuple(opts[a["i"]]))

    def po_remove(self, ctx: Ctx, reg: str, o: tuple[str, int]) -> None:
        if o[0] == "ff":
            self.clear_zone_fate(reg)
        else:
            self.say(f"{self.mon_name(self.Z[reg]['mon'][o[1]])} leaves the {reg} region")
            self.discard_token(reg, o[1])

    def cu_remove_enemy(self, ctx: Ctx) -> None:
        regs = [r for r in D.REGIONS if self.Z[r]["mon"]]
        if regs:
            self.ask("region", ctx["who"], ("remove_enemy_in", ctx), regions=regs, why="remove", src=src_of(ctx))

    def c_remove_enemy_in(self, a: dict[str, Any], ctx: Ctx) -> None:
        self.pick_obstacle(ctx, a["r"], "remove", ff=False)

    def discard_token(self, reg: str, i: int) -> None:
        m = self.Z[reg]["mon"].pop(i)
        self.mstack[C.MONSTER[m["id"]]["tier"]].insert(0, m["id"])
        self.ev("mon_out", reg=reg, i=i)

    # ======================================================================================= actions
    def do_action(self, seat: int, row: str) -> None:
        p = self.P[seat]
        cell = p["rows"][row]
        t = self.turn
        cell["tok"] = 1
        t["acts"].append(row)
        t["n"] += 1
        self.ev("action", s=seat, r=row)
        name = D.HEROES[p["hero"]]["special"] if row == "special" else row
        self.say(f"{self.name(seat)} takes the {name} action", seat)
        ctx = self.ctx(seat, row=row, tasks=self.tasks_of(seat))
        ops: list[Any] = []
        if cell["ff"]:
            ops += [("hook", "action"), ("ff_token", row)]
        ops += [("a_" + row,), ("after_act", row)]
        self.push(ops, ctx)

    def op_after_act(self, ctx: Ctx, row: str) -> None:
        seat = ctx["who"]
        self.task_trigger(seat, "act", row, ctx["tasks"])
        if row == "travel" and ctx.get("routes", 0) >= 2:
            self.task_trigger(seat, "act", "travel2", ctx["tasks"])

    def op_a_rest(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        for h in self.held_of(seat, "restless"):
            self.discard_held(seat, h)
            self.say(f"{self.name(seat)} cannot rest: restless nights", seat)
            return
        self.push([("mend", 2, 0, "rest"), ("hook", "rest")], ctx)

    def op_a_develop(self, ctx: Ctx) -> None:
        self.push([("held_develop",)], ctx)
        self.push([("devcard", 2, 1)], ctx)

    def op_held_develop(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        for h in self.held_of(seat, "breakthrough"):
            if self.show_rolls(seat, 1, h["id"])[0]:
                h["ch"] += 1
                self.ev("held_ch", s=seat, card=h["id"], n=h["ch"])
            if h["ch"] >= 2:
                self.discard_held(seat, h)
                self.push([("lead", ("b", "b"))], self.ctx(seat, src=h["id"]))

    def op_a_investigate(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        ctx = {**ctx, "inv_extra": 0, "inv_pick": 0}
        self.push([("inv_go",)], ctx)
        self.push([("hook", "investigate")], ctx)
        self.deck_ask(seat, ("act_inv_deck", ctx), ctx)

    def c_act_inv_deck(self, a: dict[str, Any], ctx: Ctx) -> None:
        ctx["col"] = D.COLS[a["i"]]

    def op_inv_go(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        n = 1 + ctx.get("inv_extra", 0)
        pick = 1 if ctx.get("inv_extra") and not ctx.get("inv_all") else 0
        self.draw_inv(seat, ctx["col"], n, pick, {"who": seat})

    def op_a_special(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        p = self.P[seat]
        hero = p["hero"]
        if hero == "geralt":
            for d in p["dev"]:
                if C.DEV[d["id"]]["trait"] == "Potion":
                    self.add_charge(seat, p["dev"].index(d), 1)
        elif hero == "triss":
            spells = [i for i, d in enumerate(p["dev"]) if C.DEV[d["id"]]["trait"] == "Spell" and d["ch"] < 3]
            extra = 1 if any(d["id"] == "XPTC_11" for d in p["dev"]) else 0
            if spells:
                if len(spells) == 1:
                    self.add_charge(seat, spells[0], 1 + extra)
                else:
                    self.pick_dev(seat, spells, ("prepare", seat, 1 + extra), "charge", None)
        elif hero == "dandelion":
            if any(d["id"] == "XPDC_8" for d in p["dev"]):
                return self.ask(
                    "choose",
                    seat,
                    ("sing", seat),
                    opts=[{"ok": True, "label": "Receive 2{gold}"}, {"ok": True, "label": "Receive {b}"}],
                    why="sing",
                )
            self.add_gold(seat, 2)
        elif hero == "yarpen":
            self.push([("command", 2)], ctx)

    def c_prepare(self, a: dict[str, Any], seat: int, n: int) -> None:
        self.add_charge(seat, self._pd["idx"][a["i"]], n)

    def c_sing(self, a: dict[str, Any], seat: int) -> None:
        if a["i"] == 0:
            self.add_gold(seat, 2)
        else:
            self.add_lead(seat, "b", 1)

    def op_command(self, ctx: Ctx, n: int) -> None:
        ctx = {**ctx, "cmd": n, "used": []}
        self.push([("command_pick",)], ctx)
        self.push([("hook", "command")], ctx)

    def op_command_pick(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        n = ctx["cmd"]
        used = ctx["used"]
        comp = [c for c in self.P[seat]["comp"] if c not in used or ctx.get("repeat")]
        if len(used) >= n or not comp:
            return
        self.pick_cards(seat, comp, ("command_do", seat, comp, ctx), why="companion", src=None)

    def c_command_do(self, a: dict[str, Any], seat: int, comp: list[str], ctx: Ctx) -> None:
        cid = comp[a["i"]]
        ctx["used"].append(cid)
        self.say(f"{self.name(seat)} calls on {C.COMPANION[cid]['title']}", seat)
        self.push([("command_pick",)], ctx)
        self.push(C.COMPANION[cid]["ops"], self.ctx(seat, card=cid))

    def cu_banner(self, ctx: Ctx) -> None:
        ctx["cmd"] = ctx.get("cmd", 2) + 1
        ctx["repeat"] = True

    # -- travel
    def op_a_travel(self, ctx: Ctx) -> None:
        ctx.update(maxr=2, routes=0)
        self.push([("trav_post",)], ctx)
        self.push([("trav_move",)], ctx)
        self.push([("trav_offers",)], ctx)
        self.push([("trav_pre",)], ctx)

    def op_trav_pre(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        for h in self.held_of(seat, "dangerous_travel"):
            self.discard_held(seat, h)
            self.push(C.INV[h["id"]]["ops"][0][2], {**ctx, "card": h["id"]})

    def op_trav_offers(self, ctx: Ctx) -> None:
        if not self.turn["flags"].get("nomove"):  # the road is closed: a card for the journey would be wasted
            self.push([("hook", "travel")], ctx)

    def cu_no_move(self, ctx: Ctx) -> None:
        self.turn["flags"]["nomove"] = True

    def cu_teleport(self, ctx: Ctx) -> None:
        """One or two routes more than the action's own one or two; the war track advances once they are travelled. Only
        the action's own second route draws attention (the publisher's answer, see CLAUDE.md): `move_prompt`."""
        ctx["maxr"] = ctx.get("maxr", 2) + 2
        ctx["tele"] = True

    def cu_dryads(self, ctx: Ctx) -> None:
        ctx["anywhere"] = True

    def op_trav_move(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        if self.turn["flags"].pop("nomove", False):
            return self.say(f"{self.name(seat)} cannot move", seat)
        minr = 2 if ctx.get("tele") else 1  # the marker paid for at least one route more
        self.move_prompt(seat, ctx, ctx.get("maxr", 2), anywhere=ctx.get("anywhere", False), action=True, minr=minr)

    def move_prompt(
        self,
        seat: int,
        ctx: Ctx,
        maxr: int,
        anywhere: bool = False,
        action: bool = False,
        minr: int = 1,
    ) -> None:
        """Where to? The prompt says what kind of journey it is, because only a travel action gives leads and draws
        attention on two routes (`action`), and what else it brings (`war`: Teleportation). Of an option's `n` routes
        the spell adds `add`, as many as it can, so that the second route of the action itself is the last resort."""
        p = self.P[seat]
        opts = []
        if anywhere:
            opts = [{"to": loc, "n": 1, "gold": 0, "add": 0} for loc in D.LOCS if loc != p["loc"]]
        else:
            best: dict[str, int] = {}  # one way to a place: the shortest; a longer one only if it costs less gold
            for (to, n), g in sorted(D.paths(p["loc"], maxr).items(), key=lambda kv: (kv[0][1], kv[0][0])):
                if minr <= n and g <= p["gold"] and g < best.get(to, g + 1):
                    best[to] = g
                    opts.append({"to": to, "n": n, "gold": g, "add": min(2, n - 1) if ctx.get("tele") else 0})
        if not opts:
            return
        war = bool(action and ctx.get("tele"))
        cont = ("go", seat, action, ctx)
        self.ask("move", seat, cont, opts=opts, action=action, anywhere=anywhere, war=war, src=src_of(ctx))

    def c_go(self, a: dict[str, Any], seat: int, action: bool, ctx: Ctx) -> None:
        p = self.P[seat]
        way = next(o for o in self._pd["opts"] if o["to"] == a["to"] and o["n"] == a["n"])
        if way["gold"]:
            self.add_gold(seat, -way["gold"])
        origin = p["loc"]
        p["loc"] = a["to"]
        ctx["routes"] = a["n"]
        self.ev("move", s=seat, a=origin, b=a["to"], n=a["n"])
        self.say(f"{self.name(seat)} travels to {a['to']}", seat)
        if action and a["n"] - way["add"] >= 2:  # the card comes after the leads of the destination
            self.say(f"{self.name(seat)} drew attention on the road", seat)
            self.push([("ffcard", 1)], ctx)
        if action and ctx.get("tele"):
            self.push([("war", 1)], ctx)  # after the journey: the obstacle waits where it ended
        self.arrive(seat, ctx, leads=action)

    def arrive(self, seat: int, ctx: Ctx, leads: bool = True) -> None:
        _reg, slots, heal = D.LOCS[self.P[seat]["loc"]]
        if slots and leads:  # leads are for moving in a travel action only
            self.push([("lead", tuple(slots))], self.ctx(seat, at=self.P[seat]["loc"]))
        if heal:
            self.push([("mend", 1, 0, "heart")], self.ctx(seat))

    def op_goto(self, ctx: Ctx, loc: str) -> None:
        seat = ctx["who"]
        a = self.P[seat]["loc"]
        self.P[seat]["loc"] = loc
        self.ev("move", s=seat, a=a, b=loc, n=1)
        self.say(f"{self.name(seat)} is taken to {loc}", seat)

    def op_travel(self, ctx: Ctx, routes: tuple[int, ...]) -> None:
        self.move_prompt(ctx["who"], ctx, max(routes))

    def op_trav_post(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        for h in self.held_of(seat, "hide_seek"):
            if self.show_rolls(seat, 1, h["id"])[0]:
                self.discard_held(seat, h)
                self.push([("lead", ("p", "p"))], self.ctx(seat, src=h["id"]))
        for h in self.held_of(seat, "urgent_pursuit"):
            if self.show_rolls(seat, 1, h["id"])[0]:
                h["ch"] += 1
                self.ev("held_ch", s=seat, card=h["id"], n=h["ch"])
            if h["ch"] >= 3:
                self.discard_held(seat, h)
                self.push([("lead", ("b", "b", "b"))], self.ctx(seat, src=h["id"]))

    # ======================================================================================= effects of single cards
    def cu_archery(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        faces = [self.rng.choice(d) for d in D.BATTLE_DICE]
        n = sum(D.FACE_RES[f].get("sw", 0) for f in faces)
        self.ev("roll", s=seat, faces=faces, ok=n, battle=1, card=src_of(ctx))
        self.say(f"{self.name(seat)} rolls the battle dice: {n} sword{'' if n == 1 else 's'}", seat)
        for _ in range(n):
            self.push([("lead", ("r",))], ctx)

    def cu_protector(self, ctx: Ctx) -> None:
        sw = ctx.get("res", {}).get("sw", 0)
        n = max(0, sw - 2)
        if not n:
            return
        seat = ctx["who"]
        before = len(self.P[seat]["gf"])
        self.op_gfcard(ctx, n)
        got = self.P[seat]["gf"][before:]
        if len(got) > 1:
            self.ask(
                "cards",
                seat,
                ("protector", seat, len(got)),
                cards=[g["id"] for g in got],
                why="keep",
                count=1,
                secret=True,
                src=src_of(ctx),
            )

    def c_protector(self, a: dict[str, Any], seat: int, k: int) -> None:
        hand = self.P[seat]["gf"]
        first = len(hand) - k
        for i in reversed(range(first, len(hand))):
            if i != first + a["i"]:
                self.lose_gf(seat, i)

    def cu_clear_charges(self, ctx: Ctx) -> None:
        for i in range(len(self.P[ctx["who"]]["dev"])):
            self.take_charge(ctx["who"], i, 99)

    def cu_drain_charges(self, ctx: Ctx, n: int, per: bool = False) -> None:
        self.drain(ctx, n * (ctx.get("short", 1) if per else 1))

    def drain(self, ctx: Ctx, k: int) -> None:
        """Take k markers off the hero's development cards; the hero picks from which card each one comes."""
        dev = self.P[ctx["who"]]["dev"]
        charged = [i for i, d in enumerate(dev) if d["ch"] > 0]
        if len(charged) <= 1 or sum(dev[i]["ch"] for i in charged) <= k:
            for i in charged:
                self.take_charge(ctx["who"], i, k)
            return
        if k > 0:
            self.pick_dev(ctx["who"], charged, ("drain", ctx, k), "drain", src_of(ctx), left=k)

    def c_drain(self, a: dict[str, Any], ctx: Ctx, k: int) -> None:
        self.take_charge(ctx["who"], self._pd["idx"][a["i"]], 1)
        self.drain(ctx, k - 1)

    def cu_rat_king(self, ctx: Ctx) -> None:
        """Every minor wound becomes severe; a hero with no minor one (severe ones do not count) suffers one."""
        if any(v == 1 for _, v in self.wound_cells(ctx["who"])):
            self.op_flip(ctx, "all")
        else:
            self.push([("hurt", 1, 0, False)], ctx)

    cu_poisoned = cu_rat_king

    def swap_cols(self, seat: int) -> list[str]:
        """The colours three leads of the other colours can be swapped for."""
        lead = self.P[seat]["lead"]
        return [c for c in D.COLS if sum(lead.values()) - lead[c] >= 3]

    def cu_swap3(self, ctx: Ctx) -> None:
        """Three leads for three of a colour that is not among those given: first what you want, then what you give."""
        cols = self.swap_cols(ctx["who"])
        if cols:
            self.ask("colour", ctx["who"], ("swap3", ctx["who"]), cols=cols, why="swap3", src=src_of(ctx))

    def c_swap3(self, a: dict[str, Any], seat: int) -> None:
        self.push([("custom", "swap_gain", (a["c"],))], self.ctx(seat))
        self.spend_any(seat, 3, tuple(c for c in D.COLS if c != a["c"]))

    def cu_swap_gain(self, ctx: Ctx, col: str) -> None:
        self.add_lead(ctx["who"], col, 3)

    def cu_lead_same(self, ctx: Ctx, n: int) -> None:
        seat = ctx["who"]
        self.ask("colour", seat, ("lead_n", seat, n), cols=list(D.COLS), why="lead", src=src_of(ctx))

    def c_lead_n(self, a: dict[str, Any], seat: int, n: int) -> None:
        self.add_lead(seat, a["c"], n)

    def leaders(self) -> list[int]:
        top = max(p["vp"] for p in self.P)
        return [i for i, p in enumerate(self.P) if p["vp"] == top]

    def with_leader(self, ctx: Ctx, then: tuple[Any, ...]) -> None:
        """Run `ld_<then[0]>(leader, *rest)` for the hero with the most VP; with a tie the active hero picks."""
        tied = self.leaders()
        if len(tied) == 1:
            return getattr(self, "ld_" + then[0])(tied[0], *then[1:])
        opts = [{"ok": True, "label": self.name(s)} for s in tied]
        self.ask("choose", self.active, ("leader", then, tied), opts=opts, why="most_vp", src=src_of(ctx))

    def c_leader(self, a: dict[str, Any], then: tuple[Any, ...], tied: list[int]) -> None:
        getattr(self, "ld_" + then[0])(tied[a["i"]], *then[1:])

    def cu_ally(self, ctx: Ctx) -> None:
        self.with_leader(ctx, ("ally", ctx["who"]))

    def ld_ally(self, top: int, seat: int) -> None:
        self.add_vp(top, -2)  # the leader may be the hero: from 1 VP they drop to 0 and end with 2
        self.add_vp(seat, 2)

    def cu_apparition(self, ctx: Ctx) -> None:
        shown = []
        for col in D.COLS:
            deck = self.idecks[col]
            cid = self.draw_from(deck, self.idisc[col])
            if cid is None:
                continue
            shown.append(cid)
            if C.INV[cid]["setback"]:
                deck.append(cid)
            else:
                self.idisc[col].append(cid)
        self.ev("invdraw", s=ctx["who"], cards=shown, n=len(shown), reveal=1)
        names = [f'"{C.INV[c]["title"]}"' + (" (a setback, back on top)" if C.INV[c]["setback"] else "") for c in shown]
        self.say(f"{self.name(ctx['who'])} reveals {', '.join(names)}", ctx["who"])

    def cu_betrayal(self, ctx: Ctx) -> None:
        if self.P[ctx["who"]]["gf"]:
            self.op_discard_gf(ctx, 1)
        else:
            self.push([("fate", 1, False)], ctx)

    def cu_disturbing_news(self, ctx: Ctx) -> None:
        if self.mstack["silver"]:
            top = self.mstack["silver"][-1]  # `peek`: only its owner gets the whole prompt
            regs = list(D.REGIONS)
            self.ask("region", ctx["who"], ("hide_silver",), regions=regs, why="monster", peek=top, src=src_of(ctx))

    def c_hide_silver(self, a: dict[str, Any]) -> None:
        self.put_monster("silver", a["r"], False)

    def cu_dark_times(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        cands = [i for i, d in enumerate(self.P[seat]["dev"]) if d["ch"] > 0]
        if not cands:
            return self.push([("fate", 3, False)], ctx)
        cont = ("dark_times", ctx)
        self.pick_dev(seat, cands, cont, "spend_ch", src_of(ctx), skip="Spend none: suffer {ff}{ff}{ff}")

    def c_dark_times(self, a: dict[str, Any], ctx: Ctx) -> None:
        if a["t"] == "skip":
            return self.push([("fate", 3, False)], ctx)
        i = self._pd["idx"][a["i"]]
        top = min(3, self.P[ctx["who"]]["dev"][i]["ch"])
        if top == 1:
            return self.c_dark_spend({"n": 1}, ctx, i)
        note = "You suffer {ff} for each of the 3 you do not spend."
        self.ask("count", ctx["who"], ("dark_spend", ctx, i), min=1, max=top, why="markers", note=note, src=src_of(ctx))

    def c_dark_spend(self, a: dict[str, Any], ctx: Ctx, i: int) -> None:
        seat, spell = ctx["who"], self.P[ctx["who"]]["dev"][i]["id"]
        self.take_charge(seat, i, a["n"])
        self.push([("fate", 3 - a["n"], False)], ctx)
        if C.DEV[spell]["trait"] == "Spell":  # spent all the same: the Lodge Ring may put each of them back
            self.push([("ring_offer", spell)] * a["n"], self.ctx(seat))

    def cu_plague(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        self.push([("flip", 1)], ctx)
        for s in reversed(self.order_from(seat)):
            self.push([("hurt", 1, 0, False)], self.ctx(s, src=self.source))

    def cu_blackmail(self, ctx: Ctx) -> None:
        self.with_leader(ctx, ("blackmail",))

    def ld_blackmail(self, top: int) -> None:
        self.push([("fate", 1, False)], self.ctx(top, src=self.source))  # their own choice of space; none free: 2 VP

    def cu_full_moon(self, ctx: Ctx) -> None:
        for s in reversed(self.order_from(self.active)):
            self.push([("full_moon_fight", s)], {**ctx, "who": s})
        self.op_spread(ctx, "bronze", [r for r in D.REGIONS if not self.Z[r]["mon"]], False)

    def op_full_moon_fight(self, ctx: Ctx, s: int) -> None:
        reg = self.region(s)
        z = self.Z[reg]
        if not z["mon"]:
            return
        self.meet_one(s, reg, [("mon", i) for i in range(len(z["mon"]))])

    def cu_multiply(self, ctx: Ctx) -> None:
        """Every bronze monster becomes a silver one; with too few silver ones the hero picks the regions."""
        left = [(reg, i) for reg in D.REGIONS for i, m in enumerate(self.Z[reg]["mon"]) if self.is_bronze(m)]
        if len(left) <= len(self.mstack["silver"]):
            for reg, i in left:
                self.promote(reg, i)
        elif self.mstack["silver"]:
            regs = list(dict.fromkeys(reg for reg, _ in left))
            self.ask("region", ctx["who"], ("multiply", ctx), regions=regs, why="swap", src=src_of(ctx))

    def c_multiply(self, a: dict[str, Any], ctx: Ctx) -> None:
        self.promote(a["r"], next(i for i, m in enumerate(self.Z[a["r"]]["mon"]) if self.is_bronze(m)))
        self.cu_multiply(ctx)

    def is_bronze(self, m: dict[str, Any]) -> bool:
        return C.MONSTER[m["id"]]["tier"] == "bronze"

    def promote(self, reg: str, i: int) -> None:
        self.discard_token(reg, i)
        self.Z[reg]["mon"].insert(i, {"id": self.mstack["silver"].pop(), "up": 0})
        self.ev("mon_in", reg=reg, tier="silver", up=0, card=None)
        self.say(f"A silver monster takes the place of a bronze one in the {reg} region")

    def cu_lose_most_vp(self, ctx: Ctx, n: int) -> None:
        self.with_leader(ctx, ("lose", n))

    def ld_lose(self, top: int, n: int) -> None:
        self.add_vp(top, -n)

    def cu_yannic(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        p = self.P[seat]
        have = [c for c in D.COLS if p["lead"][c]]
        if have:
            self.ask("colour", seat, ("yannic_from", ctx), cols=have, why="spend", src=src_of(ctx))

    def c_yannic_from(self, a: dict[str, Any], ctx: Ctx) -> None:
        self.add_lead(ctx["who"], a["c"], -1)
        cols = [c for c in D.COLS if c != a["c"]]
        self.ask("colour", ctx["who"], ("lead1", ctx["who"]), cols=cols, why="lead", src=src_of(ctx))

    def cu_drive_off(self, ctx: Ctx) -> None:
        self.pick_obstacle(ctx, self.region(ctx["who"]), "drive_off")

    def po_drive_off(self, ctx: Ctx, reg: str, o: tuple[str, int]) -> None:
        regs = [r for r in D.REGION_ADJ[reg] if o[0] == "mon" or not self.Z[r]["ff"]]  # "if able"
        if regs:
            self.ask("region", ctx["who"], ("drive_to", reg, o), regions=regs, why="drive", src=src_of(ctx))

    def c_drive_to(self, a: dict[str, Any], reg: str, o: tuple[str, int]) -> None:
        to = a["r"]
        if o[0] == "ff":
            self.Z[reg]["ff"], self.Z[to]["ff"] = 0, 1
            self.ev("zff", reg=reg, on=0)
            self.ev("zff", reg=to, on=1)
            self.say(f"A foul fate token moves from the {reg} region to the {to} region")
        else:
            self.move_monster(reg, o[1], to)

    def move_monster(self, reg: str, i: int, to: str) -> None:
        m = self.Z[reg]["mon"].pop(i)
        self.Z[to]["mon"].append(m)
        self.ev("mon_move", a=reg, b=to)
        self.say(f"{self.mon_name(m)} moves from the {reg} region to the {to} region")

    # -- good fortune and card abilities that touch other things
    def cu_stop_delay(self, ctx: Ctx) -> None:
        """Hooded Traveler: the card is spent where the delay would happen (`c_stop_delay`); nothing is left to do."""

    def cu_force_delay(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        others = [s for s in self.order_from(seat)[1:] if not self.P[s]["delayed"]]
        if not others:
            return
        if len(others) == 1:
            return self.set_delayed(others[0])
        self.ask(
            "choose",
            seat,
            ("force_delay", others),
            opts=[{"ok": True, "label": self.name(s)} for s in others],
            why="delay",
            src=src_of(ctx),
        )

    def c_force_delay(self, a: dict[str, Any], others: list[int]) -> None:
        self.set_delayed(others[a["i"]])

    def offer_stop_delay(self, seat: int, ctx: Ctx) -> bool:
        ab = self.abilities(seat, "delay", ctx)
        if not ab:
            return False
        opts = [
            *self.ability_opts(seat, ab),
            {"ok": True, "label": "Become delayed", "text": "You lose your next action"},
        ]
        self.ask("choose", seat, ("stop_delay", ab, ctx), opts=opts, why="ability")
        return True

    def c_stop_delay(self, a: dict[str, Any], ab: list[dict[str, Any]], ctx: Ctx) -> None:
        seat = ctx["who"]
        if a["i"] >= len(ab):
            return self.set_delayed(seat)
        self.use_ability(seat, ab[a["i"]], {"who": seat})  # the card prevents the delay

    def cu_nenneke(self, ctx: Ctx) -> None:
        self.push([("mend", 2, 0, "nenneke")], ctx)

    def cu_nenneke_plus(self, ctx: Ctx) -> None:
        self.cu_heal_one(ctx)

    def cu_heal_one(self, ctx: Ctx) -> None:
        self.push([("mend", 1, 0, "heal")], ctx)

    def cu_ignore_all(self, ctx: Ctx) -> None:
        ctx["ign_all"] = True

    def cu_ignore_monsters(self, ctx: Ctx) -> None:
        ctx["ign_mon"] = True

    def cu_ignore_ff(self, ctx: Ctx) -> None:
        ctx["ign_ff"] = True

    def cu_ignore_sheet_fate(self, ctx: Ctx) -> None:
        ctx["ignore_ff"] = True

    def cu_zoltan(self, ctx: Ctx) -> None:
        regs = [r for r in D.REGIONS if self.Z[r]["ff"] or self.Z[r]["mon"]]
        if regs:
            self.ask("region", ctx["who"], ("zoltan_in", ctx), regions=regs, why="remove", src=src_of(ctx))

    def c_zoltan_in(self, a: dict[str, Any], ctx: Ctx) -> None:
        self.pick_obstacle(ctx, a["r"], "remove")

    def cu_carole(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        for o in reversed(self.order_from(seat)[1:]):
            self.push([("carole_give", seat)], {"who": o})

    def op_carole_give(self, ctx: Ctx, taker: int) -> None:
        o = ctx["who"]
        have = [c for c in D.COLS if self.P[o]["lead"][c]]
        if not have:
            return
        if len(have) == 1:
            return self.c_carole_give({"c": have[0]}, o, taker)
        self.ask("colour", o, ("carole_give", o, taker), cols=have, why="give", src="GFC_14", to=taker)

    def c_carole_give(self, a: dict[str, Any], o: int, taker: int) -> None:
        self.add_lead(o, a["c"], -1, tell=False)
        self.add_lead(taker, a["c"], 1, tell=False)
        self.say(f"{self.name(o)} gives {self.name(taker)} {amounts({a['c']: 1})}", o)

    def cu_carole_pick(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        for o in reversed(self.order_from(seat)[1:]):
            self.push([("carole_take", o)], ctx)

    def op_carole_take(self, ctx: Ctx, o: int) -> None:
        seat = ctx["who"]
        have = [c for c in D.COLS if self.P[o]["lead"][c]]
        if have:
            self.ask("colour", seat, ("carole_give", o, seat), cols=have, why="take", src="GFC_14", to=o)

    def cu_broker(self, ctx: Ctx) -> None:
        """Up to three leads or three gold, each for a lead or a gold of your choice."""
        self.broker_step(ctx["who"], 3)

    def broker_step(self, seat: int, left: int) -> None:
        p = self.P[seat]
        if left <= 0:
            return
        opts = [
            {"ok": sum(p["lead"].values()) > 0, "label": "Spend a {L}"},
            {"ok": p["gold"] > 0, "label": "Spend 1{gold}"},
            {"ok": True, "label": "Done"},
        ]
        if not opts[0]["ok"] and not opts[1]["ok"]:
            return
        self.ask("choose", seat, ("broker", seat, left), opts=opts, why="broker", src="GFC_16")

    def c_broker(self, a: dict[str, Any], seat: int, left: int) -> None:
        if a["i"] == 2:
            return
        self.push([("broker_next", left - 1)], self.ctx(seat))
        if a["i"] == 0:
            self.spend_any(seat, 1)
        else:
            self.add_gold(seat, -1)
        self.push([("broker_gain",)], self.ctx(seat))

    def op_broker_gain(self, ctx: Ctx) -> None:
        self.ask(
            "choose",
            ctx["who"],
            ("broker_gain", ctx["who"]),
            opts=[{"ok": True, "label": "Receive a {L}"}, {"ok": True, "label": "Receive 1{gold}"}],
            why="broker",
            src="GFC_16",
        )

    def c_broker_gain(self, a: dict[str, Any], seat: int) -> None:
        if a["i"] == 0:
            self.push([("lead", ("rbp",))], self.ctx(seat, src=self.source))
        else:
            self.add_gold(seat, 1)

    def op_broker_next(self, ctx: Ctx, left: int) -> None:
        self.broker_step(ctx["who"], left)

    def cu_iorveth(self, ctx: Ctx) -> None:
        ctx["inv_extra"] = ctx.get("inv_extra", 0) + 2

    def cu_iorveth_all(self, ctx: Ctx) -> None:
        ctx["inv_extra"] = ctx.get("inv_extra", 0) + 2
        ctx["inv_all"] = True

    def cu_codringher(self, ctx: Ctx) -> None:
        ctx["inv_extra"] = ctx.get("inv_extra", 0) + 1

    def cu_shani(self, ctx: Ctx) -> None:
        ctx["binned"] = [c for c in ctx.get("drawn", []) if C.INV[c]["setback"]]

    def cu_shani_plus(self, ctx: Ctx) -> None:
        ctx["redraw"] = len(ctx.get("binned", ()))

    def all_decks(self) -> list[tuple[str, list[str], list[str]]]:
        """Every deck on the table: what it is called, its cards and its discard pile."""
        out = [(f"{{{c}}} investigation", self.idecks[c], self.idisc[c]) for c in D.COLS]
        out += [("Foul fate", self.ffdeck, self.ffdisc), ("Good fortune", self.gfdeck, self.gfdisc)]
        out += [(f"{{{C.DECK_COL[k]}}} quest", self.qdeck[k], self.qdisc[k]) for k in self.qdeck]
        out += [(f"{self.name(s)}: development", self.P[s]["deck"], []) for s in self.order_from(self.active)]
        return out

    def cu_divination(self, ctx: Ctx) -> None:
        opts = [{"ok": len(deck) + len(disc) >= 2, "label": name} for name, deck, disc in self.all_decks()]
        self.ask("choose", ctx["who"], ("div_deck", ctx["who"]), opts=opts, why="anydeck", src=src_of(ctx))

    def c_div_deck(self, a: dict[str, Any], seat: int) -> None:
        _name, deck, disc = self.all_decks()[a["i"]]
        ids = [self.draw_from(deck, disc) for _ in range(2)]
        self.pick_cards(seat, ids, ("div_pick", a["i"], ids), why="top", hold=ids, secret=True, src="XPTC_9")

    def c_div_pick(self, a: dict[str, Any], k: int, ids: list[str]) -> None:
        deck = self.all_decks()[k][1]
        deck.append(ids[a["i"]])
        deck.insert(0, ids[1 - a["i"]])

    def cu_signet(self, ctx: Ctx) -> None:
        piles = ((self.ffdeck, self.ffdisc), (self.gfdeck, self.gfdisc))
        opts = [
            {"ok": bool(deck or disc), "label": label}
            for (deck, disc), label in zip(piles, ("Foul fate deck", "Good fortune deck"), strict=True)
        ]
        self.ask("choose", ctx["who"], ("signet", ctx["who"]), opts=opts, why="peek", src=src_of(ctx))

    def c_signet(self, a: dict[str, Any], seat: int) -> None:
        deck, disc = (self.gfdeck, self.gfdisc) if a["i"] else (self.ffdeck, self.ffdisc)
        self.top_up(deck, disc, 2)
        self.ev("peek", s=seat, cards=deck[-2:][::-1])
        self.say(f"{self.name(seat)} looks at the top of the {'good fortune' if a['i'] else 'foul fate'} deck", seat)

    def cu_lodge_ring(self, ctx: Ctx) -> None:
        """The ring's marker goes back on the Spell that just spent one (offered by `op_ring_offer`)."""
        i = next((i for i, d in enumerate(self.P[ctx["who"]]["dev"]) if d["id"] == ctx.get("spell")), None)
        if i is not None:
            self.add_charge(ctx["who"], i, 1)

    def op_ring_offer(self, ctx: Ctx, spell: str) -> None:
        seat = ctx["who"]
        ctx = {"who": seat, "spell": spell}
        ab = self.abilities(seat, "spell", ctx)
        if ab:
            opts = [
                {"ok": True, "label": f'Put a {{ch}} back on "{C.DEV[spell]["title"]}" with the Lodge Ring'},
                {"ok": True, "label": "Not now"},
            ]
            self.ask("choose", seat, ("ring", ab[0], ctx), opts=opts, why="ability", src=self.src_id(seat, ab[0]))

    def c_ring(self, a: dict[str, Any], x: dict[str, Any], ctx: Ctx) -> None:
        if a["i"] == 0:
            self.use_ability(ctx["who"], x, ctx)

    def cu_bernie(self, ctx: Ctx) -> None:
        """One support quest of a hero elsewhere in the region, right now."""
        seat = ctx["who"]
        far = self.support_targets(seat, region=True)
        if len(far) == 1:
            return self.complete_support(seat, far[0])
        if far:
            opts = [{"ok": True, "label": f"{self.name(s)}: spend {self.support_words(s)}"} for s in far]
            self.ask("choose", seat, ("bernie", seat, far), opts=opts, why="support", src=src_of(ctx))

    def support_words(self, owner: int) -> str:
        return cost_text(C.QUEST[self.P[owner]["quest"]["id"]]["sup"])

    def c_bernie(self, a: dict[str, Any], seat: int, far: list[int]) -> None:
        self.complete_support(seat, far[a["i"]])

    def cu_myhrman(self, ctx: Ctx) -> None:
        if any(self.region(s) == self.region(ctx["who"]) for s in self.order_from(ctx["who"])[1:]):
            self.lift_fate(ctx, ("myhrman",))

    def lf_myhrman(self, ctx: Ctx) -> None:
        seat = ctx["who"]
        others = [s for s in self.order_from(seat)[1:] if self.region(s) == self.region(seat)]
        if len(others) == 1:
            return self.push([("fate", 1, False)], self.ctx(others[0], src=self.source))
        self.ask(
            "choose",
            seat,
            ("myhrman", others),
            opts=[{"ok": True, "label": self.name(s)} for s in others],
            why="suffer",
            src=src_of(ctx),
        )

    def c_myhrman(self, a: dict[str, Any], others: list[int]) -> None:
        self.push([("fate", 1, False)], self.ctx(others[a["i"]], src=self.source))

    def cu_carmen(self, ctx: Ctx) -> None:
        """Offered where the discard happens (`op_carmen_offer`); nothing is left to do."""

    def cu_time_running(self, ctx: Ctx) -> None:
        """One side quest of the hero counts as done, without its VP; with both done already, 2 VP are lost."""
        seat = ctx["who"]
        q = self.P[seat]["quest"]
        if not q:
            return
        left = [i for i, done in enumerate(q["sq"]) if not done]
        if not left:
            return self.add_vp(seat, -2)
        if len(left) == 1:
            return self.c_time_running({"i": 0}, seat, left)
        sides = C.QUEST[q["id"]]["sides"]
        opts = [{"ok": True, "label": f"Side quest {i + 1}: {side_text(sides[i])}"} for i in left]
        self.ask("choose", seat, ("time_running", seat, left), opts=opts, why="side_mark", src=src_of(ctx))

    def c_time_running(self, a: dict[str, Any], seat: int, left: list[int]) -> None:
        q = self.P[seat]["quest"]
        i = left[a["i"]]
        q["sq"][i] = 1
        title = C.QUEST[q["id"]]["title"]
        self.say(f'{self.name(seat)} marks side quest {i + 1} of "{title}" as done, for no VP', seat)

    def cu_chronicles(self, ctx: Ctx) -> None:
        q = self.P[ctx["who"]]["quest"]
        if q:
            self.add_vp(ctx["who"], sum(q["sq"]) + q["sup"])
