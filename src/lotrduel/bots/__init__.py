"""Bot registry. Every entry shows up in the web lobby and in `bg lotrduel eval`."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

from lotrduel.bots.base import Bot
from lotrduel.bots.heuristic import Searcher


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
            "orc",
            "Orc Scout",
            1,
            "Plays on instinct: grabs what looks good, often the wrong card, and never sees a threat coming.",
            lambda seed: Searcher(seed, depth=1, noise=7.0, blunder=0.25),
        ),
        BotType(
            "ranger",
            "Ranger",
            3,
            "Weighs every card for its coins, regions, quest steps and allies, but only plans its own turn.",
            lambda seed: Searcher(seed, depth=1, noise=1.0),
        ),
        BotType(
            "strider",
            "Strider",
            4,
            "Also expects your best reply: guards against sudden wins and plays to take them first.",
            lambda seed: Searcher(seed, depth=2),
        ),
    )
}


def make_bot(key: str, seed: int | None = None) -> Bot:
    return REGISTRY[key].make(seed)
