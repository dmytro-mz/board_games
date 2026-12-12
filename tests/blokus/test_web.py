"""The table (`Room`) driven through its protocol: lobby, permissions, snapshots, bots, timers, the websocket."""

from __future__ import annotations

import random
from typing import Any

import pytest

from blokus.bots import REGISTRY
from blokus.web.room import Room, RoomError, catalogue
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


def _room(humans: int = 1, bots: int = 3, **settings: Any) -> tuple[Room, list[Inbox]]:
    room = Room("TEST", delay_scale=0.0, seed=5)
    inboxes = [_join(room, i) for i in range(humans)]
    for _ in range(bots):
        room.handle(inboxes[0].member_id, {"type": "add_bot", "bot": "tactician"})
    if settings:
        room.handle(inboxes[0].member_id, {"type": "settings", "changes": settings})
    return room, inboxes


def _human_move(room: Room, inbox: Inbox, rng: random.Random) -> bool:
    game = room.game
    assert game is not None
    seat = room.seat_of(inbox.member_id)
    if seat is None or game.phase != "playing" or game.controller() != seat or room._is_auto(seat):
        return False
    acts = [a for a in game.legal_actions(seat) if a["type"] == "place"]
    room.handle(inbox.member_id, {"type": "action", "action": rng.choice(acts)})
    return True


def _play(room: Room, inboxes: list[Inbox], limit: int = 5000) -> None:
    rng = random.Random(1)
    for _ in range(limit):
        if room.status != "playing":
            return
        if not any(_human_move(room, i, rng) for i in inboxes):
            room.step_bots(limit=1)
    raise AssertionError("game did not finish")


# ------------------------------------------------------------------ lobby
def test_the_way_to_play_follows_the_seats():
    room, (host,) = _room(bots=0)
    assert room.variant().key == "all84"
    room.handle(host.member_id, {"type": "settings", "changes": {"puzzle": "penta_apart"}})
    assert room.variant().key == "penta_apart"
    for key, n in (("duo", 2), ("trio", 3), ("classic", 4)):
        room.handle(host.member_id, {"type": "add_bot", "bot": "tactician"})
        assert room.variant().key == ("duo", "trio", "classic")[n - 2] == key
    room.handle(host.member_id, {"type": "settings", "changes": {"teams": True}})
    assert room.variant().key == "teams"
    assert room.state_for(host.member_id)["variant"] == "teams"


def test_lobby_seats_bots_and_settings():
    room, (host,) = _room(bots=2)
    state = host.last_state
    assert [s["bot"] for s in state["seats"]] == [None, "tactician", "tactician"]
    assert [s["name"] for s in state["seats"]][1:] == ["Tactician", "Tactician 2"]
    assert [s["colors"] for s in state["seats"]] == [[0], [1], [2]]
    room.handle(host.member_id, {"type": "settings", "changes": {"turn_timer": 60, "bot_speed": "fast"}})
    assert room.settings.turn_timer == 60 and room.settings.bot_speed == "fast"
    for bad in ({"turn_timer": 7}, {"bot_speed": "x"}, {"teams": "yes"}, {"puzzle": "nope"}, {"nonsense": 1}):
        with pytest.raises(RoomError):
            room.handle(host.member_id, {"type": "settings", "changes": bad})
    assert room.settings.turn_timer == 60  # all or nothing
    room.handle(host.member_id, {"type": "remove_seat", "seat": 2})
    assert len(room.seats) == 2
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "nobody"})
    with pytest.raises(RoomError):
        for _ in range(5):
            room.handle(host.member_id, {"type": "add_bot", "bot": "tactician"})


def test_two_player_seats_show_both_colours_each():
    _, (host,) = _room(bots=1)
    assert [s["colors"] for s in host.last_state["seats"]] == [[0, 2], [1, 3]]


def test_only_the_host_changes_the_lobby():
    room, (_, guest) = _room(humans=2, bots=0)
    for msg in ({"type": "add_bot", "bot": "tactician"}, {"type": "start"}, {"type": "settings", "changes": {}}):
        with pytest.raises(RoomError, match="host"):
            room.handle(guest.member_id, msg)
    assert [s["name"] for s in guest.last_state["seats"]] == ["Human 0", "Human 1"]


