"""The table (`Room`) driven through its protocol: lobby, permissions, snapshots, bots, timers, a smoke test."""

from __future__ import annotations

import asyncio
import json
from typing import Any

import pytest

from boardgames.testing import GameClient
from carcassonne.bots import REGISTRY
from carcassonne.game import tiles as T
from carcassonne.game.engine import Phase
from carcassonne.web.room import Room, RoomError, catalogue

TOKENS = ["a" * 32, "b" * 32, "c" * 32, "e" * 32, "f" * 32, "1" * 32]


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
        room.handle(inboxes[0].member_id, {"type": "add_bot", "bot": "seneschal"})
    if settings:
        room.handle(inboxes[0].member_id, {"type": "settings", "changes": settings})
    return room, inboxes


def _human_turn(room: Room, inbox: Inbox) -> bool:
    """The first legal move the server offered this human, through the protocol. False when it is not their turn."""
    game = room.game
    assert game is not None
    seat = room.seat_of(inbox.member_id)
    if seat is None or game.current != seat or room._is_auto(seat):
        return False
    me = inbox.last_state["game"]["me"]
    x, y, rots = me["placements"][0]
    rot, pieces = rots[0]
    room.handle(
        inbox.member_id,
        {
            "type": "action",
            "action": {"type": "play", "x": x, "y": y, "rot": rot, "piece": pieces[0] if pieces else None},
        },
    )
    return True


def _play(room: Room, inboxes: list[Inbox], limit: int = 5000) -> None:
    for _ in range(limit):
        if room.status != "playing":
            return
        if not any(_human_turn(room, i) for i in inboxes):
            room.step_bots(limit=1)
    raise AssertionError("game did not finish")


# ------------------------------------------------------------------ lobby
def test_lobby_seats_bots_and_settings():
    room, (host, guest) = _room(humans=2, bots=0)
    assert [s.name for s in room.seats] == ["Human 0", "Human 1"]
    for _ in range(3):
        room.handle(host.member_id, {"type": "add_bot", "bot": "seneschal"})
    assert [s.name for s in room.seats][2:] == ["Seneschal", "Seneschal 2", "Seneschal 3"]
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "seneschal"})  # five seats are taken
    room.handle(host.member_id, {"type": "remove_seat", "seat": 4})
    assert len(room.seats) == 4
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "add_bot", "bot": "seneschal"})  # only the host
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "start"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "nobody"})


def test_settings_are_validated_all_or_nothing():
    room, (host,) = _room(bots=0)
    for bad in (
        {"turn_timer": 7},
        {"turn_timer": 30, "bot_speed": "warp"},
        {"bot_speed": 3},
        {"colour": "red"},
        {"turn_timer": True},
    ):
        before = (room.settings.turn_timer, room.settings.bot_speed)
        with pytest.raises(RoomError):
            room.handle(host.member_id, {"type": "settings", "changes": bad})
        assert (room.settings.turn_timer, room.settings.bot_speed) == before
    room.handle(host.member_id, {"type": "settings", "changes": {"turn_timer": 60, "bot_speed": "fast"}})
    assert (room.settings.turn_timer, room.settings.bot_speed) == (60, "fast")


def test_settings_and_seats_only_in_the_lobby():
    room, (host,) = _room(bots=1)
    room.handle(host.member_id, {"type": "start"})
    for msg in (
        {"type": "settings", "changes": {"turn_timer": 30}},
        {"type": "add_bot", "bot": "seneschal"},
        {"type": "start"},
    ):
        with pytest.raises(RoomError):
            room.handle(host.member_id, msg)


def test_two_players_are_needed():
    room, (host,) = _room(bots=0)
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "start"})
    room.handle(host.member_id, {"type": "add_bot", "bot": "seneschal"})
    room.handle(host.member_id, {"type": "start"})
    assert room.status == "playing" and len(host.last_state["seats"]) == 2


def test_the_five_colours_follow_the_seats():
    room, (host,) = _room(bots=4)
    room.handle(host.member_id, {"type": "start"})
    assert [s["color"] for s in host.last_state["seats"]] == ["red", "blue", "green", "yellow", "black"]


# ------------------------------------------------------------------ playing
@pytest.mark.parametrize("bots", [1, 2, 4])
def test_a_human_and_bots_play_a_whole_game(bots):
    room, inboxes = _room(humans=1, bots=bots)
    room.handle(inboxes[0].member_id, {"type": "start"})
    _play(room, inboxes)
    assert room.status == "game_over"
    g = inboxes[0].last_state["game"]
    assert g["phase"] == "over" and g["result"]["winners"] and len(g["result"]["scores"]) == bots + 1
    assert g["meeples"] == [] and g["tile"] is None and g["stack"] == 0
    assert any("win" in e["text"] for e in room.log if e["kind"] == "game")


