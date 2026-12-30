"""The Witcher Adventure Game on the platform: its tile, its table and the static data its client needs."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from boardgames.games import GameSpec
from witcher.game.public import catalogue as game_catalogue
from witcher.web.room import MAX_SEATS, Room, RoomError, bots_public

STATIC = Path(__file__).parent / "static"


def catalogue() -> dict[str, Any]:
    """Static game data the client needs to draw and explain things."""
    return {**game_catalogue(), "bots": bots_public(), "max_seats": MAX_SEATS, "reactions": list(Room.REACTIONS)}


class Backend:
    def __init__(self, delay_scale: float = 1.0) -> None:
        self.delay_scale = delay_scale
        self._config: dict[str, Any] | None = None

    def new_room(self, code: str) -> Room:
        return Room(code, delay_scale=self.delay_scale)

    def config(self) -> dict[str, Any]:
        if self._config is None:
            self._config = catalogue()
        # the painted pictures are not in the repository: the page asks for none where there are none
        return {**self._config, "pictures": (STATIC / "art").is_dir()}


GAME = GameSpec(
    key="witcher",
    title="The Witcher Adventure Game",
    tagline="Walk the North as Geralt, Triss, Dandelion or Yarpen: gather proof, finish quests, face the war.",
    min_players=2,
    max_players=4,
    bots=True,
    kind="versus",
    minutes="90–120",
    weight=2.44,
    rating=6.35,
    static=STATIC,
    backend=Backend,
    error=RoomError,
    accent="#b5532e",
)