def test_settings_cannot_change_during_a_game():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "settings", "changes": {"teams": True}})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "start"})


def test_a_table_of_bots_or_a_bot_brainteaser_cannot_start():
    room = Room("TEST", delay_scale=0.0)
    host = room.join(TOKENS[0], "Host")
    room.handle(host.id, {"type": "stand"})
    room.handle(host.id, {"type": "add_bot", "bot": "tactician"})
    with pytest.raises(RoomError):
        room.handle(host.id, {"type": "start"})


# ------------------------------------------------------------------ snapshots
def test_snapshots_say_what_the_player_may_do():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    g = host.last_state["game"]
    assert g["me"]["my_turn"] and g["me"]["color"] == 0 and g["variant"] == "classic"
    zone = g["me"]["zones"]["0"]
    assert len(zone["forbid"]) == 400 and zone["touch"].count("1") == 4  # the four corners
    assert "playable" not in zone  # the helpers are off by default: nothing says what fits, as in the box
    assert g["current"] == 0 and g["controller"] == 0 and g["left"] == [89] * 4


def test_the_table_helpers_are_off_until_the_host_turns_them_on():
    room, (host,) = _room()
    assert room.settings.assist is False
    room.handle(host.member_id, {"type": "settings", "changes": {"assist": True}})
    assert host.last_state["settings"]["assist"] is True
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "settings", "changes": {"assist": "yes"}})
    room.handle(host.member_id, {"type": "start"})
    zone = host.last_state["game"]["me"]["zones"]["0"]
    assert sorted(zone["playable"]) == [p for p in range(21) if p != 18]  # the X cannot cover a corner
    # a brainteaser gets them too, for every colour
    puzzle, (solo,) = _room(bots=0, puzzle="tetro", assist=True)
    puzzle.handle(solo.member_id, {"type": "start"})
    assert all("playable" in z for z in solo.last_state["game"]["me"]["zones"].values())


def test_other_players_get_no_move_options():
    room, (a, b) = _room(humans=2, bots=0)
    room.handle(a.member_id, {"type": "start"})
    assert a.last_state["game"]["me"]["my_turn"]
    assert b.last_state["game"]["me"] == {"colors": [1, 3], "my_turn": False}  # two seats: two colours each
    spectator = room.join(TOKENS[2], "Watcher")
    snap = room.state_for(spectator.id)
    assert snap["game"]["me"] is None and snap["you"]["seat"] is None


def test_a_brainteaser_offers_every_colour_and_undo():
    room, (host,) = _room(bots=0, puzzle="tetro")
    room.handle(host.member_id, {"type": "start"})
    me = host.last_state["game"]["me"]
    assert set(me["zones"]) == {"0", "1", "2", "3"} and me["can_undo"] is False
    assert me["zones"]["0"]["touch"] is None  # no corner rule in the tiling puzzles
    acts = [a for a in room.game.legal_actions() if a["type"] == "place"]  # type: ignore[union-attr]
    room.handle(host.member_id, {"type": "action", "action": acts[0]})
    assert host.last_state["game"]["me"]["can_undo"] is True
    room.handle(host.member_id, {"type": "action", "action": {"type": "undo"}})
    assert host.last_state["game"]["moves"] == 0


def test_illegal_actions_are_errors_and_change_nothing():
    room, (host, guest) = _room(humans=2, bots=0)
    room.handle(host.member_id, {"type": "start"})
    with pytest.raises(RoomError, match="turn"):
        room.handle(guest.member_id, {"type": "action", "action": {"type": "place", "cells": [[19, 0]]}})
    with pytest.raises(RoomError, match="corner"):
        room.handle(host.member_id, {"type": "action", "action": {"type": "place", "cells": [[5, 5]]}})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "action", "action": "place"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "action", "action": {"type": "undo"}})
    assert room.game.moves == 0  # type: ignore[union-attr]
    spectator = room.join(TOKENS[2], "Watcher")
    with pytest.raises(RoomError, match="watching"):
        room.handle(spectator.id, {"type": "action", "action": {"type": "place", "cells": [[0, 0]]}})


