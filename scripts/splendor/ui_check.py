"""Play a whole Splendor game in Chrome through the UI, and fail on any JS error, a stuck table or a card left invisible.

uv run python scripts/splendor/ui_check.py [--players 3] [--size 1280x800] [--motion] [--shots] [--seed 7]

The human seat uses the real inputs: a click on a bank pile (three gems, or one colour twice) and Take gems, a click on a
card and Buy or Reserve, a click on a deck, the tokens clicked to give back, a noble clicked, Esc and Enter, the rule book
and the chat drawer (closed until opened). `--motion` plays with animations on (the bots' moves queue behind them, and the
check asserts that no card stays hidden once the animations are over); without it the browser asks for reduced motion.
"""

from __future__ import annotations

import argparse
import asyncio
import random
import sys
import time
from pathlib import Path

from playwright.async_api import Page, async_playwright

from boardgames.testing import game_app
from splendor.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TOKEN = "e" * 32
PORT = 8794
SEEN: set[str] = set()

SNAP = """
async () => {
  const src = document.querySelector("script[type=module]").src;
  const { S } = await import(new URL("state.js", src));
  const st = S.state;
  const g = st?.game;
  return {
    status: st?.status, phase: g?.phase, round: g?.round, moves: g?.moves, me: g?.me, sel: S.ui.sel, gems: S.ui.gems,
    busy: Math.max(0, S.busyUntil - performance.now()), queued: S.queue.length, hold: S.hold.size,
    hidden: document.querySelectorAll(".held").length, over: !!document.querySelector(".over-modal"),
    market: g?.market, bank: g?.bank,
  };
}
"""

LAYOUT = """
() => {
  const out = [];
  const doc = document.scrollingElement;
  if (doc.scrollWidth > doc.clientWidth + 2) out.push(`the page scrolls sideways (${doc.scrollWidth} > ${doc.clientWidth})`);
  const body = document.querySelector("#stagebody");
  if (body) {
    const r = body.getBoundingClientRect();
    const narrow = window.innerWidth <= 900;
    for (const el of body.querySelectorAll(".card, .bpile, .noble")) {
      const b = el.getBoundingClientRect();
      if (b.width && (b.left < r.left - 2 || b.right > r.right + 2 || (!narrow && (b.top < r.top - 2 || b.bottom > r.bottom + 2))))
        { out.push("something sticks out of the table: " + el.className); break; }
    }
    const card = body.querySelector(".mslot .card");
    if (card && card.getBoundingClientRect().width < 50) out.push(`the cards are tiny (${Math.round(card.getBoundingClientRect().width)}px)`);
  }
  const mine = document.querySelector("#mine .pb");
  if (mine && mine.getBoundingClientRect().width < 240) out.push(`my place is narrow (${Math.round(mine.getBoundingClientRect().width)}px)`);
  const side = document.querySelector("#side");
  if (side && side.classList.contains("open") && !window.__chatOpened) out.push("the chat is open although nobody opened it");
  return out;
}
"""


async def snap(page: Page) -> dict:
    return await page.evaluate(SNAP)


async def click(page: Page, selector: str, what: str, nth: int = 0) -> bool:
    loc = page.locator(selector)
    if not await loc.count():
        return False
    try:
        await loc.nth(nth).click(force=True, timeout=3000)
    except Exception as e:
        print(f"click failed: {what} ({selector}): {str(e).splitlines()[0]}")
        return False
    SEEN.add(what)
    return True


async def my_move(page: Page, st: dict, rng: random.Random, shots: Path, n: int) -> bool:
    me = st["me"]
    legal = me["legal"]
    phase = st["phase"]
    if phase == "noble":
        if not (shots / "noble.png").exists():
            await page.screenshot(path=str(shots / "noble.png"))
        return await click(page, ".nobles .noble.can", "choose a noble", rng.randrange(len(legal)))
    if phase == "return":
        act = rng.choice(legal)
        for c, count in enumerate(act["tokens"]):
            for _ in range(count):
                if not await click(page, f".mine .tkslot[data-key='tk{c}'].can", "pick a token to give back"):
                    print("could not click a token to give back", c)
                    return False
                await page.wait_for_timeout(40)
        if n % 3 == 0:
            await page.screenshot(path=str(shots / "return.png"))
        await click(page, ".dock .btn:has-text('Give back')", "give back")
        return True
    kinds = {a["type"] for a in legal}
    buys = [a for a in legal if a["type"] == "buy"]
    pick = rng.random()
    if buys and pick < 0.6:
        a = rng.choice(buys)
        sel = (
            f".mslot[data-key='s{a['level']}{a['slot']}']"
            if a["from"] == "market"
            else f".mine .hslot:nth-child({a['index'] + 1})"
        )
        if not await click(page, sel, "pick a card to buy"):
            return False
        await page.wait_for_timeout(100)
        if n == 6:
            await page.screenshot(path=str(shots / "buy.png"))
        if rng.random() < 0.1:
            await page.keyboard.press("Escape")
            SEEN.add("escape")
            await page.wait_for_timeout(80)
            if (await snap(page))["sel"]:
                print("Escape did not drop the selected card")
                return False
            return True
        if rng.random() < 0.3:
            await page.keyboard.press("Enter")
            SEEN.add("enter to buy")
        else:
            await click(page, ".dock button[data-key='buy']", "buy")
        return True
    if "reserve" in kinds and pick < 0.7:
        a = rng.choice([x for x in legal if x["type"] == "reserve"])
        sel = (
            f".mslot[data-key='s{a['level']}{a['slot']}']"
            if a["from"] == "market"
            else f".deck[data-key='deck{a['level']}']"
        )
        if not await click(page, sel, "pick a card to reserve"):
            return False
        await page.wait_for_timeout(100)
        await click(page, ".dock button[data-key='reserve']", "reserve")
        return True
    takes = [a for a in legal if a["type"] in ("take3", "take2")]
    if not takes:
        return False
    a = rng.choice(takes)
    colors = [a["color"], a["color"]] if a["type"] == "take2" else a["colors"]
    for c in colors:
        if not await click(page, f".bpile[data-key='bk{c}'].can", "pick gems"):
            print("could not click the bank pile", c, a)
            return False
        await page.wait_for_timeout(40)
    snap_ = await snap(page)
    if sorted(snap_["gems"]) != sorted(colors):
        print("the gems were not picked", colors, snap_["gems"])
        await page.screenshot(path=str(shots / "not_picked.png"))
        return False
    if rng.random() < 0.15:
        await page.keyboard.press("Escape")
        SEEN.add("escape")
        await page.wait_for_timeout(80)
        if (await snap(page))["gems"]:
            print("Escape did not drop the gems")
            return False
        return True
    if n == 3:
        await page.screenshot(path=str(shots / "gems.png"))
    if rng.random() < 0.3:
        await page.keyboard.press("Enter")
        SEEN.add("enter to take")
    else:
        await click(page, ".dock button[data-key='take']", "take gems")
    return True


