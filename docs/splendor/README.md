# Splendor

The gem-trading engine-builder by Marc André, in the browser for two to four players. Empty seats are filled by the Merchant,
a strong bot.

![A game in progress](screenshot.png)

- **The rulebook**: take three different gems or two of one colour, reserve a card (and take a gold), or buy one; every card is a
  permanent discount; at most ten tokens at the end of a turn; nobles visit after a purchase; 15 points end the game after the round,
  and a tie goes to the player with fewer cards. All 90 cards and 10 nobles come from the owner's card list.
  Rules and readings: [src/splendor/CLAUDE.md](../../src/splendor/CLAUDE.md).
- **Easy to play**: click gems in the bank and press *Take gems*, or click a card for *Buy* / *Reserve*; the cards you can pay for
  glow, the dock shows exactly what a purchase will cost you, and giving tokens back is a click on your own tokens.
- **Our own art**: gems and chips with five different silhouettes (never only a colour), a generated scene for every card (mines,
  ships, palaces in the colour of its gem), ten painted-looking noble portraits (crowns, ermine, ruffs; click one to see it large) and deck backs, all SVG. It works on a phone.
- **One strong bot**: the Merchant plays every legal action on a copy of the game and reads the position it leaves (points, engine,
  tokens, what each player could buy, how close the nobles are). Its weights were tuned by self-play. Against a greedy buyer it wins
  80 % of two-player games, 66 % with three and 49 % with four.
- **Everything animated and paced**: tokens fly between the bank and the places, bought and reserved cards fly to their owner, the
  decks refill the rows, nobles walk to their visitor. Sound is synthesised; nothing moves while the table waits for you.
