"""The table (`Room`) through its protocol: lobby, permissions, snapshots, hidden cards, bots, timers, the websocket."""

from __future__ import annotations

import json
import random
from typing import Any

import pytest

from boardgames.testing import GameClient
from splendor.bots import REGISTRY
from splendor.web.room import Room, RoomError, catalogue, event_seconds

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
        room.handle(inboxes[0].member_id, {"type": "add_bot", "bot": "merchant"})
    if settings:
        room.handle(inboxes[0].member_id, {"type": "settings", "changes": settings})
    return room, inboxes


def _human_move(room: Room, inbox: Inbox, rng: random.Random) -> bool:
    game = room.game
    assert game is not None
    seat = room.seat_of(inbox.member_id)
    if seat is None or room._is_auto(seat) or game.phase == "over" or game.current != seat:
        return False
    legal = game.legal_actions(seat)
    if legal[0]["type"] == "pass":
        return False
    buys = [a for a in legal if a["type"] == "buy"]
    action = rng.choice(buys) if buys and rng.random() < 0.6 else rng.choice(legal)
    room.handle(inbox.member_id, {"type": "action", "action": action})
    return True


def _play(room: Room, inboxes: list[Inbox], limit: int = 6000) -> None:
    rng = random.Random(1)
    for _ in range(limit):
        if room.status != "playing":
            return
        if not any(_human_move(room, i, rng) for i in inboxes):
            game = room.game
            assert game is not None
            if room._is_auto(game.current) or room._must_pass(game, game.current):
                room.step_bots(limit=1)
            else:
                raise AssertionError("nobody can move")
    raise AssertionError("game did not finish")


# ------------------------------------------------------------------ lobby
def test_lobby_seats_bots_and_settings():
    room, (host,) = _room(bots=2)
    state = host.last_state
    assert [s["bot"] for s in state["seats"]] == [None, "merchant", "merchant"]
    assert [s["name"] for s in state["seats"]][1:] == ["Merchant", "Merchant 2"]
    room.handle(host.member_id, {"type": "settings", "changes": {"turn_timer": 60, "bot_speed": "fast"}})
    assert room.settings.turn_timer == 60 and room.settings.bot_speed == "fast"
    for bad in ({"turn_timer": 7}, {"bot_speed": "x"}, {"free_wall": True}, {"nonsense": 1}, {"turn_timer": True}):
        with pytest.raises(RoomError):
            room.handle(host.member_id, {"type": "settings", "changes": bad})
    assert room.settings.turn_timer == 60  # all or nothing
    room.handle(host.member_id, {"type": "remove_seat", "seat": 2})
    assert len(room.seats) == 2
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "nobody"})
    with pytest.raises(RoomError):
        for _ in range(5):
            room.handle(host.member_id, {"type": "add_bot", "bot": "merchant"})


def test_only_the_host_changes_the_lobby():
    room, (_, guest) = _room(humans=2, bots=0)
    for msg in ({"type": "add_bot", "bot": "merchant"}, {"type": "start"}, {"type": "settings", "changes": {}}):
        with pytest.raises(RoomError, match="host"):
            room.handle(guest.member_id, msg)
    assert [s["name"] for s in guest.last_state["seats"]] == ["Human 0", "Human 1"]


def test_a_game_needs_two_seats_and_a_person():
    room, (host,) = _room(bots=0)
    with pytest.raises(RoomError, match="at least 2"):
        room.handle(host.member_id, {"type": "start"})
    room.handle(host.member_id, {"type": "add_bot", "bot": "merchant"})
    room.handle(host.member_id, {"type": "stand"})
    room.handle(host.member_id, {"type": "add_bot", "bot": "merchant"})
    with pytest.raises(RoomError, match="person"):
        room.handle(host.member_id, {"type": "start"})


def test_settings_cannot_change_during_a_game():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "settings", "changes": {"turn_timer": 30}})


def test_a_second_person_can_sit_down_and_leave_the_seat():
    room, (_, guest) = _room(humans=2, bots=0)
    room.handle(guest.member_id, {"type": "stand"})
    assert len(room.seats) == 1
    room.handle(guest.member_id, {"type": "sit"})
    assert len(room.seats) == 2


