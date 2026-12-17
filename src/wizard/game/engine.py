"""The Wizard rules engine: pure Python, no I/O, all randomness from the game's own seeded generator.

A game is `60 // n` rounds; in round r everybody gets r cards. The cards after the deal decide the trump: the next card
of the deck is turned up (a Jester: no trump; a Wizard: the dealer names the suit); in the last round all 60 cards are
dealt, so there is no trump. Everybody bids how many tricks they will take (starting left of the dealer), then the
tricks are played. A bid that comes true scores 20 + 10 per trick, a miss costs 10 per trick over or under.

Phases of a round: "trump" (the dealer names the suit, only after a turned-up Wizard), "bid", "play", then "round_over"
(the table looks at the scores; `next_round()` deals again) or, after the last round, "over".

Actions (`step(seat, action)`): `{"type": "bid", "bid": k}`, `{"type": "trump", "suit": s}` and
`{"type": "play", "card": c}`.
`legal_actions(seat)` is the single source of truth; `step` checks against it, raises `IllegalMove` and leaves the state
untouched. Every event a step returns is public (what everyone at the table sees).
"""

from __future__ import annotations

import random
from dataclasses import dataclass
from typing import Any

from wizard.game import cards as cd

Action = dict[str, Any]
Event = dict[str, Any]

MIN_PLAYERS = 3
MAX_PLAYERS = 6
BID_MODES = ("turn", "hidden")


class IllegalMove(Exception):
    pass


@dataclass(frozen=True)
class Options:
    """The table's rule choices (the rulebook's variations).

    bid_mode  "turn": bids are said in turn, left of the dealer, in the open; "hidden": everybody bids at once and the
              bids are revealed together (the rulebook's *hidden bid*).
    no_even   the rulebook's optional rule: the last bidder, if alone in the lead on the score pad, may not bid so
              that the bids add up to exactly the tricks of the round. Only with bids in turn.
    """

    bid_mode: str = "turn"
    no_even: bool = False


def rounds_for(n: int) -> int:
    return cd.N_CARDS // n


@dataclass
class View:
    """What one seat may know (a copy: a bot can't reach into the game). Other hands are never in it."""

    n: int
    seat: int
    rounds: int
    round: int
    dealer: int
    phase: str
    options: Options
    hand: list[int]
    hand_sizes: list[int]
    trump_card: int | None
    trump: int  # -1: none
    bids: list[int | None]  # None: not said yet, or hidden until the reveal
    bid_done: list[bool]
    tricks_won: list[int]
    scores: list[int]
    trick: list[tuple[int, int]]  # (seat, card) of the trick in progress
    past: list[list[tuple[int, int]]]  # the finished tricks of this round, in order, each as (seat, card) plays
    leaders: list[int]  # who led each finished trick
    turn: int | None
    legal: list[int]  # the cards the seat may play now
    forbidden_bid: int | None


