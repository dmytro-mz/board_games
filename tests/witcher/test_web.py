"""The table (`Room`) driven through its protocol: lobby, permissions, snapshots, bots, hidden information."""

from __future__ import annotations

import asyncio
import json
import random
import time
from typing import Any

import pytest

from boardgames.testing import GameClient
from witcher.game import cards as C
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


def _read(room: Room, inboxes: list[Inbox]) -> None:
    """Everybody who is waited for presses OK."""
    for i in inboxes:
        room.handle(i.member_id, {"type": "read", "step": room._step_name()})


def _human_moves(room: Room, inboxes: list[Inbox], rng: random.Random, limit: int = 20000) -> None:
    for _ in range(limit):
        if room.status != "playing":
            return
        game = room.game
        assert game is not None
        _read(room, inboxes)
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


def test_a_player_can_leave_the_seat_and_the_host_can_free_one():
    room, (host, guest) = _room(humans=2, bots=0)
    room.handle(host.member_id, {"type": "add_bot", "bot": "wolf", "hero": "geralt"})
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "start"})  # a friend without a hero
    with pytest.raises(RoomError):
        room.handle(guest.member_id, {"type": "remove_seat", "seat": 0})  # only the host
    room.handle(host.member_id, {"type": "remove_seat", "seat": 1})
    assert [s.hero for s in room.seats] == ["triss", "geralt"] and guest.last_state["you"]["seat"] is None
    room.handle(guest.member_id, {"type": "sit"})
    room.handle(guest.member_id, {"type": "stand"})
    room.handle(host.member_id, {"type": "start"})
    assert room.status == "playing" and len(room.seats) == 2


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


def test_a_refused_action_is_told_in_plain_words_and_its_details_are_logged(caplog):
    room, (host, _guest, _spec) = _two_players_and_a_spectator()
    bad = [{"t": "ex", "c": "r"}, {"t": "n", "n": 3}, {"t": "act", "r": ["x"]}, {"t": None}, {}, {"t": "trade"}]
    with caplog.at_level("INFO", logger="witcher.web.room"):
        for action in bad:
            with pytest.raises(RoomError) as e:
                room.handle(host.member_id, {"type": "action", "action": action})
            assert str(e.value) in ("That is no longer possible", "You can only trade with a hero at your place")
    assert "refused {'t': 'n', 'n': 3}" in caplog.text
    for msg in ({"type": "nonsense"}, {"type": 3}, {"type": "start", "x": 1}):
        with pytest.raises(RoomError) as e:
            room.handle(host.member_id, msg)
        assert "nonsense" not in str(e.value) and "'" not in str(e.value)


def test_the_state_names_the_open_question_and_the_whole_discard_piles():
    room, (host, _guest, spectator) = _two_players_and_a_spectator()
    game = room.game
    before = host.last_state["step"]
    room._emit({"kind": "presence"})
    assert host.last_state["step"] == before  # the same question
    room.handle(host.member_id, {"type": "action", "action": next(a for a in game.legal_actions(0) if a["t"] == "act")})
    assert host.last_state["step"] != before
    game.ffdisc += [game.ffdeck.pop() for _ in range(9)]
    room._emit({"kind": "presence"})
    seen = spectator.last_state["game"]
    assert seen["ffd"] == game.ffdisc and len(seen["ffd"]) == seen["piles"]["ffd"] >= 9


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


def _two_players_and_a_spectator(**settings: Any) -> tuple[Room, list[Inbox]]:
    room, (host, guest) = _room(humans=2, bots=0, random_seats=False, **settings)
    room.handle(guest.member_id, {"type": "hero", "hero": "geralt"})
    room.handle(host.member_id, {"type": "start"})
    game = room.game
    assert game is not None
    while game.pending["kind"] != "turn":
        who = game.pending["who"]
        room.handle((host if who == 0 else guest).member_id, {"type": "action", "action": game.legal_actions(who)[0]})
    return room, [host, guest, _join(room, 2)]


HOOKS = [
    ("GFC_1", [("delay",)]),
    ("GFC_4", [("hook", "quests")]),
    ("GFC_12", [("hook", "encounter")]),
    ("GFC_18", [("hook", "investigate")]),
    ("GFC_19", None),
    ("GFC_20", [("hook", "travel")]),
    ("GFC_5", [("custom", "betrayal", ())]),
    ("GFC_5", [("custom", "protector", ())]),
]


