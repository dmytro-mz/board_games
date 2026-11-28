"""A Catan table: members, three or four seats (humans or bots), lobby settings and the game.

All mutations are synchronous and run on the event loop thread. Every change is pushed to each listener as a full
per-viewer snapshot (`state_for`) tagged with the events that caused it, so clients can animate them. Hidden
information (hands, development cards, the card a robber steals, the card a player buys) only goes to its owner
until the game is over. Bots, timeouts and the autopilot run from `plan()`, driven by `Table.drive()`.
"""

from __future__ import annotations

import dataclasses
import logging
import time
from dataclasses import dataclass
from typing import Any

from boardgames.table import MAX_NAME, Member, Plan, RoomError, Table, clean_text
from catan.bots import REGISTRY, HeuristicBot, Style
from catan.game.board import LAYOUT_CHOICES, RESOURCES, public_board
from catan.game.engine import (
    COSTS,
    DEV_COUNTS,
    PIECES,
    WIN_POINTS,
    Event,
    Game,
    IllegalMove,
    Phase,
    wonder_cost,
)
from catan.game.scenarios import SCENARIO_KEYS, SCENARIOS, WONDER_INFO, WONDER_LEVELS

log = logging.getLogger(__name__)

MAX_SEATS = 4
MIN_SEATS = 3
BOT_SPEEDS = {"slow": 1.7, "normal": 1.0, "fast": 0.45}
TURN_TIMERS = (0, 60, 90, 120, 180)
PLAYER_COLORS = ("red", "blue", "orange", "white")
OFFER_WAIT = 9.0  # seconds a bot's offer stays open for humans to answer
ICON = {"wood": "🌲", "brick": "🧱", "sheep": "🐑", "straw": "🌾", "stone": "🪨"}
TERRAIN_NAME = {
    "forest": "a forest",
    "hills": "hills",
    "pasture": "a pasture",
    "fields": "fields",
    "mountains": "mountains",
    "desert": "a desert",
    "gold": "a gold field",
}
DEV_NAMES = {
    "knight": "Knight",
    "victory": "Victory Point",
    "road_building": "Road Building",
    "plenty": "Year of Plenty",
    "monopoly": "Monopoly",
}
LAYOUT_INFO = {
    "beginner": {
        "name": "Starting set-up for beginners",
        "blurb": "A fixed, balanced island. Everyone starts with two settlements and two roads already placed.",
    },
    "variable": {
        "name": "Variable",
        "blurb": "Terrain, numbers and harbours are shuffled. Players place their first settlements in turn.",
    },
}


EXPANSIONS = ("none", "seafarers")
SETUPS = ("fixed", "variable")


@dataclass
class Settings:
    layout: str = "variable"
    turn_timer: int = 0  # seconds per human decision, 0 = off
    bot_speed: str = "normal"
    expansion: str = "none"  # "seafarers": play one of its scenarios instead of the base island
    scenario: str = "new_shores"
    setup: str = "fixed"  # a scenario's printed map, or its variable set-up

    def update(self, changes: dict[str, Any]) -> None:
        """All or nothing: an invalid entry leaves every setting unchanged."""
        trial = dataclasses.replace(self)
        for key, value in changes.items():
            if key == "layout" and value in LAYOUT_CHOICES:
                trial.layout = str(value)
            elif key == "turn_timer" and value in TURN_TIMERS and not isinstance(value, bool):
                trial.turn_timer = int(value)
            elif key == "bot_speed" and value in BOT_SPEEDS:
                trial.bot_speed = str(value)
            elif key == "expansion" and value in EXPANSIONS:
                trial.expansion = str(value)
            elif key == "scenario" and value in SCENARIO_KEYS:
                trial.scenario = str(value)
            elif key == "setup" and value in SETUPS:
                trial.setup = str(value)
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


def bots_public() -> list[dict[str, Any]]:
    return [{"key": b.key, "label": b.label, "stars": b.stars, "description": b.description} for b in REGISTRY.values()]


