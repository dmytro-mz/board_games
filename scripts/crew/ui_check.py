"""Play missions in Chrome through the UI against bots, and fail on any JS error or a stuck table.

uv run python scripts/crew/ui_check.py [--missions 1,6,10,14,17] [--players 4] [--size 1280x800] [--motion] [--headed]
                                        [--seed 7] [--attempts 2] [--shots]

The human seat uses every input path: dividing the tasks (one by one, freely, all to one, handing over, volunteering),
the distress signal and passing a card, sonar messages (also between tricks), predictions, ready, playing cards,
the double click on a card that would break a rule, the trick history, the rule book, chat, and what follows a
mission: the next mission after a win, a retry (same or new tasks) after a loss, back to the lobby. `--motion` plays
with animations on (bots' moves queue behind them); without it the browser asks for reduced motion.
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
from crew.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SEEN: set[str] = set()
SHOTS = Path("shots/crew/ui")


async def exists(page: Page, selector: str) -> bool:
    return await page.locator(selector).count() > 0


async def click(
    page: Page, selector: str, what: str, nth: int | None = None, rng: random.Random | None = None, left: bool = False
) -> bool:
    loc = page.locator(selector)
    n = await loc.count()
    if not n:
        return False
    i = nth if nth is not None else (rng.randrange(n) if rng else 0)
    try:
        # `left`: the visible strip of an overlapped card, as a player would aim
        await loc.nth(i).click(force=True, timeout=2500, position={"x": 6, "y": 40} if left else None)
    except Exception as e:
        print(f"click failed: {what} ({selector}): {str(e).splitlines()[0]}")
        return False
    SEEN.add(what)
    return True


LAYOUT = """
() => {
  const out = [];
  const w = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > w + 2) out.push(`the page scrolls sideways (${document.documentElement.scrollWidth} > ${w})`);
  const dock = document.querySelector("#dock");
  const hand = document.querySelector(".hand");
  if (dock && hand) {
    const r = dock.getBoundingClientRect();
    if (r.bottom > window.innerHeight + 2) out.push(`the dock leaves the window (${Math.round(r.bottom)} > ${window.innerHeight})`);
  }
  for (const el of document.querySelectorAll(".col")) {
    if (el.scrollWidth > el.clientWidth + 2) {
      const wide = [...el.querySelectorAll("*")].filter((c) => c.getBoundingClientRect().right > el.getBoundingClientRect().right + 1).map((c) => c.className || c.tagName);
      out.push(`a crew column scrolls sideways (${el.scrollWidth} > ${el.clientWidth}: ${wide.slice(0, 3).join(", ")})`);
    }
    const box = el.getBoundingClientRect();
    const lowest = Math.max(...[...el.children].map((c) => c.getBoundingClientRect().bottom));
    if (el.scrollHeight > el.clientHeight && lowest <= box.bottom - 2)  // a scrollbar although every child fits (a glow ring once did this)
      out.push(`a crew column has a scrollbar with nothing to scroll (${el.scrollHeight} > ${el.clientHeight})`);
  }
  return out;
}
"""


PROBE = """
() => {
  const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height)]; };
  const strip = document.querySelector("#mstrip .mstrip-in");
  const rows = strip ? new Set([...strip.children].map((c) => Math.round(c.getBoundingClientRect().top))).size : 0;
  const phase = document.querySelector("#stage")?.firstElementChild?.className || "";
  return { mstrip: r("#mstrip"), crew: r("#crew"), stage: r("#stage"), dock: r("#dock"), water: r(".table-water"), hand: r(".hand"), rows, phase };
}
"""
PROBES: dict[str, list[dict]] = {}


async def probe(page: Page, key: str) -> None:
    PROBES.setdefault(key, []).append(await page.evaluate(PROBE))


def probe_report(errors: list[str], tolerance: int = 2) -> None:
    """The table must not jump: a region keeps its place and size through a whole mission."""
    for key, samples in PROBES.items():
        for region in ("mstrip", "crew", "stage", "dock"):
            vals = [s[region] for s in samples if s.get(region)]
            if not vals:
                continue
            tops = [v[0] for v in vals]
            heights = [v[1] for v in vals]
            if max(tops) - min(tops) > tolerance or max(heights) - min(heights) > tolerance:
                errors.append(
                    f"{key}: #{region} moves, top {min(tops)}..{max(tops)}, height {min(heights)}..{max(heights)}"
                )
        rows = {s["rows"] for s in samples}
        if len(rows) > 1:
            errors.append(f"{key}: the mission strip changes between {sorted(rows)} rows")


async def layout(page: Page, errors: list[str]) -> None:
    for item in await page.evaluate(LAYOUT):
        if item not in errors:
            errors.append(item)


async def acting(page: Page, rng: random.Random, room: Room, step: int) -> bool:
    """One input for whatever the table asks from the human. False: nothing to do yet."""
    stage = "#stage"
    if await exists(page, f"{stage} .pool .task.pick"):  # taking tasks one by one
        if rng.random() < 0.15 and await click(page, f"{stage} button:has-text('Pass')", "pass-task"):
            return True
        return await click(page, f"{stage} .pool .task.pick", "take-task", rng=rng)
    if await exists(page, f"{stage} .pool .give-btn.c-coral"):  # free selection
        return await click(page, f"{stage} .pool .give-btn.c-coral", "give-task", nth=0)
    if (
        await exists(page, f"{stage} button:has-text('We agree')")
        and await page.locator(f"{stage} button:has-text('We agree')").first.is_enabled()
    ):
        return await click(page, f"{stage} button:has-text('We agree')", "agree")
    a = room.attempt
    if await exists(page, f"{stage} .btn.pick") and a is not None and 0 not in a.sel.votes:
        return await click(page, f"{stage} .btn.pick", "propose", nth=0)
    for label, what in (("I take all tasks", "keep"), ("I'll take them", "accept"), ("Yes, I volunteer", "volunteer")):
        if await exists(page, f'{stage} button:has-text("{label}")'):
            return await click(page, f'{stage} button:has-text("{label}")', what)
    if await exists(page, f"{stage} button:has-text('Hand to')") and rng.random() < 0.3:
        return await click(page, f"{stage} button:has-text('Hand to')", "hand-over", nth=0)
    if await exists(page, f"{stage} button:has-text('No')") and await exists(
        page, f"{stage} button:has-text('Yes, I volunteer')"
    ):
        return await click(page, f"{stage} button:has-text('No')", "decline")
    if await exists(page, f"{stage} .dopt"):  # the distress signal
        if a is not None and a.distress_votes.get(0) is None:
            choice = rng.choice(["No passing", "No passing", "Pass left", "Pass right"])
            return await click(page, f"{stage} .dopt:has-text('{choice}')", f"distress-{choice.split()[0].lower()}")
        return False
    passing = await exists(page, "#dock button:has-text('Choose a card')") or await exists(
        page, "#dock button:has-text('Pass to')"
    )
    if passing:
        if await exists(page, "#dock button:has-text('Choose a card')"):
            return await click(page, ".hand .hc.pickable", "pick-pass-card", rng=rng, left=True)
        return await click(page, "#dock button:has-text('Pass to')", "pass-card")
    if a is not None and a.phase == "prep":
        if await exists(page, f"{stage} .stepper .n:not(.on)") and await exists(page, "#dock button.big:disabled"):
            return await click(page, f"{stage} .stepper .n:not(.on)", "predict", rng=rng)
        if 0 not in a.ready:
            if rng.random() < 0.35 and await exists(page, "#dock button:has-text('Sonar message')"):
                await click(page, "#dock button:has-text('Sonar message')", "sonar-open")
                await page.wait_for_selector(".hand .hc.pickable", timeout=3000)
                return await click(page, ".hand .hc.pickable", "sonar-send", rng=rng, left=True)
            return await click(page, "#dock button:has-text('Ready')", "ready")
        return False
    if await exists(page, ".hand .hc.playable"):
        if rng.random() < 0.08 and await exists(page, "#dock button:has-text('Sonar message')"):
            await click(page, "#dock button:has-text('Sonar message')", "sonar-open-mid")
            if rng.random() < 0.5:
                return await click(page, "#dock button:has-text('Cancel')", "sonar-cancel")
            if await exists(page, ".hand .hc.pickable"):
                return await click(page, ".hand .hc.pickable", "sonar-send-mid", rng=rng, left=True)
        if rng.random() < 0.05:
            await click(page, "#dock button:has-text('No sonar from me')", "no-sonar")
        await click(page, ".hand .hc.playable", "play-card", rng=rng, left=True)
        # the risky card: the second click plays it
        if await exists(page, ".hand .hc.warn") and rng.random() < 0.5:
            SEEN.add("risk-warning")
            return await click(page, ".hand .hc.warn", "risk-confirm", left=True)
        return True
    return False


async def run(args: argparse.Namespace) -> int:
    rng = random.Random(args.seed)
    errors: list[str] = []
    missions = [int(x) for x in args.missions.split(",")]
    room = Room("DEMO", delay_scale=args.delay, seed=args.seed)
    me = room.join(TOKEN, "Dima")
    for i in range(args.players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "navigator" if i % 2 == 0 else "deckhand"})
    app = game_app("crew", delay_scale=args.delay)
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
        await page.goto(url)
        await page.wait_for_selector("#lobby")
        await layout(page, errors)
        await click(page, "button:has-text('Rules')", "rules")
        await page.wait_for_selector(".modal.rules")
        await page.keyboard.press("Escape")
        await page.wait_for_selector(".backdrop", state="detached", timeout=3000)
        await click(page, "button[title^='Chat & log']", "chat-open")
        await page.wait_for_timeout(400)
        await page.fill(".chat-form input", "hello crew")
        await page.press(".chat-form input", "Enter")
        await click(page, ".reactions button", "reaction")
        await click(page, "button[title^='Chat & log']", "chat-close")
        await page.wait_for_timeout(400)
        SHOTS.mkdir(parents=True, exist_ok=True)
        for number in missions:
            if not await exists(page, "#lobby"):
                raise AssertionError("not in the lobby between missions")
            print(f"mission {number}", flush=True)
            await click(page, f".mtile[data-mission='{number}']", "pick-mission")
            if rng.random() < 0.5:
                await click(page, ".timed-pick .seg button:nth-child(2)", "no-clock")
            elif await exists(page, ".timed-pick"):
                await click(page, ".timed-pick .seg button:nth-child(1)", "clock")
            await page.wait_for_timeout(120)
            if args.shots:
                await page.screenshot(path=str(SHOTS / f"lobby-{number}.png"))
            await click(page, "button:has-text('Dive: mission')", "start")
            await page.wait_for_selector("#table", timeout=8000)
            attempts = 0
            stuck = 0
            step = 0
            last_progress: tuple = ()
            while True:
                if await exists(page, ".over-modal"):
                    won = await exists(page, ".over-modal.won")
                    SEEN.add("mission-won" if won else "mission-lost")
                    if args.shots:
                        await page.screenshot(path=str(SHOTS / f"over-{number}-{'won' if won else 'lost'}.png"))
                    attempts += 1
                    if attempts == 1:  # put the summary aside, look at the table, bring it back
                        await click(page, ".over-modal button:has-text('Look at the table')", "look-at-table")
                        await page.wait_for_selector(".result-bar", timeout=3000)
                        assert not await exists(page, ".over-modal"), "the summary stayed open"
                        await click(page, ".result-bar button", "show-summary")
                        await page.wait_for_selector(".over-modal", timeout=3000)
                        assert await page.locator(".over-modal").count() == 1, "the summary opened twice"
                    if won:
                        if rng.random() < 0.5 and number < 32:
                            await click(page, ".over-modal button:has-text('Next mission')", "next-mission")
                            await page.wait_for_selector("#table", timeout=8000)
                            number += 1
                            attempts = 0
                            continue
                        await click(page, ".over-modal button:has-text('Back to the lobby')", "back-to-lobby")
                        break
                    if attempts >= args.attempts:
                        await click(page, ".over-modal button:has-text('Back to the lobby')", "back-to-lobby-lost")
                        break
                    which = rng.choice(["Try again", "Draw new tasks"])
                    if not await click(
                        page, f".over-modal button:has-text('{which}')", f"retry-{which.split()[0].lower()}"
                    ):
                        await click(page, ".over-modal button:has-text('Try again')", "retry-same")
                    await page.wait_for_timeout(200)
                    continue
                moved = await acting(page, rng, room, step)
                progress = (room.game_no, len(room.attempt.log) if room.attempt else -1, room.status)
                if moved and progress != last_progress:
                    stuck = 0
                    step += 1
                    last_progress = progress
                else:
                    stuck += 1
                    if stuck > (700 if args.motion else 400):
                        SHOTS.mkdir(parents=True, exist_ok=True)
                        await page.screenshot(path=str(SHOTS / "stuck.png"))
                        a = room.attempt
                        errors.append(
                            f"stuck in mission {number}: {a.phase if a else None} {a.waiting_for() if a else None}"
                        )
                        await browser.close()
                        return report(errors)
                await page.wait_for_timeout(60 if args.motion else 30)
                if await exists(page, "#table"):
                    await probe(page, f"mission {number} ({args.size})")
                if step % 12 == 0:
                    await layout(page, errors)
                if rng.random() < 0.02:
                    await click(page, "button[title='All tricks so far']", "history")
                    if await exists(page, ".modal.history"):
                        await page.keyboard.press("Escape")
            await page.wait_for_selector("#lobby", timeout=8000)
        await browser.close()
    return report(errors)


def report(errors: list[str]) -> int:
    probe_report(errors)
    print("inputs used:", ", ".join(sorted(SEEN)))
    for e in errors:
        print("ERROR", e)
    print("OK" if not errors else f"{len(errors)} problem(s)")
    return 1 if errors else 0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--missions", default="1,2,6,10,14,17")
    ap.add_argument("--players", type=int, default=4)
    ap.add_argument("--size", default="1280x800")
    ap.add_argument("--motion", action="store_true")
    ap.add_argument("--headed", action="store_true")
    ap.add_argument("--shots", action="store_true")
    ap.add_argument("--attempts", type=int, default=2, help="failed attempts before going back to the lobby")
    ap.add_argument("--delay", type=float, default=0.12, help="the server's bot delay scale")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--port", type=int, default=8772)
    sys.exit(asyncio.run(run(ap.parse_args())))


if __name__ == "__main__":
    main()
