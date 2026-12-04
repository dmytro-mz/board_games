"""Play a whole game in Chrome through the UI against bots, and fail on any JS error or a stuck table.

uv run python scripts/cascadia/ui_check.py [--players 3] [--solo] [--size 1280x800] [--motion] [--headed] [--seed 7]
                                            [--shots]

The human seat uses every input path: taking a pair by its tile or its token, placing the tile on a spot and turning
it (keys, buttons, a click on the ghost), putting the token on a ringed tile or back in the bag, Esc to start over,
"Change pick" (the pair goes back to the middle and another is taken), the Nature Token menu (any tile + any token, wiping tokens), the free wipe of three equal tokens, switching to the
other boards, the score panel, the rule book, chat, and the final scores. `--motion` plays with animations on (the
bots' moves are queued behind them); without it the browser asks for reduced motion.

It also checks the layout all the way through: the lobby scrolls at the window's edge and has no gaps, the left rail
(the players) has one fixed width and never grows a horizontal scroll bar.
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
from cascadia.game.engine import Phase
from cascadia.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BOTS = ("ranger", "biologist", "forager")
SEEN: set[str] = set()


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


def boost(room: Room, rng: random.Random) -> None:
    """Now and then: a Nature Token, or three equal tokens, so those paths get used."""
    game = room.game
    if game is None or game.phase != Phase.SELECT or game.current != 0:
        return
    if rng.random() < 0.35:
        game.players[0].nature += 1
    if rng.random() < 0.2 and game.overpopulated() is None:
        animal = game.tokens[0]
        for i in (1, 2):
            if game.tokens[i] != animal and animal in game.bag:
                game.bag.remove(animal)
                game.bag.append(game.tokens[i])
                game.tokens[i] = animal
        if game.overpopulated() is None:  # not three: give it up
            pass
    room._emit({"kind": "presence"})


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
  for (const el of document.querySelectorAll(".setting.stack .label")) if (el.offsetHeight > 80) out.push(`a table rule leaves a gap (${el.offsetHeight}px)`);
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
  const free = el.contains(document.elementFromPoint(x, y)); // not under the zoom buttons or anything else
  return free && x > host.left + 8 && x < host.right - 8 && y > host.top + 8 && y < host.bottom - 8 ? i : -1;
}).filter((i) => i >= 0)
"""


async def inside(page: Page, selector: str) -> list[int]:
    """Indices of the board's elements (spots, targets) that are on screen: a player pans to reach the others."""
    return await page.evaluate(INSIDE, selector)


async def my_turn(page: Page) -> str | None:
    """'select', 'place' or None, from the dock."""
    if not await exists(page, "#dockin.mine"):
        return None
    if await exists(page, "#dock .step"):
        return "place"
    return "select"


async def select_turn(page: Page, rng: random.Random, room: Room) -> None:
    n_nature = room.game.players[0].nature if room.game else 0
    roll = rng.random()
    if roll < 0.12 and await exists(page, "#dock button:has-text('Wipe the 3')"):
        await click(page, "#dock button:has-text('Wipe the 3')", "wipe3")
        return
    if n_nature and roll < 0.3:
        await click(page, "#dock button:has-text('Nature Token')", "nature-menu")
        if rng.random() < 0.5:
            if await click(page, "#dock button:has-text('Any tile + any token')", "nature-any"):
                await click(page, ".m-tile.pickable", "nature-tile", nth=rng.randrange(4))
                await click(page, ".m-token.pickable", "nature-token", nth=rng.randrange(4))
                await click(page, "#dock button:has-text('Spend')", "nature-spend")
                return
        else:
            if await click(page, "#dock button:has-text('Wipe tokens')", "nature-wipe-mode"):
                for _ in range(rng.randrange(1, 4)):
                    await click(page, ".m-token.pickable", "wipe-token", nth=rng.randrange(4))
                await click(page, "#dock button:has-text('Spend')", "nature-wipe")
                return
        await click(page, "#dock button:has-text('Cancel')", "nature-cancel")
    slot = rng.randrange(4)
    if rng.random() < 0.5:
        await click(page, ".m-tile.live", "pick-tile", nth=slot)
    else:
        await click(page, ".m-token.live", "pick-token", nth=slot)


