"""Play a whole game in Chrome through the UI against bots, and fail on any JS error or a stuck table.

uv run python scripts/carcassonne/ui_check.py [--players 3] [--size 1280x800] [--motion] [--headed] [--seed 7] [--shots]

The human seat uses every input path: clicking a glowing place, turning the tile (R, E, the buttons, the ghost),
sending a follower to a marker on the tile and taking it back, Esc to start over, Enter and the Place button, the
tile guide, the rule book, chat, the zoom buttons and the final scores. `--motion` plays with animations on (the
scoring flashes and "+N" bubbles run); without it the browser asks for reduced motion.

It also checks the layout all the way through: the lobby scrolls at the window's edge, the player rail keeps one
width and never grows a horizontal scroll bar, and the board's camera stays on auto-fit until somebody pans.
"""

from __future__ import annotations

import argparse
import asyncio
import random
import sys
from pathlib import Path

from playwright.async_api import ConsoleMessage, Page, async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import TOKEN, serving

from boardgames.testing import game_app
from carcassonne.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SEEN: set[str] = set()
SHOTS = Path("shots/carcassonne/ui")


async def exists(page: Page, selector: str) -> bool:
    return await page.locator(selector).count() > 0


async def click(page: Page, selector: str, what: str, nth: int | None = None, rng: random.Random | None = None) -> bool:
    loc = page.locator(selector)
    n = await loc.count()
    if not n:
        return False
    i = nth if nth is not None else (rng.randrange(n) if rng else 0)
    try:
        await loc.nth(i).click(force=True, timeout=2500)
    except Exception as e:
        print(f"click failed: {what} ({selector}): {str(e).splitlines()[0]}")
        return False
    SEEN.add(what)
    return True


LAYOUT = """
() => {
  const out = [];
  const rail = document.querySelector(".rail.left");
  if (rail && getComputedStyle(rail).display === "grid") {
    if (rail.scrollWidth > rail.clientWidth) out.push(`the player rail scrolls sideways (${rail.scrollWidth} > ${rail.clientWidth})`);
    const card = rail.querySelector(".pcard");
    if (card) out.push(`w:${Math.round(card.getBoundingClientRect().width * 2) / 2}`);
  }
  const lobby = document.querySelector(".lobby");
  const main = document.querySelector("main.main");
  if (lobby && main && lobby.offsetWidth !== main.offsetWidth) out.push(`the lobby scrolls inside a column (${lobby.offsetWidth} of ${main.offsetWidth})`);
  if (document.querySelector("#fitbtn.on")) out.push("the camera left auto-fit although nobody panned or zoomed");
  const dock = document.querySelector("#dockin");
  if (dock && dock.scrollWidth > dock.clientWidth + 1) out.push(`the dock overflows (${dock.scrollWidth} > ${dock.clientWidth})`);
  return out;
}
"""


async def layout(page: Page, errors: list[str], widths: set[str]) -> None:
    for item in await page.evaluate(LAYOUT):
        if item.startswith("w:"):
            widths.add(item)
        elif item not in errors:
            errors.append(item)


INSIDE = """
(sel) => [...document.querySelectorAll(sel)].map((el, i) => {
  const b = el.getBoundingClientRect();
  const host = document.querySelector("#board").getBoundingClientRect();
  const x = b.left + b.width / 2, y = b.top + b.height / 2;
  const free = el.contains(document.elementFromPoint(x, y)); // not under the zoom buttons or the HUD
  return free && x > host.left + 8 && x < host.right - 8 && y > host.top + 8 && y < host.bottom - 8 ? i : -1;
}).filter((i) => i >= 0)
"""


async def inside(page: Page, selector: str) -> list[int]:
    """Indices of the board's elements (spots, markers) that are on screen."""
    return await page.evaluate(INSIDE, selector)


async def my_turn(page: Page) -> bool:
    return await exists(page, "#dockin.mine")


async def play_turn(page: Page, rng: random.Random) -> bool:
    """One placement; True when the move was confirmed and applied."""
    spots = page.locator("#board .spot")
    seen = await inside(page, "#board .spot")
    if not seen:
        return False
    await spots.nth(rng.choice(seen)).click(force=True)
    SEEN.add("spot")
    for _ in range(rng.randrange(0, 4)):
        how = rng.random()
        if how < 0.4:
            await page.keyboard.press("r")
            SEEN.add("key-rotate")
        elif how < 0.55:
            await page.keyboard.press("e")
        elif how < 0.8:
            await click(page, "#dock button[title^='Turn clockwise']", "button-rotate")
        elif await inside(page, "#board .ghost"):
            await page.locator("#board .ghost").click(force=True, timeout=2000)
            SEEN.add("ghost-rotate")
    if rng.random() < 0.15:  # start over, then place again
        await page.keyboard.press("Escape")
        SEEN.add("escape")
        again = await inside(page, "#board .spot")
        if again:
            await spots.nth(again[0]).click(force=True)
    slots = page.locator("#board .slot")
    near = await inside(page, "#board .slot")
    if near and rng.random() < 0.7:
        await slots.nth(rng.choice(near)).click(force=True)
        SEEN.add("follower")
        if rng.random() < 0.2:  # change of mind: take it back
            chosen = page.locator("#board .slot.chosen")
            if await chosen.count():
                await chosen.first.click(force=True)
                SEEN.add("follower-back")
    if rng.random() < 0.08:
        await click(page, "#boardtools button[title='Zoom in']", "zoom-in")
        await click(page, "#boardtools button[title='Show the whole land']", "fit")
    confirm = page.locator("#dock button.primary:has-text('Place')")
    try:
        for _ in range(20):
            if await confirm.count() and await confirm.is_enabled(timeout=500):
                break
            await page.wait_for_timeout(50)
        if await confirm.count() and await confirm.is_enabled(timeout=500):
            before = await page.locator("#board .tg").count()
            if rng.random() < 0.3:
                await page.keyboard.press("Enter")
                SEEN.add("enter")
            else:
                await confirm.click(timeout=2000)
                SEEN.add("place")
            await page.wait_for_function(f"document.querySelectorAll('#board .tg').length > {before}", timeout=15000)
            return True
    except Exception as e:  # the dock was replaced under us (a new state): look again next round
        print(f"place retry: {str(e)[:300]}")
    return False


