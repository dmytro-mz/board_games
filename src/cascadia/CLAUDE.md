# Cascadia — project map

Goal: the tile-laying and token-drafting game Cascadia in the browser for 1–4 players (solo included), with bots for
empty seats. Rules from the owner's rulebook PDF; the 85 habitat tiles were transcribed one by one from a photo of the
whole set; all art (terrain textures, animals, tokens, cones) is our own SVG, never copied from the published game.
The game is called Cascadia (the owner's choice). The root `CLAUDE.md` rules apply too.

## Layout and dependency direction (never import "upwards")

```
cascadia/game/   rules engine, pure Python, no I/O                                           (lowest layer)
  tiles.py        the 85 habitat tiles, the 5 starter clusters, hex geometry (axial q,r, pointy-top)
  scoring.py      the 20 wildlife cards (A-D x 5 animals) + the Family card, corridors, majorities, solo ratings
  figures.py      the pictures on those cards: hex formations as data (tests score every one with the real scorer)
  engine.py       Game (step / select_actions / play_actions / scores / check), View (a bot's copy)
cascadia/bots/   ranger.py (one heuristic bot, three Styles) · __init__ (REGISTRY: forager, ranger, biologist)
cascadia/runner.py play_game(bots, seed)             cascadia/cli.py  `bg cascadia eval -a ranger,forager -n 200`
cascadia/web/    room.py (sync table, bots via plan()/think) · spec.py (tile + backend) · static/ (client)
```

## Commands

- Tests: `uv run pytest tests/cascadia -n 8`
- Bot strength: `uv run bg cascadia eval -a biologist,ranger,forager -n 200` (one key plays solo)
- See the UI: `uv run python scripts/cascadia/demo.py --stage lobby|select|place|play|over [--players 3] [--size 390x844]`
  (`SHOT_SCALE=2 SHOT_CLIP=x,y,w,h` for a sharp crop)
- Click through a whole game in Chrome: `uv run python scripts/cascadia/ui_check.py [--solo] [--players 4] [--motion] [--shots]`
  (fails on JS errors or a stuck table; `--motion` plays with animations on, bots' moves queue behind them)
- Photograph the scoring cards as the rule book draws them: `uv run python scripts/cascadia/cards.py [--phone] [--modal]`
- Film animations: `uv run python scripts/cascadia/frames.py --what bot|mine|deal|wipe [--crop x,y,w,h]` → `shots/cascadia/frames/`
- Draw every tile and starter: `uv run python scripts/cascadia/gallery.py --out docs/cascadia/tiles.png`

## Rules engine (rules that are easy to get wrong)

- A turn is two parts: SELECT (`pick`, or spend a Nature Token: `nature_pick` any tile + any token, `nature_wipe`
  any tokens; free `wipe3` once per turn when exactly three equal tokens show) then PLACE (`play`: tile at (q,r,rot)
  and the token on a tile or back to the bag, in one action: the order of the two does not matter to the rules).
  Four equal tokens are wiped automatically before every selection (and after wipes, until stable); wiped tokens go
  back into the bag only once everything is resolved.
- Changing your mind: the rulebook never says a pick is final, so until `play` the player may `unpick` (a client button,
  "Change pick"): the pair goes back to its slots, a Nature Token spent on a `nature_pick` is refunded; wipes (free or
  Nature) are not undone, since new tokens were already drawn. No bot uses it. The turn timer keeps running.
- The tile must touch a placed tile; terrains need not match. Tiles rotate freely (a one-habitat tile has one look).
  A token goes on an empty tile that shows its animal, the tile just placed included. A token on a keystone tile
  (one habitat, one animal; the starters' top tiles too) earns a Nature Token. Unspent Nature Tokens score 1 each.
- Edges: a two-habitat tile is cut three and three (checked by a test); edge `e` of a tile turned `rot` steps
  clockwise sits on direction `(e + rot) % 6`. A corridor joins two touching tiles only when both edges across the
  shared side show that habitat. The starter clusters keep their printed cut (explicit edges, never rotated).
- Set-up: 43 tiles for 1–2 players, 63 for 3, 83 for 4 (20 per player + 3), 4 shown, the stack is face down and the
  excluded tiles unseen; 100 tokens (20 each) in a bag. The game ends when a tile cannot be replaced: exactly 20
  turns each. Solo: after each turn the furthest tile and token of those left leave the game, the rest slide
  towards the stacks and two of each are drawn; ends when fewer than two tiles are left (also exactly 20 turns).
- Majorities: 2 players 2 (tie 1 each); 3-4 players 3 for most and 1 for second, two tied for most 2 each, three or
  more tied 1 each, ties for second 0; solo 2 per habitat with a corridor of 7+. Nobody is rewarded for size 0.
  Ties in points go to the player with more Nature Tokens, else shared.

## Readings of the rulebook (decided where the card images leave room; ask the owner before changing)

- Bear A stops at 4 pairs (27); a group is a set of touching bears (touching groups are one group).
- Elk A/B/D: each elk scores once; the best partition into formations is found exactly (`best_packing`). Elk D:
  an arc of 1–6 elk among the six neighbours of any hex (empty or not); a triangle or straight line is no arc.
- Salmon: a run is a group where no salmon touches more than two others (a tangle scores nothing; a triangle or a
  ring is a run). Salmon D counts each adjacent animal token once.
- Hawk: a line of sight runs along one of the three hex axes and is blocked only by another hawk (gaps and other
  animals do not block); hawks that touch are not "lone" but do see each other (card C counts them).
  Hawk D: pairs by animals strictly between them, best matching, a pair with nothing between scores 0.
- Fox B counts each other animal that appears 2+ times once; fox D pairs touching foxes, best matching, counting the
  8 hexes around the pair (other foxes never count).
- The Intermediate variant card is not in the rulebook PDF, so only the Family variant is offered.

## Invariants (tested, `Game.check`)

85 habitat tiles are conserved between stack, display, boards (starter tiles are extra), the unused set and the
solo discards; 100 tokens between bag, display, boards, the player's hand and the discards; one tile per turn on
every board; every tile touches another; a token only on a tile that shows its animal. `Game.step` raises
`IllegalMove` and leaves the state untouched. The tile counts, the 25 keystones (5 per habitat and per animal), six
tiles per pair of habitats and 32 icons per animal are tested too (`test_tiles.py`), which checks the transcription.

## Web

- `Room` follows `boardgames.table.Table`, driven by `plan()`: bot steps (`think`), turn timers hand the turn to the
  autopilot. Bots wait `event_seconds` (the browsers' animation time, same numbers as `MS` in app.js) before moving.
- Nothing on the table is hidden except the order of the stack and the bag: snapshots carry counts only. Everyone gets
  the same public snapshot plus `me` (spots and token targets while placing). Legality lives in the engine only.
- Client: `art.js` (terrain `<pattern>`s in world space so a habitat runs on across tiles, animals as symbols),
  `figures.js` (draws the card pictures from `config.figures`: one panel per table row, or one example board),
  `board.js` (hex drawing, `BoardView`: pan/zoom camera as a CSS transform on one `<g>`, patched with `morph`; mini
  maps), `app.js` (lobby, table, dock; states queue behind the running animation (`S.busyUntil`); things that have
  arrived stay invisible (`S.hold`) until their flight lands), `rules.js`, `sound.js` (synthesised).
  The animal marks printed on a tile (`op-<animal>`: pale chip, coloured animal and ring) look nothing like a placed
  token (`tok-<animal>`: solid coloured disc, cream animal); keep them apart, players mistook them for each other.
  The card pictures are data in `game/figures.py` (one board per table row, or one example); change a card's table
  and its pictures together: `tests/cascadia/test_figures.py` scores every picture with the real scorer.
  Waiting pulses are HTML (`.pcard.active::after`) animating opacity/transform only; the board has no looping
  animation (an idle table draws no frames).
