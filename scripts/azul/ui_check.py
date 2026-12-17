"""Play a whole Azul game in Chrome through the UI, and fail on any JS error, a stuck table or a tile left invisible.

uv run python scripts/azul/ui_check.py [--players 3] [--free] [--size 1280x800] [--motion] [--shots] [--seed 7]

The human seat uses the real inputs: a click on a tile in a factory or the centre, a click on a lit pattern line (or the
floor line, or the 1–5 / F keys), Esc, the wall-space choice on the grey side, a look at another board, the rule book and
the chat drawer (closed until opened). `--motion` plays with animations on (the bots' moves queue behind them, and the
check asserts that no tile stays hidden once the animations are over); without it the browser asks for reduced motion.
"""

from __future__ import annotations

import argparse
import asyncio
import random
import sys
import time
from pathlib import Path

from playwright.async_api import Page, async_playwright

from azul.web.room import Room
from boardgames.testing import game_app

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TOKEN = "e" * 32
PORT = 8793
SEEN: set[str] = set()

SNAP = """
async () => {
  const src = document.querySelector("script[type=module]").src;
  const { S } = await import(new URL("state.js", src));
  const st = S.state;
  const g = st?.game;
  return {
    status: st?.status, phase: g?.phase, round: g?.round, moves: g?.moves, me: g?.me, sel: S.ui.sel,
    busy: Math.max(0, S.busyUntil - performance.now()), queued: S.queue.length, hold: S.hold.size,
    hidden: document.querySelectorAll(".tile.hold").length, over: !!document.querySelector(".over-modal"),
  };
}
"""

LAYOUT = """
() => {
  const out = [];
  const doc = document.scrollingElement;
  if (doc.scrollWidth > doc.clientWidth + 2) out.push(`the page scrolls sideways (${doc.scrollWidth} > ${doc.clientWidth})`);
  const offer = document.querySelector("#offer");
  if (offer) {
    const r = offer.getBoundingClientRect();
    if (r.width < 200 || r.height < 200) out.push(`the factories are tiny (${Math.round(r.width)}x${Math.round(r.height)})`);
    // every factory must be inside the offer area
    for (const f of offer.querySelectorAll(".fac")) {
      const b = f.getBoundingClientRect();
      if (b.left < r.left - 2 || b.right > r.right + 2 || b.top < r.top - 2 || b.bottom > r.bottom + 2) out.push("a factory display sticks out of the table");
    }
  }
  const mine = document.querySelector("#mine .board");
  if (mine) {
    const b = mine.getBoundingClientRect();
    if (b.width < 240) out.push(`my board is narrow (${Math.round(b.width)}px)`);
  }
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
    if me.get("choice"):
        if not (shots / "choice.png").exists():
            await page.screenshot(path=str(shots / "choice.png"))
        return await click(page, ".mine .cell.can", "choose a wall space", rng.randrange(len(me["choice"]["cols"])))
    legal = me["legal"]
    options = [(src, int(c), lines) for src, by in legal.items() for c, lines in by.items()]
    src, color, lines = rng.choice(options)
    sel = f".fac[data-fac='{src}'] .ftile.can .tc{color}" if src != "center" else f".cslot.can .tc{color}"
    if not await click(page, sel, "pick tiles"):
        print("could not click the tiles", src, color)
        return False
    await page.wait_for_timeout(120)
    snap_ = await snap(page)
    if not snap_["sel"]:
        print("the tiles were not selected", sel)
        if shots:
            await page.screenshot(path=str(shots / "not_selected.png"))
        return False
    if rng.random() < 0.1:
        await page.keyboard.press("Escape")
        SEEN.add("escape")
        await page.wait_for_timeout(80)
        if (await snap(page))["sel"]:
            print("Escape did not put the tiles back")
            return False
        return True  # try again on the next loop
    if n == 3:
        await page.screenshot(path=str(shots / "picked.png"))
    target = rng.choice([*lines, "floor"]) if rng.random() < 0.8 else (lines[0] if lines else "floor")
    if rng.random() < 0.3:
        await page.keyboard.press("f" if target == "floor" else str(target + 1))
        SEEN.add("keyboard")
    elif target == "floor":
        await click(page, ".mine .floor.can", "floor line")
    else:
        await click(page, f".mine .pl[data-line='{target}'].can", "pattern line")
    return True


async def run(args: argparse.Namespace) -> int:
    import uvicorn

    app = game_app("azul", delay_scale=1.0 if args.motion else 0.02)
    room = Room("DEMO", delay_scale=1.0 if args.motion else 0.02, seed=args.seed)
    me = room.join(TOKEN, "Dima")
    for _ in range(args.players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "mosaicist"})
    if args.free:
        room.handle(me.id, {"type": "settings", "changes": {"free_wall": True}})
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=PORT, log_level="warning"))
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.05)
    app.state.manager.adopt(room)
    shots = Path("shots/azul/check")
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
            await page.goto(f"http://127.0.0.1:{PORT}/g/azul/r/DEMO?me={TOKEN}")
            await page.wait_for_load_state("networkidle")
            await page.wait_for_selector(".lobby")
            await click(page, ".btn:has-text('Rule book')", "rule book")
            await page.wait_for_timeout(200)
            await page.keyboard.press("Escape")
            await click(
                page, ".switch[aria-label='Free wall']" if args.free else ".bot-add", "lobby control"
            ) if False else None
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
                    if moves == 2 and "look" not in once:
                        once.add("look")
                        await click(page, ".rail-item", "look at another board")
                        await page.wait_for_timeout(150)
                        await click(page, ".btn:has-text('Your board')", "back to my board")
                        await page.wait_for_timeout(150)
                    if moves == 4 and "chat" not in once:
                        once.add("chat")
                        await click(page, ".icon-btn[title^='Chat']", "chat")
                        window = await page.evaluate("window.__chatOpened = true")  # noqa: F841
                        await page.wait_for_timeout(200)
                        await click(page, ".icon-btn[title='Close the chat']", "close chat")
                        await page.wait_for_timeout(400)  # the drawer slides out
                    if await my_move(page, st, rng, shots, moves):
                        moves += 1
                    await page.wait_for_timeout(60)
                    continue
                if args.motion and st["busy"] < 30 and not st["queued"] and st["hidden"] and not st["me"]:
                    pass
                await page.wait_for_timeout(80 if not args.motion else 150)
                # once the animations are over nothing may stay invisible
                st2 = await snap(page)
                if st2["busy"] == 0 and not st2["queued"] and st2["hidden"]:
                    await page.wait_for_timeout(500)
                    st3 = await snap(page)
                    if (
                        st3["busy"] == 0
                        and not st3["queued"]
                        and st3["hidden"]
                        and st3["moves"] == st2["moves"]
                        and st3["phase"] == st2["phase"]
                    ):
                        errors.append(f"{st3['hidden']} tiles stay invisible after the animations: {st3}")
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
    ap.add_argument("--free", action="store_true")
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--motion", action="store_true")
    ap.add_argument("--shots", action="store_true")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--timeout", type=float, default=240)
    sys.exit(asyncio.run(run(ap.parse_args())))


if __name__ == "__main__":
    main()
