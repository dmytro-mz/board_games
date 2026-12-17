"""A Wizard table: members, three to six seats (people or bots), the lobby settings and the game.

Every change is pushed to each listener as a full snapshot (`state_for`) tagged with the events that caused it, so the
clients can animate them. A snapshot carries the public state and, for a seated viewer, their own hand and what they may
do (`me`); other hands never leave the server. Bots, timeouts, the autopilot and the pause between rounds run from
`plan()`, driven by `Table.drive()`.
"""

from __future__ import annotations

import dataclasses
import logging
import time
from dataclasses import dataclass
from typing import Any

from boardgames.table import MAX_NAME, Member, Plan, RoomError, Table, clean_text
from wizard.bots import REGISTRY, Archmage, bots_public
from wizard.game import cards as cd
from wizard.game.engine import MAX_PLAYERS, MIN_PLAYERS, Action, Event, Game, IllegalMove, Options, rounds_for

log = logging.getLogger(__name__)

MAX_SEATS = MAX_PLAYERS
MIN_SEATS = MIN_PLAYERS
BOT_SPEEDS = {"slow": 1.7, "normal": 1.0, "fast": 0.45}
TURN_TIMERS = (0, 15, 30, 60, 120, 180)
ROUND_PAUSE = 7.0  # seconds the scores of a round stay up before the next deal
SUIT_LABEL = ("Red", "Yellow", "Green", "Blue")

# How long the browsers take to animate each event (bots wait for it before their next move). The same numbers as
# `MS` in state.js.
EVENT_SECONDS = {
    "deal": 2.3,
    "trump": 0.7,
    "bid": 0.45,
    "reveal": 1.1,
    "play": 0.62,
    "trick": 1.7,
    "round_end": 0.3,
    "over": 0.9,
}


def event_seconds(events: list[Event]) -> float:
    return sum(EVENT_SECONDS.get(ev["kind"], 0.0) for ev in events)


@dataclass
class Settings:
    bid_mode: str = "turn"  # "turn": bids in turn, open; "hidden": everybody bids at once, revealed together
    no_even: bool = False  # the optional rule: a leading last bidder may not make the bids even (bids in turn only)
    tracker: bool = False  # a helper for everybody: shows which cards are already gone this round
    turn_timer: int = 0  # seconds per human decision, 0 = off
    bot_speed: str = "normal"

    def update(self, changes: dict[str, Any]) -> None:
        """All or nothing: an invalid entry leaves every setting unchanged."""
        trial = dataclasses.replace(self)
        for key, value in changes.items():
            if key == "bid_mode" and value in ("turn", "hidden"):
                trial.bid_mode = str(value)
            elif key in ("no_even", "tracker") and isinstance(value, bool):
                setattr(trial, key, value)
            elif key == "turn_timer" and value in TURN_TIMERS and not isinstance(value, bool):
                trial.turn_timer = int(value)
            elif key == "bot_speed" and value in BOT_SPEEDS:
                trial.bot_speed = str(value)
            else:
                raise RoomError(f"invalid setting {key}={value!r}")
        self.__dict__.update(trial.__dict__)

    def options(self) -> Options:
        return Options(bid_mode=self.bid_mode, no_even=self.no_even and self.bid_mode == "turn")


@dataclass
class Seat:
    name: str
    member_id: str | None = None  # None: a bot
    bot: str | None = None  # REGISTRY key
    agent: Any = None
    autoplay: bool = False  # a human seat temporarily played by the autopilot

    @property
    def is_bot(self) -> bool:
        return self.member_id is None


def catalogue() -> dict[str, Any]:
    """Static game data the client needs to draw and explain things (served once)."""
    return {
        "bots": bots_public(),
        "suits": [s.capitalize() for s in cd.SUITS],
        "max_seats": MAX_SEATS,
        "min_seats": MIN_SEATS,
        "rounds": {str(n): rounds_for(n) for n in range(MIN_SEATS, MAX_SEATS + 1)},
        "turn_timers": list(TURN_TIMERS),
        "bot_speeds": list(BOT_SPEEDS),
        "reactions": list(Room.REACTIONS),
        "round_pause": ROUND_PAUSE,
    }


