"""Play Nonograms in Chrome with real mouse and keyboard: every tool, the live numbers, zoom, reload, solving.

    uv run python scripts/nonograms/ui_check.py [--shots shots/nonograms/check]

Fails on the first thing that doesn't behave, and on any JavaScript error.
"""

from __future__ import annotations

import argparse
import asyncio
import re
from pathlib import Path
from typing import Any

from demo import TOKEN, prepare, serving
from playwright.async_api import Page, async_playwright

from boardgames.testing import game_app
from nonograms.game.board import CROSS, DOT, EMPTY, FILL
from nonograms.game.puzzles import puzzles
from nonograms.web.room import Room

PORT = 8792
GAME = "#game:not([hidden])"


class Table:
    """The page, plus where the cells and numbers are (computed from what the client draws)."""

    def __init__(self, page: Page, room: Room) -> None:
        self.page, self.room = page, room
        self.me = next(m.id for m in room.members.values() if m.token == TOKEN)

    @property
    def board(self) -> Any:
        return self.room.desks[self.me].sheet.board

    async def open(self, puzzle: str) -> None:
        if await self.page.locator(GAME).count():
            await self.page.click("#back")
        await self.page.click(f'[data-puzzle="{puzzle}"]')
        await self.page.wait_for_selector(GAME)
        await self.measure()

    async def measure(self) -> None:
        """Same layout as board.js at zoom 1 (checked by every click that lands)."""
        p = self.board.puzzle
        box = await self.page.locator("#board").bounding_box()
        assert box
        nx, ny = max(map(len, p.rows)) * 0.95 + 0.3, max(map(len, p.cols)) * 0.92 + 0.3
        w, h = box["width"], box["height"]
        self.c = c = int(min(30, (w - 52) / (p.width + nx), (h - 52) / (p.height + ny)) + 1e-6)
        cw, ch = round(nx * c), round(ny * c)
        self.x = box["x"] + round((w - cw - p.width * c - 24) / 2) + cw
        self.y = box["y"] + round((h - ch - p.height * c - 24) / 2) + ch

    def cell(self, x: int, y: int) -> tuple[float, float]:
        return self.x + (x + 0.5) * self.c, self.y + (y + 0.5) * self.c

    def row_number(self, y: int, i: int) -> tuple[float, float]:
        n = len(self.board.puzzle.rows[y])
        return self.x - (n - i - 0.5) * 0.95 * self.c - 0.1 * self.c, self.y + (y + 0.5) * self.c

    async def drag(
        self, a: tuple[float, float], b: tuple[float, float], button: str = "left", shot: Path | None = None
    ) -> None:
        mouse = self.page.mouse
        await mouse.move(*a)
        await mouse.down(button=button)  # type: ignore[arg-type]
        await mouse.move(*b, steps=8)
        if shot:
            await self.page.screenshot(path=shot)
        await mouse.up(button=button)  # type: ignore[arg-type]
        await self.settle()

    async def key(self, key: str) -> None:
        await self.page.keyboard.press(key)
        await self.settle()

    async def settle(self) -> None:
        await self.page.wait_for_timeout(60)

    def row(self, y: int, n: int = 12) -> str:
        w = self.board.puzzle.width
        return "".join(map(str, self.board.cells[y * w : y * w + n]))


