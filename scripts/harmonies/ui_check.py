"""Play a whole game in Chrome through the UI against bots, and fail on any JS error or a stuck table.

uv run python scripts/harmonies/ui_check.py [--players 3] [--solo] [--board B] [--spirits] [--size 1280x800] [--motion]
                                             [--headed] [--seed 7] [--shots]

The human seat uses every input path: a pile of the central board, choosing a token in the hand, a ringed space,
"Undo" (every action back to the start of the turn), looking at an Animal card before taking it, the glowing cubes that settle an animal, the Nature's Spirit choice, "End turn", the
other players' boards, the score pad (and its rows lighting up the board), the rule book, the chat drawer (closed
until opened) and the final scores. `--motion` plays with animations on (the bots' moves queue behind them); without
it the browser asks for reduced motion.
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
from harmonies.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BOTS = ("naturalist", "gardener", "sprout")
SEEN: set[str] = set()
VERBOSE = False


async def exists(page: Page, selector: str) -> bool:
    return await page.locator(selector).count() > 0


async def click(page: Page, selector: str, what: str, nth: int | None = None, rng: random.Random | None = None) -> bool:
    loc = page.locator(selector)
    n = await loc.count()
    if not n:
        return False
    if VERBOSE:
        print("  click", what, flush=True)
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
  const lobby = document.querySelector(".lobby");
  const main = document.querySelector("main.main");
  if (lobby && main && lobby.offsetWidth !== main.offsetWidth) out.push(`the lobby scrolls inside a column (${lobby.offsetWidth} of ${main.offsetWidth})`);
  const side = document.querySelector("#side");
  if (side && side.classList.contains("open") && !window.__chatOpened) out.push("the chat is open although nobody opened it");
  const doc = document.scrollingElement;
  if (doc.scrollWidth > doc.clientWidth + 2) out.push(`the page scrolls sideways (${doc.scrollWidth} > ${doc.clientWidth})`);
  const board = document.querySelector("#board .board-svg");
  if (board) {
    const b = board.getBoundingClientRect(), host = document.querySelector("#board").getBoundingClientRect();
    if (b.width < 120 || b.height < 120) out.push(`the board is tiny (${Math.round(b.width)}x${Math.round(b.height)})`);
    if (b.left < host.left - 4 || b.right > host.right + 4 || b.top < host.top - 4 || b.bottom > host.bottom + 4) out.push("the board spills out of its frame");
  }
  return out;
}
"""


async def layout(page: Page, errors: list[str]) -> None:
    for item in await page.evaluate(LAYOUT):
        if item not in errors:
            errors.append(item)


async def my_turn(page: Page) -> bool:
    return await exists(page, ".dock-in.mine")


async def pick_card(page: Page, rng: random.Random, name: str, confirm: str, undo_budget: list[int]) -> None:
    """Choosing an Animal card: its details open first and only the button there takes it (or backs out / undoes)."""
    if not await exists(page, ".row-slot .acard.pickable"):
        return  # four cards already: none may be taken
    for attempt in range(3):  # the row may be redrawn under the click (a refill is still flying in)
        await page.wait_for_timeout(300)
        await click(page, ".row-slot .acard.pickable", f"{name}: look at the card", rng=rng)
        try:
            await page.wait_for_selector(".card-modal", timeout=1500)
            break
        except Exception:
            if attempt == 2:
                raise
    if rng.random() < 0.2:
        await click(page, ".card-modal button:has-text('Not this one')", "back out of a card")
        await page.wait_for_timeout(200)
        return
    await click(page, f".card-modal button:has-text('{confirm}')", name)
    await page.wait_for_timeout(300)
    if undo_budget[0] > 0 and rng.random() < 0.25 and await exists(page, "button:has-text('Undo')"):
        undo_budget[0] -= 1
        await click(page, "button:has-text('Undo')", "undo the card")
        await page.wait_for_timeout(300)


