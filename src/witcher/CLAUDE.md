# The Witcher Adventure Game — project map

Goal: the physical game (Fantasy Flight / CD Projekt RED, rules reference and learn-to-play booklet) in the browser, 2-4
heroes (people or bots), with Epic Adventuring (five quests). The owner's decisions are marked **(owner)**; the root
`CLAUDE.md` rules apply. All art is our own SVG drawn in the browser; card **texts are written from the effect programs**
(`game/text.py`), the published card texts and flavour are never copied.

## Layout and dependency direction (never import "upwards")

```
witcher/game/      rules engine, pure Python, no I/O                                          (lowest layer)
  data.py          the map (17 places, 6 regions, routes with junctions), heroes, dice faces, war track
  fx.py            the effect language: constructors of the ops a card is made of (lead(), battle(), choose() …)
  cards.py         all 322 cards as data: titles, effect programs, abilities (ab()), flags
  text.py          words for the cards, written from the programs (icon tokens like {r} {sw} {ff})
  public.py        the catalogue the client gets once (cards with their words)
  engine.py        Game: setup, turn menu, operations, quests, trade, end of game, snapshot / view / check
  effects.py       the interpreter: `op_<name>` per op, hero actions, obstacles, war track, `cu_<name>` card specials
  fight.py         battle: dice, card modifications, outcome clauses
  abil.py          abilities of development and good fortune cards: who can use what now, and using it
witcher/bots/      wolf.py (heuristic player: prompts, battle, turn plan) · worth.py (what effects, wounds, fights and
                   regions are worth to a hero; one `Worth` per decision) · base.py (Bot, RandomBot) · REGISTRY: wolf
witcher/runner.py  play_game(bots, heroes, seed)        witcher/cli.py  `bg witcher eval -a wolf,random -n 50`
witcher/web/       room.py (sync table) · spec.py (tile + backend) · static/ (vanilla ES-module client)
```

## Commands

- Tests: `uv run pytest tests/witcher -n 8` (rules, data, web protocol, bots)
- Random games with the invariants checked after every step: `uv run python scripts/witcher/fuzz.py -n 100 [--epic]`
- Bot strength: `uv run bg witcher eval -a wolf,random -n 50` · `uv run python scripts/witcher/duel.py -n 20 -a wolf,wolf,random`
- See the UI: `uv run python scripts/witcher/demo.py --stage lobby|start|play|over --out shots/witcher/x.png` · every
  overlay, the phone table, a full hand and a battle result: `uv run python scripts/witcher/shot.py`
- Click through whole games in Chrome: `uv run python scripts/witcher/ui_check.py [--steps 3000] [--shots] [--size WxH]`

## Rules engine

- **A game is plain data plus a stack of effect frames.** `Game.stack` holds `[ops, index, ctx]`; `run()` executes ops until a
  decision is needed: `Game.pending` is a prompt owned by one seat (`turn` = the menu, `choose`, `colour`, `row`, `region`,
  `cards`, `move`, `count`, `trade`, `dice`, `btstart`, `battle`) and `cont` says which `c_<name>` method takes the answer. A
  card therefore may stop in the middle (a battle inside an investigation card inside a foul fate card) and go on later.
- `legal_actions(seat)` is the single source of truth; `step` checks the action against it (trade offers are validated by
  `_check_trade`) and raises `IllegalMove`, leaving the state untouched. After every step `check()` holds (no card twice).
- A turn: operations any time → action → operations → action → operations → one obstacle of your region (none: the war track
  advances; all ignored: it does not). An action needs an open space (no action token, no wound), never twice a turn; delay
  turns your next action into `stand`. The end comes when someone completes the 3rd (5th) main quest: they finish the turn,
  every other hero plays one more turn. Ranking: VP, quests, leads+gold (proof turned back into leads), earliest last turn.
- Dice: three battle dice plus the hero's dice; results are counted live (`bt_res`), cards modify (`adj`), a dodge and a sword
  make a shield. When nothing can be played the battle resolves itself (the client then shows the result from the events:
  `fx.js` `unseenBattles`). Clauses run sword, shield, ritual.
- The hero decides whatever the rules leave open: which wound, foul fate token, marker or monster goes (`op_mend`, `op_flip`,
  `lift_fate`, `drain`, `pick_obstacle`), which regions get a monster when the stack runs short (`op_spread`). A prompt opens
  only when the candidates differ. An option the hero cannot fulfil is never offered (`can_do`).
- Card text → rules: effects are the ops in `cards.py`; kept cards (tasks, trait cards, standing effects) live in `held`; a
  few cards need a special (`cu_*`). `tests/witcher/test_data.py` fails when a card uses an op nobody implemented.
- Hidden information: others' good fortune hands, decks and their order, face-down monsters (identity), the cards a hero is
  choosing between. `snapshot(viewer)` never carries them: a prompt goes to everybody but its owner as an allow-list
  (`pending_public`: kind, who, an open source card, a card count, a trade offer), so a new prompt field is hidden by default.
  Good fortune cards in play with markers are open (`gfup`). `view(seat, rng)` deals everything unknown again for a bot.
- Turn timer (`room.py`): the active hero's clock stops while another seat decides. When it runs out the seat is marked and
  `plan()` plays it like a bot until the turn ends.

## Readings of the rules (ambiguous or decided here; ask the owner before changing)

- **(owner)** The printed support chart is only a reminder and is not shown; a support quest costs what the owner's card says
  (returned to the supply), the helper gets 6 VP, the owner 3 VP. A free "go to" side quest is never automatic; ending the turn
  with one waiting asks once.
- First player: random (lobby switch), seating order too. Heroes are picked in the lobby or dealt.
- A foul fate token that cannot go where it should (the region has one) goes to the active hero's sheet; no open space = lose
  2 VP each. A wound with no free woundable space also costs 2 VP. VP never drop below 0 and the track wraps past 80.
- Kept good fortune cards with markers (Bodyguard, Dwarven Armorer, Healer's Tools) enter play with three markers when first used.
- Yarpen's and Geralt's chargeable development cards enter with no markers (Brew / companions / quest rewards place them).
- Card texts follow the physical edition where it is known to differ from the digital data: Divination looks at any deck (the
  shared ones and every hero's development deck), the Lodge Ring returns a marker to the Spell that just spent one, Regan
  Dahlberg drives an obstacle off and Paulie Dahlberg places markers.
- Yarpen's rest clears at most one armor space; other healing has no such limit.
- "Setback" cards are the ones the digital data marks as such (10 per deck).
