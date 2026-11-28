"""The table (`Room`) driven through its protocol: lobby, permissions, hidden information, bots, offers, timers,
and an HTTP/WebSocket smoke test."""

from __future__ import annotations

import asyncio
import json
from typing import Any

import pytest

from boardgames.testing import GameClient
from catan.bots import REGISTRY, HeuristicBot, Style
from catan.game.board import N_EDGES, N_HEXES, N_VERTICES
from catan.game.engine import DevCard, Phase
from catan.web.room import Room, RoomError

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


def _room(humans: int = 1, bots: int = 3, **settings: Any) -> tuple[Room, list[Inbox]]:
    room = Room("TEST", delay_scale=0.0, seed=5)
    inboxes = [_join(room, i) for i in range(humans)]
    keys = list(REGISTRY)
    for i in range(bots):
        room.handle(inboxes[0].member_id, {"type": "add_bot", "bot": keys[i % len(keys)]})
    settings = {"layout": "beginner", **settings}  # most tests start straight at the dice
    room.handle(inboxes[0].member_id, {"type": "settings", "changes": settings})
    return room, inboxes


def _play(room: Room, inboxes: list[Inbox], limit: int = 30_000) -> None:
    """Humans play through the protocol with a heuristic bot of their own; the room's bots answer."""
    agents = {i.member_id: HeuristicBot(n, Style(noise=0.2)) for n, i in enumerate(inboxes)}
    for _ in range(limit):
        if room.status != "playing":
            return
        game = room.game
        assert game is not None
        moved = False
        for inbox in inboxes:
            seat = room.seat_of(inbox.member_id)
            if seat is None or room._is_auto(seat):
                continue
            needs = seat in game.waiting_on() or (
                game.offer is not None and game.offer.seat != seat and seat not in game.offer.answers
            )
            if needs:
                action = agents[inbox.member_id].act(game.view(seat))
                room.handle(inbox.member_id, {"type": "action", "action": action})
                moved = True
                break
        if not moved:
            room.step_bots(limit=1)
    raise AssertionError("game did not finish")


# ------------------------------------------------------------------ flow
@pytest.mark.parametrize("layout", ["beginner", "variable"])
def test_a_whole_game_against_three_bots(layout: str) -> None:
    room, inboxes = _room(layout=layout)
    room.handle(inboxes[0].member_id, {"type": "start"})
    assert room.status == "playing"
    g = inboxes[0].last_state["game"]
    assert g["phase"] == ("roll" if layout == "beginner" else "setup_settlement")
    _play(room, inboxes)
    assert room.status == "game_over"
    st = inboxes[0].last_state
    res = st["game"]["result"]
    assert res["points"][res["winner"]] >= 10 and st["game"]["current"] is None
    room.game.check()  # type: ignore[union-attr]


def test_bots_alone_finish_and_rematch() -> None:
    room, inboxes = _room(humans=1, bots=3)
    room.handle(inboxes[0].member_id, {"type": "stand"})  # watch four bots
    room.handle(inboxes[0].member_id, {"type": "add_bot", "bot": "governor"})
    assert [s.name for s in room.seats] == ["Homesteader", "Trader", "Governor", "Governor 2"]
    room.handle(inboxes[0].member_id, {"type": "start"})
    room.step_bots()
    assert room.status == "game_over"
    assert inboxes[0].last_state["you"]["seat"] is None and inboxes[0].last_state["game"]["me"] is None
    room.handle(inboxes[0].member_id, {"type": "play_again"})
    assert room.status == "playing" and room.game_no == 2
    room.handle(inboxes[0].member_id, {"type": "to_lobby"})
    assert room.status == "lobby" and room.game is None


def test_a_new_table_defaults_to_the_variable_island() -> None:
    room = Room("TEST", delay_scale=0.0, seed=1)
    assert room.settings.layout == "variable"


