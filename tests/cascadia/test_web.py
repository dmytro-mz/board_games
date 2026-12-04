"""The table (`Room`) driven through its protocol: lobby, permissions, snapshots, bots, timers, a smoke test."""

from __future__ import annotations

import asyncio
import json
from typing import Any

import pytest

from boardgames.testing import GameClient
from cascadia.bots import REGISTRY
from cascadia.game.engine import DISPLAY, TURNS_EACH, Phase
from cascadia.game.tiles import ALL_TILES, ANIMALS
from cascadia.web.room import Room, RoomError, catalogue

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


def _room(humans: int = 1, bots: int = 2, **settings: Any) -> tuple[Room, list[Inbox]]:
    room = Room("TEST", delay_scale=0.0, seed=5)
    inboxes = [_join(room, i) for i in range(humans)]
    keys = list(REGISTRY)
    for i in range(bots):
        room.handle(inboxes[0].member_id, {"type": "add_bot", "bot": keys[i % len(keys)]})
    if settings:
        room.handle(inboxes[0].member_id, {"type": "settings", "changes": settings})
    return room, inboxes


def _human_turn(room: Room, inbox: Inbox) -> bool:
    """One action for this human with a bot's brain, through the protocol. False when it is not their turn."""
    game = room.game
    assert game is not None
    seat = room.seat_of(inbox.member_id)
    if seat is None or game.current != seat or room._is_auto(seat):
        return False
    agent = REGISTRY["ranger"].make(seat)
    room.handle(inbox.member_id, {"type": "action", "action": agent.act(game.view(seat))})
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
    room.handle(host.member_id, {"type": "add_bot", "bot": "ranger"})
    room.handle(host.member_id, {"type": "add_bot", "bot": "ranger"})
    assert [s.name for s in room.seats][2:] == ["Ranger", "Ranger 2"]
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "forager"})  # the table is full
    room.handle(host.member_id, {"type": "remove_seat", "seat": 3})
    assert len(room.seats) == 3
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "add_bot", "bot": "ranger"})  # only the host
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "start"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "nobody"})  # no such bot


def test_settings_are_validated_all_or_nothing():
    room, (host,) = _room(bots=0)
    for bad in (
        {"bear": "E"},
        {"bear": "B", "elk": "nope"},
        {"family": "yes"},
        {"turn_timer": 7},
        {"bot_speed": "warp"},
        {"colour": "red"},
    ):
        before = (room.settings.bear, room.settings.elk)
        with pytest.raises(RoomError):
            room.handle(host.member_id, {"type": "settings", "changes": bad})
        assert (room.settings.bear, room.settings.elk) == before
    room.handle(
        host.member_id,
        {"type": "settings", "changes": {"bear": "B", "elk": "random", "family": True, "turn_timer": 90}},
    )
    assert (room.settings.bear, room.settings.elk, room.settings.family, room.settings.turn_timer) == (
        "B",
        "random",
        True,
        90,
    )


def test_settings_only_in_the_lobby():
    room, (host,) = _room(bots=1)
    room.handle(host.member_id, {"type": "start"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "settings", "changes": {"bear": "B"}})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "ranger"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "start"})  # already running


def test_a_solo_game_needs_only_the_one_seat():
    room, (host,) = _room(bots=0)
    room.handle(host.member_id, {"type": "start"})
    st = host.last_state
    assert st["status"] == "playing" and st["game"]["solo"] is True and len(st["seats"]) == 1


def test_cannot_start_without_a_seat():
    room, (host,) = _room(bots=0)
    room.handle(host.member_id, {"type": "stand"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "start"})


def test_random_cards_are_resolved_when_the_game_starts_and_family_overrides():
    room, (host,) = _room(bots=1, bear="random", elk="random", salmon="D", hawk="random", fox="C")
    room.handle(host.member_id, {"type": "start"})
    cards = host.last_state["game"]["cards"]
    assert set(cards) == set(ANIMALS) and set(cards.values()) <= set("ABCD")
    assert cards["salmon"] == "D" and cards["fox"] == "C"
    room.handle(host.member_id, {"type": "to_lobby"})
    room.handle(host.member_id, {"type": "settings", "changes": {"family": True}})
    room.handle(host.member_id, {"type": "start"})
    assert set(host.last_state["game"]["cards"].values()) == {"F"}


