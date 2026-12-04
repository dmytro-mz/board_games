"""Photograph the scoring cards as the rule book draws them (the pictures next to the numbers).

uv run python scripts/cascadia/cards.py [--out shots/cascadia/cards] [--scale 2] [--size 1100x900] [--phone]

Writes one picture per animal (all four cards A-D, from the "All cards" tab), the Family card and, with --phone,
the Scoring tab at phone width. --modal also opens the card dialog of the hawk card from a running table.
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
    room = prepare("lobby")
    app = game_app("cascadia")
    w, h = (int(n) for n in args.size.split("x"))
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    async with serving(app, room, args.port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=args.scale)
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        await page.goto(url)
        await page.wait_for_selector("#lobby")
        await page.click("button:has-text('Rule book')")
        await page.click(".tabs .tab:has-text('All cards')")
        await page.wait_for_selector(".rsec .scard .fig-svg")
        await page.wait_for_timeout(300)
        for i, sec in enumerate(await page.query_selector_all(".rules-body .rsec")):
            name = (await (await sec.query_selector("h3")).inner_text()).lower().replace(" ", "_")
            path = out / f"{i}_{name}.png"
            await sec.screenshot(path=str(path))
            print(path)
        if args.phone:
            await page.keyboard.press("Escape")
            await page.set_viewport_size({"width": 390, "height": 844})
            await page.wait_for_timeout(300)
            await page.click("button:has-text('Rule book')")
            await page.click(".tabs .tab:has-text('Scoring')")
            await page.wait_for_selector(".rsec .scard")
            await page.wait_for_timeout(300)
            await page.screenshot(path=str(out / "phone_scoring.png"))
            print(out / "phone_scoring.png")
        if args.modal:
            await page.close()
            room.close()
            table = await browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=args.scale)
            table.on("pageerror", lambda e: errors.append(str(e)))
            await table.goto(url)
            await table.wait_for_selector("#lobby")
            await table.click("button:has-text('Start the')")
            await table.wait_for_selector(".cards .scard")
            await table.click(".cards .scard.hawk")
            await table.wait_for_selector(".card-modal .fig-svg")
            await table.wait_for_timeout(300)
            await (await table.query_selector(".card-modal")).screenshot(path=str(out / "modal_hawk.png"))
            print(out / "modal_hawk.png")
        await browser.close()
        if errors:
            raise SystemExit("browser errors:\n" + "\n".join(errors))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="shots/cascadia/cards")
    ap.add_argument("--scale", type=float, default=2.0)
    ap.add_argument("--size", default="1100x3000")
    ap.add_argument("--phone", action="store_true")
    ap.add_argument("--modal", action="store_true", help="also open one card's dialog from a started table")
    ap.add_argument("--port", type=int, default=8775)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
