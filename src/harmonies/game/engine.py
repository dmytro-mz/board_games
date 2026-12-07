"""The Harmonies rules engine: pure, seeded, no I/O.

A turn (any order, tokens are mandatory): `take` the three tokens of one central space and `place` them on your
board, optionally `card` (take one Animal card), `cube` (put an Animal cube on a token that completes a habitat,
as often as you can) and in solo `swap_card`; then `end`, which refills the central board and the card row.
`undo` takes back the last thing done this turn, one action at a time, as far back as the start of the turn (the tokens
go back to the central board, a card back to the row, a cube back on its card); only `end` cannot be taken back.
Nothing is hidden except the order of the pouch and of the card pile, and the two Nature's Spirit cards a player has
not chosen between yet.
"""

from __future__ import annotations

import copy
import random
from typing import Any

from harmonies.game import scoring
from harmonies.game.board import VALID_STACKS, can_stack, cube_targets, layout
from harmonies.game.cards import (
    ANIMAL_IDS,
    CARDS,
    N_TOKENS,
    SPIRIT_IDS,
    TOKEN_COUNTS,
)

Event = dict[str, Any]
Action = dict[str, Any]

MAX_ACTIVE = 4  # cards above the board
ROW_SIZE = {False: 5, True: 3}  # face-up Animal cards (multiplayer, solo)
SPACES = {False: 5, True: 3}  # spaces on the central board
MAX_PLAYERS = 4
END_EMPTY = 2  # the game ends when a player has this many or fewer empty spaces after their turn
Stack = tuple[str, ...]


class IllegalMove(Exception):
    """The action is not allowed; the game is unchanged."""


class CardState:
    __slots__ = ("id", "placed")

    def __init__(self, card_id: int, placed: int = 0) -> None:
        self.id = card_id
        self.placed = placed

    @property
    def spaces(self) -> int:
        return CARDS[self.id].spaces

    @property
    def done(self) -> bool:
        return self.placed >= self.spaces

    def __repr__(self) -> str:
        return f"<{CARDS[self.id].name} {self.placed}/{self.spaces}>"


class Player:
    def __init__(self, cells: int) -> None:
        self.stacks: list[Stack] = [() for _ in range(cells)]
        self.cubes: dict[int, int] = {}  # cell -> id of the card whose cube stands there
        self.active: list[CardState] = []  # cards above the board (they count against the limit of four)
        self.done: list[CardState] = []  # completed cards, put aside
        self.spirit_options: list[int] | None = None  # two Spirit cards to choose from on the first turn
        self.spirit: int | None = None  # the chosen Spirit card

    def empty_cells(self) -> int:
        return sum(1 for s in self.stacks if not s)

    def cards(self) -> list[CardState]:
        return [*self.active, *self.done]

    def animal_cubes(self) -> int:
        return sum(c.placed for c in self.cards() if CARDS[c.id].kind == "animal")