def _cards_text(cards: dict[str, int]) -> str:
    return " ".join(f"{n}{ICON[r]}" if n > 1 else ICON[r] for r, n in cards.items() if n) or "nothing"


class Room(Table):
    MAX_SEATS = MAX_SEATS

    def __init__(self, room_id: str, delay_scale: float = 1.0, seed: int | None = None) -> None:
        super().__init__(room_id, delay_scale, seed)
        self.settings = Settings()
        self.game: Game | None = None
        self.game_no = 0
        self._autopilot = HeuristicBot(self.rng.randrange(2**31), Style(noise=0.05, max_offers=0))
        self._timed_out: set[tuple[int, int, int]] = set()  # (game_no, turn, seat): the autopilot finishes it
        self._offer_at = 0.0  # when the open offer was made (a bot's offer waits OFFER_WAIT for answers)
        self.last: dict[str, Any] | None = None  # the last build, for the board highlight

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
            raise RoomError("Three or four players are needed: invite friends or add bots")
        for seat in self.seats:
            seat.agent = REGISTRY[seat.bot].make(self.rng.randrange(2**31)) if seat.bot else None
            seat.autoplay = False
        sc = self.scenario
        seed = self.rng.randrange(2**63)
        if sc is None:
            self.game = Game(n, self.settings.layout, seed=seed)
            where = f"a {LAYOUT_INFO[self.settings.layout]['name'].lower()} island"
        else:
            variable = self.settings.setup == "variable" and sc.variant is not None
            self.game = Game(n, seed=seed, scenario=sc.key, variable=variable)
            where = f"Seafarers · {sc.name}{' (variable set-up)' if variable else ''}"
        self.game_no += 1
        self.status = "playing"
        self._timed_out = set()
        self.last = None
        log.info("table %s: game %d started (%s) with %s", self.id, self.game_no, where, self._lineup())
        self._say(f"⛵ Game {self.game_no}, {where}: {self._lineup()}")
        win = self.win_points
        if sc is not None and sc.key == "pirate_islands":
            goal = f"Take your pirate fortress and reach {win} points to win."
        elif sc is not None and sc.key == "wonders":
            goal = f"Finish your wonder, or reach {win} points with the highest wonder, to win."
        else:
            goal = f"{win} points win."
        if self.game.phase == Phase.ROLL:
            self._say(f"Everyone's first settlements stand. {self.seats[0].name} rolls first. {goal}", 0)
        else:
            self._say(f"Place your first settlement and road. {self.seats[0].name} begins. {goal}", 0)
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

    @property
    def scenario(self) -> Any:
        """The Seafarers scenario chosen in the lobby (None: the base game)."""
        return SCENARIOS[self.settings.scenario] if self.settings.expansion == "seafarers" else None

    @property
    def win_points(self) -> int:
        game = self.game
        rules = game.rules if game is not None and self.status != "lobby" else self.scenario
        return rules.win if rules is not None else WIN_POINTS

    def _is_auto(self, seat: int) -> bool:
        s = self.seats[seat]
        if s.is_bot or s.autoplay:
            return True
        game = self.game
        return game is not None and (self.game_no, game.turn, seat) in self._timed_out

    def _agent(self, seat: int) -> Any:
        s = self.seats[seat]
        return s.agent if s.is_bot and s.agent is not None else self._autopilot

    def _human_action(self, member: Member, data: object) -> None:
        seat = self.seat_of(member.id)
        if seat is None:
            raise RoomError("You are watching this game")
        self._game()
        if self.seats[seat].autoplay:
            self.seats[seat].autoplay = False
        self._apply(seat, data)

    def _apply(self, seat: int, action: object) -> None:
        game = self._game()
        offer_before = game.offer.id if game.offer else None
        try:
            events = game.step(seat, action)
        except IllegalMove as e:
            raise RoomError(str(e)) from None
        if game.offer is not None and game.offer.id != offer_before:
            self._offer_at = time.monotonic()
        for ev in events:
            self._narrate(ev)
            if ev["kind"] == "build":
                self.last = {k: ev[k] for k in ("seat", "piece", "vertex", "edge") if k in ev}
        if game.over:
            self.status = "game_over"
            self._end_game()
        self._emit({"kind": "move", "seat": seat, "events": events})

    # ------------------------------------------------------------------ narration
    def _name(self, seat: int | None) -> str:
        return self.seats[seat].name if seat is not None and 0 <= seat < len(self.seats) else "?"

    def _narrate(self, ev: Event) -> None:
        seat = ev.get("seat")
        name = self._name(seat)
        match ev["kind"]:
            case "roll":
                self._say(f"🎲 {name} rolls {ev['total']} ({ev['dice'][0]} + {ev['dice'][1]})", seat)
            case "produce":
                if not ev["gains"] and not ev.get("gold") and not ev.get("cloth"):
                    self._say("Nobody collects anything")
                for s, cards in ev["gains"].items():
                    self._say(f"{self._name(int(s))} collects {_cards_text(cards)}", int(s))
                for s, n in ev.get("cloth", {}).items():
                    self._say(f"🧵 {self._name(int(s))} gets {n} cloth", int(s))
                if ev["short"]:
                    self._say(f"The bank ran short of {', '.join(ev['short'])}")
            case "must_gold":
                who = ", ".join(f"{self._name(int(s))} ({n})" for s, n in ev["seats"].items())
                self._say(f"✨ Gold! Free choice of resources for {who}")
            case "gold":
                self._say(f"✨ {name} takes {_cards_text(ev['cards'])}", seat)
            case "pirate":
                if ev["hex"] is None:
                    self._say("🏴‍☠️ Every fortress has fallen: the pirate fleet sails away")
                else:
                    self._say(f"🏴‍☠️ {name} moves the pirate", seat)
            case "move_ship":
                self._say(f"⛵ {name} moves a ship", seat)
            case "discover":
                what = "open sea" if ev["terrain"] == "sea" else TERRAIN_NAME.get(ev["terrain"], ev["terrain"])
                got = f" and takes {_cards_text(ev['income'])}" if ev.get("income") else ""
                self._say(f"🌫 {name} sails into the fog and finds {what}{got}", seat)
            case "bonus":
                self._say(f"🏝 {name} settles a new island: +{ev['points']}", seat)
            case "token":
                text = {"vp": "a victory point token (+1)", "dev": "a development card", "harbor": "a harbour"}
                self._say(f"🎁 {name}'s ship picks up {text[ev['what']]}", seat)
            case "harbor":
                kind = "3:1" if ev["harbor"] == "any" else f"2:1 {ICON[ev['harbor']]}"
                self._say(f"⚓ {name} builds a {kind} harbour", seat)
            case "village":
                extra = " and takes 1 cloth" if ev["cloth"] else ""
                self._say(f"🧵 {name} opens trade with a village{extra}", seat)
            case "fleet":
                n = ev["strength"]
                self._say(f"🏴‍☠️ The pirate fleet sails {n} hex{'es' * (n != 1)} on (strength {n})")
                for a in ev["attacks"]:
                    who = self._name(a["seat"])
                    if a["result"] == "lost":
                        self._say(f"🏴‍☠️ The pirates raid {who}: {_cards_text(a['cards'])} lost", a["seat"])
                    elif a["result"] == "won":
                        self._say(f"⚓ {who}'s {a['warships']} warships drive the pirates off", a["seat"])
                    else:
                        self._say(f"⚓ {who} holds the pirates off", a["seat"])
            case "warship":
                self._say(f"⚔️ {name} arms a warship", seat)
            case "fortress":
                if ev["result"] == "won":
                    if ev.get("captured"):
                        self._say(f"🏰 {name} storms the pirate fortress and takes it!", seat)
                    else:
                        self._say(f"🏰 {name} wins at the fortress (die {ev['die']}): {ev['lairs']} lairs left", seat)
                else:
                    n = len(ev["removed"])
                    self._say(f"🏰 {name} is beaten back (die {ev['die']}) and loses {n} ship{'s' * (n != 1)}", seat)
            case "wonder":
                info = WONDER_INFO[ev["wonder"]]
                if ev["level"] == 0:
                    self._say(f"🏛 {name} claims the {info['name']}", seat)
                else:
                    self._say(f"🏛 {name} builds level {ev['level']} of the {info['name']}", seat)
            case "must_discard":
                who = ", ".join(f"{self._name(int(s))} ({n})" for s, n in ev["seats"].items())
                self._say(f"🦹 A seven! Hands over seven cards discard half: {who}")
            case "discard":
                self._say(f"{name} discards {_cards_text(ev['cards'])}", seat)
            case "robber":
                self._say(f"🦹 {name} moves the robber", seat)
            case "steal":
                self._say(f"{name} steals a card from {self._name(ev['victim'])}", seat)
            case "build":
                what = {"road": "a road", "settlement": "a settlement", "city": "a city", "ship": "a ship"}[ev["piece"]]
                extra = f" and collects {_cards_text(ev['income'])}" if ev.get("income") else ""
                self._say(f"🔨 {name} builds {what}{extra}", seat)
            case "longest":
                if ev["seat"] is None:
                    self._say("🛤 The Longest Road is set aside")
                else:
                    self._say(f"🛤 {name} now holds the Longest Road ({ev['length'][ev['seat']]})", ev["seat"])
            case "army":
                self._say(f"⚔️ {name} now holds the Largest Army ({ev['knights']} knights)", seat)
            case "buy":
                self._say(f"📜 {name} buys a development card", seat)
            case "dev":
                card = DEV_NAMES[ev["card"]]
                if ev["card"] == "monopoly":
                    got = sum(ev["taken"].values())
                    self._say(f"📜 {name} plays Monopoly on {ICON[ev['resource']]} and takes {got}", seat)
                elif ev["card"] == "plenty":
                    self._say(f"📜 {name} plays Year of Plenty: {_cards_text(ev['cards'])}", seat)
                else:
                    self._say(f"📜 {name} plays {card}", seat)
            case "bank":
                self._say(f"🏦 {name} trades {ev['count']}{ICON[ev['give']]} for {ICON[ev['get']]}", seat)
            case "offer":
                self._say(f"🤝 {name} offers {_cards_text(ev['give'])} for {_cards_text(ev['get'])}", seat)
            case "trade":
                self._say(
                    f"🤝 {name} trades {_cards_text(ev['give'])} with {self._name(ev['with'])} for "
                    f"{_cards_text(ev['get'])}",
                    seat,
                )
            case "turn":
                pass
            case "game_over":
                pass

    def _end_game(self) -> None:
        game = self.game
        assert game is not None and game.result is not None
        res = game.result
        scores = ", ".join(f"{s.name} {p}" for s, p in zip(self.seats, res.points, strict=True))
        log.info("table %s: game %d won by %s (%s)", self.id, self.game_no, self._name(res.winner), scores)
        game_key = game.key
        if game_key == "wonders" and game.wonder_level[res.winner] >= WONDER_LEVELS:
            self._say(f"🏆 {self._name(res.winner)} finishes their wonder and wins! {scores}", res.winner)
        else:
            self._say(
                f"🏆 {self._name(res.winner)} reaches {res.points[res.winner]} points and wins! {scores}", res.winner
            )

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
            if seat == game.current and game.phase == Phase.MAIN:
                self._apply(seat, {"type": "end"})  # never get stuck on a bot's mistake
            else:
                raise

    def plan(self) -> Plan | None:
        if self.status != "playing" or self.game is None:
            return None
        game = self.game
        now = time.monotonic()
        key = (self.game_no, game.moves)
        if game.phase in (Phase.DISCARD, Phase.GOLD):
            for seat in game.waiting_on():
                if self._is_auto(seat):
                    return self._wait(("discard", *key, seat), self._delay(0.9)), lambda s=seat: self._auto_step(s)
        elif game.offer is not None and game.phase == Phase.MAIN:
            offer = game.offer
            pending = [s for s in range(game.n) if s != offer.seat and s not in offer.answers]
            for seat in pending:
                if self._is_auto(seat):
                    return self._wait(("answer", *key, seat), self._delay(0.8)), lambda s=seat: self._auto_step(s)
            if self._is_auto(offer.seat):
                wait = 0.0 if not pending else max(0.0, self._offer_at + OFFER_WAIT * self.delay_scale - now)
                if not pending:
                    wait = self._wait(("close", *key), self._delay(0.7))
                return wait, lambda s=offer.seat: self._auto_step(s)
        elif self._is_auto(game.current):
            base = {
                Phase.SETUP_SETTLEMENT: 1.1,
                Phase.SETUP_ROAD: 0.7,
                Phase.ROLL: 0.9,
                Phase.ROBBER: 1.2,
                Phase.ROAD_BUILDING: 0.8,
                Phase.HARBOR: 0.9,
            }.get(game.phase, 0.9)
            return self._wait(("move", *key), self._delay(base)), lambda s=game.current: self._auto_step(s)
        if self._deadline is not None:
            return max(0.0, self._deadline[1] - now), self._timeout
        return None

    def step_bots(self, limit: int = 100_000) -> None:
        """Play all pending automatic steps right away (tests and scripted demos)."""
        scale = self.delay_scale
        self.delay_scale = 0.0
        try:
            for _ in range(limit):
                plan = self.plan()
                if plan is None or (plan[1] == self._timeout):
                    return
                self._due = None
                plan[1]()
        finally:
            self.delay_scale = scale

    def _human_waits(self) -> list[int]:
        game = self.game
        if game is None or self.status != "playing":
            return []
        seats = [s for s in game.waiting_on() if not self._is_auto(s)]
        if game.offer is not None and game.phase == Phase.MAIN:
            seats += [
                s
                for s in range(game.n)
                if s != game.offer.seat and s not in game.offer.answers and not self._is_auto(s)
            ]
        return sorted(set(seats))

    def _refresh_deadline(self) -> None:
        timer = self.settings.turn_timer
        game = self.game
        waits = self._human_waits()
        if not timer or not waits or game is None:
            self._deadline = None
            return
        group = game.phase.value if game.phase in (Phase.ROLL, Phase.DISCARD, Phase.GOLD) else "act"
        many = group in ("discard", "gold")
        key = (self.game_no, game.turn, game.setup_step, group, tuple(waits) if many else waits[0])
        if self._deadline is None or self._deadline[0] != key:
            self._deadline = (key, time.monotonic() + timer)

    def _timeout(self) -> None:
        game = self._game()
        self._deadline = None
        for seat in self._human_waits():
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
        if event is not None and event.get("kind") == "move":
            event = {**event, "events": [self._filter_event(e, you) for e in event["events"]]}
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

    def _filter_event(self, ev: Event, you: int | None) -> Event:
        if self.status == "game_over":
            return ev
        if ev["kind"] in ("buy", "token") and ev["seat"] != you and "card" in ev:
            return {**ev, "card": None}
        if ev["kind"] == "steal" and you not in (ev["seat"], ev["victim"]):
            return {**ev, "resource": None}
        return ev

    def _game_state(self, you: int | None) -> dict[str, Any] | None:
        game = self.game
        if game is None:
            return None
        over = game.over
        players = []
        for s, p in enumerate(game.players):
            players.append(
                {
                    "cards": p.cards,
                    "devs": len(p.devs),
                    "knights": p.knights,
                    "played": list(p.played),
                    "points": game.points(s) if over else game.public_points(s),
                    "pieces": dict(p.pieces),
                    "road": game.lengths[s],
                }
            )
            if game.sea:
                players[-1].update(
                    {
                        "islands": game.rules.bonus * len(game.claimed[s]) if game.rules else 0,
                        "tokens": game.vp_tokens[s],
                        "cloth": game.cloth[s],
                        "warships": sum(1 for e in game.warships if game.ships.get(e) == s),
                        "wonder": game.wonder_of[s],
                        "level": game.wonder_level[s],
                        "captured": game.captured[s],
                        "held": list(game.held[s]),
                    }
                )
        state: dict[str, Any] = {
            "layout": game.layout.public(),
            "phase": game.phase.value,
            "current": None if over else game.current,
            "turn": game.turn,
            "dice": list(game.dice) if game.dice else None,
            "robber": game.robber,
            "buildings": [[v, s, k] for v, (s, k) in sorted(game.buildings.items())],
            "roads": [[e, s] for e, s in sorted(game.roads.items())],
            "bank": list(game.bank),
            "deck": len(game.deck),
            "players": players,
            "longest": game.longest,
            "army": game.army,
            "discards": {str(s): n for s, n in game.discards.items()},
            "offer": game.offer.public() if game.offer else None,
            "offer_wait": round(max(0.0, self._offer_at + OFFER_WAIT * self.delay_scale - time.monotonic()), 1)
            if game.offer is not None and self._is_auto(game.offer.seat)
            else None,
            "free_roads": game.free_roads,
            "setup_vertex": game.setup_vertex,
            "last": self.last,
            "win": self.win_points,
            "me": self._my_state(game, you) if you is not None else None,
            "result": self._result(game) if over else None,
            "time_left": None,
        }
        if game.sea:
            state.update(self._sea_state(game))
        if self._deadline is not None:
            state["time_left"] = round(max(0.0, self._deadline[1] - time.monotonic()), 2)
            state["time_total"] = self.settings.turn_timer
        return state

    def _sea_state(self, game: Game) -> dict[str, Any]:
        """What Seafarers adds to the table: the current terrain (fog lifts), ships, the pirate and the scenario's
        own pieces."""
        sc = game.rules
        assert sc is not None
        return {
            "scenario": {"key": sc.key, "name": sc.name, "win": sc.win},
            "terrain": list(game.terrain),
            "number": list(game.number),
            "harbors": [[e, k] for e, k in sorted(game.harbors.items())],
            "ships": [[e, s, e in game.warships] for e, s in sorted(game.ships.items())],
            "pirate": game.pirate,
            "fog_left": len(game.fog_stack),
            "tokens": [[e, *t] for e, t in sorted(game.tokens.items())],
            "villages": [list(v) for v in game.villages],
            "trade": [sorted(t) for t in game.trade],
            "cloth_supply": game.cloth_supply,
            "fortress": {str(s): f for s, f in game.fortress.items()},
            "beachhead": game.beachhead,
            "path": game.path,
            "wonders": game.wonders,
            "gold": {str(s): game.gold_due(s) for s in game.gold},
        }

    def _my_state(self, game: Game, seat: int) -> dict[str, Any]:
        p = game.players[seat]
        acting = self.status == "playing" and not self._is_auto(seat)
        my_turn = acting and game.current == seat and game.phase != Phase.DISCARD
        me: dict[str, Any] = {
            "hand": {r: p.hand[i] for i, r in enumerate(RESOURCES)},
            "devs": [{"kind": d.kind, "new": d.bought >= game.turn} for d in p.devs],
            "points": game.points(seat),
            "rates": dict(zip(RESOURCES, game.rates(seat), strict=True)),
            "my_turn": my_turn,
            "discard": game.discards.get(seat, 0) if acting else 0,
            "answer": acting and game.offer is not None and game.offer.seat != seat and seat not in game.offer.answers,
            "settlements": [],
            "roads": [],
            "cities": [],
            "robber": {},
            "playable": [],
            "ships": [],
            "moves": {},
            "gold": game.gold_due(seat) if acting and seat in game.gold else 0,
            "harbors": [],
            "steal": [],
            "wonders": [],
            "build_wonder": False,
        }
        if not my_turn:
            return me
        ph = game.phase
        if ph == Phase.SETUP_SETTLEMENT:
            me["settlements"] = game.settlement_spots(seat, setup=True)
        elif ph == Phase.SETUP_ROAD:
            me["roads"] = game.road_spots(seat, game.setup_vertex)
            if game.sea and game.key != "pirate_islands":
                me["ships"] = game.ship_spots(seat, game.setup_vertex)
        elif ph == Phase.ROBBER:
            if game.key == "pirate_islands":
                me["steal"] = game.steal_targets(seat)
            else:
                me["robber"] = {str(h): v for h, v in game.robber_targets(seat).items()}
        elif ph == Phase.HARBOR:
            me["harbors"] = game.harbor_spots(seat)
        elif ph in (Phase.MAIN, Phase.ROAD_BUILDING):
            if p.pieces["road"]:
                me["roads"] = game.road_spots(seat)
            if p.pieces.get("ship"):
                me["ships"] = game.ship_spots(seat)
            if ph == Phase.MAIN:
                if p.pieces["settlement"]:
                    me["settlements"] = game.settlement_spots(seat)
                if p.pieces["city"]:
                    me["cities"] = game.city_spots(seat)
                me["moves"] = {str(e): game.ship_targets(seat, e) for e in game.movable_ships(seat)}
                me["moves"] = {k: v for k, v in me["moves"].items() if v}
                if game.key == "wonders":
                    pts = game.points(seat)
                    if game.wonder_of[seat] is None:
                        me["wonders"] = [
                            k for k in WONDER_INFO if k not in game.wonders and game.wonder_ready(seat, k, pts)
                        ]
                    else:
                        key = game.wonder_of[seat]
                        hand = p.hand
                        me["build_wonder"] = game.wonder_level[seat] < WONDER_LEVELS and all(
                            h >= c for h, c in zip(hand, wonder_cost(key), strict=True)
                        )
        if ph in (Phase.ROLL, Phase.MAIN):
            me["playable"] = sorted({k for k in DEV_COUNTS if game.can_play_dev(seat, k)})
        return me

    def _result(self, game: Game) -> dict[str, Any]:
        assert game.result is not None
        return {
            "winner": game.result.winner,
            "points": game.result.points,
            "detail": game.result.detail,
            "devs": [[d.kind for d in p.devs] for p in game.players],
        }


