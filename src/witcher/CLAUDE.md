# The Witcher Adventure Game — project map

Goal: the physical game (Fantasy Flight / CD Projekt RED, rules reference and learn-to-play booklet) in the browser, 2-4
heroes (people or bots), with Epic Adventuring (five quests). The owner's decisions are marked **(owner)**; the root
`CLAUDE.md` rules apply. Card **texts are written from the effect programs** (`game/text.py`), the published card texts and
flavour are never copied.

**Pictures (owner):** the 30 monsters and 4 heroes are the owner's pictures, `web/static/art/<name>-<kind>.avif`: `card`
672×504 and `token` 258×192 for a monster (`cards.js` `MONSTER_ART`), `portrait` 600×800 (lobby) and `avatar` 256×256
(every other place) for a hero. Some are published Witcher art; the owner committed them to the public repository
(2026-12-30). Everything else is our own SVG drawn in the browser, also the enemies that quest,
investigation and foul fate cards make you fight (they have no picture). **Where a picture is missing a drawing stands in**,
never a broken image: the config says whether the folder is there (`pictures`; without it none is asked for), `art.js`
`findPictures` tries one before the first view and notes any that fails later; `hasPicture` decides for each, `busts.js` has the heroes, `monsterArt` with `cards.js` `SHAPE` the monsters. A
drawing kept for later carries `pictureState()` in its key.

**Full screen:** the header's button (`panels.js` `fullButton`, table and lobby) asks the room page (`window.parent`) to fill the
screen, not the game's frame: what the room shows over a game (back to game selection) would be hidden behind the frame.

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
                   VP that can still be had) · tables.py (what games of the Wolf against itself say about each
                   development card) · base.py (Bot, RandomBot) · REGISTRY: wolf
witcher/runner.py  play_game(bots, heroes, seed)        witcher/cli.py  `bg witcher eval -a wolf,random -n 50`
witcher/web/       room.py (sync table) · spec.py (tile + backend) · static/ (vanilla ES-module client: app.js socket, layout,
                   clicks · pace.js the step this player has read up to · table.js map, player cards, tray ·
                   panels.js prompts and dialogs · fx.js news, motion and sound ·
                   hints.js what icons and actions mean · cards.js + art.js + busts.js drawings and pictures · lobby.js ·
                   style.css the pieces, game.css motion, dialogs, phones)
