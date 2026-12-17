"""Splendor bots. Every entry of `REGISTRY` shows up in the web lobby and in `bg splendor eval`."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from splendor.bots.base import Bot
from splendor.bots.baseline import GreedyBot, RandomBot
from splendor.bots.merchant import Merchant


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
            "merchant",
            "Merchant",
            5,
            "Races every seat to 15 points in its head: what it does now, how fast each of you would then get "
            "there, and which cards would be gone by then. It buys when that wins a round, gathers gems for "
            "the card it is racing for, and reserves what you are after.",
            lambda seed: Merchant(seed),
        ),
    )
}
# Yardsticks for `bg splendor eval` only.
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


__all__ = ["REGISTRY", "Bot", "BotType", "GreedyBot", "Merchant", "RandomBot", "bots_public", "make_bot"]
