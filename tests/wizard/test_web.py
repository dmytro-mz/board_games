"""The table (`Room`) driven through its protocol: lobby, permissions, snapshots, bots, timers, the websocket."""

from __future__ import annotations

import json
import random
import time
from typing import Any

import pytest

from boardgames.testing import GameClient
from wizard.bots import REGISTRY
from wizard.game import cards as cd
from wizard.web.room import EVENT_SECONDS, ROUND_PAUSE, Room, RoomError, catalogue

TOKENS = ["a" * 32, "b" * 32, "c" * 32, "e" * 32, "f" * 32, "1" * 32, "2" * 32]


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
        room.handle(inboxes[0].member_id, {"type": "add_bot", "bot": "archmage"})
    if settings:
        room.handle(inboxes[0].member_id, {"type": "settings", "changes": settings})
    return room, inboxes


def _human_move(room: Room, inbox: Inbox, rng: random.Random) -> bool:
    game = room.game
    assert game is not None
    seat = room.seat_of(inbox.member_id)
    if seat is None or seat not in game.actors() or room._is_auto(seat):
        return False
    room.handle(inbox.member_id, {"type": "action", "action": rng.choice(game.legal_actions(seat))})
    return True


def _play(room: Room, inboxes: list[Inbox], limit: int = 20000) -> None:
    rng = random.Random(1)
    for _ in range(limit):
        if room.status != "playing":
            return
        if room.game.phase == "round_over":  # type: ignore[union-attr]
            room._next_round()
        elif not any(_human_move(room, i, rng) for i in inboxes):
            room.step_bots(limit=1)
    raise AssertionError("game did not finish")


# ------------------------------------------------------------------ lobby
def test_lobby_seats_bots_and_settings():
    room, (host,) = _room(bots=2)
    state = host.last_state
    assert [s["bot"] for s in state["seats"]] == [None, "archmage", "archmage"]
    assert [s["name"] for s in state["seats"]][1:] == ["Archmage", "Archmage 2"]
    room.handle(
        host.member_id, {"type": "settings", "changes": {"turn_timer": 60, "bot_speed": "fast", "bid_mode": "hidden"}}
    )
    assert (room.settings.turn_timer, room.settings.bot_speed, room.settings.bid_mode) == (60, "fast", "hidden")
    for bad in (
        {"turn_timer": 7},
        {"bot_speed": "x"},
        {"bid_mode": "secret"},
        {"no_even": "yes"},
        {"tracker": 1},
        {"nonsense": 1},
    ):
        with pytest.raises(RoomError):
            room.handle(host.member_id, {"type": "settings", "changes": bad})
    assert room.settings.turn_timer == 60  # all or nothing
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "settings", "changes": {"turn_timer": 15, "nonsense": 1}})
    assert room.settings.turn_timer == 60
    room.handle(host.member_id, {"type": "remove_seat", "seat": 2})
    assert len(room.seats) == 2
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "add_bot", "bot": "nobody"})
    with pytest.raises(RoomError, match="full"):
        for _ in range(7):
            room.handle(host.member_id, {"type": "add_bot", "bot": "archmage"})
    assert len(room.seats) == 6


def test_three_to_six_players_are_needed():
    room, (host,) = _room(bots=1)
    with pytest.raises(RoomError, match="3 to 6"):
        room.handle(host.member_id, {"type": "start"})
    room.handle(host.member_id, {"type": "add_bot", "bot": "archmage"})
    room.handle(host.member_id, {"type": "start"})
    assert room.status == "playing" and len(room.game.hands) == 3  # type: ignore[union-attr]


def test_only_the_host_changes_the_lobby():
    room, (_, guest, _) = _room(humans=3, bots=0)
    for msg in (
        {"type": "add_bot", "bot": "archmage"},
        {"type": "start"},
        {"type": "settings", "changes": {}},
        {"type": "next"},
    ):
        with pytest.raises(RoomError, match="host"):
            room.handle(guest.member_id, msg)
    assert [s["name"] for s in guest.last_state["seats"]] == ["Human 0", "Human 1", "Human 2"]


def test_settings_cannot_change_during_a_game():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "settings", "changes": {"no_even": True}})


