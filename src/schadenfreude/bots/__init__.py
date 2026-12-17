"""Schadenfreude bots. Every entry of `REGISTRY` shows up in the web lobby and in `bg schadenfreude eval`."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from schadenfreude.bots.base import Bot
from schadenfreude.bots.baseline import RandomBot, ThumbBot
from schadenfreude.bots.schemer import Schemer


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
            "schemer",
            "Schemer",
            5,
            "Deals the cards it cannot see again and again and plays every round out for each card it may play, "
            "counting how often it would end closest to 40. It knows who has no room left and feeds them points.",
            lambda seed: Schemer(seed),
        ),
    )
}
# Yardsticks for `bg schadenfreude eval` only.
YARDSTICKS: dict[str, Callable[[int | None], Bot]] = {
    "random": lambda seed: RandomBot(seed),
    "thumb": lambda seed: ThumbBot(seed),
}


def make_bot(key: str, seed: int | None = None) -> Bot:
    if key in REGISTRY:
        return REGISTRY[key].make(seed)
    return YARDSTICKS[key](seed)


def bots_public() -> list[dict[str, Any]]:
    return [{"key": b.key, "label": b.label, "stars": b.stars, "description": b.description} for b in REGISTRY.values()]


__all__ = ["REGISTRY", "Bot", "BotType", "RandomBot", "Schemer", "ThumbBot", "bots_public", "make_bot"]
