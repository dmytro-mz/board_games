# Cascadia

Cascadia in the browser, for 1–4 players with bots for empty seats: draft habitat tiles and wildlife tokens and
build the most harmonious corner of the Pacific Northwest.

![A game in progress](screenshot.png)

- **The rulebook's game**: the 85 habitat tiles (25 keystones) and 5 starter tiles exactly as in the box, the 20
  wildlife scoring cards (A–D for bear, elk, salmon, hawk and fox; pick them per animal or at random), habitat
  corridors and majorities, Nature Tokens (take any tile + any token, or wipe tokens), automatic and optional wipes
  of three or four equal tokens, the solo game with its rating chart, and the Family card. Every scoring card is
  drawn like the printed ones: little hex formations next to their points (or, for the cards that count what
  stands around an animal or along a line of sight, an example board), plus a line of text.
- **Three bots**: Forager, Ranger and Biologist see only what a human sees.
- **Clear and calm**: terrain textures run on across neighbouring tiles; placing shows a ghost tile you turn (R, ↻,
  or click it), matching edges light up, tokens are placed on ringed tiles, and hovering a habitat in the score pad
  lights its biggest corridor. The score pad keeps a live total for everyone. Until you press Place, **Change pick**
  puts the pair back in the middle (the rulebook never calls a pick final); a spent Nature Token comes back.
- **Smooth animations**: the pair flies to your hand, the tile settles, the token pops, the middle refills from the
  stack and the bag, wipes shake the tokens out; every state waits for the animation before it.

All tiles as drawn by the game (`uv run python scripts/cascadia/gallery.py`):

![All tiles](tiles.png)

Readings of the rulebook where its card images leave room are in [src/cascadia/CLAUDE.md](../../src/cascadia/CLAUDE.md).
