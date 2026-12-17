"""A Carcassonne table: members, two to five seats (humans or bots), lobby settings and the game.

All mutations are synchronous and run on the event loop thread. Every change is pushed to each listener as a full
snapshot (`state_for`) tagged with the events that caused it, so clients can animate them. Nothing on the table is
hidden except the order of the tile stack, which never leaves the server. Bots, timeouts and the autopilot run from
`plan()`, driven by `Table.drive()`.
"""

from __future__ import annotations

import dataclasses
import logging
import time
from dataclasses import dataclass
from typing import Any

from boardgames.table import MAX_NAME, Member, Plan, RoomError, Table, clean_text
from carcassonne.bots import REGISTRY, SeneschalBot, Style, bots_public
from carcassonne.game import tiles as T
from carcassonne.game.engine import (
    CATEGORIES,
    FOLLOWER_NAME,
    FOLLOWERS,
    MAX_PLAYERS,
    MIN_PLAYERS,
    Event,
    Game,
    IllegalMove,
    Phase,
)

log = logging.getLogger(__name__)

MAX_SEATS = MAX_PLAYERS
MIN_SEATS = MIN_PLAYERS
BOT_SPEEDS = {"slow": 1.7, "normal": 1.0, "fast": 0.45}
TURN_TIMERS = (0, 30, 60, 120, 180)
PLAYER_COLORS = ("red", "blue", "green", "yellow", "black")  # the rule book's five follower colours
WHAT_TEXT = {"city": "a city", "road": "a road", "monastery": "a monastery", "farm": "the farms"}


@dataclass
class Settings:
    turn_timer: int = 0  # seconds per human turn, 0 = off
    bot_speed: str = "normal"

    def update(self, changes: dict[str, Any]) -> None:
        """All or nothing: an invalid entry leaves every setting unchanged."""
        trial = dataclasses.replace(self)
        for key, value in changes.items():
            if key == "turn_timer" and value in TURN_TIMERS and not isinstance(value, bool):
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
    agent: SeneschalBot | None = None
    autoplay: bool = False  # a human seat temporarily played by the autopilot

    @property
    def is_bot(self) -> bool:
        return self.member_id is None


def event_seconds(events: list[Event]) -> float:
    """How long the browsers take to animate these events (bots wait for it before their next move).

    The same numbers as `MS` in app.js."""
    seconds = {"tile": 0.55, "meeple": 0.45, "score": 1.0, "draw": 0.35, "discard": 0.9, "game_over": 0.8}
    return sum(seconds.get(ev["kind"], 0.0) for ev in events)


def catalogue() -> dict[str, Any]:
    """Static game data the client needs to draw and explain things (served once)."""
    return {
        "bots": bots_public(),
        "tiles": T.catalogue(),
        "tile_order": list(T.KEYS),
        "rotations": {k: list(T.rotations(k)) for k in T.KEYS},
        "start": T.START,
        "n_tiles": T.N_TILES,
        "followers": FOLLOWERS,
        "follower_names": FOLLOWER_NAME,
        "colors": list(PLAYER_COLORS),
        "categories": list(CATEGORIES),
        "max_seats": MAX_SEATS,
        "min_seats": MIN_SEATS,
        "turn_timers": list(TURN_TIMERS),
        "bot_speeds": list(BOT_SPEEDS),
        "reactions": list(Room.REACTIONS),
    }


