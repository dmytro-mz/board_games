"""A multiplayer table: members, two seats (humans or bots), lobby settings and the game.

All mutations are synchronous and run on the event loop thread. Every change is pushed to each listener as a full
per-viewer snapshot (`Room.state_for`) tagged with the events that caused it, so clients can animate them. What stays
hidden at this table: the face-down cards of the layout and of the Ages still to come, the cards left in the box, and
the Progress tokens set aside (only a Great Library draw shows its three tokens, and only to the player who chooses).
The discard pile is open to both players, as in the rules.
"""

from __future__ import annotations

import dataclasses
import logging
import random
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from boardgames.table import MAX_NAME, Member, RoomError, Table, clean_text
from wondersduel.bots import REGISTRY, Bot, make_bot
from wondersduel.game.data import TOKENS
from wondersduel.game.engine import Event, Game, IllegalMove

log = logging.getLogger(__name__)

MAX_SEATS = 2
BOT_SPEEDS = {"slow": 1.8, "normal": 1.0, "fast": 0.4}
TURN_TIMERS = (0, 30, 60, 90, 180, 300)
FIRST_MODES = ("random", "fixed")

Plan = tuple[float, Callable[[], None]]


@dataclass
class Settings:
    turn_timer: int = 0  # seconds per human turn, 0 = off
    bot_speed: str = "normal"
    first: str = "random"  # who is the first player: drawn at the start, or as seated (first seat)

    def update(self, changes: dict[str, Any]) -> None:
        """All or nothing: an invalid entry leaves every setting unchanged."""
        trial = dataclasses.replace(self)
        trial._apply(changes)
        self.__dict__.update(trial.__dict__)

    def _apply(self, changes: dict[str, Any]) -> None:
        for key, value in changes.items():
            if key == "turn_timer" and value in TURN_TIMERS and not isinstance(value, bool):
                self.turn_timer = int(value)
            elif key == "bot_speed" and value in BOT_SPEEDS:
                self.bot_speed = str(value)
            elif key == "first" and value in FIRST_MODES:
                self.first = str(value)
            else:
                raise RoomError(f"invalid setting {key}={value!r}")


@dataclass
class Seat:
    name: str
    member_id: str | None = None  # None: a bot
    bot: str | None = None  # REGISTRY key
    agent: Bot | None = None
    autoplay: bool = False  # a human seat temporarily played by the autopilot

    @property
    def is_bot(self) -> bool:
        return self.member_id is None


def bots_public() -> list[dict[str, Any]]:
    return [{"key": b.key, "label": b.label, "stars": b.stars, "description": b.description} for b in REGISTRY.values()]


def chip(kind: str, ident: str) -> str:
    """Log markup the client renders as a small named chip."""
    return f"[[{kind}:{ident}]]"


def _coins(n: int) -> str:
    return f"{n} coin" + ("" if n == 1 else "s")


