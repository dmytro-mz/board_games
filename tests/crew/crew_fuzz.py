"""A random player for the whole attempt: every phase gets some legal action. Used to fuzz the engine."""

from __future__ import annotations

import random
from typing import Any

from crew.game import engine as E
from crew.game.engine import Attempt


def random_action(a: Attempt, seat: int, rng: random.Random) -> dict[str, Any] | None:
    """A random legal action for `seat`, or None if it has nothing to do."""
    if a.phase == E.ASSIGN:
        sel = a.sel
        if sel.mode == "round":
            if seat != a._turn_seat():
                return None
            take = a._takeable(seat)
            if a._pass_allowed() and (not take or rng.random() < 0.3):
                return {"type": "pass"}
            return {"type": "take", "task": rng.choice(take).id}
        if sel.mode == "volunteers":
            return {"type": "answer", "yes": rng.random() < 0.4} if seat == a._current_asked() else None
        if sel.mode == "captain_all":
            if sel.offer is not None:
                return {"type": "accept", "yes": rng.random() < 0.7} if seat == sel.offer else None
            if seat != a.captain:
                return None
            if rng.random() < 0.6:
                return {"type": "keep"}
            return {"type": "hand_over", "seat": rng.choice([s for s in range(a.n) if s != a.captain])}
        if sel.mode == "all_one":
            options = [s for s in range(a.n) if not (s == a.captain and any(t.no_captain for t in a.tasks))]
            return {"type": "propose", "seat": options[0]} if seat not in sel.votes else None
        if sel.mode == "free":
            if seat not in sel.allowed:
                return None
            left = a.unassigned()
            if left:
                task = left[0]
                targets = [s for s in sel.allowed if not (task.no_captain and s == a.captain)]
                return {"type": "assign", "task": task.id, "seat": rng.choice(targets)}
            if not a._free_complete():
                lonely = next(s for s in sel.allowed if not a.held_by(s))
                donor = max(sel.allowed, key=lambda s: len(a.held_by(s)))
                return {"type": "assign", "task": a.held_by(donor)[0].id, "seat": lonely}
            return {"type": "confirm"} if seat not in sel.confirmed else None
    if a.phase == E.DISTRESS:
        if seat in a.distress_votes:
            return None
        choice = next(iter(a.distress_votes.values()), None) or rng.choice(["none", "none", "left", "right"])
        return {"type": "vote_distress", "choice": choice}
    if a.phase == E.PASS:
        if seat in a.passing:
            return None
        return {"type": "pass_card", "card": rng.choice([c for c in a.hands[seat] if c < 36])}
    if a.phase == E.PREP:
        due = a.predictions_due(seat)
        if due:
            return {"type": "predict", "task": due[0].id, "x": rng.randrange(0, a.T + 1)}
        if a.can_comm(seat) and rng.random() < 0.5:
            c, _ = rng.choice(a.comm_options(seat))
            return {"type": "comm", "card": c}
        return {"type": "ready"} if seat not in a.ready else None
    if a.phase == E.PLAY:
        if a.can_comm(seat) and rng.random() < 0.1:
            c, _ = rng.choice(a.comm_options(seat))
            return {"type": "comm", "card": c}
        if seat == a.play.current:
            return {"type": "play", "card": rng.choice(a.play.legal(seat))}
    return None


def play_random(a: Attempt, rng: random.Random, check: bool = True, limit: int = 5000) -> Attempt:
    for _ in range(limit):
        if a.phase == E.OVER:
            return a
        seats = list(range(a.n))
        rng.shuffle(seats)
        for s in seats:
            act = random_action(a, s, rng)
            if act is not None:
                a.apply(s, act)
                if check:
                    a.check()
                break
        else:
            raise AssertionError(f"stuck in {a.phase} {a.sel}")
    raise AssertionError("did not finish")
