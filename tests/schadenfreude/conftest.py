"""The Schemer spends a fixed number of card plays per decision. The tests give it a third of its real budget (it still
plays well; whole games through the room would otherwise take minutes), except those marked `full_strength`."""

from __future__ import annotations

import pytest

from schadenfreude.bots import schemer


def pytest_configure(config: pytest.Config) -> None:
    config.addinivalue_line("markers", "full_strength: run the Schemer with its real budget")


@pytest.fixture(autouse=True)
def _small_budget(request: pytest.FixtureRequest, monkeypatch: pytest.MonkeyPatch) -> None:
    if request.node.get_closest_marker("full_strength"):
        return
    monkeypatch.setattr(schemer, "PLAY_BUDGET", schemer.PLAY_BUDGET // 3)
    monkeypatch.setattr(schemer, "MIN_WORLDS", 8)
