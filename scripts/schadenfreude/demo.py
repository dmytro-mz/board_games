"""Serve a pre-played Schadenfreude table and screenshot it (visual checks during development).

uv run python scripts/schadenfreude/demo.py [--stage lobby|play|mid|scores|over] [--players 4] [--round 1] [--tricks 3]
                                             [--size 1440x900] [--out shots/schadenfreude/game.png] [--serve]
`--players` is the number of seats: one person ("Dima", token TOKEN, seat 0) plus bots.
`play` stops when it is my turn after I have played `--tricks` tricks of the round; `mid` is the same late in a round
(seven tricks played, the piles are full); `scores` stops when a round has just been scored; `over` plays to the end.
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
from schadenfreude.bots import Schemer
from schadenfreude.web.room import Room

TOKEN = "d" * 32
PORT = 8782


def mine(room: Room) -> bool:
    game = room.game
    return bool(game and room.status == "playing" and 0 in game.actors() and not room._is_auto(0))


def prepare(stage: str = "play", players: int = 4, round_no: int = 1, seed: int = 3, tricks: int = 3) -> Room:
    if stage == "mid":
        tricks = max(tricks, 7)
    for attempt in range(40):  # a seed whose game does not end before the round we want to see
        room = _try(stage, players, round_no, seed + attempt, tricks)
        if room is not None:
            return room
    raise SystemExit("no seed reaches that stage")


def _try(stage: str, players: int, round_no: int, seed: int, tricks: int) -> Room | None:
    room = Room("DEMO", delay_scale=0.0, seed=seed)
    me = room.join(TOKEN, "Dima")
    for _ in range(players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "schemer"})
    room.handle(me.id, {"type": "settings", "changes": {"bot_speed": "fast", "tracker": True}})
    if stage == "lobby":
        return room
    room.handle(me.id, {"type": "start"})
    game = room.game
    assert game is not None
    brain = Schemer(seed, scale=0.3)
    for _ in range(100000):
        if room.status == "game_over":
            return room if stage == "over" else None
        if game.phase == "round_over":
            if stage == "scores" and game.round == round_no:
                break
            room._next_round()
            continue
        if stage in ("play", "mid") and game.round == round_no and mine(room) and len(game.past) >= tricks:
            break
        if mine(room):
            room._apply(0, brain.choose(game.view(0)))
        else:
            room.step_bots(limit=1)
    else:
        return None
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
        yield f"http://127.0.0.1:{port}/g/schadenfreude/r/{room.id}?me={TOKEN}"
    finally:
        server.should_exit = True
        await task


async def run(args: argparse.Namespace) -> None:
    room = prepare(args.stage, args.players, args.round, args.seed, args.tricks)
    if args.stage != "lobby":
        room.close()  # no bots moving while we take the picture
    app = game_app("schadenfreude")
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
    ap.add_argument("--stage", default="play", choices=["lobby", "play", "mid", "scores", "over"])
    ap.add_argument("--players", type=int, default=4)
    ap.add_argument("--round", type=int, default=1)
    ap.add_argument("--tricks", type=int, default=3, help="tricks played in the round (stage play)")
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--out", default="shots/schadenfreude/game.png")
    ap.add_argument("--serve", action="store_true", help="keep serving after the screenshot")
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--port", type=int, default=PORT)
    args = ap.parse_args()
    asyncio.run(run(args))


if __name__ == "__main__":
    main()
