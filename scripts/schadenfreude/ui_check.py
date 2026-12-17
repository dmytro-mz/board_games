"""Play a whole Schadenfreude game in Chrome through the UI, and fail on any JS error or a stuck table.

uv run python scripts/schadenfreude/ui_check.py [--players 4] [--size 1280x800] [--motion] [--headed] [--seed 7] [--shots]
                                                 [--touch] [--rounds 3]

The human seat uses the real inputs: clicking a card to play it (or, with --touch, tapping twice), a refused click on a
card that does not follow suit, the score pad, the rule book, the cards-gone helper and the chat drawer (closed until
opened). `--motion` plays with animations on (the bots' moves queue behind them);
without it the browser asks for reduced motion. `--rounds N` stops after N rounds (the default plays the whole game).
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
from schadenfreude.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SEEN: set[str] = set()
VERBOSE = False

INFO = """
async () => {
  const src = document.querySelector("script[type=module]").src;
  const { S } = await import(new URL("state.js", src));
  const g = S.state?.game;
  return { seq: S.state?.seq ?? -1, moves: g?.moves ?? -1, busy: S.busyUntil - performance.now(), pending: S.ui.pending, queue: S.queue.length, stage: S.stage.trick.length, hold: !!S.stage.hold };
}
"""

LAYOUT = """
() => {
  const out = [];
  const doc = document.scrollingElement;
  if (doc.scrollWidth > doc.clientWidth + 2) out.push(`the page scrolls sideways (${doc.scrollWidth} > ${doc.clientWidth})`);
  const felt = document.querySelector("#felt");
  if (felt) {
    const f = felt.getBoundingClientRect();
    if (f.width < 200 || f.height < 150) out.push(`the felt is tiny (${Math.round(f.width)}x${Math.round(f.height)})`);
    for (const p of document.querySelectorAll(".seat .plate")) {
      const r = p.getBoundingClientRect();
      if (r.left < f.left - 6 || r.right > f.right + 6 || r.top < f.top - 40 || r.bottom > f.bottom + 40) out.push("a player's plate is outside the table");
    }
  }
  // The table never changes size during a game: the status bar, the felt, the dock and the hand keep their height.
  const board = document.querySelector("#tower")?.offsetParent ? "#tower" : "#track"; // the tower on a wide screen, the strip on a narrow one
  const parts = ["#status", board, "#felt", "#dock", "#handbox"].map((q) => document.querySelector(q));
  if (parts.every((el) => el && el.clientHeight > 0) && document.querySelector("#status .st-chips")) {
    const now = parts.map((el) => Math.round(el.getBoundingClientRect().height));
    window.__sizes = window.__sizes || now;
    if (now.some((v, i) => Math.abs(v - window.__sizes[i]) > 1)) out.push(`the table changed size: ${window.__sizes} -> ${now} (status, board, felt, dock, hand)`);
  }
  const hand = document.querySelector("#handbox");
  if (hand) {
    const r = hand.getBoundingClientRect();
    for (const c of hand.querySelectorAll(".card")) {
      const b = c.getBoundingClientRect();
      if (b.left < r.left - 4 || b.right > r.right + 4) { out.push("a hand card sticks out of the hand"); break; }
    }
  }
  const track = document.querySelector("#track");
  if (track?.offsetParent) {
    const t = track.getBoundingClientRect();
    for (const m of track.querySelectorAll(".mk")) {
      const b = m.getBoundingClientRect();
      if (b.left < t.left - 2 || b.right > t.right + 2 || b.top < t.top - 2 || b.bottom > t.bottom + 2) { out.push("a marker is outside the score track"); break; }
    }
  }
  const tower = document.querySelector("#tower");
  if (tower?.offsetParent) {
    const t = document.querySelector(".tw-board").getBoundingClientRect();
    for (const m of tower.querySelectorAll(".tw-pc")) {
      const b = m.getBoundingClientRect();
      if (b.left < t.left - 6 || b.right > t.right + 6 || b.top < t.top - 40 || b.bottom > t.bottom + 6) { out.push("a piece is outside the tower"); break; }
    }
  }
  const side = document.querySelector("#side");
  if (side && side.classList.contains("open") && !window.__chatOpened) out.push("the chat is open although nobody opened it");
  return out;
}
"""


async def click(page: Page, selector: str, what: str, nth: int = 0, force: bool = True, edge: bool = False) -> bool:
    loc = page.locator(selector)
    if not await loc.count():
        return False
    if VERBOSE:
        print("  click", what, flush=True)
    try:
        # a card in a fanned hand is clicked on its visible left edge, like a person would (the rest is under its neighbour)
        await loc.nth(nth).click(force=force, timeout=3000, position={"x": 9, "y": 30} if edge else None)
    except Exception as e:
        print(f"click failed: {what} ({selector}): {str(e).splitlines()[0]}")
        return False
    SEEN.add(what)
    return True


async def layout(page: Page, errors: list[str]) -> None:
    for item in await page.evaluate(LAYOUT):
        if item not in errors:
            errors.append(item)


async def wait_move(page: Page, seq: int, timeout: float = 30.0) -> bool:
    for _ in range(int(timeout / 0.1)):
        info = await page.evaluate(INFO)
        if info["seq"] != seq and not info["pending"]:
            return True
        await page.wait_for_timeout(100)
    return False


FELT = """() => [...document.querySelectorAll("#slots .slot .card")].map((el) => ({ seat: +el.closest(".slot").dataset.seat,
  card: +el.dataset.card, opacity: +getComputedStyle(el).opacity }))"""


async def check_felt(page: Page, game, errors: list[str]) -> None:
    """At rest the middle of the felt shows exactly the cards of the trick, every one of them visible."""
    want = sorted((s, c) for s, c in game.trick)
    for _ in range(4):
        got = await page.evaluate(FELT)
        if sorted((g["seat"], g["card"]) for g in got) == want and all(g["opacity"] > 0.9 for g in got):
            SEEN.add("felt matches the trick")
            return
        await page.wait_for_timeout(150)
    errors.append(f"the felt shows {got}, the trick is {want} (round {game.round}, move {game.moves})")


async def run(args: argparse.Namespace) -> int:
    global VERBOSE
    VERBOSE = args.verbose
    rng = random.Random(args.seed)
    room = Room("UICHK", delay_scale=args.delay, seed=args.seed)
    me = room.join(TOKEN, "Dima")
    for _ in range(args.players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "schemer"})
    room.handle(me.id, {"type": "settings", "changes": {"bot_speed": "fast", "tracker": True}})
    errors: list[str] = []
    app = game_app("schadenfreude", delay_scale=args.delay)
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
        await page.wait_for_selector(".lobby")
        await layout(page, errors)
        shots = Path("shots/schadenfreude")
        if args.shots:
            shots.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=str(shots / "ui-lobby.png"))
        await click(page, ".btn.big", "start")
        await page.wait_for_selector("#hand .card", timeout=15000)
        await page.wait_for_timeout(800)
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
        tried_bad = False
        tracker_open = False
        for _step in range(40000):
            await layout(page, errors)
            if errors:
                break
            if room.status == "game_over" or (args.rounds and game.round > args.rounds):
                break
            seq0 = room.seq  # the server and the page must both be at this state, or the page is still catching up
            info = await page.evaluate(INFO)
            actors = game.actors() if room.status == "playing" else []
            if (
                room.status == "playing"
                and game.phase == "play"
                and info["busy"] <= 0
                and not info["queue"]
                and info["seq"] == seq0 == room.seq
            ):
                await check_felt(page, game, errors)
                if errors:
                    break
            mine = 0 in actors and not room._is_auto(0) and game.phase != "round_over"
            if not mine or info["busy"] > 0 or info["queue"] or info["seq"] != seq0 or room.seq != seq0:
                await page.wait_for_timeout(120)
                stuck += 1
                if stuck > 600:
                    errors.append(f"the table is stuck (status {room.status}, phase {game.phase}, moves {game.moves})")
                    break
                continue
            stuck = 0
            before = seq0
            phase = game.phase
            legal = set(game.legal_cards(0))
            if not tried_bad and len(legal) < len(game.hands[0]):
                tried_bad = True
                bad = next(c for c in game.hands[0] if c not in legal)
                await click(page, f'#hand .card[data-card="{bad}"]', "refused card", edge=True)
                await page.wait_for_selector(".toast.err", timeout=3000)
                SEEN.add("refused card toast")
            if not tracker_open and len(game.past) >= 2:
                tracker_open = True
                await click(page, '.status .btn[title^="Which cards"]', "cards gone")
                await page.wait_for_selector(".tracker")
                if args.shots:
                    await page.screenshot(path=str(shots / "ui-tracker.png"))
                await click(page, '.status .btn[title^="Which cards"]', "cards gone off")
            card = rng.choice(sorted(legal))
            sel = f'#hand .card.live[data-card="{card}"]'
            if args.touch:
                # a finger: the first tap lifts the card, the second plays it
                box = await page.locator(sel).bounding_box()
                assert box is not None
                await page.touchscreen.tap(box["x"] + 9, box["y"] + 30)
                await page.wait_for_timeout(200)
                if not await page.locator(f"{sel}.sel").count():
                    errors.append("the first tap did not lift the card")
                    break
                await page.touchscreen.tap(box["x"] + 9, box["y"] + 30 - 16)
                SEEN.add("two taps play a card")
            else:
                await click(page, sel, "play card", edge=True)
            if args.shots and game.round == 1 and len(game.past) == 5 and not (shots / "ui-play.png").exists():
                await page.wait_for_timeout(900)
                await page.screenshot(path=str(shots / "ui-play.png"))
            if not await wait_move(page, before):
                errors.append(f"the action did not reach the server (phase {phase}, seq {before})")
                print(
                    "debug:",
                    await page.evaluate(
                        """async () => { const { S } = await import(new URL("state.js", document.querySelector("script[type=module]").src));
                        return { seq: S.state.seq, phase: S.state.game.phase, pending: S.ui.pending, queue: S.queue.length,
                                 toasts: [...document.querySelectorAll(".toast")].map((t) => t.textContent),
                                 dock: document.querySelector("#dock").innerText.slice(0, 120) }; }"""
                    ),
                    "server:",
                    room.seq,
                    game.phase,
                )
                Path("shots/schadenfreude").mkdir(parents=True, exist_ok=True)
                await page.screenshot(path="shots/schadenfreude/ui-fail.png")
                break
        if args.shots:
            await page.wait_for_timeout(2500)
            await page.screenshot(path=str(shots / "ui-end.png"))
        await layout(page, errors)
        await browser.close()
    print("exercised:", ", ".join(sorted(SEEN)))
    for e in errors:
        print("ERROR:", e)
    print(f"status {room.status}, round {game.round}, scores {game.scores}")
    return 1 if errors else 0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--players", type=int, default=4)
    ap.add_argument("--size", default="1280x800")
    ap.add_argument("--motion", action="store_true")
    ap.add_argument("--headed", action="store_true")
    ap.add_argument("--touch", action="store_true")
    ap.add_argument("--shots", action="store_true")
    ap.add_argument("--verbose", action="store_true")
    ap.add_argument("--rounds", type=int, default=0, help="stop after this many rounds (0: the whole game)")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--delay", type=float, default=0.1, help="delay scale of the bots")
    ap.add_argument("--port", type=int, default=8783)
    args = ap.parse_args()
    sys.exit(asyncio.run(run(args)))


if __name__ == "__main__":
    main()
