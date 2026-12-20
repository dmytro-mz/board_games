# Flip 7 — project map

Goal: Flip 7 (Eric Olsen, The Op, 2025) in the browser for 3–18 players with bots for empty seats. Rules from the owner's
rulebook (`25_FLIP_7_TB_RULES`, ruleset 3.1) and the publisher's *FAQ / Edge Cases* (v1.5). All art (cards, icons) is our own SVG.
The root `CLAUDE.md` rules apply too.

## Layout and dependency direction (never import "upwards")

```
flip7/game/   rules engine, pure Python, no I/O, seeded randomness                                (lowest layer)
  cards.py     the 94 cards as ints, kinds / values / types, `line_score`
  engine.py    Game (step / legal_actions / view / snapshot / check), View, IllegalMove
flip7/bots/   counter.py (the one strong bot) · baseline.py (random, thumb, careful: yardsticks, not in the lobby) · __init__ (REGISTRY)
flip7/runner.py play_game(bots, seed)          flip7/cli.py  `bg flip7 eval -a counter,thumb,thumb,careful`
flip7/web/    room.py (sync table, bots via plan()/think) · spec.py (tile + backend) · static/ (client)
```

## Commands

- Tests: `uv run pytest tests/flip7 -n 8`
- Bot strength: `uv run bg flip7 eval -a counter,thumb,thumb,careful -n 200`
- See the UI: `uv run python scripts/flip7/demo.py --stage lobby|play|assign|scores|over [--players 4] [--round 3] [--seed 3] [--size 390x844] [--tracker]`
- Click through a game in Chrome: `uv run python scripts/flip7/ui_check.py [--players 18] [--motion] [--touch --size 390x844] [--tracker] [--rounds N] [--shots]`

## Rules engine (rules that are easy to get wrong)

- 94 cards: 79 Number cards (one 0, one 1, two 2s … twelve 12s), +2 +4 +6 +8 +10 and ×2 (one each), and three each of
  Freeze, Flip Three, Second Chance. Card ids: 0–78 numbers (grouped by value), 79–84 modifiers, 85–87 Freeze, 88–90 Flip Three, 91–93 Second Chance.
- A round: everybody is dealt one card (starting left of the dealer, the dealer last), then Hit or Stay goes round from the left of the dealer
  among the players still in; a player must hit with nothing in front of them (Stay needs a card in front). A second Number card of a value in
  the line busts (score 0) unless a Second Chance saves (both cards are discarded; the turn is over). Seven different Number cards (the 0 counts)
  end the round at once for everybody: +15. Everybody who did not bust scores their line, including players still in when the round ends.
- Score of a line: Number cards, ×2 if the ×2 is there (it doubles only Number cards, never the +N cards), then +N cards, then +15 for a Flip 7.
  A ×2 with no Number card is worth nothing; +N cards alone score.
- The game ends at the end of the round in which somebody has ≥ 200 and there is a **single** highest total; a tie at the top means another round
  for everybody (FAQ 9). The dealer moves left every round; the first dealer is drawn by the generator.
- Action cards (a Freeze or Flip Three drawn on a Hit or in the deal is handed to any player still in, oneself too; forced onto oneself when
  alone). The chain rules (FAQ 14–16) are modelled with a stack of frames (module docstring of `engine.py`): a Freeze / Flip Three drawn
  *while flipping three* is set aside, handed out in the order flipped after the three cards, takes effect one by one in the order handed out,
  and is discarded if the flipper busts / flips 7 or its target is no longer in the round (also: Freeze then Flip Three on one player → the
  Flip Three is discarded; two Flip Threes on one player → they flip for the second). A Second Chance drawn while flipping is kept at once (and
  usable in the same flip) or, if one is held, handed to another player still in without one (discarded if none).
- After a Flip Three / Freeze chain, Hit or Stay resumes with the player after the one who drew the original card (FAQ 19). A player who got
  cards through a Flip Three before the dealer reached them is not dealt another (FAQ 18: they are asked Hit or Stay in the round).
- A Freeze card and the frozen player's line stay face up until the round is over; a bust card stays in the line, shown as the duplicate.
- The discard pile is shuffled into a new draw pile only when the draw pile runs out (mid-round too; lines stay). If no card is left anywhere the
  round ends where it stands (`reason: "exhausted"`, covered by the 18-player test).
