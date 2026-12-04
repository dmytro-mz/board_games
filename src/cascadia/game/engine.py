"""The Cascadia rules engine: set-up, drafting, wipes, placing tiles and tokens, the end and the scoring.

Pure Python: no I/O, no clocks; every random draw comes from the game's own seeded generator.

A turn has two parts. SELECT: the active player takes one of the four tile+token pairs (`pick`), or spends a Nature
Token to take any tile with any token (`nature_pick`) or to wipe tokens (`nature_wipe`), or wipes three equal
tokens for free once (`wipe3`). Four equal tokens are wiped automatically before each selection. PLACE: the player
puts the tile next to their tiles and the token on a matching empty tile, or sends it back to the bag, in one
`play` action (the order the two are placed in does not matter, so the engine takes them together). Until then the
player may change their mind (`unpick`): the pair goes back where it was and a spent Nature Token is returned. Wiped
tokens stay wiped (new tokens were already drawn).

Actions (JSON dicts, `Game.step(seat, action)`):
    {"type": "pick", "slot": 0..3}
    {"type": "nature_pick", "tile": 0..3, "token": 0..3}
    {"type": "nature_wipe", "slots": [0..3, ...]}
    {"type": "wipe3"}
    {"type": "play", "tile": {"q", "r", "rot"}, "token": {"q", "r"} | null}
    {"type": "unpick"}

`step` returns the events it caused, for the browsers to animate (all public: nothing in this game is hidden except
the order of the tile stacks and the bag). An illegal action raises `IllegalMove` and changes nothing.
"""

from __future__ import annotations

import random
from collections import Counter
from collections.abc import Iterator
from dataclasses import dataclass
from enum import StrEnum
from typing import Any

from cascadia.game import scoring
from cascadia.game.tiles import (
    ALL_TILES,
    ANIMALS,
    DIRS,
    N_HABITAT_TILES,
    N_STARTERS,
    STARTER_CELLS,
    TERRAINS,
    Hex,
    neighbors,
    starter_ids,
)

Event = dict[str, Any]

DISPLAY = 4
TILES_BY_PLAYERS = {1: 43, 2: 43, 3: 63, 4: 83}  # 20 per player plus 3
TOKENS_PER_ANIMAL = 20
TURNS_EACH = 20
MAX_PLAYERS = 4
CARD_SETS = ("A", "B", "C", "D")


class IllegalMove(Exception):
    pass


class Phase(StrEnum):
    SELECT = "select"
    PLACE = "place"
    OVER = "over"


@dataclass
class Placed:
    tile: int  # id into tiles.ALL_TILES
    rot: int
    token: str | None = None


class Player:
    def __init__(self, starter: int) -> None:
        self.starter = starter
        self.board: dict[Hex, Placed] = {
            cell: Placed(t, 0) for cell, t in zip(STARTER_CELLS, starter_ids(starter), strict=True)
        }
        self.nature = 0
        self.turns = 0
        self.version = 0  # bumps whenever the board changes (scores are cached by it)

    def tokens(self) -> dict[Hex, str]:
        return {h: p.token for h, p in self.board.items() if p.token is not None}

    def edges(self) -> dict[Hex, tuple[str, ...]]:
        return {h: ALL_TILES[p.tile].rotated(p.rot) for h, p in self.board.items()}

    def spots(self) -> list[Hex]:
        """The empty places a new tile may go: touching at least one tile."""
        found = {n for h in self.board for n in neighbors(h)} - self.board.keys()
        return sorted(found)


def random_cards(rng: random.Random) -> dict[str, str]:
    return {animal: rng.choice(CARD_SETS) for animal in ANIMALS}


