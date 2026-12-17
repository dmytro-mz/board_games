# Flip 7

Eric Olsen's press-your-luck card game, in the browser for three to eighteen players; bots fill the empty seats. Flip number cards into
your line, Stay to bank them or Hit for more: a second card of a number you already hold busts you. Seven different numbers end the
round for everybody with a 15-point bonus. First to 200 wins.

![A game in progress](screenshot.png)

- **The whole rulebook and its FAQ**: the 94-card deck, modifiers (+2…+10, ×2), Freeze, Flip Three and Second Chance with the chained cases of the
  publisher's FAQ (Flip Threes and Freezes drawn while flipping, handing them out, who is asked next), ties at 200 playing another round.
  Rules and the few readings where the rulebook is silent: [src/flip7/CLAUDE.md](../../src/flip7/CLAUDE.md).
- **One strong bot**: the Card Counter knows exactly which cards are left in the pile, works out what one more card is worth for every line on
  the table and hands out Freeze and Flip Three where they hurt most.
- **Odds helper** (a table rule the host switches on, off by default as in the box): the cards left in the pile and your chance of a bust.
- **Animation**: cards fly from the pile into the lines, busts shake and stamp the lane, a Freeze ices it over, Flip Three flips one card after
  the other. Nothing moves while the table waits for you. Sound is synthesised.
- On a phone the other players' lanes shrink so that up to eight fit; at bigger tables (up to 18 players) they scroll.
