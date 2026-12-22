"""Play a Witcher game through the page in Chrome: a human clicks the table against bots.

uv run python scripts/witcher/ui_check.py [--steps 400] [--shots] [--size 1440x900] [--seed 3] [--epic]

Fails on any JavaScript error or a table that stops moving. `--shots` saves a screenshot of every kind of screen it meets
in shots/witcher/ui/.
"""

from __future__ import annotations

import argparse
import asyncio
import random
import sys
from pathlib import Path

from playwright.async_api import Locator, Page, async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import prepare, serving

from boardgames.testing import game_app

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


async def shot(page: Page, name: str, seen: set[str], shots: Path | None) -> None:
    if shots and name not in seen:
        seen.add(name)
        shots.mkdir(parents=True, exist_ok=True)
        await page.wait_for_timeout(450)
        await page.screenshot(path=str(shots / f"{name}.png"))


# On the compact (phone) table only one part shows at a time: a control in a hidden part is reached through its tab.
TAB_OF = "el => el.closest('.side') ? 'players' : el.closest('.tray') ? 'me' : el.closest('.board') ? 'map' : null"


async def tap(loc: Locator) -> None:
    """Click `loc` as a player would: on the compact table, first open the tab that shows it."""
    if not await loc.is_visible():
        tab = await loc.evaluate(TAB_OF)
        if tab:
            await loc.page.locator(f"[data-a='tab|{tab}']").click(force=True)
    await loc.click(force=True)


async def act_once(page: Page, rng: random.Random, seen: set[str], shots: Path | None) -> str | None:
    """One click for whatever the page asks; returns what it did, or None when nothing is asked of us."""
    if await page.locator(".v-over").count():
        await shot(page, "over", seen, shots)
        return "over"
    if await page.locator("#modal.wait, #dockw.landing").count():
        return None  # the dice are still rolling: the question that follows is not on the screen yet
    for sel, name in ((".bres", "result"), (".reveal", "reveal"), (".v-zoom", "zoom")):
        if await page.locator(sel).count():
            await shot(page, name, seen, shots)
            await page.locator(sel).first.click(force=True)
    cards = page.locator(".v-pick .pickc")
    if await cards.count():
        await shot(page, "pick-cards", seen, shots)
        skip = page.locator(".v-pick .pickend .btn")
        if await skip.count() and rng.random() < 0.4:
            await skip.click(force=True)
            return "pick none"
        if rng.random() < 0.1:  # a look at the board and back
            await page.click("[data-a=aside]", force=True)
            await page.click("[data-a=asideback]", force=True)
        await cards.nth(rng.randrange(await cards.count())).click(force=True)
        return "pick card"
    if await page.locator(".v-battle").count() and not await page.locator(".dock:not(.wait)").count():
        await shot(page, "battle", seen, shots)
        dice = page.locator(".v-battle .dcell.pickable")
        if await dice.count():
            await dice.first.click(force=True)
            go = page.locator("[data-a=rrgo]:not(.off)")
            if await go.count():
                await go.click(force=True)
            return "reroll"
        use = page.locator(".v-battle .opt.go .btn")
        if await use.count() and rng.random() < 0.5:
            await use.first.click(force=True)
            return "battle: use"
        go = page.locator(".v-battle .bend .btn.pri[data-a]")
        if await go.count():
            await go.first.click(force=True)
            return "battle: go"
        return None
    if await page.locator(".v-trade").count():
        await shot(page, "trade", seen, shots)
        if rng.random() < 0.5:  # offer something the other hero may accept or not
            for sel in ('[data-a^="tr|give|"][data-a$="|1"]', '[data-a^="tr|get|"][data-a$="|1"]'):
                for k in range(await page.locator(sel).count()):
                    await page.locator(sel).nth(k).click(force=True)
            go = page.locator("[data-a=tradego]")
            if await go.count():
                await go.click(force=True)
                return "trade offered"
        await page.locator("[data-a=trx]").first.click(force=True)
        return "trade closed"
    ask = page.locator("[data-a=asksq], [data-a=askend]")
    if await ask.count():
        await shot(page, "ask", seen, shots)
        await ask.nth(rng.randrange(await ask.count())).click(force=True)
        return "side quest question"
    dock = page.locator(".dock:not(.wait)")
    if await dock.count():
        await shot(page, "dock", seen, shots)
        opts = page.locator(".dock .opt.go, .dock .colb")
        if await opts.count():
            await opts.nth(rng.randrange(await opts.count())).click(force=True)
            return "dock choice"
        if await page.locator("[data-a=cntok]").count():
            await page.locator("[data-a=cnt\\|1]").click(force=True)
            await page.locator("[data-a=cntok]").click(force=True)
            return "count"
        if await page.locator(".pop [data-a^='act|']").count():
            await page.locator(".pop [data-a^='act|']").first.click(force=True)
            return "go"
        reach = page.locator("g.reach")
        if await reach.count():
            one = reach.nth(rng.randrange(await reach.count()))
            box = await one.bounding_box()
            await page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            try:
                await page.wait_for_selector(".pop", timeout=3000)
            except Exception:
                print(
                    "hit:",
                    await page.evaluate(
                        f"(() => {{ const e = document.elementFromPoint({box['x'] + box['width'] / 2}, {box['y'] + box['height'] / 2}); return e.outerHTML.slice(0, 200) + ' | ' + e.parentElement.outerHTML.slice(0, 120); }})()"
                    ),
                )
                raise
            await shot(page, "travel", seen, shots)
            return "select place"
        for sel in (".zone4.go", ".arow5.pickrow", ".armor .go"):
            if await page.locator(sel).count():
                await tap(page.locator(sel).first)
                return "pick space"
        acc = page.locator("[data-a^='act|'][data-a*='accept']")
        if await acc.count():
            await acc.click(force=True)
            return "trade accept"
    # the turn menu
    ops = page.locator(".op5.go, .xb.go, .supq.go, .hchip.go")
    if await ops.count() and rng.random() < 0.75:
        await shot(page, "ops", seen, shots)
        await tap(ops.nth(rng.randrange(await ops.count())))
        return "operation"
    uses = page.locator(".dev.go, .gf6.go")
    if await uses.count() and rng.random() < 0.3:
        await tap(uses.nth(rng.randrange(await uses.count())))
        return "card use"
    end = page.locator(".btn.big.pri[data-a]")
    acts = page.locator(".arow5.go")
    if await acts.count():
        await shot(page, "turn", seen, shots)
        await tap(acts.nth(rng.randrange(await acts.count())))
        return "action"
    if await end.count():
        await tap(end)
        return "end turn"
    return None


