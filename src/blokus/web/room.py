"""A Blokus table: members, one to four seats (people or bots), the lobby settings and the game.

Every change is pushed to each listener as a full snapshot (`state_for`) tagged with the events that caused it, so the
clients can animate them. Nothing in Blokus is hidden. What a player on turn additionally gets (`me`) is where the
colour on turn may and may not put squares, so the client can show a legal ghost without carrying a copy of the rules.
Bots, timeouts and the autopilot run from `plan()`, driven by `Table.drive()`.
"""

from __future__ import annotations

import dataclasses
import logging
import time
from dataclasses import dataclass
from typing import Any

from blokus.bots import REGISTRY, Tactician, bots_public
from blokus.game.engine import COLORS, PUZZLES, VARIANTS, Action, Event, Game, IllegalMove, Variant, variant_for
from blokus.game.pieces import PIECES, SIZES
from boardgames.table import MAX_NAME, Member, Plan, RoomError, Table, clean_text

log = logging.getLogger(__name__)

MAX_SEATS = 4
MIN_SEATS = 1
BOT_SPEEDS = {"slow": 1.7, "normal": 1.0, "fast": 0.45}
TURN_TIMERS = (0, 30, 60, 120, 180, 300)
COLOR_LABEL = {"blue": "Blue", "yellow": "Yellow", "red": "Red", "green": "Green"}

# How long the browsers take to animate each event (bots wait for it before their next move). The same numbers as
# `MS` in state.js.
EVENT_SECONDS = {"place": 0.7, "pass": 1.0, "undo": 0.4, "over": 0.9}


def event_seconds(events: list[Event]) -> float:
    return sum(EVENT_SECONDS.get(ev["kind"], 0.0) for ev in events)


@dataclass
class Settings:
    teams: bool = False  # four players: two teams of two
    puzzle: str = "all84"  # one player: which brainteaser
    assist: bool = False  # helpers for everybody: dots where the next piece may start, pieces that fit nowhere dimmed
    turn_timer: int = 0  # seconds per human move, 0 = off
    bot_speed: str = "normal"

    def update(self, changes: dict[str, Any]) -> None:
        """All or nothing: an invalid entry leaves every setting unchanged."""
        trial = dataclasses.replace(self)
        for key, value in changes.items():
            if key == "teams" and isinstance(value, bool):
                trial.teams = value
            elif key == "assist" and isinstance(value, bool):
                trial.assist = value
            elif key == "puzzle" and value in PUZZLES:
                trial.puzzle = str(value)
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


def variant_public(v: Variant) -> dict[str, Any]:
    return {
        "key": v.key,
        "title": v.title,
        "blurb": v.blurb,
        "seats": v.seats,
        "w": v.w,
        "h": v.h,
        "pieces": list(v.pieces),
        "seat_colors": [list(c) for c in v.seat_colors],
        "groups": [list(g) for g in v.groups],
        "shared": v.shared,
        "puzzle": v.puzzle,
        "first_corner": v.first_corner,
        "need_touch": v.need_touch,
        "apart": v.apart,
        "descending": v.descending,
    }


def catalogue() -> dict[str, Any]:
    """Static game data the client needs to draw and explain things (served once)."""
    return {
        "bots": bots_public(),
        "colors": list(COLORS),
        "pieces": [{"id": p.id, "name": p.name, "size": p.size, "cells": [list(c) for c in p.cells]} for p in PIECES],
        "variants": {k: variant_public(v) for k, v in VARIANTS.items()},
        "puzzles": list(PUZZLES),
        "max_seats": MAX_SEATS,
        "min_seats": MIN_SEATS,
        "turn_timers": list(TURN_TIMERS),
        "bot_speeds": list(BOT_SPEEDS),
        "reactions": list(Room.REACTIONS),
        "scoring": {"complete": 15, "monomino_last": 5},
    }


def _bitstring(mask: int, game: Game) -> str:
    g = game.g
    return "".join("1" if mask >> (y * g.S + x) & 1 else "0" for y in range(g.h) for x in range(g.w))


