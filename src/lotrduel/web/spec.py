"""Duel for Middle-earth on the platform: its tile, its table and the static data its client needs."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from boardgames.games import GameSpec
from lotrduel.game.data import catalogue as game_catalogue
from lotrduel.web.room import MAX_SEATS, Room, RoomError, bots_public


def catalogue() -> dict[str, Any]:
    """Static game data the client needs to draw and explain things."""
    return {**game_catalogue(), "bots": bots_public(), "max_seats": MAX_SEATS, "reactions": list(Room.REACTIONS)}


class Backend:
    def __init__(self, delay_scale: float = 1.0) -> None:
        self.delay_scale = delay_scale

    def new_room(self, code: str) -> Room:
        return Room(code, delay_scale=self.delay_scale)

    def config(self) -> dict[str, Any]:
        return catalogue()


GAME = GameSpec(
    key="lotrduel",
    title="The Lord of the Rings: Duel for Middle-earth",
    tagline="Fellowship against Sauron: race to Mount Doom, rally the free peoples or conquer the map.",
    min_players=2,
    max_players=2,
    bots=True,
    kind="versus",
    minutes="30",
    weight=2.07,
    rating=8.35,
    static=Path(__file__).parent / "static",
    backend=Backend,
    error=RoomError,
    accent="#b5482a",
)
