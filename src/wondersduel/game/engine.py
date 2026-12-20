"""The rules of 7 Wonders Duel (base game). Pure: no I/O, no clocks; every shuffle is decided in `Game.__init__` from
the seed, so a clone never needs a generator.

A turn is one action from the table (`build` / `discard` an accessible card, or build a `wonder` with it). Effects that
need a decision (a Progress token, a card to destroy, a card to revive…) stop the turn with a `pending` prompt that is
answered with one more action. `legal_actions(seat)` is the single source of truth; `step` checks against it, raises
`IllegalMove` and leaves the state untouched.

Seats: 0 is the first player (chooses first in the Wonder draft and opens Age I). The Conflict pawn is kept as one
number: `pawn` > 0 is towards seat 1's capital (seat 0 is ahead), the capitals are at ±9.
"""

from __future__ import annotations

import random
from collections import Counter
from dataclasses import dataclass
from typing import Any

from wondersduel.game.data import (
    AGE_CARDS,
    BLUE,
    BROWN,
    CAPITAL,
    CARDS,
    DECK_SIZE,
    GREEN,
    GREY,
    GUILD_COLOR,
    GUILDS,
    GUILDS_USED,
    LAYOUTS,
    MAX_WONDERS,
    MILITARY_TOKENS,
    RED,
    RESOURCES,
    SCIENCE_WIN,
    START_COINS,
    TOKENS,
    TOKENS_ON_BOARD,
    WONDER_ORDER,
    WONDERS,
    YELLOW,
    ZONE_POINTS,
    ZONE_TOKENS,
)

Event = dict[str, Any]
Action = dict[str, Any]

DRAFT_SEATS = (0, 1, 1, 0, 1, 0, 0, 1)  # who takes each of the 8 Wonders; the 4th and 8th picks are forced
PROMPT_ACTIONS = {
    "wonder": ("wonder", "pick_wonder"),
    "progress": ("token", "pick_token"),
    "destroy": ("card", "pick_destroy"),
    "revive": ("card", "pick_revive"),
    "first": ("seat", "choose_first"),
}


class IllegalMove(Exception):
    """The action is not allowed now; the game is left untouched."""


@dataclass
class City:
    """What a seat's cards add up to (derived; rebuilt after every change)."""

    fixed: dict[str, int]  # production of brown and grey cards: sets the opponent's trading prices
    choices: list[str]  # one entry per source that gives one of the listed resources each turn
    trade: set[str]  # resources that cost 1 coin
    chains: set[str]
    counts: Counter[str]  # cards per colour
    science: Counter[str]
    shields_bonus: int
    wonders_built: int


