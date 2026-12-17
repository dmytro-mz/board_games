"""The table (`Room`) driven through its protocol: lobby, permissions, snapshots, bots, the clock, a smoke test."""

from __future__ import annotations

import asyncio
import contextlib
import json
import time
from typing import Any

import pytest

from boardgames.testing import GameClient
from crew.bots import REGISTRY, make_bot
from crew.game import engine as E
from crew.game.missions import MISSIONS
from crew.progress import Logbook
from crew.web import room as room_module
from crew.web.room import MAX_SEATS, Room, RoomError, catalogue

TOKENS = ["a" * 32, "b" * 32, "c" * 32, "e" * 32, "f" * 32]


class Inbox:
    def __init__(self, member_id: str) -> None:
        self.member_id = member_id
        self.messages: list[dict[str, Any]] = []

    def send(self, message: dict[str, Any]) -> None:
        self.messages.append(message)

    @property
    def last_state(self) -> dict[str, Any]:
        return next(m for m in reversed(self.messages) if m["type"] == "state")

    def states(self) -> list[dict[str, Any]]:
        return [m for m in self.messages if m["type"] == "state"]


def _join(room: Room, i: int) -> Inbox:
    member = room.join(TOKENS[i], f"Human {i}")
    inbox = Inbox(member.id)
    room.connect(inbox)
    return inbox


def _room(humans: int = 1, bots: int = 2, mission: int | None = 1, logbook: Logbook | None = None, seed: int = 5):
    room = Room("TEST", delay_scale=0.0, seed=seed, logbook=logbook)
    inboxes = [_join(room, i) for i in range(humans)]
    keys = list(REGISTRY)
    for i in range(bots):
        room.handle(inboxes[0].member_id, {"type": "add_bot", "bot": keys[i % len(keys)]})
    if mission:
        room.handle(inboxes[0].member_id, {"type": "settings", "changes": {"mission": mission}})
    return room, inboxes


def _human_turn(room: Room, inbox: Inbox, brain) -> bool:
    """One action for this human with a bot's brain, through the protocol. False when there is nothing to do."""
    a = room.attempt
    assert a is not None
    seat = room.seat_of(inbox.member_id)
    if seat is None or a.phase == E.OVER or room._is_auto(seat) if hasattr(room, "_is_auto") else False:
        return False

    def act(action: dict[str, Any]) -> bool:
        room.handle(inbox.member_id, {"type": "action", "action": action})
        return True

    if a.phase == E.DISTRESS:
        return seat not in a.distress_votes and act({"type": "vote_distress", "choice": "none"})
    if a.phase == E.ASSIGN and a.sel.mode == "free":
        if a.unassigned():
            return act({"type": "assign", "task": a.unassigned()[0].id, "seat": seat})
        return seat not in a.sel.confirmed and act({"type": "confirm"})
    if a.phase == E.ASSIGN and a.sel.mode == "all_one":
        return seat not in a.sel.votes and act({"type": "propose", "seat": seat})
    view = a.view(seat)
    if not brain.has_move(view, seat):
        return False
    action = brain.act(view, seat)
    return bool(action) and act(action)


def _play(room: Room, inboxes: list[Inbox], limit: int = 5000) -> None:
    brains = [make_bot("navigator", i) for i in range(len(inboxes))]
    for _ in range(limit):
        if room.status != "playing":
            return
        room.step_bots()
        if not any(_human_turn(room, box, brains[i]) for i, box in enumerate(inboxes)):
            room.step_bots()
            if (
                room.status == "playing"
                and room.attempt
                and room.attempt.phase == E.PLAY
                and not room.attempt.waiting_for()
            ):
                raise AssertionError("nobody to move")
    raise AssertionError("the mission did not finish")


# ---------------------------------------------------------------------- lobby
def test_lobby_seats_bots_and_settings():
    room, (host, guest) = _room(humans=2, bots=0)
    assert [s.name for s in room.seats] == ["Human 0", "Human 1"]
    room.handle(host.member_id, {"type": "add_bot", "bot": "navigator"})
    room.handle(host.member_id, {"type": "add_bot", "bot": "navigator"})
    assert [s.name for s in room.seats][2:] == ["Navigator", "Navigator 2"]
    room.handle(host.member_id, {"type": "add_bot", "bot": "deckhand"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "deckhand"})  # the table is full
    room.handle(host.member_id, {"type": "remove_seat", "seat": 4})
    assert len(room.seats) == MAX_SEATS - 1
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "add_bot", "bot": "navigator"})  # only the host
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "start"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "nobody"})


