"""The rules engine: set-up, a turn, wipes, Nature Tokens, keystones, the end of the game, and random play."""

from __future__ import annotations

import copy
import random
from collections import Counter

import pytest

from cascadia.game.engine import DISPLAY, TILES_BY_PLAYERS, TOKENS_PER_ANIMAL, TURNS_EACH, Game, IllegalMove, Phase
from cascadia.game.tiles import ALL_TILES, ANIMALS, HABITAT_TILES, N_HABITAT_TILES, STARTER_CELLS, starter_ids


def snapshot(game: Game):
    return (
        copy.deepcopy(game.tiles),
        copy.deepcopy(game.tokens),
        list(game.stack),
        list(game.bag),
        game.current,
        game.phase,
        game.moves,
        copy.deepcopy(game.picked),
        [
            (dict((h, (p.tile, p.rot, p.token)) for h, p in pl.board.items()), pl.nature, pl.turns)
            for pl in game.players
        ],
    )


def show(game: Game, tiles: list[int] | None = None, tokens: list[str] | None = None) -> None:
    """Swap what the display shows for chosen tiles/tokens, keeping every tile and token accounted for."""
    if tiles is not None:
        for i, t in enumerate(tiles):
            if t is None or game.tiles[i] == t:
                continue
            if t in game.stack:
                game.stack.remove(t)
                game.stack.append(game.tiles[i])
            elif t in game.excluded:
                game.excluded.remove(t)
                game.excluded.append(game.tiles[i])
            else:
                other = game.tiles.index(t)
                game.tiles[other] = game.tiles[i]
            game.tiles[i] = t
    if tokens is not None:
        for i, a in enumerate(tokens):
            if a is None or game.tokens[i] == a:
                continue
            if a in game.bag:
                game.bag.remove(a)
                game.bag.append(game.tokens[i])
            else:
                other = game.tokens.index(a)
                game.tokens[other] = game.tokens[i]
            game.tokens[i] = a
    game.check()


def first_tile(animal: str, *, keystone: bool | None = None, terrain: str | None = None) -> int:
    for t in HABITAT_TILES:
        if (
            animal in t.animals
            and (keystone is None or t.keystone == keystone)
            and (terrain is None or terrain in t.terrains)
        ):
            return t.id
    raise AssertionError


def play_random(game: Game, rng: random.Random, nature: float = 0.0, check: bool = True) -> None:
    while game.phase != Phase.OVER:
        seat = game.current
        acts = game.select_actions(seat)
        game.step(seat, rng.choice(acts if rng.random() < nature else acts[:DISPLAY]))
        if game.phase == Phase.PLACE:
            plays = list(game.play_actions(seat))
            game.step(seat, rng.choice(plays))
        if check:
            game.check()


# ------------------------------------------------------------------ set-up
@pytest.mark.parametrize("n", [1, 2, 3, 4])
def test_setup(n):
    g = Game(n, seed=n)
    g.check()
    assert len(g.stack) + DISPLAY == TILES_BY_PLAYERS[n]
    assert len(g.excluded) == N_HABITAT_TILES - TILES_BY_PLAYERS[n]
    assert all(t is not None for t in g.tiles) and all(a is not None for a in g.tokens)
    assert len(g.bag) + DISPLAY == 100
    starters = {p.starter for p in g.players}
    assert len(starters) == n  # each player has a different starter cluster
    for p in g.players:
        assert set(p.board) == set(STARTER_CELLS)
        assert [pl.tile for pl in p.board.values()] == list(starter_ids(p.starter))
        assert p.nature == 0
    assert g.phase == Phase.SELECT and 0 <= g.current < n


def test_tiles_per_player_count():
    assert TILES_BY_PLAYERS == {1: 43, 2: 43, 3: 63, 4: 83}


def test_a_game_is_replayable_from_its_seed():
    a, b = Game(3, seed=11), Game(3, seed=11)
    assert (a.tiles, a.tokens, a.stack, a.bag, a.current) == (b.tiles, b.tokens, b.stack, b.bag, b.current)
    play_random(a, random.Random(1))
    play_random(b, random.Random(1))
    assert a.result == b.result


def test_wrong_number_of_players_or_cards():
    with pytest.raises(ValueError):
        Game(5)
    with pytest.raises(ValueError):
        Game(2, cards={"bear": "A"})
    with pytest.raises(ValueError):
        Game(2, cards={a: "Z" for a in ANIMALS})