class Game:
    def __init__(
        self,
        n_players: int,
        seed: int = 0,
        cards: dict[str, str] | None = None,
        family: bool = False,
        first: int | None = None,
    ) -> None:
        if not 1 <= n_players <= MAX_PLAYERS:
            raise ValueError("Cascadia is for 1 to 4 players")
        self.n = n_players
        self.solo = n_players == 1
        self.rng = random.Random(seed)
        self.family = family
        if family:
            self.cards = dict.fromkeys(ANIMALS, scoring.FAMILY)
        else:
            self.cards = dict(cards) if cards is not None else random_cards(self.rng)
            if set(self.cards) != set(ANIMALS) or any(c not in CARD_SETS for c in self.cards.values()):
                raise ValueError("one scoring card A-D for each animal")
        ids = list(range(N_HABITAT_TILES))
        self.rng.shuffle(ids)
        count = TILES_BY_PLAYERS[n_players]
        self.stack: list[int] = ids[:count]
        self.excluded: list[int] = ids[count:]
        self.removed_tiles: list[int] = []
        self.bag: list[str] = [a for a in ANIMALS for _ in range(TOKENS_PER_ANIMAL)]
        self.rng.shuffle(self.bag)
        self.removed_tokens: list[str] = []
        starters = self.rng.sample(range(N_STARTERS), n_players)
        self.players = [Player(s) for s in starters]
        self.tiles: list[int | None] = [self.stack.pop() for _ in range(DISPLAY)]
        self.tokens: list[str | None] = [self._draw() for _ in range(DISPLAY)]
        self.current = self.rng.randrange(n_players) if first is None else first
        self.turn = 1  # the number of the turn being played, counted over all players
        self.moves = 0  # accepted actions so far (identifies a position)
        self.phase = Phase.SELECT
        self.picked: dict[str, Any] | None = None
        self.wiped3 = False
        self.result: dict[str, Any] | None = None
        self._cache: dict[int, tuple[int, dict[str, Any]]] = {}
        self.begin_events: list[Event] = []
        self._begin_turn(self.begin_events)

    # ------------------------------------------------------------------ the bag
    def _draw(self) -> str:
        if not self.bag:
            raise IllegalMove("the bag is empty")
        return self.bag.pop()

    def _return(self, animals: list[str]) -> None:
        for a in animals:
            self.bag.insert(self.rng.randrange(len(self.bag) + 1), a)

    # ------------------------------------------------------------------ turn flow
    def _begin_turn(self, events: list[Event]) -> None:
        self.phase = Phase.SELECT
        self.wiped3 = False
        self._resolve_overpopulation(events, [])
        events.append({"kind": "turn", "seat": self.current, "turn": self.turn})

    def _resolve_overpopulation(self, events: list[Event], aside: list[str]) -> None:
        """Wipe all four tokens while four are the same; then the wiped tokens go back to the bag."""
        while True:
            tokens = [t for t in self.tokens if t is not None]
            if len(tokens) < DISPLAY or len(set(tokens)) > 1:
                break
            old = list(tokens)
            aside += old
            self.tokens = [None] * DISPLAY
            for i in range(DISPLAY):
                self.tokens[i] = self._draw()
            events.append(
                {"kind": "wipe", "why": "four", "slots": list(range(DISPLAY)), "old": old, "new": list(self.tokens)}
            )
        self._return(aside)
        aside.clear()

    def overpopulated(self) -> str | None:
        """The animal that three of the four tokens show (the active player may wipe them), if any."""
        tokens = [t for t in self.tokens if t is not None]
        if len(tokens) < DISPLAY:
            return None
        animal, n = Counter(tokens).most_common(1)[0]
        return animal if n == 3 else None

    def can_wipe3(self) -> bool:
        return self.phase == Phase.SELECT and not self.wiped3 and self.overpopulated() is not None

    def _wipe(self, slots: list[int], why: str, events: list[Event]) -> None:
        old = [self.tokens[i] for i in slots]
        aside = [a for a in old if a is not None]
        for i in slots:
            self.tokens[i] = None
        for i in slots:
            self.tokens[i] = self._draw()
        events.append(
            {"kind": "wipe", "why": why, "slots": list(slots), "old": old, "new": [self.tokens[i] for i in slots]}
        )
        self._resolve_overpopulation(events, aside)

    # ------------------------------------------------------------------ actions
    def step(self, seat: int, action: dict[str, Any]) -> list[Event]:
        if self.phase == Phase.OVER:
            raise IllegalMove("The game is over")
        if seat != self.current:
            raise IllegalMove("It is not your turn")
        if not isinstance(action, dict):
            raise IllegalMove("Not an action")
        kind = action.get("type")
        events: list[Event] = []
        if self.phase == Phase.SELECT:
            if kind == "pick":
                slot = self._slot(action.get("slot"))
                self._take(seat, slot, slot, False, events)
            elif kind == "nature_pick":
                self._need_nature(seat)
                tile, token = self._slot(action.get("tile")), self._slot(action.get("token"))
                if self.tiles[tile] is None or self.tokens[token] is None:
                    raise IllegalMove("That place is empty")
                self.players[seat].nature -= 1
                events.append({"kind": "nature", "seat": seat, "left": self.players[seat].nature})
                self._take(seat, tile, token, True, events)
            elif kind == "nature_wipe":
                self._need_nature(seat)
                slots = action.get("slots")
                if not isinstance(slots, list) or not slots:
                    raise IllegalMove("Choose the tokens to wipe")
                slots = sorted({self._slot(s) for s in slots})
                self.players[seat].nature -= 1
                events.append({"kind": "nature", "seat": seat, "left": self.players[seat].nature})
                self._wipe(slots, "nature", events)
            elif kind == "wipe3":
                if not self.can_wipe3():
                    raise IllegalMove("There are no three equal tokens to wipe (or you already did)")
                animal = self.overpopulated()
                slots = [i for i, t in enumerate(self.tokens) if t == animal]
                self.wiped3 = True
                self._wipe(slots, "three", events)
            else:
                raise IllegalMove("Take a tile and a token first")
        else:
            if kind == "unpick":
                self._unpick(seat, events)
            elif kind == "play":
                self._play(seat, action, events)
            else:
                raise IllegalMove("Place your tile and token")
        self.moves += 1
        return events

    @staticmethod
    def _slot(value: object) -> int:
        if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value < DISPLAY:
            raise IllegalMove("No such place in the display")
        return value

    def _need_nature(self, seat: int) -> None:
        if self.players[seat].nature < 1:
            raise IllegalMove("You have no Nature Token")

    def _take(self, seat: int, tile_slot: int, token_slot: int, nature: bool, events: list[Event]) -> None:
        tile, token = self.tiles[tile_slot], self.tokens[token_slot]
        if tile is None or token is None:
            raise IllegalMove("That place is empty")
        self.tiles[tile_slot] = None
        self.tokens[token_slot] = None
        self.picked = {"tile": tile, "token": token, "tile_slot": tile_slot, "token_slot": token_slot, "nature": nature}
        self.phase = Phase.PLACE
        events.append(
            {
                "kind": "pick",
                "seat": seat,
                "tile": tile,
                "token": token,
                "tile_slot": tile_slot,
                "token_slot": token_slot,
                "nature": nature,
            }
        )

    def _unpick(self, seat: int, events: list[Event]) -> None:
        """Change of mind before placing: the pair goes back to its places, a spent Nature Token comes back."""
        picked = self.picked
        assert picked is not None
        self.tiles[picked["tile_slot"]] = picked["tile"]
        self.tokens[picked["token_slot"]] = picked["token"]
        self.picked = None
        self.phase = Phase.SELECT
        events.append(
            {
                "kind": "unpick",
                "seat": seat,
                "tile": picked["tile"],
                "token": picked["token"],
                "tile_slot": picked["tile_slot"],
                "token_slot": picked["token_slot"],
                "nature": picked["nature"],
            }
        )
        if picked["nature"]:
            self.players[seat].nature += 1
            events.append({"kind": "nature", "seat": seat, "left": self.players[seat].nature})

    @staticmethod
    def _hex(value: object) -> Hex:
        if not isinstance(value, dict):
            raise IllegalMove("Choose a place")
        q, r = value.get("q"), value.get("r")
        if isinstance(q, bool) or isinstance(r, bool) or not isinstance(q, int) or not isinstance(r, int):
            raise IllegalMove("Choose a place")
        return (q, r)

    def _play(self, seat: int, action: dict[str, Any], events: list[Event]) -> None:
        assert self.picked is not None
        player = self.players[seat]
        spot = self._hex(action.get("tile"))
        rot = action["tile"].get("rot", 0)
        if isinstance(rot, bool) or not isinstance(rot, int):
            raise IllegalMove("Choose how to turn the tile")
        rot %= 6
        if spot in player.board:
            raise IllegalMove("There is already a tile there")
        if spot not in player.spots():
            raise IllegalMove("A tile has to touch your other tiles")
        tile = ALL_TILES[self.picked["tile"]]
        if len(tile.terrains) == 1:
            rot = 0
        animal = self.picked["token"]
        target: Hex | None = None
        if action.get("token") is not None:
            target = self._hex(action["token"])
            if target == spot:
                holder = tile
            elif target in player.board:
                holder = ALL_TILES[player.board[target].tile]
                if player.board[target].token is not None:
                    raise IllegalMove("That tile already has a wildlife token")
            else:
                raise IllegalMove("The token goes on one of your tiles")
            if animal not in holder.animals:
                raise IllegalMove(f"That tile has no room for a {animal}")
        player.board[spot] = Placed(tile.id, rot)
        events.append({"kind": "tile", "seat": seat, "tile": tile.id, "q": spot[0], "r": spot[1], "rot": rot})
        gained = False
        if target is not None:
            player.board[target].token = animal
            holder = ALL_TILES[player.board[target].tile]
            if holder.keystone:
                player.nature += 1
                gained = True
            events.append(
                {"kind": "token", "seat": seat, "animal": animal, "q": target[0], "r": target[1], "nature": gained}
            )
        else:
            self._return([animal])
            events.append({"kind": "discard_token", "seat": seat, "animal": animal})
        player.version += 1
        self._end_turn(seat, events)

    def _end_turn(self, seat: int, events: list[Event]) -> None:
        assert self.picked is not None
        picked = self.picked
        self.players[seat].turns += 1
        over = self._refill_solo(events) if self.solo else self._refill(picked, events)
        self.picked = None
        if over:
            self._finish(events)
            return
        self.current = (self.current + 1) % self.n
        self.turn += 1
        self._begin_turn(events)

    def _refill(self, picked: dict[str, Any], events: list[Event]) -> bool:
        """Put a new tile and a new token where the player's came from. True: no tile is left, the game ends."""
        if not self.stack:
            return True
        i, j = picked["tile_slot"], picked["token_slot"]
        self.tiles[i] = self.stack.pop()
        self.tokens[j] = self._draw()
        events.append(
            {"kind": "refill", "tile_slot": i, "tile": self.tiles[i], "token_slot": j, "token": self.tokens[j]}
        )
        return False

    def _refill_solo(self, events: list[Event]) -> bool:
        """Solo: the tile and token furthest from the stacks leave the game, the others slide towards the stacks and
        two new ones are drawn."""
        tiles = [(i, t) for i, t in enumerate(self.tiles) if t is not None]
        tokens = [(i, a) for i, a in enumerate(self.tokens) if a is not None]
        drop_tile, drop_token = tiles.pop(), tokens.pop()
        self.removed_tiles.append(drop_tile[1])
        self.removed_tokens.append(drop_token[1])
        events.append(
            {
                "kind": "discard",
                "tile_slot": drop_tile[0],
                "tile": drop_tile[1],
                "token_slot": drop_token[0],
                "token": drop_token[1],
            }
        )
        events.append(
            {
                "kind": "slide",
                "tiles": [[old, new] for new, (old, _) in enumerate(tiles)],
                "tokens": [[old, new] for new, (old, _) in enumerate(tokens)],
            }
        )
        self.tiles = [t for _, t in tiles] + [None] * (DISPLAY - len(tiles))
        self.tokens = [a for _, a in tokens] + [None] * (DISPLAY - len(tokens))
        if len(self.stack) < 2:
            return True
        for slot in range(len(tiles), DISPLAY):
            self.tiles[slot] = self.stack.pop()
            self.tokens[slot] = self._draw()
            events.append(
                {
                    "kind": "refill",
                    "tile_slot": slot,
                    "tile": self.tiles[slot],
                    "token_slot": slot,
                    "token": self.tokens[slot],
                }
            )
        return False

    def _finish(self, events: list[Event]) -> None:
        self.phase = Phase.OVER
        self.result = self.final_result()
        events.append({"kind": "game_over", "result": self.result})

    # ------------------------------------------------------------------ what a player may do
    def tile_spots(self, seat: int) -> list[Hex]:
        return self.players[seat].spots()

    def token_targets(self, seat: int, animal: str, new: tuple[Hex, int] | None = None) -> list[Hex]:
        """Tiles of this player that can take the animal now; `new` is a tile about to be placed: (hex, tile id)."""
        found = [
            h for h, p in self.players[seat].board.items() if p.token is None and animal in ALL_TILES[p.tile].animals
        ]
        if new is not None and animal in ALL_TILES[new[1]].animals:
            found.append(new[0])
        return sorted(found)

    def select_actions(self, seat: int) -> list[dict[str, Any]]:
        """Everything legal in the SELECT phase for the player on turn."""
        if self.phase != Phase.SELECT or seat != self.current:
            return []
        acts: list[dict[str, Any]] = [{"type": "pick", "slot": i} for i in range(DISPLAY)]
        if self.can_wipe3():
            acts.append({"type": "wipe3"})
        if self.players[seat].nature:
            acts += [{"type": "nature_pick", "tile": i, "token": j} for i in range(DISPLAY) for j in range(DISPLAY)]
            for mask in range(1, 1 << DISPLAY):
                acts.append({"type": "nature_wipe", "slots": [i for i in range(DISPLAY) if mask >> i & 1]})
        return acts

    def play_actions(self, seat: int) -> Iterator[dict[str, Any]]:
        """Every legal `play` for the player on turn (a lot of them: use for tests and small searches)."""
        if self.phase != Phase.PLACE or seat != self.current or self.picked is None:
            return
        tile = ALL_TILES[self.picked["tile"]]
        animal = self.picked["token"]
        for spot in self.tile_spots(seat):
            for rot in tile.rotations():
                where = {"q": spot[0], "r": spot[1], "rot": rot}
                yield {"type": "play", "tile": where, "token": None}
                for target in self.token_targets(seat, animal, (spot, tile.id)):
                    yield {"type": "play", "tile": where, "token": {"q": target[0], "r": target[1]}}

    # ------------------------------------------------------------------ scores
    def breakdown(self, seat: int) -> dict[str, Any]:
        """A player's points so far, without the corridor majorities (those depend on the other players)."""
        player = self.players[seat]
        cached = self._cache.get(seat)
        if cached is not None and cached[0] == player.version:
            return cached[1]
        wildlife = scoring.wildlife_scores(self.cards, player.tokens())
        corridors = scoring.corridor_sizes(player.edges())
        out = {"wildlife": wildlife, "corridors": corridors}
        self._cache[seat] = (player.version, out)
        return out

    def scores(self) -> list[dict[str, Any]]:
        """Everyone's points as they stand (the majorities as if the game ended now)."""
        parts = [self.breakdown(i) for i in range(self.n)]
        bonus: list[dict[str, int]] = [{} for _ in range(self.n)]
        for terrain in TERRAINS:
            got = scoring.majority_bonus([p["corridors"][terrain] for p in parts], self.n)
            for i in range(self.n):
                bonus[i][terrain] = got[i]
        out = []
        for i, part in enumerate(parts):
            wild = sum(part["wildlife"].values())
            hab = sum(part["corridors"].values())
            maj = sum(bonus[i].values())
            nature = self.players[i].nature
            out.append(
                {
                    "wildlife": dict(part["wildlife"]),
                    "wildlife_total": wild,
                    "corridors": dict(part["corridors"]),
                    "corridor_total": hab,
                    "bonus": bonus[i],
                    "bonus_total": maj,
                    "nature": nature,
                    "total": wild + hab + maj + nature,
                }
            )
        return out

    def final_result(self) -> dict[str, Any]:
        scores = self.scores()
        best = max(s["total"] for s in scores)
        tied = [i for i, s in enumerate(scores) if s["total"] == best]
        if len(tied) > 1:
            most = max(scores[i]["nature"] for i in tied)
            tied = [i for i in tied if scores[i]["nature"] == most]
        result: dict[str, Any] = {"scores": scores, "winners": tied}
        if self.solo:
            result["rating"] = scoring.solo_rating(scores[0]["total"])
        return result

    # ------------------------------------------------------------------ views, invariants
    def bag_counts(self) -> dict[str, int]:
        counts = Counter(self.bag)
        return {a: counts.get(a, 0) for a in ANIMALS}

    def view(self, seat: int) -> View:
        return View(self, seat)

    def check(self) -> None:
        """Conservation of tiles and tokens, and the shape of every board (raises AssertionError)."""
        placed = [p.tile for pl in self.players for p in pl.board.values() if p.tile < N_HABITAT_TILES]
        held = [self.picked["tile"]] if self.picked else []
        shown = [t for t in self.tiles if t is not None]
        every = placed + held + shown + self.stack + self.excluded + self.removed_tiles
        assert sorted(every) == list(range(N_HABITAT_TILES)), "tiles are not conserved"
        tokens = [p.token for pl in self.players for p in pl.board.values() if p.token is not None]
        tokens += [self.picked["token"]] if self.picked else []
        tokens += [t for t in self.tokens if t is not None]
        total = Counter(tokens) + Counter(self.bag) + Counter(self.removed_tokens)
        assert total == Counter({a: TOKENS_PER_ANIMAL for a in ANIMALS}), "tokens are not conserved"
        for pl in self.players:
            assert len(pl.board) == 3 + pl.turns, "one tile per turn"
            for h in pl.board:
                assert h in STARTER_CELLS or any(n in pl.board for n in neighbors(h)), "a lonely tile"
            for p in pl.board.values():
                assert p.token is None or p.token in ALL_TILES[p.tile].animals, "wildlife on a tile without its icon"


