"""The table (`Room`) driven through its protocol: lobby, permissions, snapshots, bots, hidden information."""

from __future__ import annotations

import json
import random
from typing import Any

import pytest

from boardgames.testing import GameClient
from witcher.game import data as D
from witcher.web.room import Room, RoomError
from witcher.web.spec import catalogue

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
    room.handle(inboxes[0].member_id, {"type": "hero", "hero": "triss"})
    for hero in ("geralt", "yarpen", "dandelion")[:bots]:
        room.handle(inboxes[0].member_id, {"type": "add_bot", "bot": "wolf", "hero": hero})
    if settings:
        room.handle(inboxes[0].member_id, {"type": "settings", "changes": settings})
    return room, inboxes


def _human_moves(room: Room, inboxes: list[Inbox], rng: random.Random, limit: int = 20000) -> None:
    for _ in range(limit):
        if room.status != "playing":
            return
        game = room.game
        assert game is not None
        who = room._actor(game)
        member = next((i for i in inboxes if room.seat_of(i.member_id) == who), None)
        if member is None:
            room.step_bots(limit=1)
            continue
        acts = [a for a in game.legal_actions(who) if a["t"] != "trade"]
        if game.pending["kind"] == "turn":
            ends = [a for a in acts if a["t"] == "end"]
            a = ends[0] if ends and rng.random() < 0.7 else rng.choice(acts)
        else:
            a = rng.choice(acts)
        room.handle(member.member_id, {"type": "action", "action": a})
    raise AssertionError("game did not finish")


# ------------------------------------------------------------------ lobby
def test_heroes_are_unique_and_can_be_let_go():
    room, (_host, guest) = _room(humans=2, bots=0)
    assert [s.hero for s in room.seats] == ["triss", None]
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "hero", "hero": "triss"})  # taken
    room.handle(guest.member_id, {"type": "hero", "hero": "yarpen"})
    room.handle(guest.member_id, {"type": "hero", "hero": None})
    assert room.seats[1].hero is None
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "hero", "hero": "nobody"})


def test_bots_take_a_hero_and_only_the_host_adds_them():
    room, (host, guest) = _room(humans=2, bots=0)
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "add_bot", "bot": "wolf", "hero": "geralt"})
    room.handle(host.member_id, {"type": "add_bot", "bot": "wolf", "hero": "geralt"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "wolf", "hero": "geralt"})
    room.handle(host.member_id, {"type": "add_bot", "bot": "wolf"})
    assert len(room.seats) == 4
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "wolf"})  # four seats


def test_settings_are_validated_all_or_nothing():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "settings", "changes": {"goal": 5, "random_heroes": True}})
    assert room.settings.goal == 5 and room.settings.random_heroes
    for bad in ({"goal": 4}, {"random_seats": "yes"}, {"bot_speed": "warp"}, {"nope": 1}, {"turn_timer": 7}):
        with pytest.raises(RoomError):
            room.handle(host.member_id, {"type": "settings", "changes": {"goal": 3, **bad}})
    assert room.settings.goal == 5


def test_start_needs_two_heroes_and_everyone_picked():
    room, (host,) = _room(bots=0)
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "start"})
    room.handle(host.member_id, {"type": "add_bot", "bot": "wolf"})  # no hero chosen
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "start"})
    room.handle(host.member_id, {"type": "settings", "changes": {"random_heroes": True}})
    room.handle(host.member_id, {"type": "start"})
    assert room.status == "playing" and len({s.hero for s in room.seats}) == 2


def test_random_seat_order_and_fixed_order():
    room, (host,) = _room(bots=3, random_seats=False)
    room.handle(host.member_id, {"type": "start"})
    assert [s.hero for s in room.seats] == ["triss", "geralt", "yarpen", "dandelion"]
    orders = set()
    for seed in range(12):
        r = Room("T", delay_scale=0.0, seed=seed)
        h = r.join(TOKENS[0], "H")
        r.handle(h.id, {"type": "hero", "hero": "triss"})
        for hero in ("geralt", "yarpen"):
            r.handle(h.id, {"type": "add_bot", "bot": "wolf", "hero": hero})
        r.handle(h.id, {"type": "start"})
        orders.add(tuple(s.hero for s in r.seats))
    assert len(orders) > 1


