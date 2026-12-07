"""Draw every card (32 animals, 10 Spirits) and both personal boards in the browser.

uv run python scripts/harmonies/gallery.py [--out shots/harmonies/cards.png] [--scale 1.5] [--only 0-7] [--cols 8]

The pictures are original art: check that each animal sits in a habitat that explains it, that the pattern at the
bottom matches `game/cards.py`, and that nothing overlaps the points strip.
"""

from __future__ import annotations

import argparse
import asyncio
from pathlib import Path

from playwright.async_api import async_playwright

from boardgames.testing import game_app
from harmonies.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TOKEN = "d" * 32
PORT = 8781

PAGE = """
async ([lo, hi, cols, width]) => {
  const base = document.querySelector("script[type=module]").src;
  const cards = await import(new URL("cards.js", base));
  const pieces = await import(new URL("pieces.js", base));
  const cfg = await (await fetch("/g/harmonies/api/config")).json();
  document.body.innerHTML = "";
  pieces.installDefs(); cards.installScenery(); cards.installCardDefs();
  document.body.style.cssText = "overflow:auto;background:#123946;color:#fff6df;font-family:sans-serif;padding:14px";
  const wrap = document.createElement("div");
  wrap.style.cssText = `display:grid;grid-template-columns:repeat(${cols},${width}px);gap:12px`;
  for (const c of cfg.cards.slice(lo, hi + 1)) {
    const box = document.createElement("div");
    box.style.cssText = `width:${width}px`;
    const el = cards.cardEl(c, { placed: 0 });
    el.style.cssText = `width:${width}px;display:block`;
    el.querySelector("svg").style.cssText = "display:block;width:100%;height:auto";
    const cap = document.createElement("div");
    cap.style.cssText = "font-size:11px;text-align:center;opacity:.9;margin-top:3px";
    cap.textContent = `#${c.id} ${c.name}${c.points.length ? " " + c.points.join("/") : ""}`;
    box.append(el, cap);
    wrap.append(box);
  }
  document.body.append(wrap);
}
"""


async def run(args: argparse.Namespace) -> None:
    import uvicorn

    app = game_app("harmonies")
    room = Room("DEMO", delay_scale=0.0, seed=1)
    room.join(TOKEN, "Dima")
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=args.port, log_level="warning"))
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.05)
    app.state.manager.adopt(room)
    lo, hi = (int(x) for x in args.only.split("-"))
    try:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(executable_path=CHROME)
            page = await browser.new_page(
                viewport={"width": args.cols * (args.width + 12) + 40, "height": 900}, device_scale_factor=args.scale
            )
            errors: list[str] = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            await page.goto(f"http://127.0.0.1:{args.port}/g/harmonies/r/DEMO?me={TOKEN}")
            await page.wait_for_load_state("networkidle")
            await page.evaluate(PAGE, [lo, hi, args.cols, args.width])
            await page.wait_for_timeout(400)
            Path(args.out).parent.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=args.out, full_page=True)
            await browser.close()
            for e in errors:
                print("JS:", e)
    finally:
        server.should_exit = True
        await task
    print(args.out)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="shots/harmonies/cards.png")
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--only", default="0-41")
    ap.add_argument("--cols", type=int, default=8)
    ap.add_argument("--width", type=int, default=150)
    ap.add_argument("--port", type=int, default=PORT)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
