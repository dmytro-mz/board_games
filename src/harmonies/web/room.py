"""A Harmonies table: members, one to four seats (humans or bots), lobby settings and the game.

All mutations are synchronous and run on the event loop thread. Every change is pushed to each listener as a full
snapshot (`state_for`) tagged with the events that caused it, so clients can animate them. The only secrets are the
order of the pouch and of the card pile (they never leave the server) and the two Nature's Spirit cards a player has
not yet chosen between (only that player is sent them). Bots, timeouts and the autopilot run from `plan()`, driven by
`Table.drive()`; a bot plans its whole turn at once and the room plays it one action at a time, so the browsers can
animate every step.
"""

from __future__ import annotations

import dataclasses
import logging
import time
from dataclasses import dataclass, field
from typing import Any

from boardgames.table import MAX_NAME, Member, Plan, RoomError, Table, clean_text
from harmonies.bots import REGISTRY, RangerBot, Style, bots_public
from harmonies.game import scoring
from harmonies.game.board import SIDES, layout
from harmonies.game.cards import CARDS, COLORS, LANDSCAPE, TOKEN_COUNTS
from harmonies.game.engine import (
    MAX_PLAYERS,
    Action,
    Event,
    Game,
    IllegalMove,
)

log = logging.getLogger(__name__)

MAX_SEATS = MAX_PLAYERS
MIN_SEATS = 1
BOT_SPEEDS = {"slow": 1.7, "normal": 1.0, "fast": 0.45}
TURN_TIMERS = (0, 60, 120, 180, 300)
PLAYER_COLORS = ("sun", "lagoon", "berry", "moss")
COLOR_WORD = {"blue": "blue", "gray": "gray", "brown": "brown", "green": "green", "yellow": "yellow", "red": "red"}


@dataclass
class Settings:
    board: str = "A"  # which side of the personal boards everyone plays on
    spirits: bool = False  # Nature's Spirit cards
    turn_timer: int = 0  # seconds per human turn, 0 = off
    bot_speed: str = "normal"

    def update(self, changes: dict[str, Any]) -> None:
        """All or nothing: an invalid entry leaves every setting unchanged."""
        trial = dataclasses.replace(self)
        for key, value in changes.items():
            if key == "board" and value in SIDES:
                trial.board = str(value)
            elif key == "spirits" and isinstance(value, bool):
                trial.spirits = value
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
    plan: list[Action] = field(default_factory=list)  # the bot's actions for the turn in progress
    plan_key: tuple[int, int] = (-1, -1)  # (game_no, turn) the plan was made for

    @property
    def is_bot(self) -> bool:
        return self.member_id is None


# What the table says when a player takes back an action that was announced when it was done.
UNDO_WORDS = {
    "take": "puts the tokens back",
    "card": "puts the card back",
    "cube": "takes a cube back",
    "spirit": "takes back the Spirit choice",
    "swap_card": "takes back the card swap",
}

# How long the browsers take to animate each event (bots wait for it before their next move). The same numbers as
# `MS` in app.js.
EVENT_SECONDS = {
    "take": 0.75,
    "place": 0.55,
    "undo": 0.45,
    "card": 0.7,
    "cube": 0.65,
    "complete": 0.9,
    "spirit": 0.7,
    "swap_card": 0.7,
    "discard_token": 0.5,
    "solo_discard": 0.5,
    "refill": 0.95,
    "row": 0.65,
    "final": 0.6,
    "game_over": 0.8,
}


def event_seconds(events: list[Event]) -> float:
    return sum(EVENT_SECONDS.get(ev["kind"], 0.0) for ev in events)


