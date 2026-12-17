"""The table (`Room`) driven through its protocol: lobby, permissions, snapshots, bots, timers, the websocket."""

from __future__ import annotations

import json
import random
from typing import Any

import pytest

from azul.bots import REGISTRY
from azul.web.room import Room, RoomError, catalogue, event_seconds
from boardgames.testing import GameClient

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


def _join(room: Room, i: int) -> Inbox:
    member = room.join(TOKENS[i], f"Human {i}")
    inbox = Inbox(member.id)
    room.connect(inbox)
    return inbox


def _room(humans: int = 1, bots: int = 1, **settings: Any) -> tuple[Room, list[Inbox]]:
    room = Room("TEST", delay_scale=0.0, seed=5)
    inboxes = [_join(room, i) for i in range(humans)]
    for _ in range(bots):
        room.handle(inboxes[0].member_id, {"type": "add_bot", "bot": "mosaicist"})
    if settings:
        room.handle(inboxes[0].member_id, {"type": "settings", "changes": settings})
    return room, inboxes


def _human_move(room: Room, inbox: Inbox, rng: random.Random) -> bool:
    game = room.game
    assert game is not None
    seat = room.seat_of(inbox.member_id)
    if seat is None or room._is_auto(seat) or seat not in room._waiting(game):
        return False
    room.handle(inbox.member_id, {"type": "action", "action": rng.choice(game.legal_actions(seat))})
    return True


def _play(room: Room, inboxes: list[Inbox], limit: int = 5000) -> None:
    rng = random.Random(1)
    for _ in range(limit):
        if room.status != "playing":
            return
        moved = any(_human_move(room, i, rng) for i in inboxes)
        if not moved:
            game = room.game
            assert game is not None
            if game.needs_advance() or any(room._is_auto(s) for s in room._waiting(game)):
                room.step_bots(limit=1)
            else:
                raise AssertionError("nobody can move")
    raise AssertionError("game did not finish")


# ------------------------------------------------------------------ lobby
def test_lobby_seats_bots_and_settings():
    room, (host,) = _room(bots=2)
    state = host.last_state
    assert [s["bot"] for s in state["seats"]] == [None, "mosaicist", "mosaicist"]
    assert [s["name"] for s in state["seats"]][1:] == ["Mosaicist", "Mosaicist 2"]
    room.handle(
        host.member_id, {"type": "settings", "changes": {"turn_timer": 60, "bot_speed": "fast", "free_wall": True}}
    )
    assert room.settings.turn_timer == 60 and room.settings.bot_speed == "fast" and room.settings.free_wall
    for bad in ({"turn_timer": 7}, {"bot_speed": "x"}, {"free_wall": "yes"}, {"nonsense": 1}, {"turn_timer": True}):
        with pytest.raises(RoomError):
            room.handle(host.member_id, {"type": "settings", "changes": bad})
    assert room.settings.turn_timer == 60  # all or nothing
    room.handle(host.member_id, {"type": "remove_seat", "seat": 2})
    assert len(room.seats) == 2
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "nobody"})
    with pytest.raises(RoomError):
        for _ in range(5):
            room.handle(host.member_id, {"type": "add_bot", "bot": "mosaicist"})


def test_only_the_host_changes_the_lobby():
    room, (_, guest) = _room(humans=2, bots=0)
    for msg in ({"type": "add_bot", "bot": "mosaicist"}, {"type": "start"}, {"type": "settings", "changes": {}}):
        with pytest.raises(RoomError, match="host"):
            room.handle(guest.member_id, msg)
    assert [s["name"] for s in guest.last_state["seats"]] == ["Human 0", "Human 1"]


def test_a_game_needs_two_seats_and_a_person():
    room, (host,) = _room(bots=0)
    with pytest.raises(RoomError, match="at least 2"):
        room.handle(host.member_id, {"type": "start"})
    room.handle(host.member_id, {"type": "add_bot", "bot": "mosaicist"})
    room.handle(host.member_id, {"type": "stand"})
    room.handle(host.member_id, {"type": "add_bot", "bot": "mosaicist"})
    with pytest.raises(RoomError, match="person"):
        room.handle(host.member_id, {"type": "start"})


def test_settings_cannot_change_during_a_game():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "settings", "changes": {"free_wall": True}})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "start"})


def test_a_second_person_can_sit_down_and_leave_the_seat():
    room, (_, guest) = _room(humans=2, bots=0)
    assert len(room.seats) == 2
    room.handle(guest.member_id, {"type": "stand"})
    assert len(room.seats) == 1
    room.handle(guest.member_id, {"type": "sit"})
    assert len(room.seats) == 2