class Game:
    def __init__(self, seed: int | None = None) -> None:
        self.seed = seed if seed is not None else random.randrange(2**63)
        rng = random.Random(self.seed)
        order = list(WONDER_ORDER)
        rng.shuffle(order)
        self.wonder_stock = order  # [:4] first round, [4:8] second round (hidden until offered), the rest never seen
        tokens = list(TOKENS)
        rng.shuffle(tokens)
        self.board_tokens: list[str] = sorted(tokens[:TOKENS_ON_BOARD])
        self.box_tokens: list[str] = tokens[TOKENS_ON_BOARD:]  # set aside face down: only the Great Library draws them
        self.decks: dict[int, list[str]] = {}
        self.box_cards: list[str] = []  # three cards of each Age and four Guilds go back to the box unseen
        for age in (1, 2, 3):
            cards = list(AGE_CARDS[age])
            rng.shuffle(cards)
            self.box_cards += cards[:3]
            deck = cards[3:]
            if age == 3:
                guilds = list(GUILDS)
                rng.shuffle(guilds)
                deck += guilds[:GUILDS_USED]
                self.box_cards += guilds[GUILDS_USED:]
                rng.shuffle(deck)
            assert len(deck) == DECK_SIZE
            self.decks[age] = deck
        self.phase = "draft"  # "draft" | "play" | "over"
        self.age = 0
        self.current = 0
        self.turn = 0  # main actions taken
        self.coins = [START_COINS, START_COINS]
        self.cards: list[list[str]] = [[], []]
        self.wonders: list[list[str]] = [[], []]  # all Wonders a seat holds, built or not
        self.built: dict[str, str] = {}  # Wonder -> the Age card slid under it
        self.wonder_box: list[str] = []  # Wonders returned to the box once seven are built
        self.tokens: list[list[str]] = [[], []]
        self.pairs = [0, 0]  # symbol pairs already rewarded with a Progress token
        self.pawn = 0
        self.mil_left: list[tuple[int, int]] = list(MILITARY_TOKENS)
        self.discard: list[str] = []
        self.slot_card: list[str | None] = []
        self.slot_up: list[bool] = []
        self.offer: list[str] = []
        self.draft_step = 0
        self.again = False  # the acting player plays again after this turn
        self.in_turn = False
        self.queue: list[tuple] = []
        self.pending: dict[str, Any] | None = None
        self.over = False
        self.winner: int | None = None
        self.win_reason = ""
        self.events: list[Event] = []
        self._city: list[City | None] = [None, None]
        self._offer_round()

    # ------------------------------------------------------------------ copying
    def clone(self) -> Game:
        g = Game.__new__(Game)
        for k, v in self.__dict__.items():
            if k in ("events", "_city"):
                continue
            if isinstance(v, list):
                v = [x[:] if isinstance(x, list) else x for x in v]
            elif isinstance(v, dict):
                v = {a: (b[:] if isinstance(b, list) else b) for a, b in v.items()}
            g.__dict__[k] = v
        g.pending = dict(self.pending) if self.pending else None
        g.events = []
        g._city = [None, None]
        return g

    def view(self, seat: int, rng: random.Random) -> Game:
        """A playable copy for a bot: everything the seat cannot see is dealt again at random from the cards that could
        be there (face-down cards of the layout, the Age decks still to come, the cards in the box, the Progress
        tokens set aside)."""
        g = self.clone()
        known: set[str] = set(self.discard) | set(self.built.values())
        for s in (0, 1):
            known |= set(self.cards[s])
        for c, up in zip(self.slot_card, self.slot_up, strict=True):
            if c is not None and up:
                known.add(c)
        pool = {a: [c for c in AGE_CARDS[a] if c not in known] for a in (1, 2, 3)}
        pool[3] += [c for c in GUILDS if c not in known]
        for a in (1, 2, 3):
            rng.shuffle(pool[a])
        for i, (c, up) in enumerate(zip(self.slot_card, self.slot_up, strict=True)):
            if c is not None and not up:
                g.slot_card[i] = pool[self.age].pop()
        for a in (1, 2, 3):
            if a > self.age:
                g.decks[a] = [pool[a].pop() for _ in range(len(self.decks[a]))]
        g.box_cards = [pool[CARDS[c].age].pop() for c in self.box_cards]
        seen_tokens = set(self.board_tokens) | set(self.tokens[0]) | set(self.tokens[1])
        unseen = [t for t in TOKENS if t not in seen_tokens]
        rng.shuffle(unseen)
        g.box_tokens = unseen[: len(self.box_tokens)]
        return g

    # ------------------------------------------------------------------ the city of a seat
    def city(self, seat: int) -> City:
        c = self._city[seat]
        if c is not None:
            return c
        fixed: Counter[str] = Counter()
        choices: list[str] = []
        trade: set[str] = set()
        chains: set[str] = set()
        counts: Counter[str] = Counter()
        science: Counter[str] = Counter()
        for cid in self.cards[seat]:
            card = CARDS[cid]
            counts[card.color] += 1
            for r in card.prod:
                fixed[r] += 1
            if card.choice:
                choices.append(card.choice)
            trade.update(card.trade)
            if card.gives:
                chains.add(card.gives)
            if card.science:
                science[card.science] += 1
        built = 0
        for wid in self.wonders[seat]:
            if wid in self.built:
                built += 1
                if WONDERS[wid].choice:
                    choices.append(WONDERS[wid].choice)
        for tid in self.tokens[seat]:
            if TOKENS[tid].science:
                science[TOKENS[tid].science] += 1
        bonus = 1 if "strategy" in self.tokens[seat] else 0
        c = City(dict(fixed), choices, trade, chains, counts, science, bonus, built)
        self._city[seat] = c
        return c

    def _touch(self) -> None:
        self._city = [None, None]

    def wonders_built(self) -> int:
        return len(self.built)

    # ------------------------------------------------------------------ costs
    def price(self, seat: int, r: str) -> int:
        """What one unit of `r` costs `seat` from the bank."""
        return 1 if r in self.city(seat).trade else 2 + self.city(1 - seat).fixed.get(r, 0)

    def _trade_cost(self, seat: int, need: str, rebate: int) -> int:
        """The cheapest coins to get the resources in `need`: own production first, the rest bought; production that
        gives a choice goes where it saves most; a rebate (Masonry, Architecture) removes up to `rebate` units."""
        if not need:
            return 0
        me = self.city(seat)
        price = {r: self.price(seat, r) for r in RESOURCES}
        variants = {tuple(sorted(Counter(need).items()))}
        for _ in range(rebate):
            nxt = set(variants)
            for v in variants:
                for r, _n in v:
                    e = dict(v)
                    e[r] -= 1
                    nxt.add(tuple(sorted((k, n) for k, n in e.items() if n > 0)))
            variants = nxt
        best = 10**6
        for v in variants:
            lack = {r: n - me.fixed.get(r, 0) for r, n in v if n > me.fixed.get(r, 0)}
            best = min(best, _cover(lack, me.choices, 0, price))
        return best

    def building_price(self, seat: int, cid: str) -> tuple[int, int, bool]:
        """(coins to pay in all, of which paid for resources, built by chaining), also when `seat` lacks the coins."""
        card = CARDS[cid]
        if card.needs and card.needs in self.city(seat).chains:
            return 0, 0, True
        rebate = 2 if card.color == BLUE and "masonry" in self.tokens[seat] else 0
        trade = self._trade_cost(seat, card.cost, rebate)
        return card.coins + trade, trade, False

    def building_cost(self, seat: int, cid: str) -> tuple[int, int, bool] | None:
        """`building_price`, or None when it cannot be afforded."""
        price = self.building_price(seat, cid)
        return price if price[0] <= self.coins[seat] else None

    def wonder_price(self, seat: int, wid: str) -> int:
        """Coins `seat` would pay to build the Wonder, whether or not it has them."""
        rebate = 2 if "architecture" in self.tokens[seat] else 0
        return self._trade_cost(seat, WONDERS[wid].cost, rebate)

    def wonder_cost(self, seat: int, wid: str) -> tuple[int, int] | None:
        trade = self.wonder_price(seat, wid)
        return (trade, trade) if trade <= self.coins[seat] else None

    def discard_gain(self, seat: int) -> int:
        return 2 + self.city(seat).counts[YELLOW]

    # ------------------------------------------------------------------ the layout
    def accessible(self) -> list[int]:
        if not self.slot_card:
            return []
        spots = LAYOUTS[self.age]
        return [
            i
            for i, c in enumerate(self.slot_card)
            if c is not None and all(self.slot_card[j] is None for j in spots[i].covered_by)
        ]

    def slot_of(self, cid: str) -> int | None:
        try:
            return self.slot_card.index(cid)
        except ValueError:
            return None

    def _lay_out(self, age: int) -> None:
        self.slot_card = list(self.decks[age])
        self.decks[age] = []
        self.age = age
        self.slot_up = [s.up for s in LAYOUTS[age]]

    def _reveal(self) -> list[int]:
        spots = LAYOUTS[self.age]
        flipped = []
        for i, c in enumerate(self.slot_card):
            if c is not None and not self.slot_up[i] and all(self.slot_card[j] is None for j in spots[i].covered_by):
                self.slot_up[i] = True
                flipped.append(i)
        return flipped

    # ------------------------------------------------------------------ what a seat may do
    def legal_actions(self, seat: int) -> list[Action]:
        if self.over:
            return []
        p = self.pending
        if p is not None:
            if p["seat"] != seat:
                return []
            key, typ = PROMPT_ACTIONS[p["kind"]]
            return [{"type": typ, key: o} for o in p["options"]]
        if seat != self.current or self.phase != "play":
            return []
        out: list[Action] = []
        unbuilt = [w for w in self.wonders[seat] if w not in self.built] if self.wonders_built() < MAX_WONDERS else []
        wonder_ok = [w for w in unbuilt if self.wonder_cost(seat, w) is not None]
        for i in self.accessible():
            cid = self.slot_card[i]
            assert cid is not None
            if self.building_cost(seat, cid) is not None:
                out.append({"type": "build", "card": cid})
            out.append({"type": "discard", "card": cid})
            out.extend({"type": "wonder", "card": cid, "wonder": w} for w in wonder_ok)
        return out

    def costs(self, seat: int) -> list[dict[str, Any]]:
        """For the UI: for each accessible card, what building it would cost `seat` and what each Wonder would cost
        (None: cannot be afforded; `price` / `wonder_prices` hold the coins needed anyway). Uses only what is on the
        table."""
        unbuilt = [w for w in self.wonders[seat] if w not in self.built] if self.wonders_built() < MAX_WONDERS else []
        wonder_pay = {}
        wonder_price = {}
        for w in unbuilt:
            c = self.wonder_cost(seat, w)
            wonder_pay[w] = c[0] if c else None
            wonder_price[w] = self.wonder_price(seat, w)
        out = []
        for i in self.accessible():
            cid = self.slot_card[i]
            assert cid is not None
            b = self.building_cost(seat, cid)
            out.append(
                {
                    "slot": i,
                    "card": cid,
                    "build": b[0] if b else None,
                    "price": self.building_price(seat, cid)[0],
                    "chain": bool(b and b[2]),
                    "wonders": wonder_pay,
                    "wonder_prices": wonder_price,
                }
            )
        return out

    def step(self, seat: int, action: Action, trusted: bool = False) -> list[Event]:
        """Apply an action. `trusted` skips the legality check (only for a bot's search, which takes its actions
        from `legal_actions`)."""
        if not trusted:
            key = _key(action)
            if not any(_key(a) == key for a in self.legal_actions(seat)):
                raise IllegalMove(f"not allowed: {action}")
        self.events = []
        if action["type"] in ("build", "discard", "wonder"):
            self.in_turn = True
            self._main(seat, action)
        else:
            self._answer(seat, action)
        self._run()
        events, self.events = self.events, []
        return events

    def _ev(self, kind: str, **kw: Any) -> None:
        self.events.append({"kind": kind, **kw})

    # ------------------------------------------------------------------ main actions
    def _main(self, seat: int, a: Action) -> None:
        cid = a["card"]
        slot = self.slot_of(cid)
        assert slot is not None
        self.turn += 1
        self.slot_card[slot] = None
        typ = a["type"]
        if typ == "build":
            total, trade, chain = self.building_cost(seat, cid)  # type: ignore[misc]
            self._pay(seat, total, trade)
            self._ev("build", seat=seat, card=cid, slot=slot, paid=total, chain=chain)
            self._add_card(seat, cid, chain=chain)
        elif typ == "discard":
            gain = self.discard_gain(seat)
            self.discard.append(cid)
            self.coins[seat] += gain
            self._ev("discard", seat=seat, card=cid, slot=slot, gain=gain)
        else:
            wid = a["wonder"]
            total, trade = self.wonder_cost(seat, wid)  # type: ignore[misc]
            self._pay(seat, total, trade)
            self.built[wid] = cid
            self._touch()
            self._ev("wonder", seat=seat, card=cid, slot=slot, wonder=wid, paid=total)
            self._wonder_effects(seat, wid)

    def _pay(self, seat: int, total: int, trade: int) -> None:
        self.coins[seat] -= total
        if trade and "economy" in self.tokens[1 - seat]:
            self.coins[1 - seat] += trade
            self._ev("coins", seat=1 - seat, n=trade, why="economy")

    def _gain(self, seat: int, n: int, why: str = "") -> None:
        if n:
            self.coins[seat] += n
            self._ev("coins", seat=seat, n=n, why=why)

    def _lose(self, seat: int, n: int, why: str = "") -> None:
        n = min(n, self.coins[seat])
        if n:
            self.coins[seat] -= n
            self._ev("coins", seat=seat, n=-n, why=why)

    def _add_card(self, seat: int, cid: str, chain: bool = False) -> None:
        card = CARDS[cid]
        self.cards[seat].append(cid)
        self._touch()
        if card.gain:
            self._gain(seat, card.gain, "card")
        if card.per:
            city = self.city(seat)
            n = city.wonders_built if card.per == "wonder" else city.counts[card.per]
            self._gain(seat, n * card.per_n, "card")
        if card.guild:
            self._guild_coins(seat, card.guild)
        if chain and "urbanism" in self.tokens[seat]:
            self._gain(seat, 4, "urbanism")
        if card.shields:
            self._shields(seat, card.shields + (self.city(seat).shields_bonus if card.color == RED else 0))
        if card.science and not self.over:
            self._science(seat)

    def _guild_coins(self, seat: int, guild: str) -> None:
        if guild in GUILD_COLOR:
            col = GUILD_COLOR[guild]
            n = max(self.city(0).counts[col], self.city(1).counts[col])
        elif guild == "shipowners":
            n = max(self.city(s).counts[BROWN] + self.city(s).counts[GREY] for s in (0, 1))
        else:
            return
        self._gain(seat, n, "guild")

    # ------------------------------------------------------------------ military
    def _shields(self, seat: int, n: int) -> None:
        step = 1 if seat == 0 else -1
        for _ in range(n):
            if self.over:
                return
            before = self.pawn
            self.pawn += step
            self._ev("pawn", seat=seat, frm=before, to=self.pawn)
            d = abs(self.pawn)
            if d >= CAPITAL:
                self._win(seat, "military supremacy: the enemy capital falls")
                return
            if d in ZONE_TOKENS and abs(before) < d:
                victim = 1 if self.pawn > 0 else 0
                tok = (victim, ZONE_TOKENS[d])
                if tok in self.mil_left:
                    self.mil_left.remove(tok)
                    lost = min(tok[1], self.coins[victim])
                    self.coins[victim] -= lost
                    self._ev("loot", seat=seat, victim=victim, value=tok[1], lost=lost)

    # ------------------------------------------------------------------ science
    def _science(self, seat: int) -> None:
        sci = self.city(seat).science
        if len(sci) >= SCIENCE_WIN:
            self._win(seat, "scientific supremacy: six different symbols")
            return
        pairs = sum(1 for n in sci.values() if n >= 2)
        if pairs > self.pairs[seat]:
            self.pairs[seat] = pairs
            self.queue.insert(0, ("progress", seat, "pair"))

    # ------------------------------------------------------------------ wonders
    def _wonder_effects(self, seat: int, wid: str) -> None:
        w = WONDERS[wid]
        if self.wonders_built() >= MAX_WONDERS:
            for s in (0, 1):
                for x in self.wonders[s]:
                    if x not in self.built:
                        self.wonder_box.append(x)
                        self._ev("wonder_box", wonder=x, seat=s)
                self.wonders[s] = [x for x in self.wonders[s] if x in self.built]
        if w.gain:
            self._gain(seat, w.gain, "wonder")
        if w.steal:
            self._lose(1 - seat, w.steal, "wonder")
        if w.shields:
            self._shields(seat, w.shields)
        if w.again or "theology" in self.tokens[seat]:
            self.again = True
        if self.over:
            return
        if w.destroy:
            self.queue.append(("destroy", seat, w.destroy))
        if w.effect == "library":
            self.queue.append(("library", seat))
        if w.effect == "mausoleum":
            self.queue.append(("revive", seat))

    # ------------------------------------------------------------------ prompts
    def _prompt(self, kind: str, seat: int, options: list, **ctx: Any) -> None:
        self.pending = {"kind": kind, "seat": seat, "options": options, **ctx}
        self._ev("prompt", seat=seat, prompt=kind)

    def _run(self) -> None:
        """Work through queued effects until one needs an answer; then, if a turn is on, end it."""
        while not self.over and self.pending is None:
            if not self.queue:
                if not self.in_turn:
                    return
                self._end_turn()
                if not self.queue:
                    return
                continue
            fx = self.queue.pop(0)
            kind, seat = fx[0], fx[1]
            if kind == "progress":
                options = list(self.board_tokens)
                if len(options) == 1:
                    self._take_token(seat, options[0])
                elif options:
                    self._prompt("progress", seat, options, source=fx[2])
            elif kind == "library":
                drawn, self.box_tokens = self.box_tokens[:3], self.box_tokens[3:]
                self._ev("library", seat=seat, n=len(drawn))
                if len(drawn) == 1:
                    self._take_token(seat, drawn[0], "library")
                elif drawn:
                    self._prompt("progress", seat, drawn, source="library")
            elif kind == "destroy":
                options = [c for c in self.cards[1 - seat] if CARDS[c].color == fx[2]]
                if len(options) == 1:
                    self._destroy(seat, options[0])
                elif options:
                    self._prompt("destroy", seat, options, color=fx[2])
            elif kind == "revive":
                options = list(self.discard)
                if len(options) == 1:
                    self._revive(seat, options[0])
                elif options:
                    self._prompt("revive", seat, options)
            elif kind == "start_age":
                self._begin_age(fx[2])
            elif kind == "first":
                self._prompt("first", seat, [0, 1])

    def _answer(self, seat: int, a: Action) -> None:
        p = self.pending
        assert p is not None
        self.pending = None
        typ = a["type"]
        if typ == "pick_wonder":
            self._draft(seat, a["wonder"])
        elif typ == "pick_token":
            self._take_token(seat, a["token"], p.get("source"))
        elif typ == "pick_destroy":
            self._destroy(seat, a["card"])
        elif typ == "pick_revive":
            self._revive(seat, a["card"])
        elif typ == "choose_first":
            self.current = a["seat"]
            self._ev("first", seat=seat, first=a["seat"])

    def _take_token(self, seat: int, tid: str, source: str | None = None) -> None:
        if source != "library":  # a Great Library token comes from the box; the two not chosen stay there
            self.board_tokens.remove(tid)
        self.tokens[seat].append(tid)
        self._touch()
        t = TOKENS[tid]
        self._ev("token", seat=seat, token=tid, source=source or "pair")
        if t.coins:
            self._gain(seat, t.coins, "token")
        if t.science:
            self._science(seat)

    def _destroy(self, seat: int, cid: str) -> None:
        self.cards[1 - seat].remove(cid)
        self.discard.append(cid)
        self._touch()
        self._ev("destroy", seat=seat, victim=1 - seat, card=cid)

    def _revive(self, seat: int, cid: str) -> None:
        self.discard.remove(cid)
        self._ev("revive", seat=seat, card=cid)
        self._add_card(seat, cid)

    # ------------------------------------------------------------------ the draft of the Wonders
    def _offer_round(self) -> None:
        r = self.draft_step // 4
        self.offer = self.wonder_stock[4 * r : 4 * r + 4]
        self._ev("offer", wonders=list(self.offer))
        self._draft_prompt()

    def _draft_prompt(self) -> None:
        seat = DRAFT_SEATS[self.draft_step]
        self.current = seat
        if len(self.offer) == 1:  # the last Wonder of a round is not a choice
            self._draft(seat, self.offer[0], forced=True)
        else:
            self.pending = {"kind": "wonder", "seat": seat, "options": list(self.offer)}

    def _draft(self, seat: int, wid: str, forced: bool = False) -> None:
        self.offer.remove(wid)
        self.wonders[seat].append(wid)
        self._ev("draft", seat=seat, wonder=wid, forced=forced)
        self.draft_step += 1
        if self.draft_step == 8:
            self.phase = "play"
            self.current = 0
            self._begin_age(1)
        elif self.draft_step == 4:
            self._offer_round()
        else:
            self._draft_prompt()

    # ------------------------------------------------------------------ ages
    def _begin_age(self, age: int) -> None:
        self._lay_out(age)
        self._ev("age", age=age)

    def _end_turn(self) -> None:
        self.in_turn = False
        flipped = self._reveal()
        if flipped:
            self._ev("reveal", slots=flipped, cards=[self.slot_card[i] for i in flipped])
        actor = self.current
        again, self.again = self.again, False
        if all(c is None for c in self.slot_card):  # a replay effect at the end of an Age is lost
            self._end_age(actor)
        elif again:
            self._ev("again", seat=actor)
        else:
            self.current = 1 - actor

    def _end_age(self, actor: int) -> None:
        if self.age == 3:
            self._finish()
            return
        # the player whose military is weaker chooses who opens the next Age; with the pawn in the middle, that is the
        # player who played the last card
        chooser = actor if self.pawn == 0 else (1 if self.pawn > 0 else 0)
        self.current = chooser
        self.queue.append(("start_age", chooser, self.age + 1))
        self.queue.append(("first", chooser))

    # ------------------------------------------------------------------ the end
    def _win(self, seat: int | None, reason: str) -> None:
        self.over = True
        self.phase = "over"
        self.winner = seat
        self.win_reason = reason
        self.pending = None
        self.queue.clear()
        self.in_turn = False
        self._ev("win", seat=seat, reason=reason)

    def _finish(self) -> None:
        a, b = self.score(0), self.score(1)
        if a["total"] != b["total"]:
            w = 0 if a["total"] > b["total"] else 1
            self._win(w, f"most victory points ({max(a['total'], b['total'])} to {min(a['total'], b['total'])})")
        elif a["blue"] != b["blue"]:
            w = 0 if a["blue"] > b["blue"] else 1
            self._win(w, f"tied on {a['total']} points; more points from civilian buildings")
        else:
            self._win(None, f"tied on {a['total']} points and on civilian buildings: shared victory")

    def military_points(self, seat: int) -> int:
        d = self.pawn if seat == 0 else -self.pawn
        for far, pts in ZONE_POINTS:
            if d >= far:
                return pts
        return 0

    def score(self, seat: int) -> dict[str, int]:
        parts = {"military": self.military_points(seat), BLUE: 0, GREEN: 0, YELLOW: 0, "purple": 0}
        for cid in self.cards[seat]:
            c = CARDS[cid]
            if c.color in (BLUE, GREEN, YELLOW):
                parts[c.color] += c.vp
            elif c.guild:
                parts["purple"] += self._guild_points(c.guild)
        parts["wonders"] = sum(WONDERS[w].vp for w in self.wonders[seat] if w in self.built)
        owned = self.tokens[seat]
        parts["progress"] = sum(TOKENS[t].vp for t in owned) + (3 * len(owned) if "mathematics" in owned else 0)
        parts["coins"] = self.coins[seat] // 3
        total = sum(parts.values())
        parts["total"] = total
        return parts

    def _guild_points(self, guild: str) -> int:
        cities = (self.city(0), self.city(1))
        if guild in GUILD_COLOR:
            return max(c.counts[GUILD_COLOR[guild]] for c in cities)
        if guild == "shipowners":
            return max(c.counts[BROWN] + c.counts[GREY] for c in cities)
        if guild == "builders":
            return 2 * max(c.wonders_built for c in cities)
        if guild == "moneylenders":
            return max(self.coins) // 3
        return 0

    # ------------------------------------------------------------------ what a viewer is shown
    def snapshot(self, viewer: int | None) -> dict[str, Any]:
        acc = set(self.accessible())
        slots = [
            {"card": c if self.slot_up[i] else None, "present": c is not None, "free": i in acc}
            for i, c in enumerate(self.slot_card)
        ]
        p = self.pending
        pending = None
        if p is not None:
            hidden = p["kind"] == "progress" and p.get("source") == "library" and viewer != p["seat"]
            pending = {
                "kind": p["kind"],
                "seat": p["seat"],
                "source": p.get("source"),
                "color": p.get("color"),
                "options": [] if hidden else list(p["options"]),
            }
        cities = [self.city(0), self.city(1)]
        snap: dict[str, Any] = {
            "phase": self.phase,
            "age": self.age,
            "current": self.current,
            "turn": self.turn,
            "over": self.over,
            "winner": self.winner,
            "win_reason": self.win_reason,
            "coins": list(self.coins),
            "cards": [list(c) for c in self.cards],
            "wonders": [
                [{"id": w, "built": w in self.built, "card": self.built.get(w)} for w in ws] for ws in self.wonders
            ],
            "wonder_box": list(self.wonder_box),
            "tokens": [list(t) for t in self.tokens],
            "board_tokens": list(self.board_tokens),
            "box_tokens": len(self.box_tokens),
            "mil_left": [list(t) for t in self.mil_left],
            "pawn": self.pawn,
            "discard": list(self.discard),
            "slots": slots,
            "offer": list(self.offer) if self.phase == "draft" else [],
            "pending": pending,
            "again": self.again,
            "deck": {str(a): len(d) for a, d in self.decks.items()},
            "science": [dict(c.science) for c in cities],
            "fixed": [dict(c.fixed) for c in cities],
            "choices": [list(c.choices) for c in cities],
            "trade": [sorted(c.trade) for c in cities],
            "prices": [{r: self.price(s, r) for r in RESOURCES} for s in (0, 1)],
            "score": [self.score(0), self.score(1)] if self.phase != "draft" else None,
            "legal": [],
            "costs": [],
        }
        if viewer is not None:
            snap["legal"] = self.legal_actions(viewer)
            if self.phase == "play" and self.pending is None:
                snap["costs"] = self.costs(viewer)
        return snap

    # ------------------------------------------------------------------ invariants
    def check(self) -> None:
        seen: Counter[str] = Counter(c for c in self.slot_card if c)
        for a in (1, 2, 3):
            seen.update(self.decks[a])
        seen.update(self.box_cards)
        seen.update(self.discard)
        seen.update(self.built.values())
        for s in (0, 1):
            seen.update(self.cards[s])
        assert set(seen) == set(CARDS) and all(n == 1 for n in seen.values()), "every card exactly once"
        w: Counter[str] = Counter(self.offer)
        w.update(self.wonder_box)
        for s in (0, 1):
            w.update(self.wonders[s])
        assert all(n == 1 for n in w.values()), "a Wonder in two places"
        assert set(self.built) <= {x for s in (0, 1) for x in self.wonders[s]}
        assert len(self.built) <= MAX_WONDERS
        t = Counter(self.board_tokens) + Counter(self.tokens[0]) + Counter(self.tokens[1]) + Counter(self.box_tokens)
        assert all(n == 1 for n in t.values()), "a Progress token in two places"
        assert len(self.board_tokens) <= TOKENS_ON_BOARD
        assert min(self.coins) >= 0 and abs(self.pawn) <= CAPITAL
        assert len(set(self.mil_left)) == len(self.mil_left)


def _key(a: Action) -> tuple:
    return tuple(sorted((k, v) for k, v in a.items() if k in ("type", "card", "wonder", "token", "seat")))


def _cover(lack: dict[str, int], choices: list[str], i: int, price: dict[str, int]) -> int:
    """Coins to buy what is `lack`ing once the sources `choices[i:]` each cover one unit where it saves most."""
    if not lack:
        return 0
    if i == len(choices):
        return sum(n * price[r] for r, n in lack.items())
    best = _cover(lack, choices, i + 1, price)
    for r in choices[i]:
        if r in lack:
            nl = dict(lack)
            nl[r] -= 1
            if not nl[r]:
                del nl[r]
            best = min(best, _cover(nl, choices, i + 1, price))
    return best