@pytest.mark.parametrize(("cid", "ops"), HOOKS)
def test_no_prompt_tells_the_others_what_is_in_your_hand(cid, ops):
    """Every moment a good fortune card opens a prompt: only its owner learns which card it is."""
    room, (host, guest, watcher) = _two_players_and_a_spectator()
    g = room.game
    assert g is not None
    hand = [cid, "GFC_6"]
    g.gfdeck = [c for c in g.gfdeck if c not in hand]
    g.P[0]["gf"] = [{"id": c, "ch": None} for c in hand]
    g.P[0]["rows"]["travel"]["wd"] = 1
    g.P[0]["gold"] = 5
    g.pending = g.cont = None
    g.events, g.lines = [], []
    ctx = g.ctx(0, res={"sw": 4})
    if ops is None:  # Shani: a setback was drawn
        bad = next(c for c in g.idecks["r"] if C.INV[c]["setback"])
        g.idecks["r"].remove(bad)
        g.idecks["r"].append(bad)
        ops = [("inv", "r", 1, 0)]
    g.push(ops, ctx)
    g.run()
    for inbox in (host, guest, watcher):
        inbox.messages.clear()
    room._narrate()
    room._emit({"kind": "move", "seat": 0, "events": g.events})
    assert g.pending["who"] == 0 and g.pending["kind"] in ("choose", "cards")
    mine = {*hand, *(x["id"] for x in g.P[0]["gf"])}
    secrets = [f'"{c}"' for c in mine] + [C.GOOD[c]["title"] for c in mine]
    owner = json.dumps(host.last_state, ensure_ascii=False)
    assert cid in owner
    for inbox in (guest, watcher):
        blob = json.dumps(inbox.messages, ensure_ascii=False)
        assert not [s for s in secrets if s in blob]
        seen = inbox.last_state["game"]["pending"]
        assert seen["kind"] == g.pending["kind"] and seen["who"] == 0 and "opts" not in seen
        assert not isinstance(seen.get("cards"), list) and inbox.last_state["game"]["legal"] == []


def _resolve(room: Room, ops: list[Any], seat: int = 0, **ctx: Any) -> None:
    g = room.game
    assert g is not None
    g.pending = g.cont = None
    g.events, g.lines = [], []
    g.push(ops, g.ctx(seat, **ctx))
    g.run()
    room._narrate()
    room._emit({"kind": "move", "seat": seat, "events": g.events})


@pytest.mark.parametrize("cid", ["GFC_18", "XPDC_2", "TMD_24"])  # Iorveth, Codringher, Clandestine Meeting
def test_cards_a_hero_chooses_between_are_only_counted_for_the_others(cid):
    room, inboxes = _two_players_and_a_spectator()
    host = inboxes[0]
    g = room.game
    assert g is not None
    for inbox in inboxes:
        inbox.messages.clear()
    if cid == "TMD_24":
        g.idecks["b"].remove(cid)
        _resolve(room, C.INV[cid]["ops"], card=cid)
    else:
        g.gfdeck = [c for c in g.gfdeck if c != cid]
        if cid in C.GOOD:
            g.P[0]["gf"] = [{"id": cid, "ch": None}]
        else:
            g.P[0]["dev"] = [{"id": cid, "ch": 1}]
        for col in "rbp":  # no setbacks on top: nothing else is asked
            g.idecks[col].sort(key=lambda c: not C.INV[c]["setback"])
        room.handle(host.member_id, {"type": "action", "action": {"t": "act", "r": "investigate"}})
        room.handle(host.member_id, {"type": "action", "action": {"t": "pick", "i": 1}})
        room.handle(host.member_id, {"type": "action", "action": {"t": "pick", "i": 0}})
    cards = g.pending["cards"]
    assert g.pending["kind"] == "cards" and len(cards) >= 2
    drawn = next(e for e in host.last_state["event"]["events"] if e["e"] == "invdraw")
    assert drawn["cards"] == cards
    for inbox in inboxes[1:]:
        blob = json.dumps(inbox.messages, ensure_ascii=False)
        assert not [c for c in cards if f'"{c}"' in blob or C.INV[c]["title"] in blob]
        seen = next(e for e in inbox.last_state["event"]["events"] if e["e"] == "invdraw")
        assert seen["n"] == len(cards) and "cards" not in seen