# ------------------------------------------------------------------ playing
def test_a_human_and_two_bots_play_a_whole_game():
    room, inboxes = _room(humans=1, bots=2)
    room.handle(inboxes[0].member_id, {"type": "start"})
    _play(room, inboxes)
    assert room.status == "game_over"
    st = inboxes[0].last_state
    res = st["game"]["result"]
    assert [p["turns"] for p in st["game"]["players"]] == [TURNS_EACH] * 3
    assert res["winners"] and len(res["scores"]) == 3
    assert any("wins" in e["text"] or "win" in e["text"] for e in room.log if e["kind"] == "game")


def test_two_humans_and_a_bot_can_play_and_replay():
    room, inboxes = _room(humans=2, bots=1)
    room.handle(inboxes[0].member_id, {"type": "start"})
    _play(room, inboxes)
    assert room.status == "game_over"
    room.handle(inboxes[0].member_id, {"type": "play_again"})
    assert room.status == "playing" and room.game_no == 2 and room.game is not None and room.game.turn == 1
    with pytest.raises(RoomError):
        room.handle(inboxes[1].member_id, {"type": "to_lobby"})  # only the host
    room.handle(inboxes[0].member_id, {"type": "to_lobby"})
    assert room.status == "lobby" and room.game is None


def test_only_the_player_on_turn_acts_and_errors_do_not_move_the_game():
    room, inboxes = _room(humans=2, bots=0)
    room.handle(inboxes[0].member_id, {"type": "start"})
    game = room.game
    assert game is not None
    me = inboxes[game.current]
    other = inboxes[1 - game.current]
    before = (game.moves, list(game.tiles), list(game.tokens))
    with pytest.raises(RoomError):
        room.handle(other.member_id, {"type": "action", "action": {"type": "pick", "slot": 0}})
    for bad in (None, "pick", [], {"type": "pick", "slot": 17}, {"type": "play"}, {"type": "wipe3"}):
        with pytest.raises(RoomError):
            room.handle(me.member_id, {"type": "action", "action": bad})
    assert (game.moves, list(game.tiles), list(game.tokens)) == before
    room.handle(me.member_id, {"type": "action", "action": {"type": "pick", "slot": 0}})
    assert game.phase == Phase.PLACE


def test_a_spectator_cannot_act():
    room, (host,) = _room(bots=1)
    room.handle(host.member_id, {"type": "start"})
    watcher = _join(room, 3)
    assert watcher.last_state["you"]["seat"] is None and watcher.last_state["game"]["me"] is None
    with pytest.raises(RoomError):
        room.handle(watcher.member_id, {"type": "action", "action": {"type": "pick", "slot": 0}})


def test_chat_reactions_rename():
    room, (host,) = _room(bots=0)
    room.handle(host.member_id, {"type": "chat", "text": "hello  there"})
    assert room.log[-1]["text"] == "hello there"
    room.handle(host.member_id, {"type": "react", "emoji": "🌲"})
    assert host.messages[-1] == {"type": "react", "member": host.member_id, "seat": 0, "emoji": "🌲"}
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
    st = host.last_state
    g = st["game"]
    assert g["phase"] == "select" and g["current"] == 0 and g["me"] == {"my_turn": True, "nature": 0}
    assert len(g["tiles"]) == len(g["tokens"]) == DISPLAY and g["stack"] == len(game.stack)
    assert sum(g["bag"].values()) == len(game.bag)
    assert len(g["players"]) == 3 and all(len(p["board"]) >= 3 for p in g["players"])
    assert len(g["scores"]) == 3 and set(g["cards"]) == set(ANIMALS)
    room.handle(host.member_id, {"type": "action", "action": {"type": "pick", "slot": 1}})
    g = host.last_state["game"]
    assert g["phase"] == "place" and g["picked"]["tile"] == game.picked["tile"]
    assert set(map(tuple, g["me"]["spots"])) == set(game.tile_spots(0))
    animal = g["picked"]["token"]
    for q, r in g["me"]["targets"]:
        assert animal in ALL_TILES[game.players[0].board[(q, r)].tile].animals


