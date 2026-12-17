"""The Mosaicist: a look-ahead bot for Azul.

It plays the rest of the round in its head. Within a round Azul has no hidden information (what the next round is
filled with is random, and nobody can know it), so the bot searches the picks that remain: its own, then what the
others would take, as far as its node budget allows (the whole round when few tiles are left). Every position is
valued by what each player would have if their complete lines were tiled now and the floors paid, plus what the
unfinished lines and the shape of the wall are worth. When the round ends inside the search it is resolved exactly,
the end of the game included (rows, columns and colours bonuses), so the last rounds are played to the point.

Players choose by their own payoff: their value minus that of the best rivals. With two players that is minimax.
On the grey side of the board it also picks the wall space of a finished line.
"""

from __future__ import annotations

from azul.bots import sim
from azul.bots.base import Bot
from azul.bots.sim import FLOOR_MOVE, Move, Pos
from azul.game.engine import Action, Game, N

# What a tile in a row / column / colour group is worth on the way to the bonus (2 / 7 / 10 points when complete).
ROW_W = (0.0, 0.05, 0.25, 0.7, 1.4, 2.0)
COL_W = (0.0, 0.15, 0.7, 1.9, 3.8, 7.0)
COLOR_W = (0.0, 0.2, 0.9, 2.5, 5.5, 10.0)
# How likely a line that lacks 1..4 tiles is to be completed (before looking at what is on the table).
FINISH = (0.0, 0.88, 0.7, 0.52, 0.36, 0.25)
TEMPO = 0.8  # holding the first-player marker


def _potential(filled, colhas, has) -> float:
    total = 0.0
    for r in range(N):
        total += ROW_W[filled[r].bit_count()]
    for c in range(N):
        total += COL_W[colhas[c].bit_count()]
    for k in range(N):
        n = 0
        for r in range(N):
            n += has[r] >> k & 1
        total += COLOR_W[n]
    return total


def _delta(filled, colhas, has, r: int, c: int, color: int) -> float:
    """What a tile laid at (r, c) adds to the wall's potential."""
    nr = filled[r].bit_count()
    nc = colhas[c].bit_count()
    nk = sum(has[rr] >> color & 1 for rr in range(N))
    return (ROW_W[nr + 1] - ROW_W[nr]) + (COL_W[nc + 1] - COL_W[nc]) + (COLOR_W[nk + 1] - COLOR_W[nk])


class Tuning:
    """The weights of the valuation (what `bg azul eval` can compare)."""

    __slots__ = ("avail", "finish", "neg", "pot", "tempo")

    def __init__(
        self, neg: float = 1.0, pot: float = 1.15, tempo: float = TEMPO, finish: float = 0.25, avail: float = 0.6
    ) -> None:
        self.neg = neg  # how much of a deficit below 0 points still counts
        self.pot = pot  # scale of the wall's potential
        self.tempo = tempo
        self.finish = finish  # scale of the chance that an unfinished line is completed
        self.avail = avail  # how much of that chance depends on the tiles on the table


DEFAULT = Tuning()


def player_value(free: bool, p: tuple, avail: tuple, tempo: bool, tn: Tuning = DEFAULT) -> float:
    lcol, lcnt, filled, has, colhas, floor, score = p
    f, h, ch = list(filled), list(has), list(colhas)
    gain = 0
    for r in range(N):
        if lcnt[r] == r + 1:
            color = lcol[r]
            pts, c = sim._lay_best(free, f, h, ch, r, color)
            if c >= 0:
                gain += pts
                f[r] |= 1 << c
                h[r] |= 1 << color
                ch[c] |= 1 << color
    base = score + gain + sim.FLOOR_SUM[floor]
    value = (base if base >= 0 else base * tn.neg) + tn.pot * _potential(f, ch, h)
    for r in range(N):
        k = lcnt[r]
        if 0 < k < r + 1:
            color = lcol[r]
            cols = sim.spaces(free, f, h, ch, r, color)
            if not cols:
                value -= 0.5 * k  # tiles that will never find a space
                continue
            c = cols[0]
            m = r + 1 - k
            a = avail[color]
            q = tn.finish * FINISH[m] * (1 - tn.avail + tn.avail * min(1.0, a / m))
            value += q * (sim.score_at(f, r, c) + tn.pot * _delta(f, ch, h, r, c, color))
    if tempo:
        value += tn.tempo
    return value


