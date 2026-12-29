"""The table holds still (the owner's rule): no box moves or changes its size because of what lies in it. The comparison
itself, and what it looks at, is scripts/witcher/stable.py; it runs in Chrome."""

from __future__ import annotations

import asyncio
import contextlib
import socket
import sys
from pathlib import Path

import pytest

pytest.importorskip("playwright")
sys.path.insert(0, str(Path(__file__).parents[2] / "scripts" / "witcher"))

from questions import collect
from shot import CHROME
from stable import SIZES, TABLES, check, moved

pytestmark = pytest.mark.skipif(not Path(CHROME).exists(), reason="needs Chrome")


def free_port() -> int:
    with contextlib.closing(socket.socket()) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@pytest.mark.parametrize("size", SIZES)
@pytest.mark.parametrize("heroes", TABLES, ids=len)
def test_no_box_moves_or_grows_with_what_lies_in_it(size, heroes):
    found = collect()[0] if len(heroes) == 4 else {}
    assert asyncio.run(check(size, heroes, None, found, free_port())) == []


def test_the_comparison_sees_a_box_that_moves_grows_or_goes():
    a = {"tray": [0.0, 0.0, 10.0, 5.0], "sheet": [0.0, 0.0, 4.0, 5.0]}
    assert moved(a, {k: list(v) for k, v in a.items()}, "x") == []
    assert moved(a, {**a, "tray": [0.0, 2.0, 10.0, 5.0]}, "x") and moved(a, {**a, "tray": [0.0, 0.0, 10.0, 8.0]}, "x")
    assert moved(a, {"tray": a["tray"]}, "x") == ["x: sheet is gone"]
