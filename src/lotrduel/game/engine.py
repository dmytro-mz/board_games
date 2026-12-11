"""The rules of The Lord of the Rings: Duel for Middle-earth. Pure: no I/O, no clocks; all randomness is decided in
`Game.__init__` from the seed (the shuffles), so a clone of a game never needs a generator.

A turn is one action from the table (`play` / `discard` a card, take a `tile`); the effects it causes are put in a
queue and run in order. An effect that needs a decision stops the queue with a `pending` prompt that the same player
answers with `choose` actions, one at a time. `legal_actions(seat)` is the single source of truth.
"""

from __future__ import annotations

import copy
import random
from typing import Any

from lotrduel.game.data import (
    BLUE,
    BONUS_STEPS,
    CARDS,
    CHAPTER_CARDS,
    EAGLE,
    FELLOWSHIP,
    FORTRESSES_EACH,
    FRODO_START,
    GREEN,
    GREY,
    LAYOUT,
    NAZGUL_START,
    NEIGHBOURS,
    PURPLE,
    RACES,
    RED,
    REGIONS,
    SAURON,
    SKILLS,
    START_COINS,
    START_UNITS,
    TILES,
    TOKEN_EFFECTS,
    TOKENS,
    TRACK_LENGTH,
    UNITS_EACH,
    YELLOW,
    covered_by,
    token_effect,
    token_race,
)

Event = dict[str, Any]
Action = dict[str, Any]


class IllegalMove(Exception):
    """The action is not allowed now; the game is left untouched."""


def _matched(slots: list[set[str]], needs: tuple[str, ...]) -> int:
    """How many of the needed Skill symbols the owned symbols can pay (a bipartite matching; each symbol is used at
    most once per turn). `slots` holds, per owned symbol, the Skills it may stand for."""
    owner: dict[int, int] = {}  # slot -> need
    by_need = [[i for i, s in enumerate(slots) if need in s] for need in needs]

    def augment(n: int, seen: set[int]) -> bool:
        for i in by_need[n]:
            if i in seen:
                continue
            seen.add(i)
            if i not in owner or augment(owner[i], seen):
                owner[i] = n
                return True
        return False

    return sum(augment(n, set()) for n in range(len(needs)))


