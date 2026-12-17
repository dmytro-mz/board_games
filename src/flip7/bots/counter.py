"""The Card Counter: the one strong Flip 7 bot.

Flip 7 has no hidden hands, only the order of the draw pile, and the pile's *contents* are public (every card is
either in the pile, on the table or in the discard pile). The Counter knows exactly what is left and works out, for
every line on the table, what Hitting is worth against Staying:

* a **line** is (the Number cards held as a bit mask, the +N points, ×2 or not, Second Chance or not);
* `tail(line)` is the optimal stopping value of a line when only Number cards are drawn (the other cards change little
  and are skipped), over the cards left in the pile (probabilities fixed at what is in the pile now);
* `value(line, depth)` looks the first `depth` draws ahead with every kind of card (a Freeze or Flip Three drawn on
  the way is handed to an opponent, a modifier changes the line, a duplicate busts unless a Second Chance is held),
  then continues with `tail`.

Hit when the value of drawing beats the points of the line, Stay otherwise. Where the Counter stands in the race to 200
shapes what points are worth (`Utility`): a line that would take it past 200 while ahead is worth more. And when an
opponent has already banked a total of 200 or more that staying cannot match, the game ends this round with a loss for
the Counter unless its line gets past that total: points no longer matter, only the chance to get there (`Utility.chase`),
so it gambles on whatever gives the best chance (also with a long line, also without a Second Chance).

Who gets a Freeze or a Flip Three: the opponent for whom the card is worth the most to the Counter. A Freeze takes
away what a player would still have gained by hitting (`value - stay`); a Flip Three forces three cards on a line
(`value - flipped`); a spare Second Chance goes to whoever profits least. The Counter itself is a candidate too:
it freezes itself when staying is worth more than hitting, and flips three for itself when that is worth more than
the opponents' misfortune.

The decision is a fixed amount of arithmetic (no clock, no randomness): a few milliseconds.
"""

from __future__ import annotations

from collections.abc import Callable

from flip7.bots.base import Bot
from flip7.game import cards as cd
from flip7.game.engine import Action, View

Line = tuple[int, int, bool, bool]  # (mask of the numbers held, +N points, ×2, Second Chance)

_NUM_SUM = [0] * (1 << 13)
for _m in range(1, 1 << 13):
    _low = (_m & -_m).bit_length() - 1
    _NUM_SUM[_m] = _NUM_SUM[_m & (_m - 1)] + _low

FREEZE_BONUS = 2.0  # what a Freeze or Flip Three drawn on the way is worth when it is handed to an opponent
FLIP3_BONUS = 2.0
LOOKAHEAD = 2  # draws looked at with every kind of card before the tail takes over


def line_of(view: View, seat: int) -> Line:
    mask = 0
    for c in view.numbers[seat]:
        mask |= 1 << cd.VALUE[c]
    plus = sum(cd.VALUE[c] for c in view.mods[seat] if cd.KIND[c] == cd.PLUS)
    times = any(cd.KIND[c] == cd.TIMES for c in view.mods[seat])
    return mask, plus, times, view.chance[seat]


def points(line: Line) -> int:
    mask, plus, times, _ = line
    total = _NUM_SUM[mask] * (2 if times else 1) + plus
    return total + (cd.FLIP_BONUS if mask.bit_count() >= cd.FLIP_TARGET else 0)


class Utility:
    """What `p` points of this round are worth to a player: themselves, plus a bonus when they would end the game
    ahead (their total reaches 200 and is clearly above what the best opponent can have after the round)."""

    def __init__(self, total: int = 0, best_other: int = 0, race: bool = False, chase: int | None = None) -> None:
        self.total = total
        self.best_other = best_other
        self.race = race
        self.chase = chase  # the total of an opponent who has already won unless this player gets past it

    def __call__(self, p: float) -> float:
        if self.chase is not None:  # only getting past the leader counts; a tie means another round
            mine = self.total + p
            return (1.0 if mine > self.chase else 0.4 if mine == self.chase else 0.0) + 0.001 * p
        if not self.race:
            return p
        mine = self.total + p
        if mine >= cd.WIN_SCORE:
            return p + (30.0 if mine > self.best_other + 12 else 10.0)
        return p


