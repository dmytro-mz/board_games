"""One search bot in three strengths.

It looks at every legal action on its view of the game, plays the rest of its own turn greedily (each prompt is answered
with the answer that looks best), scores the position it ends with, and, if `depth` is 2, assumes the opponent then
answers with the move that is best for them. The score (`value`) counts what wins this game: coins, regions held,
Units and Fortresses, how close each character is on the Quest track, Race symbols, tokens, Skills and chains.
"""

from __future__ import annotations

from lotrduel.bots.base import Bot
from lotrduel.game.data import CARDS, EAGLE, FELLOWSHIP, FRODO_START, REGIONS, TOKENS, token_effect
from lotrduel.game.engine import Action, Game

WIN = 1_000_000.0
RACE_VALUE = (0.0, 1.5, 3.5, 6.0, 9.5, 15.0, 0.0)
TOKEN_VALUE = {
    "eagle": 5.0,
    "skill_any": 6.0,
    "landmark_free": 3.0,
    "landmark_turn": 3.0,
    "green_moves": 2.0,
    "yellow_turn": 3.0,
    "red_anywhere": 3.0,
    "blue_unit": 3.0,
    "chain_coins": 3.0,
    "yellow_quest": 3.0,
    "red_unit": 3.0,
    "discard_double": 2.0,
}
assert all(token_effect(t) in TOKEN_VALUE or token_effect(t).startswith(("ent_", "wiz_")) for t in TOKENS)


def quest_progress(g: Game, seat: int) -> int:
    """How far `seat` is from its goal, 0..14: Frodo's steps towards Mount Doom, or the gap the Nazgûl has closed."""
    return g.frodo - FRODO_START if seat == FELLOWSHIP else FRODO_START - (g.frodo - g.nazgul)


def side_value(g: Game, p: int) -> float:
    late = g.chapter / 3
    present = len(g.present(p))
    v = 1.0 * g.coins[p]
    v += (3.0 + 2.0 * late) * present + (6.0 if present == 6 else 0.0)
    v += 0.9 * g.units_on_board(p) + 2.0 * g.fortresses_on_board(p)
    prog = quest_progress(g, p)
    v += 1.5 * prog + (3.0 * (prog - 8) if prog > 8 else 0.0)
    symbols = set(g.race_symbols(p))
    if any(token_effect(t) == "eagle" for t in g.tokens_owned[p]):
        symbols.add(EAGLE)
    v += RACE_VALUE[min(6, len(symbols))]
    v += sum(TOKEN_VALUE.get(token_effect(t), 4.0) for t in g.tokens_owned[p])
    slots = g.skill_slots(p)
    v += (2.6 - 0.7 * g.chapter) * len(slots)
    v += 1.0 * len(g.chain_symbols(p))
    v += 2.0 * len(g.tiles_owned[p])
    v += 0.4 * len(g.area[p])
    return v


def value(g: Game, me: int) -> float:
    if g.over:
        return 0.0 if g.winner is None else (WIN if g.winner == me else -WIN)
    return side_value(g, me) - 0.9 * side_value(g, 1 - me)


class Searcher(Bot):
    def __init__(self, seed: int | None = None, depth: int = 1, noise: float = 0.0, blunder: float = 0.0) -> None:
        super().__init__(seed)
        self.depth = depth
        self.noise = noise
        self.blunder = blunder

    # ------------------------------------------------------------------ one turn, played greedily
    def _finish(self, g: Game, seat: int) -> None:
        """Answer the prompts of `seat`'s own turn, each time with the answer that scores best."""
        while not g.over and g.current == seat and g.pending is not None:
            best, best_v = None, -float("inf")
            for a in g.legal_actions(seat):
                h = g.clone()
                h.step(seat, a)
                v = value(h, seat)
                if v > best_v:
                    best, best_v = a, v
            assert best is not None
            g.step(seat, best)

    def _score(self, g: Game, seat: int, action: Action, depth: int) -> float:
        h = g.clone()
        h.step(seat, action)
        self._finish(h, seat)
        if h.over or depth <= 1 or h.current == seat:
            return value(h, seat)
        opp = h.current
        worst = float("inf")
        for a in h.legal_actions(opp):
            k = h.clone()
            k.step(opp, a)
            self._finish(k, opp)
            worst = min(worst, value(k, seat))
        return worst

    def act(self, view: Game, seat: int) -> Action:
        legal = view.legal_actions(seat)
        if len(legal) == 1:
            return legal[0]
        if view.pending is None and self.blunder and self.rng.random() < self.blunder:
            return self.rng.choice(legal)
        depth = self.depth if view.pending is None else 1
        best, best_v = legal[0], -float("inf")
        for a in legal:
            v = self._score(view, seat, a, depth)
            if self.noise:
                v += self.rng.gauss(0.0, self.noise)
            if v > best_v:
                best, best_v = a, v
        return best


__all__ = ["CARDS", "REGIONS", "Searcher", "value"]
