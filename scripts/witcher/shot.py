"""Screenshots of the overlays of a pre-played table: hero sheet, card zoom, chat, menu, rules, game over.

uv run python scripts/witcher/shot.py [--turns 9] [--size 1440x900] [--out shots/witcher/views]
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


async def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--turns", type=int, default=9)
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--out", default="shots/witcher/views")
    args = ap.parse_args()
    room = prepare("play", args.turns, args.seed)
    app = game_app("witcher", delay_scale=0.0)
    w, h = (int(x) for x in args.size.split("x"))
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    errors: list[str] = []
    async with serving(app, room) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(
            executable_path="/Applications/Google Chrome.app/Contents/MacOS/Chrome"
            if False
            else "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
        )
        page = await browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=1)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on(
            "console",
            lambda m: (
                errors.append(f"console: {m.text}")
                if m.type == "error" and "Failed to load resource" not in m.text
                else None
            ),
        )
        await page.goto(url)
        await page.wait_for_selector("#tbl .tray")
        await page.wait_for_timeout(700)

        async def snap(name: str) -> None:
            await page.wait_for_timeout(350)
            await page.screenshot(path=str(out / f"{name}.png"))

        await snap("table")
        await page.click(".hero.me .av")
        await snap("sheet")
        await page.click(".v-hero .btn:has-text('✕')")
        dev = page.locator(".devs .dev").first
        if await dev.count():
            await dev.click()
            await snap("zoom")
            await page.keyboard.press("Escape")
            await page.click(".v-zoom", force=True)
        await page.click("#b3")
        await snap("chat")
        await page.click("#b3")
        await page.click("#b2")
        await snap("menu")
        await page.click("#b2")
        await page.click("#b1")
        await snap("rules")
        await page.click(".backdrop .btn")
        await browser.close()
    print("errors:", errors or "none")


if __name__ == "__main__":
    asyncio.run(main())
