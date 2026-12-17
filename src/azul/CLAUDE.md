# Azul — project map

Goal: Azul (Michael Kiesling, Plan B Games 2017) in the browser for 2–4 players with a strong bot for empty seats,
following the owner's rulebook (`EN-Azul-Rules-2017-07-04.pdf`): the coloured side of the boards and the grey-side
variant. All art (the five tiles, the marker, the factory displays, the boards) is our own SVG, drawn to look like the
printed tiles. The root `CLAUDE.md` rules apply too.

## Layout and dependency direction (never import "upwards")

```
azul/game/engine.py   rules engine, pure Python, seeded randomness only for the bag            (lowest layer)
azul/bots/            sim.py (a fast immutable copy of a position for search) · mosaicist.py (the strong bot)
                      baseline.py (random, greedy: yardsticks, not in the lobby) · __init__ (REGISTRY)
azul/runner.py        play_game(bots, seed)       azul/cli.py  `bg azul eval -a mosaicist,greedy -n 60`
azul/web/             room.py (sync table, bots via plan()/think) · spec.py (tile + backend) · static/ (client)
```

## Commands

- Tests: `uv run pytest tests/azul -n 8`
- Bot strength: `uv run bg azul eval -a mosaicist,greedy,greedy -n 60 [--free]` (random and greedy are yardsticks)
- See the UI: `uv run python scripts/azul/demo.py --stage lobby|pick|line|tiling|over [--players 3] [--free] [--size 390x844] --out x.png`
- Click through a whole game in Chrome: `uv run python scripts/azul/ui_check.py [--players 3] [--free] [--motion] [--shots] [--size 390x844]`
  (`--motion` plays with animations and fails if a tile stays invisible after they end)
- Film an animation: `uv run python scripts/azul/frames.py --what deal|take|tiling|refill` → `shots/azul/frames/`
- Draw the tiles large: `uv run python scripts/azul/gallery.py` → `shots/azul/tiles.png`

## Rules engine (rules that are easy to get wrong)

- Tiles are the integers 0..4 = blue, yellow, red, black, white (20 each, 100 in all); `FIRST` (5) is the first-player marker.
  Coloured wall: row r, column c holds colour `(c − r) mod 5` (row 0 is blue, yellow, red, black, white; every row moves one space right).
- Setup: 5 / 7 / 9 factory displays for 2 / 3 / 4 players, four tiles each; seat 0 starts round one (the lobby can shuffle).
- A turn is one atomic action `{"type":"take","source":<factory index>|"center","color":c,"line":0..4|"floor"}`: all tiles of that colour
  from that source; a factory's other tiles go to the centre; the first take from the centre also takes the marker, which lands on the
  leftmost free floor space *before* any overflow tiles; the line fills from the right, the excess falls on the floor (beyond the
  seventh space into the lid). A line needs to be empty or of that colour, not full, and the wall row must not hold the colour.
  The marker is taken even when the floor is full (it just costs nothing more).
- The engine walks the round one `advance()` at a time, each a snapshot the browsers animate: `offer` → `tiling` (complete lines, top to
  bottom, rightmost tile to the wall, the other tiles to the lid; scored at once) → `floor` (−1 −1 −2 −2 −2 −3 −3, never below 0; the
  marker's holder starts the next round, otherwise the same player) → `refill` (bag, then the lid shuffled back in; a short bag leaves
  some factories short) or, if somebody completed a row, `bonus` (+2 per row, +7 per column, +10 per colour) → `over`.
- Scoring a laid tile: alone 1; else the length of its row run (if > 1) plus the length of its column run (if > 1).
- Ties: more complete rows; still tied → shared victory (`result["winners"]` has several seats).
- Free wall (grey side, lobby setting): the tile of a finished line goes to any free space of its row such that no colour appears twice in a
  column; the player chooses (`{"type":"wall","col":c}`, simultaneous: every player's line waits in `pending` until chosen; a choice with a single
  space is made by the engine). Same pick rule (row without the colour).

## Readings and facts the owner should know (ask before changing)

- Free wall, two gaps in the rulebook: (1) a line may only be chosen if its colour still has a space in that wall row *and* column rule
  (`can_fill`); (2) in the rare chain where an earlier line of the same round takes the last space, the tiles of that line go to the lid
  (`lost` event, no points) instead of the game getting stuck.
