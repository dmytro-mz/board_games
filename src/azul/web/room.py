"""An Azul table: members, two to four seats (people or bots), the lobby settings and the game.

Every change is pushed to each listener as a full snapshot (`state_for`) tagged with the events that caused it, so the
clients can animate them. Nothing in Azul is hidden except the order of the bag. What a player on turn additionally gets
(`me`) is where each pick may go, so the client can light the legal pattern lines without carrying a copy of the rules.

The game walks through its phases one `advance()` at a time (tiling, floors, refill, bonuses): each is a separate
snapshot the browsers animate in turn, planned by `plan()` and run by `Table.drive()` like the bots' picks.
"""

from __future__ import annotations

import dataclasses
import logging
import time
from dataclasses import dataclass
from typing import Any

from azul.bots import REGISTRY, Mosaicist, bots_public
from azul.game.engine import (
    COL_BONUS,
    COLOR_BONUS,
    COLORS,
    FACTORIES,
    FIRST,
    FLOOR,
    MAX_PLAYERS,
    MIN_PLAYERS,
    PER_FACTORY,
    ROW_BONUS,
    Action,
    Event,
    Game,
    IllegalMove,
    N,
    wall_color,
)
from boardgames.table import MAX_NAME, Member, Plan, RoomError, Table, clean_text

log = logging.getLogger(__name__)

MAX_SEATS = MAX_PLAYERS
MIN_SEATS = MIN_PLAYERS
BOT_SPEEDS = {"slow": 1.7, "normal": 1.0, "fast": 0.45}
TURN_TIMERS = (0, 30, 60, 120, 180, 300)
ADVANCE_DELAY = 0.55  # a pause between the automatic phases (after the last animation has landed)


def event_seconds(events: list[Event]) -> float:
    """How long the browsers animate these events. The same numbers as `eventMs` in state.js."""
    total = 0.0
    tiles = [e for e in events if e["kind"] == "tile"]
    if tiles or any(e["kind"] == "lost" for e in events):
        total += 0.55 + 0.42 * (max((e["row"] for e in events if e["kind"] in ("tile", "lost")), default=0) + 1)
    for e in events:
        match e["kind"]:
            case "take":
                total += 0.95
            case "floor":
                total += 0.9 if e["tiles"] else 0.0
            case "refill":
                total += 1.2
            case "bonus":
                total += 0.3 + 0.5 * (bool(e["rows"]) + bool(e["cols"]) + bool(e["colors"]))
            case "over":
                total += 0.8
    return total


@dataclass
class Settings:
    free_wall: bool = False  # the grey side of the boards: lay a finished line's tile on any space of its row
    turn_timer: int = 0  # seconds per human move, 0 = off
    bot_speed: str = "normal"

    def update(self, changes: dict[str, Any]) -> None:
        """All or nothing: an invalid entry leaves every setting unchanged."""
        trial = dataclasses.replace(self)
        for key, value in changes.items():
            if key == "free_wall" and isinstance(value, bool):
                trial.free_wall = value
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
        "colors": list(COLORS),
        "wall": [[wall_color(r, c) for c in range(N)] for r in range(N)],
        "floor": list(FLOOR),
        "factories": {str(k): v for k, v in FACTORIES.items()},
        "per_factory": PER_FACTORY,
        "first": FIRST,
        "scoring": {"row": ROW_BONUS, "col": COL_BONUS, "color": COLOR_BONUS},
        "max_seats": MAX_SEATS,
        "min_seats": MIN_SEATS,
        "turn_timers": list(TURN_TIMERS),
        "bot_speeds": list(BOT_SPEEDS),
        "reactions": list(Room.REACTIONS),
    }


