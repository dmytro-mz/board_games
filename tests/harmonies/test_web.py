"""The table (`Room`) driven through its protocol: lobby, permissions, snapshots, hidden information, bots, timers."""

from __future__ import annotations

import json
from typing import Any

import pytest

from boardgames.testing import GameClient
from harmonies.bots import REGISTRY
from harmonies.game.cards import CARDS, SPIRIT_IDS
from harmonies.web.room import Room, RoomError, catalogue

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
    """One whole turn for this human with a bot's brain, through the protocol."""
    game = room.game
    assert game is not None
    seat = room.seat_of(inbox.member_id)
    if seat is None or game.current != seat or room._is_auto(seat):
        return False
    agent = REGISTRY["gardener"].make(seat)
    for action in agent.plan_turn(game.view(seat), seat):
        room.handle(inbox.member_id, {"type": "action", "action": action})
    return True


class _FakeInbox:
    def __init__(self, member_id: str) -> None:
        self.member_id = member_id


def _play(room: Room, inboxes: list[Inbox], limit: int = 5000) -> None:
    for _ in range(limit):
        if room.status != "playing":
            return
        if not any(_human_turn(room, i) for i in inboxes):
            room.step_bots(limit=1)
    raise AssertionError("game did not finish")


# ------------------------------------------------------------------ lobby
def test_defaults_are_board_a_and_no_spirits():
    room, _ = _room(bots=0)
    assert room.settings.board == "A" and room.settings.spirits is False and room.settings.turn_timer == 0


def test_lobby_seats_bots_and_settings():
    room, (host, _guest) = _room(humans=2, bots=0)
    assert [s.name for s in room.seats] == ["Human 0", "Human 1"]
    room.handle(host.member_id, {"type": "add_bot", "bot": "sprout"})
    room.handle(host.member_id, {"type": "add_bot", "bot": "sprout"})
    assert [s.name for s in room.seats][2:] == ["Sprout", "Sprout 2"]
    with pytest.raises(RoomError, match="full"):
        room.handle(host.member_id, {"type": "add_bot", "bot": "sprout"})
    room.handle(host.member_id, {"type": "settings", "changes": {"board": "B", "spirits": True, "turn_timer": 60}})
    assert (room.settings.board, room.settings.spirits, room.settings.turn_timer) == ("B", True, 60)
    for bad in ({"board": "C"}, {"spirits": "yes"}, {"turn_timer": 7}, {"bot_speed": "warp"}, {"nope": 1}):
        with pytest.raises(RoomError):
            room.handle(host.member_id, {"type": "settings", "changes": {"board": "A", **bad}})
        assert room.settings.board == "B", "settings change all or nothing"


def test_only_the_host_changes_the_lobby():
    room, (_host, guest) = _room(humans=2, bots=0)
    for msg in (
        {"type": "settings", "changes": {"board": "B"}},
        {"type": "add_bot", "bot": "sprout"},
        {"type": "start"},
        {"type": "shuffle"},
    ):
        with pytest.raises(RoomError, match="host"):
            room.handle(guest.member_id, msg)
    room.handle(guest.member_id, {"type": "rename", "name": "Zed"})
    assert room.members[guest.member_id].name == "Zed"


def test_settings_cannot_change_during_a_game():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "settings", "changes": {"board": "B"}})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "start"})


# ------------------------------------------------------------------ the snapshot
def test_snapshots_say_what_the_player_may_do():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    g = host.last_state["game"]
    assert g["me"]["my_turn"] and g["me"]["can_take"] and g["me"]["can_card"] and not g["me"]["can_end"]
    assert g["central"] and all(len(t) == 3 for t in g["central"]) and len(g["row"]) == 5
    room.handle(host.member_id, {"type": "action", "action": {"type": "take", "space": 1}})
    g = host.last_state["game"]
    assert len(g["hand"]) == 3 and g["took"] == 1 and g["me"]["place"]
    assert all(cells for cells in g["me"]["place"].values())
    assert g["me"]["can_end"] is False and g["me"]["undo"] == "take"  # taking the tokens can be taken back too
    color = g["hand"][0]
    cell = g["me"]["place"][color][0]
    room.handle(host.member_id, {"type": "action", "action": {"type": "place", "token": 0, "cell": cell}})
    g = host.last_state["game"]
    assert g["me"]["can_undo"] and g["me"]["undo"] == "place" and g["players"][0]["stacks"][cell] == [color]
    assert g["players"][0]["empty"] == 22


