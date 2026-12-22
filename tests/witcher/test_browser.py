"""What the page keeps to itself (a card in large, a number being chosen, a question of its own) goes when the game
moves on. Runs the real client in Chrome; skipped where there is none. Bigger tours of the page:
scripts/witcher/ui_check.py and shot.py."""

from __future__ import annotations

import asyncio
import contextlib
import json
import socket
import sys
from collections.abc import AsyncIterator, Awaitable, Callable
from pathlib import Path
from typing import Any

import pytest

pytest.importorskip("playwright")
sys.path.insert(0, str(Path(__file__).parents[2] / "scripts" / "witcher"))

from demo import prepare, serving
from fits import unfit
from playwright.async_api import Page, async_playwright, expect
from shot import CHROME, away, back, clean, reroll, resolve, show, signs

from boardgames.testing import game_app
from witcher.game import cards as C
from witcher.web.room import Room

pytestmark = pytest.mark.skipif(not Path(CHROME).exists(), reason="needs Chrome")

PATIENCE = 20000  # eight test workers may each run a browser
CARD, USE, ASK = ".v-zoom", ".v-zoom .zact .act", ".ask"


def free_port() -> int:
    with contextlib.closing(socket.socket()) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@contextlib.asynccontextmanager
async def table(size: tuple[int, int] = (1440, 900), heroes: tuple[str, ...] = ("triss", "geralt")) -> AsyncIterator:
    room = prepare("play", 3, 3, heroes)
    room.delay_scale = 5000.0  # the bots wait while we look
    async with serving(game_app("witcher", delay_scale=0.0), room, free_port()) as url, async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)
        page = await browser.new_page(viewport={"width": size[0], "height": size[1]}, reduced_motion="reduce")
        page.set_default_timeout(PATIENCE)
        expect.set_options(timeout=PATIENCE)
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.goto(url)
        await page.wait_for_selector("#tbl .tray", state="attached")
        yield page, room
        assert not errors
        await browser.close()


def play(scene: Callable[..., Awaitable[None]], **where: Any) -> None:
    async def go() -> None:
        async with table(**where) as (page, room):
            await scene(page, room)

    asyncio.run(go())


def seat_with(room: Room, **player: Any) -> int:
    """The player's turn menu, and what they hold."""
    g, s = clean(room)
    g.P[s].update(player)
    show(room)
    return s


def time_out(room: Room) -> None:
    room.settings.turn_timer = 60
    room._refresh_deadline()
    room._timeout()


def next_turn(room: Room, **player: Any) -> int:
    room._timed_out.clear()
    room.settings.turn_timer = 0
    room._deadline = None
    room._step += 1
    return seat_with(room, **player)


def test_a_click_reads_a_card_and_using_it_never_opens_the_next_one():
    async def scene(page: Page, room: Room) -> None:
        hand = [{"id": c, "ch": None} for c in ("GFC_5", "GFC_13", "GFC_1")]
        s = seat_with(room, gf=[dict(x) for x in hand], gold=0)
        g = room.game
        await page.click("#tray .gf6 >> nth=0")
        await expect(page.locator(CARD)).to_contain_text(C.GOOD["GFC_5"]["title"])
        await page.wait_for_timeout(200)
        assert g.P[s]["gf"] == hand  # reading it does not play it
        await page.click(USE)
        await expect(page.locator(CARD)).to_have_count(0)
        await expect(page.locator("#tray .gf6")).to_have_count(2)
        await page.wait_for_timeout(200)
        assert await page.locator(".v-zoom, .dock:not(.wait)").count() == 0
        assert [c["id"] for c in g.P[s]["gf"]] == ["GFC_13", "GFC_1"] and g.P[s]["gold"] == 5
        # the time runs out while one lies open, and the autopilot plays it: it closes, the next one stays shut
        await page.click("#tray .gf6 >> nth=0")
        await expect(page.locator(CARD)).to_have_count(1)
        time_out(room)
        await expect(page.locator(USE)).to_have_count(0)  # to read, no longer to use
        next_turn(room, gf=hand[2:])
        await expect(page.locator(CARD)).to_have_count(0)

    play(scene)


def waiting_quest(room: Room) -> dict[str, Any]:
    """Both actions done, standing where a side quest waits."""
    qid, i, loc = next((q, i, s[2]) for q, c in C.QUEST.items() for i, s in enumerate(c["sides"]) if s[1] == "go")
    sq = [1, 1]
    sq[i] = 0
    return {"quest": {"id": qid, "sq": sq, "sup": 0}, "loc": loc}


