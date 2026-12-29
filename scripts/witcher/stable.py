"""Does the table hold still? No box may move or change its size because of what lies in it (the owner's rule).

uv run python scripts/witcher/stable.py [--shots DIR] [--size owner|desktop|phone|upright]

The same table is drawn with nothing on it, with a few things and with more than a game can bring: leads, proof, gold, wounds,
foul fate, cards kept, development and good fortune cards, companions, quests done, monsters, long names, and every hero in
turn. Every main box has to be where it was, as large as it was. So has every dialog, whatever it shows: one card or many, a
short question or a long one. What finds no room in its box has to be reachable: it scrolls and shows that it does, or it
is counted; nothing is cut in silence.
"""

from __future__ import annotations

import argparse
import asyncio
import copy
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

from playwright.async_api import Page, async_playwright

sys.path.insert(0, str(Path(__file__).parent))
from demo import prepare, serving
from fits import unfit
from shot import CHROME, OWNER, clean, faces, put_away, resolve, show

from boardgames.testing import game_app
from witcher.game import cards as C
from witcher.game import data as D
from witcher.game.engine import Game
from witcher.web.room import Room

SIZES = {"owner": OWNER, "desktop": (1440, 900), "phone": (844, 390), "upright": (390, 844)}
LEVELS = ("empty", "some", "full")
KEPT = [c for c in C.INV if any(op[0] in ("task", "hold", "keep_trait") for op in C.INV[c]["ops"])]
KEPT += [c for c in C.INV if c not in KEPT and "keep_trait" in str(C.INV[c]["ops"])]
KEPT += [c for c in C.FATE if "'hold'" in str(C.FATE[c]["ops"])]


def held(cid: str) -> dict[str, Any]:
    ops = str((C.INV.get(cid) or C.FATE[cid])["ops"])
    kind = "task" if "('task'" in ops else "trait" if "keep_trait" in ops else "hold"
    out: dict[str, Any] = {"id": cid, "kind": kind, "hk": None, "ch": 0}
    for op in (C.INV.get(cid) or C.FATE[cid])["ops"]:
        if op[0] == "task":
            out["task"] = op[1:]
        elif op[0] == "hold":
            out["hk"] = op[1]
    return out


def load(room: Room, level: str) -> tuple[Game, int]:
    """The player's turn at a table with nothing on it, with a few things, or with more than any game brings."""
    g, seat = clean(room)
    n = LEVELS.index(level)
    kept = [0, 5, len(KEPT)][n]
    for k, p in enumerate(g.P):
        own = [c for c, x in C.DEV.items() if x["hero"] == p["hero"]]
        good = list(C.GOOD)
        p.update(
            lead=dict.fromkeys("rbp", (0, 3, 16)[n]),
            proof=dict.fromkeys("rbp", (0, 1, 8)[n]),
            gold=(0, 4, 27)[n],
            vp=(0, 23, 151)[n],
            delayed=n == 2,
            dev=[{"id": c, "ch": 3 if C.DEV[c]["chargeable"] else 0} for c in own[: (0, 3, 15)[n]]],
            gf=[{"id": c, "ch": 3 if C.GOOD[c]["keep"] else None} for c in good[: (0, 2, 20)[n]]],
            held=[held(c) for c in (KEPT[k:] + KEPT[:k])[:kept]],
            done=list(C.QUEST)[-(0, 1, g.goal - 1)[n] :] if n else [],
        )
        for i, row in enumerate(p["rows"].values()):
            row.update(
                ff=int(n == 2 or (n == 1 and i < 2)), wd=0 if i == 4 or not n else 1 + i % 2 if n == 2 or not i else 0
            )
        p["armor"] = [n and 1, n and 2][: len(p["armor"])]
        if p["quest"]:
            p["quest"].update(sq=[int(n > 0), int(n > 1)], sup=int(n > 1))
    mons = list(C.MONSTER)
    for i, z in enumerate(g.Z.values()):
        z.update(ff=int(n > 0), mon=[{"id": m, "up": j % 2} for j, m in enumerate(mons[i * 5 : i * 5 + (0, 1, 5)[n]])])
    return g, seat


