# Carcassonne

The base game in the browser, for 2–5 players with a bot for empty seats: lay tiles to grow roads, cities and
monasteries around the walled town and send your followers to claim them.

![A game in progress](screenshot.png)

- **The rule book's game**: the 72 tiles (24 kinds, the starting tile included), 7 followers each, followers as
  knights, thieves, monks and farmers, scoring of completed roads, cities (pennants!) and monasteries as the tile
  completes them, the final scoring of what is unfinished, and the farms (3 points per completed city a farm
  supplies, most farmers take it, ties share). A follower may be sent to a feature the tile completes this turn and
  comes home at once. A tile that fits nowhere goes back into the box.
- **One bot**: the Seneschal looks at every legal spot, turn and follower, values what it scores now plus what the
  features it holds are likely to be worth with the tiles that are left, and weighs what it leaves the others. It sees
  only what a human sees: the table and which tiles remain, never their order.
- **Clear to play**: click a glowing place, turn the tile (R / E, the buttons or a click on it), click a marker on the
  tile to send a follower (or none), press Place (Enter). What a move completes lights up with its points. The tile
  guide shows how many of each kind are still in the stack.

All tiles as drawn by the game (original art, drawn in code from the tile data):

![All tiles](tiles.png)

How the engine and the client work, and the readings of the rule book, are in
[src/carcassonne/CLAUDE.md](../../src/carcassonne/CLAUDE.md).
