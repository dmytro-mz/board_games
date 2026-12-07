"""The rules engine: turn flow, legality, the end of the game, invariants over many random games."""

from __future__ import annotations

import copy
import random

import pytest

from harmonies.game.cards import ANIMALS, CARDS, SPIRIT_IDS, TOKEN_COUNTS
from harmonies.game.engine import Game, IllegalMove


def fingerprint(g: Game):
    """Everything that can change in a move, as plain values (objects compare by identity)."""
    return (
        g.current,
        g.turn,
        g.took,
        g.took_card,
        tuple(g.hand),
        tuple(map(tuple, g.central)),
        tuple(g.row),
        tuple(g.pouch),
        tuple(g.deck),
        tuple(g.box),
        g.final,
        g.phase,
        g.moves,
        tuple(
            (
                tuple(p.stacks),
                tuple(sorted(p.cubes.items())),
                tuple((c.id, c.placed) for c in p.active),
                tuple((c.id, c.placed) for c in p.done),
                p.spirit,
            )
            for p in g.players
        ),
    )


def take_first(g: Game, seat: int | None = None) -> None:
    seat = g.current if seat is None else seat
    g.step(seat, {"type": "take", "space": next(i for i, t in enumerate(g.central) if t)})


def place_all(g: Game, rng: random.Random | None = None) -> None:
    rng = rng or random.Random(0)
    while g.hand:
        cells = g.place_cells(g.current, g.hand[0])
        g.step(g.current, {"type": "place", "token": 0, "cell": rng.choice(cells)})


def simple_turn(g: Game, rng: random.Random) -> None:
    take_first(g)
    place_all(g, rng)
    g.step(g.current, {"type": "end"})


def play_random(n: int, seed: int, side: str = "A", spirits: bool = False, check: bool = True) -> Game:
    g = Game(n, seed, side, spirits)
    rng = random.Random(seed)
    for _ in range(5000):
        if g.phase == "over":
            return g
        seat = g.current
        acts = [a for a in g.legal_actions(seat) if a["type"] != "undo"]
        cubes = [a for a in acts if a["type"] == "cube"]
        if cubes:
            a = rng.choice(cubes)
        elif g.can_end(seat) and rng.random() < 0.4:
            a = {"type": "end"}
        else:
            a = rng.choice(acts)
        g.step(seat, a)
        if check:
            g.check()
    raise AssertionError("the game did not end")


# ------------------------------------------------------------------ set-up
@pytest.mark.parametrize("n", [1, 2, 3, 4])
def test_setup(n):
    g = Game(n, seed=1)
    assert len(g.central) == (3 if n == 1 else 5)
    assert all(len(t) == 3 for t in g.central)
    assert len([c for c in g.row if c is not None]) == (3 if n == 1 else 5)
    assert len(g.pouch) == 120 - 3 * len(g.central)
    assert len(g.deck) == 32 - len(g.row)
    assert all(len(p.stacks) == 23 for p in g.players)
    g.check()
    assert Game(2, 1, "B").players[0].stacks.__len__() == 25


def test_the_same_seed_is_the_same_game():
    a, b = Game(3, seed=9), Game(3, seed=9)
    assert a.central == b.central and a.row == b.row and a.pouch == b.pouch
    assert Game(3, seed=10).pouch != a.pouch


def test_rejects_wrong_player_counts_and_sides():
    for n in (0, 5):
        with pytest.raises(ValueError):
            Game(n)
    with pytest.raises(ValueError):
        Game(2, side="C")


# ------------------------------------------------------------------ a turn
def test_a_turn_in_order():
    g = Game(2, seed=3)
    with pytest.raises(IllegalMove):
        g.step(1, {"type": "take", "space": 0})  # not your turn
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "end"})  # tokens are mandatory
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "place", "token": 0, "cell": 0})  # nothing taken yet
    tokens = list(g.central[2])
    g.step(0, {"type": "take", "space": 2})
    assert g.hand == tokens and g.central[2] == []
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "take", "space": 1})  # exactly once
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "end"})  # all three must be placed
    place_all(g)
    refilled = len(g.pouch)
    events = g.step(0, {"type": "end"})
    assert g.current == 1 and len(g.central[2]) == 3 and len(g.pouch) == refilled - 3
    assert [e["kind"] for e in events][:2] == ["end", "refill"]
    g.check()


