"""The table (`Room`) driven through its protocol: lobby, permissions, snapshots, bots, timers, hidden information."""

from __future__ import annotations

import json
import random
from typing import Any

import pytest

from boardgames.testing import GameClient
from wondersduel.bots import REGISTRY
from wondersduel.game.data import CARDS
from wondersduel.web.room import Room, RoomError
from wondersduel.web.spec import catalogue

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
    for _ in range(bots):
        room.handle(inboxes[0].member_id, {"type": "add_bot", "bot": next(iter(REGISTRY))})
    if settings:
        room.handle(inboxes[0].member_id, {"type": "settings", "changes": settings})
    return room, inboxes


def _human_move(room: Room, inbox: Inbox) -> bool:
    game = room.game
    assert game is not None
    seat = room.seat_of(inbox.member_id)
    if seat is None or room._actor(game) != seat:
        return False
    action = random.Random(game.turn + len(game.discard)).choice(game.legal_actions(seat))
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
        room.handle(host.member_id, {"type": "add_bot", "bot": "vizier"})  # both seats taken
    room.handle(host.member_id, {"type": "remove_seat", "seat": 1})
    room.handle(host.member_id, {"type": "add_bot", "bot": "vizier"})
    assert room.seats[1].bot == "vizier"
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "settings", "changes": {"first": "fixed"}})  # host only
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "settings", "changes": {"first": "fixed", "bot_speed": "warp"}})
    assert room.settings.first == "random"  # all or nothing
    room.handle(host.member_id, {"type": "settings", "changes": {"first": "fixed", "bot_speed": "fast"}})
    assert room.settings.first == "fixed" and room.settings.bot_speed == "fast"
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "nobody"})


def test_cannot_start_alone_and_only_the_host_starts():
    room, (host,) = _room(bots=0)
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "start"})
    room, (host, guest) = _room(humans=2, bots=0)
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "start"})


def test_the_first_player_is_the_first_seat_or_drawn():
    room, (host,) = _room(first="fixed")
    room.handle(host.member_id, {"type": "start"})
    assert room.seats[0].name == "Human 0" and room.game is not None
    seen = set()
    for seed in range(12):
        r = Room("T", delay_scale=0.0, seed=seed)
        h = _join(r, 0)
        r.handle(h.member_id, {"type": "add_bot", "bot": "vizier"})
        r.handle(h.member_id, {"type": "start"})
        seen.add(r.seats[0].name)
    assert seen == {"Human 0", "Vizier"}


# ------------------------------------------------------------------ playing
def test_only_the_player_who_must_act_can_act():
    room, (host, guest) = _room(humans=2, bots=0, first="fixed")
    room.handle(host.member_id, {"type": "start"})
    state = host.last_state["game"]
    assert state["pending"]["kind"] == "wonder" and state["pending"]["seat"] == 0
    action = {"type": "pick_wonder", "wonder": state["offer"][0]}
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "action", "action": action})  # not your turn
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "action", "action": {"type": "pick_wonder", "wonder": "nope"}})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "action", "action": "not a dict"})
    room.handle(host.member_id, {"type": "action", "action": action})
    assert guest.last_state["game"]["pending"]["seat"] == 1


def test_a_whole_game_with_a_bot_through_the_protocol():
    room, inboxes = _room(bots=1)
    room.handle(inboxes[0].member_id, {"type": "start"})
    _play(room, inboxes)
    assert room.status == "game_over"
    game = room.game
    assert game is not None and game.over
    game.check()
    state = inboxes[0].last_state["game"]
    assert state["over"] and state["win_reason"] and state["score"][0]["total"] >= 0
    assert any("wins" in e.get("text", "") or "shared" in e.get("text", "") for e in room.log)


def test_two_humans_play_a_whole_game():
    room, inboxes = _room(humans=2, bots=0)
    room.handle(inboxes[0].member_id, {"type": "start"})
    _play(room, inboxes)
    assert room.status == "game_over"


def test_bots_play_alone():
    room = Room("TEST", delay_scale=0.0, seed=2)
    host = _join(room, 0)
    room.handle(host.member_id, {"type": "stand"})
    for _ in range(2):
        room.handle(host.member_id, {"type": "add_bot", "bot": "vizier"})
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
    room, (host,) = _room(bots=1, turn_timer=30, first="fixed")
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    assert room._deadline is not None  # the human opens the Wonder draft
    room._timeout()
    assert (game.wonders[0] and game.pending is None) or game.pending["seat"] != 0 or game.current != 0
    for _ in range(20):  # play the draft out, then it is the human's turn in Age I
        room.step_bots()
        if game.phase == "play" and room._actor(game) == 0:
            break
        room._timeout()
    turn = game.turn
    room._timeout()
    assert (game.turn > turn and game.current != 0) or game.over


