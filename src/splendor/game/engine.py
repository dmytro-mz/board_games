"""Splendor rules engine (Space Cowboys 2014 rulebook): pure Python, no I/O, all randomness from the game's own seed.

A turn is one action of four kinds, then the clean-up the rulebook asks for at the end of a turn:

    take3    three gems of different colours (as many as there are colours left in the bank, if fewer than three)
    take2    two gems of one colour (only if at least four of it are left)
    reserve  a face-up card or the top of a deck, into the hand (at most three), and a gold if any is left
    buy      a face-up card or a reserved one, paying its cost less the bonuses, gold standing in for any gem

    return   (phase `return`) more than ten tokens: give back exactly the excess, any colours, gold too
    noble    (phase `noble`) after a purchase, more than one noble can visit: the player picks one

The player who reaches 15 points ends the game after the last seat of the round has played (seat 0 always starts).
Most points win, then the fewest purchased cards, else the win is shared.

`step(seat, action)` accepts exactly what `legal_actions()` lists; the cards of the decks and the other seats' secretly
reserved cards are the only hidden things (`snapshot(viewer)`, `view(seat, rng)`).
"""

from __future__ import annotations

import random
from itertools import combinations
from typing import Any

from splendor.game.data import (
    BY_LEVEL,
    CARD_BONUS,
    CARD_COST,
    CARD_LEVEL,
    CARD_POINTS,
    GOLD,
    N_GEMS,
    NOBLE_POINTS,
    NOBLES,
)

MIN_PLAYERS, MAX_PLAYERS = 2, 4
SUPPLY = {2: 4, 3: 5, 4: 7}  # tokens of each gem colour in the bank
GOLD_SUPPLY = 5
TOKEN_LIMIT = 10
HAND_LIMIT = 3
WIN_POINTS = 15
SLOTS = 4  # face-up cards per level
LEVELS = 3
TAKE2_MIN = 4  # a colour must have this many tokens left to take two of it

Action = dict[str, Any]
Event = dict[str, Any]


class IllegalMove(Exception):
    """A rejected action; the message is shown to the player. The game is left untouched."""


def cost_after_bonus(cost: tuple[int, ...], bonus: list[int]) -> list[int]:
    return [max(0, cost[g] - bonus[g]) for g in range(N_GEMS)]


class Player:
    __slots__ = ("bonus", "cards", "nobles", "points", "reserved", "tokens")

    def __init__(self) -> None:
        self.tokens = [0] * (N_GEMS + 1)  # five gems and the gold
        self.bonus = [0] * N_GEMS
        self.cards: list[int] = []  # purchased cards, in the order bought
        self.reserved: list[list[int]] = []  # [card, public (1) or secret (0)]; secret = drawn blind from a deck
        self.nobles: list[int] = []
        self.points = 0

    def copy(self) -> Player:
        p = Player.__new__(Player)
        p.tokens = self.tokens[:]
        p.bonus = self.bonus[:]
        p.cards = self.cards[:]
        p.reserved = [r[:] for r in self.reserved]
        p.nobles = self.nobles[:]
        p.points = self.points
        return p

    def payment(self, card: int) -> list[int] | None:
        """The tokens this player would pay for `card` (gems first, gold only for what is missing), or None."""
        need = cost_after_bonus(CARD_COST[card], self.bonus)
        pay = [0] * (N_GEMS + 1)
        gold = 0
        for g in range(N_GEMS):
            have = self.tokens[g]
            if need[g] <= have:
                pay[g] = need[g]
            else:
                pay[g] = have
                gold += need[g] - have
        if gold > self.tokens[GOLD]:
            return None
        pay[GOLD] = gold
        return pay

    def total_tokens(self) -> int:
        return sum(self.tokens)


