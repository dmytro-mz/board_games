# Schadenfreude — project map

Goal: Schadenfreude (studio Turbine; the owner's rulebook `Schadenfreude_Rulebook_English.pdf`, the official rules sheet
`Schadenfreude_Official_English_Rules.pdf` and the condensed rules `Schadenfreude_Condensed_Rules.pdf`) in the browser for 3–5
players with a strong bot for the empty seats. 50 cards (four suits of −3, −2, −1, 1–9 and two Jesters 0 and 10), tricks that
are won by the *second* highest card, a score pile whose equal values cancel, a marker that wants to end near 40 without
passing it. All art (cards with their characters, suit emblems, the Jester, the card back, the players' pieces, the tower board) is our own SVG, drawn
in the mood of the box (dark, saturated, sinister; the published artwork is never copied).
The root `CLAUDE.md` rules apply too.

## Layout and dependency direction (never import "upwards")

```
schadenfreude/game/   rules engine, pure Python, no I/O, seeded randomness                          (lowest layer)
  cards.py             the 50 cards as ints, lookup tables, `trick_winner`, `legal_cards`, `led_suit`, `winners_of`, `standings`
  engine.py            Game (step / legal_actions / view / snapshot / check), View, IllegalMove
schadenfreude/bots/   schemer.py (the one strong bot) · sim.py (quick card policy, playouts, dealing the unseen cards, `Futures`:
                      the value of a position between rounds) · baseline.py (random, thumb: yardsticks, not in the lobby) · __init__ (REGISTRY)
schadenfreude/runner.py play_game(bots, seed)     schadenfreude/cli.py  `bg schadenfreude eval -a schemer,thumb,thumb,random`
schadenfreude/web/    room.py (sync table, bots via plan()/think) · spec.py (tile + backend) · static/ (client)
```

## Commands

- Tests: `uv run pytest tests/schadenfreude -n 8`
- Bot strength: `uv run bg schadenfreude eval -a schemer,thumb,thumb,thumb -n 400` (seats rotated; random and thumb are yardsticks)
- See the UI: `uv run python scripts/schadenfreude/demo.py --stage lobby|play|mid|scores|over [--players 4] [--round 1] [--tricks 3] [--size 390x844]`
- Click through a whole game in Chrome: `uv run python scripts/schadenfreude/ui_check.py [--players 5] [--motion] [--touch --size 390x844] [--rounds N] [--shots]`
  (fails on JS errors, a stuck table, a table that changes size, a marker outside the track, a felt that does not show the trick)

## Rules engine (rules that are easy to get wrong)

- Cards are ints: 0–47 number cards (`suit * 12 + index`, index 0..11 = ranks −3, −2, −1, 1…9; suits dagger (blue), potion (yellow), helm (green), axe (red)), 48 and 49 the
  Jesters (Wild 0 and Wild 10). Three players use 38 cards: −2, −1 and 9 of every suit are taken out. Hand 12 cards (10 with five players);
  with three or four players two cards stay aside, hidden (the engine keeps them, nobody sees them).
- Following (`cards.legal_cards`): the suit led is that of the first card that is not a Jester; you must follow it if you hold it; a Jester
  may always be played (even with the suit in hand) and counts as a card of the suit led. With none of the suit anything goes, including
  not playing a Jester. While only Jesters (or nothing) are on the table there is no suit and anything goes.
- Who wins (`cards.trick_winner`): the *second highest* card among those that follow the suit (Jesters included, by their value 0 or 10);
  a lone follower wins. Cards that did not follow cannot win.
- Taking: the winner takes the card they played and every card that did not follow suit (a Jester played by someone else counts as a card
  of the suit and is discarded). The other cards of the suit are discarded. The winner leads. A card whose *value* (any suit) equals one
  already in the winner's pile cancels it: both are discarded. Cards are taken one at a time, so with three of a value one stays.
- Round end: every marker moves up by the value of its pile (never below 0). If nobody is over 40 the cards are shuffled and dealt again; the
  lowest marker leads (a tie is drawn by the game's generator). If anybody is over 40 the game ends: those over 40 are out, the highest of the
  rest wins, and a tie for it loses (`cards.winners_of`).
- Phases: `play` → `round_over` (the room deals again after a pause, `next_round()`) or `over`. `legal_actions(seat)` is the single source of
  truth; `step` rejects anything else (also `True`/`1.0` for a card) and leaves the state untouched.
- Hidden information: the other hands and the aside cards. Score piles and every played or discarded card are public.
  `snapshot(viewer)` carries the viewer's own hand and legal cards only; `view(seat)` (the bots' input) is a copy of the same knowledge.
- Invariants (`Game.check`, tested on random games of every size): the deck is conserved over hands, trick, piles, discard and aside; no pile
  holds a value twice; hands differ by at most one card; the markers equal a replay of the rounds' gains.

## Readings of the rulebooks (they are silent; decided here, ask the owner before changing)

- The first leader is drawn by the game's generator ("in some way"); a tie for the lowest marker after a round is drawn too.
- A tie for the best score at or below 40 loses and the next *level* is looked at in turn (the rulebooks name only the first step); if no
  level has a single holder (or everybody is over 40) nobody wins and the game says so.
- The rulebook's 3-player note "pull out the card marked with a tower" is the condensed sheet's "remove −2, −1, 9 of each suit".
- A game has no round limit (the rules have none); real games last two to four rounds.

## The Schemer

One bot, deliberately strong; it sees only `Game.view(seat)`. For each card it may play (cards that act alike are tried once) it deals the
cards it cannot see to the other seats and the aside slot many times (never a suit a seat has shown it could not follow), plays the card, then
plays the rest of the round out with one quick policy for every seat (`sim.pick`: a seat that still has more than 16 below 40 once its pile is
counted wants points and plays to be the second highest; a seat with less wants to stay out of them and dumps its high cards). The round's
result is turned into a win chance for the bot's seat: if somebody went over 40 it is the rule's winner; if not, `Futures` plays fixed random
futures (gains drawn from the measured distribution of a round) to the first bust. The card with the best average wins. A decision is a fixed
number of card plays (`PLAY_BUDGET`, never a clock): about 0.1 s, 0.2 s at most, so it runs through `Table.think` in a thread; its randomness
is its own seeded generator. The autopilot (timer, absent player) is the same bot.
Measured (`bg schadenfreude eval`, seats rotated): against three rule-of-thumb bots (`thumb`) it wins 50% of 400 four-player games (25% by chance),
against two of them 68% of 400 three-player games (33% by chance), against four random players 43% of 300 five-player games (20% by chance).
The rule-of-thumb policy itself is hardly better than random, so a lot of the game is luck; the Schemer's edge comes from the search. What it
does not model: how the others' choices change with *its* play (the policy and the futures are fixed).

## Web

- `Room` follows `boardgames.table.Table`, driven by `plan()`: bot decisions, the turn timer, the pause between rounds, timeouts → autopilot.
  After each event the next bot waits for the browsers' animation time (`EVENT_SECONDS` = `MS` in `state.js`; a test compares them).
- A snapshot is the public state plus `me` (own hand, legal cards, `my_turn`). `piles`, `discard` and `played` are public; `played` is only shown
  when the table's *Cards gone* helper is on.
- Client (vanilla ES modules): `state.js`, `cards.js` (the SVG cards: a hand-inked frame, one painted-looking character per suit and the Jester, suit emblems, the laughing card back,
  pile chips, the players' pieces `meeple()`, one shared `<defs>`), `table.js` (score board, felt, seats on an ellipse with the viewer at the bottom, trick slots in front of each seat, aside and discard
  piles, round panel, dock with the hint, the hand), `anim.js` (the events replayed: deal, card flights, trick highlight and sweep to the winner's pile
  / the discard pile, pair pop, score bubbles), `lobby.js`, `final.js` (score pad, final ranking), `rules.js`, `sound.js` (synthesised), `app.js`.
- States queue behind the animation of the previous one (`S.busyUntil`); the state itself is drawn in its final form at once, except that while a
  won trick is still on the felt `S.stage.hold` keeps the piles, markers and discard count of the state before it (released when the sweep ends).
  The round panel waits for the sweep (`S.ui.panelAt`).
- The score board comes in two shapes of the same data: on a wide screen (`min-width: 900px and min-height: 580px`) the tower (`#tower`: 40
  numbered squares winding up from 1 to 40 as on the box, a start zone, a pit for 41+, a piece for every player and a list of the markers),
  on a narrow one the strip (`#track`). Both show, during the play, a dashed ring where the marker would land if the round ended now (`score + pile`,
  never below 0); only the visible one is rendered. Players are the pieces knight, viking, witch, queen, archer (seat order). Hand: Jesters, then the suits (high to low). Legal cards are bright, the others dimmed; a
  click plays, on a touch screen the first tap lifts a card and the second plays it.
- **The table never changes size during a game** (`ui_check` fails if the status bar, board, felt, dock or hand height moves): fixed-height status
  bar (chips never wrap), strip and pile rows; the dock holds an invisible copy of its largest content; the hand box has the height of the biggest
  hand. A new thing in these bars must fit the fixed room, never grow it.
- Nothing animates while the table waits: the turn ring pulses `opacity` on a pseudo-element only.