class Game:
    def __init__(self, seed: int | None = None) -> None:
        rng = random.Random(seed)
        self.seed = seed
        self.coins = list(START_COINS)
        self.units: dict[str, list[int]] = {r: [0, 0] for r in REGIONS}
        self.fortress: dict[str, list[bool]] = {r: [False, False] for r in REGIONS}
        for region, side in START_UNITS:
            self.units[region][side] += 2
        self.area: list[list[str]] = [[], []]  # played Chapter cards, in order
        self.tiles_owned: list[list[str]] = [[], []]
        self.tokens_owned: list[list[str]] = [[], []]
        self.triple_used = [False, False]
        self.frodo, self.nazgul = FRODO_START, NAZGUL_START
        self.chapter = 0
        self.decks = {ch: rng.sample(CHAPTER_CARDS[ch], 23) for ch in (1, 2, 3)}
        self.slots: list[dict[str, Any]] = []
        self.cover: list[list[int]] = []
        self.setup_left: list[str | None] = []
        self.discard: list[str | None] = []
        order = list(TILES)
        rng.shuffle(order)
        self.tile_shown: list[str] = order[:3]
        self.tile_stack: list[str] = order[3:]
        self.stacks: dict[str, list[str]] = {}
        for race in RACES:
            stack = [f"{race}:{e}" for e, _ in TOKEN_EFFECTS[race]]
            rng.shuffle(stack)
            self.stacks[race] = stack
        self.current = SAURON  # Sauron begins
        self.turn = 0
        self.queue: list[tuple] = []
        self.pending: dict[str, Any] | None = None
        self.extra_turn = False
        self.over = False
        self.winner: int | None = None
        self.win_reason = ""
        self._events: list[Event] = []
        self._start_chapter()

    # ------------------------------------------------------------------ cloning (a bot's copy, a test's snapshot)
    def clone(self) -> Game:
        g = Game.__new__(Game)
        g.seed = self.seed
        g.coins = list(self.coins)
        g.units = {r: list(v) for r, v in self.units.items()}
        g.fortress = {r: list(v) for r, v in self.fortress.items()}
        g.area = [list(a) for a in self.area]
        g.tiles_owned = [list(a) for a in self.tiles_owned]
        g.tokens_owned = [list(a) for a in self.tokens_owned]
        g.triple_used = list(self.triple_used)
        g.frodo, g.nazgul, g.chapter = self.frodo, self.nazgul, self.chapter
        g.decks = {ch: list(d) for ch, d in self.decks.items()}
        g.slots = [dict(s) for s in self.slots]
        g.cover = self.cover
        g.setup_left = list(self.setup_left)
        g.discard = list(self.discard)
        g.tile_shown, g.tile_stack = list(self.tile_shown), list(self.tile_stack)
        g.stacks = {r: list(s) for r, s in self.stacks.items()}
        g.current, g.turn = self.current, self.turn
        g.queue = list(self.queue)
        g.pending = copy.deepcopy(self.pending)
        g.extra_turn, g.over, g.winner, g.win_reason = self.extra_turn, self.over, self.winner, self.win_reason
        g._events = []
        return g

    def view(self, seat: int, rng: random.Random) -> Game:
        """What `seat` can know, as a playable copy: the face-down cards (and the discard) are filled in with
        random cards that could be there, so a bot can look ahead without seeing anything hidden."""
        g = self.clone()
        owned = {c for a in g.area for c in a}
        pool = sorted(c for c in self._unseen_chapter() if c not in owned)
        rng.shuffle(pool)
        for s in (s for s in g.slots if not s["up"]):
            s["card"] = pool.pop() if pool else None
        g.setup_left = []
        g.decks = {ch: rng.sample(CHAPTER_CARDS[ch], 23) for ch in range(g.chapter + 1, 4)}  # unknown: any order
        g.discard = [None] * len(g.discard)
        g.tile_stack = []
        if g.pending and g.pending["kind"] == "discard_card" and seat == g.current:
            g.discard = list(g.pending["options"]) + [None] * (len(g.discard) - len(g.pending["options"]))
        for stack in g.stacks.values():  # the tokens' order is hidden; their identity is public
            rng.shuffle(stack)
        return g

    def _unseen_chapter(self) -> set[str]:
        """Cards of this chapter nobody has seen: the face-down ones in the layout and the three set aside."""
        return {s["card"] for s in self.slots if not s["up"]} | {c for c in self.setup_left if c}

    # ------------------------------------------------------------------ the board
    def present(self, seat: int) -> list[str]:
        return [r for r in REGIONS if self.units[r][seat] or self.fortress[r][seat]]

    def units_on_board(self, seat: int) -> int:
        return sum(v[seat] for v in self.units.values())

    def fortresses_on_board(self, seat: int) -> int:
        return sum(v[seat] for v in self.fortress.values())

    def unit_supply(self, seat: int) -> int:
        return UNITS_EACH - self.units_on_board(seat)

    # ------------------------------------------------------------------ skills, costs, chaining
    def has_token(self, seat: int, effect: str) -> bool:
        return any(token_effect(t) == effect for t in self.tokens_owned[seat])

    def skill_slots(self, seat: int) -> list[set[str]]:
        slots = [set(g) for cid in self.area[seat] if CARDS[cid].color == GREY for g in CARDS[cid].gives]
        if self.has_token(seat, "skill_any"):
            slots.append(set(SKILLS))
        return slots

    def skills_missing(self, seat: int, needs: tuple[str, ...]) -> int:
        return len(needs) - _matched(self.skill_slots(seat), needs)

    def chain_symbols(self, seat: int) -> set[str]:
        return {CARDS[c].chain_out for c in self.area[seat] if CARDS[c].chain_out}

    def can_chain(self, seat: int, card_id: str) -> bool:
        symbol = CARDS[card_id].chain_in
        return bool(symbol) and symbol in self.chain_symbols(seat)

    def card_cost(self, seat: int, card_id: str, chain: bool = False) -> int:
        card = CARDS[card_id]
        if chain:
            return 0
        return card.coins + self.skills_missing(seat, card.skills)

    def tile_cost(self, seat: int, tile_id: str) -> int:
        extra = 0 if self.has_token(seat, "landmark_free") else self.fortresses_on_board(seat)
        return extra + self.skills_missing(seat, TILES[tile_id].skills)

    def race_symbols(self, seat: int) -> dict[str, int]:
        count: dict[str, int] = {}
        for cid in self.area[seat]:
            race = CARDS[cid].race
            if race:
                count[race] = count.get(race, 0) + 1
        return count

    # ------------------------------------------------------------------ the layout
    def available(self) -> list[int]:
        """Slots whose card may be taken now: face up, not taken and not covered by a card still there."""
        return [
            i
            for i, s in enumerate(self.slots)
            if s["up"] and not s["taken"] and all(self.slots[j]["taken"] for j in self.cover[i])
        ]

    def slot_of(self, card_id: str) -> int | None:
        for i, s in enumerate(self.slots):
            if s["card"] == card_id and s["up"] and not s["taken"]:
                return i
        return None

    def _start_chapter(self) -> None:
        self.chapter += 1
        layout = LAYOUT[self.chapter]
        deck = self.decks[self.chapter]
        self.slots = [
            {"r": r, "x": x, "up": up, "card": deck[i], "taken": False} for i, (r, x, up) in enumerate(layout)
        ]
        self.cover = covered_by(self.chapter)
        self.setup_left = list(deck[20:])
        self.discard.extend(self.setup_left)  # the three cards set aside go, face down, to the discard
        self._ev("chapter", chapter=self.chapter)

    # ------------------------------------------------------------------ legal actions
    def legal_actions(self, seat: int) -> list[Action]:
        if self.over or seat != self.current:
            return []
        if self.pending is not None:
            return [{"type": "choose", "value": v} for v in self.pending["options"]]
        if self.queue:
            return []
        out: list[Action] = []
        for i in self.available():
            cid = self.slots[i]["card"]
            out.append({"type": "discard", "card": cid})
            if self.can_chain(seat, cid):
                out.append({"type": "play", "card": cid, "chain": True})
            if self.card_cost(seat, cid) <= self.coins[seat]:
                out.append({"type": "play", "card": cid, "chain": False})
        for tid in self.tile_shown:
            if self.tile_cost(seat, tid) <= self.coins[seat]:
                out.append({"type": "tile", "tile": tid})
        return out

    def costs(self, seat: int) -> dict[str, Any]:
        """For the player to move: what each available card and tile costs right now."""
        cards = {}
        for i in self.available():
            cid = self.slots[i]["card"]
            cards[cid] = {"coins": self.card_cost(seat, cid), "chain": self.can_chain(seat, cid)}
        tiles = {tid: self.tile_cost(seat, tid) for tid in self.tile_shown}
        return {"cards": cards, "tiles": tiles}

    # ------------------------------------------------------------------ stepping
    def step(self, seat: int, action: Action) -> list[Event]:
        if action not in self.legal_actions(seat):
            raise IllegalMove(f"not allowed: {action}")
        self._events = []
        kind = action["type"]
        if kind == "choose":
            self._answer(action["value"])
        elif kind == "discard":
            self._take_slot(action["card"])
            gain = self.chapter * (2 if self.has_token(seat, "discard_double") else 1)
            self.discard.append(action["card"])
            self._ev("discard", seat=seat, card=action["card"], gain=gain)
            self.coins[seat] += gain
            self._ev("coins", seat=seat, n=gain, quiet=True)
        elif kind == "play":
            cid, chain = action["card"], action["chain"]
            paid = self.card_cost(seat, cid, chain)
            self._take_slot(cid)
            self.coins[seat] -= paid
            self._ev("take", seat=seat, card=cid, paid=paid, chain=chain)
            self._play_card(seat, cid, chain)
        elif kind == "tile":
            self._take_tile(seat, action["tile"])
        self._run()
        return self._events

    def _take_slot(self, card_id: str) -> None:
        self.slots[self.slot_of(card_id)]["taken"] = True  # type: ignore[index]

    def _ev(self, kind: str, **kw: Any) -> None:
        self._events.append({"kind": kind, **kw})

    def _queue_front(self, effects: list[tuple]) -> None:
        self.queue[0:0] = effects

    # ------------------------------------------------------------------ playing a card or a tile
    def _play_card(self, seat: int, cid: str, chain: bool, free_from_discard: bool = False) -> None:
        card = CARDS[cid]
        self.area[seat].append(cid)
        if free_from_discard:
            self._ev("take", seat=seat, card=cid, paid=0, chain=False, from_discard=True)
        fx: list[tuple] = []
        if chain and self.has_token(seat, "chain_coins"):
            fx.append(("coins", seat, 3))
        c = card.color
        if c == RED:
            n = card.units + (1 if self.has_token(seat, "red_unit") else 0)
            regions = REGIONS if self.has_token(seat, "red_anywhere") else card.regions
            fx.append(("red", seat, n, tuple(regions)))
        elif c == PURPLE:
            for e in card.effects:
                fx.append({"move": ("move", seat), "coin": ("opp_coin", seat), "remove": ("remove_unit", seat)}[e])
        elif c == YELLOW:
            fx.append(("coins", seat, card.coin_gain))
            if self.has_token(seat, "yellow_quest"):
                fx.append(("quest", seat, 1))
            if self.has_token(seat, "yellow_turn"):
                fx.append(("turn", seat))
        elif c == BLUE:
            fx.append(("quest", seat, card.rings))
            if self.has_token(seat, "blue_unit"):
                fx.append(("place1", seat))
        elif c == GREEN:
            symbols = self.race_symbols(seat)
            if symbols[card.race] == 2:
                fx.append(("pair", seat, card.race))
            if len(symbols) == 3 and not self.triple_used[seat]:
                self.triple_used[seat] = True
                fx.append(("triple", seat))
            if self.has_token(seat, "green_moves"):
                fx += [("move", seat), ("move", seat)]
            fx.append(("check", seat))
        self._queue_front(fx)

    def _take_tile(self, seat: int, tid: str) -> None:
        tile = TILES[tid]
        paid = self.tile_cost(seat, tid)
        self.coins[seat] -= paid
        self.tile_shown.remove(tid)
        self.tiles_owned[seat].append(tid)
        self._ev("tile", seat=seat, tile=tid, paid=paid)
        fx: list[tuple] = []
        if self.fortresses_on_board(seat) < FORTRESSES_EACH and not self.fortress[tile.region][seat]:
            self.fortress[tile.region][seat] = True
            self._ev("fortress", seat=seat, region=tile.region)
        if tile.units:
            fx.append(("units", seat, tile.region, tile.units))
        fx.append(("check", seat))
        if tile.other == "discard":
            fx.append(("discard_play", seat))
        elif tile.other == "alliance":
            fx.append(("any_race", seat))
        elif tile.other == "grey":
            fx.append(("grey", seat))
        if tile.coins:
            fx.append(("coins", seat, tile.coins))
        fx += [("move", seat)] * tile.moves
        if tile.rings:
            fx.append(("quest", seat, tile.rings))
        if self.has_token(seat, "landmark_turn"):
            fx.append(("turn", seat))
        self._queue_front(fx)

    # ------------------------------------------------------------------ the effect queue
    def _run(self) -> None:
        """Run queued effects until one needs a decision, then (when everything is done) end the turn."""
        while not self.over:
            if self.pending is not None:
                return
            if not self.queue:
                self._end_turn()
                return
            self._effect(self.queue.pop(0))

    def _prompt(self, kind: str, options: list, **ctx: Any) -> None:
        """Ask the player to move; with a single option there is nothing to decide, so it is taken for them."""
        if not options:
            return
        if len(options) == 1:
            self._answer_to(kind, options[0], ctx)
            return
        self.pending = {"kind": kind, "options": options, "ctx": ctx}
        self._ev("prompt", seat=self.current, prompt=kind)

    def _effect(self, fx: tuple) -> None:
        name, seat = fx[0], fx[1]
        opp = 1 - seat
        if name == "coins":
            self.coins[seat] += fx[2]
            self._ev("coins", seat=seat, n=fx[2])
        elif name == "opp_coin":
            lost = min(1, self.coins[opp])
            self.coins[opp] -= lost
            self._ev("coins", seat=opp, n=-lost, by=seat)
        elif name == "quest":
            self._quest(seat, fx[2])
        elif name == "turn":
            self.extra_turn = True
            self._ev("extra_turn", seat=seat)
        elif name == "units":
            self._place_units(seat, fx[2], fx[3])
        elif name == "red":
            self._prompt("red_region", list(fx[3]), n=fx[2])
        elif name == "place1":
            self._prompt("place_region", list(REGIONS), n=1)
        elif name == "place2":
            self._queue_front([("place1", seat), ("place1", seat)])
        elif name == "move":
            self._prompt("move", self._moves(seat))
        elif name == "remove_unit":
            self._prompt("remove_unit", [r for r in REGIONS if self.units[r][opp]])
        elif name == "remove_fortress":
            self._prompt("remove_fortress", [r for r in REGIONS if self.fortress[r][opp]])
        elif name == "grey":
            self._prompt("grey", [c for c in self.area[opp] if CARDS[c].color == GREY])
        elif name == "check":
            self._check_victory(seat)
        elif name == "pair":
            self._reveal(seat, [fx[2]], 2)
        elif name == "triple":
            self._reveal(seat, list(self.race_symbols(seat)), 1)
        elif name == "any_race":
            self._prompt("race", [r for r in RACES if self.stacks[r]])
        elif name == "discard_play":
            self._prompt("discard_card", [c for c in self.discard if c])
        elif name == "choice":
            options = self._choice_options(seat)
            if options and fx[2] > 0:
                self._prompt("choice", options, left=fx[2])
        else:  # pragma: no cover
            raise AssertionError(name)

    # ---- units, conflicts, movement
    def _moves(self, seat: int) -> list[str]:
        return [f"{r}>{n}" for r in REGIONS if self.units[r][seat] for n in NEIGHBOURS[r]]

    def _place_units(self, seat: int, region: str, n: int) -> None:
        n = min(n, self.unit_supply(seat))
        if n <= 0:
            return
        self.units[region][seat] += n
        self._ev("units", seat=seat, region=region, n=n)
        self._conflict(region, seat)
        self._check_victory(seat)

    def _conflict(self, region: str, mover: int) -> None:
        a, b = self.units[region]
        m = min(a, b)
        if m:
            self.units[region] = [a - m, b - m]
            self._ev("conflict", region=region, n=m, mover=mover)

    def _choice_options(self, seat: int) -> list[str]:
        out = []
        if any(self.units[r][1 - seat] for r in REGIONS):
            out.append("remove")
        if self.coins[1 - seat]:
            out.append("coin")
        if self._moves(seat):
            out.append("move")
        return out

    # ---- the Quest of the Ring
    def _quest(self, seat: int, n: int) -> None:
        """Advance your character n spaces. Reaching or passing a Bonus space of your own strip gives its effect.
        Frodo's moves slide the Nazgûl's glass strip with him (the gap only ever shrinks), which gives Sauron no
        Bonus: the Nazgûl's Bonus spaces are on that strip, counted in his own steps."""
        if seat == FELLOWSHIP:
            old = self.frodo - FRODO_START
            self.frodo = min(TRACK_LENGTH, self.frodo + n)
            moved = self.frodo - FRODO_START - old
            self.nazgul += moved
            self._ev("quest", seat=seat, who="frodo", pos=self.frodo, nazgul=self.nazgul, n=moved)
            new = self.frodo - FRODO_START
            if self.frodo >= TRACK_LENGTH:
                self._win(FELLOWSHIP, "Frodo and Sam destroyed the One Ring at Mount Doom")
                return
        else:
            old = self.nazgul - (self.frodo - FRODO_START)  # steps the Nazgûl has taken along his strip
            self.nazgul = min(self.frodo, self.nazgul + n)
            new = self.nazgul - (self.frodo - FRODO_START)
            self._ev("quest", seat=seat, who="nazgul", pos=self.nazgul, frodo=self.frodo, n=new - old)
            if self.nazgul >= self.frodo:
                self._win(SAURON, "The Nazgûl caught Frodo and Sam and seized the One Ring")
                return
        fx: list[tuple] = []
        for step in range(old + 1, new + 1):
            kind = BONUS_STEPS.get(step)
            if kind:
                self._ev(
                    "bonus", seat=seat, pos=self.frodo if seat == FELLOWSHIP else self.nazgul, step=step, bonus=kind
                )
                fx.append(
                    {
                        "coin": ("coins", seat, 1),
                        "unit": ("place1", seat),
                        "turn": ("turn", seat),
                        "fortress": ("remove_fortress", seat),
                    }[kind]
                )
        self._queue_front(fx)

    # ---- Race alliances
    def _reveal(self, seat: int, races: list[str], per_race: int) -> None:
        """Take the top token(s) of the races from their stacks, show them and let the player keep one."""
        shown: list[str] = []
        for race in races:
            for _ in range(per_race):
                if self.stacks[race]:
                    shown.append(self.stacks[race].pop(0))
        if shown:
            self._ev("reveal_tokens", seat=seat, tokens=list(shown))
            self._prompt("token", list(shown), shown=list(shown))

    def _gain_token(self, seat: int, token: str) -> None:
        self.tokens_owned[seat].append(token)
        self._ev("token", seat=seat, token=token)
        eff = token_effect(token)
        fx: list[tuple] = []
        if eff == "ent_turn":
            fx.append(("turn", seat))
        elif eff == "ent_fortress":
            fx.append(("remove_fortress", seat))
        elif eff == "ent_choice":
            fx.append(("choice", seat, 3))
        elif eff == "wiz_quest":
            fx.append(("quest", seat, 2))
        elif eff == "wiz_place":
            fx.append(("place2", seat))
        elif eff == "wiz_discard":
            fx.append(("discard_play", seat))
        fx.append(("check", seat))
        self._queue_front(fx)

    # ---- answering a prompt
    def _answer(self, value: str) -> None:
        pending, self.pending = self.pending, None
        assert pending is not None
        self._answer_to(pending["kind"], value, pending["ctx"])

    def _answer_to(self, kind: str, value: str, ctx: dict[str, Any]) -> None:
        seat = self.current
        opp = 1 - seat
        if kind in ("red_region", "place_region"):
            self._place_units(seat, value, ctx["n"])
        elif kind == "move":
            a, b = value.split(">")
            self.units[a][seat] -= 1
            self.units[b][seat] += 1
            self._ev("move", seat=seat, src=a, dst=b)
            self._conflict(b, seat)
            self._check_victory(seat)
        elif kind == "remove_unit":
            self.units[value][opp] -= 1
            self._ev("remove_unit", seat=seat, region=value)
        elif kind == "remove_fortress":
            self.fortress[value][opp] = False
            self._ev("remove_fortress", seat=seat, region=value)
        elif kind == "grey":
            self.area[opp].remove(value)
            self.discard.append(value)
            self._ev("discard_grey", seat=seat, card=value)
        elif kind == "race":
            self._reveal(seat, [value], 2)
        elif kind == "token":
            for other in ctx["shown"]:
                if other != value:
                    self.stacks[token_race(other)].insert(0, other)
            self._gain_token(seat, value)
        elif kind == "discard_card":
            self.discard.remove(value)
            self._play_card(seat, value, False, free_from_discard=True)
        elif kind == "choice":
            fx: tuple = {"remove": ("remove_unit", seat), "coin": ("opp_coin", seat), "move": ("move", seat)}[value]
            self._queue_front([fx, ("choice", seat, ctx["left"] - 1)])
        else:  # pragma: no cover
            raise AssertionError(kind)

    # ------------------------------------------------------------------ victory and the end of a turn
    def _check_victory(self, seat: int) -> None:
        for p in (seat, 1 - seat):
            if len(self.present(p)) == len(REGIONS):
                self._win(p, "Middle-earth is conquered: present in all 7 regions")
                return
            kinds = set(self.race_symbols(p))
            if self.has_token(p, "eagle"):
                kinds.add(EAGLE)
            if len(kinds) >= 6:
                self._win(p, "Support of the Races: 6 different Race symbols")
                return

    def _win(self, seat: int | None, reason: str) -> None:
        self.over = True
        self.winner = seat
        self.win_reason = reason
        self.queue.clear()
        self.pending = None
        self._ev("win", seat=seat, reason=reason)

    def _end_turn(self) -> None:
        # finally, reveal the cards that are now available
        revealed = []
        for i in self.available_uncovered():
            self.slots[i]["up"] = True
            revealed.append(self.slots[i]["card"])
        if revealed:
            self._ev("reveal", cards=revealed)
        if all(s["taken"] for s in self.slots):
            if self.chapter == 3:
                a, b = (len(self.present(p)) for p in (FELLOWSHIP, SAURON))
                if a == b:
                    self._win(None, f"A draw: both are present in {a} regions")
                else:
                    self._win(
                        FELLOWSHIP if a > b else SAURON, f"Most regions after chapter 3 ({max(a, b)} to {min(a, b)})"
                    )
                return
            self._start_chapter()
            while len(self.tile_shown) < 3 and self.tile_stack:
                self.tile_shown.append(self.tile_stack.pop(0))
            self._ev("tiles", shown=list(self.tile_shown))
        if not self.extra_turn:
            self.current = 1 - self.current
        self.extra_turn = False
        self.turn += 1
        self._ev("turn", seat=self.current, turn=self.turn)

    def available_uncovered(self) -> list[int]:
        """Face-down cards that are no longer covered (to be turned face up)."""
        return [
            i
            for i, s in enumerate(self.slots)
            if not s["up"] and not s["taken"] and all(self.slots[j]["taken"] for j in self.cover[i])
        ]

    # ------------------------------------------------------------------ the snapshot for one viewer
    def snapshot(self, viewer: int | None) -> dict[str, Any]:
        """Everything a viewer may see. Face-down cards and the discard are counts only."""
        open_slots = set(self.available())
        pending = None
        if self.pending is not None:
            secret = self.pending["kind"] == "discard_card" and viewer != self.current
            pending = {
                "kind": self.pending["kind"],
                "options": [] if secret else self.pending["options"],
                "ctx": {k: v for k, v in self.pending["ctx"].items() if k in ("n", "left", "shown")},
            }
        mine = viewer is not None and viewer == self.current and not self.over
        return {
            "chapter": self.chapter,
            "turn": self.turn,
            "current": None if self.over else self.current,
            "over": self.over,
            "winner": self.winner,
            "win_reason": self.win_reason,
            "coins": list(self.coins),
            "area": [list(a) for a in self.area],
            "tiles_owned": [list(t) for t in self.tiles_owned],
            "tokens_owned": [list(t) for t in self.tokens_owned],
            "units": {r: list(v) for r, v in self.units.items()},
            "fortress": {r: list(v) for r, v in self.fortress.items()},
            "unit_supply": [self.unit_supply(0), self.unit_supply(1)],
            "frodo": self.frodo,
            "nazgul": self.nazgul,
            "slots": [
                {
                    "r": s["r"],
                    "x": s["x"],
                    "up": s["up"],
                    "taken": s["taken"],
                    "card": s["card"] if s["up"] else None,
                    "open": i in open_slots,
                }
                for i, s in enumerate(self.slots)
            ],
            "discard_n": len(self.discard),
            "tiles_shown": list(self.tile_shown),
            "tiles_left": len(self.tile_stack),
            "stacks": {r: len(s) for r, s in self.stacks.items()},
            "extra_turn": self.extra_turn,
            "pending": pending,
            "legal": self.legal_actions(viewer) if mine and viewer is not None else [],
            "costs": self.costs(viewer) if mine and viewer is not None and self.pending is None else None,
        }

    # ------------------------------------------------------------------ invariants
    def check(self) -> None:
        """Raise AssertionError if anything the rules guarantee does not hold."""
        # every Chapter card is in exactly one place: dealt layout, a player's area or the discard (chapters not yet
        # started are still in their deck)
        seen: list[str] = []
        for ch in range(self.chapter + 1, 4):
            seen += self.decks[ch]
        seen += [s["card"] for s in self.slots if not s["taken"]]
        seen += [c for a in self.area for c in a]
        seen += [c for c in self.discard if c]
        assert sorted(seen) == sorted(CARDS), "cards not conserved"
        # Units, Fortresses, coins, tokens, tiles
        for p in (0, 1):
            assert 0 <= self.units_on_board(p) <= UNITS_EACH
            assert 0 <= self.fortresses_on_board(p) <= FORTRESSES_EACH
            assert self.coins[p] >= 0
        for r in REGIONS:
            assert not (self.units[r][0] and self.units[r][1]), "both sides have Units in one region"
        tokens = [t for o in self.tokens_owned for t in o] + [t for s in self.stacks.values() for t in s]
        if self.pending and self.pending["kind"] == "token":
            tokens += self.pending["ctx"]["shown"]
        assert sorted(tokens) == sorted(TOKENS), "tokens not conserved"
        tiles = self.tile_shown + self.tile_stack + [t for o in self.tiles_owned for t in o]
        assert sorted(tiles) == sorted(TILES), "tiles not conserved"
        assert 0 <= self.nazgul < self.frodo or self.over
        assert self.frodo <= TRACK_LENGTH
