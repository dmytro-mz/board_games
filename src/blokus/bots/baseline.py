"""Yardsticks for measuring the Tactician (not offered in the lobby): a random player and a greedy one."""

from __future__ import annotations

from blokus.bots.base import Bot
from blokus.game.engine import Action, Game
from blokus.game.pieces import SIZES


class RandomBot(Bot):
    def choose(self, view: Game, color: int, seat: int) -> Action:
        piece, k, bit = self.rng.choice(list(view.placements(color)))
        return _action(view, color, piece, k, bit)


class GreedyBot(Bot):
    """Always the biggest piece it can place, at a random spot."""

    def choose(self, view: Game, color: int, seat: int) -> Action:
        moves = list(view.placements(color))
        top = max(SIZES[p] for p, _, _ in moves)
        piece, k, bit = self.rng.choice([m for m in moves if SIZES[m[0]] == top])
        return _action(view, color, piece, k, bit)


def _action(view: Game, color: int, piece: int, k: int, bit: int) -> Action:
    a: Action = {"type": "place", "piece": piece, "cells": [list(c) for c in view.cells(piece, k, bit)]}
    if view.puzzle:
        a["color"] = color
    return a
