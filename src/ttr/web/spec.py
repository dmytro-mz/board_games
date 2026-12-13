"""Ticket to Ride (Europe and the United Kingdom) on the platform: its tile, its table, the map and the bot list."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from boardgames.games import GameSpec
from ttr.game.maps import DEFAULT_MAP, MAPS
from ttr.web.room import MAX_SEATS, MIN_SEATS, Room, RoomError, bots_public


class Backend:
    def __init__(self, delay_scale: float = 1.0) -> None:
        self.delay_scale = delay_scale
        self.boards = {key: info.board.to_json() for key, info in MAPS.items()}

    def new_room(self, code: str) -> Room:
        return Room(code, delay_scale=self.delay_scale)

    def config(self) -> dict[str, Any]:
        return {
            "bots": bots_public(),
            "maps": [info.public() for info in MAPS.values()],
            "default_map": DEFAULT_MAP,
        }

    def routes(self, router: Any) -> None:
        @router.get("/api/maps", constant=True)
        async def boards_json() -> dict[str, Any]:
            return self.boards  # every map in one answer: a warm reload stays within the platform's request budget


GAME = GameSpec(
    key="ttr",
    title="Ticket to Ride: Europe",
    tagline="Claim railway routes across Europe: tunnels, ferries, stations and secret tickets.",
    min_players=MIN_SEATS,
    max_players=MAX_SEATS,
    bots=True,
    kind="versus",
    minutes="45–90",
    weight=1.92,
    rating=7.52,
    static=Path(__file__).parent / "static",
    backend=Backend,
    error=RoomError,
    accent="#b8342f",
)
