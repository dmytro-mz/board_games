"""A small, fast copy of an Azul position for bots that search: immutable tuples, bitmasks, no events.

It mirrors `azul.game.engine` (which stays the one source of truth for the rules; `tests/azul/test_bots.py` replays
random games through both and compares them) but plays only what a search needs: picking tiles, and the end of a
round (tiling, floors, the end of the game with its bonuses). What the next round will be filled with is not
simulated, since it is random.

A player is `(lcol, lcnt, filled, has, colhas, floor, score)`:
    lcol[i], lcnt[i]  colour and number of tiles on pattern line i (colour -1 when empty)
    filled[r]         bitmask of the columns of wall row r that hold a tile
    has[r]            bitmask of the colours in wall row r        colhas[c]  the same for column c
    floor             tiles on the floor line, the marker included    score   points
"""

from __future__ import annotations

from typing import NamedTuple

from azul.game.engine import COL_BONUS, COLOR_BONUS, FIRST, FLOOR, ROW_BONUS, Game, N

FLOOR_SUM = [0]
for _p in FLOOR:
    FLOOR_SUM.append(FLOOR_SUM[-1] + _p)
FLOOR_SLOTS = len(FLOOR)
FLOOR_MOVE = N  # the "line" of a move that drops the tiles on the floor

Player = tuple  # see the module docstring
Move = tuple[int, int, int]  # (source: factory index or -1 for the centre, colour, line 0..4 or FLOOR_MOVE)


class Pos(NamedTuple):
    free: bool
    fac: tuple  # per factory a tuple of 5 counts
    cen: tuple  # 5 counts
    mk: bool  # the marker lies in the centre
    cur: int  # the seat to move
    nxt: int  # who holds the marker (-1: nobody yet), starts the next round
    pl: tuple  # the players
    over: bool = False
    fresh: bool = False  # a round has just ended: the factories are not filled yet (unknown tiles)


def player_from_engine(p) -> Player:
    lcol = tuple(c for c, _ in p.lines)
    lcnt = tuple(n for _, n in p.lines)
    filled = tuple(sum(1 << c for c in range(N) if p.wall[r][c] >= 0) for r in range(N))
    has = tuple(sum(1 << t for t in set(p.wall[r]) if t >= 0) for r in range(N))
    colhas = tuple(sum(1 << p.wall[r][c] for r in range(N) if p.wall[r][c] >= 0) for c in range(N))
    return (lcol, lcnt, filled, has, colhas, len(p.floor), p.score)


def from_game(g: Game, seat: int) -> Pos:
    assert g.phase == "offer"
    fac = tuple(tuple(f.count(c) for c in range(N)) for f in g.factories)
    holder = next(
        (i for i, p in enumerate(g.players) if FIRST in p.floor), g.next_start if g.next_start is not None else -1
    )
    return Pos(
        g.free_wall, fac, tuple(g.center), g.marker, seat, holder, tuple(player_from_engine(p) for p in g.players)
    )


# ------------------------------------------------------------------ the wall
def score_at(filled: tuple | list, r: int, c: int) -> int:
    """Points for a tile laid at (r, c) (the same rule as `engine.tile_score`)."""
    m = filled[r]
    h = 1
    x = c - 1
    while x >= 0 and m >> x & 1:
        h += 1
        x -= 1
    x = c + 1
    while x < N and m >> x & 1:
        h += 1
        x += 1
    v = 1
    y = r - 1
    while y >= 0 and filled[y] >> c & 1:
        v += 1
        y -= 1
    y = r + 1
    while y < N and filled[y] >> c & 1:
        v += 1
        y += 1
    if h == 1 and v == 1:
        return 1
    return (h if h > 1 else 0) + (v if v > 1 else 0)


def spaces(free: bool, filled, has, colhas, r: int, color: int) -> list[int]:
    if has[r] >> color & 1:
        return []
    if not free:
        c = (color + r) % N
        return [c]
    return [c for c in range(N) if not filled[r] >> c & 1 and not colhas[c] >> color & 1]


def can_fill(free: bool, p: Player, line: int, color: int) -> bool:
    lcol, lcnt, filled, has, colhas = p[0], p[1], p[2], p[3], p[4]
    n = lcnt[line]
    if n >= line + 1 or (n and lcol[line] != color):
        return False
    return bool(spaces(free, filled, has, colhas, line, color))


# ------------------------------------------------------------------ moves
def moves(pos: Pos, per: int = N) -> list[Move]:
    """Every distinct move (identical factory displays count once). `per` keeps only that many pattern lines for each
    pick of tiles (the ones that waste the fewest tiles, finished lines first), besides the floor."""
    p = pos.pl[pos.cur]
    out: list[Move] = []
    seen = set()
    sources = []
    for i, f in enumerate(pos.fac):
        if any(f) and f not in seen:
            seen.add(f)
            sources.append((i, f))
    if any(pos.cen):
        sources.append((-1, pos.cen))
    free = pos.free
    for src, counts in sources:
        for color in range(N):
            if not counts[color]:
                continue
            n = counts[color]
            lines = [line for line in range(N) if can_fill(free, p, line, color)]
            if len(lines) > per:
                lcnt = p[1]
                lines.sort(key=lambda ln: (max(0, n - (ln + 1 - lcnt[ln])), -(lcnt[ln] + n >= ln + 1), -ln))
                lines = lines[:per]
            out.extend((src, color, line) for line in lines)
            out.append((src, color, FLOOR_MOVE))
    return out