```

## Commands

- **Before you say you're done (owner: checks must not take an hour):** `uv run python scripts/witcher/check.py`. It runs
  only what the changed files call for, side by side, and remembers what passed (`--plan` says what would run, `--all` runs
  everything). While working, run the tests for the change alone. The commands below are for looking into one thing.
- Tests: `uv run pytest tests/witcher -n 8` (rules, data, web protocol, bots)
- Random games with the invariants checked after every step: `uv run python scripts/witcher/fuzz.py -n 100 [--epic]`
- Bot strength: `uv run bg witcher eval -a wolf,random -n 50` · `uv run python scripts/witcher/duel.py -n 20 -a wolf,wolf,random`
- See the UI: `uv run python scripts/witcher/demo.py --stage lobby|start|play|over --out shots/witcher/x.png` · every
  dialog, prompt and result on the desktop and on a phone held sideways and upright: `uv run python scripts/witcher/shot.py`
- Click through whole games in Chrome, once as every hero: `uv run python scripts/witcher/ui_check.py [--hero dandelion]
  [--steps 3000] [--shots] [--size WxH] [--motion]`. It presses controls where a finger would: one that something else covers
  is an error, and so is an animation that never ends.
- Does everything fit: every card wherever it can appear, no word cut: `uv run python scripts/witcher/fits.py [--shots]`.
  `shot.py` asks the same (`unfit`) of every view it takes: nothing leaves its dialog, lies on its neighbour or is cut off
- Does nothing move: the table and every dialog with nothing, something and more than a game can bring in them, whoever's turn
  it is, at the owner's window (1455x782), 1440x900 and on a phone held sideways and upright: `uv run python
  scripts/witcher/stable.py [--size owner] [--shots DIR]` (`tests/witcher/test_stable.py` runs it)
- Toasts, sounds and motion of every kind of event, on the desktop and on a phone: `uv run python scripts/witcher/fx_check.py
  [--shots]` (each shows and sounds, ends, asks for no frames afterwards, and leaves no nodes or listeners behind)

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
  make a shield. When nothing can be played the battle resolves itself (the client shows the result from the events:
  `fx.js` `foughtBattles`). Results are resolved sword, shield, ritual; a ritual number that stands in place of the sword
  number (the Wraith) is resolved in its place, before the shield (Rules Reference p. 2 and 6): `data.py` `outcome_order` is
  the one place that says so, for the engine, the texts and the page. `battle_public` names the monster or card being fought; the
  client has its clauses. A die whose result was spent or doubled is not rolled again (`reroll_sets`), battle and hero dice alike. Geralt rolls six dice:
  a row of dice shrinks to its box (`game.css`), never fix its size.
- **(owner)** A card used in a battle (and a Dodge conversion, and picking dice to reroll) can be taken back with `bundo`: the
  engine keeps a copy of itself before each one (`Game.undo`) and drops them all once anything is rolled or something is seen
  (`can_undo`, `_forget_undo`, the events in `SEEN`), so the battle waits for Resolve after the last card. A potion drunk before
  the roll can be taken back while the dice lie still: as long as another potion is on offer, or the enemy's "before rolling"
  asks something. The last one rolls the dice at once and stays drunk, and so does everything after "Roll the dice". Bots never
  see `bundo` (`view`).
- **(owner)** Travel offers one way to a place, the shortest; a longer one only if it costs less gold (`move_prompt`).
- Every roll of the hero dice outside a battle goes through `show_rolls` (a `roll` event and a log line). An event about what a hero gets
  or suffers names the open card that did it (`by`, set by `run` from the effect's context): a result tells only what its own
  card brought. An effect pushed for a kept card needs that card in its context (`src`).
- **A question says where it comes from.** `ask` fills in `src` from the effect that runs (`Game.source`); a frame pushed for
  another hero or after an answer is given it (`self.ctx(seat, src=self.source)`). Without a card: `at` (leads on arrival),
  `taken` and `war` (a foul fate token whose region has one already comes to the sheet). A battle with a monster that a card
  brought names that card (`bt["by"]`, Full Moon).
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
  Good fortune cards in play with markers are open (`gfup`), and so are all discard piles (`ffd`, `gfd`, `invd`). `view(seat, rng)` deals everything unknown again for a bot and
  blanks the seed, the last events and the log.
- Turn timer (`room.py`): the active hero's clock stops while another seat decides, and while its **own** player has something
  left to read, for one turn's time in all (`_grace`); what others read never stops it. When it runs out the seat is marked
  and `plan()` plays it like a bot until the turn ends; meanwhile its player gets no legal actions and no question
  (`timed_out` in `seats`; the client asks `state.js` `asked()`, never `pending.who` alone).
- **Every kind of action has a control.** `tests/witcher/test_client.py` compares the engine's action types with the
  client's source; `ui_check.py` compares the legal actions with the page at every step, for every hero, and fails with
  `no control for …`.
- A deck that runs out is renewed at once (`draw_from`). A task is finished only by an action or battle that began when the
  hero held the card already (`task_trigger`, `known`). A `move` prompt says whether it is a travel action.

## The Wolf

- **(owner)** It is mainly for testing; people play this game mostly against each other. The heroes are uneven when it plays all
  of them (with four Wolves Geralt wins about half the games, Triss about one in ten in Epic): known, and not to be tuned
  further with long self-play runs. A rule change still has to reach it (legal, never stalling).

## Client state and controls

- **What the player has open, picked or answered lives in `S.ui`; only `state.js` `syncUi` takes it away when the game moves
  on** (`atTable` lists the fields). A question is named by `step` in the state (game number and step count): when it changes,
  a number, dice, a place, a trade offer or the "side quest is waiting" question of the one before are gone; another game
  clears everything. A new temporary field goes into `atTable` and, if a question owns it, into that line of `syncUi`;
  `tests/witcher/test_browser.py` plays these cases in Chrome.
- **A question is never hidden.** When one opens (or the game ends), `syncUi` closes whatever the player had open: a card, a
  sheet, a pile, the monsters, the menu, the log on a phone, and every dialog made with `state.js` `pageDialog`. News does the
  same (`pace.js` `moveOn`) when it came of the player's own move or the others wait for their decision; other news closes
  nothing and waits below. What they open over news closes when they try to act (`S.hooks.ready`): the OK is pointed at,
  nothing is sent. The turn menu is no such question: what is open stays, and a toast says that the turn began.
- **(owner) Every question can be put aside to look at the whole map** and comes back as it was, on every layout. The dock's
  button is put there by `dockHtml` for every question (`S.ui.away`), never by a kind of question or a card; the battle, a choice
  of cards and the results have their own (`S.ui.aside`). Meanwhile a zone opens its monsters instead of answering, and the way
  back lies in the header, where it covers nothing. `tests/witcher/questions.py` finds a position for every kind of question by
  resolving all cards and playing on; `test_browser.py` puts each of them aside in Chrome.
- Words typed and not sent (`draft`, `newName`) outlive the dialog they were typed in: it opens with them again.
- **A card that is gone can be read again**: every discard pile opens (`view|<pile>`), and a card named in the log opens from there.
- **A click on a card never uses it.** `card|<id>` opens its large view, which has a button for each thing it can do now
  (`panels.js` `cardActions`: use, bribe, complete a task, help with a support quest). Only labelled buttons and tiles that
  show cost and effect act at once. Refer to cards by id, never by their place in the hand.
- What the engine refuses is told to the player in plain words (`IllegalMove.plain`, else `room.py` `STALE`); the details go
  to the server log.
- **(owner) Every game icon has a hint, and every action an (i)** (`hints.js`: the words; checked against the rules when these
  change). A drawing gets it with `data-h="<key>"` (`text.js` `hinted`, `coin`, `vp`, `beast`), a new key goes into `HINTS`.
  Hints never act: on a touch screen a tap reads an icon only where it would do nothing, close the card or choose it, elsewhere
  the finger holds; the tap that puts a hint away does nothing else. `title` texts are drawn in the same box.
- **(owner)** The hero sheet has two spaces beside each action, in the tray and in its dialog: foul fate, and one for the
  wound and the action token. An action already taken can still be wounded: then the token is small at the edge, never on it.
- **(owner)** A monster lying face down is shown as its token (`art.js` `B4.back`), not described; its hint has the words. The
  back tells the kind at board size: brown for bronze, night blue under a silver wolf, bright silver under a golden one.
- **(owner)** Every region has a sign of its own (`REGSIGN`, one table): ribbons on the map, zones, and `regSign` in dialogs.
- The witcher sign is the hand with the triangle everywhere **(owner)**: `art.js` `F5` on the dice, `I.sign` at the size of a letter.
- The number beside Develop is what is left in the hero's deck (`players[].decks`). Cards a hero is choosing from are out of it,
  and go under it when not kept: the choice says so, for development cards only (`panels.js` `underDeck`).
- A card that moves under the mouse moves inside its box (`.pickc>*`), and its shadow lies below all cards: a stacking context
  on the box lets the next card's shadow fall on what sticks out (the VP of a quest).
- A full hand slides under each other: the visible strip of a card (`.dvs`) is what can be hit, and its button is as wide.
- Every player card shows who plays the hero and whether they are away; only the host can hand a seat to the autopilot.

## Client layouts

- **(owner) Boxes hold still.** No panel, row, tile or dialog moves or changes its size because of how much lies in it, how
  long a text is or whose turn it is. Every place is there from the start, also when it is empty (`.none` says what would lie
  there), and what is too much stays inside its own box: it slides under each other, is counted (`.fit`, "+3 more", opens the
  hero sheet) or scrolls (`.sc`: the edge behind which there is more fades, `table.js` `cues`). A question's box has the size
  of its **kind** (`panels.js` `askSize`, `.q-…`), news that of its kind (one card, several, a battle, a roll, a card with its
  dice, words alone). A new box gets a fixed size and a line in `stable.py`. On a phone a dialog fills the window.
- The cards a hero keeps (tasks, trait cards, lasting foul fate) are one line of chips on the player card, a row by name in the
  own tray (what can be completed first), and are read in the hero sheet, each with its words.
- The sign of a delayed hero (`zzz`, zZz) lies on the picture: map, player card, sheets. Its hint and that of the word "delayed"
  in any text say what it costs.
- 1440x900 stage, scaled (`app.js` `fit`). Below 520 px high or 900 px wide the compact layout (`#vp.cmp`): the lobby scrolls,
  the table shows one part at a time on a rail of tabs. Held upright (`#vp.up`) the map and the tray share a tab, the rail
  lies at the bottom and dialogs have one column. Controls there are at least 40 px where a finger has to hit them. "End turn"
  and "Get up" are pinned to the bottom of the window (sideways under the sheet): never below the fold.