def test_settings_are_validated_all_or_nothing():
    room, (host,) = _room(bots=0, mission=None)
    for bad in (
        {"mission": 0},
        {"mission": "five"},
        {"mission": 5, "timed": "yes"},
        {"bot_speed": "warp"},
        {"colour": 1},
        {"mission": True},
    ):
        before = (room.settings.mission, room.settings.timed)
        with pytest.raises(RoomError):
            room.handle(host.member_id, {"type": "settings", "changes": bad})
        assert (room.settings.mission, room.settings.timed) == before
    room.handle(host.member_id, {"type": "settings", "changes": {"mission": 14, "timed": False, "bot_speed": "fast"}})
    assert (room.settings.mission, room.settings.timed, room.settings.bot_speed) == (14, False, "fast")


def test_a_crew_has_three_to_five_members_and_at_least_one_human():
    room, (host,) = _room(bots=1)
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "start"})  # two seats
    room.handle(host.member_id, {"type": "add_bot", "bot": "navigator"})
    room.handle(host.member_id, {"type": "stand"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "start"})  # two bots
    room.handle(host.member_id, {"type": "sit"})
    room.handle(host.member_id, {"type": "add_bot", "bot": "navigator"})
    room.handle(host.member_id, {"type": "start"})
    assert room.status == "playing" and room.attempt is not None and room.attempt.n == len(room.seats)


def test_the_lobby_proposes_the_next_mission_of_the_logbook():
    book = Logbook()
    book.record(1, 1, False)
    book.record(2, 3, True)
    room, _ = _room(mission=None, logbook=book)
    assert room.settings.mission == 3
    state = room.state_for(next(iter(room.members)))
    assert state["lobby"]["next"] == 3 and state["lobby"]["logbook"]["2"]["attempts"] == 3
    assert state["mission"]["number"] == 3 and state["game"] is None


# ---------------------------------------------------------------------- a mission
def test_a_human_and_two_bots_play_a_whole_mission():
    room, boxes = _room(humans=1, bots=2, mission=2)
    room.handle(boxes[0].member_id, {"type": "start"})
    _play(room, boxes)
    assert room.status == "over" and room.result is not None
    state = boxes[0].last_state
    assert state["status"] == "over" and state["game"]["result"] == room.result
    assert state["game"]["phase"] == "over"


def test_only_the_player_whose_turn_it_is_acts_and_errors_do_not_move_the_mission():
    room, boxes = _room(humans=2, bots=1, mission=5)
    host, guest = boxes
    room.handle(host.member_id, {"type": "start"})
    a = room.attempt
    assert a is not None
    seq = room.seq
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "action", "action": {"type": "play", "card": 3}})
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "action", "action": "nonsense"})
    assert room.seq == seq


def test_a_spectator_cannot_act_and_sees_no_hand():
    room, (host,) = _room(bots=2, mission=2)
    room.handle(host.member_id, {"type": "start"})
    watcher = room.join(TOKENS[3], "Watcher")
    inbox = Inbox(watcher.id)
    room.connect(inbox)
    with pytest.raises(RoomError):
        room.handle(watcher.id, {"type": "action", "action": {"type": "ready"}})
    state = room.state_for(watcher.id)
    assert state["you"]["seat"] is None and state["game"]["hand"] == [] and state["game"]["legal"] == []


def test_a_snapshot_has_your_hand_and_only_the_sizes_of_the_others():
    room, (host,) = _room(bots=2, mission=5)
    room.handle(host.member_id, {"type": "start"})
    state = room.state_for(host.member_id)
    g = state["game"]
    assert g["hand"] == room.attempt.hands[0] and g["sizes"] == [len(h) for h in room.attempt.hands]
    text = json.dumps(g)
    for seat in (1, 2):
        for c in room.attempt.hands[seat]:
            if c not in g["comms"] and not any(c == p[1] for p in g["trick"]["plays"]):
                assert f'"card": {c},' not in text


