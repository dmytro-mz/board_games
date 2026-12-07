"""One mission attempt, from the dealt cards to "mission accomplished" or "mission failed".

Two layers. `Play` is the trick-taking itself: hands, the trick on the table, the tasks and the verdict. It is small and
cheap to copy, so bots run thousands of imagined games on it. `Attempt` wraps it with everything around a mission:
dividing the tasks (six ways), the distress signal, the sonar communication, predictions and the "ready" before the
first trick. It is a plain state machine: `apply(seat, action)` validates, changes the state and returns the events the
browsers animate; an illegal action raises `IllegalMove` and changes nothing.

Group decisions (who takes all the tasks, the distress signal) need every human seat to agree. Seats in `auto` (bots,
or humans on autopilot) never block a decision.
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from typing import Any

from crew.game import missions as ms
from crew.game.cards import (
    PINK,
    SUB,
    SUB4,
    SUIT,
    VALUE,
    YELLOW,
    card,
    legal,
    trick_winner,
)
from crew.game.cards import (
    name as card_name,
)
from crew.game.missions import Mission
from crew.game.tasks import BY_ID, DONE, FAIL, WAIT, Ctx, Task, Trick, clash

Event = dict[str, Any]

# phases
ASSIGN, DISTRESS, PASS, PREP, PLAY, OVER = "assign", "distress", "pass", "prep", "play", "over"
DIRECTIONS = ("none", "left", "right")


class IllegalMove(Exception):
    pass


def comm_position(hand: list[int] | set[int], c: int) -> str | None:
    """What a card in this hand can announce: "only", "high" or "low" of its colour, or None (it can't be used)."""
    if c not in hand or SUIT[c] == SUB:
        return None
    mates = [x for x in hand if SUIT[x] == SUIT[c]]
    if len(mates) == 1:
        return "only"
    if VALUE[c] == max(VALUE[x] for x in mates):
        return "high"
    if VALUE[c] == min(VALUE[x] for x in mates):
        return "low"
    return None


def deal(rng: random.Random, n: int, tasks: list[Task]) -> list[list[int]]:
    """Shuffle and deal 40 cards. With three crew members one has 14. Deals again while a task is impossible
    because of how the submarines fell (the printed redeal rules on the cards)."""
    while True:
        deck = list(range(40))
        rng.shuffle(deck)
        first = rng.randrange(n)  # who is dealt to first (in 3 players the one with the extra card)
        hands: list[list[int]] = [[] for _ in range(n)]
        for i, c in enumerate(deck):
            hands[(first + i) % n].append(c)
        hands = [sorted(h) for h in hands]
        if not any(all(c in h for c in group) for task in tasks for group in task.redeal for h in hands):
            return hands


@dataclass
class Comm:
    seat: int
    card: int
    pos: str | None  # "high" | "only" | "low"; only the sender knows it under the currents
    trick: int  # the trick it was made before
    played: bool = False


# ====================================================================== the trick-taking
class Play:
    """Tricks, tasks and the verdict. `current` is the seat to play; `verdict` is "won" or "lost" once decided."""

    def __init__(self, n: int, hands: list[list[int]], captain: int, rule: str = "") -> None:
        self.n = n
        self.T = 40 // n
        self.hands = hands
        self.rule = rule
        self.ctx = Ctx.new(n, captain)
        self.cur: list[tuple[int, int]] = []
        self.current = captain
        self.entries: list[tuple[int, Task]] = []  # (owner, task)
        self.state: list[int] = []
        self.verdict: str | None = None
        self.reason = ""
        self.failed: tuple[int, int] | None = None  # (owner, task id) of the task that was lost
        self.first_winner: int | None = None
        self.y5 = card(YELLOW, 5)
        self.led: int | None = None

    def clone(self) -> Play:
        o = Play.__new__(Play)
        o.n, o.T, o.rule = self.n, self.T, self.rule
        o.hands = [list(h) for h in self.hands]
        x = self.ctx
        o.ctx = Ctx(
            x.n,
            x.T,
            x.captain,
            list(x.tricks),
            [set(s) for s in x.won_cards],
            [list(w) for w in x.won_idx],
            set(x.unplayed),
            [list(le) for le in x.leads],
            dict(x.pred),
            x.final,
        )
        o.cur = list(self.cur)
        o.current = self.current
        o.entries = self.entries
        o.state = list(self.state)
        o.verdict, o.reason, o.failed = self.verdict, self.reason, self.failed
        o.first_winner, o.y5, o.led = self.first_winner, self.y5, self.led
        return o

    def set_tasks(self, entries: list[tuple[int, Task]]) -> None:
        self.entries = entries
        self.state = [WAIT] * len(entries)

    @property
    def done(self) -> bool:
        return self.verdict is not None

    def legal(self, seat: int) -> list[int]:
        return legal(self.hands[seat], SUIT[self.cur[0][1]] if self.cur else None)

    # ------------------------------------------------------------------ playing
    def play(self, seat: int, c: int) -> Trick | None:
        """Play card `c`; returns the trick if it just ended. A rule broken by the card ends the mission."""
        assert self.verdict is None and seat == self.current
        self.hands[seat].remove(c)
        self.ctx.unplayed.discard(c)
        if not self.cur:
            self.ctx.leads[seat].append(SUIT[c])
            if self.rule == "no_lead" and SUIT[c] in (PINK, SUB):
                self._lose("rule", "A trick was opened with a pink card or a submarine.")
            elif any(e[1].kind == "lead" for e in self.entries):
                self._settle(only="lead")
        self.cur.append((seat, c))
        if (
            self.rule == "yellow5"
            and c == self.y5
            and not (len(self.ctx.tricks) == self.T - 1 and len(self.cur) == self.n)
        ):
            self._lose("rule", "The yellow 5 was played before the very last card.")
        if len(self.cur) < self.n:
            self.current = (seat + 1) % self.n
            return None
        return self._finish_trick()

    def _finish_trick(self) -> Trick:
        x = self.ctx
        winner = trick_winner(self.cur)
        trick = Trick(len(x.tricks), list(self.cur), winner)
        x.tricks.append(trick)
        x.won_cards[winner].update(trick.cards)
        x.won_idx[winner].append(trick.idx)
        x.final = len(x.tricks) == self.T
        self.cur = []
        self.current = winner
        if self.first_winner is None:
            self.first_winner = winner
        if self.verdict is None:
            self._judge()
        return trick

    # ------------------------------------------------------------------ the verdict
    def _lose(self, why: str, reason: str, failed: tuple[int, int] | None = None) -> None:
        if self.verdict is None:
            self.verdict, self.reason, self.failed = "lost", reason, failed

    def _rule_broken(self) -> str:
        x = self.ctx
        if self.rule in ("nines", "ones"):
            value = 9 if self.rule == "nines" else 1
            counts = [sum(1 for c in cs if SUIT[c] != SUB and VALUE[c] == value) for cs in x.won_cards]
            if max(counts) - min(counts) >= 2:
                return f"A crew member got two {value}s ahead of another."
        elif self.rule == "first_ahead" and self.first_winner is not None:
            mine = len(x.won_idx[self.first_winner])
            if any(len(x.won_idx[o]) >= mine for o in range(self.n) if o != self.first_winner):
                return "The winner of the first trick no longer has more tricks than everyone else."
        elif self.rule == "yellow5" and x.final and self.y5 in x.unplayed:
            return "The yellow 5 was never played."
        return ""

    def _settle(self, only: str | None = None) -> list[tuple[int, int, int]]:
        """Judge the open tasks; returns (entry, owner, status) for those that just got settled."""
        out = []
        for i, (owner, task) in enumerate(self.entries):
            if self.state[i] != WAIT or (only and task.kind != only):
                continue
            st = task.status(owner, self.ctx)
            if st == WAIT and self.ctx.final:
                st = FAIL
            if st != WAIT:
                self.state[i] = st
                out.append((i, owner, st))
                if st == FAIL:
                    self._lose("task", f"A task was lost: {task.text}.", (owner, task.id))
        return out

    def _judge(self) -> None:
        broken = self._rule_broken()
        if broken:
            self._lose("rule", broken)
            return
        self._settle()
        if (
            self.verdict is None
            and self.entries
            and all(s == DONE for s in self.state)
            and (not self.rule or self.ctx.final)
        ):
            self.verdict, self.reason = "won", "All tasks are done."
        elif self.verdict is None and self.ctx.final:
            if self.entries and not all(s == DONE for s in self.state):
                self._lose("task", "Not every task was done.")
            else:
                self.verdict, self.reason = "won", "The mission rule held to the end."

    def score(self) -> float:
        """How well it stands, 0..1 (1: won): the share of tasks done, for bots that rank unfinished games."""
        if self.verdict == "won":
            return 1.0
        if self.verdict == "lost":
            return 0.0
        if not self.state:
            return 0.5
        return 0.5 * sum(1 for s in self.state if s == DONE) / len(self.state)


# ====================================================================== the mission attempt
@dataclass
class Selection:
    """How the tasks are being divided. Which fields matter depends on `mode`."""

    mode: str
    order: list[int] = field(default_factory=list)  # clockwise order of the turns in a round
    turn: int = 0
    first_round: bool = True
    can_pass: bool = False
    asked: list[int] = field(default_factory=list)  # volunteers: whom to ask, in order
    ask_i: int = 0
    yes: list[int] = field(default_factory=list)
    allowed: list[int] = field(default_factory=list)  # who may hold tasks (free selection, a pair of volunteers)
    confirmed: set[int] = field(default_factory=set)
    votes: dict[int, int] = field(default_factory=dict)  # all-to-one: seat -> the seat it proposes
    offer: int | None = None  # captain_all: the crew member the captain handed the tasks to


class Attempt:
    def __init__(
        self,
        mission: Mission,
        n: int,
        seed: int,
        tasks: list[Task],
        timed: bool = False,
        distress_active: bool = False,
        auto: set[int] | None = None,
    ) -> None:
        assert 3 <= n <= 5
        self.mission = mission
        self.n = n
        self.T = 40 // n
        self.rng = random.Random(seed)
        self.timed = timed and mission.timed is not None
        self.difficulty, comm, self.seconds = mission.setup(self.timed)
        self.terrain: int | None = None  # the colour card that decided the sonar (unfamiliar terrain)
        if comm == ms.UNFAMILIAR:
            self.terrain = self.rng.randrange(1, 10)
            comm = ms.NORMAL if self.terrain <= 3 else ms.CURRENTS if self.terrain <= 6 else ms.RAPTURE
        self.comm_mode = comm
        self.tasks = tasks
        hands = deal(self.rng, n, tasks)
        self.captain = next(s for s, h in enumerate(hands) if SUB4 in h)
        self.play = Play(n, hands, self.captain, mission.rule)
        self.auto: set[int] = set(auto or ())
        self.owner: dict[int, int | None] = {t.id: None for t in tasks}
        self.phase = ASSIGN
        self.sel = Selection("none")
        self.distress_active = distress_active
        self.distress_votes: dict[int, str] = {}
        self.direction = "none"
        self.passing: dict[int, int] = {}
        self.ready: set[int] = set()
        self.comms: list[Comm] = []
        self.comm_count = [0] * n
        self.pool = max(0, n - 2) if comm == ms.RAPTURE else 0
        self.holds_comm_only_in_prep = False  # captain_all handed the tasks over
        self.log: list[Event] = []
        self.result: dict[str, Any] | None = None
        self._start_selection()

    # ------------------------------------------------------------------ small helpers
    @property
    def ctx(self) -> Ctx:
        return self.play.ctx

    @property
    def hands(self) -> list[list[int]]:
        return self.play.hands

    def voters(self) -> list[int]:
        return [s for s in range(self.n) if s not in self.auto]

    def held_by(self, seat: int) -> list[Task]:
        return [t for t in self.tasks if self.owner[t.id] == seat]

    def unassigned(self) -> list[Task]:
        return [t for t in self.tasks if self.owner[t.id] is None]

    def _task(self, task_id: object) -> Task:
        if not isinstance(task_id, int) or isinstance(task_id, bool) or task_id not in self.owner:
            raise IllegalMove("No such task")
        return BY_ID[task_id]

    def _seat(self, seat: object) -> int:
        if not isinstance(seat, int) or isinstance(seat, bool) or not 0 <= seat < self.n:
            raise IllegalMove("No such crew member")
        return seat

    def _give(self, task: Task, seat: int | None) -> None:
        self.owner[task.id] = seat

    def set_auto(self, auto: set[int]) -> list[Event]:
        """A seat became (or stopped being) automatic: group decisions may now be settled by the rest."""
        self.auto = set(auto)
        events: list[Event] = []
        if self.phase == ASSIGN and self.sel.mode == "all_one":
            self._check_all_one(events)
        elif self.phase == ASSIGN and self.sel.mode == "free":
            self._check_free(events)
        elif self.phase == DISTRESS:
            self._check_distress(events)
        self.log.extend(events)
        return events

    # ------------------------------------------------------------------ dividing the tasks
    def _start_selection(self) -> None:
        m = self.mission
        sel = m.select
        if not self.tasks:
            self._assigned([])
            return
        if sel in (ms.ROUND, ms.HARDEST, ms.SKIP_CAPTAIN):
            order = [(self.captain + i) % self.n for i in range(self.n)]
            if sel == ms.SKIP_CAPTAIN:
                order.remove(self.captain)
            self.sel = Selection("round", order=order, can_pass=len(self.tasks) < self.n)
            self._skip_stuck_turns([])
        elif sel == ms.FREE:
            self.sel = Selection("free", allowed=list(range(self.n)))
        elif sel == ms.ALL_ONE:
            self.sel = Selection("all_one")
        elif sel == ms.CAPTAIN_ALL:
            self.sel = Selection("captain_all")
        elif sel == ms.VOLUNTEERS:
            asked = [(self.captain + 1 + i) % self.n for i in range(self.n)]
            self.sel = Selection("volunteers", asked=asked)
        else:
            raise AssertionError(sel)

    def _turn_seat(self) -> int:
        return self.sel.order[self.sel.turn % len(self.sel.order)]

    def _takeable(self, seat: int) -> list[Task]:
        left = self.unassigned()
        if seat == self.captain:
            left = [t for t in left if not t.no_captain]
        if self.mission.select == ms.HARDEST and seat == self.captain and self.sel.turn == 0:
            top = max(t.difficulty(self.n) for t in self.tasks)
            left = [t for t in left if t.difficulty(self.n) == top]
        return left

    def _pass_allowed(self) -> bool:
        sel = self.sel
        if not (sel.can_pass and sel.first_round):
            return False
        later = sel.order[sel.turn % len(sel.order) + 1 :]
        left = self.unassigned()
        spare = sum(1 for s in later if s != self.captain or any(not t.no_captain for t in left))
        return len(left) <= spare

    def _skip_stuck_turns(self, events: list[Event]) -> None:
        """A crew member who cannot take any of the tasks that are left (the captain and the captain-only cards) is
        skipped; the round goes on."""
        while self.unassigned() and not self._takeable(self._turn_seat()):
            events.append({"kind": "skip", "seat": self._turn_seat()})
            self._advance_turn()

    def _advance_turn(self) -> None:
        sel = self.sel
        sel.turn += 1
        if sel.turn >= len(sel.order):
            sel.first_round = False

    def _assigned(self, events: list[Event]) -> None:
        """Every task has a holder: on to the distress signal."""
        self.phase = DISTRESS
        events.append({"kind": "tasks_done"})
        if not self.voters():
            self._resolve_distress("none", events)

    # ------------------------------------------------------------------ the actions
    def apply(self, seat: int, action: dict[str, Any]) -> list[Event]:
        if self.phase == OVER:
            raise IllegalMove("The mission is over")
        self._seat(seat)
        kind = action.get("type")
        events: list[Event] = []
        handler = {
            "take": self._a_take,
            "pass": self._a_pass,
            "assign": self._a_assign,
            "confirm": self._a_confirm,
            "unconfirm": self._a_unconfirm,
            "propose": self._a_propose,
            "keep": self._a_keep,
            "hand_over": self._a_hand_over,
            "accept": self._a_accept,
            "answer": self._a_answer,
            "vote_distress": self._a_vote_distress,
            "pass_card": self._a_pass_card,
            "comm": self._a_comm,
            "predict": self._a_predict,
            "ready": self._a_ready,
            "unready": self._a_unready,
            "play": self._a_play,
        }.get(str(kind))
        if handler is None:
            raise IllegalMove("Unknown action")
        handler(seat, action, events)
        self.log.extend(events)
        return events

    def _need(self, phase: str) -> None:
        if self.phase != phase:
            raise IllegalMove("Not possible right now")

    # ---- round selection
    def _a_take(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(ASSIGN)
        if self.sel.mode != "round":
            raise IllegalMove("Tasks are not taken one by one here")
        if seat != self._turn_seat():
            raise IllegalMove("It is not your turn to choose")
        task = self._task(a.get("task"))
        if task not in self._takeable(seat):
            if task.no_captain and seat == self.captain:
                raise IllegalMove("The captain cannot take that task")
            if self.mission.select == ms.HARDEST and seat == self.captain and self.sel.turn == 0:
                raise IllegalMove("The captain takes the task with the highest difficulty first")
            raise IllegalMove("That task is already taken")
        self._give(task, seat)
        events.append({"kind": "take", "seat": seat, "task": task.id})
        self._advance_turn()
        self._after_round_pick(events)

    def _a_pass(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(ASSIGN)
        if self.sel.mode != "round" or seat != self._turn_seat():
            raise IllegalMove("It is not your turn to choose")
        if not self._pass_allowed():
            raise IllegalMove("You may only pass while there are fewer tasks than crew members, and all must be taken")
        events.append({"kind": "pass", "seat": seat})
        self._advance_turn()
        self._after_round_pick(events)

    def _after_round_pick(self, events: list[Event]) -> None:
        if not self.unassigned():
            self._assigned(events)
            return
        self._skip_stuck_turns(events)

    # ---- free selection (and a pair of volunteers dividing the tasks)
    def _a_assign(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(ASSIGN)
        sel = self.sel
        if sel.mode != "free":
            raise IllegalMove("Tasks are not shared freely here")
        task = self._task(a.get("task"))
        target = a.get("seat")
        if target is not None:
            target = self._seat(target)
            if target not in sel.allowed:
                raise IllegalMove("That crew member does not take tasks")
            if task.no_captain and target == self.captain:
                raise IllegalMove("The captain cannot take that task")
        if seat not in sel.allowed:
            raise IllegalMove("Not your decision")
        self._give(task, target)
        sel.confirmed.clear()
        events.append({"kind": "assign", "seat": target, "task": task.id, "by": seat})
        self._check_free(events)

    def _confirmers(self) -> list[int]:
        sel = self.sel
        people = sel.allowed if self.mission.select == ms.VOLUNTEERS else range(self.n)
        return [s for s in people if s not in self.auto]

    def _a_confirm(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(ASSIGN)
        sel = self.sel
        if sel.mode != "free":
            raise IllegalMove("Nothing to confirm")
        if self.unassigned():
            raise IllegalMove("Give every task to somebody first")
        if not self._free_complete():
            raise IllegalMove("Each of the two takes at least one task")
        if seat not in self._confirmers():
            raise IllegalMove("Not your decision")
        sel.confirmed.add(seat)
        events.append({"kind": "confirm", "seat": seat})
        self._check_free(events)

    def _a_unconfirm(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(ASSIGN)
        self.sel.confirmed.discard(seat)
        events.append({"kind": "unconfirm", "seat": seat})

    def _free_complete(self) -> bool:
        pair = self.mission.select == ms.VOLUNTEERS
        return not self.unassigned() and (not pair or all(self.held_by(s) for s in self.sel.allowed))

    def _check_free(self, events: list[Event]) -> None:
        sel = self.sel
        if sel.mode == "free" and self._free_complete() and all(s in sel.confirmed for s in self._confirmers()):
            self._assigned(events)

    # ---- all tasks to one crew member, decided together (mission 6)
    def _a_propose(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(ASSIGN)
        sel = self.sel
        if sel.mode != "all_one":
            raise IllegalMove("Not possible right now")
        target = self._seat(a.get("seat"))
        if target == self.captain and any(t.no_captain for t in self.tasks):
            raise IllegalMove("The captain cannot take that task")
        sel.votes[seat] = target
        events.append({"kind": "propose", "seat": seat, "target": target})
        self._check_all_one(events)

    def _check_all_one(self, events: list[Event]) -> None:
        sel = self.sel
        voters = self.voters() or list(range(self.n))  # a table of bots decides among themselves
        picks = {sel.votes.get(s) for s in voters}
        if voters and len(picks) == 1 and None not in picks:
            target = picks.pop()
            assert target is not None
            self._hand_all(target, events)

    def _hand_all(self, target: int, events: list[Event]) -> None:
        for t in self.tasks:
            self._give(t, target)
            events.append({"kind": "assign", "seat": target, "task": t.id, "by": target})
        self._assigned(events)

    # ---- the captain takes everything or hands it over (missions 10, 13)
    def _a_keep(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(ASSIGN)
        if self.sel.mode != "captain_all" or seat != self.captain:
            raise IllegalMove("Only the captain decides")
        events.append({"kind": "keep", "seat": seat})
        self._hand_all(seat, events)

    def _a_hand_over(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(ASSIGN)
        if self.sel.mode != "captain_all" or seat != self.captain:
            raise IllegalMove("Only the captain decides")
        target = self._seat(a.get("seat"))
        if target == self.captain:
            raise IllegalMove("Choose another crew member, or keep the tasks")
        self.sel.offer = target
        events.append({"kind": "offer", "seat": seat, "target": target})

    def _a_accept(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(ASSIGN)
        sel = self.sel
        if sel.mode != "captain_all" or sel.offer != seat:
            raise IllegalMove("Nobody asked you")
        sel.offer = None
        if a.get("yes"):
            events.append({"kind": "accept", "seat": seat, "yes": True})
            self.holds_comm_only_in_prep = True
            self._hand_all(seat, events)
        else:
            events.append({"kind": "accept", "seat": seat, "yes": False})

    # ---- volunteers (missions 14, 15, 16, 26)
    def _current_asked(self) -> int | None:
        sel = self.sel
        return sel.asked[sel.ask_i] if sel.mode == "volunteers" and sel.ask_i < len(sel.asked) else None

    def _a_answer(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(ASSIGN)
        sel = self.sel
        if sel.mode != "volunteers" or seat != self._current_asked():
            raise IllegalMove("Nobody asked you")
        self._volunteer(seat, bool(a.get("yes")), events, forced=False)

    def _volunteer(self, seat: int, yes: bool, events: list[Event], forced: bool) -> None:
        sel = self.sel
        need = self.mission.volunteers
        events.append({"kind": "answer", "seat": seat, "yes": yes, "forced": forced})
        sel.ask_i += 1
        if yes:
            sel.yes.append(seat)
        if len(sel.yes) == need:
            self._volunteers_found(events)
            return
        remaining = len(sel.asked) - sel.ask_i
        if remaining == need - len(sel.yes):  # the rest have no choice: the round of questions is over
            while sel.ask_i < len(sel.asked):
                other = sel.asked[sel.ask_i]
                sel.ask_i += 1
                sel.yes.append(other)
                events.append({"kind": "answer", "seat": other, "yes": True, "forced": True})
            self._volunteers_found(events)

    def _volunteers_found(self, events: list[Event]) -> None:
        sel = self.sel
        if len(sel.yes) == 1:
            self._hand_all(sel.yes[0], events)
            return
        self.sel = Selection("free", allowed=list(sel.yes))  # two: they divide the tasks, one each at least
        events.append({"kind": "pair", "seats": list(sel.yes)})

    # ------------------------------------------------------------------ the distress signal
    def _a_vote_distress(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(DISTRESS)
        choice = a.get("choice")
        if choice not in DIRECTIONS:
            raise IllegalMove("Choose: no passing, pass left or pass right")
        if seat in self.auto:
            raise IllegalMove("Not your decision")
        self.distress_votes[seat] = choice
        events.append({"kind": "distress_vote", "seat": seat, "choice": choice})
        self._check_distress(events)

    def _check_distress(self, events: list[Event]) -> None:
        if not self.voters():
            self._resolve_distress("none", events)
            return
        picks = {self.distress_votes.get(s) for s in self.voters()}
        if len(picks) == 1 and None not in picks:
            self._resolve_distress(picks.pop() or "none", events)

    def _resolve_distress(self, choice: str, events: list[Event]) -> None:
        self.distress_votes.clear()
        self.direction = choice
        if choice == "none":
            events.append({"kind": "distress", "direction": "none", "active": self.distress_active})
            self._enter_prep(events)
            return
        self.distress_active = True
        self.phase = PASS
        events.append({"kind": "distress", "direction": choice, "active": True})

    def _a_pass_card(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(PASS)
        c = a.get("card")
        if not isinstance(c, int) or isinstance(c, bool) or c not in self.hands[seat]:
            raise IllegalMove("You do not hold that card")
        if SUIT[c] == SUB:
            raise IllegalMove("Submarines cannot be passed")
        if seat in self.passing:
            raise IllegalMove("You already chose a card to pass")
        self.passing[seat] = c
        events.append({"kind": "pass_chosen", "seat": seat})
        if len(self.passing) == self.n:
            self._exchange(events)

    def _exchange(self, events: list[Event]) -> None:
        step = 1 if self.direction == "left" else -1
        gave = dict(self.passing)
        for seat, c in gave.items():
            self.hands[seat].remove(c)
        for seat, c in gave.items():
            to = (seat + step) % self.n
            self.hands[to].append(c)
        for h in self.hands:
            h.sort()
        self.passing = {}
        for seat, c in gave.items():
            to = (seat + step) % self.n
            events.append({"kind": "passed", "seat": seat, "to": to, "card": c, "only": [seat, to]})
        events.append({"kind": "exchange_done"})
        self._enter_prep(events)

    # ------------------------------------------------------------------ before the first trick
    def _enter_prep(self, events: list[Event]) -> None:
        self.phase = PREP
        self.ctx.pred.clear()
        self.play.set_tasks([(self.owner[t.id], t) for t in self.tasks if self.owner[t.id] is not None])  # type: ignore[misc]
        events.append({"kind": "prep"})

    def predictions_due(self, seat: int) -> list[Task]:
        return [t for t in self.held_by(seat) if t.prediction and t.id not in self.ctx.pred]

    def _a_predict(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(PREP)
        task = self._task(a.get("task"))
        if self.owner[task.id] != seat or not task.prediction:
            raise IllegalMove("That is not your prediction")
        x = a.get("x")
        if not isinstance(x, int) or isinstance(x, bool) or not 0 <= x <= self.T:
            raise IllegalMove(f"Predict between 0 and {self.T} tricks")
        if seat in self.ready:
            raise IllegalMove("Take your ready back first")
        self.ctx.pred[task.id] = x
        events.append({"kind": "predict", "seat": seat, "task": task.id, "x": x if task.prediction == "open" else None})

    def _a_ready(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(PREP)
        if self.predictions_due(seat):
            raise IllegalMove("Write down your prediction first")
        self.ready.add(seat)
        events.append({"kind": "ready", "seat": seat})
        if len(self.ready) == self.n:
            self._start_play(events)

    def _a_unready(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(PREP)
        self.ready.discard(seat)
        events.append({"kind": "unready", "seat": seat})

    def _start_play(self, events: list[Event]) -> None:
        self.phase = PLAY
        self.play.current = self.captain
        events.append({"kind": "start", "leader": self.captain})

    # ------------------------------------------------------------------ sonar communication
    def comm_open(self) -> bool:
        """May somebody communicate right now? (Only between tricks, and not where the mission forbids it.)"""
        if self.comm_mode == ms.NONE:
            return False
        if self.phase == PREP:
            return self.mission.comm_from_trick == 0
        if self.phase != PLAY or self.play.cur or self.holds_comm_only_in_prep:
            return False
        return len(self.ctx.tricks) >= self.mission.comm_from_trick

    def comm_left(self, seat: int) -> bool:
        if self.comm_mode == ms.RAPTURE:
            return self.pool > 0
        return self.comm_count[seat] == 0

    def can_comm(self, seat: int) -> bool:
        return self.comm_open() and self.comm_left(seat) and any(self.comm_options(seat))

    def comm_options(self, seat: int) -> list[tuple[int, str]]:
        """(card, position) pairs this crew member could announce now."""
        shown = {cm.card for cm in self.comms}
        return [(c, p) for c in self.hands[seat] if c not in shown and (p := comm_position(self.hands[seat], c))]

    def _a_comm(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        if not self.comm_open():
            raise IllegalMove("You cannot communicate now")
        if not self.comm_left(seat):
            raise IllegalMove("You have used your sonar" if self.comm_mode != ms.RAPTURE else "No sonar tokens left")
        c = a.get("card")
        options = dict(self.comm_options(seat))
        if not isinstance(c, int) or isinstance(c, bool) or c not in options:
            raise IllegalMove(
                "That card cannot be used to communicate: it must be your highest, lowest or only card of its colour"
            )
        pos = options[c]
        self.comms.append(Comm(seat, c, pos, len(self.ctx.tricks)))
        if self.comm_mode == ms.RAPTURE:
            self.pool -= 1
        self.comm_count[seat] += 1
        events.append({"kind": "comm", "seat": seat, "card": c, "pos": pos, "tokens": self.pool})

    # ------------------------------------------------------------------ the trick-taking
    def _a_play(self, seat: int, a: dict[str, Any], events: list[Event]) -> None:
        self._need(PLAY)
        if seat != self.play.current:
            raise IllegalMove("It is not your turn")
        c = a.get("card")
        if not isinstance(c, int) or isinstance(c, bool) or c not in self.hands[seat]:
            raise IllegalMove("You do not hold that card")
        if c not in self.play.legal(seat):
            raise IllegalMove("You must follow the colour that was led")
        before = list(self.play.state)
        for cm in self.comms:
            if cm.card == c and cm.seat == seat:
                cm.played = True
        events.append({"kind": "play", "seat": seat, "card": c, "lead": not self.play.cur})
        trick = self.play.play(seat, c)
        self._report(before, events, trick)

    def _report(self, before: list[int], events: list[Event], trick: Trick | None) -> None:
        if trick is not None:
            events.append(
                {"kind": "trick", "winner": trick.winner, "idx": trick.idx, "plays": [list(p) for p in trick.plays]}
            )
        for i, (owner, task) in enumerate(self.play.entries):
            if self.play.state[i] != before[i]:
                events.append(
                    {
                        "kind": "task",
                        "task": task.id,
                        "seat": owner,
                        "status": "done" if self.play.state[i] == DONE else "fail",
                    }
                )
        if self.play.verdict is not None:
            self._finish(events)

    def _finish(self, events: list[Event]) -> None:
        pl = self.play
        self.phase = OVER
        self.result = {
            "won": pl.verdict == "won",
            "reason": pl.reason,
            "failed": None if pl.failed is None else {"seat": pl.failed[0], "task": pl.failed[1]},
        }
        events.append({"kind": "end", **self.result})

    def fail(self, reason: str) -> list[Event]:
        """End the mission as lost from outside (the clock ran out, or the table gave up)."""
        if self.phase == OVER:
            return []
        self.play._lose("outside", reason)
        events: list[Event] = []
        self._finish(events)
        self.log.extend(events)
        return events

    # ------------------------------------------------------------------ what is whose to do
    def waiting_for(self) -> list[int]:
        """The seats that have something to decide right now (to highlight, and for bots to act)."""
        if self.phase == ASSIGN:
            sel = self.sel
            if sel.mode == "round":
                return [self._turn_seat()]
            if sel.mode == "volunteers":
                s = self._current_asked()
                return [] if s is None else [s]
            if sel.mode == "captain_all":
                return [sel.offer] if sel.offer is not None else [self.captain]
            if sel.mode == "all_one":
                return [s for s in range(self.n) if s not in sel.votes]
            return [s for s in self._confirmers() if s not in sel.confirmed] or []
        if self.phase == DISTRESS:
            return [s for s in range(self.n) if s not in self.distress_votes]
        if self.phase == PASS:
            return [s for s in range(self.n) if s not in self.passing]
        if self.phase == PREP:
            return [s for s in range(self.n) if s not in self.ready]
        if self.phase == PLAY:
            return [self.play.current]
        return []

    # ------------------------------------------------------------------ views
    def view(self, seat: int | None) -> dict[str, Any]:
        """Everything `seat` may know (None: a spectator). A copy: nothing in it points into the game."""
        pl, x = self.play, self.ctx
        hand = list(self.hands[seat]) if seat is not None else []
        comms = []
        for cm in self.comms:
            pos = cm.pos if (self.comm_mode != ms.CURRENTS or cm.seat == seat) else None
            comms.append({"seat": cm.seat, "card": cm.card, "pos": pos, "trick": cm.trick, "played": cm.played})
        tasks = []
        for t in self.tasks:
            row: dict[str, Any] = {"id": t.id, "owner": self.owner[t.id], "status": 0}
            if t.prediction and self.owner[t.id] is not None and t.id in x.pred:
                row["x"] = x.pred[t.id] if (t.prediction == "open" or self.owner[t.id] == seat) else "set"
            tasks.append(row)
        for i, (_owner, t) in enumerate(pl.entries):
            for row in tasks:
                if row["id"] == t.id:
                    row["status"] = pl.state[i]
        sel = self.sel
        sel_view: dict[str, Any] = {"mode": sel.mode}
        if self.phase == ASSIGN:
            if sel.mode == "round":
                cur = self._turn_seat()
                sel_view.update(
                    turn=cur,
                    can_pass=self._pass_allowed(),
                    takeable=[t.id for t in self._takeable(cur)],
                    hardest=self.mission.select == ms.HARDEST and cur == self.captain and sel.turn == 0,
                )
            elif sel.mode == "volunteers":
                sel_view.update(asked=sel.asked, ask_i=sel.ask_i, yes=list(sel.yes), need=self.mission.volunteers)
            elif sel.mode == "free":
                sel_view.update(
                    allowed=sel.allowed, confirmed=sorted(sel.confirmed), pair=self.mission.select == ms.VOLUNTEERS
                )
            elif sel.mode == "all_one":
                sel_view.update(votes={str(k): v for k, v in sel.votes.items()})
            elif sel.mode == "captain_all":
                sel_view.update(offer=sel.offer)
        cur_trick = {"plays": [list(p) for p in pl.cur], "idx": len(x.tricks)}
        legal_now = pl.legal(seat) if (seat is not None and self.phase == PLAY and pl.current == seat) else []
        distress = {
            "active": self.distress_active,
            "direction": self.direction,
            "votes": {str(k): v for k, v in self.distress_votes.items()},
            "passed": sorted(self.passing),
            "chosen": self.passing.get(seat) if seat is not None else None,
        }
        comm_info: dict[str, Any] = {
            "mode": self.comm_mode,
            "terrain": self.terrain,
            "open": self.comm_open(),
            "left": [self.comm_left(s) for s in range(self.n)],
            "pool": self.pool,
            "prep_only": self.holds_comm_only_in_prep,
            "from_trick": self.mission.comm_from_trick,
        }
        if seat is not None:
            comm_info["options"] = [[c, p] for c, p in self.comm_options(seat)] if self.can_comm(seat) else []
        return {
            "n": self.n,
            "T": self.T,
            "phase": self.phase,
            "captain": self.captain,
            "mission": self.mission.number,
            "timed": self.timed,
            "seconds": self.seconds,
            "difficulty": self.difficulty,
            "tasks": tasks,
            "sel": sel_view,
            "distress": distress,
            "comm": comm_info,
            "comms": comms,
            "ready": sorted(self.ready),
            "auto": sorted(self.auto),
            "waiting": self.waiting_for(),
            "hand": hand,
            "sizes": [len(h) for h in self.hands],
            "tricks": [{"idx": tr.idx, "plays": [list(p) for p in tr.plays], "winner": tr.winner} for tr in x.tricks],
            "trick": cur_trick,
            "current": pl.current if self.phase == PLAY else None,
            "legal": legal_now,
            "won": [len(w) for w in x.won_idx],
            "result": self.result,
        }

    def event_for(self, ev: Event, seat: int | None) -> Event | None:
        """The event as `seat` may see it (None: they must not see it at all)."""
        only = ev.get("only")
        if only is not None and seat not in only:
            return None
        if ev["kind"] == "comm" and self.comm_mode == ms.CURRENTS and ev["seat"] != seat:
            return {**ev, "pos": None}
        if "only" in ev:
            return {k: v for k, v in ev.items() if k != "only"}
        return ev

    # ------------------------------------------------------------------ invariants
    def check(self) -> None:
        """Cards are conserved and every hand size is right; raises AssertionError otherwise."""
        pl = self.play
        in_hands = [c for h in self.hands for c in h]
        played = [c for tr in self.ctx.tricks for c in tr.cards] + [c for _, c in pl.cur]
        everything = sorted(in_hands + played)
        assert everything == list(range(40)), "cards are not conserved"
        assert set(self.ctx.unplayed) == set(in_hands), "the unplayed set is out of date"
        for s in range(self.n):
            won = {c for i in self.ctx.won_idx[s] for c in self.ctx.tricks[i].cards}
            assert won == self.ctx.won_cards[s]
        assert len(self.ctx.tricks) <= self.T
        for t in self.tasks:
            holder = self.owner[t.id]
            if t.no_captain and holder is not None:
                assert holder != self.captain, "the captain holds a task they may not take"


__all__ = [
    "ASSIGN",
    "DISTRESS",
    "OVER",
    "PASS",
    "PLAY",
    "PREP",
    "Attempt",
    "Comm",
    "IllegalMove",
    "Play",
    "card_name",
    "clash",
    "comm_position",
    "deal",
]
