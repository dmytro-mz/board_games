"""Helpers for the Witcher tests: a game past its setup, forced dice, and small shortcuts."""

from __future__ import annotations

from witcher.game import cards as C
from witcher.game.engine import Game


def ready(heroes: list[str] | tuple[str, ...] = ("triss", "geralt"), seed: int = 1, epic: bool = False) -> Game:
    """A game at the first player's turn menu (every hero kept their first quest card)."""
    g = Game(list(heroes), seed=seed, epic=epic)
    g.start()
    while g.pending and g.pending["kind"] != "turn":
        seat = g.pending["who"]
        g.step(seat, g.legal_actions(seat)[0])
    assert g.pending and g.pending["kind"] == "turn"
    return g


def do(g: Game, **action: object) -> None:
    g.step(g.pending["who"], dict(action))  # type: ignore[index]


def answer(g: Game, kind: str, **action: object) -> None:
    assert g.pending and g.pending["kind"] == kind, g.pending
    g.step(g.pending["who"], dict(action))


def finish_prompts(g: Game) -> None:
    """Answer every open prompt with its first option until the turn menu is back."""
    guard = 0
    while g.pending and g.pending["kind"] != "turn" and guard < 200:
        guard += 1
        seat = g.pending["who"]
        acts = g.legal_actions(seat)
        pick = next((a for a in acts if a["t"] in ("bgo",)), acts[0])
        g.step(seat, pick)


def force_dice(g: Game, faces: list[str]) -> None:
    """The next dice rolls show these faces in order (battle dice first, then hero dice)."""
    it = iter(faces)
    orig = g.rng.choice

    def choice(seq):  # type: ignore[no-untyped-def]
        try:
            f = next(it)
        except StopIteration:
            return orig(seq)
        return f if f in seq else orig(seq)

    g.rng.choice = choice  # type: ignore[method-assign]


def quest(g: Game, seat: int, qid: str) -> None:
    """Give `seat` that quest card (swapping out the one it held)."""
    p = g.P[seat]
    old = p["quest"]["id"] if p["quest"] else None
    for deck in (*g.qdeck.values(), *g.qdisc.values()):
        if qid in deck:
            deck.remove(qid)
    if old:
        g.qdeck[C.QUEST[old]["deck"]].append(old)
    p["quest"] = {"id": qid, "sq": [0, 0], "sup": 0}


def put_card_on_top(deck: list[str], cid: str) -> None:
    if cid in deck:
        deck.remove(cid)
    deck.append(cid)


def exec_ops(g: Game, ops: list, seat: int = 0) -> None:
    """Resolve effect ops right now (as if a card did it), putting the turn menu aside."""
    g.pending = None
    g.cont = None
    g.push(ops, g.ctx(seat))
    g.run()


def start_fight(g: Game, enemy: dict, clauses: dict | None = None, seat: int = 0) -> None:
    g.pending = None
    g.cont = None
    g.start_battle(seat, enemy, clauses or {}, title="Test")
    g.run()


def inv(g, seat, cid, kind="trait"):
    for d in g.idecks.values():
        if cid in d:
            d.remove(cid)
    g.P[seat]["held"].append({"id": cid, "kind": kind, "hk": None, "ch": 0})


def resolve(g, cid, seat=0):
    """Resolve an investigation or foul fate card now."""
    ops = (C.INV.get(cid) or C.FATE[cid])["ops"]
    g.pending = g.cont = None
    g.push(ops, {"who": seat, "card": cid, "kept": False})
    g.run()


def hand(g, seat, *ids):
    for cid in ids:
        if cid in g.gfdeck:
            g.gfdeck.remove(cid)
        g.P[seat]["gf"].append({"id": cid, "ch": None})


def dev(g, seat, **cards):
    for cid, ch in cards.items():
        if cid in g.P[seat]["deck"]:
            g.P[seat]["deck"].remove(cid)
        g.P[seat]["dev"].append({"id": cid, "ch": ch})