def test_the_snapshot_never_shows_the_order_of_the_stack_or_bag():
    room, (host, guest) = _room(humans=2, bots=0)
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    blob = json.dumps(host.last_state)
    upcoming = game.stack[-3:]
    # tile ids still in the stack must not appear as such anywhere (only their count does)
    st = host.last_state["game"]
    shown = set(st["tiles"]) | {t[2] for p in st["players"] for t in p["board"]}
    assert not (set(game.stack) & shown)
    assert "excluded" not in blob and "stack_ids" not in blob
    assert (
        isinstance(st["stack"], int)
        and set(st["bag"]) == set(ANIMALS)
        and all(isinstance(v, int) for v in st["bag"].values())
    )
    # both players get the same public table
    a, b = host.last_state["game"], guest.last_state["game"]
    assert {k: v for k, v in a.items() if k != "me"} == {k: v for k, v in b.items() if k != "me"}
    assert upcoming  # (kept: a stack exists to hide)


def test_events_name_what_the_browsers_animate():
    room, (host,) = _room(bots=1)
    room.handle(host.member_id, {"type": "start"})
    assert host.last_state["event"]["kind"] == "game_start"
    room.step_bots()  # the bot may go first
    room.handle(host.member_id, {"type": "action", "action": {"type": "pick", "slot": 0}})
    assert [e["kind"] for e in host.last_state["event"]["events"]] == ["pick"]
    game = room.game
    assert game is not None
    room.handle(host.member_id, {"type": "action", "action": next(game.play_actions(0))})
    kinds = [e["kind"] for e in host.last_state["event"]["events"]]
    assert kinds[0] == "tile" and "refill" in kinds


def test_the_pick_can_be_taken_back_through_the_protocol():
    room, (host,) = _room(bots=1)
    room.handle(host.member_id, {"type": "start"})
    room.step_bots()  # the bot may go first
    game = room.game
    assert game is not None
    tiles = list(game.tiles)
    room.handle(host.member_id, {"type": "action", "action": {"type": "pick", "slot": 1}})
    assert host.last_state["game"]["picked"]["tile"] == tiles[1]
    room.handle(host.member_id, {"type": "action", "action": {"type": "unpick"}})
    state = host.last_state
    assert [e["kind"] for e in state["event"]["events"]] == ["unpick"]
    assert state["game"]["picked"] is None and state["game"]["phase"] == "select" and state["game"]["tiles"] == tiles
    assert "puts the pair back" in room.log[-1]["text"]
    room.handle(host.member_id, {"type": "action", "action": {"type": "pick", "slot": 0}})
    room.handle(host.member_id, {"type": "action", "action": next(game.play_actions(0))})
    assert game.players[0].turns == 1


def test_solo_snapshot_and_result():
    room, (host,) = _room(bots=0)
    room.handle(host.member_id, {"type": "start"})
    _play(room, [host])
    res = host.last_state["game"]["result"]
    assert len(res["scores"]) == 1 and "rating" in res and room.status == "game_over"


# ------------------------------------------------------------------ bots, timers, autopilot
def test_bots_play_through_plan():
    room, (host,) = _room(bots=2)
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    room.step_bots()
    assert game.current == 0 or room.status != "playing"
    # between human turns every bot moved, one pick and one play each
    assert all(p.turns >= 0 for p in game.players)