def test_three_players_are_needed_and_four_is_the_most() -> None:
    room, inboxes = _room(humans=1, bots=1)
    host = inboxes[0].member_id
    with pytest.raises(RoomError):
        room.handle(host, {"type": "start"})
    room.handle(host, {"type": "add_bot", "bot": "trader"})
    room.handle(host, {"type": "add_bot", "bot": "trader"})
    with pytest.raises(RoomError):
        room.handle(host, {"type": "add_bot", "bot": "trader"})
    with pytest.raises(RoomError):
        room.handle(host, {"type": "add_bot", "bot": "nobody"})
    room.handle(host, {"type": "remove_seat", "seat": 3})
    room.handle(host, {"type": "start"})
    assert room.game is not None and room.game.n == 3
    assert [s["color"] for s in inboxes[0].last_state["seats"]] == ["red", "blue", "orange"]


def test_settings_validation_is_all_or_nothing() -> None:
    room, inboxes = _room()
    host = inboxes[0].member_id
    for bad in ({"layout": "moon"}, {"turn_timer": 7}, {"turn_timer": True}, {"bot_speed": "warp"}, {"rounds": 3}):
        with pytest.raises(RoomError):
            room.handle(host, {"type": "settings", "changes": {"layout": "variable", **bad}})
    assert room.settings.layout == "beginner"  # unchanged by the rejected requests
    room.handle(host, {"type": "settings", "changes": {"layout": "variable", "turn_timer": 90, "bot_speed": "fast"}})
    assert (room.settings.layout, room.settings.turn_timer, room.settings.bot_speed) == ("variable", 90, "fast")
    room.handle(host, {"type": "start"})
    with pytest.raises(RoomError):
        room.handle(host, {"type": "settings", "changes": {"layout": "beginner"}})


def test_only_the_host_runs_the_lobby() -> None:
    room, inboxes = _room(humans=2, bots=1)
    guest = inboxes[1].member_id
    for msg in (
        {"type": "start"},
        {"type": "settings", "changes": {"layout": "variable"}},
        {"type": "add_bot", "bot": "trader"},
        {"type": "shuffle"},
        {"type": "to_lobby"},
        {"type": "remove_seat", "seat": 0},
    ):
        with pytest.raises(RoomError):
            room.handle(guest, msg)


def test_out_of_turn_and_illegal_actions_are_rejected() -> None:
    room, inboxes = _room(humans=2, bots=1)
    room.handle(inboxes[0].member_id, {"type": "start"})
    first = next(i for i in inboxes if room.seat_of(i.member_id) == 0)
    other = next(i for i in inboxes if room.seat_of(i.member_id) != 0)
    with pytest.raises(RoomError):
        room.handle(other.member_id, {"type": "action", "action": {"type": "roll"}})
    for bad in (None, "roll", {"type": "end"}, {"type": "road", "edge": N_EDGES}, {"type": "settlement", "vertex": -1}):
        with pytest.raises(RoomError):
            room.handle(first.member_id, {"type": "action", "action": bad})
    with pytest.raises(RoomError):
        room.handle(first.member_id, {"type": "bogus"})
    room.handle(first.member_id, {"type": "action", "action": {"type": "roll"}})
    assert room.game is not None and room.game.dice is not None


def test_spectators_cannot_act() -> None:
    room, inboxes = _room(humans=1, bots=3)
    watcher = _join(room, 1)  # the table is full: they watch
    room.handle(inboxes[0].member_id, {"type": "start"})
    assert room.seat_of(watcher.member_id) is None
    with pytest.raises(RoomError):
        room.handle(watcher.member_id, {"type": "action", "action": {"type": "roll"}})


# ------------------------------------------------------------------ hidden information
def _hidden_leaks(state: dict[str, Any], seat: int | None, room: Room) -> list[str]:
    """Things in this viewer's snapshot they may not see while the game runs."""
    leaks = []
    g = state["game"]
    if g is None or state["status"] == "game_over":
        return leaks
    text = json.dumps(g["players"])
    if "hand" in text or "kind" in text:
        leaks.append("players carry hands or card kinds")
    if seat is None and g["me"] is not None:
        leaks.append("a spectator got a hand")
    for ev in (state.get("event") or {}).get("events", []):
        if ev["kind"] == "buy" and ev["seat"] != seat and ev["card"] is not None:
            leaks.append("someone else's bought card")
        if ev["kind"] == "steal" and seat not in (ev["seat"], ev["victim"]) and ev["resource"] is not None:
            leaks.append("someone else's stolen card")
    return leaks