def test_illegal_moves_leave_the_game_untouched():
    g = Game(2, seed=4)
    take_first(g)
    snapshot = fingerprint(g)
    bad = [
        {"type": "place", "token": 9, "cell": 0},
        {"type": "place", "token": 0, "cell": 99},
        {"type": "place", "token": -1, "cell": 0},
        {"type": "place", "token": True, "cell": 0},
        {"type": "place", "token": 0},
        {"type": "take", "space": 0},
        {"type": "card", "slot": 17},
        {"type": "cube", "card": 0, "cell": 0},
        {"type": "swap_card", "slot": 0},
        {"type": "discard", "token": 0},
        {"type": "nonsense"},
        {},
    ]
    for action in bad:
        with pytest.raises(IllegalMove):
            g.step(0, action)
        assert fingerprint(g) == snapshot, action


def test_placing_follows_the_stacking_rules():
    g = Game(1, seed=5)
    g.players[0].stacks[0] = ("gray",)
    g.hand, g.took = ["gray"], 0
    g.step(0, {"type": "place", "token": 0, "cell": 0})
    assert g.players[0].stacks[0] == ("gray", "gray")
    g.hand = ["blue"]
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "place", "token": 0, "cell": 0})  # nothing goes on a Mountain but gray (or red)
    g.hand = ["red"]
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "place", "token": 0, "cell": 0})  # a Mountain of two is not a Building base


def test_undo_takes_back_the_last_token():
    g = Game(2, seed=6)
    take_first(g)
    before = list(g.hand)
    cell = g.place_cells(0, g.hand[1])[0]
    g.step(0, {"type": "place", "token": 1, "cell": cell})
    assert any(a["type"] == "undo" for a in g.legal_actions(0))
    g.step(0, {"type": "undo"})
    assert g.hand == before and g.players[0].stacks[cell] == ()
    g.step(0, {"type": "undo"})  # ... and the take itself, back to the start of the turn
    assert g.took is None and not g.hand and all(len(t) == 3 for t in g.central)
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "undo"})  # nothing left to take back


def _core(g: Game):
    return fingerprint(g)[:12] + fingerprint(g)[13:]  # everything but the move counter


def test_undo_takes_back_a_card_and_a_cube_in_order():
    g = Game(2, seed=7)
    start = _core(g)
    row = list(g.row)
    g.step(0, {"type": "card", "slot": 2})
    assert g.undo_kind() == "card"
    take_first(g)
    place_all(g)
    assert g.undo_kind() == "place"
    g.step(0, {"type": "undo"})
    g.step(0, {"type": "undo"})
    g.step(0, {"type": "undo"})
    g.step(0, {"type": "undo"})
    assert g.undo_kind() == "card"
    g.step(0, {"type": "undo"})
    assert g.row == row and g.players[0].active == [] and not g.took_card
    assert _core(g) == start


def test_the_end_of_the_turn_cannot_be_taken_back():
    g = Game(2, seed=8)
    take_first(g)
    place_all(g)
    g.step(0, {"type": "end"})
    assert not g.can_undo(0) and not g.can_undo(1)
    with pytest.raises(IllegalMove):
        g.step(1, {"type": "undo"})


@pytest.mark.parametrize("n,spirits", [(1, False), (2, True), (3, False), (4, True)])
def test_undo_goes_back_to_the_start_of_the_turn_from_anywhere(n, spirits):
    rng = random.Random(n)
    g = Game(n, seed=30 + n, spirits=spirits)
    start = _core(g)
    turn = g.turn
    undone = 0
    for _ in range(3000):
        if g.phase == "over":
            break
        if g.turn != turn:
            turn, start = g.turn, _core(g)
        if rng.random() < 0.3:
            trial = copy.deepcopy(g)
            while trial.can_undo(trial.current):
                trial.step(trial.current, {"type": "undo"})
                trial.check()
                undone += 1
            assert _core(trial) == start
        legal = [a for a in g.legal_actions(g.current) if a["type"] != "undo"]
        cubes = [a for a in legal if a["type"] == "cube"]
        g.step(g.current, rng.choice(cubes or legal))
        g.check()
    assert undone > 20