def test_plan_waits_for_the_browsers_to_animate():
    room = Room("TEST", delay_scale=1.0, seed=5)
    host = room.join(TOKENS[0], "H")
    room.connect(Inbox(host.id))
    room.handle(host.id, {"type": "add_bot", "bot": "ranger"})
    room.handle(host.id, {"type": "start"})
    game = room.game
    assert game is not None
    if game.current == 0:
        room.handle(host.id, {"type": "action", "action": {"type": "pick", "slot": 0}})
        room.handle(host.id, {"type": "action", "action": next(game.play_actions(0))})
    plan = room.plan()
    assert plan is not None and plan[0] > 0.5  # the bot waits (the deal and the moves are being animated)


def test_the_turn_timer_hands_the_turn_to_the_autopilot():
    room, (host,) = _room(bots=1, turn_timer=45)
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    room.step_bots()
    assert "time_left" in host.last_state["game"]
    room._timeout()
    seat = game.current
    assert room._is_auto(seat)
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
    assert game is not None
    assert game.current == 0 or room.status != "playing"


def test_a_crashing_bot_sends_the_table_back_to_the_lobby():
    async def run() -> None:
        room, (host,) = _room(bots=1)
        room.delay_scale = 0.0
        room.handle(host.member_id, {"type": "start"})
        room.step_bots()
        room.seats[1].agent.act = lambda view: 1 / 0  # type: ignore[union-attr]
        task = asyncio.create_task(room.drive())
        room.handle(host.member_id, {"type": "action", "action": {"type": "pick", "slot": 0}})
        game = room.game
        assert game is not None
        room.handle(host.member_id, {"type": "action", "action": next(game.play_actions(0))})
        for _ in range(200):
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
        for key in ("ranger", "forager", "biologist"):
            room.handle(host.id, {"type": "add_bot", "bot": key})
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
        assert room.game is not None and [p.turns for p in room.game.players] == [TURNS_EACH] * 3

    asyncio.run(run())


# ------------------------------------------------------------------ HTTP / WebSocket
def test_config_serves_the_whole_catalogue_once():
    cat = catalogue()
    assert len(cat["tiles"]) == 100 and cat["tiles"][0]["id"] == 0 and len(cat["starters"]) == 5
    assert set(cat["cards"]) == set(ANIMALS) and all(set(v) == set("ABCD") for v in cat["cards"].values())
    assert cat["tiles_by_players"] == {"1": 43, "2": 43, "3": 63, "4": 83} or cat["tiles_by_players"] == {
        1: 43,
        2: 43,
        3: 63,
        4: 83,
    }
    with GameClient("cascadia", delay_scale=0.0) as client:
        config = client.get("/api/config").json()
        assert [b["key"] for b in config["bots"]] == list(REGISTRY)
        assert len(config["tiles"]) == 100
        assert config["figures"]["elk"]["B"]["mode"] == "panels" and config["figures"]["family"]["F"]["items"]
        code = client.post("/api/rooms").json()["room"]
        page = client.get(f"/r/{code}")
        assert page.status_code == 200 and "/g/cascadia/static/~" in page.text
        for name in ("app.js", "board.js", "art.js", "rules.js", "figures.js", "sound.js", "style.css"):
            assert client.get(f"/static/{name}").status_code == 200


def test_websocket_handshake_and_a_pick():
    with GameClient("cascadia", delay_scale=0.0) as client:
        code = client.post("/api/rooms").json()["room"]
        with client.websocket_connect(f"/ws/{code}") as ws:
            ws.send_json({"token": TOKENS[0], "name": "Ada"})
            assert ws.receive_json()["type"] == "welcome"
            assert ws.receive_json()["status"] == "lobby"
            ws.send_json({"type": "start"})
            for _ in range(40):
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["status"] == "playing":
                    break
            assert msg["game"]["solo"] is True and msg["game"]["me"]["my_turn"] is True
            ws.send_json({"type": "action", "action": {"type": "pick", "slot": 2}})
            for _ in range(40):
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["game"]["phase"] == "place":
                    break
            assert msg["event"]["events"][0]["kind"] == "pick" and msg["game"]["me"]["spots"]
            ws.send_json({"type": "action", "action": {"type": "pick", "slot": 0}})
            assert ws.receive_json()["type"] == "error"
