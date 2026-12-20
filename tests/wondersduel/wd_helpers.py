"""Build positions by hand: `Game` fields are plain data, so a test sets up exactly what it needs."""

from __future__ import annotations

from wondersduel.game.data import CARDS, TOKENS, WONDERS
from wondersduel.game.engine import Game


def started(seed: int = 1, wonders: tuple[list[str], list[str]] | None = None, age: int = 1) -> Game:
    """A game past the Wonder draft (everyone takes the first Wonder offered, or the given ones), seat 0 to play."""
    g = Game(seed)
    for _ in range(20):
        if g.phase != "draft":
            break
        seat = g.pending["seat"]
        pick = g.pending["options"][0]
        if wonders:
            want = [w for w in wonders[seat] if w in g.pending["options"] and w not in g.wonders[seat]]
            pick = want[0] if want else pick
        g.step(seat, {"type": "pick_wonder", "wonder": pick})
    assert g.phase == "play"
    for a in range(2, age + 1):
        g._lay_out(a)
    g.current = 0
    return g


def serve(g: Game, *card_ids: str) -> None:
    """Put cards into the accessible slots of the layout (replacing whatever is there; conservation is not kept)."""
    free = g.accessible()
    for i, cid in zip(free, card_ids, strict=False):
        assert cid in CARDS
        for j, c in enumerate(g.slot_card):
            if c == cid and j != i:
                g.slot_card[j] = None
        g.slot_card[i] = cid
        g.slot_up[i] = True


def give(g: Game, seat: int, *card_ids: str) -> None:
    for cid in card_ids:
        assert cid in CARDS
        g.cards[seat].append(cid)
    g._touch()


def own_wonders(g: Game, seat: int, *ids: str, built: tuple[str, ...] = ()) -> None:
    g.wonders[seat] = [w for w in ids]
    for w in built:
        g.built[w] = "lumber_yard"
    g._touch()


def tokens(g: Game, seat: int, *ids: str) -> None:
    for t in ids:
        assert t in TOKENS
        if t in g.board_tokens:
            g.board_tokens.remove(t)
        g.tokens[seat].append(t)
    g._touch()


def build(g: Game, card: str, seat: int | None = None) -> list:
    serve(g, card)
    seat = g.current if seat is None else seat
    return g.step(seat, {"type": "build", "card": card})


def discard(g: Game, card: str) -> list:
    serve(g, card)
    return g.step(g.current, {"type": "discard", "card": card})


def wonder(g: Game, card: str, wid: str) -> list:
    serve(g, card)
    assert wid in WONDERS
    return g.step(g.current, {"type": "wonder", "card": card, "wonder": wid})


def answer(g: Game, typ: str, **kw: str) -> list:
    assert g.pending is not None
    return g.step(g.pending["seat"], {"type": typ, **kw})
