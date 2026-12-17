"""The 96 task cards of the box and how each one is judged.

Every task belongs to the crew member who took it. `status(task, owner, ctx)` says whether it is `DONE` (met and can no
longer fail), `FAIL` (can no longer be met) or still `WAIT`ing, from what is public: the tricks played so far, the
cards each seat has won, and which cards have not been played yet. It never looks at anybody's hand, so a mission
ends exactly when the crew could tell, and no hidden card leaks through the moment it ends.

Task ids and difficulties are those printed on the cards (`difficulty` for 3 / 4 / 5 crew members). `lines` is how a
card is drawn: items of text and little cards, so the client needs no per-task code.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from crew.game.cards import (
    BLUE,
    COLOURS,
    GREEN,
    PINK,
    SUB,
    SUB1,
    SUB2,
    SUB3,
    SUB4,
    SUBS,
    SUIT,
    VALUE,
    YELLOW,
    card,
)

WAIT, DONE, FAIL = 0, 1, -1


@dataclass
class Trick:
    """A finished trick."""

    idx: int
    plays: list[tuple[int, int]]  # (seat, card) in playing order
    winner: int

    @property
    def cards(self) -> list[int]:
        return [c for _, c in self.plays]

    def card_of(self, seat: int) -> int:
        return next(c for s, c in self.plays if s == seat)


@dataclass
class Ctx:
    """The public facts the tasks are judged by (kept up to date by the mission)."""

    n: int
    T: int  # tricks in a mission: 13, 10 or 8
    captain: int
    tricks: list[Trick] = field(default_factory=list)
    won_cards: list[set[int]] = field(default_factory=list)
    won_idx: list[list[int]] = field(default_factory=list)
    unplayed: set[int] = field(default_factory=set)
    leads: list[list[int]] = field(default_factory=list)  # suits each seat opened with
    pred: dict[int, int] = field(default_factory=dict)  # task id -> the number its owner wrote down
    final: bool = False

    @classmethod
    def new(cls, n: int, captain: int) -> Ctx:
        return cls(
            n,
            40 // n,
            captain,
            won_cards=[set() for _ in range(n)],
            won_idx=[[] for _ in range(n)],
            unplayed=set(range(40)),
            leads=[[] for _ in range(n)],
        )


# ---------------------------------------------------------------------- picture items (client draws these)
def t(text: str) -> list[Any]:
    return ["t", text]


def c(suit: int, value: int) -> list[Any]:
    return ["c", suit, value]  # one particular card


def v(value: int) -> list[Any]:
    return ["v", value]  # a card of that value in any colour


def s(suit: int) -> list[Any]:
    return ["s", suit]  # any card of that colour


def sub(value: int = 0) -> list[Any]:
    return ["sub", value]  # a submarine (0: any)


def tot(*numbers: int) -> list[Any]:
    return ["n", *numbers]  # numbers for 3 / 4 / 5 crew members


# ---------------------------------------------------------------------- card sets
def vals(*values: int) -> frozenset[int]:
    return frozenset(card(su, x) for su in COLOURS for x in values)


def cols(*suits: int) -> frozenset[int]:
    return frozenset(card(su, x) for su in suits for x in range(1, 10))


def these(*cards: int) -> frozenset[int]:
    return frozenset(cards)


ANY_COLOUR = cols(*COLOURS)

Term = tuple[frozenset[int], str, int]  # (cards, "ge" | "eq", k): how many of those the owner has won


def _count(term: Term, owner: int, x: Ctx) -> int:
    cards, mode, k = term
    lo = len(x.won_cards[owner] & cards)
    hi = lo if x.final else lo + len(x.unplayed & cards)
    if mode == "ge":
        return DONE if lo >= k else FAIL if hi < k else WAIT
    if lo > k or hi < k:
        return FAIL
    return DONE if lo == hi else WAIT


def _combine(results: list[int], op: str) -> int:
    if op == "and":
        return FAIL if FAIL in results else DONE if all(r == DONE for r in results) else WAIT
    return DONE if DONE in results else FAIL if all(r == FAIL for r in results) else WAIT


# ---------------------------------------------------------------------- tricks the owner won
def _first(k: int, owner: int, x: Ctx) -> int:
    mine, p = set(x.won_idx[owner]), len(x.tricks)
    if any(i not in mine for i in range(min(p, k))):
        return FAIL
    return DONE if p >= k else WAIT


def _pos(kind: str, k: int, owner: int, x: Ctx) -> int:
    T, p = x.T, len(x.tricks)
    r = T - p
    mine = x.won_idx[owner]
    ms, w = set(mine), len(mine)
    if kind == "first":
        return _first(k, owner, x)
    if kind == "last":
        return WAIT if r else DONE if T - 1 in ms else FAIL
    if kind == "first_last":
        if p >= 1 and 0 not in ms:
            return FAIL
        return WAIT if r else DONE if T - 1 in ms else FAIL
    if kind == "none_first":
        if any(i < k for i in ms):
            return FAIL
        return DONE if p >= k else WAIT
    if kind == "only_first":
        if any(i > 0 for i in ms) or (p >= 1 and 0 not in ms):
            return FAIL
        return DONE if r == 0 else WAIT
    if kind == "only_last":
        if any(i < T - 1 for i in ms):
            return FAIL
        return WAIT if r else DONE if T - 1 in ms else FAIL
    if kind == "exact":
        if w > k or w + r < k:
            return FAIL
        return DONE if r == 0 else WAIT
    if kind == "run":  # k tricks one after the other, however many others there are
        flags = [i in ms for i in range(p)] + [True] * r
        best = cur = 0
        for f in flags:
            cur = cur + 1 if f else 0
            best = max(best, cur)
        if best < k:
            return FAIL
        best = cur = 0
        for i in range(p):
            cur = cur + 1 if i in ms else 0
            best = max(best, cur)
        return DONE if best >= k else WAIT
    if kind == "exact_run":  # exactly k tricks, and they follow one another
        if w > k or w + r < k:
            return FAIL
        if w >= 2 and max(ms) - min(ms) + 1 != w:
            return FAIL
        if 0 < w < k and max(ms) != p - 1:
            return FAIL
        return DONE if r == 0 and w == k else WAIT
    if kind == "not_consec":
        if any(i + 1 in ms for i in ms):
            return FAIL
        return DONE if r == 0 else WAIT
    raise AssertionError(kind)


# ---------------------------------------------------------------------- tricks the owner wins
def _total(t_: Trick) -> int | None:
    cards = t_.cards
    return None if any(SUIT[x] == SUB for x in cards) else sum(VALUE[x] for x in cards)


def _no_sub(t_: Trick) -> bool:
    return all(SUIT[x] != SUB for x in t_.cards)


def _colour_count(t_: Trick, suit: int) -> int:
    return sum(1 for x in t_.cards if SUIT[x] == suit)


@dataclass(frozen=True)
class Task:
    id: int
    diff: tuple[int, int, int]
    text: str  # the sentence, as the owner writes it down
    lines: tuple[Any, ...]  # the picture: items of text and little cards
    kind: str
    p: dict[str, Any] = field(default_factory=dict)
    no_captain: bool = False
    redeal: tuple[frozenset[int], ...] = ()  # a hand holding all of one of these sets: deal again
    prediction: str = ""  # "open" | "hidden": the owner writes down a number first

    def difficulty(self, n: int) -> int:
        return self.diff[n - 3]

    def public(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "diff": list(self.diff),
            "text": self.text,
            "lines": list(self.lines),
            "no_captain": self.no_captain,
            "prediction": self.prediction,
            "redeal": bool(self.redeal),
            **({"lead": list(self.p["suits"])} if self.kind == "lead" else {}),
        }

    # ------------------------------------------------------------------ judging
    def status(self, owner: int, x: Ctx) -> int:
        k, p = self.kind, self.p
        if k == "count":
            return _combine([_count(term, owner, x) for term in p["terms"]], p.get("op", "and"))
        if k == "pos":
            return _pos(p["kind"], p.get("k", 0), owner, x)
        if k == "pred":
            guess = x.pred.get(self.id)
            return WAIT if guess is None else _pos("exact", guess, owner, x)
        if k == "lead":
            if any(su in p["suits"] for su in x.leads[owner]):
                return FAIL
            return DONE if x.final else WAIT
        if k == "event":
            return self._event(owner, x)
        if k == "cmp":
            return self._cmp(owner, x)
        if k == "same":
            a, b = (len(x.won_cards[owner] & cols(su)) for su in p["suits"])
            return (DONE if a == b > 0 else FAIL) if x.final else WAIT
        if k == "more":
            a, b = (len(x.won_cards[owner] & cols(su)) for su in p["suits"])
            return (DONE if a > b else FAIL) if x.final else WAIT
        raise AssertionError(k)

    def _event(self, owner: int, x: Ctx) -> int:
        test: Callable[[Trick, int, Ctx], bool] = _EVENTS[self.p["ev"]]
        for i in x.won_idx[owner]:
            if test(x.tricks[i], owner, self.p, x):  # type: ignore[call-arg]
                return DONE
        if x.final or len(x.tricks) >= x.T:
            return FAIL
        for cards, need in self.p.get("needs", ()):
            if len(x.unplayed & cards) < need:
                return FAIL
        return WAIT

    def _cmp(self, owner: int, x: Ctx) -> int:
        if not x.final:
            return WAIT
        mine = len(x.won_idx[owner])
        others = [len(x.won_idx[o]) for o in range(x.n) if o != owner]
        cap = len(x.won_idx[x.captain])
        ok = {
            "gt_each": mine > max(others),
            "gt_sum": mine > sum(others),
            "lt_each": mine < min(others),
            "gt_cap": mine > cap,
            "lt_cap": mine < cap,
            "eq_cap": mine == cap,
        }[self.p["mode"]]
        return DONE if ok else FAIL

    # ------------------------------------------------------------------ what a task needs to win (for clashes)
    def claims(self, T: int) -> tuple[set[int], set[int]]:
        """(trick positions, cards) this task needs its owner to win: two tasks held by different crew members must
        not need the same one."""
        tricks: set[int] = set()
        cards: set[int] = set()
        if self.kind == "pos":
            kind, k = self.p["kind"], self.p.get("k", 0)
            if kind == "first":
                tricks = set(range(k))
            elif kind in ("last", "only_last"):
                tricks = {T - 1}
            elif kind == "first_last":
                tricks = {0, T - 1}
            elif kind == "only_first":
                tricks = {0}
        elif self.kind == "count":
            terms = self.p["terms"]
            if self.p.get("op", "and") == "and":
                for cs, mode, kk in terms:
                    if mode == "ge" and kk == len(cs):
                        cards |= cs
        elif self.kind == "event" and self.p.get("need_cards"):
            cards = set(self.p["need_cards"])
        return tricks, cards


def _ev_with_value(tr: Trick, owner: int, p: dict[str, Any], x: Ctx) -> bool:
    mine = tr.card_of(owner)
    return SUIT[mine] != SUB and VALUE[mine] == p["value"]


def _ev_with_pair(tr: Trick, owner: int, p: dict[str, Any], x: Ctx) -> bool:
    mine = tr.card_of(owner)
    if SUIT[mine] == SUB or VALUE[mine] != p["mine"]:
        return False
    return any(o != mine and SUIT[o] != SUB and VALUE[o] == p["other"] for o in tr.cards)


def _ev_low(tr: Trick, owner: int, p: dict[str, Any], x: Ctx) -> bool:
    return _no_sub(tr) and all(VALUE[o] < 7 for o in tr.cards)


def _ev_high(tr: Trick, owner: int, p: dict[str, Any], x: Ctx) -> bool:
    return _no_sub(tr) and all(VALUE[o] > 5 for o in tr.cards)


def _ev_even(tr: Trick, owner: int, p: dict[str, Any], x: Ctx) -> bool:
    return _no_sub(tr) and all(VALUE[o] % 2 == 0 for o in tr.cards)


def _ev_odd(tr: Trick, owner: int, p: dict[str, Any], x: Ctx) -> bool:
    return _no_sub(tr) and all(VALUE[o] % 2 == 1 for o in tr.cards)


def _ev_total(tr: Trick, owner: int, p: dict[str, Any], x: Ctx) -> bool:
    total = _total(tr)
    if total is None:
        return False
    if "above" in p:
        return total > p["above"][x.n - 3]
    if "below" in p:
        return total < p["below"][x.n - 3]
    return total in p["exactly"]


def _ev_sub_with(tr: Trick, owner: int, p: dict[str, Any], x: Ctx) -> bool:
    return p["target"] in tr.cards and SUIT[tr.card_of(owner)] == SUB


def _ev_equal(tr: Trick, owner: int, p: dict[str, Any], x: Ctx) -> bool:
    a, b = (_colour_count(tr, su) for su in p["suits"])
    return a == b > 0


def _ev_last(tr: Trick, owner: int, p: dict[str, Any], x: Ctx) -> bool:
    return tr.idx == x.T - 1 and p["target"] in tr.cards


_EVENTS: dict[str, Callable[..., bool]] = {
    "value": _ev_with_value,
    "pair": _ev_with_pair,
    "low": _ev_low,
    "high": _ev_high,
    "even": _ev_even,
    "odd": _ev_odd,
    "total": _ev_total,
    "sub_with": _ev_sub_with,
    "equal": _ev_equal,
    "last": _ev_last,
}


# ---------------------------------------------------------------------- the cards
WIN = "I will win"
ALL_SUBS = frozenset(SUBS)


def _task(
    id: int,
    diff: tuple[int, int, int],
    text: str,
    lines: list[Any],
    kind: str,
    p: dict[str, Any] | None = None,
    **extra: Any,
) -> Task:
    return Task(id, diff, text, tuple(lines), kind, p or {}, **extra)


def _cards(id: int, diff: tuple[int, int, int], text: str, lines: list[Any], *cs: int, **extra: Any) -> Task:
    return _task(id, diff, text, lines, "count", {"terms": [(frozenset(cs), "ge", len(cs))]}, **extra)


def _counts(
    id: int, diff: tuple[int, int, int], text: str, lines: list[Any], *terms: Term, op: str = "and", **extra: Any
) -> Task:
    return _task(id, diff, text, lines, "count", {"terms": list(terms), "op": op}, **extra)


def _pos_task(id: int, diff: tuple[int, int, int], text: str, lines: list[Any], kind: str, k: int = 0) -> Task:
    return _task(id, diff, text, lines, "pos", {"kind": kind, "k": k})


def _build() -> list[Task]:
    P, G, B, Y = PINK, GREEN, BLUE, YELLOW
    out: list[Task] = []
    add = out.append

    def cmp(
        id: int, diff: tuple[int, int, int], text: str, lines: list[Any], mode: str, no_captain: bool = False
    ) -> None:
        add(_task(id, diff, text, lines, "cmp", {"mode": mode}, no_captain=no_captain))

    cmp(
        1,
        (2, 3, 3),
        "Win more tricks than everyone else",
        [t(WIN), t("more tricks than"), t("each of the others")],
        "gt_each",
    )
    cmp(
        2,
        (3, 4, 5),
        "Win more tricks than everyone else together",
        [t(WIN), t("more tricks than"), t("all the others together")],
        "gt_sum",
    )
    cmp(
        3,
        (2, 2, 3),
        "Win fewer tricks than everyone else",
        [t(WIN), t("fewer tricks than"), t("each of the others")],
        "lt_each",
    )
    cmp(
        4,
        (2, 2, 3),
        "Win more tricks than the captain",
        [t(WIN), t("more tricks than"), t("the captain")],
        "gt_cap",
        True,
    )
    cmp(
        5,
        (2, 2, 2),
        "Win fewer tricks than the captain",
        [t(WIN), t("fewer tricks than"), t("the captain")],
        "lt_cap",
        True,
    )
    cmp(
        6,
        (4, 3, 3),
        "Win the same number of tricks as the captain",
        [t(WIN), t("as many tricks as"), t("the captain")],
        "eq_cap",
        True,
    )

    def ev(id: int, diff: tuple[int, int, int], text: str, lines: list[Any], name: str, **p: Any) -> None:
        add(_task(id, diff, text, lines, "event", {"ev": name, **p}))

    ev(
        7,
        (2, 3, 3),
        "Win a trick where all cards are of lower value than 7, without submarines",
        [t(WIN), t("a trick of cards all lower than"), v(7), t("no submarines")],
        "low",
    )
    ev(
        8,
        (2, 3, 4),
        "Win a trick where all cards are of greater value than 5",
        [t(WIN), t("a trick of cards all greater than"), v(5), t("no submarines")],
        "high",
    )
    for id_, diff, value in ((9, (2, 3, 3), 6), (10, (2, 3, 4), 5), (11, (3, 4, 5), 3), (15, (3, 4, 5), 2)):
        ev(
            id_,
            diff,
            f"Win a trick with a {value}",
            [t(WIN), t("a trick with a"), v(value)],
            "value",
            value=value,
            needs=[(vals(value), 1)],
        )
    ev(
        12,
        (1, 2, 2),
        "Win a 5 with a 7",
        [t(WIN), t("a"), v(5), t("with a"), v(7)],
        "pair",
        mine=7,
        other=5,
        needs=[(vals(7), 1), (vals(5), 1)],
    )
    ev(
        13,
        (3, 4, 5),
        "Win an 8 with a 4",
        [t(WIN), t("an"), v(8), t("with a"), v(4)],
        "pair",
        mine=4,
        other=8,
        needs=[(vals(4), 1), (vals(8), 1)],
    )
    ev(
        14,
        (2, 3, 4),
        "Win any 6 with another 6",
        [t(WIN), t("any"), v(6), t("with another"), v(6)],
        "pair",
        mine=6,
        other=6,
        needs=[(vals(6), 2)],
    )

    for id_, su, value in ((16, P, 3), (17, Y, 1), (18, B, 4), (19, G, 6)):
        add(
            _cards(
                id_,
                (1, 1, 1),
                f"Win the {['blue', 'green', 'pink', 'yellow'][su]} {value}",
                [t(WIN), c(su, value)],
                card(su, value),
            )
        )
    add(_cards(20, (3, 4, 5), "Win all four 3s", [t(WIN), t("all four"), v(3)], *vals(3)))
    add(_counts(21, (3, 4, 5), "Win at least three 5s", [t(WIN), t("at least"), t("3×"), v(5)], (vals(5), "ge", 3)))
    add(_counts(22, (3, 4, 5), "Win at least three 9s", [t(WIN), t("at least"), t("3×"), v(9)], (vals(9), "ge", 3)))
    add(_counts(23, (2, 2, 2), "Win at least two 7s", [t(WIN), t("at least"), t("2×"), v(7)], (vals(7), "ge", 2)))
    add(_cards(24, (4, 5, 6), "Win all four 9s", [t(WIN), t("all four"), v(9)], *vals(9)))
    add(_counts(25, (3, 4, 4), "Win exactly three 6s", [t(WIN), t("exactly"), t("3×"), v(6)], (vals(6), "eq", 3)))
    add(_counts(26, (2, 3, 3), "Win exactly two 9s", [t(WIN), t("exactly"), t("2×"), v(9)], (vals(9), "eq", 2)))
    add(
        _cards(
            27,
            (2, 3, 3),
            "Win the blue 1, 2 and 3",
            [t(WIN), c(B, 1), c(B, 2), c(B, 3)],
            card(B, 1),
            card(B, 2),
            card(B, 3),
        )
    )
    for id_, diff, a, b in (
        (28, (2, 2, 3), (B, 6), (Y, 7)),
        (29, (2, 2, 3), (P, 5), (Y, 6)),
        (30, (2, 2, 3), (G, 5), (B, 8)),
        (31, (2, 2, 3), (B, 5), (P, 8)),
        (32, (2, 2, 3), (P, 9), (Y, 8)),
        (33, (2, 2, 2), (P, 1), (G, 7)),
        (34, (2, 3, 3), (Y, 9), (B, 7)),
    ):
        names = ["blue", "green", "pink", "yellow"]
        add(
            _cards(
                id_,
                diff,
                f"Win the {names[a[0]]} {a[1]} and {names[b[0]]} {b[1]}",
                [t(WIN), c(*a), c(*b)],
                card(*a),
                card(*b),
            )
        )
    add(
        _cards(
            35,
            (3, 4, 4),
            "Win the green 3 and the yellow 4 and 5",
            [t(WIN), c(G, 3), c(Y, 4), c(Y, 5)],
            card(G, 3),
            card(Y, 4),
            card(Y, 5),
        )
    )
    ev(
        36,
        (3, 4, 5),
        "Win the green 2 in the last trick",
        [t(WIN), c(G, 2), t("in the final trick"), t("of the game")],
        "last",
        target=card(G, 2),
        need_cards=[card(G, 2)],
        needs=[(these(card(G, 2)), 1)],
    )
    add(
        _counts(
            37,
            (4, 4, 4),
            "Win exactly one pink and one green card",
            [t(WIN), t("exactly"), t("1×"), s(P), t("and"), t("1×"), s(G)],
            (cols(P), "eq", 1),
            (cols(G), "eq", 1),
        )
    )
    add(
        _counts(
            38, (3, 3, 3), "Win at least seven yellow cards", [t(WIN), t("at least"), t("7×"), s(Y)], (cols(Y), "ge", 7)
        )
    )
    add(
        _counts(
            39, (2, 3, 3), "Win at least five pink cards", [t(WIN), t("at least"), t("5×"), s(P)], (cols(P), "ge", 5)
        )
    )
    add(
        _counts(40, (3, 4, 4), "Win exactly two green cards", [t(WIN), t("exactly"), t("2×"), s(G)], (cols(G), "eq", 2))
    )
    add(_counts(41, (3, 4, 4), "Win exactly two blue cards", [t(WIN), t("exactly"), t("2×"), s(B)], (cols(B), "eq", 2)))
    add(_counts(42, (3, 3, 4), "Win exactly one pink card", [t(WIN), t("exactly"), t("1×"), s(P)], (cols(P), "eq", 1)))
    add(_counts(43, (2, 2, 2), "Win no pink cards", [t(WIN), t("no"), s(P)], (cols(P), "eq", 0)))
    add(
        _counts(
            44,
            (2, 3, 4),
            "Win at least one card of each colour",
            [t(WIN), t("at least one card of each colour"), s(B), s(G), s(P), s(Y)],
            *[(cols(su), "ge", 1) for su in COLOURS],
        )
    )
    add(
        _counts(
            45,
            (3, 4, 5),
            "Win all cards of at least one colour",
            [t(WIN), t("all the cards of"), t("at least one colour"), s(B), s(G), s(P), s(Y)],
            *[(cols(su), "ge", 9) for su in COLOURS],
            op="or",
        )
    )
    ev(
        46,
        (2, 5, 6),
        "Win a trick that has only even numbers",
        [t(WIN), t("a trick of only even values"), v(2), v(4), v(6), v(8)],
        "even",
    )
    ev(
        47,
        (2, 4, 5),
        "Win a trick that has only odd numbers",
        [t(WIN), t("a trick of only odd values"), v(1), v(3), v(5), v(7), v(9)],
        "odd",
    )
    ev(
        48,
        (3, 3, 4),
        "Win a trick with a total value higher than 23/28/31",
        [t(WIN), t("a trick with a total value higher than"), tot(23, 28, 31), t("no submarines")],
        "total",
        above=(23, 28, 31),
    )
    ev(
        49,
        (3, 3, 4),
        "Win a trick with a total value lower than 8/12/16",
        [t(WIN), t("a trick with a total value lower than"), tot(8, 12, 16), t("no submarines")],
        "total",
        below=(8, 12, 16),
    )
    ev(
        50,
        (3, 3, 4),
        "Win a trick with a total value of 22 or 23",
        [t(WIN), t("a trick with a total value of"), tot(22, 23), t("no submarines")],
        "total",
        exactly=(22, 23),
    )
    ones, thrice = ALL_SUBS, ALL_SUBS
    add(
        _counts(
            51,
            (3, 3, 3),
            "Win exactly one submarine",
            [t(WIN), t("exactly"), t("1×"), sub()],
            (ones, "eq", 1),
            redeal=(these(SUB1, SUB2, SUB3, SUB4),),
        )
    )
    add(
        _counts(
            52,
            (3, 3, 3),
            "Win the 1 submarine and no other",
            [t(WIN), sub(1), t("and no other submarine")],
            (these(SUB1), "ge", 1),
            (these(SUB2, SUB3, SUB4), "eq", 0),
            redeal=(these(SUB1, SUB4), these(SUB1, SUB2, SUB3)),
        )
    )
    add(
        _counts(
            53,
            (3, 3, 3),
            "Win the 2 submarine and no other",
            [t(WIN), sub(2), t("and no other submarine")],
            (these(SUB2), "ge", 1),
            (these(SUB1, SUB3, SUB4), "eq", 0),
            redeal=(these(SUB2, SUB4), these(SUB1, SUB2, SUB3)),
        )
    )
    add(_cards(54, (1, 1, 1), "Win the 3 submarine", [t(WIN), sub(3)], SUB3))
    add(
        _counts(
            55,
            (3, 3, 4),
            "Win exactly two submarines",
            [t(WIN), t("exactly"), t("2×"), sub()],
            (ones, "eq", 2),
            redeal=(these(SUB2, SUB3, SUB4),),
        )
    )
    add(
        _counts(
            56,
            (3, 4, 4),
            "Win exactly three submarines",
            [t(WIN), t("exactly"), t("3×"), sub()],
            (thrice, "eq", 3),
            redeal=(these(SUB1, SUB2, SUB3, SUB4),),
        )
    )
    add(_counts(57, (1, 1, 1), "Win no submarines", [t(WIN), t("no"), sub()], (ALL_SUBS, "eq", 0)))
    ev(
        58,
        (3, 3, 3),
        "Win the pink 7 with a submarine",
        [t(WIN), t("the"), c(P, 7), t("with a"), sub()],
        "sub_with",
        target=card(P, 7),
        need_cards=[card(P, 7)],
        needs=[(these(card(P, 7)), 1), (ALL_SUBS, 1)],
    )
    ev(
        59,
        (3, 3, 3),
        "Win the green 9 with a submarine",
        [t(WIN), t("the"), c(G, 9), t("with a"), sub()],
        "sub_with",
        target=card(G, 9),
        need_cards=[card(G, 9)],
        needs=[(these(card(G, 9)), 1), (ALL_SUBS, 1)],
    )

    def lead(id: int, diff: tuple[int, int, int], text: str, suits: tuple[int, ...]) -> None:
        add(
            _task(
                id, diff, text, [t("I will not open a trick with"), *[s(su) for su in suits]], "lead", {"suits": suits}
            )
        )

    lead(60, (4, 3, 3), "Don't open a trick with a pink, yellow or blue card", (P, Y, B))
    lead(61, (2, 1, 1), "Don't open a trick with a pink or green card", (P, G))

    def none(id: int, diff: tuple[int, int, int], text: str, lines: list[Any], cards: frozenset[int]) -> None:
        add(_counts(id, diff, text, [t(WIN), t("no"), *lines], (cards, "eq", 0)))

    none(62, (2, 2, 2), "Don't win any green cards", [s(G)], cols(G))
    none(63, (2, 2, 2), "Don't win any yellow cards", [s(Y)], cols(Y))
    none(64, (3, 3, 3), "Don't win any pink or blue cards", [s(P), s(B)], cols(P, B))
    none(65, (3, 3, 3), "Don't win any yellow or green cards", [s(Y), s(G)], cols(Y, G))
    none(66, (3, 3, 2), "Don't win any 8s or 9s", [v(8), v(9)], vals(8, 9))
    none(67, (1, 1, 1), "Don't win any 9s", [v(9)], vals(9))
    none(68, (1, 2, 2), "Don't win any 5s", [v(5)], vals(5))
    none(69, (2, 2, 2), "Don't win any 1s", [v(1)], vals(1))
    none(70, (3, 3, 3), "Don't win any 1s, 2s or 3s", [v(1), v(2), v(3)], vals(1, 2, 3))

    for id_, diff, text, k in (
        (71, (1, 2, 3), "Don't win any of the first four tricks", 4),
        (72, (1, 2, 2), "Don't win any of the first three tricks", 3),
        (73, (2, 3, 3), "Don't win any of the first five tricks", 5),
    ):
        add(_pos_task(id_, diff, text, [t(WIN), t(f"none of the first {k} tricks")], "none_first", k))
    add(_pos_task(74, (4, 3, 3), "Don't win any tricks", [t(WIN), t("0 tricks")], "exact", 0))
    add(
        _pos_task(
            75,
            (3, 2, 2),
            "Do not win two consecutive tricks",
            [t("I will never win"), t("two tricks in a row")],
            "not_consec",
        )
    )
    add(_pos_task(76, (2, 3, 3), "Win the last trick", [t(WIN), t("the last trick")], "last"))
    add(_pos_task(77, (2, 3, 4), "Win the first three tricks", [t(WIN), t("the first 3 tricks")], "first", 3))
    add(_pos_task(78, (1, 1, 2), "Win the first two tricks", [t(WIN), t("the first 2 tricks")], "first", 2))
    add(_pos_task(79, (1, 1, 1), "Win the first trick", [t(WIN), t("the first trick")], "first", 1))
    add(
        _pos_task(
            80,
            (3, 4, 4),
            "Win the first and the last trick",
            [t(WIN), t("the first and"), t("the last trick")],
            "first_last",
        )
    )
    add(_pos_task(81, (4, 4, 4), "Win only the last trick", [t(WIN), t("only the"), t("last trick")], "only_last"))
    add(_pos_task(82, (4, 3, 3), "Win only the first trick", [t(WIN), t("only the"), t("first trick")], "only_first"))
    add(_pos_task(83, (3, 2, 2), "Win exactly one trick", [t(WIN), t("exactly"), t("1 trick")], "exact", 1))
    add(_pos_task(84, (2, 2, 2), "Win exactly two tricks", [t(WIN), t("exactly"), t("2 tricks")], "exact", 2))
    add(_pos_task(85, (1, 1, 1), "Win two consecutive tricks", [t(WIN), t("2 tricks"), t("in a row")], "run", 2))
    add(_pos_task(86, (2, 3, 4), "Win three consecutive tricks", [t(WIN), t("3 tricks"), t("in a row")], "run", 3))
    add(_pos_task(87, (2, 3, 5), "Win exactly four tricks", [t(WIN), t("exactly"), t("4 tricks")], "exact", 4))
    add(
        _pos_task(
            88,
            (3, 3, 4),
            "Win exactly three consecutive tricks",
            [t(WIN), t("exactly 3 tricks,"), t("in a row")],
            "exact_run",
            3,
        )
    )
    add(
        _pos_task(
            89,
            (3, 3, 3),
            "Win exactly two consecutive tricks",
            [t(WIN), t("exactly 2 tricks,"), t("in a row")],
            "exact_run",
            2,
        )
    )
    add(
        _task(
            90,
            (3, 2, 2),
            "Win X tricks (predict the exact number and show)",
            [t(WIN), t("X tricks"), t("(say your number)")],
            "pred",
            prediction="open",
        )
    )
    add(
        _task(
            91,
            (4, 3, 3),
            "Win X tricks (predict the exact number but keep hidden)",
            [t(WIN), t("X tricks"), t("(keep it secret)")],
            "pred",
            prediction="hidden",
        )
    )
    add(
        _task(
            92,
            (4, 4, 4),
            "Win the same amount of pink and yellow cards (more than 0)",
            [t(WIN), t("as many"), s(P), t("as"), s(Y), t("(at least one)")],
            "same",
            {"suits": (P, Y)},
        )
    )
    ev(
        93,
        (2, 3, 3),
        "Win the same amount of green and yellow cards in a trick (more than 0)",
        [t(WIN), t("as many"), s(G), t("as"), s(Y), t("in one trick")],
        "equal",
        suits=(G, Y),
    )
    ev(
        94,
        (2, 3, 3),
        "Win the same amount of pink and blue cards in a trick (more than 0)",
        [t(WIN), t("as many"), s(P), t("as"), s(B), t("in one trick")],
        "equal",
        suits=(P, B),
    )
    add(
        _task(
            95,
            (1, 1, 1),
            "Win more yellow cards than blue cards",
            [t(WIN), t("more"), s(Y), t("than"), s(B)],
            "more",
            {"suits": (Y, B)},
        )
    )
    add(
        _task(
            96,
            (1, 1, 1),
            "Win more pink cards than green cards",
            [t(WIN), t("more"), s(P), t("than"), s(G)],
            "more",
            {"suits": (P, G)},
        )
    )
    return out


TASKS: list[Task] = _build()
BY_ID: dict[int, Task] = {x.id: x for x in TASKS}
assert sorted(BY_ID) == list(range(1, 97)), "the box has 96 task cards"


def clash(a: Task, b: Task, T: int) -> bool:
    """Can't be held by two different crew members: both need the same trick or the same card."""
    ta, ca = a.claims(T)
    tb, cb = b.claims(T)
    return bool(ta & tb) or bool(ca & cb)