def test_one_card_per_turn_and_four_cards_at_most():
    g = Game(2, seed=7)
    g.step(0, {"type": "card", "slot": 0})  # a card may be taken before the tokens
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "card", "slot": 1})
    take_first(g)
    place_all(g)
    g.step(0, {"type": "end"})
    assert all(c is not None for c in g.row), "the row is refilled to five"
    g.players[1].active = [type(g.players[0].active[0])(c) for c in (0, 1, 2, 3)]
    with pytest.raises(IllegalMove):
        g.step(1, {"type": "card", "slot": 0})
    assert not g.can_take_card(1)


def test_a_cube_can_only_go_where_the_habitat_stands():
    g = Game(2, seed=8)
    shrew = next(c for c in ANIMALS if c.key == "shrew")
    g.row[0] = shrew.id
    g.step(0, {"type": "card", "slot": 0})
    lay = g.lay
    p = g.players[0]
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "cube", "card": 0, "cell": 0})
    b = lay.index[(2, 1)]
    p.stacks[b] = ("brown", "red")
    p.stacks[lay.index[(2, 0)]] = ("yellow",)
    p.stacks[lay.index[(1, 2)]] = ("yellow",)  # two fields 120 degrees apart around the Building
    assert g.card_targets(0) == {0: [b]}
    g.step(0, {"type": "cube", "card": 0, "cell": b})
    assert p.cubes == {b: shrew.id} and p.active[0].placed == 1
    # the cube is final, and the space is taken: no second cube, no token on top of it
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "cube", "card": 0, "cell": b})
    take_first(g)
    assert b not in g.place_cells(0, "red")


def test_a_completed_card_leaves_the_four_card_limit():
    g = Game(2, seed=8)
    frog = next(c for c in ANIMALS if c.key == "otter")
    g.row[0] = frog.id
    g.step(0, {"type": "card", "slot": 0})
    p = g.players[0]
    p.active[0].placed = frog.spaces - 1
    p.cubes = {i: frog.id for i in range(frog.spaces - 1)}
    for i in p.cubes:
        p.stacks[i] = ("blue",)
    lay = g.lay
    for qr, st in [((2, 1), ("blue",)), ((3, 1), ("green",)), ((4, 1), ("green",))]:
        p.stacks[lay.index[qr]] = st
    events = g.step(0, {"type": "cube", "card": 0, "cell": lay.index[(2, 1)]})
    assert [e["kind"] for e in events] == ["cube", "complete"]
    assert not p.active and len(p.done) == 1 and g.can_take_card(0) is False  # (still: one card per turn)


def test_every_card_can_be_completed_and_scores_its_top_points():
    for card in ANIMALS:
        g = Game(2, seed=1)
        p = g.players[0]
        g.row[0] = card.id
        g.step(0, {"type": "card", "slot": 0})
        cs = p.active[0]
        cs.placed = card.spaces - 1  # one cube left
        p.cubes = {i: card.id for i in range(cs.placed)}
        for i in range(cs.placed):
            p.stacks[i] = ("blue",)  # the cubes already stand somewhere
        # lay the habitat where it fits (turn 0, anchored so every offset stays on the board)
        lay = g.lay
        anchor = lay.index[(2, 1)]
        aq, ar = lay.cells[anchor]
        for k in range(len(p.stacks)):
            p.stacks[k] = () if k not in p.cubes else p.stacks[k]
        placed_ok = False
        for turns in range(6):
            from harmonies.game.board import rotate

            cells = []
            for dq, dr, st in card.pattern:
                q, r = rotate(dq, dr, turns)
                at = lay.index.get((aq + q, ar + r))
                if at is None or at in p.cubes:
                    break
                cells.append((at, st))
            else:
                for at, st in cells:
                    p.stacks[at] = tuple("gray" if t == "*" else t for t in st) if st[0] != "*" else ("gray", "red")
                placed_ok = True
                break
        assert placed_ok, card.name
        cube_cell = lay.index[(aq, ar)]
        g.step(0, {"type": "cube", "card": 0, "cell": cube_cell})
        assert g.players[0].done and not g.players[0].active
        assert g.score_of(0)["animals"][0]["points"] == card.points[-1], card.name


