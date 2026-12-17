# Schadenfreude

studio Turbine's trick-taking game of getting close to 40, in the browser for three to five players; bots fill the empty seats.
Win tricks to collect cards: their values are your points. Finish as close to 40 as you can without going over, and make your
opponents go over first.

![A game in progress](screenshot.png)

- **The whole rulebook**: 50 cards (four suits of −3, −2, −1 and 1–9 as daggers, potions, helms and axes, plus the two Jesters 0 and 10; 38 cards for three players),
  follow suit with a Jester always playable, the second highest card of the suit wins and takes the cards that did not follow,
  equal values in a score pile cancel, markers never go below 0, over 40 you are out. Rules and the few readings where the rulebooks
  are silent: [src/schadenfreude/CLAUDE.md](../../src/schadenfreude/CLAUDE.md).
- **The castle tower** of the box (forty numbered squares, a piece for every player: knight, viking, witch, queen, archer) shows every marker;
  during a round a dashed ring shows where it would land if the round ended now. A narrow screen gets a strip instead. Score piles lie face up on every player's plate, as in the box.
- **One strong bot**: the Schemer deals the cards it cannot see again and again (never a suit a player has shown it lacks), plays
  the round out for each card it may play and reads each seat's chance to win from the markers that result. It knows who has no room
  left below 40 and who still wants points.
- **Calm animation**: cards fly out of the deck, played cards land in front of their player, the winning card glows and the trick
  is swept: the cards the winner collects go to their pile, the others to the discard pile, a pair cancels with a pop. Nothing moves
  while the table waits for you. Sound is synthesised.
- *Cards gone*, a helper that shows which cards were played this round, is a table rule, off by default as in the box.
- On a phone the hand fans out, you tap a card to lift it and tap again to play it.
