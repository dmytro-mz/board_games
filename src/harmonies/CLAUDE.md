# Harmonies — project map

Goal: Harmonies (Libellud, 2024) in the browser for 1–4 players (solo included), with bots for empty seats. Rules from
the owner's rulebook PDF; the 32 Animal cards and 10 Nature's Spirit cards were transcribed from the owner's photo of
the components and checked against a published card list; all art (tokens, cubes, boards, the 42 card pictures) is our
own SVG, never copied from the published game. The root `CLAUDE.md` rules apply too.

## Layout and dependency direction (never import "upwards")

```
harmonies/game/   rules engine, pure Python, no I/O                                           (lowest layer)
  cards.py         the 32 animals + 10 Spirits as data: habitat pattern (axial offsets, stacks bottom first), points
  board.py         both personal boards (A: 23 spaces, B: 25), stacking rules, pattern matching in 6 orientations
  scoring.py       landscapes (river on A, islands on B), animals, Spirits, solo suns
  engine.py        Game (step / legal_actions / score_of / view / check)
harmonies/bots/   ranger.py (one planner bot, three Styles) · __init__ (REGISTRY: sprout, gardener, naturalist)
harmonies/runner.py play_game(bots, seed)           harmonies/cli.py  `bg harmonies eval -a naturalist,gardener -n 50`
harmonies/web/    room.py (sync table, bots via plan()/think) · spec.py (tile + backend) · static/ (client)
```

## Commands

- Tests: `uv run pytest tests/harmonies -n 8`
- Bot strength: `uv run bg harmonies eval -a naturalist,gardener,sprout -n 60 [--side B] [--spirits]`
- See the UI: `uv run python scripts/harmonies/demo.py --stage lobby|take|place|settle|play|over [--players 3] [--board B] [--spirits] [--size 390x844]`
- Click through a whole game in Chrome: `uv run python scripts/harmonies/ui_check.py [--solo] [--players 4] [--board B] [--spirits] [--motion] [--shots]`
- Draw every card: `uv run python scripts/harmonies/gallery.py [--only 0-7] [--scale 1.5]` → `shots/harmonies/cards.png`
- Film an animation: `uv run python scripts/harmonies/frames.py --what take|place|cube|bot|deal [--crop x,y,w,h]`

## Rules engine (rules that are easy to get wrong)

- A turn: `take` the three tokens of one central space (mandatory, once) and `place` them one by one; between two
  tokens (or before the first, or after the last) the optional actions: `card` (one Animal card, once, only with fewer
  than 4 cards above the board), `cube` (as often as a habitat stands on the board), solo `swap_card`; then `end`
  refills the taken space with 3 tokens from the pouch and the card row to five.
- Stacks: a Tree is green on 0–2 brown (height 1–3), a Mountain 1–3 gray, a Building a red on a brown, gray or red.
  Nothing else stacks, nothing goes under a token or on a space with a cube. A lone red token is not a Building.