# ------------------------------------------------------------------ the end of the game
def test_game_ends_when_a_board_is_nearly_full_and_the_round_is_played_out():
    g = Game(3, seed=11)
    # seat 1 is about to fill his board: after this turn he has only two spaces left
    p = g.players[1]
    for i in range(len(p.stacks) - 5):
        p.stacks[i] = ("blue",)
    simple_turn(g, random.Random(1))  # seat 0
    assert g.current == 1
    take_first(g)
    place_all(g, random.Random(2))
    assert p.empty_cells() <= 2
    events = g.step(1, {"type": "end"})
    assert g.final and g.phase == "turn" and any(e["kind"] == "final" for e in events)
    assert g.current == 2, "the last player of the round still plays"
    simple_turn(g, random.Random(3))
    assert g.phase == "over" and g.result is not None
    assert g.turn == 3 and all(len(q.stacks) == 23 for q in g.players)


def test_the_pouch_running_dry_ends_the_game():
    g = Game(2, seed=12)
    g.pouch = g.pouch[:3]  # exactly one more refill
    simple_turn(g, random.Random(1))
    assert not g.final and g.pouch == []
    simple_turn(g, random.Random(2))  # seat 1 ends: nothing to refill with
    assert g.final and g.phase == "over", "seat 1 was the last player of the round"


def test_the_game_ends_on_the_last_players_turn_not_before():
    g = Game(3, seed=12)
    g.pouch = []
    simple_turn(g, random.Random(1))  # seat 0 finds the pouch empty
    assert g.final and g.phase == "turn" and g.current == 1
    simple_turn(g, random.Random(2))
    assert g.phase == "turn" and g.current == 2
    simple_turn(g, random.Random(3))
    assert g.phase == "over"


def test_ties_go_to_the_player_with_more_cubes():
    g = Game(2, seed=1)
    g.players[1].stacks[0] = ("green",)
    g.players[0].stacks[0] = ("green",)
    assert g.finish()["winners"] == [0, 1]
    from harmonies.game.engine import CardState

    g.players[1].done.append(CardState(ANIMALS[0].id, 0))  # no cubes: nothing changes
    g.players[1].done[-1].placed = 0
    assert g.finish()["winners"] == [0, 1]


# ------------------------------------------------------------------ Nature's Spirits
def test_spirits_are_chosen_first_and_stay_secret_until_then():
    g = Game(3, seed=2, spirits=True)
    assert all(p.spirit_options and len(set(p.spirit_options)) == 2 for p in g.players)
    pool = [c for p in g.players for c in p.spirit_options]
    assert len(set(pool)) == 6 and set(pool) <= set(SPIRIT_IDS)
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "take", "space": 0})
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "spirit", "card": g.players[1].spirit_options[0]})  # not one of yours
    view = g.view(0)
    assert view.players[0].spirit_options == g.players[0].spirit_options
    assert all(c == -1 for c in view.players[1].spirit_options)
    pick = g.players[0].spirit_options[1]
    g.step(0, {"type": "spirit", "card": pick})
    assert g.players[0].spirit == pick and g.players[0].active[0].id == pick
    assert g.players[0].spirit_options is None
    take_first(g)  # now the turn goes on


def test_a_spirit_counts_toward_the_four_cards_until_its_cube_is_placed():
    g = Game(2, seed=2, spirits=True)
    g.step(0, {"type": "spirit", "card": g.players[0].spirit_options[0]})
    for c in (0, 1, 2):
        g.players[0].active.append(type(g.players[0].active[0])(c))
    assert not g.can_take_card(0)