def test_two_humans_play_and_replay():
    room, inboxes = _room(humans=2, bots=1)
    room.handle(inboxes[0].member_id, {"type": "start"})
    _play(room, inboxes)
    room.handle(inboxes[0].member_id, {"type": "play_again"})
    assert room.status == "playing" and room.game_no == 2 and room.game is not None and room.game.turn >= 1
    with pytest.raises(RoomError):
        room.handle(inboxes[1].member_id, {"type": "to_lobby"})  # only the host
    room.handle(inboxes[0].member_id, {"type": "to_lobby"})
    assert room.status == "lobby" and room.game is None


def test_only_the_player_on_turn_acts_and_errors_do_not_move_the_game():
    room, inboxes = _room(humans=2, bots=0)
    room.handle(inboxes[0].member_id, {"type": "start"})
    game = room.game
    assert game is not None
    me, other = inboxes[game.current], inboxes[1 - game.current]
    play = {"type": "play", "x": 9, "y": 9, "rot": 0, "piece": None}
    with pytest.raises(RoomError):
        room.handle(other.member_id, {"type": "action", "action": {**play, "x": 1, "y": 0}})
    for bad in (
        None,
        "play",
        [],
        play,
        {"type": "pick"},
        {"type": "play"},
        {"type": "play", "x": 1, "y": 0, "rot": 0, "piece": 99},
    ):
        with pytest.raises(RoomError):
            room.handle(me.member_id, {"type": "action", "action": bad})
    assert game.moves == 0 and len(game.order) == 1


def test_a_spectator_cannot_act():
    room, (host,) = _room(bots=1)
    room.handle(host.member_id, {"type": "start"})
    watcher = _join(room, 3)
    assert watcher.last_state["you"]["seat"] is None and watcher.last_state["game"]["me"] is None
    with pytest.raises(RoomError):
        room.handle(
            watcher.member_id, {"type": "action", "action": {"type": "play", "x": 1, "y": 0, "rot": 0, "piece": None}}
        )


def test_chat_reactions_rename():
    room, (host,) = _room(bots=0)
    room.handle(host.member_id, {"type": "chat", "text": "hello  there"})
    assert room.log[-1]["text"] == "hello there"
    room.handle(host.member_id, {"type": "react", "emoji": "🏰"})
    assert host.messages[-1] == {"type": "react", "member": host.member_id, "seat": 0, "emoji": "🏰"}
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "react", "emoji": "💩"})
    room.handle(host.member_id, {"type": "rename", "name": "Ada"})
    assert room.seats[0].name == "Ada"


# ------------------------------------------------------------------ snapshots
def test_snapshot_describes_the_table_and_what_this_player_may_do():
    room, (host,) = _room(bots=2)
    room.handle(host.member_id, {"type": "start"})
    room.step_bots()
    game = room.game
    assert game is not None
    g = host.last_state["game"]
    assert g["phase"] == "play" and g["current"] == 0 and g["me"]["my_turn"] is True
    assert (
        g["tile"] == game.tile and g["stack"] == len(game.stack) and g["supply"] == [game.supply(i) for i in range(3)]
    )
    assert g["board"][0][:4] == [0, 0, T.START, 0]
    assert sum(g["unseen"].values()) == len(game.stack)
    # the places offered are exactly the legal ones, with the followers each would allow
    offered = {(x, y, r): pieces for x, y, rots in g["me"]["placements"] for r, pieces in rots}
    assert set(offered) == set(game.placements())
    for (x, y, r), pieces in offered.items():
        assert pieces == game.follower_pieces(game.tile or "", x, y, r, 0)


def test_the_snapshot_never_shows_the_order_of_the_stack():
    room, (host, guest) = _room(humans=2, bots=0)
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    blob = json.dumps(host.last_state)
    assert '"stack": ' + str(len(game.stack)) in blob and '"stack": [' not in blob
    # only counts of what remains are public (a table of 71 tiles), never a sequence
    st = host.last_state["game"]
    assert isinstance(st["stack"], int) and all(isinstance(v, int) for v in st["unseen"].values())
    a, b = host.last_state["game"], guest.last_state["game"]
    assert {k: v for k, v in a.items() if k != "me"} == {k: v for k, v in b.items() if k != "me"}
    other = guest if game.current == 0 else host
    assert other.last_state["game"]["me"] is None


def test_events_name_what_the_browsers_animate():
    room, (host,) = _room(bots=1)
    room.handle(host.member_id, {"type": "start"})
    assert host.last_state["event"]["kind"] == "game_start"
    room.step_bots()
    g = host.last_state["game"]
    x, y, rots = g["me"]["placements"][0]
    rot, pieces = rots[0]
    room.handle(
        host.member_id,
        {
            "type": "action",
            "action": {"type": "play", "x": x, "y": y, "rot": rot, "piece": pieces[0] if pieces else None},
        },
    )
    kinds = [e["kind"] for e in host.last_state["event"]["events"]]
    assert kinds[0] == "tile" and ("meeple" in kinds) == bool(pieces) and "draw" in kinds


