"""A multiplayer table: members, two seats (humans or bots), lobby settings and the game.

All mutations are synchronous and run on the event loop thread. Every change is pushed to each listener as a full
per-viewer snapshot (`Room.state_for`) tagged with the events that caused it, so clients can animate them. Nothing is
hidden at this table except the face-down cards (counts only) and the discard pile: the engine's snapshot never carries
them, and a prompt that shows the discard (Barad-Dûr, the Wizards) goes only to the player who must answer it.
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
from lotrduel.bots import REGISTRY, Bot
from lotrduel.game.data import REGION_NAMES, SIDE_SHORT
from lotrduel.game.engine import Event, Game, IllegalMove

log = logging.getLogger(__name__)

MAX_SEATS = 2
BOT_SPEEDS = {"slow": 1.8, "normal": 1.0, "fast": 0.4}
TURN_TIMERS = (0, 30, 60, 90, 180, 300)
SIDE_MODES = ("random", "fixed")
HINT_BOT = "strider"

Plan = tuple[float, Callable[[], None]]


@dataclass
class Settings:
    turn_timer: int = 0  # seconds per human turn, 0 = off
    bot_speed: str = "normal"
    sides: str = "random"  # who plays the Fellowship: drawn at the start, or as seated (first seat)
    hints: bool = False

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
            elif key == "sides" and value in SIDE_MODES:
                self.sides = str(value)
            elif key == "hints" and isinstance(value, bool):
                self.hints = value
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


def _units(n: int) -> str:
    return f"{n} Unit" + ("" if n == 1 else "s")


def _coins(n: int) -> str:
    return f"{n} coin" + ("" if n == 1 else "s")


class Room(Table):
    MAX_SEATS = MAX_SEATS

    def __init__(self, room_id: str, delay_scale: float = 1.0, seed: int | None = None) -> None:
        super().__init__(room_id, delay_scale, seed)
        self.settings = Settings()
        self.game: Game | None = None
        self.game_no = 0
        self._autopilot = REGISTRY["ranger"].make(self.rng.randrange(2**31))
        self._step = 0  # counts game steps so bot delays restart after each one
        self._busy_until = 0.0  # when the clients' animation of the last step is over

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
            case "hint":
                return self._hint(member)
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
        if self.settings.sides == "random" and self.rng.random() < 0.5:
            self.seats.reverse()  # seat 0 plays the Fellowship, seat 1 Sauron
        for seat in self.seats:
            seat.agent = REGISTRY[seat.bot].make(self.rng.randrange(2**31)) if seat.bot else None
            seat.autoplay = False
        self.game = Game(seed=self.rng.randrange(2**63))
        self.game_no += 1
        self.status = "playing"
        self._step = 0
        log.info("table %s: game %d started: %s", self.id, self.game_no, self._lineup())
        self._say(f"🗺️ Game {self.game_no}: {self._lineup()}")
        for i, s in enumerate(self.seats):
            self._say(f"{s.name} leads the {SIDE_SHORT[i] if i else 'Fellowship of the Ring'}", i)
        self._say(f"{self.seats[self.game.current].name} (Sauron) begins.", self.game.current)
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
        if game.current != seat:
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
        except IllegalMove as e:
            raise RoomError(str(e)) from None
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
                case "chapter":
                    self._say(f"📜 Chapter {ev['chapter']} begins")
                case "take":
                    how = (
                        " from the discard, for free"
                        if ev.get("from_discard")
                        else (
                            " for free by chaining"
                            if ev["chain"]
                            else f" for {_coins(ev['paid'])}"
                            if ev["paid"]
                            else ""
                        )
                    )
                    self._say(f"{who} plays {chip('card', ev['card'])}{how}", seat)
                case "discard":
                    self._say(f"{who} discards {chip('card', ev['card'])} and takes {_coins(ev['gain'])}", seat)
                case "tile":
                    paid = f" for {_coins(ev['paid'])}" if ev["paid"] else ""
                    self._say(f"{who} takes the landmark {chip('tile', ev['tile'])}{paid}", seat)
                case "fortress":
                    self._say(f"{who} raises a Fortress in {REGION_NAMES[ev['region']]}", seat)
                case "units":
                    self._say(
                        f"{who} places {ev['n']} Unit{'s' if ev['n'] > 1 else ''} in {REGION_NAMES[ev['region']]}", seat
                    )
                case "conflict":
                    self._say(f"⚔️ Conflict in {REGION_NAMES[ev['region']]}: {_units(ev['n'])} lost on each side")
                case "move":
                    self._say(f"{who} moves a Unit from {REGION_NAMES[ev['src']]} to {REGION_NAMES[ev['dst']]}", seat)
                case "remove_unit":
                    self._say(f"{who} removes an enemy Unit in {REGION_NAMES[ev['region']]}", seat)
                case "remove_fortress":
                    self._say(f"{who} removes an enemy Fortress in {REGION_NAMES[ev['region']]}", seat)
                case "discard_grey":
                    self._say(f"{who} discards {chip('card', ev['card'])} from the opponent's play area", seat)
                case "coins" if not ev.get("quiet"):
                    n = ev["n"]
                    if n > 0:
                        self._say(f"{who} takes {_coins(n)}", seat)
                    elif n < 0:
                        self._say(f"{who} loses {_coins(-n)}", seat)
                case "quest":
                    if ev["n"]:
                        what = "Frodo and Sam advance" if ev["who"] == "frodo" else "The Nazgûl advance"
                        self._say(f"{who}: {what} {ev['n']} space{'s' if ev['n'] > 1 else ''}", seat)
                case "bonus":
                    names = {
                        "coin": "a Coin",
                        "unit": "a Unit",
                        "turn": "another turn",
                        "fortress": "an enemy Fortress removed",
                    }
                    self._say(f"✨ Bonus space: {names[ev['bonus']]}", seat)
                case "extra_turn":
                    self._say(f"{who} will take another turn", seat)
                case "reveal_tokens":
                    names = " and ".join(chip("token", t) for t in ev["tokens"])
                    self._say(f"{who} reveals the Alliance tokens {names}", seat)
                case "token":
                    self._say(f"🤝 {who} forms an alliance: {chip('token', ev['token'])}", seat)
                case "win":
                    if ev["seat"] is None:
                        self._say(f"🤝 {ev['reason']}")
                    else:
                        log.info("table %s: game %d won by %s", self.id, self.game_no, who)
                        self._say(f"🏆 {who} wins: {ev['reason']}", ev["seat"])

    # ------------------------------------------------------------------ hints
    def _hint(self, member: Member) -> dict[str, Any]:
        if not self.settings.hints:
            raise RoomError("Hints are turned off at this table")
        seat = self.seat_of(member.id)
        if seat is None:
            raise RoomError("You are watching this game")
        game = self._game()
        if game.current != seat:
            raise RoomError("It's not your turn")
        bot = REGISTRY[HINT_BOT].make(self.rng.randrange(2**31))
        view = game.view(seat, random.Random(f"hint/{game.seed}/{game.turn}/{self._step}"))
        return {"type": "hint", "action": bot.act(view, seat)}

    # ------------------------------------------------------------------ automation
    def _bot_delay(self, base: float) -> float:
        return base * BOT_SPEEDS[self.settings.bot_speed]

    def plan(self) -> Plan | None:
        """The next automatic step as (seconds to wait, action), or None to wait for a human."""
        if self.status != "playing" or self.game is None:
            return None
        game = self.game
        if self._is_auto(game.current):
            base = 1.2 if game.pending is None else 0.9
            delay = self._wait(("move", self.game_no, self._step), self._bot_delay(base))
            return delay, lambda s=game.current: self._auto_move(s)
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
                if self.status != "playing" or game is None or not self._is_auto(game.current):
                    return
                self._due = None
                self._auto_move(game.current)
        finally:
            self.delay_scale = scale

    def _refresh_deadline(self) -> None:
        timer = self.settings.turn_timer
        key: tuple[Any, ...] | None = None
        game = self.game
        if timer and self.status == "playing" and game is not None and not self._is_auto(game.current):
            key = ("turn", self.game_no, game.turn, game.current)
        if key is None:
            self._deadline = None
        elif self._deadline is None or self._deadline[0] != key:
            self._deadline = (key, time.monotonic() + timer)

    def _timeout(self) -> None:
        game = self._game()
        seat = game.current
        self._say(f"⏱ {self.seats[seat].name} ran out of time; the autopilot finishes the turn")
        turn = game.turn
        while self.status == "playing" and game.turn == turn and game.current == seat:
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
                    "side": i,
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


__all__ = ["MAX_SEATS", "Room", "RoomError", "bots_public"]
