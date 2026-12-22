"""Screenshots of the overlays of a pre-played table: hero sheet, card zoom, chat, menu, rules; keyboard focus; the
compact phone table (844x390): each tab and the hero sheet; a full hand; the quest card; a battle over in one step.

uv run python scripts/witcher/shot.py [--turns 9] [--size 1440x900] [--out shots/witcher/views]
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import prepare, serving

from boardgames.testing import game_app
from witcher.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


def full_hand(room: Room) -> int:
    """Triss holds as many cards as she ever may; returns her seat."""
    game = room.game
    assert game is not None
    game.stack.clear()
    seat = game.active
    game.pending, game.cont = {"kind": "turn", "who": seat}, ("menu",)
    p = game.P[seat]
    p["dev"] = [{"id": f"XPTC_{i}", "ch": 1} for i in range(1, 9)]
    p["gf"] = [{"id": f"GFC_{i}", "ch": None} for i in (5, 6, 13, 16)]
    room._emit({"kind": "move", "seat": seat, "events": []})
    return seat


def one_step_battle(room: Room, seat: int) -> None:
    game = room.game
    assert game is not None
    game.P[seat].update(dev=[], gf=[], held=[])
    for z in game.Z.values():
        z["mon"] = [m for m in z["mon"] if m["id"] != "ESC_8"]
    game.mstack["bronze"] = [m for m in game.mstack["bronze"] if m != "ESC_8"]
    game.Z[game.region(seat)] = {"ff": 0, "mon": [{"id": "ESC_8", "up": 1}]}
    game.turn.update(n=2, acts=["travel", "rest"])
    room.delay_scale = 50.0  # the next hero waits while we look
    room._apply(seat, {"t": "end"})


async def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--turns", type=int, default=9)
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--out", default="shots/witcher/views")
    args = ap.parse_args()
    room = prepare("play", args.turns, args.seed)
    app = game_app("witcher", delay_scale=0.0)
    w, h = (int(x) for x in args.size.split("x"))
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    errors: list[str] = []
    async with serving(app, room) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=1)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on(
            "console",
            lambda m: (
                errors.append(f"console: {m.text}")
                if m.type == "error" and "Failed to load resource" not in m.text
                else None
            ),
        )
        await page.goto(url)
        await page.wait_for_selector("#tbl .tray")
        await page.wait_for_timeout(700)

        async def snap(name: str) -> None:
            await page.wait_for_timeout(350)
            await page.screenshot(path=str(out / f"{name}.png"))

        await snap("table")
        await page.click(".hero.me .av")
        await snap("sheet")
        await page.click(".v-hero .btn:has-text('✕')")
        dev = page.locator(".devs .dev").first
        if await dev.count():
            await dev.click()
            await snap("zoom")
            await page.keyboard.press("Escape")
            await page.wait_for_selector(".v-zoom", state="detached")
        await page.click("#b3")
        await snap("chat")
        await page.click("#b3")
        await page.click("#b2")
        await snap("menu")
        await page.click("#b2")
        await page.click("#b1")
        await snap("rules")
        await page.click(".backdrop .btn")
        # keyboard: a focused control shows its ring, Enter presses it
        await page.focus("#tray .arow5.go")
        await page.keyboard.press("Enter")
        await snap("keyboard")
        if not await page.locator(".dock").count():
            errors.append("keyboard: Enter on an action row opened no prompt")
        await page.keyboard.press("Escape")
        # the phone table: one part at a time, picked on the rail
        await page.set_viewport_size({"width": 844, "height": 390})
        for tab in ("map", "me", "players", "log"):
            await page.click(f"[data-a='tab|{tab}']")
            await snap(f"phone-{tab}")
        await page.click("[data-a='tab|players']")
        await page.click(".hero.me .av")
        await snap("phone-sheet")
        await page.keyboard.press("Escape")
        # a full hand (eight development and four good fortune cards) on both tables, and the quest card
        me = full_hand(room)
        await page.click("[data-a='tab|me']")
        await snap("phone-full")
        await page.set_viewport_size({"width": w, "height": h})
        await snap("full")
        await page.click(".qcard")
        await snap("quest")
        await page.keyboard.press("Escape")
        # a battle with nothing to decide: the result card over the board
        one_step_battle(room, me)
        await page.wait_for_selector(".bres", timeout=3000)
        await page.wait_for_timeout(1300)
        await snap("battle-result")
        await browser.close()
    print("errors:", errors or "none")


if __name__ == "__main__":
    asyncio.run(main())
