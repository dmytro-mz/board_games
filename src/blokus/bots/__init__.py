"""Blokus bots. Every entry of `REGISTRY` shows up in the web lobby and in `bg blokus eval`."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from blokus.bots.base import Bot
from blokus.bots.baseline import GreedyBot, RandomBot
from blokus.bots.tactician import DEFAULT, Style, Tactician


@dataclass(frozen=True)
class BotType:
    key: str
    label: str
    stars: int
    description: str
    make: Callable[[int | None], Bot]


REGISTRY: dict[str, BotType] = {
    b.key: b
    for b in (
        BotType(
            "tactician",
            "Tactician",
            5,
            "Weighs every placement by the room it keeps for its colour and takes from the others, "
            "and looks at how they will answer.",
            lambda seed: Tactician(seed),
        ),
    )
}
# Yardsticks for `bg blokus eval` only.
YARDSTICKS: dict[str, Callable[[int | None], Bot]] = {
    "random": lambda seed: RandomBot(seed),
    "greedy": lambda seed: GreedyBot(seed),
}


def make_bot(key: str, seed: int | None = None) -> Bot:
    if key in REGISTRY:
        return REGISTRY[key].make(seed)
    return YARDSTICKS[key](seed)


def bots_public() -> list[dict[str, Any]]:
    return [{"key": b.key, "label": b.label, "stars": b.stars, "description": b.description} for b in REGISTRY.values()]


__all__ = [
    "DEFAULT",
    "REGISTRY",
    "Bot",
    "BotType",
    "GreedyBot",
    "RandomBot",
    "Style",
    "Tactician",
    "bots_public",
    "make_bot",
]
