"""Bot registry: `REGISTRY` is what the lobby offers; `ALL` adds the random baseline for `bg catan eval` and tests."""

from __future__ import annotations

import random
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from catan.bots.heuristic import HeuristicBot, Style
from catan.game.board import RESOURCES
from catan.game.engine import COSTS, Phase, View, cards_json


class RandomBot:
    """Any legal step, chosen at random (a baseline for tests): never trades with the table."""

    def __init__(self, seed: int | None = None) -> None:
        self.rng = random.Random(seed)
        self.helper = HeuristicBot(seed, Style(noise=1.0, trades=False))

    def act(self, view: View) -> dict[str, Any]:
        me = view.seat
        assert me is not None
        helped = (Phase.DISCARD, Phase.ROBBER, Phase.SETUP_ROAD, Phase.GOLD, Phase.HARBOR)
        if view.phase in helped or view.current != me:
            return self.helper.act(view)
        if view.phase == Phase.SETUP_SETTLEMENT:
            return {"type": "settlement", "vertex": self.rng.choice(view.settlement_spots(me, setup=True))}
        if view.phase == Phase.ROLL:
            return {"type": "roll"}
        if view.phase == Phase.ROAD_BUILDING:
            routes = [("road", e) for e in view.road_spots(me)] if view.pieces[me]["road"] else []
            routes += [("ship", e) for e in view.ship_spots(me)] if view.pieces[me].get("ship") else []
            piece, edge = self.rng.choice(routes)
            return {"type": piece, "edge": edge}
        options: list[dict[str, Any]] = [{"type": "end"}]
        can = lambda what: all(h >= c for h, c in zip(view.hand, COSTS[what], strict=True))  # noqa: E731
        if can("road") and view.pieces[me]["road"]:
            options += [{"type": "road", "edge": e} for e in view.road_spots(me)]
        if view.sea and can("ship") and view.pieces[me]["ship"]:
            options += [{"type": "ship", "edge": e} for e in view.ship_spots(me)]
        if can("settlement") and view.pieces[me]["settlement"]:
            options += [{"type": "settlement", "vertex": v} for v in view.settlement_spots(me)] * 5
        if can("city") and view.pieces[me]["city"]:
            options += [{"type": "city", "vertex": v} for v in view.city_spots(me)] * 5
        if can("dev") and view.deck_left:
            options.append({"type": "buy"})
        rates = view.rates(me)
        for r in range(len(RESOURCES)):
            if view.hand[r] >= rates[r]:
                get = self.rng.choice([x for x in range(len(RESOURCES)) if x != r])
                if view.bank[get]:
                    options.append({"type": "bank", "give": RESOURCES[r], "get": RESOURCES[get]})
        if view.playable("knight"):
            options.append({"type": "knight"})
        if view.playable("monopoly"):
            options.append({"type": "monopoly", "resource": self.rng.choice(RESOURCES)})
        if view.playable("road_building"):
            options.append({"type": "road_building"})
        if view.playable("plenty"):
            picks = [r for r in range(len(RESOURCES)) if view.bank[r] >= 2]
            if picks:
                r = self.rng.choice(picks)
                options.append({"type": "plenty", "resources": [RESOURCES[r], RESOURCES[r]]})
        if sum(view.hand) > 9 and len(options) > 1:
            options.remove({"type": "end"})
        return self.rng.choice(options)


Bot = HeuristicBot | RandomBot


@dataclass(frozen=True)
class BotType:
    key: str
    label: str
    stars: int
    description: str
    make: Callable[[int | None], Any]


REGISTRY: dict[str, BotType] = {
    b.key: b
    for b in (
        BotType(
            "homesteader",
            "Homesteader",
            1,
            "Settles where it looks nice, keeps to itself and never haggles. A gentle first opponent.",
            lambda seed: HeuristicBot(
                seed, Style(noise=0.6, trades=False, knights=False, harbors=False, bank=False, cities_first=False)
            ),
        ),
        BotType(
            "trader",
            "Trader",
            3,
            "Picks good corners, saves up for cities and offers fair one-for-one swaps.",
            lambda seed: HeuristicBot(seed, Style(noise=0.12, max_offers=1)),
        ),
        BotType(
            "governor",
            "Governor",
            5,
            "Counts every pip, uses its harbours, raises an army and robs whoever leads.",
            lambda seed: HeuristicBot(seed, Style(noise=0.0, max_offers=2)),
        ),
    )
}

ALL: dict[str, BotType] = {
    **REGISTRY,
    "random": BotType("random", "Random", 0, "", lambda seed: RandomBot(seed)),
}


def make_bot(key: str, seed: int | None = None) -> Any:
    return ALL[key].make(seed)


__all__ = ["ALL", "REGISTRY", "Bot", "BotType", "HeuristicBot", "RandomBot", "Style", "cards_json", "make_bot"]
