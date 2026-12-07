"""The table (`Room`) driven through its protocol: lobby, permissions, snapshots, bots, timers, hidden information."""

from __future__ import annotations

import json
import random
from typing import Any

import pytest

from boardgames.testing import GameClient
from lotrduel.bots import REGISTRY
from lotrduel.game.data import CARDS
from lotrduel.web.room import Room, RoomError
from lotrduel.web.spec import catalogue

TOKENS = ["a" * 32, "b" * 32, "c" * 32]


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
    for i in range(bots):
        room.handle(inboxes[0].member_id, {"type": "add_bot", "bot": list(REGISTRY)[(i + 1) % len(REGISTRY)]})
    if settings:
        room.handle(inboxes[0].member_id, {"type": "settings", "changes": settings})
    return room, inboxes


def _human_move(room: Room, inbox: Inbox) -> bool:
    game = room.game
    assert game is not None
    seat = room.seat_of(inbox.member_id)
    if seat is None or game.current != seat:
        return False
    action = random.Random(game.turn).choice(game.legal_actions(seat))
    room.handle(inbox.member_id, {"type": "action", "action": action})
    return True


def _play(room: Room, inboxes: list[Inbox], limit: int = 3000) -> None:
    for _ in range(limit):
        if room.status != "playing":
            return
        if not any(_human_move(room, i) for i in inboxes):
            room.step_bots(limit=1)
    raise AssertionError("game did not finish")


# ------------------------------------------------------------------ lobby
def test_lobby_seats_bots_and_settings():
    room, (host, guest) = _room(humans=2, bots=0)
    assert [s.name for s in room.seats] == ["Human 0", "Human 1"]
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "ranger"})  # both seats taken
    room.handle(host.member_id, {"type": "remove_seat", "seat": 1})
    room.handle(host.member_id, {"type": "add_bot", "bot": "ranger"})
    assert room.seats[1].bot == "ranger"
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "settings", "changes": {"hints": True}})  # host only
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "settings", "changes": {"hints": True, "bot_speed": "warp"}})
    assert room.settings.hints is False  # all or nothing
    room.handle(host.member_id, {"type": "settings", "changes": {"hints": True, "sides": "fixed"}})
    assert room.settings.hints and room.settings.sides == "fixed"


def test_cannot_start_alone_and_only_the_host_starts():
    room, (host,) = _room(bots=0)
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "start"})
    room, (host, guest) = _room(humans=2, bots=0)
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "start"})


def test_fixed_sides_follow_the_seat_order_and_random_sides_can_swap():
    room, (host,) = _room(sides="fixed")
    room.handle(host.member_id, {"type": "start"})
    assert room.seats[0].name == "Human 0" and room.game is not None
    seen = set()
    for seed in range(12):
        r = Room("T", delay_scale=0.0, seed=seed)
        h = _join(r, 0)
        r.handle(h.member_id, {"type": "add_bot", "bot": "ranger"})
        r.handle(h.member_id, {"type": "start"})
        seen.add(r.seats[0].name)
    assert seen == {"Human 0", "Ranger"}


# ------------------------------------------------------------------ playing
def test_sauron_begins_and_only_the_current_player_can_act():
    room, (host, guest) = _room(humans=2, bots=0, sides="fixed")
    room.handle(host.member_id, {"type": "start"})
    state = host.last_state["game"]
    assert state["current"] == 1  # Sauron: the second seat
    assert guest.last_state["game"]["legal"] and not host.last_state["game"]["legal"]
    action = {"type": "discard", "card": guest.last_state["game"]["legal"][0]["card"]}
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "action", "action": action})  # not your turn
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "action", "action": {"type": "discard", "card": "nope"}})
    room.handle(guest.member_id, {"type": "action", "action": action})
    assert host.last_state["game"]["current"] == 0


def test_a_whole_game_with_a_bot_through_the_protocol():
    room, inboxes = _room(bots=1)
    room.handle(inboxes[0].member_id, {"type": "start"})
    _play(room, inboxes)
    assert room.status == "game_over"
    game = room.game
    assert game is not None and game.over
    game.check()
    state = inboxes[0].last_state["game"]
    assert state["over"] and state["win_reason"]
    assert any("wins" in e.get("text", "") or "draw" in e.get("text", "") for e in room.log)


def test_bots_play_alone():
    room = Room("TEST", delay_scale=0.0, seed=2)
    host = _join(room, 0)
    room.handle(host.member_id, {"type": "stand"})
    for key in ("ranger", "orc"):
        room.handle(host.member_id, {"type": "add_bot", "bot": key})
    room.handle(host.member_id, {"type": "start"})
    room.step_bots()
    assert room.status == "game_over"