class Mosaicist(Bot):
    def __init__(
        self,
        seed: int | None = None,
        depth: int = 5,
        beams: tuple[int, ...] = (16, 8, 6, 4, 3),
        budget: int = 20000,
        per: tuple[int, ...] = (5,),
        tuning: Tuning = DEFAULT,
        rival: float = 1.0,
    ) -> None:
        super().__init__(seed)
        self.rival = rival  # with 3-4 players: how much the best rival counts against the average of the rivals
        self.per = per
        self.tuning = tuning
        self.depth = depth
        self.beams = beams
        self.budget = budget
        self.nodes = 0

    # ------------------------------------------------------------------ valuing a position
    def _values(self, pos: Pos) -> list[float]:
        if pos.over:
            return [float(s) for s in sim.final_scores(pos)]
        self.nodes += 1
        n = len(pos.pl)
        if pos.fresh:
            per = (n * 2 + 1) * 4 / N  # factories: 5, 7 or 9, four tiles each, of five colours
            avail = (per,) * N
        else:
            avail = tuple(sum(f[c] for f in pos.fac) + pos.cen[c] for c in range(N))
        return [player_value(pos.free, pos.pl[i], avail, pos.nxt == i, self.tuning) for i in range(n)]

    def _payoff(self, values: list[float], seat: int) -> float:
        others = [v for i, v in enumerate(values) if i != seat]
        if len(others) == 1:
            return values[seat] - others[0]
        return values[seat] - self.rival * max(others) - (1 - self.rival) * sum(others) / len(others)

    # ------------------------------------------------------------------ the search
    def _search(self, pos: Pos, depth: int, level: int) -> tuple[list[float], Move | None]:
        """The values the players can expect from here, and the move of the one to play."""
        seat = pos.cur
        mvs = sim.moves(pos, self.per[min(level, len(self.per) - 1)])
        kids: list[tuple[float, Move, Pos, list[float]]] = []
        for mv in mvs:
            child = sim.apply(pos, mv)
            vals = self._values(child)
            kids.append((self._payoff(vals, seat) + self.rng.random() * 0.02, mv, child, vals))
        kids.sort(key=lambda k: -k[0])
        best = kids[0]
        if depth > 1 and self.nodes < self.budget:
            width = self.beams[min(level, len(self.beams) - 1)]
            best = None
            for pay, mv, child, vals in kids[:width]:
                if not (child.over or child.fresh):
                    vals, _ = self._search(child, depth - 1, level + 1)
                    pay = self._payoff(vals, seat) + self.rng.random() * 0.02
                if best is None or pay > best[0]:
                    best = (pay, mv, child, vals)
        return best[3], best[1]

    def _depth_for(self, pos: Pos) -> int:
        """Deeper when little is left to pick: the last picks of a round are searched to the end."""
        options = len(sim.moves(pos))
        if options <= 10:
            return 12
        if options <= 24:
            return self.depth + 1
        return self.depth

    # ------------------------------------------------------------------ the bot interface
    def choose(self, view: Game, seat: int) -> Action:
        if view.phase == "tiling":
            return self._wall(view, seat)
        pos = sim.from_game(view, seat)
        self.nodes = 0
        _, mv = self._search(pos, self._depth_for(pos), 0)
        assert mv is not None
        src, color, line = mv
        return {
            "type": "take",
            "source": "center" if src < 0 else src,
            "color": color,
            "line": "floor" if line == FLOOR_MOVE else line,
        }

    def _wall(self, view: Game, seat: int) -> Action:
        """Grey side: the space for a finished line. The one that scores most, then the one that builds the wall."""
        p = sim.player_from_engine(view.players[seat])
        row = view.pending[seat]
        color = p[0][row]
        filled, has, colhas = p[2], p[3], p[4]
        best: tuple[float, int] | None = None
        for c in sim.spaces(True, filled, has, colhas, row, color):
            v = sim.score_at(filled, row, c) + _delta(filled, colhas, has, row, c, color) + self.rng.random() * 0.01
            if best is None or v > best[0]:
                best = (v, c)
        assert best is not None
        return {"type": "wall", "col": best[1]}
