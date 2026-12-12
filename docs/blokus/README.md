# Blokus

The territory game of 21 polyominoes per colour, in the browser: four players, two teams of two, two players with two
colours each, three players sharing the fourth colour, or alone with one of the six brainteasers of the rulebook. Empty seats
are filled by the Tactician, a strong bot.

![A game in progress](screenshot.png)

- **Every way to play of the rulebook**, picked by the number of seats: 4 (alone, or two teams with the *Two teams* switch),
  3 (the shared colour is played in turn and not scored), 2 (two colours each, scored together) and 1 (a brainteaser:
  all 84 pieces on 20 × 20, also biggest-first; the 20 four-square pieces in 8 × 10; the 48 five-square pieces in 15 × 16;
  the last two also with same-colour pieces kept apart). Rules and readings: [src/blokus/CLAUDE.md](../../src/blokus/CLAUDE.md).
- **Easy to place**: pick a piece, move over the board and a ghost shows it (green-grey when legal, red when not, and it says
  why); click to place. R turns, F flips, Esc puts it back; on a phone drag on the board and press *Place*. The tray shows every
  colour's remaining pieces. As in the box you find your own corners; the host can switch on *Helpers for everybody* in the
  lobby (off by default): dots where the next piece may start and pieces that fit nowhere dimmed.
- **One strong bot**: the Tactician weighs room (the squares each colour could still cover), blocks the others and looks at their answers.
- **Calm animation**: pieces pop in block by block with a ring and a soft click, a blocked colour is announced, nothing moves
  while the table waits for you. Sound is synthesised.