async def play_turn(page: Page, rng: random.Random, undo_budget: list[int]) -> None:
    """One human turn through the UI."""
    for _ in range(40):
        if not await my_turn(page):
            return
        if await exists(page, ".spirit-modal"):
            await click(page, ".spirit-opt .btn.primary", "choose a Spirit", nth=rng.randrange(2))
            await page.wait_for_timeout(250)
            continue
        if await exists(page, ".pile.live"):
            if rng.random() < 0.2:
                # cards may be taken before the tokens
                await pick_card(page, rng, "take a card first", "Take this card", undo_budget)
            await click(page, ".pile.live", "take a pile", rng=rng)
            await page.wait_for_timeout(250)
            if undo_budget[0] > 0 and rng.random() < 0.15 and await exists(page, "button:has-text('Undo')"):
                undo_budget[0] -= 1
                await click(page, "button:has-text('Undo')", "undo the take")
                await page.wait_for_timeout(300)
            continue
        if await exists(page, ".hand-tk:not([disabled])"):
            tokens = page.locator(".hand-tk:not([disabled])")
            n = await tokens.count()
            if n > 1 and rng.random() < 0.4:
                await click(page, ".hand-tk:not([disabled])", "choose a token", nth=rng.randrange(n))
            cells = page.locator(".board-svg .hit.live")
            if await cells.count() == 0:
                if await exists(page, "text=Set it aside"):
                    await click(page, "button:has-text('Set it aside')", "set a token aside")
                    await page.wait_for_timeout(200)
                    continue
                print("no cell to place on")
                return
            m = await cells.count()
            if rng.random() < 0.15:
                await cells.nth(rng.randrange(m)).hover()
                SEEN.add("hover a cell")
            await click(page, ".board-svg .hit.live", "place a token", rng=rng)
            await page.wait_for_timeout(250)
            if undo_budget[0] > 0 and rng.random() < 0.25 and await exists(page, "button:has-text('Undo')"):
                undo_budget[0] -= 1
                await click(page, "button:has-text('Undo')", "undo")
                await page.wait_for_timeout(250)
            continue
        # tokens placed: settle animals, maybe take a card, then end the turn
        if await exists(page, ".board-svg .chip"):
            await click(page, ".board-svg .chip", "settle an animal", rng=rng)
            await page.wait_for_timeout(300)
            continue
        if await exists(page, ".row-slot .acard.pickable") and rng.random() < 0.8:
            await pick_card(page, rng, "take a card", "Take this card", undo_budget)
            continue
        if await exists(page, "button:has-text('Swap a card')") and rng.random() < 0.5:
            await click(page, "button:has-text('Swap a card')", "swap mode")
            await pick_card(page, rng, "swap a card", "Swap this card", undo_budget)
            continue
        if await exists(page, "button:has-text('End turn'):not([disabled])"):
            await click(page, "button:has-text('End turn')", "end turn")
            await page.wait_for_timeout(300)
            return
        await page.wait_for_timeout(200)