class Game:
    def __init__(self, n: int, seed: int | None = None, options: Options | None = None) -> None:
        if not MIN_PLAYERS <= n <= MAX_PLAYERS:
            raise ValueError(f"Wizard is for {MIN_PLAYERS}-{MAX_PLAYERS} players")
        self.n = n
        self.options = options or Options()
        if self.options.bid_mode not in BID_MODES:
            raise ValueError("unknown bidding")
        self.rng = random.Random(seed)
        self.rounds = rounds_for(n)
        self.scores = [0] * n
        self.history: list[dict[str, Any]] = []  # one entry per finished round
        self.round = 0
        self.dealer = self.rng.randrange(n)  # the rulebook: high card deals; here the generator draws
        self.moves = 0  # actions taken, in all rounds
        self.result: dict[str, Any] | None = None
        self.phase = "over"
        self._deal()

    # ------------------------------------------------------------------ the deal
    def _deal(self) -> list[Event]:
        self.round += 1
        r = self.round
        deck = list(range(cd.N_CARDS))
        self.rng.shuffle(deck)
        self.hands = [sorted(deck[i * r : (i + 1) * r]) for i in range(self.n)]
        rest = deck[self.n * r :]
        self.trump_card: int | None = rest[0] if rest else None
        self.undealt = len(rest) - (1 if rest else 0)
        self.trump = -1
        if self.trump_card is not None and not cd.IS_WIZARD[self.trump_card] and not cd.IS_JESTER[self.trump_card]:
            self.trump = cd.SUIT_OF[self.trump_card]
        self.bids: list[int | None] = [None] * self.n
        self.bids_shown = [False] * self.n
        self.tricks_won = [0] * self.n
        self.trick: list[tuple[int, int]] = []
        self.past: list[list[tuple[int, int]]] = []
        self.leaders: list[int] = []
        self.leader = (self.dealer + 1) % self.n
        self.turn: int | None = None
        pick = self.trump_card is not None and cd.IS_WIZARD[self.trump_card]
        ev: Event = {
            "kind": "deal",
            "round": r,
            "dealer": self.dealer,
            "card": self.trump_card,
            "trump": self.trump,
            "pick": pick,
        }
        if pick:
            self.phase = "trump"
            self.turn = self.dealer
        else:
            self._start_bidding()
        return [ev]

    def _start_bidding(self) -> None:
        self.phase = "bid"
        self.turn = (self.dealer + 1) % self.n if self.options.bid_mode == "turn" else None

    def next_round(self) -> list[Event]:
        if self.phase != "round_over":
            raise IllegalMove("The round is not over")
        self.dealer = (self.dealer + 1) % self.n
        return self._deal()

    # ------------------------------------------------------------------ rules
    def last_bidder(self) -> int:
        return self.dealer  # bidding starts left of the dealer and goes round: the dealer bids last

    def forbidden_bid(self, seat: int) -> int | None:
        """The one bid the optional rule takes away from the last bidder (None: nothing is forbidden)."""
        if not self.options.no_even or self.options.bid_mode != "turn" or seat != self.last_bidder():
            return None
        mine = self.scores[seat]
        others = [s for i, s in enumerate(self.scores) if i != seat]
        if mine <= max(others):  # only a sole leader is held back (a tie for the lead is free)
            return None
        even = self.round - sum(b for i, b in enumerate(self.bids) if i != seat and b is not None)
        return even if 0 <= even <= self.round else None

    def actors(self) -> list[int]:
        """Who may act now (several seats while everybody bids at once)."""
        if self.phase in ("trump", "play"):
            return [self.turn] if self.turn is not None else []
        if self.phase == "bid":
            if self.options.bid_mode == "turn":
                return [self.turn] if self.turn is not None else []
            return [s for s in range(self.n) if self.bids[s] is None]
        return []

    def legal_cards(self, seat: int) -> list[int]:
        if self.phase != "play" or self.turn != seat:
            return []
        return cd.legal_cards(self.hands[seat], self.trick)

    def legal_actions(self, seat: int) -> list[Action]:
        if seat not in self.actors():
            return []
        if self.phase == "trump":
            return [{"type": "trump", "suit": s} for s in range(4)]
        if self.phase == "bid":
            bad = self.forbidden_bid(seat)
            return [{"type": "bid", "bid": b} for b in range(self.round + 1) if b != bad]
        return [{"type": "play", "card": c} for c in self.legal_cards(seat)]

    # ------------------------------------------------------------------ a step
    def step(self, seat: int, action: Action) -> list[Event]:
        if not self._wellformed(action) or action not in self.legal_actions(seat):
            raise IllegalMove(self._why(seat, action))
        self.moves += 1
        match action["type"]:
            case "trump":
                return self._set_trump(action["suit"])
            case "bid":
                return self._bid(seat, action["bid"])
            case _:
                return self._play(seat, action["card"])

    @staticmethod
    def _wellformed(action: object) -> bool:
        """Exact ints only: `True` or `1.0` must never pass for a bid, a suit or a card."""
        if not isinstance(action, dict):
            return False
        kind = action.get("type")
        field = {"bid": "bid", "trump": "suit", "play": "card"}.get(kind) if isinstance(kind, str) else None
        return field is not None and set(action) == {"type", field} and type(action[field]) is int

    def _why(self, seat: int, action: object) -> str:
        kind = action.get("type") if isinstance(action, dict) else None
        if self.phase in ("round_over", "over"):
            return "The round is over" if self.phase == "round_over" else "The game is over"
        if seat not in self.actors():
            return "It is not your turn"
        if self.phase == "trump":
            return "Name the trump suit"
        if self.phase == "bid":
            if kind != "bid":
                return "Bid first: how many tricks will you take?"
            if isinstance(action, dict) and action.get("bid") == self.forbidden_bid(seat):
                return "As the last bidder in the lead you may not make the bids even"
            return "Not a possible bid"
        if kind != "play":
            return "Play a card"
        c = action.get("card") if isinstance(action, dict) else None
        if not isinstance(c, int) or isinstance(c, bool) or c not in self.hands[seat]:
            return "You do not hold that card"
        return "You must follow the colour led"

    def _set_trump(self, suit: int) -> list[Event]:
        self.trump = suit
        self._start_bidding()
        return [{"kind": "trump", "suit": suit, "dealer": self.dealer}]

    def _bid(self, seat: int, value: int) -> list[Event]:
        self.bids[seat] = value
        events: list[Event] = []
        if self.options.bid_mode == "turn":
            self.bids_shown[seat] = True
            events.append({"kind": "bid", "seat": seat, "bid": value})
            nxt = (seat + 1) % self.n
            if self.bids[nxt] is None:
                self.turn = nxt
                return events
        else:
            events.append({"kind": "bid", "seat": seat, "bid": None})  # said, not shown
            if any(b is None for b in self.bids):
                return events
            self.bids_shown = [True] * self.n
            events.append({"kind": "reveal", "bids": list(self.bids)})
        self.phase = "play"
        self.turn = self.leader
        return events

    def _play(self, seat: int, c: int) -> list[Event]:
        self.hands[seat].remove(c)
        self.trick.append((seat, c))
        events: list[Event] = [{"kind": "play", "seat": seat, "card": c}]
        if len(self.trick) < self.n:
            self.turn = (seat + 1) % self.n
            return events
        i = cd.trick_winner(self.trick, self.trump)
        winner = self.trick[i][0]
        self.tricks_won[winner] += 1
        plays = list(self.trick)
        events.append(
            {"kind": "trick", "winner": winner, "plays": plays, "led": cd.led_suit(plays), "no": len(self.past) + 1}
        )
        self.past.append(plays)
        self.leaders.append(self.leader)
        self.trick = []
        self.leader = winner
        self.turn = winner
        if len(self.past) == self.round:
            events.extend(self._finish_round())
        return events

    def _finish_round(self) -> list[Event]:
        rows = []
        for s in range(self.n):
            bid = self.bids[s]
            assert bid is not None
            pts = cd.points(bid, self.tricks_won[s])
            self.scores[s] += pts
            rows.append({"seat": s, "bid": bid, "took": self.tricks_won[s], "points": pts, "total": self.scores[s]})
        self.history.append({"round": self.round, "dealer": self.dealer, "trump": self.trump, "rows": rows})
        self.turn = None
        events: list[Event] = [
            {"kind": "round_end", "round": self.round, "rows": rows, "last": self.round == self.rounds}
        ]
        if self.round == self.rounds:
            self.phase = "over"
            top = max(self.scores)
            winners = [s for s in range(self.n) if self.scores[s] == top]
            order = sorted(range(self.n), key=lambda s: -self.scores[s])
            self.result = {"scores": list(self.scores), "winners": winners, "order": order}
            events.append({"kind": "over", "winners": winners})
        else:
            self.phase = "round_over"
        return events

    # ------------------------------------------------------------------ what a seat knows
    def view(self, seat: int) -> View:
        """A copy of everything `seat` may know; the bots see the game only through this."""
        shown = [b if self.bids_shown[i] or i == seat else None for i, b in enumerate(self.bids)]
        return View(
            n=self.n,
            seat=seat,
            rounds=self.rounds,
            round=self.round,
            dealer=self.dealer,
            phase=self.phase,
            options=self.options,
            hand=list(self.hands[seat]),
            hand_sizes=[len(h) for h in self.hands],
            trump_card=self.trump_card,
            trump=self.trump,
            bids=shown,
            bid_done=[b is not None for b in self.bids],
            tricks_won=list(self.tricks_won),
            scores=list(self.scores),
            trick=list(self.trick),
            past=[list(t) for t in self.past],
            leaders=list(self.leaders),
            turn=self.turn if seat in self.actors() else None,
            legal=self.legal_cards(seat),
            forbidden_bid=self.forbidden_bid(seat) if self.phase == "bid" and seat in self.actors() else None,
        )

    def snapshot(self, viewer: int | None) -> dict[str, Any]:
        """The public state plus the viewer's own hand (None: a spectator). Nothing else about the cards leaves."""
        bids = [b if self.bids_shown[i] else None for i, b in enumerate(self.bids)]
        state: dict[str, Any] = {
            "phase": self.phase,
            "round": self.round,
            "rounds": self.rounds,
            "dealer": self.dealer,
            "leader": self.leader,
            "turn": self.turn,
            "actors": self.actors(),
            "trump": self.trump,
            "trump_card": self.trump_card,
            "undealt": self.undealt,
            "bids": bids,
            "bid_done": [b is not None for b in self.bids],
            "tricks_won": list(self.tricks_won),
            "scores": list(self.scores),
            "hand_sizes": [len(h) for h in self.hands],
            "trick": [list(p) for p in self.trick],
            "led": cd.led_suit(self.trick) if self.trick else -1,
            "trick_no": len(self.past) + (0 if self.phase == "over" else 1),
            "history": self.history,
            "moves": self.moves,
            "options": {"bid_mode": self.options.bid_mode, "no_even": self.options.no_even},
            "played": [c for t in self.past for _, c in t] + [c for _, c in self.trick],
            "result": self.result,
        }
        if viewer is not None and 0 <= viewer < self.n:
            state["me"] = {
                "hand": list(self.hands[viewer]),
                "legal": self.legal_cards(viewer),
                "forbidden_bid": self.forbidden_bid(viewer)
                if self.phase == "bid" and viewer in self.actors()
                else None,
                "my_turn": viewer in self.actors(),
            }
        return state

    # ------------------------------------------------------------------ invariants
    def check(self) -> None:
        """Raise AssertionError if the state is not one the rules can reach."""
        seen: list[int] = [c for h in self.hands for c in h]
        seen += [c for _, c in self.trick]
        seen += [c for t in self.past for _, c in t]
        if self.trump_card is not None:
            seen.append(self.trump_card)
        assert len(set(seen)) == len(seen), "a card is in two places"
        assert all(0 <= c < cd.N_CARDS for c in seen)
        dealt = self.round * self.n
        assert len(seen) == dealt + (1 if self.trump_card is not None else 0)
        assert (self.trump_card is None) == (dealt == cd.N_CARDS)
        assert self.undealt == cd.N_CARDS - len(seen)
        assert sum(self.tricks_won) == len(self.past)
        assert all(len(t) == self.n for t in self.past)
        assert len(self.trick) < self.n
        assert all(b is None or 0 <= b <= self.round for b in self.bids)
        if self.phase in ("play", "round_over", "over"):
            assert all(b is not None for b in self.bids)
        if self.phase == "play":
            assert self.turn is not None and len(self.hands[self.turn]) > 0
            sizes = {len(h) + (1 if any(s == i for i, (s, _) in enumerate(self.trick)) else 0) for h in self.hands}
            assert len(sizes) <= 2
        if self.phase in ("round_over", "over"):
            assert all(not h for h in self.hands)
            assert sum(row["points"] for row in self.history[-1]["rows"]) == sum(self.scores) - sum(
                sum(r["points"] for r in h["rows"]) for h in self.history[:-1]
            )
        assert self.scores == [sum(h["rows"][s]["points"] for h in self.history) for s in range(self.n)]
        assert (self.trump == -1) or 0 <= self.trump < 4