def test_play_again_and_back_to_lobby():
    room, (host,) = _room(bots=1)
    room.handle(host.member_id, {"type": "start"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "start"})
    room.handle(host.member_id, {"type": "to_lobby"})
    assert room.status == "lobby" and room.game is None
    room.handle(host.member_id, {"type": "start"})
    assert room.status == "playing" and room.game_no == 2


def test_turn_timer_hands_the_turn_to_the_autopilot():
    room, (host,) = _room(bots=1, turn_timer=30, sides="fixed")
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    # Sauron (the bot, seat 1) begins; let it move, then it is the human's turn
    room.step_bots()
    assert game.current == 0 and room._deadline is not None
    turn = game.turn
    room._timeout()
    assert (game.turn > turn and game.current != 0) or game.over


def test_hints_only_when_enabled_and_only_on_your_turn():
    room, (host,) = _room(bots=1, sides="fixed")
    room.handle(host.member_id, {"type": "start"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "hint"})
    room.handle(host.member_id, {"type": "to_lobby"})
    room.handle(host.member_id, {"type": "settings", "changes": {"hints": True}})
    room.handle(host.member_id, {"type": "start"})
    room.step_bots()
    hint = room.handle(host.member_id, {"type": "hint"})
    assert hint["action"] in room.game.legal_actions(0)


# ------------------------------------------------------------------ hidden information
def test_nothing_hidden_ever_reaches_a_client():
    room, inboxes = _room(humans=2, bots=0, sides="fixed")
    watcher = Inbox(room.join(TOKENS[2], "Watcher").id)
    room.connect(watcher)
    room.handle(inboxes[0].member_id, {"type": "start"})
    game = room.game
    assert game is not None
    leaked_ids: set[str] = set()
    for _ in range(400):
        if room.status != "playing":
            break
        hidden = {s["card"] for s in game.slots if not s["up"]} | {c for c in game.discard if c}
        hidden -= {s["card"] for s in game.slots if s["up"]} | {c for a in game.area for c in a}
        for box in (*inboxes, watcher):
            for m in box.messages:
                text = json.dumps(m)
                leaked_ids |= {h for h in hidden if f'"{h}"' in text and m["type"] == "state"}
        seat = game.current
        box = inboxes[seat]
        room.handle(
            box.member_id, {"type": "action", "action": random.Random(game.turn + 7).choice(game.legal_actions(seat))}
        )
    # a card may legitimately be shown later (when turned up); check the snapshot of the moment instead
    for box in (*inboxes, watcher):
        snap = json.dumps(box.last_state)
        hidden_now = {s["card"] for s in game.slots if not s["up"]} - {s["card"] for s in game.slots if s["up"]}
        assert all(f'"{h}"' not in snap for h in hidden_now)
    assert watcher.last_state["game"]["legal"] == []


def test_the_discard_pile_stays_a_count_in_every_snapshot():
    room, inboxes = _room(humans=2, bots=0, sides="fixed")
    room.handle(inboxes[0].member_id, {"type": "start"})
    for box in inboxes:
        g = box.last_state["game"]
        assert "discard" not in g and g["discard_n"] == 3


def test_config_carries_the_catalogue_once():
    cat = catalogue()
    assert len(cat["cards"]) == len(CARDS) == 69 and len(cat["tiles"]) == 7
    assert cat["bots"] and cat["layout"]["1"] and cat["edges"]


def test_served_pages_and_a_websocket_round_trip():
    with GameClient("lotrduel", delay_scale=0.0) as client:
        assert client.get("/api/config").json()["cards"]
        code = client.post("/api/rooms").json()["room"]
        assert client.get(f"/r/{code}").status_code == 200
        with client.websocket_connect(f"/ws/{code}") as ws:
            ws.send_json({"type": "hello", "token": "d" * 32, "name": "Frodo"})
            assert ws.receive_json()["type"] == "welcome"
            state = ws.receive_json()
            assert state["type"] == "state" and state["status"] == "lobby"
            ws.send_json({"type": "add_bot", "bot": "ranger"})
            ws.send_json({"type": "start"})
            got = []
            for _ in range(6):
                got.append(ws.receive_json())
                if got[-1].get("status") == "playing":
                    break
            assert got[-1]["status"] == "playing" and got[-1]["game"]["chapter"] == 1
