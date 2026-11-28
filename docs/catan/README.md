# Catan

Settle an island with three or four players in the browser. Roll the dice for wood, brick, sheep, straw and stone,
trade with the bank, the harbours and each other, build roads, settlements and cities, raise an army and race to
10 victory points, or set sail with the Seafarers expansion. It follows the classic island-settling rules (base game and Seafarers, 3–4 players), with original artwork
and texts.

![A game on the beginner island](screenshot.png)

![Seafarers: The Pirate Islands](seafarers.png)

## Features

- **The full rules**: snake-order set-up (the second settlement pays out), dice production with the bank running
  short, the robber on a 7 (discard half above seven cards, move, steal), roads/settlements/cities with the distance
  rule and piece limits, bank trade 4:1 with 3:1 and 2:1 harbours, offers to the table, 25 development cards
  (knights, road building, year of plenty, monopoly, victory points; one per turn, not the turn you buy it),
  Longest Road (5+, broken by rival towns) and Largest Army (3+ knights), 10 points on your own turn wins.
- **Two islands, chosen as a table rule** (Variable by default): *Starting set-up for beginners* (our own fixed, balanced island with
  everyone's first two settlements and roads already placed) or *Variable* (terrain, numbers and harbours shuffled,
  red numbers never touching).
- **The Seafarers expansion** (a table rule, off by default): ships (built, moved, counted in the Longest Route),
  the pirate, gold fields, fog, island bonuses and all eight scenarios plus New World, each with its printed map for
  3 and 4 players and its variable set-up: Heading for New Shores, The Four Islands, The Fog Islands, Through the
  Desert, The Forgotten Tribe (tokens, cards and harbours picked up by ship), Cloth for Catan (villages and cloth),
  The Pirate Islands (the pirate fleet, warships and fortresses) and The Wonders of Catan.
- **Three bots**: the Homesteader, the Trader and the Governor. They answer your offers and make their own.
- **Looks and feel**: painted terrain tiles, number tokens with pips, wooden harbours; dice that tumble, hexes that
  light up when their number comes, cards that fly to whoever collects them, pieces that drop into place, a robber
  that hops; synthesised sounds; phone, tablet and desktop layouts; a rule book in the lobby and at the table.

## Play

`uv run bg serve`, create a room, vote for Catan. Bot tables: `uv run bg catan eval --help`.
