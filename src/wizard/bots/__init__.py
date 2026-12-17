"""Wizard bots. Every entry of `REGISTRY` shows up in the web lobby and in `bg wizard eval`."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from wizard.bots.archmage import Archmage
from wizard.bots.base import Bot
from wizard.bots.baseline import RandomBot, RuleOfThumbBot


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
            "archmage",
            "Archmage",
            5,
            "Deals the cards it cannot see again and again, reads your bids and the colours you could not follow, "
            "and plays every round out to choose its bid and each card.",
            lambda seed: Archmage(seed),
        ),
    )
}
# Yardsticks for `bg wizard eval` only.
YARDSTICKS: dict[str, Callable[[int | None], Bot]] = {
    "random": lambda seed: RandomBot(seed),
    "thumb": lambda seed: RuleOfThumbBot(seed),
}


def make_bot(key: str, seed: int | None = None) -> Bot:
    if key in REGISTRY:
        return REGISTRY[key].make(seed)
    return YARDSTICKS[key](seed)


def bots_public() -> list[dict[str, Any]]:
    return [{"key": b.key, "label": b.label, "stars": b.stars, "description": b.description} for b in REGISTRY.values()]


__all__ = ["REGISTRY", "Archmage", "Bot", "BotType", "RandomBot", "RuleOfThumbBot", "bots_public", "make_bot"]
