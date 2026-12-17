"""How often two Autopilots land each scenario (dev helper): `uv run python scripts/skyteam/bot_eval.py [N] [level|id,...]`."""

import sys

from skyteam.bots.autopilot import play_game
from skyteam.game.scenarios import SCENARIOS

n = int(sys.argv[1]) if len(sys.argv) > 1 else 20
only = sys.argv[2].split(",") if len(sys.argv) > 2 else None
for sc in SCENARIOS:
    if only and sc.level not in only and sc.id not in only:
        continue
    games = [play_game(sc.id, seed) for seed in range(n)]
    won = sum(bool(g.result and g.result["won"]) for g in games)
    stuck = sum(g.result is None for g in games)
    print(f"{sc.id:9s} {sc.level:7s} landed {won}/{n}" + (f", {stuck} stuck" if stuck else ""), flush=True)
