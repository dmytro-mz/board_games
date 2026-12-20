"""Draw the components in the browser, big: every icon (also at 24 and 16 px), the 12 Wonders, the 10 Progress tokens
and the 73 cards, to judge the art.

uv run python scripts/wondersduel/gallery.py [--part icons|wonders|tokens|cards] [--out shots/wondersduel/icons.png]
    [--ids pyramids,sphinx] [--w 360] [--scale 1]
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
from wondersduel.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

PAGE = """
async ([part, ids, w]) => {
  const base = document.querySelector("script[type=module]").src;
  const art = await import(new URL("art.js", base));
  const icons = await import(new URL("icons.js", base));
  const cfg = await (await fetch("/g/wondersduel/api/config")).json();
  for (const el of [...document.body.children]) if (!el.querySelector("symbol")) el.remove();
  icons.installIcons(art.PAINT_DEFS);
  document.documentElement.style.cssText = "height:auto;overflow:auto";
  document.body.style.cssText = "height:auto;overflow:auto;background:#15110d;color:#f3e9d0;padding:14px;font-family:sans-serif";
  const mk = (tag, css = "", ...kids) => { const e = document.createElement(tag); e.style.cssText = css; e.append(...kids); return e; };
  const wrap = mk("div", "display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start;max-width:1560px");
  const want = (id) => !ids.length || ids.some((p) => id === p || id.startsWith(p));
  if (part === "wonders") {
    for (const id of cfg.wonder_order.filter(want)) { const box = mk("div", `--w:${w || 360}px`); box.append(art.wonderFace(cfg.wonders[id])); wrap.append(box); }
  } else if (part === "tokens") {
    for (const id of cfg.token_order.filter(want)) { const box = mk("div", `--w:${w || 90}px;width:${(w || 90) + 30}px`); box.append(art.tokenFace(cfg.tokens[id], { label: true, w: w || 90 })); wrap.append(box); }
  } else if (part === "cards") {
    for (const c of Object.values(cfg.cards).filter((c) => want(c.id))) { const box = mk("div"); box.append(art.cardFace(c, { w: w || 150 })); wrap.append(box); }
  } else {
    const names = [...document.querySelectorAll("symbol")].map((s) => s.id.slice(3)).filter(want);
    const big = w || 64;
    for (const n of names) {
      const box = mk("div", `width:${big + 20}px;text-align:center;font-size:10px;padding:5px;background:#3a2c1c;border-radius:6px`);
      const svg = icons.ic(n); svg.style.cssText = `width:${big}px;height:${big}px;margin:auto;display:block;color:#2a1f10`;
      const holder = mk("div", "background:#fbf6e6;border-radius:6px;padding:4px");
      holder.append(svg);
      const small = mk("div", "display:flex;gap:6px;justify-content:center;align-items:center;margin:4px 0;color:#f7edd2");
      for (const px of [24, 16]) { const sv = icons.ic(n); sv.style.cssText = `width:${px}px;height:${px}px`; small.append(sv); }
      box.append(holder, small, n); wrap.append(box);
    }
  }
  document.body.append(wrap);
}
"""


async def run(args: argparse.Namespace) -> None:
    room = Room("DEMO", delay_scale=0.0, seed=1)
    app = game_app("wondersduel")
    async with serving(app, room, args.port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(viewport={"width": args.width, "height": 900}, device_scale_factor=args.scale)
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.goto(url)
        await page.wait_for_timeout(1200)
        await page.evaluate(PAGE, [args.part, [x for x in args.ids.split(",") if x], args.w])
        await page.wait_for_timeout(500)
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        await page.screenshot(path=args.out, full_page=True)
        await browser.close()
        for e in errors:
            print("error:", e)
    print(args.out)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--part", default="icons", choices=["icons", "wonders", "tokens", "cards"])
    ap.add_argument("--out", default="")
    ap.add_argument("--ids", default="", help="comma list of ids or id prefixes to draw (default: all)")
    ap.add_argument("--w", type=int, default=0, help="size in CSS px (icons 64, Wonders 360, tokens 90, cards 150)")
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--width", type=int, default=1600)
    ap.add_argument("--port", type=int, default=8772)
    args = ap.parse_args()
    args.out = args.out or f"shots/wondersduel/{args.part}.png"
    asyncio.run(run(args))


if __name__ == "__main__":
    main()
