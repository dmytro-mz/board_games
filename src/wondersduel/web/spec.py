"""7 Wonders Duel on the platform: its tile, its table and the static data its client needs."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from boardgames.games import GameSpec
from wondersduel.game.data import catalogue as game_catalogue
from wondersduel.web.room import MAX_SEATS, Room, RoomError, bots_public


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
    key="wondersduel",
    title="7 Wonders Duel",
    tagline="Draft cards, raise Wonders and out-build one rival: conquer, out-think or out-score them.",
    min_players=2,
    max_players=2,
    bots=True,
    kind="versus",
    minutes="30",
    weight=2.23,
    rating=8.07,
    static=Path(__file__).parent / "static",
    backend=Backend,
    error=RoomError,
    accent="#c2893a",
)
