"""Harmonies on the platform: its tile, its table and the static data its client needs."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from boardgames.games import GameSpec
from harmonies.web.room import MAX_SEATS, MIN_SEATS, Room, RoomError, catalogue


class Backend:
    def __init__(self, delay_scale: float = 1.0) -> None:
        self.delay_scale = delay_scale

    def new_room(self, code: str) -> Room:
        return Room(code, delay_scale=self.delay_scale)

    def config(self) -> dict[str, Any]:
        return catalogue()


GAME = GameSpec(
    key="harmonies",
    title="Harmonies",
    tagline="Stack coloured tokens into trees, mountains, rivers and fields; settle animals in the habitats you grow.",
    min_players=MIN_SEATS,
    max_players=MAX_SEATS,
    bots=True,
    kind="versus",
    minutes="20–40",
    weight=2.01,
    rating=8.04,
    static=Path(__file__).parent / "static",
    backend=Backend,
    error=RoomError,
    accent="#e0a93a",
)