# ------------------------------------------------------------------ a turn
def test_pick_then_play_refills_and_passes_the_turn():
    g = Game(2, seed=5)
    show(g, tokens=["bear", "elk", "salmon", "hawk"])
    seat = g.current
    tile, token = g.tiles[2], g.tokens[2]
    stack_before = len(g.stack)
    events = g.step(seat, {"type": "pick", "slot": 2})
    assert g.phase == Phase.PLACE and g.picked["tile"] == tile and g.picked["token"] == token
    assert g.tiles[2] is None and g.tokens[2] is None
    assert [e["kind"] for e in events] == ["pick"]
    g.check()
    action = next(g.play_actions(seat))
    events = g.step(seat, action)
    kinds = [e["kind"] for e in events]
    assert kinds[0] == "tile" and "refill" in kinds and kinds[-1] == "turn"
    assert len(g.stack) == stack_before - 1
    assert g.tiles[2] is not None and g.tokens[2] is not None  # the empty places are refilled in place
    assert g.current != seat and g.turn == 2 and g.phase == Phase.SELECT
    assert g.players[seat].turns == 1 and len(g.players[seat].board) == 4
    g.check()


def test_tile_must_touch_and_cannot_overlap():
    g = Game(2, seed=5)
    seat = g.current
    g.step(seat, {"type": "pick", "slot": 0})
    before = snapshot(g)
    for tile in ({"q": 0, "r": 0, "rot": 0}, {"q": 9, "r": 9, "rot": 0}, {"q": 2, "r": 2, "rot": 0}):
        with pytest.raises(IllegalMove):
            g.step(seat, {"type": "play", "tile": tile, "token": None})
        assert snapshot(g) == before
    assert (2, 2) not in g.players[seat].spots()  # not touching any of the three starter tiles


def test_token_rules():
    g = Game(2, seed=9)
    seat = g.current
    show(g, tiles=[first_tile("bear", keystone=False)], tokens=["bear", None, None, None])
    g.step(seat, {"type": "pick", "slot": 0})
    spot = g.tile_spots(seat)[0]
    where = {"q": spot[0], "r": spot[1], "rot": 0}
    before = snapshot(g)
    for token in ({"q": 7, "r": 7}, {"q": spot[0] + 5, "r": spot[1]}):  # not one of your tiles
        with pytest.raises(IllegalMove):
            g.step(seat, {"type": "play", "tile": where, "token": token})
        assert snapshot(g) == before
    # an animal the tile does not show
    other = next(h for h, p in g.players[seat].board.items() if "bear" not in ALL_TILES[p.tile].animals)
    with pytest.raises(IllegalMove):
        g.step(seat, {"type": "play", "tile": where, "token": {"q": other[0], "r": other[1]}})
    assert snapshot(g) == before
    # on the new tile itself: fine
    g.step(seat, {"type": "play", "tile": where, "token": {"q": spot[0], "r": spot[1]}})
    assert g.players[seat].board[spot].token == "bear"


def test_one_token_per_tile():
    g = Game(1, seed=2)
    seat = 0
    show(g, tokens=["salmon", "salmon", None, None])
    # find a tile that can take a salmon and place two salmon on it in two turns
    start = next(h for h, p in g.players[0].board.items() if "salmon" in ALL_TILES[p.tile].animals)
    g.step(seat, {"type": "pick", "slot": 0})
    spot = g.tile_spots(seat)[0]
    g.step(
        seat, {"type": "play", "tile": {"q": spot[0], "r": spot[1], "rot": 0}, "token": {"q": start[0], "r": start[1]}}
    )
    assert g.players[0].board[start].token == "salmon"
    show(g, tokens=["salmon", None, None, None])
    g.step(seat, {"type": "pick", "slot": 0})
    spot = g.tile_spots(seat)[0]
    with pytest.raises(IllegalMove):
        g.step(
            seat,
            {"type": "play", "tile": {"q": spot[0], "r": spot[1], "rot": 0}, "token": {"q": start[0], "r": start[1]}},
        )


