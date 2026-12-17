"""The Crew: Mission Deep Sea on the platform: its tile, its table and the crew's logbook."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from boardgames.games import GameSpec
from crew.progress import Logbook
from crew.web.room import MAX_SEATS, MIN_SEATS, Room, RoomError, catalogue


class Backend:
    def __init__(self, delay_scale: float = 1.0, logbook: Path | None = None) -> None:
        """`logbook`: the file that remembers the crew's finished missions (None: kept in memory only)."""
        self.delay_scale = delay_scale
        self.logbook = Logbook(logbook)

    def new_room(self, code: str) -> Room:
        return Room(code, delay_scale=self.delay_scale, logbook=self.logbook)

    def config(self) -> dict[str, Any]:
        return catalogue()


GAME = GameSpec(
    key="crew",
    title="The Crew: Mission Deep Sea",
    tagline="Win the right tricks together on an undersea expedition: 32 missions, almost no talking, sonar only.",
    min_players=MIN_SEATS,
    max_players=MAX_SEATS,
    bots=True,
    kind="coop",
    minutes="10–20",
    weight=2.06,
    rating=8.03,
    static=Path(__file__).parent / "static",
    backend=Backend,
    error=RoomError,
    accent="#1d8fb0",
)
