# The puzzles and where they come from

All files are in Steve Simpson's `.non` format, one picture each, black and white. `levels.json` holds the measured
difficulty (`scripts/nonograms/levels.py`). The rest of this repository is MIT; **the folders below keep their own licences.**

| Folder | Author | Licence | Source |
|---|---|---|---|
| `original/` | drawn for this project (`scripts/nonograms/draw.py`) | MIT, like the repository | – |
| `webpbn/` | Jan Wolter | CC BY 3.0, <https://creativecommons.org/licenses/by/3.0/> | webpbn.com puzzles 6, 16, 21, 529 |
| `gnonograms/` | Frederico Vera | CC BY-SA 4.0, <https://creativecommons.org/licenses/by-sa/4.0/> | the `gnonograms` program |
| `qnonograms/` | Alexander Meshcheryakov | GPL-2.0 (`qnonograms/COPYING`), see below | the `qnonograms` program |

The last three were taken unchanged from the Nonogram Database (<https://github.com/Sprunth/nonogram-db>, a fork of
`mikix/nonogram-db`), which only collects freely distributable puzzles.

**`qnonograms/`: the licence is the database's reading, not an explicit grant.** Its notes say that the author's puzzle
collections carried no licence information of their own and that it *assumed* they share the licence of the `qnonograms`
program. Deleting the folder (and its lines in `levels.json`) removes them from the game; nothing else depends on it.

Left out on purpose: company and project logos, and puzzles smaller than 14 cells.