def test_the_token_may_go_back_to_the_bag():
    g = Game(2, seed=4)
    seat = g.current
    bag_before = len(g.bag)
    g.step(seat, {"type": "pick", "slot": 0})
    assert len(g.bag) == bag_before  # nothing drawn yet
    action = next(g.play_actions(seat))
    action["token"] = None
    events = g.step(seat, action)
    assert any(e["kind"] == "discard_token" for e in events)
    assert len(g.bag) == bag_before  # the returned token is back (one token was drawn to refill)
    g.check()


def test_only_the_player_on_turn_acts_and_only_in_the_right_phase():
    g = Game(3, seed=1)
    other = (g.current + 1) % 3
    with pytest.raises(IllegalMove):
        g.step(other, {"type": "pick", "slot": 0})
    with pytest.raises(IllegalMove):
        g.step(g.current, {"type": "play", "tile": {"q": 1, "r": 1, "rot": 0}, "token": None})  # nothing picked yet
    for bad in (
        {"type": "pick", "slot": 4},
        {"type": "pick", "slot": -1},
        {"type": "pick", "slot": True},
        {"type": "pick"},
        {"type": "x"},
        "pick",
    ):
        with pytest.raises(IllegalMove):
            g.step(g.current, bad)  # type: ignore[arg-type]
    g.step(g.current, {"type": "pick", "slot": 0})
    with pytest.raises(IllegalMove):
        g.step(g.current, {"type": "pick", "slot": 1})  # already holding a pair


# ------------------------------------------------------------------ overpopulation
def test_four_equal_tokens_are_wiped_automatically():
    g = Game(2, seed=3)
    show(g, tokens=["bear", "bear", "bear", "bear"])
    events: list = []
    g._begin_turn(events)
    wipes = [e for e in events if e["kind"] == "wipe"]
    assert wipes and wipes[0]["why"] == "four" and wipes[0]["old"] == ["bear"] * 4
    assert len(set(g.tokens)) > 1
    g.check()


def test_four_equal_tokens_after_a_refill_are_wiped_before_the_next_selection():
    g = Game(2, seed=12)
    seat = g.current
    show(g, tokens=["fox", "fox", "fox", "bear"])
    g.step(seat, {"type": "pick", "slot": 3})
    # make the refill draw a fox: the bag's top token is the next draw
    g.bag.remove("fox") if "fox" in g.bag else None
    g.bag.append("fox")
    events = g.step(seat, next(g.play_actions(seat)))
    assert any(e["kind"] == "wipe" and e["why"] == "four" for e in events)
    assert len(set(g.tokens)) > 1
    g.check()


def test_three_equal_tokens_may_be_wiped_once_per_turn_for_free():
    g = Game(2, seed=6)
    seat = g.current
    show(g, tokens=["elk", "elk", "elk", "hawk"])
    assert g.overpopulated() == "elk" and g.can_wipe3()
    nature = g.players[seat].nature
    events = g.step(seat, {"type": "wipe3"})
    wipe = events[0]
    assert wipe["kind"] == "wipe" and wipe["why"] == "three" and wipe["slots"] == [0, 1, 2]
    assert g.tokens[3] == "hawk"  # the odd one stays
    assert g.players[seat].nature == nature  # free
    g.check()
    assert not g.can_wipe3()
    show(g, tokens=["elk", "elk", "elk", None])
    with pytest.raises(IllegalMove):
        g.step(seat, {"type": "wipe3"})  # once per turn


def test_wipe3_needs_exactly_three():
    g = Game(2, seed=6)
    show(g, tokens=["elk", "elk", "hawk", "hawk"])
    with pytest.raises(IllegalMove):
        g.step(g.current, {"type": "wipe3"})


# ------------------------------------------------------------------ keystones and Nature Tokens
def test_a_token_on_a_keystone_earns_a_nature_token():
    g = Game(2, seed=8)
    seat = g.current
    top = g.players[seat].board[(0, 0)]
    animal = ALL_TILES[top.tile].animals[0]
    show(g, tokens=[animal, None, None, None])
    g.step(seat, {"type": "pick", "slot": 0})
    spot = g.tile_spots(seat)[0]
    events = g.step(seat, {"type": "play", "tile": {"q": spot[0], "r": spot[1], "rot": 0}, "token": {"q": 0, "r": 0}})
    assert g.players[seat].nature == 1
    assert next(e for e in events if e["kind"] == "token")["nature"] is True


