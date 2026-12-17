"""Yardsticks for `bg schadenfreude eval`: not in the lobby."""

from __future__ import annotations

from schadenfreude.bots.base import Bot
from schadenfreude.bots.sim import HUNGRY_ROOM, pick
from schadenfreude.game import cards as cd
from schadenfreude.game.engine import Action, View


class RandomBot(Bot):
    """Plays a random legal card."""

    def choose(self, view: View) -> Action:
        return {"type": "play", "card": self.rng.choice(view.legal)}


class ThumbBot(Bot):
    """The quick policy of the Schemer's playouts on its own: wants points while it has room below 40, avoids them
    when it has not."""

    def choose(self, view: View) -> Action:
        mine = sum(cd.RANK_OF[c] for c in view.piles[view.seat])
        hungry = cd.TARGET - view.scores[view.seat] - mine > HUNGRY_ROOM
        led = cd.led_suit(view.trick)
        c = pick(view.legal, view.trick, led, hungry, len(view.trick) == view.n - 1)
        return {"type": "play", "card": c}
