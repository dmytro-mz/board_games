"""The Vizier: looks at the cards it can take, weighs what each move leaves on the table, expects the opponent's best
reply (two plies), over several deals of the cards nobody has seen yet.

Evaluation (`value`): victory points as they stand (military zone, buildings, Wonders, Progress tokens), coins at what
they can still buy, production (which also makes the opponent's trading dearer), scientific symbols (the sixth wins),
chaining symbols, Progress tokens that pay off through play, and the Conflict pawn (a capital within reach is a loss).
"""

from __future__ import annotations

from wondersduel.bots.base import Bot
from wondersduel.game.data import CAPITAL, RESOURCES, WONDERS
from wondersduel.game.engine import Action, Game

WIN = 1000.0
UNIT = (1.0, 0.8, 0.45, 0.2)  # worth of the 1st, 2nd, 3rd… unit of a resource

# What the evaluation is worth, tuned by self-play (`scripts/wondersduel/tune.py`).
WEIGHTS: dict[str, float] = {
    "coin1": 0.825, "coin2": 0.27, "coin3": 0.34, "coin_cap": 14.0, "coin_over": 0.5,
    "prod1": 6.075, "prod2": 5.569, "prod3": 0.35, "choice": 1.2, "trade1": 0.7,
    "trade2": 0.4, "sci1": 0.8, "sci2": 2.6, "sci3": 5.2, "sci4": 9.5,
    "sci5": 17.0, "single": 0.4, "chain": 0.18, "architecture": 3.0, "theology": 3.2,
    "masonry": 2.6, "economy": 2.8, "strategy": 2.2, "urbanism": 1.5, "mil_lin": 0.42,
    "mil_quad": 0.18, "mil_danger": 5.0, "mil_push": 0.5, "again": 1.0, "unbuilt": 0.0,
}  # fmt: skip
SCIENCE_WIN_VALUE = 100.0

WONDER_VALUE = {  # what winning the draft for a Wonder is worth: its effect plus points, less what it costs to build
    "pyramids": 7.0,
    "sphinx": 8.0,
    "temple_of_artemis": 9.0,
    "hanging_gardens": 7.5,
    "appian_way": 7.0,
    "piraeus": 6.5,
    "great_library": 6.5,
    "great_lighthouse": 6.0,
    "mausoleum": 5.5,
    "colossus": 6.0,
    "statue_of_zeus": 5.5,
    "circus_maximus": 5.0,
}


def side_value(g: Game, s: int, w: dict[str, float]) -> float:
    age = max(g.age, 1)
    city = g.city(s)
    sc = g.score(s)
    v = float(sc["total"] - sc["coins"])
    c = g.coins[s]
    v += w[f"coin{age}"] * (min(c, w["coin_cap"]) + w["coin_over"] * max(0.0, c - w["coin_cap"]))
    pw = w[f"prod{age}"]
    for r in RESOURCES:
        n = city.fixed.get(r, 0)
        v += pw * sum(UNIT[min(i, 3)] for i in range(n))
    v += w["choice"] * pw * len(city.choices)
    v += (w["trade1"] if age == 1 else w["trade2"] if age == 2 else 0.0) * len(city.trade)
    d = len(city.science)
    if d:
        v += w[f"sci{d}"] if d < 6 else SCIENCE_WIN_VALUE
    if age < 3:
        v += w["single"] * sum(1 for n in city.science.values() if n == 1) + w["chain"] * len(city.chains)
    unbuilt = sum(1 for x in g.wonders[s] if x not in g.built)
    v += w["unbuilt"] * unbuilt
    for t in g.tokens[s]:
        if t == "architecture":
            v += w["architecture"] if unbuilt else 0.4
        elif t == "theology":
            v += w["theology"] if unbuilt else 0.3
        elif t == "masonry":
            v += w["masonry"] if age < 3 else 0.5 * w["masonry"]
        elif t == "strategy":
            v += w["strategy"] if age < 3 else 0.45 * w["strategy"]
        elif t in ("economy", "urbanism"):
            v += w[t]
    m = g.pawn if s == 0 else -g.pawn  # > 0: pushing towards the enemy capital
    if m < 0:
        v -= w["mil_lin"] * -m + w["mil_quad"] * m * m
        if -m >= CAPITAL - 3:
            v -= w["mil_danger"] * (-m - (CAPITAL - 4))
    else:
        v += w["mil_push"] * m
    return v


