"""The Tactician: a one-colour-at-a-time search bot for Blokus.

For the colour on turn it looks at every legal placement (a whole move list costs about a tenth of a millisecond
thanks to the bitboards) and does three things:

1. a cheap score for each of them: the size of the piece, the free corners its colour keeps, the corners it takes
   away from the others, the pull towards the middle early on;
2. a real evaluation of the best few: lay the piece down and measure how many squares every colour could still
   cover with its very next piece (its "reach"), which is what Blokus is really about: room to keep playing;
3. a short look ahead for the best of those: the other colours answer with their best cheap move until it is this
   colour's turn again, and the position is measured once more.

Friends (a team mate, the partner colour in a two-player game) count for the player, enemies against. The shared
colour of a three-player game counts for nobody, but it can still shut enemies in. It sees only `Game.view(seat)`.
"""

from __future__ import annotations

from dataclasses import dataclass

from blokus.bots.base import Bot
from blokus.game.engine import Action, Game
from blokus.game.pieces import MONOMINO, SIZES


@dataclass(frozen=True)
class Style:
    shortlist: int = 24  # placements measured for real
    lookahead: int = 5  # of those, how many get the answer of the other colours as well (0: none)
    corner: float = 1.0  # a free corner square kept
    block: float = 1.2  # an enemy corner square taken away
    size: float = 3.0  # a square placed
    reach: float = 0.55  # a square a colour could still cover next turn
    enemy: float = 0.5  # how much an enemy's room counts compared with ours
    center: float = 1.5  # the pull to the middle in the opening
    noise: float = 0.4  # a little random wobble, so no two games are alike


DEFAULT = Style()


def _friends(game: Game, seat: int, color: int) -> tuple[list[int], list[int], list[int]]:
    """(colours that count for this player, enemies, neutral colours)."""
    v = game.v
    if v.puzzle:
        return [0, 1, 2, 3], [], []
    mine: set[int] = set()
    for grp in v.groups:
        if seat in grp:
            mine = {c for s in grp for c in v.seat_colors[s]}
    neutral = [v.shared] if v.shared >= 0 else []
    enemies = [c for c in range(4) if c not in mine and c not in neutral]
    return sorted(mine), enemies, neutral


class Tactician(Bot):
    def __init__(self, seed: int | None = None, style: Style = DEFAULT) -> None:
        super().__init__(seed)
        self.style = style

    # ------------------------------------------------------------------ the cheap score
    def _rank(self, game: Game, color: int, mine: list[int], enemies: list[int]) -> list[tuple[float, int, int, int]]:
        st = self.style
        g = game.g
        own = game.own[color]
        occ = game.occ
        S = g.S
        # free corner squares of every enemy (where it could still put a piece down)
        anchors = []
        for e in enemies:
            t = game.touch(e)
            anchors.append((t if t is not None else 0) & ~game.forbidden(e))
        cx, cy = (g.w - 1) / 2, (g.h - 1) / 2
        opening = max(0.0, 1.0 - len(game.placed[color]) / 7.0)
        rng = self.rng
        scored = []
        forb_base = occ | g.outside
        apart = game.v.apart
        for piece, k, bit in game.placements(color):
            m = g.masks[piece][k] << bit
            n_own = own | m
            if apart:
                edge = ((n_own << 1) | (n_own >> 1) | (n_own << S) | (n_own >> S)) & g.board
                forb = forb_base | m | edge
            else:
                forb = forb_base | m
            diag = ((n_own << (S + 1)) | (n_own << (S - 1)) | (n_own >> (S + 1)) | (n_own >> (S - 1))) & g.board
            corners = (diag & ~forb).bit_count()
            blocked = sum((a & m).bit_count() for a in anchors)
            score = st.size * SIZES[piece] + st.corner * corners + st.block * blocked
            if opening:
                x, y = (bit % S) + 0.0, (bit // S) + 0.0
                size_x = max(x for x, _ in game.cells(piece, k, bit)) - x
                size_y = max(y for _, y in game.cells(piece, k, bit)) - y
                d = abs(x + size_x / 2 - cx) + abs(y + size_y / 2 - cy)
                score -= st.center * opening * d / 2
            if piece == MONOMINO and len(game.remaining[color]) > 1:
                score -= 6.0  # the single square is for the end (and worth 5 extra as the last piece)
            if st.noise:
                score += rng.gauss(0.0, st.noise)
            scored.append((score, piece, k, bit))
        scored.sort(key=lambda t: -t[0])
        return scored

    # ------------------------------------------------------------------ the real measure
    def _value(self, game: Game, mine: list[int], enemies: list[int]) -> float:
        st = self.style
        base = sum(SIZES[p] for p in game.v.pieces)

        def worth(c: int) -> float:
            placed = base - sum(SIZES[p] for p in game.remaining[c])
            return st.reach * game.reach(c) + st.size * placed

        return sum(worth(c) for c in mine) - st.enemy * sum(worth(c) for c in enemies)

    def _answer(self, game: Game, color: int) -> None:
        """Let the colours after `color` play their best cheap move, up to the colour's next turn (in place)."""
        for step in range(1, 4):
            c = (color + step) % 4
            if game.out[c] or not game.remaining[c]:
                continue
            m, e, _ = _friends(game, game.controller(c), c)
            ranked = self._rank(game, c, m, e)
            if not ranked:
                continue
            _, piece, k, bit = ranked[0]
            mask = game.g.masks[piece][k] << bit
            game.own[c] |= mask
            game.occ |= mask
            game.remaining[c].remove(piece)

    def choose(self, view: Game, color: int, seat: int) -> Action:
        st = self.style
        mine, enemies, _ = _friends(view, seat, color)
        ranked = self._rank(view, color, mine, enemies)
        if not ranked:
            raise ValueError("no legal move")
        shortlist = ranked[: st.shortlist]
        scored = []
        for s1, piece, k, bit in shortlist:
            after = view.after(color, piece, k, bit)
            val = self._value(after, mine, enemies)
            wobble = self.rng.gauss(0.0, 2 * st.noise) if st.noise else 0.0
            scored.append((val + 0.05 * s1 + wobble, piece, k, bit, after))
        scored.sort(key=lambda t: -t[0])
        best = scored[0]
        if st.lookahead and not view.puzzle:
            deeper = []
            for val, piece, k, bit, after in scored[: st.lookahead]:
                future = after.clone()
                self._answer(future, color)
                deeper.append((self._value(future, mine, enemies) + val * 0.5, piece, k, bit, after))
            deeper.sort(key=lambda t: -t[0])
            best = deeper[0]
        _, piece, k, bit, _ = best
        action: Action = {"type": "place", "piece": piece, "cells": [list(c) for c in view.cells(piece, k, bit)]}
        if view.puzzle:
            action["color"] = color
        return action