class Evaluator:
    """Values of lines against the cards left in the pile."""

    def __init__(self, unseen: list[int], others_in: bool, utility: Callable[[float], float], bonus: float = 1.0) -> None:
        self.bonus = bonus  # scales what a handed-on Freeze or Flip Three is worth (points), 0 when values are chances
        total = max(1, sum(unseen))
        self.p = [x / total for x in unseen]
        numbers = sum(unseen[:13])
        self.q = [unseen[v] / numbers if numbers else 0.0 for v in range(13)]
        self.others_in = others_in
        self.u = utility
        self._tail: dict[Line, float] = {}
        self._value: dict[tuple[Line, int], float] = {}
        self._forced: dict[tuple[Line, int], float] = {}

    def stay(self, line: Line) -> float:
        return self.u(points(line))

    # -- the optimal stopping value when only Number cards are drawn
    def tail(self, line: Line) -> float:
        hit = self._tail.get(line)
        if hit is not None:
            return hit
        mask, plus, times, chance = line
        stay = self.stay(line)
        best = stay
        if mask.bit_count() < cd.FLIP_TARGET:
            exp = 0.0
            for v in range(13):
                q = self.q[v]
                if q == 0.0:
                    continue
                bit = 1 << v
                if mask & bit:
                    if chance:
                        exp += q * self.tail((mask, plus, times, False))
                    continue  # a bust is worth 0
                exp += q * self.tail((mask | bit, plus, times, chance))
            best = max(stay, exp)
        self._tail[line] = best
        return best

    # -- a draw of any card
    def _after(self, line: Line, t: int, depth: int) -> float:
        """The value of having drawn a card of type `t` (`depth` decisions still to look ahead)."""
        mask, plus, times, chance = line
        kind = cd.KIND[cd.FIRST_OF_TYPE[t]]
        if kind == cd.NUMBER:
            bit = 1 << t
            if mask & bit:
                return self.value((mask, plus, times, False), depth) if chance else 0.0
            new = (mask | bit, plus, times, chance)
            if new[0].bit_count() >= cd.FLIP_TARGET:
                return self.stay(new)
            return self.value(new, depth)
        if kind == cd.PLUS:
            return self.value((mask, plus + cd.VALUE[cd.FIRST_OF_TYPE[t]], times, chance), depth)
        if kind == cd.TIMES:
            return self.value((mask, plus, True, chance), depth)
        if kind == cd.CHANCE:
            return self.value((mask, plus, times, True), depth)
        if kind == cd.FREEZE:
            return self.value(line, depth) + FREEZE_BONUS * self.bonus if self.others_in else self.stay(line)
        return self.value(line, depth) + FLIP3_BONUS * self.bonus if self.others_in else self.forced(line, 3)

    def hit(self, line: Line, depth: int = LOOKAHEAD) -> float:
        """What drawing a card is worth: the average over the cards left in the pile."""
        if depth <= 0:
            return self.tail(line)
        return sum(p * self._after(line, t, depth - 1) for t, p in enumerate(self.p) if p)

    def value(self, line: Line, depth: int = LOOKAHEAD) -> float:
        key = (line, depth)
        got = self._value.get(key)
        if got is None:
            got = max(self.stay(line), self.hit(line, depth)) if depth > 0 else self.tail(line)
            self._value[key] = got
        return got

    def forced(self, line: Line, k: int) -> float:
        """The value of a line after it was made to flip `k` cards (a Flip Three), then playing on."""
        if k == 0:
            return self.tail(line)
        key = (line, k)
        got = self._forced.get(key)
        if got is not None:
            return got
        mask, plus, times, chance = line
        exp = 0.0
        for t, p in enumerate(self.p):
            if not p:
                continue
            kind = cd.KIND[cd.FIRST_OF_TYPE[t]]
            if kind == cd.NUMBER:
                bit = 1 << t
                if mask & bit:
                    exp += p * self.forced((mask, plus, times, False), k - 1) if chance else 0.0
                    continue
                new = (mask | bit, plus, times, chance)
                exp += p * (self.stay(new) if new[0].bit_count() >= cd.FLIP_TARGET else self.forced(new, k - 1))
            elif kind == cd.PLUS:
                exp += p * self.forced((mask, plus + cd.VALUE[cd.FIRST_OF_TYPE[t]], times, chance), k - 1)
            elif kind == cd.TIMES:
                exp += p * self.forced((mask, plus, True, chance), k - 1)
            elif kind == cd.CHANCE:
                exp += p * self.forced((mask, plus, times, True), k - 1)
            else:  # a Freeze or Flip Three flipped on the way is set aside and handed out afterwards
                exp += p * self.forced(line, k - 1)
        self._forced[key] = exp
        return exp