# ------------------------------------------------------------------ the game
def test_turn_order_and_legal_moves_for_the_player_on_turn_only():
    room, (host, guest) = _room(humans=2, bots=0)
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None and game.current == 0
    mine, theirs = host.last_state["game"], guest.last_state["game"]
    assert mine["me"]["my_turn"] and not theirs["me"]["my_turn"] and "legal" not in theirs["me"]
    assert mine["me"]["legal"] == game.legal_actions(0)
    with pytest.raises(RoomError, match="not your turn"):
        room.handle(guest.member_id, {"type": "action", "action": game.legal_actions(0)[0]})
    room.handle(host.member_id, {"type": "action", "action": {"type": "take3", "colors": [0, 1, 2]}})
    assert host.last_state["event"]["kind"] == "move" and host.last_state["event"]["events"][0]["kind"] == "take"
    assert game.current == 1 and guest.last_state["game"]["me"]["my_turn"]
    assert host.last_state["game"]["players"][0]["tokens"] == [1, 1, 1, 0, 0, 0]


def test_a_card_reserved_blind_reaches_its_owner_only():
    room, (host, guest) = _room(humans=2, bots=0)
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    top = game.decks[1][-1]
    room.handle(host.member_id, {"type": "action", "action": {"type": "reserve", "from": "deck", "level": 2}})
    mine = host.last_state
    theirs = guest.last_state
    assert mine["game"]["players"][0]["reserved"] == [{"card": top, "level": 2, "secret": True}]
    assert theirs["game"]["players"][0]["reserved"] == [{"card": None, "level": 2, "secret": True}]
    assert mine["event"]["events"][0]["card"] == top and theirs["event"]["events"][0]["card"] is None
    assert str(top) not in json.dumps(theirs["game"]["players"][0]) and f'"card": {top}' not in json.dumps(
        theirs["event"]
    )
    # a face-up card reserved is known to all
    room.handle(
        guest.member_id, {"type": "action", "action": {"type": "reserve", "from": "market", "level": 1, "slot": 0}}
    )
    shown = guest.last_state["game"]["players"][1]["reserved"][0]
    assert host.last_state["game"]["players"][1]["reserved"][0] == shown and shown["card"] is not None


def test_no_snapshot_leaks_the_decks_or_the_seed():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    state = host.last_state["game"]
    assert state["decks"] == [len(d) for d in game.decks]
    text = json.dumps(host.messages)
    for deck in game.decks:
        assert json.dumps(deck) not in text
    assert "rng" not in text and '"seed"' not in text


def test_spectators_see_the_table_but_cannot_play():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    spectator = _join(room, 1)
    assert spectator.last_state["you"]["seat"] is None and spectator.last_state["game"]["me"] is None
    with pytest.raises(RoomError, match="watching"):
        room.handle(spectator.member_id, {"type": "action", "action": room.game.legal_actions(0)[0]})  # type: ignore[union-attr]


def test_a_whole_game_with_a_human_and_bots_for_each_player_count():
    for players in (2, 3, 4):
        room, inboxes = _room(bots=players - 1)
        room.handle(inboxes[0].member_id, {"type": "start"})
        _play(room, inboxes)
        assert room.status == "game_over"
        state = inboxes[0].last_state["game"]
        assert state["phase"] == "over" and state["result"]["winners"] and state["current"] is None
        assert any("wins" in e.get("text", "") or "win" in e.get("text", "") for e in room.log)
        room.game.check()  # type: ignore[union-attr]


def test_a_game_with_two_people_and_a_bot_ends_and_can_be_played_again():
    room, inboxes = _room(humans=2, bots=1)
    room.handle(inboxes[0].member_id, {"type": "start"})
    _play(room, inboxes)
    first = room.game
    with pytest.raises(RoomError, match="host"):
        room.handle(inboxes[1].member_id, {"type": "play_again"})
    room.handle(inboxes[0].member_id, {"type": "play_again"})
    assert room.game is not first and room.game_no == 2 and room.status == "playing"


def test_the_return_and_noble_phases_are_asked_of_the_player():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    while game.current != 0:
        room.step_bots(limit=1)
    held = [3, 2, 2, 2, 0]
    game.players[0].tokens[:5] = held
    for c in range(4):
        game.bank[c] -= held[c]
    room.handle(host.member_id, {"type": "action", "action": {"type": "take2", "color": 4}})
    state = host.last_state["game"]
    assert state["phase"] == "return" and state["excess"] == 1 and state["me"]["my_turn"] and state["current"] == 0
    assert all(a["type"] == "return" and sum(a["tokens"]) == 1 for a in state["me"]["legal"])
    room.handle(host.member_id, {"type": "action", "action": state["me"]["legal"][0]})
    assert host.last_state["game"]["phase"] == "play" and host.last_state["game"]["current"] == 1


