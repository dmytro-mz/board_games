"""The nonograms table: everyone in the room solves their own puzzles, side by side.

There are no seats, turns or bots. Each member has a desk with at most one open puzzle; all sockets of a member show
the same desk. The table counts as "in the lobby" while its host is at the puzzle list, so the leader can only take the
room to another game from there (the others are asked first, and nothing is lost: progress is saved).

Messages from a client: open {puzzle} · close · edit {id, puzzle, cells: [[i, v]…], marks: [[key, bool|null]…]} · hint ·
check {show} · pause {on} · rename {name}.
Messages to a client: welcome · sheets (all started puzzles) · sheet (one of them changed) · state (who is here, which
puzzle you have open) · board (your open sheet) · ack {id} (an edit arrived) · hint · check.
"""

from __future__ import annotations

import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from boardgames.table import MAX_NAME, Listener, Member, Plan, RoomError, Table, clean_text
from nonograms.game.board import Board, IllegalMove
from nonograms.game.puzzles import puzzles
from nonograms.web.store import Player, Sheet, Store

SAVE_EVERY = 5.0  # seconds after a change until it is written to disk (closing, leaving and solving write at once)


def catalogue() -> dict[str, Any]:
    return {"puzzles": [p.public() for p in puzzles().values()]}


@dataclass
class Desk:
    player: Player
    open: str | None = None  # puzzle id
    since: float | None = None  # when the clock of the open puzzle last started
    paused: bool = False  # the player's tab is hidden
    dirty: bool = False  # changes not on disk yet

    @property
    def sheet(self) -> Sheet:
        assert self.open is not None
        return self.player.sheets[self.open]


