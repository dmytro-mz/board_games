"""A Crew table: members, three to five seats (humans or bots), the mission lobby and the mission attempts.

All mutations are synchronous and run on the event loop thread. Every change is pushed to each listener as a full
snapshot (`state_for`) tagged with the events that caused it, so clients can animate them. Hidden information (hands,
a secret prediction, the position behind a currents message, the card somebody passes) never leaves the server in a
snapshot or an event: each viewer gets `Attempt.view(seat)` and `Attempt.event_for`. Bots, the real-time clock, the
pause for sonar messages between tricks and the autopilot all run from `plan()`, driven by `Table.drive()`.
"""

from __future__ import annotations

import dataclasses
import logging
import time
from dataclasses import dataclass
from typing import Any

from boardgames.table import MAX_NAME, Member, Plan, RoomError, Table, clean_text
from crew.bots import REGISTRY, Navigator, bots_public
from crew.game import missions as ms
from crew.game.campaign import Campaign
from crew.game.cards import SUIT_NAMES
from crew.game.cards import name as card_name
from crew.game.engine import ASSIGN, OVER, PLAY, PREP, Attempt, IllegalMove
from crew.game.missions import EPILOGUE_FROM, LAST_STORY, Mission, mission
from crew.game.tasks import BY_ID, TASKS
from crew.progress import Logbook

log = logging.getLogger(__name__)

MIN_SEATS, MAX_SEATS = 3, 5
BOT_SPEEDS = {"slow": 1.7, "normal": 1.0, "fast": 0.45}
SEAT_COLORS = ("coral", "aqua", "violet", "sand", "rose")
COMM_WINDOW = 2.4  # seconds the trick leader waits while somebody may still want to send a sonar message
HOLD = 45.0  # a crew member choosing a sonar card holds the next trick for at most this long
STORY_TILES = 41  # missions the lobby shows (the story and the first epilogue missions)
POS_TEXT = {"high": "highest", "low": "lowest", "only": "only"}


@dataclass
class Settings:
    mission: int = 1
    timed: bool = True  # real-time missions: against the clock (otherwise their printed alternative)
    bot_speed: str = "normal"

    def update(self, changes: dict[str, Any]) -> None:
        """All or nothing: an invalid entry leaves every setting unchanged."""
        trial = dataclasses.replace(self)
        for key, value in changes.items():
            if key == "mission" and isinstance(value, int) and not isinstance(value, bool) and 1 <= value <= 99:
                trial.mission = value
            elif key == "timed" and isinstance(value, bool):
                trial.timed = value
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
    agent: Navigator | None = None
    autoplay: bool = False  # a human seat played by the autopilot while they are away

    @property
    def is_bot(self) -> bool:
        return self.member_id is None


def event_seconds(events: list[dict[str, Any]]) -> float:
    """How long the browsers take to animate these events (bots wait for it): the same numbers as `MS` in app.js."""
    seconds = {
        "deal": 1.9,
        "take": 0.6,
        "assign": 0.35,
        "pass": 0.4,
        "play": 0.6,
        "trick": 1.25,
        "comm": 0.8,
        "task": 0.9,
        "passed": 1.1,
        "start": 0.9,
        "end": 1.0,
    }
    return sum(seconds.get(ev["kind"], 0.0) for ev in events)


def catalogue() -> dict[str, Any]:
    """Static game data the client needs (served once)."""
    return {
        "bots": bots_public(),
        "tasks": [t.public() for t in TASKS],
        "missions": [mission(i).public() for i in range(1, STORY_TILES + 1)],
        "suits": list(SUIT_NAMES),
        "colors": list(SEAT_COLORS),
        "min_seats": MIN_SEATS,
        "max_seats": MAX_SEATS,
        "last_story": LAST_STORY,
        "epilogue_from": EPILOGUE_FROM,
        "bot_speeds": list(BOT_SPEEDS),
        "reactions": list(Room.REACTIONS),
        "comm_window": COMM_WINDOW,
    }