def test_a_table_of_bots_cannot_start():
    room = Room("TEST", delay_scale=0.0)
    host = room.join(TOKENS[0], "Host")
    room.handle(host.id, {"type": "stand"})
    for _ in range(3):
        room.handle(host.id, {"type": "add_bot", "bot": "archmage"})
    with pytest.raises(RoomError):
        room.handle(host.id, {"type": "start"})


def test_the_rule_choices_reach_the_game():
    room, (host,) = _room(bid_mode="hidden", no_even=True)
    room.handle(host.member_id, {"type": "start"})
    assert room.game.options.bid_mode == "hidden"  # type: ignore[union-attr]
    assert room.game.options.no_even is False  # the optional rule only exists with bids in turn
    room.handle(host.member_id, {"type": "to_lobby"})
    room.handle(host.member_id, {"type": "settings", "changes": {"bid_mode": "turn"}})
    room.handle(host.member_id, {"type": "start"})
    assert room.game.options.no_even is True  # type: ignore[union-attr]


# ------------------------------------------------------------------ snapshots
def test_snapshots_carry_your_own_hand_and_what_you_may_do():
    room, (a, b) = _room(humans=2, bots=1)
    room.handle(a.member_id, {"type": "start"})
    g0, g1 = a.last_state["game"], b.last_state["game"]
    assert g0["me"]["hand"] == room.game.hands[0] and g1["me"]["hand"] == room.game.hands[1]  # type: ignore[union-attr]
    assert g0["round"] == 1 and g0["rounds"] == 20 and g0["phase"] in ("trump", "bid")
    assert a.last_state["event"]["kind"] == "game_start" and a.last_state["event"]["events"][0]["kind"] == "deal"
    actor = room.game.actors()[0]  # type: ignore[union-attr]
    mine = a if actor == 0 else b
    assert mine.last_state["game"]["me"]["my_turn"] is True
    other = b if mine is a else a
    assert other.last_state["game"]["me"]["my_turn"] is False


def test_no_snapshot_or_event_ever_shows_a_hand_that_is_not_yours():
    room, inboxes = _room(humans=2, bots=2, bid_mode="hidden")
    room.handle(inboxes[0].member_id, {"type": "start"})
    spectator = _join(room, 2)
    rng = random.Random(3)
    for _ in range(400):
        if room.status != "playing":
            break
        if room.game.phase == "round_over":  # type: ignore[union-attr]
            room._next_round()
        elif not any(_human_move(room, i, rng) for i in inboxes):
            room.step_bots(limit=1)
        game = room.game
        assert game is not None
        for inbox, seat in [(inboxes[0], 0), (inboxes[1], 1), (spectator, None)]:
            state = inbox.last_state
            text = json.dumps(state)
            assert "hands" not in text and '"deck"' not in text
            if game.phase == "bid":  # everybody bids at once: nobody sees a bid before the reveal
                assert all(b is None for b in state["game"]["bids"])
            if seat is None:
                assert "me" not in state["game"]
            else:
                assert state["game"]["me"]["hand"] == game.hands[seat]
        # a bid event never carries the value while bids are hidden
        for inbox in inboxes:
            ev = inbox.last_state["event"] or {}
            for e in ev.get("events", []):
                if e["kind"] == "bid":
                    assert e["bid"] is None


def test_spectators_see_the_table_but_cannot_act():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    watcher = room.join(TOKENS[2], "Watcher")
    snap = room.state_for(watcher.id)
    assert snap["game"]["round"] == 1 and "me" not in snap["game"] and snap["you"]["seat"] is None
    with pytest.raises(RoomError, match="watching"):
        room.handle(watcher.id, {"type": "action", "action": {"type": "bid", "bid": 0}})


def test_illegal_actions_are_errors_and_change_nothing():
    room, (host, guest) = _room(humans=2, bots=1)
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    actor = game.actors()[0]
    wrong = guest if actor == 0 else host
    if game.phase == "bid":
        with pytest.raises(RoomError, match="turn"):
            room.handle(wrong.member_id, {"type": "action", "action": {"type": "bid", "bid": 0}})
    for bad in ("bid", {"type": "bid", "bid": 99}, {"type": "play", "card": 3}, {"type": "launch"}):
        who = host if actor == 0 else guest if actor == 1 else None
        if who is not None:
            with pytest.raises(RoomError):
                room.handle(who.member_id, {"type": "action", "action": bad})
    assert game.moves == 0


