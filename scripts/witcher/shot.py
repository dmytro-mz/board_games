"""Screenshots of everything that opens over the table, on a desktop and on a phone held sideways and upright: hero sheet,
card zoom, chat, menu, rules, keyboard focus, a full hand, the quest card, battles (seven cards to play, a quest's enemy,
one over in one step), dice rolls, card choices, obstacles, the travel prompt, two to four heroes at one place, the score
track at its start and in its second lap, a discard pile, a player who is away (also in a battle), a turn finished by the autopilot, the end of the game, the lobby; then Dandelion (his friends and seven
good fortune cards), Yarpen in a two-player game (his companions, and up to 18 cards on his player card) and Geralt, who fights with six dice (also on a small phone).

uv run python scripts/witcher/shot.py [--turns 9] [--seed 3] [--size 1455x782] [--out shots/witcher/views]

Every view is set up on its own (`clean`), so no view depends on what the one before it left behind. Fails on any
JavaScript error, on a control that a player could not press (a battle's "Resolve", "Bribe", a card far down the hand…)
and on anything that does not fit: parts that leave their dialog, lie on each other or are cut off (`fits.py`).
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
from fits import tiny, unfit

from boardgames.testing import game_app
from witcher.game import cards as C
from witcher.game.engine import Game
from witcher.web.room import Room

OWNER = (1455, 782)  # the window the owner plays in: every view is taken at this size first
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PHONES = {"phone-": (844, 390), "upright-": (390, 844)}
SMALL = {"small-": (667, 375)}
SMALLEST = {**SMALL, "small-upright-": (375, 667), "least-upright-": (360, 640)}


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


def monsters(room: Room) -> None:
    """A region with a monster of every kind lying face down and one lying face up."""
    g, _s = clean(room)
    up, *down = ("EMC_2", "ESC_1", "EMC_1", "EBC_1")
    own(g, up, *down)
    g.Z["gray"] = {"ff": 0, "mon": [{"id": up, "up": 1}] + [{"id": m, "up": 0} for m in down]}
    show(room)


def which_kind(room: Room) -> None:
    """Fierce Creatures: a monster of any kind is placed, the hero chooses which."""
    _g, s = clean(room)
    resolve(room, [("place", "any", "any", 1, False)], s, card="TCD_40")


def region_taken(room: Room) -> None:
    """The war track brings a foul fate token to a region that has one: it goes to the sheet, and the question says why."""
    g, s = clean(room)
    g.Z[g.region(s)]["ff"], g.war = 1, 1
    resolve(room, [("war", 1)], s)


def free_move(room: Room) -> None:
    """Road of the Aen Seidhe with three trait cards: a move that is no travel action."""
    _g, s = clean(room)
    resolve(room, [("choose", ((("travel", (1, 2)),),))], s, card="TMD_17")


def gold_for(room: Room) -> None:
    g, s = clean(room)
    g.P[s]["gold"] = max(3, g.P[s]["gold"])
    resolve(room, C.INV["TCD_17"]["ops"], s, card="TCD_17")


def crowd(*places: str) -> Callable[[Room], None]:
    """The heroes, in seat order, stand at these places."""

    def make(room: Room) -> None:
        g, _s = clean(room)
        for p, loc in zip(g.P, places, strict=False):
            p["loc"] = loc
        show(room)

    return make


def out_of_time(room: Room) -> None:
    clean(room)
    room.settings.turn_timer = 60
    room._refresh_deadline()
    room._timeout()


def friends(room: Room) -> None:
    g, s = clean(room)
    g.P[s]["gold"] = 9
    g.P[s]["dev"] = [{"id": f"XPDC_{i}", "ch": ch} for i, ch in ((3, 0), (10, 1), (2, 3), (14, 0), (9, 2))]
    show(room)


def seven_cards(room: Room) -> None:
    g, s = clean(room)
    g.P[s]["gf"] = [{"id": f"GFC_{i}", "ch": None} for i in (1, 4, 5, 9, 14, 16, 20)]
    show(room)


def nine_friends(room: Room) -> None:
    g, s = clean(room)
    g.P[s]["gold"] = 9
    g.P[s]["dev"] = [{"id": f"XPDC_{i}", "ch": i % 3} for i in (1, 2, 3, 4, 5, 6, 7, 9, 10)]
    show(room)


def signs(*faces_: str, dev: tuple[int, ...] = (1, 2, 3, 4, 5, 6)) -> Callable[[Room], None]:
    """Geralt fights with six dice and these cards; the dice show these faces."""

    def make(room: Room) -> None:
        g, s = clean(room)
        g.P[s]["dev"] = [{"id": f"XPGC_{i}", "ch": 1} for i in dev]
        faces(g, *faces_)
        resolve(room, C.INV["TCD_2"]["ops"], s, card="TCD_2")

    return make


def reroll(room: Room) -> None:
    """Brock Potion was used before the roll: Geralt picks the dice he rolls again."""
    signs("sword", "blank", "shield", "dsword", "sign", "blank", dev=(8,))(room)
    g = room.game
    assert g is not None
    for _ in range(3):
        legal = {a["t"]: a for a in reversed(g.legal_actions(g.active))}
        room._apply(g.active, legal.get("use") or legal.get("brr") or legal["bgo"])
        if g.pending and g.pending["kind"] == "dice":
            return


def six_dice_result(room: Room) -> None:
    """Nothing can be played: the battle is over in one step and a card shows its six dice."""
    g, s = clean(room)
    faces(g, "sword", "shield", "blank", "dsword", "blank", "dsword")
    resolve(room, C.INV["TCD_1"]["ops"], s, card="TCD_1")


def six_times(room: Room) -> None:
    _g, s = clean(room)
    resolve(room, [("roll", 3, (("gold", 1),), (), ())], s, card="TCD_19")


def points(*vps: int) -> Callable[[Room], None]:
    def make(room: Room) -> None:
        g, _ = clean(room)
        for p, vp in zip(g.P, vps, strict=False):
            p["vp"] = vp
        show(room)

    return make


def discards(room: Room) -> None:
    g, _ = clean(room)
    g.ffdisc += [c for c in g.ffdeck if c not in g.ffdisc][:18]
    show(room)


def away(room: Room) -> None:
    """Another player at the table has gone, and it is their turn."""
    g, s = clean(room)
    seat = (s + 1) % g.n
    gone = room.join("e" * 32, "Anna of Aedirn")
    room.seats[seat].member_id, room.seats[seat].name, room.seats[seat].bot = gone.id, gone.name, None
    g.turn, g.pending = g._new_turn(seat), {"kind": "turn", "who": seat}
    show(room)


def away_fight(room: Room) -> None:
    """The player who has gone is in the middle of a battle: the host can hand them to the autopilot there."""
    away(room)
    g = room.game
    assert g is not None
    g.P[g.active]["dev"] = [{"id": "XPGC_1", "ch": 1}]
    faces(g, "sword", "shield", "sword", "sign")
    resolve(room, C.INV["TCD_2"]["ops"], g.active, card="TCD_2")


def many_companions(room: Room, n: int) -> None:
    """A two-player table where Yarpen holds `n` development cards beside his four companions."""
    g, s = clean(room)
    g.P[s]["dev"] = [{"id": c, "ch": 1} for c, x in C.DEV.items() if x["hero"] == "yarpen"][:n]
    show(room)


def back(room: Room) -> None:
    for seat in room.seats:
        if seat.name == "Anna of Aedirn":
            seat.member_id, seat.bot = None, "wolf"


def second_lap(room: Room) -> None:
    points(95, 101, 80, 151)(room)


def the_end(room: Room) -> None:
    g, _ = clean(room)
    g._finish()
    g.pending = g.cont = None
    room.status = "game_over"
    show(room)


async def flaws(page: Page) -> list[str]:
    """What does not fit in the view, and words of an open battle that are too small to read."""
    small = await tiny(page) if await page.locator(".v-battle").count() else []
    return [*await unfit(page), *small]


async def put_away(page: Page) -> None:
    """Press OK on the cards and results that wait to be read."""
    for _ in range(24):
        if not await page.locator(".bres, .reveal").count():
            return
        await page.evaluate("document.querySelector('.bres:not(.out) .okbtn, .reveal:not(.out) .okbtn')?.click()")
        await page.wait_for_timeout(300)


async def on_screen(page: Page, sel: str) -> bool:
    """Is (the last of) this control inside the window and on top, scrolled to if need be: can a player press it?"""
    return await page.evaluate(
        """(sel) => { const all = document.querySelectorAll(sel); const el = all[all.length - 1]; if (!el) return false;
        el.scrollIntoView({ block: "nearest", inline: "nearest" }); const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && !!hit && el.contains(hit); }""",
        sel,
    )


async def views(page: Page, room: Room, out: Path, tag: str, errors: list[str]) -> None:
    async def snap(name: str, wait: int = 400) -> None:
        await page.wait_for_timeout(wait)
        await page.screenshot(path=str(out / f"{tag}{name}.png"))
        errors.extend(f"{tag}{name}: {x}" for x in await flaws(page))

    async def need(sel: str, what: str) -> None:
        if not await on_screen(page, sel):
            errors.append(f"{tag or 'desktop '}{what}: {sel} cannot be pressed")

    async def tab(name: str) -> None:
        if tag:
            await page.click(f"[data-a='tab|{'map' if tag == 'upright-' and name == 'me' else name}']")

    async def view(name: str, make: Callable[[Room], None], wait: int = 700) -> None:
        await put_away(page)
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
    await view("gold", gold_for)
    await need("[data-a=cntok]", "Local Investigation")
    await view("dice", hero_dice, 1500)
    await view("reveal", reveal_three, 1300)
    await view("pick-five", pick_of_five)
    await view("obstacles", obstacles)
    await view("region", which_region)
    await page.click("[data-a=away]")
    await need("[data-a=awayback]", "the map while a question waits")
    await snap("region-map")
    await page.click("[data-a=awayback]")
    await view("region-taken", region_taken)
    await view("kind", which_kind)
    await view("monsters", monsters)
    await tab("map")  # the turn menu brought up the sheet
    await page.click("[data-a='mons|gray']")
    await snap("monsters-open")
    await page.keyboard.press("Escape")
    await view("travel", where_to)
    await page.locator("g.reach").first.dispatch_event("click")
    await snap("travel-place")
    await need(".pop [data-a^='act|']", "the travel card")
    await view("free-move", free_move)
    await page.locator("g.reach").first.dispatch_event("click")
    await snap("free-move-place")
    here = [p["loc"] for p in room.game.P]  # type: ignore[union-attr]
    for name, places in (
        ("crowd-4", ("Vengerberg",) * 4),
        ("crowd-3", ("Oxenfurt", "Oxenfurt", "Rivia", "Oxenfurt")),
        ("crowd-2", ("Rivia", "Maribor", "Rivia", "Maribor")),
    ):
        await view(name, crowd(*places), 1100)
    crowd(*here)(room)
    await tab("me")
    await view("autopilot", out_of_time)
    room._timed_out.clear()
    room.settings.turn_timer = 0
    room._deadline = None
    await tab("map")
    await view("full", full_hand)
    await tab("me")
    await snap("me")
    await page.locator(".qcard").first.click()
    await snap("quest")
    await page.keyboard.press("Escape")
    await tab("map")
    scores = [p["vp"] for p in room.game.P]  # type: ignore[union-attr]
    await view("second-lap", second_lap)
    await view("scores-start", points(0, 0, 0, 0))
    await view("scores-corners", points(20, 61, 80, 80))
    for p, vp in zip(room.game.P, scores, strict=True):  # type: ignore[union-attr]
        p["vp"] = vp
    pile = list(room.game.ffdisc)  # type: ignore[union-attr]
    discards(room)
    await page.wait_for_timeout(300)
    await page.click("[data-a='view|ffd']")
    await snap("discards")
    room.game.ffdisc[:] = pile  # type: ignore[union-attr]
    await page.keyboard.press("Escape")
    await view("away", away)
    if tag:
        await page.click("[data-a='tab|players']")
        await snap("away-players")
        await tab("map")
    back(room)
    await view("away-battle", away_fight)
    await need(".v-battle .bgo .btn.pri", "a battle of an absent player")
    back(room)
    await view("battle-result", battle_result, 1800)
    await view("over", the_end, 900)
    await page.click("[data-a=aside]")
    await need("[data-a=asideback]", "after the game")
    await snap("over-board")
    clean(room)
    show(room)
    await page.wait_for_timeout(300)


async def small_views(page: Page, room: Room, out: Path, errors: list[str]) -> None:
    """What a small phone must leave in view: the zones, the sheet or the map while a question is about them."""
    asks = {"region": which_region, "obstacles": obstacles, "region-taken": region_taken, "travel": where_to}
    for tag, (w, h) in SMALLEST.items():
        await page.set_viewport_size({"width": w, "height": h})
        for name, make in asks.items():
            await put_away(page)
            clean(room)
            show(room)
            room._step += 1
            make(room)
            await page.wait_for_timeout(600)
            await page.screenshot(path=str(out / f"{tag}{name}.png"))
            errors.extend(f"{tag}{name}: {x}" for x in await flaws(page))


async def hero_views(heroes: tuple[str, ...], desktop: tuple[int, int], out: Path, errors: list[str]) -> None:
    """What only one hero has: Dandelion's friends, Yarpen's companions (and the wide player cards of a small game)."""
    me = heroes[0]
    room = prepare("play", 7, 5, heroes)
    room.delay_scale = 500.0
    app = game_app("witcher", delay_scale=0.0)
    async with serving(app, room, 0) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        for tag, (w, h) in {"": desktop, **PHONES, **(SMALL if me == "geralt" else {})}.items():
            page = await browser.new_page(viewport={"width": w, "height": h})
            page.set_default_timeout(6000)
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
            await page.goto(url, timeout=30000)  # the web fonts can take seconds
            await page.wait_for_selector("#tbl .tray", state="attached")
            await page.wait_for_timeout(500)
            if await page.locator(".rot-box .btn").count():
                await page.click(".rot-box .btn")

            async def snap(name: str, page: Page = page, tag: str = tag, wait: int = 450) -> None:
                await page.wait_for_timeout(wait)
                await page.screenshot(path=str(out / f"{tag}{me}-{name}.png"))
                errors.extend(f"{tag}{me}-{name}: {x}" for x in await flaws(page))

            async def need(sel: str, page: Page = page, tag: str = tag) -> None:
                if not await on_screen(page, sel):
                    errors.append(f"{tag}{me}: {sel} cannot be pressed")

            tray = page.locator("[data-a='tab|me']") if tag == "phone-" else None
            if me == "geralt":
                many = signs("shield", "sword", "shield", "sign", "dodgeshield", "dsword")
                for name, make in {
                    "signs": many,
                    "few": signs("sword", "blank", "shield", "dsword", "sign", "blank", dev=(4, 14)),
                    "result": six_dice_result,
                    "times": six_times,
                    "potions": signs(dev=(7, 8, 9)),
                    "reroll": reroll,
                }.items():
                    make(room)
                    await snap(name, wait=2300)
                    await put_away(page)  # results wait for each other and for their OK
                    if name in ("signs", "few", "potions"):
                        await need(".v-battle .bend .btn.pri")
            elif me == "dandelion":
                friends(room)
                if tray:
                    await tray.click()
                await snap("friends")
                await need("#tray .bribe.go")
                await page.click("#tray .dvs >> nth=0", position={"x": 20, "y": 20})
                await snap("friend-zoom")
                await need(".v-zoom .bribe.go")
                await page.keyboard.press("Escape")
                nine_friends(room)
                await snap("nine-friends")
                for i in range(9):
                    await need(f"#tray .dvs:nth-child({i + 1}) .bribe.go")
                seven_cards(room)
                await snap("seven-cards")
                await need("#tray .gf6")
            else:
                clean(room)
                show(room)
                if tray:
                    await tray.click()
                await snap("tray")
                await need("#tray .cpn")
                if tag:
                    await page.click("[data-a='tab|players']")
                    await snap("players")
                for n in (7, 14):
                    many_companions(room, n)
                    await snap(f"cards-{n}")
                    await need(".hero.me .dchip:not([hidden])")
                await page.click(".hero.me .av")
                await snap("sheet")
                await need(".v-hero .hcomp .ctile")
            await page.close()
        await browser.close()


async def table_views(args: argparse.Namespace, desktop: tuple[int, int], out: Path, errors: list[str]) -> None:
    """The four-player table at every size, then its lobby."""
    room = prepare("play", args.turns, args.seed)
    room.delay_scale = 500.0  # the bots wait while we look
    app = game_app("witcher", delay_scale=0.0)
    w, h = desktop
    async with serving(app, room, 0) as url, async_playwright() as pw:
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
        for tag, (pw_, ph) in PHONES.items():
            await page.set_viewport_size({"width": pw_, "height": ph})
            await page.wait_for_timeout(400)
            keep = page.locator(".rot-box .btn")
            if await keep.count():
                await snap(f"{tag}hint")
                await keep.click()
            for tab in ("map", "me", "players", "log"):
                one = page.locator(f"[data-a='tab|{tab}']")
                if await one.count():
                    await one.click()
                    await snap(f"{tag}{tab}")
            await page.click("[data-a='tab|map']")
            await page.click("[data-a=mapzoom]")
            await snap(f"{tag}map-large")
            await page.click("[data-a=mapzoom]")
            await page.click("[data-a='tab|players']")
            await page.click(".hero.me .av")
            await snap(f"{tag}sheet")
            await page.keyboard.press("Escape")
            await views(page, room, out, tag, errors)
        await small_views(page, room, out, errors)
        await page.set_viewport_size({"width": w, "height": h})
        room._to_lobby()
        await page.wait_for_selector(".v-lobby .hc")
        await snap("lobby")
        errors.extend(f"lobby: {x}" for x in await flaws(page))
        for tag, (pw_, ph) in PHONES.items():
            await page.set_viewport_size({"width": pw_, "height": ph})
            await snap(f"{tag}lobby")
            errors.extend(f"{tag}lobby: {x}" for x in await flaws(page))
            if not await on_screen(page, ".v-lobby .lgo .btn.pri"):
                errors.append(f"{tag}lobby: Start cannot be pressed")
        await browser.close()


async def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--turns", type=int, default=9)
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--size", default="{}x{}".format(*OWNER))
    ap.add_argument("--out", default="shots/witcher/views")
    args = ap.parse_args()
    w, h = (int(x) for x in args.size.split("x"))
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    errors: list[str] = []
    tables = (("dandelion", "geralt", "triss"), ("yarpen", "triss"), ("geralt", "triss"))
    # every table has its own server and browser: they are photographed at once
    await asyncio.gather(table_views(args, (w, h), out, errors), *(hero_views(t, (w, h), out, errors) for t in tables))
    print("errors:", "none" if not errors else "\n  " + "\n  ".join(errors))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
