"""Serve a pre-played Wizard table and screenshot it (visual checks during development).

uv run python scripts/wizard/demo.py [--stage lobby|bid|trump|play|scores|over] [--players 4] [--round 5] [--size 1440x900]
                                      [--out shots/wizard/game.png] [--serve] [--hidden-bids]
`--players` is the number of seats: one person ("Dima", token TOKEN, seat 0) plus bots.
"""

from __future__ import annotations

import argparse
import asyncio
import contextlib
import random
import sys
from collections.abc import AsyncIterator
from pathlib import Path

import uvicorn
from starlette.applications import Starlette

from boardgames.testing import game_app
from wizard.bots import Archmage
from wizard.web.room import Room

TOKEN = "d" * 32
PORT = 8782


def mine(room: Room) -> bool:
    game = room.game
    return bool(game and room.status == "playing" and 0 in game.actors() and not room._is_auto(0))


def play_for_me(room: Room, brain: Archmage, rng: random.Random) -> None:
    game = room.game
    assert game is not None
    room._apply(0, brain.choose(game.view(0)))


def prepare(
    stage: str = "play", players: int = 4, round_no: int = 5, seed: int = 3, hidden: bool = False, tricks: int = 1
) -> Room:
    room = Room("DEMO", delay_scale=0.0, seed=seed)
    me = room.join(TOKEN, "Dima")
    for _ in range(players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "archmage"})
    room.handle(
        me.id, {"type": "settings", "changes": {"bid_mode": "hidden" if hidden else "turn", "bot_speed": "fast"}}
    )
    if stage == "lobby":
        return room
    room.handle(me.id, {"type": "start"})
    game = room.game
    assert game is not None
    brain = Archmage(seed)
    rng = random.Random(seed)
    played = 0
    for _ in range(100000):
        if room.status != "playing":
            break
        if game.phase == "round_over":
            if stage == "scores" and game.round == round_no:
                break
            room._next_round()
            continue
        if stage == "trump" and game.phase == "trump" and mine(room):
            break  # the first time a Wizard is turned up for me as dealer
        if stage not in ("over", "trump") and game.round == round_no and mine(room):
            ph = game.phase
            if stage == "trump" and ph == "trump":
                break
            if stage == "bid" and ph == "bid":
                break
            if stage == "play" and ph == "play" and played >= tricks:
                break
        if mine(room):
            if game.phase == "play":
                played += 1 if game.round == round_no else 0
            play_for_me(room, brain, rng)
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
        yield f"http://127.0.0.1:{port}/g/wizard/r/{room.id}?me={TOKEN}"
    finally:
        server.should_exit = True
        await task


async def run(args: argparse.Namespace) -> None:
    room = prepare(args.stage, args.players, args.round, args.seed, args.hidden_bids, args.tricks)
    if args.stage != "lobby":
        room.close()  # no bots moving while we take the picture
    app = game_app("wizard")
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
    ap.add_argument("--stage", default="play", choices=["lobby", "bid", "trump", "play", "scores", "over"])
    ap.add_argument("--players", type=int, default=4)
    ap.add_argument("--round", type=int, default=5)
    ap.add_argument("--tricks", type=int, default=1, help="tricks I have played in the round (stage play)")
    ap.add_argument("--hidden-bids", action="store_true")
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--out", default="shots/wizard/game.png")
    ap.add_argument("--serve", action="store_true", help="keep serving after the screenshot")
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--port", type=int, default=PORT)
    args = ap.parse_args()
    asyncio.run(run(args))


if __name__ == "__main__":
    main()
