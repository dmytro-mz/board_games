"""A Witcher Adventure Game table: members, up to four heroes (people or bots), lobby settings and the game.

All mutations are synchronous and run on the event loop thread. Every change is pushed to each listener as a full
per-viewer snapshot (`Room.state_for`) tagged with the events that caused it, so the client can animate them. What
stays hidden: the good fortune hands of the others, the decks and the face-down monsters, and the cards a hero is
choosing between (quests, development cards, a look at the top of a deck).

Nobody waits for another player's OK: every page goes through what happened at its player's own pace (`pace.js`). The
room keeps the steps a player has not read yet, as that player saw them (`_unread`), for a page that comes back."""

from __future__ import annotations

import dataclasses
import json
import logging
import random
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from boardgames.table import MAX_NAME, Listener, Member, RoomError, Table, clean_text
from witcher.bots import REGISTRY, Bot, make_bot
from witcher.game import data as D
from witcher.game.engine import Game, IllegalMove

log = logging.getLogger(__name__)

MAX_SEATS = 4
BOT_SPEEDS = {"slow": 1.8, "normal": 1.0, "fast": 0.4}
TURN_TIMERS = (0, 60, 120, 180, 300)
STALE = "That is no longer possible"  # what a player reads when the engine refuses; the details are in the server log
PRIVATE_EVENTS = ("gfdraw", "peek")  # the card is only for the hero it concerns (so is any event marked `priv`)
# what every player gets to read (also a revealed `invdraw`, and the hero's own private cards): a step with one of these
# is kept for each of them until their page says that it was read
NEWS_EVENTS = ("invcard", "ffcard", "bresult", "roll", "main_done", "war", "mon_in")
MOST_UNREAD = 120  # steps kept for one player, about half a game (5 KB each); of the older ones only the number

Plan = tuple[float, Callable[[], None]]


@dataclass
class Settings:
    goal: int = 3  # quests that end the game: 3, or 5 (Epic Adventuring)
    random_heroes: bool = False  # heroes are dealt at the start
    random_seats: bool = True  # the table order (and so the first player) is drawn at the start
    turn_timer: int = 0
    bot_speed: str = "normal"

    def update(self, changes: dict[str, Any]) -> None:
        """All or nothing: an invalid entry leaves every setting unchanged."""
        trial = dataclasses.replace(self)
        trial._apply(changes)
        self.__dict__.update(trial.__dict__)

    def _apply(self, changes: dict[str, Any]) -> None:
        for key, value in changes.items():
            if key == "goal" and value in (3, 5) and not isinstance(value, bool):
                self.goal = int(value)
            elif key in ("random_heroes", "random_seats") and isinstance(value, bool):
                setattr(self, key, value)
            elif key == "turn_timer" and value in TURN_TIMERS and not isinstance(value, bool):
                self.turn_timer = int(value)
            elif key == "bot_speed" and isinstance(value, str) and value in BOT_SPEEDS:
                self.bot_speed = value
            else:
                raise RoomError("That setting is not possible")


@dataclass
class Seat:
    name: str
    member_id: str | None = None  # None: a bot
    bot: str | None = None  # REGISTRY key
    hero: str | None = None
    agent: Bot | None = None
    autoplay: bool = False  # a human seat temporarily played by the autopilot

    @property
    def is_bot(self) -> bool:
        return self.member_id is None


def bots_public() -> list[dict[str, Any]]:
    return [{"key": b.key, "label": b.label, "stars": b.stars, "description": b.description} for b in REGISTRY.values()]


