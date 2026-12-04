"""A Cascadia table: members, one to four seats (humans or bots), lobby settings and the game.

All mutations are synchronous and run on the event loop thread. Every change is pushed to each listener as a full
snapshot (`state_for`) tagged with the events that caused it, so clients can animate them. Nothing on the table is
hidden: the only secrets are the order of the tile stacks and of the bag, and they never leave the server. Bots,
timeouts and the autopilot run from `plan()`, driven by `Table.drive()`.
"""

from __future__ import annotations

import dataclasses
import logging
import time
from dataclasses import dataclass
from typing import Any

from boardgames.table import MAX_NAME, Member, Plan, RoomError, Table, clean_text
from cascadia.bots import REGISTRY, RangerBot, Style, bots_public
from cascadia.game import scoring
from cascadia.game import tiles as tiledata
from cascadia.game.engine import (
    CARD_SETS,
    DISPLAY,
    MAX_PLAYERS,
    TILES_BY_PLAYERS,
    TURNS_EACH,
    Event,
    Game,
    IllegalMove,
    Phase,
)
from cascadia.game.figures import FIGURES
from cascadia.game.tiles import ANIMAL_TITLES, ANIMALS, TERRAIN_TITLES

log = logging.getLogger(__name__)

MAX_SEATS = MAX_PLAYERS
MIN_SEATS = 1
BOT_SPEEDS = {"slow": 1.7, "normal": 1.0, "fast": 0.45}
TURN_TIMERS = (0, 45, 90, 150, 240)
PLAYER_COLORS = ("coral", "indigo", "gold", "violet")
CARD_CHOICES = (*CARD_SETS, "random")
ICON = {"bear": "🐻", "elk": "🦌", "salmon": "🐟", "hawk": "🦅", "fox": "🦊"}
TERRAIN_NAMES = {
    "mountain": "mountain",
    "forest": "forest",
    "prairie": "prairie",
    "wetland": "wetland",
    "river": "river",
}


@dataclass
class Settings:
    bear: str = "A"
    elk: str = "A"
    salmon: str = "A"
    hawk: str = "A"
    fox: str = "A"
    family: bool = False  # the Family Variant: one simple card for every animal
    turn_timer: int = 0  # seconds per human turn, 0 = off
    bot_speed: str = "normal"

    def update(self, changes: dict[str, Any]) -> None:
        """All or nothing: an invalid entry leaves every setting unchanged."""
        trial = dataclasses.replace(self)
        for key, value in changes.items():
            if key in ANIMALS and value in CARD_CHOICES:
                setattr(trial, key, str(value))
            elif key == "family" and isinstance(value, bool):
                trial.family = value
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
    agent: RangerBot | None = None
    autoplay: bool = False  # a human seat temporarily played by the autopilot

    @property
    def is_bot(self) -> bool:
        return self.member_id is None


def event_seconds(events: list[Event]) -> float:
    """How long the browsers take to animate these events (bots wait for it before their next move).

    The same numbers as `MS` in app.js: the token pops while the middle is refilled, so it counts for little."""
    seconds = {
        "pick": 0.8,
        "unpick": 0.8,
        "tile": 0.65,
        "token": 0.1,
        "refill": 0.85,
        "discard_token": 0.6,
        "discard": 0.6,
        "slide": 0.6,
        "wipe": 1.5,
        "nature": 0.3,
        "game_over": 0.8,
    }
    return sum(seconds.get(ev["kind"], 0.0) for ev in events)