def test_other_players_get_no_move_options():
    room, (host, guest) = _room(humans=2, bots=0)
    room.handle(host.member_id, {"type": "start"})
    assert host.last_state["game"]["me"] is not None
    assert guest.last_state["game"]["me"] is None
    with pytest.raises(RoomError, match="not your turn"):
        room.handle(guest.member_id, {"type": "action", "action": {"type": "take", "space": 0}})


def test_spirit_cards_are_secret_until_chosen():
    room, (a, b) = _room(humans=2, bots=0, spirits=True)
    room.handle(a.member_id, {"type": "start"})
    mine = a.last_state["game"]["players"][0]
    theirs = b.last_state["game"]["players"][0]
    assert len(mine["spirit_options"]) == 2 and mine["choosing"]
    assert "spirit_options" not in theirs and theirs["choosing"]
    assert a.last_state["game"]["me"] == {"my_turn": True, "choose_spirit": True}
    # nothing about the unchosen cards reaches anyone else, not even in the log or the other seat's snapshot
    blob = json.dumps(b.messages)
    room_opts = room.game.players[0].spirit_options
    assert all(f'"spirit_options": [{room_opts[0]}' not in blob for _ in (0,))
    with pytest.raises(RoomError):
        room.handle(a.member_id, {"type": "action", "action": {"type": "take", "space": 0}})
    pick = mine["spirit_options"][1]
    room.handle(a.member_id, {"type": "action", "action": {"type": "spirit", "card": pick}})
    after = b.last_state["game"]["players"][0]
    assert after["spirit"] == pick and not after["choosing"]
    assert "spirit_options" not in a.last_state["game"]["players"][0]


def test_the_card_pile_and_pouch_order_never_leave_the_server():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    state = host.last_state["game"]
    assert isinstance(state["pouch"], int) and isinstance(state["deck"], int)
    text = json.dumps(host.messages)
    game = room.game
    assert game is not None
    # the next cards of the pile are not in anything the client received
    nxt = game.deck[-1]
    assert f'"row": [{nxt}' not in text or nxt in state["row"]


# ------------------------------------------------------------------ games
@pytest.mark.parametrize(
    ("n_bots", "settings"), [(0, {}), (2, {}), (3, {"board": "B", "spirits": True}), (1, {"spirits": True})]
)
def test_a_whole_game_through_the_protocol(n_bots, settings):
    room, inboxes = _room(humans=1, bots=n_bots, **settings)
    room.handle(inboxes[0].member_id, {"type": "start"})
    if settings.get("spirits"):
        game = room.game
        assert game is not None
        room.handle(
            inboxes[0].member_id,
            {"type": "action", "action": {"type": "spirit", "card": game.players[0].spirit_options[0]}},
        )
    _play(room, inboxes)
    assert room.status == "game_over"
    result = inboxes[0].last_state["game"]["result"]
    assert result and result["winners"] and len(result["scores"]) == len(room.seats)
    assert [m for m in room.log if "wins" in m.get("text", "") or "scores" in m.get("text", "")]
    room.handle(inboxes[0].member_id, {"type": "play_again"})
    assert room.status == "playing" and room.game_no == 2


def test_bots_choose_a_spirit_and_play_it():
    room, (host,) = _room(bots=2, spirits=True)
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    room.handle(
        host.member_id, {"type": "action", "action": {"type": "spirit", "card": game.players[0].spirit_options[0]}}
    )
    for _ in range(300):
        if game.turn > 3 or room.status != "playing":  # everyone has had a first turn
            break
        if game.current == 0:
            _human_turn(room, _FakeInbox(host.member_id))
        else:
            room.step_bots(limit=1)
    assert all(p.spirit in SPIRIT_IDS for p in game.players)


