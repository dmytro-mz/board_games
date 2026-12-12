"""Play bot-only games (tournaments, tests)."""

from __future__ import annotations

from blokus.bots import Bot
from blokus.game.engine import Game, Variant


def play_game(bots: list[Bot], variant: Variant | str | None = None, check: bool = False) -> Game:
    """A bot-only game. `bots[i]` plays seat i; the variant defaults to the one for that many seats."""
    if variant is None:
        from blokus.game.engine import variant_for

        variant = variant_for(len(bots))
    game = Game(variant)
    assert len(bots) == game.n_seats
    while game.phase == "playing":
        color = game.current
        seat = game.controller()
        action = bots[seat].choose(game.view(seat), color, seat)
        game.step(seat, action)
        if check:
            game.check()
    return game