async def place_turn(page: Page, rng: random.Random) -> bool:
    """One placement; True when the move was confirmed and applied."""
    placed = False
    if rng.random() < 0.2 and await click(page, "#dock button:has-text('Change pick')", "change-pick"):
        try:  # the pair is back in the middle: four live pairs again, and the table asks for a pick
            await page.wait_for_function("document.querySelectorAll('.m-tile.live').length === 4", timeout=8000)
            await page.wait_for_selector("#dock .step", state="detached", timeout=4000)
        except Exception as e:
            raise AssertionError(f"Change pick did not give the pair back: {str(e)[:200]}") from None
        return False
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
        elif await inside(page, "#board .tile.ghost"):
            await page.locator("#board .tile.ghost").click(force=True, timeout=2000)
            SEEN.add("ghost-rotate")
    if rng.random() < 0.15:  # start over, then place again
        await page.keyboard.press("Escape")
        SEEN.add("escape")
        again = await inside(page, "#board .spot")
        if again:
            await spots.nth(again[0]).click(force=True)
    targets = page.locator("#board .target")
    near = await inside(page, "#board .target")
    if near and rng.random() < 0.85:
        await targets.nth(rng.choice(near)).locator("polygon").click(force=True)
        SEEN.add("token-target")
    elif not await exists(page, "#dock .step.done:nth-child(2)"):
        await click(page, "#dock button:has-text('To the bag')", "to-bag")
    if rng.random() < 0.1:  # look at another board and come back
        await click(page, ".pcard[data-seat='1']", "view-other")
        await click(page, ".pcard[data-seat='0']", "view-mine")
        await page.wait_for_timeout(60)
    confirm = page.locator("#dock button.primary:has-text('Place')")
    try:
        for _ in range(20):
            if await confirm.count() and await confirm.is_enabled(timeout=500):
                break
            await page.wait_for_timeout(50)
        if await confirm.count() and await confirm.is_enabled(timeout=500):
            await confirm.click(timeout=2000)
            SEEN.add("place")
            await page.wait_for_selector("#dock .step", state="detached", timeout=15000)
            placed = True
        elif rng.random() < 0.5:
            await page.keyboard.press("Enter")
    except Exception as e:  # the dock was replaced under us (a new state): look again next round
        print(f"place retry: {str(e)[:300]}")
    return placed


