"""Carcassonne bots. A bot sees the table (`engine.Game.view`, a copy without the order of the stack) and answers with
one action. The lobby offers the Seneschal; the weaker baselines exist for tests and `bg carcassonne eval`."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from carcassonne.bots.seneschal import GreedyBot, RandomBot, SeneschalBot, Style


@dataclass(frozen=True)
class BotInfo:
    key: str
    label: str
    stars: int
    description: str
    style: Style

    def make(self, seed: int) -> SeneschalBot:
        return SeneschalBot(seed, self.style)


REGISTRY: dict[str, BotInfo] = {
    b.key: b
    for b in (
        BotInfo(
            "seneschal",
            "Seneschal",
            3,
            "Weighs every tile spot, turn and follower: counts what it scores now, how likely each road, city and "
            "monastery is to be finished with the tiles left, what its farmers will supply, and what it leaves the "
            "others. Keeps a follower back when none is worth sending.",
            Style(),
        ),
    )
}
BASELINES: dict[str, Any] = {"random": RandomBot, "greedy": GreedyBot}
ALL = tuple(REGISTRY)


def make_bot(key: str, seed: int) -> Any:
    if key in BASELINES:
        return BASELINES[key](seed)
    return REGISTRY[key].make(seed)


def bots_public() -> list[dict[str, Any]]:
    return [{"key": b.key, "label": b.label, "stars": b.stars, "description": b.description} for b in REGISTRY.values()]


__all__ = ["ALL", "BASELINES", "REGISTRY", "BotInfo", "SeneschalBot", "Style", "bots_public", "make_bot"]
