# Catan — project map

Goal: the classic island-settling game (base game, 3–4 players) in the browser, with bots for empty seats. The game
is called Catan (the owner's choice); the art and texts are our own, never copied from the published game. Resources
are named wood, brick, sheep, straw and stone (the owner's wording; terrains keep forest, hills, pasture, fields,
mountains). The "Island" table rule (default "Variable") picks the set-up: "Variable" or "Starting set-up for
beginners" (our own fixed island, `board.BEGINNER`). Building costs live in the rule book only, not in the lobby.

## Layout and dependency direction (never import "upwards")

```
catan/game/     rules engine, pure Python, no I/O                                         (lowest layer)
  board.py       geometry (19 hexes, 54 corners, 72 sides, 30 coast sides, 9 harbour berths), Layout,
                 BEGINNER (terrain, numbers, harbours, starting towns+roads per colour), variable_layout(rng)
  engine.py      Position (placement rules shared by Game and View), Game (step/view/check), View (one seat's copy)
catan/bots/     heuristic.py (HeuristicBot + Style) · __init__ (RandomBot, REGISTRY, ALL, make_bot)
catan/runner.py play_game(bots, layout, seed)
catan/cli.py    `bg catan eval -a governor,trader,homesteader,random -n 200 [-l beginner,variable]`
catan/web/      room.py (sync table; bots via plan()/think) · spec.py (tile + backend) · static/ (client)
```

## Commands

- Tests: `uv run pytest tests/catan -n 8`
- Bot strength: `uv run bg catan eval -n 300`
- See the UI: `uv run python scripts/catan/demo.py --stage lobby|setup|play|robber|offer|over [--size 390x844]
  --out shots/catan/x.png`
- Click through a whole game in Chrome: `uv run python scripts/catan/ui_check.py [--layout beginner]
  [--size 390x844] [--motion] [--shots]` (fails on JS errors, a rebuilt lobby/board, a stuck table)
- Film bot turns with animations on: `uv run python scripts/catan/anim_frames.py` → `shots/catan/anim/`
- Re-derive the beginner island (only if its rules change): `uv run python scripts/catan/beginner.py`

## Rules engine (rules that are easy to get wrong)

- Actions are JSON dicts (`engine.py` docstring lists them); `Game.step` validates with the same `Position` helpers
  the clients and bots use, raises `IllegalMove` and leaves the state untouched.
- Set-up: snake order; each settlement must be followed by a road touching it; the second settlement pays one card
  per neighbouring terrain. Beginner: everything pre-placed, the second town of each colour pays; seat 0 rolls.
  3 players use the first three colours' starts.
- Production: a hex under the robber pays nothing. Bank short of a resource: nobody gets it, unless only one
  player is owed it (they get what is left).
- 7: everyone with more than 7 cards discards half (rounded down, simultaneous: `Phase.DISCARD`), then the robber
  moves to another hex and steals from one rival with a town there and cards in hand (`robber` action carries both).
- Development cards: bought on turn t are playable from t+1; one non-victory card per turn, also before rolling
  (a knight before the roll returns to `Phase.ROLL`). Road building places up to 2 free roads.
- Longest Road: ≥5, ties keep the holder; if a cut leaves several tied without the holder, it is set aside.
  Largest Army: ≥3 knights, strictly more than the holder.
- Trades: only the player on turn trades; offers go to everyone, others accept/decline, the proposer picks one.
  An offer dies with the turn. Win: ≥10 points (victory cards included) checked after each action of the player
  on turn and at the start of their turn.

## Invariants (tested, `Game.check`)

19 cards of each resource between bank and hands; 25 development cards between deck, hands, played; piece
counts; the distance rule; every road touches its owner's town or road; the Longest Road/Largest Army holders hold
the maximum. `Game.view(seat)` hides other hands and development cards (counts only).

## Bots

`HeuristicBot`: corners valued by pips × resource weight (early: wood/brick; late: straw/stone) + new resources +
harbours; saves for a target (city > settlement > road toward the best reachable corner > card), bank-trades
surplus, offers 1:1 swaps to the table when one card short, plays knights to free its hexes or take the army,
robs the leader. Homesteader (noisy, no trades, no harbours), Trader, Governor (no noise). The autopilot (timer,
offline players) is a quiet Trader without offers. Bots are fast (~1 ms), but still go through `Table.think`.

## Web

- `Room` follows `boardgames.table.Table` and is driven by `plan()`: bot steps, discards, answers to offers, a
  bot's own offer waits `OFFER_WAIT` s for humans to answer, turn timers hand the rest of the turn to the autopilot.
- Snapshots: the layout (it differs per game), pieces, public player stats, `me` (hand, dev cards, true points,
  rates, the spots and options for this seat when it acts). Events are filtered: a bought card and a stolen card
  only reach the players involved until the game is over.
- Client: `board.js` (SVG art as <symbol>s: terrain tiles, resource and card icons; island built once per layout
  and kept out of `morph`'s diffing; pieces with an inner `.body` that animations move), `app.js` (lobby with
  the island as a table rule, table with `side` (player cards | island | hand, cards and build buttons; ≥1000 px), `wide` and `tall` layouts, a fixed-height dock (nothing may change its size as cards, offers or answers appear), chat/log hidden behind the 💬 button (a drawer, or a column when there is room), trade/discard/picker
  dialogs, animations: dice tumble, hot number rings, flying cards, piece drops, robber hop, banners), `rules.js`,
  `sound.js` (synthesised). Waiting pulses are HTML spots animating transform/opacity only (idle table ≈ 1 ms/s).