async def run(args: argparse.Namespace) -> int:
    rng = random.Random(args.seed)
    n = 1 if args.solo else args.players
    room = Room("DEMO", delay_scale=0.12 if not args.motion else 0.6, seed=args.seed)
    me = room.join(TOKEN, "Dima")
    for key in BOTS[: n - 1]:
        room.handle(me.id, {"type": "add_bot", "bot": key})
    room.handle(me.id, {"type": "settings", "changes": {"bot_speed": "fast"}})
    app = game_app("harmonies", delay_scale=room.delay_scale)
    errors: list[str] = []
    async with serving(app, room, args.port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME, headless=not args.headed)
        w, h = (int(x) for x in args.size.split("x"))
        page = await browser.new_page(
            viewport={"width": w, "height": h}, reduced_motion="no-preference" if args.motion else "reduce"
        )
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))

        def console(m: ConsoleMessage) -> None:
            if m.type == "error" and "Failed to load resource" not in m.text:
                errors.append(f"console: {m.text}")

        page.on("console", console)
        page.on(
            "response",
            lambda r: (
                errors.append(f"http {r.status}: {r.url}")
                if r.status >= 400 and not r.url.endswith("favicon.ico")
                else None
            ),
        )
        await page.goto(url)
        await page.wait_for_selector("#lobby")
        await layout(page, errors)
        # the lobby: board A is chosen, the Spirits are off, the chat is closed
        if "on" not in (await page.get_attribute(".board-choice[data-board='A']", "class") or ""):
            errors.append("board A is not the default")
        if await exists(page, ".switch.on"):
            errors.append("the Nature's Spirit cards are on by default")
        SEEN.add("lobby")
        if args.board == "B":
            await click(page, ".board-choice[data-board='B']", "choose board B")
            await page.wait_for_timeout(200)
        if args.spirits:
            await click(page, ".switch", "turn on the Spirits")
            await page.wait_for_selector(".spirit-peek")
            await click(page, ".spirit-peek .acard", "look at a Spirit")
            await page.wait_for_selector(".card-modal")
            await page.keyboard.press("Escape")
        await click(page, "button:has-text('Rule book')", "rule book")
        await page.wait_for_selector(".rules")
        for tab in ("Animals", "Nature's Spirits", "How to play"):
            await click(page, f'.tab:has-text("{tab}")', f"rules: {tab}")
        await click(page, ".card-grid .acard", "rules: card")
        await page.keyboard.press("Escape")
        await page.keyboard.press("Escape")
        await layout(page, errors)
        await click(page, "button:has-text('Start the')", "start")
        await page.wait_for_selector(".table")
        if args.shots:
            Path("shots/harmonies").mkdir(parents=True, exist_ok=True)

        undo_budget = [4]
        stuck = 0
        last = ""
        for i in range(4000):
            if i % 40 == 0:
                print(
                    f"step {i}: {(await page.evaluate("() => document.querySelector('#dock')?.innerText || ''")).replace(chr(10), ' | ')[:110]}",
                    flush=True,
                )
            if await exists(page, ".over-modal"):
                break
            if await my_turn(page) or await exists(page, ".spirit-modal"):
                await play_turn(page, rng, undo_budget)
                stuck = 0
            else:
                await page.wait_for_timeout(120)
                snap = await page.evaluate("() => document.querySelector('#dock')?.innerText || ''")
                stuck = stuck + 1 if snap == last else 0
                last = snap
            if i % 25 == 0:
                await layout(page, errors)
                if i % 50 == 0:
                    # look at the other boards, the score pad and the chat
                    if await exists(page, ".pcard"):
                        k = rng.randrange(await page.locator(".pcard").count())
                        await click(page, ".pcard", "look at another board", nth=k)
                        await page.wait_for_timeout(150)
                        await click(page, ".pcard", "back to my board", nth=0)
                    await click(page, ".score-btn", "score pad")
                    await page.wait_for_selector("#scorepanel.open", timeout=2000)
                    await page.wait_for_timeout(450)
                    await click(page, "#scorepanel tr.pick", "score pad row", rng=rng)
                    await click(page, ".close-score", "close the score pad")
                    if i == 50:
                        await click(page, ".chat-btn", "open the chat")
                        await page.evaluate("() => (window.__chatOpened = true)")
                        await page.wait_for_timeout(500)
                        await page.fill("#side input.text", "hello")
                        await page.keyboard.press("Enter")
                        await click(page, ".side-head .icon-btn", "close the chat")
                        await page.wait_for_timeout(400)
                        await page.evaluate("() => (window.__chatOpened = false)")
                    if args.shots and i == 100:
                        await page.screenshot(path="shots/harmonies/ui-mid.png")
            if stuck > 400:
                errors.append("the table is stuck: " + last.replace("\n", " | "))
                await page.screenshot(path="shots/harmonies/ui-stuck.png")
                break
        else:
            errors.append("the game did not finish")
        if await exists(page, ".over-modal"):
            SEEN.add("final scores")
            await page.wait_for_timeout(1500)
            if args.shots:
                await page.screenshot(path="shots/harmonies/ui-over.png")
            await click(page, ".over-modal .btn.ghost", "look at the boards")
            await page.wait_for_timeout(300)
            await layout(page, errors)
            if args.shots:
                await page.screenshot(path="shots/harmonies/ui-over-board.png")
        await browser.close()
    print("exercised:", ", ".join(sorted(SEEN)))
    for e in errors:
        print("ERROR:", e)
    print("OK" if not errors else f"{len(errors)} problem(s)")
    return 1 if errors else 0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--players", type=int, default=3)
    ap.add_argument("--solo", action="store_true")
    ap.add_argument("--board", default="A", choices=["A", "B"])
    ap.add_argument("--spirits", action="store_true")
    ap.add_argument("--size", default="1280x800")
    ap.add_argument("--motion", action="store_true")
    ap.add_argument("--headed", action="store_true")
    ap.add_argument("--shots", action="store_true")
    ap.add_argument("--verbose", action="store_true")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--port", type=int, default=8777)
    args = ap.parse_args()
    global VERBOSE
    VERBOSE = args.verbose
    sys.exit(asyncio.run(run(args)))


if __name__ == "__main__":
    main()