def test_a_token_on_an_ordinary_tile_earns_nothing():
    g = Game(2, seed=8)
    seat = g.current
    lower = next(h for h in STARTER_CELLS[1:])
    animal = ALL_TILES[g.players[seat].board[lower].tile].animals[0]
    show(g, tokens=[animal, None, None, None])
    g.step(seat, {"type": "pick", "slot": 0})
    spot = g.tile_spots(seat)[0]
    g.step(
        seat, {"type": "play", "tile": {"q": spot[0], "r": spot[1], "rot": 0}, "token": {"q": lower[0], "r": lower[1]}}
    )
    assert g.players[seat].nature == 0


def test_a_keystone_tile_just_placed_earns_one_too():
    g = Game(2, seed=14)
    seat = g.current
    key_tile = first_tile("fox", keystone=True)
    show(g, tiles=[key_tile, None, None, None], tokens=["fox", None, None, None])
    g.step(seat, {"type": "pick", "slot": 0})
    spot = g.tile_spots(seat)[0]
    g.step(
        seat, {"type": "play", "tile": {"q": spot[0], "r": spot[1], "rot": 0}, "token": {"q": spot[0], "r": spot[1]}}
    )
    assert g.players[seat].nature == 1


def test_nature_token_takes_any_tile_with_any_token():
    g = Game(2, seed=15)
    seat = g.current
    with pytest.raises(IllegalMove):
        g.step(seat, {"type": "nature_pick", "tile": 0, "token": 1})  # no Nature Token yet
    g.players[seat].nature = 2
    tile, token = g.tiles[0], g.tokens[3]
    events = g.step(seat, {"type": "nature_pick", "tile": 0, "token": 3})
    assert g.players[seat].nature == 1
    assert [e["kind"] for e in events] == ["nature", "pick"]
    assert g.picked["tile"] == tile and g.picked["token"] == token and g.picked["nature"] is True
    assert g.tiles[0] is None and g.tokens[3] is None
    events = g.step(seat, next(g.play_actions(seat)))
    refill = next(e for e in events if e["kind"] == "refill")
    assert refill["tile_slot"] == 0 and refill["token_slot"] == 3  # each is replaced where it was taken
    g.check()


def test_nature_token_wipes_any_tokens_and_can_be_spent_several_times():
    g = Game(2, seed=16)
    seat = g.current
    g.players[seat].nature = 2
    old = list(g.tokens)
    g.step(seat, {"type": "nature_wipe", "slots": [1, 3]})
    assert g.players[seat].nature == 1
    assert g.tokens[0] == old[0] and g.tokens[2] == old[2]
    g.step(seat, {"type": "nature_wipe", "slots": [0]})
    assert g.players[seat].nature == 0
    with pytest.raises(IllegalMove):
        g.step(seat, {"type": "nature_wipe", "slots": [0]})
    g.check()
    assert g.phase == Phase.SELECT  # a wipe does not end the selection


def test_a_player_may_change_their_mind_before_placing():
    g = Game(2, seed=40)
    seat = g.current
    before = snapshot(g)
    g.step(seat, {"type": "pick", "slot": 2})
    assert g.phase == Phase.PLACE and g.tiles[2] is None and g.tokens[2] is None
    events = g.step(seat, {"type": "unpick"})
    assert [e["kind"] for e in events] == ["unpick"]
    assert events[0]["tile_slot"] == 2 and events[0]["token_slot"] == 2 and events[0]["nature"] is False
    after = snapshot(g)
    assert after[:6] == before[:6] and after[7:] == before[7:]  # everything as it was (the move counter moved on)
    assert g.phase == Phase.SELECT and g.picked is None and g.current == seat
    g.check()
    g.step(seat, {"type": "pick", "slot": 0})  # and another pair can be taken, and placed, as usual
    g.step(seat, next(g.play_actions(seat)))
    assert g.current != seat and g.players[seat].turns == 1
    g.check()


def test_changing_your_mind_gives_the_nature_token_back_and_keeps_wipes():
    g = Game(2, seed=41)
    seat = g.current
    g.players[seat].nature = 1
    tiles, tokens = list(g.tiles), list(g.tokens)
    g.step(seat, {"type": "nature_pick", "tile": 1, "token": 3})
    assert g.players[seat].nature == 0
    events = g.step(seat, {"type": "unpick"})
    assert [e["kind"] for e in events] == ["unpick", "nature"] and events[1]["left"] == 1
    assert events[0]["nature"] is True
    assert g.players[seat].nature == 1 and g.tiles == tiles and g.tokens == tokens
    g.check()
    # a wipe cannot be taken back: the new tokens were already drawn, and the free wipe stays used
    g.step(seat, {"type": "nature_wipe", "slots": [0]})
    assert g.players[seat].nature == 0
    g.step(seat, {"type": "pick", "slot": 0})
    g.step(seat, {"type": "unpick"})
    assert g.players[seat].nature == 0  # an ordinary pick had cost nothing, so nothing comes back
    g.check()