- A habitat must stand exactly (same height, any of the 6 orientations, a pattern stack `"*"` is a Building's base).
  Only the cube's own space must be free of cubes. A cube is final. Cubes leave the card from the bottom; the card scores
  the topmost space without a cube (`Card.points[k-1]` after k cubes), 0 with all cubes on it.
- Scoring: Trees 1/3/7; Mountains 1/3/7 only next to another Mountain; Fields 5 per group of 2+ yellow; Buildings 5 if 3
  different colours touch (top tokens); River (side A) the longest shortest path through a group of water, 0/2/5/8/11/15
  and +4 per token beyond 6; Islands (side B) 5 per group of non-water spaces (at least one).
- The game ends when the pouch cannot refill the central board, or a player has ≤2 empty spaces after their turn; the round
  is played out (the last player of the round is the last seat). Ties: more Animal cubes placed (Spirit cubes excluded).
- Solo: 3 piles and 3 cards; after every turn the other 6 tokens leave the game and all piles are refilled; no round to
  play out. A card may be swapped for the next one once per turn if none was taken (`swap_card`, only after the tokens).
- Nature's Spirits (optional): two dealt to each player, chosen at the start of their first turn (`spirit`); the other is
  returned unseen. A Spirit counts toward the 4 cards until its cube is placed and scores nothing before that.
- `undo` takes back the last action of the turn, again and again, as far as the start of the turn (a convenience, not in
  the rulebook): a placed token, a discard, the take (the tokens go back to their pile), a card (back to its row slot), a
  cube (back to the card; a completed card reopens), a solo swap, the Spirit choice. Each action pushes what is needed to
  reverse it on `Game._log`; only `end` clears it (the refill draws from the hidden pouch). Nothing hidden is revealed
  by an undo, so it changes no rule. Tested from any point of random games back to the exact state at the turn's start.
- If a token fits nowhere (only possible in the final round) it may be set aside (`discard`): the rulebook is silent.

## Readings and facts the owner should know (ask before changing)

- Card data: patterns and points come from a published fan card list, verified by eye against the photo; the rulebook's
  own examples are asserted in `tests/harmonies/test_cards.py`; every pattern, stack and point row is asserted against the
  list in `tests/harmonies/test_fan_list.py`. Names follow that list (Falcon, not Eagle; Arctic Fox, Arctic Monkey, Fish, Warthog,
  Alpaca, Panther...) except the Shrew (the rulebook calls it so). Spirit 36 is the Cat (its picture is a cat).
- Board B has 25 spaces in seven columns (4-3-4-3-4-3-4), counted from the rulebook's islands example and its icon.
- The solo sun table: score 40/70/90/110/130/140/150/160 = 1–8 suns, side A +1, side B +0, no Spirit +2; Lion, Butterfly,
  Cat, Stork +1, the other six Spirits +0. The rulebook shows the groups as two icons; only the Lion is named (+1).
- Animal cubes: the box has 66; the engine never runs out (no game comes close).
- First player: seat 0 (the lobby can shuffle seats). The rulebook picks the first player by who last saw a landscape.

## Invariants (tested, `Game.check`)

120 tokens conserved between pouch, central board, hand, boards and the box (solo); 32 animal cards between pile, row,
players and discards; every stack legal; a cube only on a token; cubes placed equal cubes taken off the cards; at most 4
active cards. `Game.step` raises `IllegalMove` and leaves the state untouched.

## Web

- `Room` follows `boardgames.table.Table`, driven by `plan()`: a bot plans its whole turn at once (`think`) and the room
  plays it one action at a time, waiting `EVENT_SECONDS` (the browsers' animation time, same numbers as `MS` in
  `state.js`). The turn timer hands the turn to the autopilot (`gardener` style).
- Hidden: the pouch and card-pile order (counts only) and a player's two unchosen Spirits (only they get them).
- Client (vanilla ES modules): `state.js` (S, send/act), `pieces.js` (tokens, cubes, hexes), `board.js` (personal board,
  mini board), `cards.js` (the card face: picture, the habitat as stacked tokens, the points strip), `scenes.js` + `art/` (one file per card picture, `art/kit.js` the shared scenery pieces, `art/index.js` the id→picture map), `table.js` (players, middle of
  the table, stage, dock), `lobby.js` (board A/B choice, Spirits switch), `anim.js` (flights: a state is rendered first,
  arrivals are held invisible in `S.hold` until their flight lands), `final.js` (Spirit choice, final scores, score pad),
  `rules.js`, `sound.js` (synthesised), `app.js` (socket, shell, queue).
- Taking an Animal card (and swapping one, solo) opens the card's details first (`showCard` with a choice); only its
  "Take this card" button sends the action. The Undo button shows whenever `me.can_undo`; `me.undo` says what it takes back.
- A Building on a card is a red token on a base drawn in three equal parts (brown, gray, red), since the printed cards
  allow any of the three: `BUILDING_BASE` in `pieces.js`, one token thick like any other, so its side shows the three parts side by side.
- The chat and log are a drawer that stays closed until the 💬 button opens it.
- Waiting pulses are HTML pseudo-elements animating opacity/transform only; the board has no looping animation.
