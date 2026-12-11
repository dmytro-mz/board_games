"""Build positions by hand: `Game` fields are plain data, so a test sets up exactly what it needs."""

from __future__ import annotations

from lotrduel.game.data import CARDS, FELLOWSHIP, SAURON
from lotrduel.game.engine import Game


def fresh(seed: int = 1, seat: int = SAURON) -> Game:
    g = Game(seed)
    g.current = seat
    return g


def give(g: Game, seat: int, *card_ids: str) -> None:
    for cid in card_ids:
        assert cid in CARDS
        g.area[seat].append(cid)


def serve(g: Game, card_id: str) -> None:
    """Put `card_id` into an available slot of the layout (swapping it with whatever was there)."""
    i = g.available()[0]
    j = next((k for k, s in enumerate(g.slots) if s["card"] == card_id), None)
    if j is None:  # the card is in the discard / elsewhere: just replace the slot's card
        g.slots[i]["card"] = card_id
    else:
        g.slots[i]["card"], g.slots[j]["card"] = card_id, g.slots[i]["card"]


def play(g: Game, card_id: str, chain: bool = False) -> list:
    serve(g, card_id)
    return g.step(g.current, {"type": "play", "card": card_id, "chain": chain})


def answer(g: Game, value: str) -> list:
    return g.step(g.current, {"type": "choose", "value": value})


def clear_units(g: Game) -> None:
    for r in g.units:
        g.units[r] = [0, 0]


__all__ = ["FELLOWSHIP", "SAURON", "answer", "clear_units", "fresh", "give", "play", "serve"]
