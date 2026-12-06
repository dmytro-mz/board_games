"""The crew's logbook: which missions are done and how many attempts they took. Kept in memory, and in a JSON file
(`crew_logbook.json`, gitignored) when the server is given one, so a group's progress survives a restart."""

from __future__ import annotations

import json
import threading
from datetime import UTC, datetime
from pathlib import Path
from typing import Any


class Logbook:
    def __init__(self, path: Path | None = None) -> None:
        self.path = path
        self._lock = threading.Lock()
        self.missions: dict[str, dict[str, Any]] = {}
        if path is not None:
            try:
                data = json.loads(path.read_text())
                if isinstance(data, dict) and isinstance(data.get("missions"), dict):
                    self.missions = data["missions"]
            except (OSError, ValueError):
                pass

    def public(self) -> dict[str, dict[str, Any]]:
        return {k: dict(v) for k, v in self.missions.items()}

    def next_mission(self) -> int:
        """The first mission of the story that is not done yet (after the story: the next epilogue mission)."""
        n = 1
        while str(n) in self.missions and self.missions[str(n)].get("done"):
            n += 1
        return n

    def record(self, mission: int, attempts: int, distress: bool) -> None:
        """A mission was accomplished; `attempts` is the number of attempts the printed logbook would show."""
        with self._lock:
            entry = self.missions.setdefault(str(mission), {"wins": 0})
            first = not entry.get("done")
            entry["done"] = True
            entry["wins"] = entry.get("wins", 0) + 1
            if first:
                entry["attempts"] = attempts
                entry["when"] = datetime.now(UTC).isoformat(timespec="seconds")
            entry["best"] = min(entry.get("best", attempts), attempts)
            entry["distress"] = bool(entry.get("distress")) or distress
            self._save()

    def clear(self) -> None:
        with self._lock:
            self.missions = {}
            self._save()

    def _save(self) -> None:
        if self.path is None:
            return
        tmp = self.path.with_suffix(".tmp")
        try:
            tmp.write_text(json.dumps({"missions": self.missions}, indent=2))
            tmp.replace(self.path)
        except OSError:
            pass