class View:
    """What a bot sees: the public table (boards, display, scoring cards, counts of what is left). It is a copy."""

    def __init__(self, game: Game, seat: int) -> None:
        self.seat = seat
        self.n = game.n
        self.solo = game.solo
        self.cards = dict(game.cards)
        self.phase = game.phase
        self.current = game.current
        self.turn = game.turn
        self.tiles = list(game.tiles)
        self.tokens = list(game.tokens)
        self.picked = dict(game.picked) if game.picked else None
        self.boards = [dict(pl.board) for pl in game.players]
        self.nature = [pl.nature for pl in game.players]
        self.stack_left = len(game.stack)
        self.bag = game.bag_counts()
        self.wiped3 = game.wiped3
        self.turns_left = [TURNS_EACH - pl.turns for pl in game.players]
        self.can_wipe3 = game.can_wipe3()
        self.select_actions = game.select_actions(seat)
        self.overpopulated = game.overpopulated()
        # copies of the placed tiles are shared (Placed objects are replaced, never mutated, except `token`)
        self.boards = [{h: Placed(p.tile, p.rot, p.token) for h, p in b.items()} for b in self.boards]

    def spots(self, seat: int | None = None) -> list[Hex]:
        board = self.boards[self.seat if seat is None else seat]
        return sorted({n for h in board for n in neighbors(h)} - board.keys())


def hex_distance(a: Hex, b: Hex) -> int:
    dq, dr = a[0] - b[0], a[1] - b[1]
    return (abs(dq) + abs(dr) + abs(dq + dr)) // 2


__all__ = [
    "DIRS",
    "DISPLAY",
    "Event",
    "Game",
    "IllegalMove",
    "Phase",
    "Placed",
    "Player",
    "View",
    "hex_distance",
    "random_cards",
]
