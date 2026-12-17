"""Film an animation: frames of the table, laid out as a contact sheet in shots/azul/frames/.

uv run python scripts/azul/frames.py --what deal|take|tiling|refill [--every 110] [--count 18] [--players 2] [--free]

deal   the first fill of the factories from the bag     take    a pick: tiles fly to a line, the rest to the centre
tiling the wall-tiling after the last pick of a round   refill  the factories filled again after the floors
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.async_api import Page, async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import CHROME, TOKEN, build

from boardgames.testing import game_app

PORT = 8794


async def pick(page: Page, which: int = 0) -> None:
    """Click tiles of the first legal source and the first lit line."""
    info = await page.evaluate(
        """async () => { const { S } = await import(new URL("state.js", document.querySelector("script[type=module]").src));
        const legal = S.state.game.me.legal; const src = Object.keys(legal)[0]; const color = Object.keys(legal[src])[0];
        return { src, color, lines: legal[src][color] }; }"""
    )
    sel = (
        f".fac[data-fac='{info['src']}'] .ftile.can .tc{info['color']}"
        if info["src"] != "center"
        else f".cslot.can .tc{info['color']}"
    )
    await page.locator(sel).first.click(force=True)
    await page.wait_for_timeout(150)
    line = info["lines"][0] if info["lines"] else None
    await page.locator(f".mine .pl[data-line='{line}'].can" if line is not None else ".mine .floor.can").first.click(
        force=True
    )


async def run(args: argparse.Namespace) -> None:
    import uvicorn

    stage = {"deal": "lobby", "take": "pick", "tiling": "tiling", "refill": "tiling"}[args.what]
    room = build(stage, args.players, args.free, args.seed)
    room.delay_scale = 1.0
    app = game_app("azul", delay_scale=1.0)
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=PORT, log_level="warning"))
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.05)
    app.state.manager.adopt(room)
    frames: list[Image.Image] = []
    try:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(executable_path=CHROME)
            page = await browser.new_page(viewport={"width": 1280, "height": 760})
            await page.goto(f"http://127.0.0.1:{PORT}/g/azul/r/DEMO?me={TOKEN}")
            await page.wait_for_load_state("networkidle")
            await page.wait_for_timeout(800)

            async def shoot() -> None:
                png = await page.screenshot(clip={"x": 0, "y": 56, "width": 1280, "height": 700})
                import io

                frames.append(Image.open(io.BytesIO(png)).convert("RGB"))

            if args.what == "deal":
                await page.click(".btn.primary.big")
            elif args.what == "take":
                await pick(page)
            else:  # tiling / refill: pick until the offer phase is over
                for _ in range(8):
                    st = await page.evaluate(
                        """async () => { const { S } = await import(new URL("state.js", document.querySelector("script[type=module]").src));
                        return { phase: S.state.game.phase, mine: S.state.game.me?.my_turn }; }"""
                    )
                    if st["phase"] != "offer":
                        break
                    if st["mine"]:
                        await pick(page)
                    await page.wait_for_timeout(600)
                if args.what == "refill":
                    await page.wait_for_function(
                        """async () => { const { S } = await import(new URL("state.js", document.querySelector("script[type=module]").src));
                        return S.state.game.phase === "refill" || S.state.game.phase === "bonus"; }""",
                        timeout=30000,
                    )
            for _ in range(args.count):
                await shoot()
                await page.wait_for_timeout(args.every)
            await browser.close()
    finally:
        server.should_exit = True
        await task
    cols = 3
    w, h = frames[0].size
    k = 0.5
    tw, th = int(w * k), int(h * k)
    rows = (len(frames) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tw, rows * th), "black")
    for i, fr in enumerate(frames):
        im = fr.resize((tw, th))
        ImageDraw.Draw(im).text((6, 4), f"{i * args.every} ms", fill="white")
        sheet.paste(im, ((i % cols) * tw, (i // cols) * th))
    out = Path("shots/azul/frames")
    out.mkdir(parents=True, exist_ok=True)
    path = out / f"{args.what}.png"
    sheet.save(path)
    print(path)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--what", default="take", choices=["deal", "take", "tiling", "refill"])
    ap.add_argument("--every", type=int, default=110)
    ap.add_argument("--count", type=int, default=12)
    ap.add_argument("--players", type=int, default=2)
    ap.add_argument("--free", action="store_true")
    ap.add_argument("--seed", type=int, default=3)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