def test_changing_your_mind_is_only_for_the_player_placing():
    g = Game(2, seed=42)
    seat = g.current
    with pytest.raises(IllegalMove):
        g.step(seat, {"type": "unpick"})  # nothing picked yet
    g.step(seat, {"type": "pick", "slot": 0})
    with pytest.raises(IllegalMove):
        g.step(1 - seat, {"type": "unpick"})
    state = snapshot(g)
    with pytest.raises(IllegalMove):
        g.step(seat, {"type": "pick", "slot": 1})  # still placing the first pair
    assert snapshot(g) == state
    g.step(seat, next(g.play_actions(seat)))
    with pytest.raises(IllegalMove):
        g.step(seat, {"type": "unpick"})  # the tile is on the board now


def test_changing_your_mind_in_a_solo_game():
    g = Game(1, seed=43)
    tiles, tokens = list(g.tiles), list(g.tokens)
    g.step(0, {"type": "pick", "slot": 1})
    g.step(0, {"type": "unpick"})
    assert g.tiles == tiles and g.tokens == tokens and not g.removed_tiles
    g.check()
    g.step(0, {"type": "pick", "slot": 2})
    g.step(0, next(g.play_actions(0)))
    assert g.players[0].turns == 1 and len(g.removed_tiles) == 1
    g.check()


def test_bad_nature_actions_change_nothing():
    g = Game(2, seed=17)
    seat = g.current
    g.players[seat].nature = 3
    before = snapshot(g)
    for bad in (
        {"type": "nature_wipe", "slots": []},
        {"type": "nature_wipe"},
        {"type": "nature_wipe", "slots": [9]},
        {"type": "nature_wipe", "slots": "all"},
        {"type": "nature_pick", "tile": 0, "token": 7},
        {"type": "nature_pick", "tile": 0},
    ):
        with pytest.raises(IllegalMove):
            g.step(seat, bad)
        assert snapshot(g) == before


# ------------------------------------------------------------------ the end
@pytest.mark.parametrize("n", [1, 2, 3, 4])
def test_everyone_plays_exactly_twenty_turns(n):
    g = Game(n, seed=100 + n)
    play_random(g, random.Random(n))
    assert [p.turns for p in g.players] == [TURNS_EACH] * n
    assert g.turn == TURNS_EACH * n
    assert all(len(p.board) == 3 + TURNS_EACH for p in g.players)
    assert g.phase == Phase.OVER and g.result is not None
    g.check()
    with pytest.raises(IllegalMove):
        g.step(g.current, {"type": "pick", "slot": 0})


def test_the_game_ends_when_a_tile_cannot_be_replaced():
    g = Game(2, seed=21)
    g.stack = g.stack[:1]
    g.excluded += [t for t in range(N_HABITAT_TILES) if t not in g.stack + g.excluded + g.tiles]  # keep conservation
    g.removed_tiles = []
    # (the removed tiles were put in `excluded`, so nothing is lost)
    seat = g.current
    g.step(seat, {"type": "pick", "slot": 0})
    g.step(seat, next(g.play_actions(seat)))
    assert g.phase == Phase.SELECT and not g.stack  # the last tile was drawn, the game goes on for one more turn
    seat = g.current
    g.step(seat, {"type": "pick", "slot": 1})
    events = g.step(seat, next(g.play_actions(seat)))
    assert g.phase == Phase.OVER and events[-1]["kind"] == "game_over"


