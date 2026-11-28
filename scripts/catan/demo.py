"""Serve a pre-played Catan table and screenshot it (visual checks during development).

uv run python scripts/catan/demo.py [--stage lobby|setup|play|robber|offer|over] [--layout beginner|variable]
                                     [--turns 24] [--players 4] [--size 1440x900] [--out shots/catan/game.png]
                                     [--scenario new_shores[:variable]] [--serve] [--spectator]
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
from catan.bots import HeuristicBot, Style
from catan.game.engine import Phase
from catan.web.room import Room

TOKEN = "d" * 32
PORT = 8768
BOTS = ("governor", "trader", "homesteader")


def prepare(
    stage: str = "play", turns: int = 24, seed: int = 3, layout: str = "beginner", players: int = 4, scenario: str = ""
) -> Room:
    """A room with one human ("Dima", token TOKEN, seat 0) and bots, fast-forwarded to `stage`."""
    room = Room("DEMO", delay_scale=0.0, seed=seed)
    me = room.join(TOKEN, "Dima")
    for key in BOTS[: players - 1]:
        room.handle(me.id, {"type": "add_bot", "bot": key})
    room.handle(me.id, {"type": "settings", "changes": {"layout": "variable" if stage == "setup" else layout}})
    if scenario:
        key, _, mode = scenario.partition(":")
        changes = {"expansion": "seafarers", "scenario": key, "setup": mode or "fixed"}
        room.handle(me.id, {"type": "settings", "changes": changes})
    if stage == "lobby":
        return room
    room.handle(me.id, {"type": "start"})
    game = room.game
    assert game is not None
    mine = HeuristicBot(seed, Style(noise=0.1))

    def step_me() -> None:
        room._apply(0, mine.act(game.view(0)))

    def advance(done) -> None:
        for _ in range(20000):
            if done() or room.status != "playing":
                return
            if 0 in game.waiting_on() or (
                game.offer is not None and game.offer.seat != 0 and 0 not in game.offer.answers
            ):
                step_me()
            else:
                room.step_bots(limit=1)

    if stage == "setup":
        advance(lambda: game.current == 0 and game.phase == Phase.SETUP_SETTLEMENT and game.setup_step > 0)
    elif stage == "over":
        advance(lambda: False)
    elif stage == "robber":
        advance(lambda: game.turn >= turns and game.current == 0 and game.phase == Phase.ROLL)
        from catan.game.engine import DevCard

        game.players[0].devs.append(DevCard("knight", 0))
        game.deck.remove("knight")
        room._apply(0, {"type": "knight"})
    else:
        advance(lambda: game.turn >= turns and game.current == 0 and game.phase == Phase.ROLL)
        room._apply(0, {"type": "roll"})
        advance(lambda: game.current == 0 and game.phase == Phase.MAIN)
        if stage == "offer":
            hand = game.players[0].hand
            give = max(range(5), key=lambda i: hand[i])
            if hand[give]:
                get = (give + 2) % 5
                from catan.game.board import RESOURCES

                room._apply(0, {"type": "offer", "give": {RESOURCES[give]: 1}, "get": {RESOURCES[get]: 1}})
                room.step_bots()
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
        yield f"http://127.0.0.1:{port}/g/catan/r/{room.id}?me={TOKEN}"
    finally:
        server.should_exit = True
        await task


async def run(args: argparse.Namespace) -> None:
    room = prepare(args.stage, args.turns, args.seed, args.layout, args.players, args.scenario)
    if args.stage != "lobby":
        room.close()  # no bots moving while we take the picture
    app = game_app("catan")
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
    ap.add_argument("--turns", type=int, default=24)
    ap.add_argument("--stage", default="play", choices=["play", "setup", "robber", "offer", "over", "lobby"])
    ap.add_argument("--layout", default="beginner")
    ap.add_argument("--scenario", default="", help="a Seafarers scenario, e.g. new_shores or wonders:variable")
    ap.add_argument("--players", type=int, default=4)
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--out", default="shots/catan/game.png")
    ap.add_argument("--serve", action="store_true", help="keep serving after the screenshot")
    ap.add_argument("--spectator", action="store_true", help="open the table as a fresh visitor")
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--port", type=int, default=PORT)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
