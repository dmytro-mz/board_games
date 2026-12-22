"""Screenshots of everything that opens over the table, on a desktop and on a phone: hero sheet, card zoom, chat, menu,
rules, keyboard focus, a full hand, the quest card, battles (seven cards to play, a quest's enemy, one over in one step),
dice rolls, card choices, obstacles, the travel prompt, the score track's second lap, the end of the game, the lobby.

uv run python scripts/witcher/shot.py [--turns 9] [--seed 3] [--size 1440x900] [--out shots/witcher/views]

Every view is set up on its own (`clean`), so no view depends on what the one before it left behind. Fails on any
JavaScript error, on a control that is missing and on a battle whose "Resolve" is not on the screen.
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

from playwright.async_api import Page, async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import prepare, serving

from boardgames.testing import game_app
from witcher.game import cards as C
from witcher.game.engine import Game
from witcher.web.room import Room

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PHONE = (844, 390)


def clean(room: Room) -> tuple[Game, int]:
    """The human's turn menu with nothing going on and an empty sheet, whatever came before; returns their seat."""
    g = room.game
    assert g is not None
    seat = next(i for i, s in enumerate(room.seats) if not s.is_bot)
    g.stack.clear()
    g.bt, g.over, room.status = None, False, "playing"
    g.turn = g._new_turn(seat)
    g.pending, g.cont, g.events, g.lines = {"kind": "turn", "who": seat}, ("menu",), [], []
    p = g.P[seat]
    p.update(dev=[], gf=[], held=[], delayed=False)
    for row in p["rows"].values():
        row.update(ff=0, wd=0, tok=0)
    return g, seat


def show(room: Room) -> None:
    g = room.game
    assert g is not None
    room._emit({"kind": "move", "seat": g.active, "events": g.events})


def resolve(room: Room, ops: list[Any], seat: int, **ctx: Any) -> None:
    """Run these effects now, as if a card did it, and send what happened to the page."""
    g = room.game
    assert g is not None
    g.pending = g.cont = None
    g.push(ops, g.ctx(seat, **ctx))
    g.run()
    show(room)


def faces(g: Game, *want: str) -> None:
    """The next dice show these faces, as far as they have them."""
    left, choice = list(want), g.rng.choice

    def pick(seq: Any) -> Any:
        return left.pop(0) if left and left[0] in seq else choice(seq)

    g.rng.choice = pick  # type: ignore[method-assign]


def own(g: Game, *ids: str) -> None:
    """These monsters are about to be placed by hand: take them out of the game first."""
    for stack in g.mstack.values():
        stack[:] = [m for m in stack if m not in ids]
    for z in g.Z.values():
        z["mon"] = [m for m in z["mon"] if m["id"] not in ids]


# ------------------------------------------------------------------ the views: each sets the table up
def full_hand(room: Room) -> None:
    g, s = clean(room)
    g.P[s]["dev"] = [{"id": f"XPTC_{i}", "ch": 1} for i in range(1, 9)]
    g.P[s]["gf"] = [{"id": f"GFC_{i}", "ch": ch} for i, ch in ((3, 2), (8, None), (10, 3), (16, None))]
    if g.P[s]["quest"]:
        g.P[s]["quest"]["sq"] = [1, 0]
    show(room)


def battle_many(room: Room) -> None:
    g, s = clean(room)
    g.P[s]["dev"] = [{"id": f"XPTC_{i}", "ch": 3} for i in (3, 4, 5, 7, 8, 10, 14)]
    g.P[s]["gf"] = [{"id": "GFC_8", "ch": 3}, {"id": "GFC_3", "ch": 2}]
    faces(g, "sword", "shield", "sword", "ritual")
    resolve(room, C.INV["TMD_37"]["ops"], s, card="TMD_37")


def battle_quest(room: Room) -> None:
    g, s = clean(room)
    g.P[s]["dev"] = [{"id": "XPTC_4", "ch": 1}, {"id": "XPTC_10", "ch": 0}]
    faces(g, "sword", "shield", "sword", "ritual")
    resolve(room, [C.QUEST["QCC_13"]["fight"]], s, qid="QCC_13")


