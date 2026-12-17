"""The Schadenfreude rules engine: pure Python, no I/O, all randomness from the game's own seeded generator.

Players (3-5) are dealt 12 cards each (10 with five players) and play the hand out in tricks. Everybody must follow the
suit led if they can; a Wild follows any suit. The second highest card of the suit led takes the trick: the winner
collects the card they played and every card that did not follow suit; the other cards of the suit are discarded. A card
that has the same value as one already in your score pile cancels it (both are discarded). When the hands are played out
every score pile is added to its owner's marker (never below 0). The game ends as soon as someone is over 40: those over
40 are out, the highest of the rest wins (a tie for it loses).

Phases: "play", then "round_over" (the table looks at the scores; `next_round()` deals again) or "over".
Action (`step(seat, action)`): `{"type": "play", "card": c}`. `legal_actions(seat)` is the single source of truth;
`step` checks against it, raises `IllegalMove` and leaves the state untouched. Every event a step returns is public.
"""

from __future__ import annotations

import random
from dataclasses import dataclass
from typing import Any

from schadenfreude.game import cards as cd

Action = dict[str, Any]
Event = dict[str, Any]

MIN_PLAYERS = 3
MAX_PLAYERS = 5
TARGET = cd.TARGET


class IllegalMove(Exception):
    pass


@dataclass
class View:
    """What one seat may know (a copy: a bot can't reach into the game). Other hands are never in it."""

    n: int
    seat: int
    round: int
    phase: str
    hand: list[int]
    hand_sizes: list[int]
    scores: list[int]
    piles: list[list[int]]  # every score pile is public
    trick: list[tuple[int, int]]  # (seat, card) of the trick in progress
    past: list[list[tuple[int, int]]]  # the finished tricks of this round (every card of them is known)
    leader: int
    turn: int | None
    legal: list[int]
    aside: int  # how many cards were left out of this round's deal (their identity is hidden)
    tricks: int  # tricks in a round (the hand size)
    deck: list[int]  # the cards in play (what a seat could be dealt)