async def play(args: argparse.Namespace) -> int:
    rng = random.Random(args.seed)
    errors: list[str] = []
    room = prepare("start", seed=args.seed)
    if args.epic:
        room.settings.goal = 5
    app = game_app("witcher", delay_scale=0.02)
    w, h = (int(x) for x in args.size.split("x"))
    shots = Path("shots/witcher/ui") if args.shots else None
    seen: set[str] = set()
    async with serving(app, room, 8791) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(
            viewport={"width": w, "height": h}, reduced_motion="no-preference" if args.motion else "reduce"
        )
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on(
            "console",
            lambda m: (
                errors.append(f"console: {m.text}")
                if m.type == "error" and "Failed to load resource" not in m.text
                else None
            ),
        )
        page.set_default_timeout(4000)
        await page.goto(url)
        await page.wait_for_selector("#tbl")
        idle = 0
        done = 0
        trail: list[str | None] = []
        fails = 0
        import time

        t0 = time.time()
        while done < args.steps and time.time() - t0 < args.seconds:
            if errors:
                break
            try:
                what = await act_once(page, rng, seen, shots)
            except Exception as e:
                fails += 1
                if args.verbose:
                    print("fail:", str(e).splitlines()[0:2])
                    print(
                        "fps:",
                        await page.evaluate(
                            "new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 1000 ? requestAnimationFrame(f) : r(n); }; requestAnimationFrame(f); })"
                        ),
                        "reveals:",
                        await page.locator(".reveal").count(),
                        "banners:",
                        await page.locator(".banner").count(),
                        "floaters:",
                        await page.locator(".floater").count(),
                    )
                    print(
                        "mut:",
                        await page.evaluate(
                            "new Promise(r => { const m = {}; const o = new MutationObserver((l) => l.forEach((x) => { const k = (x.target.id || x.target.className?.baseVal || x.target.className || x.target.nodeName) + ':' + x.type + ':' + (x.attributeName || ''); m[k] = (m[k] || 0) + 1; })); o.observe(document.getElementById('tbl'), {subtree: true, childList: true, attributes: true, characterData: true}); setTimeout(() => { o.disconnect(); r(Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 6)); }, 1000); })"
                        ),
                    )
                    print(
                        "reveal:",
                        await page.evaluate(
                            "(() => { const e = document.querySelector('.reveal'); return e ? e.className + ' | ' + getComputedStyle(e).animationName + ' ' + getComputedStyle(e).opacity + ' | ' + e.getAnimations().map(a => a.currentTime + '/' + a.effect.getTiming().duration + ' ' + a.playState) : null })()"
                        ),
                    )
                    print(
                        "anims:",
                        await page.evaluate(
                            "document.getAnimations().map(a => (a.animationName || a.transitionProperty) + ' @ ' + (a.effect?.target?.className?.baseVal ?? a.effect?.target?.className ?? a.effect?.target?.tagName) + ' ' + a.playState)"
                        ),
                    )
                if fails > 25:
                    print(
                        "click failed:",
                        str(e).splitlines()[0],
                        "| pending:",
                        room.game.pending if room.game else None,
                        "| last:",
                        trail[-8:],
                    )
                    await page.screenshot(path="shots/witcher/failed.png")
                    errors.append("click failed")
                    break
                await page.wait_for_timeout(100)
                continue
            trail.append(what)
            if args.verbose and what:
                print(f"{time.time() - t0:6.1f}s {what}")
            if what == "over":
                break
            if what is None:
                idle += 1
                if idle == 80:
                    print(
                        "idle; pending:",
                        room.game.pending if room.game else None,
                        "turn:",
                        room.game.turn if room.game else None,
                    )
                    print((await page.evaluate("document.getElementById('pnl')?.innerText.slice(0,300)")) or "")
                    await page.screenshot(path="shots/witcher/idle.png")
                if idle > 400:
                    errors.append("the table stopped moving")
                    await page.screenshot(path="shots/witcher/stuck.png")
                    print(await page.evaluate("document.getElementById('dockw')?.innerHTML.slice(0,600)"))
                    print(room.game.pending if room.game else None)
                    break
                await page.wait_for_timeout(60)
            else:
                idle = 0
                done += 1
                await page.wait_for_timeout(30)
        print(f"{done} clicks")
        await browser.close()
    print("errors:", errors or "none")
    return 1 if errors else 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--steps", type=int, default=400)
    ap.add_argument("--seconds", type=int, default=100)
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--shots", action="store_true")
    ap.add_argument("--epic", action="store_true")
    ap.add_argument("--verbose", action="store_true")
    ap.add_argument(
        "--motion", action="store_true", help="keep animations on (by default the page runs with reduced motion)"
    )
    sys.exit(asyncio.run(play(ap.parse_args())))
