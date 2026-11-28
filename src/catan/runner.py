from __future__ import annotations

from typing import Any

from catan.game.engine import Game, Phase
from catan.game.scenarios import SCENARIOS


def new_game(n: int, layout: str = "beginner", seed: int | None = None) -> Game:
    """`layout` is a base island ("beginner", "variable") or a Seafarers scenario key, with ":variable" for its
    variable set-up (e.g. "new_shores:variable")."""
    key, _, mode = layout.partition(":")
    if key in SCENARIOS:
        return Game(n, seed=seed, scenario=key, variable=mode == "variable")
    return Game(n, layout, seed)


def play_game(bots: list[Any], layout: str = "beginner", seed: int | None = None, max_moves: int = 20_000) -> Game:
    """A bot-only game, start to finish. Offers between bots are answered by every other bot before the proposer
    decides (as the room does)."""
    game = new_game(len(bots), layout, seed)
    for _ in range(max_moves):
        if game.over:
            return game
        if game.phase in (Phase.DISCARD, Phase.GOLD):
            seat = game.waiting_on()[0]
        elif game.offer is not None and (
            pending := [s for s in range(game.n) if s != game.offer.seat and s not in game.offer.answers]
        ):
            seat = pending[0]
        else:
            seat = game.current
        game.step(seat, bots[seat].act(game.view(seat)))
    raise RuntimeError("the game did not finish")
