"""One heuristic bot with several Styles. It plans a whole turn at once: which tokens to take, where each goes, which
Animal card to take and which cubes to place, scoring every candidate board with a fast copy of the game's scoring
plus a little foresight (how close the board is to the habitats on its cards, room left to build).

A bot sees only the engine's per-seat `View` (a copy of the game without the order of the pouch and the card pile).
It draws randomness only from its own seeded generator.
"""

from __future__ import annotations

import random
from dataclasses import dataclass
from functools import cache
from typing import Any

from harmonies.game import scoring
from harmonies.game.board import VALID_STACKS, cube_targets, layout, placements, stack_could_grow, stack_matches
from harmonies.game.cards import CARDS, GRAY, GREEN, RED, YELLOW
from harmonies.game.engine import MAX_ACTIVE, Action, Game

Stacks = tuple[tuple[str, ...], ...]
TREE = scoring.TREE_POINTS
MOUNTAIN = scoring.MOUNTAIN_POINTS
# Spirits that are easy to build towards come first (the bot has no better way to compare them before the game).
SPIRIT_ORDER = ("turtle", "butterfly", "deer", "owl", "marmot", "raven", "stork", "lion", "dragonfly", "ram")


@dataclass(frozen=True)
class Style:
    beam: int = 4  # boards kept after each token
    cards: int = 2  # Animal cards tried (besides taking none) as the thing to build for
    noise: float = 0.0  # random wobble added to every board's value (a careless player)
    foresight: float = 1.0  # weight of "close to completing a habitat"
    room: float = 1.2  # value of an empty space (the bot builds up before it fills the board)
    spaces: int = 5  # central spaces looked at
    power: float = 2.0  # how sharply being nearly done counts more than being half way
    pull: float = 0.55  # share of a card's remaining points that a finished habitat would be worth now


# ------------------------------------------------------------------ fast scoring (same numbers as game.scoring)
@cache
def _nb(side: str) -> tuple[tuple[int, ...], ...]:
    return layout(side).neighbors


def _components(members: set[int], nb: tuple[tuple[int, ...], ...]) -> list[list[int]]:
    seen: set[int] = set()
    out = []
    for s in members:
        if s in seen:
            continue
        seen.add(s)
        comp, todo = [s], [s]
        while todo:
            for j in nb[todo.pop()]:
                if j in members and j not in seen:
                    seen.add(j)
                    comp.append(j)
                    todo.append(j)
        out.append(comp)
    return out


def _river(blue: set[int], nb: tuple[tuple[int, ...], ...]) -> int:
    best = 0
    for comp in _components(blue, nb):
        if len(comp) <= best:
            continue
        for start in comp:
            dist = {start: 1}
            queue = [start]
            for cur in queue:
                for j in nb[cur]:
                    if j in blue and j not in dist:
                        dist[j] = dist[cur] + 1
                        queue.append(j)
            best = max(best, dist[queue[-1]])
    return best


def landscape(stacks: Stacks, side: str) -> int:
    nb = _nb(side)
    tops = [s[-1] if s else None for s in stacks]
    total = 0
    yellow: set[int] = set()
    blue: set[int] = set()
    for i, s in enumerate(stacks):
        t = tops[i]
        if t is None:
            continue
        if t == GREEN:
            total += TREE[len(s) - 1]
        elif t == GRAY:
            if any(tops[j] == GRAY for j in nb[i]):
                total += MOUNTAIN[len(s) - 1]
        elif t == RED:
            if len(s) == 2 and len({tops[j] for j in nb[i]} - {None}) >= 3:
                total += 5
        elif t == YELLOW:
            yellow.add(i)
        elif t == "blue":
            blue.add(i)
    total += 5 * sum(1 for c in _components(yellow, nb) if len(c) >= 2)
    if side == "A":
        total += scoring.river_points(_river(blue, nb))
    else:
        total += 5 * max(1, len(_components({i for i in range(len(stacks)) if tops[i] != "blue"}, nb)))
    return total


def spirit_value(key: str, stacks: Stacks, side: str) -> int:
    return scoring.spirit_points(key, list(stacks), side)


# ------------------------------------------------------------------ the planner
@cache
def _by_cell(side: str, card_id: int) -> dict[int, tuple[Any, ...]]:
    out: dict[int, list[Any]] = {}
    for p in placements(side, card_id):
        for cell, _ in p[1]:
            out.setdefault(cell, []).append(p)
    return {k: tuple(v) for k, v in out.items()}


class _State:
    """A candidate turn in progress: the board, the cards and the actions that lead here."""

    __slots__ = ("actions", "cards", "cubes", "done", "hand", "stacks", "value")

    def __init__(
        self,
        stacks: Stacks,
        cubes: frozenset[int],
        cards: tuple[tuple[int, int], ...],
        hand: tuple[str, ...],
        done: tuple[tuple[int, int], ...] = (),
    ):
        self.stacks = stacks
        self.cubes = cubes
        self.cards = cards  # ((card id, cubes placed), ...) for the cards above the board
        self.done = done  # the cards completed so far (they stay worth their points)
        self.hand = hand
        self.actions: list[Action] = []
        self.value = 0.0

    def copy(self) -> _State:
        s = _State(self.stacks, self.cubes, self.cards, self.hand, self.done)
        s.actions = list(self.actions)
        return s


