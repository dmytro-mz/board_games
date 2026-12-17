"""The logbook: the 32 missions of the story and the endless epilogue missions from 33 on.

A mission is a difficulty (the total of the task cards drawn, or none: the mission's own rule is the whole task), a
way of communicating, a way of dividing the tasks and sometimes one special rule. The real-time missions 14, 15, 16
and 26 are played against a clock or, without one, under the printed alternative (`timed` is the clock version).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

# How the crew communicates (the sonar token)
NORMAL, CURRENTS, RAPTURE, NONE, UNFAMILIAR = "normal", "currents", "rapture", "none", "unfamiliar"
# How the tasks are divided
ROUND = "round"  # clockwise from the captain, one card at a time
FREE = "free"  # talk it over: free selection of tasks
ALL_ONE = "all_one"  # the crew decides together who takes every task
CAPTAIN_ALL = "captain_all"  # the captain takes every task, or hands them to a willing crew member
HARDEST = "hardest"  # the captain's first pick is the displayed task of the highest difficulty
SKIP_CAPTAIN = "skip_captain"  # the captain never selects a task
VOLUNTEERS = "volunteers"  # one or two volunteers, asked once each, take every task

EPILOGUE_FROM = 33
LAST_STORY = 32


@dataclass(frozen=True)
class Clock:
    """The real-time version of a mission."""

    difficulty: int | None
    comm: str
    seconds: int


@dataclass(frozen=True)
class Mission:
    number: int
    difficulty: int | None  # None: no task cards
    comm: str = NORMAL
    select: str = ROUND
    volunteers: int = 0
    rule: str = ""  # the mission's own rule, see `RULES`
    fixed: tuple[int, ...] = ()  # task cards that are set for this mission (32)
    timed: Clock | None = None
    comm_from_trick: int = 0  # communication is allowed only before this trick (0-based)
    count_attempts: bool = True

    def setup(self, timed: bool) -> tuple[int | None, str, int | None]:
        """(difficulty, communication, seconds) for this way of playing the mission."""
        if timed and self.timed is not None:
            return self.timed.difficulty, self.timed.comm, self.timed.seconds
        return self.difficulty, self.comm, None

    @property
    def epilogue(self) -> bool:
        return self.number >= EPILOGUE_FROM

    def public(self) -> dict[str, Any]:
        return {
            "number": self.number,
            "difficulty": self.difficulty,
            "comm": self.comm,
            "select": self.select,
            "volunteers": self.volunteers,
            "rule": self.rule,
            "fixed": list(self.fixed),
            "timed": None
            if self.timed is None
            else {"difficulty": self.timed.difficulty, "comm": self.timed.comm, "seconds": self.timed.seconds},
            "comm_from_trick": self.comm_from_trick,
            "count_attempts": self.count_attempts,
            "epilogue": self.epilogue,
            "text": describe(self),
        }


# Mission rules (our own words; the printed rule is the same)
RULES = {
    "nines": "At no point may a crew member have won two more 9s than any other crew member.",
    "ones": "At no point may a crew member have won two more 1s than any other crew member.",
    "no_lead": "No trick may be opened with a pink card or a submarine.",
    "first_ahead": (
        "Whoever wins the first trick must always have won more tricks than any other crew member. "
        "No communication until just before the second trick."
    ),
    "yellow5": "The yellow 5 must be the very last card played: the final card of the final trick.",
}

SELECT_TEXT = {
    FREE: "Free selection: talk it over and share the tasks as you like, but never name your cards.",
    ALL_ONE: "All tasks go to one crew member, chosen together. Say nothing about your cards.",
    CAPTAIN_ALL: (
        "The captain takes every task, or hands them to a willing crew member. "
        "If handed over, all communication must happen before the first trick."
    ),
    HARDEST: "The captain's first pick is the displayed task with the highest difficulty.",
    SKIP_CAPTAIN: "The captain never selects a task and so receives none.",
}


def describe(m: Mission) -> str:
    parts: list[str] = []
    if m.rule:
        parts.append(RULES[m.rule])
    if m.select == VOLUNTEERS:
        who = "One crew member is" if m.volunteers == 1 else "Two crew members are"
        parts.append(f"{who} wanted: the captain asks each in turn, once, and a Yes takes the tasks.")
    elif m.select in SELECT_TEXT:
        parts.append(SELECT_TEXT[m.select])
    if m.timed is not None:
        parts.append(f"Real time: {m.timed.seconds // 60}:{m.timed.seconds % 60:02d} to finish the tasks.")
    if m.epilogue:
        parts.append("Attempts are not counted any more; only the distress signal is noted.")
    return " ".join(parts)


def _build() -> dict[int, Mission]:
    ms: list[Mission] = [
        Mission(1, 1),
        Mission(2, 2),
        Mission(3, 3),
        Mission(4, 4),
        Mission(5, 5),
        Mission(6, 5, select=ALL_ONE),
        Mission(7, 6),
        Mission(8, None, rule="nines"),
        Mission(9, 7, comm=CURRENTS),
        Mission(10, 4, select=CAPTAIN_ALL),
        Mission(11, 8, comm=RAPTURE),
        Mission(12, None, rule="no_lead"),
        Mission(13, 5, select=CAPTAIN_ALL),
        Mission(14, 6, comm=CURRENTS, select=VOLUNTEERS, volunteers=1, timed=Clock(6, NORMAL, 210)),
        Mission(15, 6, comm=RAPTURE, select=VOLUNTEERS, volunteers=1, timed=Clock(6, NORMAL, 180)),
        Mission(16, 6, comm=NONE, select=VOLUNTEERS, volunteers=1, timed=Clock(6, NORMAL, 150)),
        Mission(17, 9, select=FREE),
        Mission(18, 9),
        Mission(19, 9, select=HARDEST),
        Mission(20, 10, comm=UNFAMILIAR),
        Mission(21, None, comm=UNFAMILIAR, rule="ones"),
        Mission(22, 11, comm=UNFAMILIAR),
        Mission(23, None, comm=UNFAMILIAR, rule="first_ahead", comm_from_trick=1),
        Mission(24, 12, comm=UNFAMILIAR),
        Mission(25, 12, comm=UNFAMILIAR, select=SKIP_CAPTAIN),
        Mission(26, 12, comm=UNFAMILIAR, select=VOLUNTEERS, volunteers=2, timed=Clock(10, UNFAMILIAR, 300)),
        Mission(27, None, comm=UNFAMILIAR, rule="yellow5"),
        Mission(28, 14, select=FREE),
        Mission(29, 15, select=FREE),
        Mission(30, 16, select=FREE),
        Mission(31, 17, select=FREE),
        Mission(32, None, fixed=(74, 88, 85, 80)),
    ]
    return {m.number: m for m in ms}


MISSIONS: dict[int, Mission] = _build()


def mission(number: int) -> Mission:
    """Mission `number`: 1-32 are printed; from 33 the difficulty starts at 18 and rises by one each time."""
    if number in MISSIONS:
        return MISSIONS[number]
    if number >= EPILOGUE_FROM:
        return Mission(number, 18 + number - EPILOGUE_FROM, select=FREE, count_attempts=False)
    raise ValueError(f"no mission {number}")
