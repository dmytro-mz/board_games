"""A race planner: how many turns does a seat need to reach 15 points if nobody got in its way?

`Race` copies what one seat can use (its tokens, bonuses and hand, the face-up cards, the decks as dealt in this copy of
the game, the bank, the nobles) and plays that seat's turns alone with a simple greedy policy: buy the best card it can
pay for, otherwise take the gems its most promising card still lacks. The policy is the whole "hand" of `GreedyBot` and
the yardstick the `Merchant` measures every candidate action with (it compares the races of all seats afterwards).

Nothing here touches the engine's state: `Race` only reads a `Game` (a seat's own `view`, so no hidden cards).
"""

from __future__ import annotations

from dataclasses import dataclass

from splendor.game.data import CARD_BONUS, CARD_COST, CARD_POINTS, GOLD, N_GEMS, NOBLES
from splendor.game.engine import TOKEN_LIMIT, WIN_POINTS, Game


@dataclass(frozen=True)
class Params:
    """Weights of the greedy policy (tuned by self-play, `bg splendor eval`)."""

    points: float = 1.0  # a prestige point
    bonus: float = 1.0  # a bonus gem: a permanent discount
    fade: float = 0.41  # every bonus of a colour a player already owns is worth this fraction less (to a floor)
    noble: float = 0.53  # a bonus that a noble still on the table wants
    spend: float = 0.28  # per token a purchase costs
    gamma: float = 1.67  # how strongly a far-off card is discounted (value / (turns + 1) ** gamma)
    buy_floor: float = 0.21  # a purchase worth less than this is skipped in favour of gathering gems ...
    floor_until: float = 7.4  # ... in the first rounds only (a long game must not stall on hoarded gems)


DEFAULT = Params()