# ------------------------------------------------------------------ what is measured
# The boxes of the page by name. A box that scrolls or fades says so; one that hides something without a word is an error.
BOXES = r"""(names) => {
  const out = {};
  for (const [name, sel] of Object.entries(names)) {
    const all = [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length);
    all.forEach((e, i) => { const r = e.getBoundingClientRect(); out[all.length > 1 ? `${name} ${i + 1}` : name] = [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 10) / 10); });
  }
  return out;
}"""
TABLE = {
    "header": "#hdr", "actions left": "#hdr .pips", "quests done": "#hdr .flags", "chat": "#b3", "rules": "#b1", "menu": "#b2",
    "board": ".board", "map": "#map", "zones": "#zones", "zone": "#zones .zone4", "decks": "#top3>*",
    "players": "#side", "player": "#side .hero", "picture": "#side .av", "points": "#side .hero>.vp", "name": "#side .nm",
    "leads": "#side .rrow", "row": "#side .hrow", "quest line": "#side .plan",
    "tray": "#tray", "sheet": "#tray .sheet", "sheet row": "#tray .arow5", "quest": "#tray .qcard", "cards": "#tray .devs",
    "ledger": "#tray .lg5", "ledger column": "#tray .lc", "good fortune": "#tray .gfs", "operations": "#tray .ops5",
    "operation": "#tray .op5", "end of turn": "#tray .ops5 .big", "rail": "#rail", "tab": "#rail .rt",
}  # fmt: skip


async def boxes(page: Page, names: dict[str, str]) -> dict[str, list[float]]:
    return await page.evaluate(BOXES, names)


def moved(a: dict[str, list[float]], b: dict[str, list[float]], what: str) -> list[str]:
    out = []
    for name in sorted({*a, *b}):
        p, q = a.get(name), b.get(name)
        if p is None or q is None:
            out.append(f"{what}: {name} {'appears' if p is None else 'is gone'}")
        elif any(abs(x - y) > 1 for x, y in zip(p, q, strict=True)):
            out.append(f"{what}: {name} was {p}, is {q}")
    return out


# Boxes that hide what is too much for them without a word: they neither scroll with a sign of it, nor count it, nor end in dots.
SILENT = r"""() => {
  const out = [], style = (e) => getComputedStyle(e);
  const name = (e) => `.${(e.className.baseVal ?? e.className).trim().split(/\s+/).join(".")} "${e.textContent.trim().slice(0, 30)}"`;
  for (const e of document.querySelectorAll("#tbl *")) {
    if (e.ownerSVGElement || e.localName === "svg" || !e.getClientRects().length || e.closest(".mapwin, .k3, .m3, .rolling, .out")) continue;
    const s = style(e), y = e.scrollHeight - e.clientHeight > 2, x = e.scrollWidth - e.clientWidth > 2;
    if ((!x && !y) || (s.overflowX === "visible" && s.overflowY === "visible")) continue;
    if (e.matches(".sc")) { if (!e.dataset.more) out.push(`${name(e)} scrolls and does not show it`); else if (e.matches(".x") && y) out.push(`${name(e)} hides ${e.scrollHeight - e.clientHeight}px below`); continue; }
    if (s.textOverflow === "ellipsis" || e.matches(".board") || (e.matches("#vp.cmp :is(.side, .tray, .modal)") && s.overflowY === "auto")) continue;
    out.push(`${name(e)} hides ${e.scrollWidth - e.clientWidth}x${e.scrollHeight - e.clientHeight}px`);
  }
  return out;
}"""


# ------------------------------------------------------------------ the same dialog with little and with much in it
View = Callable[[Room], None]