def test_revealed_cards_are_shown_to_everybody():
    room, inboxes = _two_players_and_a_spectator()
    _resolve(room, C.INV["TMD_21"]["ops"], card="TMD_21")
    room.handle(inboxes[0].member_id, {"type": "action", "action": {"t": "pick", "i": 0}})
    for inbox in inboxes:
        shown = next(e for e in inbox.last_state["event"]["events"] if e["e"] == "invdraw")
        assert shown["reveal"] and len(shown["cards"]) == 5


def test_no_event_of_a_whole_game_names_a_hidden_card():
    """Every private thing an engine event can carry goes to its owner alone, over a whole game of bots."""
    room, (host,) = _room(bots=3, bot_speed="fast")
    watcher = _join(room, 2)
    room.handle(host.member_id, {"type": "settings", "changes": {"random_seats": False}})
    room.handle(host.member_id, {"type": "start"})
    _human_moves(room, [host], random.Random(3))
    private = 0
    for inbox in (host, watcher):
        you = next(m for m in inbox.messages if m["type"] == "state")["you"]["seat"]
        for m in inbox.messages:
            if m["type"] != "state" or not m.get("event"):
                continue
            for e in m["event"].get("events", ()):
                if (e["e"] in ("gfdraw", "peek") or e.get("priv")) and e.get("s") != you:
                    private += 1
                    assert "card" not in e and "cards" not in e, e
                if e["e"] == "mon_in" and not e["up"]:
                    assert e["card"] is None
    assert private > 5


def test_trade_amounts_must_be_whole_numbers():
    room, (host, _guest, _w) = _two_players_and_a_spectator()
    g = room.game
    assert g is not None
    g.P[1]["loc"] = g.P[0]["loc"]
    for bad in (True, 1.0, "1", -1, None):
        with pytest.raises(RoomError):
            offer = {"t": "trade", "s": 1, "give": {"g": bad}, "get": {}}
            room.handle(host.member_id, {"type": "action", "action": offer})
    with pytest.raises(RoomError):
        room.handle(
            host.member_id, {"type": "action", "action": {"t": "trade", "s": True, "give": {"g": 1}, "get": {}}}
        )
    assert g.pending["kind"] == "turn"


def test_a_trade_offer_is_public():
    room, (host, _guest, watcher) = _two_players_and_a_spectator()
    g = room.game
    assert g is not None
    g.P[1]["loc"] = g.P[0]["loc"]
    room.handle(host.member_id, {"type": "action", "action": {"t": "trade", "s": 1, "give": {"g": 1}, "get": {}}})
    assert watcher.last_state["game"]["pending"]["offer"]["give"] == {"g": 1}


# ------------------------------------------------------------------ the turn timer
def test_running_out_of_time_is_said_once_and_the_autopilot_finishes_the_turn():
    room, (host, guest, _w) = _two_players_and_a_spectator(turn_timer=60)
    g = room.game
    assert g is not None
    assert room._deadline is not None and g.active == 0
    said = lambda: [e["text"] for e in room.log if "ran out of time" in e.get("text", "")]  # noqa: E731
    before = room._step
    room._timeout()
    assert len(said()) == 1 and room._step == before  # nothing is played inside the timeout itself
    assert room._is_auto(0) and not room._is_auto(1) and room.plan() is not None
    with pytest.raises(RoomError):
        room.handle(host.member_id, {"type": "action", "action": g.legal_actions(0)[0]})
    while g.active == 0:
        if g.pending["who"] == 0:
            room.step_bots(limit=1)
        else:  # the other hero answers a prompt themselves
            room.handle(guest.member_id, {"type": "action", "action": g.legal_actions(1)[0]})
    assert len(said()) == 1 and not room._is_auto(0)  # their next turn is their own again


def test_the_driver_plays_a_timed_out_turn_with_one_message():
    async def go() -> Room:
        room, _ = _two_players_and_a_spectator(turn_timer=60)
        assert room.game is not None and room._deadline is not None
        room._deadline = (room._deadline[0], 0.0)
        task = asyncio.create_task(room.drive())
        for _ in range(500):
            await asyncio.sleep(0.01)
            if room.game.active != 0 or room.game.pending["who"] != 0:
                break
        room.close()
        await task
        return room

    room = asyncio.run(go())
    assert sum("ran out of time" in e.get("text", "") for e in room.log) == 1 and room._step > 1


