"""The pictures on the scoring cards are real boards: the real scorer must give exactly the number they show."""

from __future__ import annotations

import pytest

from cascadia.game import scoring as sc
from cascadia.game.figures import FIGURES
from cascadia.game.tiles import ANIMALS, neighbors

CARDS = [(animal, letter) for animal in ANIMALS for letter in sc.CARD_LETTERS]


def board(item: dict, animal: str) -> dict:
    """The tokens of a picture: a cell without an animal is the card's own."""
    tokens = {}
    for cell in item["cells"]:
        assert (cell[0], cell[1]) not in tokens, f"two tokens on one hex in {item}"
        tokens[(cell[0], cell[1])] = cell[2] if len(cell) > 2 and cell[2] else animal
    return tokens


def test_every_card_has_a_picture_and_panels_follow_the_table_rows():
    assert set(FIGURES) == {*ANIMALS, "family"}
    for animal, letter in CARDS:
        fig = FIGURES[animal][letter]
        assert fig["mode"] in ("panels", "example") and fig["items"]
        if fig["mode"] == "panels":
            assert len(fig["items"]) == len(sc.CARD_TABLES[animal][letter]["rows"]), (animal, letter)
        else:
            assert len(fig["items"]) == 1, (animal, letter)
    assert len(FIGURES["family"]["F"]["items"]) == len(sc.FAMILY_TABLE["rows"])


@pytest.mark.parametrize(("animal", "letter"), CARDS)
def test_a_picture_scores_what_it_says(animal, letter):
    fig = FIGURES[animal][letter]
    rows = sc.CARD_TABLES[animal][letter]["rows"]
    for i, item in enumerate(fig["items"]):
        got = sc.score_animal(animal, letter, board(item, animal))
        assert got == item["score"], f"{animal} {letter} picture {i}: scorer says {got}"
        if fig["mode"] == "panels":
            shown = rows[i][1]
            if isinstance(shown, str) and shown.startswith("+"):  # a bonus row: the picture also holds the rows before
                assert item["score"] == sum(r[1] for r in rows[:i]) + int(shown[1:]), f"{animal} {letter} bonus picture"
            else:
                assert item["score"] == shown, f"{animal} {letter} picture {i} shows {shown}"


@pytest.mark.parametrize("animal", ANIMALS)
def test_the_family_card_pictures(animal):
    fig = FIGURES["family"]["F"]
    for i, item in enumerate(fig["items"]):
        assert sc.score_animal(animal, sc.FAMILY, board(item, animal)) == item["score"] == sc.FAMILY_TABLE["rows"][i][1]


def test_marks_and_lines_of_sight_are_true():
    # hawk A: the hawks marked "ok" are exactly the lone ones
    item = FIGURES["hawk"]["A"]["items"][0]
    hawks = set(board(item, "hawk"))
    ok = {(c[0], c[1]) for c in item["cells"] if len(c) > 3 and c[3] == "ok"}
    assert ok == sc._lone(hawks)
    assert all(not (set(neighbors(h)) & hawks) for h in ok)
    assert all(set(neighbors((c[0], c[1]))) & hawks for c in item["cells"] if len(c) > 3 and c[3] == "no")
    # hawks B, C, D: the drawn lines are the lines of sight between hawks, nothing more or less
    for letter in "BCD":
        for item in FIGURES["hawk"][letter]["items"]:
            hawks = {c for c, a in board(item, "hawk").items() if a == "hawk"}
            seen = {frozenset((a, b)) for a, b, _ in sc._sightlines(hawks)}
            drawn = {frozenset(((link[0], link[1]), (link[2], link[3]))) for link in item.get("links", [])}
            assert drawn == seen, f"hawk {letter}: {drawn} vs {seen}"
    # hawk B: marked hawks are those in sight; the unmarked one sees nobody
    item = FIGURES["hawk"]["B"]["items"][0]
    sees = {h for a, b, _ in sc._sightlines(set(board(item, "hawk"))) for h in (a, b)}
    assert {(c[0], c[1]) for c in item["cells"] if c[3] == "ok"} == sees


def test_the_pictures_are_finished_formations():
    # salmon pictures are runs: nobody touches more than two others
    for letter in "ABC":
        for item in FIGURES["salmon"][letter]["items"]:
            cells = set(board(item, "salmon"))
            assert all(len(set(neighbors(c)) & cells) <= 2 for c in cells)
    # bear pictures: the groups never touch each other (a bonus card would count them as one)
    for letter in "ABCD":
        for item in FIGURES["bear"][letter]["items"]:
            groups = sc.components(set(board(item, "bear")))
            assert {len(g) for g in groups} <= {1, 2, 3, 4}