def fight(n: int, rolled: bool = True, mine: bool = True) -> View:
    """A battle with `n` cards to play."""

    def make(room: Room) -> None:
        g, s = load(room, "empty")
        who = s if mine else (s + 1) % g.n
        own = [c for c, x in C.DEV.items() if x["hero"] == g.P[who]["hero"]]
        g.P[who]["dev"] = [{"id": c, "ch": 3} for c in (own if n else [])][:n]
        g.P[who]["gf"] = [{"id": c, "ch": 3} for c in C.GOOD if C.GOOD[c]["keep"]][: max(0, n - 15)]
        faces(g, "sword", "shield", "sword", "sign", "sign", "dsword")
        resolve(room, C.INV["TCD_2"]["ops"], who, card="TCD_2")
        while rolled and g.pending and g.pending["kind"] == "btstart":
            room._apply(who, {"t": "bgo"})

    return make


def potions(drunk: bool) -> View:
    """Before the roll, with a potion that can be taken back or without."""

    def make(room: Room) -> None:
        g, s = load(room, "empty")
        g.P[s]["dev"] = [{"id": c, "ch": 2} for c in ("XPGC_9", "XPGC_11")]
        resolve(room, C.INV["TCD_2"]["ops"], s, card="TCD_2")
        if drunk:
            room._apply(s, next(a for a in g.legal_actions(s) if a["t"] == "use"))

    return make


def pick(n: int) -> View:
    return lambda room: resolve(room, [("reveal", "b", n, "all")], load(room, "empty")[1], card="TMD_21")


def region(n: int) -> View:
    """The monsters of a region, looked at."""

    def make(room: Room) -> None:
        g, _s = load(room, "empty")
        g.Z["gray"]["mon"] = [{"id": m, "up": 1} for m in list(C.MONSTER)[:n]]
        show(room)

    return make


def pile(n: int) -> View:
    def make(room: Room) -> None:
        g, _s = load(room, "empty")
        g.ffdisc[:] = [c for c in C.FATE][:n]
        show(room)

    return make


def friend(gold: int) -> View:
    """A card in large that something, or nothing, can be done with."""

    def make(room: Room) -> None:
        g, s = load(room, "empty")
        g.P[s]["gold"] = gold
        g.P[s]["gf"] = [{"id": "GFC_5" if gold else "GFC_1", "ch": None}]
        show(room)

    return make


def partners(n: int, much: bool) -> View:
    def make(room: Room) -> None:
        g, s = load(room, "full" if much else "some")
        for p in g.P:
            p.update(loc="Novigrad", delayed=False)
        for p in [p for i, p in enumerate(g.P) if i != s][n:]:
            p["loc"] = "Rivia"
        g.P[s]["loc"] = "Novigrad"
        show(room)

    return make


LINES = [f"Dandelion receives {i} purple leads and something else that takes a second line" for i in range(9)]


def told(event: dict[str, Any], lines: int) -> View:
    """News: something happened to the player, told with this many lines."""

    def make(room: Room) -> None:
        _g, s = load(room, "empty")
        room._emit({"kind": "move", "seat": s, "events": [{**event, "s": s}], "lines": LINES[:lines]})

    return make


def won(n: int, lines: int, card: str = "TCD_2") -> View:
    """The result of a battle that brought `n` things."""

    def make(room: Room) -> None:
        g, s = load(room, "empty")
        enemy = {"att": 3, "def": 3, "sp": 0}
        dice = [{"s": "b", "f": "sword"}] * 3 + [{"s": "h", "f": "sword"}] * len(D.HEROES[g.P[s]["hero"]]["dice"])
        got = [{"e": k, "s": s, "n": 2, "c": "r", "by": card} for k in ("vp", "gold", "lead", "fate", "wound", "delay")]
        events = [
            {"e": "battle", "s": s, "enemy": enemy, "title": "Monster On the Loose", "card": card, "by": None},
            {"e": "broll", "s": s, "dice": dice},
            {"e": "bresult", "s": s, "res": {"sw": 4, "sh": 1, "sp": 0, "sign": 0, "dg": 0}, "won": 1},
            *got[:n],
        ]
        room._emit({"kind": "move", "seat": s, "events": events, "lines": LINES[:lines]})

    return make


