"""Serve a pre-played Blokus table and screenshot it (visual checks during development).

uv run python scripts/blokus/demo.py [--stage lobby|play|puzzle|over] [--moves 12] [--players 4] [--teams] [--puzzle all84]
                                      [--size 1440x900] [--out shots/blokus/game.png] [--serve] [--turn blue|me]
`--players` is the number of seats: one person ("Dima", token TOKEN, seat 0) plus bots.
"""

from __future__ import annotations

import argparse
import asyncio
import contextlib
import sys
from collections.abc import AsyncIterator
from pathlib import Path

import uvicorn
from starlette.applications import Starlette

from blokus.bots import Tactician
from blokus.game.engine import PUZZLES
from blokus.web.room import Room
from boardgames.testing import game_app

TOKEN = "d" * 32
PORT = 8781


def play_for_me(room: Room, brain: Tactician) -> None:
    """The human at seat 0 makes one move with a bot's brain."""
    game = room.game
    assert game is not None
    color = game.current
    room._apply(0, brain.choose(game.view(0), color, 0))


def prepare(
    stage: str = "play", moves: int = 12, seed: int = 3, players: int = 4, teams: bool = False, puzzle: str = "all84"
) -> Room:
    room = Room("DEMO", delay_scale=0.0, seed=seed)
    me = room.join(TOKEN, "Dima")
    for _ in range(players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "tactician"})
    room.handle(me.id, {"type": "settings", "changes": {"teams": teams, "puzzle": puzzle}})
    if stage == "lobby":
        return room
    room.handle(me.id, {"type": "start"})
    game = room.game
    assert game is not None
    brain = Tactician(seed)

    def mine() -> bool:
        return room.status == "playing" and game.phase == "playing" and not room._is_auto(game.controller())

    for _ in range(5000):
        if room.status != "playing":
            break
        if stage != "over" and game.moves >= moves and mine():
            break
        if mine():
            if game.puzzle:
                if game.moves >= moves and stage != "over":
                    break
                acts = [a for a in game.legal_actions() if a["type"] == "place"]
                if not acts:
                    break
                room._apply(0, acts[(game.moves * 7) % len(acts)])
            else:
                play_for_me(room, brain)
        else:
            room.step_bots(limit=1)
    room.delay_scale = 1.0
    return room


@contextlib.asynccontextmanager
async def serving(app: Starlette, room: Room, port: int = PORT) -> AsyncIterator[str]:
    """Run the app in this event loop with `room` adopted; yields the player's personal URL."""
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning"))
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.05)
    app.state.manager.adopt(room)
    try:
        yield f"http://127.0.0.1:{port}/g/blokus/r/{room.id}?me={TOKEN}"
    finally:
        server.should_exit = True
        await task


async def run(args: argparse.Namespace) -> None:
    room = prepare(args.stage, args.moves, args.seed, args.players, args.teams, args.puzzle)
    if args.stage not in ("lobby",):
        room.close()  # no bots moving while we take the picture
    app = game_app("blokus")
    async with serving(app, room, args.port) as url:
        w, h = args.size.split("x")
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        shot = Path(__file__).with_name("shot.py")
        proc = await asyncio.create_subprocess_exec(sys.executable, str(shot), url, args.out, w, h)
        await proc.wait()
        if args.serve:
            print(f"serving {url}  (Ctrl+C to stop)")
            await asyncio.Event().wait()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--stage", default="play", choices=["lobby", "play", "puzzle", "over"])
    ap.add_argument("--moves", type=int, default=12)
    ap.add_argument("--players", type=int, default=4)
    ap.add_argument("--teams", action="store_true")
    ap.add_argument("--puzzle", default="all84", choices=PUZZLES)
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--out", default="shots/blokus/game.png")
    ap.add_argument("--serve", action="store_true", help="keep serving after the screenshot")
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--port", type=int, default=PORT)
    args = ap.parse_args()
    if args.stage == "puzzle":
        args.players = 1
    asyncio.run(run(args))


if __name__ == "__main__":
    main()