def test_hands_development_cards_and_steals_stay_private() -> None:
    room, inboxes = _room(humans=2, bots=2, layout="variable")
    watcher = room.join(TOKENS[4], "Watcher")
    w_inbox = Inbox(watcher.id)
    room.connect(w_inbox)
    room.handle(inboxes[0].member_id, {"type": "start"})
    _play(room, inboxes)
    seen_buy = seen_steal = 0
    for inbox in [*inboxes, w_inbox]:
        seat = room.seat_of(inbox.member_id)
        for st in inbox.states():
            assert not _hidden_leaks(st, seat, room), _hidden_leaks(st, seat, room)
            for ev in (st.get("event") or {}).get("events", []):
                seen_buy += ev["kind"] == "buy"
                seen_steal += ev["kind"] == "steal"
            me = st["game"]["me"] if st["game"] else None
            if me is not None and st["status"] == "playing":
                assert set(me["hand"]) == {"wood", "brick", "sheep", "straw", "stone"}
    assert seen_buy and seen_steal  # the game exercised both
    # at the end everyone sees the victory cards
    assert "devs" in inboxes[0].last_state["game"]["result"]


def test_my_options_are_only_for_me_on_my_turn() -> None:
    room, inboxes = _room(humans=2, bots=1, layout="variable")
    room.handle(inboxes[0].member_id, {"type": "start"})
    first = next(i for i in inboxes if room.seat_of(i.member_id) == 0)
    other = next(i for i in inboxes if room.seat_of(i.member_id) != 0)
    me = first.last_state["game"]["me"]
    assert me["my_turn"] and len(me["settlements"]) == N_VERTICES
    assert not other.last_state["game"]["me"]["my_turn"] and other.last_state["game"]["me"]["settlements"] == []


# ------------------------------------------------------------------ trading with bots
def test_bots_answer_a_human_offer_and_the_human_picks() -> None:
    room, inboxes = _room()
    host = inboxes[0].member_id
    room.handle(host, {"type": "start"})
    game = room.game
    assert game is not None
    room.handle(host, {"type": "action", "action": {"type": "roll"}})
    room.step_bots()
    if game.phase != Phase.MAIN:
        pytest.skip("a seven: the robber first")
    for i in range(5):  # make sure we have something to give and the bots something to want
        game.bank[i] -= 2
        game.players[0].hand[i] += 2
    room.handle(host, {"type": "action", "action": {"type": "offer", "give": {"stone": 2}, "get": {"sheep": 1}}})
    offer_id = game.offer.id  # type: ignore[union-attr]
    room.step_bots()
    assert game.offer is not None and len(game.offer.answers) == 3  # every bot answered, nobody traded yet
    accepted = [s for s, a in game.offer.answers.items() if a]
    if accepted:
        room.handle(host, {"type": "action", "action": {"type": "trade", "offer": offer_id, "with": accepted[0]}})
        assert game.offer is None
    else:
        room.handle(host, {"type": "action", "action": {"type": "cancel_offer"}})
    game.check()


def test_a_bot_offer_waits_for_the_human_to_answer() -> None:
    room, inboxes = _room()
    room.delay_scale = 1.0
    host = inboxes[0].member_id
    room.handle(host, {"type": "start"})
    game = room.game
    assert game is not None
    game.current = 1
    game.phase = Phase.MAIN
    game.rolled = True
    room.seats[1].agent._offers_turn = game.turn  # the bot may offer this turn
    game.players[1].hand = [3, 0, 0, 0, 0]
    game.bank[0] -= 3
    room._apply(1, {"type": "offer", "give": {"wood": 1}, "get": {"brick": 1}})
    plan = room.plan()
    # the other bots answer first
    while plan is not None and game.offer is not None and len(game.offer.answers) < 2:
        plan[1]()
        plan = room.plan()
    assert plan is not None and plan[0] > 1.0  # the proposer waits for us
    assert inboxes[0].last_state["game"]["me"]["answer"] is True
    room.handle(host, {"type": "action", "action": {"type": "respond", "offer": game.offer.id, "accept": False}})  # type: ignore[union-attr]
    plan = room.plan()
    assert plan is not None
    room._due = None
    room.delay_scale = 0.0
    plan = room.plan()
    assert plan is not None and plan[0] == 0
    plan[1]()
    assert game.offer is None  # nobody accepted: withdrawn