def test_the_question_about_a_waiting_side_quest_does_not_outlive_its_moment():
    async def scene(page: Page, room: Room) -> None:
        def ready() -> None:
            quest = waiting_quest(room)
            next_turn(room, **quest)
            room.game.turn.update(n=2, acts=["travel", "rest"])
            show(room)

        end = ".big.pri[data-a]"
        # completed with its own tile: the question goes
        ready()
        await page.click(end)
        await expect(page.locator(ASK)).to_have_count(1)
        await page.click(".op5.go")
        await expect(page.locator(".op5.go")).to_have_count(0)
        await expect(page.locator(ASK)).to_have_count(0)
        # the time runs out: it is not there on the next turn
        ready()
        await page.click(end)
        await expect(page.locator(ASK)).to_have_count(1)
        time_out(room)
        await expect(page.locator(ASK)).to_have_count(0)
        next_turn(room)
        await expect(page.locator(".arow5.go").first).to_be_visible()
        await expect(page.locator(ASK)).to_have_count(0)
        # answered once, it is asked again in the next game
        ready()
        await page.click(end)
        await page.click("[data-a=askend]")
        await expect(page.locator(ASK)).to_have_count(0)
        host = room.host_id
        room._to_lobby()
        await page.wait_for_selector(".v-lobby .hc")
        room.handle(host, {"type": "start"})
        await page.wait_for_selector("#tbl .tray")
        ready()
        await page.click(end)
        await expect(page.locator(ASK)).to_have_count(1)

    play(scene)


def test_a_number_or_dice_chosen_for_one_question_are_not_the_answer_to_the_next():
    async def scene(page: Page, room: Room) -> None:
        s = next_turn(room, gold=3)
        resolve(room, C.INV["TCD_17"]["ops"], s, card="TCD_17")
        for _ in range(3):
            await page.click("[data-a='cnt|1']")
        await expect(page.locator(".stepper b")).to_have_text("3")
        time_out(room)
        await expect(page.locator(".stepper")).to_have_count(0)
        s = next_turn(room, gold=1)
        resolve(room, C.INV["TCD_17"]["ops"], s, card="TCD_17")
        await expect(page.locator(".stepper b")).to_have_text("0")
        await page.click("[data-a='cnt|1']")
        await page.click("[data-a='cnt|1']")
        await expect(page.locator(".stepper b")).to_have_text("1")  # never more than allowed
        await page.click("[data-a=cntok]")
        await expect(page.locator(".stepper")).to_have_count(0)
        assert await page.locator(".toast.err").count() == 0 and room.game.P[s]["gold"] == 0

        async def again() -> None:
            next_turn(room)
            reroll(room)
            await expect(page.locator(".dcell.pickable").first).to_be_visible()

        await again()
        await page.locator(".dcell.pickable").first.click()
        await expect(page.locator(".dcell.pick")).to_have_count(1)
        time_out(room)
        await expect(page.locator(".dcell.pick")).to_have_count(0)
        await again()
        await expect(page.locator(".dcell.pick")).to_have_count(0)

    play(scene, heroes=("geralt", "triss"))


def test_a_question_in_a_battle_does_not_send_the_player_to_the_covered_sheet():
    async def scene(page: Page, room: Room) -> None:
        s = next_turn(room)
        resolve(room, [("fate", 1, False)], s)
        await expect(page.locator(".dock .sub2")).to_contain_text("Click a space of your sheet")
        next_turn(room)
        signs("sword")(room)
        g = room.game
        assert g.bt
        resolve(room, [("fate", 1, False)], s)
        await expect(page.locator(".v-battle")).to_have_count(1)
        assert "Click a space" not in await page.inner_text(".dock:not(.wait)")

    play(scene, heroes=("geralt", "triss"))


def test_everybody_sees_who_plays_a_hero_and_that_they_are_away():
    async def scene(page: Page, room: Room) -> None:
        away(room)
        other = room.game.active
        card = page.locator(f".hero[data-seat='{other}']")
        await expect(card.locator(".pn")).to_have_text("Anna of Aedirn")
        await expect(card.locator(".away")).to_have_count(1)
        await expect(page.locator(".dock.wait")).to_contain_text("is away")
        guest = await page.context.browser.new_page()  # a spectator, who is not the host
        await guest.goto(page.url.split("?")[0] + "?me=" + "f" * 32)
        await expect(guest.locator(f".hero[data-seat='{other}'] .away")).to_have_count(1)
        await expect(guest.locator(".dock.wait")).to_contain_text("The host can let the autopilot play")
        assert await guest.locator(".autob").count() == 0
        await guest.close()
        await page.locator(".dock.wait .autob").click()
        await expect(card.locator(".autob.on")).to_have_count(1)
        back(room)

    play(scene)


def test_what_the_table_refuses_is_told_in_plain_words():
    async def scene(page: Page, room: Room) -> None:
        clean(room)
        await page.evaluate("""() => { const send = WebSocket.prototype.send;
          const nap = (m) => m.replace('"r":"rest"', '"r":"nap"');
          WebSocket.prototype.send = function (m) { return send.call(this, nap(m)); }; }""")
        show(room)
        await page.click('#tray .arow5.go[data-key="ar-rest"]')
        await expect(page.locator(".toast.err")).to_have_text("That is no longer possible")

    play(scene)


@pytest.mark.parametrize("size", [(1440, 900), (844, 390), (667, 375), (390, 844)])
def test_geralts_six_dice_fit_the_battle(size):
    async def scene(page: Page, room: Room) -> None:
        signs("shield", "sword", "shield", "sign", "dodgeshield", "dsword")(room)
        await expect(page.locator(".v-battle .dcell")).to_have_count(6)
        assert await unfit(page) == [], json.dumps(size)

    play(scene, size=size, heroes=("geralt", "triss"))