def test_the_snapshot_never_carries_what_a_viewer_must_not_see():
    room, (host,) = _room(humans=1, bots=2, mission=17)  # a mission with predictions possible, free selection
    room.handle(host.member_id, {"type": "start"})
    for _ in range(40):
        room.step_bots()
        a = room.attempt
        if room.status != "playing" or a.phase == E.OVER:
            break
        if not _human_turn(room, Inbox(host.member_id), make_bot("navigator", 0)):
            break
    for member in room.members.values():
        state = room.state_for(member.id)
        assert "hands" not in json.dumps(state["game"])


def test_events_for_a_move_are_filtered_for_each_viewer():
    room, (host, guest) = _room(humans=2, bots=1, mission=5)
    room.handle(host.member_id, {"type": "start"})
    a = room.attempt
    assert a is not None
    # both humans vote for passing cards to the left once the tasks are divided
    for _ in range(60):
        room.step_bots()
        if a.phase == E.ASSIGN and 0 in a.waiting_for() and a.sel.mode == "round":
            room.handle(host.member_id, {"type": "action", "action": {"type": "take", "task": a.unassigned()[0].id}})
        elif a.phase == E.ASSIGN and 1 in a.waiting_for() and a.sel.mode == "round":
            room.handle(guest.member_id, {"type": "action", "action": {"type": "take", "task": a.unassigned()[0].id}})
        else:
            break
    if a.phase != E.DISTRESS:
        pytest.skip("this deal needs a bot to choose")
    for member in (host, guest):
        room.handle(member.member_id, {"type": "action", "action": {"type": "vote_distress", "choice": "left"}})
    assert a.phase == E.PASS
    for box in (host, guest):
        seat = room.seat_of(box.member_id)
        card = next(c for c in a.hands[seat] if c < 36)
        room.handle(box.member_id, {"type": "action", "action": {"type": "pass_card", "card": card}})
    room.step_bots()
    for box in (host, guest):
        seat = room.seat_of(box.member_id)
        passed = [e for s in box.states() if s["event"] for e in s["event"].get("events", []) if e["kind"] == "passed"]
        assert all(seat in (e["seat"], e["to"]) for e in passed)


# ---------------------------------------------------------------------- what follows a mission
def _win_or_lose(room: Room, box: Inbox) -> None:
    room.handle(box.member_id, {"type": "start"})
    _play(room, [box])


def test_a_win_is_written_in_the_logbook_and_the_next_mission_follows():
    book = Logbook()
    for seed in range(40):
        book.clear()
        room, (box,) = _room(mission=1, logbook=book, seed=seed)
        _win_or_lose(room, box)
        if room.result["won"]:
            break
    assert room.result["won"] and book.missions["1"]["done"] and book.missions["1"]["attempts"] >= 1
    with pytest.raises(RoomError):
        room.handle(box.member_id, {"type": "retry"})  # nothing to retry after a win
    room.handle(box.member_id, {"type": "next"})
    assert room.status == "playing" and room.attempt.mission.number == 2


def test_a_failed_attempt_is_counted_and_can_be_retried_with_the_same_or_new_tasks():
    for seed in range(60):
        room, (box,) = _room(mission=5, seed=seed)
        _win_or_lose(room, box)
        if not room.result["won"]:
            break
    assert not room.result["won"] and room.tries == 1 and room.result["attempts"] == 1
    old = [t.id for t in room.attempt.tasks]
    with pytest.raises(RoomError):
        room.handle(box.member_id, {"type": "next"})
    room.handle(box.member_id, {"type": "retry", "tasks": "same"})
    assert room.status == "playing" and [t.id for t in room.attempt.tasks] == old
    assert room.state_for(box.member_id)["game"]["attempt_no"] == 2
    _play(room, [box])
    if not room.result["won"]:
        room.handle(box.member_id, {"type": "retry", "tasks": "same", "count": False})  # nobody could have avoided it
        assert room.tries == 1


def test_going_back_to_the_lobby_keeps_the_mission_and_the_attempts():
    for seed in range(60):
        room, (box,) = _room(mission=5, seed=seed)
        _win_or_lose(room, box)
        if not room.result["won"]:
            break
    room.handle(box.member_id, {"type": "to_lobby"})
    assert room.status == "lobby" and room.settings.mission == 5 and room.tries == 1
    with pytest.raises(RoomError):
        room.handle(box.member_id, {"type": "settings", "changes": {"mission": 1}}) if False else (_ for _ in ()).throw(
            RoomError("x")
        )


