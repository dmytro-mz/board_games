"""Play a whole 7 Wonders Duel through the page in Chrome: a human drafts Wonders, clicks cards and dialogs against a bot.

uv run python scripts/wondersduel/ui_check.py [--second] [--bot vizier] [--motion] [--shots] [--size 1440x900] [--games 1]

Fails on any JavaScript error, an unexpected page, or a table that stops moving. `--motion` keeps animations on (by
default the page runs with reduced motion, which skips flights so the check is quick); `--shots` saves screenshots of
every kind of screen it meets in shots/wondersduel/ui/.
"""

from __future__ import annotations

import argparse
import asyncio
import random
import sys
from pathlib import Path

from playwright.async_api import Page, async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import TOKEN, serving

from boardgames.testing import game_app
from wondersduel.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PROMPT_BUTTONS = ".prompt-bd .tok-pick, .prompt-bd .card-pick, .prompt-bd [data-choice]"


async def act_once(page: Page, rng: random.Random, seen: set[str], shots: Path | None) -> str | None:
    """One click for whatever the page is asking; returns what it did, or None when nothing is asked of us."""

    async def shot(name: str) -> None:
        if shots and name not in seen:
            seen.add(name)
            shots.mkdir(parents=True, exist_ok=True)
            await page.wait_for_timeout(500)  # let dialogs finish fading in
            await page.screenshot(path=str(shots / f"{name}.png"))

    if await page.locator(".over-bd .modal").count():
        return "over"
    buttons = page.locator(PROMPT_BUTTONS)
    if await buttons.count():
        kind = await page.evaluate("document.querySelector('.prompt-bd .modal h2').textContent")
        await shot(f"dialog-{kind.lower().replace(' ', '-')[:24]}")
        await buttons.nth(rng.randrange(await buttons.count())).click()
        return f"dialog {kind}"
    offers = page.locator(".offer-card.pickable")
    if await offers.count():
        await shot("draft")
        pick = offers.nth(rng.randrange(await offers.count()))
        if rng.random() < 0.5:  # read the Wonder first, then take it from its description
            await pick.locator(".offer-face").click()
            await page.locator(".pick-bd .btn.primary").click()
            return "draft (from the description)"
        await pick.locator(".offer-choose").click()
        return "draft"
    open_slots = page.locator(".slot.open")
    if await open_slots.count():
        await shot("turn")
        order = list(range(await open_slots.count()))
        rng.shuffle(order)
        for i in order:
            await open_slots.nth(i).click()  # the card opens big in the middle of the screen, with its choices
            await page.wait_for_selector(".pick .pk-face")
            await shot("selected")
            build = page.locator(".pick .pk-actions .btn.primary:not([disabled])")
            wonders = page.locator(".pick .wonder-pick:not([disabled])")
            discard = page.locator(".pick .pk-actions .btn", has_text="Discard")
            roll = rng.random()
            if await build.count() and roll < 0.7:
                await build.click()
                return "turn: build"
            if await wonders.count() and roll < 0.9:
                await wonders.nth(rng.randrange(await wonders.count())).click()
                return "turn: wonder"
            if await discard.count():
                await discard.click()
                return "turn: discard"
            await page.keyboard.press("Escape")
        return "nothing playable?"
    return None


MOTION = {"flight": "body > .card", "float": ".float", "age": ".age-banner"}


async def film(page: Page, shots: Path, taken: dict[str, int]) -> None:
    for name, selector in MOTION.items():
        if taken.get(name, 0) < 2 and await page.locator(selector).count():
            taken[name] = taken.get(name, 0) + 1
            shots.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=str(shots / f"motion-{name}-{taken[name]}.png"))


