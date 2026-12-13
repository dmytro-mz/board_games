"""Blokus on the platform: its tile, its table and the static data its client needs."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from blokus.web.room import MAX_SEATS, MIN_SEATS, Room, RoomError, catalogue
from boardgames.games import GameSpec


class Backend:
    def __init__(self, delay_scale: float = 1.0) -> None:
        self.delay_scale = delay_scale

    def new_room(self, code: str) -> Room:
        return Room(code, delay_scale=self.delay_scale)

    def config(self) -> dict[str, Any]:
        return catalogue()


GAME = GameSpec(
    key="blokus",
    title="Blokus",
    tagline="Fit as many of your 21 pieces on the board as you can; they may only touch your own at the corners.",
    min_players=MIN_SEATS,
    max_players=MAX_SEATS,
    bots=True,
    kind="versus",
    minutes="20–30",
    weight=1.73,
    rating=6.86,
    static=Path(__file__).parent / "static",
    backend=Backend,
    error=RoomError,
    accent="#2f6fd8",
)
