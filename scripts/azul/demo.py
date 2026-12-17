"""Open an Azul table in a prepared state and print its URL (or screenshot it), to look at the client.

uv run python scripts/azul/demo.py --stage lobby|pick|line|mid|tiling|over [--players 3] [--free] [--size 1440x900] [--out out.png]
Stages: lobby (seats, rules) · pick (my turn at the start) · line (tiles in hand, lines lit) · mid (round 3 begins) · tiling (wall-tiling
about to happen) · over (a finished game). Without --out the server stays up until Ctrl-C.
"""

from __future__ import annotations

import argparse
import asyncio
import random

from azul.web.room import Room
from boardgames.testing import game_app

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TOKEN = "d" * 32
PORT = 8792


def build(stage: str, players: int, free: bool, seed: int) -> Room:
    room = Room("DEMO", delay_scale=0.0, seed=seed)
    me = room.join(TOKEN, "Dima")
    for _ in range(players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "mosaicist"})
    if free:
        room.handle(me.id, {"type": "settings", "changes": {"free_wall": True}})
    if stage == "lobby":
        return room
    room.start()
    game = room.game
    assert game is not None
    rng = random.Random(seed)
    target = {"pick": 0, "line": 0, "mid": 2, "tiling": 3, "over": 99}[stage]
    while room.status == "playing" and game.round <= target + 1:
        room.step_bots()
        if room.status != "playing":
            break
        if game.phase == "offer" and game.current == 0:
            if stage in ("pick", "line") and game.round > target:
                break
            if stage == "mid" and game.round == 3:
                break
            if game.round > target + 1:
                break
            if stage == "tiling" and game.round >= 4 and sum(game.center) + sum(map(len, game.factories)) <= 6:
                break
            act = rng.choice([a for a in game.legal_actions(0) if a["line"] != "floor"] or game.legal_actions(0))
            room.handle(me.id, {"type": "action", "action": act})
        elif game.phase == "tiling" and 0 in game.pending:
            room.handle(me.id, {"type": "action", "action": rng.choice(game.legal_actions(0))})
        if stage == "over" and game.phase == "over":
            break
    return room


async def run(args: argparse.Namespace) -> None:
    import uvicorn
    from playwright.async_api import async_playwright

    app = game_app("azul", delay_scale=0.0)
    room = build(args.stage, args.players, args.free, args.seed)
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=PORT, log_level="warning"))
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.05)
    app.state.manager.adopt(room)
    url = f"http://127.0.0.1:{PORT}/g/azul/r/DEMO?me={TOKEN}"
    try:
        if args.out:
            w, h = (int(x) for x in args.size.split("x"))
            async with async_playwright() as pw:
                browser = await pw.chromium.launch(executable_path=CHROME)
                page = await browser.new_page(
                    viewport={"width": w, "height": h}, reduced_motion="reduce", device_scale_factor=args.scale
                )
                errors: list[str] = []
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
                await page.goto(url)
                await page.wait_for_load_state("networkidle")
                pick = args.pick or (".ftile.can" if args.stage == "line" else "")
                if pick:
                    await page.locator(pick).first.click(force=True)
                await page.wait_for_timeout(1200)
                await page.screenshot(path=args.out)
                await browser.close()
                for e in errors:
                    print("ERROR", e)
            print(args.out)
        else:
            print(url)
            await asyncio.sleep(3600)
    finally:
        server.should_exit = True
        await task


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--stage", default="pick", choices=["lobby", "pick", "line", "mid", "tiling", "over"])
    ap.add_argument("--players", type=int, default=2)
    ap.add_argument("--free", action="store_true")
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--out", default="")
    ap.add_argument("--pick", default="", help="a CSS selector to click before the screenshot")
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
