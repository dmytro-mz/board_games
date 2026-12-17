# Blokus — project map

Goal: Blokus (Bernard Tavitian, Mattel 2008 edition) in the browser for 1–4 players with a bot for empty seats, and every
way to play that the owner's rulebook (`Blokus_rules_eng.pdf`) lists: four players, two teams of two, two players with two
colours each, three players sharing the fourth colour, and the six one-player brainteasers. All art is our own SVG.
The root `CLAUDE.md` rules apply too.

## Layout and dependency direction (never import "upwards")

```
blokus/game/   rules engine, pure Python, no I/O, no randomness (the game has none)                (lowest layer)
  pieces.py     the 21 free polyominoes (rulebook figure 1 order), their 91 orientations
  engine.py     Variant / VARIANTS (the ten ways to play), Game (step / legal_actions / placements / check)
blokus/bots/   tactician.py (the one strong bot) · baseline.py (random, greedy: yardsticks, not in the lobby) · __init__ (REGISTRY)
blokus/runner.py play_game(bots, variant)        blokus/cli.py  `bg blokus eval -a tactician,greedy,greedy,random`
blokus/web/    room.py (sync table, bots via plan()/think) · spec.py (tile + backend) · static/ (client)
```

## Commands

- Tests: `uv run pytest tests/blokus -n 8`
- Bot strength: `uv run bg blokus eval -a tactician,greedy,greedy,random -n 40 [--teams]`
- See the UI: `uv run python scripts/blokus/demo.py --stage lobby|play|puzzle|over [--players 3] [--teams] [--puzzle tetro] [--size 390x844]`
- Click through a whole game in Chrome: `uv run python scripts/blokus/ui_check.py [--players 4] [--teams] [--puzzle penta] [--touch --size 390x844] [--motion] [--shots]`
- Film an animation: `uv run python scripts/blokus/frames.py --what place|bot|undo` → `shots/blokus/frames/`

## Rules engine (rules that are easy to get wrong)

- The board is a bitboard (`bit = y * (w + 4) + x`; four padding columns absorb a piece hanging over the edge), so legality
  of one piece shape on the whole board is a few big-integer shifts (`Game.origins`); a whole move list costs ~0.1 ms.
- A placement is legal when it lies on the board, covers no taken square, touches no square edge-wise next to the colour's own
  pieces, and (first piece) covers a corner square of the board / (later pieces) covers at least one square diagonal to its own
  pieces. Other colours may touch in any way. The first piece covers *any* free corner (the rulebook does not give each colour
  its own). The X pentomino cannot be a first piece.
- Colours always play blue, yellow, red, green. A colour with no legal placement sits out for good (an `pass` event) because
  nothing can free a corner later; the game ends when all four are out. Passing voluntarily is not allowed.
- Score per colour: −1 per square left; +15 if all 21 are placed, +5 more if the monomino was the last. A seat/team adds its
  colours. Ties are shared (the rulebook is silent).
- Ways to play (`variant_for(seats, teams, puzzle)`): 4 seats → classic or teams (seats 1+3 against 2+4: blue+red vs
  yellow+green); 2 seats → seat 0 plays blue+red, seat 1 yellow+green; 3 seats → one colour each and green shared: it is played
  by seat `shared_turns % 3`, one after another each time green moves, and its score is ignored; 1 seat → a brainteaser.
- Brainteasers (reading of the rulebook, ask the owner before changing): one person plays all four colours and chooses the colour
  each turn (free order). *All 84* follows the ordinary rules on 20×20 (descending: only pieces of the biggest size left across
  all colours may be placed). *Tetro / Penta* are tilings of 8×10 (10 wide) with the 20 four-square pieces and of 15×16 with
  the 48 five-square ones: no corner rule, no first-corner rule, and in the basic version pieces of one colour *may* touch
  along edges; the "apart" version forbids that. The game ends when nothing fits (or everything is placed: solved). `undo` takes
  pieces back one at a time (also after a stuck end); this convenience exists only in brainteasers.
