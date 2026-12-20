# 7 Wonders Duel

The base game in the browser: two players draft Wonders, then build a city over three Ages from a pyramid of cards.
Win by military supremacy, by scientific supremacy, or on points after Age III. A bot fills the empty seat.

![A game in progress](screenshot.png)

- **The rulebook's game**: the 66 Age cards and 7 Guilds as printed on the card list (23 / 23 / 20 per Age, three
  Guilds in Age III), the 12 Wonders (draft of 4 + 4, seven are ever built), the 10 Progress tokens (5 on the board),
  the Age layouts with face-down cards, trading prices, chaining, the Conflict track with its looting tokens and
  capitals, six different symbols, and the scoring with its tie-break. Not included: the Pantheon and Agora expansions.
- **One bot**: the Vizier weighs every card for points, coins, production, science and soldiers, and expects your
  best reply. Its evaluation was tuned by self-play. It sees only what a human sees: face-down cards, the Ages to
  come and the set-aside tokens are dealt again at random for its search.
- **Clear to play**: each card you can take shows its price; click it for Build / Discard / raise a Wonder. Hover any
  chip in a city for the card. Both cities show their trading prices, symbols and Wonders; the discard pile is open.

How the engine and the client work, and the readings of the rulebook, are in
[src/wondersduel/CLAUDE.md](../../src/wondersduel/CLAUDE.md).
