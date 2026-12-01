"""The heuristic bot.

Choosing a pair and placing it are one decision: for each of the four pairs it looks for the best tile placement
(habitat corridors, matching edges) and then the best place for the token (points now, the next token of the same
animal, keystones, flexibility), and takes the pair with the best total. Only what a human sees is used: the
boards, the display, the scoring cards and the counts of what is left.
"""

from __future__ import annotations

import random
from dataclasses import dataclass
from typing import Any

from cascadia.game import scoring
from cascadia.game.engine import DISPLAY, Phase, View
from cascadia.game.tiles import ALL_TILES, DIRS, TERRAINS, Hex, Tile

NATURE_POINT = 1.0  # a Nature Token kept to the end is worth a point...
NATURE_USE = 2.2  # ...and one gained is worth a bit more, since it can buy a better pair
FLEX = 0.12  # a token on a tile that could have taken other animals costs a little flexibility
TOP_TILES = 3  # tile placements that get a closer look for the token
NATURE_MARGIN = 3.0  # a Nature Token buys a pair only if it is worth this much more than the best normal pair


@dataclass(frozen=True)
class Style:
    noise: float = 0.0  # random wobble added to every choice (points)
    nature: bool = True  # spends Nature Tokens
    depth: float = 0.5  # weight of the next token of the same animal
    corridor: float = 1.0  # weight of habitat corridors
    deny: float = 0.0  # weight of keeping good pairs away from the player after us
    top: int = TOP_TILES  # tile placements that get a closer look for the token
    wipe_below: float = 3.0  # wipes three equal tokens when the best pair is worth less than this