- Numbers that float and cards that leave rise from the hero's player card; where a phone does not show it, from your own tray,
  else from the tab that leads there (`fx.js` `spot`). A new event needs a `case` in `playEvents` or a line in `SILENT`
  (`tests/witcher/test_client.py`).
- **(owner) Everybody goes through the game at their own pace; nobody waits for another player's OK**, not the active player,
  a bot or the next one in turn. A card that turns over (investigation, foul fate, a revealed card, a completed main quest),
  every battle and roll of hero dice and a monster that comes is *news* for **every** player: it stays until its **OK** (or
  Escape), never on a timer, never replaced or dropped. While something of a step is unread, `pace.js` keeps the later ones in
  a queue, and **all the page shows (`S.state`) is the game as of the step that was read up to**; an OK goes on to the next
  step with news, quiet ones in between are passed through at once. Always of the present (`S.live`): who is here, host, chat,
  reactions, the clock, and the two words beside the OK: how many more there are to read, and that the others wait for this
  player's decision. The log keeps pace too: its lines carry their `step`, `S.later` holds back what the player has not got
  to. So a client that needs the present asks `S.live`, everything else `S.state`; a player who is behind cannot act, their
  own turn waits for them, nothing else does.
- **What was not read survives a reload.** The room keeps each player's unread steps as they were sent (`_unread`: per viewer,
  filtered, at most `MOST_UNREAD`, the older ones are only counted: `missed`) until the page says `read` with the last `seq`.
  `_catch_up` sends them after the welcome, before the present; a page that has them already knows them by `seq`, and says
  again what it had read. A kept step must tell its story alone (`event.bt`: the fight that was open before it), and what a
  snapshot holds must not change later (`Game.snapshot` copies). A new event to be read goes into `NEWS_EVENTS` and `fx.js`
  `newsOf`.
