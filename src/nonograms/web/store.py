"""What each player has done so far, kept across rooms and server restarts: one small JSON file per player.

A file is named after a hash of the player's token, so the folder never holds anything that lets someone in.
Without a folder (tests, scripts) everything stays in memory.
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from nonograms.game.board import Board, IllegalMove
from nonograms.game.puzzles import puzzles

log = logging.getLogger(__name__)


@dataclass
class Sheet:
    """A started or finished puzzle."""

    board: Board
    seconds: float = 0.0
    done: bool = False

    def public(self) -> dict[str, Any]:
        return {"cells": "".join(map(str, self.board.cells)), "sec": int(self.seconds), "done": self.done}


@dataclass
class Player:
    key: str
    sheets: dict[str, Sheet] = field(default_factory=dict)

    @property
    def done(self) -> int:
        return sum(1 for s in self.sheets.values() if s.done)


class Store:
    def __init__(self, folder: Path | None = None) -> None:
        self.folder = folder
        self.players: dict[str, Player] = {}

    def player(self, token: str) -> Player:
        """The one `Player` object for this token (the same in every room)."""
        key = hashlib.sha256(token.encode()).hexdigest()[:32]
        if key not in self.players:
            self.players[key] = self._load(key)
        return self.players[key]

    def _load(self, key: str) -> Player:
        player = Player(key)
        if self.folder is None:
            return player
        try:
            saved = json.loads((self.folder / f"{key}.json").read_text())
            entries = dict(saved["puzzles"])
        except FileNotFoundError:
            return player
        except (OSError, ValueError, KeyError, TypeError) as e:
            log.warning("progress file %s.json is unreadable (%s); starting afresh", key, e)
            return player
        for puzzle_id, s in entries.items():
            puzzle = puzzles().get(puzzle_id)
            if puzzle is None:  # a puzzle we no longer ship
                continue
            try:
                board = Board(puzzle, bytes(int(c) for c in s["cells"]), s.get("marks"))
                player.sheets[puzzle_id] = Sheet(board, float(s["sec"]), bool(s["done"]) and board.solved)
            except (IllegalMove, ValueError, KeyError, TypeError):
                log.warning("progress file %s.json: dropped a broken sheet of %s", key, puzzle_id)
        return player

    def save(self, player: Player) -> None:
        if self.folder is None:
            return
        entries = {pid: {**s.public(), "marks": s.board.marks} for pid, s in player.sheets.items()}
        path = self.folder / f"{player.key}.json"
        try:
            self.folder.mkdir(parents=True, exist_ok=True)
            draft = path.with_suffix(".tmp")
            draft.write_text(json.dumps({"puzzles": entries}, separators=(",", ":")))
            os.replace(draft, path)
        except OSError as e:
            log.warning("could not save %s: %s", path, e)