def test_a_disconnected_players_seat_can_be_put_on_autopilot():
    room, (host, guest) = _room(humans=2, bots=0, first="fixed")
    room.handle(host.member_id, {"type": "start"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "autoplay", "seat": 1, "on": True})  # still connected
    room.disconnect(guest)
    room.handle(host.member_id, {"type": "autoplay", "seat": 1, "on": True})
    assert room.seats[1].autoplay


# ------------------------------------------------------------------ hidden information
def test_nothing_hidden_ever_reaches_a_client():
    room, inboxes = _room(humans=2, bots=0, first="fixed")
    watcher = Inbox(room.join(TOKENS[2], "Watcher").id)
    room.connect(watcher)
    room.handle(inboxes[0].member_id, {"type": "start"})
    game = room.game
    assert game is not None
    for _ in range(300):
        if room.status != "playing":
            break
        if game.phase == "play":
            secret = {c for c, up in zip(game.slot_card, game.slot_up, strict=True) if c and not up}
            secret |= set(game.box_cards) | {c for a in (1, 2, 3) for c in game.decks[a]}
            secret -= {c for c, up in zip(game.slot_card, game.slot_up, strict=True) if c and up}
            secret -= set(game.discard) | {c for cs in game.cards for c in cs}
            for box in (*inboxes, watcher):
                text = json.dumps(box.last_state)
                assert not [c for c in secret if f'"{c}"' in text], "a face-down card reached a client"
                assert not [
                    t for t in game.box_tokens if f'"{t}"' in json.dumps(box.last_state["game"]["board_tokens"])
                ]
        seat = room._actor(game)
        room.handle(
            inboxes[seat].member_id,
            {"type": "action", "action": random.Random(game.turn + 3).choice(game.legal_actions(seat))},
        )
    assert watcher.last_state["game"]["legal"] == [] and watcher.last_state["game"]["costs"] == []


def test_each_viewer_gets_only_their_own_moves():
    room, (a, b) = _room(humans=2, bots=0, first="fixed")
    room.handle(a.member_id, {"type": "start"})
    while room.game.phase == "draft":
        seat = room._actor(room.game)
        box = (a, b)[seat]
        room.handle(box.member_id, {"type": "action", "action": room.game.legal_actions(seat)[0]})
    assert a.last_state["game"]["legal"] and not b.last_state["game"]["legal"]
    assert a.last_state["game"]["costs"]  # what the cards would cost *you*: each viewer gets their own
    assert {c["card"] for c in a.last_state["game"]["costs"]} == {c["card"] for c in b.last_state["game"]["costs"]}


def test_the_great_library_options_go_only_to_the_player_who_chooses():
    room, (a, b) = _room(humans=2, bots=0, first="fixed")
    room.handle(a.member_id, {"type": "start"})
    g = room.game
    while g.phase == "draft":
        seat = room._actor(g)
        room.handle((a, b)[seat].member_id, {"type": "action", "action": g.legal_actions(seat)[0]})
    g.wonders[0] = ["great_library"]
    g.coins[0] = 60
    from wd_helpers import serve

    serve(g, "baths")
    room.handle(
        a.member_id, {"type": "action", "action": {"type": "wonder", "card": "baths", "wonder": "great_library"}}
    )
    assert len(a.last_state["game"]["pending"]["options"]) == 3 and b.last_state["game"]["pending"]["options"] == []


def test_config_carries_the_catalogue_once():
    cat = catalogue()
    assert len(cat["cards"]) == len(CARDS) == 73 and len(cat["wonders"]) == 12 and len(cat["tokens"]) == 10
    assert cat["bots"] and cat["layouts"]["1"] and cat["chains"]
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    assert "cards" not in host.last_state and "layouts" not in json.dumps(host.last_state)  # never in a snapshot


def test_served_pages_and_a_websocket_round_trip():
    with GameClient("wondersduel", delay_scale=0.0) as client:
        assert client.get("/api/config").json()["cards"]
        code = client.post("/api/rooms").json()["room"]
        assert client.get(f"/r/{code}").status_code == 200
        with client.websocket_connect(f"/ws/{code}") as ws:
            ws.send_json({"type": "hello", "token": "d" * 32, "name": "Dima"})
            assert ws.receive_json()["type"] == "welcome"
            state = ws.receive_json()
            assert state["type"] == "state" and state["status"] == "lobby"
            ws.send_json({"type": "add_bot", "bot": "vizier"})
            ws.send_json({"type": "start"})
            got = []
            for _ in range(6):
                got.append(ws.receive_json())
                if got[-1].get("status") == "playing":
                    break
            assert got[-1]["status"] == "playing" and got[-1]["game"]["phase"] == "draft"
