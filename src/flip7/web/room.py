"""A Flip 7 table: members, three to eighteen seats (people or bots), the lobby settings and the game.

Every change is pushed to each listener as a full snapshot (`state_for`) tagged with the events that caused it, so the
clients can animate them. Nothing in Flip 7 is hidden but the order of the draw pile, which never leaves the server.
Bots, timeouts, the autopilot and the pause between rounds run from `plan()`, driven by `Table.drive()`.
"""

from __future__ import annotations

import dataclasses
import logging
import time
from dataclasses import dataclass
from typing import Any

from boardgames.table import MAX_NAME, Member, Plan, RoomError, Table, clean_text
from flip7.bots import REGISTRY, Counter, bots_public
from flip7.game import cards as cd
from flip7.game.engine import MAX_PLAYERS, MIN_PLAYERS, Action, Event, Game, IllegalMove

log = logging.getLogger(__name__)

MAX_SEATS = MAX_PLAYERS
MIN_SEATS = MIN_PLAYERS
BOT_SPEEDS = {"slow": 1.7, "normal": 1.0, "fast": 0.45}
TURN_TIMERS = (0, 10, 20, 30, 60, 120)
ROUND_PAUSE = 8.0  # seconds the scores of a round stay up before the next deal

# How long the browsers take to animate each event (bots wait for it before their next move). The same numbers as
# `MS` in state.js.
EVENT_SECONDS = {
    "deal": 0.9,
    "draw": 0.55,
    "place": 0.0,
    "assign": 0.6,
    "saved": 0.9,
    "bust": 1.0,
    "stay": 0.6,
    "freeze": 0.9,
    "flip3": 0.8,
    "aside": 0.4,
    "fizzle": 0.5,
    "flip7": 1.3,
    "reshuffle": 0.9,
    "round_end": 0.5,
    "over": 0.9,
}


def event_seconds(events: list[Event]) -> float:
    return sum(EVENT_SECONDS.get(ev["kind"], 0.0) for ev in events)


@dataclass
class Settings:
    tracker: bool = False  # a helper for everybody: the cards left in the pile and the chance of a bust
    turn_timer: int = 0  # seconds per human decision, 0 = off
    bot_speed: str = "normal"

    def update(self, changes: dict[str, Any]) -> None:
        """All or nothing: an invalid entry leaves every setting unchanged."""
        trial = dataclasses.replace(self)
        for key, value in changes.items():
            if key == "tracker" and isinstance(value, bool):
                trial.tracker = value
            elif key == "turn_timer" and value in TURN_TIMERS and not isinstance(value, bool):
                trial.turn_timer = int(value)
            elif key == "bot_speed" and value in BOT_SPEEDS:
                trial.bot_speed = str(value)
            else:
                raise RoomError(f"invalid setting {key}={value!r}")
        self.__dict__.update(trial.__dict__)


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
        "labels": cd.LABELS,
        "counts": cd.COUNT_OF_TYPE,
        "max_seats": MAX_SEATS,
        "min_seats": MIN_SEATS,
        "win_score": cd.WIN_SCORE,
        "turn_timers": list(TURN_TIMERS),
        "bot_speeds": list(BOT_SPEEDS),
        "reactions": list(Room.REACTIONS),
        "round_pause": ROUND_PAUSE,
    }


