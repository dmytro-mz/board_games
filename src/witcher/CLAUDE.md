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
  lore.py          the story lines on the quest cards, our own words (dress only: nothing reads them)
  public.py        the catalogue the client gets once (cards with their words, the enemies they make you fight)
  engine.py        Game: setup, turn menu, operations, quests, trade, end of game, snapshot / view / check
  effects.py       the interpreter: `op_<name>` per op, hero actions, obstacles, war track, `cu_<name>` card specials
  fight.py         battle: dice, card modifications, outcome clauses
  abil.py          abilities of development and good fortune cards: who can use what now, and using it
witcher/bots/      wolf.py (heuristic player: prompts, battle, turn plan) · worth.py (what effects, wounds, fights and
                   regions are worth to a hero; one `Worth` per decision) · last.py (the last turn: a search for the most
                   VP that can still be had) · base.py (Bot, RandomBot) · REGISTRY: wolf
witcher/runner.py  play_game(bots, heroes, seed)        witcher/cli.py  `bg witcher eval -a wolf,random -n 50`
witcher/web/       room.py (sync table) · spec.py (tile + backend) · static/ (vanilla ES-module client)
```

## Commands

- Tests: `uv run pytest tests/witcher -n 8` (rules, data, web protocol, bots)
- Random games with the invariants checked after every step: `uv run python scripts/witcher/fuzz.py -n 100 [--epic]`
- Bot strength: `uv run bg witcher eval -a wolf,random -n 50` · `uv run python scripts/witcher/duel.py -n 20 -a wolf,wolf,random`
- See the UI: `uv run python scripts/witcher/demo.py --stage lobby|start|play|over --out shots/witcher/x.png` · every
  dialog, prompt and result on the desktop and the phone table: `uv run python scripts/witcher/shot.py`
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
  `fx.js` `unseenBattles`). Clauses run sword, shield, ritual. `battle_public` names the monster or card being fought; the
  client has its clauses. A die whose result was spent or doubled is not rolled again (`reroll_sets`).
- Every roll of the hero dice outside a battle goes through `show_rolls` (a `roll` event and a log line); the client shows it
  and holds the question that follows back until the dice lie (`fx.js` `holdBack`).
- A card is offered only when one of its effects would do something now (`Abil.does`), with the extra cost only when that part
  would. Every good fortune card reaches the discard pile through `discard_gf` (Carmen reacts there).
- The log: `say` for a line; leads, proof and gold are collected (`note`) and told in one line per hero ("receives 2 red leads
  and 3 gold"). It never names a face-down monster or a card drawn in secret.
- The hero decides whatever the rules leave open: which wound, foul fate token, marker or monster goes (`op_mend`, `op_flip`,
  `lift_fate`, `drain`, `pick_obstacle`), which regions get a monster when the stack runs short (`op_spread`). A prompt opens
  only when the candidates differ. An option the hero cannot fulfil is never offered (`can_do`).
- Card text → rules: effects are the ops in `cards.py`; kept cards (tasks, trait cards, standing effects) live in `held`; a
  few cards need a special (`cu_*`). `tests/witcher/test_data.py` fails when a card uses an op nobody implemented.
- Hidden information: others' good fortune hands, decks and their order, face-down monsters (identity), the cards a hero is
  choosing between. `snapshot(viewer)` never carries them: a prompt goes to everybody but its owner as an allow-list
  (`pending_public`: kind, who, an open source card, a card count, a trade offer), so a new prompt field is hidden by default.
  An event about hidden cards is `gfdraw`, `peek` or carries `priv`: `Room._filter_event` strips its cards for the others.
  Good fortune cards in play with markers are open (`gfup`). `view(seat, rng)` deals everything unknown again for a bot and
  blanks the seed, the last events and the log.
- Turn timer (`room.py`): the active hero's clock stops while another seat decides. When it runs out the seat is marked and
  `plan()` plays it like a bot until the turn ends.

## Readings of the rules (ambiguous or decided here; ask the owner before changing)

- **(owner)** The printed support chart is only a reminder and is not shown; a support quest costs what the owner's card says
  (returned to the supply), the helper gets 6 VP, the owner 3 VP. A free "go to" side quest is never automatic; ending the turn
  with one waiting asks once.
- First player: random (lobby switch), seating order too. Heroes are picked in the lobby or dealt.
- A foul fate token that cannot go where it should (the region has one) goes to the sheet of the hero the effect speaks to (the
  active hero for the war track; Rules Reference p. 4); no open space = lose 2 VP each. A wound with no free woundable space also costs 2 VP. VP never drop below 0 and the track wraps past 80.
- **(owner)** A Dwarven Armorer is played during the hero's own turn, when operations are possible ("During your turn, play this
  card. Keep it and place 3 markers on it"): it lies face up with three markers from then on, open to everybody, and the markers
  are spent in later battles; from the hand it is no help. Bodyguard and A Healer's Tools work the same way: **unverified**,
  inferred from the Armorer (only their digital text is known).
- **(owner)** Divination looks at any deck, every hero's development deck included (confirmed by an FFG preview card).
- **(owner)** Bushwhacked!: "spend 2 leads or fight a battle" is confirmed (Rules Reference p. 8); its enemy (3 swords; failed: spend
  2 leads and become delayed) is known from the digital data only: **unverified**.
- Yarpen's and Geralt's chargeable development cards enter with no markers (Brew / companions / quest rewards place them).
- Card texts follow the physical edition where it is known to differ from the digital data: the Lodge Ring returns a marker to the Spell that just spent one, Regan
  Dahlberg drives an obstacle off and Paulie Dahlberg places markers.
- Yarpen's rest clears at most one armor space; other healing has no such limit.
- **Potions work once at each start of a battle** ("at the start of battle, you may spend 1 marker"), as A Healer's Tools works
  once per rest. The printed card does not say "once per battle", so two readings are possible.
- **A main quest is complete when its VP are scored**, before its consequences: Half a Century of Poetry, Winning Smile and Sore
  Joints look at that moment (a hero whom the consequences take to another region completed the quest where it was).
- A Deal with the Enemy: the three leads received are of one colour, none of which was given.
- Bernie Hofmeier: a marker completes one support quest, at once, of a hero elsewhere in the region.
- A Meeting with Shani: the hero picks the deck of every replacement card.
- Bad Luck!, Sore Joints: the hero picks which hero die is left out (only Geralt has a choice).
- A cancelled journey (Dangerous Travel) is still a travel action: Hide and Seek and Urgent Pursuit roll, travel cards are not offered.
- An effect that places a monster of a kind that has run out does nothing and asks nothing.
- "Setback" cards are the ones the digital data marks as such (10 per deck).