async def run(args: argparse.Namespace) -> int:
    rng = random.Random(args.seed)
    errors: list[str] = []
    room = Room("DEMO", delay_scale=args.delay, seed=args.seed)
    me = room.join(TOKEN, "Dima")
    for _ in range(args.players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "seneschal"})
    app = game_app("carcassonne", delay_scale=args.delay)
    async with serving(app, room, args.port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME, headless=not args.headed)
        w, h = (int(x) for x in args.size.split("x"))
        page = await browser.new_page(
            viewport={"width": w, "height": h}, reduced_motion="no-preference" if args.motion else "reduce"
        )

        def console(m: ConsoleMessage) -> None:
            if m.type == "error" and "Failed to load resource" not in m.text:
                errors.append(f"console: {m.text}")

        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on("console", console)
        page.on(
            "response",
            lambda r: (
                errors.append(f"http {r.status}: {r.url}")
                if r.status >= 400 and not r.url.endswith("favicon.ico")
                else None
            ),
        )
        widths: set[str] = set()
        await page.goto(url)
        await page.wait_for_selector("#lobby")
        await layout(page, errors, widths)
        # the lobby: settings, the rule book (both tabs), chat
        await page.select_option("select[data-setting='bot_speed']", "fast")
        SEEN.add("setting")
        await click(page, "button:has-text('Rule book')", "rules")
        await page.wait_for_selector(".rules-body")
        await click(page, ".tabs .tab:has-text('The 24 tiles')", "rules-tiles")
        await page.wait_for_selector(".guide-tile")
        await page.keyboard.press("Escape")
        await click(page, "button[title='Chat & log']", "chat-open")
        await page.fill(".chat-form input", "hello bots")
        await page.press(".chat-form input", "Enter")
        await click(page, ".reactions button", "reaction")
        await click(page, "button[title='Chat & log']", "chat-close")
        await page.wait_for_timeout(400)  # the drawer takes 250 ms to slide away
        await click(page, "button:has-text('Start the game')", "start")
        try:
            await page.wait_for_selector("#board .tg", timeout=8000)
        except Exception:
            SHOTS.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=str(SHOTS / "failure.png"))
            raise
        await click(page, ".hud button.chip", "guide")
        await page.wait_for_selector(".guide-tile")
        await page.keyboard.press("Escape")
        stuck = 0
        turns = 0
        while not await exists(page, ".over-modal"):
            if not await my_turn(page):
                await page.wait_for_timeout(120)
                stuck += 1
                if stuck > (1500 if args.motion else 600):
                    errors.append("stuck: nothing happened for a long time")
                    SHOTS.mkdir(parents=True, exist_ok=True)
                    await page.screenshot(path=str(SHOTS / "stuck.png"))
                    break
                continue
            stuck = 0
            await layout(page, errors, widths)
            if any("auto-fit" in e for e in errors) and not args.keep_going:
                SHOTS.mkdir(parents=True, exist_ok=True)
                await page.screenshot(path=str(SHOTS / "autofit.png"))
                break
            try:
                turns += await play_turn(page, rng)
            except Exception:
                SHOTS.mkdir(parents=True, exist_ok=True)
                await page.screenshot(path=str(SHOTS / "failure.png"))
                raise
            if args.shots and turns in (1, 10, 20):
                SHOTS.mkdir(parents=True, exist_ok=True)
                await page.screenshot(path=str(SHOTS / f"turn{turns}.png"))
            await page.wait_for_timeout(120 if args.motion else 40)
        if args.shots:
            SHOTS.mkdir(parents=True, exist_ok=True)
            await page.wait_for_timeout(1500)
            await page.screenshot(path=str(SHOTS / "over.png"))
        if len(widths) > 1:
            errors.append(f"the player cards changed width during the game: {sorted(widths)}")
        await click(page, ".over-modal button:has-text('Look at the land')", "look")
        await click(page, "#dock button:has-text('Final scores')", "final-scores")
        await browser.close()
    for e in errors:
        print("ERROR", e)
    print(f"{turns} turns played by the human; inputs used: {', '.join(sorted(SEEN))}")
    return 1 if errors else 0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--players", type=int, default=3)
    ap.add_argument("--size", default="1280x800")
    ap.add_argument("--motion", action="store_true", help="play with animations on")
    ap.add_argument("--headed", action="store_true")
    ap.add_argument("--shots", action="store_true")
    ap.add_argument("--keep-going", action="store_true", help="do not stop at the first camera problem")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--delay", type=float, default=0.02, help="the bots' delay scale")
    ap.add_argument("--port", type=int, default=8772)
    sys.exit(asyncio.run(run(ap.parse_args())))


if __name__ == "__main__":
    main()
