# Carcassonne — project map

Goal: the base game of Carcassonne in the browser for 2–5 players, with a bot for empty seats. Rules from the owner's
rule book PDF (the original 2000/2008 booklet, farmers included), the tile list from the distribution sheet. All art
(tiles, followers, shields) is our own SVG, drawn in code from the tile data, never copied from the published game.
The root `CLAUDE.md` rules apply too.

## Layout and dependency direction (never import "upwards")

```
carcassonne/game/   rules engine, pure Python, no I/O                                          (lowest layer)
  tiles.py          the 24 tile kinds A–X (pieces, half edges, follower spots), rotation helpers
  engine.py         Game (step / play / plan / placements / legal_moves / check / clone / view)
carcassonne/bots/   seneschal.py (the bot + the baselines random/greedy) · __init__ (REGISTRY: seneschal)
carcassonne/runner.py play_game(bots, seed)            carcassonne/cli.py  `bg carcassonne eval -a seneschal,greedy -n 200`
carcassonne/web/    room.py (sync table, bots via plan()/think) · spec.py (tile + backend) · static/ (client)
```

## Commands

- Tests: `uv run pytest tests/carcassonne -n 8`
- Bot strength: `uv run bg carcassonne eval -a seneschal,greedy,random -n 200` (2–5 keys; baselines are not in the lobby)
- See the UI: `uv run python scripts/carcassonne/demo.py --stage lobby|play|over [--players 3] [--size 390x844]`
- Click through a whole game in Chrome: `uv run python scripts/carcassonne/ui_check.py [--players 5] [--motion] [--size 390x844] [--shots]`
  (fails on JS errors, a stuck table or layout problems)

## Rules engine

- Sides are N=0, E=1, S=2, W=3 (clockwise); a side has two *halves* (`2*side`, `2*side+1`, clockwise: N0 is the left
  half of the north side). A tile is a list of pieces: cities and roads list their sides, fields their halves (and the
  city pieces that border them, for farms), the monastery nothing. A road that lists one side ends inside the tile
  (village/crossing, city or monastery). Everything is stored in the printed orientation; `rot` is clockwise quarter
  turns and the helpers in `tiles.py` (`rot_side`, `rot_half`, `side_pieces`, `edges_at`) are the only code that
  turns things. `rotations(tile)` lists the turns that look different (a straight road has two); the engine and the
  snapshot only ever speak of those, and `canonical_rot` folds any turn into one of them.
- Fields: a field piece is every half edge of the tile that is connected *inside* the tile (a road cuts its side's two
  halves apart; a field behind a city edge runs on to the other side of it). The groupings are written by hand per
  kind and checked by tests (each half edge is in exactly one piece; the `cities` of a field are derived from the
  rim). Two fields that touch only at a corner are not connected.
- Features are a union-find over the pieces of placed tiles. A root knows its open edges (a city or road is complete at
  0; both edges that meet reduce it by 2, so loops close), pennants, the tiles it spans (a set: a tile with two
  city segments counts once) and the followers on it. A follower may only go on a piece of the tile just placed whose
  feature, *as merged by that placement*, has no follower; `plan()` computes that without touching the game and
  `play()` really does it (a test checks that they agree).
- A turn is one action `{"type": "play", x, y, rot, piece}`: tile and optional follower together (the order never
  matters to the rules). Then every completed city/road/monastery is scored (most followers take it, ties all score
  in full), its followers go home, and the next tile is drawn. A follower deployed on a feature the tile completes
  scores and returns in the same turn (rule book).
- Scoring: road 1 per tile; city 2 per tile + 2 per pennant (1 + 1 unfinished); monastery 9 (1 + tiles around it
  unfinished); farm 3 per *completed* city that borders it, for the player(s) with the most farmers (farmers never
  come home until the end). The game ends when the last tile has been placed; the stack is the 71 tiles without the
  starting tile D, which is placed upright in the middle.
- Tiles that fit nowhere are discarded automatically (the rule book asks the players to agree; there is nothing to
  agree about). A random player starts (the rule book lets the players choose any way); play goes round the table in
  seat order. A tie for most points is a shared victory (rule book).
- Only five colours exist: red, blue, green, yellow, black (the rule book's); the sixth player of the big box is not
  part of this game.

## Invariants (tested, `Game.check`)

Tiles are conserved between stack, board, discards and the tile in play; followers between supply and board (7 each); every
open count equals a recount from the board; a feature carries followers of one kind; every touching edge matches.
`Game.step` raises `IllegalMove` and leaves the state untouched. Every tile kind is checked against the sheet
(`test_tiles.py`: counts, edges, pennants), and random games of 2–5 players check everything after every move.

## Bot

`SeneschalBot` evaluates each legal move on a clone of its view (`Game.view`: no stack order, `hidden=True`) as
points on the track plus the expected final value of every feature its followers hold (chance of completion from how
many tiles still fit each open place), minus the average of the others. Farms count late in the game only
(`farm_pow`): a farmer never returns, so early ones cost more than they promise (measured: 200 games, no farmers vs
farmers-from-the-start loses; late farms win a little). Tuning knobs live in `Style`; changing them changes the
bot's strength, which is part of the game. The autopilot (timeouts, offline players) is the same bot with noise.

## Web

- `Room` follows `boardgames.table.Table`, driven by `plan()`: bot steps (`think`), turn timers hand the turn to the
  autopilot. Bots wait `event_seconds` (the browsers' animation time, same numbers as the delays in app.js).
- Nothing on the table is hidden except the order of the stack: the snapshot carries the board, the followers, the
  tile in play, the *counts* of tiles that remain (`unseen`, for the tile guide) and, for the player on turn only,
  `me.placements` (`[[x, y, [[rot, [pieces that may take a follower]], …]], …]`). Legality lives in the engine only.
- Client: `shapes.js` (where the city walls, roads and villages run on every tile kind, measured on the distribution
  sheet — geometry only; regenerate with `scripts/carcassonne/trace_shapes.py Base_Tiles.pdf`, never edit by hand),
  `art.js` (draws every tile kind × 4 turns into a hidden `<defs>`; the ground turns, the little things on it
  — monastery, houses, pennants — stay upright; followers are one `<g id="meeple">` coloured with `--pc`),
  `board.js` (pan/zoom camera as one CSS transform; tiles and followers are `<use>` references, patched with `morph`),
  `app.js` (lobby, table, dock, results), `rules.js` (rule book + tile guide), `sound.js` (synthesised). A move is
  shown as it arrives: the tile drops, the follower lands, then completed features light up with "+N". An idle table
  draws no frames (the turn ring pulses only twice).