async def run(args: argparse.Namespace) -> int:
    import uvicorn

    app = game_app("splendor", delay_scale=1.0 if args.motion else 0.02)
    room = Room("DEMO", delay_scale=1.0 if args.motion else 0.02, seed=args.seed)
    me = room.join(TOKEN, "Dima")
    for _ in range(args.players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "merchant"})
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=PORT, log_level="warning"))
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.05)
    app.state.manager.adopt(room)
    shots = Path("shots/splendor/check")
    shots.mkdir(parents=True, exist_ok=True)
    errors: list[str] = []
    rng = random.Random(args.seed)
    w, h = (int(x) for x in args.size.split("x"))
    try:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(executable_path=CHROME)
            ctx = await browser.new_context(
                viewport={"width": w, "height": h}, reduced_motion="no-preference" if args.motion else "reduce"
            )
            page = await ctx.new_page()
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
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
            await page.goto(f"http://127.0.0.1:{PORT}/g/splendor/r/DEMO?me={TOKEN}")
            await page.wait_for_load_state("networkidle")
            await page.wait_for_selector(".lobby")
            await click(page, ".btn:has-text('Rule book')", "rule book")
            await page.wait_for_timeout(200)
            await page.keyboard.press("Escape")
            await click(page, ".btn.primary.big", "start")
            await page.wait_for_selector(".table")
            started = time.monotonic()
            moves = 0
            once: set[str] = set()
            last = (-1, "", -1)
            stuck_since = time.monotonic()
            while time.monotonic() - started < args.timeout:
                st = await snap(page)
                if st["over"] or st["status"] == "game_over":
                    break
                for item in await page.evaluate(LAYOUT):
                    if item not in errors:
                        errors.append(item)
                key = (st["moves"], st["phase"], st["round"])
                if key != last:
                    last, stuck_since = key, time.monotonic()
                elif time.monotonic() - stuck_since > (30 if args.motion else 12):
                    errors.append(f"stuck at {key}: {st}")
                    break
                if st["me"] and st["me"].get("my_turn") and st["busy"] < 50 and not st["queued"]:
                    if moves == 4 and "chat" not in once:
                        once.add("chat")
                        await click(page, ".icon-btn[title^='Chat']", "chat")
                        await page.evaluate("window.__chatOpened = true")
                        await page.wait_for_timeout(200)
                        await click(page, ".icon-btn[title='Close the chat']", "close chat")
                        await page.wait_for_timeout(400)  # the drawer slides out
                    if await my_move(page, st, rng, shots, moves):
                        moves += 1
                    await page.wait_for_timeout(60)
                    continue
                await page.wait_for_timeout(80 if not args.motion else 150)
                # once the animations are over nothing may stay invisible
                st2 = await snap(page)
                if st2["busy"] == 0 and not st2["queued"] and st2["hidden"]:
                    await page.wait_for_timeout(500)
                    st3 = await snap(page)
                    if st3["busy"] == 0 and not st3["queued"] and st3["hidden"] and st3["moves"] == st2["moves"]:
                        errors.append(f"{st3['hidden']} cards stay invisible after the animations: {st3['phase']}")
                        await page.screenshot(path=str(shots / "invisible.png"))
                        break
            st = await snap(page)
            if not (st["over"] or st["status"] == "game_over"):
                errors.append(f"the game did not finish: {st}")
            else:
                await page.wait_for_selector(".over-modal", timeout=8000)
                if args.shots:
                    await page.screenshot(path=str(shots / "over.png"))
                SEEN.add("final dialog")
                await click(page, ".over-modal .btn:has-text('Look at the boards')", "look at the boards")
                await page.wait_for_timeout(300)
                await click(page, ".dock .btn:has-text('Show results')", "show results")
            for item in await page.evaluate(LAYOUT):
                if item not in errors:
                    errors.append(item)
            await browser.close()
    finally:
        server.should_exit = True
        await task
    print(f"human moves: {moves}; used: {', '.join(sorted(SEEN))}")
    for e in errors:
        print("ERROR", e)
    print("OK" if not errors else "FAILED")
    return 1 if errors else 0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--players", type=int, default=2)
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--motion", action="store_true")
    ap.add_argument("--shots", action="store_true")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--timeout", type=float, default=300)
    sys.exit(asyncio.run(run(ap.parse_args())))


if __name__ == "__main__":
    main()
