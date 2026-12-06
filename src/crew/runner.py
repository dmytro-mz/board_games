"""Play whole mission attempts between bots (tests, bot evaluation)."""

from __future__ import annotations

from crew.bots.navigator import Navigator
from crew.game.engine import OVER, Attempt, IllegalMove


def play_attempt(attempt: Attempt, bots: list[Navigator], check: bool = False, limit: int = 4000) -> Attempt:
    """Every seat is a bot (`attempt.auto` must hold all seats). Plays until the mission is won or lost."""
    for _ in range(limit):
        if attempt.phase == OVER:
            return attempt
        moved = False
        for seat in range(attempt.n):
            view = attempt.view(seat)
            if not bots[seat].has_move(view, seat):
                continue
            action = bots[seat].act(view, seat)
            if action is None:
                continue
            try:
                attempt.apply(seat, action)
            except IllegalMove as e:  # a bot must never get stuck: fall back to anything legal
                raise AssertionError(f"seat {seat} chose an illegal {action}: {e}") from e
            if check:
                attempt.check()
            moved = True
            break
        if not moved:
            raise AssertionError(f"nobody can move in {attempt.phase}: waiting {attempt.waiting_for()}")
    raise AssertionError("the attempt did not finish")