async def play(args: argparse.Namespace, seed: int) -> int:
    rng = random.Random(seed)
    errors: list[str] = []
    room = Room("DEMO", delay_scale=0.02, seed=seed)
    me = room.join(TOKEN, "Dima")
    room.handle(me.id, {"type": "settings", "changes": {"first": "fixed", "bot_speed": "fast"}})
    app = game_app("wondersduel", delay_scale=0.02)
    w, h = (int(x) for x in args.size.split("x"))
    shots = Path("shots/wondersduel/ui") if args.shots else None
    async with serving(app, room, 8782) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(
            viewport={"width": w, "height": h}, reduced_motion="no-preference" if args.motion else "reduce"
        )
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e} {getattr(e, 'stack', '')}"))
        page.on(
            "console",
            lambda m: (
                errors.append(f"console: {m.text}")
                if m.type == "error" and "Failed to load resource" not in m.text
                else None
            ),
        )
        page.on(
            "response",
            lambda r: (
                errors.append(f"http {r.status}: {r.url}")
                if r.status >= 400 and not r.url.endswith("favicon.ico")
                else None
            ),
        )
        await page.goto(url)
        await page.wait_for_selector(f'.bot-add[data-key="bot-{args.bot}"]')
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=str(shots / "lobby-empty.png"))
        await page.click(f'.bot-add[data-key="bot-{args.bot}"]')
        await page.wait_for_selector("text=Begin the duel")
        assert await page.locator(".bot-add").count() == 0, "no bot buttons once both seats are taken"
        if args.second:
            await page.click("text=Swap seats")
        if shots:
            await page.screenshot(path=str(shots / "lobby.png"))
        await page.click("text=Begin the duel")
        # the log, the chat and the emoji are one drawer, closed by default and opened by the 💬 button
        await page.wait_for_selector(".chat-btn")
        assert await page.locator("#side.open").count() == 0, "the chat & log drawer must be closed by default"
        await page.click(".chat-btn")
        await page.wait_for_selector("#side.open .reactions button")
        await page.fill(".chat-form input", "hello from the check")
        await page.press(".chat-form input", "Enter")
        await page.wait_for_selector("#feed .entry.chat")
        assert await page.locator("#feed .entry.log").count() > 0, "the log shares the drawer with the chat"
        if shots:
            await page.wait_for_timeout(350)
            await page.screenshot(path=str(shots / "drawer.png"))
        await page.click("#side .side-head .icon-btn")
        watcher = room.join("w" * 32, "Pharaoh fan")
        room.handle(watcher.id, {"type": "chat", "text": "good luck"})
        await page.wait_for_selector(".chat-btn .badge-dot")
        assert (await page.locator(".chat-btn .badge-dot").inner_text()).strip() == "1"
        assert await page.locator("#side.open").count() == 0, "a new message must not open the drawer"
        room.handle(watcher.id, {"type": "react", "emoji": "🎉"})
        await page.wait_for_selector(".reaction.big")
        seen: set[str] = set()
        idle = steps = 0
        kinds: dict[str, int] = {}
        taken: dict[str, int] = {}
        while steps < args.max_steps and idle < 400 and not errors:
            if shots and args.motion:
                await film(page, shots, taken)
            what = await act_once(page, rng, seen, shots)
            if what == "over":
                break
            if what is None:
                idle += 1
                await page.wait_for_timeout(40)
            else:
                idle = 0
                steps += 1
                if args.verbose:
                    print("  click:", what)
                kinds[what.split(":")[0]] = kinds.get(what.split(":")[0], 0) + 1
                await page.wait_for_timeout(30)
        if shots:
            await page.wait_for_timeout(800)
            await page.screenshot(path=str(shots / "over.png"))
        over = await page.locator(".over-bd .modal").count()
        title = await page.locator(".over-bd h2").inner_text() if over else "-"
        reason = await page.locator(".over-bd .sub").inner_text() if over else "-"
        if over and not errors:
            await page.get_by_role("button", name="Look at the table").click()
            await page.locator("#discard-btn").click()  # the discard pile is open to everybody
            await page.wait_for_selector(".discard-view")
            await page.keyboard.press("Escape")
            await page.click("#show-result")
            await page.get_by_role("button", name="Play again").click()
            await page.wait_for_timeout(1200)
            if await page.locator(".over-bd .modal").count():
                errors.append("Play again left the game-over window open")
        await browser.close()
    status = "ok" if over and not errors else "FAILED"
    print(f"seed {seed}: {status} · {steps} clicks · {title}: {reason} · {kinds}")
    for e in errors[:8]:
        print("  ", e)
    if not over and not errors:
        print("   the table stopped moving")
    return 0 if status == "ok" else 1


async def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--second", action="store_true", help="the human plays second")
    ap.add_argument("--bot", default="vizier")
    ap.add_argument("--motion", action="store_true")
    ap.add_argument("--shots", action="store_true")
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--games", type=int, default=1)
    ap.add_argument("--max-steps", type=int, default=2500)
    ap.add_argument("--verbose", action="store_true")
    args = ap.parse_args()
    return max([await play(args, seed) for seed in range(1, args.games + 1)])


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
