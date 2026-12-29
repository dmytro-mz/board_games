"""Nonograms on the platform: its tile, its table and the static data its client needs."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from boardgames.games import GameSpec
from boardgames.table import RoomError
from nonograms.web.room import Room, catalogue
from nonograms.web.store import Store


class Backend:
    def __init__(self, delay_scale: float = 1.0, progress: Path | None = None) -> None:
        """`progress`: the folder that remembers every player's puzzles (None: only while the server runs)."""
        self.delay_scale = delay_scale
        self.store = Store(progress)

    def new_room(self, code: str) -> Room:
        return Room(code, delay_scale=self.delay_scale, store=self.store)

    def config(self) -> dict[str, Any]:
        return catalogue()


GAME = GameSpec(
    key="nonograms",
    title="Nonograms",
    tagline="Fill the grid by its numbers and a picture appears. Pure logic, and everyone has their own puzzle.",
    min_players=1,
    max_players=20,  # any number, really: people solve side by side
    bots=False,
    kind="solo",
    minutes="10–60",
    static=Path(__file__).parent / "static",
    backend=Backend,
    error=RoomError,
    accent="#cbbd99",
)
