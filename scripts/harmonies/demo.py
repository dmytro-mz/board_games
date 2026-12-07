"""Serve a pre-played Harmonies table and screenshot it (visual checks during development).

uv run python scripts/harmonies/demo.py [--stage lobby|take|place|settle|play|over] [--turns 4] [--players 3] [--board A|B]
                                         [--spirits] [--size 1440x900] [--out shots/harmonies/game.png] [--serve]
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
from harmonies.bots import RangerBot, Style
from harmonies.web.room import Room

TOKEN = "d" * 32
PORT = 8779
BOTS = ("naturalist", "gardener", "sprout")


def advance_turn(room: Room, brain: RangerBot, seat: int = 0) -> None:
    """The human at `seat` plays one whole turn with a bot's brain, action by action through the room."""
    game = room.game
    assert game is not None
    for action in brain.plan_turn(game.view(seat), seat):
        room._apply(seat, action)


def prepare(
    stage: str = "play", turns: int = 4, seed: int = 3, players: int = 3, board: str = "A", spirits: bool = False
) -> Room:
    """A room with one human ("Dima", token TOKEN, seat 0) and bots, fast-forwarded to `stage`."""
    room = Room("DEMO", delay_scale=0.0, seed=seed)
    me = room.join(TOKEN, "Dima")
    for key in BOTS[: players - 1]:
        room.handle(me.id, {"type": "add_bot", "bot": key})
    room.handle(me.id, {"type": "settings", "changes": {"board": board, "spirits": spirits}})
    if stage == "lobby":
        return room
    room.handle(me.id, {"type": "start"})
    game = room.game
    assert game is not None
    brain = RangerBot(seed, Style(beam=3, cards=2, noise=0.5, room=1.5, power=3.0, pull=0.5))
    if spirits:
        room._apply(0, {"type": "spirit", "card": game.players[0].spirit_options[0]})  # type: ignore[index]

    def run_until(done) -> None:
        for _ in range(5000):
            if done() or room.status != "playing":
                return
            if game.current == 0 and not room._is_auto(0):
                advance_turn(room, brain)
            else:
                room.step_bots(limit=1)

    if stage == "over":
        run_until(lambda: False)
    else:
        run_until(lambda: game.turn > turns * players and game.current == 0)
        if stage == "take":
            pass
        elif stage in ("place", "settle"):
            room._apply(0, {"type": "take", "space": next(i for i, t in enumerate(game.central) if t)})
            if stage == "settle":
                for _ in range(3):
                    placed = brain.plan_turn(game.view(0), 0)
                    for a in placed:
                        if a["type"] == "place":
                            room._apply(0, a)
                            break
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
        yield f"http://127.0.0.1:{port}/g/harmonies/r/{room.id}?me={TOKEN}"
    finally:
        server.should_exit = True
        await task


async def run(args: argparse.Namespace) -> None:
    room = prepare(args.stage, args.turns, args.seed, args.players, args.board, args.spirits)
    if args.stage != "lobby":
        room.close()  # no bots moving while we take the picture
    app = game_app("harmonies")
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
    ap.add_argument("--turns", type=int, default=4)
    ap.add_argument("--stage", default="play", choices=["play", "take", "place", "settle", "over", "lobby"])
    ap.add_argument("--players", type=int, default=3)
    ap.add_argument("--board", default="A", choices=["A", "B"])
    ap.add_argument("--spirits", action="store_true")
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--out", default="shots/harmonies/game.png")
    ap.add_argument("--serve", action="store_true", help="keep serving after the screenshot")
    ap.add_argument("--spectator", action="store_true", help="open the table as a fresh visitor")
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--port", type=int, default=PORT)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
