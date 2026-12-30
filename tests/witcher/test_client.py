"""The client against the engine: every kind of action the engine can offer has a control on the page.

Whether it is really there, for every hero and prompt, is checked in Chrome (scripts/witcher/ui_check.py)."""

from __future__ import annotations

import random
import re
from pathlib import Path

import pytest

import witcher.game
import witcher.web
from witcher.bots import make_bot
from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.engine import Game

STATIC = Path(witcher.web.__file__).parent / "static"
SCRIPTS = {f.name: f.read_text() for f in STATIC.glob("*.js")}
CLIENT = "\n".join(SCRIPTS.values())
ENGINE = "\n".join(f.read_text() for f in Path(witcher.game.__file__).parent.glob("*.py"))
OFFERED = set(re.findall(r'\{"t": "(\w+)"', ENGINE))
# the page sends "use" and "sup" as the engine listed them: what shows them is the control
AS_LISTED = {
    "use": 'legalOf("use")) if',
    "sup": 'of legalOf("sup")',
    "task": 'legalOf("task")',
    "bconv": 'legalOf("bconv")',
    "brr": 'legalOf("brr")',
}


def test_the_client_has_a_control_for_every_kind_of_action():
    assert {"bribe", "act", "ex", "sq", "sup", "main", "trade", "use", "task", "end", "stand"} <= OFFERED
    missing = {t for t in OFFERED if f't: "{t}"' not in CLIENT and AS_LISTED.get(t, "\0") not in CLIENT}
    assert not missing, f"no control on the page sends {missing}"


def test_the_client_knows_every_kind_of_prompt():
    kinds = set(re.findall(r'self\.(?:ask|pending = \{"kind":)\s*\(?\s*"(\w+)"', ENGINE)) | {"turn"}
    assert {
        "choose",
        "colour",
        "row",
        "region",
        "cards",
        "move",
        "count",
        "trade",
        "dice",
        "btstart",
        "battle",
    } <= kinds
    assert not [k for k in kinds if f'"{k}"' not in CLIENT]


def test_every_reason_for_a_question_has_words():
    """`why` of a prompt picks its heading: without one the player reads "Your choice"."""
    why = set(re.findall(r'why="(\w+)"', ENGINE)) | {
        "charge",
        "discard",
        "spend_ch",
        "drain",
        "rest",
        "nenneke",
        "heart",
        "heal",
    }
    table = SCRIPTS["panels.js"].split("const WHY = {")[1].split("};")[0]
    known = set(re.findall(r"(\w+): \"", table))
    assert not why - known, why - known


@pytest.mark.parametrize("hero", D.HERO_ORDER)
def test_the_actions_met_in_real_games_are_all_known_to_the_source(hero):
    """The list above is read from the source; games played by the Wolf offer nothing beyond it."""
    others = [h for h in D.HERO_ORDER if h != hero]
    g = Game([hero, *others[:2]], seed=11)
    bots = [make_bot("wolf", i) for i in range(3)]
    g.start()
    seen: set[str] = set()
    for step in range(4000):
        if g.over:
            break
        who = g.pending["who"]
        seen |= {a["t"] for a in g.legal_actions(who)}
        g.step(who, bots[who].act(g.view(who, random.Random(step)), who))
    assert g.over and seen <= OFFERED
    assert hero != "dandelion" or "bribe" in seen


def test_no_style_is_left_over():
    """Every class name in the stylesheets is used by a script (or built from a prefix there)."""
    css = "".join((STATIC / f).read_text() for f in ("style.css", "game.css"))
    css = re.sub(r"\{[^{}]*\}", "{}", re.sub(r"/\*.*?\*/", "", css, flags=re.S))
    shared = Path(witcher.web.__file__).parents[2] / "boardgames/static/shared/dom.js"
    source = CLIENT + (STATIC / "index.html").read_text() + shared.read_text()
    words = set(re.findall(r"[A-Za-z][\w-]*", source))
    built = {f"m3{k}" for k in ("bronze", "silver", "gold", "fate", "red", "blue", "purple")} | {"n4", "n5", "n6"}
    dead = set(re.findall(r"\.([A-Za-z][\w-]*)", css)) - words - built
    assert not dead, sorted(dead)
    assert "@import" not in css  # browsers ignore one that comes after other rules: fonts are asked for in index.html


