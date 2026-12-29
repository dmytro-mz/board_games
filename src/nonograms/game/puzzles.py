"""The puzzles we ship: parsed once from `nonograms/puzzles/<folder>/*.non` (sources and licences: README there)."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from functools import cached_property, lru_cache
from pathlib import Path

from nonograms.game.lines import Clue, clue_of

FOLDER = Path(__file__).parents[1] / "puzzles"


@dataclass(frozen=True)
class Puzzle:
    id: str
    title: str
    author: str
    license: str
    width: int
    height: int
    solution: bytes  # 1 = filled, row by row. Never sent to a player who hasn't solved it.
    rounds: int  # passes over all lines a pure line solver needs

    @cached_property
    def rows(self) -> tuple[Clue, ...]:
        w = self.width
        return tuple(clue_of(self.solution[y * w : y * w + w]) for y in range(self.height))

    @cached_property
    def cols(self) -> tuple[Clue, ...]:
        return tuple(clue_of(self.solution[x :: self.width]) for x in range(self.width))

    @property
    def size(self) -> str:
        longest = max(self.width, self.height)
        return "Medium" if longest <= 30 else "Big" if longest <= 45 else "Huge"

    @property
    def level(self) -> str:
        return "Easy" if self.rounds <= 7 else "Fair" if self.rounds <= 13 else "Hard"

    def public(self) -> dict[str, object]:
        """What every player may know (no solution)."""
        return {
            "id": self.id,
            "title": self.title,
            "author": self.author,
            "license": self.license,
            "w": self.width,
            "h": self.height,
            "rows": self.rows,
            "cols": self.cols,
            "size": self.size,
            "level": self.level,
        }


def parse(text: str, puzzle_id: str, rounds: int = 0) -> Puzzle:
    def key(name: str) -> str:
        found = re.search(rf'^{name}\s+"?([^"\n]*)', text, re.M)
        return found[1].strip() if found else ""

    width, height = int(key("width")), int(key("height"))
    solution = bytes(int(c) for c in key("goal"))
    if len(solution) != width * height:
        raise ValueError(f"{puzzle_id}: {len(solution)} cells instead of {width}×{height}")
    title = "Meaning of Life" if key("title").startswith("Meaning of life") else key("title")
    author = re.sub(r"\s*<.*", "", key("by"))  # the files carry e-mail addresses
    return Puzzle(puzzle_id, title, author, key("license"), width, height, solution, rounds)


@lru_cache(maxsize=1)
def puzzles() -> dict[str, Puzzle]:
    """Every puzzle by id, smallest first."""
    levels = json.loads((FOLDER / "levels.json").read_text()) if (FOLDER / "levels.json").exists() else {}
    found = []
    for path in sorted(FOLDER.glob("*/*.non")):
        puzzle_id = f"{path.parent.name}-{path.stem}"
        found.append(parse(path.read_text(encoding="utf-8"), puzzle_id, levels.get(puzzle_id, 0)))
    found.sort(key=lambda p: (p.width * p.height, p.rounds, p.id))
    return {p.id: p for p in found}
