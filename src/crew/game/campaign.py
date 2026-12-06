"""The table's supplies between attempts: the task card deck and how a mission draws its tasks.

Tasks are drawn from a face-down deck until their difficulty adds up to the mission's exactly (cards that would go
over are skipped). Played and skipped cards are not shuffled back at once, so the tasks keep being new; only when the
deck runs out is the used pile shuffled into a new one. Cards that two different crew members could never both do
(they need the same trick or the same card) are replaced by another of the same difficulty.
"""

from __future__ import annotations

import random

from crew.game import missions as ms
from crew.game.engine import Attempt
from crew.game.missions import Mission
from crew.game.tasks import BY_ID, TASKS, Task, clash


class TaskDeck:
    def __init__(self, rng: random.Random) -> None:
        self.rng = rng
        self.deck: list[Task] = []
        self.used: list[Task] = []
        self._shuffle(list(TASKS))

    def _shuffle(self, cards: list[Task]) -> None:
        self.rng.shuffle(cards)
        self.deck = cards

    def _next(self, keep: list[Task]) -> Task:
        if not self.deck:
            held = {t.id for t in keep}
            self._shuffle([t for t in self.used if t.id not in held])
            self.used = []
        return self.deck.pop()

    def draw(self, difficulty: int, n: int, *, captain_tasks_ok: bool, check_clashes: bool) -> list[Task]:
        """Tasks whose difficulty (for `n` crew members) totals `difficulty`."""
        chosen: list[Task] = []
        total = 0
        want: int | None = None  # a replacement must have exactly this difficulty
        for _ in range(5000):
            cand = self._next(chosen)
            d = cand.difficulty(n)
            if (cand.no_captain and not captain_tasks_ok) or total + d > difficulty or (want is not None and d != want):
                self.used.append(cand)
                continue
            if check_clashes and len(chosen) < n and any(clash(cand, c, 40 // n) for c in chosen):
                # Two cards that different crew members could never both do: another card of the same difficulty
                # replaces it (it only matters while there are no more tasks than crew members).
                self.used.append(cand)
                if total + d == difficulty:
                    want = d
                continue
            chosen.append(cand)
            total += d
            want = None
            if total == difficulty:
                self.used.extend(chosen)
                return chosen
        raise RuntimeError("could not draw tasks")  # unreachable with the real deck


class Campaign:
    """What one table keeps between attempts: the task deck and the random seeds of the deals."""

    def __init__(self, seed: int | None = None) -> None:
        self.rng = random.Random(seed)
        self.deck = TaskDeck(self.rng)

    def tasks_for(self, mission: Mission, n: int, timed: bool) -> list[Task]:
        if mission.fixed:
            return [BY_ID[i] for i in mission.fixed]
        difficulty, _, _ = mission.setup(timed)
        if difficulty is None:
            return []
        sel = mission.select
        return self.deck.draw(
            difficulty,
            n,
            captain_tasks_ok=sel in (ms.ROUND, ms.HARDEST, ms.SKIP_CAPTAIN, ms.FREE),
            check_clashes=sel in (ms.ROUND, ms.HARDEST, ms.SKIP_CAPTAIN),
        )

    def attempt(
        self,
        mission: Mission,
        n: int,
        timed: bool = False,
        tasks: list[Task] | None = None,
        distress_active: bool = False,
        auto: set[int] | None = None,
    ) -> Attempt:
        """A fresh attempt: new deal, and new tasks unless `tasks` (the same ones again) are given."""
        if tasks is None:
            tasks = self.tasks_for(mission, n, timed)
        return Attempt(
            mission, n, self.rng.randrange(2**63), tasks, timed=timed, distress_active=distress_active, auto=auto
        )
