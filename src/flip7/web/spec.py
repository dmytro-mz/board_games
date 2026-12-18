"""Flip 7 on the platform: its tile, its table and the static data its client needs."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from boardgames.games import GameSpec
from flip7.web.room import MAX_SEATS, MIN_SEATS, Room, RoomError, catalogue


class Backend:
    def __init__(self, delay_scale: float = 1.0) -> None:
        self.delay_scale = delay_scale

    def new_room(self, code: str) -> Room:
        return Room(code, delay_scale=self.delay_scale)

    def config(self) -> dict[str, Any]:
        return catalogue()


GAME = GameSpec(
    key="flip7",
    title="Flip 7",
    tagline="Press your luck: flip number cards, stay before you draw a duplicate, and race to 200.",
    min_players=MIN_SEATS,
    max_players=MAX_SEATS,
    bots=True,
    kind="versus",
    minutes="20",
    weight=1.04,
    rating=7.19,
    static=Path(__file__).parent / "static",
    backend=Backend,
    error=RoomError,
    accent="#27b3c4",
)
