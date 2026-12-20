"""Play a whole Flip 7 game in Chrome through the UI, and fail on any JS error, a broken layout or a stuck table.

uv run python scripts/flip7/ui_check.py [--players 4] [--size 1280x800] [--motion] [--headed] [--seed 7] [--shots]
                                         [--touch] [--rounds 3] [--tracker]

The human seat uses the real inputs: the Hit and Stay buttons, the buttons (or a click on a lane) that hand out a Freeze,
a Flip Three or a spare Second Chance, the score pad, the rule book and the chat drawer (closed until opened).
`--motion` plays with animations on (the bots' moves queue behind them); without it the browser asks for reduced motion.
At rest the table must show exactly the lines of the game; the table never changes size during the game.
`--rounds N` stops after N rounds (the default plays the whole game).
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
from flip7.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SEEN: set[str] = set()
VERBOSE = False

INFO = """
async () => {
  const src = document.querySelector("script[type=module]").src;
  const { S } = await import(new URL("state.js", src));
  const g = S.state?.game;
  return { seq: S.state?.seq ?? -1, moves: g?.moves ?? -1, busy: S.busyUntil - performance.now(), pending: S.ui.pending, queue: S.queue.length, anim: !!S.anim };
}
"""

LAYOUT = """
() => {
  const out = [];
  const doc = document.scrollingElement;
  if (doc.scrollWidth > doc.clientWidth + 2) out.push(`the page scrolls sideways (${doc.scrollWidth} > ${doc.clientWidth})`);
  if (doc.scrollHeight > doc.clientHeight + 2) out.push(`the page scrolls down (${doc.scrollHeight} > ${doc.clientHeight})`);
  for (const lane of document.querySelectorAll(".lane")) {
    const r = lane.getBoundingClientRect();
    if (r.width < 60 || r.height < 40) out.push(`a lane is tiny (${Math.round(r.width)}x${Math.round(r.height)})`);
    for (const c of lane.querySelectorAll(".line .card")) {
      const b = c.getBoundingClientRect();
      if (b.right > r.right + 3 || b.left < r.left - 3) { out.push(`a card sticks out of its lane sideways (seat ${lane.dataset.seat}, ${lane.querySelectorAll(".line .card").length} cards)`); break; }
      if (b.bottom > r.bottom + 3) { out.push("a card sticks out of its lane at the bottom"); break; }
    }
  }
  // The table never changes size during a game: the status bar, the board and the dock keep their height.
  const parts = ["#status", "#board", "#dock"].map((q) => document.querySelector(q));
  if (parts.every((el) => el && el.clientHeight > 0)) {
    const now = parts.map((el) => Math.round(el.getBoundingClientRect().height));
    window.__sizes = window.__sizes || now;
    if (now.some((v, i) => Math.abs(v - window.__sizes[i]) > 1)) out.push(`the table changed size: ${window.__sizes} -> ${now} (status, board, dock)`);
  }
  if (window.__corner) out.push(`a card flew to the corner of the page (${window.__corner} frames)`);
  const side = document.querySelector("#side");
  if (side && side.classList.contains("open") && !window.__chatOpened) out.push("the chat is open although nobody opened it");
  return out;
}
"""

# Every frame: a card in flight must never sit in the corner of the page (what a broken destination looks like).
WATCH = """
() => {
  window.__corner = 0;
  const f = () => {
    for (const el of document.querySelectorAll("#fx .flyer")) {
      const r = el.getBoundingClientRect();
      if (r.left < 3 && r.top < 3) window.__corner++;
    }
    requestAnimationFrame(f);
  };
  f();
}
"""

LINES = """() => [...document.querySelectorAll(".lane")].map((lane) => ({
  seat: +lane.dataset.seat,
  numbers: [...lane.querySelectorAll(".line-nums .card:not(.dup)")].map((c) => +c.dataset.card),
  mods: [...lane.querySelectorAll(".line-top .card")].map((c) => +c.dataset.card),
}))"""


async def click(page: Page, selector: str, what: str, nth: int = 0) -> bool:
    loc = page.locator(selector)
    if not await loc.count():
        return False
    if VERBOSE:
        print("  click", what, flush=True)
    try:
        await loc.nth(nth).click(force=True, timeout=3000)
    except Exception as e:
        print(f"click failed: {what} ({selector}): {str(e).splitlines()[0]}")
        return False
    SEEN.add(what)
    return True


async def layout(page: Page, errors: list[str]) -> None:
    found = await page.evaluate(LAYOUT)
    if found:  # a frame in the middle of an update does not count; a problem that stays does
        await page.wait_for_timeout(400)
        found = [x for x in await page.evaluate(LAYOUT) if x in found]
    for item in found:
        if item not in errors:
            errors.append(item)


async def wait_move(page: Page, seq: int, timeout: float = 30.0) -> bool:
    for _ in range(int(timeout / 0.1)):
        info = await page.evaluate(INFO)
        if info["seq"] != seq and not info["pending"]:
            return True
        await page.wait_for_timeout(100)
    return False


async def check_lines(page: Page, game, errors: list[str]) -> None:
    """At rest every lane shows exactly the cards of the game."""
    for _ in range(5):
        got = {x["seat"]: x for x in await page.evaluate(LINES)}
        bad = [
            s
            for s in range(game.n)
            if got[s]["numbers"] != game.numbers[s]
            or sorted(got[s]["mods"])
            != sorted(game.mods[s] + [c for c in (game.chance[s], game.freeze[s]) if c is not None])
        ]
        if not bad:
            SEEN.add("lanes match the game")
            return
        await page.wait_for_timeout(150)
    errors.append(f"the lanes of seats {bad} do not show the game (round {game.round}, move {game.moves})")


async def run(args: argparse.Namespace) -> int:
    global VERBOSE
    VERBOSE = args.verbose
    rng = random.Random(args.seed)
    room = Room("UICHK", delay_scale=args.delay, seed=args.seed)
    me = room.join(TOKEN, "Dima")
    for _ in range(args.players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "counter"})
    room.handle(me.id, {"type": "settings", "changes": {"bot_speed": "fast", "tracker": args.tracker}})
    errors: list[str] = []
    app = game_app("flip7", delay_scale=args.delay)
    w, h = (int(x) for x in args.size.split("x"))
    async with serving(app, room, args.port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME, headless=not args.headed)
        ctx = await browser.new_context(
            viewport={"width": w, "height": h},
            reduced_motion="no-preference" if args.motion else "reduce",
            has_touch=args.touch,
            is_mobile=args.touch,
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
        await page.goto(url)
        await page.evaluate(WATCH)
        await page.wait_for_selector(".lobby")
        await layout(page, errors)
        shots = Path("shots/flip7")
        if args.shots:
            shots.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=str(shots / "ui-lobby.png"))
        await click(page, ".btn.big", "start")
        await page.wait_for_selector(".lane .line", timeout=15000)
        await page.wait_for_timeout(1500)
        await click(page, '.icon-btn[title="Rule book"]', "rule book")
        await page.wait_for_selector(".modal.rules")
        await page.keyboard.press("Escape")
        await click(page, '.icon-btn[title="Score pad"]', "score pad")
        await page.wait_for_selector(".modal.pad")
        await page.keyboard.press("Escape")
        await click(page, '.icon-btn[title^="Chat"]', "chat")
        await page.wait_for_timeout(400)  # the drawer slides in
        await page.evaluate("() => (window.__chatOpened = true)")
        await click(page, ".side-head .icon-btn", "close chat")
        await page.wait_for_timeout(100)
        await page.evaluate("() => (window.__chatOpened = false)")
        game = room.game
        assert game is not None
        stuck = 0
        tracker_done = False
        for _step in range(40000):
            await layout(page, errors)
            if errors:
                break
            if room.status == "game_over" or (args.rounds and game.round > args.rounds):
                break
            seq0 = room.seq  # the server and the page must both be at this state, or the page is still catching up
            info = await page.evaluate(INFO)
            actors = game.actors() if room.status == "playing" else []
            if room.status == "playing" and not info["anim"] and not info["queue"] and info["seq"] == seq0 == room.seq:
                await check_lines(page, game, errors)
                if errors:
                    break
            mine = 0 in actors and not room._is_auto(0) and game.phase != "round_over"
            if not mine or info["busy"] > 0 or info["queue"] or info["anim"] or info["seq"] != seq0 or room.seq != seq0:
                await page.wait_for_timeout(120)
                stuck += 1
                if stuck > 600:
                    errors.append(f"the table is stuck (status {room.status}, phase {game.phase}, moves {game.moves})")
                    break
                continue
            stuck = 0
            before = seq0
            phase = game.phase
            if phase == "assign":
                if args.shots and not (shots / "ui-assign.png").exists():
                    await page.screenshot(path=str(shots / "ui-assign.png"))
                targets = [a["target"] for a in game.legal_actions(0)]
                pick = rng.choice(targets)
                if rng.random() < 0.5:
                    await click(page, f'.targets .btn[data-key="tg{pick}"]', "hand out with a button")
                else:
                    await click(page, f'.lane.target[data-seat="{pick}"]', "hand out by clicking a lane")
            else:
                if args.tracker and not tracker_done and game.round >= 2:
                    tracker_done = True
                    await click(page, '.status .btn[title^="The cards left"]', "cards left")
                    await page.wait_for_selector(".tracker")
                    if args.shots:
                        await page.screenshot(path=str(shots / "ui-tracker.png"))
                    await click(page, '.status .btn[title^="The cards left"]', "cards left off")
                line = len(game.numbers[0])
                stay = game.has_cards(0) and rng.random() < 0.15 * max(0, line - 1)
                if args.shots and game.round == 2 and line >= 3 and not (shots / "ui-play.png").exists():
                    await page.screenshot(path=str(shots / "ui-play.png"))
                await click(page, ".choices .stay" if stay else ".choices .hit", "stay" if stay else "hit")
            if not await wait_move(page, before):
                errors.append(f"the action did not reach the server (phase {phase}, seq {before})")
                Path("shots/flip7").mkdir(parents=True, exist_ok=True)
                await page.screenshot(path="shots/flip7/ui-fail.png")
                break
        if args.shots:
            await page.wait_for_timeout(2500)
            await page.screenshot(path=str(shots / "ui-end.png"))
        await layout(page, errors)
        await browser.close()
    print("exercised:", ", ".join(sorted(SEEN)))
    for e in errors:
        print("ERROR:", e)
    print(f"status {room.status}, round {game.round}, totals {game.totals}")
    return 1 if errors else 0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--players", type=int, default=4)
    ap.add_argument("--size", default="1280x800")
    ap.add_argument("--motion", action="store_true")
    ap.add_argument("--headed", action="store_true")
    ap.add_argument("--touch", action="store_true")
    ap.add_argument("--shots", action="store_true")
    ap.add_argument("--tracker", action="store_true")
    ap.add_argument("--verbose", action="store_true")
    ap.add_argument("--rounds", type=int, default=0, help="stop after this many rounds (0: the whole game)")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--delay", type=float, default=0.1, help="delay scale of the bots")
    ap.add_argument("--port", type=int, default=8784)
    args = ap.parse_args()
    sys.exit(asyncio.run(run(args)))


if __name__ == "__main__":
    main()