# ------------------------------------------------------------------ playing
def test_a_whole_game_with_a_human_and_bots():
    room, (host,) = _room(bots=2, bot_speed="fast")
    room.handle(host.member_id, {"type": "start"})
    _human_moves(room, [host], random.Random(7))
    assert room.status == "game_over"
    state = host.last_state
    assert state["game"]["over"] and state["game"]["winner"] is not None and state["game"]["rank"]


def test_only_the_actor_can_move_and_illegal_actions_are_refused():
    room, (host, guest) = _room(humans=2, bots=0)
    room.handle(guest.member_id, {"type": "hero", "hero": "geralt"})
    room.handle(host.member_id, {"type": "settings", "changes": {"random_seats": False}})
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    while game.pending["kind"] != "turn":  # quests: each hero picks one
        who = game.pending["who"]
        inbox = host if who == 0 else guest
        room.handle(inbox.member_id, {"type": "action", "action": game.legal_actions(who)[0]})
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "action", "action": {"t": "end"}})  # not your turn
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "action", "action": {"t": "ex", "c": "r"}})  # nothing to exchange
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "action", "action": "end"})


def test_snapshots_hide_other_players_hands_and_quest_choices():
    room, (host, guest) = _room(humans=2, bots=0)
    room.handle(guest.member_id, {"type": "hero", "hero": "geralt"})
    room.handle(host.member_id, {"type": "settings", "changes": {"random_seats": False}})
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    mine = host.last_state["game"]["pending"]
    assert mine["who"] == 0 and isinstance(mine["cards"], list)
    assert guest.last_state["game"]["pending"]["cards"] == 2  # only a count
    while game.pending["kind"] != "turn":
        who = game.pending["who"]
        room.handle((host if who == 0 else guest).member_id, {"type": "action", "action": game.legal_actions(who)[0]})
    game.P[0]["gf"].append({"id": "GFC_5", "ch": None})
    room._emit({"kind": "move", "seat": 0, "events": [{"e": "gfdraw", "s": 0, "card": "GFC_5"}]})
    me, other = host.last_state, guest.last_state
    assert me["game"]["players"][0]["gf"] == [{"id": "GFC_5", "ch": None}]
    assert other["game"]["players"][0]["gf"] == 1
    assert me["event"]["events"][0].get("card") == "GFC_5" and "card" not in other["event"]["events"][0]
    blob = json.dumps(other)
    assert "GFC_5" not in blob.replace("GFC_5_", "")  # nowhere in what the other player receives
    for zone in other["game"]["zones"].values():
        assert all(m["id"] is None for m in zone["mon"] if not m["up"])


def test_chat_reactions_and_the_log():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "chat", "text": "hello"})
    assert any(m.get("entry", {}).get("text") == "hello" for m in host.messages if m["type"] == "log")
    room.handle(host.member_id, {"type": "react", "emoji": "🍺"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "react", "emoji": "💩"})


def test_back_to_the_lobby_keeps_the_seats():
    room, (host,) = _room(bots=1)
    room.handle(host.member_id, {"type": "start"})
    room.handle(host.member_id, {"type": "to_lobby"})
    assert room.status == "lobby" and len(room.seats) == 2 and room.game is None


def test_the_config_endpoint_serves_the_catalogue():
    with GameClient("witcher") as client:
        cfg = client.get("/api/config").json()
        assert len(cfg["locs"]) == 17 and len(cfg["cards"]) >= 322 and cfg["max_seats"] == 4
        code = client.post("/api/rooms").json()["room"]
        assert client.get(f"/r/{code}").status_code == 200
    assert catalogue()["hero_order"] == list(D.HERO_ORDER)
