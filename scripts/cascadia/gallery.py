"""Draw every component in the browser: the 85 habitat tiles (sorted as in tiles.py) and the 5 starter clusters.

uv run python scripts/cascadia/gallery.py [--out docs/cascadia/tiles.png] [--scale 1.5]

Used to compare the transcription with the photo of the set and the printed starter tiles (docs/cascadia/README.md).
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
  const board = await import(new URL("board.js", base));
  const art = await import(new URL("art.js", base));
  const cfg = await (await fetch("/g/cascadia/api/config")).json();
  const { tileSvg } = board;
  document.body.innerHTML = "";
  art.installDefs();
  document.body.style.cssText = "overflow:auto;background:#12332c;color:#f4ecd6;font-family:sans-serif;padding:16px";
  const mk = (tag, css = "", ...kids) => { const e = document.createElement(tag); e.style.cssText = css; e.append(...kids); return e; };
  const wrap = mk("div", "display:grid;grid-template-columns:repeat(10,150px);gap:6px");
  for (const t of cfg.tiles.slice(0, cfg.n_tiles)) {
    const cell = mk("div", "text-align:center;font-size:11px;opacity:.95");
    cell.append(tileSvg(t, t.edges, { size: 138 }), mk("div", "", `#${t.id} ${[...new Set(t.edges)].join("/")}`));
    wrap.append(cell);
  }
  const starters = mk("div", "display:flex;gap:30px;margin-top:20px;flex-wrap:wrap");
  cfg.starters.forEach((ids, i) => {
    const box = mk("div", "position:relative;width:330px;height:300px");
    const cells = [[0, 0], [-1, 1], [0, 1]];
    ids.forEach((id, k) => {
      const t = cfg.tiles[id];
      const [q, r] = cells[k];
      const x = 165 + 138 * 0.866 * (q + r / 2) * 1.0, y = 95 + 138 * 0.75 * r;
      const svg = tileSvg(t, t.edges, { size: 138 });
      svg.style.cssText = `position:absolute;left:${x - 69}px;top:${y - 70}px`;
      box.append(svg);
    });
    starters.append(box);
  });
  document.body.append(mk("h2", "margin:0 0 8px", "85 habitat tiles"), wrap, mk("h2", "margin:16px 0 0", "5 starter clusters"), starters);
}
"""


async def run(args: argparse.Namespace) -> None:
    room = Room("DEMO", delay_scale=0.0, seed=1)
    room.join("d" * 32, "Dima")
    app = game_app("cascadia")
    async with serving(app, room, args.port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(viewport={"width": 1560, "height": 1500}, device_scale_factor=args.scale)
        await page.goto(url)
        await page.wait_for_selector("#lobby")
        await page.evaluate(PAGE)
        await page.wait_for_timeout(500)
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=args.out, full_page=True)
        await browser.close()
    print(args.out)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="shots/cascadia/tiles.png")
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--port", type=int, default=8773)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
