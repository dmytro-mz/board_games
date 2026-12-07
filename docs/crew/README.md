# The Crew: Mission Deep Sea

![The table](screenshot.png)

The cooperative trick-taking adventure in the browser, for 3–5 crew members (humans or bots): all 96 task cards, the 32
missions of the logbook and the endless epilogue, as printed.

- **Mission lobby**: a logbook of every mission with its difficulty and special rules (currents, rapture of the deep,
  unfamiliar terrain, free task selection, real time, the captain's rules). The crew's finished missions and attempts
  are kept in `crew_logbook.json`.
- **A table of its own**: a column per crew member with their tasks and sonar card, the trick in the middle, your hand
  below. Dividing tasks, the distress signal, sonar messages and predictions each have their own step.
- **After a mission**: on a win, the next mission; on a loss, try again with the same tasks or new ones (and say whether
  the attempt counts); back to the lobby at any time.
- **Two bots**: Deckhand (quick, slips now and then) and Navigator (imagines the hidden hands from everything the crew
  has shown and plays each card out to the end of the mission). Both only see what a human in their seat sees.
- **Chat is optional**: it stays hidden until you open it.

Rules notes and the few readings where the cards leave room: [src/crew/CLAUDE.md](../../src/crew/CLAUDE.md).