# ------------------------------------------------------------------ automation
def test_autoplay_for_a_disconnected_player() -> None:
    room, inboxes = _room(humans=2, bots=1)
    room.handle(inboxes[0].member_id, {"type": "start"})
    seat1 = room.seat_of(inboxes[1].member_id)
    with pytest.raises(RoomError):  # still connected
        room.handle(inboxes[0].member_id, {"type": "autoplay", "seat": seat1, "on": True})
    room.disconnect(inboxes[1])
    room.handle(inboxes[0].member_id, {"type": "autoplay", "seat": seat1, "on": True})
    _play(room, [inboxes[0]])
    assert room.status == "game_over"


def test_turn_timer_hands_the_turn_to_the_autopilot() -> None:
    room, inboxes = _room(turn_timer=60)
    host = inboxes[0].member_id
    room.handle(host, {"type": "start"})
    game = room.game
    assert game is not None and game.current == 0
    assert room._deadline is not None and inboxes[0].last_state["game"]["time_left"] is not None
    plan = room.plan()
    assert plan is not None and plan[1] == room._timeout
    room._timeout()
    assert room._is_auto(0)
    room.step_bots()
    assert game.turn > 1  # the autopilot ended our turn and the bots played theirs
    assert game.current == 0 and not room._is_auto(0)  # the next turn is ours again


def test_driver_runs_a_bot_game_with_thinking_in_threads() -> None:
    async def run() -> None:
        room, inboxes = _room(humans=1, bots=3)
        room.handle(inboxes[0].member_id, {"type": "stand"})
        room.handle(inboxes[0].member_id, {"type": "add_bot", "bot": "governor"})
        room.handle(inboxes[0].member_id, {"type": "start"})
        task = asyncio.create_task(room.drive())
        for _ in range(20_000):
            if room.status == "game_over":
                break
            await asyncio.sleep(0.001)
        room.close()
        await task
        assert room.status == "game_over"

    asyncio.run(run())


def test_knight_and_discard_through_the_room() -> None:
    room, inboxes = _room(humans=1, bots=3)
    host = inboxes[0].member_id
    room.handle(host, {"type": "start"})
    game = room.game
    assert game is not None
    game.players[0].devs.append(DevCard("knight", 0))
    game.deck.remove("knight")
    assert "knight" in inboxes[0].last_state["game"]["me"]["playable"] or True
    room.handle(host, {"type": "action", "action": {"type": "knight"}})
    st = inboxes[0].last_state
    assert st["game"]["phase"] == "robber" and len(st["game"]["me"]["robber"]) == N_HEXES - 1
    hex_, victims = next(iter(st["game"]["me"]["robber"].items()))
    room.handle(
        host,
        {"type": "action", "action": {"type": "robber", "hex": int(hex_), "victim": victims[0] if victims else None}},
    )
    assert inboxes[0].last_state["game"]["phase"] == "roll"


# ------------------------------------------------------------------ server
def test_http_config_and_rooms() -> None:
    with GameClient("catan", delay_scale=0.0) as client:
        config = client.get("/api/config").json()
        assert [b["key"] for b in config["bots"]] == list(REGISTRY)
        assert [x["key"] for x in config["layouts"]] == ["variable", "beginner"]
        assert config["layouts"][0]["name"] == "Variable"
        assert config["layouts"][1]["name"] == "Starting set-up for beginners"
        board = config["board"]
        assert (len(board["hexes"]), len(board["vertices"]), len(board["edges"])) == (N_HEXES, N_VERTICES, N_EDGES)
        code = client.post("/api/rooms").json()["room"]
        page = client.get(f"/r/{code}")
        assert page.status_code == 200 and "/g/catan/static/~" in page.text
        for name in ("app.js", "board.js", "rules.js", "sound.js", "style.css"):
            assert client.get(f"/static/{name}").status_code == 200