def test_a_player_with_nothing_to_do_passes_by_itself():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    while game.current != 0:
        room.step_bots(limit=1)
    game.bank[:] = [0] * 6
    for lv in range(3):
        game.decks[lv].clear()
        game.market[lv] = [None] * 4
    assert game.legal_actions(0) == [{"type": "pass"}]
    assert room.plan() is not None
    room.step_bots(limit=1)
    assert game.current != 0


def test_an_illegal_action_is_an_error_message_not_a_crash():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    for bad in (
        None,
        3,
        "take3",
        {"type": "take3"},
        {"type": "take3", "colors": [0, 0, 0]},
        {"type": "buy", "from": "market", "level": 1, "slot": 0},
    ):
        with pytest.raises(RoomError):
            room.handle(host.member_id, {"type": "action", "action": bad})
    assert room.game.moves == 0  # type: ignore[union-attr]


def test_bots_wait_for_the_browsers_animations():
    room = Room("TEST", delay_scale=1.0, seed=3)
    host = room.join(TOKENS[0], "Host")
    room.handle(host.id, {"type": "add_bot", "bot": "merchant"})
    room.start()
    game = room.game
    assert game is not None
    assert game.current == 0 and room.plan() is None  # the human is up, there is no timer


def test_event_seconds_add_up_the_events():
    assert event_seconds([{"kind": "take"}]) == pytest.approx(0.8)
    buy = [{"kind": "buy"}, {"kind": "refill"}, {"kind": "noble"}, {"kind": "turn"}]
    assert event_seconds(buy) == pytest.approx(1.0 + 0.55 + 1.1)
    assert event_seconds([{"kind": "return"}, {"kind": "reserve"}, {"kind": "refill"}]) == pytest.approx(
        0.7 + 0.9 + 0.55
    )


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
    room.handle(host.member_id, {"type": "action", "action": {"type": "take3", "colors": [0, 1, 2]}})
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
    room.handle(host.member_id, {"type": "react", "emoji": "💎"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "react", "emoji": "💩"})


def test_the_log_tells_what_happened():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    room.handle(host.member_id, {"type": "action", "action": {"type": "take3", "colors": [0, 1, 2]}})
    room.handle(
        host.member_id, {"type": "action", "action": room.game.legal_actions(0)[0]}
    ) if room.game.current == 0 else None  # type: ignore[union-attr]
    texts = [e.get("text", "") for e in room.log]
    assert any("takes diamond" in t or "takes" in t for t in texts)


def test_config_and_pages():
    with GameClient("splendor") as client:
        cfg = client.get("/api/config").json()
        assert len(cfg["cards"]) == 90 and len(cfg["nobles"]) == 10
        assert cfg["gems"] == ["white", "blue", "green", "red", "black"] and cfg["gem_names"][0] == "diamond"
        assert cfg["supply"] == {"2": 4, "3": 5, "4": 7} and cfg["gold"] == 5 and cfg["win_points"] == 15
        assert [b["key"] for b in cfg["bots"]] == list(REGISTRY)
        code = client.post("/api/rooms").json()["room"]
        page = client.get(f"/r/{code}")
        assert page.status_code == 200 and "Splendor" in page.text
    assert catalogue()["token_limit"] == 10


def test_a_websocket_session_plays_the_first_moves():
    with GameClient("splendor") as client:
        code = client.post("/api/rooms").json()["room"]
        with client.websocket_connect(f"/ws/{code}") as ws:
            ws.send_json({"type": "hello", "token": "a" * 32, "name": "Ann"})
            assert ws.receive_json()["type"] == "welcome"
            state = ws.receive_json()
            assert state["type"] == "state" and state["status"] == "lobby"
            ws.send_json({"type": "add_bot", "bot": "merchant"})
            ws.send_json({"type": "start"})
            for _ in range(6):
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["status"] == "playing":
                    break
            game = msg["game"]
            assert game["me"]["my_turn"] and len(game["market"]) == 3 and game["me"]["legal"]
            ws.send_json({"type": "action", "action": game["me"]["legal"][0]})
            while True:
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["game"] and msg["game"]["moves"] >= 1:
                    break
            assert msg["event"]["events"][0]["kind"] in ("buy", "take", "reserve")
            ws.send_json({"type": "action", "action": {"type": "take2", "color": 99}})
            while True:
                msg = ws.receive_json()
                if msg["type"] == "error":
                    break
            assert msg["message"]
