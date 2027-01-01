"""Play a Witcher game through the page in Chrome: a human clicks the table against bots, once as every hero.

uv run python scripts/witcher/ui_check.py [--hero all|geralt|…] [--steps 400] [--shots] [--size 1455x782] [--seed 3] [--epic]

Fails on any JavaScript error, on a table that stops moving, and whenever the engine offers an action the page has no
control for (`unreachable`). `--shots` saves a screenshot of every kind of screen it meets in shots/witcher/ui/.
"""

from __future__ import annotations

import argparse
import asyncio
import random
import sys
import time
from pathlib import Path
from typing import Any

from playwright.async_api import Locator, Page, async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import prepare, serving
from fx_check import quiet

from boardgames.testing import game_app
from witcher.game import data as D
from witcher.game.engine import Game
from witcher.web.room import Room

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
            here = loc.page.locator(f"[data-a='tab|{tab}']")  # upright, the tray lies under the map
            await (here if await here.count() else loc.page.locator("[data-a='tab|map']")).click(force=True)
    await press(loc)


# Bring the control into view, as a finger would, and see whether anything lies over it.
HIT = """el => { el.scrollIntoView({ block: "nearest", inline: "nearest" }); const r = el.getBoundingClientRect();
  const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return el.contains(hit) ? "" : `${el.outerHTML.slice(0, 90)} lies under ${hit?.outerHTML.slice(0, 90)}`; }"""


class Covered(Exception):
    """A control that cannot be pressed because something lies over it."""


async def dismiss(page: Page) -> bool:
    """Say that what just happened was read: its OK button."""
    ok = page.locator(".bres:not(.out) .okbtn, .reveal:not(.out) .okbtn")
    if await ok.count():
        await press_ok(ok.first)
        return True
    done = page.locator(".bres:not(:has(.okrow)):not(.out)")  # the outcome after Resolve goes by itself, or with a tap
    if await done.count():
        await done.first.click(force=True)
        return True
    return False


async def press_ok(ok: Locator) -> None:
    """The button that ends the news has to be where a finger can reach it."""
    over = await ok.evaluate(HIT)
    if over and "banner" not in over:
        raise Covered(over)
    await ok.click(force=True)


async def press(loc: Locator) -> None:
    for wait in (0, 100, 300, 600, 1500):  # a dialog may be on its way in or out
        await loc.page.wait_for_timeout(wait)
        over = await loc.evaluate(HIT)
        if not over:
            return await loc.click(force=True)
        await dismiss(loc.page)
    raise Covered(over)


# What the page can do right now: the actions its controls send, and the controls that lead to one.
CONTROLS = """() => { const acts = [], other = [];
  for (const el of document.querySelectorAll('[data-a]')) { const a = el.dataset.a;
    if (a.startsWith('act|')) acts.push(JSON.parse(a.slice(4))); else other.push(a); }
  return [acts, other]; }"""


def card_of(a: dict[str, Any], game: Game, seat: int) -> str | None:
    """The card an action belongs to: its large view, opened with `card|<id>`, has the button."""
    p = game.P[seat]
    match a["t"]:
        case "use":
            return p[a["src"]][a["i"]]["id"]
        case "task":
            return p["held"][a["i"]]["id"]
        case "sup":
            return game.P[a["s"]]["quest"]["id"]
    return None


def has_control(a: dict[str, Any], acts: list[dict[str, Any]], other: set[str], card: str | None) -> bool:
    match a["t"]:
        case "trade":
            return "trade" in other
        case "go":
            return f"goto|{a['to']}" in other
        case "n":
            return "cntok" in other
        case "rr":
            return all(f"die|{i}" in other for i in a["dice"])
        case "use" | "task" | "sup":
            return a in acts or f"card|{card}" in other
    return a in acts


async def unreachable(page: Page, room: Room, met: set[str]) -> list[dict[str, Any]]:
    """The legal actions of the player's seat that no control on the page leads to (`met`: the kinds seen so far)."""
    for wait in (0, 150, 500):  # the page may be one message behind
        await page.wait_for_timeout(wait)
        game = room.game
        if game is None or game.over:
            return []
        step, seat = room._step, next(i for i, s in enumerate(room.seats) if not s.is_bot)
        legal = game.legal_actions(seat)
        acts, other = await page.evaluate(CONTROLS)
        if await page.locator("#modal.wait").count():
            return []  # something is still to be read: the page shows the table as of then
        missing = [a for a in legal if not has_control(a, acts, set(other), card_of(a, game, seat))]
        if step == room._step and not missing:
            met |= {a["t"] for a in legal}
            return []
    return missing if step == room._step else []


async def open_card(page: Page, room: Room, one: Locator) -> str:
    """Press a card that can be used: its large view opens, with a button for each thing it can do now."""
    card = (await one.get_attribute("data-a") or "").removeprefix("card|")
    await tap(one)
    await page.wait_for_selector(".v-zoom", timeout=3000)
    game, seat = room.game, next(i for i, s in enumerate(room.seats) if not s.is_bot)
    assert game is not None
    acts = await page.locator(".v-zoom [data-a^='act|']").evaluate_all("(l) => l.map((e) => JSON.parse(e.dataset.a.slice(4)))")  # fmt: skip
    missing = [a for a in game.legal_actions(seat) if card_of(a, game, seat) == card and a not in acts]
    if missing:
        raise Covered(f"the large view of {card} lacks {missing}")
    return "card opened"


