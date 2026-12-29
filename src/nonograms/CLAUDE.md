# Nonograms — project map

Goal: solve nonograms alone, side by side with friends. No seats, turns or bots. Black and white puzzles only, medium and big.
The root `CLAUDE.md` rules apply. What the player can do: [docs/nonograms/README.md](../../docs/nonograms/README.md).

## Layout (never import "upwards")

```
nonograms/game/     pure Python, no I/O except reading the shipped puzzles once
  lines.py          clue_of, solve_line (what is certain in one line), solve_grid (whole puzzle, counts rounds)
  puzzles.py        Puzzle, puzzles(): every .non file by id "<folder>-<file>", smallest first
  board.py          Board: one player's sheet (edit, solved, mistakes, hint), IllegalMove
nonograms/puzzles/  the .non files, levels.json, licences (README.md: read it before adding or moving a file)
nonograms/web/      store.py (progress files) · room.py (desks, clock, protocol) · spec.py
  static/           app.js (connection, list, panel) · board.js (canvas, pointer, undo) · style.css
```

## Commands

- Tests: `uv run pytest tests/nonograms` · browser: `uv run python scripts/nonograms/ui_check.py`
- See the UI: `uv run python scripts/nonograms/demo.py --stage lobby|new|play|over [--puzzle ID] [--serve]`
- Our own pictures: `scripts/nonograms/draw.py --sheet out.png --write`, then `scripts/nonograms/levels.py` (also after adding files)

## Invariants

- **Every puzzle is solvable line by line**, no guessing (a test proves it). Levels are the solver's rounds: ≤7 Easy, ≤13 Fair.
- **The solution stays on the server** until that player has solved the puzzle. `Check` returns a count, and the cells only
  when asked with `show`; `Hint` returns a line and a number, never cells.
- A sheet stores only what the player did. The crosses of a finished line and the crossed-off numbers are **derived** (in
  `board.js` for display, in `Board.hint` for the hint), so they vanish when the line changes. `marks` holds only numbers
  crossed or un-crossed by hand.
- The client shows edits at once and keeps each until its `ack`; after a reconnect it lays them over the server's sheet and
  sends them again. Edits set values, so repeating one is harmless. A refused edit is answered with the real sheet.
- One `Player` object per token (`Store.player`), shared by all rooms. File names are hashes: never write a token to disk.
- `Room.status` is "lobby" while the **host** is at the list: that is when the leader may offer another game.
- The clock runs only while the puzzle is open, unsolved, connected and the tab is visible.

## Owner's decisions about the controls

1–4 pick filled, cancel, white, dot. Pressing the active key again flips to the dot and back; the UI doesn't say so. Pressing a
cell with the tool it already has cleans it. The live number is the whole filled run, old cells included. Wheel zooms at the
pointer. Right button: cancel on the grid, sum + count − 1 on the numbers.