def empty(pos: Pos) -> bool:
    return not any(pos.cen) and not any(any(f) for f in pos.fac)


def apply(pos: Pos, mv: Move) -> Pos:
    """Play a move; when the last tile is taken the round is resolved (`resolve`)."""
    src, color, line = mv
    seat = pos.cur
    if src >= 0:
        counts = pos.fac[src]
        n = counts[color]
        cen = tuple(pos.cen[c] + (counts[c] if c != color else 0) for c in range(N))
        fac = (*pos.fac[:src], (0, 0, 0, 0, 0), *pos.fac[src + 1 :])
        took = False
        mk = pos.mk
    else:
        n = pos.cen[color]
        cen = tuple(0 if c == color else pos.cen[c] for c in range(N))
        fac = pos.fac
        took = pos.mk
        mk = False
    lcol, lcnt, filled, has, colhas, floor, score = pos.pl[seat]
    add = 1 if took else 0
    if line == FLOOR_MOVE:
        add += n
    else:
        placed = min(n, line + 1 - lcnt[line])
        lcol = (*lcol[:line], color, *lcol[line + 1 :])
        lcnt = (*lcnt[:line], lcnt[line] + placed, *lcnt[line + 1 :])
        add += n - placed
    floor = min(FLOOR_SLOTS, floor + add)
    pl = (*pos.pl[:seat], (lcol, lcnt, filled, has, colhas, floor, score), *pos.pl[seat + 1 :])
    nxt = seat if took else pos.nxt
    new = Pos(pos.free, fac, cen, mk, (seat + 1) % len(pos.pl), nxt, pl)
    if empty(new):
        return resolve(new)
    return new


# ------------------------------------------------------------------ the end of a round
def _lay_best(free: bool, filled: list, has: list, colhas: list, r: int, color: int) -> tuple[int, int]:
    """Lay the tile of a complete line: the best space (the only one on the coloured side). (points, column)."""
    cols = spaces(free, filled, has, colhas, r, color)
    if not cols:
        return 0, -1
    best, best_c = -1.0, cols[0]
    for c in cols:
        v = score_at(filled, r, c) + (0.0 if len(cols) == 1 else _slack(filled, colhas, r, c))
        if v > best:
            best, best_c = v, c
    return score_at(filled, r, best_c), best_c


def _slack(filled, colhas, r: int, c: int) -> float:
    """Tie-break between spaces on the grey side: prefer the column that is already fuller."""
    return 0.01 * sum(1 for rr in range(N) if filled[rr] >> c & 1)


def lay_complete(free: bool, p: Player) -> Player:
    """The wall-tiling of one player: complete lines go to the wall (top to bottom), the floor is paid."""
    lcol, lcnt, filled, has, colhas, floor, score = p
    lcol, lcnt = list(lcol), list(lcnt)
    filled, has, colhas = list(filled), list(has), list(colhas)
    for r in range(N):
        if lcnt[r] == r + 1:
            color = lcol[r]
            pts, c = _lay_best(free, filled, has, colhas, r, color)
            if c >= 0:
                score += pts
                filled[r] |= 1 << c
                has[r] |= 1 << color
                colhas[c] |= 1 << color
            lcol[r], lcnt[r] = -1, 0
    score = max(0, score + FLOOR_SUM[floor])
    return (tuple(lcol), tuple(lcnt), tuple(filled), tuple(has), tuple(colhas), 0, score)


def bonus_of(p: Player) -> int:
    filled, colhas = p[2], p[4]
    rows = sum(1 for r in range(N) if filled[r] == 31)
    cols = sum(1 for c in range(N) if colhas[c].bit_count() == N)
    colors = sum(1 for k in range(N) if sum(1 for r in range(N) if p[3][r] >> k & 1) == N)
    return ROW_BONUS * rows + COL_BONUS * cols + COLOR_BONUS * colors


def resolve(pos: Pos) -> Pos:
    """Everything is taken: tile the walls, pay the floors, and either end the game or start the next round."""
    pl = tuple(lay_complete(pos.free, p) for p in pos.pl)
    ended = any(f == 31 for p in pl for f in p[2])
    if ended:
        pl = tuple((*p[:6], p[6] + bonus_of(p)) for p in pl)
    start = pos.nxt if pos.nxt >= 0 else pos.cur
    return Pos(pos.free, (), (0,) * N, True, start, -1, pl, over=ended, fresh=True)


def final_scores(pos: Pos) -> list[int]:
    return [p[6] for p in pos.pl]
