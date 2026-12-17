"""The Flip 7 rules engine: pure Python, no I/O, all randomness from the game's own seeded generator.

A round: the dealer deals one card to everybody (an Action card that comes up is resolved at once), then, going round
the table from the player left of the dealer, each player still in the round says Hit (take a card) or Stay (bank the
points of their line). A second Number card of a value already in your line is a bust (you score nothing) unless a
Second Chance saves you. Seven different Number cards in one line (a Flip 7) end the round for everybody and score 15
more. The first player to reach 200 points at the end of a round wins; the highest total takes it.

How the rules that chain (Flip Three, Freeze, Second Chance, taken from the rulebook and its FAQ / Edge Cases) are
modelled: everything that is waiting is a *frame* on a stack, the top one runs first:

  turns    the round's Hit-or-Stay loop (always the bottom frame)
  deal     the opening deal, above `turns` until it has gone round
  flip3    a player flipping three cards; it keeps the Freeze / Flip Three cards drawn meanwhile (`aside`), then
           asks the flipper to hand them out (`assign` frames) and leaves one `effect` frame per card, in the order
           handed out
  assign   somebody must choose who gets an Action card (the only decision besides Hit/Stay); with a single possible
           target it is resolved without asking
  effect   an assigned Freeze or Flip Three takes effect (it fizzles on a player no longer in the round)

`_run` works through the stack until a decision is needed (phase "turn" or "assign"), the round ends ("round_over", or
"over" after the last round) and returns the events. `legal_actions(seat)` is the single source of truth: `step` checks
against it, raises `IllegalMove` and leaves the state untouched. Every event a step returns is public: the only hidden
thing in Flip 7 is the order of the draw pile.

Actions: `{"type": "hit"}`, `{"type": "stay"}`, `{"type": "assign", "target": seat}`.
"""

from __future__ import annotations

import copy
import random
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any

from flip7.game import cards as cd

Action = dict[str, Any]
Event = dict[str, Any]

MIN_PLAYERS = 3
MAX_PLAYERS = 18

ACTIVE, STAY, BUST, FROZEN = "active", "stay", "bust", "frozen"


class IllegalMove(Exception):
    pass


def _plain_int(x: object) -> bool:
    return isinstance(x, int) and not isinstance(x, bool)


@dataclass
class View:
    """What one seat may know. Flip 7 has no hidden hands: every line is public and so is what is left in the draw pile
    (all cards minus the ones on the table and in the discard pile); only the order of the pile is unknown. A copy:
    a bot can't reach into the game."""

    n: int
    seat: int
    round: int
    dealer: int
    phase: str
    turn: int | None
    totals: list[int]
    status: list[str]
    numbers: list[list[int]]
    mods: list[list[int]]
    chance: list[bool]
    deck_size: int
    unseen: list[int]  # counts of the cards the next draw comes from, by card type (`cards.TYPE_OF`): the draw pile, or the discard pile when the draw pile is empty (it is shuffled back in)
    pending: dict[str, Any] | None  # an Action card waiting for a target
    flips: list[dict[str, Any]]  # the Flip Three resolutions in progress (outermost first)
    legal: list[Action]
    can_stay: bool