- **(owner) One event, one OK** (`newsOf`): a card shares its window with the dice it asked for, or with its own fight, when
  they come in the same step (`.faced`); a card the player has just picked does not turn over once more (`event.picked`,
  theirs alone); who pressed Resolve sees the outcome for 3 s without an OK (`event.resolved`, `brief`; a tap or their next
  action ends it), the others get theirs. The war track without a monster, and the own good fortune card, are notes in the
  free part of the header until the player's next action (`S.ui.notes`). Revealed cards that the player now chooses among need
  no OK. The log lines of the step stand under the last item of its news.
- **News and banners never lie on each other.** They are items of one queue in `fx.js` (`show`), one at a time, in the order
  things happened, over the middle of the board; a banner leaves by itself. On a phone news waits while the log covers the
  table, and the Map tab says so.
- **What led to a dialog is seen before it, never behind it.** While news is unread the dialog stays out of sight
  (`.wait`), and its dice roll when it appears (`onFree`). A new thing of this kind is another item, never an element with
  a timer of its own; a class that ends by itself is given with `flash`.
- **A question leaves in view what it asks about** (`app.js` `askedOn`): the map for a journey (a strip is kept free for it),
  the obstacle zones for a region or obstacle (`.zq`: the question lies right of them, or under the board), the sheet for one of
  its spaces (`.rq`). `fits.py` `unfit` checks it, and that no part of the table lies on another; `shot.py` and
  `test_browser.py` do so at 667x375, 375x667 and 360x640 as well.
- Only cards that take markers show places for them (`chargeable`, `keep`, or `marks` of a kept investigation card).
- Words in a battle are at least 11 px on the screen (`fits.py` `tiny`). On a phone the enemy's words stand below its token
  (`.foelines`), on a tablet held upright the whole token has room. Cards that find no room on a player card are
  counted ("+3 more", `table.js` `fitChips`).
- Heroes on the map: `table.js` `spots()` fits the group into its place and moves it (or hangs it below the place) where it
  would cover a neighbour's leads or name.