def test_a_trade_offer_does_not_give_the_active_hero_a_new_timer():
    room, (host, guest, _w) = _two_players_and_a_spectator(turn_timer=60)
    g = room.game
    assert g is not None and room._deadline is not None
    g.P[1]["loc"] = g.P[0]["loc"]
    room._deadline = (room._deadline[0], time.monotonic() + 5)
    offer = {"t": "trade", "s": 1, "give": {"g": 1}, "get": {}}
    for _ in range(3):
        room.handle(host.member_id, {"type": "action", "action": offer})
        assert guest.last_state["game"]["time_left"] > 55  # the partner has their own time to answer
        room.handle(guest.member_id, {"type": "action", "action": {"t": "decline"}})
        assert host.last_state["game"]["time_left"] <= 5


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


@pytest.mark.parametrize(
    "msg",
    [
        {"type": []},
        {"type": {"a": 1}},
        {"type": None},
        {"type": "hero", "hero": []},
        {"type": "hero", "hero": {"a": 1}},
        {"type": "hero", "hero": 3},
        {"type": "add_bot", "bot": [], "hero": "yarpen"},
        {"type": "add_bot", "bot": {"key": "wolf"}},
        {"type": "add_bot", "bot": "wolf", "hero": {}},
        {"type": "add_bot", "bot": "wolf", "hero": ["yarpen"]},
        {"type": "remove_seat", "seat": "0"},
        {"type": "remove_seat", "seat": [0]},
        {"type": "remove_seat", "seat": True},
        {"type": "react", "emoji": []},
        {"type": "settings", "changes": []},
        *(
            {"type": "settings", "changes": {key: bad}}
            for key in ("goal", "random_heroes", "random_seats", "turn_timer", "bot_speed")
            for bad in ([], {}, None, "x")
        ),
    ],
)
def test_malformed_lobby_requests_are_refused_politely(msg):
    room, (host,) = _room(bots=1)
    before = json.dumps(room.state_for(host.member_id), default=str)
    with pytest.raises(RoomError):
        room.handle(host.member_id, msg)
    assert json.dumps(room.state_for(host.member_id), default=str) == before


@pytest.mark.parametrize(
    "msg",
    [
        *(
            {"type": "action", "action": a}
            for a in (
                None,
                [],
                "end",
                {},
                {"t": []},
                {"t": {}},
                {"t": "act", "r": []},
                {"t": "act", "r": {}},
                {"t": "trade"},
                {"t": "trade", "s": [], "give": {}, "get": {}},
                {"t": "trade", "s": 1, "give": [], "get": None},
                {"t": "trade", "s": 1, "give": {"g": "1"}, "get": {}},
                {"t": "trade", "s": 1, "give": {"g": 1.0}, "get": {}},
                {"t": "bribe", "i": []},
                {"t": "use", "src": {}, "i": 0, "a": 0, "p": 0, "alt": 0},
            )
        ),
        {"type": "autoplay", "seat": True, "on": True},
        {"type": "autoplay", "seat": [], "on": True},
        {"type": "autoplay", "seat": 9, "on": True},
    ],
)
def test_malformed_moves_are_refused_politely(msg):
    room, (host, _guest, _w) = _two_players_and_a_spectator()
    step = room._step
    with pytest.raises(RoomError):
        room.handle(host.member_id, msg)
    assert room._step == step


def test_after_the_time_is_up_the_seat_only_watches():
    room, (host, guest, _w) = _two_players_and_a_spectator(turn_timer=60)
    g = room.game
    assert g is not None
    assert host.last_state["game"]["legal"] and not host.last_state["seats"][0]["timed_out"]
    room._timeout()
    for inbox in (host, guest):
        assert [s["timed_out"] for s in inbox.last_state["seats"]] == [True, False]
    assert host.last_state["game"]["legal"] == []  # nothing glows any more
    exec_choice = [("inv", "b", 3, 1)]  # a question whose cards only its owner may see
    g.pending = g.cont = None
    g.push(exec_choice, g.ctx(0))
    g.run()
    shown = room.state_for(host.member_id)["game"]["pending"]
    assert shown["kind"] == "cards" and shown["cards"] == 3 and "why" not in shown  # and none to answer
    room._timed_out.clear()
    assert len(room.state_for(host.member_id)["game"]["pending"]["cards"]) == 3


