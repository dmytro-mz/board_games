"""Crew bots. A bot sees one seat's view of the mission (`Attempt.view`) and answers with one action.

Every bot is a `Navigator` at a different depth; the registry is what the lobby offers.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from crew.bots.navigator import Navigator


@dataclass(frozen=True)
class BotInfo:
    key: str
    label: str
    stars: int
    description: str
    samples: int
    estimate: int
    slips: float

    def make(self, seed: int) -> Navigator:
        return Navigator(seed, samples=self.samples, slips=self.slips, estimate=self.estimate)


REGISTRY: dict[str, BotInfo] = {
    b.key: b
    for b in (
        BotInfo(
            "deckhand",
            "Deckhand",
            1,
            "Plays quickly on a rough guess of the hands and now and then slips. Good company for a first dive.",
            samples=6,
            estimate=4,
            slips=0.08,
        ),
        BotInfo(
            "navigator",
            "Navigator",
            3,
            "Imagines the hidden hands from everything the crew has shown, plays each card out to the end of the "
            "mission and takes the one that finishes best. Reads every sonar message.",
            samples=22,
            estimate=10,
            slips=0.0,
        ),
    )
}
ALL = tuple(REGISTRY)


def make_bot(key: str, seed: int) -> Navigator:
    return REGISTRY[key].make(seed)


def bots_public() -> list[dict[str, Any]]:
    return [{"key": b.key, "label": b.label, "stars": b.stars, "description": b.description} for b in REGISTRY.values()]


__all__ = ["ALL", "REGISTRY", "BotInfo", "Navigator", "bots_public", "make_bot"]