class Room(Table):
    MAX_SEATS = MAX_SEATS
    REACTIONS = ("👍", "😂", "😱", "😡", "🎉", "🤔", "😭", "🔥", "👏", "🧙")

    def __init__(self, room_id: str, delay_scale: float = 1.0, seed: int | None = None) -> None:
        super().__init__(room_id, delay_scale, seed)
        self.settings = Settings()
        self.game: Game | None = None
        self.game_no = 0
        self.busy_until = 0.0  # browsers are animating until then
        self._autopilot = Archmage(self.rng.randrange(2**31))
        self._timed_out: set[tuple[int, int, int]] = set()  # (game_no, clock, seat): the autopilot plays this one
        self._round_due = 0.0

    # ------------------------------------------------------------------ members
    def _new_seat(self, member: Member) -> Seat:
        return Seat(name=member.name, member_id=member.id)

    def _welcome_extra(self) -> dict[str, Any]:
        return {"bots": bots_public()}

    def _lineup(self) -> str:
        return ", ".join(f"{s.name} (bot)" if s.is_bot else s.name for s in self.seats) or "nobody seated"

    def describe(self) -> str:
        host = self.members.get(self.host_id or "")
        online = sum(1 for m in self.members.values() if m.connections)
        parts = [self.id, self.status.replace("_", " "), f"host {host.name if host else '-'}", self._lineup()]
        if self.game is not None and self.status != "lobby":
            parts.append(f"round {self.game.round}/{self.game.rounds}")
        parts.append(f"{online} online")
        return " · ".join(parts)

    # ------------------------------------------------------------------ requests
    def handle(self, member_id: str, msg: dict[str, Any]) -> dict[str, Any] | None:
        member = self.members[member_id]
        kind = msg.get("type")
        self.last_activity = time.monotonic()
        host_only = {
            "add_bot",
            "remove_seat",
            "settings",
            "start",
            "play_again",
            "to_lobby",
            "autoplay",
            "shuffle",
            "next",
        }
        if kind in host_only and member_id != self.host_id:
            raise RoomError("Only the host can do that")
        match kind:
            case "rename":
                name = clean_text(msg.get("name"), MAX_NAME)
                if name:
                    self._rename(member, name)
                    self._emit({"kind": "presence"})
            case "chat":
                self._chat(member, msg.get("text"))
            case "react":
                self._react(member, msg.get("emoji"))
            case "sit":
                self._sit(member)
            case "stand":
                self._stand(member)
            case "add_bot":
                self._add_bot(str(msg.get("bot")))
            case "remove_seat":
                self._remove_seat(msg.get("seat"))
            case "shuffle":
                self._require_lobby()
                self.rng.shuffle(self.seats)
                self._emit({"kind": "lobby"})
            case "settings":
                self._require_lobby()
                changes = msg.get("changes")
                if not isinstance(changes, dict):
                    raise RoomError("invalid settings")
                self.settings.update(changes)
                self._emit({"kind": "lobby"})
            case "start" | "play_again":
                self.start()
            case "next":
                self._next_round()
            case "to_lobby":
                self._to_lobby()
            case "action":
                self._human_action(member, msg.get("action"))
            case "autoplay":
                self._set_autoplay(msg.get("seat"), bool(msg.get("on")))
            case _:
                raise RoomError(f"unknown request {kind!r}")
        return None

    def _sit(self, member: Member) -> None:
        self._require_lobby()
        if self.seat_of(member.id) is not None:
            return
        if len(self.seats) >= MAX_SEATS:
            raise RoomError("The table is full")
        self.seats.append(Seat(name=member.name, member_id=member.id))
        self._emit({"kind": "lobby"})

    def _stand(self, member: Member) -> None:
        self._require_lobby()
        seat = self.seat_of(member.id)
        if seat is not None:
            del self.seats[seat]
            self._emit({"kind": "lobby"})

    def _add_bot(self, key: str) -> None:
        self._require_lobby()
        bot = REGISTRY.get(key)
        if bot is None:
            raise RoomError("Unknown bot")
        if len(self.seats) >= MAX_SEATS:
            raise RoomError("The table is full")
        names = {s.name for s in self.seats}
        name, n = bot.label, 1
        while name in names:
            n += 1
            name = f"{bot.label} {n}"
        self.seats.append(Seat(name=name, bot=key))
        self._emit({"kind": "lobby"})

    def _remove_seat(self, seat: object) -> None:
        self._require_lobby()
        if not isinstance(seat, int) or isinstance(seat, bool) or not 0 <= seat < len(self.seats):
            raise RoomError("No such seat")
        del self.seats[seat]
        self._emit({"kind": "lobby"})

    def _set_autoplay(self, seat: object, on: bool) -> None:
        if self.status != "playing" or not isinstance(seat, int) or isinstance(seat, bool):
            raise RoomError("No such seat")
        if not 0 <= seat < len(self.seats):
            raise RoomError("No such seat")
        target = self.seats[seat]
        if target.is_bot:
            raise RoomError("That seat is already a bot")
        member = self.members[target.member_id or ""]
        if on and member.connections:
            raise RoomError(f"{target.name} is still connected")
        target.autoplay = on
        self._say(f"The autopilot plays for {target.name}" if on else f"{target.name} plays again")
        self._emit({"kind": "presence"})

    # ------------------------------------------------------------------ game flow
    def start(self) -> None:
        if self.status == "playing":
            raise RoomError("A game is already running")
        n = len(self.seats)
        if n < MIN_SEATS:
            raise RoomError(f"Wizard needs {MIN_SEATS} to {MAX_SEATS} players: add bots to fill the table")
        if all(s.is_bot for s in self.seats):
            raise RoomError("At least one person has to play")
        for seat in self.seats:
            seat.agent = REGISTRY[seat.bot].make(self.rng.randrange(2**31)) if seat.bot else None
            seat.autoplay = False
        self.game = Game(n, self.rng.randrange(2**31), self.settings.options())
        self.game_no += 1
        self.status = "playing"
        self._timed_out = set()
        game = self.game
        deal = {
            "kind": "deal",
            "round": 1,
            "dealer": game.dealer,
            "card": game.trump_card,
            "trump": game.trump,
            "pick": game.phase == "trump",
        }
        log.info("table %s: game %d started: %s", self.id, self.game_no, self._lineup())
        self._say(f"🧙 Game {self.game_no}: {n} players, {game.rounds} rounds. {self._lineup()}")
        self._narrate(deal)
        self.busy_until = time.monotonic() + event_seconds([deal]) * self.delay_scale
        self._emit({"kind": "game_start", "events": [deal]})

    def _to_lobby(self) -> None:
        if self.status == "lobby":
            return
        self.status = "lobby"
        self.game = None
        for seat in self.seats:
            seat.agent = None
            seat.autoplay = False
        for member in self.members.values():
            if member.connections and self.seat_of(member.id) is None and len(self.seats) < MAX_SEATS:
                self.seats.append(Seat(name=member.name, member_id=member.id))
        self._say("Back to the lobby")
        self._emit({"kind": "lobby"})

    def _game(self) -> Game:
        if self.game is None or self.status not in ("playing", "game_over"):
            raise RoomError("No game in progress")
        return self.game

    def _clock(self, game: Game) -> int:
        """What the turn timer is keyed on: everybody bidding at once shares one clock."""
        return -1 - game.round if game.phase == "bid" and game.options.bid_mode == "hidden" else game.moves

    def _is_auto(self, seat: int) -> bool:
        game = self.game
        if game is None:
            return False
        s = self.seats[seat]
        return s.is_bot or s.autoplay or (self.game_no, self._clock(game), seat) in self._timed_out

    def _human_action(self, member: Member, data: object) -> None:
        seat = self.seat_of(member.id)
        if seat is None:
            raise RoomError("You are watching this game")
        game = self._game()
        if not isinstance(data, dict):
            raise RoomError("Not an action")
        if self.seats[seat].autoplay:
            self.seats[seat].autoplay = False
        if game.phase == "round_over":
            raise RoomError("The round is over: the next deal comes in a moment")
        self._apply(seat, data)

    def _apply(self, seat: int, action: Action) -> None:
        game = self._game()
        try:
            events = game.step(seat, action)
        except IllegalMove as e:
            raise RoomError(str(e)) from None
        self._finish(seat, events)

    def _finish(self, seat: int | None, events: list[Event]) -> None:
        game = self._game()
        for ev in events:
            self._narrate(ev)
        if game.phase == "over":
            self.status = "game_over"
            self._end_game()
        else:
            self.status = "playing"
        if game.phase == "round_over":
            self._round_due = max(self.busy_until, time.monotonic()) + event_seconds(events) * self.delay_scale
            self._round_due += ROUND_PAUSE * self.delay_scale
        self.busy_until = max(self.busy_until, time.monotonic()) + event_seconds(events) * self.delay_scale
        self._emit({"kind": "move", "seat": seat, "events": events})

    def _next_round(self) -> None:
        game = self._game()
        if game.phase != "round_over":
            raise RoomError("The round is not over yet")
        self._finish(None, game.next_round())

    # ------------------------------------------------------------------ narration
    def _name(self, seat: int | None) -> str:
        return self.seats[seat].name if seat is not None and 0 <= seat < len(self.seats) else "?"

    def _narrate(self, ev: Event) -> None:
        game = self.game
        assert game is not None
        match ev["kind"]:
            case "deal":
                r = ev["round"]
                cards = f"{r} card{'s' if r > 1 else ''}"
                head = f"Round {r} of {game.rounds}: {cards} each, {self._name(ev['dealer'])} deals."
                if ev["card"] is None:
                    tail = "All cards are dealt: no trump."
                elif ev["pick"]:
                    tail = f"A Wizard is turned up: {self._name(ev['dealer'])} names the trump."
                elif ev["trump"] < 0:
                    tail = "A Jester is turned down: no trump."
                else:
                    tail = f"Trump: {SUIT_LABEL[ev['trump']]} ({cd.name(ev['card'])} turned up)."
                self._say(f"{head} {tail}")
            case "trump":
                self._say(f"{self._name(ev['dealer'])} names {SUIT_LABEL[ev['suit']]} as trump", ev["dealer"])
            case "bid":
                if ev["bid"] is None:
                    self._say(f"{self._name(ev['seat'])} has bid", ev["seat"])
                else:
                    self._say(f"{self._name(ev['seat'])} bids {ev['bid']}", ev["seat"])
            case "reveal":
                self._say("Bids: " + ", ".join(f"{self._name(i)} {b}" for i, b in enumerate(ev["bids"])))
            case "trick":
                self._say(f"{self._name(ev['winner'])} takes trick {ev['no']}", ev["winner"])
            case "round_end":
                rows = ev["rows"]
                self._say(
                    f"Round {ev['round']} scored: "
                    + ", ".join(f"{self._name(r['seat'])} {r['points']:+d}" for r in rows)
                )

    def _end_game(self) -> None:
        game = self.game
        assert game is not None and game.result is not None
        res = game.result
        names = " and ".join(self._name(s) for s in res["winners"])
        verb = "win" if len(res["winners"]) > 1 else "wins"
        best = max(res["scores"])
        log.info("table %s: game %d over: %s", self.id, self.game_no, res["scores"])
        self._say(f"🏆 {names} {verb} with {best} points!")

    # ------------------------------------------------------------------ automation
    def _delay(self, base: float) -> float:
        return base * BOT_SPEEDS[self.settings.bot_speed]

    def _agent(self, seat: int) -> Archmage:
        s = self.seats[seat]
        return s.agent if s.is_bot and s.agent is not None else self._autopilot

    def _auto_step(self, seat: int) -> None:
        game = self._game()
        agent = self._agent(seat)
        view = game.view(seat)
        action = self.think((self.game_no, game.moves, seat), lambda: agent.choose(view))
        try:
            self._apply(seat, action)
        except RoomError:
            log.exception("table %s: the bot chose an illegal action %r", self.id, action)
            self._fallback(seat)

    def _fallback(self, seat: int) -> None:
        """Never get stuck on a bot's mistake: take the first legal action."""
        game = self._game()
        legal = game.legal_actions(seat)
        if legal:
            self._apply(seat, legal[0])

    def _thinking(self, game: Game) -> float:
        """How long a bot lingers before acting: a little for a bid, longer when it chooses a card."""
        return {"trump": 1.0, "bid": 1.1}.get(game.phase, 0.9 if game.moves % 7 else 1.3)

    def plan(self) -> Plan | None:
        game = self.game
        if self.status != "playing" or game is None:
            return None
        if game.phase == "round_over":
            return max(0.0, self._round_due - time.monotonic()), self._next_round
        auto = [s for s in game.actors() if self._is_auto(s)]
        if auto:
            seat = auto[0]
            wait = self._wait(("move", self.game_no, game.moves, seat), self._delay(self._thinking(game)))
            wait = max(wait, self.busy_until - time.monotonic())
            return wait, lambda s=seat: self._auto_step(s)
        if self._deadline is not None:
            return max(0.0, self._deadline[1] - time.monotonic()), self._timeout
        return None

    def step_bots(self, limit: int = 100_000) -> None:
        """Play all pending automatic steps right away (tests and scripted demos); a finished round is dealt again."""
        scale = self.delay_scale
        self.delay_scale = 0.0
        try:
            for _ in range(limit):
                game = self.game
                if self.status != "playing" or game is None:
                    return
                if game.phase == "round_over":
                    self._next_round()
                    continue
                auto = [s for s in game.actors() if self._is_auto(s)]
                if not auto:
                    return
                self._due = None
                self.busy_until = 0.0
                self._auto_step(auto[0])
        finally:
            self.delay_scale = scale

    def _refresh_deadline(self) -> None:
        timer = self.settings.turn_timer
        game = self.game
        if not timer or self.status != "playing" or game is None or game.phase in ("round_over", "over"):
            self._deadline = None
            return
        humans = [s for s in game.actors() if not self._is_auto(s)]
        if not humans:
            self._deadline = None
            return
        key = (self.game_no, self._clock(game))
        if self._deadline is None or self._deadline[0] != key:
            self._deadline = (key, max(self.busy_until, time.monotonic()) + timer)

    def _timeout(self) -> None:
        game = self._game()
        self._deadline = None
        names = []
        for seat in game.actors():
            if not self._is_auto(seat):
                self._timed_out.add((self.game_no, self._clock(game), seat))
                names.append(self._name(seat))
        self._say(f"⏱ {', '.join(names)} ran out of time; the autopilot steps in")
        self._emit({"kind": "presence"})

    # ------------------------------------------------------------------ output
    def state_for(self, member_id: str, event: dict[str, Any] | None = None) -> dict[str, Any]:
        you = self.seat_of(member_id)
        seats = []
        for i, s in enumerate(self.seats):
            member = self.members.get(s.member_id or "")
            seats.append(
                {
                    "seat": i,
                    "name": s.name,
                    "member": s.member_id,
                    "bot": s.bot,
                    "connected": True if member is None else member.connections > 0,
                    "autoplay": s.autoplay,
                }
            )
        seated = {s.member_id for s in self.seats}
        spectators = [
            {"member": m.id, "name": m.name, "connected": m.connections > 0}
            for m in self.members.values()
            if m.id not in seated
        ]
        return {
            "type": "state",
            "seq": self.seq,
            "event": event,
            "room": self.id,
            "status": self.status,
            "host": self.host_id,
            "you": {"member": member_id, "seat": you},
            "settings": dataclasses.asdict(self.settings),
            "seats": seats,
            "spectators": spectators,
            "game": self._game_state(you),
        }

    def _game_state(self, you: int | None) -> dict[str, Any] | None:
        game = self.game
        if game is None:
            return None
        state = game.snapshot(you)
        me = state.get("me")
        if me is not None:
            me["my_turn"] = me["my_turn"] and not self._is_auto(you)  # type: ignore[arg-type]
            bid = game.bids[you] if you is not None else None  # type: ignore[index]
            me["bid"] = bid
        if self._deadline is not None and game.phase in ("trump", "bid", "play"):
            state["time_left"] = round(max(0.0, self._deadline[1] - time.monotonic()), 2)
            state["time_total"] = self.settings.turn_timer
        if game.phase == "round_over":
            state["next_in"] = round(max(0.0, self._round_due - time.monotonic()), 2)
        return state


__all__ = ["MAX_SEATS", "Room", "RoomError", "bots_public", "catalogue"]