async def check(shots: Path) -> None:
    shots.mkdir(parents=True, exist_ok=True)
    errors: list[str] = []
    room = prepare("lobby")
    async with serving(game_app("nonograms"), room, PORT) as url, async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await browser.new_page(viewport={"width": 1455, "height": 782})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        await page.goto(url)
        await page.wait_for_selector(".tile")
        t = Table(page, room)

        # ---- the list: done marks, filters, what the friend does
        total = len(puzzles())
        assert await page.locator(".tile").count() == total and await page.locator(".tile.done .stamp").count() == 5
        assert await page.inner_text("#count") == f"5 of {total} done"
        assert "Bob is solving Moves in an L" in await page.inner_text("#friends")
        await page.click('[data-size="Medium"]')
        medium = await page.locator(".tile").count()
        await page.check("#hide")
        assert await page.locator(".tile").count() < medium and await page.locator(".tile.done").count() == 0
        for _ in range(4):
            await page.click("#random")
            await page.wait_for_selector(GAME)
            assert re.search(r"\d+×\d+", await page.inner_text("#meta"))
            assert t.board.puzzle.size == "Medium" and t.board.blank
            await page.click("#back")
        await page.click('[data-size="All"]')
        await page.uncheck("#hide")
        print("  list ok")

        # ---- the four tools; pressing a cell again cleans it; the active key switches to the dot and back
        await t.open("qnonograms-132")
        for key, v in (("1", FILL), ("2", CROSS), ("4", DOT)):
            if key != "1":
                await t.key(key)
            await t.drag(t.cell(2, 10), t.cell(5, 10))
            assert t.row(10) == f"00{str(v) * 4}000000", (key, t.row(10))
            await t.drag(t.cell(3, 10), t.cell(3, 10))
            assert t.row(10)[3] == "0"
            await t.drag(t.cell(2, 10), t.cell(8, 10))
            assert t.row(10) == "0" * 12, t.row(10)
        await t.drag(t.cell(2, 10), t.cell(4, 10), button="right")
        assert t.row(10) == "002220000000"
        await t.key("3")
        await t.drag(t.cell(0, 10), t.cell(9, 10))
        assert t.row(10) == "0" * 12
        names = []
        for key in "11122434":
            await t.key(key)
            names.append(await page.inner_text("#modename"))
        assert names == ["Filled", "Dot", "Filled", "Cancel", "Dot", "Cancel", "White", "Dot"], names
        # a line doesn't run over the opposite kind; Escape calls it off; undo and redo
        await t.key("1")
        await t.drag(t.cell(4, 10), t.cell(4, 10), button="right")
        await t.drag(t.cell(2, 10), t.cell(6, 10))
        assert t.row(10) == "001121100000", t.row(10)
        await t.key("z")
        assert t.row(10) == "000020000000"
        await t.key("y")
        assert t.row(10) == "001121100000"
        await page.mouse.move(*t.cell(0, 12))
        await page.mouse.down()
        await page.mouse.move(*t.cell(6, 12))
        await page.keyboard.press("Escape")
        await page.mouse.up()
        assert t.row(12) == "0" * 12
        # dots: Q clears them, W fills them
        await t.key("4")
        await t.drag(t.cell(0, 14), t.cell(3, 14))
        await t.key("q")
        assert t.row(14) == "0" * 12
        await t.drag(t.cell(0, 14), t.cell(3, 14))
        await t.key("w")
        assert t.row(14) == "111100000000"
        await t.key("1")
        await t.drag(t.cell(8, 14), t.cell(4, 14), shot=shots / "line.png")  # joins the four: the badge says 9
        print("  tools ok")

        # ---- numbers: click, drag, undo, and the sum with the right button
        y = next(i for i, r in enumerate(t.board.puzzle.rows) if len(r) >= 4)
        await t.drag(t.row_number(y, 0), t.row_number(y, 0))
        assert t.board.marks == {f"r{y}.0": True}, t.board.marks
        await t.drag(t.row_number(y, 1), t.row_number(y, 3))
        assert t.board.marks == {f"r{y}.{i}": True for i in range(4)}
        await t.key("z")
        assert t.board.marks == {f"r{y}.0": True}
        before = dict(t.board.marks)
        await t.drag(t.row_number(y, 0), t.row_number(y, 3), button="right", shot=shots / "sum.png")
        assert t.board.marks == before
        print("  numbers ok")

        # ---- hint and check
        await t.key("h")
        await page.wait_for_function(
            "document.getElementById('msg').textContent.includes('certain') || document.getElementById('msg').textContent.includes('mistake')"
        )
        wrong = len(t.board.mistakes())
        await t.key("c")
        assert (await page.inner_text("#msg")).startswith(f"{wrong} wrong")
        await t.key("c")
        assert "circled" in await page.inner_text("#msg")
        await page.screenshot(path=shots / "check.png")
        print("  hint and check ok")

        # ---- zoom with the wheel at the pointer, middle button to move; painting still lands right
        x0, y0 = t.cell(15, 20)
        cells = bytes(t.board.cells)
        await page.mouse.move(x0, y0)
        for _ in range(3):
            await page.mouse.wheel(0, -120)
            await page.wait_for_timeout(30)
        assert await page.is_enabled('[data-tool="7"]')
        await t.drag((x0, y0), (x0, y0))
        w = t.board.puzzle.width
        changed = [(i % w, i // w, a, b) for i, (a, b) in enumerate(zip(cells, t.board.cells, strict=True)) if a != b]
        # one cell, in the pointed row (sideways the board's edge may push it on while everything still fits)
        assert [c[1:] for c in changed] == [(20, EMPTY, FILL)], changed
        await page.screenshot(path=shots / "zoom.png")
        await page.mouse.move(x0, y0)
        await page.mouse.down(button="middle")
        await page.mouse.move(x0 - 90, y0 - 60, steps=3)
        await page.mouse.up(button="middle")
        for _ in range(8):
            await page.mouse.wheel(0, 120)
        await t.settle()
        assert not await page.is_enabled('[data-tool="7"]')
        print("  zoom ok")

        # ---- a reload and a lost connection keep everything
        cells = bytes(t.board.cells)
        await page.reload()
        await page.wait_for_selector(GAME)
        assert bytes(t.board.cells) == cells and "Reconnecting" not in await page.inner_text("body")
        await t.measure()
        for listener in list(room.listeners):
            if listener.member_id == t.me:
                await listener.ws.close()  # type: ignore[attr-defined]
        await page.wait_for_selector("body.offline")
        await t.drag(t.cell(0, 30), t.cell(3, 30))  # drawn while offline
        await page.wait_for_selector("body:not(.offline)", timeout=8000)
        await page.wait_for_timeout(200)
        assert t.row(30).startswith("1111"), t.row(30)
        print("  reload and reconnect ok")

        # ---- solve a whole puzzle with the mouse
        await t.open("original-turtle")
        p = t.board.puzzle
        for y in range(p.height):
            x = 0
            while x < p.width:
                n = 0
                while x + n < p.width and p.solution[y * p.width + x + n]:
                    n += 1
                if n:
                    await page.mouse.move(*t.cell(x, y))
                    await page.mouse.down()
                    await page.mouse.move(*t.cell(x + n - 1, y))
                    await page.mouse.up()
                x += n + 1
        await page.wait_for_selector("#next")
        await page.wait_for_timeout(1100)
        await page.screenshot(path=shots / "done.png")
        assert room.desks[t.me].sheet.done and (await page.inner_text("#msg")).startswith("Done in")
        await page.click("#next")
        await page.wait_for_function("document.getElementById('title').textContent !== 'Slow and Steady'")
        await page.click("#back")
        assert await page.locator('[data-puzzle="original-turtle"] .stamp').count() == 1
        print("  solving ok")

        # ---- a phone
        await page.set_viewport_size({"width": 390, "height": 780})
        await page.screenshot(path=shots / "phone-list.png")
        await page.click('[data-puzzle="qnonograms-102"]')
        await page.wait_for_selector(GAME)
        await page.wait_for_timeout(200)
        await page.screenshot(path=shots / "phone.png")
        wide = await page.evaluate("document.documentElement.scrollWidth")
        assert wide <= 390, f"the page scrolls sideways ({wide} px)"
        await browser.close()
    assert not errors, errors


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--shots", type=Path, default=Path("shots/nonograms/check"))
    asyncio.run(check(ap.parse_args().shots))
    print("no JavaScript errors")


if __name__ == "__main__":
    main()