class Room(Table):
    MAX_SEATS = MAX_SEATS
    REACTIONS = ("👍", "😂", "😱", "😡", "🎉", "🤔", "😭", "🔥", "👏", "🧱")

    def __init__(self, room_id: str, delay_scale: float = 1.0, seed: int | None = None) -> None:
        super().__init__(room_id, delay_scale, seed)
        self.settings = Settings()
        self.game: Game | None = None
        self.game_no = 0
        self.busy_until = 0.0  # browsers are animating until then
        self._autopilot = Mosaicist(self.rng.randrange(2**31))
        self._timed_out: set[tuple[int, int, int]] = set()  # (game_no, moves, seat): the autopilot plays this one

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
        parts.append(f"{online} online")
        return " · ".join(parts)

    # ------------------------------------------------------------------ requests
    def handle(self, member_id: str, msg: dict[str, Any]) -> dict[str, Any] | None:
        member = self.members[member_id]
        kind = msg.get("type")
        self.last_activity = time.monotonic()
        host_only = {"add_bot", "remove_seat", "settings", "start", "play_again", "to_lobby", "autoplay", "shuffle"}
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
            raise RoomError(f"Azul needs at least {MIN_SEATS} players")
        if all(s.is_bot for s in self.seats):
            raise RoomError("At least one person has to play")
        for seat in self.seats:
            seat.agent = REGISTRY[seat.bot].make(self.rng.randrange(2**31)) if seat.bot else None
            seat.autoplay = False
        self.game = Game(n, seed=self.rng.randrange(2**31), free_wall=self.settings.free_wall)
        self.game_no += 1
        self.status = "playing"
        self._timed_out = set()
        self.busy_until = time.monotonic() + 1.1 * self.delay_scale  # the browsers lay the table first
        log.info("table %s: game %d started: %s", self.id, self.game_no, self._lineup())
        side = "free wall (grey side)" if self.settings.free_wall else "coloured wall"
        self._say(f"🧱 Game {self.game_no}: Azul, {side}. {self._lineup()}")
        self._say(f"{self._name(0)} plays first.", 0)
        self._emit({"kind": "game_start"})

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
        if game.phase == "over":
            raise RoomError("The game is over")
        if not isinstance(data, dict):
            raise RoomError("Not an action")
        if self.seats[seat].autoplay:
            self.seats[seat].autoplay = False
        self._apply(seat, data)

    def _finish(self, events: list[Event], seat: int | None) -> None:
        game = self._game()
        for ev in events:
            self._narrate(ev)
        self._narrate_tiling(events)
        if game.phase == "over":
            self.status = "game_over"
            self._end_game()
        else:
            self.status = "playing"
        self.busy_until = max(self.busy_until, time.monotonic()) + event_seconds(events) * self.delay_scale
        self._emit({"kind": "move", "seat": seat, "events": events})

    def _apply(self, seat: int, action: Action) -> None:
        game = self._game()
        try:
            events = game.step(seat, action)
        except IllegalMove as e:
            raise RoomError(str(e)) from None
        self._finish(events, seat)

    def _advance(self) -> None:
        self._finish(self._game().advance(), None)

    # ------------------------------------------------------------------ narration
    def _name(self, seat: int | None) -> str:
        return self.seats[seat].name if seat is not None and 0 <= seat < len(self.seats) else "?"

    def _narrate(self, ev: Event) -> None:
        match ev["kind"]:
            case "take":
                src = "the centre" if ev["source"] == "center" else f"factory {ev['source'] + 1}"
                where = "the floor" if ev["line"] == "floor" else f"line {ev['line'] + 1}"
                extra = " and the first-player marker" if ev["marker"] else ""
                n = ev["count"]
                self._say(
                    f"{self._name(ev['seat'])} takes {n} {COLORS[ev['color']]} from {src}{extra} → {where}", ev["seat"]
                )
            case "floor":
                if ev["penalty"]:
                    self._say(f"{self._name(ev['seat'])} loses {-ev['penalty']} for the floor", ev["seat"])
            case "refill":
                self._say(
                    f"Round {self.game.round if self.game else '?'}: {self._name(ev['starter'])} starts", ev["starter"]
                )
            case "bonus":
                if ev["points"]:
                    bits = []
                    if ev["rows"]:
                        bits.append(f"{len(ev['rows'])} row{'s' * (len(ev['rows']) > 1)}")
                    if ev["cols"]:
                        bits.append(f"{len(ev['cols'])} column{'s' * (len(ev['cols']) > 1)}")
                    if ev["colors"]:
                        bits.append(f"{len(ev['colors'])} colour{'s' * (len(ev['colors']) > 1)}")
                    self._say(f"{self._name(ev['seat'])} gets +{ev['points']} for {', '.join(bits)}", ev["seat"])

    def _narrate_tiling(self, events: list[Event]) -> None:
        gains: dict[int, list[int]] = {}
        for ev in events:
            if ev["kind"] == "tile":
                gains.setdefault(ev["seat"], []).append(ev["points"])
        for seat, pts in gains.items():
            n = len(pts)
            self._say(f"{self._name(seat)} lays {n} tile{'s' * (n > 1)} on the wall: +{sum(pts)}", seat)

    def _end_game(self) -> None:
        game = self.game
        assert game is not None and game.result is not None
        res = game.result
        log.info("table %s: game %d over: %s", self.id, self.game_no, res["scores"])
        names = " and ".join(self._name(i) for i in res["winners"])
        best = res["scores"][res["winners"][0]]
        verb = "win" if len(res["winners"]) > 1 else "wins"
        self._say(f"🏆 {names} {verb} with {best} points!")

    # ------------------------------------------------------------------ automation
    def _delay(self, base: float) -> float:
        return base * BOT_SPEEDS[self.settings.bot_speed]

    def _agent(self, seat: int) -> Mosaicist:
        s = self.seats[seat]
        return s.agent if s.is_bot and s.agent is not None else self._autopilot

    def _auto_step(self, seat: int) -> None:
        game = self._game()
        agent = self._agent(seat)
        view = game.view(seat)
        action = self.think((self.game_no, game.moves, seat), lambda: agent.choose(view, seat))
        try:
            self._apply(seat, action)
        except RoomError:
            log.exception("table %s: the bot chose an illegal action %r", self.id, action)
            self._fallback(seat)

    def _fallback(self, seat: int) -> None:
        """Never get stuck on a bot's mistake: play the first legal action."""
        game = self._game()
        acts = game.legal_actions(seat)
        if acts:
            self._apply(seat, acts[0])

    def _waiting(self, game: Game) -> list[int]:
        """The seats the game waits for: the one on turn, or those with a tile that needs a wall space."""
        if game.phase == "offer" and game.current is not None:
            return [game.current]
        if game.phase == "tiling":
            return sorted(game.pending)
        return []

    def plan(self) -> Plan | None:
        game = self.game
        if self.status != "playing" or game is None or game.phase == "over":
            return None
        if game.needs_advance():
            wait = self._wait(("advance", self.game_no, game.round, game.phase), ADVANCE_DELAY)
            return max(wait, self.busy_until - time.monotonic()), self._advance
        waiting = self._waiting(game)
        for seat in waiting:
            if self._is_auto(seat):
                wait = self._wait(("move", self.game_no, game.moves, seat), self._delay(self._thinking(game)))
                wait = max(wait, self.busy_until - time.monotonic())
                return wait, lambda s=seat: self._auto_step(s)
        if self._deadline is not None:
            return max(0.0, self._deadline[1] - time.monotonic()), self._timeout
        return None

    @staticmethod
    def _thinking(game: Game) -> float:
        """How long a bot lingers before a pick: a little longer for the first ones, when there is much to weigh."""
        return 1.2 if game.round <= 1 and game.phase == "offer" else 0.9

    def step_bots(self, limit: int = 100_000) -> None:
        """Play all pending automatic steps right away (tests and scripted demos)."""
        scale = self.delay_scale
        self.delay_scale = 0.0
        try:
            for _ in range(limit):
                game = self.game
                if self.status != "playing" or game is None or game.phase == "over":
                    return
                if game.needs_advance():
                    self._due = None
                    self.busy_until = 0.0
                    self._advance()
                    continue
                auto = [s for s in self._waiting(game) if self._is_auto(s)]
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
        if not timer or self.status != "playing" or game is None or game.phase == "over":
            self._deadline = None
            return
        humans = tuple(s for s in self._waiting(game) if not self._is_auto(s))
        if not humans:
            self._deadline = None
            return
        key = (self.game_no, game.moves, game.round, game.phase)
        if self._deadline is None or self._deadline[0] != key:
            self._deadline = (key, max(self.busy_until, time.monotonic()) + timer)

    def _timeout(self) -> None:
        game = self._game()
        self._deadline = None
        for seat in self._waiting(game):
            if not self._is_auto(seat):
                self._timed_out.add((self.game_no, game.moves, seat))
                self._say(f"⏱ {self._name(seat)} ran out of time; the autopilot steps in", seat)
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
        state = game.snapshot()
        state["me"] = self._me(game, you)
        if self._deadline is not None and game.phase in ("offer", "tiling"):
            state["time_left"] = round(max(0.0, self._deadline[1] - time.monotonic()), 2)
            state["time_total"] = self.settings.turn_timer
        return state

    def _me(self, game: Game, you: int | None) -> dict[str, Any] | None:
        if you is None:
            return None
        me: dict[str, Any] = {"my_turn": False}
        if self._is_auto(you):
            return me
        if game.phase == "offer" and game.current == you:
            legal: dict[str, dict[str, list[int]]] = {}
            for src, colors in game.sources():
                legal[str(src)] = {str(c): game.lines_for(you, c) for c in colors}
            me.update(my_turn=True, legal=legal)
        elif game.phase == "tiling" and you in game.pending:
            row = game.pending[you]
            color = game.players[you].lines[row][0]
            me.update(my_turn=True, choice={"row": row, "color": color, "cols": game.space_for(you, row, color)})
        return me


__all__ = ["MAX_SEATS", "MIN_SEATS", "Room", "RoomError", "bots_public", "catalogue"]