def catalogue() -> dict[str, Any]:
    """Static game data the client needs to draw and explain things (served once)."""
    sides = {}
    for side in SIDES:
        lay = layout(side)
        sides[side] = {"cells": [list(c) for c in lay.cells], "neighbors": [list(n) for n in lay.neighbors]}
    return {
        "bots": bots_public(),
        "cards": [c.public() for c in CARDS],
        "sides": sides,
        "colors": list(COLORS),
        "landscape": LANDSCAPE,
        "token_counts": TOKEN_COUNTS,
        "player_colors": list(PLAYER_COLORS),
        "scoring": {
            "tree": list(scoring.TREE_POINTS),
            "mountain": list(scoring.MOUNTAIN_POINTS),
            "field": scoring.FIELD_POINTS,
            "building": scoring.BUILDING_POINTS,
            "river": list(scoring.RIVER_POINTS),
            "river_extra": scoring.RIVER_EXTRA,
            "island": scoring.ISLAND_POINTS,
            "suns": [list(x) for x in scoring.SOLO_SUNS],
            "face": scoring.SOLO_FACE_BONUS,
            "spirit_bonus": {k: v for k, v in scoring.SOLO_SPIRIT_BONUS.items() if k is not None},
            "no_spirit_bonus": scoring.SOLO_SPIRIT_BONUS[None],
        },
        "max_seats": MAX_SEATS,
        "min_seats": MIN_SEATS,
        "turn_timers": list(TURN_TIMERS),
        "bot_speeds": list(BOT_SPEEDS),
        "reactions": list(Room.REACTIONS),
    }


