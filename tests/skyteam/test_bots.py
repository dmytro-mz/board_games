import time

import pytest

from skyteam.bots.autopilot import Autopilot, play_game
from skyteam.game.engine import SEATS, Game
from skyteam.game.scenarios import SCENARIOS
from skyteam.progress import Progress
from skyteam.web.room import BOT, Room, RoomError


def test_options_are_what_the_board_would_highlight():
    g = Game("yul", 1)
    for s in SEATS:
        g.apply(s, {"t": "ready"})
    opts = g.options("pilot")
    assert opts["token"] == []
    own = {d["id"] for d in g.dice["pilot"]}
    assert opts["place"] and {o["die"] for o in opts["place"]} <= own
    for o in opts["place"]:
        die = next(d for d in g.dice["pilot"] if d["id"] == o["die"])
        assert g.can_use("pilot", die, g.slots[o["slot"]], die["value"] + o["coffee"]) is None
        assert o["coffee"] == 0  # no Coffee yet


def test_autopilot_only_reads_its_own_view():
    g = Game("yul", 3)
    for s in SEATS:
        g.apply(s, {"t": "ready"})
    view = g.view("copilot")
    assert all("value" not in d for d in view["dice"]["pilot"])  # the Pilot's dice are hidden from the Co-Pilot's bot
    action = Autopilot(1).act("copilot", view, g.options("copilot"))
    assert action is None or action["t"] != "place" or g.turn == "copilot"


@pytest.mark.parametrize("sc", SCENARIOS, ids=lambda s: s.id)
def test_two_autopilots_finish_every_scenario(sc):
    for seed in range(3):
        g = play_game(sc.id, seed)
        assert g.result is not None, f"{sc.id} seed {seed} got stuck in round {g.round} ({g.phase})"


def test_two_autopilots_can_land_an_easy_scenario():
    assert any(play_game(sid, seed).result["won"] for sid in ("yul", "lhr", "hnd") for seed in range(40))


def room(tmp_path) -> tuple[Room, str]:
    r = Room("TEST", Progress(tmp_path / "progress.json"))
    r.join("h" * 20, "Host")
    return r, "h" * 20


def test_bot_seat_in_the_lobby(tmp_path):
    r, host = room(tmp_path)
    r.handle(host, {"type": "bot", "seat": "copilot"})
    assert r.seats["copilot"] == BOT
    snap = r.snapshot(host)
    assert snap["seats"]["copilot"] == {"name": "Autopilot", "online": True, "bot": True}
    assert snap["mySeats"] == []
    with pytest.raises(RoomError):  # a table needs a person
        r.handle(host, {"type": "bot", "seat": "pilot"})
    with pytest.raises(RoomError):  # only the host adds bots
        r.join("g" * 20, "Guest")
        r.handle("g" * 20, {"type": "bot", "seat": "pilot"})
    with pytest.raises(RoomError):
        r.handle(host, {"type": "start"})  # the Pilot seat is empty
    r.handle(host, {"type": "claim", "seat": "pilot"})
    r.handle(host, {"type": "bot", "seat": "copilot", "on": False})
    assert r.seats["copilot"] is None
    r.handle(host, {"type": "bot", "seat": "copilot"})
    r.handle("g" * 20, {"type": "claim", "seat": "copilot"})  # a person takes over from the bot
    assert r.seats["copilot"] == "g" * 20


def test_the_autopilot_flies_its_seat_in_a_room(tmp_path):
    r, host = room(tmp_path)
    r.bot_delay = 0
    r.handle(host, {"type": "claim", "seat": "pilot"})
    r.handle(host, {"type": "bot", "seat": "copilot"})
    r.handle(host, {"type": "scenario", "id": "yul"})
    r.handle(host, {"type": "start"})
    g = r.game
    assert set(r.bots) == {"copilot"}
    for _ in range(5):
        r.tick()
    assert g.ready["copilot"] and not g.ready["pilot"]  # it is ready, but the person starts the round
    r.handle(host, {"type": "act", "seat": "pilot", "action": {"t": "ready"}})
    assert g.phase == "place"
    deadline = time.monotonic() + 10
    while g.round == 1 and g.result is None and time.monotonic() < deadline:
        if g.turn == "pilot":  # the person places any legal die
            o = g.options("pilot")["place"][0]
            r.handle(host, {"type": "act", "seat": "pilot", "action": {"t": "place", **o}})
        r.tick()
    assert g.round == 2 or g.result is not None
    assert not g.dice["copilot"]  # the Autopilot placed all of its dice
    r.handle(host, {"type": "lobby"})
    assert r.bots == {}