class Game:
    def __init__(self, players: int, seed: int | None = None, side: str = "A", spirits: bool = False) -> None:
        if not 1 <= players <= MAX_PLAYERS:
            raise ValueError("Harmonies is played by 1 to 4 players")
        self.n = players
        self.solo = players == 1
        self.side = side
        self.lay = layout(side)  # raises on an unknown side
        self.spirits = spirits
        self.rng = random.Random(seed)
        self.pouch: list[str] = [c for c, n in TOKEN_COUNTS.items() for _ in range(n)]
        self.rng.shuffle(self.pouch)
        self.box: list[str] = []  # tokens that left the game (solo)
        self.deck: list[int] = list(ANIMAL_IDS)
        self.rng.shuffle(self.deck)
        self.discarded_cards: list[int] = []
        self.central: list[list[str]] = [[] for _ in range(SPACES[self.solo])]
        self.row: list[int | None] = [None] * ROW_SIZE[self.solo]
        self.players = [Player(len(self.lay)) for _ in range(players)]
        self.current = 0
        self.turn = 1  # counts every player's turn
        self.phase = "turn"  # "turn" | "over"
        self.final = False  # the end was triggered: the round is played out
        self.result: dict[str, Any] | None = None
        self.moves = 0
        # the turn in progress
        self.took: int | None = None  # the central space the tokens came from
        self.hand: list[str] = []
        self.took_card = False
        self._log: list[tuple[Any, ...]] = []  # what to do to take back each action of this turn, the last one last
        for i in range(len(self.central)):
            self.central[i] = self._draw(3)
        for slot in range(len(self.row)):
            self.row[slot] = self.deck.pop()
        if spirits:
            pool = list(SPIRIT_IDS)
            self.rng.shuffle(pool)
            for p in self.players:
                p.spirit_options = [pool.pop(), pool.pop()]

    # ------------------------------------------------------------------ helpers
    def _draw(self, k: int) -> list[str]:
        out = self.pouch[-k:]
        del self.pouch[-k:]
        return out

    @property
    def last_seat(self) -> int:
        return self.n - 1  # the round ends with the player before the first player

    def needs_spirit(self, seat: int) -> bool:
        p = self.players[seat]
        return p.spirit_options is not None and p.spirit is None

    def stacks_of(self, seat: int) -> list[Stack]:
        return self.players[seat].stacks

    # ------------------------------------------------------------------ what a player may do
    def place_cells(self, seat: int, color: str) -> list[int]:
        p = self.players[seat]
        return [i for i, s in enumerate(p.stacks) if i not in p.cubes and can_stack(s, color)]

    def card_targets(self, seat: int) -> dict[int, list[int]]:
        """Index in the player's active list -> cells where that card's cube can go now."""
        p = self.players[seat]
        occupied = frozenset(p.cubes)
        out: dict[int, list[int]] = {}
        for k, cs in enumerate(p.active):
            cells = cube_targets(self.side, cs.id, p.stacks, occupied)
            if cells and not cs.done:
                out[k] = sorted(cells)
        return out

    def can_take_card(self, seat: int) -> bool:
        return not self.took_card and len(self.players[seat].active) < MAX_ACTIVE

    def can_undo(self, seat: int) -> bool:
        return self.phase == "turn" and seat == self.current and bool(self._log)

    def undo_kind(self) -> str | None:
        """What `undo` would take back now: spirit, take, place, discard, card, cube or swap_card."""
        return self._log[-1][0] if self._log else None

    def can_end(self, seat: int) -> bool:
        return self.took is not None and not self.hand

    def stuck_tokens(self, seat: int) -> list[int]:
        """Hand tokens that fit nowhere (only then may a token be discarded)."""
        return [i for i, c in enumerate(self.hand) if not self.place_cells(seat, c)]

    def legal_actions(self, seat: int) -> list[Action]:
        """Every action `seat` could take now (used by bots and tests; the order is stable)."""
        if self.phase != "turn" or seat != self.current:
            return []
        p = self.players[seat]
        if self.needs_spirit(seat):
            assert p.spirit_options is not None
            return [{"type": "spirit", "card": c} for c in p.spirit_options]
        out: list[Action] = []
        if self.took is None:
            out += [{"type": "take", "space": i} for i, t in enumerate(self.central) if t]
        else:
            for hi, color in enumerate(self.hand):
                if color in self.hand[:hi]:
                    continue
                out += [{"type": "place", "token": hi, "cell": c} for c in self.place_cells(seat, color)]
            out += [{"type": "discard", "token": i} for i in self.stuck_tokens(seat)]
        if self.can_take_card(seat):
            out += [{"type": "card", "slot": i} for i, c in enumerate(self.row) if c is not None]
        for k, cells in self.card_targets(seat).items():
            out += [{"type": "cube", "card": k, "cell": c} for c in cells]
        if self.solo and self.took is not None and not self.hand and not self.took_card and self.deck:
            out += [{"type": "swap_card", "slot": i} for i, c in enumerate(self.row) if c is not None]
        if self._log:
            out.append({"type": "undo"})
        if self.can_end(seat):
            out.append({"type": "end"})
        return out

    # ------------------------------------------------------------------ playing
    def step(self, seat: int, action: Action) -> list[Event]:
        """Apply one action. Raises IllegalMove (the game stays as it was) or returns the events it caused."""
        if self.phase != "turn":
            raise IllegalMove("The game is over")
        if seat != self.current:
            raise IllegalMove("It is not your turn")
        kind = action.get("type")
        if self.needs_spirit(seat) and kind != "spirit":
            raise IllegalMove("Choose your Nature's Spirit first")
        handler = {
            "spirit": self._spirit,
            "take": self._take,
            "place": self._place,
            "discard": self._discard,
            "card": self._card,
            "cube": self._cube,
            "swap_card": self._swap_card,
            "undo": self._undo,
            "end": self._end,
        }.get(kind)  # type: ignore[arg-type]
        if handler is None:
            raise IllegalMove(f"Unknown action {kind!r}")
        events = handler(seat, action)
        self.moves += 1
        return events

    @staticmethod
    def _int(value: object, what: str) -> int:
        if not isinstance(value, int) or isinstance(value, bool):
            raise IllegalMove(f"Invalid {what}")
        return value

    def _spirit(self, seat: int, a: Action) -> list[Event]:
        p = self.players[seat]
        card = self._int(a.get("card"), "card")
        if not self.needs_spirit(seat) or p.spirit_options is None or card not in p.spirit_options:
            raise IllegalMove("Not one of your Nature's Spirits")
        self._log.append(("spirit", list(p.spirit_options)))
        p.spirit = card
        p.spirit_options = None
        p.active.append(CardState(card))
        return [{"kind": "spirit", "seat": seat, "card": card}]

    def _take(self, seat: int, a: Action) -> list[Event]:
        if self.took is not None:
            raise IllegalMove("You already took your tokens")
        space = self._int(a.get("space"), "space")
        if not 0 <= space < len(self.central) or not self.central[space]:
            raise IllegalMove("There are no tokens there")
        self._log.append(("take", space))
        self.took = space
        self.hand = self.central[space]
        self.central[space] = []
        return [{"kind": "take", "seat": seat, "space": space, "tokens": list(self.hand)}]

    def _place(self, seat: int, a: Action) -> list[Event]:
        if self.took is None:
            raise IllegalMove("Take tokens from the central board first")
        hi = self._int(a.get("token"), "token")
        cell = self._int(a.get("cell"), "cell")
        if not 0 <= hi < len(self.hand):
            raise IllegalMove("You do not hold that token")
        if not 0 <= cell < len(self.lay):
            raise IllegalMove("No such space")
        p = self.players[seat]
        color = self.hand[hi]
        if cell in p.cubes:
            raise IllegalMove("An Animal cube stands there")
        if not can_stack(p.stacks[cell], color):
            raise IllegalMove("That token cannot go there")
        prev = p.stacks[cell]
        p.stacks[cell] = (*prev, color)
        del self.hand[hi]
        self._log.append(("place", cell, color, hi, prev))
        return [{"kind": "place", "seat": seat, "color": color, "cell": cell, "level": len(prev)}]

    def _undo(self, seat: int, a: Action) -> list[Event]:
        if not self._log:
            raise IllegalMove("Nothing to take back")
        p = self.players[seat]
        what, *info = self._log.pop()
        ev: Event = {"kind": "undo", "what": what, "seat": seat}
        if what == "place":
            cell, color, hi, prev = info
            p.stacks[cell] = prev
            self.hand.insert(hi, color)
            ev.update(color=color, cell=cell, index=hi)
        elif what == "take":
            (space,) = info
            ev.update(space=space, tokens=list(self.hand))
            self.central[space] = self.hand
            self.hand, self.took = [], None
        elif what == "discard":
            hi, color = info
            self.box.pop()
            self.hand.insert(hi, color)
            ev.update(color=color, index=hi)
        elif what == "card":
            slot, card = info
            k = next(i for i, c in enumerate(p.active) if c.id == card)
            del p.active[k]
            self.row[slot] = card
            self.took_card = False
            ev.update(slot=slot, card=card)
        elif what == "cube":
            k, cell, finished, cs = info
            if finished:
                p.done.remove(cs)
                p.active.insert(k, cs)
            cs.placed -= 1
            del p.cubes[cell]
            ev.update(card=cs.id, cell=cell, placed=cs.placed, slot=k, reopened=finished)
        elif what == "swap_card":
            slot, old = info
            fresh = self.row[slot]
            assert fresh is not None
            self.deck.append(fresh)
            self.discarded_cards.pop()
            self.row[slot] = old
            self.took_card = False
            ev.update(slot=slot, card=old)
        else:  # spirit
            (options,) = info
            card = p.spirit
            assert card is not None
            p.active = [c for c in p.active if c.id != card]
            p.spirit, p.spirit_options = None, options
            ev.update(card=card)
        return [ev]

    def _discard(self, seat: int, a: Action) -> list[Event]:
        hi = self._int(a.get("token"), "token")
        if hi not in self.stuck_tokens(seat):
            raise IllegalMove("That token can be placed")
        color = self.hand.pop(hi)
        self.box.append(color)
        self._log.append(("discard", hi, color))
        return [{"kind": "discard_token", "seat": seat, "color": color}]

    def _card(self, seat: int, a: Action) -> list[Event]:
        slot = self._int(a.get("slot"), "slot")
        if self.took_card:
            raise IllegalMove("You already took a card this turn")
        if len(self.players[seat].active) >= MAX_ACTIVE:
            raise IllegalMove("You already have four cards above your board")
        if not 0 <= slot < len(self.row) or self.row[slot] is None:
            raise IllegalMove("There is no card there")
        card = self.row[slot]
        assert card is not None
        self.row[slot] = None
        self.took_card = True
        self._log.append(("card", slot, card))
        self.players[seat].active.append(CardState(card))
        return [{"kind": "card", "seat": seat, "slot": slot, "card": card}]

    def _cube(self, seat: int, a: Action) -> list[Event]:
        p = self.players[seat]
        k = self._int(a.get("card"), "card")
        cell = self._int(a.get("cell"), "cell")
        if not 0 <= k < len(p.active):
            raise IllegalMove("No such card")
        cs = p.active[k]
        if cell not in cube_targets(self.side, cs.id, p.stacks, frozenset(p.cubes)):
            raise IllegalMove("The habitat is not on your board there")
        cs.placed += 1
        self._log.append(("cube", k, cell, cs.done, cs))
        p.cubes[cell] = cs.id
        events: list[Event] = [
            {"kind": "cube", "seat": seat, "card": cs.id, "cell": cell, "placed": cs.placed, "slot": k}
        ]
        if cs.done:
            del p.active[k]
            p.done.append(cs)
            events.append({"kind": "complete", "seat": seat, "card": cs.id})
        return events

    def _swap_card(self, seat: int, a: Action) -> list[Event]:
        slot = self._int(a.get("slot"), "slot")
        if not (self.solo and self.took is not None and not self.hand and not self.took_card and self.deck):
            raise IllegalMove("You cannot swap a card now")
        if not 0 <= slot < len(self.row) or self.row[slot] is None:
            raise IllegalMove("There is no card there")
        old = self.row[slot]
        assert old is not None
        self.discarded_cards.append(old)
        self.row[slot] = self.deck.pop()
        self.took_card = True
        self._log.append(("swap_card", slot, old))
        return [{"kind": "swap_card", "seat": seat, "slot": slot, "old": old, "card": self.row[slot]}]

    def _end(self, seat: int, a: Action) -> list[Event]:
        if not self.can_end(seat):
            raise IllegalMove(
                "Take and place your tokens first" if self.took is None else "Place all your tokens first"
            )
        events: list[Event] = [{"kind": "end", "seat": seat}]
        stop = False
        if self.solo:  # the other six tokens leave the game, then every space is refilled
            gone = [t for space in self.central for t in space]
            if gone:
                self.box += gone
                events.append({"kind": "solo_discard", "tokens": gone})
            self.central = [[] for _ in self.central]
            for i in range(len(self.central)):
                if len(self.pouch) >= 3:
                    self.central[i] = self._draw(3)
                else:
                    stop = True
            events.append({"kind": "refill", "spaces": [[i, list(t)] for i, t in enumerate(self.central)]})
        else:
            space = self.took
            assert space is not None
            if len(self.pouch) >= 3:
                self.central[space] = self._draw(3)
                events.append({"kind": "refill", "spaces": [[space, list(self.central[space])]]})
            else:
                stop = True
        filled = []
        for slot in range(len(self.row)):
            if self.row[slot] is None and self.deck:
                self.row[slot] = self.deck.pop()
                filled.append([slot, self.row[slot]])
        if filled:
            events.append({"kind": "row", "slots": filled})
        if self.players[seat].empty_cells() <= END_EMPTY:
            stop = True
        self.took, self.hand, self.took_card = None, [], False
        self._log.clear()
        if stop and not self.final:
            self.final = True
            events.append({"kind": "final", "seat": seat})
        if self.final and seat == self.last_seat:
            self.phase = "over"
            self.result = self.finish()
            events.append({"kind": "game_over"})
        else:
            self.current = (seat + 1) % self.n
            self.turn += 1
            events.append({"kind": "turn", "seat": self.current})
        return events

    # ------------------------------------------------------------------ scoring
    def score_of(self, seat: int) -> dict[str, Any]:
        p = self.players[seat]
        land = scoring.landscapes(p.stacks, self.side)
        animals = []
        for cs in p.cards():
            card = CARDS[cs.id]
            if card.kind == "animal":
                animals.append({"card": cs.id, "placed": cs.placed, "points": scoring.animal_points(cs.id, cs.placed)})
        spirit = None
        if p.spirit is not None:
            card = CARDS[p.spirit]
            cs = next(c for c in p.cards() if c.id == p.spirit)
            spirit = {
                "card": p.spirit,
                "placed": cs.placed,
                "points": scoring.spirit_points(card.key, p.stacks, self.side) if cs.placed else 0,
            }
        animal_total = sum(a["points"] for a in animals) + (spirit["points"] if spirit else 0)
        return {
            "landscapes": land,
            "animals": animals,
            "spirit": spirit,
            "landscape_total": land["total"],
            "animal_total": animal_total,
            "total": land["total"] + animal_total,
            "cubes": p.animal_cubes(),
        }

    def scores(self) -> list[dict[str, Any]]:
        return [self.score_of(i) for i in range(self.n)]

    def finish(self) -> dict[str, Any]:
        scores = self.scores()
        best = max((s["total"], s["cubes"]) for s in scores)
        winners = [i for i, s in enumerate(scores) if (s["total"], s["cubes"]) == best]
        result: dict[str, Any] = {"scores": scores, "winners": winners}
        if self.solo:
            p = self.players[0]
            key = CARDS[p.spirit].key if p.spirit is not None else None
            result["rating"] = scoring.solo_rating(scores[0]["total"], self.side, key)
        return result

    # ------------------------------------------------------------------ views and invariants
    def view(self, seat: int) -> Game:
        """What a player at `seat` may know: a copy where the pouch, the card pile and other players' unchosen
        Spirit cards are blanked out. Bots read it and try moves on copies of it."""
        v = copy.deepcopy(self)
        v.pouch = ["?"] * len(self.pouch)
        v.deck = [-1] * len(self.deck)
        v.rng = random.Random(0)
        for i, p in enumerate(v.players):
            if i != seat and p.spirit_options is not None:
                p.spirit_options = [-1, -1]
        return v

    def check(self) -> None:
        """Raise AssertionError when an invariant is broken (tests call this after every move)."""
        tokens: dict[str, int] = dict.fromkeys(TOKEN_COUNTS, 0)
        pools = [self.pouch, self.box, self.hand, *self.central]
        for pool in pools:
            for t in pool:
                if t != "?":
                    tokens[t] += 1
        for p in self.players:
            for s in p.stacks:
                for t in s:
                    tokens[t] += 1
        if "?" not in self.pouch:
            assert tokens == TOKEN_COUNTS, f"tokens not conserved: {tokens}"
            assert sum(tokens.values()) == N_TOKENS
        for p in self.players:
            for s in p.stacks:
                assert s == () or s in VALID_STACKS, f"invalid stack {s}"
            for cell, card in p.cubes.items():
                assert p.stacks[cell], "a cube stands on an empty space"
                assert any(c.id == card for c in p.cards())
            assert len(p.active) <= MAX_ACTIVE
            assert sum(c.placed for c in p.cards()) == len(p.cubes)
        if -1 not in self.deck:
            cards = [*self.deck, *[c for c in self.row if c is not None], *self.discarded_cards]
            for p in self.players:
                cards += [c.id for c in p.cards() if CARDS[c.id].kind == "animal"]
            assert sorted(cards) == list(ANIMAL_IDS), "Animal cards not conserved"