class RangerBot:
    def __init__(self, seed: int, style: Style | None = None) -> None:
        self.rng = random.Random(seed)
        self.style = style or Style()
        self._plan: tuple[int, int, Any] | None = None  # (turn, tile id, ((hex, rot), target hex or None))

    # ------------------------------------------------------------------ entry point
    def act(self, view: View) -> dict[str, Any]:
        if view.phase == Phase.SELECT:
            return self._select(view)
        return self._place(view)

    # ------------------------------------------------------------------ the board of one player
    def _context(self, view: View, seat: int | None = None) -> dict[str, Any]:
        seat = view.seat if seat is None else seat
        board = view.boards[seat]
        tokens = {h: p.token for h, p in board.items() if p.token is not None}
        edges = {h: ALL_TILES[p.tile].rotated(p.rot) for h, p in board.items()}
        sizes = scoring.corridor_sizes(edges)
        base = {a: scoring.score_animal(a, c, tokens) for a, c in view.cards.items()}
        return {"board": board, "tokens": tokens, "edges": edges, "sizes": sizes, "base": base, "seat": seat}

    def _corridor_value(self, sizes: dict[str, int]) -> float:
        return self.style.corridor * sum(sizes.values())

    # ------------------------------------------------------------------ tiles
    def _tile_options(
        self, view: View, ctx: dict[str, Any], tile: Tile, spots: list[Hex]
    ) -> list[tuple[float, Hex, int]]:
        edges = ctx["edges"]
        base = self._corridor_value(ctx["sizes"])
        found: list[tuple[float, Hex, int]] = []
        for spot in spots:
            for rot in tile.rotations():
                mine = tile.rotated(rot)
                matched = mismatched = 0
                for d, (dq, dr) in enumerate(DIRS):
                    other = edges.get((spot[0] + dq, spot[1] + dr))
                    if other is not None:
                        if other[(d + 3) % 6] == mine[d]:
                            matched += 1
                        else:
                            mismatched += 1
                trial = dict(edges)
                trial[spot] = mine
                value = self._corridor_value(scoring.corridor_sizes(trial)) - base
                value += 0.3 * matched - 0.08 * mismatched
                found.append((value + self.rng.uniform(0, self.style.noise * 0.5), spot, rot))
        found.sort(key=lambda x: -x[0])
        return found

    # ------------------------------------------------------------------ tokens
    def _gain(self, view: View, ctx: dict[str, Any], animal: str, tokens: dict[Hex, str], at: Hex) -> float:
        card = view.cards[animal]
        before = scoring.score_animal(animal, card, tokens)
        tokens[at] = animal
        after = scoring.score_animal(animal, card, tokens)
        del tokens[at]
        return after - before

    def _token_options(
        self, view: View, ctx: dict[str, Any], animal: str, tile: Tile, new_spot: Hex | None
    ) -> list[tuple[float, Hex]]:
        """Where the animal could go and what each place is worth, best first."""
        tokens = ctx["tokens"]
        board = ctx["board"]
        targets: list[tuple[Hex, Tile]] = [
            (h, ALL_TILES[p.tile]) for h, p in board.items() if p.token is None and animal in ALL_TILES[p.tile].animals
        ]
        if new_spot is not None and animal in tile.animals:
            targets.append((new_spot, tile))
        out = []
        for h, holder in targets:
            gain = self._gain(view, ctx, animal, tokens, h)
            nxt = 0.0
            if self.style.depth:
                tokens[h] = animal
                best = 0.0
                for h2, _ in targets:
                    if h2 != h:
                        best = max(best, self._gain(view, ctx, animal, tokens, h2))
                del tokens[h]
                nxt = self.style.depth * best
            value = gain + nxt - FLEX * (len(holder.animals) - 1)
            if holder.keystone:
                value += NATURE_USE
            out.append((value + self.rng.uniform(0, self.style.noise), h))
        out.sort(key=lambda x: -x[0])
        return out

    # ------------------------------------------------------------------ a whole pair
    def _best_for(
        self, view: View, ctx: dict[str, Any], tile_id: int, animal: str, spots: list[Hex], cache: dict[int, list]
    ) -> tuple[float, Any]:
        tile = ALL_TILES[tile_id]
        options = cache.get(tile_id)
        if options is None:
            options = cache[tile_id] = self._tile_options(view, ctx, tile, spots)
        best: tuple[float, Any] = (-1e9, None)
        for value, spot, rot in options[: self.style.top]:
            tokens = self._token_options(view, ctx, animal, tile, spot)
            place = tokens[0] if tokens and tokens[0][0] > -0.5 else (0.0, None)
            total = value + place[0]
            if total > best[0]:
                best = (total, ((spot, rot), place[1]))
        return best

    def _select(self, view: View) -> dict[str, Any]:
        ctx = self._context(view)
        spots = view.spots()
        cache: dict[int, list] = {}
        scored = []
        for slot in range(DISPLAY):
            tile, animal = view.tiles[slot], view.tokens[slot]
            if tile is None or animal is None:
                continue
            value, plan = self._best_for(view, ctx, tile, animal, spots, cache)
            value += self._denial(view, slot) + self.rng.uniform(0, self.style.noise)
            scored.append((value, slot, plan))
        scored.sort(key=lambda x: -x[0])
        best_value, best_slot, best_plan = scored[0]
        want = view.nature[view.seat] > 0 and self.style.nature
        if want:
            # any tile with any token for one Nature Token
            combo = max(
                (
                    (self._best_for(view, ctx, view.tiles[i], view.tokens[j], spots, cache), i, j)
                    for i in range(DISPLAY)
                    for j in range(DISPLAY)
                    if view.tiles[i] is not None and view.tokens[j] is not None
                ),
                key=lambda x: x[0][0],
            )
            (cv, cplan), ci, cj = combo
            cost = NATURE_POINT + NATURE_MARGIN - (1.0 if view.turns_left[view.seat] <= 3 else 0.0)
            if cv >= best_value + cost:
                self._plan = (view.turn, view.tiles[ci], cplan)
                return {"type": "nature_pick", "tile": ci, "token": cj}
        if view.can_wipe3 and best_value < self.style.wipe_below:
            return {"type": "wipe3"}
        self._plan = (view.turn, view.tiles[best_slot], best_plan)
        return {"type": "pick", "slot": best_slot}

    def _denial(self, view: View, slot: int) -> float:
        """Taking a pair away from the next player is worth something when the pair is good for them."""
        if not self.style.deny or view.n < 2:
            return 0.0
        nxt = (view.seat + 1) % view.n
        ctx = self._context(view, nxt)
        tile, animal = view.tiles[slot], view.tokens[slot]
        if tile is None or animal is None:
            return 0.0
        spots = view.spots(nxt)
        options = self._tile_options(view, ctx, ALL_TILES[tile], spots)[:1]
        tokens = self._token_options(view, ctx, animal, ALL_TILES[tile], options[0][1] if options else None)
        return self.style.deny * ((options[0][0] if options else 0.0) + (tokens[0][0] if tokens else 0.0)) * 0.5

    # ------------------------------------------------------------------ placing
    def _place(self, view: View) -> dict[str, Any]:
        picked = view.picked
        assert picked is not None
        tile = ALL_TILES[picked["tile"]]
        plan = self._plan[2] if self._plan and self._plan[:2] == (view.turn, tile.id) else None
        if plan is None:
            ctx = self._context(view)
            _, plan = self._best_for(view, ctx, tile.id, picked["token"], view.spots(), {})
        (spot, rot), target = plan
        return {
            "type": "play",
            "tile": {"q": spot[0], "r": spot[1], "rot": rot},
            "token": None if target is None else {"q": target[0], "r": target[1]},
        }


__all__ = ["TERRAINS", "RangerBot", "Style"]