def catalogue() -> dict[str, Any]:
    """Static game data the client needs to draw and explain things (served once)."""
    return {
        "bots": bots_public(),
        "tiles": tiledata.catalogue(),
        "n_tiles": tiledata.N_HABITAT_TILES,
        "starters": [list(tiledata.starter_ids(i)) for i in range(tiledata.N_STARTERS)],
        "starter_cells": [list(c) for c in tiledata.STARTER_CELLS],
        "terrains": list(tiledata.TERRAINS),
        "terrain_titles": TERRAIN_TITLES,
        "animals": list(ANIMALS),
        "animal_titles": ANIMAL_TITLES,
        "dirs": [list(d) for d in tiledata.DIRS],
        "cards": scoring.CARD_TABLES,
        "family_card": scoring.FAMILY_TABLE,
        "figures": FIGURES,
        "card_letters": list(CARD_SETS),
        "card_choices": list(CARD_CHOICES),
        "tiles_by_players": TILES_BY_PLAYERS,
        "turns_each": TURNS_EACH,
        "solo_ratings": [[floor, text] for floor, text in reversed(scoring.SOLO_RATINGS)],
        "colors": list(PLAYER_COLORS),
        "max_seats": MAX_SEATS,
        "min_seats": MIN_SEATS,
        "turn_timers": list(TURN_TIMERS),
        "bot_speeds": list(BOT_SPEEDS),
        "reactions": list(Room.REACTIONS),
    }