- When the bag and the lid are both empty the factories are filled as far as the tiles go (rulebook).
- The marker is not a tile in the lid; it travels with its holder (`next_start`) until the refill puts it back in the centre.
- Players sit in seat order clockwise; first player of round one is seat 0 (the rulebook: whoever last visited Portugal).

## Invariants (tested, `Game.check`)

Per colour, 20 tiles are conserved between bag, lid, factories, centre, pattern lines, walls and floors; the marker is in one place; pattern lines hold one
colour and never more than their size, never a colour their wall row already has; coloured-side tiles stand on their own space, grey-side
columns never repeat a colour; floors hold ≤ 7. `Game.step` raises `IllegalMove` and leaves the state untouched. `legal_actions` equals what `step`
accepts (tested exhaustively on random positions). The bot's search copy (`bots/sim.py`) is replayed against the engine round by round.

## The Mosaicist (the one bot)

Within a round Azul has no hidden information, so the bot searches the picks that remain: its own, then what the others would take, as deep as
its node budget allows (the whole round when ≤ 10 moves are left), with a beam at each ply (best 16, 8, 6, 4, 3 by a static value). A position is valued by
what each player would have if all complete lines were tiled now and the floors paid (exact adjacency scoring), plus the shape of the wall
(progress towards rows, columns and colours, weighted by their bonuses), plus a small credit for unfinished lines (scaled by the chance
that the tiles they still need are on the table). A round that ends inside the search is resolved exactly, the end of the game with its
bonuses included. With 3–4 players each player maximises their value minus that of their best rival (`rival` = 1: it tested better than weighing the average rival), with two it is minimax. On the grey
side it also chooses the wall space. ~0.1–0.4 s a move in a worker thread (`Table.think`); the autopilot (timer, absent player) is the same bot.
Strength (`bg azul eval`, seats rotated): 2 players, Mosaicist 57–4 against its own earlier, shallower version (finish credit 1.0, depth 4) and far ahead of
the one-pick greedy bot (which itself uses the same valuation and wins every game against random); with three or four players it wins about half and 40 % of
its games against two or three of those greedy bots (a third / a quarter by chance). What was tuned: how little an unfinished line is worth (0.25), the depth and the beams.

## Web

- `Room` follows `boardgames.table.Table`, driven by `plan()`: bot picks, the automatic phases (`needs_advance`: tiling, floors, refill, bonuses),
  human timeouts. After each event the next step waits for the browsers' animation time (`event_seconds` = `eventMs` in `state.js`).
- A snapshot is public (`game.snapshot()`: only the bag's *order* is hidden, it sends the count) plus `me` for the player who must act:
  `legal` = {source → {colour → [pattern lines]}} (the floor is always legal) or, on the grey side, `choice` = {row, colour, cols}.
  The client lights lines from these and never decides legality.
- Client (vanilla ES modules): `state.js` (S, `eventMs`), `tiles.js` (the SVG sprite: five tiles, marker, bag; every tile is a `<use>`),
  `board.js` (pattern lines, wall, floor, score; picking and placing), `offer.js` (factory ring, centre, bag, lid), `table.js` (rail of the
  other boards, status, my board, dock), `anim.js` (flights), `lobby.js`, `final.js`, `rules.js`, `sound.js`, `app.js`.
- Animations: a state is rendered first; tiles that arrive are listed in `S.hold` (their `data-slot` keys) and stay invisible until their flight lands
  (`holdsFor`/`runEvents`). Rects of everything with a `data-slot` are captured *before* the new state is rendered. Each snapshot has few
  event kinds (`take`; `tile`s of all players at once, line by line; `floor`; `refill`; `bonus`), so the flights are simple. Nothing loops;
  the only looping animations are opacity pulses on lit lines and the player on turn.
- The board size comes from container query units (`--t = 100cqw / 12.5`): the same markup is the big board and the small boards in the rail.
- Input: click a tile (all tiles of its colour in that factory/centre are picked), then a lit pattern line (keys 1–5) or the floor (F); Esc puts the
  tiles back. Clicking another player's board in the rail shows it large (↩ to return; it is my board again on my turn).