# ------------------------------------------------------------------ bots, timers, autopilot
def test_plan_waits_for_the_browsers_to_animate():
    room = Room("TEST", delay_scale=1.0, seed=5)
    host = room.join(TOKENS[0], "H")
    room.connect(Inbox(host.id))
    room.handle(host.id, {"type": "add_bot", "bot": "seneschal"})
    room.handle(host.id, {"type": "start"})
    plan = room.plan()
    if room.game and room._is_auto(room.game.current):
        assert plan is not None and plan[0] > 0.5


def test_the_turn_timer_hands_the_turn_to_the_autopilot():
    room, (host,) = _room(bots=1, turn_timer=30)
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    room.step_bots()
    assert "time_left" in host.last_state["game"]
    room._timeout()
    assert room._is_auto(game.current)
    room.step_bots()
    assert game.current == 0 or room.status != "playing"


def test_offline_players_can_be_replaced_by_the_autopilot():
    room, (host, guest) = _room(humans=2, bots=0)
    room.handle(host.member_id, {"type": "start"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "autoplay", "seat": 1, "on": True})  # still connected
    room.disconnect(guest)
    room.handle(host.member_id, {"type": "autoplay", "seat": 1, "on": True})
    assert room.seats[1].autoplay
    room.step_bots()
    game = room.game
    assert game is not None and (game.current == 0 or room.status != "playing")


def test_a_crashing_bot_sends_the_table_back_to_the_lobby():
    async def run() -> None:
        room, (host,) = _room(bots=1)
        room.handle(host.member_id, {"type": "start"})
        room.seats[1].agent.act = lambda view: 1 / 0  # type: ignore[union-attr]
        task = asyncio.create_task(room.drive())
        for _ in range(200):
            game = room.game
            if game is not None and game.current == 0 and not room._is_auto(0):
                me = host.last_state["game"]["me"]
                x, y, rots = me["placements"][0]
                room.handle(
                    host.member_id,
                    {"type": "action", "action": {"type": "play", "x": x, "y": y, "rot": rots[0][0], "piece": None}},
                )
            await asyncio.sleep(0.01)
            if room.status == "lobby":
                break
        room.close()
        await task
        assert room.status == "lobby"

    asyncio.run(run())


def test_drive_plays_a_whole_bot_game_off_the_event_loop():
    async def run() -> None:
        room = Room("TEST", delay_scale=0.0, seed=2)
        host = room.join(TOKENS[0], "H")
        for _ in range(3):
            room.handle(host.id, {"type": "add_bot", "bot": "seneschal"})
        room.handle(host.id, {"type": "stand"})
        room.handle(host.id, {"type": "start"})
        task = asyncio.create_task(room.drive())
        for _ in range(3000):
            await asyncio.sleep(0.01)
            if room.status == "game_over":
                break
        room.close()
        await task
        assert room.status == "game_over"
        assert room.game is not None and room.game.phase == Phase.OVER

    asyncio.run(run())


# ------------------------------------------------------------------ HTTP / WebSocket
def test_config_serves_the_whole_catalogue_once():
    cat = catalogue()
    assert len(cat["tiles"]) == 24 and cat["start"] == "D" and cat["followers"] == 7 and cat["max_seats"] == 5
    assert cat["rotations"]["U"] == [0, 1] and cat["tiles"]["A"]["pieces"][0]["kind"] == "monastery"
    with GameClient("carcassonne", delay_scale=0.0) as client:
        config = client.get("/api/config").json()
        assert [b["key"] for b in config["bots"]] == list(REGISTRY)
        code = client.post("/api/rooms").json()["room"]
        page = client.get(f"/r/{code}")
        assert page.status_code == 200 and "/g/carcassonne/static/~" in page.text
        for name in ("app.js", "board.js", "art.js", "rules.js", "sound.js", "style.css"):
            assert client.get(f"/static/{name}").status_code == 200


def test_websocket_handshake_and_a_move():
    with GameClient("carcassonne", delay_scale=0.0) as client:
        code = client.post("/api/rooms").json()["room"]
        with client.websocket_connect(f"/ws/{code}") as ws:
            ws.send_json({"token": TOKENS[0], "name": "Ada"})
            assert ws.receive_json()["type"] == "welcome"
            assert ws.receive_json()["status"] == "lobby"
            ws.send_json({"type": "add_bot", "bot": "seneschal"})
            ws.send_json({"type": "start"})
            for _ in range(60):
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["status"] == "playing" and msg["game"]["me"]:
                    break
            x, y, rots = msg["game"]["me"]["placements"][0]
            ws.send_json(
                {"type": "action", "action": {"type": "play", "x": x, "y": y, "rot": rots[0][0], "piece": None}}
            )
            for _ in range(60):
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["event"] and msg["event"]["kind"] == "move":
                    break
            assert msg["event"]["events"][0]["kind"] == "tile" and len(msg["game"]["board"]) >= 2
            ws.send_json({"type": "action", "action": {"type": "play", "x": 99, "y": 99, "rot": 0, "piece": None}})
            for _ in range(60):
                msg = ws.receive_json()
                if msg["type"] == "error":
                    break
            assert msg["type"] == "error"
