"""Bot registry. Every entry shows up in the web lobby and in `bg witcher eval`."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

from witcher.bots.base import Bot, RandomBot
from witcher.bots.wolf import Wolf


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
            "wolf",
            "Wolf",
            4,
            "Counts what its quest still needs, plans its road, takes the quests worth their price "
            "and fights with the dice odds in mind.",
            lambda seed: Wolf(seed),
        ),
    )
}

# Not offered at the table: the baseline the Wolf is measured against.
EXTRA: dict[str, Callable[[int | None], Bot]] = {"random": RandomBot}


def make_bot(key: str, seed: int | None = None) -> Bot:
    return REGISTRY[key].make(seed) if key in REGISTRY else EXTRA[key](seed)


__all__ = ["EXTRA", "REGISTRY", "Bot", "make_bot"]