## Readings of the rules (ambiguous or decided here; ask the owner before changing)

**Decided, unverified** (review 5: neither the rulebooks nor the FAQ settle them, the printed cards were not seen):

- The Viy of Maribor: the gold monster of the failed sword and the one placed "if the creature escaped" are **one** monster:
  the consequence only repeats the outcome of the fight.
- Cover Your Tracks: the foul fate token is placed in a region **whatever the roll** ("Then, place…" is a sentence of its own;
  cards that make a second effect depend on the first say "if you do" or join them with "and").
- Dark Times spends markers "without resolving the effect", but spends them: with a Spell the Lodge Ring may put each one back.
- Shadows of the Past **places** its wound on the travel action; that is not "suffering" one (the Rules Reference words the two
  differently), so Dwarven Chainmail and White Raffard's Decoction do not prevent it. The same goes for Dangerous Travel.

The digital game does the same as the first two (its effect scripts, compared card by card with ours).

Others:

- **Names and effects** of all 322 cards were compared with the digital game's own card data (English and Polish words and effect
  scripts). Two of its slips are not copied: "Regan Dahlerg", and no VP on the second side quest of Of Dwarven Make (3, as printed).
  Where its words and its scripts disagree the English words count: The Rat King brings 2 gold, Going Rogue costs minor wounds, A
  Talk with the City Guard has 3 shields, We, the People of Oxenfurt asks for 4 blue leads.
- The Tower Ruins, failed sword: discard a development card. The English digital words name no effect there; the Polish words and
  the script do. The printed card was not seen.
- A rest removes two minor wounds or one severe one, never one of each, and turns none (Rules Reference p. 2, Learn to Play); a
  healing place removes a minor one or turns a severe one.
- **(owner)** Brock Potion rolls battle dice again, Zeugl's Vigor hero dice (`reroll_sets("battle" | "hero")`): so FFG's own preview of
  Geralt (fantasyflightgames.com, 21 Nov 2014) and a player who compared the printed cards (GOG forum, Jan 2015); the printed cards
  themselves were not seen. The digital game has the words of Brock on both, a mistake that is not copied.
- **(owner)** Maribor Forest gives a sword, a shield or a **ritual**, as the printed card shows (a picture in the same preview).
  The digital game gives a witcher sign instead of the ritual; that is not copied.
- **Teleportation** adds one or two routes to the action's one or two (2-4 in all). Only the action's **own** second route draws
  a foul fate card: 1 + 1 and 1 + 2 draw none, 2 + 1 and 2 + 2 draw one. The war track advances after the move, where it ended.
  This is FFG's answer as a player quoted it (FFG forum, "Rules // FAQs // Clarification", 28 June 2016, now in
  ffg-forum-archive.entropicdreams.com); the digital script moves on without a card too. So a journey of 2 or 3 routes always
  counts as 1 of the action's own (`add` of a `move` option), and the popup says what each cost comes from. That the war track
  comes before the foul fate card of a 2 + 2 journey is our reading.
- Place of Power and Amulet of Power do the same in battle in the digital data (once per battle, a marker for a ritual). They
  differ in their markers: the Spell has 1 and is refilled (Prepare, Magic Tome, Lodge Ring), the object has 3 and those
  three do nothing for it. The printed Place of Power says so too (owner); the Amulet was not seen.
- A delayed hero loses the next action, the second of this turn or the first of the next (`stand` in its place); becoming delayed
  again does nothing (Rules Reference p. 3).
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
- **(owner, printed card)** Every blue card with a trait says "Keep this card for its trait": the hero keeps it after its
  other effects (the task cards too). The card list the game was built from leaves the line out.
- **(printed card)** "A Chance to Make Some Coin" is not Valuable Information, whatever the card list says, so it is
  discarded once its task is done; "An Unexpected Twist" likewise (inferred: a 2015 player's count of 7 such cards).
  One discarded card pays for one task (an FFG answer, relayed by a player on FFG's forum in 2015).
- **(owner, printed cards)** Time Is Running Out marks a side quest as done for no VP (2 VP lost when both are done). Triss's
  amulet is the Uroboros Amulet. The card list the game was built from is the digital game's and differs from print in
  places: where the owner shows a card, the card wins.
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