def test_a_spirit_scores_nothing_until_its_cube_is_placed():
    g = Game(2, seed=2, spirits=True)
    turtle = next(c for c in CARDS if c.key == "turtle")
    g.players[0].spirit_options = [turtle.id, SPIRIT_IDS[0]]
    g.step(0, {"type": "spirit", "card": turtle.id})
    g.players[0].stacks[0] = ("blue",)
    g.players[0].stacks[1] = ("blue",)
    assert g.score_of(0)["spirit"]["points"] == 0
    lay = g.lay
    # the Turtle's habitat: a Mountain of two next to two water tokens
    p = g.players[0]
    p.stacks = [() for _ in p.stacks]
    p.stacks[lay.index[(2, 1)]] = ("blue",)
    p.stacks[lay.index[(3, 1)]] = ("gray", "gray")
    p.stacks[lay.index[(1, 1)]] = ("blue",)
    g.step(0, {"type": "cube", "card": 0, "cell": lay.index[(2, 1)]})
    assert g.score_of(0)["spirit"]["points"] == 4 and p.done


# ------------------------------------------------------------------ solo
def test_solo_game_uses_three_piles_and_discards_the_rest():
    g = Game(1, seed=3)
    take_first(g)
    place_all(g)
    gone_before = len(g.box)
    events = g.step(0, {"type": "end"})
    assert len(g.box) == gone_before + 6 and all(len(t) == 3 for t in g.central)
    assert [e["kind"] for e in events][:3] == ["end", "solo_discard", "refill"]
    g.check()


def test_solo_swap_replaces_a_card_only_when_none_was_taken():
    g = Game(1, seed=3)
    take_first(g)
    place_all(g)
    old = g.row[1]
    g.step(0, {"type": "swap_card", "slot": 1})
    assert g.row[1] != old and old in g.discarded_cards
    with pytest.raises(IllegalMove):
        g.step(0, {"type": "card", "slot": 0})  # a swap counts as the turn's card action
    g.step(0, {"type": "end"})
    two = Game(2, seed=3)
    take_first(two)
    place_all(two)
    with pytest.raises(IllegalMove):
        two.step(0, {"type": "swap_card", "slot": 0})


def test_solo_ends_at_once_and_rates_the_score():
    g = play_random(1, 4)
    assert g.result and "rating" in g.result and g.result["winners"] == [0]
    assert g.result["rating"]["suns"] >= g.result["rating"]["score_suns"]


# ------------------------------------------------------------------ whole games
@pytest.mark.parametrize("seed", range(6))
@pytest.mark.parametrize("n", [1, 2, 3, 4])
def test_random_games_finish_and_keep_every_invariant(n, seed):
    g = play_random(n, seed, "AB"[seed % 2], spirits=seed % 3 == 0)
    assert g.result and g.result["scores"]
    totals = [s["total"] for s in g.result["scores"]]
    assert all(t >= 0 for t in totals)
    assert g.result["winners"]
    assert g.turn >= n * 2
    # tokens and cards are conserved at the end too
    g.check()
    left = sum(len(p.stacks[i]) for p in g.players for i in range(len(p.stacks)))
    assert left + len(g.pouch) + sum(len(t) for t in g.central) + len(g.box) + len(g.hand) == sum(TOKEN_COUNTS.values())


def test_legal_actions_are_all_playable_and_nothing_else_is():
    rng = random.Random(1)
    g = Game(2, seed=21, spirits=True)
    for _ in range(400):
        if g.phase == "over":
            break
        seat = g.current
        legal = g.legal_actions(seat)
        assert legal
        for action in rng.sample(legal, min(6, len(legal))):
            trial = copy.deepcopy(g)
            trial.step(seat, action)
            trial.check()
        g.step(seat, rng.choice([a for a in legal if a["type"] != "undo"] or legal))


def test_a_view_hides_the_pouch_and_the_card_pile():
    g = Game(2, seed=5)
    v = g.view(0)
    assert set(v.pouch) == {"?"} and len(v.pouch) == len(g.pouch)
    assert set(v.deck) == {-1} and len(v.deck) == len(g.deck)
    v.step(0, {"type": "take", "space": 0})  # a bot may try moves on its copy
    assert g.took is None