def rolls(n: int, lines: int) -> View:
    def make(room: Room) -> None:
        g, s = load(room, "empty")
        who = g.P[s]["hero"]
        one = {"e": "roll", "s": s, "faces": [d[0] for d in D.HEROES[who]["dice"]], "ok": 1, "card": "TMD_38"}
        room._emit({"kind": "move", "seat": s, "events": [one] * n, "lines": LINES[:lines]})

    return make


def with_card(card: str, times: int, lines: int) -> View:
    """A card that turned over and the dice it asked for, in one window."""

    def make(room: Room) -> None:
        g, s = load(room, "empty")
        one = {"e": "roll", "s": s, "faces": [d[0] for d in D.HEROES[g.P[s]["hero"]]["dice"]], "ok": 1, "card": card}
        events = [{"e": "invcard", "s": s, "card": card}, *[one] * times]
        room._emit({"kind": "move", "seat": s, "events": events, "lines": LINES[:lines]})

    return make


# name -> (the box and the parts of it that must stay, what is clicked first, the variants)
NEWS = {"news": ":is(.reveal, .bres):not(.out)", "its OK": ":is(.reveal, .bres):not(.out) .okbtn"}
SHEET = ".v-hero, .v-hero .hsheet, .v-hero .hleads, .v-hero .hdice, .v-hero .hq, .v-hero .hdones, .v-hero .mh>.btn"
DIALOGS: dict[str, tuple[dict[str, str], str, list[View]]] = {
    "the hero sheet": ({"sheet": SHEET, "list": ".v-hero .pane"}, ".hero.me .av", [lambda r, v=v: (load(r, v), show(r)) for v in LEVELS]),  # type: ignore[misc]
    "a battle": (
        {"battle": ".v-battle", "part": ".v-battle :is(#mon, .bmid>.tray2, .bend, .bgo, .mh)"},
        "",
        [fight(0, mine=False), fight(1), fight(8), fight(18), potions(False), potions(True)],
    ),
    "cards to choose from": ({"choice": ".v-pick"}, "", [pick(n) for n in (2, 3, 4, 5)]),
    "the monsters of a region": ({"monsters": ".v-pick"}, "[data-a='mons|gray']", [region(1), region(3), region(8)]),
    "a discard pile": ({"pile": ".v-pick, .v-pick .piles"}, "[data-a='view|ffd']", [pile(1), pile(4), pile(5), pile(40)]),
    "a card in large": ({"card": ".v-zoom, .v-zoom .zoomc"}, "#tray .gf6", [friend(0), friend(3)]),
    "a trade": ({"trade": ".v-trade, .v-trade .tgrid, .v-trade .btn.wide"}, "[data-a=trade]", [partners(1, False), partners(3, True)]),
    "a card that turned over": (NEWS, "", [told({"e": "invcard", "card": "TMD_5"}, n) for n in (0, 1, 9)]),
    "several cards that turned over": (NEWS, "", [told({"e": "invdraw", "reveal": 1, "cards": list(C.INV)[:n]}, k) for n, k in ((2, 0), (3, 1), (5, 9))]),
    "a monster that came": (NEWS, "", [told({"e": "mon_in", "reg": "red", "tier": "bronze", "up": 0, "card": None}, n) for n in (1, 9)]),
    "the result of a battle": (NEWS, "", [won(0, 0), won(2, 1), won(6, 9)]),
    "a roll of the hero dice": (NEWS, "", [rolls(1, 0), rolls(3, 9)]),
    "a card with its dice": (NEWS, "", [with_card("TMD_38", 1, 0), with_card("TCD_19", 3, 9)]),
}  # fmt: skip


def put(room: Room, game: Game, number: int) -> None:
    """The table is in this position, and the player sits where the question is asked (`number`: a round to know it by)."""
    g = room.game = copy.deepcopy(game)
    assert g.pending is not None
    g.events, g.lines, g.round, g.final_by = [], [], number, None
    mine = next(s for s in room.seats if not s.is_bot)
    asked = room.seats[g.pending["who"]]
    if asked is not mine:
        for what in ("name", "member_id", "bot", "agent"):
            old, new = getattr(mine, what), getattr(asked, what)
            setattr(mine, what, new)
            setattr(asked, what, old)
    room.status = "playing"
    room._step += 1
    show(room)