class Counter(Bot):
    """Counts the cards, weighs Hit against Stay, and uses Freeze and Flip Three where they hurt the most."""

    def choose(self, view: View) -> Action:
        if len(view.legal) == 1:
            return view.legal[0]
        if view.phase == "assign":
            assert view.pending is not None
            return self._assign(view)
        return self._hit_or_stay(view)

    # ------------------------------------------------------------------ hit or stay
    def _context(self, view: View) -> tuple[Evaluator, Evaluator]:
        others = [s for s in range(view.n) if s != view.seat]
        others_in = any(view.status[s] == "active" for s in others)
        best_other = max(view.totals[s] for s in others)
        plain = Evaluator(view.unseen, True, Utility())
        chase = self._chase(view)
        if chase is not None:
            return Evaluator(view.unseen, others_in, Utility(view.totals[view.seat], best_other, chase=chase), bonus=0.0), plain
        mine = Utility(view.totals[view.seat], best_other, race=True)
        return Evaluator(view.unseen, others_in, mine), plain

    @staticmethod
    def _chase(view: View) -> int | None:
        """The total an opponent has banked this round (stayed, frozen, or still at their total) if it already ends the game
        and staying would not catch up with it; None otherwise."""
        banked = 0
        for s in range(view.n):
            if s == view.seat:
                continue
            gets = points(line_of(view, s)) if view.status[s] in ("stay", "frozen") else 0
            banked = max(banked, view.totals[s] + gets)
        if banked < cd.WIN_SCORE:
            return None
        mine = view.totals[view.seat] + (points(line_of(view, view.seat)) if view.can_stay else 0)
        return banked if mine < banked else None

    def _hit_or_stay(self, view: View) -> Action:
        me, _ = self._context(view)
        line = line_of(view, view.seat)
        if not view.can_stay:
            return {"type": "hit"}
        return {"type": "hit"} if me.hit(line) > me.stay(line) else {"type": "stay"}

    # ------------------------------------------------------------------ who gets an Action card
    def _assign(self, view: View) -> Action:
        pend = view.pending
        assert pend is not None
        me, plain = self._context(view)
        card = pend["card"]
        kind = cd.KIND[card]
        best: tuple[float, int] | None = None
        for t in pend["targets"]:
            line = line_of(view, t)
            if kind == cd.CHANCE:  # whoever gains least from it
                with_chance = (line[0], line[1], line[2], True)
                score = -(plain.value(with_chance) - plain.value(line))
            else:
                ev = me if t == view.seat else plain
                has = view.can_stay if t == view.seat else bool(view.numbers[t] or view.mods[t] or view.chance[t])
                now = ev.value(line) if has or kind == cd.FLIP3 else ev.hit(line)
                if kind == cd.FREEZE:
                    banked = ev.stay(line) if has else 0.0
                    change = banked - now  # what the frozen player gets minus what they would have got
                else:
                    change = ev.forced(line, 3) - now
                score = change if t == view.seat else -change * self._weight(view, t)
            if best is None or score > best[0]:
                best = (score, t)
        assert best is not None
        return {"type": "assign", "target": best[1]}

    @staticmethod
    def _weight(view: View, target: int) -> float:
        """How much an opponent's points matter to the Counter: the leaders' most."""
        mine = view.totals[view.seat]
        return 0.8 if view.totals[target] >= max(mine, 100) else 0.5