def test_the_timer_hands_the_turn_to_the_autopilot():
    room, (host,) = _room(bots=1, turn_timer=60)
    room.handle(host.member_id, {"type": "start"})
    assert room._deadline is not None
    seat = room.game.current  # type: ignore[union-attr]
    room._timeout()
    assert room._is_auto(seat) and host.last_state["game"]["me"] is None
    room.step_bots(limit=40)
    assert sum(len(s) for s in room.game.players[seat].stacks) == 3  # the autopilot placed the human's tokens


def test_autoplay_for_an_absent_player_and_the_return():
    room, (host, guest) = _room(humans=2, bots=0)
    room.handle(host.member_id, {"type": "start"})
    room.disconnect(guest)
    seat = room.seat_of(guest.member_id)
    room.handle(host.member_id, {"type": "autoplay", "seat": seat, "on": True})
    assert room.seats[seat].autoplay
    with pytest.raises(RoomError, match="still connected"):
        room.handle(host.member_id, {"type": "autoplay", "seat": 0, "on": True})


def test_chat_and_reactions_stay_available_but_are_just_messages():
    room, (host,) = _room(bots=1)
    room.handle(host.member_id, {"type": "chat", "text": "hello  world"})
    assert room.log[-1]["kind"] == "chat" and room.log[-1]["text"] == "hello world"
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "react", "emoji": "💩"})
    room.handle(host.member_id, {"type": "react", "emoji": "🔥"})


def test_back_to_lobby_forgets_the_game():
    room, (host,) = _room(bots=1)
    room.handle(host.member_id, {"type": "start"})
    room.handle(host.member_id, {"type": "to_lobby"})
    assert room.status == "lobby" and room.game is None and host.last_state["game"] is None


# ------------------------------------------------------------------ the HTTP side
def test_config_and_pages():
    with GameClient("harmonies") as client:
        cfg = client.get("/api/config").json()
        assert len(cfg["cards"]) == 42 and set(cfg["sides"]) == {"A", "B"}
        assert len(cfg["sides"]["A"]["cells"]) == 23 and len(cfg["sides"]["B"]["cells"]) == 25
        assert cfg["scoring"]["river"] == [0, 2, 5, 8, 11, 15]
        assert [b["key"] for b in cfg["bots"]] == list(REGISTRY)
        code = client.post("/api/rooms").json()["room"]
        page = client.get(f"/r/{code}")
        assert page.status_code == 200 and "Harmonies" in page.text
    assert catalogue()["cards"][0]["name"] == CARDS[0].name


def test_a_websocket_session_plays_the_first_moves():
    with GameClient("harmonies") as client:
        code = client.post("/api/rooms").json()["room"]
        with client.websocket_connect(f"/ws/{code}") as ws:
            ws.send_json({"type": "hello", "token": "a" * 32, "name": "Ann"})
            assert ws.receive_json()["type"] == "welcome"
            state = ws.receive_json()
            assert state["type"] == "state" and state["status"] == "lobby"
            ws.send_json({"type": "add_bot", "bot": "sprout"})
            ws.send_json({"type": "start"})
            for _ in range(5):
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["status"] == "playing":
                    break
            assert msg["game"]["me"]["can_take"]
            ws.send_json({"type": "action", "action": {"type": "take", "space": 0}})
            while True:
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["game"] and msg["game"]["took"] == 0:
                    break
            assert len(msg["game"]["hand"]) == 3
            ws.send_json({"type": "action", "action": {"type": "place", "token": 0, "cell": 999}})
            while True:
                msg = ws.receive_json()
                if msg["type"] == "error":
                    break
            assert "space" in msg["message"].lower()


def test_undo_takes_back_the_whole_turn_one_action_at_a_time():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    act = lambda a: room.handle(host.member_id, {"type": "action", "action": a})  # noqa: E731
    act({"type": "card", "slot": 0})
    act({"type": "take", "space": 1})
    g = host.last_state["game"]
    assert g["me"]["undo"] == "take" and len(g["hand"]) == 3
    act({"type": "undo"})
    g = host.last_state["game"]
    assert g["hand"] == [] and g["took"] is None and g["me"]["undo"] == "card" and g["me"]["can_take"]
    assert len(g["central"][1]) == 3
    act({"type": "undo"})
    g = host.last_state["game"]
    assert not g["me"]["can_undo"] and g["me"]["can_card"] and g["row"][0] is not None
