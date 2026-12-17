<!-- The root CLAUDE.md rules apply too. Background: docs/crew/README.md. -->

# The Crew: Mission Deep Sea — cooperative trick-taking, 3 to 5 crew members (humans or bots)

Rules from the owner's rulebook and logbook PDFs, the fan-made mission sheet, and a transcription of all 96 task cards
(`tests/crew/task_list.txt`). The title, the 96 task cards, the 32 logbook missions and the epilogue are the printed
ones; nothing is invented. All art (cards, tokens, task cards) is our own SVG, never copied from the box.

```
crew/game/    cards.py (40 cards, trick winner, legal plays) · tasks.py (the 96 task cards, `status` judges each one)
              missions.py (the logbook: 32 missions + endless epilogue) · engine.py (Play = trick-taking, cheap to copy;
              Attempt = one mission attempt as a state machine) · campaign.py (task deck, drawing tasks, Campaign)
crew/bots/    sim.py (imagined hands, the rule of thumb, rollouts) · navigator.py (the bot) · __init__ (REGISTRY)
crew/web/     room.py (sync table on boardgames.table.Table) · spec.py (tile, backend, logbook file) · static/ (client)
crew/progress.py  the crew's logbook (JSON, `bg serve --crew-logbook FILE`, default ./crew_logbook.json, gitignored)
crew/runner.py · crew/cli.py   bots-only attempts · `uv run bg crew eval -m 1,2,3 -n 40`
```

## Commands

- Tests: `uv run pytest tests/crew -n 8`
- Bot strength per mission: `uv run bg crew eval -m 1,2,3,4,5 -a navigator -p 4 -n 40`
- Look at the UI: `uv run python scripts/crew/demo.py --stage lobby|assign|distress|prep|play|comm|over|lost [--mission 5]`
- Click through missions in Chrome: `uv run python scripts/crew/ui_check.py --missions 1,6,10,14,17 [--motion] [--shots]`

## Rules (easy to get wrong)

- **Tricks**: follow the led colour if you can (a led submarine is a colour too); the highest card of the led colour
  wins, but any submarine beats colours and the highest submarine wins. With three crew one card is left over. The
  captain (holder of submarine 4) opens trick 1; the winner opens the next.
- **Tasks are judged from public facts only** (`tasks.Ctx`: tricks, cards won, cards not yet played). A task is DONE
  when it can no longer fail and FAIL when it can no longer be met, so a mission ends exactly when the crew could tell
  and no hidden card leaks through the moment it ends. At the last trick any open task is decided.
- **Dividing the tasks** (`engine.Selection`): clockwise from the captain; passing only while there are fewer tasks
  than crew members and only if every task can still be taken; the captain may not take tasks 4, 5, 6 (compare with
  the captain), and is skipped when only those are left. Mission 19: the captain's first pick is a hardest task.
  25: the captain is skipped. 6: all agree on one crew member. 10, 13: the captain keeps everything or hands it to a
  willing member (then sonar only before trick 1). 14-16 and 26: volunteers are asked once each, the captain last; the
  rest are forced when there is no choice left; two volunteers divide the tasks, one at least each. Free selection (17,
  28-31, epilogue): anyone assigns, every human agrees.
- **Group decisions** (all-to-one, distress, free selection) need every human seat; bots and autopilot seats
  (`Attempt.auto`) never block one.
- **Drawing tasks** (`campaign.TaskDeck`): the difficulty must add up exactly; used cards are not shuffled back until
  the deck is empty; cards that two different crew members could never both do (the same trick or card needed) are
  replaced by another of the same difficulty while there are no more tasks than crew members. Missions where one crew
  member takes everything never draw the captain-comparison tasks (the captain could not take them). Submarine tasks
  carry their printed redeal rules (`Task.redeal`, applied in `engine.deal`).
- **Sonar**: one message per attempt, before a trick (never while a card is on the table), a colour card that is the
  highest, lowest or only of its colour in the hand. Currents: the card is shown, the position stays hidden (the server
  keeps it; `event_for` and `view` mask it). Rapture of the deep: n-2 shared tokens, anyone may send several.
  Unfamiliar terrain: a random 1-9 picks normal / currents / rapture for each attempt. Mission 23: nothing before the
  second trick. Mission 16 without a clock: none. The pause between tricks (`COMM_WINDOW`, room) lets everybody who still
  can send a message; choosing a card holds the next lead (`comm_hold`), "No sonar from me" skips the pause.
- **Distress signal**: after the tasks, before any sonar; all agree on none / left / right; every crew member passes one
  non-submarine card (hidden until all chose). Stays active for the mission and adds one to the logbook's attempts.
- **Real time** (14, 15, 16, 26): "Beat the clock" or the printed alternative (currents / rapture / no sonar / difficulty
  12). The clock starts with the first trick and ends the attempt when it runs out.
- **Mission rules** are checked after every trick (8, 21, 23, 27) or at once when a card is played (12, 27).
- **Attempts**: a loss counts unless the host says it should not ("count this attempt" on the result screen); retries
  keep the same tasks or draw new ones; the cards are always dealt again. Epilogue missions (33+) count nothing.
- Not implemented: the two-player variant with Tonoja (the table needs 3-5 crew members; bots fill seats), and the
  fan sheet's side missions Q1 and Q2 (not in the printed logbook).

## Web

- `Room` follows `boardgames.table.Table`: lobby (mission chosen by the host, crew seats, bots), then attempts. Status is
  "lobby" | "playing" | "over". Each viewer gets `Attempt.view(seat)` (own hand, public tricks, sonar cards, tasks);
  events go through `Attempt.event_for`. Bots run from `plan()` with `think()`; the real-time clock and the sonar pause
  are deadlines in `plan()`.
- Client modules: `art.js` (cards as SVG data URLs used as backgrounds, so a card costs no DOM nodes; tokens; mini
  cards), `task.js`, `lobby.js` (mission logbook), `rules.js`, `sound.js` (synthesised), `app.js` (states queue behind the
  running animation; the trick stays on the table while its cards are collected; task marks wait for their animation).
- Chat is optional: the side panel (chat + log) is closed until the player opens it.