# events that say something another event of the same moment shows already
SILENT = {
    "battle": "the battle dialog opens (or the result card tells the whole fight)",
    "bmod": "the dialog's totals change; the card played has its own `ability`",
    "questdraw": "the hero chooses in a dialog; `quest` follows",
    "main": "`main_done` follows",
    "turn_end": "`turn` follows",
    "held_out": "the chip leaves the player card; `task` or the card that took it speaks",
    "inv_out": "a card that is not resolved goes to its pile",
    "bundo": "the battle dialog is back as it was",
}


def test_every_event_is_shown_or_silent_on_purpose():
    """What each one shows and that it ends is checked in Chrome (scripts/witcher/fx_check.py)."""
    sent = set(re.findall(r'self\.ev\(\s*"(\w+)"', ENGINE))
    assert {"declined", "traded", "dev_out", "gf_out", "mon_move", "task"} <= sent
    handled = set(re.findall(r'case "(\w+)":', SCRIPTS["fx.js"].split("export function playEvents")[1]))
    assert not sent - handled - set(SILENT), "events nobody plays"
    assert not set(SILENT) - sent and not set(SILENT) & handled, "the list of silent events is out of date"
    assert not handled - sent, "the page waits for events the engine never sends"


def test_what_flies_or_floats_is_taken_away_again():
    """Every element the effects put on the table is removed by its own timer or by the end of its animation."""
    source = SCRIPTS["fx.js"]
    made = re.findall(r"(\w+) = document\.createElement\(\"div\"\)", source)
    assert len(made) >= 6
    for name in set(made):
        assert f"{name}.remove()" in source, f"{name} stays on the page"
    assert source.count(".animate(") <= source.count("onfinish") + 2  # `bump` and `land` move what is there anyway
    assert "setInterval" not in CLIENT and "iterations: Infinity" not in CLIENT


def monster_pictures() -> dict[str, str]:
    table = SCRIPTS["cards.js"].split("export const MONSTER_ART = {")[1].split("};")[0]
    return dict(re.findall(r'(E[SMB]C_\d+): "(\w+)"', table))


def test_every_monster_has_a_picture_of_its_own_and_every_picture_a_drawing_that_stands_in() -> None:
    art = monster_pictures()
    assert set(art) == set(C.MONSTER) and len(set(art.values())) == len(art)
    assert set(re.findall(r"^  (\w+): \{", SCRIPTS["busts.js"], re.M)) == set(D.HEROES)
    # a picture is asked for only where it is known to be there (what is drawn without them: test_browser.py)
    asked = SCRIPTS["art.js"].count("${artUrl(")
    assert asked == 4 and SCRIPTS["art.js"].count("hasPicture(") >= asked and ".avif`" not in SCRIPTS["lobby.js"]


def test_a_hero_medallion_draws_its_whole_frame() -> None:
    # its ring of rivets is wider than the 60 units of its box: cut off, it had four flat sides
    assert 'viewBox="-30 -30 60 60" style="overflow:visible">${A.pawn2(' in SCRIPTS["table.js"]


@pytest.mark.skipif(not (STATIC / "art").is_dir(), reason="this copy has no pictures")
def test_every_monster_and_hero_has_its_pictures() -> None:
    art = monster_pictures()
    files = [f"{name}-{kind}" for name in art.values() for kind in ("card", "token")]
    files += [f"{hero}-{kind}" for hero in D.HEROES for kind in ("portrait", "avatar")]
    assert not [f for f in files if not (STATIC / "art" / f"{f}.avif").is_file()]


def test_every_region_has_a_sign_of_its_own() -> None:
    """One table of signs, drawn on the map, on the zones and in the dialogs; the outlines differ, not the colour."""
    art = SCRIPTS["art.js"]
    signs = dict(re.findall(r"(\w+): '(M[^']+)'", art.split("const REGSIGN = {")[1].split("};")[0]))
    assert set(signs) == set(D.REGIONS) and len(set(signs.values())) == len(signs)
    outlines = {d.split("Z")[0] for d in signs.values()}  # not told apart by a hole or a line inside
    assert len(outlines) == len(signs)
    assert art.count("REGSIGN[") == 3 and "regSign(" in SCRIPTS["panels.js"]


def test_the_sign_is_the_same_hand_everywhere() -> None:
    """The hand with the triangle: one drawing for words and tiles, one for the dice, and no other."""
    drawings = re.findall(r"^\s*(?:const )?sign(?::| =) \(c", SCRIPTS["art.js"], re.M)
    assert len(drawings) == 2
    assert "red triangle" not in CLIENT and "hand with the triangle" in SCRIPTS["hints.js"]
