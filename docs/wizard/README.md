# Wizard

Ken Fisher's trick-taking game of exact predictions, in the browser for three to six players; bots fill the empty seats.
Every round deals one card more: bid how many tricks you will take, then play your cards to make it so. A right bid scores
20 plus 10 a trick, a wrong one costs 10 for every trick too many or too few.

![A game in progress](screenshot.png)

- **The whole rulebook**: 60 cards (four colours of 1–13, four Wizards, four Jesters), trump from the turned-up card (a Jester: none;
  a Wizard: the dealer names it; none in the last round), follow suit with Wizards and Jesters always playable, a game of `60 / players`
  rounds. Rules and the few readings where the rulebook is silent: [src/wizard/CLAUDE.md](../../src/wizard/CLAUDE.md).
- **The rulebook's variations as table rules** (host, in the lobby): *hidden bid* (everybody bids at once, revealed together) and the
  optional *no even bid* rule for a leading last bidder. *Cards gone*, a helper that shows which cards were played this round, is off by
  default, as in the box.
- **One strong bot**: the Archmage deals the cards it cannot see again and again, weighs them by what you bid and which colours you
  could not follow, and plays whole rounds out to choose its bid and each card.
- **Calm animation**: cards fly out of the deck, the trump card turns up, played cards land in front of their player, the winning card
  glows and the trick is swept to its winner; round scores pop up over the table. Nothing moves while the table waits for you.
  Sound is synthesised.
- On a phone the hand fans out, you tap a card to lift it and tap again to play it.
