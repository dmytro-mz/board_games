# 7 Wonders Duel — project map

Goal: the two-player card-drafting duel (base game) in the browser, with a bot for the empty seat. Rules from the owner's
rulebook (`7-Wonders-Duel-Rules-US.pdf`: card list pp. 18–19, Age layouts p. 20) and the Complete Reference Sheet. The
Pantheon and Agora expansions on that sheet are **not** implemented (no setup rules were provided). All art is our own
SVG, drawn in the browser from the card data (the published artwork is never copied). The root `CLAUDE.md` rules apply.

## Layout and dependency direction (never import "upwards")

```
wondersduel/game/   rules engine, pure Python, no I/O                                        (lowest layer)
  data.py           73 cards (66 Age cards + 7 Guilds), 12 Wonders, 10 Progress tokens, the three Age layouts
  engine.py         Game (step / legal_actions / snapshot / view / clone / check / score), IllegalMove
wondersduel/bots/   vizier.py (Searcher: evaluation `value` + two-ply search over several re-dealt worlds)
                    __init__ REGISTRY: vizier · EXTRA (not offered): random, greedy, autopilot
wondersduel/runner.py play_game(bots, seed)     wondersduel/cli.py  `bg wondersduel eval -a vizier,greedy -n 200`
wondersduel/web/    room.py (sync table, bots via plan()/think) · spec.py (tile + backend) · static/ (client)
```

## Commands

- Tests: `uv run pytest tests/wondersduel -n 8`
- Bot strength: `uv run bg wondersduel eval -a vizier,greedy -n 200` (each pairing is played from both seats)
- Retune the evaluation: `uv run python scripts/wondersduel/tune.py --minutes 30` (self-play coordinate ascent; paste the
  result into `WEIGHTS` in `bots/vizier.py`)
- See the UI: `uv run python scripts/wondersduel/demo.py --stage lobby|draft|play|over [--age 3 --turns 3] [--second]`
- Look at the art big: `uv run python scripts/wondersduel/gallery.py --part icons|wonders|tokens|cards [--ids sphinx]`
- Click through a whole game in Chrome: `uv run python scripts/wondersduel/ui_check.py [--second] [--motion] [--shots]`

## Rules engine

- Seats: 0 is the first player (first pick in the Wonder draft, opens Age I). The Conflict pawn is one number,
  `pawn` (> 0 towards seat 1's capital); capitals at ±9. Looting tokens are entered at distance 3 (2 coins) and 6
  (5 coins) on the victim's side; military points are 2 / 5 / 10 for spaces 1–2 / 3–5 / 6–8.
- A turn is one action: `build` / `discard` an accessible card, or build a `wonder` with it. Effects go into a queue
  (`Game.queue`) that runs in order; one that needs a decision stops with `Game.pending` (kind + options) and its owner
  answers with `pick_wonder` / `pick_token` / `pick_destroy` / `pick_revive` / `choose_first`. A prompt with a single
  option is answered automatically (the last Wonder of a draft round, the last Progress token, one card to destroy).
- `legal_actions(seat)` is the single source of truth; `step` checks the action against it, raises `IllegalMove` and
  leaves the state untouched (`trusted=True` skips the check for a bot's search).
- Costs: coins + resources. Own fixed production (brown/grey) and "choice" production (yellow cards, Great Lighthouse,
  Piraeus) cover what they can; the rest is bought at 2 + the opponent's fixed production of that resource (1 with a
  reserve/Customs House). The payment is the **cheapest one** (`_trade_cost`: choice sources go where they save most,
  Masonry/Architecture remove the two units that cost most). Only trade money (not coin costs) goes to an Economy owner.
- The layout: a card is covered by the cards of the next row down one half-card to its left and right (`data.LAYOUTS`);
  face-down cards are turned up at the end of the turn once nothing covers them.
- Hidden information: face-down cards of the layout, the decks of Ages to come, the 3 cards per Age (and 4 Guilds) left
  in the box, the 5 Progress tokens set aside, the Wonders of the draft not yet offered. The discard pile is **open**
  (rulebook: "players are free to consult the discard pile"). `snapshot(viewer)` never carries hidden things; a Great
  Library draw shows its three tokens only to the chooser. Bots get `view(seat, rng)`: a copy where everything hidden is
  dealt again at random from the cards that could be there.
- `Game.check()` holds after every step: all 73 cards exactly once, Wonders and Progress tokens once, at most 7 Wonders
  built, coins ≥ 0, pawn within the capitals.

## Readings of the rules (the rulebook is silent or ambiguous; decided here, ask the owner before changing)

- **Who opens the next Age**: the player with the weaker military chooses who begins; with the pawn in the middle, the
  player who played the last card of the Age chooses (p. 11 can also be read as "that player begins"; the choice
  reading keeps the rule's first sentence).
- A replay effect (Wonder, Theology) at the end of an Age is lost (rulebook p. 10).
- A pair of symbols earns **one** token per pair (a third identical symbol is no new pair); six different symbols win at
  once, also when the sixth is the Law token. A token you "may" take is taken when it is the only one left.
- Great Library: the three tokens are drawn from the five set aside; the two not chosen return to the box (they are not
  seen again). Mausoleum: any card in the discard pile (never the cards set aside at the start); building it is free and
  not a chain. Circus Maximus / Statue of Zeus with nothing to discard do nothing.
- Guild coins count the city with the most cards of the colour (ties: no difference); the Shipowners use one city for
  brown and grey together. Final guild points are counted again at the end, possibly in another city.
- The Merchants Guild is the "Traders Guild" of the reference sheet (same card).
- The first player is seat 0: drawn at the start unless the host sets "as seated".

## Web

- `Room` follows `boardgames.table.Table`, driven by `plan()`: bot steps (`think`), the turn timer hands the turn (or the
  open prompt) to the autopilot (`_timeout`, a quicker Vizier). The actor is the owner of the open prompt, else the player
  whose turn it is (`Room._actor`).
- Client (vanilla ES modules): `icons.js` (SVG `<symbol>` sprite: resources, science, 17 chaining symbols, Progress
  glyphs; they follow the game's iconography in our own drawing), `wonders.js` (the twelve Wonder paintings; their
  gradients go into the sprite once), `art.js` (card / Wonder / token faces and the card scenes; effect texts),
  `board.js` (the military track, always drawn with your capital on the left), `app.js` (lobby, table, dialogs,
  animations), `rules.js`, `sound.js` (synthesised), `style.css`.
- Layout (landscape): the military track and the five Progress tokens on top; your city on the left, the card structure
  in the middle (`layout()` sizes it from the stage: `--cw` is a card's width), the opponent's city on the right. A city
  is the coin count, victory points, the scientific symbols, the trading prices, the Wonders and one small chip per card
  by colour (hover or click shows the card). Below 1000 px everything stacks.
- Clicking an accessible card opens it big (`pickDialog`): Build / Discard / "raise a Wonder" with each Wonder's cost.
  What each action would cost *you* comes in the snapshot (`costs`), so the client never computes rules.
- States queue behind the animation of the previous one (`S.busyUntil`); each event is replayed as a flight of the card,
  a floating number or a banner over the already final state. Nothing animates while the table waits.