async def act_once(page: Page, room: Room, rng: random.Random, seen: set[str], shots: Path | None) -> str | None:
    """One click for whatever the page asks; returns what it did, or None when nothing is asked of us."""
    if await page.locator(".v-over").count():
        await shot(page, "over", seen, shots)
        return "over"
    if await page.locator("#modal.wait, #dockw.landing").count():
        await dismiss(page)  # a card or a roll is shown first: the question that follows is not on the screen yet
        return None
    do = page.locator(".v-zoom .zact [data-a^='act|']")
    if await do.count():
        await shot(page, "zoom-actions", seen, shots)
        if rng.random() < 0.85:
            await press(do.nth(rng.randrange(await do.count())))
            return "card: use"
    for sel, name in ((".bres", "result"), (".reveal", "reveal")):
        if await page.locator(f"{sel}:not(.out)").count():
            await shot(page, name, seen, shots)
            await dismiss(page)
            return "read"
    if await page.locator(".v-zoom").count():
        await shot(page, "zoom", seen, shots)
        await page.locator(".v-zoom").first.click(force=True)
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
                    await press(page.locator(sel).nth(k))
            go = page.locator("[data-a=tradego]")
            if await go.count():
                await press(go)
                return "trade offered"
        await press(page.locator(".v-trade .btn[data-a=trx]"))
        return "trade closed"
    ask = page.locator("[data-a=asksq], [data-a=askend]")
    if await ask.count():
        await shot(page, "ask", seen, shots)
        await ask.nth(rng.randrange(await ask.count())).click(force=True)
        return "side quest question"
    dock = page.locator(".dock:not(.wait)")
    if await dock.count():
        await shot(page, "dock", seen, shots)
        if rng.random() < 0.1:  # the same for every other question
            await press(page.locator("[data-a=away]"))
            await press(page.locator("[data-a=awayback]"))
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
            while await dismiss(page):  # up to three wait for each other
                await page.wait_for_timeout(350)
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
    trade = page.locator(".op5.go[data-a=trade]")
    if await trade.count() and rng.random() < 0.12:
        await tap(trade)
        return "trade opened"
    ops = page.locator(".op5.go:not([data-a=trade]), .xb.go, .supq.go, .hchip.go")
    if await ops.count() and rng.random() < 0.75:
        await shot(page, "ops", seen, shots)
        one = ops.nth(rng.randrange(await ops.count()))
        if (await one.get_attribute("data-a") or "").startswith("card|"):
            return await open_card(page, room, one)
        await tap(one)
        return "operation"
    uses = page.locator(".dvs.go, .gf6.go, #tray .bribe.go")
    if await uses.count() and rng.random() < 0.3:
        one = uses.nth(rng.randrange(await uses.count()))
        if "bribe" not in (await one.get_attribute("class") or ""):
            return await open_card(page, room, one)
        await tap(one)
        return "bribe"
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


async def play(args: argparse.Namespace, hero: str) -> int:
    rng = random.Random(args.seed)
    errors: list[str] = []
    met: set[str] = set()
    room = prepare("start", seed=args.seed, heroes=(hero, *(h for h in D.HERO_ORDER if h != hero)))
    if args.epic:
        room.settings.goal = 5
    app = game_app("witcher", delay_scale=0.02)
    w, h = (int(x) for x in args.size.split("x"))
    shots = Path("shots/witcher/ui") if args.shots else None
    seen: set[str] = set()
    async with serving(app, room, 0) as url, async_playwright() as pw:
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
        await page.goto(url, timeout=30000)  # the web fonts can take seconds: that is not what is checked here
        await page.wait_for_selector("#tbl")
        if await page.locator(".rot-box .btn").count():
            await page.click(".rot-box .btn")
        idle = 0
        done = 0
        trail: list[str | None] = []
        fails = 0
        t0 = time.time()
        while done < args.steps and time.time() - t0 < args.seconds:
            if errors:
                break
            lost = await unreachable(page, room, met)
            if lost:
                errors.append(f"no control for {lost[:3]}")
                await page.screenshot(path=f"shots/witcher/lost-{hero}.png")
                break
            try:
                what = await act_once(page, room, rng, seen, shots)
            except Covered as e:
                errors.append(f"covered: {e}")
                await page.screenshot(path=f"shots/witcher/covered-{hero}.png")
                break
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
                    await page.screenshot(path=f"shots/witcher/failed-{hero}.png")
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
                    await page.screenshot(path=f"shots/witcher/idle-{hero}.png")
                if idle > 400:
                    errors.append("the table stopped moving")
                    await page.screenshot(path=f"shots/witcher/stuck-{hero}.png")
                    print(await page.evaluate("document.getElementById('dockw')?.innerHTML.slice(0,600)"))
                    print(room.game.pending if room.game else None)
                    break
                await page.wait_for_timeout(60)
            else:
                idle = 0
                done += 1
                await page.wait_for_timeout(30)
        if args.motion and not errors:  # the table waits for the player now: whatever happened must have ended
            left = await quiet(page, 15000)
            if left:
                errors.append(f"never ends: {left}")
        print(f"{hero}: {done} clicks; every action had a control: {' '.join(sorted(met))}")
        await browser.close()
    print(f"{hero} errors:", errors or "none")
    return 1 if errors else 0


async def check(args: argparse.Namespace) -> int:
    heroes = D.HERO_ORDER if args.hero == "all" else [args.hero]
    return int(any(await asyncio.gather(*(play(args, hero) for hero in heroes))))  # all at once


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--hero", default="all", choices=["all", *D.HERO_ORDER])
    ap.add_argument("--steps", type=int, default=400, help="clicks per hero")
    ap.add_argument("--seconds", type=int, default=100, help="at most, per hero")
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--size", default="1455x782")  # the window the owner plays in
    ap.add_argument("--shots", action="store_true")
    ap.add_argument("--epic", action="store_true")
    ap.add_argument("--verbose", action="store_true")
    ap.add_argument(
        "--motion", action="store_true", help="keep animations on (by default the page runs with reduced motion)"
    )
    sys.exit(asyncio.run(check(ap.parse_args())))