# ------------------------------------------------------------------ whole games
@pytest.mark.parametrize(
    ("humans", "bots", "settings"),
    [(1, 2, {}), (1, 3, {"bid_mode": "hidden"}), (2, 2, {"no_even": True}), (1, 5, {})],
)
def test_a_whole_game_through_the_protocol(humans, bots, settings):
    room, inboxes = _room(humans, bots, **settings)
    room.handle(inboxes[0].member_id, {"type": "start"})
    _play(room, inboxes)
    assert room.status == "game_over"
    state = inboxes[0].last_state
    assert state["game"]["result"]["winners"] and state["game"]["phase"] == "over"
    assert len(state["game"]["history"]) == state["game"]["rounds"]
    assert any("wins" in e["text"] or "win" in e["text"] for e in room.log if e["kind"] == "game")
    room.game.check()  # type: ignore[union-attr]
    room.handle(inboxes[0].member_id, {"type": "play_again"})
    assert room.status == "playing" and room.game.moves == 0  # type: ignore[union-attr]


def test_a_finished_round_waits_and_then_deals_again():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    rng = random.Random(2)
    while room.game.phase != "round_over":  # type: ignore[union-attr]
        if not _human_move(room, host, rng):
            room.step_bots(limit=1)
    assert room.status == "playing" and "next_in" in host.last_state["game"]
    plan = room.plan()
    assert plan is not None
    assert room.game.round == 1  # type: ignore[union-attr]
    plan[1]()
    assert room.game.round == 2 and room.game.phase in ("bid", "trump")  # type: ignore[union-attr]
    with pytest.raises(RoomError, match="not over"):
        room.handle(host.member_id, {"type": "next"})


def test_the_pause_between_rounds_is_long_enough_to_read_the_scores():
    room, (host,) = _room()
    room.delay_scale = 1.0
    room.handle(host.member_id, {"type": "start"})
    room.delay_scale = 0.0
    rng = random.Random(2)
    while room.game.phase != "round_over":  # type: ignore[union-attr]
        if not _human_move(room, host, rng):
            room.step_bots(limit=1)
    room.delay_scale = 1.0
    room._finish(None, [])  # plan the pause as the table does when a round ends
    assert ROUND_PAUSE >= 5
    assert room._round_due - time.monotonic() >= ROUND_PAUSE - 0.5


def test_the_host_may_deal_the_next_round_at_once():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    rng = random.Random(2)
    while room.game.phase != "round_over":  # type: ignore[union-attr]
        if not _human_move(room, host, rng):
            room.step_bots(limit=1)
    with pytest.raises(RoomError, match="round is over"):
        room.handle(host.member_id, {"type": "action", "action": {"type": "bid", "bid": 0}})
    room.handle(host.member_id, {"type": "next"})
    assert room.game.round == 2  # type: ignore[union-attr]


def test_the_timer_hands_the_decision_to_the_autopilot():
    room, (host,) = _room(turn_timer=30)
    room.handle(host.member_id, {"type": "start"})
    room.step_bots()  # bots act first if they are first
    game = room.game
    assert game is not None and 0 in game.actors()
    assert room._deadline is not None and host.last_state["game"]["time_total"] == 30
    before = game.moves
    room._timeout()
    plan = room.plan()
    assert plan is not None
    plan[1]()
    assert game.moves == before + 1
    assert host.last_state["game"]["me"]["my_turn"] is False or 0 not in game.actors()


def test_with_bids_at_once_one_clock_serves_everybody():
    room, (a, _b) = _room(humans=2, bots=1, turn_timer=30, bid_mode="hidden")
    room.handle(a.member_id, {"type": "start"})
    key = room._deadline
    assert key is not None
    room.handle(
        a.member_id, {"type": "action", "action": room.game.legal_actions(0)[0]}
    ) if 0 in room.game.actors() else None  # type: ignore[union-attr]
    assert room._deadline == key  # a bid does not restart the clock of the others