class Room(Table):
    MAX_SEATS = MAX_SEATS
    REACTIONS = ("👍", "😂", "😱", "😡", "🎉", "🤔", "😭", "🔥", "👏", "🧩")

    def __init__(self, room_id: str, delay_scale: float = 1.0, seed: int | None = None) -> None:
        super().__init__(room_id, delay_scale, seed)
        self.settings = Settings()
        self.game: Game | None = None
        self.game_no = 0
        self.busy_until = 0.0  # browsers are animating until then
        self._autopilot = Tactician(self.rng.randrange(2**31))
        self._timed_out: set[tuple[int, int]] = set()  # (game_no, moves): the autopilot plays this move
        self._aim: dict[str, Any] | None = None  # the piece held over the board by the player on turn (cosmetic)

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

    def variant(self) -> Variant:
        """The way the table would play with the seats it has now."""
        n = max(1, len(self.seats))
        return variant_for(n, self.settings.teams, self.settings.puzzle)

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
            case "aim":
                self._set_aim(member, msg)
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
        if self.game is not None and self.game.puzzle:
            raise RoomError("The autopilot cannot solve a brainteaser")
        member = self.members[target.member_id or ""]
        if on and member.connections:
            raise RoomError(f"{target.name} is still connected")
        target.autoplay = on
        self._say(f"The autopilot plays for {target.name}" if on else f"{target.name} plays again")
        self._emit({"kind": "presence"})

    # ------------------------------------------------------------------ the piece in hand
    def _set_aim(self, member: Member, msg: dict[str, Any]) -> None:
        """The player on turn is holding a piece over the board: show it to everybody else, as a friend across a real
        table would see it. Purely cosmetic and never an error: a late or malformed message is dropped silently
        (a move may have landed while it was on its way). It never reaches the game."""
        game = self.game
        seat = self.seat_of(member.id)
        if seat is None or game is None or self.status != "playing" or game.phase != "playing":
            return
        if game.controller() != seat or self._is_auto(seat):
            return
        if "cells" not in msg:
            return
        raw = msg["cells"]
        color = msg.get("color")
        if raw is None:
            cells = None
        else:
            cells = self._clean_cells(game, raw)
            if cells is None:
                return
        if game.puzzle:
            if not isinstance(color, int) or isinstance(color, bool) or not 0 <= color < 4 or not game.remaining[color]:
                return
        else:
            color = game.current
        self._aim = (
            None
            if cells is None
            else {"game_no": self.game_no, "moves": game.moves, "seat": seat, "color": color, "cells": cells}
        )
        out = {"type": "aim", "seat": seat, "color": color, "moves": game.moves, "cells": cells}
        for listener in list(self.listeners):
            if listener.member_id != member.id:
                listener.send(out)

    @staticmethod
    def _clean_cells(game: Game, raw: object) -> list[list[int]] | None:
        """Up to five [x, y] squares, near the board (a held piece may hang over its edge)."""
        if not isinstance(raw, list) or not 1 <= len(raw) <= max(SIZES):
            return None
        out = []
        for c in raw:
            if not isinstance(c, list | tuple) or len(c) != 2:
                return None
            x, y = c
            if any(not isinstance(n, int) or isinstance(n, bool) for n in (x, y)):
                return None
            if not -6 <= x < game.v.w + 6 or not -6 <= y < game.v.h + 6:
                return None
            out.append([x, y])
        return out

    def _current_aim(self, you: int | None) -> dict[str, Any] | None:
        """The piece held now, for a late arrival or a reconnect; never the viewer's own."""
        aim, game = self._aim, self.game
        if aim is None or game is None or game.phase != "playing" or aim["seat"] == you:
            return None
        if (aim["game_no"], aim["moves"]) != (self.game_no, game.moves) or self._is_auto(aim["seat"]):
            return None
        return {"color": aim["color"], "cells": aim["cells"]}

    # ------------------------------------------------------------------ game flow
    def start(self) -> None:
        if self.status == "playing":
            raise RoomError("A game is already running")
        n = len(self.seats)
        if n < MIN_SEATS:
            raise RoomError("Sit down first: you need at least one seat")
        if all(s.is_bot for s in self.seats):
            raise RoomError("At least one person has to play")
        variant = self.variant()
        if variant.puzzle and self.seats[0].is_bot:
            raise RoomError("A brainteaser is played by a person, not a bot")
        for seat in self.seats:
            seat.agent = REGISTRY[seat.bot].make(self.rng.randrange(2**31)) if seat.bot else None
            seat.autoplay = False
        self.game = Game(variant)
        self.game_no += 1
        self.status = "playing"
        self._timed_out = set()
        self._aim = None
        self.busy_until = time.monotonic() + 0.9 * self.delay_scale  # the browsers lay the board first
        log.info("table %s: game %d started (%s): %s", self.id, self.game_no, variant.key, self._lineup())
        self._say(f"🧩 Game {self.game_no}: {variant.title}. {self._lineup()}")
        if not variant.puzzle:
            self._say(f"{self._who(0)} plays first (blue).", 0)
        self._emit({"kind": "game_start"})

    def _to_lobby(self) -> None:
        if self.status == "lobby":
            return
        self.status = "lobby"
        self.game = None
        self._aim = None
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
        if game is None or game.puzzle:
            return False
        s = self.seats[seat]
        return s.is_bot or s.autoplay or (self.game_no, game.moves) in self._timed_out

    def _human_action(self, member: Member, data: object) -> None:
        seat = self.seat_of(member.id)
        if seat is None:
            raise RoomError("You are watching this game")
        game = self._game()
        if game.phase != "playing" and not (game.puzzle and isinstance(data, dict) and data.get("type") == "undo"):
            raise RoomError("The game is over")
        if self.seats[seat].autoplay:
            self.seats[seat].autoplay = False
        if not isinstance(data, dict):
            raise RoomError("Not an action")
        self._apply(seat, data)

    def _apply(self, seat: int, action: Action) -> None:
        game = self._game()
        try:
            events = game.step(seat, action)
        except IllegalMove as e:
            raise RoomError(str(e)) from None
        self._aim = None
        for ev in events:
            self._narrate(ev)
        if game.phase == "over":
            self.status = "game_over"
            self._end_game()
        else:
            self.status = "playing"
        self.busy_until = max(self.busy_until, time.monotonic()) + event_seconds(events) * self.delay_scale
        self._emit({"kind": "move", "seat": seat, "events": events})

    # ------------------------------------------------------------------ narration
    def _name(self, seat: int | None) -> str:
        return self.seats[seat].name if seat is not None and 0 <= seat < len(self.seats) else "?"

    def _who(self, seat: int) -> str:
        return self._name(seat)

    def _narrate(self, ev: Event) -> None:
        game = self.game
        assert game is not None
        match ev["kind"]:
            case "place":
                piece = PIECES[ev["piece"]]
                where = f"{COLOR_LABEL[COLORS[ev['color']]]}: " if game.v.seats != 4 or game.puzzle else ""
                self._say(f"{where}{self._name(ev['seat'])} places {piece.name} ({piece.size})", ev["seat"])
            case "undo":
                self._say(f"{self._name(ev['seat'])} takes {PIECES[ev['piece']].name} back", ev["seat"])
            case "pass":
                color = COLOR_LABEL[COLORS[ev["color"]]]
                if ev["empty"]:
                    self._say(f"{color} has placed every piece 🎉", ev["seat"])
                else:
                    self._say(f"{color} has no move left and sits out", ev["seat"])

    def _end_game(self) -> None:
        game = self.game
        assert game is not None and game.result is not None
        res = game.result
        if game.puzzle:
            if res["solved"]:
                self._say(f"🏆 {self._name(0)} solved the brainteaser: all {res['pieces']} pieces are on the board!")
            else:
                self._say(f"No piece fits any more: {res['placed']} of {res['pieces']} pieces placed")
            return
        names = self._group_names(game, res["winners"])
        verb = "win" if len(res["winners"]) > 1 or game.v.key == "teams" else "wins"
        best = res["groups"][res["winners"][0]]["total"]
        log.info("table %s: game %d over: %s", self.id, self.game_no, [g["total"] for g in res["groups"]])
        self._say(f"🏆 {names} {verb} with {best} points!")

    def _group_names(self, game: Game, groups: list[int]) -> str:
        out = []
        for i in groups:
            seats = game.v.groups[i]
            out.append(" & ".join(self._name(s) for s in seats))
        return " and ".join(out)

    # ------------------------------------------------------------------ automation
    def _delay(self, base: float) -> float:
        return base * BOT_SPEEDS[self.settings.bot_speed]

    def _agent(self, seat: int) -> Tactician:
        s = self.seats[seat]
        return s.agent if s.is_bot and s.agent is not None else self._autopilot

    def _auto_step(self, seat: int) -> None:
        game = self._game()
        color = game.current
        agent = self._agent(seat)
        view = game.view(seat)
        action = self.think((self.game_no, game.moves, seat), lambda: agent.choose(view, color, seat))
        try:
            self._apply(seat, action)
        except RoomError:
            log.exception("table %s: the bot chose an illegal action %r", self.id, action)
            self._fallback(seat)

    def _fallback(self, seat: int) -> None:
        """Never get stuck on a bot's mistake: play the first legal move."""
        game = self._game()
        for a in game.legal_actions(seat):
            if a["type"] == "place":
                self._apply(seat, a)
                return

    def plan(self) -> Plan | None:
        game = self.game
        if self.status != "playing" or game is None or game.phase != "playing" or game.puzzle:
            return None
        seat = game.controller()
        if self._is_auto(seat):
            wait = self._wait(("move", self.game_no, game.moves), self._delay(self._thinking(game)))
            wait = max(wait, self.busy_until - time.monotonic())
            return wait, lambda s=seat: self._auto_step(s)
        if self._deadline is not None:
            return max(0.0, self._deadline[1] - time.monotonic()), self._timeout
        return None

    @staticmethod
    def _thinking(game: Game) -> float:
        """How long a bot lingers before a move: a little longer for the first ones, when there is much to weigh."""
        return 1.0 if game.moves < 8 else 0.7

    def step_bots(self, limit: int = 100_000) -> None:
        """Play all pending automatic steps right away (tests and scripted demos)."""
        scale = self.delay_scale
        self.delay_scale = 0.0
        try:
            for _ in range(limit):
                game = self.game
                if self.status != "playing" or game is None or game.phase != "playing":
                    return
                seat = game.controller()
                if not self._is_auto(seat):
                    return
                self._due = None
                self.busy_until = 0.0
                self._auto_step(seat)
        finally:
            self.delay_scale = scale

    def _refresh_deadline(self) -> None:
        timer = self.settings.turn_timer
        game = self.game
        if not timer or self.status != "playing" or game is None or game.puzzle or game.phase != "playing":
            self._deadline = None
            return
        if self._is_auto(game.controller()):
            self._deadline = None
            return
        key = (self.game_no, game.moves)
        if self._deadline is None or self._deadline[0] != key:
            self._deadline = (key, max(self.busy_until, time.monotonic()) + timer)

    def _timeout(self) -> None:
        game = self._game()
        self._deadline = None
        seat = game.controller()
        self._timed_out.add((self.game_no, game.moves))
        self._say(f"⏱ {self._name(seat)} ran out of time; the autopilot steps in", seat)
        self._emit({"kind": "presence"})

    # ------------------------------------------------------------------ output
    def state_for(self, member_id: str, event: dict[str, Any] | None = None) -> dict[str, Any]:
        you = self.seat_of(member_id)
        variant = self.game.v if self.game else self.variant()
        seats = []
        for i, s in enumerate(self.seats):
            member = self.members.get(s.member_id or "")
            seats.append(
                {
                    "seat": i,
                    "name": s.name,
                    "member": s.member_id,
                    "bot": s.bot,
                    "colors": list(variant.seat_colors[i]) if i < len(variant.seat_colors) else [],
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
            "variant": variant.key,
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
        state["aim"] = self._current_aim(you)
        if self._deadline is not None and game.phase == "playing":
            state["time_left"] = round(max(0.0, self._deadline[1] - time.monotonic()), 2)
            state["time_total"] = self.settings.turn_timer
        return state

    def _me(self, game: Game, you: int | None) -> dict[str, Any] | None:
        if you is None:
            return None
        me: dict[str, Any] = {"colors": list(game.v.seat_colors[you])}
        if game.puzzle:
            me["can_undo"] = bool(game.log)
            if game.phase == "playing":
                me["my_turn"] = True
                me["zones"] = {str(c): self._zone(game, c, self.settings.assist) for c in range(4) if game.remaining[c]}
            return me
        if game.phase != "playing" or game.controller() != you or self._is_auto(you):
            me["my_turn"] = False
            return me
        c = game.current
        me["my_turn"] = True
        me["color"] = c
        me["zones"] = {str(c): self._zone(game, c, self.settings.assist)}
        return me

    @staticmethod
    def _zone(game: Game, color: int, assist: bool) -> dict[str, Any]:
        """Where the colour may put squares now: `forbid` squares are never legal, a piece also has to cover a
        `touch` square (None: any square will do; the client colours the ghost with these). With the table's helpers
        on, `playable` lists the pieces that fit anywhere (the others are dimmed) and the client draws the dots."""
        touch = game.touch(color)
        zone: dict[str, Any] = {
            "forbid": _bitstring(game.forbidden(color), game),
            "touch": None if touch is None else _bitstring(touch, game),
        }
        if assist:
            zone["playable"] = game.playable_pieces(color)
        return zone


__all__ = ["MAX_SEATS", "SIZES", "Room", "RoomError", "bots_public", "catalogue"]
