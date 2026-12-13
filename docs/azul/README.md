# Azul

The tile-drafting game by Michael Kiesling, in the browser for two to four players. Empty seats are filled by the
Mosaicist, a strong bot.

![A game in progress](screenshot.png)

- **The rulebook, both sides of the boards**: factory displays, the centre with the first-player marker, pattern lines, the floor
  line (−1 −1 −2 −2 −2 −3 −3), wall-tiling with adjacency scoring, and the end-of-game bonuses (rows +2, columns +7, colours +10).
  The *Free wall* switch in the lobby plays the grey side of the boards (you choose the wall space of every finished line).
  Rules and readings: [src/azul/CLAUDE.md](../../src/azul/CLAUDE.md).
- **The tiles look like the printed ones**: plain cobalt blue and tomato red, amber with the red filigree, black with turquoise
  rosettes, and the turquoise-framed white tile with the eight-pointed star; glossy, with a rounded edge. Our own SVG.
- **Easy to play**: click a tile and all tiles of its colour are picked up (the rest of a factory goes to the centre); the pattern
  lines that can take them light up and show a preview, then one click places them (or keys 1–5 / F). Click another player's board to
  look at it closely.
- **One strong bot**: the Mosaicist plays out the rest of the round in its head (what it takes, what you would take next, how every wall
  looks after the tiling) and in the last rounds counts every point.
- **Every phase is animated and paced**: tiles fly from the factory to the line, the rest slides to the centre, the walls fill line by
  line for all players at once with the points popping up, the floors empty, the bag deals the next round. Sound is synthesised;
  nothing moves while the table waits for you.