# ------------------------------------------------------------------ whole games
@pytest.mark.parametrize(
    ("humans", "bots", "settings", "variant"),
    [
        (1, 3, {}, "classic"),
        (2, 2, {"teams": True}, "teams"),
        (1, 1, {}, "duo"),
        (2, 1, {}, "trio"),
        (1, 2, {}, "trio"),
    ],
)
def test_a_whole_game_through_the_protocol(humans, bots, settings, variant):
    room, inboxes = _room(humans, bots, **settings)
    room.handle(inboxes[0].member_id, {"type": "start"})
    assert room.game and room.game.v.key == variant
    _play(room, inboxes)
    assert room.status == "game_over"
    state = inboxes[0].last_state
    assert state["game"]["result"]["winners"] and state["game"]["phase"] == "over"
    assert any("wins" in e["text"] or "win" in e["text"] for e in room.log if e["kind"] == "game")
    room.game.check()  # type: ignore[union-attr]
    room.handle(inboxes[0].member_id, {"type": "play_again"})
    assert room.status == "playing" and room.game.moves == 0  # type: ignore[union-attr]


def test_a_brainteaser_can_end_stuck_and_be_taken_back():
    room, (host,) = _room(bots=0, puzzle="penta")
    room.handle(host.member_id, {"type": "start"})
    rng = random.Random(2)
    while room.status == "playing":
        acts = [a for a in room.game.legal_actions() if a["type"] == "place"]  # type: ignore[union-attr]
        room.handle(host.member_id, {"type": "action", "action": rng.choice(acts)})
    assert room.status == "game_over" and not room.game.result["solved"]  # type: ignore[union-attr]
    assert host.last_state["game"]["me"]["can_undo"]
    room.handle(host.member_id, {"type": "action", "action": {"type": "undo"}})
    assert room.status == "playing"


def test_the_timer_hands_the_turn_to_the_autopilot():
    room, (host,) = _room(turn_timer=30)
    room.handle(host.member_id, {"type": "start"})
    assert room._deadline is not None and host.last_state["game"]["time_total"] == 30
    room._timeout()
    plan = room.plan()
    assert plan is not None
    plan[1]()
    assert room.game.moves == 1 and room.game.current == 1  # type: ignore[union-attr]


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
    room.handle(host.member_id, {"type": "react", "emoji": "🧩"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "react", "emoji": "💩"})


def test_config_and_pages():
    with GameClient("blokus") as client:
        cfg = client.get("/api/config").json()
        assert len(cfg["pieces"]) == 21 and cfg["colors"] == ["blue", "yellow", "red", "green"]
        assert [b["key"] for b in cfg["bots"]] == list(REGISTRY)
        assert set(cfg["variants"]) >= {"classic", "teams", "duo", "trio", *cfg["puzzles"]}
        assert cfg["variants"]["penta"]["w"] == 16 and cfg["variants"]["tetro"]["h"] == 8
        code = client.post("/api/rooms").json()["room"]
        page = client.get(f"/r/{code}")
        assert page.status_code == 200 and "Blokus" in page.text
    assert catalogue()["pieces"][3]["name"] == "V3"


def test_a_websocket_session_plays_the_first_moves():
    with GameClient("blokus") as client:
        code = client.post("/api/rooms").json()["room"]
        with client.websocket_connect(f"/ws/{code}") as ws:
            ws.send_json({"type": "hello", "token": "a" * 32, "name": "Ann"})
            assert ws.receive_json()["type"] == "welcome"
            state = ws.receive_json()
            assert state["type"] == "state" and state["status"] == "lobby"
            ws.send_json({"type": "add_bot", "bot": "tactician"})
            ws.send_json({"type": "start"})
            for _ in range(5):
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["status"] == "playing":
                    break
            assert msg["game"]["me"]["my_turn"] and msg["variant"] == "duo"
            ws.send_json({"type": "action", "action": {"type": "place", "piece": 0, "cells": [[0, 0]]}})
            while True:
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["game"] and msg["game"]["moves"] >= 1:
                    break
            assert msg["event"]["events"][0]["kind"] == "place"
            ws.send_json({"type": "action", "action": {"type": "place", "piece": 0, "cells": [[7, 7]]}})
            while True:
                msg = ws.receive_json()
                if msg["type"] == "error":
                    break
            assert msg["message"]