# ------------------------------------------------------------------ the game
def test_the_turn_order_snapshots_and_legal_moves_for_the_player_on_turn_only():
    room, (host, guest) = _room(humans=2, bots=0)
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None and game.current == 0
    mine, theirs = host.last_state["game"], guest.last_state["game"]
    assert mine["me"]["my_turn"] and not theirs["me"]["my_turn"] and "legal" not in theirs["me"]
    assert mine["me"]["legal"]  # sources -> colours -> pattern lines
    src, by = next(iter(mine["me"]["legal"].items()))
    for color, lines in by.items():
        assert all(
            {"type": "take", "source": int(src) if src != "center" else src, "color": int(color), "line": ln}
            in game.legal_actions(0)
            for ln in lines
        )
    with pytest.raises(RoomError, match="not your turn"):
        room.handle(guest.member_id, {"type": "action", "action": game.legal_actions(0)[0] | {"source": 0}})
    room.handle(host.member_id, {"type": "action", "action": game.legal_actions(0)[0]})
    assert host.last_state["event"]["kind"] == "move" and host.last_state["event"]["events"][0]["kind"] == "take"
    assert game.current == 1 and guest.last_state["game"]["me"]["my_turn"]


def test_no_snapshot_leaks_the_bag():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    state = host.last_state["game"]
    assert state["bag"] == len(room.game.bag)  # type: ignore[union-attr]
    text = json.dumps(host.messages)
    # the whole bag, tile by tile, must not appear anywhere in what the client was sent
    assert json.dumps(room.game.bag) not in text and "bag_order" not in text  # type: ignore[union-attr]
    assert "rng" not in text and '"seed"' not in text


def test_spectators_see_the_table_but_cannot_play():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    spectator = _join(room, 1)  # arrives when the game is running: no seat
    assert spectator.last_state["you"]["seat"] is None and spectator.last_state["game"]["me"] is None
    with pytest.raises(RoomError, match="watching"):
        room.handle(spectator.member_id, {"type": "action", "action": room.game.legal_actions(0)[0]})  # type: ignore[union-attr]


def test_a_whole_game_with_a_human_and_a_bot_for_each_player_count_and_side():
    for players in (2, 3, 4):
        for free in (False, True):
            room, inboxes = _room(bots=players - 1, free_wall=free)
            room.handle(inboxes[0].member_id, {"type": "start"})
            _play(room, inboxes)
            assert room.status == "game_over"
            state = inboxes[0].last_state["game"]
            assert state["phase"] == "over" and state["result"]["winners"]
            assert any("wins" in e.get("text", "") or "win" in e.get("text", "") for e in room.log)


def test_a_game_with_two_people_and_a_bot_ends_and_can_be_played_again():
    room, inboxes = _room(humans=2, bots=1)
    room.handle(inboxes[0].member_id, {"type": "start"})
    _play(room, inboxes)
    first = room.game
    with pytest.raises(RoomError, match="host"):
        room.handle(inboxes[1].member_id, {"type": "play_again"})
    room.handle(inboxes[0].member_id, {"type": "play_again"})
    assert room.game is not first and room.game_no == 2 and room.status == "playing"


def test_the_grey_side_asks_the_player_for_a_wall_space():
    room, (host,) = _room(free_wall=True)
    room.handle(host.member_id, {"type": "start"})
    rng = random.Random(2)
    asked = 0
    for _ in range(3000):
        if room.status != "playing":
            break
        game = room.game
        assert game is not None
        state = host.last_state["game"]
        if state["me"].get("choice"):
            asked += 1
            choice = state["me"]["choice"]
            assert choice["cols"] and game.pending[0] == choice["row"]
            room.handle(
                host.member_id, {"type": "action", "action": {"type": "wall", "col": rng.choice(choice["cols"])}}
            )
        elif not _human_move(room, host, rng):
            room.step_bots(limit=1)
    assert room.status == "game_over" and asked > 0


def test_an_illegal_action_is_an_error_message_not_a_crash():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    for bad in (
        None,
        3,
        {"type": "take"},
        {"type": "take", "source": 99, "color": 0, "line": 0},
        {"type": "wall", "col": 0},
    ):
        with pytest.raises(RoomError):
            room.handle(host.member_id, {"type": "action", "action": bad})
    assert room.game.moves == 0  # type: ignore[union-attr]


def test_bots_wait_for_the_browsers_animations():
    room = Room("TEST", delay_scale=1.0, seed=3)
    host = room.join(TOKENS[0], "Host")
    room.handle(host.id, {"type": "add_bot", "bot": "mosaicist"})
    room.start()
    game = room.game
    assert game is not None
    # the human has not moved yet: nothing to plan for a bot, the timer is off
    first = room.seat_of(host.id)
    assert game.current == 0 and (first == 0) == (room.plan() is None)
    if first != 0:
        delay, _ = room.plan()  # type: ignore[misc]
        assert delay >= 1.0  # the lay-out of the table, then the bot's own pause