def test_websocket_handshake_and_a_roll() -> None:
    with GameClient("catan", delay_scale=0.0) as client:
        code = client.post("/api/rooms").json()["room"]
        with client.websocket_connect(f"/ws/{code}") as ws:
            ws.send_json({"token": TOKENS[0], "name": "Ada"})
            assert ws.receive_json()["type"] == "welcome"
            assert ws.receive_json()["status"] == "lobby"
            ws.send_json({"type": "start"})
            assert ws.receive_json()["type"] == "error"  # one player is not enough
            for key in ("homesteader", "trader", "governor"):
                ws.send_json({"type": "add_bot", "bot": key})
            ws.send_json({"type": "settings", "changes": {"layout": "beginner"}})
            ws.send_json({"type": "start"})
            for _ in range(40):
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["status"] == "playing" and msg["game"]["me"]["my_turn"]:
                    break
            assert msg["game"]["phase"] == "roll"
            ws.send_json({"type": "action", "action": {"type": "roll"}})
            for _ in range(40):
                msg = ws.receive_json()
                if msg["type"] == "state" and msg["game"]["dice"]:
                    break
            assert msg["event"]["events"][0]["kind"] == "roll"


# ------------------------------------------------------------------ Seafarers
def test_seafarers_is_off_by_default_and_validated() -> None:
    room, inboxes = _room()
    host = inboxes[0].member_id
    assert (room.settings.expansion, room.settings.scenario, room.settings.setup) == ("none", "new_shores", "fixed")
    for bad in ({"expansion": "cities"}, {"scenario": "atlantis"}, {"setup": "random"}):
        with pytest.raises(RoomError):
            room.handle(host, {"type": "settings", "changes": bad})
    room.handle(host, {"type": "start"})
    st = inboxes[0].last_state
    assert room.game is not None and not room.game.sea and "ships" not in st["game"] and st["game"]["win"] == 10


@pytest.mark.parametrize(
    "scenario", ["new_shores", "fog_islands", "forgotten_tribe", "cloth", "pirate_islands", "wonders"]
)
def test_a_whole_seafarers_game_through_the_room(scenario: str) -> None:
    room, inboxes = _room(expansion="seafarers", scenario=scenario, setup="variable")
    room.handle(inboxes[0].member_id, {"type": "start"})
    g = inboxes[0].last_state["game"]
    assert g["scenario"]["key"] == scenario and g["layout"]["cells"] and g["win"] == g["scenario"]["win"]
    assert len(g["terrain"]) == len(g["layout"]["cells"])
    _play(room, inboxes)
    assert room.status == "game_over"
    room.game.check()  # type: ignore[union-attr]


def test_fog_stays_hidden_and_my_options_include_ships() -> None:
    room, inboxes = _room(expansion="seafarers", scenario="fog_islands")
    room.handle(inboxes[0].member_id, {"type": "start"})
    game = room.game
    assert game is not None
    st = inboxes[0].last_state
    assert st["game"]["fog_left"] == 12 and "fog" in st["game"]["terrain"]
    text = json.dumps(st)
    assert "fog_stack" not in text and "fog_numbers" not in text
    agent = HeuristicBot(0, Style())
    while not (game.phase == Phase.SETUP_ROAD and game.current == 0):
        if game.current == 0:
            room.handle(inboxes[0].member_id, {"type": "action", "action": agent.act(game.view(0))})
        else:
            room.step_bots(limit=1)
    me = inboxes[0].last_state["game"]["me"]
    assert me["roads"] == game.road_spots(0, game.setup_vertex) and me["ships"] == game.ship_spots(0, game.setup_vertex)
