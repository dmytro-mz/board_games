"""Does what happens at the table show and sound, and does all of it end? Every kind of event is made to happen in Chrome.

uv run python scripts/witcher/fx_check.py [--size 1440x900] [--shots]

For each event the page must show its sign (a toast, a floating number, a flying monster, a card that leaves…) and start a
sound; soon after, nothing of it may be left: no element, no running one-off animation, no animation frame. The same events
again and again must not pile up nodes or listeners. With reduced motion nothing may move, but words and sounds stay.
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from collections.abc import Callable
from copy import deepcopy
from pathlib import Path

from playwright.async_api import CDPSession, Page, async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import prepare, serving
from shot import CHROME, clean, own, resolve, show

from boardgames.testing import game_app
from witcher.game import cards as C
from witcher.web.room import Room

# Counts what the page starts: sounds, scripted animations, animation frames, and every element that comes and goes.
RECORDER = """(() => {
  const fx = (window.__fx = { sounds: 0, moves: 0, frames: 0, made: {}, texts: [] });
  const audio = new Set([OscillatorNode, AudioBufferSourceNode, AudioScheduledSourceNode].map((x) => x.prototype));
  for (const p of audio) if (Object.hasOwn(p, "start")) { const go = p.start; p.start = function (...a) { fx.sounds++; return go.apply(this, a); }; }
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (...a) { fx.moves++; return animate.apply(this, a); };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => (fx.frames++, raf(f));
  new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) for (const c of ["toast", "floater", "flyer", "slip", "banner", "reveal", "bres"])
    if (n.classList?.contains(c)) { fx.made[c] = (fx.made[c] || 0) + 1; fx.texts.push(n.textContent.trim()); }
  }).observe(document, { childList: true, subtree: true });
})()"""

# What is still going on: passing elements, one-off animations, waiting animations that would repaint every frame.
LEFT = """() => { const left = [...document.querySelectorAll(".toast,.floater,.flyer,.slip,.banner,.reveal,.bres,.rolling,.hit,.landing,.pulse")].map((e) => e.className);
  for (const a of document.getAnimations()) { const t = a.effect?.getTiming(), of = `${a.animationName || a.transitionProperty || "script"} on ${a.effect?.target?.className?.baseVal ?? a.effect?.target?.className}`;
    if (t?.iterations !== Infinity) { if (a.playState === "running") left.push(`${of} still runs`); continue; }
    const props = new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)));
    for (const k of ["offset", "computedOffset", "easing", "composite", "transform", "opacity"]) props.delete(k);
    if (props.size) left.push(`${of} waits by animating ${[...props]}`); }
  return left; }"""


async def quiet(page: Page, wait: int = 6000) -> list[str]:
    """Everything that passes has passed within `wait` ms; what has not is returned."""
    left: list[str] = []
    for _ in range(wait // 200):
        left = await page.evaluate(LEFT)
        if not left:
            break
        await page.wait_for_timeout(200)
    return left


async def read_all(page: Page) -> None:
    """Press OK on everything that waits to be read."""
    empty = 0
    for _ in range(60):
        ok = page.locator(".reveal:not(.out) .okbtn, .bres:not(.out) .okbtn")
        if await ok.count():
            await ok.first.click(force=True)
        empty = 0 if await page.locator(".reveal, .bres, .banner").count() else empty + 1
        if empty == 4:  # one comes a moment after the other, also after a banner
            return
        await page.wait_for_timeout(150)


def trade(answer: str) -> Callable[[Room], None]:
    """The player offers a coin for a lead, and the other hero answers."""

    def make(room: Room) -> None:
        g, s = clean(room)
        o = (s + 1) % g.n
        g.P[o]["loc"] = g.P[s]["loc"]
        g.P[s]["gold"], g.P[o]["lead"]["r"] = 5, 2
        show(room)
        room._apply(s, {"t": "trade", "s": o, "give": {"g": 1}, "get": {"r": 1}})
        room._apply(o, {"t": answer})

    return make


def development_out(room: Room) -> None:
    g, s = clean(room)
    g.P[s]["dev"] = [{"id": "XPTC_4", "ch": 1}]
    resolve(room, [("discard_dev", 1, None)], s)


def fortune_out(room: Room) -> None:
    g, s = clean(room)
    g.P[s]["gf"] = [{"id": "GFC_5", "ch": None}]
    resolve(room, [("discard_gf", 1)], s)


def monster_moves(room: Room) -> None:
    g, s = clean(room)
    own(g, "ESC_1")
    here = g.region(s)
    g.Z[here]["mon"].append({"id": "ESC_1", "up": 0})
    g.move_monster(here, len(g.Z[here]["mon"]) - 1, "red" if here != "red" else "green")
    show(room)


def monster_comes(room: Room) -> None:
    _g, s = clean(room)
    resolve(room, [("place", "bronze", "mine", 1, False)], s)


def task_done(room: Room) -> None:
    g, s = clean(room)
    g.P[s]["held"] = [
        {"id": "TMD_18", "kind": "task", "hk": None, "ch": 0, "task": ["act", ("rest", {}), [("gold", 2)]]}
    ]
    room._apply(s, {"t": "act", "r": "rest"})


def wounded(room: Room) -> None:
    _g, s = clean(room)
    resolve(room, [("wound_row", "travel", False)], s)


def richer(room: Room) -> None:
    _g, s = clean(room)
    resolve(room, [("gold", 2), ("vp", 3), ("lead", ("r",))], s)


def healed(room: Room) -> None:
    g, s = clean(room)
    g.P[s]["rows"]["travel"]["wd"] = 1
    resolve(room, [("heal", 1, 0)], s)


def rival_healed(room: Room) -> None:
    g, s = clean(room)
    o = (s + 1) % g.n
    for row in g.P[o]["rows"].values():
        row.update(wd=0)  # one wound only: with more of them the hero is asked which one
    g.P[o]["armor"] = [0 for _ in g.P[o]["armor"]]
    g.P[o]["rows"]["travel"]["wd"] = 2
    resolve(room, [("heal", 0, 1)], o)
    clean(room)


def marker(card: str, before: int, n: int, rival: bool = False) -> Callable[[Room], None]:
    """A marker comes onto a card (n 1) or leaves it (n -1)."""

    def make(room: Room) -> None:
        g, s = clean(room)
        who = (s + 1) % g.n if rival else s
        keep = g.P[who]["dev"]
        g.P[who]["dev"] = [{"id": card, "ch": before}]
        resolve(room, [("charge", 1, 1) if n > 0 else ("custom", "drain_charges", (1,))], who)
        clean(room)
        if rival:
            g.P[who]["dev"] = keep

    return make


def breakthrough(room: Room) -> None:
    """The kept investigation card gets a marker when its hero develops and the roll succeeds."""
    g, s = clean(room)
    card = next(i for i, c in C.INV.items() if any(op[:2] == ("hold", "breakthrough") for op in c["ops"]))
    g.P[s]["held"] = [{"id": card, "kind": "hold", "hk": "breakthrough", "ch": 1}]
    room._emit({"kind": "move", "seat": s, "events": [{"e": "held_ch", "s": s, "card": card, "n": 1}]})


def delayed(room: Room, rival: bool = False) -> None:
    g, s = clean(room)
    who = (s + 1) % g.n if rival else s
    g.P[who]["delayed"] = False
    resolve(room, [("delay",)], who)
    clean(room)
    g.P[who]["delayed"] = False


def next_turn(room: Room) -> None:
    g, s = clean(room)
    other = (s + 1) % g.n
    g.turn, g.pending = g._new_turn(other), {"kind": "turn", "who": other}
    show(room)
    clean(room)
    room._emit({"kind": "move", "seat": s, "events": [{"e": "turn", "s": s, "round": g.round}]})


# what happens -> (how, the sign it gives, words in it)
EVENTS: dict[str, tuple[Callable[[Room], None], str, str]] = {
    "a declined trade": (trade("decline"), "toast", "declines your trade"),
    "an accepted trade": (trade("accept"), "toast", "accepts your trade"),
    "a development card leaves": (development_out, "slip", "Thunder"),
    "a good fortune card leaves": (fortune_out, "slip", "Teleri"),
    "a monster moves": (monster_moves, "flyer", ""),
    "a monster comes": (monster_comes, "flyer", ""),
    "a task is done": (task_done, "floater", "Task done"),
    "a wound": (wounded, "", ""),
    "a wound heals": (healed, "floater", "−1"),
    "another hero heals": (rival_healed, "floater", "−1"),
    "a marker comes": (marker("XPTC_4", 0, 1), "floater", "+1"),
    "a marker goes": (marker("XPTC_4", 2, -1), "floater", "−1"),
    "another hero's marker comes": (marker("XPGC_7", 0, 1, rival=True), "floater", "Blizzard Potion"),
    "another hero's marker goes": (marker("XPGC_7", 2, -1, rival=True), "floater", "Blizzard Potion"),
    "a kept card gets a marker": (breakthrough, "floater", "+1"),
    "gold, points and a lead": (richer, "floater", "VP"),
    "the hero is delayed": (delayed, "toast", "you lose your next action"),
    "another hero is delayed": (lambda room: delayed(room, rival=True), "floater", "Delayed"),
    "a new turn": (next_turn, "banner", "Your turn"),
}


async def counts(cdp: CDPSession) -> dict[str, int]:
    await cdp.send("HeapProfiler.collectGarbage")
    got = {m["name"]: m["value"] for m in (await cdp.send("Performance.getMetrics"))["metrics"]}
    return {k: int(got[k]) for k in ("Nodes", "JSEventListeners")}


async def watch(page: Page, room: Room, size: tuple[int, int], moving: bool, shots: Path | None) -> list[str]:
    errors = []
    for name, (make, sign, words) in EVENTS.items():
        await page.evaluate("Object.assign(window.__fx, { sounds: 0, moves: 0, made: {}, texts: [] })")
        make(room)
        await page.wait_for_timeout(350)
        if shots:
            await page.screenshot(path=str(shots / f"{size[0]}-{name.replace(' ', '-').replace(',', '')}.png"))
        await page.wait_for_timeout(350)
        fx = await page.evaluate("window.__fx")
        if sign == "flyer" and not await page.locator(".zone4").first.is_visible():
            sign = "floater"  # a phone that shows the sheet: the monster is announced beside the "Map" tab
        if not fx["sounds"]:
            errors.append(f"{name}: no sound")
        if sign and (moving or sign == "toast"):
            if not fx["made"].get(sign):
                errors.append(f"{name}: no {sign} (only {fx['made']})")
            elif not any(words in t for t in fx["texts"]):
                errors.append(f"{name}: {words!r} is not among {fx['texts']}")
        if not moving and (fx["moves"] or set(fx["made"]) - {"toast", "reveal", "bres"}):
            errors.append(f"{name}: moves in spite of reduced motion: {fx['moves']} {fx['made']}")
        await read_all(page)
        left = await quiet(page)
        if left:
            errors.append(f"{name}: never ends: {left}")
    return errors


async def check(size: tuple[int, int], shots: Path | None) -> list[str]:
    errors: list[str] = []
    room = prepare("play", 7, 3)
    room.delay_scale = 500.0  # the bots wait while we look
    app = game_app("witcher", delay_scale=0.0)
    async with serving(app, room, 0) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME, args=["--autoplay-policy=no-user-gesture-required"])
        for motion in ("no-preference", "reduce"):
            page = await browser.new_page(viewport={"width": size[0], "height": size[1]}, reduced_motion=motion)
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
            await page.add_init_script(RECORDER)
            await page.goto(url)
            await page.wait_for_selector("#tbl .tray", state="attached")
            if await page.locator(".rot-box .btn").count():
                await page.click(".rot-box .btn")
            await page.mouse.click(size[0] / 2, 5)  # the first click lets the page make sounds
            await page.wait_for_timeout(300)
            moving = motion == "no-preference"
            errors.extend(await watch(page, room, size, moving, shots if moving else None))
            if moving:
                cdp = await page.context.new_cdp_session(page)
                await cdp.send("Performance.enable")
                g = room.game
                assert g is not None
                table = deepcopy((g.Z, g.mstack))
                before = await counts(cdp)
                for _ in range(6):
                    for make, _sign, _words in EVENTS.values():
                        make(room)
                        await page.wait_for_timeout(60)
                g.Z, g.mstack = table  # the monsters that came are no leftovers
                clean(room)
                show(room)
                await read_all(page)
                errors.extend(f"after a storm of events: {x}" for x in await quiet(page, 12000))
                after = await counts(cdp)
                more = {k: after[k] - before[k] for k in after}
                print(f"{size[0]}x{size[1]}: after {6 * len(EVENTS)} events {more}")
                if more["JSEventListeners"] > 5 or more["Nodes"] > 300:
                    errors.append(f"left behind by a storm of events: {more}")
            await page.evaluate("window.__fx.frames = 0")
            await page.wait_for_timeout(1500)
            frames = await page.evaluate("window.__fx.frames")
            if frames:
                errors.append(f"{frames} animation frames asked for while nothing happens")
            await page.close()
        await browser.close()
    return errors


async def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--size", default="", help="one size only (default: the desktop and both ways to hold a phone)")
    ap.add_argument("--shots", action="store_true", help="a picture of every event in shots/witcher/fx/")
    args = ap.parse_args()
    shots = Path("shots/witcher/fx") if args.shots else None
    if shots:
        shots.mkdir(parents=True, exist_ok=True)
    sizes = [args.size] if args.size else ["1440x900", "844x390", "390x844"]
    found = await asyncio.gather(*(check(tuple(int(x) for x in size.split("x")), shots) for size in sizes))
    errors = [f"{size} {e}" for size, ones in zip(sizes, found, strict=True) for e in ones]
    print("errors:", "none" if not errors else "\n  " + "\n  ".join(errors))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