def value(g: Game, me: int, w: dict[str, float] = WEIGHTS) -> float:
    """How good the position is for `me` (higher is better)."""
    if g.over:
        return 0.0 if g.winner is None else (WIN if g.winner == me else -WIN)
    v = side_value(g, me, w) - side_value(g, 1 - me, w)
    if g.again and g.current == me:
        v += w["again"]
    return v


def resolve(g: Game, w: dict[str, float] = WEIGHTS, trusted: bool = True) -> None:
    """Answer every open prompt with the option its owner likes best (one ply)."""
    for _ in range(8):
        p = g.pending
        if p is None or g.over or g.phase == "draft":
            return
        seat = p["seat"]
        best, best_v = None, -1e18
        for a in g.legal_actions(seat):
            h = g.clone()
            h.step(seat, a, trusted=True)
            v = value(h, seat, w)
            if v > best_v:
                best, best_v = a, v
        assert best is not None
        g.step(seat, best, trusted=trusted)


class Searcher(Bot):
    def __init__(
        self, seed: int | None = None, worlds: int = 3, top: int = 6, weights: dict[str, float] | None = None
    ) -> None:
        super().__init__(seed)
        self.worlds = worlds
        self.top = top
        self.w = {**WEIGHTS, **(weights or {})}

    def act(self, view: Game, seat: int) -> Action:
        if view.phase == "draft":
            return self._draft(view, seat)
        legal = view.legal_actions(seat)
        if len(legal) == 1:
            return legal[0]
        if view.pending is not None:
            return self._prompt(view, seat, legal)
        totals = [0.0] * len(legal)
        for w in range(self.worlds):
            world = view if w == 0 else view.view(seat, self.rng)
            for i, v in enumerate(self._rank(world, seat, legal)):
                totals[i] += v
        return legal[max(range(len(legal)), key=lambda i: (totals[i], -i))]

    # ------------------------------------------------------------------ the draft of the Wonders
    def _draft(self, g: Game, seat: int) -> Action:
        legal = g.legal_actions(seat)
        mine = g.wonders[seat]
        best = max(
            legal,
            key=lambda a: (
                WONDER_VALUE[a["wonder"]]
                - 0.25 * len(WONDERS[a["wonder"]].cost)
                + (1.0 if WONDERS[a["wonder"]].shields and any(WONDERS[w].shields for w in mine) is False else 0.0),
                a["wonder"],
            ),
        )
        return best

    # ------------------------------------------------------------------ a prompt of the current turn
    def _prompt(self, g: Game, seat: int, legal: list[Action]) -> Action:
        totals = [0.0] * len(legal)
        for w in range(max(1, self.worlds - 1)):
            world = g if w == 0 else g.view(seat, self.rng)
            for i, a in enumerate(legal):
                h = world.clone()
                h.step(seat, a, trusted=True)
                resolve(h, self.w)
                totals[i] += self._reply(h, seat, depth=1)
        return legal[max(range(len(legal)), key=lambda i: (totals[i], -i))]

    # ------------------------------------------------------------------ search
    def _after(self, g: Game, seat: int, a: Action) -> Game:
        h = g.clone()
        h.step(seat, a, trusted=True)
        resolve(h, self.w)
        return h

    def _rank(self, g: Game, me: int, legal: list[Action]) -> list[float]:
        """Value of each action for `me`: one ply for all, then the opponent's best reply for the most promising."""
        after = [self._after(g, me, a) for a in legal]
        quick = [value(h, me, self.w) for h in after]
        order = sorted(range(len(legal)), key=lambda i: -quick[i])[: self.top]
        out = list(quick)
        for i in range(len(legal)):
            if i not in order:
                out[i] = quick[i] - 3.0  # not looked at deeper: a little below anything that was
        for i in order:
            out[i] = self._reply(after[i], me, depth=1)
        return out

    def _reply(self, g: Game, me: int, depth: int) -> float:
        """Value for `me` of position `g` when the player to move picks what is best for them (`depth` plies left)."""
        if g.over or depth <= 0 or g.phase != "play":
            return value(g, me, self.w)
        seat = g.pending["seat"] if g.pending else g.current
        legal = g.legal_actions(seat)
        if not legal:
            return value(g, me, self.w)
        best = None
        for a in legal:
            h = self._after(g, seat, a)
            if h.current == seat and not h.over and h.pending is None:  # an extra turn: they move again
                v = self._reply(h, me, depth)
            else:
                v = value(h, me, self.w)
            if best is None or (v > best if seat == me else v < best):
                best = v
        assert best is not None
        return best
