from __future__ import annotations

from typing import Any

from shores.game.engine import Game, Phase


def play_game(bots: list[Any], layout: str = "beginner", seed: int | None = None, max_moves: int = 20_000) -> Game:
    """A bot-only game, start to finish. Offers between bots are answered by every other bot before the proposer
    decides (as the room does)."""
    game = Game(len(bots), layout, seed)
    for _ in range(max_moves):
        if game.over:
            return game
        if game.phase == Phase.DISCARD:
            seat = min(game.discards)
        elif game.offer is not None and (
            pending := [s for s in range(game.n) if s != game.offer.seat and s not in game.offer.answers]
        ):
            seat = pending[0]
        else:
            seat = game.current
        game.step(seat, bots[seat].act(game.view(seat)))
    raise RuntimeError("the game did not finish")