# ------------------------------------------------------------------ reading what happened
def _happens(room: Room, seat: int, ops: list[Any]) -> None:
    """Play one step in which `ops` happen to `seat`, as a move of the table."""
    g = room.game
    assert g is not None
    real = g.step

    def step(who: int, action: dict[str, Any]) -> list[dict[str, Any]]:
        g.events, g.lines, g.pending, g.cont = [], [], None, None
        g.push(ops, g.ctx(seat))
        g.run()
        return g.events

    g.step = step  # type: ignore[method-assign]
    try:
        room._apply(seat, {})
    finally:
        g.step = real  # type: ignore[method-assign]


def _started(humans: int, bots: int, **settings: Any) -> tuple[Room, list[Inbox]]:
    room, inboxes = _room(humans=humans, bots=bots, random_seats=False, **settings)
    for i in inboxes[1:]:
        room.handle(i.member_id, {"type": "hero", "hero": next(h for h in D.HERO_ORDER if h not in room._taken())})
    room.handle(inboxes[0].member_id, {"type": "start"})
    return room, inboxes


def test_the_game_waits_until_the_hero_it_happened_to_has_read_it():
    room, (host, guest) = _started(humans=2, bots=0)
    _happens(room, 0, [("ffcard", 1)])
    assert host.last_state["game"]["reading"]["you"] and not guest.last_state["game"]["reading"]["you"]
    assert guest.last_state["game"]["reading"]["names"] == [room.members[host.member_id].name]
    assert host.last_state["event"]["lines"], "what happened is told in words"
    game = room.game
    assert game is not None
    who, member = room._actor(game), (host, guest)[room._actor(game)]
    with pytest.raises(RoomError):
        room.handle(member.member_id, {"type": "action", "action": game.legal_actions(who)[0]})
    assert room.plan() is None
    room.handle(guest.member_id, {"type": "read", "step": host.last_state["step"]})  # nothing was asked of him
    room.handle(host.member_id, {"type": "read", "step": "1.999"})  # another step
    assert room._waiting() == [host.member_id]
    room.handle(host.member_id, {"type": "read", "step": host.last_state["step"]})
    assert not room._waiting() and not host.last_state["game"]["reading"]["names"]
    room.handle(member.member_id, {"type": "action", "action": game.legal_actions(who)[0]})


def test_what_happens_to_a_bot_is_read_by_everybody_before_it_plays_on():
    room, (host, guest) = _started(humans=2, bots=1)
    bot = next(i for i, seat in enumerate(room.seats) if seat.is_bot)
    _happens(room, bot, [("ffcard", 1)])
    assert sorted(room._waiting()) == sorted([host.member_id, guest.member_id])
    room.handle(host.member_id, {"type": "read", "step": host.last_state["step"]})
    assert room._waiting() == [guest.member_id]
    room.disconnect(guest)  # nobody waits for a player who left
    assert not room._waiting()


def test_a_refused_move_names_who_still_reads():
    room, (host, guest) = _started(humans=2, bots=1)
    bot = next(i for i, seat in enumerate(room.seats) if seat.is_bot)
    game = room.game
    assert game is not None
    _happens(room, bot, [("ffcard", 1)])
    third = room.join("c" * 32, "Carl")
    seat = room.seat_of(host.member_id)
    assert seat is not None
    room.seats[seat].member_id, third.connections = third.id, 1  # who is to move has read it all
    game.pending = {"kind": "turn", "who": seat}
    for readers, verb in ((2, "have"), (1, "has")):
        room._reading = {host.member_id, guest.member_id} if readers == 2 else {guest.member_id}
        with pytest.raises(RoomError, match=rf"^Wait until .+ {verb} read what happened$"):
            room.handle(third.id, {"type": "action", "action": {"t": "end"}})


def test_an_ordinary_move_and_the_war_track():
    room, (host,) = _started(humans=1, bots=1)
    _happens(room, 0, [("gold", 1)])
    assert not room._waiting(), "nothing to read in a coin"
    _happens(room, 0, [("war", 1)])
    assert room._waiting() == [host.member_id]


def test_reading_takes_no_time_off_the_clock_and_cannot_hold_the_table_for_ever():
    room, _ = _started(humans=2, bots=0, turn_timer=60)
    _happens(room, 0, [("ffcard", 1)])
    assert room._deadline is None
    plan = room.plan()
    assert plan is not None
    plan[1]()
    assert not room._waiting() and room._deadline is not None
