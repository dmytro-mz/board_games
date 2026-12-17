"""Serve a pre-played Carcassonne table and screenshot it (visual checks during development).

uv run python scripts/carcassonne/demo.py [--stage lobby|play|over] [--turns 12] [--players 3]
                                           [--size 1440x900] [--out shots/carcassonne/game.png] [--serve] [--spectator]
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
from carcassonne.bots import SeneschalBot, Style
from carcassonne.game.engine import Phase
from carcassonne.web.room import Room

TOKEN = "d" * 32
PORT = 8771


def prepare(stage: str = "play", turns: int = 14, seed: int = 3, players: int = 3) -> Room:
    """A room with one human ("Dima", token TOKEN, seat 0) and bots, fast-forwarded to `stage`."""
    room = Room("DEMO", delay_scale=0.0, seed=seed)
    me = room.join(TOKEN, "Dima")
    for _ in range(players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "seneschal"})
    if stage == "lobby":
        return room
    room.handle(me.id, {"type": "start"})
    game = room.game
    assert game is not None
    mine = SeneschalBot(seed, Style(noise=0.6))

    def advance(done) -> None:
        for _ in range(20000):
            if done() or room.status != "playing":
                return
            if game.current == 0:
                room._apply(0, mine.act(game.view(0)))
            else:
                room.step_bots(limit=1)

    if stage == "over":
        advance(lambda: False)
    else:  # "play": my turn after `turns` rounds
        advance(lambda: game.turn > turns * players and game.current == 0 and game.phase == Phase.PLAY)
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
        yield f"http://127.0.0.1:{port}/g/carcassonne/r/{room.id}?me={TOKEN}"
    finally:
        server.should_exit = True
        await task


async def run(args: argparse.Namespace) -> None:
    room = prepare(args.stage, args.turns, args.seed, args.players)
    if args.stage != "lobby":
        room.close()  # no bots moving while we take the picture
    app = game_app("carcassonne")
    async with serving(app, room, args.port) as url:
        w, h = args.size.split("x")
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        shot = Path(__file__).with_name("shot.py")
        target = url.split("?")[0] if args.spectator else url
        proc = await asyncio.create_subprocess_exec(sys.executable, str(shot), target, args.out, w, h)
        await proc.wait()
        if args.serve:
            print(f"serving {url}  (Ctrl+C to stop)")
            await asyncio.Event().wait()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--turns", type=int, default=14)
    ap.add_argument("--stage", default="play", choices=["play", "over", "lobby"])
    ap.add_argument("--players", type=int, default=3)
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--out", default="shots/carcassonne/game.png")
    ap.add_argument("--serve", action="store_true", help="keep serving after the screenshot")
    ap.add_argument("--spectator", action="store_true", help="open the table as a fresh visitor")
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--port", type=int, default=PORT)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