def test_solo_discards_the_furthest_pair_each_turn():
    g = Game(1, seed=31)
    tiles, tokens = list(g.tiles), list(g.tokens)
    g.step(0, {"type": "pick", "slot": 1})
    events = g.step(0, next(g.play_actions(0)))
    kinds = [e["kind"] for e in events]
    assert kinds[:3] == ["tile", "token", "discard"] or kinds[:2] == ["tile", "discard"] or "discard" in kinds
    discard = next(e for e in events if e["kind"] == "discard")
    assert discard["tile"] == tiles[3] and discard["token"] == tokens[3]  # the furthest of the three that were left
    assert g.removed_tiles == [tiles[3]] and g.removed_tokens == [tokens[3]]
    # the others slid towards the stacks: old slots 0 and 2 are now 0 and 1, two new ones were drawn
    assert g.tiles[0] == tiles[0] and g.tiles[1] == tiles[2]
    assert g.tokens[0] == tokens[0] and g.tokens[1] == tokens[2]
    assert sum(1 for e in events if e["kind"] == "refill") == 2
    assert all(t is not None for t in g.tiles) and all(a is not None for a in g.tokens)
    g.check()


def test_solo_with_a_nature_pick_discards_the_furthest_of_what_is_left():
    g = Game(1, seed=32)
    g.players[0].nature = 1
    tiles, tokens = list(g.tiles), list(g.tokens)
    g.step(0, {"type": "nature_pick", "tile": 3, "token": 0})  # take the furthest tile and the nearest token
    g.step(0, next(g.play_actions(0)))
    assert g.removed_tiles == [tiles[2]]  # tiles left were 0, 1, 2: the furthest is 2
    assert g.removed_tokens == [tokens[3]]  # tokens left were 1, 2, 3: the furthest is 3
    g.check()


# ------------------------------------------------------------------ scores
def test_scores_add_up_and_the_winner_has_the_most_points():
    g = Game(2, seed=41, cards={a: "A" for a in ANIMALS})
    play_random(g, random.Random(3))
    res = g.result
    assert res is not None
    for s in res["scores"]:
        assert s["total"] == s["wildlife_total"] + s["corridor_total"] + s["bonus_total"] + s["nature"]
        assert s["wildlife_total"] == sum(s["wildlife"].values())
    totals = [s["total"] for s in res["scores"]]
    assert all(totals[w] == max(totals) for w in res["winners"])


def test_tie_goes_to_the_player_with_more_nature_tokens():
    g = Game(2, seed=41)
    g.scores = lambda: [  # type: ignore[method-assign]
        {"total": 50, "nature": 2},
        {"total": 50, "nature": 3},
    ]
    assert g.final_result()["winners"] == [1]
    g.scores = lambda: [{"total": 50, "nature": 2}, {"total": 50, "nature": 2}]  # type: ignore[method-assign]
    assert g.final_result()["winners"] == [0, 1]


def test_solo_result_has_a_rating():
    g = Game(1, seed=51)
    play_random(g, random.Random(2))
    assert g.result is not None and "rating" in g.result and len(g.result["scores"]) == 1


def test_family_card_replaces_the_five_cards():
    g = Game(2, seed=61, family=True)
    assert set(g.cards.values()) == {"F"}


def test_scoring_matches_the_final_board():
    g = Game(2, seed=71, cards={"bear": "A", "elk": "B", "salmon": "C", "hawk": "D", "fox": "A"})
    play_random(g, random.Random(9))
    from cascadia.game import scoring

    for seat, pl in enumerate(g.players):
        direct = scoring.wildlife_scores(g.cards, pl.tokens())
        assert direct == g.result["scores"][seat]["wildlife"]
        assert scoring.corridor_sizes(pl.edges()) == g.result["scores"][seat]["corridors"]


# ------------------------------------------------------------------ random play
@pytest.mark.parametrize("seed", range(6))
def test_random_games_keep_every_invariant(seed):
    n = 1 + seed % 4
    g = Game(n, seed=seed)
    play_random(g, random.Random(seed), nature=0.15)
    g.check()
    counts = Counter(p.token for pl in g.players for p in pl.board.values() if p.token)
    assert sum(counts.values()) <= n * TURNS_EACH
    assert TOKENS_PER_ANIMAL * len(ANIMALS) == 100


def test_view_is_a_copy_with_counts_only():
    g = Game(2, seed=5)
    v = g.view(0)
    v.boards[0].clear()
    v.tiles[0] = 999
    assert len(g.players[0].board) == 3 and g.tiles[0] != 999
    assert isinstance(v.bag, dict) and set(v.bag) == set(ANIMALS) and v.stack_left == len(g.stack)
    assert not hasattr(v, "stack") and not hasattr(v, "excluded")