async def click(page: Page, sel: str) -> None:
    await page.evaluate(
        "(s) => document.querySelector(s).dispatchEvent(new MouseEvent('click', { bubbles: true }))", sel
    )


Errors = list[str]


async def table_holds(page: Page, room: Room, snap: Callable[[str], Any]) -> Errors:
    """The table itself: with little and with much on it, and whoever's turn it is."""
    out: Errors = []
    tabs = [t for t in ("map", "me", "players") if await page.locator(f"[data-a='tab|{t}']").is_visible()] or [""]
    for tab in tabs:
        first = None
        for level in LEVELS:
            for turn in range(len(room.seats) if level != "some" else 1):
                g, seat = load(room, level)
                who = (seat + turn) % g.n
                if turn:
                    g.turn, g.pending = g._new_turn(who), {"kind": "turn", "who": who}
                s = room.seats[who]
                was, s.name = s.name, "Wolfgang of Gulet XX" if level == "full" else s.name
                show(room)
                await page.wait_for_timeout(200)
                if tab:  # the turn brought up another part of the table
                    await click(page, f"[data-a='tab|{tab}']")
                    await page.wait_for_timeout(100)
                now = await boxes(page, TABLE)
                what = f"{level} table{f' ({tab})' if tab else ''}, turn of {g.P[who]['hero']}"
                if turn == 0 or level == "full":
                    out += [f"{what}: {x}" for x in [*await unfit(page), *await page.evaluate(SILENT)]]
                if not turn:
                    await snap(f"table{f'-{tab}' if tab else ''}-{level}")
                if first is None:
                    first = now
                # "End turn" is pinned to the bottom of a phone's window only while it can be pressed
                keep = {k: v for k, v in now.items() if k != "end of turn" or not tab}
                out += moved({k: v for k, v in first.items() if k in keep or k != "end of turn"}, keep, what)
                s.name = was
    return out


async def dialogs_hold(page: Page, room: Room, snap: Callable[[str], Any]) -> Errors:
    out: Errors = []
    for name, (parts, opener, variants) in DIALOGS.items():
        first = None
        for i, make in enumerate(variants):
            await page.keyboard.press("Escape")
            await put_away(page)
            room._step += 1
            make(room)
            await page.wait_for_timeout(350)
            if opener:
                if await page.locator("[data-a='tab|map']").count():
                    await click(page, "[data-a='tab|map']")
                await click(page, opener)
                await page.wait_for_timeout(250)
            now = await boxes(page, parts)
            await snap(f"{name.replace(' ', '-')}-{i + 1}")
            if not now:
                out.append(f"{name}, variant {i + 1}: it did not open")
                continue
            out += [f"{name}, variant {i + 1}: {x}" for x in [*await unfit(page), *await page.evaluate(SILENT)]]
            first = first or now
            out += moved(first, now, f"{name}, variant {i + 1}")
        await page.keyboard.press("Escape")
    await put_away(page)
    return out


ASKS = {"box": "#dockw .dock:not(.wait, .pill), #modal .modal"}


async def questions_hold(page: Page, room: Room, found: dict[Any, Game]) -> Errors:
    """Every question the engine can ask: all of one kind are asked in the same box."""
    out: Errors = []
    boxes_of: dict[str, tuple[Any, dict[str, list[float]]]] = {}
    for i, (key, game) in enumerate(found.items()):
        put(room, game, 1000 + i)
        await page.wait_for_function(
            "(n) => document.querySelector('#hdr .who .s')?.textContent.includes(`round ${n}`)", arg=1000 + i
        )
        await page.wait_for_timeout(60)
        await put_away(page)
        kind = await page.evaluate(
            "(s) => document.querySelector(s)?.className.split(' ').slice(0, 2).join(' ')", ASKS["box"]
        )
        if key[2] and kind.startswith("dock"):
            kind += " in a battle"
        now = {k: v for k, v in (await boxes(page, ASKS)).items() if k in ("box", "box 1")}
        out += [f"{key}: {x}" for x in await page.evaluate(SILENT)]
        first = boxes_of.setdefault(kind, (key, now))
        out += moved(first[1], now, f"{key} beside {first[0]} ({kind})")
    return out