class Race:
    """One seat's solo game. `decide()` is its policy, `play(decision)` carries it out."""

    __slots__ = ("age", "bank", "bon", "decks", "gold", "hand", "market", "nob", "pos", "pts", "tok", "turns")

    def __init__(self, game: Game, seat: int) -> None:
        p = game.players[seat]
        self.tok = p.tokens[:N_GEMS]
        self.gold = p.tokens[GOLD]
        self.bon = p.bonus[:]
        self.pts = p.points
        self.hand = [r[0] for r in p.reserved]
        self.market = [[c for c in row if c is not None] for row in game.market]
        self.decks = game.decks
        self.pos = [len(d) for d in game.decks]  # the next card of a deck is decks[lv][pos - 1]
        self.nob = [NOBLES[n] for n in game.nobles]
        self.bank = game.bank[:N_GEMS]
        self.turns = 0
        self.age = game.turn // game.n  # rounds played so far

    # ------------------------------------------------------------------ valuing a card
    def value(self, card: int, prm: Params) -> float:
        c = CARD_BONUS[card]
        v = CARD_POINTS[card] * prm.points + prm.bonus * max(0.35, 1.0 - prm.fade * self.bon[c])
        for req in self.nob:
            if self.bon[c] < req[c]:
                v += prm.noble
        return v

    def _cards(self) -> list[tuple[int, int]]:
        out = [(c, lv) for lv, row in enumerate(self.market) for c in row]
        out += [(c, -1) for c in self.hand]
        return out

    # ------------------------------------------------------------------ the policy
    def decide(self, prm: Params = DEFAULT) -> tuple[str, object]:
        """("buy", card) | ("take2", gem) | ("take3", [gems]) | ("wait", None)."""
        tok, bon, gold = self.tok, self.bon, self.gold
        best_buy, best_v = None, -1e9
        # per card: the gems it still lacks
        lacks: list[tuple[float, list[int], int]] = []
        for card, _lv in self._cards():
            cost = CARD_COST[card]
            miss = [0] * N_GEMS
            short = 0
            spend = 0
            for g in range(N_GEMS):
                need = cost[g] - bon[g]
                if need > 0:
                    spend += need
                    m = need - tok[g]
                    if m > 0:
                        miss[g] = m
                        short += m
            val = self.value(card, prm)
            if short <= gold:
                v = val - prm.spend * spend
                if v > best_v:
                    best_v, best_buy = v, card
            else:
                rest = short - gold
                biggest = max(miss)
                turns = max(-(-rest // 3), -(-biggest // 2))
                lacks.append((val / (turns + 1) ** prm.gamma, miss, rest))
        # a full hand of tokens cannot gather anything more: buy whatever is worth it
        floor = prm.buy_floor if self.age + self.turns < prm.floor_until else 0.0
        if best_buy is not None and (best_v >= floor or sum(tok) + gold >= TOKEN_LIMIT - 1):
            return "buy", best_buy
        if not lacks:
            return ("buy", best_buy) if best_buy is not None else ("wait", None)
        lacks.sort(key=lambda x: -x[0])
        want = lacks[0][1]
        # the second card's lacks fill the gems the first one does not need
        want2 = lacks[1][1] if len(lacks) > 1 else [0] * N_GEMS
        order = sorted(
            (g for g in range(N_GEMS) if self.bank[g] > 0), key=lambda g: (-want[g], -want2[g], tok[g] + bon[g])
        )
        if not order:
            return "wait", None
        top = order[0]
        if want[top] >= 2 and self.bank[top] >= 4 and (len(order) < 2 or want[order[1]] == 0):
            return "take2", top
        return "take3", sorted(order[:3])

    def play(self, decision: tuple[str, object], prm: Params = DEFAULT) -> None:
        """Carry out a decision (one turn) on the private copy."""
        self.turns += 1
        kind, arg = decision
        if kind == "buy":
            self._buy(arg)  # type: ignore[arg-type]
        elif kind == "take2":
            g = arg  # type: ignore[assignment]
            self.tok[g] += 2
            self.bank[g] -= 2
            self._trim()
        elif kind == "take3":
            for g in arg:  # type: ignore[attr-defined]
                self.tok[g] += 1
                self.bank[g] -= 1
            self._trim()

    def _buy(self, card: int) -> None:
        cost = CARD_COST[card]
        for g in range(N_GEMS):
            need = cost[g] - self.bon[g]
            if need > 0:
                use = min(need, self.tok[g])
                self.tok[g] -= use
                self.bank[g] += use
                self.gold -= need - use
        self.bon[CARD_BONUS[card]] += 1
        self.pts += CARD_POINTS[card]
        if card in self.hand:
            self.hand.remove(card)
        else:
            for lv, row in enumerate(self.market):
                if card in row:
                    row.remove(card)
                    if self.pos[lv]:
                        self.pos[lv] -= 1
                        row.append(self.decks[lv][self.pos[lv]])
                    break
        for req in self.nob:
            if all(self.bon[g] >= req[g] for g in range(N_GEMS)):
                self.nob.remove(req)
                self.pts += 3
                break

    def _trim(self) -> None:
        """More than ten tokens: give back the gems that no card on the table asks for (the largest piles first)."""
        extra = sum(self.tok) + self.gold - TOKEN_LIMIT
        if extra <= 0:
            return
        asked = [0] * N_GEMS
        for card, _ in self._cards():
            cost = CARD_COST[card]
            for g in range(N_GEMS):
                asked[g] = max(asked[g], cost[g] - self.bon[g])
        while extra > 0:
            g = max(range(N_GEMS), key=lambda i: self.tok[i] - asked[i] if self.tok[i] else -99)
            self.tok[g] -= 1
            self.bank[g] += 1
            extra -= 1

    # ------------------------------------------------------------------ the race
    def run(self, prm: Params = DEFAULT, cap: int = 30) -> tuple[int, int]:
        """Turns until 15 points (0 if already there; `cap` if it never gets there) and the points then."""
        while self.pts < WIN_POINTS:
            if self.turns >= cap:
                return cap, self.pts
            decision = self.decide(prm)
            if decision[0] == "wait":
                self.turns += 1
                continue
            self.play(decision, prm)
        return self.turns, self.pts