def test_autoplay_for_an_absent_player_and_the_return():
    room, (host, guest) = _room(humans=2, bots=1)
    room.handle(host.member_id, {"type": "start"})
    room.disconnect(guest)
    with pytest.raises(RoomError, match="still connected"):
        room.handle(host.member_id, {"type": "autoplay", "seat": 0, "on": True})
    room.handle(host.member_id, {"type": "autoplay", "seat": 1, "on": True})
    rng = random.Random(1)
    while 1 not in room.game.actors():  # type: ignore[union-attr]
        assert _human_move(room, host, rng) or room.step_bots(limit=1) is None
    before = room.game.moves  # type: ignore[union-attr]
    room.step_bots(limit=1)
    assert room.game.moves == before + 1  # the autopilot played for the absent guest  # type: ignore[union-attr]
    room.connect(guest)
    assert room.seats[1].autoplay is False


def test_back_to_lobby_forgets_the_game():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "start"})
    room.handle(host.member_id, {"type": "to_lobby"})
    assert room.status == "lobby" and room.game is None and host.last_state["game"] is None


def test_the_bots_wait_for_the_animations():
    assert all(v > 0 for v in EVENT_SECONDS.values())
    for seed in range(30):
        room = Room("TEST", delay_scale=1.0, seed=seed)
        host = room.join(TOKENS[0], "Host")
        for _ in range(3):
            room.handle(host.id, {"type": "add_bot", "bot": "archmage"})
        room.handle(host.id, {"type": "start"})
        if room.game.actors() and room.game.actors()[0] != 0:  # type: ignore[union-attr]
            plan = room.plan()
            assert plan is not None and plan[0] >= EVENT_SECONDS["deal"] - 0.2  # the first bid waits for the deal
            return
    raise AssertionError("no seed where a bot bids first")


def test_chat_and_reactions_are_just_messages():
    room, (host,) = _room()
    room.handle(host.member_id, {"type": "chat", "text": "hello"})
    assert room.log[-1]["text"] == "hello"
    room.handle(host.member_id, {"type": "react", "emoji": "🧙"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "react", "emoji": "💩"})


def test_the_client_event_times_match_the_servers():
    """`MS` in state.js and `EVENT_SECONDS` in room.py must be the same numbers: the bots wait for the browsers."""
    from pathlib import Path

    js = (Path(__file__).parents[2] / "src/wizard/web/static/state.js").read_text()
    line = next(x for x in js.splitlines() if x.startswith("export const MS"))
    pairs = dict(p.split(":") for p in line[line.index("{") + 1 : line.index("}")].replace(" ", "").split(","))
    assert {k: int(v) for k, v in pairs.items()} == {k: round(v * 1000) for k, v in EVENT_SECONDS.items()}


def test_config_and_pages():
    with GameClient("wizard") as client:
        cfg = client.get("/api/config").json()
        assert cfg["suits"] == ["Red", "Yellow", "Green", "Blue"] and cfg["rounds"] == {
            "3": 20,
            "4": 15,
            "5": 12,
            "6": 10,
        }
        assert [b["key"] for b in cfg["bots"]] == list(REGISTRY)
        code = client.post("/api/rooms").json()["room"]
        page = client.get(f"/r/{code}")
        assert page.status_code == 200 and "Wizard" in page.text
    assert catalogue()["max_seats"] == 6 and cd.N_CARDS == 60


def test_a_websocket_session_plays_the_first_moves():
    with GameClient("wizard") as client:
        code = client.post("/api/rooms").json()["room"]
        with client.websocket_connect(f"/ws/{code}") as ws:
            ws.send_json({"type": "hello", "token": "a" * 32, "name": "Ann"})
            assert ws.receive_json()["type"] == "welcome"
            state = ws.receive_json()
            assert state["type"] == "state" and state["status"] == "lobby"
            ws.send_json({"type": "add_bot", "bot": "archmage"})
            ws.send_json({"type": "add_bot", "bot": "archmage"})
            ws.send_json({"type": "start"})
            for _ in range(8):
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["status"] == "playing":
                    break
            assert msg["game"]["round"] == 1 and len(msg["game"]["me"]["hand"]) == 1
            assert not any("hands" in json.dumps(m) for m in [msg])
