# The Lord of the Rings: Duel for Middle-earth — project map

Goal: the two-player card-and-map duel in the browser, Fellowship against Sauron, with bots for the empty seat. Rules
from the owner's rulebook (`7DUME_EN01_Rules.pdf`), the 69 Chapter cards from the fan card list with the chaining map
(`7DUME_List_of_Cards_Chaining_Map_Fanmade_ENG.pdf`), and the publisher's Player Aid (Landmark tiles, Race tokens, Quest
track spaces). All art is our own SVG (the published artwork is never copied). The root `CLAUDE.md` rules apply too.
The game keeps its original name (the owner's choice).

## Layout and dependency direction (never import "upwards")

```
lotrduel/game/   rules engine, pure Python, no I/O                                          (lowest layer)
  data.py         every component: 69 cards, 7 Landmark tiles, 18 Alliance tokens, the map, the Quest track, the
                  chapter layouts (covered_by)
  engine.py       Game (step / legal_actions / snapshot / view / clone / check), IllegalMove
lotrduel/bots/   heuristic.py (Searcher: greedy turn + optional opponent reply) · __init__ REGISTRY: orc, ranger, strider
lotrduel/runner.py play_game(bots, seed)       lotrduel/cli.py  `bg lotrduel eval -a ranger,strider -n 200`
lotrduel/web/    room.py (sync table, bots via plan()/think) · spec.py (tile + backend) · static/ (client)
```

## Commands

- Tests: `uv run pytest tests/lotrduel -n 8`
- Bot strength: `uv run bg lotrduel eval -a ranger,strider -n 200` (each pairing is played from both sides)
- See the UI: `uv run python scripts/lotrduel/demo.py --stage lobby|play|over [--turns 12] [--sauron] [--size 390x844]`
- Click through a whole game in Chrome: `uv run python scripts/lotrduel/ui_check.py [--sauron] [--motion] [--shots]`
- Regenerate the map and the Quest figures: `uv run python scripts/lotrduel/mapgen/gen.py`
- Draw every card, tile and token: `uv run python scripts/lotrduel/gallery.py --part cards|tiles|icons`
  (`--ids gimli,gollum- --w 400 --raw` for a few paintings, big)

## Rules engine

- Seats: 0 is the Fellowship, 1 is Sauron, who begins. The room reorders its seats when sides are drawn.
- A turn is one action (`play` a card, with `chain` true when its chaining symbol is used; `discard` a card; take a
  `tile`). Its effects go into a queue (`Game.queue`) and run in order; one that needs a decision stops the queue with
  `Game.pending` (kind + options) and the same player answers with `choose` actions until the queue is empty, then the
  turn ends (cards turned face up, chapter change, next player). A prompt with a single option is answered for you.
- `legal_actions(seat)` is the single source of truth; `step` checks the action against it, raises `IllegalMove` and
  leaves the state untouched.
- Costs: a Skill need is paid by an owned Skill symbol (each once per turn; "/" gives one of its Skills; the Elves' token
  is one symbol of any Skill), a missing one costs 1 Coin (`_matched`, a bipartite matching). Chaining makes a card
  free. A Landmark tile costs 1 Coin per Fortress you already have on the board (not with the Dwarves' token), plus
  missing Skills.
- Hidden information: the face-down cards of the layout and the discard pile. `snapshot(viewer)` never carries them
  (counts only; the discard prompt of Barad-Dûr/the Wizards goes only to its chooser). Bots get `view(seat, rng)`: a
  copy where face-down cards are filled with random cards that could be there.
- `Game.check()` holds after every step: all 69 cards once, Units 15 and Fortresses 7 per side, 18 tokens, 7 tiles,
  no region with both sides' Units, the Nazgûl behind Frodo.

## Readings of the rules (the rulebook is silent; decided here, ask the owner before changing)

- The Quest track (rulebook p. 6; the owner's photos of the real slider confirm it): Frodo and Sam walk 14 spaces to Mount Doom
  (positions 14..28). The Nazgûl's piece is a glass slider laid on Frodo's piece: his strip starts 14 behind Frodo and
  slides on whenever Frodo moves, so the gap only shrinks (`nazgul` stays absolute, the Nazgûl's own steps are
  `nazgul - (frodo - 14)`). Each strip has Bonus spaces 3 / 6 / 9 / 12 steps from its own start: Coin, Unit, another
  turn, an enemy Fortress removed. The Nazgûl's Bonus spaces ride on his slider, so only his own steps reach them;
  Sauron wins when the Nazgûl reach Frodo, the Fellowship when Frodo reaches 28. Bonus spaces are taken automatically.
- Map: Lindon–Arnor, Arnor–Rhovanion, Arnor–Enedwaith, Rhovanion–Enedwaith, Rhovanion–Rohan, Enedwaith–Rohan,
  Enedwaith–Gondor, Rohan–Gondor, Rohan–Mordor, Gondor–Mordor (from the board in the rulebook).
- Chapter layouts: a card is covered by the cards of the next row down that sit one half-card to its left and right
  (rulebook p. 3); rows alternate face up / face down starting face up. Face-down cards are turned over at the end of the
  turn, once nothing covers them.
- Movements are mandatory when a Unit can move; purple cards and Landmark effects resolve in the printed order.
- Units come from a supply of 15: a placement is cut short when the supply runs out.
- Barad-Dûr and the Wizards' token: the cards not chosen go back, face down, into the discard. The three cards set aside
  at the start of each chapter are in the discard (so they can be taken).
- Alliances: a pair triggers when a Race's second symbol is played; the three-different trigger once per game, when the
  third different Race arrives (both can come from one card, the pair first). Tokens of a stack are drawn from the top;
  a revealed token that is not kept goes back on top. The Eagle counts only for the six-Race victory.
- Several "take another turn" effects in one turn still give one extra turn. Presence in all 7 regions or 6 Race
  symbols is checked after every effect and wins at once.

## Web

- `Room` follows `boardgames.table.Table`, driven by `plan()`: bot steps (`think`), the turn timer hands the turn to
  the autopilot (`_timeout` plays it out with the Ranger). Sides are drawn at the start unless "as seated".
- Client: `icons.js` collects the `<symbol>`s of `icons/` (one module per family: `skills`, `races`, `chains` (17 chaining symbols, square and hanging tab), `regions` (banners), `misc` (coin, Ring, Unit, Fortress, arrows, portraits); each exports its own `DEFS` with a page-unique id prefix), `scenes.js` + `scenes/` (one painted scene per
  card and tile, built lazily on first use: `kit.js` shared helpers, `red|green|blue|grey|coin.js` cards by colour,
  `tiles.js`; cards are 100 x 110, tiles 100 x 74; page-unique ids via `ids()`, no feTurbulence; `legacy.js` is the old flat set, only a fallback), `art.js` (card / tile / token builders; sizes follow `--w`; `token-art.js` the 18 token pictograms), `pieces.js` (the Unit standee and the Fortress tower as SVG, like the real pieces), `texts.js` (what a card or tile does, in words), `board.js` (map: `map-art.svg` backdrop + HTML plaques, Unit stacks and
  Fortresses; the Quest of the Ring: Frodo's road with the Nazgûl's sliding glass, drawn as one SVG, its four Bonus medallions from `mapgen/bonus.py`),
  `map-art.svg` and `quest-art.js` (GENERATED by `scripts/lotrduel/mapgen/gen.py`: edit the generator, not the output), `app.js` (lobby, table, prompts, animations),
  `rules.js`, `sound.js` (synthesised).
- States queue behind the animation of the previous one (`S.busyUntil`); each event of a state is replayed as a flight,
  pop or flash (`timeline` → `playItem`). The state itself is drawn in its final form at once.
- Layout (landscape): a slim strip per player on top and bottom (Coins, Units and Fortresses in reserve, Skills, Race
  symbols, chaining symbols, one pile per colour of played cards that unfolds on hover, owned Landmarks and tokens);
  between them the map with the Quest of the Ring below it on the left, and the pyramid, the Landmark tiles and the
  actions on the right. `layout()` sizes the map from the height left after the strips (which grow to two rows when their
  content needs it). Portrait stacks everything and keeps the actions panel stuck to the bottom of the screen.
- Clicking a card or a Landmark tile (in the pyramid, the tiles row or a pile) opens it big in the middle of the screen (`pickDialog`, `S.ui.sel`):
  its effect in words, its cost and, only on your turn and for a card that is not covered, Play / Play free / Discard / Take. Esc,
  a click outside or Close dismisses it. There is no "take a card" panel and the table shows no per-stack token counts; a "tokens" chip by the Landmark piles
  (`tokenSupplyDialog`) lists all 18 tokens (3 per Race) with who holds each, and the Grey Havens prompt lists what is left per Race. Mordor's, Arnor's and Lindon's Unit groups stand off the volcano and the neighbouring plaques; pieces always paint above every plaque (`.rgn` is placed with margins, not a transform, so a region is no stacking context).
- The log, the chat and the emoji reactions are one drawer ("Chat & log", as in Harmonies): closed by default and never
  remembered, opened by the 💬 button (it may cover the table); a new message only adds an unread count to the button.
  An emoji sends a reaction that pops up big over the map on every other screen (a small echo by your own name on yours).
  There are no hints. Nothing animates while the table waits: pulses are opacity/transform on HTML only.
