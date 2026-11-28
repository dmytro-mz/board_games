"""Film the table while the bots play (dice, production flights, building, the robber): frames in shots/shores/anim/.

uv run python scripts/shores/anim_frames.py [--frames 60] [--every 90] [--size 1280x800] [--stage play|robber]
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import prepare, serving

from boardgames.testing import game_app

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


async def run(args: argparse.Namespace) -> None:
    room = prepare(args.stage, args.turns, args.seed, "beginner", 4)
    app = game_app("shores")
    out = Path("shots/shores/anim")
    out.mkdir(parents=True, exist_ok=True)
    for f in out.glob("*.png"):
        f.unlink()
    async with serving(app, room, args.port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        w, h = (int(x) for x in args.size.split("x"))
        page = await browser.new_page(viewport={"width": w, "height": h}, reduced_motion="no-preference")
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.goto(url)
        await page.wait_for_selector("#board")
        await page.wait_for_timeout(800)
        if args.stage == "play":
            await page.locator('[data-act="end"]').click()
        for i in range(args.frames):
            if await page.locator(".modal.discard").count():  # a seven hit us: give the cards back
                for _ in range(20):
                    plus = page.locator('.modal.discard .stepper .icon-btn:has-text("+"):not([disabled])')
                    if not await plus.count():
                        break
                    await plus.first.click()
                await page.locator(".modal.discard .actions .btn.primary").click()
            await page.screenshot(path=str(out / f"f{i:03d}.png"))
            await page.wait_for_timeout(args.every)
        await browser.close()
        for e in errors:
            print("error:", e)
    print(out)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--frames", type=int, default=60)
    ap.add_argument("--every", type=int, default=90)
    ap.add_argument("--size", default="1280x800")
    ap.add_argument("--stage", default="play", choices=["play", "robber"])
    ap.add_argument("--turns", type=int, default=24)
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--port", type=int, default=8779)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
