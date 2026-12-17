"""Serve a pre-played Crew table and screenshot it (visual checks during development).

uv run python scripts/crew/demo.py [--stage lobby|assign|distress|prep|play|comm|trick|over|lost] [--mission 5] [--players 4]
                                    [--tricks 3] [--size 1440x900] [--out shots/crew/game.png] [--serve] [--spectator]
"""

from __future__ import annotations

import argparse
import asyncio
import contextlib
import sys
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any

import uvicorn
from starlette.applications import Starlette

from boardgames.testing import game_app
from crew.bots import make_bot
from crew.game import engine as E
from crew.web.room import Room

TOKEN = "d" * 32
PORT = 8771


def human_step(room: Room, brain: Any, me: int = 0) -> bool:
    """One action for the human at seat `me`, with a bot's brain, through the room's protocol. False: nothing to do."""
    a = room.attempt
    assert a is not None
    if a.phase == E.OVER:
        return False
    view = a.view(me)
    host = room.host_id
    assert host is not None

    def do(action: dict[str, Any]) -> bool:
        room.handle(host, {"type": "action", "action": action})
        return True

    if a.phase == E.ASSIGN:
        sel = a.sel
        if sel.mode == "free":
            if a.unassigned():
                return do({"type": "assign", "task": a.unassigned()[0].id, "seat": me})
            return me not in sel.confirmed and do({"type": "confirm"})
        if sel.mode == "all_one":
            return me not in sel.votes and do({"type": "propose", "seat": me})
    if a.phase == E.DISTRESS:
        return me not in a.distress_votes and do({"type": "vote_distress", "choice": "none"})
    if not brain.has_move(view, me):
        return False
    action = brain.act(view, me)
    return bool(action) and do(action)


def prepare(stage: str = "play", mission: int = 5, players: int = 4, tricks: int = 3, seed: int = 3) -> Room:
    """A room with one human ("Dima", token TOKEN, seat 0) and bots, fast-forwarded to `stage`."""
    room = Room("DEMO", delay_scale=0.0, seed=seed)
    me = room.join(TOKEN, "Dima")
    for i in range(players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "navigator" if i % 2 == 0 else "deckhand"})
    room.handle(me.id, {"type": "settings", "changes": {"mission": mission, "timed": True}})
    if stage == "lobby":
        return room
    room.handle(me.id, {"type": "start"})
    brain = make_bot("navigator", seed)
    a = room.attempt
    assert a is not None

    def advance(done) -> None:
        for _ in range(20000):
            room.step_bots()
            if done() or room.status != "playing":
                return
            if not human_step(room, brain):
                if a.phase == E.PREP and 0 not in a.ready:
                    room.handle(me.id, {"type": "action", "action": {"type": "ready"}})
                    continue
                return

    if stage == "assign":
        advance(lambda: a.phase == E.ASSIGN and 0 in a.waiting_for())
    elif stage == "distress":
        advance(lambda: a.phase == E.DISTRESS)
    elif stage == "prep":
        advance(lambda: a.phase == E.PREP)
    elif stage in ("play", "comm"):
        advance(lambda: a.phase == E.PLAY and len(a.ctx.tricks) >= tricks and a.play.current == 0 and not a.play.cur)
    elif stage == "trick":
        advance(
            lambda: a.phase == E.PLAY and len(a.ctx.tricks) >= tricks and a.play.current == 0 and len(a.play.cur) >= 2
        )
    elif stage in ("over", "lost"):
        advance(lambda: False)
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
        yield f"http://127.0.0.1:{port}/g/crew/r/{room.id}?me={TOKEN}"
    finally:
        server.should_exit = True
        await task


def reached(room: Room, stage: str) -> bool:
    """Did the table get to the stage (a mission can end before the stage that was asked for)?"""
    a = room.attempt
    if stage in ("over", "lost"):
        return (a is not None and a.phase == E.OVER and (stage == "over") == bool(a.result and a.result["won"])) or (
            stage == "over" and a is not None and a.phase == E.OVER
        )
    if stage == "lobby":
        return True
    return a is not None and a.phase != E.OVER


async def run(args: argparse.Namespace) -> None:
    for seed in range(args.seed, args.seed + 40):
        room = prepare(args.stage, args.mission, args.players, args.tricks, seed)
        if reached(room, args.stage):
            break
    if args.stage != "lobby":
        room.close()  # no bots moving while we take the picture
    app = game_app("crew")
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
    ap.add_argument(
        "--stage",
        default="play",
        choices=["lobby", "assign", "distress", "prep", "play", "comm", "trick", "over", "lost"],
    )
    ap.add_argument("--mission", type=int, default=5)
    ap.add_argument("--players", type=int, default=4)
    ap.add_argument("--tricks", type=int, default=3)
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--out", default="shots/crew/game.png")
    ap.add_argument("--serve", action="store_true", help="keep serving after the screenshot")
    ap.add_argument("--spectator", action="store_true", help="open the table as a fresh visitor")
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--port", type=int, default=PORT)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