class Room(Table):
    MAX_SEATS = MAX_SEATS
    REACTIONS = ("👍", "😂", "😱", "😡", "🎉", "🤔", "😭", "🔥", "👏", "🏰")

    def __init__(self, room_id: str, delay_scale: float = 1.0, seed: int | None = None) -> None:
        super().__init__(room_id, delay_scale, seed)
        self.settings = Settings()
        self.game: Game | None = None
        self.game_no = 0
        self.busy_until = 0.0  # browsers are animating until then
        self._autopilot = SeneschalBot(self.rng.randrange(2**31), Style(noise=0.6))
        self._timed_out: set[tuple[int, int, int]] = set()  # (game_no, turn, seat): the autopilot finishes the turn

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
            raise RoomError(f"You need at least {MIN_SEATS} seats: add a bot or wait for a friend")
        for seat in self.seats:
            seat.agent = REGISTRY[seat.bot].make(self.rng.randrange(2**31)) if seat.bot else None
            seat.autoplay = False
        self.game = Game(n, seed=self.rng.randrange(2**63))
        self.game_no += 1
        self.status = "playing"
        self._timed_out = set()
        self.busy_until = time.monotonic() + 1.2 * self.delay_scale
        log.info("table %s: game %d started (%d players): %s", self.id, self.game_no, n, self._lineup())
        self._say(f"🏰 Game {self.game_no}, {n} players: {self._lineup()}")
        self._say(f"{self.seats[self.game.current].name} goes first.", self.game.current)
        self._emit({"kind": "game_start", "events": self.game.begin_events})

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
        if s.is_bot or s.autoplay:
            return True
        game = self.game
        return game is not None and (self.game_no, game.turn, seat) in self._timed_out

    def _agent(self, seat: int) -> SeneschalBot:
        s = self.seats[seat]
        return s.agent if s.is_bot and s.agent is not None else self._autopilot

    def _human_action(self, member: Member, data: object) -> None:
        seat = self.seat_of(member.id)
        if seat is None:
            raise RoomError("You are watching this game")
        self._game()
        if self.seats[seat].autoplay:
            self.seats[seat].autoplay = False
        if not isinstance(data, dict):
            raise RoomError("Not an action")
        self._apply(seat, data)

    def _apply(self, seat: int, action: dict[str, Any]) -> None:
        game = self._game()
        try:
            events = game.step(seat, action)
        except IllegalMove as e:
            raise RoomError(str(e)) from None
        for ev in events:
            self._narrate(ev)
        if game.phase == Phase.OVER:
            self.status = "game_over"
            self._end_game()
        self.busy_until = max(self.busy_until, time.monotonic()) + event_seconds(events) * self.delay_scale
        self._emit({"kind": "move", "seat": seat, "events": events})

    # ------------------------------------------------------------------ narration
    def _name(self, seat: int | None) -> str:
        return self.seats[seat].name if seat is not None and 0 <= seat < len(self.seats) else "?"

    def _narrate(self, ev: Event) -> None:
        match ev["kind"]:
            case "meeple":
                piece = T.TYPES[self._tile_at(ev["x"], ev["y"])].pieces[ev["piece"]]
                where = {"city": "a city", "road": "a road", "monastery": "a monastery", "field": "a field"}[piece.kind]
                self._say(f"{self._name(ev['seat'])} sends a {FOLLOWER_NAME[ev['what']]} to {where}", ev["seat"])
            case "score":
                who = " & ".join(self._name(s) for s in ev["seats"])
                done = "" if ev["final"] else "completed "
                what = WHAT_TEXT[ev["what"]]
                tail = " at the end" if ev["final"] else ""
                self._say(
                    f"{who} score{'s' if len(ev['seats']) == 1 else ''} {ev['points']} for {done}{what}{tail}",
                    ev["seats"][0],
                )
            case "discard":
                self._say(f"Tile {ev['tile']} fits nowhere and goes back into the box")

    def _tile_at(self, x: int, y: int) -> str:
        game = self._game()
        return game.board[(x, y)].tile

    def _end_game(self) -> None:
        game = self.game
        assert game is not None and game.result is not None
        res = game.result
        scores = res["scores"]
        log.info("table %s: game %d over: %s", self.id, self.game_no, [s["total"] for s in scores])
        names = " & ".join(self._name(i) for i in res["winners"])
        verb = "win" if len(res["winners"]) > 1 else "wins"
        self._say(f"🏆 {names} {verb} with {scores[res['winners'][0]]['total']} points!")

    # ------------------------------------------------------------------ automation
    def _delay(self, base: float) -> float:
        return base * BOT_SPEEDS[self.settings.bot_speed]

    def _auto_step(self, seat: int) -> None:
        game = self._game()
        view = game.view(seat)
        agent = self._agent(seat)
        action = self.think((self.game_no, game.moves, seat), lambda: agent.act(view))
        try:
            self._apply(seat, action)
        except RoomError:
            log.exception("table %s: the bot chose an illegal action %r", self.id, action)
            self._fallback(seat)

    def _fallback(self, seat: int) -> None:
        """Never get stuck on a bot's mistake: place the tile anywhere it fits."""
        game = self._game()
        x, y, r, _ = next(iter(game.legal_moves(seat)))
        self._apply(seat, {"type": "play", "x": x, "y": y, "rot": r, "piece": None})

    def plan(self) -> Plan | None:
        if self.status != "playing" or self.game is None:
            return None
        game = self.game
        if self._is_auto(game.current):
            wait = self._wait(("move", self.game_no, game.moves), self._delay(1.1))
            wait = max(wait, self.busy_until - time.monotonic())
            return wait, lambda s=game.current: self._auto_step(s)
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
                self.busy_until = 0.0
                self._auto_step(game.current)
        finally:
            self.delay_scale = scale

    def _refresh_deadline(self) -> None:
        timer = self.settings.turn_timer
        game = self.game
        if not timer or self.status != "playing" or game is None or self._is_auto(game.current):
            self._deadline = None
            return
        key = (self.game_no, game.turn, game.current)
        if self._deadline is None or self._deadline[0] != key:
            self._deadline = (key, max(self.busy_until, time.monotonic()) + timer)

    def _timeout(self) -> None:
        game = self._game()
        self._deadline = None
        seat = game.current
        self._timed_out.add((self.game_no, game.turn, seat))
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
                    "color": PLAYER_COLORS[i],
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

    def _placements(self, game: Game) -> list[list[Any]]:
        """Where the tile in play may go, grouped by place: [x, y, [[rot, [pieces for a follower]], ...]]."""
        seat = game.current
        tile = game.tile
        if tile is None:
            return []
        by_cell: dict[tuple[int, int], list[Any]] = {}
        for x, y, r in game.placements():
            by_cell.setdefault((x, y), []).append([r, game.follower_pieces(tile, x, y, r, seat)])
        return [[x, y, rots] for (x, y), rots in sorted(by_cell.items())]

    def _game_state(self, you: int | None) -> dict[str, Any] | None:
        game = self.game
        if game is None:
            return None
        over = game.phase == Phase.OVER
        state: dict[str, Any] = {
            "phase": game.phase.value,
            "current": game.current,
            "turn": game.turn,
            "tile": game.tile,
            "stack": len(game.stack),
            "unseen": dict(game.unseen),
            "board": [[p.x, p.y, p.tile, p.rot, p.id] for p in game.order],
            "meeples": [[m.id, m.seat, m.x, m.y, m.piece, m.kind] for m in game.meeples.values()],
            "supply": [game.supply(s) for s in range(game.n)],
            "scores": game.scores(),
            "last": game.last,
            "result": game.result,
            "me": None,
        }
        if self._deadline is not None and not over:
            state["time_left"] = round(max(0.0, self._deadline[1] - time.monotonic()), 2)
            state["time_total"] = self.settings.turn_timer
        if you is not None and not over and game.current == you and not self._is_auto(you):
            state["me"] = {"my_turn": True, "placements": self._placements(game)}
        return state


__all__ = ["MAX_SEATS", "Room", "RoomError", "bots_public", "catalogue"]