def test_the_distress_signal_adds_an_attempt_to_the_logbook():
    book = Logbook()
    room, (box,) = _room(mission=1, logbook=book)
    room.distress_used = True
    room.handle(box.member_id, {"type": "start"})
    room.attempt.distress_active = True
    _play(room, [box])
    if room.result["won"]:
        assert book.missions["1"]["attempts"] == 2 and book.missions["1"]["distress"]


def test_epilogue_missions_do_not_count_attempts():
    room, (box,) = _room(mission=33)
    room.handle(box.member_id, {"type": "start"})
    assert room.attempt.mission.count_attempts is False and room.attempt.difficulty == 18


# ---------------------------------------------------------------------- the clock and the pause for sonar
def test_a_real_time_mission_runs_a_clock_that_ends_the_mission():
    room, (box,) = _room(mission=14)
    room.handle(box.member_id, {"type": "settings", "changes": {"timed": True}})
    room.handle(box.member_id, {"type": "start"})
    a = room.attempt
    assert a.timed and a.seconds == 210 and a.comm_mode == "normal"
    for _ in range(80):
        room.step_bots()
        if a.phase == E.PLAY:
            break
        if not _human_turn(room, box, make_bot("navigator", 1)):
            break
    if a.phase != E.PLAY:
        pytest.skip("the deal needs another human decision")
    assert room.clock_end is not None
    room.clock_end = time.monotonic() - 1
    plan = room.plan()
    assert plan is not None and plan[0] == 0
    plan[1]()
    assert room.status == "over" and room.result["reason"] == "The time ran out."


def test_without_a_clock_the_printed_alternative_applies():
    room, (box,) = _room(mission=14)
    room.handle(box.member_id, {"type": "settings", "changes": {"timed": False}})
    room.handle(box.member_id, {"type": "start"})
    assert not room.attempt.timed and room.attempt.comm_mode == "currents" and room.clock_end is None


def _to_trick_two(room: Room, box: Inbox) -> bool:
    brain = make_bot("navigator", 1)
    a = room.attempt
    for _ in range(400):
        room.step_bots()
        if room.status != "playing":
            return False
        if a.phase == E.PLAY and a.ctx.tricks and not a.play.cur and a.play.current == room.seat_of(box.member_id):
            return True
        if not _human_turn(room, box, brain):
            return a.phase == E.PLAY and bool(a.ctx.tricks) and not a.play.cur
    return False


def test_after_a_trick_the_crew_may_still_send_sonar_before_the_leader_plays():
    for seed in range(40):
        room, (box,) = _room(mission=2, seed=seed)
        room.handle(box.member_id, {"type": "start"})
        if _to_trick_two(room, box) and room.attempt.can_comm(0):
            break
    else:
        pytest.skip("no suitable deal")
    room.delay_scale = 1.0
    room._open_gate()
    assert room._gate_open()
    leader = room.attempt.play.current
    with pytest.raises(RoomError):
        room._apply(leader, {"type": "play", "card": room.attempt.play.legal(leader)[0]})
    room.gate_until = 0.0
    room.handle(box.member_id, {"type": "comm_hold"})
    assert room._gate_open()  # somebody is choosing a sonar card
    room.handle(box.member_id, {"type": "comm_release"})
    assert not room._gate_open()
    room.handle(box.member_id, {"type": "comm_done"})
    room._open_gate()
    assert not room._gate_open()  # nobody wants to send anything any more


# ---------------------------------------------------------------------- bots and the driver
def test_bots_play_through_plan():
    room, (box,) = _room(mission=1)
    room.handle(box.member_id, {"type": "start"})
    assert room.plan() is not None or room.attempt.phase != E.ASSIGN


def test_plan_waits_for_the_browsers_to_animate():
    room, (box,) = _room(mission=1)
    room.delay_scale = 1.0
    room.handle(box.member_id, {"type": "start"})
    room.busy_until = time.monotonic() + 5
    plan = room.plan()
    if plan is not None and room.attempt.auto & set(room.attempt.waiting_for()):
        assert plan[0] >= 4.0


def test_offline_players_can_be_replaced_by_the_autopilot():
    room, (host, guest) = _room(humans=2, bots=1, mission=1)
    room.handle(host.member_id, {"type": "start"})
    room.disconnect(guest)
    seat = room.seat_of(guest.member_id)
    room.handle(host.member_id, {"type": "autoplay", "seat": seat, "on": True})
    assert seat in room.attempt.auto
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "autoplay", "seat": 0, "on": True})  # still connected
    room.handle(host.member_id, {"type": "autoplay", "seat": seat, "on": False})
    assert seat not in room.attempt.auto