class Room(Table):
    MAX_SEATS = MAX_SEATS
    REACTIONS = ("👍", "😂", "😱", "😡", "🎉", "🤔", "😭", "🔥", "👏", "🐙")

    def __init__(
        self, room_id: str, delay_scale: float = 1.0, seed: int | None = None, logbook: Logbook | None = None
    ) -> None:
        super().__init__(room_id, delay_scale, seed)
        self.logbook = logbook or Logbook()
        self.settings = Settings(mission=self.logbook.next_mission())
        self.campaign = Campaign(self.rng.randrange(2**63))
        self.attempt: Attempt | None = None
        self.game_no = 0  # attempts started at this table
        self.busy_until = 0.0  # browsers are animating until then
        self._autopilot = Navigator(self.rng.randrange(2**31), samples=14, estimate=6)
        # what the table remembers about the mission being played, across attempts
        self.cur_mission: int | None = None
        self.tries = 0  # attempts that failed (and count)
        self.distress_used = False
        self.last_tasks: list[Any] | None = None
        self._skip: set[tuple[Any, ...]] = set()  # positions where a bot had nothing to do
        # real time and the pause for sonar messages
        self.clock_end: float | None = None
        self.gate_until = 0.0
        self.holds: dict[int, float] = {}
        self.comm_done: set[int] = set()
        self.result: dict[str, Any] | None = None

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
        if self.attempt is not None and self.status != "lobby":
            parts.append(f"mission {self.attempt.mission.number}")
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
            "retry",
            "next",
            "to_lobby",
            "autoplay",
            "shuffle",
            "new_logbook",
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
            case "start":
                self.start()
            case "retry":
                self.retry(msg.get("tasks") == "new", msg.get("count") is not False)
            case "next":
                self.next_mission()
            case "to_lobby":
                self._to_lobby()
            case "new_logbook":
                self._require_lobby()
                self.logbook.clear()
                self.cur_mission = None
                self.settings.mission = 1
                self._say("A new logbook is started")
                self._emit({"kind": "lobby"})
            case "action":
                self._human_action(member, msg.get("action"))
            case "comm_hold":
                self._comm_hold(member, True)
            case "comm_release":
                self._comm_hold(member, False)
            case "comm_done":
                self._comm_declined(member)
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
        self._sync_auto()
        self._emit({"kind": "presence"})

    # ------------------------------------------------------------------ the mission
    def _auto_seats(self) -> set[int]:
        return {i for i, s in enumerate(self.seats) if s.is_bot or s.autoplay}

    def _sync_auto(self) -> None:
        a = self.attempt
        if a is not None and a.phase != OVER:
            events = a.set_auto(self._auto_seats())
            if events:
                self._after(events)

    def start(self) -> None:
        if self.status != "lobby":
            raise RoomError("A mission is already running")
        n = len(self.seats)
        if not MIN_SEATS <= n <= MAX_SEATS:
            raise RoomError(f"The crew needs {MIN_SEATS} to {MAX_SEATS} members: add bots to fill the seats")
        if all(s.is_bot for s in self.seats):
            raise RoomError("At least one human has to be aboard")
        self._begin(same_tasks=False)

    def retry(self, new_tasks: bool, count: bool) -> None:
        if self.status != "over" or self.result is None or self.result["won"]:
            raise RoomError("Nothing to retry")
        if not count and self.attempt is not None and self.attempt.mission.count_attempts:
            self.tries = max(0, self.tries - 1)
        self._begin(same_tasks=not new_tasks)

    def next_mission(self) -> None:
        if self.status != "over" or self.result is None or not self.result["won"]:
            raise RoomError("Accomplish this mission first")
        self.status = "lobby"
        self.attempt = None
        self._begin(same_tasks=False)

    def _begin(self, same_tasks: bool) -> None:
        m = mission(self.settings.mission)
        if self.cur_mission != m.number:
            self.tries, self.distress_used, self.last_tasks = 0, False, None
        self.cur_mission = m.number
        n = len(self.seats)
        for seat in self.seats:
            seat.agent = REGISTRY[seat.bot].make(self.rng.randrange(2**31)) if seat.bot else None
        timed = self.settings.timed and m.timed is not None
        tasks = self.last_tasks if same_tasks and self.last_tasks is not None else None
        self.attempt = self.campaign.attempt(
            m, n, timed=timed, tasks=tasks, distress_active=self.distress_used, auto=self._auto_seats()
        )
        self.last_tasks = self.attempt.tasks
        self.game_no += 1
        self.status = "playing"
        self.result = None
        self._skip.clear()
        self.clock_end = None
        self.gate_until = 0.0
        self.holds.clear()
        self.comm_done.clear()
        self.busy_until = time.monotonic() + (1.9 + 0.1 * n) * self.delay_scale
        label = f"Mission {m.number}" + (f", attempt {self.tries + 1}" if m.count_attempts else "")
        log.info("table %s: %s started: %s", self.id, label, self._lineup())
        self._say(f"🌊 {label} · {self._lineup()}")
        self._say(f"{self._name(self.attempt.captain)} holds the 4 submarine: captain.", self.attempt.captain)
        self._emit({"kind": "attempt_start", "events": [{"kind": "deal"}]})

    def _to_lobby(self) -> None:
        if self.status == "lobby":
            return
        self.status = "lobby"
        self.attempt = None
        self.result = None
        self.clock_end = None
        for seat in self.seats:
            seat.agent = None
            seat.autoplay = False
        for member in self.members.values():
            if member.connections and self.seat_of(member.id) is None and len(self.seats) < MAX_SEATS:
                self.seats.append(Seat(name=member.name, member_id=member.id))
        self._say("Back to the mission lobby")
        self._emit({"kind": "lobby"})

    def _attempt(self) -> Attempt:
        if self.attempt is None or self.status != "playing":
            raise RoomError("No mission in progress")
        return self.attempt

    def _human_action(self, member: Member, data: object) -> None:
        seat = self.seat_of(member.id)
        if seat is None:
            raise RoomError("You are watching this mission")
        self._attempt()
        if not isinstance(data, dict):
            raise RoomError("Not an action")
        if self.seats[seat].autoplay:
            self.seats[seat].autoplay = False
            self._sync_auto()
        self._apply(seat, data)

    def _gate_open(self) -> bool:
        """Is the pause for sonar messages between tricks still running?"""
        now = time.monotonic()
        return now < self.gate_until or any(until > now for until in self.holds.values())

    def _apply(self, seat: int, action: dict[str, Any], gated: bool = True) -> None:
        a = self._attempt()
        if gated and action.get("type") == "play" and not a.play.cur and self._gate_open() and a.phase == PLAY:
            raise RoomError("The crew may still send a sonar message: wait a moment")
        try:
            events = a.apply(seat, action)
        except IllegalMove as e:
            raise RoomError(str(e)) from None
        if action.get("type") == "comm":
            self.holds.pop(seat, None)
        self._after(events)

    def _after(self, events: list[dict[str, Any]]) -> None:
        a = self.attempt
        assert a is not None
        for ev in events:
            self._narrate(ev)
            if ev["kind"] == "start" and a.timed and a.seconds:
                self.clock_end = max(self.busy_until, time.monotonic()) + a.seconds + 0.9 * self.delay_scale
        self.busy_until = max(self.busy_until, time.monotonic()) + event_seconds(events) * self.delay_scale
        if any(ev["kind"] in ("trick",) for ev in events) and a.phase == PLAY:
            self._open_gate()
        if a.phase == OVER and self.status == "playing":
            self._finished(a)
        self._emit({"kind": "move", "events": events})

    def _open_gate(self) -> None:
        """After a trick: a short pause in which anybody who still can may send a sonar message."""
        a = self.attempt
        if a is None:
            return
        wants = any(s not in self.comm_done and s not in a.auto and a.can_comm(s) for s in range(a.n))
        self.gate_until = (max(self.busy_until, time.monotonic()) + COMM_WINDOW * self.delay_scale) if wants else 0.0

    def _comm_hold(self, member: Member, on: bool) -> None:
        a = self._attempt()
        seat = self.seat_of(member.id)
        if seat is None:
            raise RoomError("You are watching this mission")
        if not on:
            self.holds.pop(seat, None)
        elif a.can_comm(seat):
            self.holds[seat] = time.monotonic() + HOLD
        else:
            raise RoomError("You cannot send a sonar message now")
        self._emit({"kind": "presence"})

    def _comm_declined(self, member: Member) -> None:
        self._attempt()
        seat = self.seat_of(member.id)
        if seat is None:
            raise RoomError("You are watching this mission")
        self.comm_done.add(seat)
        self.holds.pop(seat, None)
        self._emit({"kind": "presence"})

    def _finished(self, a: Attempt) -> None:
        res = a.result or {}
        m = a.mission
        self.clock_end = None
        self.holds.clear()
        self.gate_until = 0.0
        if a.distress_active:
            self.distress_used = True
        info = dict(res)
        if res.get("won"):
            attempts = self.tries + 1 + (1 if self.distress_used else 0)
            self.logbook.record(m.number, attempts, self.distress_used)
            info.update(attempts=attempts if m.count_attempts else None, distress=self.distress_used)
            info["next"] = m.number + 1
            self._say(f"🎉 Mission {m.number} accomplished!" + (f" Attempts: {attempts}" if m.count_attempts else ""))
            self.tries, self.distress_used, self.last_tasks = 0, False, None
            self.cur_mission = None
            self.settings.mission = m.number + 1
        else:
            if m.count_attempts:
                self.tries += 1
            info.update(attempts=self.tries if m.count_attempts else None, distress=self.distress_used)
            self._say(f"💥 Mission failed: {res.get('reason', '')}")
        self.result = info
        self.status = "over"

    # ------------------------------------------------------------------ narration
    def _name(self, seat: int | None) -> str:
        return self.seats[seat].name if seat is not None and 0 <= seat < len(self.seats) else "?"

    def _narrate(self, ev: dict[str, Any]) -> None:
        a = self.attempt
        assert a is not None
        k = ev["kind"]
        if k == "take":
            self._say(f"{self._name(ev['seat'])} takes “{BY_ID[ev['task']].text}”", ev["seat"])
        elif k == "pass":
            self._say(f"{self._name(ev['seat'])} passes", ev["seat"])
        elif k == "assign" and a.sel.mode == "free":
            who = "back to the table" if ev["seat"] is None else self._name(ev["seat"])
            self._say(
                f"“{BY_ID[ev['task']].text}” goes {who}"
                if ev["seat"] is None
                else f"{who} takes “{BY_ID[ev['task']].text}”"
            )
        elif k == "answer":
            word = "Yes" if ev["yes"] else "No"
            self._say(f"{self._name(ev['seat'])}: {word}" + (" (no choice left)" if ev["forced"] else ""), ev["seat"])
        elif k == "offer":
            self._say(f"{self._name(ev['seat'])} offers all tasks to {self._name(ev['target'])}")
        elif k == "accept":
            self._say(f"{self._name(ev['seat'])} {'accepts' if ev['yes'] else 'declines'}")
        elif k == "keep":
            self._say(f"{self._name(ev['seat'])} keeps all the tasks", ev["seat"])
        elif k == "tasks_done":
            self._say("All tasks are divided")
        elif k == "distress":
            if ev["direction"] == "none":
                self._say("No cards are passed")
            else:
                self._say(f"🛟 Distress signal: everybody passes a card to the {ev['direction']}")
        elif k == "comm":
            what = POS_TEXT.get(ev["pos"] or "", "")
            suit = SUIT_NAMES[ev["card"] // 9] if ev["card"] < 36 else "submarine"
            msg = f"📡 {self._name(ev['seat'])} sends {card_name(ev['card'])}"
            if a.comm_mode == ms.CURRENTS:
                msg += " (the currents garble the position)"
            else:
                msg += f": their {what} {suit} card"
            self._say(msg, ev["seat"])
        elif k == "start":
            self._say(f"{self._name(ev['leader'])} opens the first trick", ev["leader"])
        elif k == "trick":
            self._say(f"Trick {ev['idx'] + 1}: {self._name(ev['winner'])} wins", ev["winner"])
        elif k == "task":
            task = BY_ID[ev["task"]]
            mark = "✅" if ev["status"] == "done" else "❌"
            self._say(f"{mark} {self._name(ev['seat'])}: {task.text}", ev["seat"])

    # ------------------------------------------------------------------ automation
    def _delay(self, base: float) -> float:
        return base * BOT_SPEEDS[self.settings.bot_speed]

    def _agent(self, seat: int) -> Navigator:
        s = self.seats[seat]
        return s.agent if s.is_bot and s.agent is not None else self._autopilot

    def _bot_delay(self, a: Attempt) -> float:
        return {"assign": 1.5, "pass": 1.3, "prep": 1.1, "play": 1.0}.get(a.phase, 1.0)

    def _time_up(self) -> None:
        a = self._attempt()
        events = a.fail("The time ran out.")
        self._after(events)

    def plan(self) -> Plan | None:
        if self.status != "playing" or self.attempt is None:
            return None
        a = self.attempt
        if a.phase != OVER and a.auto != self._auto_seats():  # a seat was put on (or taken off) the autopilot
            self._sync_auto()
        now = time.monotonic()
        best: Plan | None = None
        if self.clock_end is not None:
            best = (max(0.0, self.clock_end - now), self._time_up)
        seats = [a.play.current] if a.phase == PLAY else sorted(a.auto)
        for seat in seats:
            if seat not in a.auto:
                continue
            view = a.view(seat)
            agent = self._agent(seat)
            if not agent.has_move(view, seat):
                continue
            key = ("bot", self.game_no, len(a.log), seat)
            if key in self._skip:
                continue
            wait = self._wait(key, self._delay(self._bot_delay(a)))
            wait = max(wait, self.busy_until - now)
            if a.phase == PLAY and not a.play.cur:
                wait = max(wait, self.gate_until - now, *(until - now for until in self.holds.values()), 0.0)
            if best is None or wait < best[0]:
                best = (wait, lambda s=seat: self._auto_step(s))
            break
        return best

    def _auto_step(self, seat: int) -> None:
        a = self._attempt()
        view = a.view(seat)
        agent = self._agent(seat)
        action = self.think(("bot", self.game_no, len(a.log), seat), lambda: agent.act(view, seat))
        if action is None:
            self._skip.add(("bot", self.game_no, len(a.log), seat))  # nothing to do after all: don't ask again
            return
        self._apply(seat, action, gated=False)

    def step_bots(self, limit: int = 100_000) -> None:
        """Play all pending automatic steps right away (tests and scripted demos)."""
        scale = self.delay_scale
        self.delay_scale = 0.0
        try:
            for _ in range(limit):
                if self.status != "playing" or self.attempt is None:
                    return
                self._due = None
                self.busy_until = 0.0
                self.gate_until = 0.0
                self.holds.clear()
                plan = self.plan()
                if plan is None or (self.clock_end is not None and plan[1] == self._time_up):
                    return
                plan[1]()
        finally:
            self.delay_scale = scale

    def _refresh_deadline(self) -> None:
        pass

    # ------------------------------------------------------------------ output
    def state_for(self, member_id: str, event: dict[str, Any] | None = None) -> dict[str, Any]:
        you = self.seat_of(member_id)
        a = self.attempt
        seats = []
        for i, s in enumerate(self.seats):
            member = self.members.get(s.member_id or "")
            seats.append(
                {
                    "seat": i,
                    "name": s.name,
                    "member": s.member_id,
                    "bot": s.bot,
                    "color": SEAT_COLORS[i],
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
        if event is not None and a is not None and "events" in event:
            event = {**event, "events": [e for e in (a.event_for(ev, you) for ev in event["events"]) if e is not None]}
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
            "lobby": {"logbook": self.logbook.public(), "next": self.logbook.next_mission(), "tries": self.tries},
            "mission": mission(self.settings.mission).public(),
            "game": self._game_state(you),
        }

    def _game_state(self, you: int | None) -> dict[str, Any] | None:
        a = self.attempt
        if a is None or self.status == "lobby":
            return None
        now = time.monotonic()
        state = a.view(you)
        state.update(
            mission_info=a.mission.public(),
            attempt_no=self.tries + (0 if self.status == "over" else 1),
            tries=self.tries,
            distress_used=self.distress_used or a.distress_active,
            comm_done=sorted(self.comm_done),
            gate=max(0.0, round(self.gate_until - now, 2)),
            holds=sorted(s for s, until in self.holds.items() if until > now),
        )
        if self.clock_end is not None and a.phase != OVER:
            state["time_left"] = round(max(0.0, self.clock_end - now), 2)
        state["result"] = self.result
        return state


__all__ = ["ASSIGN", "MAX_SEATS", "MIN_SEATS", "PREP", "Mission", "Room", "RoomError", "bots_public", "catalogue"]