class RangerBot:
    def __init__(self, seed: int, style: Style | None = None) -> None:
        self.rng = random.Random(seed)
        self.style = style or Style()

    # -------------------------------------------------------------- public: one whole turn
    def plan_turn(self, view: Game, seat: int) -> list[Action]:
        """The actions for the rest of this turn, ending with `end`. Playing them one by one is always legal."""
        side = view.side
        me = view.players[seat]
        actions: list[Action] = []
        cards = tuple((c.id, c.placed) for c in me.active)
        if view.needs_spirit(seat):
            assert me.spirit_options is not None
            pick = min(me.spirit_options, key=lambda c: SPIRIT_ORDER.index(CARDS[c].key) if c in range(32, 42) else 99)
            actions.append({"type": "spirit", "card": pick})
            cards = (*cards, (pick, 0))
        stacks: Stacks = tuple(me.stacks)
        cubes = frozenset(me.cubes)
        row = [c for c in view.row if c is not None]
        can_card = (not view.took_card) and len(cards) < MAX_ACTIVE
        self._ctx = _Ctx(view, seat)

        if view.took is not None:  # mid-turn (a human timed out): finish with the tokens already taken
            spaces: list[int | None] = [None]
            hand = tuple(view.hand)
        else:
            spaces = [i for i, t in enumerate(view.central) if t]
            hand = ()
        best: _State | None = None
        best_v = -1e18
        for space in spaces:
            tokens = hand if space is None else tuple(view.central[space])
            start = _State(stacks, cubes, cards, tokens, tuple((c.id, c.placed) for c in me.done))
            if space is not None:
                start.actions.append({"type": "take", "space": space})
            self._fill(start, side, full=True)
            for option in self._card_options(start, row, can_card):
                st = option
                finished = self._search(st, side)
                v = finished.value + self.rng.uniform(-1, 1) * self.style.noise
                if v > best_v:
                    best_v, best = v, finished
        assert best is not None
        out = actions + best.actions
        if view.solo and not any(a["type"] == "card" for a in out) and not view.took_card and view.deck:
            out.append(self._swap(view, best, side))
            out = [a for a in out if a]
        out.append({"type": "end"})
        return out

    def act(self, view: Game, seat: int) -> Action:
        """The next single action (for callers that want one at a time)."""
        return self.plan_turn(view, seat)[0]

    # -------------------------------------------------------------- choosing a card
    def _card_options(self, start: _State, row: list[int], can_card: bool) -> list[_State]:
        ctx = self._ctx
        opts = [start]
        if not can_card or not row:
            return opts
        scored = []
        for slot, card in enumerate(ctx.view.row):
            if card is None:
                continue
            fit = ctx.fit(card, start.stacks, start.cubes)
            scored.append((fit, slot, card))
        scored.sort(reverse=True)
        for _, slot, card in scored[: self.style.cards]:
            s = start.copy()
            s.cards = (*s.cards, (card, 0))
            s.actions.append({"type": "card", "slot": slot})
            self._fill(s, ctx.view.side, full=True)
            opts.append(s)
        return opts

    def _swap(self, view: Game, best: _State, side: str) -> Action:
        """Solo: with no card taken, replace the face-up card that suits the board least with the next one."""
        ctx = self._ctx
        worst = None
        low = 1e18
        for slot, card in enumerate(view.row):
            if card is None:
                continue
            fit = ctx.fit(card, best.stacks, best.cubes)
            if fit < low:
                low, worst = fit, slot
        return {"type": "swap_card", "slot": worst} if worst is not None and low < 0.2 else {}

    # -------------------------------------------------------------- search over the tokens in hand
    def _search(self, start: _State, side: str) -> _State:
        ctx = self._ctx
        beam = [start]
        for _ in range(len(start.hand)):
            nxt: dict[tuple[Stacks, tuple[str, ...]], _State] = {}
            for st in beam:
                for hi, color in enumerate(st.hand):
                    if color in st.hand[:hi]:
                        continue
                    cells = [i for i, s in enumerate(st.stacks) if i not in st.cubes and (*s, color) in ctx.valid]
                    if not cells:  # nowhere to put it: it leaves the game
                        t = st.copy()
                        t.hand = st.hand[:hi] + st.hand[hi + 1 :]
                        t.actions.append({"type": "discard", "token": hi})
                        nxt.setdefault((t.stacks, t.hand), t)
                        continue
                    for cell in cells:
                        t = st.copy()
                        t.stacks = (*st.stacks[:cell], (*st.stacks[cell], color), *st.stacks[cell + 1 :])
                        t.hand = st.hand[:hi] + st.hand[hi + 1 :]
                        t.actions.append({"type": "place", "token": hi, "cell": cell})
                        self._fill(t, side, changed=cell)
                        t.value = ctx.value(t, self.style)
                        key = (t.stacks, t.hand)
                        if key not in nxt or nxt[key].value < t.value:
                            nxt[key] = t
            beam = sorted(nxt.values(), key=lambda s: -s.value)[: self.style.beam]
            if not beam:
                break
        for st in beam:
            if not st.value:
                st.value = ctx.value(st, self.style)
        return max(beam, key=lambda s: s.value)

    def _fill(self, st: _State, side: str, changed: int | None = None, full: bool = False) -> None:
        """Put every cube that can go on the board right now (always worth it: points now, and the habitat may be
        gone once more tokens are stacked). `changed` is the cell a token just landed on: only habitats through it
        are new."""
        while True:
            options: list[tuple[float, int, int]] = []
            for k, (cid, placed) in enumerate(st.cards):
                card = CARDS[cid]
                if placed >= card.spaces:
                    continue
                if full or changed is None:
                    cells = cube_targets(side, cid, list(st.stacks), st.cubes)
                else:
                    cells = set()
                    for cube_cell, need in _by_cell(side, cid).get(changed, ()):
                        if cube_cell in st.cubes or cube_cell in cells:
                            continue
                        if all(stack_matches(st.stacks[i], n) for i, n in need):
                            cells.add(cube_cell)
                for cell in cells:
                    options.append((self._cube_value(st, cid, placed, cell), k, cell))
            if not options:
                return
            _, k, cell = max(options)
            cid, placed = st.cards[k]
            st.cubes = st.cubes | {cell}
            st.actions.append({"type": "cube", "card": k, "cell": cell})
            if placed + 1 >= CARDS[cid].spaces:  # a finished card leaves the cards above the board (as in the engine)
                st.cards = st.cards[:k] + st.cards[k + 1 :]
                st.done = (*st.done, (cid, placed + 1))
            else:
                st.cards = (*st.cards[:k], (cid, placed + 1), *st.cards[k + 1 :])
            # more cubes may follow (another card, or the same card elsewhere): look at the whole board again
            full = True

    def _cube_value(self, st: _State, cid: int, placed: int, cell: int) -> float:
        card = CARDS[cid]
        gain = (
            scoring.animal_points(cid, placed + 1) - scoring.animal_points(cid, placed) if card.kind == "animal" else 6
        )
        top = st.stacks[cell][-1]
        # prefer a cell nothing more can be built on: a cube there blocks the least
        blocks = 0.5 if top in ("blue", "yellow", "red") or len(st.stacks[cell]) >= 3 else 1.0
        return gain - blocks * 0.1


