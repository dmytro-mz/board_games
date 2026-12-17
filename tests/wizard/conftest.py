"""The Archmage spends a fixed number of playouts per decision. The tests give it a third of its real budget (it still
plays well; whole games through the room would otherwise take minutes), except those marked `full_strength`."""

from __future__ import annotations

import pytest

from wizard.bots import archmage


def pytest_configure(config: pytest.Config) -> None:
    config.addinivalue_line("markers", "full_strength: run the Archmage with its real playout budget")


@pytest.fixture(autouse=True)
def _small_budget(request: pytest.FixtureRequest, monkeypatch: pytest.MonkeyPatch) -> None:
    if request.node.get_closest_marker("full_strength"):
        return
    monkeypatch.setattr(archmage, "BID_PLAYOUTS", archmage.BID_PLAYOUTS // 3)
    monkeypatch.setattr(archmage, "PLAY_PLAYOUTS", archmage.PLAY_PLAYOUTS // 3)
    monkeypatch.setattr(archmage, "MAX_WORLDS", archmage.MAX_WORLDS // 3)
