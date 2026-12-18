"""Serve a pre-played 7 Wonders Duel table and screenshot it (visual checks during development).

uv run python scripts/wondersduel/demo.py [--stage lobby|draft|play|prompt|over] [--turns 14] [--age 1|2|3] [--size 1440x900]
                                          [--out shots/wondersduel/game.png] [--serve] [--spectator] [--second]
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
from wondersduel.bots import make_bot
from wondersduel.web.room import Room

TOKEN = "d" * 32
PORT = 8780


def prepare(stage: str = "play", turns: int = 14, seed: int = 3, first: bool = True, age: int = 0) -> Room:
    """A room with one human ("Dima", token TOKEN) against a Vizier, fast-forwarded to `stage`."""
    room = Room("DEMO", delay_scale=0.0, seed=seed)
    me = room.join(TOKEN, "Dima")
    room.handle(me.id, {"type": "add_bot", "bot": "vizier"})
    room.handle(me.id, {"type": "settings", "changes": {"first": "fixed"}})
    if not first:
        room.handle(me.id, {"type": "swap"})
    if stage == "lobby":
        return room
    room.handle(me.id, {"type": "start"})
    game = room.game
    assert game is not None
    mine = make_bot("autopilot", seed)
    seat = room.seat_of(me.id)
    assert seat is not None
    if stage == "draft":
        room.step_bots(limit=1)
        return room

    def advance(done) -> None:
        for _ in range(20000):
            if done() or room.status != "playing":
                return
            who = room._actor(game)
            if who == seat:
                room._apply(seat, mine.act(game.view(seat, mine.rng), seat))
            else:
                room.step_bots(limit=1)

    if stage == "over":
        advance(lambda: False)
    elif age:
        advance(lambda: game.age == age and game.turn >= turns and game.pending is None and game.current == seat)
    else:
        advance(lambda: game.turn >= turns and game.pending is None and game.current == seat)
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
        yield f"http://127.0.0.1:{port}/g/wondersduel/r/{room.id}?me={TOKEN}"
    finally:
        server.should_exit = True
        await task


async def run(args: argparse.Namespace) -> None:
    room = prepare(args.stage, args.turns, args.seed, not args.second, args.age)
    if args.stage != "lobby":
        room.close()  # no bots moving while we take the picture
    app = game_app("wondersduel")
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
    ap.add_argument("--age", type=int, default=0)
    ap.add_argument("--stage", default="play", choices=["lobby", "draft", "play", "over"])
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--out", default="shots/wondersduel/game.png")
    ap.add_argument("--serve", action="store_true", help="keep serving after the screenshot")
    ap.add_argument("--spectator", action="store_true", help="open the table as a fresh visitor")
    ap.add_argument("--second", action="store_true", help="play second instead of first")
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--port", type=int, default=PORT)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