class _Ctx:
    """What one planning call knows: the game view, and caches for the values of boards."""

    def __init__(self, view: Game, seat: int) -> None:
        self.view = view
        self.seat = seat
        self.valid = VALID_STACKS
        self.side = view.side
        self.cache: dict[Any, float] = {}

    # -------------------------------------------------------------- how close is the board to a card's habitat
    def fit(self, card_id: int, stacks: Stacks, cubes: frozenset[int]) -> float:
        """0..1: the best share of the card's tokens already standing (1 minus the share still to place)."""
        best = 0.0
        for cube_cell, cells in placements(self.side, card_id):
            if cube_cell in cubes:
                continue
            need_total = have = 0
            for i, need in cells:
                need_total += len(need)
                s = stacks[i]
                if not stack_could_grow(s, need):
                    break
                have += len(s)
            else:
                best = max(best, have / need_total)
        return best

    def value(self, st: _State, style: Style) -> float:
        key = (st.stacks, st.cubes, st.cards, st.done)
        hit = self.cache.get(key)
        if hit is not None:
            return hit
        v = landscape(st.stacks, self.side)
        empties = sum(1 for s in st.stacks if not s)
        v += style.room * empties
        for cid, placed in [*st.cards, *st.done]:
            card = CARDS[cid]
            if card.kind == "animal":
                v += scoring.animal_points(cid, placed)
        for cid, _ in st.done:
            if CARDS[cid].kind == "spirit":
                v += spirit_value(CARDS[cid].key, st.stacks, self.side)
        for cid, placed in st.cards:
            card = CARDS[cid]
            if card.kind == "spirit":
                if placed:
                    v += spirit_value(card.key, st.stacks, self.side)
                    continue
                gain = max(8, spirit_value(card.key, st.stacks, self.side))
            else:
                if placed >= card.spaces:
                    continue
                gain = card.points[-1] - scoring.animal_points(cid, placed)
            p = self.fit(cid, st.stacks, st.cubes)
            v += style.foresight * gain * (p**style.power) * style.pull
        self.cache[key] = v
        return v


__all__ = ["RangerBot", "Style", "landscape"]
