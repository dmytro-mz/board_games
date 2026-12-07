"""Film an animation: the human plays a card (and the trick is collected), or the table is dealt.

uv run python scripts/crew/frames.py [--what play|deal] [--count 10] [--every 160]   -> shots/crew/frames/*.png
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import prepare, reached, serving

from boardgames.testing import game_app

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


async def run(args: argparse.Namespace) -> None:
    stage = "trick" if args.what == "play" else "lobby"
    for seed in range(args.seed, args.seed + 40):
        room = prepare(stage, 7, 4, 3, seed)
        if reached(room, stage):
            break
    room.delay_scale = 0.3
    out = Path("shots/crew/frames")
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.png"):
        old.unlink()
    async with serving(game_app("crew", delay_scale=0.3), room) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(viewport={"width": 1280, "height": 800})
        await page.goto(url)
        await page.wait_for_selector("#lobby, #table")
        await page.wait_for_timeout(600)
        if args.what == "deal":
            await page.click("button:has-text('Dive')")
        else:
            await page.click(".hand .hc.playable >> nth=0")
        for i in range(args.count):
            await page.screenshot(path=str(out / f"{args.what}-{i:02d}.png"))
            await page.wait_for_timeout(args.every)
        await browser.close()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--what", default="play", choices=["play", "deal"])
    ap.add_argument("--count", type=int, default=10)
    ap.add_argument("--every", type=int, default=160)
    ap.add_argument("--seed", type=int, default=3)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
