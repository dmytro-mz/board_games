# Splendor — project map

Goal: Splendor (Marc André, Space Cowboys 2014) in the browser for 2–4 players with a strong bot for empty seats, following
the owner's rulebook (`splendor.pdf`), the card list (`Splendor_Card_List_with_Pics.pdf`, checked against the A5 card sheet
`Splendor_Cards_A5_V1.1.pdf`) and the one-page brief (`Splendor_Brief_by_Liumas_2014-05b.pdf`). All art (gems, chips, card
scenes, noble portraits, deck backs) is our own SVG; the published artwork is never copied. The root `CLAUDE.md` rules apply too.

## Layout and dependency direction (never import "upwards")

```
splendor/game/data.py     the 90 cards and 10 nobles (the levels are derived, see its docstring)       (lowest layer)
splendor/game/engine.py   rules engine, pure Python, seeded randomness only for the decks and the nobles
splendor/bots/            features.py (the numbers the Merchant reads off a position, tuned weights) · merchant.py (the bot)
                          sim.py (`Race`: a seat's solo race to 15 points, the greedy policy) · baseline.py (random, greedy:
                          yardsticks, not in the lobby) · __init__ (REGISTRY)
splendor/runner.py        play_game(bots, seed)       splendor/cli.py  `bg splendor eval -a merchant,greedy -n 300`
splendor/web/             room.py (sync table, bots via plan()/think) · spec.py (tile + backend) · static/ (client)
```

## Commands

- Tests: `uv run pytest tests/splendor -n 8`
- Bot strength: `uv run bg splendor eval -a merchant,greedy,greedy -n 300` (seats rotated; random and greedy are yardsticks)
- See the UI: `uv run python scripts/splendor/demo.py --stage lobby|play|mid|late|return|noble|over [--players 3] [--size 390x844] --out x.png`
- Click through a whole game in Chrome: `uv run python scripts/splendor/ui_check.py [--players 3] [--motion] [--shots] [--size 390x844]`
  (`--motion` plays with animations and fails if a card stays invisible after they end)
- Re-tune the Merchant: `uv run python scripts/splendor/tune.py [--gens 14 --games 96]` (evolution strategy over `features.WEIGHTS`)

## Rules engine (rules that are easy to get wrong)

- Gems are 0..4 = diamond (white), sapphire (blue), emerald (green), ruby (red), onyx (black); 5 is the gold joker.
  Bank per gem colour 4 / 5 / 7 for 2 / 3 / 4 players, always 5 gold; nobles = players + 1; four face-up cards per level.
- A turn is one atomic action (`legal_actions()` is the only source of truth; `step` accepts exactly that list):
  `take3` (three different colours; **as many as there are if fewer than three colours are left**, the one-page brief says so),
  `take2` (a colour with at least 4 left), `reserve` (face-up card or the top of a deck, hand ≤ 3, a gold if any is left),
  `buy` (market or hand). A market slot is refilled at once (stays empty when its deck is empty). `pass` exists only when nothing
  else is possible (empty bank, no card to buy or reserve).
- More than ten tokens at the end of the turn: phase `return`, the same player gives back exactly the excess in one action
  (`{"type":"return","tokens":[6 counts]}`, any colours, gold and the tokens just taken included). Then, after a purchase only,
  nobles: one visitor is claimed automatically, several → phase `noble` and the player picks. One noble per turn.
- Payment: the cost less the bonuses; gems are spent first and gold only for what is missing (never a choice, it is never better).
- End: 15 points (cards + 3 per noble) at the end of a turn sets `final`; the game ends when seat n−1 has played (seat 0 always starts;
  the lobby can shuffle seats). Most points, then the fewest purchased cards, else shared (`result["winners"]`).

## Invariants (tested, `Game.check`)

Gems per colour and gold are conserved between bank and hands; the 90 cards are exactly once in decks, market, hands and purchases;
a row with cards left in its deck is full; nobles are conserved; bonuses and points equal what the purchases say; hands ≤ 3; at most
ten tokens outside the `return` phase. `legal_actions` equals an independent oracle in the tests, and everything else is refused
(JSON `true` is not colour 1). Hidden: the decks' order and cards another player reserved blindly from a deck (`snapshot(viewer)`
shows their level only; `view(seat, rng)` deals the unseen cards anew, from a sorted pool so the real order never shows).

## The Merchant (the one bot)

It plays a turn by playing each legal action on a copy (hidden cards dealt anew, a deck reservation judged on three sampled cards)
and reading the position with a linear value: 16 numbers per player (points, points², bonuses, colours owned, gems, gold, noble
progress, affordable cards and their best points, "reach" = cards weighted by points and how few tokens they lack, how much of the
face-up costs the bonuses cover, hand size and points, hoarding above 8, bonuses in demanded colours, points above 9), mine against
the **average rival**. The 16 weights were tuned by an evolution strategy against the greedy yardsticks and itself (`tune.py`). ~3 ms a
move, so it runs in a worker thread (`Table.think`); the autopilot (timer, absent player) is the same bot.
Strength (`bg splendor eval`, seats rotated, 300 games): against the greedy policy it wins 80 % with two players, 66 % with three (33 % by chance)
and 49 % with four (25 % by chance). What did *not* work: searching the greedy policy's solo races (`sim.Race`) to compare who reaches
15 first: the races are too chaotic for the small differences between actions; `Race` stays as the greedy yardstick.
Its games run long (about 25 rounds) because it prefers a big engine of cheap cards; that is what beat the yardsticks.

## Web

- `Room` follows `boardgames.table.Table`, driven by `plan()`: bot moves, a forced `pass`, human timeouts. After each event the next step
  waits for the browsers' animation time (`event_seconds` = `EVENT_MS` in `state.js`).
- A snapshot is public plus the viewer's own blind cards, and `me.legal` = every legal action for the player on turn. The client lights
  cards and bank piles from it and matches its selection against it (`actions.js`); it never decides legality.
- Client (vanilla ES modules): `sprite.js` (gem and chip symbols), `cards.js` (card faces with generated scenes: mines, ships, palaces;
  nobles with `zoomNoble`; deck backs), `nobles.js` (the ten portraits: `CAST` parameters → SVG; `scripts/splendor/gallery.py` draws them large), `board.js` (a player's place: tokens, bonus stacks, hand, nobles), `table.js` (rail, nobles + rows + bank, dock),
  `actions.js` (selection → action), `anim.js` (flights), `lobby.js`, `final.js`, `rules.js`, `sound.js`, `app.js`.
- Animations: a state is rendered first; cards and nobles that arrive are in `S.hold` (their `data-slot` keys) and invisible until their flight
  lands; tokens only fly (counts are right at once). Nothing loops; the only looping animations are opacity pulses.
- Input: click gems (three different, or one colour twice) then *Take gems* (Enter); click a card then *Buy* or *Reserve*, or click a deck to
  reserve blind; Esc drops the selection; when holding too many tokens click your own tokens to choose what to give back.