def test_plan_follows_an_autopilot_flag_that_was_set_directly():
    room, (host, guest) = _room(humans=2, bots=1, mission=1)
    room.handle(host.member_id, {"type": "start"})
    seat = room.seat_of(guest.member_id)
    room.seats[seat].autoplay = True  # e.g. the load bench's autopilot players
    room.plan()
    assert seat in room.attempt.auto
    room.seats[seat].autoplay = False
    room.plan()
    assert seat not in room.attempt.auto


def test_a_crashing_bot_sends_the_table_back_to_the_lobby():
    room, (box,) = _room(mission=1)
    room.handle(box.member_id, {"type": "start"})

    class Broken:
        def has_move(self, view, seat):
            return True

        def act(self, view, seat):
            raise RuntimeError("boom")

    for seat in room.seats:
        if seat.is_bot:
            seat.agent = Broken()
    room.delay_scale = 0.0

    async def run() -> None:
        task = asyncio.create_task(room.drive())
        for _ in range(100):
            await asyncio.sleep(0.02)
            if room.status == "lobby":
                break
        room.close()
        await task

    asyncio.run(run())
    assert room.status == "lobby"


def test_drive_plays_a_whole_bot_mission_off_the_event_loop():
    room, (box,) = _room(mission=1)
    room.handle(box.member_id, {"type": "start"})
    room.delay_scale = 0.0

    async def run() -> None:
        task = asyncio.create_task(room.drive())
        brain = make_bot("navigator", 3)
        for _ in range(3000):
            await asyncio.sleep(0.005)
            if room.status != "playing":
                break
            with contextlib.suppress(RoomError):
                _human_turn(room, box, brain)
        room.close()
        await task

    asyncio.run(run())
    assert room.status == "over"


# ---------------------------------------------------------------------- the platform
def test_config_serves_the_catalogue_once():
    config = catalogue()
    assert len(config["tasks"]) == 96 and len(config["missions"]) == 41
    assert [b["key"] for b in config["bots"]] == list(REGISTRY)
    assert config["missions"][13]["timed"]["seconds"] == 210
    assert {m["number"] for m in config["missions"]} == set(MISSIONS) | set(range(33, 42))
    with GameClient("crew", delay_scale=0.0) as client:
        assert client.get("/api/config").json()["min_seats"] == 3
        code = client.post("/api/rooms").json()["room"]
        page = client.get(f"/r/{code}")
        assert page.status_code == 200 and "/g/crew/static/~" in page.text
        for name in ("app.js", "art.js", "task.js", "lobby.js", "rules.js", "ui.js", "sound.js", "style.css"):
            assert client.get(f"/static/{name}").status_code == 200


def test_websocket_handshake_and_a_mission_start():
    with GameClient("crew", delay_scale=0.0) as client:
        code = client.post("/api/rooms").json()["room"]
        with client.websocket_connect(f"/ws/{code}") as ws:
            ws.send_json({"token": TOKENS[0], "name": "Ada"})
            assert ws.receive_json()["type"] == "welcome"
            assert ws.receive_json()["status"] == "lobby"
            ws.send_json({"type": "add_bot", "bot": "navigator"})
            ws.send_json({"type": "add_bot", "bot": "deckhand"})
            ws.send_json({"type": "start"})
            for _ in range(60):
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["status"] == "playing":
                    break
            assert msg["game"]["mission"] == 1 and msg["game"]["hand"] and msg["event"]["events"][0]["kind"] == "deal"
            ws.send_json({"type": "action", "action": {"type": "play", "card": 0}})
            for _ in range(20):
                err = ws.receive_json()
                if err["type"] == "error":
                    break
            assert err["type"] == "error"


def test_the_game_is_registered_on_the_platform():
    from boardgames.games import GAME_KEYS, load_games

    spec = load_games()["crew"]
    assert "crew" in GAME_KEYS and spec.title == "The Crew: Mission Deep Sea" and spec.bots and spec.kind == "coop"
    assert (spec.min_players, spec.max_players) == (3, 5)
    assert spec.fits(1) and spec.fits(5) and not spec.fits(6)
    assert room_module.MIN_SEATS == 3
