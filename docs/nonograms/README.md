# Nonograms

Picture logic puzzles, black ink on old paper: the numbers beside each row and column say how long its runs of filled cells are;
fill the right ones and a picture appears. Solo: everyone in the room solves their own puzzle, and the list shows what the
others are working on.

![A puzzle in progress](screenshot.png)

- **53 puzzles**, 14×25 to 75×50, all solvable by logic alone: 22 drawn for this project and 31 from the open Nonogram Database.
  Sources and licences: [src/nonograms/puzzles/README.md](../../src/nonograms/puzzles/README.md).
- **The list** marks finished puzzles as done with their picture and time, shows how far you got with the started ones, filters by
  size and opens a random one.
- **Four tools**: `1` filled, `2` cancel, `3` white, `4` dot (a mark for yourself). Pressing a cell again with the tool it already
  has cleans it. Hold and drag for a line: the number shows its length, together with the filled cells it touches. The right
  button always cancels, `Esc` calls a line off.
- **Dots**: `Q` clears them all, `W` turns them into filled cells.
- **Numbers**: click (or hold and drag) to cross them off. Hold the right button over several to see the space they need:
  `20 5 5 3 1` is 20+5+5+3+1 and four gaps, 38. A finished line crosses off its numbers and cancels its other cells by itself.
- **Help**: `H` names a line where something is certain, `C` counts your mistakes (again: shows them), `Z`/`Y` undo and redo.
- **Zoom** with the wheel, `+` and `−`; move with the middle button, the arrow keys or Shift + wheel.
- **Saved** on the server in `nonograms_progress/` (one file per player, `bg serve --nonograms-progress` to move it), so puzzles
  wait for you after the room is closed.

Rules for changing the code: [src/nonograms/CLAUDE.md](../../src/nonograms/CLAUDE.md).
