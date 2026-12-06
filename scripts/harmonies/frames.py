"""Film one animation: a contact sheet of screenshots taken while it plays (animations are on).

uv run python scripts/harmonies/frames.py --what take|place|cube|bot|deal [--crop x,y,w,h] [--every 110] [--n 12]

`take`: three tokens fly from a pile to the hand · `place`: a token drops on the board · `cube`: an animal settles ·
`bot`: a bot's whole turn as the human watches · `deal`: the first deal. Output: shots/harmonies/frames/<what>.png
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

from PIL import Image
from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import prepare, serving

from boardgames.testing import game_app

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


async def run(args: argparse.Namespace) -> None:
    stage = {"take": "take", "place": "place", "cube": "settle", "bot": "take", "deal": "lobby"}[args.what]
    room = prepare(stage, 3, seed=args.seed)
    if args.what in ("cube",):
        game = room.game
        assert game is not None
        # make an animal settle: give the human the Shrew and a Building between two Fields
        from harmonies.game.cards import ANIMALS

        shrew = next(c for c in ANIMALS if c.key == "shrew")
        p = game.players[0]
        p.active = (
            [type(p.active[0])(shrew.id)]
            if p.active
            else [__import__("harmonies.game.engine", fromlist=["CardState"]).CardState(shrew.id)]
        )
        lay = game.lay
        for i in range(len(p.stacks)):
            if i not in p.cubes:
                p.stacks[i] = ()
        p.stacks[lay.index[(2, 1)]] = ("gray", "red")
        p.stacks[lay.index[(2, 0)]] = ("yellow",)
        p.stacks[lay.index[(1, 2)]] = ("yellow",)
        room._emit({"kind": "presence"})
    app = game_app("harmonies")
    async with serving(app, room, args.port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="no-preference")
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.goto(url)
        await page.wait_for_selector(".table, #lobby")
        await page.wait_for_timeout(1500)
        frames: list[Path] = []
        out = Path("shots/harmonies/frames")
        out.mkdir(parents=True, exist_ok=True)

        async def film(n: int) -> None:
            for _ in range(n):
                path = out / f"{args.what}-{len(frames):02d}.png"
                clip = None
                if args.crop:
                    x, y, w, h = (float(v) for v in args.crop.split(","))
                    clip = {"x": x, "y": y, "width": w, "height": h}
                await page.screenshot(path=str(path), clip=clip)
                frames.append(path)
                await page.wait_for_timeout(args.every)

        if args.what == "take":
            await page.locator(".pile.live").nth(1).click()
            await film(args.n)
        elif args.what == "place":
            await page.locator(".hand-tk").first.click()
            await page.locator(".board-svg .hit.live").nth(3).click()
            await film(args.n)
        elif args.what == "cube":
            await page.wait_for_selector(".board-svg .chip")
            await page.locator(".board-svg .chip").first.click()
            await film(args.n)
        elif args.what == "bot":
            await page.locator(".pile.live").nth(0).click()
            for _ in range(3):
                await page.locator(".board-svg .hit.live").first.click()
                await page.wait_for_timeout(700)
            await page.locator("button:has-text('End turn')").click()
            await film(args.n)
        elif args.what == "deal":
            await page.locator("button:has-text('Start the')").click()
            await film(args.n)
        await browser.close()
    imgs = [Image.open(f) for f in frames]
    cols = min(4, len(imgs))
    rows = (len(imgs) + cols - 1) // cols
    w, h = imgs[0].size
    scale = min(1.0, 1500 / (cols * w))
    tw, th = int(w * scale), int(h * scale)
    sheet = Image.new("RGB", (cols * tw, rows * th), "white")
    for i, im in enumerate(imgs):
        sheet.paste(im.resize((tw, th)), ((i % cols) * tw, (i // cols) * th))
    target = out / f"{args.what}.png"
    sheet.save(target)
    for e in errors:
        print("JS error:", e)
    print(target)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--what", default="take", choices=["take", "place", "cube", "bot", "deal"])
    ap.add_argument("--crop", default="")
    ap.add_argument("--every", type=int, default=110)
    ap.add_argument("--n", type=int, default=12)
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--port", type=int, default=8783)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