def battle_wound(room: Room) -> None:
    g, s = clean(room)
    own(g, "EBC_4")
    g.Z[g.region(s)] = {"ff": 0, "mon": [{"id": "EBC_4", "up": 1}]}
    g.turn.update(n=2, acts=["travel", "rest"])
    room._apply(s, {"t": "end"})


def battle_result(room: Room) -> None:
    g, s = clean(room)
    own(g, "ESC_8")
    g.Z[g.region(s)] = {"ff": 0, "mon": [{"id": "ESC_8", "up": 1}]}
    g.turn.update(n=2, acts=["travel", "rest"])
    faces(g, "shield", "blank", "shield", "ritual")
    room._apply(s, {"t": "end"})


def dark_times(room: Room) -> None:
    g, s = clean(room)
    g.P[s]["dev"] = [{"id": "XPTC_3", "ch": 2}, {"id": "XPTC_4", "ch": 1}]
    resolve(room, C.FATE["BFC_27"]["ops"], s, card="BFC_27")


def dark_count(room: Room) -> None:
    dark_times(room)
    assert room.game is not None
    room._apply(room.game.pending["who"], {"t": "card", "i": 0})


def hero_dice(room: Room) -> None:
    g, s = clean(room)
    g.P[s]["dev"] = [{"id": "XPTC_3", "ch": 2}, {"id": "XPTC_4", "ch": 1}]
    faces(g, "ritual", "dodge", "ritual")
    resolve(room, C.INV["TMD_38"]["ops"], s, card="TMD_38")


def reveal_three(room: Room) -> None:
    _g, s = clean(room)
    resolve(room, C.FATE["BFC_5"]["ops"], s, card="BFC_5")


def pick_of_five(room: Room) -> None:
    _g, s = clean(room)
    resolve(room, [("reveal", "b", 5, "all")], s, card="TMD_21")


def obstacles(room: Room) -> None:
    g, s = clean(room)
    up = ("ESC_7", "EMC_2", "EMC_10", "EBC_7", "EBC_8")
    own(g, *up, "ESC_1")
    g.Z[g.region(s)] = {"ff": 1, "mon": [{"id": m, "up": 1} for m in up] + [{"id": "ESC_1", "up": 0}]}
    g.turn.update(n=2, acts=["travel", "rest"])
    room._apply(s, {"t": "end"})


def where_to(room: Room) -> None:
    _g, s = clean(room)
    show(room)
    room._apply(s, {"t": "act", "r": "travel"})


def which_region(room: Room) -> None:
    g, s = clean(room)
    if not g.mstack["silver"]:
        return
    resolve(room, [("custom", "disturbing_news", ())], s, card="BFC_22")


def second_lap(room: Room) -> None:
    g, _ = clean(room)
    for p, vp in zip(g.P, (95, 101, 80, 151), strict=False):
        p["vp"] = vp
    show(room)


def the_end(room: Room) -> None:
    g, _ = clean(room)
    g._finish()
    g.pending = g.cont = None
    room.status = "game_over"
    show(room)


async def on_screen(page: Page, sel: str) -> bool:
    """Is this control inside the window and on top, so that a player can press it?"""
    return await page.evaluate(
        """(sel) => { const el = document.querySelector(sel); if (!el) return false; const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && !!hit && el.contains(hit); }""",
        sel,
    )


