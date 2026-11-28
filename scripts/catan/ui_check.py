"""Play a whole game against three bots in Chrome through the UI, and fail on any JS error or a stuck table.

uv run python scripts/catan/ui_check.py [--layout variable|beginner] [--size 1280x800] [--motion] [--headed]
                                         [--players 4] [--seed 7] [--shots] [--scenario new_shores[:variable]]

Our turns use every input path: corners and sides on the board during the set-up, the dice, the build buttons and
glowing spots, the trade dialog (bank and offers to the table), development cards (with their pickers), the robber
(and the victim picker), the discard dialog, and answers to the bots' offers. With a Seafarers scenario also ships
(and the road-or-ship chooser), moving a ship, the pirate, gold, harbours, the Pirate Islands steal and wonders.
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
from catan.game.engine import DevCard, Phase
from catan.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BOTS = ("governor", "trader", "homesteader")
SEEN: set[str] = set()  # which input paths we used
RICH = False  # --rich: the bank slips us building materials now and then, so every build path gets used


def top_up(room: Room) -> None:
    """Move a settlement's and a city's worth of cards from the bank to seat 0 (cards stay conserved)."""
    g = room.game
    assert g is not None
    for i, n in enumerate((1, 1, 1, 3, 3)):
        n = min(n, g.bank[i])
        g.bank[i] -= n
        g.players[0].hand[i] += n
    for kind in ("road_building", "monopoly", "plenty"):  # and a progress card from the deck, playable now
        if kind in g.deck and not any(d.kind == kind for d in g.players[0].devs):
            g.deck.remove(kind)
            g.players[0].devs.append(DevCard(kind, 0))
            break
    room._emit({"kind": "presence"})


async def click(page: Page, selector: str, what: str, nth: int | None = None, rng: random.Random | None = None) -> bool:
    loc = page.locator(selector)
    n = await loc.count()
    if not n:
        return False
    i = nth if nth is not None else (rng.randrange(n) if rng else 0)
    try:
        await loc.nth(i).click(force=True, timeout=2000)
    except Exception:
        return False
    SEEN.add(what)
    return True


async def wait_change(room: Room, moves: int, ms: int = 1500) -> None:
    for _ in range(ms // 20):
        if room.game is None or room.game.moves != moves or room.status != "playing":
            return
        await asyncio.sleep(0.02)


async def discard(page: Page, rng: random.Random) -> bool:
    if not await page.locator(".modal.discard").count():
        return False
    for _ in range(40):
        btn = page.locator(".modal.discard .actions .btn.primary")
        if not await btn.is_disabled():
            break
        plus = page.locator('.modal.discard .stepper .icon-btn:has-text("+"):not([disabled])')
        if not await plus.count():
            break
        await plus.nth(rng.randrange(await plus.count())).click()
    await page.locator(".modal.discard .actions .btn.primary").click()
    SEEN.add("discard")
    return True


async def gold(page: Page, rng: random.Random) -> bool:
    if not await page.locator(".modal.gold").count():
        return False
    for _ in range(40):
        if not await page.locator(".modal.gold .actions .btn.primary").is_disabled():
            break
        plus = page.locator('.modal.gold .stepper .icon-btn:has-text("+"):not([disabled])')
        if not await plus.count():
            break
        await plus.nth(rng.randrange(await plus.count())).click()
    await page.locator(".modal.gold .actions .btn.primary").click()
    SEEN.add("gold")
    return True


async def bank_trade(page: Page, rng: random.Random) -> bool:
    await page.locator('[data-act="trade"]').click()
    await page.wait_for_selector(".modal.trade")
    give = page.locator('.modal.trade .res-pick[data-key="give"] .rcard:not([disabled])')
    if not await give.count():
        await page.keyboard.press("Escape")
        return False
    await give.nth(rng.randrange(await give.count())).click()
    get = page.locator('.modal.trade .res-pick[data-key="get"] .rcard:not([disabled])')
    await get.nth(rng.randrange(await get.count())).click()
    await page.locator(".modal.trade .actions .btn.primary").click()
    SEEN.add("bank trade")
    return True


async def offer(page: Page, room: Room, rng: random.Random) -> bool:
    await page.locator('[data-act="trade"]').click()
    await page.wait_for_selector(".modal.trade")
    await page.locator('.modal.trade .tab[data-key="table"]').click()
    give = page.locator('.modal.trade .oc:first-child .stepper .icon-btn:has-text("+"):not([disabled])')
    if not await give.count():
        await page.keyboard.press("Escape")
        return False
    await give.nth(rng.randrange(await give.count())).click()
    get = page.locator('.modal.trade .oc:last-child .stepper .icon-btn:has-text("+"):not([disabled])')
    await get.nth(rng.randrange(await get.count())).click()
    btn = page.locator(".modal.trade .actions .btn.primary")
    if await btn.is_disabled():
        await page.keyboard.press("Escape")
        return False
    await btn.click()
    SEEN.add("offer")
    # the bots answer; then trade with whoever accepted, or withdraw
    for _ in range(100):
        g = room.game
        if g is None or g.offer is None or len(g.offer.answers) == g.n - 1:
            break
        await asyncio.sleep(0.03)
    await asyncio.sleep(0.15)
    if await click(page, ".offer-bar.mine:visible .ob-answers .btn.primary", "trade with a bot"):
        return True
    return await click(page, ".offer-bar.mine:visible .btn.ghost", "withdraw offer")


async def my_turn(page: Page, room: Room, rng: random.Random) -> bool:
    """One step of ours if the game waits for us; False otherwise."""
    g = room.game
    if g is None or room.status != "playing":
        return False
    moves = g.moves
    if g.discards.get(0):
        if await discard(page, rng):
            await wait_change(room, moves)
            return True
        return False
    if g.phase == Phase.GOLD:
        if 0 in g.gold and await gold(page, rng):
            await wait_change(room, moves)
            return True
        return False
    if g.offer is not None and g.offer.seat != 0 and 0 not in g.offer.answers:
        sel = (
            ".offer-bar:visible .ob-buttons .btn.primary:not([disabled])"
            if rng.random() < 0.5
            else ".offer-bar:visible .ob-buttons .btn:not(.primary)"
        )
        if await click(page, sel, "answer an offer") or await click(
            page, ".offer-bar:visible .ob-buttons .btn:not(.primary)", "answer an offer"
        ):
            await wait_change(room, moves)
            return True
        return False
    if g.current != 0:
        return False
    if g.phase in (Phase.SETUP_SETTLEMENT, Phase.SETUP_ROAD, Phase.ROAD_BUILDING, Phase.HARBOR):
        ok = await click(page, "#board .spot", f"spot in {g.phase.value}", rng=rng)
        await asyncio.sleep(0.1)
        if ok and room.game and room.game.moves == moves and await page.locator('[data-key="route-pick"]').count():
            pick = "Ship" if rng.random() < 0.5 else "Road"
            ok = await click(page, f'[data-key="route-pick"] .btn:has-text("{pick}")', "road-or-ship chooser")
    elif g.phase == Phase.ROLL:
        if await page.locator('.devcard.playable[data-key="dc-knight"]').count() and rng.random() < 0.5:
            ok = await click(page, '.devcard.playable[data-key="dc-knight"]', "knight before rolling")
        elif rng.random() < 0.5:
            ok = await click(page, '[data-act="roll"]', "roll button")
        else:
            ok = await click(page, ".dice-box.ready", "dice box")
    elif g.phase == Phase.ROBBER and g.key == "pirate_islands":
        ok = await click(page, '[data-key="steal-pick"] .victim', "steal from anyone", rng=rng)
    elif g.phase == Phase.ROBBER:
        ok = await click(page, "#board .spot.hex", "robber hex", rng=rng)
        if ok and await page.locator("#board .spot.hex.sea").count():
            SEEN.add("pirate on offer")
        await asyncio.sleep(0.1)
        if room.game and room.game.moves == moves:
            ok = await click(page, ".victims .victim:not([disabled])", "victim picker", rng=rng)
    elif g.phase == Phase.MAIN:
        if RICH and rng.random() < 0.25:
            top_up(room)
            await asyncio.sleep(0.05)
        ok = await main_step(page, room, rng)
    else:
        return False
    if ok:
        await wait_change(room, moves)
    return ok


async def main_step(page: Page, room: Room, rng: random.Random) -> bool:
    g = room.game
    assert g is not None
    if await page.locator('[data-act="wonder"]:not([disabled])').count():
        await page.locator('[data-act="wonder"]').click()
        if g.wonder_of[0] is not None:
            SEEN.add("build a wonder level")
            return True
        await page.wait_for_selector(".modal.wonders")
        return await click(page, ".modal.wonders .btn.primary:not([disabled])", "claim a wonder")
    if await page.locator('[data-act="move"]:not([disabled])').count() and rng.random() < 0.15:
        await page.locator('[data-act="move"]').click()
        if await click(page, "#board .spot.move", "pick a ship to move", rng=rng):
            return await click(page, "#board .spot.ship", "sail it", rng=rng)
        return False
    for kind in ("city", "settlement", "ship", "road"):
        if await page.locator(f'[data-act="{kind}"]:not([disabled])').count() and (
            kind not in ("road", "ship") or rng.random() < 0.6
        ):
            await page.locator(f'[data-act="{kind}"]').click()
            SEEN.add(f"build {kind}")
            return await click(page, f"#board .spot.{kind}", f"spot {kind}", rng=rng)
    playable = page.locator(".devcard.playable")
    if await playable.count() and rng.random() < 0.6:
        card = playable.nth(rng.randrange(await playable.count()))
        key = await card.get_attribute("data-key")
        await card.click()
        SEEN.add(f"play {key}")
        if key in ("dc-plenty", "dc-monopoly"):
            await page.wait_for_selector(".modal.picker")
            for _ in range(2 if key == "dc-plenty" else 1):
                picks = page.locator(".modal.picker .rcard:not([disabled])")
                if await picks.count():
                    await picks.nth(rng.randrange(await picks.count())).click()
        return True
    if await page.locator('[data-act="buy"]:not([disabled])').count() and rng.random() < 0.7:
        return await click(page, '[data-act="buy"]', "buy card")
    r = rng.random()
    if r < 0.3 and sum(g.players[0].hand) >= 4 and await bank_trade(page, rng):
        return True
    if r < 0.45 and sum(g.players[0].hand) >= 2 and g.offer is None and await offer(page, room, rng):
        return True
    return await click(page, '[data-act="end"]', "end turn")


async def run(args: argparse.Namespace) -> int:
    global RICH
    RICH = args.rich
    room = Room("UICHK", delay_scale=args.delay, seed=args.seed)
    me = room.join(TOKEN, "Tester")
    for key in BOTS[: args.players - 1]:
        room.handle(me.id, {"type": "add_bot", "bot": key})
    scenario, _, setup = args.scenario.partition(":")
    label = scenario or args.layout
    errors: list[str] = []
    rng = random.Random(args.seed)
    app = game_app("catan", delay_scale=args.delay)
    shots = Path("shots/catan")
    shots.mkdir(parents=True, exist_ok=True)
    async with serving(app, room, args.port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME, headless=not args.headed)
        w, h = (int(x) for x in args.size.split("x"))
        page = await browser.new_page(
            viewport={"width": w, "height": h}, reduced_motion="no-preference" if args.motion else "reduce"
        )
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e} {(e.stack or '').splitlines()[1:3]}"))

        def console(m: ConsoleMessage) -> None:
            if m.type == "error":
                errors.append(f"console: {m.text}")

        page.on("console", console)
        await page.goto(url)
        await page.wait_for_selector(".lobby")
        # choosing the island patches the lobby in place
        await page.evaluate("() => { window.__keep = [...document.querySelectorAll('#main .panel')]; }")
        await page.select_option('select[data-setting="layout"]', args.layout)
        for _ in range(100):
            if room.settings.layout == args.layout:
                break
            await asyncio.sleep(0.02)
        await asyncio.sleep(0.2)
        if scenario:
            await page.select_option('select[data-setting="expansion"]', "seafarers")
            await page.wait_for_selector('select[data-setting="scenario"]')
            await page.select_option('select[data-setting="scenario"]', scenario)
            if setup and await page.locator('select[data-setting="setup"]').count():
                await page.select_option('select[data-setting="setup"]', setup)
            for _ in range(100):
                if room.settings.scenario == scenario and room.settings.expansion == "seafarers":
                    break
                await asyncio.sleep(0.02)
            await asyncio.sleep(0.2)
        if await page.evaluate("() => window.__keep.filter((el) => !el.isConnected).length"):
            errors.append("the lobby was rebuilt by a settings change")
        if args.shots:
            await page.screenshot(path=str(shots / f"ui_lobby_{args.size}.png"))
        await page.locator(".lobby-actions .btn.ghost").click()
        await page.wait_for_selector(".modal.rules")
        for tab in ("A turn", "Building", "Development cards", "Seafarers", "At this table", "The game"):
            await page.locator(".rules-tabs .tab", has_text=tab).click()
        await page.keyboard.press("Escape")
        await page.locator(".lobby-actions .btn.primary").click()
        await page.wait_for_selector("#board")
        await page.evaluate("() => { window.__board = document.querySelector('#board'); }")
        idle = steps = 0
        shot_at = {10, 60, 160}
        for _ in range(30000):
            if room.status != "playing":
                break
            acted = await my_turn(page, room, rng)
            steps += acted
            idle = 0 if acted else idle + 1
            if args.shots and acted and steps in shot_at:
                await page.screenshot(path=str(shots / f"ui_step{steps}_{args.size}.png"))
            if idle > 1500:
                g = room.game
                errors.append(f"stuck: phase={g and g.phase} current={g and g.current} offer={g and g.offer}")
                break
            await asyncio.sleep(0.01 if acted else 0.02)
        if not await page.evaluate("() => window.__board.isConnected"):
            errors.append("the board was rebuilt during the game")
        await page.wait_for_selector("#overlay .modal.end", timeout=10000)
        await page.screenshot(path=str(shots / f"ui_check_{label}_{args.size}.png"))
        await page.locator("#overlay .btn.ghost").click()
        await asyncio.sleep(0.3)
        await page.screenshot(path=str(shots / f"ui_check_{label}_{args.size}_board.png"))
        await browser.close()
    if room.status != "game_over":
        errors.append(f"game did not finish (status {room.status})")
    for e in errors:
        print(e)
    res = room.game.result if room.game else None
    print(f"used: {', '.join(sorted(SEEN))}")
    print(
        "ok" if not errors else "FAILED",
        f"· {label} {args.size} · {steps} steps by us · winner {res and res.winner}",
    )
    return 1 if errors else 0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--layout", default="variable")
    ap.add_argument("--scenario", default="", help="a Seafarers scenario, e.g. new_shores or wonders:variable")
    ap.add_argument("--size", default="1280x800")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--players", type=int, default=4)
    ap.add_argument("--port", type=int, default=8774)
    ap.add_argument("--delay", type=float, default=0.05, help="bot delay scale")
    ap.add_argument("--headed", action="store_true")
    ap.add_argument("--motion", action="store_true", help="keep animations on")
    ap.add_argument("--shots", action="store_true", help="screenshots along the way")
    ap.add_argument("--rich", action="store_true", help="top up our hand now and then (exercise every build)")
    sys.exit(asyncio.run(run(ap.parse_args())))


if __name__ == "__main__":
    main()