class Room(Table):
    MAX_SEATS = MAX_SEATS
    REACTIONS = ("👍", "👏", "😂", "😮", "😬", "😡", "😢", "🍺")

    def __init__(self, room_id: str, delay_scale: float = 1.0, seed: int | None = None) -> None:
        super().__init__(room_id, delay_scale, seed)
        self.settings = Settings()
        self.game: Game | None = None
        self.game_no = 0
        self._autopilot = make_bot("wolf", self.rng.randrange(2**31))
        self._step = 0  # counts game steps so bot delays restart after each one
        self._timed_out: set[tuple[Any, ...]] = set()  # clock keys: the autopilot plays that seat this turn
        self._paused: tuple[tuple[Any, ...], float] | None = None  # the active hero's clock while another seat decides
        self._unread: dict[str, dict[int, str]] = {}  # member -> {seq: the state they were sent, as JSON}
        self._missed: dict[str, int] = {}  # member -> how many steps of theirs were too old to keep
        # reading is not thinking time: for how long the clock still stands still for this seat this turn
        self._grace: tuple[tuple[Any, ...], float] | None = None  # running: (clock key, when it is over)
        self._grace_left: dict[tuple[Any, ...], float] = {}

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
        return " · ".join(
            [
                self.id,
                self.status.replace("_", " "),
                f"host {host.name if host else '-'}",
                self._lineup(),
                f"{online} online",
            ]
        )

    # ------------------------------------------------------------------ requests
    def handle(self, member_id: str, msg: dict[str, Any]) -> dict[str, Any] | None:
        member = self.members[member_id]
        kind = msg.get("type")
        if not isinstance(kind, str):
            raise RoomError("The table did not understand that")
        self.last_activity = time.monotonic()
        host_only = {"add_bot", "remove_seat", "settings", "start", "play_again", "to_lobby", "autoplay"}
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
            case "hero":
                self._choose_hero(member, msg.get("hero"))
            case "add_bot":
                self._add_bot(msg.get("bot", "wolf"), msg.get("hero"))
            case "remove_seat":
                self._remove_seat(msg.get("seat"))
            case "settings":
                self._require_lobby()
                changes = msg.get("changes")
                if not isinstance(changes, dict):
                    raise RoomError("That setting is not possible")
                self.settings.update(changes)
                self._emit({"kind": "lobby"})
            case "start" | "play_again":
                self.start()
            case "to_lobby":
                self._to_lobby()
            case "action":
                self._human_action(member, msg.get("action"))
            case "read":
                self._read(member, msg.get("seq"))
            case "autoplay":
                self._set_autoplay(msg.get("seat"), bool(msg.get("on")))
            case _:
                raise RoomError("The table did not understand that")
        return None

    def _taken(self) -> dict[str, int]:
        return {s.hero: i for i, s in enumerate(self.seats) if s.hero}

    def _sit(self, member: Member) -> None:
        self._require_lobby()
        if self.seat_of(member.id) is not None:
            return
        if len(self.seats) >= MAX_SEATS:
            raise RoomError("All four seats are taken")
        self.seats.append(Seat(name=member.name, member_id=member.id))
        self._emit({"kind": "lobby"})

    def _stand(self, member: Member) -> None:
        self._require_lobby()
        seat = self.seat_of(member.id)
        if seat is not None:
            del self.seats[seat]
            self._emit({"kind": "lobby"})

    def _choose_hero(self, member: Member, hero: object) -> None:
        self._require_lobby()
        seat = self.seat_of(member.id)
        if seat is None:
            if len(self.seats) >= MAX_SEATS:
                raise RoomError("All four seats are taken")
            self.seats.append(Seat(name=member.name, member_id=member.id))
            seat = len(self.seats) - 1
        mine = self.seats[seat]
        if hero is None or hero == mine.hero:
            mine.hero = None  # clicking your own hero again lets go of it
        else:
            mine.hero = self._free_hero(hero)
        self._emit({"kind": "lobby"})

    def _free_hero(self, hero: object) -> str:
        if not isinstance(hero, str) or hero not in D.HEROES:
            raise RoomError("Unknown hero")
        if hero in self._taken():
            raise RoomError(f"{D.HEROES[hero]['name']} is already taken")
        return hero

    def _add_bot(self, key: object, hero: object) -> None:
        self._require_lobby()
        bot = REGISTRY.get(key) if isinstance(key, str) else None
        if bot is None:
            raise RoomError("Unknown bot")
        if len(self.seats) >= MAX_SEATS:
            raise RoomError("All four seats are taken")
        own = None if hero is None else self._free_hero(hero)
        self.seats.append(Seat(name=D.HEROES[own]["name"] if own else bot.label, bot=bot.key, hero=own))
        self._emit({"kind": "lobby"})

    def _remove_seat(self, seat: object) -> None:
        self._require_lobby()
        if not isinstance(seat, int) or isinstance(seat, bool) or not 0 <= seat < len(self.seats):
            raise RoomError("No such seat")
        del self.seats[seat]
        self._emit({"kind": "lobby"})

    def _set_autoplay(self, seat: object, on: bool) -> None:
        if self.status != "playing" or type(seat) is not int or not 0 <= seat < len(self.seats):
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
        if len(self.seats) < 2:
            raise RoomError("At least two heroes are needed: invite someone or add a bot")
        s = self.settings
        if any(seat.hero is None for seat in self.seats) and not s.random_heroes:
            raise RoomError("Everyone needs a hero first")
        if s.random_heroes:
            everyone = list(D.HERO_ORDER)
            self.rng.shuffle(everyone)
            for seat, hero in zip(self.seats, everyone, strict=False):
                seat.hero = hero
                if seat.is_bot:
                    seat.name = D.HEROES[hero]["name"]
        if s.random_seats:
            self.rng.shuffle(self.seats)  # seat 0 takes the first turn
        for seat in self.seats:
            seat.agent = REGISTRY[seat.bot].make(self.rng.randrange(2**31)) if seat.bot else None
            seat.autoplay = False
        self.game = Game([seat.hero or "" for seat in self.seats], seed=self.rng.randrange(2**63), epic=s.goal == 5)
        self.game_no += 1
        self.status = "playing"
        self._step = 0
        self._timed_out = set()
        self._paused = None
        self._forget_news()
        log.info("table %s: game %d started: %s", self.id, self.game_no, self._lineup())
        self._say(f"🐺 Game {self.game_no}: {self._lineup()}")
        events = self.game.start()
        self._narrate()
        self._emit({"kind": "game_start", "events": events})

    def _to_lobby(self) -> None:
        if self.status == "lobby":
            return
        self.status = "lobby"
        self.game = None
        self._forget_news()
        for seat in self.seats:
            seat.agent = None
            seat.autoplay = False
            if self.settings.random_heroes:
                seat.hero = None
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
        return game.pending["who"] if game.pending else game.active

    def _is_auto(self, seat: int) -> bool:
        s = self.seats[seat]
        return s.is_bot or s.autoplay or self._timed(seat)

    def _timed(self, seat: int) -> bool:
        """The seat ran out of time and the autopilot finishes its turn."""
        return self.status == "playing" and self._clock_key(seat) in self._timed_out

    def _clock_key(self, seat: int) -> tuple[Any, ...]:
        """One seat's thinking time in one turn (the setup, when quests are picked, counts as a turn of its own)."""
        g = self.game
        return (self.game_no, g.phase, g.round, g.active, seat) if g else (self.game_no, seat)

    def _agent(self, seat: int) -> Bot:
        return self.seats[seat].agent or self._autopilot

    def _human_action(self, member: Member, data: object) -> None:
        seat = self.seat_of(member.id)
        if seat is None:
            raise RoomError("You are watching this game")
        game = self._game()
        if not isinstance(data, dict):
            raise RoomError(STALE)
        action = {k: v for k, v in data.items() if isinstance(k, str)}
        if self.seats[seat].autoplay:
            self.seats[seat].autoplay = False
        if self._actor(game) != seat:
            raise RoomError("It's not your turn")
        if self._is_auto(seat):
            raise RoomError("Your time ran out: the autopilot finishes this turn")
        self._apply(seat, action)

    def _auto_move(self, seat: int) -> None:
        game = self._game()
        agent = self._agent(seat)
        view = game.view(seat, random.Random(f"{game.seed}/{self._step}"))
        action = self.think(("move", self.game_no, self._step, seat), lambda: agent.act(view, seat))
        self._apply(seat, action)

    def _apply(self, seat: int, action: dict[str, Any]) -> None:
        game = self._game()
        pd, fight, by_hand = game.pending or {}, game.battle_public(), not self._is_auto(seat)
        offered = list(pd["cards"]) if pd.get("kind") == "cards" else []
        try:
            events = game.step(seat, action)
        except (IllegalMove, KeyError, TypeError, ValueError) as e:
            log.info("table %s: seat %d: refused %.200r: %.200r", self.id, seat, action, e)
            raise RoomError(getattr(e, "plain", "") or STALE) from None
        self._step += 1
        self._narrate()
        if game.over:
            self.status = "game_over"
            log.info("table %s: game %d won by %s", self.id, self.game_no, self.seats[game.winner or 0].name)
        # the log lines of this step tell in words what happened: they go with what is to be read
        event = {"kind": "move", "seat": seat, "events": events, "lines": [text for text, _ in game.lines]}
        if fight:
            event["bt"] = fight  # the battle these events go on with: a page may have missed its beginning
        if by_hand and pd.get("kind") == "battle" and action.get("t") == "bgo":
            event["resolved"] = True  # this player pressed Resolve: they need no OK to go on
        if offered and action.get("t") == "card":
            event["picked"] = offered[action["i"]]  # only for this player (`_filter_event`): they have just read it
        self._emit(event)

    # ------------------------------------------------------------------ what each player has not read yet
    @staticmethod
    def _tells(event: dict[str, Any], seat: int | None) -> bool:
        """Is there something for this viewer to read in it?"""
        return any(
            e["e"] in NEWS_EVENTS
            or (e["e"] == "invdraw" and bool(e.get("reveal")) and bool(e.get("cards")))
            or (e["e"] in PRIVATE_EVENTS and seat is not None and e["s"] == seat)
            for e in event.get("events", ())
        )

    def _emit(self, event: dict[str, Any]) -> None:
        readers = [s.member_id for i, s in enumerate(self.seats) if s.member_id and self._tells(event, i)]
        for m in readers:
            self._unread.setdefault(m, {})[self.seq + 1] = ""  # known before the clock is looked at
        super()._emit(event)
        for m in readers:
            kept = self._unread[m]
            kept[self.seq] = json.dumps(self.state_for(m, event), separators=(",", ":"))
            if len(kept) > MOST_UNREAD:
                del kept[next(iter(kept))]
                self._missed[m] = self._missed.get(m, 0) + 1

    def _catch_up(self, listener: Listener) -> None:
        """A page came (back): first what its player has not read, in order, then (`connect`) the table as it is."""
        missed = self._missed.get(listener.member_id, 0)
        for text in self._unread.get(listener.member_id, {}).values():
            state = json.loads(text)
            if missed:
                state["event"]["missed"], missed = missed, 0
            listener.send(state)

    def _read(self, member: Member, seq: object) -> None:
        """This player has read everything up to that step."""
        kept = self._unread.get(member.id)
        if not kept or type(seq) is not int:
            return
        for one in [k for k in kept if k <= seq]:
            del kept[one]
            self._missed.pop(member.id, None)
        if not kept and self._grace is not None:
            self._emit({"kind": "presence"})  # their clock goes on

    def _forget_news(self) -> None:
        self._unread, self._missed = {}, {}
        self._grace, self._grace_left = None, {}

    def _behind(self, seat: int) -> bool:
        """Has the player of this seat, who is here, something left to read?"""
        member = self.members.get(self.seats[seat].member_id or "")
        return member is not None and member.connections > 0 and bool(self._unread.get(member.id))

    def _step_name(self) -> str:
        return f"{self.game_no}.{self._step}"

    def _narrate(self) -> None:
        game = self.game
        if game is None:
            return
        for text, seat in game.lines:  # `step`: a page that is still reading holds back what comes later
            self._append_log({"kind": "game", "text": text, "seat": seat, "step": self._step_name()})

    # ------------------------------------------------------------------ automation
    def _bot_delay(self, base: float) -> float:
        return base * BOT_SPEEDS[self.settings.bot_speed]

    def plan(self) -> Plan | None:
        if self.status != "playing" or self.game is None:
            return None
        game = self.game
        seat = self._actor(game)
        if self._is_auto(seat):
            kind = game.pending["kind"] if game.pending else "turn"
            base = 0.9 if kind == "turn" else 0.6 if kind in ("battle", "btstart") else 0.35
            delay = self._wait(("move", self.game_no, self._step), self._bot_delay(base))
            return delay, lambda s=seat: self._auto_move(s)
        if self._grace is not None:
            return max(0.0, self._grace[1] - time.monotonic()), self._grace_over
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
        """Every seat has the full timer for its own turn. When somebody else decides in between (a trade offer, a card
        that hits another hero) the active hero's clock is stopped, not set back to the full time. It also stands still
        while the player whose clock it is has something left to read, for as long as one turn's time in all (`_grace`);
        what anybody else reads does not count."""
        timer = self.settings.turn_timer
        key: tuple[Any, ...] | None = None
        game = self.game
        if timer and self.status == "playing" and game is not None and not self._is_auto(self._actor(game)):
            key = self._clock_key(self._actor(game))
        now = time.monotonic()
        if self._grace is not None:
            self._grace_left[self._grace[0]] = max(0.0, self._grace[1] - now)
            self._grace = None
        if key is not None and self._behind(key[-1]) and (left := self._grace_left.get(key, timer)) > 0:
            self._grace = (key, now + left)
            key = None
        old = self._deadline
        if old is not None and old[0] != key and old[0][-1] == old[0][-2]:  # it was the active hero's own clock
            self._paused = (old[0], max(0.0, old[1] - now))
        if key is None:
            self._deadline = None
        elif old is None or old[0] != key:
            left = self._paused[1] if self._paused is not None and self._paused[0] == key else timer
            self._deadline = (key, now + left)

    def _grace_over(self) -> None:
        """A turn's time went by with reading: from here on the clock runs."""
        self._grace = None
        self._grace_left[self._clock_key(self._actor(self._game()))] = 0.0
        self._emit({"kind": "presence"})

    def _timeout(self) -> None:
        """Time is up: from here on `plan()` plays this seat like a bot until the turn is over."""
        seat = self._actor(self._game())
        self._timed_out.add(self._clock_key(seat))
        self._say(f"⏱ {self.seats[seat].name} ran out of time; the autopilot finishes the turn")
        self._emit({"kind": "presence"})

    # ------------------------------------------------------------------ output
    def _filter_event(self, event: dict[str, Any] | None, you: int | None) -> dict[str, Any] | None:
        if event is None or "events" not in event:
            return event
        out = []
        for e in event["events"]:
            if (e["e"] in PRIVATE_EVENTS or e.get("priv")) and e.get("s") != you:
                e = {k: v for k, v in e.items() if k not in ("card", "cards")}
            out.append(e)
        event = {**event, "events": out, "news": self._tells(event, you)}
        if event.get("seat") != you:
            event.pop("picked", None)
        return event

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
                    "hero": s.hero,
                    "connected": True if member is None else member.connections > 0,
                    "autoplay": s.autoplay,
                    "timed_out": self._timed(i),
                }
            )
        seated = {s.member_id for s in self.seats}
        spectators = [
            {"member": m.id, "name": m.name, "connected": m.connections > 0}
            for m in self.members.values()
            if m.id not in seated
        ]
        # a seat whose time ran out only watches until the turn is over: no actions, no question to answer
        mine = you is not None and not self._timed(you)
        game = self.game.snapshot(you) if self.game is not None else None
        if self.game is not None and game is not None:
            game["legal"] = self.game.legal_actions(you) if you is not None and mine else []
            if you is not None and not mine:
                game["pending"] = self.game.pending_public(None)
            if self._deadline is not None:
                game["time_left"] = round(max(0.0, self._deadline[1] - time.monotonic()), 2)
                game["time_total"] = self.settings.turn_timer
        return {
            "type": "state",
            "seq": self.seq,
            "event": self._filter_event(event, you),
            "room": self.id,
            "status": self.status,
            "step": self._step_name(),  # names the open question: a new one after every step of the game
            "host": self.host_id,
            "you": {"member": member_id, "seat": you},
            "settings": dataclasses.asdict(self.settings),
            "seats": seats,
            "spectators": spectators,
            "game": game,
        }


__all__ = ["MAX_SEATS", "Room", "RoomError", "bots_public"]
