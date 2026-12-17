"""Azul bots. Every entry of `REGISTRY` shows up in the web lobby and in `bg azul eval`."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from azul.bots.base import Bot
from azul.bots.baseline import GreedyBot, RandomBot
from azul.bots.mosaicist import Mosaicist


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
            "mosaicist",
            "Mosaicist",
            5,
            "Plays the rest of the round in its head: what it takes, what you would take next, and how every wall "
            "and pattern line looks when the round is tiled. In the last rounds it counts every point.",
            lambda seed: Mosaicist(seed),
        ),
    )
}
# Yardsticks for `bg azul eval` only.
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


__all__ = ["REGISTRY", "Bot", "BotType", "GreedyBot", "Mosaicist", "RandomBot", "bots_public", "make_bot"]
