"""Harmonies bots. A bot sees the table as a `Game.view(seat)` (a copy) and plans its whole turn at once.

Every bot is a `RangerBot` with a different `Style`; the registry is what the lobby offers.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from harmonies.bots.ranger import RangerBot, Style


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
            "sprout",
            "Sprout",
            1,
            "Builds a pleasant landscape one token at a time and takes an animal when one happens to fit.",
            Style(beam=1, cards=1, noise=7.0, foresight=0.4, room=0.3, power=2.0, pull=0.55),
        ),
        BotInfo(
            "gardener",
            "Gardener",
            2,
            "Plans each turn: where all three tokens go, which animal to settle and when to keep space free.",
            Style(beam=3, cards=2, noise=2.0, foresight=1.0, room=1.5, power=3.0, pull=0.5),
        ),
        BotInfo(
            "naturalist",
            "Naturalist",
            3,
            "Looks at every pile and every animal on offer, keeps its habitats compatible and stacks for height.",
            Style(beam=6, cards=3, noise=0.0, foresight=1.0, room=2.0, power=3.0, pull=0.5),
        ),
    )
}
ALL = tuple(REGISTRY)


def make_bot(key: str, seed: int) -> RangerBot:
    return REGISTRY[key].make(seed)


def bots_public() -> list[dict[str, Any]]:
    return [{"key": b.key, "label": b.label, "stars": b.stars, "description": b.description} for b in REGISTRY.values()]


__all__ = ["ALL", "REGISTRY", "BotInfo", "RangerBot", "Style", "bots_public", "make_bot"]