class Game:
    def __init__(self, n: int, seed: int | None = None, first: Sequence[int] = (), dealer: int | None = None) -> None:
        """`first` (tests, replays) is the order the first cards are drawn in; the rest of the pile stays shuffled."""
        if not MIN_PLAYERS <= n <= MAX_PLAYERS:
            raise ValueError(f"Flip 7 is for {MIN_PLAYERS}-{MAX_PLAYERS} players")
        self.n = n
        self.rng = random.Random(seed)
        self.totals = [0] * n
        self.history: list[dict[str, Any]] = []  # one entry per finished round
        self.round = 0
        self.dealer = self.rng.randrange(n) if dealer is None else dealer
        self.moves = 0  # decisions taken, in all rounds
        self.result: dict[str, Any] | None = None
        self.phase = "over"
        self.deck: list[int] = list(range(cd.N_CARDS))
        self.rng.shuffle(self.deck)  # the draw pile: the next card is the last one
        if first:
            self.deck = [c for c in self.deck if c not in first] + list(reversed(first))
        self.discard: list[int] = []
        self.stack: list[dict[str, Any]] = []
        self.turn: int | None = None
        self.ending: str | None = None  # "flip7" / "exhausted" / "done" while the round is being wound up
        self.flip7_seat: int | None = None
        self.round_rows: list[dict[str, Any]] = []
        self._reset_lines()
        self.start_events = self._start_round()

    # ------------------------------------------------------------------ the round
    def _reset_lines(self) -> None:
        n = self.n
        self.numbers: list[list[int]] = [[] for _ in range(n)]
        self.mods: list[list[int]] = [[] for _ in range(n)]
        self.chance: list[int | None] = [None] * n  # the Second Chance card in front of a player
        self.freeze: list[int | None] = [None] * n  # the Freeze card that froze a player (stays face up)
        self.bust_card: list[int | None] = [None] * n  # the duplicate that busted a player
        self.status = [ACTIVE] * n

    def _order(self) -> list[int]:
        return [(self.dealer + 1 + i) % self.n for i in range(self.n)]

    def _start_round(self) -> list[Event]:
        self.round += 1
        self.ending = None
        self.flip7_seat = None
        self.round_rows = []
        ev: list[Event] = [{"kind": "deal", "round": self.round, "dealer": self.dealer}]
        self.stack = [{"k": "turns", "pos": 0}, {"k": "deal", "pos": 0}]
        self._run(ev)
        return ev

    def next_round(self) -> list[Event]:
        if self.phase != "round_over":
            raise IllegalMove("The round is not over")
        self._sweep_lines()
        self.dealer = (self.dealer + 1) % self.n
        return self._start_round()

    def _sweep_lines(self) -> None:
        for seat in range(self.n):
            self.discard += self.numbers[seat] + self.mods[seat]
            for single in (self.chance[seat], self.freeze[seat], self.bust_card[seat]):
                if single is not None:
                    self.discard.append(single)
        self._reset_lines()

    # ------------------------------------------------------------------ queries
    def active(self) -> list[int]:
        return [s for s in range(self.n) if self.status[s] == ACTIVE]

    def has_cards(self, seat: int) -> bool:
        return bool(self.numbers[seat] or self.mods[seat] or self.chance[seat] is not None)

    def points_now(self, seat: int) -> int:
        """What the line is worth if the round ended now (0 after a bust)."""
        if self.status[seat] == BUST:
            return 0
        return self._line_points(seat, self.flip7_seat == seat)

    def _line_points(self, seat: int, flip7: bool) -> int:
        plus = sum(cd.VALUE[c] for c in self.mods[seat] if cd.KIND[c] == cd.PLUS)
        times = any(cd.KIND[c] == cd.TIMES for c in self.mods[seat])
        return cd.line_score(self.numbers[seat], plus, times, flip7)

    def pending(self) -> dict[str, Any] | None:
        if self.phase != "assign":
            return None
        f = self.stack[-1]
        return {"seat": f["chooser"], "card": f["card"], "purpose": f["purpose"], "targets": list(f["targets"])}

    def flips(self) -> list[dict[str, Any]]:
        return [
            {"seat": f["seat"], "card": f["card"], "left": f["left"], "aside": list(f["aside"])}
            for f in self.stack
            if f["k"] == "flip3"
        ]

    def actors(self) -> list[int]:
        if self.phase == "turn":
            return [self.turn] if self.turn is not None else []
        if self.phase == "assign":
            return [self.stack[-1]["chooser"]]
        return []

    def legal_actions(self, seat: int) -> list[Action]:
        if seat not in self.actors():
            return []
        if self.phase == "turn":
            acts: list[Action] = [{"type": "hit"}]
            if self.has_cards(seat):
                acts.append({"type": "stay"})
            return acts
        return [{"type": "assign", "target": t} for t in self.stack[-1]["targets"]]

    # ------------------------------------------------------------------ a step
    def step(self, seat: int, action: Action) -> list[Event]:
        if not self._wellformed(action) or action not in self.legal_actions(seat):
            raise IllegalMove(self._why(seat, action))
        self.moves += 1
        ev: list[Event] = []
        if self.phase == "assign":
            f = self.stack.pop()
            self._do_assign(f["chooser"], action["target"], f["card"], f["purpose"], ev)
        elif action["type"] == "hit":
            self._draw_to(seat, "hit", None, ev)
        else:
            self.status[seat] = STAY
            ev.append({"kind": "stay", "seat": seat, "points": self.points_now(seat)})
        self.phase = "busy"
        self._run(ev)
        return ev

    def _wellformed(self, action: object) -> bool:
        if not isinstance(action, dict) or action.get("type") not in ("hit", "stay", "assign"):
            return False
        if action["type"] == "assign":
            return set(action) == {"type", "target"} and _plain_int(action["target"])
        return set(action) == {"type"}

    def _why(self, seat: int, action: object) -> str:
        if self.phase in ("round_over", "over"):
            return "The round is over"
        if seat not in self.actors():
            return "It is not your turn"
        if isinstance(action, dict) and action.get("type") == "stay":
            return "You need a card in front of you before you can stay"
        return "That is not allowed now"

    # ------------------------------------------------------------------ the machinery
    def _run(self, ev: list[Event]) -> None:
        """Work through the stack until somebody has to decide or the round is over."""
        while True:
            if self.ending is not None:
                self._finish_round(ev)
                return
            f = self.stack[-1]
            match f["k"]:
                case "assign":
                    self.phase = "assign"
                    self.turn = f["chooser"]
                    return
                case "turns":
                    seat = self._next_in_turn(f)
                    if seat is None:
                        self.ending = "done"
                        continue
                    self.phase = "turn"
                    self.turn = seat
                    return
                case "deal":
                    self._deal_step(f, ev)
                case "flip3":
                    self._flip_step(f, ev)
                case _:
                    self._effect_step(f, ev)

    def _next_in_turn(self, f: dict[str, Any]) -> int | None:
        order = self._order()
        for i in range(self.n):
            seat = order[(f["pos"] + i) % self.n]
            if self.status[seat] == ACTIVE:
                f["pos"] = (f["pos"] + i + 1) % self.n
                return seat
        return None

    def _deal_step(self, f: dict[str, Any], ev: list[Event]) -> None:
        order = self._order()
        while f["pos"] < self.n:
            seat = order[f["pos"]]
            f["pos"] += 1
            # A player who was already given cards (by a Flip Three) or sent out of the round is not dealt to.
            if self.status[seat] == ACTIVE and not self.has_cards(seat):
                self._draw_to(seat, "deal", None, ev)
                return
        self.stack.pop()

    def _flip_step(self, f: dict[str, Any], ev: list[Event]) -> None:
        seat = f["seat"]
        if self.status[seat] != ACTIVE:  # busted: what was drawn meanwhile is not used
            self.discard.append(f["card"])
            self.discard += f["aside"]
            self.stack.pop()
            return
        if f["left"] > 0:
            f["left"] -= 1
            self._draw_to(seat, "flip3", f, ev)
            return
        if f["aside"]:  # hand out what was set aside, in the order it was flipped
            self._offer(seat, f["aside"].pop(0), "aside", self.active(), ev)
            return
        # three cards without a bust or a Flip 7: the Flip Three is done, what was handed out now takes effect in turn
        self.discard.append(f["card"])
        self.stack.pop()
        for target, card in reversed(f["assigned"]):
            self.stack.append({"k": "effect", "target": target, "card": card})

    def _effect_step(self, f: dict[str, Any], ev: list[Event]) -> None:
        self.stack.pop()
        target, card = f["target"], f["card"]
        if self.status[target] != ACTIVE:
            self.discard.append(card)
            ev.append({"kind": "fizzle", "seat": target, "card": card})
        elif cd.KIND[card] == cd.FREEZE:
            self.status[target] = FROZEN
            self.freeze[target] = card
            ev.append({"kind": "freeze", "seat": target, "card": card, "points": self.points_now(target)})
        else:
            self.stack.append({"k": "flip3", "seat": target, "card": card, "left": 3, "aside": [], "assigned": []})
            ev.append({"kind": "flip3", "seat": target, "card": card})

    def _draw(self, ev: list[Event]) -> int | None:
        if not self.deck:
            if not self.discard:
                return None
            self.deck, self.discard = self.discard, []
            self.rng.shuffle(self.deck)
            ev.append({"kind": "reshuffle", "size": len(self.deck)})
        return self.deck.pop()

    def _draw_to(self, seat: int, why: str, flip: dict[str, Any] | None, ev: list[Event]) -> None:
        card = self._draw(ev)
        if card is None:  # every card is on the table: the round ends where it stands
            self.ending = "exhausted"
            return
        ev.append({"kind": "draw", "seat": seat, "card": card, "why": why})
        kind = cd.KIND[card]
        if kind == cd.NUMBER:
            self._number(seat, card, ev)
        elif kind in (cd.PLUS, cd.TIMES):
            self.mods[seat].append(card)
            ev.append({"kind": "place", "seat": seat, "card": card, "points": self.points_now(seat)})
        elif kind == cd.CHANCE:
            if self.chance[seat] is None:
                self.chance[seat] = card
                ev.append({"kind": "place", "seat": seat, "card": card, "points": self.points_now(seat)})
            else:  # one is all a player may hold: the new one goes to another player who is still in and has none
                self._offer(
                    seat, card, "chance", [s for s in self.active() if s != seat and self.chance[s] is None], ev
                )
        elif flip is not None:  # drawn while flipping three: kept aside until the three cards are done
            flip["aside"].append(card)
            ev.append({"kind": "aside", "seat": seat, "card": card})
        else:
            self._offer(seat, card, "act", self.active(), ev)

    def _number(self, seat: int, card: int, ev: list[Event]) -> None:
        value = cd.VALUE[card]
        if any(cd.VALUE[c] == value for c in self.numbers[seat]):
            saver = self.chance[seat]
            if saver is not None:  # Second Chance: it and the duplicate are discarded, the player stays in
                self.chance[seat] = None
                self.discard += [card, saver]
                ev.append({"kind": "saved", "seat": seat, "card": card, "chance": saver})
            else:
                self.status[seat] = BUST
                self.bust_card[seat] = card
                ev.append({"kind": "bust", "seat": seat, "card": card, "lost": self._line_points(seat, False)})
            return
        self.numbers[seat].append(card)
        ev.append({"kind": "place", "seat": seat, "card": card, "points": self.points_now(seat)})
        if len(self.numbers[seat]) >= cd.FLIP_TARGET:
            self.ending = "flip7"
            self.flip7_seat = seat
            ev.append({"kind": "flip7", "seat": seat})

    def _offer(self, chooser: int, card: int, purpose: str, targets: list[int], ev: list[Event]) -> None:
        """`chooser` hands `card` to one of `targets`: no target discards it, one target is automatic."""
        if not targets:
            self.discard.append(card)
            ev.append({"kind": "fizzle", "seat": chooser, "card": card})
        elif len(targets) == 1:
            self._do_assign(chooser, targets[0], card, purpose, ev)
        else:
            self.stack.append(
                {"k": "assign", "chooser": chooser, "card": card, "purpose": purpose, "targets": list(targets)}
            )

    def _do_assign(self, chooser: int, target: int, card: int, purpose: str, ev: list[Event]) -> None:
        ev.append({"kind": "assign", "seat": chooser, "target": target, "card": card})
        if purpose == "chance":
            self.chance[target] = card
            ev.append({"kind": "place", "seat": target, "card": card, "points": self.points_now(target)})
        elif purpose == "aside":  # handed out while flipping three: takes effect once the flipping is done
            self.stack[-1]["assigned"].append((target, card))
        else:
            self.stack.append({"k": "effect", "target": target, "card": card})

    # ------------------------------------------------------------------ the end of a round and of the game
    def _finish_round(self, ev: list[Event]) -> None:
        for f in self.stack:  # cards in the middle of a resolution
            match f["k"]:
                case "flip3":
                    self.discard += [f["card"], *f["aside"], *(c for _, c in f["assigned"])]
                case "assign" | "effect":
                    self.discard.append(f["card"])
        self.stack = []
        rows = []
        for seat in range(self.n):
            points = self.points_now(seat)
            self.totals[seat] += points
            rows.append(
                {
                    "seat": seat,
                    "points": points,
                    "status": self.status[seat],
                    "flip7": self.flip7_seat == seat,
                    "numbers": len(self.numbers[seat]),
                }
            )
        self.round_rows = rows
        entry = {"round": self.round, "reason": self.ending, "rows": rows, "totals": list(self.totals)}
        self.history.append(entry)
        ev.append({"kind": "round_end", **entry})
        top = max(self.totals)
        leaders = [s for s in range(self.n) if self.totals[s] == top]
        self.turn = None
        if top >= cd.WIN_SCORE and len(leaders) == 1:
            self.phase = "over"
            order = sorted(range(self.n), key=lambda s: -self.totals[s])
            self.result = {"winners": leaders, "scores": list(self.totals), "order": order, "rounds": self.round}
            ev.append({"kind": "over", "winners": leaders})
        else:  # nobody at 200 yet, or a tie at the top: another round (the rulebook's FAQ)
            self.phase = "round_over"

    # ------------------------------------------------------------------ views
    def deck_types(self, discard: bool = False) -> list[int]:
        """Counts of the draw pile by card type; with `discard`, of the discard pile instead when the draw pile is empty."""
        counts = [0] * cd.N_TYPES
        for c in self.deck or (self.discard if discard else ()):
            counts[cd.TYPE_OF[c]] += 1
        return counts

    def view(self, seat: int) -> View:
        return View(
            n=self.n,
            seat=seat,
            round=self.round,
            dealer=self.dealer,
            phase=self.phase,
            turn=self.turn,
            totals=list(self.totals),
            status=list(self.status),
            numbers=[list(x) for x in self.numbers],
            mods=[list(x) for x in self.mods],
            chance=[c is not None for c in self.chance],
            deck_size=len(self.deck),
            unseen=self.deck_types(discard=True),
            pending=copy.deepcopy(self.pending()),
            flips=self.flips(),
            legal=self.legal_actions(seat),
            can_stay=self.has_cards(seat),
        )

    def snapshot(self, viewer: int | None) -> dict[str, Any]:
        """The public state, plus (for a seated viewer) what they may do. The draw pile's order never leaves."""
        players = [
            {
                "numbers": list(self.numbers[s]),
                "mods": list(self.mods[s]),
                "chance": self.chance[s],
                "freeze": self.freeze[s],
                "bust": self.bust_card[s],
                "status": self.status[s],
                "points": self.points_now(s),
            }
            for s in range(self.n)
        ]
        state: dict[str, Any] = {
            "n": self.n,
            "round": self.round,
            "dealer": self.dealer,
            "phase": self.phase,
            "turn": self.turn if self.phase in ("turn", "assign") else None,
            "moves": self.moves,
            "totals": list(self.totals),
            "players": players,
            "deck": len(self.deck),
            "discard": len(self.discard),
            "remaining": self.deck_types(),
            "pending": self.pending(),
            "flips": self.flips(),
            "history": self.history,
            "flip7": self.flip7_seat,
            "reason": self.ending,
            "result": self.result,
        }
        if viewer is not None:
            acts = self.legal_actions(viewer)
            state["me"] = {"my_turn": bool(acts), "legal": acts}
        return state

    # ------------------------------------------------------------------ invariants
    def all_cards(self) -> list[int]:
        cards = self.deck + self.discard
        for seat in range(self.n):
            cards += self.numbers[seat] + self.mods[seat]
            cards += [c for c in (self.chance[seat], self.freeze[seat], self.bust_card[seat]) if c is not None]
        for f in self.stack:
            match f["k"]:
                case "flip3":
                    cards += [f["card"], *f["aside"], *(c for _, c in f["assigned"])]
                case "assign" | "effect":
                    cards.append(f["card"])
        return cards

    def check(self) -> None:
        """Raise AssertionError when an invariant is broken (tests call this after every step)."""
        assert sorted(self.all_cards()) == list(range(cd.N_CARDS)), "every card must be in exactly one place"
        for seat in range(self.n):
            values = [cd.VALUE[c] for c in self.numbers[seat]]
            assert all(cd.KIND[c] == cd.NUMBER for c in self.numbers[seat])
            assert len(values) == len(set(values)), f"seat {seat} has a duplicate number"
            assert all(cd.IS_MODIFIER[c] for c in self.mods[seat])
            assert (self.status[seat] == BUST) == (self.bust_card[seat] is not None)
            assert (self.status[seat] == FROZEN) == (self.freeze[seat] is not None)
            assert self.status[seat] in (ACTIVE, STAY, BUST, FROZEN)
        assert all(sum(h["rows"][s]["points"] for h in self.history) == self.totals[s] for s in range(self.n))
        if self.phase in ("turn", "assign"):
            assert self.turn is not None and self.status[self.turn] == ACTIVE
            assert self.stack and self.stack[0]["k"] == "turns"
        if self.phase in ("round_over", "over"):
            assert not self.stack