def catalogue() -> dict[str, Any]:
    """Static game data the client needs to draw and explain things (served once)."""
    return {
        "bots": bots_public(),
        "board": public_board(),
        "scenarios": [
            {
                "key": sc.key,
                "number": sc.number,
                "name": sc.name,
                "blurb": sc.blurb,
                "win": sc.win,
                "rules": list(sc.rules),
                "variable": sc.variant is not None,
            }
            for sc in SCENARIOS.values()
        ],
        "wonders": WONDER_INFO,
        "wonder_levels": WONDER_LEVELS,
        "layouts": [{"key": k, **LAYOUT_INFO[k]} for k in LAYOUT_CHOICES],
        "resources": list(RESOURCES),
        "costs": {k: dict(zip(RESOURCES, v, strict=True)) for k, v in COSTS.items()},
        "dev_counts": DEV_COUNTS,
        "dev_names": DEV_NAMES,
        "pieces": PIECES,
        "win_points": WIN_POINTS,
        "colors": list(PLAYER_COLORS),
        "max_seats": MAX_SEATS,
        "min_seats": MIN_SEATS,
        "turn_timers": list(TURN_TIMERS),
        "bot_speeds": list(BOT_SPEEDS),
        "reactions": list(Room.REACTIONS),
    }


__all__ = ["MAX_SEATS", "Room", "RoomError", "bots_public", "catalogue"]