async def run(args: argparse.Namespace) -> int:
    rng = random.Random(args.seed)
    errors: list[str] = []
    room = Room("DEMO", delay_scale=args.delay, seed=args.seed)
    me = room.join(TOKEN, "Dima")
    if not args.solo:
        for key in BOTS[: args.players - 1]:
            room.handle(me.id, {"type": "add_bot", "bot": key})
    app = game_app("cascadia", delay_scale=args.delay)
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
        # the lobby: pick a scoring card, family card toggles, the rule book, chat
        await click(page, "button[data-card='bear-C']", "card-pick")
        await click(page, "button[data-card='hawk-random']", "card-random")
        if rng.random() < 0.3:
            await click(page, "button[data-family='true']", "family")
        await click(page, ".panel button:has-text('All A')", "all-a")
        await click(page, "button:has-text('Rule book')", "rules")
        await page.wait_for_selector(".rules-body")
        for tab in ("Scoring", "All cards", "How to play"):
            await click(page, f".tabs .tab:has-text('{tab}')", f"rules-{tab}")
        await page.keyboard.press("Escape")
        await click(page, "button[title='Chat & log']", "chat-open")
        await page.fill(".chat-form input", "hello bots")
        await page.press(".chat-form input", "Enter")
        await click(page, ".reactions button", "reaction")
        await click(page, "button[title='Chat & log']", "chat-close")
        await page.wait_for_timeout(400)  # the drawer takes 250 ms to slide away
        await click(page, "button:has-text('Start the')", "start")
        try:
            await page.wait_for_selector("#board .tile", timeout=8000)
        except Exception:
            Path("shots/cascadia/ui").mkdir(parents=True, exist_ok=True)
            await page.screenshot(path="shots/cascadia/ui/failure.png")
            print(
                "inputs so far:",
                sorted(SEEN),
                "| start buttons:",
                await page.locator("button:has-text('Start the')").count(),
            )
            raise
        stuck = 0
        turns = 0
        last = None
        shots = Path("shots/cascadia/ui")
        while not await exists(page, ".over-modal"):
            state = await my_turn(page)
            if state is None:
                await page.wait_for_timeout(120)
                stuck += 1
                if stuck > (1500 if args.motion else 600):
                    errors.append("stuck: nothing happened for a long time")
                    Path("shots/cascadia/ui").mkdir(parents=True, exist_ok=True)
                    await page.screenshot(path="shots/cascadia/ui/stuck.png")
                    break
                continue
            stuck = 0
            await layout(page, errors, widths)
            if any("auto-fit" in e for e in errors) and not args.keep_going:
                await page.screenshot(path="shots/cascadia/ui/autofit.png")
                print("last action:", last)
                break
            last = state
            if state == "select":
                if room.game is not None:
                    boost(room, rng)
                    await page.wait_for_timeout(80)
                await select_turn(page, rng, room)
            else:
                try:
                    turns += await place_turn(page, rng)
                except Exception:
                    Path("shots/cascadia/ui").mkdir(parents=True, exist_ok=True)
                    await page.screenshot(path="shots/cascadia/ui/failure.png")
                    raise
                if args.shots and turns in (1, 8, 15):
                    shots.mkdir(parents=True, exist_ok=True)
                    await page.screenshot(path=str(shots / f"turn{turns}.png"))
            await page.wait_for_timeout(120 if args.motion else 40)
            if rng.random() < 0.04:
                narrow = w <= 1180
                if narrow:
                    await click(page, "button[title^='Scoring cards']", "score-drawer")
                    await page.wait_for_timeout(350)
                if await click(page, ".scard", "card-detail"):
                    await page.wait_for_selector(".card-modal")
                    await page.keyboard.press("Escape")
                if narrow:
                    await click(page, ".close-score", "score-drawer-close")
                    await page.wait_for_timeout(350)
        if args.shots:
            shots.mkdir(parents=True, exist_ok=True)
            await page.wait_for_timeout(1500)
            await page.screenshot(path=str(shots / "over.png"))
        if len(widths) > 1:
            errors.append(f"the player cards changed width during the game: {sorted(widths)}")
        await click(page, ".over-modal button:has-text('Look at the boards')", "look")
        await click(page, "#dock button:has-text('Final scores')", "final-scores")
        await browser.close()
    for e in errors:
        print("ERROR", e)
    print(f"{turns} turns played by the human; inputs used: {', '.join(sorted(SEEN))}")
    return 1 if errors else 0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--players", type=int, default=3)
    ap.add_argument("--solo", action="store_true")
    ap.add_argument("--size", default="1280x800")
    ap.add_argument("--motion", action="store_true", help="play with animations on")
    ap.add_argument("--headed", action="store_true")
    ap.add_argument("--shots", action="store_true")
    ap.add_argument("--keep-going", action="store_true", help="do not stop at the first camera problem")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--delay", type=float, default=0.02, help="the bots' delay scale")
    ap.add_argument("--port", type=int, default=8771)
    sys.exit(asyncio.run(run(ap.parse_args())))


if __name__ == "__main__":
    main()
