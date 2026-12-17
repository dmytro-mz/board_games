"""Yardsticks for `bg azul eval`: they are not offered in the lobby."""

from __future__ import annotations

from azul.bots import sim
from azul.bots.base import Bot
from azul.bots.mosaicist import _delta, player_value
from azul.game.engine import Action, Game


class RandomBot(Bot):
    def choose(self, view: Game, seat: int) -> Action:
        return self.rng.choice(view.legal_actions(seat))


class GreedyBot(Bot):
    """Looks one pick ahead: the move that leaves its own wall and lines in the best shape, whatever the others do."""

    def choose(self, view: Game, seat: int) -> Action:
        if view.phase == "tiling":
            p = sim.player_from_engine(view.players[seat])
            row = view.pending[seat]
            color = p[0][row]
            cols = sim.spaces(True, p[2], p[3], p[4], row, color)
            col = max(cols, key=lambda c: sim.score_at(p[2], row, c) + _delta(p[2], p[4], p[3], row, c, color))
            return {"type": "wall", "col": col}
        pos = sim.from_game(view, seat)
        best, pick = -1e9, None
        for mv in sim.moves(pos):
            child = sim.apply(pos, mv)
            if child.over or child.fresh:
                value = child.pl[seat][6]
            else:
                avail = tuple(sum(f[c] for f in child.fac) + child.cen[c] for c in range(5))
                value = player_value(child.free, child.pl[seat], avail, child.nxt == seat)
            value += self.rng.random() * 0.01
            if value > best:
                best, pick = value, mv
        assert pick is not None
        src, color, line = pick
        return {
            "type": "take",
            "source": "center" if src < 0 else src,
            "color": color,
            "line": "floor" if line == sim.FLOOR_MOVE else line,
        }