- Phases: `turn` (Hit/Stay) / `assign` (who gets an Action card; resolved without asking when there is one possible target) → `round_over`
  (the room deals again after a pause, `next_round()`) or `over`. `legal_actions(seat)` is the single source of truth; `step` rejects anything
  else (also `True`/`1.0` for a seat) and leaves the state untouched. `check()` verifies that the 94 cards are each in exactly one place.
- `View.unseen` is what the next draw comes from: the draw pile, or the discard pile when the draw pile is empty (the discard is shuffled back in on that draw).
- Hidden information: only the order of the draw pile. Every line is public and so are the cards left in it (all minus table minus discard), which
  is what `View.unseen` and the snapshot's `remaining` (counts by card type) carry.

## Readings (the rulebook is silent; decided here, ask the owner before changing)

- Up to 18 players, the most a single 94-card deck is meant for (the rulebook: "3+ players", a second deck above 18); one deck here. The owner confirmed this.
- The deal and the Hit-or-Stay turns both start with the player left of the dealer; a player who was dealt an Action card they gave away counts
  as dealt (they may have no card in front and must Hit).
- A busted player's duplicate card is shown in the line; the Second Chance saves *and* ends that Hit (the turn comes round again).

## The Card Counter

One bot, deliberately strong, sees only `Game.view(seat)`. It knows exactly what is left in the draw pile and works with *lines*
(Number cards held as a bit mask, +N points, ×2, Second Chance): `tail(line)` is the optimal stopping value drawing only Number cards (exact
probabilities of the pile, fixed), `value(line, depth)` looks the first two draws ahead with every kind of card (Freeze / Flip Three drawn on
the way are handed on, modifiers change the line, a duplicate busts unless a Second Chance is held). Hit when drawing is worth more than the
line, Stay otherwise; in the race to 200 a line that wins the game is worth more (`Utility`). When an opponent has already banked a game-ending total (stayed or frozen, ≥ 200) that staying cannot match, the
only thing that counts is getting past it (`Utility.chase`): it gambles on the best chance, with any line. An empty draw pile counts as the discard pile (it is shuffled back in). Freeze goes where it takes away the most
(`value − stay` of an opponent), Flip Three where three forced cards cost the most (or to itself when that is best), a spare Second Chance to the
player who profits least. No randomness, a few ms per decision. Measured (`bg flip7 eval`): it wins about 58% of four-player games against two
"hit to 20" bots and a careful one (chance: 25%), and about 40% against three "hit to 28–36" bots.

## Web

- `Room` follows `boardgames.table.Table`, driven by `plan()`: bot decisions, the turn timer, the pause between rounds, timeouts → autopilot
  (also the Counter). After each event the next bot waits for the browsers' animation time (`EVENT_SECONDS` = `MS` in `state.js`; a test compares them).
- A snapshot is the public state (`players`: lines, status, points; `pending`: the Action card waiting for a target; `flips`: Flip Threes being
  resolved; `remaining`: the pile's contents by type; history) plus `me` (`my_turn`, `legal`).
- Client (vanilla ES modules): `state.js`, `cards.js` (SVG cards), `table.js` (lanes: the other players' on top, yours below; dock: piles, Hit / Stay or
  who gets the Action card; round scores; the odds helper), `anim.js` (the events replayed on a copy of the game, `S.anim.g`: card flights from the
  pile, bust / freeze / flip stamps; a state arriving meanwhile waits in the queue), `lobby.js`, `final.js` (score pad, ranking), `rules.js`, `sound.js`, `app.js`.
- The table never changes size during a game (`ui_check` fails if the status bar, board or dock height moves); lines overlap instead of growing.
- Big tables (up to 17 opponents): three rows of lanes from 11 opponents on; a lane never gets smaller than one whose cards can be read, so the
  other players scroll inside the board when the rows do not fit (the board itself keeps its size); with more than 7 possible targets the dock only
  says "Tap the player" and the lanes carry short "Give" buttons.
- Animations: a flyer goes from the pile (or the giver's row) to the slot where the card will lie (`slot()` in `anim.js`; a `DOMRect` cannot be
  spread into a plain object, use `box()`); `ui_check` fails if a flyer is ever parked in the corner of the page. Freeze / Flip Three have no floating
  label (flight, stamp, badge and status line say it); a card held to hand out sits under the lane head, never over the points.
- The lobby shows the seated players plus one empty "Next place" (at least four rows, at most 18).
- *Odds helper* (table setting, off by default as in the box): the cards left in the pile and your chance of a bust.
