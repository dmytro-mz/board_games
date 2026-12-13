# Wizard — project map

Goal: Wizard (Ken Fisher's trick-taking card game, the owner's rulebook `Wizard_Rules.pdf`) in the browser for 3–6 players
with bots for the empty seats. 60 cards (four colours of 1–13, four Wizards, four Jesters), a round per card dealt, exact
bids. All art is our own SVG. The root `CLAUDE.md` rules apply too.

## Layout and dependency direction (never import "upwards")

```
wizard/game/   rules engine, pure Python, no I/O, seeded randomness                                (lowest layer)
  cards.py      the 60 cards as ints, lookup tables, `trick_winner`, `legal_cards`, `led_suit`, `points`
  engine.py     Game (step / legal_actions / view / snapshot / check), Options, View, IllegalMove
wizard/bots/   archmage.py (the one strong bot) · sim.py (rule-of-thumb estimate, quick card policy, playouts, dealing
               the unseen cards) · baseline.py (random, thumb: yardsticks, not in the lobby) · __init__ (REGISTRY)
wizard/runner.py play_game(bots, seed, options)       wizard/cli.py  `bg wizard eval -a archmage,thumb,thumb,random`
wizard/web/    room.py (sync table, bots via plan()/think) · spec.py (tile + backend) · static/ (client)
```

## Commands

- Tests: `uv run pytest tests/wizard -n 8`
- Bot strength: `uv run bg wizard eval -a archmage,thumb,thumb,random -n 40 [--bidding hidden] [--no-even]`
- See the UI: `uv run python scripts/wizard/demo.py --stage lobby|bid|trump|play|scores|over [--players 4] [--round 9] [--tricks 3] [--seed 4] [--size 390x844]`
- Click through a whole game in Chrome: `uv run python scripts/wizard/ui_check.py [--players 6] [--hidden-bids] [--no-even] [--touch --size 390x844] [--motion --delay 1] [--rounds N] [--shots]`
- Film an animation: `uv run python scripts/wizard/frames.py --what deal|play|trick` → `shots/wizard/frames/` (a contact sheet)

## Rules engine (rules that are easy to get wrong)

- Cards are ints: 0–51 number cards (`suit * 13 + rank - 1`, suits red, yellow, green, blue), 52–55 Wizards, 56–59 Jesters.
- A game is `60 // n` rounds (3 players 20, 4: 15, 5: 12, 6: 10); round r deals r cards each; the last round deals all 60 so there is
  no trump. The card after the deal is turned up: a colour sets the trump, a Jester turns down (no trump), a Wizard lets the
  dealer name the colour (phase `trump`, then `bid`). The dealer moves left (seat + 1) every round; bidding and the first lead start
  left of the dealer; the winner of a trick leads the next.
- Who wins a trick (`cards.trick_winner`): the first Wizard; else the highest trump; else the highest card of the led colour;
  all Jesters: the first one. The led colour is that of the first non-Jester card (none when that card is a Wizard).
- Following (`cards.legal_cards`): you must follow the led colour if you hold it; Wizards and Jesters may always be played; with
  none of the colour anything goes. Leading: anything.
- Scoring: right bid 20 + 10 per trick, wrong −10 per trick over or under. The highest total after the last round wins; a tie is shared.
- Phases: `trump` → `bid` → `play` → `round_over` (the room deals again after a pause, `next_round()`) or `over`. `legal_actions(seat)`
  is the single source of truth; `step` rejects anything else (also `True`/`1.0` for ints) and leaves the state untouched.