LOBBY = {"hero": ".v-lobby .hc", "place": ".v-lobby .slot", "panel": ".v-lobby .panel2", "option": ".v-lobby .seg, .v-lobby .tg", "start": ".v-lobby .lgo .btn"}  # fmt: skip


async def lobby_holds(page: Page, room: Room, snap: Callable[[str], Any]) -> Errors:
    """The lobby, from one seat to a full table, with heroes that are picked or dealt."""
    out: Errors = []
    room._to_lobby()
    host = next(s.member_id for s in room.seats if not s.is_bot)
    await page.wait_for_selector(".v-lobby .hc")
    first: dict[str, Any] = {}
    for dealt in (False, True):
        room.handle(host, {"type": "settings", "changes": {"random_heroes": dealt}})
        while len(room.seats) > 1:
            bot = next(i for i, s in enumerate(room.seats) if s.is_bot)
            room.handle(host, {"type": "remove_seat", "seat": bot})
        for n in range(1, 5):
            await page.wait_for_timeout(200)
            now = await boxes(page, LOBBY)
            what = f"lobby, {n} at the table{', heroes dealt' if dealt else ''}"
            out += [f"{what}: {x}" for x in await unfit(page)] + moved(first.setdefault(str(dealt), now), now, what)
            await snap(f"lobby-{'dealt-' if dealt else ''}{n}")
            if n < 4:
                free = [h for h in D.HERO_ORDER if h not in [s.hero for s in room.seats]]
                room.handle(host, {"type": "add_bot", "bot": "wolf", **({} if dealt else {"hero": free[0]})})
    return out


async def check(
    size: str, heroes: tuple[str, ...], shots: Path | None, found: dict[Any, Game], port: int = 8798
) -> Errors:
    room = prepare("play", 3, 3, heroes)
    room.delay_scale = 5000.0  # the bots wait while we look
    errors: Errors = []
    async with serving(game_app("witcher", delay_scale=0.0), room, port) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        w, h = SIZES[size]
        page = await browser.new_page(viewport={"width": w, "height": h}, reduced_motion="reduce")
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        await page.goto(url)
        await page.wait_for_selector("#tbl .tray", state="attached")
        await page.evaluate("document.fonts.ready.then(() => 0)")
        await page.wait_for_timeout(500)
        if await page.locator(".rot-box .btn").count():
            await page.click(".rot-box .btn")

        async def snap(name: str) -> None:
            if shots:
                await page.screenshot(path=str(shots / f"{size}-{len(heroes)}-{name}.png"))

        errors += await table_holds(page, room, snap)
        if len(heroes) == 4:
            errors += await dialogs_hold(page, room, snap)
            errors += await questions_hold(page, room, found)
            errors += await lobby_holds(page, room, snap)
        await browser.close()
    return [f"{size}, {len(heroes)} heroes, {e}" for e in errors]


TABLES = (("geralt", "triss", "yarpen", "dandelion"), ("dandelion", "geralt", "triss"), ("yarpen", "triss"))


async def main() -> int:
    sys.path.insert(0, str(Path(__file__).parents[2] / "tests" / "witcher"))
    from questions import collect

    ap = argparse.ArgumentParser()
    ap.add_argument("--shots", type=Path, help="save a picture of everything that is compared in this folder")
    ap.add_argument("--size", choices=SIZES, help="one window only (default: all of them)")
    args = ap.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    found, _ = collect()
    errors = []
    for size in [args.size] if args.size else SIZES:
        for heroes in TABLES:
            errors += await check(size, heroes, args.shots, found)
    print("errors:", "none" if not errors else "\n  " + "\n  ".join(errors))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