class Room(Table):
    MAX_SEATS = MAX_SEATS
    REACTIONS = ("👍", "😂", "😱", "😡", "🎉", "🤔", "😭", "🔥", "👏", "🥶")

    def __init__(self, room_id: str, delay_scale: float = 1.0, seed: int | None = None) -> None:
        super().__init__(room_id, delay_scale, seed)
        self.settings = Settings()
        self.game: Game | None = None
        self.game_no = 0
        self.busy_until = 0.0  # browsers are animating until then
        self._autopilot = Counter(self.rng.randrange(2**31))
        self._timed_out: set[tuple[int, int, int]] = set()  # (game_no, moves, seat): the autopilot plays this one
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
            parts.append(f"round {self.game.round}")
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
            raise RoomError(f"Flip 7 needs {MIN_SEATS} to {MAX_SEATS} players: add bots to fill the table")
        if all(s.is_bot for s in self.seats):
            raise RoomError("At least one person has to play")
        for seat in self.seats:
            seat.agent = REGISTRY[seat.bot].make(self.rng.randrange(2**31)) if seat.bot else None
            seat.autoplay = False
        self.game = Game(n, self.rng.randrange(2**31))
        self.game_no += 1
        self.status = "playing"
        self._timed_out = set()
        log.info("table %s: game %d started: %s", self.id, self.game_no, self._lineup())
        self._say(f"🃏 Game {self.game_no}: {n} players, first to {cd.WIN_SCORE}. {self._lineup()}")
        events = self.game.start_events
        self._narrate_all(events)
        self.busy_until = time.monotonic() + event_seconds(events) * self.delay_scale
        self._emit({"kind": "game_start", "events": events})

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

    def _is_auto(self, seat: int) -> bool:
        game = self.game
        if game is None:
            return False
        s = self.seats[seat]
        return s.is_bot or s.autoplay or (self.game_no, game.moves, seat) in self._timed_out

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
        self._narrate_all(events)
        if game.phase == "over":
            self.status = "game_over"
            self._end_game()
        else:
            self.status = "playing"
        now = max(self.busy_until, time.monotonic())
        self.busy_until = now + event_seconds(events) * self.delay_scale
        if game.phase == "round_over":
            self._round_due = self.busy_until + ROUND_PAUSE * self.delay_scale
        self._emit({"kind": "move", "seat": seat, "events": events})

    def _next_round(self) -> None:
        game = self._game()
        if game.phase != "round_over":
            raise RoomError("The round is not over yet")
        self._finish(None, game.next_round())

    # ------------------------------------------------------------------ narration
    def _name(self, seat: int | None) -> str:
        return self.seats[seat].name if seat is not None and 0 <= seat < len(self.seats) else "?"

    def _narrate_all(self, events: list[Event]) -> None:
        for ev in events:
            self._narrate(ev)

    def _narrate(self, ev: Event) -> None:
        match ev["kind"]:
            case "deal":
                self._say(f"Round {ev['round']}: {self._name(ev['dealer'])} deals.")
            case "stay":
                self._say(f"{self._name(ev['seat'])} stays with {ev['points']}", ev["seat"])
            case "bust":
                self._say(f"💥 {self._name(ev['seat'])} busts on a second {cd.name(ev['card'])}", ev["seat"])
            case "saved":
                self._say(
                    f"💛 {self._name(ev['seat'])}'s Second Chance cancels a second {cd.name(ev['card'])}", ev["seat"]
                )
            case "assign":
                card = cd.name(ev["card"])
                if ev["seat"] == ev["target"]:
                    self._say(f"{self._name(ev['seat'])} plays {card} on themself", ev["seat"])
                else:
                    self._say(f"{self._name(ev['seat'])} gives {card} to {self._name(ev['target'])}", ev["seat"])
            case "freeze":
                self._say(f"🥶 {self._name(ev['seat'])} is frozen and banks {ev['points']}", ev["seat"])
            case "flip3":
                self._say(f"🃏 {self._name(ev['seat'])} flips three cards", ev["seat"])
            case "flip7":
                self._say(f"🎉 {self._name(ev['seat'])} flips 7!", ev["seat"])
            case "reshuffle":
                self._say("The discard pile is shuffled into a new draw pile")
            case "round_end":
                rows = ev["rows"]
                self._say(
                    f"Round {ev['round']} scored: "
                    + ", ".join(f"{self._name(r['seat'])} {r['points']:+d}" for r in rows)
                    + f" · totals {', '.join(str(t) for t in ev['totals'])}"
                )

    def _end_game(self) -> None:
        game = self.game
        assert game is not None and game.result is not None
        res = game.result
        names = " and ".join(self._name(s) for s in res["winners"])
        log.info("table %s: game %d over: %s", self.id, self.game_no, res["scores"])
        self._say(f"🏆 {names} wins with {max(res['scores'])} points!")

    # ------------------------------------------------------------------ automation
    def _delay(self, base: float) -> float:
        return base * BOT_SPEEDS[self.settings.bot_speed]

    def _agent(self, seat: int) -> Counter:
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

    def plan(self) -> Plan | None:
        game = self.game
        if self.status != "playing" or game is None:
            return None
        if game.phase == "round_over":
            return max(0.0, self._round_due - time.monotonic()), self._next_round
        auto = [s for s in game.actors() if self._is_auto(s)]
        if auto:
            seat = auto[0]
            wait = self._wait(
                ("move", self.game_no, game.moves, seat), self._delay(1.0 if game.phase == "turn" else 0.8)
            )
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
        if not timer or self.status != "playing" or game is None or game.phase not in ("turn", "assign"):
            self._deadline = None
            return
        humans = [s for s in game.actors() if not self._is_auto(s)]
        if not humans:
            self._deadline = None
            return
        key = (self.game_no, game.moves)
        if self._deadline is None or self._deadline[0] != key:
            self._deadline = (key, max(self.busy_until, time.monotonic()) + timer)

    def _timeout(self) -> None:
        game = self._game()
        self._deadline = None
        names = []
        for seat in game.actors():
            if not self._is_auto(seat):
                self._timed_out.add((self.game_no, game.moves, seat))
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
        if self._deadline is not None and game.phase in ("turn", "assign"):
            state["time_left"] = round(max(0.0, self._deadline[1] - time.monotonic()), 2)
            state["time_total"] = self.settings.turn_timer
        if game.phase == "round_over":
            state["next_in"] = round(max(0.0, self._round_due - time.monotonic()), 2)
        return state


__all__ = ["MAX_SEATS", "Room", "RoomError", "bots_public", "catalogue"]
