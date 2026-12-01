"""Cascadia bots. A bot sees the public table (`engine.View`, a copy) and answers with one action.

Every bot is a `RangerBot` with a different `Style`; the registry is what the lobby offers.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from cascadia.bots.ranger import RangerBot, Style


@dataclass(frozen=True)
class BotInfo:
    key: str
    label: str
    stars: int
    description: str
    style: Style

    def make(self, seed: int) -> RangerBot:
        return RangerBot(seed, self.style)


REGISTRY: dict[str, BotInfo] = {
    b.key: b
    for b in (
        BotInfo(
            "forager",
            "Forager",
            1,
            "Takes a pair that looks fine and places it without much of a plan. Never spends Nature Tokens.",
            Style(noise=6.0, nature=False, depth=0.0, corridor=0.4),
        ),
        BotInfo(
            "ranger",
            "Ranger",
            2,
            "Scores what it can now, keeps an eye on the next token and on habitat corridors, and spends Nature "
            "Tokens when a pair is worth it.",
            Style(noise=0.4, nature=True, depth=0.45, corridor=1.0),
        ),
        BotInfo(
            "biologist",
            "Biologist",
            3,
            "The same eye with no slips: looks at more places for every tile, thinks further ahead about its scoring "
            "cards and corridors, and takes pairs its rivals want.",
            Style(noise=0.0, nature=True, depth=0.5, corridor=1.1, deny=0.4, top=6, wipe_below=4.0),
        ),
    )
}
ALL = tuple(REGISTRY)


def make_bot(key: str, seed: int) -> RangerBot:
    return REGISTRY[key].make(seed)


def bots_public() -> list[dict[str, Any]]:
    return [{"key": b.key, "label": b.label, "stars": b.stars, "description": b.description} for b in REGISTRY.values()]


__all__ = ["ALL", "REGISTRY", "BotInfo", "RangerBot", "Style", "bots_public", "make_bot"]
