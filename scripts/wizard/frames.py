"""Film an animation of the Wizard table: screenshots every few tens of milliseconds, joined into one contact sheet.

uv run python scripts/wizard/frames.py --what play|deal|trick [--players 4] [--round 4] [--every 120] [--count 24]
                                        [--size 1100x700] → shots/wizard/frames/<what>.png (and the single frames beside it)
`play`: you click a card; `trick`: you click the last card of a trick, then the cards are swept; `deal`: the next round is dealt.
"""

from __future__ import annotations

import argparse
import asyncio
import sys
import time
from pathlib import Path

import cv2
import numpy as np
from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import prepare, serving

from boardgames.testing import game_app

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


async def run(args: argparse.Namespace) -> None:
    stage = "play" if args.what in ("play", "trick") else "scores"
    room = prepare(stage, args.players, args.round, args.seed, tricks=0 if args.what == "play" else 1)
    room.delay_scale = 1.0
    room._round_due = time.monotonic() + 3600  # the deal below is the one filmed
    app = game_app("wizard")
    out = Path("shots/wizard/frames")
    out.mkdir(parents=True, exist_ok=True)
    w, h = (int(x) for x in args.size.split("x"))
    async with serving(app, room, args.port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await (
            await browser.new_context(viewport={"width": w, "height": h}, reduced_motion="no-preference")
        ).new_page()
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.goto(url)
        await page.wait_for_selector(".table")
        await page.wait_for_timeout(1500)
        game = room.game
        assert game is not None
        if args.what in ("play", "trick"):
            legal = game.legal_cards(0)
            if args.what == "trick":
                # let the bots play until I am the last to play in a trick
                for _ in range(200):
                    if len(game.trick) == game.n - 1 and 0 in game.actors():
                        break
                    await page.wait_for_timeout(300)
                legal = game.legal_cards(0)
            await page.locator(f'#hand .card.live[data-card="{legal[0]}"]').click(force=True)
        else:
            room._round_due = 0.0  # the room deals the next round itself
            room._wake.set()
        frames = []
        for i in range(args.count):
            await page.wait_for_timeout(args.every)
            path = out / f"{args.what}-{i:02d}.png"
            await page.screenshot(path=str(path))
            frames.append(cv2.resize(cv2.imread(str(path)), (int(w * 0.45), int(h * 0.45))))
        await browser.close()
    cols = 4
    rows = [frames[i : i + cols] for i in range(0, len(frames), cols)]
    pad = [np.zeros_like(frames[0])] * (cols - len(rows[-1]))
    rows[-1] = [*rows[-1], *pad]
    sheet = np.vstack([np.hstack(r) for r in rows])
    cv2.imwrite(str(out / f"{args.what}.png"), sheet)
    print(out / f"{args.what}.png", "JS errors:", errors)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--what", default="play", choices=["play", "trick", "deal"])
    ap.add_argument("--players", type=int, default=4)
    ap.add_argument("--round", type=int, default=4)
    ap.add_argument("--every", type=int, default=120)
    ap.add_argument("--count", type=int, default=24)
    ap.add_argument("--size", default="1100x700")
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--port", type=int, default=8784)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
