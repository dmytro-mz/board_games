"""Draw every noble tile large: uv run python scripts/splendor/gallery.py [--w 330] [--ids 0,3] → shots/splendor/nobles.png"""

from __future__ import annotations

import argparse
import asyncio
from pathlib import Path

from boardgames.testing import game_app

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PORT = 8795

JS = """
async ({ids, w}) => {
  const src = document.querySelector("script[type=module]").src;
  const { nobleEl } = await import(new URL("cards.js", src));
  const { installSprite } = await import(new URL("sprite.js", src));
  installSprite();
  const box = document.createElement("div");
  box.id = "gallery";
  box.style.cssText = "position:fixed;inset:0;z-index:999;background:#0b2d31;display:flex;flex-wrap:wrap;gap:14px;padding:14px;align-content:flex-start;overflow:auto";
  for (const id of ids) {
    const el = nobleEl(id);
    el.style.setProperty("--nw", w + "px");
    box.append(el);
  }
  document.body.append(box);
}
"""


async def run(args: argparse.Namespace) -> None:
    import uvicorn
    from playwright.async_api import async_playwright

    app = game_app("splendor", delay_scale=0.0)
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=PORT, log_level="warning"))
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.05)
    try:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(executable_path=CHROME)
            page = await browser.new_page(viewport={"width": 1800, "height": 760}, reduced_motion="reduce")
            errors: list[str] = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            code = (await (await page.request.post(f"http://127.0.0.1:{PORT}/g/splendor/api/rooms")).json())["room"]
            await page.goto(f"http://127.0.0.1:{PORT}/g/splendor/r/{code}?me={'f' * 32}")
            await page.wait_for_selector(".lobby, .table")
            ids = [int(x) for x in args.ids.split(",")] if args.ids else list(range(10))
            await page.evaluate(JS, {"ids": ids, "w": args.w})
            await page.wait_for_timeout(300)
            out = Path(args.out)
            out.parent.mkdir(parents=True, exist_ok=True)
            await page.locator("#gallery").screenshot(path=str(out))
            await browser.close()
            for e in errors:
                print("ERROR", e)
        print(out)
    finally:
        server.should_exit = True
        await task


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--w", type=int, default=330)
    ap.add_argument("--ids", default="")
    ap.add_argument("--out", default="shots/splendor/nobles.png")
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
