"""Open a Splendor table in a prepared state and print its URL (or screenshot it), to look at the client.

uv run python scripts/splendor/demo.py --stage lobby|play|mid|late|return|noble|over [--players 3] [--size 1440x900] [--out out.png]
Stages: lobby (seats, rules) · play (my turn at the start) · mid (a few rounds in) · late (somebody is close to 15) ·
return (my turn, I hold too many tokens) · noble (several nobles want to visit me) · over (a finished game).
`--pick` is a CSS selector to click before the screenshot. Without --out the server stays up until Ctrl-C.
"""

from __future__ import annotations

import argparse
import asyncio

from boardgames.testing import game_app
from splendor.bots import make_bot
from splendor.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TOKEN = "d" * 32
PORT = 8793


def _mine(room: Room) -> bool:
    game = room.game
    return room.status == "playing" and game is not None and game.phase != "over" and game.current == 0


def build(stage: str, players: int, seed: int) -> Room:
    room = Room("DEMO", delay_scale=0.0, seed=seed)
    me = room.join(TOKEN, "Dima")
    for _ in range(players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "merchant"})
    if stage == "lobby":
        return room
    room.start()
    game = room.game
    assert game is not None
    helper = make_bot("merchant", seed)  # plays my seat to reach a position
    rounds = {"play": 0, "mid": 6, "late": 14, "return": 4, "noble": 6, "over": 999}[stage]
    while room.status == "playing":
        room.step_bots()
        if room.status != "playing" or not _mine(room):
            continue
        done = game.turn // game.n >= rounds
        if stage == "late" and max(p.points for p in game.players) >= 11:
            break
        if stage in ("play", "mid") and done:
            break
        if stage == "return" and game.phase == "return":
            break
        if stage == "noble" and done:
            p = game.players[0]  # a staged position: two nobles want to visit me
            p.bonus = [4, 4, 4, 4, 4]
            game.phase = "noble"
            game._bought = True
            break
        act = helper.choose(game.view(0), 0)
        if stage == "return" and done and game.phase == "play":
            takes = [a for a in game.legal_actions(0) if a["type"] in ("take3", "take2")]
            if sum(game.players[0].tokens) >= 8 and takes:
                act = takes[0]
            elif takes:
                act = takes[-1]
        room.handle(me.id, {"type": "action", "action": act})
    return room


async def run(args: argparse.Namespace) -> None:
    import uvicorn
    from playwright.async_api import async_playwright

    app = game_app("splendor", delay_scale=0.0)
    room = build(args.stage, args.players, args.seed)
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=PORT, log_level="warning"))
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.05)
    app.state.manager.adopt(room)
    url = f"http://127.0.0.1:{PORT}/g/splendor/r/DEMO?me={TOKEN}"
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
                for pick in [p for p in args.pick.split(";") if p]:
                    await page.locator(pick).first.click(force=True)
                    await page.wait_for_timeout(150)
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
    ap.add_argument("--stage", default="play", choices=["lobby", "play", "mid", "late", "return", "noble", "over"])
    ap.add_argument("--players", type=int, default=2)
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--out", default="")
    ap.add_argument("--pick", default="", help="CSS selectors to click (separated by ;) before the screenshot")
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
