<!-- The root CLAUDE.md rules apply too. Background: docs/skyteam/README.md. -->

# Sky Team — cooperative landing, exactly 2 players (Pilot, Co-Pilot); an Autopilot bot can fly one seat

```
skyteam/game/      engine.py (Game.apply(seat, action), view(seat): each pilot sees only their own dice)
                   scenarios.py (all 21 scenarios, modules, special abilities)
skyteam/bots/      autopilot.py — Autopilot.act(seat, view, options): a pure function of the seat's own `Game.view(seat)` and
                   `Game.options(seat)` (the legal moves a human sees highlighted); `play_game` = two Autopilots
skyteam/progress.py  finished scenarios in ./progress.json (gitignored; `bg serve --skyteam-progress FILE`)
skyteam/web/       room.py — its own small Room (it never had the shared Table skeleton): members keyed by token,
                   `status` derived from the game, `drive()` ticks the real-time module's clock
                   spec.py (tile, scenarios, progress) · static/ (vanilla ES modules, SVG cockpit)
                   static/lobby.js — the lobby (arrivals board, boarding pass, abilities, seats); its CSS classes are all
                   prefixed `lb-` because the game view reuses names like `.log`, `.side`, `.seat`
```

- Communication rules are part of the game: no chat; a speech-bubble symbol says when talking is allowed.
- A finished round's dice and the engine total stay on the board through the next discussion. *Clear the board*
  (`clear`, both pilots must agree) wipes them; when both press *Roll the dice* (`ready`) the board is cleared and the
  next round starts at once.
- A Reroll token is spent by both pilots together: either one opens it, **each** picks the dice to reroll (the client
  of the one who did not open it must enter reroll mode from the server state, not from its own click).
- Sound (`static/sound.js`, synthesised, own copy, no audio files): a ~2 s cabin chime (four rising bell notes with
  overtones, reverb, limiter; about 15 dB louder than the first two-note version) when the turn to place a die or the Intern token
  passes to one of the viewer's seats, or a new round gives them the first die. Never on page load. A mute button in
  the header (`skyteam.muted` in localStorage).
- **The Autopilot** fills one seat (the host presses *Autopilot* on an empty seat in the lobby; at least one seat stays a
  person, a person can *Take over* later). `Room.seats[seat] == "bot"`; `Room._drive_bots()` (run by `tick()`) makes
  one move per `BOT_DELAY`, only when the game changed. It is a sparring partner: greedy, no Special Abilities, answers
  Rerolls / Working Together simply, opens a Reroll only when its hand cannot avoid a crash or spin. Landing rate of two
  Autopilots: `uv run python scripts/skyteam/bot_eval.py 40 green` (about 5-10 % on the green scenarios; the
  perfect-information planner in `solve.py` lands Montréal about 3 times in 10). It never sees hidden dice.
- The Traffic die has the faces 2, 3, 3, 4, 4, 5 (`TRAFFIC_FACES`); it is rolled when the game starts and at the start of
  every round while the plane is on a space with icons.
- Each viewer's coffee / reroll tools sit under their own tray (the Co-Pilot's on the right); abilities, modules and the
  flight log go under the partner's. A spectator, or one person on both seats, gets the Pilot's layout. Each of those
  three sections folds by its title; only the flight log starts open (`S.ui.open`, kept until the page reloads).
- The Approach Track shows headsets numbered 1–6 (the Radio die that reaches each space). They are fixed beside the
  screen window; the strip slides underneath.
- Flaps, Brakes and Ice Brakes show their order: a small arrow between steps (green / red once reachable) and a padlock
  on steps that cannot be used yet. Landing Gear has neither (any order).
- The full screen button (lobby and game headers) is hidden where the browser has no element full screen.
- "Your turn" is shown only on the tray of a seat the viewer sits at; the partner's tray says "their turn".
- The in-game Leave menu takes both pilots back to the game's lobby; from there the room leader can go back to the
  game selection.
- Dev helpers in `scripts/skyteam/` expect a running server: `uv run bg serve --port 8765`, then e.g.
  `uv run python scripts/skyteam/two_players.py`. Balance check: `uv run python scripts/skyteam/solve.py 5`.
