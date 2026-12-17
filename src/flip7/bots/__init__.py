"""Flip 7 bots. Every entry of `REGISTRY` shows up in the web lobby and in `bg flip7 eval`."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from flip7.bots.base import Bot
from flip7.bots.baseline import CautiousBot, RandomBot, ThresholdBot
from flip7.bots.counter import Counter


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
            "counter",
            "Card Counter",
            5,
            "Knows exactly which cards are left in the pile, works out the odds of busting and what one more card is "
            "worth for every line on the table, and hands out Freeze and Flip Three where they hurt most.",
            lambda seed: Counter(seed),
        ),
    )
}
# Yardsticks for `bg flip7 eval` only.
YARDSTICKS: dict[str, Callable[[int | None], Bot]] = {
    "random": lambda seed: RandomBot(seed),
    "thumb": lambda seed: ThresholdBot(seed),
    "careful": lambda seed: CautiousBot(seed),
}


def make_bot(key: str, seed: int | None = None) -> Bot:
    if key in REGISTRY:
        return REGISTRY[key].make(seed)
    return YARDSTICKS[key](seed)


def bots_public() -> list[dict[str, Any]]:
    return [{"key": b.key, "label": b.label, "stars": b.stars, "description": b.description} for b in REGISTRY.values()]


__all__ = ["REGISTRY", "Bot", "BotType", "Counter", "bots_public", "make_bot"]