class Room(Table):
    def __init__(
        self,
        room_id: str,
        delay_scale: float = 1.0,
        store: Store | None = None,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        super().__init__(room_id, delay_scale=delay_scale)
        self.store = store or Store()
        self.clock = clock
        self.desks: dict[str, Desk] = {}

    # ------------------------------------------------------------------ members
    def join(self, token: str, name: object, origin: str = "") -> Member:
        member = super().join(token, name, origin)
        if member.id not in self.desks:
            self.desks[member.id] = Desk(self.store.player(token))
        return member

    def connect(self, listener: Listener) -> None:
        super().connect(listener)
        desk = self.desks[listener.member_id]
        desk.paused = False
        self._run_clock(listener.member_id)
        listener.send({"type": "sheets", "sheets": {pid: s.public() for pid, s in desk.player.sheets.items()}})
        if desk.open is not None:
            listener.send(self._board(desk))

    def disconnect(self, listener: Listener) -> None:
        super().disconnect(listener)
        desk = self.desks.get(listener.member_id)
        if desk is not None and desk.open is not None:
            self._run_clock(listener.member_id)
            desk.dirty = True
            self._save(desk)

    def set_host(self, member_id: str) -> None:
        super().set_host(member_id)
        self._set_status()

    def _set_status(self) -> None:
        desk = self.desks.get(self.host_id or "")
        self.status = "playing" if desk is not None and desk.open is not None else "lobby"

    def describe(self) -> str:
        busy = sum(1 for m in self.members.values() if m.connections and self.desks[m.id].open)
        return f"{busy} solving, {sum(1 for m in self.members.values() if m.connections) - busy} choosing"

    # ------------------------------------------------------------------ the clock of an open puzzle
    def _run_clock(self, member_id: str) -> None:
        """Book the time since the clock last started, and keep it running only while the player can see the puzzle."""
        desk = self.desks[member_id]
        now = self.clock()
        if desk.since is not None and desk.open is not None:
            desk.sheet.seconds += now - desk.since
        solving = desk.open is not None and not desk.sheet.done
        desk.since = now if solving and not desk.paused and self.members[member_id].connections else None

    # ------------------------------------------------------------------ requests
    def handle(self, member_id: str, msg: dict[str, Any]) -> dict[str, Any] | None:
        member = self.members[member_id]
        desk = self.desks[member_id]
        self.last_activity = time.monotonic()
        match msg.get("type"):
            case "open":
                self._open(member, desk, msg.get("puzzle"))
            case "close":
                self._close(member, desk)
            case "edit":
                return self._edit(member, desk, msg)
            case "hint":
                self._require_open(desk)
                return {"type": "hint", "hint": desk.sheet.board.hint()}
            case "check":
                self._require_open(desk)
                wrong = desk.sheet.board.mistakes()
                return {"type": "check", "wrong": len(wrong), "cells": wrong if msg.get("show") is True else None}
            case "pause":
                desk.paused = msg.get("on") is True
                self._run_clock(member_id)
            case "rename":
                name = clean_text(msg.get("name"), MAX_NAME)
                if name and name != member.name:
                    self._rename(member, name)
                    self._emit({"kind": "presence"})
            case kind:
                raise RoomError(f"unknown request {kind!r}")
        return None

    def _require_open(self, desk: Desk) -> None:
        if desk.open is None or desk.sheet.done:
            raise RoomError("Open a puzzle first")

    def _open(self, member: Member, desk: Desk, puzzle_id: object) -> None:
        puzzle = puzzles().get(puzzle_id) if isinstance(puzzle_id, str) else None
        if puzzle is None:
            raise RoomError("Unknown puzzle")
        if desk.open not in (None, puzzle.id):
            self._put_away(member, desk)
        if desk.open is None:
            desk.player.sheets.setdefault(puzzle.id, Sheet(Board(puzzle)))
            desk.open = puzzle.id
            self._run_clock(member.id)
        self._set_status()
        self._tell(member.id, self._board(desk))
        self._emit({"kind": "open", "member": member.id})

    def _close(self, member: Member, desk: Desk) -> None:
        if desk.open is not None:
            self._put_away(member, desk)
            self._set_status()
            self._emit({"kind": "close", "member": member.id})

    def _put_away(self, member: Member, desk: Desk) -> None:
        """Back on the pile: save the sheet, or forget it when nothing was written on it."""
        self._run_clock(member.id)
        puzzle_id, sheet = desk.open, desk.sheet
        assert puzzle_id is not None
        if sheet.board.blank and not sheet.done:
            del desk.player.sheets[puzzle_id]
        desk.dirty = True
        desk.open = desk.since = None
        kept = desk.player.sheets.get(puzzle_id)
        self._tell(member.id, {"type": "sheet", "puzzle": puzzle_id, "sheet": kept.public() if kept else None})
        self._save(desk)

    def _edit(self, member: Member, desk: Desk, msg: dict[str, Any]) -> dict[str, Any]:
        """Apply a player's change. The client already shows it; a refused one is answered with the real sheet."""
        ack: dict[str, Any] = {"type": "ack", "id": msg.get("id")}
        if desk.open is None or desk.open != msg.get("puzzle") or desk.sheet.done:
            return ack  # sent before the client knew the puzzle was closed or solved
        sheet = desk.sheet
        cells, marks = msg.get("cells"), msg.get("marks")
        try:
            sheet.board.edit([] if cells is None else cells, [] if marks is None else marks)
        except (IllegalMove, TypeError) as e:
            return {**ack, "error": str(e), "board": self._board(desk)}
        if not desk.dirty:
            desk.dirty = True
            self._wake.set()
        if sheet.board.solved:
            self._run_clock(member.id)
            sheet.done, desk.since = True, None
            sheet.board = Board(sheet.board.puzzle, sheet.board.puzzle.solution)  # the clean picture
            self._save(desk)
            self._log.info("table %s: %s solved %s", self.id, member.name, sheet.board.puzzle.title)
            self._tell(member.id, {"type": "sheet", "puzzle": desk.open, "sheet": sheet.public()})
            self._tell(member.id, self._board(desk))
            self._emit({"kind": "solved", "member": member.id})
        else:
            others = [c for c in self.listeners if c.member_id == member.id]
            if len(others) > 1:  # the same player on another screen
                self._tell(member.id, self._board(desk))
        return ack

    # ------------------------------------------------------------------ saving
    def _save(self, desk: Desk) -> None:
        if desk.dirty:
            desk.dirty = False
            self.store.save(desk.player)

    def plan(self) -> Plan | None:
        if not any(d.dirty for d in self.desks.values()):
            self._due = None
            return None
        return self._wait(("save",), SAVE_EVERY), self._save_all

    def _save_all(self) -> None:
        self._due = None
        for member_id, desk in self.desks.items():
            if desk.dirty:
                self._run_clock(member_id)
                self._save(desk)

    def close(self) -> None:
        for member_id, desk in self.desks.items():
            if desk.open is not None:
                self._put_away(self.members[member_id], desk)
        super().close()

    def _crashed(self) -> None:
        self._due = None

    # ------------------------------------------------------------------ output
    def _tell(self, member_id: str, message: dict[str, Any]) -> None:
        for listener in list(self.listeners):
            if listener.member_id == member_id:
                listener.send(message)

    def _board(self, desk: Desk) -> dict[str, Any]:
        sheet = desk.sheet
        running = self.clock() - desk.since if desk.since is not None else 0.0
        return {
            "type": "board",
            "puzzle": desk.open,
            **sheet.public(),
            "sec": int(sheet.seconds + running),
            "marks": sheet.board.marks,
        }

    def state_for(self, member_id: str, event: dict[str, Any] | None = None) -> dict[str, Any]:
        return {
            "type": "state",
            "seq": self.seq,
            "event": event,
            "room": self.id,
            "status": self.status,
            "you": member_id,
            "host": self.host_id,
            "open": self.desks[member_id].open,
            "members": [
                {
                    "id": m.id,
                    "name": m.name,
                    "online": m.connections > 0,
                    "puzzle": self.desks[m.id].open,
                    "done": self.desks[m.id].player.done,
                }
                for m in self.members.values()
                if m.id in self.desks
            ],
        }
