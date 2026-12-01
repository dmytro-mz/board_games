"""The components: the transcription of the 85 habitat tiles and the 5 starter clusters."""

from __future__ import annotations

from collections import Counter

from cascadia.game.tiles import (
    ALL_TILES,
    ANIMALS,
    DIRS,
    HABITAT_TILES,
    N_HABITAT_TILES,
    STARTER_CELLS,
    STARTER_TILES,
    TERRAINS,
    neighbors,
    opposite,
    starter_ids,
)


def test_85_tiles_25_keystones_60_with_two_habitats():
    assert len(HABITAT_TILES) == N_HABITAT_TILES == 85
    keystones = [t for t in HABITAT_TILES if t.keystone]
    assert len(keystones) == 25
    assert all(len(t.terrains) == 1 and len(t.animals) == 1 for t in keystones)
    assert all(len(t.terrains) == 2 for t in HABITAT_TILES if not t.keystone)


def test_five_keystones_for_each_habitat_and_each_animal():
    keystones = [t for t in HABITAT_TILES if t.keystone]
    assert Counter(t.terrains[0] for t in keystones) == dict.fromkeys(TERRAINS, 5)
    assert Counter(t.animals[0] for t in keystones) == dict.fromkeys(ANIMALS, 5)


def test_six_tiles_for_each_pair_of_habitats():
    pairs = Counter(frozenset(t.terrains) for t in HABITAT_TILES if not t.keystone)
    assert len(pairs) == 10
    assert set(pairs.values()) == {6}


def test_animal_icons_add_up():
    """32 icons of each animal over the set, 45 tiles with two icons and 15 with three."""
    assert Counter(a for t in HABITAT_TILES for a in t.animals) == dict.fromkeys(ANIMALS, 32)
    assert Counter(len(t.animals) for t in HABITAT_TILES if not t.keystone) == {2: 45, 3: 15}


def test_no_two_tiles_are_identical():
    # within a pair of habitats every tile has its own set of animals
    seen = Counter((frozenset(t.terrains), frozenset(t.animals)) for t in HABITAT_TILES if not t.keystone)
    assert max(seen.values()) == 1


def test_two_habitat_tiles_are_cut_three_and_three_and_rotate():
    for t in HABITAT_TILES:
        if t.keystone:
            continue
        first, second = t.terrains
        assert Counter(t.edges) == {first: 3, second: 3}
        assert t.edges[:3] == (first,) * 3 and t.edges[3:] == (second,) * 3
        for rot in range(6):
            r = t.rotated(rot)
            assert Counter(r) == {first: 3, second: 3}
            assert r[rot % 6] == first  # edge 0 moved clockwise by rot
        assert t.rotated(6) == t.rotated(0)


def test_geometry():
    for d, (dq, dr) in enumerate(DIRS):
        assert DIRS[opposite(d)] == (-dq, -dr)
    assert len(set(neighbors((0, 0)))) == 6
    # consecutive directions touch (the ring around a hex is a cycle of touching hexes)
    ring = neighbors((0, 0))
    for i in range(6):
        assert ring[(i + 1) % 6] in neighbors(ring[i])


def test_starter_clusters():
    assert len(STARTER_TILES) == 15
    assert len(ALL_TILES) == 100
    tops = Counter()
    for s in range(5):
        top, left, right = (ALL_TILES[i] for i in starter_ids(s))
        assert top.keystone and len(top.animals) == 1
        assert len(left.terrains) == len(right.terrains) == 2 and 2 <= len(left.animals) <= 3
        tops[top.terrains[0]] += 1
        for t in (left, right):
            assert sorted(Counter(t.edges).values()) == [3, 3]
    assert tops == dict.fromkeys(TERRAINS, 1)  # one starter for each habitat on top
    assert STARTER_CELLS == ((0, 0), (-1, 1), (0, 1))
    for i, a in enumerate(STARTER_CELLS):
        for b in STARTER_CELLS[i + 1 :]:
            assert b in neighbors(a)  # the three tiles touch each other
