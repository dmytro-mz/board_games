"""Every kind of question the game can ask, each with a position that asks it: found by resolving every card of the game
and by playing on at random, so a new card or a new question is among them without being named anywhere."""

from __future__ import annotations

import copy
import random
import re
from pathlib import Path
from typing import Any

from wt_helpers import ready

import witcher.game.effects as effects
from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.engine import Game

HEROES = ("triss", "geralt", "yarpen", "dandelion")
Key = tuple[str, str, bool]  # the kind of prompt, what it asks (`why`), and whether a battle is going on


def named() -> set[str]:
    """Every `why` the engine writes out."""
    folder = Path(effects.__file__).parent
    return {w for f in folder.glob("*.py") for w in re.findall(r'why="(\w+)"', f.read_text())}


def rich(seed: int) -> Game:
    """A game in which every effect finds something to do: monsters and foul fate in the regions, leads, gold, cards in
    hand and in play, wounds and foul fate on the sheets, two heroes at one place and one elsewhere in the region."""
    g = ready(HEROES, seed=seed)
    rng = random.Random(seed)
    for reg in D.REGIONS:
        g.Z[reg]["ff"] = rng.choice((0, 0, 1))
        for tier, up in ((rng.choice(D.TIERS), 0), (rng.choice(D.TIERS), 1)):
            if g.mstack[tier]:
                g.Z[reg]["mon"].append({"id": g.mstack[tier].pop(), "up": up})
    for i, p in enumerate(g.P):
        p["vp"], p["gold"] = rng.choice((10, 12)), 9
        p["lead"].update(r=3, b=3, p=3)
        p["loc"] = ("Rivia", "Mahakam", "Rivia", "Vengerberg")[(i + seed) % 4]
        for _ in range(4):
            cid = p["deck"].pop()
            p["dev"].append({"id": cid, "ch": rng.choice((1, 2)) if C.DEV[cid]["chargeable"] else 0})
        for _ in range(2):
            p["gf"].append({"id": g.gfdeck.pop(), "ch": None})
        for cid in ("TDD_4", "TDD_1", "TMD_14")[: rng.choice((2, 3))] if i == 0 else ():
            next(d for d in g.idecks.values() if cid in d).remove(cid)
            p["held"].append({"id": cid, "kind": "trait", "hk": None, "ch": 0})
        for row, cell in p["rows"].items():
            cell["ff"] = rng.choice((0, 1))
            cell["wd"] = rng.choice((0, 0, 1, 2)) if row != "rest" else 0
    return g


def programs() -> dict[str, Any]:
    """What each card does, by its id."""
    out: dict[str, Any] = {c: x["ops"] for c, x in {**C.INV, **C.FATE, **C.COMPANION}.items()}
    out |= {c: [*([q["fight"]] if q["fight"] else []), *q["cons"]] for c, q in C.QUEST.items()}
    for c, x in {**C.GOOD, **C.DEV}.items():
        ops = [op for a in x["abil"] for op in (*a["ops"], *(a["plus"][1] if a["plus"] else ()))]
        out[c] = ops
    return {c: ops for c, ops in out.items() if ops}


def collect(seeds: int = 6, games: int = 6) -> tuple[dict[Key, Game], dict[Key, set[str]]]:
    """A position for every kind of question, and the cards that asked it."""
    found: dict[Key, Game] = {}
    asked_by: dict[Key, set[str]] = {}

    def note(g: Game) -> None:
        pd = g.pending
        if g.over or not pd or pd["kind"] == "turn":
            return
        key = (pd["kind"], pd.get("why") or "", bool(g.bt))
        if key not in found:
            found[key] = copy.deepcopy(g)
        asked_by.setdefault(key, set()).add(pd.get("src") or "")

    def go_on(g: Game, rng: random.Random, steps: int, menu: bool) -> None:
        for _ in range(steps):
            if g.over or not g.pending or (g.pending["kind"] == "turn" and not menu):
                return
            seat = g.pending["who"]
            g.step(seat, rng.choice([a for a in g.legal_actions(seat) if a["t"] != "trade"]))
            note(g)

    for seed in range(seeds):
        rng = random.Random(seed)
        base = rich(seed)
        for cid, ops in programs().items():
            g = copy.deepcopy(base)
            seat = next((i for i, p in enumerate(g.P) if p["hero"] == C.ALL[cid].get("hero")), g.active)
            seat = HEROES.index("yarpen") if cid in C.COMPANION else seat
            g.turn = g._new_turn(seat)
            g.pending = g.cont = None
            ctx = {"qid": cid} if cid in C.QUEST else {"card": cid}
            try:
                g.push(ops, g.ctx(seat, **ctx))
                g.run()
            except (AssertionError, KeyError, IndexError, TypeError, AttributeError):
                continue  # an effect that works only at its own moment: the games below reach it
            note(g)
            go_on(g, rng, 12, menu=False)
    for seed in range(games):
        g = rich(100 + seed)
        for p in g.P:  # everybody can complete their main quest at once
            p["proof"].update(r=2, b=2, p=2)
            p["gold"], p["loc"] = 15, C.QUEST[p["quest"]["id"]]["loc"]
        go_on(g, random.Random(seed), 1500, menu=True)
    g = rich(0)
    g.P[0]["loc"] = g.P[1]["loc"]
    g.step(g.active, {"t": "trade", "s": g.active ^ 1, "give": {"r": 1}, "get": {"g": 1}})
    note(g)
    g = rich(0)  # a task that lets its hero discard as many cards as they like: rarely met by chance
    i, h = next((i, h) for i, h in enumerate(g.P[0]["held"]) if h["id"] == "TDD_1")
    h.update(kind="task", task=["discard_vi", "any", list(C.INV["TDD_1"]["ops"][-1][3])])
    g.pending = g.cont = None
    g.do_task(0, i)
    g.run()
    note(g)
    return found, asked_by