class Room(Table):
    MAX_SEATS = MAX_SEATS

    def __init__(self, room_id: str, delay_scale: float = 1.0, seed: int | None = None) -> None:
        super().__init__(room_id, delay_scale, seed)
        self.settings = Settings()
        self.game: Game | None = None
        self.game_no = 0
        self._autopilot = make_bot("autopilot", self.rng.randrange(2**31))
        self._step = 0  # counts game steps so bot delays restart after each one

    # ------------------------------------------------------------------ members
    def _new_seat(self, member: Member) -> Seat:
        return Seat(name=member.name, member_id=member.id)

    def _welcome_extra(self) -> dict[str, Any]:
        return {"bots": bots_public()}

    def _lineup(self) -> str:
        return " vs ".join(f"{s.name} (bot)" if s.is_bot else s.name for s in self.seats) or "nobody seated"

    def describe(self) -> str:
        """One line for the server console: who is at this table and what it's doing."""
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
        host_only = {"add_bot", "remove_seat", "settings", "start", "play_again", "to_lobby", "autoplay", "swap"}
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
            case "swap":
                self._require_lobby()
                self.seats.reverse()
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
            raise RoomError("Both seats are taken")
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
            raise RoomError("Both seats are taken")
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
        if self.status != "playing" or not isinstance(seat, int) or not 0 <= seat < len(self.seats):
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
        if len(self.seats) < MAX_SEATS:
            raise RoomError("Two players are needed: invite someone or add a bot")
        if self.settings.first == "random" and self.rng.random() < 0.5:
            self.seats.reverse()  # seat 0 is the first player
        for seat in self.seats:
            seat.agent = REGISTRY[seat.bot].make(self.rng.randrange(2**31)) if seat.bot else None
            seat.autoplay = False
        self.game = Game(seed=self.rng.randrange(2**63))
        self.game_no += 1
        self.status = "playing"
        self._step = 0
        log.info("table %s: game %d started: %s", self.id, self.game_no, self._lineup())
        self._say(f"🏛️ Game {self.game_no}: {self._lineup()}")
        self._say(f"{self.seats[0].name} is the first player and chooses a Wonder first.", 0)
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
        if self.game is None or self.status != "playing":
            raise RoomError("No game in progress")
        return self.game

    @staticmethod
    def _actor(game: Game) -> int:
        """Who must act now: the owner of the open prompt, else the player whose turn it is."""
        return game.pending["seat"] if game.pending else game.current

    def _is_auto(self, seat: int) -> bool:
        s = self.seats[seat]
        return s.is_bot or s.autoplay

    def _agent(self, seat: int) -> Bot:
        return self.seats[seat].agent or self._autopilot

    def _human_action(self, member: Member, data: object) -> None:
        seat = self.seat_of(member.id)
        if seat is None:
            raise RoomError("You are watching this game")
        game = self._game()
        if not isinstance(data, dict):
            raise RoomError("invalid action")
        action = {k: v for k, v in data.items() if isinstance(k, str)}
        if self.seats[seat].autoplay:
            self.seats[seat].autoplay = False
        if self._actor(game) != seat:
            raise RoomError("It's not your turn")
        self._apply(seat, action)

    def _auto_move(self, seat: int) -> None:
        game = self._game()
        agent = self._agent(seat)
        # the view's random fill-in comes from the position itself, so asking twice (see Table.think) gives the same
        view = game.view(seat, random.Random(f"{game.seed}/{game.turn}/{self._step}"))
        action = self.think(("move", self.game_no, self._step, seat), lambda: agent.act(view, seat))
        self._apply(seat, action)

    def _apply(self, seat: int, action: dict[str, Any]) -> None:
        game = self._game()
        try:
            events = game.step(seat, action)
        except (IllegalMove, KeyError, TypeError) as e:
            raise RoomError(str(e) if isinstance(e, IllegalMove) else "invalid action") from None
        self._step += 1
        self._narrate(events)
        if game.over:
            self.status = "game_over"
        self._emit({"kind": "move", "seat": seat, "events": events})

    def _name(self, seat: int | None) -> str:
        return self.seats[seat].name if seat is not None and 0 <= seat < len(self.seats) else ""

    def _narrate(self, events: list[Event]) -> None:
        for ev in events:
            seat = ev.get("seat")
            who = self._name(seat)
            match ev["kind"]:
                case "draft":
                    self._say(f"{who} takes {chip('wonder', ev['wonder'])}", seat)
                case "age":
                    self._say(f"📜 Age {ev['age']} begins")
                case "first":
                    self._say(f"{self._name(ev['first'])} opens the Age", ev["first"])
                case "build":
                    how = " for free by chaining" if ev["chain"] else f" for {_coins(ev['paid'])}" if ev["paid"] else ""
                    self._say(f"{who} builds {chip('card', ev['card'])}{how}", seat)
                case "discard":
                    self._say(f"{who} discards a card and takes {_coins(ev['gain'])}", seat)
                case "wonder":
                    paid = f" for {_coins(ev['paid'])}" if ev["paid"] else ""
                    self._say(f"{who} raises {chip('wonder', ev['wonder'])}{paid}", seat)
                case "coins" if ev.get("why") not in ("card", "wonder", "token", "guild", "urbanism"):
                    n = ev["n"]
                    self._say(f"{who} {'takes' if n > 0 else 'loses'} {_coins(abs(n))}", seat)
                case "loot":
                    self._say(f"🪙 Looting: {self._name(ev['victim'])} loses {_coins(ev['lost'])}", ev["victim"])
                case "pawn":
                    pass
                case "token":
                    how = "from the Great Library" if ev["source"] == "library" else "for a pair of symbols"
                    self._say(f"🔬 {who} takes the Progress token {chip('token', ev['token'])} {how}", seat)
                case "destroy":
                    self._say(f"{who} discards {chip('card', ev['card'])} from {self._name(ev['victim'])}'s city", seat)
                case "revive":
                    self._say(f"{who} brings {chip('card', ev['card'])} back from the discard pile", seat)
                case "again":
                    self._say(f"{who} plays again", seat)
                case "wonder_box":
                    self._say(f"Seven Wonders are built: {chip('wonder', ev['wonder'])} goes back to the box")
                case "win":
                    if ev["seat"] is None:
                        self._say(f"🤝 {ev['reason']}")
                    else:
                        log.info("table %s: game %d won by %s", self.id, self.game_no, who)
                        self._say(f"🏆 {who} wins: {ev['reason']}", ev["seat"])

    # ------------------------------------------------------------------ automation
    def _bot_delay(self, base: float) -> float:
        return base * BOT_SPEEDS[self.settings.bot_speed]

    def plan(self) -> Plan | None:
        """The next automatic step as (seconds to wait, action), or None to wait for a human."""
        if self.status != "playing" or self.game is None:
            return None
        game = self.game
        seat = self._actor(game)
        if self._is_auto(seat):
            delay = self._wait(
                ("move", self.game_no, self._step), self._bot_delay(1.2 if game.pending is None else 0.9)
            )
            return delay, lambda s=seat: self._auto_move(s)
        if self._deadline is not None:
            return max(0.0, self._deadline[1] - time.monotonic()), self._timeout
        return None

    def step_bots(self, limit: int = 100_000) -> None:
        """Play all pending automatic steps right away (tests and scripted demos)."""
        scale = self.delay_scale
        self.delay_scale = 0.0
        try:
            for _ in range(limit):
                game = self.game
                if self.status != "playing" or game is None or not self._is_auto(self._actor(game)):
                    return
                self._due = None
                self._auto_move(self._actor(game))
        finally:
            self.delay_scale = scale

    def _refresh_deadline(self) -> None:
        timer = self.settings.turn_timer
        key: tuple[Any, ...] | None = None
        game = self.game
        if timer and self.status == "playing" and game is not None and not self._is_auto(self._actor(game)):
            key = ("turn", self.game_no, game.turn, self._actor(game), bool(game.pending))
        if key is None:
            self._deadline = None
        elif self._deadline is None or self._deadline[0] != key:
            self._deadline = (key, time.monotonic() + timer)

    def _timeout(self) -> None:
        game = self._game()
        seat = self._actor(game)
        self._say(f"⏱ {self.seats[seat].name} ran out of time; the autopilot finishes the turn")
        turn = game.turn
        while self.status == "playing" and game.turn == turn and self._actor(game) == seat:
            self._auto_move(seat)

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
        game = self.game.snapshot(you) if self.game is not None else None
        if game is not None and self._deadline is not None:
            game["time_left"] = round(max(0.0, self._deadline[1] - time.monotonic()), 2)
            game["time_total"] = self.settings.turn_timer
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
            "game": game,
        }


__all__ = ["MAX_SEATS", "TOKENS", "Room", "RoomError", "bots_public"]