class Room(Table):
    MAX_SEATS = MAX_SEATS
    REACTIONS = ("👍", "😂", "😱", "😡", "🎉", "🤔", "😭", "🔥", "👏", "🌲")

    def __init__(self, room_id: str, delay_scale: float = 1.0, seed: int | None = None) -> None:
        super().__init__(room_id, delay_scale, seed)
        self.settings = Settings()
        self.game: Game | None = None
        self.game_no = 0
        self.busy_until = 0.0  # browsers are animating until then
        self._autopilot = RangerBot(self.rng.randrange(2**31), Style(noise=0.3, nature=False, depth=0.4))
        self._timed_out: set[tuple[int, int, int]] = set()  # (game_no, turn, seat): the autopilot finishes the turn
        self.cards: dict[str, str] = {}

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
    def _chosen_cards(self) -> dict[str, str]:
        s = self.settings
        return {a: (self.rng.choice(CARD_SETS) if getattr(s, a) == "random" else getattr(s, a)) for a in ANIMALS}

    def start(self) -> None:
        if self.status == "playing":
            raise RoomError("A game is already running")
        n = len(self.seats)
        if n < MIN_SEATS:
            raise RoomError("Sit down first: you need at least one seat")
        for seat in self.seats:
            seat.agent = REGISTRY[seat.bot].make(self.rng.randrange(2**31)) if seat.bot else None
            seat.autoplay = False
        self.cards = self._chosen_cards()
        self.game = Game(n, seed=self.rng.randrange(2**63), cards=self.cards, family=self.settings.family)
        self.game_no += 1
        self.status = "playing"
        self._timed_out = set()
        self.busy_until = time.monotonic() + (1.6 + 0.12 * n) * self.delay_scale  # the browsers deal the set-up first
        mode = "solo game" if n == 1 else f"{n} players"
        cards = "Family card" if self.settings.family else "cards " + "".join(self.cards[a] for a in ANIMALS)
        log.info("table %s: game %d started (%s, %s): %s", self.id, self.game_no, mode, cards, self._lineup())
        self._say(f"🌲 Game {self.game_no}, {mode}: {self._lineup()}")
        first = self.seats[self.game.current].name
        self._say(f"{first} goes first. Each player takes exactly {TURNS_EACH} turns.", self.game.current)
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

    def _agent(self, seat: int) -> RangerBot:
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

    @staticmethod
    def _tile_text(tile_id: int) -> str:
        t = tiledata.tile(tile_id)
        text = "/".join(TERRAIN_NAMES[x] for x in t.terrains)
        return f"{text} keystone" if t.keystone else text

    def _narrate(self, ev: Event) -> None:
        match ev["kind"]:
            case "pick":
                spent = " by spending a Nature Token" if ev["nature"] else ""
                tile, token = self._tile_text(ev["tile"]), f"{ICON[ev['token']]} {ev['token']}"
                self._say(f"{self._name(ev['seat'])} takes a {tile} tile and a {token}{spent}", ev["seat"])
            case "unpick":
                self._say(f"{self._name(ev['seat'])} puts the pair back and chooses again", ev["seat"])
            case "nature":
                pass
            case "wipe":
                what = {
                    "four": "Four equal tokens are wiped",
                    "three": "Three equal tokens are wiped",
                    "nature": "Tokens are wiped",
                }
                new = " ".join(ICON[a] for a in ev["new"])
                self._say(f"🌀 {what[ev['why']]}: now {new}")
            case "token":
                gain = " and gains a Nature Token 🌲" if ev["nature"] else ""
                self._say(f"{self._name(ev['seat'])} places {ICON[ev['animal']]}{gain}", ev["seat"])
            case "discard_token":
                self._say(f"{self._name(ev['seat'])} returns the {ev['animal']} to the bag", ev["seat"])
            case "discard":
                self._say("The furthest tile and token leave the game")

    def _end_game(self) -> None:
        game = self.game
        assert game is not None and game.result is not None
        res = game.result
        scores = res["scores"]
        log.info("table %s: game %d over: %s", self.id, self.game_no, [s["total"] for s in scores])
        if game.solo:
            total = scores[0]["total"]
            rating = f" — {res['rating']}" if res.get("rating") else ""
            self._say(f"🏆 {self._name(0)} scores {total} points{rating}")
            return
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
        """Never get stuck on a bot's mistake: take the first pair and place it anywhere."""
        game = self._game()
        if game.phase == Phase.SELECT:
            self._apply(seat, {"type": "pick", "slot": 0})
        elif game.phase == Phase.PLACE:
            self._apply(seat, next(iter(game.play_actions(seat))))

    def plan(self) -> Plan | None:
        if self.status != "playing" or self.game is None:
            return None
        game = self.game
        if self._is_auto(game.current):
            base = 0.9 if game.phase == Phase.SELECT else 1.1
            wait = self._wait(("move", self.game_no, game.moves), self._delay(base))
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

    def _game_state(self, you: int | None) -> dict[str, Any] | None:
        game = self.game
        if game is None:
            return None
        players = []
        for p in game.players:
            players.append(
                {
                    "board": [
                        [h[0], h[1], placed.tile, placed.rot, placed.token] for h, placed in sorted(p.board.items())
                    ],
                    "nature": p.nature,
                    "turns": p.turns,
                    "starter": p.starter,
                }
            )
        over = game.phase == Phase.OVER
        state: dict[str, Any] = {
            "phase": game.phase.value,
            "current": game.current,
            "turn": game.turn,
            "solo": game.solo,
            "family": game.family,
            "cards": game.cards,
            "tiles": list(game.tiles),
            "tokens": list(game.tokens),
            "picked": game.picked,
            "stack": len(game.stack),
            "bag": game.bag_counts(),
            "players": players,
            "scores": game.scores(),
            "can_wipe3": game.can_wipe3(),
            "overpopulated": game.overpopulated(),
            "turns_each": TURNS_EACH,
            "result": game.result,
            "me": None,
        }
        if self._deadline is not None and not over:
            state["time_left"] = round(max(0.0, self._deadline[1] - time.monotonic()), 2)
            state["time_total"] = self.settings.turn_timer
        if you is not None and not over and game.current == you and not self._is_auto(you):
            me: dict[str, Any] = {"my_turn": True, "nature": game.players[you].nature}
            if game.phase == Phase.PLACE and game.picked is not None:
                animal = game.picked["token"]
                me["spots"] = [list(h) for h in game.tile_spots(you)]
                me["targets"] = [list(h) for h in game.token_targets(you, animal)]
            state["me"] = me
        return state


__all__ = ["DISPLAY", "MAX_SEATS", "Room", "RoomError", "bots_public", "catalogue"]