def test_event_seconds_add_up_the_phases():
    take = {"kind": "take"}
    assert event_seconds([take]) == pytest.approx(0.95)
    tiles = [{"kind": "tile", "row": 0}, {"kind": "tile", "row": 3}, {"kind": "tile", "row": 3}]
    assert event_seconds(tiles) == pytest.approx(0.55 + 0.42 * 4)
    assert event_seconds([{"kind": "floor", "tiles": []}]) == 0
    assert event_seconds([{"kind": "refill"}]) == pytest.approx(1.2)


def test_the_phases_are_separate_snapshots_planned_by_the_driver():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    rng = random.Random(8)
    seen: list[str] = []
    for _ in range(400):
        game = room.game
        assert game is not None
        if game.phase == "over":
            break
        if game.needs_advance():
            seen.append(game.phase)
            room.step_bots(limit=1)
            assert host.last_state["event"]["events"], "every automatic phase tells the browsers what happened"
        elif not _human_move(room, host, rng):
            room.step_bots(limit=1)
    assert {"tiling", "floor", "refill"} <= set(seen) and seen[:3] == ["tiling", "floor", "refill"]


def test_the_turn_timer_hands_the_move_to_the_autopilot():
    room, (host,) = _room(turn_timer=30)
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    me = room.seat_of(host.member_id)
    assert me is not None
    while game.current != me:
        room.step_bots(limit=1)
    assert host.last_state["game"]["time_total"] == 30 and host.last_state["game"]["time_left"] > 0
    moves = game.moves
    room._timeout()
    assert room._is_auto(me)
    room.step_bots(limit=1)
    assert game.moves > moves
    assert any("ran out of time" in e.get("text", "") for e in room.log)


def test_autoplay_for_an_absent_player_and_the_return():
    room, (host, guest) = _room(humans=2, bots=0)
    room.handle(host.member_id, {"type": "start"})
    room.disconnect(guest)
    room.handle(host.member_id, {"type": "action", "action": room.game.legal_actions(0)[0]})  # type: ignore[union-attr]
    with pytest.raises(RoomError, match="still connected"):
        room.handle(host.member_id, {"type": "autoplay", "seat": 0, "on": True})
    room.handle(host.member_id, {"type": "autoplay", "seat": 1, "on": True})
    room.step_bots(limit=1)
    assert room.game.moves == 2  # type: ignore[union-attr]
    room.connect(guest)
    assert room.seats[1].autoplay is False


def test_back_to_lobby_forgets_the_game():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    room.handle(host.member_id, {"type": "to_lobby"})
    assert room.status == "lobby" and room.game is None and host.last_state["game"] is None


def test_chat_and_reactions_are_just_messages():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "chat", "text": "hello"})
    assert room.log[-1]["text"] == "hello"
    room.handle(host.member_id, {"type": "react", "emoji": "🧱"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "react", "emoji": "💩"})


def test_config_and_pages():
    with GameClient("azul") as client:
        cfg = client.get("/api/config").json()
        assert cfg["colors"] == ["blue", "yellow", "red", "black", "white"] and cfg["floor"] == [
            -1,
            -1,
            -2,
            -2,
            -2,
            -3,
            -3,
        ]
        assert cfg["wall"][0] == [0, 1, 2, 3, 4] and cfg["wall"][1][0] == 4
        assert cfg["factories"] == {"2": 5, "3": 7, "4": 9}
        assert [b["key"] for b in cfg["bots"]] == list(REGISTRY)
        code = client.post("/api/rooms").json()["room"]
        page = client.get(f"/r/{code}")
        assert page.status_code == 200 and "Azul" in page.text
    assert catalogue()["scoring"] == {"row": 2, "col": 7, "color": 10}


def test_a_websocket_session_plays_the_first_moves():
    with GameClient("azul") as client:
        code = client.post("/api/rooms").json()["room"]
        with client.websocket_connect(f"/ws/{code}") as ws:
            ws.send_json({"type": "hello", "token": "a" * 32, "name": "Ann"})
            assert ws.receive_json()["type"] == "welcome"
            state = ws.receive_json()
            assert state["type"] == "state" and state["status"] == "lobby"
            ws.send_json({"type": "add_bot", "bot": "mosaicist"})
            ws.send_json({"type": "start"})
            for _ in range(6):
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["status"] == "playing":
                    break
            game = msg["game"]
            assert game["me"]["my_turn"] and len(game["factories"]) == 5
            src, by = next(iter(game["me"]["legal"].items()))
            color = int(next(iter(by)))
            ws.send_json(
                {
                    "type": "action",
                    "action": {
                        "type": "take",
                        "source": int(src) if src != "center" else src,
                        "color": color,
                        "line": "floor",
                    },
                }
            )
            while True:
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["game"] and msg["game"]["moves"] >= 1:
                    break
            assert msg["event"]["events"][0]["kind"] == "take"
            ws.send_json({"type": "action", "action": {"type": "take", "source": 99, "color": 0, "line": 0}})
            while True:
                msg = ws.receive_json()
                if msg["type"] == "error":
                    break
            assert msg["message"]
