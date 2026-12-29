"""Measure every puzzle's difficulty with the line solver and write src/nonograms/puzzles/levels.json.

    uv run python scripts/nonograms/levels.py

Fails if a puzzle can't be solved by logic alone. Run it after adding or changing puzzles.
"""

from __future__ import annotations

import json

from nonograms.game.lines import solve_grid
from nonograms.game.puzzles import FOLDER, puzzles

levels = {}
for p in puzzles().values():
    grid, rounds = solve_grid(p.rows, p.cols)
    assert [v for row in grid for v in row] == list(p.solution), f"{p.id} ({p.title}) needs guessing"
    levels[p.id] = rounds
(FOLDER / "levels.json").write_text(json.dumps(dict(sorted(levels.items())), indent=1) + "\n")
print(f"{len(levels)} puzzles")