- Table rules (`Options`, from the rulebook's variations): `bid_mode` "turn" (default: bids said in the open, one after another) or "hidden"
  (everybody bids at once, revealed together: the rulebook's *hidden bid*); `no_even` (the rulebook's optional rule: the last bidder, the
  dealer, if *alone* in the lead on the score pad, may not bid so that the bids add up to the tricks of the round; a tie for the lead is
  free; only with bids in turn). The *delayed reveal* variation is not implemented.
- Hidden information: other hands and the undealt cards. `snapshot(viewer)` carries the viewer's own hand and legal cards only;
  `view(seat)` (the bots' input) is a copy of the same knowledge. In hidden-bid mode the bids stay `None` for everybody else until the reveal.
  The turned-up card (also a turned-down Jester) and every played card are public.
- Invariants (`Game.check`, tested on random games of every size and mode): every card in exactly one place (hands, trick, past tricks,
  turned card, undealt), tricks won add up to tricks played, bids in range, scores equal the sum of the round points.

## Readings of the rulebook (it is silent; decided here, ask the owner before changing)

- The first dealer is drawn by the game's generator instead of "high card deals".
- A Jester led and then a Wizard: the Wizard wins and nobody has a colour to follow (the same as a Wizard led).
- A round ends when the last trick is won; the scores show for about seven seconds, the host may deal at once.
- Rounds are not shortened: a game always runs until all 60 cards are dealt.

## The Archmage

One bot, deliberately strong; it sees only `Game.view(seat)`. *Bidding*: it deals the cards it cannot see to the other seats many times
(a world is weighed by how well each hand fits what its owner bid, the cards a seat failed to follow are kept away from that colour) and
plays the whole round out on each world for every bid it considers; the bid with the best average score wins. *Playing*: the same worlds,
each legal card (cards that act alike are tried once) is played first and the round played out; the best average round score wins.
Playouts use one quick policy (`sim.pick`): the cheapest winner while a player needs tricks, the highest loser once they have enough.
The trump colour after a Wizard is the one with the best hand estimate. A decision is a fixed number of playouts (never a clock):
30–70 ms on average and 0.2 s at most, so it runs through `Table.think` in a thread; its randomness is its own seeded generator. The autopilot (timer, absent player)
is the same bot. Measured (`bg wizard eval`): against three calibrated rule-of-thumb bots it wins 58 of 60 four-player games (mean score about +400 against
+130); its bids come true about 65% of the time in self-play (the rule of thumb alone: 45%). `sim.worth` scales the hand estimate so an average hand is
worth `r / n` tricks: without that calibration the bot's bid reading was off and its bids came true half as often as they do now.

## Web

- `Room` follows `boardgames.table.Table`, driven by `plan()`: bot decisions, the turn timer (everybody bidding at once shares one clock),
  the pause between rounds, timeouts → autopilot. After each event the next bot waits for the browsers' animation time
  (`EVENT_SECONDS` = `MS` in `state.js`; a test compares them).
- A snapshot is the public state plus `me` (own hand, legal cards, forbidden bid, `my_turn`, own bid). `played` (the cards gone this round) is
  public and only shown when the table's *Cards gone* helper is on.
- Client (vanilla ES modules): `state.js`, `cards.js` (the SVG cards, emblems, Wizard hat, Jester cap, card back, one shared `<defs>`),
  `table.js` (felt, seats on an ellipse with the viewer at the bottom, trick slots in front of each seat, trump pile, round panel, dock with
  the bid buttons, the hand), `anim.js` (the events replayed: deal, trump turn-up, bids, card flights, trick highlight and sweep, score
  bubbles), `lobby.js`, `final.js` (score pad, final ranking), `rules.js`, `sound.js` (synthesised), `app.js`.
- States queue behind the animation of the previous one (`S.busyUntil`); the state itself is drawn in its final form at once, and the
  middle of the felt shows `S.stage` (the trick as the events put the cards down) while the won-trick count of a plate is held back
  (`S.stage.pendingWin`) until the cards are swept to the winner. The round scores wait for the sweep (`S.ui.panelAt`).
- Hand: Wizards, then colours (high to low), Jesters. Cards you may play are bright, the others dimmed; a click plays, on a touch screen
  the first tap lifts a card and the second plays it. A hand that does not fit in one row overlaps itself or wraps to rows.
- **The table never changes size during a game** (`ui_check` fails if the status bar, felt, dock or hand height moves): the status bar is
  one fixed height (one line on a wide screen, two fixed rows on a phone; chips never wrap, the text is one line with an ellipsis; what
  goes in it is listed in `table.js` above `trumpLabel`); the dock holds an invisible copy of its largest content (the bid buttons of the last
  round) in the same grid cell; the hand box has the height of the biggest hand of the game (`--hand-h`, set in `layout()`), cards sit at its bottom.
  A new thing in these bars must fit the fixed room, never grow it.
- Nothing animates while the table waits: the turn ring pulses `opacity` on a pseudo-element only.
