"""Play a whole Duel for Middle-earth through the page in Chrome: a human clicks cards, regions and dialogs against a bot.

uv run python scripts/lotrduel/ui_check.py [--sauron] [--bot ranger] [--motion] [--shots] [--size 1440x900] [--games 1]

Fails on any JavaScript error, an unexpected page, or a table that stops moving. `--motion` keeps animations on
(by default the page runs with reduced motion, which skips flights so the check is quick); `--shots` saves screenshots
of every kind of screen it meets in shots/lotrduel/ui/.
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
from lotrduel.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PROMPT_BUTTONS = ".prompt-bd .token-pick, .prompt-bd .race-pick, .prompt-bd .choice, .prompt-bd .card-pick"


async def act_once(page: Page, rng: random.Random, seen: set[str], shots: Path | None) -> str | None:
    """One click for whatever the page is asking; returns what it did, or None when nothing is asked of us."""

    async def shot(name: str) -> None:
        if shots and name not in seen:
            seen.add(name)
            shots.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=str(shots / f"{name}.png"))

    if await page.locator(".over-bd .modal").count():
        return "over"
    buttons = page.locator(PROMPT_BUTTONS)
    if await buttons.count():
        kind = await page.evaluate("document.querySelector('.prompt-bd .modal h2').textContent")
        await shot(f"dialog-{kind.lower().replace(' ', '-')[:24]}")
        i = rng.randrange(await buttons.count())
        await buttons.nth(i).click()
        return f"dialog {kind}"
    sources = page.locator(".rgn.source:not(.target)")
    targets = page.locator(".rgn.target:not([disabled])")
    if await targets.count():
        await shot("map-target")
        await targets.nth(rng.randrange(await targets.count())).click()
        return "region"
    if await sources.count():
        await shot("map-source")
        await sources.nth(rng.randrange(await sources.count())).click()
        return "region source"
    open_items = page.locator("#pyramid .card.open, #tiles .tile.open")
    if await open_items.count() and await page.locator(".turnbar .tb-text", has_text="Your turn").count():
        await shot("turn")
        n = await open_items.count()
        # mostly cards; sometimes a Landmark tile when it can be afforded
        order = list(range(n))
        rng.shuffle(order)
        for i in order:
            await open_items.nth(i).click()  # the card or tile opens big in the middle of the screen, with its choices
            await page.wait_for_selector(".pick .pk-face")
            btns = page.locator(".pick .pk-actions .btn:not([disabled])", has_not_text="Close")
            if await btns.count():
                await shot("selected")
                labels = [await btns.nth(k).inner_text() for k in range(await btns.count())]
                playable = [k for k, label in enumerate(labels) if label.startswith(("Play", "Take"))]
                pick = rng.choice(playable) if playable and rng.random() < 0.8 else len(labels) - 1
                await btns.nth(pick).click()
                return f"turn: {labels[pick][:20]}"
            await page.keyboard.press("Escape")
            assert not await page.locator(".pick").count(), "Escape should close the big view"
        return "nothing playable?"
    return None


MOTION = {
    "flight": ".ghost-card",
    "float": ".float",
    "chapter": ".chapter-banner",
    "march": ".pw.ghost.fly",
    "clash": ".boom",
    "banner": ".toast-banner",
    "deal": ".slot.deal",
    "popup": ".pw.pop",
    "hop": ".fig.hop",
}


async def film(page: Page, shots: Path, taken: dict[str, int]) -> None:
    """With animations on: one picture of each kind of motion the moment it is on screen (twice at most)."""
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
    room.handle(me.id, {"type": "settings", "changes": {"sides": "fixed", "bot_speed": "fast"}})
    app = game_app("lotrduel", delay_scale=0.02)
    w, h = (int(x) for x in args.size.split("x"))
    shots = Path("shots/lotrduel/ui") if args.shots else None
    async with serving(app, room, 8772) as url, async_playwright() as pw:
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
        # the bots are small buttons in the players panel, offered only while a seat is free
        await page.wait_for_selector(f'.bot-add[data-key="bot-{args.bot}"]')
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=str(shots / "lobby-empty.png"))
        await page.click(f'.bot-add[data-key="bot-{args.bot}"]')
        await page.wait_for_selector("text=Begin the duel")
        assert await page.locator(".bot-add").count() == 0, "no bot buttons once both seats are taken"
        if args.sauron:
            await page.click("text=Swap seats")
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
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
        assert await page.locator("#side.open").count() == 0
        # somebody else writes: the drawer stays closed and its button shows an unread count of 1
        watcher = room.join("w" * 32, "Frodo fan")
        room.handle(watcher.id, {"type": "chat", "text": "good luck"})
        await page.wait_for_selector(".chat-btn .badge-dot")
        assert (await page.locator(".chat-btn .badge-dot").inner_text()).strip() == "1"
        assert await page.locator("#side.open").count() == 0, "a new message must not open the drawer"
        # a reaction from somebody else pops up big on this screen
        room.handle(watcher.id, {"type": "react", "emoji": "🎉"})
        await page.wait_for_selector(".reaction.big")
        if shots:
            await page.wait_for_timeout(450)
            await page.screenshot(path=str(shots / "reaction.png"))
        # my own reaction goes out through the drawer's emoji row
        await page.click(".chat-btn")
        await page.click("#side .reactions button >> nth=0")
        await page.click("#side .side-head .icon-btn")
        seen: set[str] = set()
        idle = 0
        steps = 0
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
            # Play again must clear the summary at once; then the supply of Alliance tokens opens from its chip
            await page.get_by_role("button", name="Play again").click()
            await page.wait_for_timeout(1200)
            if await page.locator(".over-bd .modal").count():
                errors.append("Play again left the game-over window open")
            await page.locator(".tk-pile").click()
            if await page.locator(".tks .tks-tok").count() != 18:
                errors.append("the token supply should list all 18 tokens")
            await page.keyboard.press("Escape")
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
    ap.add_argument("--sauron", action="store_true", help="the human plays Sauron")
    ap.add_argument("--bot", default="ranger")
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