class Game:
    def __init__(self, n: int, seed: int | None = None) -> None:
        if not MIN_PLAYERS <= n <= MAX_PLAYERS:
            raise ValueError(f"Schadenfreude is for {MIN_PLAYERS}-{MAX_PLAYERS} players")
        self.n = n
        self.rng = random.Random(seed)
        self.deck = cd.deck_for(n)
        self.tricks = cd.hand_size(n)
        self.scores = [0] * n
        self.history: list[dict[str, Any]] = []  # one entry per finished round
        self.round = 0
        self.moves = 0
        self.result: dict[str, Any] | None = None
        self.phase = "over"
        self.leader = self.rng.randrange(n)  # the rulebook: "in some way"; here the generator draws
        self._deal()

    # ------------------------------------------------------------------ the deal
    def _deal(self) -> list[Event]:
        self.round += 1
        deck = list(self.deck)
        self.rng.shuffle(deck)
        k = self.tricks
        self.hands = [sorted(deck[i * k : (i + 1) * k]) for i in range(self.n)]
        self.aside_cards: list[int] = deck[self.n * k :]
        self.piles: list[list[int]] = [[] for _ in range(self.n)]
        self.discard: list[int] = []
        self.trick: list[tuple[int, int]] = []
        self.past: list[list[tuple[int, int]]] = []
        self.past_winners: list[int] = []
        self.phase = "play"
        self.starter = self.leader
        self.turn: int | None = self.leader
        return [{"kind": "deal", "round": self.round, "leader": self.leader, "aside": len(self.aside_cards)}]

    def next_round(self) -> list[Event]:
        if self.phase != "round_over":
            raise IllegalMove("The round is not over")
        return self._deal()

    # ------------------------------------------------------------------ rules
    def actors(self) -> list[int]:
        return [self.turn] if self.phase == "play" and self.turn is not None else []

    def legal_cards(self, seat: int) -> list[int]:
        if self.phase != "play" or self.turn != seat:
            return []
        return cd.legal_cards(self.hands[seat], self.trick)

    def legal_actions(self, seat: int) -> list[Action]:
        return [{"type": "play", "card": c} for c in self.legal_cards(seat)]

    # ------------------------------------------------------------------ a step
    def step(self, seat: int, action: Action) -> list[Event]:
        if not self._wellformed(action) or action not in self.legal_actions(seat):
            raise IllegalMove(self._why(seat, action))
        self.moves += 1
        return self._play(seat, action["card"])

    @staticmethod
    def _wellformed(action: object) -> bool:
        """Exact ints only: `True` or `1.0` must never pass for a card."""
        return (
            isinstance(action, dict)
            and action.get("type") == "play"
            and set(action) == {"type", "card"}
            and type(action["card"]) is int
        )

    def _why(self, seat: int, action: object) -> str:
        if self.phase == "round_over":
            return "The round is over"
        if self.phase == "over":
            return "The game is over"
        if seat not in self.actors():
            return "It is not your turn"
        c = action.get("card") if isinstance(action, dict) else None
        if not isinstance(action, dict) or action.get("type") != "play":
            return "Play a card"
        if not isinstance(c, int) or isinstance(c, bool) or c not in self.hands[seat]:
            return "You do not hold that card"
        return f"You must follow {cd.SUITS[cd.led_suit(self.trick)]} if you can"

    def _play(self, seat: int, c: int) -> list[Event]:
        self.hands[seat].remove(c)
        self.trick.append((seat, c))
        events: list[Event] = [{"kind": "play", "seat": seat, "card": c}]
        if len(self.trick) < self.n:
            self.turn = (seat + 1) % self.n
            return events
        events.append(self._resolve())
        if len(self.past) == self.tricks:
            events.extend(self._finish_round())
        return events

    def _resolve(self) -> Event:
        plays = list(self.trick)
        led = cd.led_suit(plays)
        i = cd.trick_winner(plays)
        winner = plays[i][0]
        # the winner collects their own card and every card that did not follow the suit; the rest is discarded
        taken = [plays[i][1]] + [c for j, (_, c) in enumerate(plays) if j != i and not cd.in_lead(c, led)]
        lost = [c for j, (_, c) in enumerate(plays) if j != i and cd.in_lead(c, led)]
        pairs: list[tuple[int, int]] = []
        kept: list[int] = []
        pile = self.piles[winner]
        for c in taken:
            twin = next((p for p in pile if cd.RANK_OF[p] == cd.RANK_OF[c]), None)
            if twin is None:
                pile.append(c)
                kept.append(c)
            else:  # the same value twice: both are discarded
                pile.remove(twin)
                pairs.append((c, twin))
                self.discard += [c, twin]
        self.discard += lost
        kept = [c for c in kept if c in pile]  # a card that cancelled a later one of the trick is gone again
        self.past.append(plays)
        self.past_winners.append(winner)
        self.trick = []
        self.leader = winner
        self.turn = winner
        return {
            "kind": "trick",
            "no": len(self.past),
            "winner": winner,
            "plays": plays,
            "led": led,
            "kept": kept,
            "pairs": [list(p) for p in pairs],
            "lost": lost,
        }

    def _finish_round(self) -> list[Event]:
        rows = []
        for s in range(self.n):
            gain = sum(cd.RANK_OF[c] for c in self.piles[s])
            before = self.scores[s]
            self.scores[s] = max(0, before + gain)
            rows.append(
                {
                    "seat": s,
                    "pile": sorted(self.piles[s], key=lambda c: cd.RANK_OF[c]),
                    "gain": gain,
                    "before": before,
                    "score": self.scores[s],
                }
            )
        self.history.append({"round": self.round, "starter": self.starter, "rows": rows})
        self.turn = None
        busted = [s for s in range(self.n) if self.scores[s] > TARGET]
        events: list[Event] = [{"kind": "round_end", "round": self.round, "rows": rows, "over": bool(busted)}]
        if busted:
            self.phase = "over"
            winners = cd.winners_of(self.scores)
            self.result = {
                "scores": list(self.scores),
                "winners": winners,
                "busted": busted,
                "order": cd.standings(self.scores),
            }
            events.append({"kind": "over", "winners": winners, "busted": busted})
        else:
            self.phase = "round_over"
            low = min(self.scores)
            self.leader = self.rng.choice([s for s in range(self.n) if self.scores[s] == low])  # a tie: drawn
        return events

    # ------------------------------------------------------------------ what a seat knows
    def view(self, seat: int) -> View:
        """A copy of everything `seat` may know; the bots see the game only through this."""
        return View(
            n=self.n,
            seat=seat,
            round=self.round,
            phase=self.phase,
            hand=list(self.hands[seat]),
            hand_sizes=[len(h) for h in self.hands],
            scores=list(self.scores),
            piles=[list(p) for p in self.piles],
            trick=list(self.trick),
            past=[list(t) for t in self.past],
            leader=self.leader,
            turn=self.turn if seat in self.actors() else None,
            legal=self.legal_cards(seat),
            aside=len(self.aside_cards),
            tricks=self.tricks,
            deck=list(self.deck),
        )

    def snapshot(self, viewer: int | None) -> dict[str, Any]:
        """The public state plus the viewer's own hand (None: a spectator). Nothing else about the cards leaves."""
        state: dict[str, Any] = {
            "phase": self.phase,
            "round": self.round,
            "n_cards": len(self.deck),
            "tricks": self.tricks,
            "leader": self.leader,
            "turn": self.turn,
            "actors": self.actors(),
            "aside": len(self.aside_cards),
            "scores": list(self.scores),
            "piles": [sorted(p, key=lambda c: (cd.RANK_OF[c], c)) for p in self.piles],
            "pile_sums": [sum(cd.RANK_OF[c] for c in p) for p in self.piles],
            "hand_sizes": [len(h) for h in self.hands],
            "trick": [list(p) for p in self.trick],
            "led": cd.led_suit(self.trick),
            "trick_no": min(len(self.past) + 1, self.tricks),
            "history": self.history,
            "moves": self.moves,
            "discard": list(self.discard),
            "played": sorted(self.discard + [c for p in self.piles for c in p] + [c for _, c in self.trick]),
            "result": self.result,
        }
        if viewer is not None and 0 <= viewer < self.n:
            state["me"] = {
                "hand": list(self.hands[viewer]),
                "legal": self.legal_cards(viewer),
                "my_turn": viewer in self.actors(),
            }
        return state

    # ------------------------------------------------------------------ invariants
    def check(self) -> None:
        """Raise AssertionError if the state is not one the rules can reach."""
        seen: list[int] = [c for h in self.hands for c in h]
        seen += [c for _, c in self.trick]
        seen += [c for p in self.piles for c in p]
        seen += self.discard
        seen += self.aside_cards
        assert sorted(seen) == sorted(self.deck), "the cards are not conserved"
        assert len(self.trick) < self.n
        for p in self.piles:
            ranks = [cd.RANK_OF[c] for c in p]
            assert len(set(ranks)) == len(ranks), "a score pile holds the same value twice"
        assert len(self.aside_cards) == len(self.deck) - self.n * self.tricks
        sizes = [len(h) for h in self.hands]
        assert max(sizes) - min(sizes) <= 1
        assert all(len(t) == self.n for t in self.past)
        assert all(s >= 0 for s in self.scores)
        # the markers follow the rounds' piles
        replay = [0] * self.n
        for h in self.history:
            for row in h["rows"]:
                assert row["before"] == replay[row["seat"]]
                replay[row["seat"]] = max(0, replay[row["seat"]] + row["gain"])
        assert replay == self.scores
        if self.phase == "over":
            assert max(self.scores) > TARGET and self.result is not None
        else:
            assert max(self.scores) <= TARGET
        if self.phase == "play":
            assert self.turn is not None and self.hands[self.turn]
        if self.phase in ("round_over", "over"):
            assert all(not h for h in self.hands)
