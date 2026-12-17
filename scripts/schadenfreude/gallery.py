"""Draw every card (and the pieces and the back) big, to look at the art.

uv run python scripts/schadenfreude/gallery.py [--scale 1.6] [--out shots/schadenfreude/cards.png]
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import TOKEN, serving

from boardgames.testing import game_app
from schadenfreude.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

PAGE = """
async (scale) => {
  const src = document.querySelector("script[type=module]").src;
  const cards = await import(new URL("cards.js", src));
  [...document.body.children].filter((el) => el.id !== "sf-defs").forEach((el) => el.remove());
  document.body.style.cssText = "background:#15100c;padding:16px;overflow:auto;height:auto";
  const grid = document.createElement("div");
  grid.style.cssText = "display:grid;grid-template-columns:repeat(13,auto);gap:10px;justify-content:start";
  const w = 84 * scale;
  const add = (el) => { el.style.setProperty("--cw", w + "px"); grid.append(el); };
  for (let s = 0; s < 4; s++) for (const r of [-3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9]) add(cards.cardEl(cards.cardOf(s, r)));
  add(cards.cardEl(48)); add(cards.cardEl(49)); add(cards.backEl());
  for (let i = 0; i < 5; i++) {
    const m = cards.meeple(i); m.style.cssText = `width:${64 * scale}px;height:${64 * scale}px;display:inline-block`; grid.append(m);
  }
  document.body.append(grid);
}
"""


async def run(args: argparse.Namespace) -> None:
    room = Room("GALLERY", delay_scale=0.0, seed=1)
    room.join(TOKEN, "Dima")
    app = game_app("schadenfreude")
    async with serving(app, room, 8795) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(
            viewport={"width": int(1400 * args.scale), "height": int(560 * args.scale)}, reduced_motion="reduce"
        )
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.goto(url)
        await page.wait_for_selector(".lobby")
        await page.evaluate(PAGE, args.scale)
        await page.wait_for_timeout(300)
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=args.out, full_page=True)
        await browser.close()
        for e in errors:
            print("ERROR:", e)
    print(args.out)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--out", default="shots/schadenfreude/cards.png")
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
