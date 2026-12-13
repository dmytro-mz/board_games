"""Play a whole Blokus game in Chrome through the UI, and fail on any JS error or a stuck table.

uv run python scripts/blokus/ui_check.py [--players 4] [--teams] [--puzzle tetro] [--size 1280x800] [--motion]
                                          [--headed] [--seed 7] [--shots] [--touch]

The human seat uses the real inputs: a piece in the tray, R and F (and the buttons) to turn it, the mouse over the
board for the ghost and a click to place it (or, with --touch, a tap and the Place button), a refused placement, the
colour tabs, the rule book, the chat drawer (closed until opened), the corner dots and, in a brainteaser, Undo.
`--motion` plays with animations on (the bots' moves queue behind them); without it the browser asks for reduced
motion.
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

from blokus.game.engine import PUZZLES
from blokus.game.pieces import normalize
from blokus.web.room import Room
from boardgames.testing import game_app

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
SEEN: set[str] = set()
VERBOSE = False

STATE = """
async () => {
  const src = document.querySelector("script[type=module]").src;
  const m = await import(new URL("state.js", src));
  return m.S;
}
"""

SHAPE = """
async () => {
  const src = document.querySelector("script[type=module]").src;
  const { S } = await import(new URL("state.js", src));
  return { shape: S.ui.shape, pos: S.ui.pos, sel: S.ui.sel, tray: S.ui.tray, moves: S.state?.game?.moves ?? -1, busy: S.busyUntil - performance.now() };
}
"""

CELL = """
([x, y]) => {
  const svg = document.querySelector("#board");
  const hit = svg.querySelector(".hit");
  const pt = svg.createSVGPoint();
  pt.x = x; pt.y = y;
  const p = pt.matrixTransform(svg.getScreenCTM());
  return [p.x, p.y];
}
"""

LAYOUT = """
() => {
  const out = [];
  const doc = document.scrollingElement;
  if (doc.scrollWidth > doc.clientWidth + 2) out.push(`the page scrolls sideways (${doc.scrollWidth} > ${doc.clientWidth})`);
  const board = document.querySelector("#board");
  const wrap = document.querySelector("#board-wrap");
  if (board && wrap) {
    const b = board.getBoundingClientRect();
    if (b.width < 120 || b.height < 120) out.push(`the board is tiny (${Math.round(b.width)}x${Math.round(b.height)})`);
  }
  const dot = document.querySelector(".st-dot"), txt = document.querySelector(".st-text");
  if (dot && txt) {
    const names = ["Blue", "Yellow", "Red", "Green"];
    const named = names.findIndex((n) => txt.textContent.endsWith(n));
    const shown = [0, 1, 2, 3].find((c) => dot.classList.contains("c" + c)) ?? -1;
    if (named >= 0 && shown !== named) out.push(`the status dot is ${names[shown] || "grey"} but the text says ${txt.textContent}`);
  }
  const side = document.querySelector("#side");
  if (side && side.classList.contains("open") && !window.__chatOpened) out.push("the chat is open although nobody opened it");
  return out;
}
"""


async def exists(page: Page, selector: str) -> bool:
    return await page.locator(selector).count() > 0


async def click(page: Page, selector: str, what: str, nth: int = 0, force: bool = True) -> bool:
    loc = page.locator(selector)
    if not await loc.count():
        return False
    if VERBOSE:
        print("  click", what, flush=True)
    try:
        await loc.nth(nth).click(force=force, timeout=3000)
    except Exception as e:
        print(f"click failed: {what} ({selector}): {str(e).splitlines()[0]}")
        return False
    SEEN.add(what)
    return True


async def layout(page: Page, errors: list[str]) -> None:
    for item in await page.evaluate(LAYOUT):
        if item not in errors:
            errors.append(item)


async def turn_to(page: Page, piece: int, cells: list[list[int]]) -> bool:
    """Press R and F until the piece in the tray is shaped like `cells`."""
    want = [list(c) for c in normalize([tuple(c) for c in cells])]
    for _flip in range(2):
        for _ in range(4):
            info = await page.evaluate(SHAPE)
            if info["shape"] == want:
                return True
            await page.keyboard.press("r")
        await page.keyboard.press("f")
        SEEN.add("flip piece")
    info = await page.evaluate(SHAPE)
    return info["shape"] == want


async def place_with_ui(page: Page, action: dict, touch: bool, rows: int, color_tab: bool = True) -> bool:
    piece = action["piece"]
    if "color" in action and color_tab:
        await click(page, f".tab:nth-child({action['color'] + 1})", "colour tab")
        await page.wait_for_timeout(60)
    elif color_tab and (await page.locator(".tab.turn:not(.on)").count()):
        await click(page, ".tab.turn", "colour tab")
        await page.wait_for_timeout(60)
    if not await click(page, f'.slot[data-key="s{piece}"]:not([disabled])', "choose piece"):
        return False
    cells = action["cells"]
    if not await turn_to(page, piece, cells):
        print("could not turn the piece to", cells)
        return False
    shape = (await page.evaluate(SHAPE))["shape"]
    x0 = min(c[0] for c in cells)
    y0 = min(c[1] for c in cells)
    w = max(c[0] for c in shape) + 1
    h = max(c[1] for c in shape) + 1
    ax = x0 + (w - 1) // 2 + 0.5
    ay = y0 + (h - 1) // 2
    if touch:
        lift = (h + 1) // 2 + 1  # a finger: the ghost hangs above it, less so near the bottom edge
        fy = ay + 0.5 + lift
        if fy > rows - lift:
            fy = (ay + 0.5 + rows) / 2
        aim_xy = [ax, fy]
    else:
        aim_xy = [ax, ay + 0.5]
    px, py = await page.evaluate(CELL, aim_xy)
    await page.mouse.move(px, py)
    await page.wait_for_timeout(30)
    if touch:
        await page.touchscreen.tap(px, py)
        await page.wait_for_timeout(80)
        info = await page.evaluate(SHAPE)
        if not info["pos"]:
            print("the tap did not set the ghost")
        await click(page, '.dock-row .btn[data-key="ok"]', "place button")
    else:
        await page.mouse.click(px, py)
        SEEN.add("place with click")
    return True


async def wait_change(page: Page, moves: int, timeout: float = 25.0) -> bool:
    for _ in range(int(timeout / 0.1)):
        info = await page.evaluate(SHAPE)
        if info["moves"] != moves and info["busy"] <= 0:
            return True
        await page.wait_for_timeout(100)
    return False


async def run(args: argparse.Namespace) -> int:
    global VERBOSE
    VERBOSE = args.verbose
    rng = random.Random(args.seed)
    players = 1 if args.puzzle else args.players
    room = Room("UICHK", delay_scale=args.delay, seed=args.seed)
    me = room.join(TOKEN, "Dima")
    for _ in range(players - 1):
        room.handle(me.id, {"type": "add_bot", "bot": "tactician"})
    room.handle(
        me.id,
        {
            "type": "settings",
            "changes": {
                "teams": args.teams,
                "puzzle": args.puzzle or "all84",
                "bot_speed": "fast",
                "assist": args.assist,
            },
        },
    )
    errors: list[str] = []
    app = game_app("blokus", delay_scale=args.delay)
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
        shots = Path("shots/blokus")
        if args.shots:
            shots.mkdir(parents=True, exist_ok=True)
            await page.screenshot(path=str(shots / "ui-lobby.png"))
        if players == 1:
            await click(page, f'[data-puzzle="{args.puzzle}"]', "choose brainteaser")
        if players == 4 and args.teams:
            await click(page, ".switch", "teams switch")
        await click(page, ".btn.big", "start")
        await page.wait_for_selector("#board .pc, #board .sq")
        await page.wait_for_timeout(800)
        # zoom in with the button and the keyboard, move the view by dragging, then show the whole board again
        await click(page, ".zoombar .btn:last-child", "zoom in")
        await page.keyboard.press("+")
        box = await page.locator("#board .hit").bounding_box()
        assert box is not None
        await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        await page.mouse.down()
        await page.mouse.move(box["x"] + box["width"] / 3, box["y"] + box["height"] / 3, steps=4)
        await page.mouse.up()
        SEEN.add("pan zoomed board")
        if args.shots:
            await page.screenshot(path=str(Path("shots/blokus") / "ui-zoomed.png"))
        await page.keyboard.press("0")
        label = await page.locator("#zoom-label").inner_text()
        if label != "100%":
            errors.append(f"the zoom did not reset: {label}")
        dots = await page.locator("#board .hint").count()
        dimmed = await page.locator(".slot.dim").count()
        if args.assist and not dots:
            errors.append("helpers are on but there are no corner dots")
        if not args.assist and (dots or dimmed):
            errors.append(f"helpers are off but the board shows {dots} dots and {dimmed} dimmed pieces")
        await click(page, '.icon-btn[title="Rule book"]', "rule book")
        await page.wait_for_selector(".modal.rules")
        await page.keyboard.press("Escape")
        await click(page, '.icon-btn[title^="Chat"]', "chat")
        await page.wait_for_timeout(400)  # the drawer slides in
        await page.evaluate("() => (window.__chatOpened = true)")
        await click(page, ".side-head .icon-btn", "close chat")
        await page.wait_for_timeout(100)
        await page.evaluate("() => (window.__chatOpened = false)")
        game = room.game
        assert game is not None
        placed = 0
        stuck = 0
        tried_bad = False
        looked = False
        for _step in range(4000):
            await layout(page, errors)
            if errors:
                break
            if room.status == "game_over":
                if not game.puzzle:
                    break
                if game.result and game.result["solved"]:
                    break
            info = await page.evaluate(SHAPE)
            if room.status != "playing" and not (game.puzzle and room.status == "game_over"):
                await page.wait_for_timeout(100)
                continue
            mine = not room._is_auto(game.controller()) if game.phase == "playing" else game.puzzle
            if not mine or info["busy"] > 0 or info["moves"] != game.moves:
                await page.wait_for_timeout(120)
                stuck += 1
                if stuck > 400:
                    errors.append(f"the table is stuck (status {room.status}, moves {game.moves})")
                    break
                continue
            stuck = 0
            if game.puzzle and game.phase == "over":
                # stuck puzzle: dismiss the dialog, take a few pieces back
                if await exists(page, ".over-modal"):
                    await click(page, ".over-modal .btn.ghost", "keep trying")
                for _ in range(min(3, len(game.log))):
                    await click(page, '.dock-over .btn[data-key="undo"]', "undo")
                    await page.wait_for_timeout(250)
                if args.shots:
                    await page.screenshot(path=str(shots / "ui-puzzle-undo.png"))
                break
            acts = [a for a in game.legal_actions() if a["type"] == "place"]
            if not acts:
                await page.wait_for_timeout(100)
                continue
            if not tried_bad and game.moves >= 2 and not args.touch:
                # a refused click: the ghost over a taken square explains itself in a toast
                tried_bad = True
                await page.wait_for_selector(".slot.live", timeout=8000)
                await click(page, ".slot.live", "choose piece")
                await page.wait_for_timeout(100)
                taken = next(idx for color in game.snapshot()["placed"] for _, idxs in color for idx in idxs)
                bx, by = taken % game.v.w, taken // game.v.w
                px, py = await page.evaluate(CELL, [bx + 0.5, by + 0.5])
                await page.mouse.move(px, py)
                await page.mouse.click(px, py)
                await page.wait_for_selector(".toast.err", timeout=3000)
                SEEN.add("refused placement")
                await page.keyboard.press("Escape")
            if game.moves >= 6 and not looked and not args.touch and not game.puzzle:
                # look at another colour's pieces, then come back to the colour on turn
                looked = True
                other = (game.current + 1) % 4
                await click(page, f".tab:nth-child({other + 1})", "view another colour")
                await page.wait_for_timeout(120)
                await click(page, f".tab:nth-child({game.current + 1})", "back to own colour")
            action = rng.choice(acts)
            before = game.moves
            ok = await place_with_ui(page, action, args.touch, game.v.h)
            if not ok:
                await page.keyboard.press("Escape")
                await page.wait_for_timeout(200)
                continue
            if not await wait_change(page, before):
                # maybe the click missed: report once, then try again
                errors.append(f"the placement did not reach the server (move {before}, action {action})")
                break
            placed += 1
            if args.shots and placed in (3, 12):
                await page.screenshot(path=str(shots / f"ui-play-{placed}.png"))
            if game.puzzle and placed >= args.puzzle_moves:
                for _ in range(3):
                    await click(page, '.dock-row .btn[data-key="undo"]', "undo")
                    await page.wait_for_timeout(250)
                break
        await page.wait_for_timeout(2500)
        if room.status == "game_over" and not game.puzzle:
            await page.wait_for_selector(".over-modal", timeout=6000)
            SEEN.add("final dialog")
            # closing the results must leave a way back to them
            await click(page, ".over-modal .btn.ghost", "look at the board")
            await page.wait_for_selector(".over-modal", state="detached", timeout=3000)
            if args.shots:
                await page.screenshot(path=str(shots / "ui-over-board.png"))
            await click(page, '.dock-over .btn[data-key="results"]', "show results")
            await page.wait_for_selector(".over-modal", timeout=3000)
            SEEN.add("results reopened")
            if args.shots:
                await page.screenshot(path=str(shots / "ui-over.png"))
        await layout(page, errors)
        await browser.close()
    print(f"human moves: {placed}; game moves: {game.moves}; status: {room.status}")
    print("exercised:", ", ".join(sorted(SEEN)))
    for e in errors:
        print("ERROR:", e)
    return 1 if errors else 0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--players", type=int, default=4)
    ap.add_argument("--teams", action="store_true")
    ap.add_argument("--puzzle", choices=PUZZLES, default=None)
    ap.add_argument("--puzzle-moves", type=int, default=12)
    ap.add_argument("--size", default="1280x800")
    ap.add_argument("--motion", action="store_true")
    ap.add_argument("--touch", action="store_true")
    ap.add_argument("--headed", action="store_true")
    ap.add_argument("--verbose", action="store_true")
    ap.add_argument("--shots", action="store_true")
    ap.add_argument("--assist", action="store_true", help="the table's helpers: corner dots and dimmed pieces")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--delay", type=float, default=0.1, help="the room's delay scale (bots' pauses)")
    ap.add_argument("--port", type=int, default=8782)
    sys.exit(asyncio.run(run(ap.parse_args())))


if __name__ == "__main__":
    main()
