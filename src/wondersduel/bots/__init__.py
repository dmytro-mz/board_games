"""Bot registry. Every entry shows up in the web lobby and in `bg wondersduel eval`."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

from wondersduel.bots.base import Bot, RandomBot
from wondersduel.bots.vizier import Searcher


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
            "vizier",
            "Vizier",
            4,
            "Weighs every card for its points, coins, production, science and soldiers, and expects your best reply.",
            lambda seed: Searcher(seed, worlds=3, top=6),
        ),
    )
}

# Not offered at the table: the baseline the Vizier is measured against, and the quick bot that finishes a turn when a
# player runs out of time.
EXTRA: dict[str, Callable[[int | None], Bot]] = {
    "random": RandomBot,
    "autopilot": lambda seed: Searcher(seed, worlds=1, top=3),
    "greedy": lambda seed: Searcher(seed, worlds=1, top=0),
}


def make_bot(key: str, seed: int | None = None) -> Bot:
    return REGISTRY[key].make(seed) if key in REGISTRY else EXTRA[key](seed)


__all__ = ["EXTRA", "REGISTRY", "Bot", "make_bot"]
