"""Serve a pre-played Flip 7 table and screenshot it (visual checks during development).

uv run python scripts/flip7/demo.py [--stage lobby|play|assign|scores|over] [--players 4] [--round 3] [--size 1440x900]
                                     [--out shots/flip7/game.png] [--serve] [--tracker]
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

from boardgames.testing import game_app
from flip7.bots import Counter
from flip7.web.room import Room

TOKEN = "d" * 32
PORT = 8783


def mine(room: Room) -> bool:
    game = room.game
    return bool(game and room.status == "playing" and 0 in game.actors() and not room._is_auto(0))


def prepare(stage: str = "play", players: int = 4, round_no: int = 3, seed: int = 3, tracker: bool = False) -> Room:
    room = Room("DEMO", delay_scale=0.0, seed=seed)
    me = room.join(TOKEN, "Dima")
    for _ in range(players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "counter"})
    room.handle(me.id, {"type": "settings", "changes": {"tracker": tracker, "bot_speed": "fast"}})
    if stage == "lobby":
        return room
    room.handle(me.id, {"type": "start"})
    game = room.game
    assert game is not None
    brain = Counter(seed)
    for _ in range(200000):
        if room.status == "game_over" and stage == "over":
            break
        if room.status != "playing":
            break
        if game.phase == "round_over":
            if stage == "scores" and game.round == round_no:
                break
            room._next_round()
            continue
        if mine(room):
            line = len(game.numbers[0])
            if stage == "assign" and game.phase == "assign":
                break
            if stage == "play" and game.round >= round_no and game.phase == "turn" and line >= 3:
                break
            room._apply(0, brain.choose(game.view(0)))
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
        yield f"http://127.0.0.1:{port}/g/flip7/r/{room.id}?me={TOKEN}"
    finally:
        server.should_exit = True
        await task


async def run(args: argparse.Namespace) -> None:
    room = prepare(args.stage, args.players, args.round, args.seed, args.tracker)
    if args.stage != "lobby":
        room.close()  # no bots moving while we take the picture
    app = game_app("flip7")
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
    ap.add_argument("--stage", default="play", choices=["lobby", "play", "assign", "scores", "over"])
    ap.add_argument("--players", type=int, default=4)
    ap.add_argument("--round", type=int, default=3)
    ap.add_argument("--tracker", action="store_true")
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--out", default="shots/flip7/game.png")
    ap.add_argument("--serve", action="store_true", help="keep serving after the screenshot")
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--port", type=int, default=PORT)
    args = ap.parse_args()
    asyncio.run(run(args))


if __name__ == "__main__":
    main()