async def views(page: Page, room: Room, out: Path, tag: str, errors: list[str]) -> None:
    async def snap(name: str, wait: int = 400) -> None:
        await page.wait_for_timeout(wait)
        await page.screenshot(path=str(out / f"{tag}{name}.png"))

    async def need(sel: str, what: str) -> None:
        if not await on_screen(page, sel):
            errors.append(f"{tag or 'desktop '}{what}: {sel} cannot be pressed")

    async def tab(name: str) -> None:
        if tag:
            await page.click(f"[data-a='tab|{name}']")

    async def view(name: str, make: Callable[[Room], None], wait: int = 700) -> None:
        make(room)
        await snap(name, wait)

    battle_end = ".v-battle .bend .btn.pri"
    await view("battle-many", battle_many, 2200)
    await need(battle_end, "a battle with many cards")
    await view("battle-quest", battle_quest, 2200)
    await need(battle_end, "a quest battle")
    await view("battle-wound", battle_wound)
    await view("dark-times", dark_times, 1500)
    await need(".v-pick .pickend .btn", "Dark Times")
    await page.click("[data-a=aside]")
    await snap("aside")
    await page.click("[data-a=asideback]")
    await view("dark-count", dark_count)
    await view("dice", hero_dice, 1500)
    await view("reveal", reveal_three, 1300)
    await view("pick-five", pick_of_five)
    await view("obstacles", obstacles)
    await view("region", which_region)
    await tab("map")
    await view("travel", where_to)
    await page.locator("g.reach").first.dispatch_event("click")
    await snap("travel-place")
    await view("full", full_hand)
    await tab("me")
    await snap("me")
    await page.locator(".qcard").first.click()
    await snap("quest")
    await page.keyboard.press("Escape")
    await tab("map")
    scores = [p["vp"] for p in room.game.P]  # type: ignore[union-attr]
    await view("second-lap", second_lap)
    for p, vp in zip(room.game.P, scores, strict=True):  # type: ignore[union-attr]
        p["vp"] = vp
    await view("battle-result", battle_result, 1800)
    await view("over", the_end, 900)
    await page.click("[data-a=aside]")
    await need("[data-a=asideback]", "after the game")
    await snap("over-board")
    clean(room)
    show(room)
    await page.wait_for_timeout(300)


async def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--turns", type=int, default=9)
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--size", default="1440x900")
    ap.add_argument("--out", default="shots/witcher/views")
    args = ap.parse_args()
    room = prepare("play", args.turns, args.seed)
    room.delay_scale = 500.0  # the bots wait while we look
    app = game_app("witcher", delay_scale=0.0)
    w, h = (int(x) for x in args.size.split("x"))
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    errors: list[str] = []
    async with serving(app, room) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=1)
        page.set_default_timeout(6000)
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
        await page.wait_for_selector("#tbl .tray")
        await page.wait_for_timeout(700)

        async def snap(name: str) -> None:
            await page.wait_for_timeout(350)
            await page.screenshot(path=str(out / f"{name}.png"))

        await snap("table")
        await page.click(".hero.me .av")
        await snap("sheet")
        await page.click(".v-hero .btn:has-text('✕')")
        dev = page.locator(".devs .dev").first
        if await dev.count():
            await dev.click()
            await snap("zoom")
            await page.keyboard.press("Escape")
            await page.wait_for_selector(".v-zoom", state="detached")
        for button, name in (("#b3", "chat"), ("#b2", "menu")):
            await page.click(button)
            await snap(name)
            await page.click(button)
        await page.click("#b1")
        await snap("rules")
        await page.click(".backdrop .btn")
        # keyboard: a focused control shows its ring, Enter presses it
        clean(room)
        show(room)
        await page.focus('#tray .arow5.go[data-key="ar-investigate"]')
        await page.keyboard.press("Enter")
        await snap("keyboard")
        if not await page.locator(".dock").count():
            errors.append("keyboard: Enter on an action row opened no prompt")
        await views(page, room, out, "", errors)
        # the phone table: one part at a time, picked on the rail
        await page.set_viewport_size({"width": PHONE[0], "height": PHONE[1]})
        await page.wait_for_timeout(400)
        for tab in ("map", "me", "players", "log"):
            await page.click(f"[data-a='tab|{tab}']")
            await snap(f"phone-{tab}")
        await page.click("[data-a='tab|map']")
        await page.click("[data-a=mapzoom]")
        await snap("phone-map-large")
        await page.click("[data-a=mapzoom]")
        await page.click("[data-a='tab|players']")
        await page.click(".hero.me .av")
        await snap("phone-sheet")
        await page.keyboard.press("Escape")
        await views(page, room, out, "phone-", errors)
        await page.set_viewport_size({"width": w, "height": h})
        room._to_lobby()
        await page.wait_for_selector(".v-lobby .hc")
        await snap("lobby")
        await browser.close()
    print("errors:", errors or "none")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
