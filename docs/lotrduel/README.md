# The Lord of the Rings: Duel for Middle-earth

The two-player duel in the browser: lead the Fellowship of the Ring or play Sauron, against a friend or a bot. Build
your play area from three chapters of cards, raise Fortresses, move Units across Middle-earth and race along the Quest
of the Ring.

![A game in progress](screenshot.png)

- **The box's game**: all 69 Chapter cards (23 per chapter, 20 dealt in the pyramid of each chapter, 3 set aside into the
  discard), the 17 chaining symbols, the 7 Landmark tiles, the 18 Alliance tokens (3 per Race), the map with its 7
  regions, conflicts, Fortresses and Units, the Quest of the Ring track with its Bonus spaces, and the three immediate
  victories (Mount Doom or the Nazgûl, six Races, all seven regions) plus the count after chapter 3. Rules from the
  rulebook, the card list with its chaining map and the publisher's Player Aid; readings where they are silent are in
  [src/lotrduel/CLAUDE.md](../../src/lotrduel/CLAUDE.md).
- **Clear costs**: every card in reach shows its price (or *free* when you can chain it); selecting one explains it.
  Skills are matched exactly (a symbol pays one need per turn, a "/" gives one of its Skills), and your play area shows
  your Skills, Races, chaining symbols, Coins and supplies at a glance. Hover any card, tile or token to read it large; click a card or a Landmark tile to see it big in the middle of the screen and choose there.
- **Three bots**: Orc Scout, Ranger and Strider see only what a human sees (face-down cards and the discard pile are
  filled in with random cards that could be there). Strider also expects your best reply.
- **Lively but calm**: cards fly from the layout to your stacks (or the discard), Units march and clash on the map,
  Fortresses drop in, the Ring bearers hop along the track, Alliance tokens are chosen from a dialog, chapters open
  with a banner and the cards are dealt anew. Every state waits for the animation of the one before. Nothing moves
  while the table waits for you. Sound is synthesised.
- **Chat is optional**: it is collapsed behind a button at the bottom of the chronicle and stays hidden until you open
  it (a badge counts messages you missed).

All the art is our own SVG, painted in code (`uv run python scripts/lotrduel/gallery.py --part cards`):

![The cards](cards.png)
