"""Draw the five tiles (and the first-player marker) large, next to a board-sized row, to compare with the printed ones.

uv run python scripts/azul/gallery.py [--out shots/azul/tiles.png] [--scale 2]
"""

from __future__ import annotations

import argparse
import asyncio
from pathlib import Path

from playwright.async_api import async_playwright

from azul.web.room import Room
from boardgames.testing import game_app

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TOKEN = "d" * 32
PORT = 8791

PAGE = """
async () => {
  const base = document.querySelector("script[type=module]").src;
  const tiles = await import(new URL("tiles.js", base));
  document.body.innerHTML = "";
  tiles.installSprite();
  document.body.style.cssText = "overflow:auto;background:#0c2a47;color:#fff;font-family:sans-serif;padding:18px";
  const row = (size, label) => {
    const wrap = document.createElement("div");
    wrap.style.cssText = "display:flex;gap:10px;align-items:center;margin-bottom:14px";
    const cap = document.createElement("span");
    cap.textContent = label;
    cap.style.cssText = "width:60px;font-size:12px;opacity:.8";
    wrap.append(cap);
    for (const c of [0, 1, 2, 3, 4, 5]) {
      const t = tiles.tile(c);
      t.style.cssText = `width:${size}px;height:${size}px;display:block`;
      wrap.append(t);
    }
    document.body.append(wrap);
  };
  row(190, "large");
  row(90, "medium");
  row(44, "board");
  row(24, "small");
  // a checkerboard of all five like the photo
  const grid = document.createElement("div");
  grid.style.cssText = "display:grid;grid-template-columns:repeat(10,60px);gap:2px;margin-top:10px";
  for (let i = 0; i < 40; i++) { const t = tiles.tile((i + Math.floor(i / 10) * 2) % 5); t.style.cssText = "width:60px;height:60px"; grid.append(t); }
  document.body.append(grid);
}
"""


async def run(args: argparse.Namespace) -> None:
    import uvicorn

    app = game_app("azul")
    room = Room("DEMO", delay_scale=0.0, seed=1)
    room.join(TOKEN, "Dima")
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=PORT, log_level="warning"))
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.05)
    app.state.manager.adopt(room)
    try:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(executable_path=CHROME)
            page = await browser.new_page(viewport={"width": 1250, "height": 760}, device_scale_factor=args.scale)
            await page.goto(f"http://127.0.0.1:{PORT}/g/azul/r/DEMO?me={TOKEN}")
            await page.wait_for_load_state("networkidle")
            await page.evaluate(PAGE)
            await page.wait_for_timeout(300)
            Path(args.out).parent.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=args.out, full_page=True)
            await browser.close()
    finally:
        server.should_exit = True
        await task
    print(args.out)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="shots/azul/tiles.png")
    ap.add_argument("--scale", type=float, default=1.0)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
