"""Serve a pre-played Witcher table and screenshot it (visual checks during development).

uv run python scripts/witcher/demo.py [--stage lobby|start|play|over] [--turns 12] [--out shots/witcher/game.png] [--serve]
"""

from __future__ import annotations

import argparse
import asyncio
import contextlib
import random
import socket
import sys
from collections.abc import AsyncIterator
from pathlib import Path

import uvicorn
from starlette.applications import Starlette

from boardgames.testing import game_app
from witcher.bots import make_bot
from witcher.web.room import Room

TOKEN = "d" * 32
PORT = 8790


def prepare(
    stage: str = "play",
    turns: int = 8,
    seed: int = 3,
    heroes: tuple[str, ...] = ("triss", "geralt", "yarpen", "dandelion"),
) -> Room:
    """A room with one human ("Dima", token TOKEN, playing heroes[0]) and bots, fast-forwarded to `stage`."""
    room = Room("DEMO", delay_scale=0.0, seed=seed)
    me = room.join(TOKEN, "Dima")
    room.handle(me.id, {"type": "hero", "hero": heroes[0]})
    for h in heroes[1:]:
        room.handle(me.id, {"type": "add_bot", "bot": "wolf", "hero": h})
    room.handle(me.id, {"type": "settings", "changes": {"random_seats": False, "bot_speed": "fast"}})
    if stage == "lobby":
        return room
    room.handle(me.id, {"type": "start"})
    game = room.game
    assert game is not None
    seat = room.seat_of(me.id)
    assert seat is not None
    mine = make_bot("wolf", seed)

    def advance(done) -> None:
        for _ in range(60000):
            if done() or room.status != "playing":
                return
            who = room._actor(game)
            if who == seat:
                room._apply(seat, mine.act(game.view(seat, random.Random(game.round * 31 + len(game.lines))), seat))
            else:
                room.step_bots(limit=1)

    if stage == "start":
        return room
    if stage == "over":
        advance(lambda: False)
    else:
        advance(
            lambda: (
                game.round >= turns
                and game.pending is not None
                and game.pending["kind"] == "turn"
                and game.pending["who"] == seat
                and game.turn["n"] == 0
            )
        )
    room._forget_news()  # the player has seen all of it
    room.delay_scale = 1.0
    return room


@contextlib.asynccontextmanager
async def serving(app: Starlette, room: Room, port: int = PORT) -> AsyncIterator[str]:
    """The game served with `room` in it. Port 0: any free one, so that checks run side by side."""
    if not port:
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning"))
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.05)
    app.state.manager.adopt(room)
    try:
        yield f"http://127.0.0.1:{port}/g/witcher/r/{room.id}?me={TOKEN}"
    finally:
        server.should_exit = True
        await task


async def main() -> None:
    from playwright.async_api import async_playwright

    ap = argparse.ArgumentParser()
    ap.add_argument("--stage", default="play", choices=("lobby", "start", "play", "over"))
    ap.add_argument("--turns", type=int, default=8)
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--out", default="shots/witcher/game.png")
    ap.add_argument("--serve", action="store_true")
    ap.add_argument("--wait", type=int, default=900)
    args = ap.parse_args()
    room = prepare(args.stage, args.turns, args.seed)
    app = game_app("witcher", delay_scale=0.0)
    w, h = (int(x) for x in args.size.split("x"))
    async with serving(app, room) as url:
        if args.serve:
            print(url)
            await asyncio.Event().wait()
        errors: list[str] = []
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(
                executable_path="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
            )
            page = await browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=2)
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
            page.on(
                "console",
                lambda m: (
                    errors.append(f"console: {m.text}")
                    if m.type == "error" and "Failed to load resource" not in m.text
                    else None
                ),
            )
            await page.goto(url)
            await page.wait_for_timeout(args.wait)
            Path(args.out).parent.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=args.out)
            await browser.close()
        print("errors:", errors or "none")


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).parent))
    asyncio.run(main())
