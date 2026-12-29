"""The room through its protocol: own puzzles, no leaks, the clock, saving, permissions, the websocket."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from boardgames.table import RoomError
from boardgames.testing import GameClient
from nonograms.game.board import CROSS, FILL
from nonograms.game.puzzles import puzzles
from nonograms.web.room import Room, catalogue
from nonograms.web.spec import GAME
from nonograms.web.store import Store

ANN, BOB = "a" * 32, "b" * 32
OWL = puzzles()["original-owl"]


class Clock:
    now = 100.0

    def __call__(self) -> float:
        return self.now


class Inbox:
    def __init__(self, member_id: str) -> None:
        self.member_id = member_id
        self.messages: list[dict[str, Any]] = []

    def send(self, message: dict[str, Any]) -> None:
        self.messages.append(json.loads(json.dumps(message)))

    def last(self, kind: str) -> dict[str, Any]:
        return next(m for m in reversed(self.messages) if m["type"] == kind)


def sit(room: Room, token: str, name: str = "Ann") -> Inbox:
    inbox = Inbox(room.join(token, name).id)
    room.connect(inbox)
    return inbox


def ask(room: Room, who: Inbox, kind: str, **fields: Any) -> dict[str, Any] | None:
    return room.handle(who.member_id, {"type": kind, **fields})


def solve(room: Room, who: Inbox, puzzle=OWL) -> dict[str, Any] | None:
    ask(room, who, "open", puzzle=puzzle.id)
    cells = [[i, v] for i, v in enumerate(puzzle.solution)]
    return ask(room, who, "edit", id=7, puzzle=puzzle.id, cells=cells, marks=[])


def test_everyone_solves_their_own_puzzle():
    room = Room("T")
    ann, bob = sit(room, ANN), sit(room, BOB, "Bob")
    ask(room, ann, "open", puzzle=OWL.id)
    ask(room, bob, "open", puzzle=OWL.id)
    assert ask(room, ann, "edit", id=1, puzzle=OWL.id, cells=[[0, FILL]], marks=[]) == {"type": "ack", "id": 1}
    assert room.desks[ann.member_id].sheet.board.cells[0] == FILL
    assert room.desks[bob.member_id].sheet.board.blank
    assert solve(room, bob) == {"type": "ack", "id": 7}
    assert bob.last("board")["done"] and bob.last("sheet")["sheet"]["done"]
    assert not ann.last("board")["done"]
    who = {m["name"]: (m["puzzle"], m["done"]) for m in ann.last("state")["members"]}
    assert who == {"Ann": (OWL.id, 0), "Bob": (OWL.id, 1)}


def test_the_solution_never_leaves_before_it_is_solved():
    secret = "".join(map(str, OWL.solution))
    assert secret not in json.dumps(catalogue()) and "solution" not in json.dumps(catalogue())
    room = Room("T")
    ann, bob = sit(room, ANN), sit(room, BOB, "Bob")
    ask(room, ann, "open", puzzle=OWL.id)
    ask(room, ann, "edit", id=1, puzzle=OWL.id, cells=[[0, CROSS], [1, FILL]], marks=[])
    assert ask(room, ann, "check") == {
        "type": "check",
        "wrong": len([1 for i in (0, 1) if OWL.solution[i] == i ^ 1]),
        "cells": None,
    }
    hint = ask(room, ann, "hint")
    assert set(hint["hint"] or {"row", "line", "cells"}) == {"row", "line", "cells"}
    assert secret not in json.dumps(ann.messages + bob.messages)
    solve(room, ann)
    assert secret in json.dumps(ann.messages)
    assert secret not in json.dumps(bob.messages)  # Bob only hears that Ann solved it


def test_refused_edits_are_answered_with_the_real_sheet():
    room = Room("T")
    ann = sit(room, ANN)
    ask(room, ann, "open", puzzle=OWL.id)
    for bad in ({"cells": [[99999, 1]]}, {"cells": 5}, {"marks": [["r99.9", True]]}):
        reply = ask(room, ann, "edit", id=3, puzzle=OWL.id, **bad)
        assert reply["id"] == 3 and reply["error"] and set(reply["board"]["cells"]) == {"0"}
    # edits for a puzzle that isn't open (any more), or is already solved, change nothing
    assert ask(room, ann, "edit", id=4, puzzle="webpbn-6", cells=[[0, 1]]) == {"type": "ack", "id": 4}
    solve(room, ann)
    ask(room, ann, "edit", id=8, puzzle=OWL.id, cells=[[0, 0]])
    assert bytes(room.desks[ann.member_id].sheet.board.cells) == OWL.solution
    for kind, fields in (
        ("hint", {}),
        ("check", {}),
        ("open", {"puzzle": "nope"}),
        ("open", {"puzzle": [1]}),
        ("x", {}),
    ):
        with pytest.raises(RoomError):
            ask(room, ann, kind, **fields)


def test_an_untouched_sheet_is_forgotten_a_started_one_kept():
    room = Room("T")
    ann = sit(room, ANN)
    ask(room, ann, "open", puzzle=OWL.id)
    ask(room, ann, "close")
    assert ann.last("sheet") == {"type": "sheet", "puzzle": OWL.id, "sheet": None}
    ask(room, ann, "open", puzzle=OWL.id)
    ask(room, ann, "edit", id=1, puzzle=OWL.id, cells=[[5, FILL]], marks=[["r1.0", True]])
    ask(room, ann, "open", puzzle="webpbn-6")  # straight to another one
    assert ann.last("sheet")["sheet"]["cells"][5] == "1"
    ask(room, ann, "open", puzzle=OWL.id)
    assert ann.last("board")["marks"] == {"r1.0": True}


def test_the_clock_runs_only_while_the_player_looks():
    clock = Clock()
    room = Room("T", clock=clock)
    ann = sit(room, ANN)
    ask(room, ann, "open", puzzle=OWL.id)
    ask(room, ann, "edit", id=1, puzzle=OWL.id, cells=[[5, FILL]])
    clock.now += 10
    ask(room, ann, "pause", on=True)
    clock.now += 100
    ask(room, ann, "pause", on=False)
    clock.now += 5
    room.disconnect(ann)
    clock.now += 1000
    ann = Inbox(ann.member_id)
    room.connect(ann)
    assert ann.last("board")["sec"] == 15 and ann.last("board")["cells"][5] == "1"
    clock.now += 2
    solve(room, ann)
    clock.now += 50
    ask(room, ann, "close")
    assert ann.last("sheet")["sheet"]["sec"] == 17


def test_the_table_is_in_the_lobby_while_its_host_is():
    room = Room("T")
    ann, bob = sit(room, ANN), sit(room, BOB, "Bob")
    assert room.host_id == ann.member_id and room.status == "lobby"
    ask(room, bob, "open", puzzle=OWL.id)
    assert room.status == "lobby"
    room.set_host(bob.member_id)
    assert room.status == "playing"
    ask(room, bob, "close")
    assert room.status == "lobby"


def test_two_screens_of_one_player_show_the_same_sheet():
    room = Room("T")
    one, two = sit(room, ANN), sit(room, ANN)
    assert one.member_id == two.member_id
    ask(room, one, "open", puzzle=OWL.id)
    ask(room, one, "edit", id=1, puzzle=OWL.id, cells=[[5, FILL]])
    assert two.last("board")["cells"][5] == "1"


def test_progress_survives_rooms_and_restarts(tmp_path: Path):
    room = Room("T", store=Store(tmp_path / "progress"))
    ann = sit(room, ANN)
    solve(room, ann)
    ask(room, ann, "open", puzzle="webpbn-6")
    ask(room, ann, "edit", id=1, puzzle="webpbn-6", cells=[[5, FILL]], marks=[["r1.0", True]])
    assert room.plan() is not None  # written a little later…
    room.close()  # …or when the room closes
    (file,) = (tmp_path / "progress").iterdir()
    assert ANN not in file.name + file.read_text()

    again = sit(Room("U", store=Store(tmp_path / "progress")), ANN)
    sheets = again.last("sheets")["sheets"]
    assert sheets[OWL.id]["done"] and sheets["webpbn-6"]["cells"][5] == "1"
    other = sit(Room("V", store=Store(tmp_path / "progress")), BOB)
    assert other.last("sheets")["sheets"] == {}


@pytest.mark.parametrize(
    "text", ["", "[]", '{"puzzles": 3}', '{"puzzles": {"original-owl": {"cells": "12"}, "gone": {}}}']
)
def test_a_broken_progress_file_is_not_fatal(tmp_path: Path, text: str):
    store = Store(tmp_path)
    (tmp_path / f"{store.player(ANN).key}.json").write_text(text)
    assert Store(tmp_path).player(ANN).sheets == {}


def test_a_file_cannot_claim_an_unsolved_puzzle_is_done(tmp_path: Path):
    store = Store(tmp_path)
    sheet = {"cells": "0" * len(OWL.solution), "marks": {}, "sec": 1, "done": True}
    (tmp_path / f"{store.player(ANN).key}.json").write_text(json.dumps({"puzzles": {OWL.id: sheet}}))
    assert not Store(tmp_path).player(ANN).sheets[OWL.id].done


def test_over_the_websocket():
    assert GAME.public()["kind"] == "solo" and GAME.fits(1) and GAME.fits(6)
    with GameClient("nonograms") as client:
        assert len(client.get("/api/config").json()["puzzles"]) == len(puzzles())
        code = client.post("/api/rooms").json()["room"]
        assert client.get(f"/r/{code}").status_code == 200
        with client.websocket_connect(f"/ws/{code}") as ws:
            ws.send_json({"token": ANN, "name": "Ann"})

            def until(kind: str) -> dict[str, Any]:
                while (m := ws.receive_json())["type"] != kind:
                    pass
                return m

            assert until("sheets")["sheets"] == {}
            ws.send_json({"type": "open", "puzzle": OWL.id})
            assert until("board")["puzzle"] == OWL.id
            ws.send_json({"type": "edit", "id": 1, "puzzle": OWL.id, "cells": [[0, 1]], "marks": []})
            assert until("ack")["id"] == 1
            ws.send_json({"type": "open", "puzzle": "nope"})
            assert until("error")["message"] == "Unknown puzzle"
