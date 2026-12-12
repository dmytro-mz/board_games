"""Film an animation: frames of the board right after a move, side by side in one picture.

uv run python scripts/blokus/frames.py [--what place|bot|pass|undo] [--frames 10] [--gap 70] [--out shots/blokus/frames/place.png]

place: the person at the table places a piece (the server pushes the move); bot: a bot's move arrives; pass: a colour
gets blocked; undo: a brainteaser piece is taken back.
"""

from __future__ import annotations

import argparse
import asyncio
import io
import sys
from pathlib import Path

from PIL import Image
from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import prepare, serving

from boardgames.testing import game_app

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
CELL = """
([x, y]) => {
  const svg = document.querySelector("#board");
  const pt = svg.createSVGPoint();
  pt.x = x; pt.y = y;
  const p = pt.matrixTransform(svg.getScreenCTM());
  return [p.x, p.y];
}
"""


async def run(args: argparse.Namespace) -> None:
    room = prepare(
        "puzzle" if args.what == "undo" else "play", 8, args.seed, 1 if args.what == "undo" else 4, False, "all84"
    )
    room.close()
    app = game_app("blokus")
    async with serving(app, room, args.port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(viewport={"width": 1280, "height": 800})
        await page.goto(url)
        await page.wait_for_selector("#board .pc")
        await page.wait_for_timeout(1200)
        game = room.game
        assert game is not None
        room.delay_scale = 1.0
        if args.what == "bot":
            # the person plays, then the next bot answers: film the bot's piece
            first = [a for a in game.legal_actions() if a["type"] == "place"][3]
            room._apply(0, first)
            await page.wait_for_timeout(1500)
            room.delay_scale = 0
            room.step_bots(limit=1)
            mover = game.last
        elif args.what == "undo":
            room.handle(room.host_id, {"type": "action", "action": {"type": "undo"}}) if False else room._apply(
                0, {"type": "undo"}
            )
            mover = None
        else:
            acts = [a for a in game.legal_actions() if a["type"] == "place"]
            action = max(acts, key=lambda a: len(a["cells"]))
            room._apply(0, action)
            mover = {"cells": action["cells"]}
        cells = (mover or {"cells": [[10, 10]]})["cells"]
        xs = [c[0] for c in cells]
        ys = [c[1] for c in cells]
        (x0, y0), (x1, y1) = (
            await page.evaluate(CELL, [min(xs) - 2.5, min(ys) - 2.5]),
            await page.evaluate(CELL, [max(xs) + 3.5, max(ys) + 3.5]),
        )
        clip = {"x": max(0, x0), "y": max(0, y0), "width": x1 - x0, "height": y1 - y0}
        shots = []
        for _ in range(args.frames):
            png = await page.screenshot(clip=clip)
            shots.append(Image.open(io.BytesIO(png)))
            await page.wait_for_timeout(args.gap)
        await browser.close()
    w, h = shots[0].size
    cols = min(5, len(shots))
    rows = (len(shots) + cols - 1) // cols
    sheet = Image.new("RGB", (w * cols, h * rows))
    for i, im in enumerate(shots):
        sheet.paste(im, ((i % cols) * w, (i // cols) * h))
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    sheet.save(args.out)
    print(args.out, sheet.size)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--what", default="place", choices=["place", "bot", "undo"])
    ap.add_argument("--frames", type=int, default=10)
    ap.add_argument("--gap", type=int, default=60)
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--port", type=int, default=8783)
    ap.add_argument("--out", default=None)
    args = ap.parse_args()
    args.out = args.out or f"shots/blokus/frames/{args.what}.png"
    asyncio.run(run(args))


if __name__ == "__main__":
    main()