- Actions: `{"type":"place","piece":id,"cells":[[x,y]…],"color":c}` (colour only named in brainteasers) and `{"type":"undo"}`. The
  client sends the exact squares; the server checks they are some orientation of the piece.

## Invariants (tested, `Game.check`)

Every colour's pieces are conserved between its tray and the board; masks equal the placed pieces; no two colours on a square;
no same-colour edge contact (when `apart`); every first piece covers a corner. `Game.step` raises `IllegalMove` and leaves the
state untouched. The bitboard move generator is compared with a cell-by-cell reference on random positions.

## The Tactician

One bot, deliberately strong. Per move: all placements are ranked by a cheap score (squares placed, free corners kept, enemy
corners covered, pull to the middle early, the monomino kept for last); the best 24 are laid on a copy and every colour's
*reach* (squares its next piece could cover) is measured; the best 5 of those also get the other colours' cheap answers before
the position is measured again. Friends count for the player (a team mate, the partner colour in a two-player game), enemies
against; the shared colour counts for nobody. ~10–30 ms a move, so it runs through `Table.think`. A little noise keeps games
apart. It sees only `Game.view(seat)` (everything is public in Blokus). The autopilot (timer, absent player) is the same bot.

## Web

- `Room` follows `boardgames.table.Table`, driven by `plan()`: bot moves and timeouts. After each event the next bot waits for
  the browsers' animation time (`EVENT_SECONDS` = `MS` in `state.js`).
- A snapshot is public (`game.snapshot()`) plus `me` for the player on turn: per colour the `forbid` squares (taken or edge-next
  to the colour's own pieces) and the `touch` squares a piece must also cover (None in the tiling brainteasers). The client colours
  the ghost from these and explains a refusal; legality lives only in the engine.
- **Helpers** (lobby setting `assist`, off by default, for everybody at the table): dots on the squares where the next piece may
  start, and the tray dims pieces that fit nowhere (`zone.playable`, sent only when on). Without them the game is as in the box:
  you find your corners and your pieces yourself (the ghost still turns red and the server still explains a refusal).
- **The piece in hand** (like a friend across a real table): while the player on turn holds a piece over the board, their client
  sends `{"type":"aim","cells":[[x,y]…]|null,"color":c}` (≤ 1 per 60 ms, trailing; `null` when the piece is put back or leaves
  the board). `Room._set_aim` checks it is the controller's turn and the squares are ≤ 5 integers near the board, then relays
  `{"type":"aim","seat","color","moves","cells"}` to everybody *but the sender*. It is cosmetic: invalid or late aims are dropped
  silently (never an error toast), it never touches the game, and it is cleared by a move, a timeout, the lobby. The snapshot
  carries `game.aim` (`{color, cells}`, never the viewer's own) for late arrivals and reconnects; the client drops live aims whose
  `moves` is not its own, so a ghost never lands on the wrong turn. It is drawn in the `remote` layer below the player's own ghost,
  at lower opacity, with no animation (nothing loops).
- Client (vanilla ES modules): `state.js`, `pieces.js` (turning/flipping shapes, blocks), `board.js` (svg board, pieces, dots,
  ghost, pointer/touch input), `table.js` (players, status, tray, dock), `lobby.js`, `final.js`, `rules.js`, `sound.js`, `app.js`.
- Input: mouse hover shows the ghost, click places; R / wheel turn, F flips, Esc cancels, Enter places. A finger drags the ghost
  (shown above the finger) and the Place button confirms.
- The whole board always fits the window (the table grid has explicit `minmax(0, 1fr)` rows, so the tall tray cannot push it out).
  Zoom (1×–6×, `viewBox` of the svg): buttons above the board, + / − / 0, Ctrl+wheel or a trackpad pinch, two fingers on a phone; drag
  pans (mouse: with no piece in hand, or the right/middle button; wheel pans when zoomed). The svg clips (`overflow: hidden`).
- After the game the dock shows *Show results* (reopens the dialog that "Look at the board" closed), and for the host *Play again* / *Back to lobby*; the way back to the results is never lost.
- Placed pieces pop in block by block with a ring (one-off, ends); an idle table draws no frames and nothing loops.
