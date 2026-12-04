"""Film animations frame by frame (animations on) and make a contact sheet: shots/cascadia/frames/<name>.png

uv run python scripts/cascadia/frames.py [--what bot|mine|deal|wipe|unpick] [--size 1280x800] [--every 90] [--count 24]

bot:  the bot on turn picks a pair (the pair flies to the hand), then places it (the tile flies to its board, the token
      pops on, the middle is refilled)
mine: you place a pair: the ghost settles, the token pops, a Nature Token flies in from a keystone
deal: the game starts: the middle is dealt and the starter tiles settle
wipe: four equal tokens are wiped
unpick: you take a pair, turn the tile, then press Change pick: the pair flies back to the middle
"""

from __future__ import annotations

import argparse
import asyncio
import sys
import time
from pathlib import Path

from PIL import Image
from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import prepare, serving

from boardgames.testing import game_app
from cascadia.game.engine import Phase

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


async def film(page, count: int, every: int, crop: tuple[int, int, int, int] | None):
    frames = []
    t0 = time.monotonic()
    for _ in range(count):
        data = await page.screenshot(
            clip={"x": crop[0], "y": crop[1], "width": crop[2], "height": crop[3]} if crop else None
        )
        frames.append((time.monotonic() - t0, data))
        await asyncio.sleep(max(0, every / 1000 - 0.04))
    return frames


def sheet(frames, path: Path, cols: int = 4, width: int = 520) -> None:
    import io

    imgs = [Image.open(io.BytesIO(d)).convert("RGB") for _, d in frames]
    w = width
    h = round(imgs[0].height * w / imgs[0].width)
    rows = (len(imgs) + cols - 1) // cols
    out = Image.new("RGB", (cols * w, rows * h), (0, 0, 0))
    from PIL import ImageDraw

    for i, (img, (t, _)) in enumerate(zip(imgs, frames, strict=True)):
        img = img.resize((w, h), Image.LANCZOS)
        ImageDraw.Draw(img).text((6, 4), f"{t:.2f}s", fill=(255, 255, 0))
        out.paste(img, ((i % cols) * w, (i // cols) * h))
    path.parent.mkdir(parents=True, exist_ok=True)
    out.save(path)
    print(path)


async def run(args: argparse.Namespace) -> None:
    room = prepare(
        "select" if args.what in ("bot", "mine", "wipe", "unpick") else "lobby", turns=6, seed=args.seed, players=3
    )
    room.close()
    game = room.game
    w, h = (int(x) for x in args.size.split("x"))
    crop = None
    if args.crop:
        crop = tuple(int(x) for x in args.crop.split(","))  # type: ignore[assignment]
    app = game_app("cascadia", delay_scale=1.0)
    async with serving(app, room, args.port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(viewport={"width": w, "height": h}, reduced_motion="no-preference")
        await page.goto(url)
        await page.wait_for_timeout(1800)
        frames = []
        if args.what == "bot":
            assert game is not None
            room._apply(0, {"type": "pick", "slot": 0})
            room._apply(0, next(game.play_actions(0)))  # my turn out of the way; now a bot is on turn
            await page.wait_for_timeout(2600)
            room.delay_scale = 0.0
            room.step_bots(limit=1)  # the bot's pick
            task = asyncio.create_task(film(page, args.count // 2, args.every, crop))
            await task
            frames += task.result()
            room.step_bots(limit=1)  # the bot's play
            frames += await film(page, args.count - len(frames), args.every, crop)
        elif args.what == "mine":
            assert game is not None
            await page.click(".m-tile.live >> nth=1")
            await page.wait_for_timeout(1400)
            await page.locator("#board .spot").nth(2).click(force=True)
            await page.wait_for_timeout(200)
            targets = page.locator("#board .target")
            if await targets.count():
                await targets.nth(0).locator("polygon").click(force=True)
            else:
                await page.click("#dock button:has-text('To the bag')")
            await page.wait_for_timeout(300)
            task = asyncio.create_task(film(page, args.count, args.every, crop))
            await asyncio.sleep(0.1)
            await page.click("#dock button.primary:has-text('Place')")
            frames = await task
        elif args.what == "unpick":
            await page.click(".m-tile.live >> nth=1")
            await page.wait_for_timeout(1400)
            await page.keyboard.press("r")
            await page.wait_for_timeout(300)
            task = asyncio.create_task(film(page, args.count, args.every, crop))
            await asyncio.sleep(0.1)
            await page.click("#dock button:has-text('Change pick')")
            frames = await task
        elif args.what == "wipe":
            assert game is not None
            tokens = ["fox", "fox", "fox", "fox"]
            for i, a in enumerate(tokens):
                if game.tokens[i] != a:
                    if a in game.bag:
                        game.bag.remove(a)
                        game.bag.append(game.tokens[i])
                    else:
                        j = game.tokens.index(a)
                        game.tokens[j] = game.tokens[i]
                    game.tokens[i] = a
            # a four-of-a-kind appears after the next refill: make the player's pick complete it
            game.tokens[3] = "elk"
            game.bag.remove("fox") if "fox" in game.bag else None
            game.bag.append("fox")
            await page.click(".m-tile.live >> nth=3")
            await page.wait_for_timeout(1400)
            await page.locator("#board .spot").nth(0).click(force=True)
            await page.click("#dock button:has-text('To the bag')")
            await page.wait_for_timeout(300)
            task = asyncio.create_task(film(page, args.count, args.every, crop))
            await asyncio.sleep(0.1)
            await page.click("#dock button.primary:has-text('Place')")
            frames = await task
        else:  # deal
            task = asyncio.create_task(film(page, args.count, args.every, crop))
            await asyncio.sleep(0.1)
            await page.click("button:has-text('Start the')")
            frames = await task
        await browser.close()
    sheet(frames, Path("shots/cascadia/frames") / f"{args.what}.png", cols=args.cols)
    _ = Phase


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--what", default="bot", choices=["bot", "mine", "deal", "wipe", "unpick"])
    ap.add_argument("--size", default="1280x800")
    ap.add_argument("--every", type=int, default=90)
    ap.add_argument("--count", type=int, default=24)
    ap.add_argument("--cols", type=int, default=4)
    ap.add_argument("--crop", default="", help="x,y,w,h of the part of the page to film")
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--port", type=int, default=8772)
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