class Game:
    def __init__(self, players: int, seed: int = 0) -> None:
        if not MIN_PLAYERS <= players <= MAX_PLAYERS:
            raise ValueError(f"Splendor is played by {MIN_PLAYERS}–{MAX_PLAYERS} players")
        self.n = players
        self.seed = seed
        self.rng = random.Random(seed)
        self.players = [Player() for _ in range(players)]
        self.bank = [SUPPLY[players]] * N_GEMS + [GOLD_SUPPLY]
        self.decks: list[list[int]] = []
        for level in BY_LEVEL:
            deck = list(level)
            self.rng.shuffle(deck)
            self.decks.append(deck)  # the top of a deck is its last card
        self.market: list[list[int | None]] = [[None] * SLOTS for _ in range(LEVELS)]
        for lv in range(LEVELS):
            for slot in range(SLOTS):
                self.market[lv][slot] = self.decks[lv].pop()
        nobles = list(range(len(NOBLES)))
        self.rng.shuffle(nobles)
        self.nobles: list[int] = sorted(nobles[: players + 1])
        self.all_nobles = tuple(self.nobles)
        self.current = 0
        self.turn = 0  # completed turns
        self.moves = 0  # applied actions
        self.phase = "play"  # play | return | noble | over
        self.final = False  # somebody has 15 points: the round is played out
        self.result: dict[str, Any] | None = None
        self.events: list[Event] = []
        self._bought = False  # the current turn's action was a purchase (nobles may visit)
        self._excess = 0

    # ------------------------------------------------------------------ copies and views
    def clone(self) -> Game:
        g = Game.__new__(Game)
        g.n = self.n
        g.seed = self.seed
        g.rng = random.Random()
        g.rng.setstate(self.rng.getstate())
        g.players = [p.copy() for p in self.players]
        g.bank = self.bank[:]
        g.decks = [d[:] for d in self.decks]
        g.market = [row[:] for row in self.market]
        g.nobles = self.nobles[:]
        g.all_nobles = self.all_nobles
        g.current = self.current
        g.turn = self.turn
        g.moves = self.moves
        g.phase = self.phase
        g.final = self.final
        g.result = self.result
        g.events = []
        g._bought = self._bought
        g._excess = self._excess
        return g

    def view(self, seat: int, rng: random.Random | None = None) -> Game:
        """What `seat` can know, as a playable copy: the decks' order and the other seats' secretly reserved cards are
        dealt anew at random (consistent with what the seat has seen)."""
        g = self.clone()
        rng = rng or random.Random()
        g.rng = random.Random(rng.randrange(2**31))
        for lv in range(LEVELS):
            hidden = [
                (i, r)
                for i, p in enumerate(g.players)
                if i != seat
                for r in p.reserved
                if not r[1] and CARD_LEVEL[r[0]] == lv + 1
            ]
            pool = sorted(g.decks[lv] + [r[0] for _, r in hidden])  # sorted: the real order must not show through
            rng.shuffle(pool)
            for _, r in hidden:
                r[0] = pool.pop()
            g.decks[lv] = pool
        return g

    def snapshot(self, viewer: int | None = None) -> dict[str, Any]:
        """The public state; `viewer`'s own secret reserved cards are included, nobody else's."""

        def reserved(i: int, p: Player) -> list[dict[str, Any]]:
            out = []
            for card, public in p.reserved:
                known = public or i == viewer
                out.append({"card": card if known else None, "level": CARD_LEVEL[card], "secret": not public})
            return out

        return {
            "n": self.n,
            "round": self.turn // self.n + 1,
            "turn": self.turn,
            "moves": self.moves,
            "phase": self.phase,
            "current": self.current if self.phase != "over" else None,
            "final": self.final,
            "bank": self.bank[:],
            "market": [row[:] for row in self.market],
            "decks": [len(d) for d in self.decks],
            "nobles": self.nobles[:],
            "players": [
                {
                    "tokens": p.tokens[:],
                    "bonus": p.bonus[:],
                    "points": p.points,
                    "cards": p.cards[:],
                    "reserved": reserved(i, p),
                    "nobles": p.nobles[:],
                }
                for i, p in enumerate(self.players)
            ],
            "excess": self._excess if self.phase == "return" else 0,
            "result": self.result,
        }

    # ------------------------------------------------------------------ legal actions
    def can_buy(self, seat: int, card: int) -> bool:
        return self.players[seat].payment(card) is not None

    def legal_actions(self, seat: int | None = None) -> list[Action]:
        """What `seat` (default: whoever is on turn) may do now; empty for anybody else and once the game is over."""
        if self.phase == "over" or (seat is not None and seat != self.current):
            return []
        p = self.players[self.current]
        if self.phase == "return":
            return [{"type": "return", "tokens": list(t)} for t in _give_backs(p.tokens, self._excess)]
        if self.phase == "noble":
            return [{"type": "noble", "noble": n} for n in self._visitors(p)]
        acts: list[Action] = []
        # buy
        for lv in range(LEVELS):
            for slot, card in enumerate(self.market[lv]):
                if card is not None and p.payment(card) is not None:
                    acts.append({"type": "buy", "from": "market", "level": lv + 1, "slot": slot})
        for i, (card, _) in enumerate(p.reserved):
            if p.payment(card) is not None:
                acts.append({"type": "buy", "from": "reserve", "index": i})
        # gems
        avail = [g for g in range(N_GEMS) if self.bank[g] > 0]
        if avail:
            for combo in combinations(avail, min(3, len(avail))):
                acts.append({"type": "take3", "colors": list(combo)})
        for g in range(N_GEMS):
            if self.bank[g] >= TAKE2_MIN:
                acts.append({"type": "take2", "color": g})
        # reserve
        if len(p.reserved) < HAND_LIMIT:
            for lv in range(LEVELS):
                for slot, card in enumerate(self.market[lv]):
                    if card is not None:
                        acts.append({"type": "reserve", "from": "market", "level": lv + 1, "slot": slot})
                if self.decks[lv]:
                    acts.append({"type": "reserve", "from": "deck", "level": lv + 1})
        if not acts:
            acts.append({"type": "pass"})
        return acts

    def _visitors(self, p: Player) -> list[int]:
        return [n for n in self.nobles if all(p.bonus[g] >= NOBLES[n][g] for g in range(N_GEMS))]

    # ------------------------------------------------------------------ playing
    def step(self, seat: int, action: Action) -> list[Event]:
        """Play `action` for `seat`. Raises IllegalMove (state untouched) unless `legal_actions` lists it."""
        if self.phase == "over":
            raise IllegalMove("The game is over")
        if seat != self.current:
            raise IllegalMove("It is not your turn")
        if not isinstance(action, dict):
            raise IllegalMove("Not an action")
        for legal in self.legal_actions(seat):
            if legal == action and _same_types(legal, action):
                return self.apply(legal)
        raise IllegalMove(self._why(action))

    def _why(self, action: Action) -> str:
        kind = action.get("type")
        p = self.players[self.current]
        if self.phase == "return":
            return f"You hold too many tokens: give back exactly {self._excess}"
        if self.phase == "noble":
            return "Choose one of the nobles who visit you"
        if kind == "take2":
            return f"Two of a colour need at least {TAKE2_MIN} left in the bank"
        if kind == "take3":
            return "Take three different colours (as many as the bank has, if fewer)"
        if kind == "reserve":
            return (
                f"You can hold at most {HAND_LIMIT} reserved cards"
                if len(p.reserved) >= HAND_LIMIT
                else "You cannot reserve that"
            )
        if kind == "buy":
            return "You cannot pay for that card"
        return "Not a legal action"

    def apply(self, action: Action) -> list[Event]:
        """Play an action that is known to be legal (bots, replays). Returns the events it caused."""
        self.events = []
        p = self.players[self.current]
        seat = self.current
        self.moves += 1
        match action["type"]:
            case "take3":
                for g in action["colors"]:
                    self.bank[g] -= 1
                    p.tokens[g] += 1
                self.events.append({"kind": "take", "seat": seat, "tokens": _count(action["colors"], 0)})
                self._after_tokens(p)
            case "take2":
                g = action["color"]
                self.bank[g] -= 2
                p.tokens[g] += 2
                self.events.append({"kind": "take", "seat": seat, "tokens": _count([g, g], 0)})
                self._after_tokens(p)
            case "reserve":
                self._reserve(seat, p, action)
                self._after_tokens(p)
            case "buy":
                self._buy(seat, p, action)
                self._bought = True
                self._after_tokens(p)
            case "return":
                give = action["tokens"]
                for g in range(N_GEMS + 1):
                    p.tokens[g] -= give[g]
                    self.bank[g] += give[g]
                self.events.append({"kind": "return", "seat": seat, "tokens": list(give)})
                self.phase = "play"
                self._excess = 0
                self._visit(p)
            case "noble":
                self._claim(seat, p, action["noble"])
                self._end_turn()
            case "pass":
                self.events.append({"kind": "pass", "seat": seat})
                self._end_turn()
        return self.events

    def _reserve(self, seat: int, p: Player, a: Action) -> None:
        lv = a["level"] - 1
        if a["from"] == "market":
            slot = a["slot"]
            card = self.market[lv][slot]
            assert card is not None
            p.reserved.append([card, 1])
            self.market[lv][slot] = None
            took_gold = self._take_gold(p)
            self.events.append(
                {
                    "kind": "reserve",
                    "seat": seat,
                    "card": card,
                    "level": lv + 1,
                    "from": "market",
                    "slot": slot,
                    "secret": False,
                    "gold": took_gold,
                }
            )
            self._refill(lv, slot)
        else:
            card = self.decks[lv].pop()
            p.reserved.append([card, 0])
            took_gold = self._take_gold(p)
            self.events.append(
                {
                    "kind": "reserve",
                    "seat": seat,
                    "card": card,
                    "level": lv + 1,
                    "from": "deck",
                    "slot": None,
                    "secret": True,
                    "gold": took_gold,
                }
            )

    def _take_gold(self, p: Player) -> int:
        if self.bank[GOLD] > 0:
            self.bank[GOLD] -= 1
            p.tokens[GOLD] += 1
            return 1
        return 0

    def _buy(self, seat: int, p: Player, a: Action) -> None:
        if a["from"] == "market":
            lv, slot = a["level"] - 1, a["slot"]
            card = self.market[lv][slot]
            assert card is not None
            self.market[lv][slot] = None
            where: dict[str, Any] = {"from": "market", "level": lv + 1, "slot": slot}
        else:
            card = p.reserved.pop(a["index"])[0]
            where = {"from": "reserve", "level": CARD_LEVEL[card], "slot": None, "index": a["index"]}
        pay = p.payment(card)
        assert pay is not None
        for g in range(N_GEMS + 1):
            p.tokens[g] -= pay[g]
            self.bank[g] += pay[g]
        p.cards.append(card)
        p.bonus[CARD_BONUS[card]] += 1
        p.points += CARD_POINTS[card]
        self.events.append({"kind": "buy", "seat": seat, "card": card, "paid": pay, **where})
        if where["from"] == "market":
            self._refill(lv, slot)

    def _refill(self, lv: int, slot: int) -> None:
        if self.decks[lv]:
            card = self.decks[lv].pop()
            self.market[lv][slot] = card
            self.events.append({"kind": "refill", "level": lv + 1, "slot": slot, "card": card})

    def _after_tokens(self, p: Player) -> None:
        excess = p.total_tokens() - TOKEN_LIMIT
        if excess > 0:
            self.phase = "return"
            self._excess = excess
            return
        self._visit(p)

    def _visit(self, p: Player) -> None:
        """End of the turn: a noble may visit after a purchase (the player picks if several would)."""
        if self._bought:
            visitors = self._visitors(p)
            if len(visitors) == 1:
                self._claim(self.current, p, visitors[0])
            elif visitors:
                self.phase = "noble"
                return
        self._end_turn()

    def _claim(self, seat: int, p: Player, noble: int) -> None:
        self.nobles.remove(noble)
        p.nobles.append(noble)
        p.points += NOBLE_POINTS
        self.events.append({"kind": "noble", "seat": seat, "noble": noble})
        self.phase = "play"

    def _end_turn(self) -> None:
        self.phase = "play"
        self._bought = False
        self._excess = 0
        self.turn += 1
        if self.players[self.current].points >= WIN_POINTS and not self.final:
            self.final = True
            self.events.append({"kind": "final", "seat": self.current})
        self.current += 1
        if self.current == self.n:
            self.current = 0
            if self.final:
                self._finish()
                return
        self.events.append({"kind": "turn", "seat": self.current})

    def _finish(self) -> None:
        self.phase = "over"
        scores = [p.points for p in self.players]
        bought = [len(p.cards) for p in self.players]
        best = max(scores)
        tied = [i for i in range(self.n) if scores[i] == best]
        fewest = min(bought[i] for i in tied)
        winners = [i for i in tied if bought[i] == fewest]
        self.result = {
            "scores": scores,
            "bought": bought,
            "winners": winners,
            "nobles": [len(p.nobles) for p in self.players],
        }
        self.events.append({"kind": "over", "winners": winners})

    # ------------------------------------------------------------------ invariants
    def check(self) -> None:
        """Raises AssertionError unless the game holds together (tests call it after every step)."""
        supply = SUPPLY[self.n]
        for g in range(N_GEMS):
            total = self.bank[g] + sum(p.tokens[g] for p in self.players)
            assert total == supply, f"gem {g}: {total} tokens, expected {supply}"
        assert self.bank[GOLD] + sum(p.tokens[GOLD] for p in self.players) == GOLD_SUPPLY, "gold not conserved"
        assert all(t >= 0 for t in self.bank) and all(t >= 0 for p in self.players for t in p.tokens), "negative tokens"
        seen: list[int] = []
        for d in self.decks:
            seen += d
        for row in self.market:
            seen += [c for c in row if c is not None]
        for p in self.players:
            seen += p.cards + [r[0] for r in p.reserved]
        assert sorted(seen) == list(range(len(CARD_LEVEL))), "cards are not conserved"
        for lv in range(LEVELS):
            assert all(CARD_LEVEL[c] == lv + 1 for c in self.decks[lv]), "a card is in the wrong deck"
            assert all(c is None or CARD_LEVEL[c] == lv + 1 for c in self.market[lv]), "a card is in the wrong row"
            if self.decks[lv]:
                assert all(c is not None for c in self.market[lv]), "a row is short while its deck still has cards"
        nobles = sorted(self.nobles + [n for p in self.players for n in p.nobles])
        assert nobles == sorted(self.all_nobles), "nobles are not conserved"
        for i, p in enumerate(self.players):
            assert len(p.reserved) <= HAND_LIMIT, "too many reserved cards"
            bonus = [0] * N_GEMS
            for c in p.cards:
                bonus[CARD_BONUS[c]] += 1
            assert bonus == p.bonus, "bonuses out of step"
            assert p.points == sum(CARD_POINTS[c] for c in p.cards) + NOBLE_POINTS * len(p.nobles), "points out of step"
            if self.phase != "return" or i != self.current:
                assert p.total_tokens() <= TOKEN_LIMIT, "more than ten tokens at the end of a turn"


def _same_types(a: Action, b: Action) -> bool:
    """`True == 1` in Python: a JSON `true` must not pass for a colour or a slot."""
    for k, v in a.items():
        w = b[k]
        if isinstance(v, list):
            if len(v) != len(w) or any(type(x) is not type(y) for x, y in zip(v, w, strict=True)):
                return False
        elif type(v) is not type(w):
            return False
    return True


def _count(colors: list[int], gold: int) -> list[int]:
    out = [0] * (N_GEMS + 1)
    for c in colors:
        out[c] += 1
    out[GOLD] = gold
    return out


def _give_backs(tokens: list[int], excess: int) -> list[tuple[int, ...]]:
    """Every way to give back exactly `excess` tokens (any colours, gold included)."""
    out: list[tuple[int, ...]] = []

    def rec(i: int, left: int, cur: list[int]) -> None:
        if i == len(tokens):
            if left == 0:
                out.append(tuple(cur))
            return
        for k in range(min(left, tokens[i]) + 1):
            cur.append(k)
            rec(i + 1, left - k, cur)
            cur.pop()

    rec(0, excess, [])
    return out
