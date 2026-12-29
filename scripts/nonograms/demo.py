"""Serve a prepared Nonograms table and screenshot it (visual checks during development).

uv run python scripts/nonograms/demo.py [--stage lobby|play|new|over] [--puzzle qnonograms-130] [--size 1455x782]
                                        [--out shots/nonograms/game.png] [--scale 1] [--serve]
One person ("Dima", token TOKEN) with a few finished and started puzzles, and a friend who is solving too.
"""

from __future__ import annotations

import argparse
import asyncio
import contextlib
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any

import uvicorn
from playwright.async_api import async_playwright
from starlette.applications import Starlette

from boardgames.testing import game_app
from nonograms.game.board import CROSS, DOT, EMPTY, FILL, Board
from nonograms.game.lines import solve_line
from nonograms.game.puzzles import Puzzle, puzzles
from nonograms.web.room import Room
from nonograms.web.store import Sheet


class Friend:
    """Bob's connection: he is online, and nobody reads what he gets."""

    def __init__(self, member_id: str) -> None:
        self.member_id = member_id

    def send(self, message: dict[str, Any]) -> None:
        pass


TOKEN = "d" * 32
FRIEND = "e" * 32
PORT = 8791
FINISHED = {"webpbn-6": 742, "original-owl": 415, "qnonograms-100": 1180, "original-whale": 520, "original-coffee": 388}
STARTED = {"original-saturn": 0.5, "webpbn-16": 0.35}
HALFWAY = "qnonograms-102"


def partly(p: Puzzle, part: float) -> Board:
    """A believable half-finished sheet: real deductions, line after line, until `part` of the cells are known."""
    w, h = p.width, p.height
    g = [-1] * (w * h)
    lines = [(c, range(y * w, y * w + w)) for y, c in enumerate(p.rows)]
    lines += [(c, range(x, w * h, w)) for x, c in enumerate(p.cols)]
    while True:
        for clue, cells in lines:
            for i, v in zip(cells, solve_line(clue, tuple(g[i] for i in cells)) or (), strict=True):
                g[i] = v
            if sum(v >= 0 for v in g) >= part * len(g):
                return Board(p, bytes(EMPTY if v < 0 else FILL if v else CROSS for v in g))


def prepare(stage: str, puzzle_id: str = HALFWAY) -> Room:
    room = Room("DEMO")
    me, friend = room.join(TOKEN, "Dima"), room.join(FRIEND, "Bob")
    room.connect(Friend(friend.id))
    sheets = room.desks[me.id].player.sheets
    for pid, seconds in FINISHED.items():
        sheets[pid] = Sheet(Board(puzzles()[pid], puzzles()[pid].solution), seconds, True)
    for pid, part in STARTED.items():
        sheets[pid] = Sheet(partly(puzzles()[pid], part), 611)
    room.handle(friend.id, {"type": "open", "puzzle": "original-knight"})
    if stage == "lobby":
        return room
    p = puzzles()[puzzle_id]
    if stage == "play":
        sheets[p.id] = Sheet(partly(p, 0.6), 1510)
        board = sheets[p.id].board
        for i in [i for i, v in enumerate(board.cells) if v == EMPTY][::7][:9]:
            board.cells[i] = DOT
    room.handle(me.id, {"type": "open", "puzzle": p.id})
    if stage == "over":
        sheets[p.id].seconds = 1893
        change = [[i, v] for i, v in enumerate(p.solution)]
        room.handle(me.id, {"type": "edit", "id": 1, "puzzle": p.id, "cells": change, "marks": []})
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
        yield f"http://127.0.0.1:{port}/g/nonograms/r/{room.id}?me={TOKEN}"
    finally:
        server.should_exit = True
        await task


async def run(args: argparse.Namespace) -> None:
    async with serving(game_app("nonograms"), prepare(args.stage, args.puzzle), args.port) as url:
        w, h = (int(v) for v in args.size.split("x"))
        args.out.parent.mkdir(parents=True, exist_ok=True)
        async with async_playwright() as pw:
            browser = await pw.chromium.launch()
            page = await browser.new_page(
                viewport={"width": w, "height": h}, reduced_motion="reduce", device_scale_factor=args.scale
            )
            page.on("pageerror", lambda e: print("pageerror:", e))
            await page.goto(url)
            await page.wait_for_selector(".tile" if args.stage == "lobby" else "#game:not([hidden])")
            await page.wait_for_timeout(300)
            await page.screenshot(path=args.out)
            await browser.close()
        print(args.out)
        if args.serve:
            print(f"serving {url}  (Ctrl+C to stop)")
            await asyncio.Event().wait()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--stage", default="play", choices=["lobby", "new", "play", "over"])
    ap.add_argument("--puzzle", default=HALFWAY, choices=list(puzzles()), metavar="ID")
    ap.add_argument("--size", default="1455x782")
    ap.add_argument("--scale", type=float, default=1)
    ap.add_argument("--out", type=Path, default=Path("shots/nonograms/game.png"))
    ap.add_argument("--serve", action="store_true", help="keep serving after the screenshot")
    ap.add_argument("--port", type=int, default=PORT)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