class Room(Table):
    MAX_SEATS = MAX_SEATS
    REACTIONS = ("👍", "😂", "😱", "😡", "🎉", "🤔", "😭", "🔥", "👏", "🌿")

    def __init__(self, room_id: str, delay_scale: float = 1.0, seed: int | None = None) -> None:
        super().__init__(room_id, delay_scale, seed)
        self.settings = Settings()
        self.game: Game | None = None
        self.game_no = 0
        self.busy_until = 0.0  # browsers are animating until then
        self._autopilot = RangerBot(
            self.rng.randrange(2**31), Style(beam=3, cards=2, noise=0.5, room=1.5, power=3.0, pull=0.5)
        )
        self._autopilot_plan: tuple[tuple[int, int, int], list[Action]] = ((-1, -1, -1), [])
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
            raise RoomError("Sit down first: you need at least one seat")
        for seat in self.seats:
            seat.agent = REGISTRY[seat.bot].make(self.rng.randrange(2**31)) if seat.bot else None
            seat.autoplay = False
            seat.plan, seat.plan_key = [], (-1, -1)
        s = self.settings
        self.game = Game(n, seed=self.rng.randrange(2**63), side=s.board, spirits=s.spirits)
        self.game_no += 1
        self.status = "playing"
        self._timed_out = set()
        self.busy_until = time.monotonic() + (1.8 + 0.15 * n) * self.delay_scale  # the browsers deal the set-up first
        mode = "solo game" if n == 1 else f"{n} players"
        extras = f"board {s.board}" + (", Nature's Spirits" if s.spirits else "")
        log.info("table %s: game %d started (%s, %s): %s", self.id, self.game_no, mode, extras, self._lineup())
        self._say(f"🌿 Game {self.game_no}, {mode} ({extras}): {self._lineup()}")
        self._say(f"{self.seats[0].name} goes first.", 0)
        self._emit({"kind": "game_start"})

    def _to_lobby(self) -> None:
        if self.status == "lobby":
            return
        self.status = "lobby"
        self.game = None
        for seat in self.seats:
            seat.agent = None
            seat.autoplay = False
            seat.plan, seat.plan_key = [], (-1, -1)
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

    def _apply(self, seat: int, action: Action) -> None:
        game = self._game()
        try:
            events = game.step(seat, action)
        except IllegalMove as e:
            raise RoomError(str(e)) from None
        for ev in events:
            self._narrate(ev)
        if game.phase == "over":
            self.status = "game_over"
            self._end_game()
        self.busy_until = max(self.busy_until, time.monotonic()) + event_seconds(events) * self.delay_scale
        self._emit({"kind": "move", "seat": seat, "events": events})

    # ------------------------------------------------------------------ narration
    def _name(self, seat: int | None) -> str:
        return self.seats[seat].name if seat is not None and 0 <= seat < len(self.seats) else "?"

    def _narrate(self, ev: Event) -> None:
        game = self.game
        assert game is not None
        match ev["kind"]:
            case "take":
                tokens = ", ".join(COLOR_WORD[t] for t in ev["tokens"])
                self._say(f"{self._name(ev['seat'])} takes {tokens}", ev["seat"])
            case "card":
                self._say(f"{self._name(ev['seat'])} takes the {CARDS[ev['card']].name} card", ev["seat"])
            case "undo" if ev["what"] in UNDO_WORDS:
                self._say(f"{self._name(ev['seat'])} {UNDO_WORDS[ev['what']]}", ev["seat"])
            case "spirit":
                self._say(f"{self._name(ev['seat'])} chooses the {CARDS[ev['card']].name} spirit", ev["seat"])
            case "cube":
                card = CARDS[ev["card"]]
                what = "Spirit" if card.kind == "spirit" else "Animal"
                self._say(f"{self._name(ev['seat'])} settles the {card.name} ({what} cube {ev['placed']})", ev["seat"])
            case "complete":
                self._say(f"{self._name(ev['seat'])} completes the {CARDS[ev['card']].name} card ✨", ev["seat"])
            case "swap_card":
                self._say(f"{self._name(ev['seat'])} swaps the {CARDS[ev['old']].name} card for a new one", ev["seat"])
            case "final":
                self._say(f"🏁 {self._name(ev['seat'])} ends the game: the round is played out")

    def _end_game(self) -> None:
        game = self.game
        assert game is not None and game.result is not None
        res = game.result
        scores = res["scores"]
        log.info("table %s: game %d over: %s", self.id, self.game_no, [s["total"] for s in scores])
        if game.solo:
            total = scores[0]["total"]
            suns = res["rating"]["suns"]
            self._say(f"🏆 {self._name(0)} scores {total} points and earns {suns} suns ☀️")
            return
        names = " & ".join(self._name(i) for i in res["winners"])
        verb = "win" if len(res["winners"]) > 1 else "wins"
        self._say(f"🏆 {names} {verb} with {scores[res['winners'][0]]['total']} points!")

    # ------------------------------------------------------------------ automation
    def _delay(self, base: float) -> float:
        return base * BOT_SPEEDS[self.settings.bot_speed]

    def _agent(self, seat: int) -> RangerBot:
        s = self.seats[seat]
        return s.agent if s.is_bot and s.agent is not None else self._autopilot

    def _auto_step(self, seat: int) -> None:
        game = self._game()
        s = self.seats[seat]
        key = (self.game_no, game.turn)
        plan = s.plan if s.is_bot else (self._autopilot_plan[1] if self._autopilot_plan[0] == (*key, seat) else [])
        if s.is_bot and s.plan_key != key:
            plan = []
        if not plan:
            view = game.view(seat)
            agent = self._agent(seat)
            plan = self.think((self.game_no, game.moves, seat), lambda: agent.plan_turn(view, seat))
            if s.is_bot:
                s.plan, s.plan_key = plan, key
            else:
                self._autopilot_plan = ((*key, seat), plan)
        action = plan.pop(0)
        try:
            self._apply(seat, action)
        except RoomError:
            log.exception("table %s: the bot chose an illegal action %r", self.id, action)
            plan.clear()
            self._fallback(seat)

    def _fallback(self, seat: int) -> None:
        """Never get stuck on a bot's mistake: do the first legal thing, ending the turn when nothing else is left."""
        game = self._game()
        acts = [a for a in game.legal_actions(seat) if a["type"] != "undo"]
        order = ("spirit", "take", "place", "discard", "end")
        for kind in order:
            for a in acts:
                if a["type"] == kind:
                    self._apply(seat, a)
                    return

    def plan(self) -> Plan | None:
        if self.status != "playing" or self.game is None:
            return None
        game = self.game
        if self._is_auto(game.current):
            kind = self._next_kind(game.current)
            wait = self._wait(("move", self.game_no, game.moves), self._delay(kind))
            wait = max(wait, self.busy_until - time.monotonic())
            return wait, lambda s=game.current: self._auto_step(s)
        if self._deadline is not None:
            return max(0.0, self._deadline[1] - time.monotonic()), self._timeout
        return None

    def _next_kind(self, seat: int) -> float:
        """How long a bot lingers before its next action (a thinking pause at the start of its turn)."""
        game = self._game()
        return 1.1 if game.took is None and not game.hand else 0.55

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
        scores = game.scores()
        for i, p in enumerate(game.players):
            players.append(
                {
                    "stacks": [list(s) for s in p.stacks],
                    "cubes": [[cell, card] for cell, card in sorted(p.cubes.items())],
                    "active": [[c.id, c.placed] for c in p.active],
                    "done": [[c.id, c.placed] for c in p.done],
                    "spirit": p.spirit,
                    "choosing": game.needs_spirit(i),
                    "empty": p.empty_cells(),
                    "score": scores[i]["total"],
                    "landscape": scores[i]["landscape_total"],
                    "animals": scores[i]["animal_total"],
                    "parts": self._parts(scores[i]),
                    "cubes_placed": scores[i]["cubes"],
                }
            )
        over = game.phase == "over"
        state: dict[str, Any] = {
            "phase": game.phase,
            "current": game.current,
            "turn": game.turn,
            "round": (game.turn - 1) // game.n + 1,
            "final": game.final,
            "solo": game.solo,
            "side": game.side,
            "spirits": game.spirits,
            "central": [list(t) for t in game.central],
            "row": list(game.row),
            "deck": len(game.deck),
            "pouch": len(game.pouch),
            "hand": list(game.hand),
            "took": game.took,
            "took_card": game.took_card,
            "players": players,
            "result": game.result,
            "me": None,
        }
        if self._deadline is not None and not over:
            state["time_left"] = round(max(0.0, self._deadline[1] - time.monotonic()), 2)
            state["time_total"] = self.settings.turn_timer
        if you is not None and not over and game.current == you and not self._is_auto(you):
            state["me"] = self._me(game, you)
        # the owner of unchosen Spirit cards is the only one who sees them
        if you is not None and game.players[you].spirit_options is not None:
            state["players"][you]["spirit_options"] = list(game.players[you].spirit_options or [])
        return state

    @staticmethod
    def _parts(score: dict[str, Any]) -> dict[str, Any]:
        """The score pad: points per category, for everyone to see all game long."""
        land = score["landscapes"]
        water = land["water"]
        spirit = score["spirit"]
        return {
            "trees": land["trees"]["points"],
            "mountains": land["mountains"]["points"],
            "fields": land["fields"]["points"],
            "buildings": land["buildings"]["points"],
            "water": water["points"],
            "water_note": water["length"] if water["kind"] == "river" else water["count"],
            "animals": sum(a["points"] for a in score["animals"]),
            "spirit": spirit["points"] if spirit else None,
        }

    @staticmethod
    def _me(game: Game, you: int) -> dict[str, Any]:
        me: dict[str, Any] = {"my_turn": True}
        if game.needs_spirit(you):
            me["choose_spirit"] = True
            return me
        me["can_take"] = game.took is None
        if game.took is not None:
            me["place"] = {c: game.place_cells(you, c) for c in dict.fromkeys(game.hand)}
            me["stuck"] = game.stuck_tokens(you)
        me["cube"] = {str(k): cells for k, cells in game.card_targets(you).items()}
        me["can_card"] = game.can_take_card(you)
        me["can_end"] = game.can_end(you)
        me["can_undo"] = game.can_undo(you)
        me["undo"] = game.undo_kind()
        me["can_swap"] = (
            game.solo and game.took is not None and not game.hand and not game.took_card and bool(game.deck)
        )
        return me


__all__ = ["MAX_SEATS", "Room", "RoomError", "bots_public", "catalogue"]
