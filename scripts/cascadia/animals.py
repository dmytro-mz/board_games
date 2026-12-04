"""Draw the five animals (tokens and bare silhouettes) large, to judge the art.

uv run python scripts/cascadia/animals.py [--out shots/cascadia/animals.png] [--scale 2]
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import serving

from boardgames.testing import game_app
from cascadia.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

PAGE = """
async () => {
  const base = document.querySelector("script[type=module]").src;
  const art = await import(new URL("art.js", base));
  document.body.innerHTML = "";
  art.installDefs();
  document.body.style.cssText = "overflow:auto;background:#3f6a52;color:#f4ecd6;font-family:sans-serif;padding:12px";
  const NS = "http://www.w3.org/2000/svg";
  const use = (id, size) => {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "-50 -50 100 100"); svg.setAttribute("width", size); svg.setAttribute("height", size);
    svg.style.overflow = "visible";
    const u = document.createElementNS(NS, "use"); u.setAttribute("href", "#" + id); u.setAttribute("x", -50); u.setAttribute("y", -50); u.setAttribute("width", 100); u.setAttribute("height", 100);
    svg.append(u); return svg;
  };
  const row = (css, ...kids) => { const d = document.createElement("div"); d.style.cssText = css; d.append(...kids); return d; };
  for (const [size, gap] of [[200, 18], [96, 14], [54, 12], [30, 10]]) {
    const r = row(`display:flex;gap:${gap}px;margin-bottom:14px;align-items:center`);
    for (const a of ["bear", "elk", "salmon", "hawk", "fox"]) r.append(use("tok-" + a, size));
    if (size >= 96) for (const a of ["bear", "elk", "salmon", "hawk", "fox"]) r.append(row("background:#2a5a44;border-radius:10px;padding:4px", use("an-" + a, size)));
    document.body.append(r);
  }
}
"""


async def run(args: argparse.Namespace) -> None:
    room = Room("DEMO", delay_scale=0.0, seed=1)
    room.join("d" * 32, "Dima")
    app = game_app("cascadia")
    async with serving(app, room, args.port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(viewport={"width": 2000, "height": 640}, device_scale_factor=args.scale)
        await page.goto(url)
        await page.wait_for_selector("#lobby")
        await page.evaluate(PAGE)
        await page.wait_for_timeout(300)
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=args.out)
        await browser.close()
    print(args.out)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="shots/cascadia/animals.png")
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--port", type=int, default=8774)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
