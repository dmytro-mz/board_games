"""Catan on the platform: its tile, its table and the static data its client needs."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from boardgames.games import GameSpec
from catan.web.room import Room, RoomError, catalogue


class Backend:
    def __init__(self, delay_scale: float = 1.0) -> None:
        self.delay_scale = delay_scale

    def new_room(self, code: str) -> Room:
        return Room(code, delay_scale=self.delay_scale)

    def config(self) -> dict[str, Any]:
        return catalogue()


GAME = GameSpec(
    key="catan",
    title="Catan",
    tagline="Settle an island: roll for resources, trade, build roads, settlements and cities. First to 10 wins.",
    min_players=3,
    max_players=4,
    bots=True,
    kind="versus",
    minutes="60–90",
    weight=2.28,
    rating=7.09,
    static=Path(__file__).parent / "static",
    backend=Backend,
    error=RoomError,
    accent="#c8742c",
)
