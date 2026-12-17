"""The bots: the same player at different depths.

A bot sees only what a human in its seat sees (`Attempt.view`). To play a card it imagines the hands it cannot see
(consistent with every revealed fact), plays the mission out for each of its legal cards and takes the one that
finishes best on average. Tasks, volunteering, passing and communicating use the same imagined games.
"""

from __future__ import annotations

import random
from typing import Any

from crew.bots.sim import build_play, progress, rollout, sample_hands
from crew.game.cards import SUB, SUIT, VALUE
from crew.game.tasks import BY_ID, Task

Action = dict[str, Any]


class Navigator:
    def __init__(self, seed: int, samples: int = 24, slips: float = 0.0, estimate: int = 10) -> None:
        self.rng = random.Random(seed)
        self.samples = samples  # imagined hands per decision
        self.slips = slips  # chance to play a random legal card instead (a careless bot)
        self.estimate = estimate  # imagined games to judge a task

    # ------------------------------------------------------------------ what to do now
    def has_move(self, view: dict[str, Any], seat: int) -> bool:
        """Cheap: does this bot have something to decide right now?"""
        phase, sel = view["phase"], view["sel"]
        if phase == "assign":
            mode = sel["mode"]
            if mode == "round":
                return sel["turn"] == seat
            if mode == "volunteers":
                return sel["ask_i"] < len(sel["asked"]) and sel["asked"][sel["ask_i"]] == seat
            if mode == "captain_all":
                return seat == (sel["offer"] if sel["offer"] is not None else view["captain"])
            if mode == "all_one":
                return seat not in map(int, sel["votes"]) and self._humans_proposed(view) is not None
            if mode == "free":
                return seat in sel["allowed"] and self._claimable(view, seat) is not None
            return False
        if phase == "pass":
            return seat not in view["distress"]["passed"]
        if phase == "prep":
            return seat not in view["ready"]
        if phase == "play":
            return view["current"] == seat
        return False

    def act(self, view: dict[str, Any], seat: int) -> Action | None:
        phase = view["phase"]
        if phase == "assign":
            return self._assign(view, seat)
        if phase == "pass":
            return {"type": "pass_card", "card": self._card_to_pass(view, seat)}
        if phase == "prep":
            return self._prep(view, seat)
        if phase == "play":
            return {"type": "play", "card": self._play(view, seat)}
        return None

    # ------------------------------------------------------------------ imagining
    def _mine(self, view: dict[str, Any], seat: int, tasks: list[Task]) -> list[float]:
        """For each task: how often the crew finishes it (with me holding it), over imagined games."""
        out = [0.0] * len(tasks)
        if not tasks:
            return out
        for _ in range(self.estimate):
            hands = sample_hands(view, seat, self.rng)
            for i, task in enumerate(tasks):
                pl = build_play(view, hands, only=set())
                if task.prediction:
                    pl.ctx.pred[task.id] = self._guess(view, seat)
                pl.set_tasks([(seat, task)])
                out[i] += rollout(pl, self.rng)
        return [x / self.estimate for x in out]

    def _guess(self, view: dict[str, Any], seat: int) -> int:
        strong = sum(1 for c in view["hand"] if VALUE[c] >= 8 or SUIT[c] == SUB)
        return min(view["T"], max(0, strong))

    # ------------------------------------------------------------------ dividing the tasks
    def _all_tasks(self, view: dict[str, Any]) -> list[Task]:
        return [BY_ID[row["id"]] for row in view["tasks"]]

    def _score_all(self, view: dict[str, Any], seat: int) -> float:
        """How well the crew does if I hold every task."""
        total = 0.0
        tasks = self._all_tasks(view)
        for _ in range(self.estimate):
            hands = sample_hands(view, seat, self.rng)
            pl = build_play(view, hands, only=set())
            for t in tasks:
                if t.prediction:
                    pl.ctx.pred[t.id] = self._guess(view, seat)
            pl.set_tasks([(seat, t) for t in tasks])
            total += rollout(pl, self.rng)
        return total / self.estimate

    def _humans_proposed(self, view: dict[str, Any]) -> int | None:
        """Which crew member the humans want to take all the tasks (all-to-one): their most common proposal."""
        auto = set(view["auto"])
        votes = [t for s, t in view["sel"]["votes"].items() if int(s) not in auto]
        if votes:
            return max(set(votes), key=votes.count)
        return None if set(range(view["n"])) - auto else -1  # a table of bots decides by itself

    def _claimable(self, view: dict[str, Any], seat: int) -> list[Task] | None:
        """Free selection: the tasks this bot may claim now (it takes about its fair share, never somebody's task)."""
        rows = view["tasks"]
        left = [BY_ID[r["id"]] for r in rows if r["owner"] is None]
        mine = sum(1 for r in rows if r["owner"] == seat)
        pair = view["sel"]["pair"]
        share = (
            -(-len(rows) // len(view["sel"]["allowed"])) if pair else max(1, len(rows) // len(view["sel"]["allowed"]))
        )
        everyone_is_a_bot = len(view["auto"]) == view["n"]
        if mine >= share and (pair or not everyone_is_a_bot):
            return None  # the humans take what is left
        if seat == view["captain"]:
            left = [t for t in left if not t.no_captain]
        return left or None

    def _assign(self, view: dict[str, Any], seat: int) -> Action | None:
        sel = view["sel"]
        mode = sel["mode"]
        if mode == "round":
            options = [BY_ID[i] for i in sel["takeable"]]
            scores = self._mine(view, seat, options)
            best = max(range(len(options)), key=lambda i: (scores[i], -options[i].difficulty(view["n"])))
            if sel["can_pass"] and scores[best] < 0.12 and not sel["hardest"]:
                return {"type": "pass"}
            return {"type": "take", "task": options[best].id}
        if mode == "volunteers":
            p = self._score_all(view, seat)
            return {"type": "answer", "yes": p >= (0.2 if sel["need"] == 1 else 0.1)}
        if mode == "captain_all":
            if sel["offer"] is None:
                return {"type": "keep"}
            return {"type": "accept", "yes": self._score_all(view, seat) >= 0.12}
        if mode == "all_one":
            target = self._humans_proposed(view)
            if target == -1 or target is None:
                target = view["captain"]  # nobody human to follow: everybody names the captain
            if target == view["captain"] and any(r["id"] in _NO_CAPTAIN for r in view["tasks"]):
                target = seat if seat != view["captain"] else (seat + 1) % view["n"]
            return {"type": "propose", "seat": target}
        if mode == "free":
            left = self._claimable(view, seat)
            if not left:
                return None
            scores = self._mine(view, seat, left)
            best = max(range(len(left)), key=lambda i: scores[i])
            return {"type": "assign", "task": left[best].id, "seat": seat}
        return None

    # ------------------------------------------------------------------ the distress signal
    def _card_to_pass(self, view: dict[str, Any], seat: int) -> int:
        hand = [c for c in view["hand"] if SUIT[c] != SUB]
        wanted: set[int] = set()
        for row in view["tasks"]:
            if row["owner"] == seat:
                task = BY_ID[row["id"]]
                if task.kind == "count":
                    for cs, _mode, _k in task.p["terms"]:
                        wanted |= cs
        length = {su: sum(1 for c in hand if SUIT[c] == su) for su in {SUIT[c] for c in hand}}
        return min(hand, key=lambda c: (c in wanted, -length[SUIT[c]], abs(VALUE[c] - 5), c))

    # ------------------------------------------------------------------ before the first trick
    def _prep(self, view: dict[str, Any], seat: int) -> Action:
        for row in view["tasks"]:
            if row["owner"] == seat and BY_ID[row["id"]].prediction and "x" not in row:
                return {"type": "predict", "task": row["id"], "x": self._predict(view, seat, BY_ID[row["id"]])}
        comm = view["comm"]
        sent = sum(1 for cm in view["comms"] if cm["seat"] == seat)
        if comm["open"] and comm["options"] and sent == 0 and comm["left"][seat]:
            pick = self._comm_card(view, seat)
            if pick is not None:
                return {"type": "comm", "card": pick}
        return {"type": "ready"}

    def _predict(self, view: dict[str, Any], seat: int, task: Task) -> int:
        """The number of tricks to write down: the one the crew most often reaches with my other tasks in play."""
        base = self._guess(view, seat)
        best, best_p = base, -1.0
        for g in range(max(0, base - 2), min(view["T"], base + 2) + 1):
            total = 0.0
            for _ in range(max(4, self.estimate // 2)):
                hands = sample_hands(view, seat, self.rng)
                pl = build_play(view, hands, only=set())
                pl.ctx.pred[task.id] = g
                pl.set_tasks([(o, BY_ID[r["id"]]) for r in view["tasks"] for o in [r["owner"]] if o == seat])
                total += rollout(pl, self.rng)
            if total > best_p:
                best, best_p = g, total
        return best

    def _comm_card(self, view: dict[str, Any], seat: int) -> int | None:
        wanted: set[int] = set()
        for row in view["tasks"]:
            task = BY_ID[row["id"]]
            if task.kind == "count":
                for cs, _mode, _k in task.p["terms"]:
                    wanted |= cs
        best, best_score = None, 0.0
        for card_, pos in view["comm"]["options"]:
            score = {"only": 4.0, "high": VALUE[card_] - 3.0, "low": 7.0 - VALUE[card_]}[pos] + (
                2.5 if card_ in wanted else 0.0
            )
            if score > best_score:
                best, best_score = card_, score
        return best if best_score >= 4.0 else None

    # ------------------------------------------------------------------ the trick-taking
    def _play(self, view: dict[str, Any], seat: int) -> int:
        legal = view["legal"]
        if len(legal) == 1:
            return legal[0]
        if self.slips and self.rng.random() < self.slips:
            return self.rng.choice(legal)
        totals = dict.fromkeys(legal, 0.0)
        for _ in range(self.samples):
            hands = sample_hands(view, seat, self.rng)
            base = build_play(view, hands)
            for c in legal:
                q = base.clone()
                q.play(seat, c)
                totals[c] += rollout(q, self.rng) + 0.02 * progress(q)
        return max(legal, key=lambda c: (totals[c], -VALUE[c], -c))


_NO_CAPTAIN = {4, 5, 6}
