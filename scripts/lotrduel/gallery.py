"""Draw every component in the browser: the 69 Chapter cards, the 7 Landmark tiles, the 18 Alliance tokens and icons.

uv run python scripts/lotrduel/gallery.py [--out docs/lotrduel/cards.png] [--part cards|tiles|icons] [--scale 1]
    [--ids gimli,legolas,gollum-] [--w 400] [--raw]   (a few cards, big; --raw = the painting alone)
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
from lotrduel.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

PAGE = """
async ([part, ids, w, raw]) => {
  const base = document.querySelector("script[type=module]").src;
  const art = await import(new URL("art.js", base));
  const cfg = await (await fetch("/g/lotrduel/api/config")).json();
  document.body.innerHTML = "";
  art.installArt();
  document.documentElement.style.cssText = "height:auto;overflow:auto"; document.body.style.cssText = "height:auto;overflow:auto;background:#15110d;color:#f3e9d0;padding:14px;font-family:sans-serif";
  const mk = (tag, css = "", ...kids) => { const e = document.createElement(tag); e.style.cssText = css; e.append(...kids); return e; };
  const wrap = mk("div", "display:flex;flex-wrap:wrap;gap:10px;align-items:flex-start;max-width:1500px");
  const want = (id) => !ids.length || ids.some((p) => id === p || id.startsWith(p));
  if (part === "cards") {
    for (const c of cfg.cards.filter((c) => want(c.id))) {
      const box = mk("div", `--w:${w || 110}px`);
      box.append(raw ? art.art(c.id) : art.cardFace(c));
      if (raw) box.firstChild.style.cssText = `position:static;width:${w || 110}px;height:${(w || 110) * 1.1}px;border-radius:8px`;
      wrap.append(box);
    }
  } else if (part === "mini") {
    for (const c of cfg.cards.slice(0, 30)) { const box = mk("div", "--w:130px"); box.append(art.cardFace(c, { mini: true })); wrap.append(box); }
  } else if (part === "tiles") {
    for (const t of cfg.tiles.filter((t) => want(t.id))) { const box = mk("div", `--w:${w || 130}px`); box.append(art.tileFace(t)); wrap.append(box); }
    if (!ids.length) for (const race of Object.keys(cfg.tokens)) for (const t of cfg.tokens[race]) { const box = mk("div", "--w:110px"); box.append(art.tokenFace(t.id, cfg)); wrap.append(box); }
  } else {
    // icons: --ids filters, --w is the big size (default 48 px); each also shows at 24 and 16 px to judge legibility
    const names = [...document.querySelectorAll("#lotr-art symbol")].map((s) => s.id).filter((i) => i.startsWith("i-") && want(i.slice(2)));
    const big = w || 48;
    for (const n of names) {
      const tall = n.startsWith("i-tab-") || n === "i-stand";
      const box = mk("div", `width:${big + 16}px;text-align:center;font-size:10px;padding:4px;background:#241c14;border-radius:6px`);
      const svg = art.ic(n.slice(2)); svg.style.cssText = `width:${big}px;height:${tall ? big * 1.375 : big}px;margin:auto;display:block`;
      const small = mk("div", "display:flex;gap:6px;justify-content:center;align-items:center;margin:4px 0");
      for (const px of [24, 16]) { const sv = art.ic(n.slice(2)); sv.style.cssText = `width:${px}px;height:${tall ? px * 1.375 : px}px`; small.append(sv); }
      box.append(svg, small, n.slice(2)); wrap.append(box);
    }
  }
  document.body.append(wrap);
}
"""


async def run(args: argparse.Namespace) -> None:
    room = Room("DEMO", delay_scale=0.0, seed=1)
    app = game_app("lotrduel")
    async with serving(app, room, args.port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(viewport={"width": args.width, "height": 900}, device_scale_factor=args.scale)
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.goto(url)
        await page.wait_for_timeout(1200)
        await page.evaluate(PAGE, [args.part, [x for x in args.ids.split(",") if x], args.w, args.raw])
        await page.wait_for_timeout(500)
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=args.out, full_page=True)
        await browser.close()
        for e in errors:
            print("error:", e)
    print(args.out)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="shots/lotrduel/cards.png")
    ap.add_argument("--part", default="cards", choices=["cards", "mini", "tiles", "icons"])
    ap.add_argument("--ids", default="", help="comma list of card/tile ids or id prefixes to draw (default: all)")
    ap.add_argument("--w", type=int, default=0, help="card width in CSS px (cards 110, tiles 130 by default)")
    ap.add_argument("--raw", action="store_true", help="cards: draw only the painting (no frame), as wide as --w")
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--width", type=int, default=1560)
    ap.add_argument("--port", type=int, default=8771)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
