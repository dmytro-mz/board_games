"""Cascadia on the platform: its tile, its table and the static data its client needs."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from boardgames.games import GameSpec
from cascadia.web.room import MAX_SEATS, MIN_SEATS, Room, RoomError, catalogue


class Backend:
    def __init__(self, delay_scale: float = 1.0) -> None:
        self.delay_scale = delay_scale

    def new_room(self, code: str) -> Room:
        return Room(code, delay_scale=self.delay_scale)

    def config(self) -> dict[str, Any]:
        return catalogue()


GAME = GameSpec(
    key="cascadia",
    title="Cascadia",
    tagline="Draft habitat tiles and wildlife tokens, build the most harmonious corner of the Pacific Northwest.",
    min_players=MIN_SEATS,
    max_players=MAX_SEATS,
    bots=True,
    kind="versus",
    minutes="30–45",
    weight=1.84,
    rating=7.88,
    static=Path(__file__).parent / "static",
    backend=Backend,
    error=RoomError,
    accent="#3f9a6a",
)
