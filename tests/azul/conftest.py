"""The strong bot thinks for a few hundred milliseconds a move; the tests that play whole games use a light version
of it (same code, a smaller search). The strength test builds its own."""

from __future__ import annotations

import dataclasses

import pytest

from azul.bots import REGISTRY, Mosaicist


@pytest.fixture(autouse=True)
def light_bot(monkeypatch):
    entry = REGISTRY["mosaicist"]
    monkeypatch.setitem(
        REGISTRY,
        "mosaicist",
        dataclasses.replace(entry, make=lambda seed: Mosaicist(seed, depth=2, beams=(6, 4), budget=600)),
    )
